# Juegos con temas (skins)

Mantenido por el subagente `skin-designer`. Última auditoría: 2026-12-07 (`circuit-runner`).

| Juego        | CLÁSICO | NEÓN | RETRO | Contraste mín. (entidad / texto) | Notas                                              |
| ------------ | ------- | ---- | ----- | -------------------------------- | -------------------------------------------------- |
| `asteroides` | ✅      | ✅   | ✅    | 16.75 / 16.75 (clásico) · 5.15 / 14.73 (neón) · 8.66 / 12.67 (retro) | Paleta en `lib/games/asteroids/skins.ts`; selector en el reproductor. |
| `tetris`     | ✅      | ✅   | ✅    | 4.37 / 14.14 (clásico) · 4.65 / 14.58 (neón) · 3.14 / 12.86 (retro) | Auditado 2026-11-26. Paleta en `lib/games/tetris/skins.ts`. Clásico: colores originales sin cambios (todos pasaban). Neón: tokens de la web + violeta `#b14bff` (T) y azul `#3d7bff` (J); fantasma en contorno. Retro: 7 brillos de una rampa ámbar (≥1.31:1 entre cualquier par), borde interior y scanlines. Rejilla 1.18 / 1.11 / 1.11. |
| `arkanoid`   | ✅      | ✅   | ✅    | 3.24 / — (clásico) · 5.15 / — (neón) · 4.52 / — (retro); sin texto en canvas | Auditado 2026-11-26. Paleta en `lib/games/arkanoid/skins.ts`. Spritesheet original recoloreado por bandas en un canvas fuera de pantalla (`buildSkinSheet`). Clásico: solo se aclara el ladrillo gris (`#323142` 1.65:1 → `#6a6982` 3.96:1). Retro: 4 brillos ámbar, vecinos ≥1.36:1. |
| `snake`      | ✅      | ✅   | ✅    | 3.36 / — (clásico) · 4.63 / — (neón) · 3.47 / — (retro); sin texto en canvas | Auditado 2026-11-26. Paleta en `lib/games/snake/skins.ts`. Clásico: damero oscurecido (`#182509`/`#1f2f0c`), el verde original pasa al disco de la fruta. Frutas con disco + anillo y `ctx.filter` en neón/retro. |
| `circuit-runner` | ✅      | ✅   | ✅    | 4.74 / — (clásico) · 4.76 / — (neón) · 4.52 / — (retro); sin texto en canvas | Auditado 2026-12-07. Paleta en `lib/games/circuit-runner/skins.ts`. Clásico: colores del spec 12 + contorno oscuro del bit (`bitOutline`), porque sobre pulsos/relés solo daba 1.26 / 1.25:1 (con contorno, 14.79 / 14.94). Glows pasan a la paleta (`pulseGlow` 10, `bitGlow` 12). Neón: bit `--cyan`, paquetes `--magenta`, ráfagas `--yellow`, pulsos `--green`, relés y puertos `--gold`; glow 14. Retro: ámbar por brillo (bit `#ffe9b8` vs pulso 2.23:1, vs relé 1.71:1), glow 2 y scanlines. Rejilla 1.48–1.62 / 1.20–1.40 / 1.28–1.34. |

Leyenda: ✅ implementado y validado · ⚠️ implementado pero falla una regla de modo oscuro · ❌ no existe.
