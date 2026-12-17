# Rendimiento de los juegos reales

Matriz viva de SPEC 13 (`specs/13-rendimiento-juegos-movil.md`). Sirve de baseline para los juegos futuros: antes de cerrar un juego nuevo, se mide con `?fps=1` siguiendo el protocolo de abajo y se añade su fila.

## Protocolo

- **Medidor:** `/juegos/<id>/jugar?fps=1` (`components/fps-meter.tsx`). Se leen los valores de `window.__avFps`. Solo cuenta frames en la fase jugando.
- **Servidor:** build de producción (`npm run build && npx next start -p 3100`), no el servidor de desarrollo.
- **Perfil móvil:** 390×844, DPR 3, táctil emulado por CDP (`pointer: coarse` comprobado) y `Emulation.setCPUThrottlingRate` 4×.
- **Perfil escritorio:** 1280×800, DPR 1, sin throttling.
- **Pasos:**
  1. Fijar el skin en `localStorage` y cargar la página.
  2. Esperar 2 s de calentamiento y llamar a `window.__avFps.reset()`.
  3. Dejar una ventana de 10 s de partida enviando entrada periódica:
     - Flechas alternas cada 400 ms en asteroides y arkanoid.
     - Las 4 flechas en ciclo en snake y circuit-runner.
     - Ninguna en tetris (caída normal).
  4. Si aparece «Fin del juego», se pulsa «Jugar de nuevo» y se completa la ventana.
- **Repeticiones:** 3 por juego, perfil y skin. Se apunta la **mediana** de `fps` y la de `p95`, cada una por separado.
- **Objetivo (SPEC 13):**
  - Móvil: fps ≥ 55 y p95 ≤ 20 ms.
  - Escritorio: fps ≥ 58 y sin empeorar respecto al «antes».
- **Ventana de Chromium al frente:** Chromium (Playwright con ventana) estrangula el `requestAnimationFrame` a 1–2 fps si su ventana queda tapada. El script llama a `page.bringToFront()` antes de cada repetición y descarta las repeticiones con `worst ≥ 500 ms` y `fps < 20`.
- **Scripts:** plantilla en `.playwright-mcp/perf/scripts/measure.template.pw.txt` (no versionada), lanzada con `browser_run_code_unsafe`.

## Equipo

- **Playwright:** Chromium 158 con ventana, en Windows 11, sobre un Intel Core i7-1065G7 con GPU integrada.
- **Móvil real:** teléfono del usuario en la misma Wi‑Fi, contra `next start -p 3100` del PC (2026-12-08). Valores leídos del overlay tras 10–20 s de partida; no hay «antes» porque no se midió en el teléfono antes del spec.

## Resultados

Formato de cada celda: `fps medio / p95 (ms)`. ✅ cumple el objetivo del perfil · ❌ no lo cumple.

### Móvil (390×844, táctil, CPU 4×)

| Juego            | Skin      | Antes (2026-12-07) | Después (2026-12-08) | Estado |
| ---------------- | --------- | ------------------ | ------- | ------ |
| `asteroides` | `clasico` | 57.1 / 17.0 ✅ | 57.8 / 16.8 | ✅ |
| `asteroides` | `retro` | 56.6 / 16.9 ✅ | 57.7 / 16.8 | ✅ |
| `tetris` | `clasico` | 56.5 / 16.9 ✅ | 57.9 / 16.9 | ✅ |
| `tetris` | `retro` | 55.3 / 33.2 ❌ | 57.4 / 16.9 | ✅ |
| `arkanoid` | `clasico` | 46.2 / 33.4 ❌ | 57.6 / 16.9 | ✅ |
| `arkanoid` | `retro` | 44.5 / 33.4 ❌ | 56.7 / 16.8 | ✅ |
| `snake` | `clasico` | 54.7 / 33.3 ❌ | 57.8 / 16.9 | ✅ |
| `snake` | `retro` | 51.2 / 33.4 ❌ | 57.8 / 16.8 | ✅ |
| `circuit-runner` | `clasico` | 54.7 / 33.2 ❌ | 57.9 / 16.9 | ✅ |
| `circuit-runner` | `retro` | 50.6 / 33.4 ❌ | 57.7 / 16.8 | ✅ |

### Escritorio (1280×800, sin throttling)

| Juego            | Skin      | Antes (2026-12-07) | Después (2026-12-08) | Estado |
| ---------------- | --------- | ------------------ | ------- | ------ |
| `asteroides` | `clasico` | 60.0 / 16.8 ✅ | 60.0 / 16.8 | ✅ |
| `asteroides` | `retro` | 60.0 / 16.8 ✅ | 60.0 / 16.8 | ✅ |
| `tetris` | `clasico` | 59.9 / 16.8 ✅ | 60.0 / 16.8 | ✅ |
| `tetris` | `retro` | 60.0 / 16.8 ✅ | 59.9 / 16.8 | ✅ |
| `arkanoid` | `clasico` | 60.0 / 16.8 ✅ | 60.0 / 16.9 | ✅ |
| `arkanoid` | `retro` | 60.0 / 16.8 ✅ | 60.0 / 16.8 | ✅ |
| `snake` | `clasico` | 60.0 / 16.8 ✅ | 60.0 / 16.9 | ✅ |
| `snake` | `retro` | 59.9 / 16.8 ✅ | 60.0 / 16.8 | ✅ |
| `circuit-runner` | `clasico` | 51.8 / 17.3 ❌ | 60.0 / 16.9 | ✅ |
| `circuit-runner` | `retro` | 52.0 / 17.1 ❌ | 60.0 / 16.8 | ✅ |

### Móvil real (`npm run build && npm run start`, `?fps=1`)

| Juego            | Dispositivo | Antes | Después | Fecha |
| ---------------- | ----------- | ----- | ------- | ----- |
| `circuit-runner` | Móvil del usuario (modelo sin anotar) | — | 60 / 17 ✅ | 2026-12-08 |
| `tetris` | Móvil del usuario (modelo sin anotar) | — | 60 / 17 ✅ | 2026-12-08 |
| `snake` | Móvil del usuario (modelo sin anotar) | — | 60 / 17 ✅ | 2026-12-08 |
| `asteroides` | Móvil del usuario (modelo sin anotar) | — | 61 / 19 ✅ | 2026-12-08 |
| `arkanoid` | Móvil del usuario (modelo sin anotar) | — | 60 / 18 ✅ | 2026-12-08 |

## Notas de la optimización

Las cifras «después» son las de la tanda final del paso 10 (2026-12-08): los 5 juegos medidos seguidos con el build final, sin repeticiones descartadas. Las mediciones intermedias de cada paso están en las notas de abajo.

- **Circuit Runner (paso 5, 2026-12-07):**
  - **Capa estática:** el tablero, la pared y los puertos vacíos están en una capa; `drawBoard` solo se ejecuta al crear el motor y en `setSkin`.
  - **Sprites con glow:** uno por anchura de pulso y otro para el bit (normal y `bitDead`).
  - **Scanlines:** se dibujan con un solo `drawImage`.
  - **Resultado:** móvil de 54.7 → 57.4 fps (`clasico`) y de 50.6 → 57.2 fps (`retro`), con p95 de unos 33 → 16.8 ms. Escritorio de unos 52 → 60 fps.
  - **Repetición atípica:** una de las 3 de `retro` en móvil dio 51.2 / 33.4. La mediana queda en 57.2 / 16.8.

- **Tetris (paso 6, 2026-12-07):**
  - **Sprites de celda:** uno por color (`cell:<color>:<tamaño>`) con el glow, el realce y el borde de la paleta. Con `glow: 0` (`clasico`) el sprite no lleva margen.
  - **Dibujo:** tablero, pieza y NEXT se pintan con `drawImage`. El fantasma sigue igual, sin glow y translúcido.
  - **Capas estáticas** (dentro del alcance de SPEC 13 para los 5 motores, aunque el paso 6 no las nombra):
    - Fondo y cuadrícula en una capa.
    - Scanlines de `retro` en otra.
  - **Resultado:** `retro` en móvil de 55.3 / 33.2 → 57.8 / 16.9. `clasico` ya cumplía y se queda igual (56.4 / 17.0, dentro del ruido). Escritorio a 60.

- **Snake (paso 7, 2026-12-08):**
  - **Sprites con glow:** cuerpo, cabeza y conectores horizontal y vertical.
  - **Fruta:** un sprite por tipo con el disco, el anillo con glow y el recorte ya filtrado con `palette.fruitFilter`. No queda `ctx.filter` en el frame.
  - **Capas estáticas:** el damero (300 `fillRect` por frame) y las scanlines.
  - **Resultado:** móvil de 54.7 → 58.0 fps (`clasico`) y de 51.2 → 57.1 fps (`retro`), con p95 de unos 33 → 16.9 ms. Escritorio sigue a 60.
  - **Medición con la máquina cargada:** la primera medición salió con la CPU al 100 % (un `find /` de otra sesión, antivirus y apps abiertas) y dio cifras peores que el «antes» también en Asteroides, que no había cambiado. Se descartó. Tras liberar la máquina, Asteroides volvió a 58.1 / 16.8 (control) y se repitió Snake.
  - **Repetición atípica:** una de las 3 de `retro` en móvil dio 52.0 / 33.3. La mediana queda en 57.1 / 16.9.
- **Asteroides (paso 8, 2026-12-08):**
  - **Sprites con glow** (dibujados con `translate`/`rotate` + `drawImage`):
    - Uno por asteroide (`ast:<id>`), que se libera al destruirlo.
    - Nave y llama del propulsor (un sprite por longitud entera, de 6 a 14 px).
    - Power-up, escalado con el pulso.
    - Bala.
  - **Scanlines** en una capa. `applyGlow` ya no existe.
  - **Partículas:** se dejan como estaban (líneas de 1 px sin glow, con alfa variable). Decidido el 2026-12-08 y anotado en el paso 8 de la spec.
  - **Resultado:** ya cumplía. Móvil de 57.1 → 57.7 (`clasico`) y de 56.6 → 57.2 (`retro`); escritorio a 60.
  - **Control de la tanda:** Tetris en móvil, 58.1 / 57.7.
- **Arkanoid (paso 9, 2026-12-08):**
  - **Sprites con glow** de pala y pelota, generados desde el spritesheet teñido. **Scanlines** en una capa.
  - **Solo con eso no llegaba:** 52.9 / 33.3 (`clasico`) y 54.8 / 33.2 (`retro`), con Tetris de control a 58.0 / 57.6.
  - **Perfil de CPU (móvil):**
    - Arkanoid: 7 % de tiempo libre y 16 % en `drawImage`.
    - Tetris: 28 % de tiempo libre y 9 % en `drawImage`.
    - Causa: los 60 ladrillos se reescalaban desde el spritesheet (32×16 → 64×24) en cada frame.
  - **Capa de ladrillos** (fondo + ladrillos vivos): se repinta solo al romper un ladrillo, al cargar un nivel o al cambiar de skin o de spritesheet. Las explosiones se siguen pintando encima en cada frame. Añadida con el visto bueno del usuario y anotada en el paso 9 de la spec.
  - **Resultado:** móvil de 46.2 → 56.7 (`clasico`) y de 44.5 → 56.7 (`retro`), p95 de 33 → 17 ms; escritorio a 60.
- **Snake (revisión de `game-performance-booster`, solo auditar, 2026-12-15):**
  - **Auditoría estática:** sin anti-patrones. `shadowBlur`, `shadowColor` y `ctx.filter` solo aparecen dentro de los callbacks de `createGlowSprite`. El damero y las scanlines están en capas, y `setSkin` vacía los sprites y regenera las capas. Las claves son fijas (`seg:*`, `conn:*`, `fruit:<nombre>`, como mucho 26), así que no hay fugas.
  - **Medición (build de producción, mismo protocolo):**
    - Móvil, primera tanda: 56.2 / 16.9 (`clasico`) y 56.9 / 16.9 (`retro`).
    - Móvil, segunda tanda: 55.2 / 16.9 y 55.4 / 16.9.
    - Escritorio: 60.0 / 16.8 en los dos skins.
    - Cumple, pero en móvil queda 1–2.5 fps por debajo de la tanda del 2026-12-08.
  - **Control (Tetris móvil `clasico`):** 58.2 antes de la primera tanda y 57.0 antes de la segunda. La matriz da 57.9, así que las dos tandas valen, aunque la segunda con la máquina algo más cargada. Ninguna repetición descartada.
  - **Perfil de CPU (móvil `clasico`, 6 s):** Snake tiene un 42 % de tiempo libre y un 9 % en `drawImage`; Tetris, un 32 % y un 11 %. El JS del motor no es el cuello de botella; la diferencia con la tanda anterior parece ruido de la máquina o de composición.
  - **Sin cambios de código** (no se pidió corregir). Las filas de las tablas se mantienen con las cifras de SPEC 13.
- **Comprobación de la máquina:** antes de cada tanda conviene medir un juego que no se haya tocado como control. Si se aleja más de ±1.5 fps de su «antes», la máquina está cargada y la tanda no vale.

## Notas del «antes» (2026-12-07)

- **Móvil:**
  - Un p95 de unos 33 ms significa que al menos 1 de cada 20 frames dura dos vsync (se salta un frame).
  - Arkanoid es el peor (44–46 fps). Circuit Runner, Snake y el `retro` de Tetris están en el límite.
  - El skin `retro` cuesta de 1 a 4 fps más que `clasico` en todos los juegos con scanlines por canvas.
- **Escritorio:**
  - Todos van a 60 menos Circuit Runner, que se queda en unos 52 fps con picos de 100–170 ms. Es el único que redibuja el tablero entero en cada frame.
  - La primera repetición de Circuit Runner `clasico` dio 41.5 fps, pero entra en la mediana sin alterarla.
- **Peor frame:** en todos los juegos, `worst` está entre 150 y 250 ms en móvil, también sin reinicios (Tetris). No está analizado: puede venir del GC o del propio throttling. No forma parte del criterio, solo se apunta.
- **Capturas de referencia:** `.playwright-mcp/perf/antes/<juego>-<skin>.png` (5 juegos × `clasico`/`neon`/`retro`):
  - Viewport de 1280×1100, recorte de `.crt-screen` y unos 1.5 s de partida sin entrada.
  - Sirven para comparar el aspecto a simple vista; el contenido varía entre partidas.
