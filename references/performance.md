# Rendimiento de los juegos reales

Matriz viva de SPEC 13 (`specs/13-rendimiento-juegos-movil.md`). Sirve de baseline para los juegos futuros: antes de cerrar un juego nuevo, se mide con `?fps=1` siguiendo el protocolo de abajo y se añade su fila.

## Protocolo

- **Medidor:** `/juegos/<id>/jugar?fps=1` (`components/fps-meter.tsx`). Se leen los valores de `window.__avFps`. Solo cuenta frames en la fase jugando.
- **Servidor:** build de producción (`npm run build && npx next start -p 3100`), no el servidor de desarrollo.
- **Perfil móvil:** 390×844, DPR 3, táctil emulado por CDP (`pointer: coarse` comprobado) y `Emulation.setCPUThrottlingRate` 4×.
- **Perfil escritorio:** 1280×800, DPR 1, sin throttling.
- **Pasos:**
  1. Fijar el skin en `localStorage` y cargar la página.
  2. Esperar 2 s de calentamiento y llamar a `window.__avFps.reset()`.
  3. Dejar una ventana de 10 s de partida enviando entrada periódica:
     - Flechas alternas cada 400 ms en asteroides y arkanoid.
     - Las 4 flechas en ciclo en snake y circuit-runner.
     - Ninguna en tetris (caída normal).
  4. Si aparece «Fin del juego», se pulsa «Jugar de nuevo» y se completa la ventana.
- **Repeticiones:** 3 por juego, perfil y skin. Se apunta la **mediana** de `fps` y la de `p95`, cada una por separado.
- **Objetivo (SPEC 13):**
  - Móvil: fps ≥ 55 y p95 ≤ 20 ms.
  - Escritorio: fps ≥ 58 y sin empeorar respecto al «antes».
- **Ventana de Chromium al frente:** Chromium (Playwright con ventana) estrangula el `requestAnimationFrame` a 1–2 fps si su ventana queda tapada. El script llama a `page.bringToFront()` antes de cada repetición y descarta las repeticiones con `worst ≥ 500 ms` y `fps < 20`.
- **Scripts:** plantilla en `.playwright-mcp/perf/scripts/measure.template.pw.txt` (no versionada), lanzada con `browser_run_code_unsafe`.

## Equipo

- **Playwright:** Chromium 158 con ventana, en Windows 11, sobre un Intel Core i7-1065G7 con GPU integrada.
- **Móvil real:** pendiente (paso 10 de SPEC 13).

## Resultados

Formato de cada celda: `fps medio / p95 (ms)`. ✅ cumple el objetivo del perfil · ❌ no lo cumple.

### Móvil (390×844, táctil, CPU 4×)

| Juego            | Skin      | Antes (2026-12-07) | Después | Estado |
| ---------------- | --------- | ------------------ | ------- | ------ |
| `asteroides`     | `clasico` | 57.1 / 17.0 ✅     | —       | —      |
| `asteroides`     | `retro`   | 56.6 / 16.9 ✅     | —       | —      |
| `tetris`         | `clasico` | 56.5 / 16.9 ✅     | —       | —      |
| `tetris`         | `retro`   | 55.3 / 33.2 ❌     | —       | —      |
| `arkanoid`       | `clasico` | 46.2 / 33.4 ❌     | —       | —      |
| `arkanoid`       | `retro`   | 44.5 / 33.4 ❌     | —       | —      |
| `snake`          | `clasico` | 54.7 / 33.3 ❌     | —       | —      |
| `snake`          | `retro`   | 51.2 / 33.4 ❌     | —       | —      |
| `circuit-runner` | `clasico` | 54.7 / 33.2 ❌     | —       | —      |
| `circuit-runner` | `retro`   | 50.6 / 33.4 ❌     | —       | —      |

### Escritorio (1280×800, sin throttling)

| Juego            | Skin      | Antes (2026-12-07) | Después | Estado |
| ---------------- | --------- | ------------------ | ------- | ------ |
| `asteroides`     | `clasico` | 60.0 / 16.8 ✅     | —       | —      |
| `asteroides`     | `retro`   | 60.0 / 16.8 ✅     | —       | —      |
| `tetris`         | `clasico` | 59.9 / 16.8 ✅     | —       | —      |
| `tetris`         | `retro`   | 60.0 / 16.8 ✅     | —       | —      |
| `arkanoid`       | `clasico` | 60.0 / 16.8 ✅     | —       | —      |
| `arkanoid`       | `retro`   | 60.0 / 16.8 ✅     | —       | —      |
| `snake`          | `clasico` | 60.0 / 16.8 ✅     | —       | —      |
| `snake`          | `retro`   | 59.9 / 16.8 ✅     | —       | —      |
| `circuit-runner` | `clasico` | 51.8 / 17.3 ❌     | —       | —      |
| `circuit-runner` | `retro`   | 52.0 / 17.1 ❌     | —       | —      |

### Móvil real (`npm run build && npm run start`, `?fps=1`)

| Juego            | Dispositivo | Antes | Después | Fecha |
| ---------------- | ----------- | ----- | ------- | ----- |
| `circuit-runner` | —           | —     | —       | —     |

## Notas del «antes» (2026-12-07)

- **Móvil:**
  - Un p95 de unos 33 ms significa que al menos 1 de cada 20 frames dura dos vsync (se salta un frame).
  - Arkanoid es el peor (44–46 fps). Circuit Runner, Snake y el `retro` de Tetris están en el límite.
  - El skin `retro` cuesta de 1 a 4 fps más que `clasico` en todos los juegos con scanlines por canvas.
- **Escritorio:**
  - Todos van a 60 menos Circuit Runner, que se queda en unos 52 fps con picos de 100–170 ms. Es el único que redibuja el tablero entero en cada frame.
  - La primera repetición de Circuit Runner `clasico` dio 41.5 fps, pero entra en la mediana sin alterarla.
- **Peor frame:** en todos los juegos, `worst` está entre 150 y 250 ms en móvil, también sin reinicios (Tetris). No está analizado: puede venir del GC o del propio throttling. No forma parte del criterio, solo se apunta.
- **Capturas de referencia:** `.playwright-mcp/perf/antes/<juego>-<skin>.png` (5 juegos × `clasico`/`neon`/`retro`):
  - Viewport de 1280×1100, recorte de `.crt-screen` y unos 1.5 s de partida sin entrada.
  - Sirven para comparar el aspecto a simple vista; el contenido varía entre partidas.
