# SPEC 10 — Controles táctiles y layout móvil del player

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 07, SPEC 08, SPEC 09 (motores reales y registro `REAL_GAMES`)
> **Date:** 2026-12-02
> **Objective:** Hacer jugables los juegos reales en móviles con pantalla táctil mediante un mando virtual común (cruceta + botones A/B) bajo el canvas, con un layout vertical del player que deja el canvas arriba y una barra de HUD compacta.

---

## Por qué existe este spec

Los cuatro juegos reales (`asteroides`, `tetris`, `arkanoid`, `snake`) solo aceptan teclado: cada motor escucha `keydown`/`keyup` en `window`. En un móvil el canvas se ve, pero no se puede jugar. Además, el layout actual del player en un teléfono vertical (captura de un Android sobre `/juegos/asteroides/jugar`) apila la cabecera del sitio, un HUD de tres filas con PAUSA/FIN/SALIR y el canvas, que queda a media pantalla y sin sitio para controles.

El diseño acordado con el usuario: el canvas ocupa la parte de arriba, y debajo hay un pequeño mando simulado igual para todos los juegos, con flechas direccionales y dos botones de acción (A y B), porque ningún juego actual necesita más de dos.

La entrada táctil no se simula con eventos de teclado falsos. Cada motor expone una API tipada `input(action, pressed)` y teclado y táctil acaban en la misma función interna.

---

## Scope

**In:**

- Tipo común de acciones `GameAction` (`"up" | "down" | "left" | "right" | "a" | "b"`) y método opcional `GameEngine.input?(action, pressed)` en `lib/games/registry.ts`.
- Configuración táctil por juego en `REAL_GAMES` (`touch`): qué acciones usa, qué etiqueta lleva cada botón y qué acciones se auto-repiten al mantener pulsado.
- Refactor de la entrada en los cuatro motores (`lib/games/{asteroids,tetris,arkanoid,snake}/engine.ts`): el teclado traduce tecla → `GameAction` y llama a la misma función que `input()`. El comportamiento con teclado no cambia.
- Mapeo de acciones por juego (tabla en Data model): Asteroides ←→ girar, ↑ empuje, A disparo; Tetris ←→ mover, ↓ caída suave, ↑ y A rotar, B caída rápida; Arkanoid ←→ pala; Snake cruceta.
- Componente cliente nuevo `components/touch-pad.tsx`: cruceta de 4 direcciones a la izquierda y botones A/B a la derecha, idéntico en todos los juegos. Los botones que un juego no usa se pintan deshabilitados (atenuados), no se ocultan.
- Pointer Events con multitáctil (cruceta y A pulsados a la vez), captura del puntero por botón y liberación en `pointerup`, `pointercancel` y `lostpointercapture`.
- Auto-repetición de acciones discretas al mantener pulsado: primera repetición a los 170 ms y luego cada 50 ms (constantes en `lib/games/touch.ts`).
- Visibilidad automática solo con `(pointer: coarse)`, resuelta en CSS (sin estado ni `localStorage`). En escritorio nada cambia.
- Layout móvil vertical de `/juegos/[id]/jugar` con puntero táctil: barra de HUD compacta (PTS · VIDAS · NIVEL + botones ⏸ pausa, ✕ fin y ☰ menú), canvas debajo a todo el ancho y mando debajo del canvas. Ocultos: la cabecera del sitio (`.av-nav`), el footer del layout y la barra inferior del CRT (`.crt-bottom`).
- Menú ☰: panel con el selector de SKIN (si el juego tiene skins) y SALIR. Al abrirlo el juego se pausa. Al cerrarlo sigue en pausa hasta que el jugador pulse ⏸.
- Bloqueo de gestos del navegador en canvas y mando: `touch-action: none`, sin selección de texto, sin menú contextual por pulsación larga y sin zoom por doble toque.
- Juegos simulados en móvil: mismo layout (barra compacta + canvas) sin mando, porque no aceptan entrada.
- El modal de fin de partida (iniciales + GUARDAR PUNTUACIÓN) sigue siendo usable en móvil con el teclado del sistema.

**Out of scope (para specs futuros):**

- Gestos por juego (swipe en Snake/Tetris, arrastrar la pala en Arkanoid).
- Layout horizontal específico (mando a los lados del canvas). En apaisado se aplica el mismo layout vertical, con scroll si no cabe.
- Interruptor manual para mostrar/ocultar el mando y su persistencia.
- Botones START/SELECT dentro del mando.
- Vibración háptica (`navigator.vibrate`).
- Fullscreen API y bloqueo de orientación.
- Gamepad físico (Gamepad API).
- Cambios en mecánicas, puntuación, skins, migraciones o base de datos.
- Cambios en el resto de rutas (home, biblioteca, detalle, salón) más allá de lo que ya sean responsive.
- Configuración de `allowedDevOrigins` para probar el servidor de desarrollo desde la red local (cambio local sin commitear en `next.config.ts`; no forma parte de este spec).
- Tests automatizados (no hay runner configurado).

---

## Data model

Contrato común en `lib/games/registry.ts`:

```ts
/** Acciones lógicas comunes a teclado y mando táctil. */
export type GameAction = "up" | "down" | "left" | "right" | "a" | "b";

export interface GameEngine {
  // ...start/pause/resume/restart/end/destroy/setSkin? sin cambios
  /**
   * Entrada lógica. pressed=true al pulsar (y en cada auto-repetición),
   * pressed=false al soltar. Se ignora si el juego está en pausa o no está jugando.
   */
  input?(action: GameAction, pressed: boolean): void;
}

export interface TouchButton {
  /** Texto corto del botón A/B (p. ej. "FUEGO"); para la cruceta se ignora. */
  label?: string;
  /** true → el mando repite pressed=true mientras se mantiene pulsado. */
  repeat?: boolean;
}

/** Acciones que usa el juego. Las ausentes se pintan deshabilitadas. */
export type TouchLayout = Partial<Record<GameAction, TouchButton>>;

// Nueva propiedad obligatoria en cada entrada de REAL_GAMES:
//   touch: TouchLayout;
```

Constantes en `lib/games/touch.ts`:

```ts
export const TOUCH_REPEAT_DELAY_MS = 170;
export const TOUCH_REPEAT_INTERVAL_MS = 50;
```

Mapeo por juego (teclado actual → acción → `touch`):

| Juego        | Acción  | Teclado          | Efecto                   | `touch`              |
| ------------ | ------- | ---------------- | ------------------------ | -------------------- |
| `asteroides` | `left`  | `ArrowLeft`      | girar (continuo)         | `{}`                 |
|              | `right` | `ArrowRight`     | girar (continuo)         | `{}`                 |
|              | `up`    | `ArrowUp`        | empuje (continuo)        | `{}`                 |
|              | `a`     | `Space`          | un disparo por pulsación | `{ label: "FUEGO" }` |
|              | `down`  | —                | sin uso (deshabilitado)  | —                    |
|              | `b`     | —                | sin uso (deshabilitado)  | —                    |
| `tetris`     | `left`  | `ArrowLeft`      | mover 1 columna          | `{ repeat: true }`   |
|              | `right` | `ArrowRight`     | mover 1 columna          | `{ repeat: true }`   |
|              | `down`  | `ArrowDown`      | caída suave 1 fila       | `{ repeat: true }`   |
|              | `up`    | `ArrowUp`        | rotar                    | `{}`                 |
|              | `a`     | `KeyX`           | rotar                    | `{ label: "ROTAR" }` |
|              | `b`     | `Space`          | caída rápida             | `{ label: "CAÍDA" }` |
| `arkanoid`   | `left`  | `ArrowLeft`      | mover pala (continuo)    | `{}`                 |
|              | `right` | `ArrowRight`     | mover pala (continuo)    | `{}`                 |
|              | resto   | —                | sin uso (deshabilitado)  | —                    |
| `snake`      | `up`    | `ArrowUp`/`W`    | encolar dirección        | `{}`                 |
|              | `down`  | `ArrowDown`/`S`  | encolar dirección        | `{}`                 |
|              | `left`  | `ArrowLeft`/`A`  | encolar dirección        | `{}`                 |
|              | `right` | `ArrowRight`/`D` | encolar dirección        | `{}`                 |
|              | `a`/`b` | —                | sin uso (deshabilitado)  | —                    |

Semántica:

- Acciones **continuas** (girar, empuje, pala): `pressed=true` activa el estado, `pressed=false` lo desactiva. Sin `repeat`.
- Acciones **discretas** (mover/rotar/caer en Tetris, disparo, dirección en Snake): actúan en cada `pressed=true`. `pressed=false` no hace nada (salvo limpiar el «recién pulsado» de Asteroides).
- `pause()`, `restart()`, `end()` y la pérdida de foco (`blur`) siguen limpiando el estado de entrada como ahora.

Clases CSS nuevas en `app/globals.css`: `.player-hud-compact`, `.player-menu`, `.touch-pad`, `.touch-dpad`, `.touch-btn`, `.touch-btn-a`, `.touch-btn-b`. El footer de `app/layout.tsx` recibe `className="av-footer"` para poder ocultarlo.

No hay cambios en Supabase, `scores`, `games` ni `localStorage`.

---

## Implementation plan

1. **Contrato.** Añadir `GameAction`, `TouchButton`, `TouchLayout`, `GameEngine.input?` y la propiedad `touch` en `lib/games/registry.ts`, con el `touch` de los cuatro juegos según la tabla. Crear `lib/games/touch.ts` con las constantes de repetición. `tsc` y lint en verde; el juego no cambia.
2. **Snake.** Extraer la entrada a `applyAction(action, pressed)`; `onKeyDown` traduce `KEY_TO_DIR` → acción y la llama; exponer `input`. Verificar con teclado que se juega igual.
3. **Arkanoid.** Igual: `keys.left/right` se actualizan desde `applyAction`; `keydown`/`keyup` traducen `e.key`; exponer `input`. Verificar con teclado.
4. **Asteroides.** Igual: estado de acciones continuas (`left/right/up`) y «recién pulsado» para `a`; el `update` lee ese estado en vez de `keys["ArrowLeft"]`; exponer `input`. Verificar con teclado (un disparo por pulsación de `Space`).
5. **Tetris.** Igual: el `switch` de `onKeyDown` pasa a `applyAction`; `ArrowUp` y `KeyX` → rotar, `Space` → `b`; exponer `input`. Verificar con teclado.
6. **Mando.** Crear `components/touch-pad.tsx` (`"use client"`), props `{ layout: TouchLayout; onAction: (action: GameAction, pressed: boolean) => void; disabled: boolean }`. Pointer Events por botón con `setPointerCapture`, liberación en `pointerup`/`pointercancel`/`lostpointercapture`, auto-repetición con las constantes, `onContextMenu` con `preventDefault`, `aria-label` en cada botón («Arriba», «Izquierda», «Botón A: FUEGO»…). Al pasar `disabled` a `true` libera todas las acciones pulsadas. Estilos en `globals.css`, visibles solo en `@media (pointer: coarse)`.
7. **Integración en el player.** En `components/game-player.tsx`, debajo de `.crt`, renderizar `<TouchPad>` solo para juegos reales, con `onAction` → `engineRef.current?.input?.(…)` y `disabled` cuando `paused || over`.
8. **HUD compacto y menú.** Añadir `.player-hud-compact` (PTS · VIDAS · NIVEL, ⏸, ✕, ☰) y el panel `.player-menu` (SKIN si `hasSkins`, SALIR). Abrir el menú pausa el juego. Con `(pointer: coarse)` se oculta `.player-hud` y se muestra la compacta; en escritorio al revés.
9. **Layout móvil.** En `@media (pointer: coarse)`: ocultar `.av-nav`, `.av-footer` y `.crt-bottom` cuando la página contiene `.av-player` (`body:has(.av-player)`), reducir márgenes/padding de `.av-player` y `.crt`, y aplicar `touch-action: none` y `user-select: none` a `.crt-screen` y `.touch-pad`. Añadir `className="av-footer"` al footer de `app/layout.tsx`.
10. **Cierre.** Verificar en Playwright con emulación táctil y en un móvil real (ver criterios), y marcar el spec como `Implementado`.

---

## Acceptance criteria

### Contrato y motores

- [ ] `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] Las cuatro entradas de `REAL_GAMES` tienen `touch` y sus motores implementan `input`.
- [ ] Con teclado en escritorio, los cuatro juegos responden exactamente igual que antes del spec (mismas teclas, un disparo por pulsación de `Space` en Asteroides, rotación con `↑` y `X` en Tetris).
- [ ] `input(...)` no tiene efecto con el juego en pausa ni tras el fin de partida.

### Mando táctil

- [ ] Con emulación táctil (`pointer: coarse`) el mando aparece debajo del canvas en los cuatro juegos reales, con la misma forma en todos.
- [ ] Sin emulación táctil (escritorio) el mando no es visible y el HUD es el actual.
- [ ] Los botones que el juego no usa aparecen atenuados y no hacen nada (p. ej. A y B en Snake, ↑ ↓ A B en Arkanoid).
- [ ] Snake: tocar cada flecha cambia la dirección de la serpiente.
- [ ] Arkanoid: mantener ← mueve la pala de forma continua y se detiene al soltar.
- [ ] Asteroides: mantener ↑ empuja la nave; un toque en A dispara una sola vez; ← y A pulsados a la vez giran y disparan (multitáctil).
- [ ] Tetris: mantener → mueve la pieza varias columnas (auto-repetición); A rota; B hace caída rápida.
- [ ] Deslizar el dedo fuera de un botón o que el sistema cancele el toque libera la acción (la nave deja de girar, la pala se detiene).
- [ ] Mantener pulsado el mando o el canvas no hace scroll, zoom, selección de texto ni abre el menú contextual.

### Layout móvil

- [ ] A 390×844 con emulación táctil, en `/juegos/asteroides/jugar`, la barra compacta, el canvas completo y el mando caben en la pantalla sin scroll vertical.
- [ ] En esa vista no se muestran la cabecera del sitio, el footer ni la barra «SEÑAL OK · 60 HZ».
- [ ] La barra compacta muestra puntuación, vidas y nivel actualizados en tiempo real.
- [ ] ⏸ pausa y reanuda; ✕ termina la partida y abre el modal de fin.
- [ ] ☰ abre un panel con SKIN (cambiar el skin se aplica en caliente) y SALIR (vuelve a `/juegos/[id]`); abrirlo pausa el juego.
- [ ] En un juego simulado (p. ej. `/juegos/rocas/jugar`) con emulación táctil se ve la barra compacta y el canvas, sin mando.
- [ ] El modal de fin de partida permite escribir las iniciales con el teclado del sistema y pulsar GUARDAR PUNTUACIÓN; la puntuación aparece en `/salon?juego=<id>`.

### Verificación

- [ ] Capturas de Playwright con emulación táctil (CDP `Emulation.setTouchEmulationEnabled` + `Emulation.setDeviceMetricsOverride` a 390×844, `mobile: true`) de los cuatro juegos reales y de un simulado en `.playwright-mcp/mobile/`.
- [ ] Captura de escritorio (1280×800) de un juego real que muestre el HUD actual sin mando.
- [ ] Prueba manual en un móvil Android real: una partida completa de cada juego real usando solo el mando, sin errores en consola.

---

## Decisions

- **Sí:** mando virtual único (cruceta + A/B) para todos los juegos. Diseño pedido por el usuario: uniforme y predecible.
- **No:** gestos por juego (swipe, arrastre). Cuatro implementaciones distintas; candidato a un spec de pulido.
- **Sí:** dos botones de acción. Ningún juego actual necesita más (el boceto tenía cuatro, pero el usuario fijó dos).
- **Sí:** botones sin uso atenuados, no ocultos. El mando mantiene la misma forma en todos los juegos.
- **Sí:** API tipada `GameEngine.input(action, pressed)`. Teclado y táctil comparten la lógica y `tsc` verifica el contrato.
- **No:** despachar `KeyboardEvent` sintéticos. Acopla el táctil a códigos de tecla (Arkanoid usa `e.key`, el resto `e.code`) y es frágil.
- **Sí:** `input` opcional en `GameEngine`. Un juego real futuro puede registrarse antes de tener táctil; `touch` sí es obligatorio en `REAL_GAMES` para que el mando sepa qué pintar.
- **Sí:** auto-repetición 170 ms / 50 ms solo en acciones marcadas `repeat`. Imita la repetición del teclado en Tetris sin afectar a las acciones continuas.
- **Sí:** visibilidad por `@media (pointer: coarse)` en CSS. Sin estado, sin parpadeo de hidratación y sin `localStorage`.
- **No:** interruptor manual del mando. Innecesario mientras la detección automática funcione; queda para otro spec si hace falta (tablets con teclado).
- **Sí:** HUD compacto de una fila con ⏸ ✕ ☰; skin y SALIR dentro del menú ☰, que pausa el juego. Deja el canvas arriba del todo, como en el boceto.
- **Sí:** ocultar cabecera, footer y barra CRT durante la partida en táctil (`body:has(.av-player)`). Canvas y mando caben sin scroll.
- **Sí:** juegos simulados con el mismo layout pero sin mando. No aceptan entrada.
- **No:** layout horizontal, fullscreen, vibración, START/SELECT y gamepad físico. Fuera de alcance acordado.

---

## Risks

| Risk                                                                      | Mitigation                                                                                                       |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Acción «pegada» si se pierde el `pointerup` (notificación, cambio de app) | Liberar en `pointercancel` y `lostpointercapture`; los motores ya limpian el estado en `blur` y `pause()`.       |
| Romper el teclado al refactorizar la entrada de los motores               | Un paso del plan por motor, verificado con teclado antes de seguir; criterio explícito de «igual que antes».     |
| Portátiles táctiles o tablets con ratón no matchean `pointer: coarse`     | Aceptado: se juega con teclado. El interruptor manual queda como spec futuro.                                    |
| `body:has()` no soportado en navegadores antiguos                         | Soportado en Chrome/Safari/Firefox actuales; si falla, solo se ve la cabecera (degradación sin romper el juego). |
| En apaisado canvas + mando no caben en altura                             | Se acepta scroll en apaisado; el layout horizontal queda para otro spec.                                         |
| El teclado del sistema tapa el modal de fin al escribir las iniciales     | Criterio de aceptación específico en móvil real; el modal debe poder desplazarse hasta GUARDAR PUNTUACIÓN.       |
| Playwright no emula `pointer: coarse` solo con redimensionar              | Activar emulación táctil por CDP (`Emulation.setTouchEmulationEnabled`) y validar además en un Android real.     |

---

## What is **not** in this spec

- Gestos por juego (swipe, arrastre de pala).
- Layout horizontal con el mando a los lados.
- Interruptor manual del mando, START/SELECT, vibración, fullscreen y gamepad físico.
- Cambios en mecánicas, puntuación, skins, migraciones o base de datos.
- Configuración de `allowedDevOrigins` para pruebas en red local.

Cada uno de esos, si llega, va en su propio spec.
