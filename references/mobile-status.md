# Estado móvil por ruta

Matriz mantenida por el subagente `mobile-porter` (`.claude/agents/mobile-porter.md`). Única fuente de verdad de qué rutas se ven bien en móvil y escritorio.

Viewports: móvil vertical 390×844 y 360×740 (táctil), apaisado 844×390 (táctil), escritorio 1280×800 (ratón).

| Ruta                 | Móvil vertical | Apaisado | Escritorio | Última revisión | Notas                                                     |
| -------------------- | -------------- | -------- | ---------- | --------------- | --------------------------------------------------------- |
| `/`                  | ❓             | ❓       | ❓         | —               | Sin revisar.                                              |
| `/about`             | ❓             | ❓       | ❓         | —               | Sin revisar.                                              |
| `/games`             | ❓             | ❓       | ❓         | —               | Sin revisar.                                              |
| `/juegos/[id]`       | ❓             | ❓       | ❓         | —               | Sin revisar.                                              |
| `/juegos/[id]/jugar` | ❓             | ❓       | ❓         | —               | SPEC 10 implementado; pendiente de auditoría del agente. |
| `/salon`             | ❓             | ❓       | ❓         | —               | Sin revisar.                                              |
| `/auth`              | ❓             | ❓       | ❓         | —               | Sin revisar.                                              |

Leyenda: ✅ cumple todas las reglas · ⚠️ problemas menores o fuera de los límites del agente (ver notas) · ❌ roto o inusable · ❓ sin revisar.
