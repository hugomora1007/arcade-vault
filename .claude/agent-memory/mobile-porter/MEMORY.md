# Memoria de mobile-porter

Índice de revisiones móviles por ruta (una línea por ruta). Mantenido por el subagente `mobile-porter`.

## Rutas

- `/juegos/[id]/jugar` · 2026-12-07 · vertical ✅ / apaisado ⚠️ / escritorio ✅ (con circuit-runner) → [player-jugar.md](player-jugar.md)

## Patrones y problemas recurrentes

- Objetivos táctiles del player a 44–48 px y gap 8; inputs 16 px en coarse; trucos de emulación CDP → [player-jugar.md](player-jugar.md)

## Decisiones y preferencias del usuario

- 2026-12-06 · «Aplicación móvil» = la web abierta en el navegador del móvil. Sin PWA, manifest ni app nativa.
- 2026-12-06 · Alcance: todo el sitio, una ruta por invocación. Modo por defecto: auditar y corregir; «solo auditar» → solo informe.
- 2026-12-06 · SPEC 10 (`specs/10-controles-tactiles-movil.md`) es el contrato del player en móvil: no se revierten sus decisiones.
