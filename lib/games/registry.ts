import type { ComponentType } from "react";
import AsteroidsCanvas from "@/components/games/asteroids-canvas";
import ArkanoidCanvas from "@/components/games/arkanoid-canvas";
import TetrisCanvas from "@/components/games/tetris-canvas";
import SnakeCanvas from "@/components/games/snake-canvas";
import CircuitRunnerCanvas from "@/components/games/circuit-runner-canvas";
import type { SkinId } from "@/lib/games/skins";
export interface GameSnapshot {
  score: number;
  lives: number;
  level: number;
  phase: string;
}
/** Acciones lógicas comunes a teclado y mando táctil. */
export type GameAction = "up" | "down" | "left" | "right" | "a" | "b";
export interface GameEngine {
  start(): void;
  pause(): void;
  resume(): void;
  restart(): void;
  end(): void;
  destroy(): void;
  /** Cambia el skin en caliente. Opcional: solo lo tienen los juegos con skins. */
  setSkin?(skin: SkinId): void;
  /**
   * Entrada lógica. pressed=true al pulsar (y en cada auto-repetición),
   * pressed=false al soltar. Se ignora si el juego está en pausa o no está jugando.
   */
  input?(action: GameAction, pressed: boolean): void;
}
export interface TouchButton {
  /** Texto corto del botón A/B (p. ej. "FUEGO"); para la cruceta se ignora. */
  label?: string;
  /** true → el mando repite pressed=true mientras se mantiene pulsado. */
  repeat?: boolean;
}
/** Acciones que usa el juego. Las ausentes se pintan deshabilitadas. */
export type TouchLayout = Partial<Record<GameAction, TouchButton>>;
export interface GameCanvasProps {
  onReady: (engine: GameEngine) => void;
  onChange: (snapshot: GameSnapshot) => void;
  onGameOver: (finalScore: number) => void;
  /** Skin activo; los canvas sin skins lo ignoran. */
  skin: SkinId;
}
/** Juegos con motor real, indexados por `game.id`. El resto usa la simulación. */
export const REAL_GAMES: Record<
  string,
  {
    Canvas: ComponentType<GameCanvasProps>;
    initialSnapshot: GameSnapshot;
    /** true si el juego tiene `lib/games/<slug>/skins.ts` (muestra el selector). */
    hasSkins?: boolean;
    /** Configuración del mando táctil (qué botones usa el juego). */
    touch: TouchLayout;
  }
> = {
  asteroides: {
    Canvas: AsteroidsCanvas,
    initialSnapshot: { score: 0, lives: 3, level: 1, phase: "playing" },
    hasSkins: true,
    touch: { left: {}, right: {}, up: {}, a: { label: "FUEGO" } },
  },
  tetris: {
    Canvas: TetrisCanvas,
    initialSnapshot: { score: 0, lives: 1, level: 1, phase: "playing" },
    hasSkins: true,
    touch: {
      left: { repeat: true },
      right: { repeat: true },
      down: { repeat: true },
      up: {},
      a: { label: "ROTAR" },
      b: { label: "CAÍDA" },
    },
  },
  arkanoid: {
    Canvas: ArkanoidCanvas,
    initialSnapshot: { score: 0, lives: 3, level: 1, phase: "playing" },
    hasSkins: true,
    touch: { left: {}, right: {} },
  },
  snake: {
    Canvas: SnakeCanvas,
    initialSnapshot: { score: 0, lives: 1, level: 1, phase: "playing" },
    hasSkins: true,
    touch: { up: {}, down: {}, left: {}, right: {} },
  },
  "circuit-runner": {
    Canvas: CircuitRunnerCanvas,
    initialSnapshot: { score: 0, lives: 3, level: 1, phase: "playing" },
    hasSkins: true,
    touch: { up: {}, down: {}, left: {}, right: {} },
  },
};
