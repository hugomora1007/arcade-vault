---
name: snake
description: Estado de rendimiento de snake tras la auditoría del 2026-12-15 (limpio, cumple, mejoras opcionales menores)
metadata:
  type: project
---

Snake (2026-12-15, solo auditar) no tiene anti-patrones de SPEC 13 y cumple.

- Móvil: 56.2 / 16.9 (`clasico`) y 56.9 / 16.9 (`retro`), con una segunda tanda de unos 55.3.
- Escritorio: 60 / 16.8.

Cachés:

- `SpriteCache` con las claves `seg:body`, `seg:head`, `conn:h`, `conn:v` y `fruit:<nombre>`.
- Capas para el damero y las scanlines, regeneradas en `buildCaches()`, que se llama al crear el motor y en `setSkin`.

Mejoras opcionales que no se aplicaron (de bajo impacto):

- Repintar solo cuando cambia algo: la serpiente avanza cada 70–140 ms, pero `draw()` se ejecuta en cada rAF.
- Ojos: el array `[-1, 1]` se crea en cada frame y hay 4 `arc`. Se podrían pasar a un sprite de cabeza con ojos para cada dirección.

**Why:** el usuario solo pidió auditar. El margen en móvil es pequeño, pero el perfil muestra un 42 % de tiempo libre, así que el ruido viene de la máquina.
**How to apply:** si en una revisión futura Snake baja de 55 con un control válido, aplicar primero el repintado solo al cambiar. Ver [[maquina-medicion]].
