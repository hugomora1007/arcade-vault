# SPEC 12 — Circuit Runner como juego real (`circuit-runner`)

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 06, SPEC 07 (registro de juegos reales), SPEC 10 (mando táctil)
> **Date:** 2026-12-07
> **Objective:** Crear Circuit Runner, un juego original de cruzar carriles ambientado en una placa base neón, como motor TypeScript con canvas dibujado desde cero, montarlo en `/juegos/circuit-runner/jugar`, añadirlo al catálogo por migración y guardar sus puntuaciones en el leaderboard real.

---

## Por qué existe este spec

El tutorial que sigue el usuario implementa en este punto un clon de un juego comercial de cruzar carriles. Este proyecto no recrea juegos existentes (nombre, diseño de niveles ni aspecto), así que este spec define un juego **original del mismo género** con las **mismas mecánicas base** que el del tutorial, para que cada paso del vídeo tenga su equivalente directo aquí.

Además, el spec del tutorial no encaja con la arquitectura de este repo (rutas `/games/...`, play-page propia, SQL a mano, `lib/supabase/types.ts`). Este spec sigue el patrón de los SPEC 07–10: motor en `lib/games/<slug>/`, registro en `REAL_GAMES`, migración, `saveScore` y mando táctil.

Ya existe el mock `ranaria` (ARCADE, `cover-rana`, simulado). Es un juego distinto del catálogo y no se toca, igual que `serpentina` frente a `snake`.

---

## Tabla de equivalencias: tutorial → este proyecto

Para seguir el vídeo sin perderse. Las mecánicas se comportan igual; cambian nombres, ambientación, dibujo, distribución del tablero y la integración con la plataforma.

### Juego

| En el tutorial                         | En Circuit Runner                                    | Comportamiento                                                                     |
| -------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------- |
| La rana                                | **El bit** (chispa de datos, rombo luminoso)         | Salta 1 casilla por pulsación, animación de 120 ms.                                |
| Base de inicio (fila inferior)         | **Puerto de entrada** (fila 13)                      | Zona segura donde aparece el bit.                                                  |
| Carretera                              | **Bus de datos** (filas 7–12, 6 carriles)            | Tocar un vehículo mata.                                                            |
| Coches (1 celda)                       | **Paquetes** (1 celda)                               | Se mueven en bucle horizontal.                                                     |
| Camiones (2–3 celdas)                  | **Ráfagas** (2–3 celdas)                             | Igual, más largos.                                                                 |
| Mediana segura                         | **Disipador** (fila 6)                               | Zona segura entre las dos mitades.                                                 |
| Río                                    | **Sustrato de cobre** (filas 1–5, 5 carriles)        | Pisar el sustrato sin plataforma = muerte (**cortocircuito**).                     |
| Troncos (2–4 celdas)                   | **Pulsos** (barras de luz de 2–4 celdas)             | Llevan al bit encima.                                                              |
| Tortugas que se sumergen               | **Relés** (grupos de 2–3 celdas) que **se apagan**   | Ciclo encendido / apagado; apagados no sostienen. Parpadean antes de apagarse.     |
| Caer al río / salir por el borde       | **Cortocircuito** / **salir por el borde**           | Muerte.                                                                            |
| 5 bocas destino                        | **5 puertos de salida** (fila 0)                     | Llenarlos todos completa la ronda; uno ocupado o la pared = muerte.                |
| Temporizador de ronda                  | **Energía** (barra en la fila 14)                    | Al agotarse, muerte. Baja con el nivel.                                            |
| 3 vidas, nivel, puntuación             | Igual                                                | Mismos puntos: +10 / +50 / +200 / bonus de tiempo.                                 |
| +15 % de velocidad por nivel           | Igual                                                | Lineal, con tope (ver Data model).                                                 |

### Integración con la plataforma

| En el tutorial                                                     | En este proyecto                                                                                                     |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `INSERT` en el SQL Editor de Supabase                              | Migración `supabase/migrations/<timestamp>_add_game_circuit-runner.sql` aplicada con el MCP (`apply_migration`).      |
| `id 'frogger'`, color `lime`, `cover-frogger`                      | `id 'circuit-runner'`, color `cyan` (el CHECK solo admite cyan/magenta/green/yellow), `cover-circuit` nueva.         |
| Sin `sort_order`                                                   | `sort_order` = siguiente libre (13 previsto; se comprueba con `execute_sql`). La columna es `not null unique`.         |
| `components/games/FroggerGame.tsx` con todo dentro                 | `lib/games/circuit-runner/{types,constants,entities,engine}.ts` + `components/games/circuit-runner-canvas.tsx`.      |
| Props `paused`, `onScoreChange`, `onLivesChange`, `onLevelChange`  | Contrato `GameEngine` (`start/pause/resume/restart/end/destroy/input`) + `onChange(snapshot)` + `onGameOver`.        |
| `useEffect` con `keydown` en `document`                            | Listeners en el motor (`window`), creados en `start()` y quitados en `destroy()`; el canvas solo monta y desmonta.   |
| `app/games/frogger/play/page.tsx` + `dynamic(..., { ssr: false })` | **Ninguna página nueva**: `/juegos/circuit-runner/jugar` ya existe; `game-player.tsx` usa la entrada de `REAL_GAMES`. |
| Doble HUD (HUD del canvas + HUD React)                             | HUD React de la plataforma; dentro del canvas **solo la barra de energía** (convención de SPEC 09: sin HUD interno).  |
| Modal propio con `localStorage av_player_name`                     | Modal «FIN DEL JUEGO» existente + `saveScore` (iniciales de 3 caracteres, `^[A-Z0-9]{3}$`).                          |
| `user_id: null`, `GameRow` de `lib/supabase/types.ts`              | `scores` no tiene `user_id`; tipos en `lib/supabase/database.types.ts` (regenerar tras la migración).                |
| `/games/frogger`, `/hall-of-fame`                                  | `/juegos/circuit-runner`, `/salon?juego=circuit-runner`.                                                             |
| Canvas 640×560 (16×14 de 40 px)                                    | Canvas 800×600 (20×15 de 40 px), 4:3 como el resto, encaja en `.crt-screen`.                                         |
| «Sin táctil»                                                       | Cruceta del SPEC 10 (`touch: up/down/left/right`) y `input(action, pressed)`.                                        |
| Skins: no existen                                                  | Paleta única en este spec; `skin-designer` añade clásico/neón/retro después (fase 6 de `/spec-impl-game`).           |

---

## Scope

**In:**

- Motor TypeScript `lib/games/circuit-runner/{types,constants,entities,engine}.ts` diseñado desde cero con las reglas de este spec.
- Canvas lógico 800×600, rejilla 20×15 de 40 px, escalado por CSS dentro de `.crt-screen`. Todo se dibuja con primitivas canvas (sin imágenes).
- Tablero con zonas fijas: puertos (fila 0), sustrato con pulsos y relés (filas 1–5), disipador (fila 6), bus de datos (filas 7–12), puerto de entrada (fila 13) y barra de energía (fila 14, no jugable).
- Movimiento discreto del bit con animación de salto de 120 ms y un búfer de 1 dirección.
- Muerte por: paquete/ráfaga, cortocircuito (sustrato sin plataforma), relé que se apaga debajo, salir arrastrado por un borde, puerto ocupado o pared de la fila 0, energía agotada.
- 3 vidas, niveles (ronda = 5 puertos llenos), puntuación y velocidad/energía por nivel.
- Controles: flechas y `W A S D` (`event.code`); entrada táctil vía `input(action, pressed)` con la cruceta del SPEC 10.
- Componente cliente `components/games/circuit-runner-canvas.tsx`.
- Portada nueva `.cover-circuit` en `app/globals.css` (diseñada con `/frontend-design`).
- Entrada `circuit-runner` en `REAL_GAMES` con `touch`.
- Migración que inserta la fila en `games`, aplicada con el MCP de Supabase, y tipos regenerados.
- Guardado con `saveScore` (ya genérica) y ranking en `/salon?juego=circuit-runner` y `/juegos/circuit-runner`.

**Out of scope (para specs futuros):**

- Skins clásico/neón/retro, `setSkin` y selector: los crea `skin-designer` tras este spec. Aquí los colores viven en un único objeto de paleta para facilitarle el trabajo.
- Ajustes responsive más allá de lo que da la plataforma: los revisa `mobile-porter` después.
- Animaciones de muerte elaboradas (partículas, explosiones). Solo un destello breve (ver Data model).
- Extras de dificultad o recompensa (firewall que barre filas, bonus en los puertos, plataformas trampa): spec secundario.
- Sonido y música.
- Cambios en el esquema de `scores`, Auth, anti-trampas, realtime.
- Modificar o retirar el mock `ranaria`; cambios en la home.
- Tests automatizados (no hay runner).

---

## Data model

Contrato del motor (mismo patrón que SPEC 09 + `input` del SPEC 10):

```ts
// lib/games/circuit-runner/types.ts
export type CircuitPhase = "playing" | "gameover";

export interface CircuitSnapshot {
  score: number;
  lives: number; // empieza en 3
  level: number; // empieza en 1; +1 al llenar los 5 puertos
  phase: CircuitPhase;
}

export interface CircuitCallbacks {
  /** Solo cuando cambia algún valor del snapshot. */
  onChange: (snapshot: CircuitSnapshot) => void;
  /** Una vez al terminar la partida (sin vidas o botón FIN). */
  onGameOver: (finalScore: number) => void;
}

export interface CircuitEngine {
  start(): void; // listeners + bucle
  pause(): void;
  resume(): void;
  restart(): void; // score 0, lives 3, level 1, puertos vacíos, carriles del nivel 1
  end(): void; // botón FIN: onGameOver con el score actual
  input(action: GameAction, pressed: boolean): void; // solo up/down/left/right
  destroy(): void; // cancela rAF y quita listeners
}

export type HopDir = "up" | "down" | "left" | "right";
export type EntityKind = "packet" | "burst" | "pulse" | "relay";

export interface LaneEntity {
  col: number; // posición (float) del borde izquierdo, en casillas
  width: number; // en casillas
  kind: EntityKind;
  /** Solo relés: si este grupo hace ciclo encendido/apagado. */
  cycles?: boolean;
}

export interface Lane {
  row: number;
  speed: number; // casillas/s ya escalada por nivel
  dir: 1 | -1;
  entities: LaneEntity[];
}

export interface Bit {
  col: number; // float en el sustrato (arrastrado), entero en el resto
  row: number;
  hopping: boolean;
  hopT: number; // ms transcurridos del salto
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
}

// lib/games/circuit-runner/engine.ts
export function createCircuitRunnerEngine(
  canvas: HTMLCanvasElement,
  callbacks: CircuitCallbacks,
): CircuitEngine;
```

Entrada del registro:

```ts
// lib/games/registry.ts
"circuit-runner": {
  Canvas: CircuitRunnerCanvas,
  initialSnapshot: { score: 0, lives: 3, level: 1, phase: "playing" },
  touch: { up: {}, down: {}, left: {}, right: {} },
},
```

Sin `hasSkins` (lo activa `skin-designer`). Sin `repeat` en la cruceta: cada toque es un salto, como cada pulsación de tecla.

Fila del catálogo (migración, valores literales; `short`/`long` son propuesta, pendientes de confirmar):

```sql
insert into public.games (id, title, short, long, cat, cover, color, sort_order)
values (
  'circuit-runner',
  'CIRCUIT RUNNER',
  'Cruza la placa base sin quemar el bit.',
  'Guía a un bit de datos desde el puerto de entrada hasta los puertos de salida. Esquiva los paquetes del bus de datos y salta sobre pulsos y relés para cruzar el sustrato de cobre sin provocar un cortocircuito. Llena los cinco puertos para subir de nivel: cada nivel acelera el tráfico y te deja menos energía. Tres vidas.',
  'ARCADE',
  'cover-circuit',
  'cyan',
  13
);
```

`sort_order = 13` es el previsto (`snake` es el 12). Se confirma con `execute_sql` antes de crear la migración; si está ocupado se usa el siguiente libre.

### Constantes del juego

- `W = 800`, `H = 600`, `CELL = 40`, `COLS = 20`, `ROWS = 15`.
- Filas: `ROW_PORTS = 0`, sustrato `1..5`, `ROW_SINK = 6`, bus `7..12`, `ROW_START = 13`, `ROW_ENERGY = 14` (no jugable: el bit nunca entra; `down` desde la 13 se ignora).
- Bit inicial: `col 9`, `row 13`.
- Puertos (fila 0): 5 puertos de 2 casillas que empiezan en las columnas `1, 5, 9, 13, 17`. El resto de la fila 0 es pared.
- Salto: `HOP_MS = 120`. Durante el salto el bit se interpola de `from` a `to` y se dibuja un 15 % más grande en la mitad del salto.
- `MAX_DT = 0.05` s (50 ms), como los demás motores.
- Pista circular de carriles: `TRACK = 24` casillas (columnas `-4 .. 20`). Una entidad que sale por un lado reaparece por el otro: `col` se mantiene en `[-4, 20)` sumando o restando 24.
- Escala de velocidad: `speedFactor(level) = 1 + 0.15 × (min(level, 8) − 1)` (×1 en el nivel 1, ×2,05 desde el nivel 8).
- Energía por cruce: `energyFor(level) = max(8, 16 − level)` s (15 s en el nivel 1, mínimo 8 s).
- Relés: ciclo de 4,5 s = 3 s encendido + 1,5 s apagado; los últimos 0,5 s encendido parpadean (aviso, 8 Hz). Mientras parpadean **sí** sostienen.
- Destello de muerte: 400 ms en los que el bit se dibuja en rojo y la entrada se ignora; después reaparece. Los carriles siguen moviéndose.

Carriles (velocidades a nivel 1 en casillas/s; `n` entidades repartidas a intervalos `TRACK / n`):

| Fila | Zona     | Tipo   | Ancho | n | Dir | Vel. | Notas                                                         |
| ---- | -------- | ------ | ----- | - | --- | ---- | ------------------------------------------------------------- |
| 1    | Sustrato | pulse  | 4     | 3 | +1  | 1.5  |                                                               |
| 2    | Sustrato | relay  | 2     | 4 | −1  | 2.0  | El grupo 0 hace ciclo; desde el nivel 3 también el grupo 2.   |
| 3    | Sustrato | pulse  | 3     | 3 | +1  | 2.5  |                                                               |
| 4    | Sustrato | relay  | 3     | 3 | −1  | 1.8  | El grupo 0 hace ciclo; desde el nivel 3 también el grupo 2.   |
| 5    | Sustrato | pulse  | 2     | 4 | +1  | 3.0  |                                                               |
| 7    | Bus      | burst  | 3     | 2 | −1  | 2.0  |                                                               |
| 8    | Bus      | packet | 1     | 4 | +1  | 3.5  |                                                               |
| 9    | Bus      | burst  | 2     | 3 | −1  | 2.5  |                                                               |
| 10   | Bus      | packet | 1     | 3 | +1  | 4.0  |                                                               |
| 11   | Bus      | burst  | 2     | 3 | −1  | 1.8  |                                                               |
| 12   | Bus      | packet | 1     | 3 | +1  | 2.2  |                                                               |

Los relés que hacen ciclo arrancan con desfases distintos (grupo 0 en 0 s, grupo 2 en 2,25 s) para que no se apaguen a la vez.

### Reglas

- **Salto:** una dirección de `input`/teclado con el bit quieto inicia el salto. Durante un salto, la última dirección pulsada queda en el búfer (1 hueco, la nueva sobrescribe) y se ejecuta al terminar. Un salto lateral que dejaría el centro del bit fuera de `[0, COLS)` se ignora.
- **Al aterrizar:** en filas que no son del sustrato, `col = round(col)` limitado a `0..COLS-1`. En el sustrato `col` conserva el decimal.
- **Bus (cada frame, bit quieto):** muere si el intervalo `[col + 0.15, col + 0.85]` se solapa con `[e.col, e.col + e.width)` de una entidad de su fila.
- **Sustrato (cada frame, bit quieto):** busca la entidad de su fila que contiene el centro `col + 0.5`. Si no hay ninguna, o es un relé apagado → cortocircuito. Si la hay, el bit se desplaza con ella (`col += speed × dir × dt`). Si el centro sale de `[0, COLS)` → muerte.
- **Fila 0 (al aterrizar):** si el centro cae en un puerto libre → se ocupa, `+50 + floor(energía restante) × 10` y el bit reaparece en la salida. Puerto ocupado o pared → muerte.
- **Ronda:** al ocupar el 5.º puerto, `+200`, `level + 1`, puertos vacíos y carriles reconstruidos con el nuevo nivel.
- **Puntos por avance:** `+10` cada vez que el bit alcanza una fila más alta que la mejor del cruce actual (se reinicia en cada reaparición).
- **Energía:** se reinicia a `energyFor(level)` en cada reaparición (inicio, puerto ocupado, muerte, ronda nueva). Llega a 0 → muerte.
- **Muerte:** `lives − 1` y destello. Con `lives > 0`, el bit reaparece en `(9, 13)` y los puertos ocupados se mantienen. Con `lives = 0` → `phase = "gameover"`, `onGameOver(score)` **una sola vez**; el tablero queda dibujado pero no avanza y la entrada se ignora.
- **Puntuación:** entera, limitada a 9 999 999.

### Convenciones (igual que SPEC 09 y 10)

- Sin estado global de módulo: todo en la closure de `createCircuitRunnerEngine` (Strict Mode).
- `onChange` solo ante cambios reales del snapshot, nunca por frame.
- Teclado por `event.code` (`ArrowUp/Down/Left/Right`, `KeyW/A/S/D`) → `GameAction` → la misma función interna que `input()`. Se ignoran los `keydown` cuyo `target` sea `input`/`textarea`/`select` y los que llevan `Ctrl`/`Alt`/`Meta`. `preventDefault` solo de las teclas de juego mientras se juega.
- `P` y `Esc` no hacen nada en el motor: la pausa es el botón de la plataforma.
- `pause()` congela la lógica; al reanudar se reinicia la referencia de tiempo (el `dt` no incluye la pausa). `input()` no tiene efecto en pausa ni tras `gameover`.
- Las funciones de dibujo reciben `ctx` y la paleta por parámetro. Todos los colores salen de un único objeto `PALETTE` en `constants.ts` (tipo `CircuitPalette`), para que `skin-designer` lo convierta en `SKINS`.

### Paleta inicial (fondo oscuro)

| Elemento                    | Color                                                              |
| --------------------------- | ------------------------------------------------------------------ |
| Fondo general               | `#05080f`                                                          |
| Bus de datos                | `#0b0f1a` con líneas de carril discontinuas `#00f5ff` al 20 %      |
| Sustrato                    | `#0a1712` con pistas horizontales `#b87333` al 30 %                |
| Disipador y entrada         | `#141d33` con aletas `#2a3a5e`                                     |
| Pared fila 0 / puertos      | `#0d1b2a` / interior `#02040a` con borde `#ffd166`                 |
| Paquete                     | `#ff2e88` con franja de cabecera `#ffd1e3`                         |
| Ráfaga                      | `#ffd166`, segmentos separados por `#05080f`                       |
| Pulso                       | `#00f5ff` con `shadowBlur` 10                                      |
| Relé encendido / apagado    | `#00ff88` / solo contorno `#00ff88` al 25 %                        |
| Bit                         | rombo 28×28 `#e6fbff` con núcleo `#00f5ff`; muerte `#ff3b3b`       |
| Barra de energía            | `#00ff88` (> 50 %), `#ffd166` (> 25 %), `#ff3b3b` (≤ 25 %)         |

---

## Implementation plan

Antes del paso 1: leer en `node_modules/next/dist/docs/` la guía de Client Components y, para el paso 7, la de `generateStaticParams`/`cacheComponents` (Next.js 16).

1. **Tipos y constantes.** Crear `lib/games/circuit-runner/types.ts` y `constants.ts` (dimensiones, filas, puertos, tabla de carriles como datos, `speedFactor`, `energyFor`, tiempos y `PALETTE`). *Tutorial: paso 2.* Verificación: `npx tsc --noEmit` sin errores.
2. **Entidades.** Crear `lib/games/circuit-runner/entities.ts`, puro y sin `any`: `buildLanes(level)`, `moveLanes(lanes, dt)`, `relayOn(entity, t)`, `hitsTraffic(bit, lanes)`, `getSupport(bit, lanes, t)`, `portAt(col)` y las funciones de dibujo (`drawBoard`, `drawLanes`, `drawPorts`, `drawBit`, `drawEnergy`). *Tutorial: pasos 3 y 5.* Verificación: `tsc` sin errores; en consola, `buildLanes(1)` da 11 carriles con ≥ 2 entidades y huecos.
3. **Motor.** Crear `lib/games/circuit-runner/engine.ts` con `createCircuitRunnerEngine`: estado en closure, bucle `requestAnimationFrame` con `dt` limitado, salto + búfer, soporte y arrastre, energía, puertos, ronda (`completeRound`), muerte (`killBit`), teclado, `input()` y la API completa. *Tutorial: pasos 4, 6 y 7.* Verificación: `tsc` sin errores.
4. **Componente de canvas.** Crear `components/games/circuit-runner-canvas.tsx` (`"use client"`), igual que `snake-canvas.tsx`: `<canvas width={800} height={600}>` al 100 %, motor creado en `useEffect`, `start()` y `destroy()` en el cleanup, callbacks en refs, tipado contra `GameCanvasProps` (ignora `skin`). *Tutorial: parte de `FroggerGame.tsx` y el `dynamic` de la play-page.* Verificación: `tsc` sin errores.
5. **Registro.** Añadir `circuit-runner` a `REAL_GAMES` con `touch`. `game-player.tsx` no cambia. *Tutorial: paso 8 (aquí no hay play-page).* Verificación: `/juegos/asteroides/jugar`, `tetris`, `arkanoid` y `snake` siguen igual; `/juegos/ranaria/jugar` sigue simulado.
6. **Portada.** Con `/frontend-design`, crear `.cover-circuit` (+ `::after`) en `app/globals.css`, siguiendo el estilo de las demás `cover-*`: pistas de circuito y un punto cian, solo con CSS. Verificación: se ve en una card de prueba sin romper otras portadas.
7. **Migración.** Confirmar el `sort_order` libre con `execute_sql`, crear `supabase/migrations/<timestamp>_add_game_circuit-runner.sql`, aplicarla con `apply_migration` (nombre del archivo = versión de `list_migrations`) y regenerar `lib/supabase/database.types.ts`. *Tutorial: paso 1.* Verificación: la fila existe, `get_advisors` (security) limpio y `/juegos/circuit-runner` responde 200.
8. **Guardado y leaderboard.** Jugar, guardar `AAA` y confirmar la fila con `execute_sql`; `/salon?juego=circuit-runner` y `/juegos/circuit-runner` la muestran con `best`/`plays` reales.
9. **Verificación final.** `grep` sin `document.getElementById`, `Audio` ni globales de módulo en `lib/games/circuit-runner/`; `npm run lint` y `npm run build` sin errores. *Tutorial: paso 9.*

---

## Acceptance criteria

Comunes (igual que SPEC 09):

- [ ] `npm run build` y `npm run lint` terminan sin errores.
- [ ] `circuit-runner` aparece en `/games` con título, portada `cover-circuit` y color `cyan`.
- [ ] `/juegos/circuit-runner/jugar` carga sin errores de hidratación ni de consola.
- [ ] El HUD de la plataforma (Puntuación, Vidas, Nivel) refleja el motor en tiempo real; empieza en 0 / 3 / 1.
- [ ] «PAUSA» congela el juego (carriles, energía y relés); «REANUDAR» continúa sin saltos de tiempo.
- [ ] `P` y `Esc` no pausan el juego por su cuenta.
- [ ] «FIN» abre el modal con el score acumulado; al perder la última vida se abre «FIN DEL JUEGO» con el score real.
- [ ] «JUGAR DE NUEVO» reinicia a 0 / 3 / 1 con puertos vacíos.
- [ ] Escribir en el campo de iniciales (incluidas `W`, `A`, `S`, `D`) no mueve el bit.
- [ ] «SALIR» vuelve a `/juegos/circuit-runner` y las teclas ya no tienen efecto (listeners eliminados).
- [ ] Con React Strict Mode solo hay un bucle y un conjunto de listeners.
- [ ] Guardar `abc` crea una fila en `scores` con `game_id = 'circuit-runner'`, `player_name = 'ABC'` y el score real; doble clic crea una sola fila.
- [ ] `/salon?juego=circuit-runner` y `/juegos/circuit-runner` muestran la puntuación al recargar.
- [ ] Los demás juegos reales y simulados (incluido `ranaria`) no cambian; la fila `ranaria` de `games` no se modifica.
- [ ] `list_migrations` muestra la migración; `get_advisors` (security) sin avisos nuevos.
- [ ] En un dispositivo táctil, la cruceta mueve el bit un salto por toque; A y B aparecen deshabilitados.
- [ ] Ninguna ruta existente devuelve 500.

Específicos del juego (equivalentes a los del tutorial):

- [ ] El canvas es 800×600 y se distinguen las zonas: puertos, sustrato, disipador, bus, entrada y barra de energía.
- [ ] El bit aparece en la columna 9 de la fila 13 al empezar.
- [ ] Cada pulsación mueve el bit exactamente una casilla con una animación de 120 ms; una pulsación durante el salto se ejecuta al terminar.
- [ ] El bit no puede salir por los bordes laterales saltando ni bajar a la fila 14.
- [ ] Paquetes y ráfagas se mueven en bucle por sus carriles y reaparecen por el lado opuesto.
- [ ] Pulsos y relés se mueven en bucle y llevan al bit encima.
- [ ] Los relés con ciclo parpadean 0,5 s y se apagan 1,5 s cada 4,5 s.
- [ ] El bit muere al tocar un paquete o una ráfaga.
- [ ] El bit muere al aterrizar en el sustrato sin plataforma (cortocircuito).
- [ ] El bit muere si el relé que lo sostiene se apaga.
- [ ] El bit muere si una plataforma lo arrastra fuera del borde.
- [ ] El bit muere al agotarse la energía.
- [ ] Al morir, Vidas baja en 1, hay un destello rojo de 400 ms y el bit reaparece en la entrada.
- [ ] Al entrar en un puerto libre, el puerto queda marcado y la puntuación sube `50 + energía × 10`.
- [ ] Entrar en un puerto ocupado o en la pared de la fila 0 mata.
- [ ] Al llenar los 5 puertos se suman 200, el nivel sube en 1 y los puertos se vacían.
- [ ] La velocidad de los carriles aumenta con el nivel (+15 % por nivel hasta el 8).
- [ ] La energía disponible baja con el nivel (15 s en el nivel 1, mínimo 8 s).
- [ ] Avanzar a una fila más alta que la mejor del cruce suma 10; volver a ella no suma otra vez.
- [ ] Con 0 vidas, `onGameOver` se emite una sola vez y el bit deja de responder.
- [ ] La barra de energía se dibuja en la fila 14 y cambia de verde a amarillo y a rojo.

---

## Decisions

- **Sí:** juego original del género «cruzar carriles» en vez del clon del tutorial (decisión del usuario, opción B). Mismas mecánicas base para mantener la equivalencia 1:1 con el vídeo; nombre, ambientación, dibujo y distribución propios.
- **Sí:** `circuit-runner` como slug y CIRCUIT RUNNER como título (decisión del usuario).
- **Sí:** canvas 800×600, rejilla 20×15, como Snake. El 640×560 del tutorial no es 4:3 y dejaría barras en `.crt-screen`.
- **Sí:** 5 carriles de sustrato y 6 de bus (el tutorial invierte esas cifras) y barra de energía abajo, en su propia fila. *(decisión del agente, pendiente de revisar)*
- **Sí:** color `cyan` en vez de `lime`: el CHECK de `games.color` solo admite cyan/magenta/green/yellow.
- **Sí:** portada propia `.cover-circuit` en lugar de reutilizar `cover-rana`, para no confundirlo con el mock `ranaria`. *(decisión del agente, pendiente de revisar)*
- **Sí:** sin HUD interno salvo la barra de energía. La energía no está en `GameSnapshot` y solo se ve dentro del canvas; puntuación, vidas y nivel los muestra la plataforma (convención del SPEC 09 y HUD compacto del SPEC 10).
- **Sí:** la energía se reinicia en cada reaparición (no una vez por ronda). Con 15 s por ronda sería imposible llenar 5 puertos. *(decisión del agente, pendiente de revisar)*
- **Sí:** `+10` por fila nueva **por cruce**, no por ronda. *(decisión del agente, pendiente de revisar)*
- **Sí:** aviso de parpadeo antes de que un relé se apague y destello de 400 ms al morir. Dan legibilidad sin entrar en las animaciones elaboradas que quedan fuera. *(decisión del agente, pendiente de revisar)*
- **Sí:** tabla de carriles, velocidades, `TRACK = 24`, `speedFactor` lineal con tope en el nivel 8 y `energyFor` como datos de este spec. *(decisión del agente, pendiente de revisar)*
- **Sí:** mando táctil con cruceta sin repetición: el SPEC 10 lo exige a todo juego real y `mobile-porter` lo revisará.
- **Sí:** paleta única en `constants.ts`; los 3 skins los crea `skin-designer` en la fase 6.
- **Sí:** textos `short`/`long` propuestos por este spec, pendientes de confirmar.
- **No:** play-page propia, `dynamic(..., { ssr: false })` ni `localStorage` para el nombre: la plataforma ya resuelve todo eso.
- **No:** firewall, bonus en los puertos ni plataformas trampa: van a un spec secundario, igual que los extras del tutorial.
- **No:** modificar `ranaria` ni la home.

---

## Risks

| Riesgo                                                                       | Mitigación                                                                                       |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Strict Mode deja bucles o listeners duplicados.                              | `destroy()` y criterio de aceptación específico.                                                 |
| Teclas desde el input de iniciales mueven el bit.                            | El motor ignora `keydown` de campos de formulario.                                               |
| `setState` por frame degrada el reproductor.                                 | `onChange` solo ante cambios; callbacks en refs.                                                 |
| El bit arrastrado con `col` decimal cae entre dos casillas al volver al bus. | `round(col)` al aterrizar fuera del sustrato.                                                    |
| Colisiones injustas en los bordes de un paquete.                             | Margen de 0,15 casillas a cada lado del bit en el bus.                                           |
| Un carril queda sin hueco atravesable o sin plataforma alcanzable.           | Tabla de carriles fija con huecos ≥ 2 casillas en el bus y plataformas ≥ 2 en el sustrato.       |
| La dificultad no está bien calibrada.                                        | Valores agrupados en `constants.ts`; ajustarlos es cambiar datos, no lógica.                     |
| Nombre de migración distinto a la versión registrada en Supabase.            | Comprobar con `list_migrations` y renombrar el archivo.                                          |
| `sort_order` ocupado.                                                        | Comprobarlo con `execute_sql` antes del paso 7.                                                  |
| El juego nuevo no se prerrenderiza en `/juegos/[id]`.                        | Aplicar la migración antes de `npm run build`.                                                   |
| Se confunde con el mock `ranaria`.                                           | Nombre, portada y textos distintos; `ranaria` se resolverá en otro spec.                         |

---

## What is **not** in this spec

- Skins (los crea `skin-designer`) y ajustes responsive (los revisa `mobile-porter`).
- Animaciones de muerte elaboradas, sonido y música.
- Firewall, bonus en puertos, plataformas trampa u otras variantes.
- Cambios en `scores`, Auth, anti-trampas, realtime.
- Retirar o modificar `ranaria`; cambios en la home.
- Tests automatizados.

Cada uno de ellos, si se aborda, va en su propio spec.
