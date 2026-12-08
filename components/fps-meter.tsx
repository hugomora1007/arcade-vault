"use client";
import { useEffect, useRef } from "react";

/** Estadísticas de la ventana actual; se publica también en window para Playwright. */
export type FpsStats = {
  fps: number; // media de la ventana (frames / segundos)
  p95: number; // percentil 95 del frame time, en ms
  worst: number; // peor frame time de la ventana, en ms
  frames: number; // frames contados en la ventana
};

declare global {
  interface Window {
    __avFps?: FpsStats & { reset(): void };
  }
}

/** Frames de la ventana deslizante del overlay. */
const OVERLAY_WINDOW = 120;
/** Refresco del overlay: 2 veces por segundo. */
const OVERLAY_REFRESH_MS = 500;
/** Un hueco mayor (pestaña oculta, depurador) no es un frame: se descarta. */
const MAX_FRAME_MS = 1000;

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Calcula las estadísticas de una lista de frame times (ms). */
function computeStats(times: readonly number[]): FpsStats {
  const frames = times.length;
  if (frames === 0) return { fps: 0, p95: 0, worst: 0, frames: 0 };
  let total = 0;
  let worst = 0;
  for (const t of times) {
    total += t;
    if (t > worst) worst = t;
  }
  const sorted = [...times].sort((a, b) => a - b);
  const p95 = sorted[Math.min(frames - 1, Math.ceil(frames * 0.95) - 1)];
  return {
    fps: round1((frames * 1000) / total),
    p95: round1(p95),
    worst: round1(worst),
    frames,
  };
}

/**
 * Medidor de FPS independiente del motor: cuenta los frames que pinta el
 * navegador con su propio requestAnimationFrame. Solo cuenta mientras
 * `active` (fase jugando, sin pausa ni fin). El player lo monta solo con `?fps=1`.
 */
export default function FpsMeter({ active }: { active: boolean }) {
  const labelRef = useRef<HTMLDivElement>(null);
  // El bucle lee `active` sin reiniciarse cada vez que cambia.
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    // Acumulado desde el último reset(): lo lee el protocolo de medición.
    let measured: number[] = [];
    // Últimos OVERLAY_WINDOW frames, para el overlay.
    const recent: number[] = [];
    let last: number | null = null;
    let lastPaint = 0;
    let raf = 0;

    const api = {
      get fps() {
        return computeStats(measured).fps;
      },
      get p95() {
        return computeStats(measured).p95;
      },
      get worst() {
        return computeStats(measured).worst;
      },
      get frames() {
        return measured.length;
      },
      reset() {
        measured = [];
      },
      toJSON(): FpsStats {
        return computeStats(measured);
      },
    };
    window.__avFps = api;

    const paint = (now: number) => {
      const label = labelRef.current;
      if (!label || now - lastPaint < OVERLAY_REFRESH_MS) return;
      lastPaint = now;
      if (!activeRef.current || recent.length === 0) {
        label.textContent = "FPS --";
        return;
      }
      const s = computeStats(recent);
      label.textContent = `FPS ${Math.round(s.fps)} · P95 ${s.p95}MS`;
    };

    const tick = (now: number) => {
      if (activeRef.current) {
        if (last !== null) {
          const dt = now - last;
          if (dt > 0 && dt < MAX_FRAME_MS) {
            measured.push(dt);
            recent.push(dt);
            if (recent.length > OVERLAY_WINDOW) recent.shift();
          }
        }
        last = now;
      } else {
        // Fuera de la fase jugando no se cuenta ni el hueco al volver.
        last = null;
      }
      paint(now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      if (window.__avFps === api) delete window.__avFps;
    };
  }, []);

  return (
    <div ref={labelRef} className="fps-meter" aria-hidden="true">
      FPS --
    </div>
  );
}
