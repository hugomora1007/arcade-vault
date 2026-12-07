"use client";

import { useEffect, useRef } from "react";
import { createCircuitRunnerEngine } from "@/lib/games/circuit-runner/engine";
import { H, W } from "@/lib/games/circuit-runner/constants";
import type { CircuitEngine } from "@/lib/games/circuit-runner/types";
import type { GameCanvasProps } from "@/lib/games/registry";

export default function CircuitRunnerCanvas({
  onReady,
  onChange,
  onGameOver,
  skin,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<CircuitEngine | null>(null);
  // Skin inicial para crear el motor; los cambios posteriores van por setSkin.
  const skinRef = useRef(skin);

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
    skinRef.current = skin;
    engineRef.current?.setSkin(skin);
  }, [skin]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = createCircuitRunnerEngine(
      canvas,
      {
        onChange: (snapshot) => onChangeRef.current(snapshot),
        onGameOver: (finalScore) => onGameOverRef.current(finalScore),
      },
      skinRef.current,
    );
    engineRef.current = engine;
    onReadyRef.current(engine);
    engine.start();
    return () => {
      engineRef.current = null;
      engine.destroy();
    };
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
