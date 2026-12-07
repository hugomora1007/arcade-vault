"use client";

import { useEffect, useRef } from "react";
import { createCircuitRunnerEngine } from "@/lib/games/circuit-runner/engine";
import { H, W } from "@/lib/games/circuit-runner/constants";
import type { GameCanvasProps } from "@/lib/games/registry";

// `skin` se ignora: los skins los añade skin-designer después de este spec.
export default function CircuitRunnerCanvas({
  onReady,
  onChange,
  onGameOver,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Los callbacks viven en refs para no recrear el motor si cambian.
  const onReadyRef = useRef(onReady);
  const onChangeRef = useRef(onChange);
  const onGameOverRef = useRef(onGameOver);

  useEffect(() => {
    onReadyRef.current = onReady;
    onChangeRef.current = onChange;
    onGameOverRef.current = onGameOver;
  }, [onReady, onChange, onGameOver]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = createCircuitRunnerEngine(canvas, {
      onChange: (snapshot) => onChangeRef.current(snapshot),
      onGameOver: (finalScore) => onGameOverRef.current(finalScore),
    });
    onReadyRef.current(engine);
    engine.start();
    return () => engine.destroy();
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      aria-label="Circuit Runner: área de juego"
      style={{ width: "100%", height: "100%", display: "block" }}
    />
  );
}
