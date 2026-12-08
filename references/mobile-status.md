# Estado móvil por ruta

Matriz mantenida por el subagente `mobile-porter` (`.claude/agents/mobile-porter.md`). Única fuente de verdad de qué rutas se ven bien en móvil y escritorio.

Viewports: móvil vertical 390×844 y 360×740 (táctil), apaisado 844×390 (táctil), escritorio 1280×800 (ratón).

| Ruta                 | Móvil vertical | Apaisado | Escritorio | Última revisión | Notas                                                     |
| -------------------- | -------------- | -------- | ---------- | --------------- | --------------------------------------------------------- |
| `/`                  | ❓             | ❓       | ❓         | —               | Sin revisar.                                              |
| `/about`             | ❓             | ❓       | ❓         | —               | Sin revisar.                                              |
| `/games`             | ❓             | ❓       | ❓         | —               | Sin revisar.                                              |
| `/juegos/[id]`       | ❓             | ❓       | ❓         | —               | Sin revisar.                                              |
| `/juegos/[id]/jugar` | ✅             | ⚠️       | ✅         | 2026-12-07      | Revisado con `circuit-runner` (+ escritorio de `asteroides`). Arreglado: ⏸ ✕ ☰ a 44 px/8 px, etiquetas PTS/VIDAS/NIVEL 12 px y contraste 6:1, menú ☰ y modal de fin a 48 px, input 16 px + `autoComplete`/`autoCapitalize`. Apaisado: scroll aceptado (SPEC 10), pero canvas y mando bloquean el gesto y solo se desplaza desde los márgenes → spec futuro de layout horizontal. Resto de juegos reales y `rocas` sin re-auditar. |
| `/salon`             | ❓             | ❓       | ❓         | —               | Sin revisar.                                              |
| `/auth`              | ❓             | ❓       | ❓         | —               | Sin revisar.                                              |

Leyenda: ✅ cumple todas las reglas · ⚠️ problemas menores o fuera de los límites del agente (ver notas) · ❌ roto o inusable · ❓ sin revisar.
