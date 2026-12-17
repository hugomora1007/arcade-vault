---
name: maquina-medicion
description: Particularidades de la máquina de medición (i7-1065G7, Chromium Playwright) y valores del juego de control fiable (Tetris móvil)
metadata:
  type: reference
---

- Hay scripts listos por juego y perfil en `.playwright-mcp/perf/scripts/m-<id>-<movil|escritorio>.pw.txt` (no versionados). Se lanzan con `browser_run_code_unsafe` + `filename`, y cada uno mide `clasico` y `retro` con 3 repeticiones. Tardan unos 2 min por perfil.
- **Control:** Tetris móvil `clasico` es fiable, con 57.9 en la matriz. El 2026-12-15 dio 58.2 y 57.0. Entre tandas consecutivas varía alrededor de 1 fps.
- **Ruido en móvil:** en Snake, dos tandas seguidas dieron 56.2 y 55.2 fps. Un juego que cumple puede quedarse cerca de 55 por ruido. Antes de tocar código, conviene perfilar: si hay más de un 30 % de `(idle)`, el motor no es el cuello de botella.
- **Perfil de CPU:** usar `Profiler.start/stop` por CDP con `setSamplingInterval` de 500 µs y agregar el tiempo propio por función. Referencia en móvil `clasico`: Tetris tiene un 32 % de tiempo libre y Snake, un 42 %.
- `npm run build` tarda unos minutos. Al terminar, hay que parar `next start -p 3100` buscando su PID con `netstat -ano` y usando `taskkill //PID <pid> //T //F`.

Relacionado: [[snake]]
