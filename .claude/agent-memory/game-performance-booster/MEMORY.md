# Memoria de game-performance-booster

Índice de revisiones de rendimiento por juego (una línea por juego). Mantenido por el subagente `game-performance-booster`. Las cifras viven en `references/performance.md`; aquí solo el estado y los aprendizajes.

## Juegos

- `asteroides`, `tetris`, `arkanoid`, `circuit-runner` · 2026-12-08 · ✅ optimizados en SPEC 13 (sin revisión del agente todavía).
- [`snake`](snake.md) · 2026-12-15 · ✅ solo auditar: limpio, móvil 55–57 fps / 16.9 ms, escritorio 60.

## Máquina y control

- [Máquina de medición](maquina-medicion.md) — scripts listos, control Tetris móvil ~57–58, ruido de ±1 fps, cómo parar `:3100`.

## Patrones y problemas recurrentes

- Los de SPEC 13 (ver `references/performance.md` → «Notas de la optimización»): glow por entidad → `createGlowSprite`; fondo/scanlines → `createLayer`; ladrillos reescalados cada frame → capa que se repinta al cambiar (Arkanoid).

## Decisiones y preferencias del usuario

- 2026-12-15 · Modo por defecto: auditar y corregir; «solo auditar» → solo informe. Un juego por invocación (id de `REAL_GAMES`).
- 2026-12-15 · Se lanza como fase 8 de `/spec-impl-game`, después de `mobile-porter`.
- SPEC 13: mismo aspecto a simple vista. Nunca se reduce el glow, se quitan scanlines ni se baja la resolución del canvas.
