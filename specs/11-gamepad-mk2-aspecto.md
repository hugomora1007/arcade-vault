# SPEC 11 — Aspecto del mando táctil «Gamepad MK-II»

> **Status:** Implementado
> **Depends on:** SPEC 10 (controles táctiles y layout móvil del player)
> **Date:** 2026-12-06
> **Objective:** Rediseñar el mando táctil del player para que se vea igual que el componente de referencia `references/gamepad-assets/` (Gamepad MK-II), sin cambiar su comportamiento, su API ni cuándo aparece.

---

## Por qué existe este spec

SPEC 10 dejó un mando funcional (cruceta + A/B) con un estilo provisional: cruceta en cruz continua de 3×3 celdas, B amarillo, A más arriba que B y un panel negro con doble anillo gris. Ahora hay un componente de referencia, el **Gamepad MK-II** (`references/gamepad-assets/gamepad.html` + captura `gamepad-neon.png`), con el aspecto definitivo del mando de Arcade Vault:

- Carcasa con degradado `#1c1c28 → #0c0c14`, borde cian tenue, segundo borde interior (`::before`), trama de puntos (`::after`) y sombra cian difusa.
- Cruceta de **cuatro botones sueltos** con relieve 3D (sombra inferior `0 4px 0`), flechas SVG y un **hub central** con una gema cian en rombo que pulsa (`pulse-led`).
- Botones redondos **B cian** y **A magenta** a la misma altura, con brillo especular, letra en `Press Start 2P` con resplandor y un anillo discontinuo que aparece al pulsar.
- Al pulsar: el botón se hunde (`translateY`) y se ilumina con un glow del color del botón.

Este spec solo cambia el aspecto. La lógica de SPEC 10 (Pointer Events, multitáctil, auto-repetición, liberación por `pointercancel`/`lostpointercapture`, bloqueo de gestos, `disabled` en pausa y fin) se conserva tal cual.

---

## Scope

**In:**

- Reestilizar el mando en `app/globals.css` (bloque «mando táctil») para reproducir la referencia: carcasa, cruceta, hub con gema, botones A/B, estados de pulsado.
- Ajustar el marcado de `components/touch-pad.tsx` lo justo para el nuevo aspecto:
  - Flechas de la cruceta como `<svg>` inline (mismos `path` que la referencia), en lugar de las flechas `clip-path` de `::before`.
  - Hub con un elemento interior para la gema (`.touch-dpad-gem`).
  - Anillo discontinuo (`.touch-ring`) y letra (`.touch-letter`) dentro de cada botón A/B.
  - La cruceta pasa de rejilla 3×3 continua a botones posicionados en absoluto, como `.gp-dpad` / `.dp-*`.
- Colores: **B cian** (`--cyan`) y **A magenta** (`--magenta`), igual que la referencia. Hoy B es amarillo.
- A y B **a la misma altura** (se elimina el desplazamiento vertical de A, `margin-bottom: 30px`). Orden de izquierda a derecha: B, A (sin cambios).
- **Etiquetas por juego bajo A/B** (FUEGO, ROTAR, CAÍDA) se mantienen, reestilizadas para la carcasa nueva (mono, 10 px, `--ink-dim`).
- **Tamaños de la referencia en móvil** (bloque `@media (max-width: 620px)`): cruceta de 144 px con botones de 46 px y paso de 49 px, hub de 46 px, A/B de 64 px, separación A–B de 16 px, carcasa `padding: 12px 14px 10px` y `border-radius: 16px`. Por encima de 620 px de ancho (tablets) se usan las medidas grandes: 156 / 50 / 53 / 74 / 22 px.
- Estado pulsado guiado por el `data-pressed` existente (equivale a `.on` en la referencia): `.dp.on` → `.touch-dir[data-pressed]`, `.ab.on` → `.touch-btn-a/b[data-pressed]`.
- **Botones sin uso** (`:disabled`): se atenúan como hoy (opacidad baja y color `--ink-faint`) sin glow, ni anillo, ni respuesta al toque.
- **Mando en pausa / fin** (`.touch-pad[data-off]`): se mantiene el atenuado global de SPEC 10. La gema del hub deja de pulsar.
- `prefers-reduced-motion: reduce`: sin animación de la gema, sin `transition` y sin hundimiento al pulsar (el glow sí se muestra).
- Las variables de la referencia (`--ab-mid`, `--ab-deep`, `--ab-glow`) viven en las clases del mando, no en `:root`. Se reutilizan los tokens existentes (`--cyan`, `--magenta`, `--ink-dim`, `--ink-faint`, `--pixel`, `--mono`).
- Versionar la referencia `references/gamepad-assets/` (ahora sin seguimiento en git) en la rama del spec.

**Out of scope:**

- Mostrar el mando en escritorio o iluminarlo con el teclado (el `keyMap` y el `keydown` de `gamepad.html` **no** se portan). Sigue visible solo con `(pointer: coarse)`.
- Efectos `:hover` de la referencia (no aplican a táctil).
- Cualquier cambio de comportamiento: acciones, `TouchLayout`, auto-repetición, multitáctil, `GameEngine.input`, motores, `REAL_GAMES`.
- HUD compacto, menú ☰, layout del player y modal de fin (SPEC 10, sin cambios).
- Cargar Google Fonts desde la referencia: las fuentes ya llegan por `next/font` (`--pixel`, `--mono`).
- Que el mando cambie de colores según el skin del juego.
- Layout apaisado específico (sigue con scroll aceptado, como en SPEC 10).
- Tests automatizados (no hay runner).

---

## Data model

Este spec no introduce datos nuevos: ni tipos, ni props, ni `localStorage`, ni base de datos. `TouchPadProps`, `GameAction`, `TouchLayout` y las constantes de `lib/games/touch.ts` no cambian.

Correspondencia de clases (referencia → proyecto):

| Referencia (`gamepad.html`)  | Proyecto (`touch-pad.tsx` / `globals.css`)       |
| ---------------------------- | ------------------------------------------------ |
| `.gp` (+ `::before/::after`) | `.touch-pad` (+ `::before/::after`)              |
| `.gp-body`                   | contenido flex de `.touch-pad` (sin nodo extra)  |
| `.gp-dpad`                   | `.touch-dpad`                                    |
| `.dp`, `.dp-up/right/…`      | `.touch-dir`, `.touch-dir-up/right/…`            |
| `.dp-arrow` (svg)            | `.touch-arrow` (svg)                             |
| `.dp-hub`, `.dp-hub-gem`     | `.touch-dpad-hub`, `.touch-dpad-gem`             |
| `.gp-actions`                | `.touch-actions`                                 |
| `.ab.a`, `.ab.b`             | `.touch-btn-a`, `.touch-btn-b`                   |
| `.ab-letter`, `.ab-ring`     | `.touch-letter`, `.touch-ring`                   |
| `.on` / `:active`            | `[data-pressed]`                                 |
| `@keyframes pulse-led`       | `@keyframes touch-pulse-led`                     |
| —                            | `.touch-label` (etiqueta por juego, se conserva) |

Estructura de la cruceta (móvil ≤ 620 px): contenedor de 144×144 px; cada botón de 46×46 px; `up` en `top:0; left:49px`, `down` en `bottom:0; left:49px`, `left` en `left:0; top:49px`, `right` en `right:0; top:49px`; hub en `top:49px; left:49px`.

---

## Implementation plan

1. **Referencia en git.** Añadir `references/gamepad-assets/` (README, `gamepad.html`, `gamepad-neon.png`) al primer commit de la rama. No se importa nada desde ahí.
2. **Marcado del mando.** En `components/touch-pad.tsx`:
   - Cada botón de la cruceta renderiza su `<svg className="touch-arrow" viewBox="0 0 24 24" aria-hidden="true">` con el `path` de la referencia según la dirección.
   - El hub contiene `<span className="touch-dpad-gem" />`.
   - Cada botón A/B contiene `<span className="touch-ring" aria-hidden="true" />` y `<span className="touch-letter">A|B</span>`.
   - Handlers, `aria-label`, `disabled`, `data-pressed`, `data-off`, `tabIndex` y `useBlockTouchGestures` no cambian.
   - `npx tsc --noEmit` y `npm run lint` en verde; el mando sigue funcionando (aunque aún con el estilo viejo).
3. **Carcasa.** Reescribir `.touch-pad` dentro de `@media (pointer: coarse)` con el degradado, borde, sombras, `::before` (borde interior) y `::after` (trama de puntos) de `.gp`. El contenido va por encima (`z-index: 1`). Se conservan `touch-action`, `user-select`, `-webkit-touch-callout`, `-webkit-tap-highlight-color` y `margin-top`.
4. **Cruceta.** `.touch-dpad` con posicionamiento absoluto; `.touch-dir` con el degradado, borde, relieve y `transition` de `.dp`; `.touch-arrow` 22 px (`currentColor`, `--ink-dim`); hub y gema con `touch-pulse-led`. Estado `[data-pressed]` = `.dp.on` (hundido 3 px, cian, glow interior y exterior, `drop-shadow` en la flecha). Se eliminan las reglas de `.touch-dir::before`.
5. **Botones A/B.** `.touch-btn-a` (magenta) y `.touch-btn-b` (cian) con las variables `--ab-mid/--ab-deep/--ab-glow`, brillo especular, borde `currentColor`, relieve `0 6px 0` y glow. `.touch-letter` en `--pixel` con `text-shadow` del color del botón y `.touch-ring` discontinuo oculto. `[data-pressed]` = `.ab.on` (hundido 4 px, `scale(0.97)`, glow 36 px, anillo visible a `scale(1.08)`). Se elimina `.touch-action-a { margin-bottom }`; `.touch-label` queda debajo de cada botón.
6. **Tamaños.** Medidas grandes por defecto y bloque `@media (max-width: 620px)` con las medidas móviles de la referencia, dentro del ámbito `(pointer: coarse)`.
7. **Estados atenuados y movimiento reducido.** `:disabled` (opacidad baja, `--ink-faint`, sin glow, sin anillo, sin relieve hundido), `[data-off]` (atenuado global y la gema sin animar) y `prefers-reduced-motion`.
8. **Verificación y cierre.** Lint, `tsc`, capturas de Playwright (ver criterios) y comparación visual con `gamepad-neon.png`. Marcar el spec como `Implementado`.

---

## Acceptance criteria

### Código

- [ ] `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [ ] `TouchPadProps`, `lib/games/registry.ts`, `lib/games/touch.ts`, los motores y `game-player.tsx` no cambian (`git diff` solo toca `components/touch-pad.tsx`, `app/globals.css`, `references/gamepad-assets/` y este spec).
- [ ] No quedan reglas de `.touch-dir::before` ni `.touch-action-a { margin-bottom }` en `globals.css`.
- [ ] No se añade ninguna variable a `:root` ni se carga Google Fonts.

### Aspecto (390×844, emulación táctil)

- [ ] El mando de `/juegos/tetris/jugar` coincide con `gamepad-neon.png`: carcasa con doble borde cian y trama de puntos, cruceta de cuatro botones sueltos con flechas, hub con gema cian en rombo, B cian a la izquierda y A magenta a la derecha, ambos a la misma altura.
- [ ] Bajo B y A se ven las etiquetas del juego (Tetris: CAÍDA y ROTAR).
- [ ] La gema del hub pulsa durante la partida y queda quieta en pausa.
- [ ] Mantener pulsado → hunde el botón y lo ilumina en cian. Mantener pulsado A hunde el botón, aumenta el glow magenta y muestra el anillo discontinuo.
- [ ] En Snake, A y B aparecen atenuados en gris, sin glow, y no reaccionan al toque. En Arkanoid, además, ↑ y ↓.
- [ ] En pausa (⏸) todo el mando aparece atenuado, como en SPEC 10.
- [ ] Botones de la cruceta de 46×46 px y A/B de 64×64 px a 390 px de ancho (todos ≥ 44 px).
- [ ] A 390×844 y 360×740, en los cuatro juegos reales, la barra compacta, el canvas y el mando caben sin scroll vertical y sin desbordamiento horizontal.
- [ ] Con `prefers-reduced-motion: reduce` la gema no se anima y los botones no se desplazan al pulsar.

### Comportamiento (sin regresiones de SPEC 10)

- [ ] Asteroides: ← y A pulsados a la vez giran y disparan (multitáctil).
- [ ] Tetris: mantener → mueve varias columnas (auto-repetición).
- [ ] Deslizar el dedo fuera de un botón libera la acción y quita el estado pulsado visual.
- [ ] En escritorio (1280×800, ratón) el mando no se ve y el player es idéntico al actual.
- [ ] Sin errores en consola.

### Verificación

- [ ] Capturas de Playwright con emulación táctil por CDP (`Emulation.setTouchEmulationEnabled` + `Emulation.setDeviceMetricsOverride`, `mobile: true`) en `.playwright-mcp/mobile/`: los cuatro juegos reales a 390×844, Tetris a 360×740, un botón en estado pulsado y el mando en pausa.
- [ ] Captura de escritorio (1280×800) de un juego real sin mando.
- [ ] Prueba manual en un Android real: el mando se ve como la referencia y se juega una partida de Tetris solo con él.

---

## Decisions

- **Sí:** solo aspecto; la lógica de SPEC 10 queda intacta. El mando ya funciona y el riesgo de regresión se limita al CSS y a nodos decorativos.
- **Sí:** mantener las etiquetas por juego bajo A/B, aunque la referencia no las tenga. Sin ellas el jugador no sabe qué hace cada botón en cada juego.
- **Sí:** B cian y A magenta, A y B a la misma altura. El usuario pidió el mando «igual» a la referencia; esto sustituye el B amarillo y el A elevado de SPEC 10.
- **Sí:** solo con puntero táctil, como en SPEC 10. No se porta el `keyMap` de la referencia ni se ilumina con teclado en escritorio.
- **Sí:** tamaños de la referencia (144/46/64 px en móvil, 156/50/74 px por encima de 620 px). Cumplen el mínimo de 44 px. Si no cabe sin scroll a 360×740, primero se reduce el padding interior de la carcasa y nunca el tamaño de los botones.
- **Sí:** botones sin uso atenuados como en SPEC 10. La referencia no define ese estado y conviene distinguirlos de un vistazo.
- **Sí:** reutilizar `data-pressed` en vez de añadir la clase `.on`. Ya existe y lo controla React.
- **Sí:** flechas como SVG inline (paths de la referencia) en vez de `clip-path`. Es lo que usa la referencia y permite `drop-shadow` con `currentColor`.
- **No:** efectos `:hover`. No hay hover en táctil.
- **No:** colores del mando según el skin del juego. El mando es parte del mueble, no del juego.
- **No:** cargar fuentes desde Google Fonts como hace `gamepad.html`. El proyecto ya las sirve con `next/font`.

---

## Risks

| Risk                                                                                          | Mitigation                                                                                                                                              |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| La carcasa nueva es más alta (padding interior + etiquetas) y obliga a hacer scroll a 360×740 | Criterio explícito a 360×740. Se reduce primero el padding de la carcasa o el margen superior, nunca el tamaño de los botones.                          |
| El SVG o los `span` internos capturan el puntero y rompen la captura del botón                | `pointer-events: none` en `.touch-arrow`, `.touch-ring`, `.touch-letter` y en los pseudo-elementos de la carcasa; criterio de deslizar fuera del botón. |
| `::after` (trama) por encima de los botones bloquea toques                                    | `pointer-events: none` y contenido con `z-index: 1`, como en la referencia.                                                                             |
| Glow y sombras múltiples cuestan rendimiento en móviles modestos durante la partida           | Las sombras solo cambian al pulsar; la única animación continua es la gema (opacidad y escala) y se desactiva en pausa y con movimiento reducido.       |
| Los atenuados de `:disabled` y `[data-off]` se acumulan y el botón queda ilegible             | Revisar la captura en pausa de Snake: un botón sin uso debe seguir distinguiéndose de la carcasa.                                                       |

---

## What is **not** in this spec

- Mando visible en escritorio o iluminado con el teclado.
- Cambios de comportamiento del mando, de los motores o del registro.
- HUD compacto, menú ☰, layout del player o modal de fin.
- Colores del mando por skin y layout apaisado específico.

Cada uno de esos, si llega, va en su propio spec.
