---
name: player-jugar
description: Revisión móvil de /juegos/[id]/jugar (player): problemas encontrados, arreglos en la barra compacta/menú/modal y trucos de emulación Playwright
metadata:
  type: project
---

Revisión 2026-12-07 con `circuit-runner` (juego de SPEC 12, cruceta sin repeat, A/B deshabilitados).

Problemas encontrados y arreglo (CSS compartido por todos los players):
- `.hc-btn` (⏸ ✕ ☰) medía 40×40 con gap 6 → 44×44, `.hc-actions` gap 8.
- `.hc-stat .l` 9 px en `--ink-faint` (2,40:1 sobre `--bg-2`) → 12 px `--ink-dim` (6,06:1).
- Menú ☰ (`.player-menu .skin-opt`, `.pm-actions .btn`) a 40–41 px → min-height 48 px; skin-opt 8 → 10 px.
- Modal de fin: input 14 px (zoom iOS) → 16 px en `@media (pointer: coarse)`; `.modal .btn` min-height 48 px; input con `autoComplete="off"`, `autoCapitalize="characters"`, `autoCorrect="off"`, `spellCheck={false}`.
- `.player-hud-compact` y `.player-menu` solo se ven con `pointer: coarse`, así que sus reglas base pueden tocarse sin afectar al escritorio; el modal sí es compartido → siempre dentro de `@media (pointer: coarse)`.

Pendiente: apaisado 844×390 (canvas 595 px de alto) tiene scroll, pero `touch-action: none` en canvas y mando deja solo los márgenes para desplazar. Propuesto spec de layout horizontal (fuera de SPEC 10).

Error de consola preexistente en todos los players en dev: «Route "/juegos/[id]/jugar": Next.js encountered URL data during prerendering…» (Next 16). No es regresión.

Emulación Playwright: `setDeviceMetricsOverride` no surte efecto si antes se llamó `page.setViewportSize` con otro tamaño → llamar `setViewportSize(w,h)` antes del override. `page.touchscreen.tap` falla (contexto sin `hasTouch`): usar `page.mouse.down/up` con la emulación activa. Las sesiones CDP persisten: para escritorio limpio abrir `context.newPage()`.

**Why:** que la próxima revisión de otro juego en el player parta de estas medidas y no repita la investigación.
**How to apply:** al revisar otro `/juegos/<id>/jugar`, re-medir solo lo específico del juego (mando, HUD con su puntuación máxima) y comprobar que estas reglas siguen en `globals.css`.
