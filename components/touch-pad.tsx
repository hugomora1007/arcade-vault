"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";
import type { GameAction, TouchLayout } from "@/lib/games/registry";
import {
  TOUCH_REPEAT_DELAY_MS,
  TOUCH_REPEAT_INTERVAL_MS,
} from "@/lib/games/touch";
interface TouchPadProps {
  layout: TouchLayout;
  onAction: (action: GameAction, pressed: boolean) => void;
  /** true en pausa o tras el fin: ignora toques y suelta lo pulsado. */
  disabled: boolean;
}
/** `path` de cada flecha: los mismos que el Gamepad MK-II de referencia. */
const DPAD: { action: GameAction; label: string; arrow: string }[] = [
  { action: "up", label: "Arriba", arrow: "M12 4 L20 16 L4 16 Z" },
  { action: "left", label: "Izquierda", arrow: "M16 4 L16 20 L4 12 Z" },
  { action: "right", label: "Derecha", arrow: "M8 4 L20 12 L8 20 Z" },
  { action: "down", label: "Abajo", arrow: "M4 8 L20 8 L12 20 Z" },
];
const ACTION_BUTTONS: { action: "a" | "b"; letter: string }[] = [
  { action: "b", letter: "B" },
  { action: "a", letter: "A" },
];
interface Hold {
  pointerId: number;
  delay: number | null;
  interval: number | null;
}
/**
 * Anula los gestos del sistema al mantener pulsado (selección de texto, lupa y
 * menú copiar/pegar de iOS, que ignora `user-select: none`). Necesita un
 * listener nativo no pasivo: los de React en `touchstart` son pasivos. Los
 * Pointer Events del mando se siguen disparando (llegan antes que touchstart).
 */
export function useBlockTouchGestures(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const block = (e: TouchEvent) => e.preventDefault();
    el.addEventListener("touchstart", block, { passive: false });
    return () => el.removeEventListener("touchstart", block);
  }, [ref]);
}
/**
 * Mando virtual común a todos los juegos reales: cruceta a la izquierda y
 * botones A/B a la derecha. Solo se ve con puntero táctil (CSS).
 */
export default function TouchPad({
  layout,
  onAction,
  disabled,
}: TouchPadProps) {
  const [pressed, setPressed] = useState<ReadonlySet<GameAction>>(new Set());
  const holds = useRef(new Map<GameAction, Hold>());
  const onActionRef = useRef(onAction);
  const layoutRef = useRef(layout);
  const rootRef = useRef<HTMLDivElement>(null);
  useBlockTouchGestures(rootRef);
  useEffect(() => {
    onActionRef.current = onAction;
    layoutRef.current = layout;
  }, [onAction, layout]);
  const release = useCallback((action: GameAction) => {
    const hold = holds.current.get(action);
    if (!hold) return;
    if (hold.delay !== null) window.clearTimeout(hold.delay);
    if (hold.interval !== null) window.clearInterval(hold.interval);
    holds.current.delete(action);
    setPressed((prev) => {
      const next = new Set(prev);
      next.delete(action);
      return next;
    });
    onActionRef.current(action, false);
  }, []);
  const releaseAll = useCallback(() => {
    for (const action of [...holds.current.keys()]) release(action);
  }, [release]);
  // En pausa / fin de partida y al desmontar no puede quedar nada pulsado.
  useEffect(() => {
    if (disabled) releaseAll();
  }, [disabled, releaseAll]);
  useEffect(() => releaseAll, [releaseAll]);
  function press(action: GameAction, pointerId: number): void {
    if (holds.current.has(action)) return;
    const hold: Hold = { pointerId, delay: null, interval: null };
    holds.current.set(action, hold);
    setPressed((prev) => new Set(prev).add(action));
    onActionRef.current(action, true);
    if (!layoutRef.current[action]?.repeat) return;
    hold.delay = window.setTimeout(() => {
      hold.delay = null;
      hold.interval = window.setInterval(() => {
        onActionRef.current(action, true);
      }, TOUCH_REPEAT_INTERVAL_MS);
    }, TOUCH_REPEAT_DELAY_MS);
  }
  function handlers(action: GameAction) {
    const releaseIfOwner = (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (holds.current.get(action)?.pointerId === e.pointerId) release(action);
    };
    return {
      onPointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
        if (disabled || !layout[action]) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        press(action, e.pointerId);
      },
      // Con la captura activa el botón sigue recibiendo el puntero aunque el
      // dedo salga: si se desliza fuera, la acción se suelta.
      onPointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
        if (holds.current.get(action)?.pointerId !== e.pointerId) return;
        const r = e.currentTarget.getBoundingClientRect();
        const outside =
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom;
        if (outside) release(action);
      },
      onPointerUp: releaseIfOwner,
      onPointerCancel: releaseIfOwner,
      onLostPointerCapture: releaseIfOwner,
    };
  }
  return (
    <div
      ref={rootRef}
      className="touch-pad"
      data-off={disabled || undefined}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="touch-dpad">
        {DPAD.map(({ action, label, arrow }) => (
          <button
            key={action}
            type="button"
            tabIndex={-1}
            className={`touch-btn touch-dir touch-dir-${action}`}
            aria-label={label}
            aria-disabled={disabled || undefined}
            disabled={!layout[action]}
            data-pressed={pressed.has(action) || undefined}
            {...handlers(action)}
          >
            <svg className="touch-arrow" viewBox="0 0 24 24" aria-hidden="true">
              <path d={arrow} fill="currentColor" />
            </svg>
          </button>
        ))}
        <span className="touch-dpad-hub" aria-hidden="true">
          <span className="touch-dpad-gem" />
        </span>
      </div>
      <div className="touch-actions">
        {ACTION_BUTTONS.map(({ action, letter }) => {
          const label = layout[action]?.label;
          return (
            <div key={action} className={`touch-action touch-action-${action}`}>
              <button
                type="button"
                tabIndex={-1}
                className={`touch-btn touch-btn-${action}`}
                aria-label={
                  label ? `Botón ${letter}: ${label}` : `Botón ${letter}`
                }
                aria-disabled={disabled || undefined}
                disabled={!layout[action]}
                data-pressed={pressed.has(action) || undefined}
                {...handlers(action)}
              >
                <span className="touch-ring" aria-hidden="true" />
                <span className="touch-letter">{letter}</span>
              </button>
              <span className="touch-label" aria-hidden="true">
                {label ?? " "}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
