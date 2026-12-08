# SPEC 13 — Rendimiento de los juegos reales en móvil

> **Status:** Aprobado
> **Depends on:** SPEC 07 (registro de juegos reales), SPEC 10 (controles táctiles y layout móvil), SPEC 12 (Circuit Runner)
> **Date:** 2026-12-07
> **Objective:** Medir el rendimiento de los 5 juegos reales en móvil con un medidor de FPS activable por `?fps=1` y dejar todos a ≥ 55 fps de media sin cambiar su aspecto a simple vista.

---

## Por qué existe este spec

En el navegador del móvil, Circuit Runner va a tirones y los carriles no se mueven con fluidez. Revisando el código hay causas que se repiten en todos los motores y en la capa común del player:

| Causa                                                                 | Dónde                                                                                                                                                                  |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shadowBlur` en cada entidad y en cada frame                          | `circuit-runner` (cada pulso + bit), `tetris` (cada celda del tablero), `snake` (cada segmento + anillo de la fruta), `asteroids` (`applyGlow`), `arkanoid` (pala y pelota) |
| `ctx.filter` en cada frame                                            | `snake` (sprite de la fruta, `palette.fruitFilter`)                                                                                                                    |
| El tablero estático se redibuja entero en cada frame                  | `circuit-runner` (`drawBoard`: sustrato, aletas cada 16 px, líneas discontinuas, pared)                                                                                |
| Scanlines del skin retro: 150 `fillRect` por frame                    | `circuit-runner`, `arkanoid` (`drawScanlines`)                                                                                                                         |
| `mix-blend-mode: multiply` sobre un canvas que cambia en cada frame   | `.crt-screen::after` (`app/globals.css`)                                                                                                                               |
| Animaciones CSS infinitas y `backdrop-filter` vivos durante la partida | rejilla de fondo (`gridscroll`), `.flicker`, `.av-nav` (`backdrop-filter: blur(8px)`), gema del mando (`touch-pulse-led`)                                              |

React no es el cuello de botella: los motores solo llaman a `onChange` cuando cambia el snapshot (`emit()` compara score/lives/level/phase).

---

## Scope

**In:**

- **Medidor de FPS** (`components/fps-meter.tsx`): componente cliente montado en el player solo si la URL lleva `?fps=1`, en **cualquier entorno**, producción incluida. Cuenta frames con su propio `requestAnimationFrame`, independiente del motor.
- **Utilidades de caché de dibujo** compartidas (`lib/games/render-cache.ts`): sprites de glow pre-renderizados en un canvas offscreen y capas estáticas cacheadas.
- **Optimización de los 5 motores reales** (`circuit-runner`, `tetris`, `snake`, `asteroids`, `arkanoid`): quitar `shadowBlur` y `ctx.filter` de lo que se dibuja en cada frame, cachear los fondos estáticos y las scanlines, e invalidar las cachés en `setSkin`.
- **Capa CSS del player**: `.crt-screen::after` sin `mix-blend-mode`, y animaciones decorativas y `backdrop-filter` congelados **solo mientras la fase es «jugando»** (vuelven en pausa, en fin de partida y fuera del player).
- **Mediciones antes y después** en `references/performance.md` (matriz viva, como `references/mobile-status.md`).
- **Regla para juegos futuros**: una línea en `CLAUDE.md` y un apartado en la plantilla de `/game-spec` (`.claude/skills/game-spec/game-spec-template.md`).

**Not in:**

- Cambios visibles de aspecto. No se reduce el glow en móvil, no se quitan las scanlines y no se baja la resolución interna del canvas (sigue en 800×600 / la del juego).
- Mecánicas, puntuación, velocidades, colisiones, skins nuevos o paletas nuevas: las paletas existentes no cambian ni de valor ni de forma.
- Juegos simulados (`game-arena` y similares).
- OffscreenCanvas en un Web Worker, WebGL o cambiar de motor de render.
- Otras rutas fuera de `/juegos/[id]/jugar`, más allá de que la pausa de animaciones no se aplique fuera del player.
- Un runner de tests o de benchmarks en CI.
- PWA, Service Worker y modos de ahorro de batería.

---

## Data model

No hay datos persistentes nuevos: ni BD, ni migraciones, ni `localStorage`. Las estructuras nuevas solo viven en memoria:

### Medidor (`components/fps-meter.tsx`)

```ts
/** Estadísticas de la ventana actual; se publica también en window para Playwright. */
export type FpsStats = {
  fps: number; // media de la ventana (frames / segundos)
  p95: number; // percentil 95 del frame time, en ms
  worst: number; // peor frame time de la ventana, en ms
  frames: number; // frames contados en la ventana
};

declare global {
  interface Window {
    __avFps?: FpsStats & { reset(): void };
  }
}
```

- Ventana deslizante de los **últimos 120 frames** para el overlay, que se refresca 2 veces por segundo.
- `window.__avFps` acumula **desde el último `reset()`** y es lo que lee el protocolo de medición.
- Solo cuenta frames mientras el player está en fase jugando (`snapshot.phase === "playing"`, sin pausa ni fin). El player le pasa `active: boolean`.
- Overlay: esquina superior izquierda del `.crt-screen`, `Press Start 2P` pequeña, fondo negro al 70 %, `pointer-events: none`, y **fuera del canvas** para que no afecte a lo que mide.

### Caché de dibujo (`lib/games/render-cache.ts`)

```ts
/** Canvas offscreen con el resultado de `draw`, con margen para el glow. */
export type Sprite = {
  canvas: HTMLCanvasElement;
  /** Desplazamiento desde el origen lógico de la entidad hasta la esquina del sprite. */
  ox: number;
  oy: number;
};

/** Sprite con glow: se dibuja una vez con shadowBlur y después solo con drawImage. */
export function createGlowSprite(
  w: number,
  h: number,
  glow: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): Sprite;

/** Capa estática a tamaño de canvas (fondo, scanlines). */
export function createLayer(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): HTMLCanvasElement;

/** Caché por clave (p. ej. `${kind}:${width}:${color}`); `clear()` en setSkin. */
export class SpriteCache {
  get(key: string, make: () => Sprite): Sprite;
  clear(): void;
}
```

- Los sprites se crean con `document.createElement("canvas")` **solo en cliente**, nunca durante el SSR. Los motores ya viven en cliente.
- Margen del sprite = `ceil(glow * 2)` px por lado. El glow de las paletas tiene un tope de 20.

---

## Implementation plan

Cada paso deja el sistema funcional. Las mediciones siguen el **protocolo de medición** de abajo.

1. **Medidor de FPS.** Crear `components/fps-meter.tsx` (`FpsStats`, `window.__avFps`, overlay). En `components/game-player.tsx`, leer `?fps=1` en cliente desde `window.location.search` dentro de un `useEffect` (así no hace falta `useSearchParams` ni un `Suspense` nuevo con `cacheComponents`) y montar `<FpsMeter active={…} />` dentro del `.crt-screen`. Sin el parámetro no se monta nada.
2. **Baseline.** Medir los 5 juegos con el skin por defecto (`clasico`) y con `retro` en el perfil móvil y en el de escritorio. Crear `references/performance.md` con la tabla «antes» y guardar las capturas de referencia del aspecto en `.playwright-mcp/perf/antes/`, una por juego y skin.
3. **Caché de dibujo.** Crear `lib/games/render-cache.ts` (`createGlowSprite`, `createLayer`, `SpriteCache`). Todavía no la usa nadie: el lint y el `tsc` pasan.
4. **Capa CSS del player.**
   - `.crt-screen::after`: quitar `mix-blend-mode: multiply`. Con un color negro, multiply y la mezcla normal dan el mismo píxel (`c·(1−a)`), así que el resultado es idéntico.
   - Atributo `data-playing` en `<html>`, que pone y quita `game-player.tsx` según la fase (jugando, sin pausa, sin fin) y quita al desmontarse.
   - Reglas `html[data-playing] …` que ponen `animation-play-state: paused` a la rejilla de fondo (`gridscroll`), a `.flicker` y a la gema del mando (`touch-pulse-led`), y `backdrop-filter: none` a `.av-nav` con su fondo opaco equivalente.
   - Comprobar que en pausa y en fin todo vuelve a animarse.
5. **Circuit Runner** (`lib/games/circuit-runner/`).
   - `drawBoard` y la pared de `drawPorts` se pasan a una capa estática (`createLayer`). Sobre ella se dibujan cada frame solo los puertos rellenos.
   - Pulsos: un sprite con glow por anchura (2, 3 o 4 celdas), en `SpriteCache`.
   - Bit: sprites del rombo con glow (normal y `bitDead`), escalados con `drawImage` para el salto.
   - Scanlines: una capa cacheada que se dibuja con un solo `drawImage`.
   - `setSkin` vacía la caché y regenera las capas.
   - Medir y apuntar el resultado en `references/performance.md`.
6. **Tetris** (`lib/games/tetris/entities.ts`). Un sprite por color de celda con el glow, el realce y el borde de la paleta. El tablero y la pieza se dibujan con `drawImage`. Se mantiene la rama sin glow de la paleta que ya existe. Medir.
7. **Snake** (`lib/games/snake/`). Un sprite por segmento (cuerpo y cabeza, con el glow de la paleta) y un sprite de la fruta ya filtrado con `palette.fruitFilter` más el anillo con glow. Así desaparecen `ctx.filter` y `shadowBlur` del frame. Medir.
8. **Asteroides** (`lib/games/asteroids/`). Un sprite con glow por forma de asteroide (la forma es fija por asteroide), nave y power-ups, dibujado con `translate`/`rotate` + `drawImage`. Las balas y partículas usan un sprite por color. `applyGlow` deja de llamarse en el frame. Medir.
9. **Arkanoid** (`lib/games/arkanoid/`). Sprites con glow de la pala y de la pelota, y scanlines cacheadas. Medir.
10. **Cierre.**
    - Repetir el protocolo en los 5 juegos y completar la tabla «después».
    - Capturas en `.playwright-mcp/perf/despues/` para compararlas con las de «antes».
    - Prueba en un móvil real con `?fps=1` sobre `npm run build && npm run start`, con el resultado apuntado en la tabla.
    - Añadir la regla de rendimiento a `CLAUDE.md` (sección *Real games*) y a `game-spec-template.md`: sin `shadowBlur` ni `ctx.filter` por entidad en el frame, fondo estático cacheado y medición con `?fps=1` antes de cerrar.
    - `npm run lint` y `npx tsc --noEmit` limpios. Poner el estado en `Implementado`.

### Protocolo de medición

- **Perfil móvil:**
  - Viewport 390×844 con táctil emulado por CDP (`browser_run_code_unsafe`, igual que `mobile-porter`).
  - `Emulation.setCPUThrottlingRate` con `rate: 4`.
- **Perfil escritorio:** 1280×800, sin throttling.
- **Pasos:**
  1. Abrir `/juegos/<id>/jugar?fps=1`.
  2. Esperar 2 s de calentamiento.
  3. Llamar a `window.__avFps.reset()`.
  4. Dejar una ventana de **10 s** de partida, enviando entrada periódica para que siga viva (flechas alternas; en Tetris, caída normal).
  5. Leer `window.__avFps`.
- Si la partida termina antes de los 10 s, se reinicia y se completa la ventana. El medidor no cuenta los frames fuera de la fase jugando.
- **Repeticiones:** 3 por juego, perfil y skin. Se apunta la **mediana** de `fps` y de `p95`.

---

## Acceptance criteria

- [ ] `/juegos/<id>/jugar?fps=1` muestra el overlay de FPS, también con `npm run build && npm run start`. Sin `?fps=1` no aparece ni hay `window.__avFps`.
- [ ] El overlay está fuera del `<canvas>` y no recibe eventos (`pointer-events: none`).
- [ ] `references/performance.md` existe y tiene, para los 5 juegos × skins `clasico` y `retro` × perfiles móvil y escritorio: fps medio y p95 **antes** y **después**, el dispositivo o perfil y la fecha.
- [ ] En el perfil móvil (390×844, táctil, CPU 4×), **cada uno de los 5 juegos** llega a **fps medio ≥ 55** y **p95 ≤ 20 ms**.
- [ ] En el perfil escritorio, ningún juego empeora respecto al «antes» y todos están a ≥ 58 fps de media.
- [ ] En los 5 juegos, `grep` no encuentra `shadowBlur` ni `ctx.filter` dentro de las funciones que se ejecutan en cada frame. Solo aparecen dentro de los callbacks de creación de sprites o capas.
- [ ] `drawBoard` de Circuit Runner no se ejecuta en cada frame: solo al crear el motor y en `setSkin`.
- [ ] `.crt-screen::after` no tiene `mix-blend-mode`.
- [ ] Con la partida en marcha, `document.documentElement.dataset.playing` existe y las animaciones decorativas están en `paused`. En pausa, en fin de partida y al salir del player el atributo desaparece y vuelven a animarse.
- [ ] Las capturas «antes» y «después» de cada juego y skin (`clasico`, `neon`, `retro`) no tienen diferencias visibles a simple vista: mismos colores, glow, scanlines y tamaños.
- [ ] Cambiar de skin en mitad de la partida sigue funcionando y el nuevo skin se ve bien desde el siguiente frame: la caché se invalida.
- [ ] La mecánica no cambia: misma puntuación, velocidad y colisiones (comprobado jugando una partida corta de cada juego).
- [ ] Sin errores en consola en los 5 juegos, ni en móvil ni en escritorio.
- [ ] `CLAUDE.md` y `.claude/skills/game-spec/game-spec-template.md` incluyen la regla de rendimiento.
- [ ] `npm run lint` y `npx tsc --noEmit` pasan sin errores.

---

## Decisions taken and discarded

| Decisión                                                                                        | Por qué                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ✅ Un spec transversal para los 5 juegos                                                         | Las causas son las mismas (`shadowBlur`, fondo sin cachear, overlay CRT). Arreglarlas juego a juego repetiría el trabajo y la medición.                              |
| ✅ Glow pre-renderizado en sprites offscreen                                                     | `shadowBlur` aplica un desenfoque gaussiano en cada llamada y es lo más caro en canvas 2D en móvil. Con un sprite se paga una vez y el aspecto es el mismo.          |
| ✅ Medidor activable con `?fps=1` en cualquier entorno                                           | Los tirones están en el móvil real y contra el build de producción. Un medidor solo de desarrollo no mide lo que importa. Sin el parámetro no se monta nada.        |
| ✅ Medidor independiente del motor (su propio rAF)                                               | Mide lo que pinta el navegador, no lo que cree el motor. No toca el contrato `GameEngine` ni hace falta repetirlo en 5 motores.                                       |
| ✅ `?fps=1` leído en `useEffect` y no con `useSearchParams`                                      | Con `cacheComponents`, `useSearchParams` obliga a un `Suspense` extra. El medidor es puramente de cliente.                                                          |
| ✅ Congelar las animaciones decorativas solo en fase jugando                                     | Durante la partida la vista está en el canvas. En pausa, en fin y fuera del player todo se ve igual que ahora.                                                      |
| ✅ Quitar `mix-blend-mode` del `.crt-screen::after`                                              | Con un color negro, multiply y la mezcla normal dan el mismo píxel, y la mezcla obliga a recomponer en cada frame del canvas.                                       |
| ✅ Criterio ≥ 55 fps y p95 ≤ 20 ms con CPU 4×                                                    | Es medible y repetible en Playwright, y una CPU 4× aproxima un móvil de gama media.                                                                                 |
| ✅ Regla de rendimiento en `CLAUDE.md` y en la plantilla de `/game-spec`                         | Evita que el próximo juego vuelva a meter `shadowBlur` por entidad.                                                                                                 |
| ❌ Reducir o quitar el glow y las scanlines en `pointer: coarse`                                 | El usuario quiere el mismo aspecto a simple vista. Queda como último recurso en un spec aparte si algún juego no llegara al objetivo.                                |
| ❌ Bajar la resolución interna del canvas en móvil                                               | Cambia el aspecto (se pierde nitidez).                                                                                                                             |
| ❌ OffscreenCanvas en un Worker / WebGL                                                          | Es mucha complejidad para un problema que se resuelve con caché en canvas 2D. Cambiaría la arquitectura de los motores.                                             |
| ❌ Medidor solo en desarrollo                                                                    | No permite medir el móvil real contra producción.                                                                                                                  |
| ❌ Tabla de resultados dentro del spec                                                           | Se quedaría congelada. `references/performance.md` es una matriz viva que sirve de baseline para los juegos futuros.                                                |

---

## Identified risks

- **El throttling de Playwright en headless no es un móvil real.** La GPU y el vsync de headless no se parecen a un teléfono. Mitigación: el criterio usa CPU 4× y además hay una prueba obligatoria con `?fps=1` en un móvil real contra el build de producción (paso 10). Si no coinciden, manda el móvil real y se apunta en `references/performance.md`.
- **Diferencias de píxel con los sprites.** El glow de un sprite escalado (el salto del bit) o rotado (asteroides) puede verse un poco más suave. Se acepta mientras la comparación de capturas no muestre diferencias a simple vista. Si se notan, se usa un sprite por escala o se dibuja sin escalar.
- **Memoria de la caché.** Muchos colores o tamaños disparan el número de sprites (formas de asteroide). Mitigación: `SpriteCache.clear()` en `setSkin` y al reiniciar. En asteroides, un sprite por asteroide vivo que se libera al destruirlo.
- **La caché no se invalida al cambiar de skin.** Se vería el skin anterior. Lo cubre un criterio de aceptación (cambio de skin en mitad de partida).
- **`data-playing` se queda puesto** si el player se desmonta sin limpiar, y la web se quedaría con las animaciones congeladas. Mitigación: limpiarlo en el cleanup del `useEffect` y comprobar la navegación fuera del player.
- **Que algún juego no llegue a 55 fps solo con estas técnicas.** Se documenta en `references/performance.md` con el perfil de la traza y se abre un spec aparte (degradar el glow en móvil, por ejemplo) en lugar de ampliar este.
