import type { GameAction } from "@/lib/games/registry";
import type { SkinId } from "@/lib/games/skins";

export type CircuitPhase = "playing" | "gameover";

export interface CircuitSnapshot {
  score: number;
  lives: number; // empieza en 3
  level: number; // empieza en 1; +1 al llenar los 5 puertos
  phase: CircuitPhase;
}

export interface CircuitCallbacks {
  /** Solo cuando cambia algún valor del snapshot. */
  onChange: (snapshot: CircuitSnapshot) => void;
  /** Una vez al terminar la partida (sin vidas o botón FIN). */
  onGameOver: (finalScore: number) => void;
}

export interface CircuitEngine {
  /** Añade los listeners y arranca el bucle. */
  start(): void;
  pause(): void;
  resume(): void;
  /** score 0, lives 3, level 1, puertos vacíos, carriles del nivel 1. */
  restart(): void;
  /** Botón FIN: onGameOver con el score actual. */
  end(): void;
  /** Entrada lógica (teclado y mando táctil); solo usa la cruceta. */
  input(action: GameAction, pressed: boolean): void;
  /** Cambia la paleta en caliente sin tocar el estado de la partida. */
  setSkin(skin: SkinId): void;
  /** Cancela el requestAnimationFrame y elimina los listeners. */
  destroy(): void;
}

export type HopDir = "up" | "down" | "left" | "right";
export type EntityKind = "packet" | "burst" | "pulse" | "relay";

export interface LaneEntity {
  col: number; // posición (float) del borde izquierdo, en casillas
  width: number; // en casillas
  kind: EntityKind;
  /** Solo relés: si este grupo hace ciclo encendido/apagado. */
  cycles?: boolean;
  /** Solo relés con ciclo: desfase del ciclo en segundos. */
  phaseOffset?: number;
}

export interface Lane {
  row: number;
  speed: number; // casillas/s ya escalada por nivel
  dir: 1 | -1;
  entities: LaneEntity[];
}

/** Definición estática de un carril (tabla del spec, valores a nivel 1). */
export interface LaneSpec {
  row: number;
  kind: EntityKind;
  width: number;
  count: number;
  dir: 1 | -1;
  speed: number; // casillas/s a nivel 1
  /** Solo relés: índices de grupo que hacen ciclo siempre. */
  cycling?: readonly number[];
  /** Solo relés: índices de grupo que hacen ciclo desde `extraFromLevel`. */
  extraCycling?: readonly number[];
  extraFromLevel?: number;
}

export interface Bit {
  col: number; // float en el sustrato (arrastrado), entero en el resto
  row: number;
  hopping: boolean;
  hopT: number; // ms transcurridos del salto
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
}

/** Todos los colores del juego; cada skin de `skins.ts` define uno. */
export interface CircuitPalette {
  background: string;
  bus: string;
  busLine: string;
  substrate: string;
  substrateTrace: string;
  sink: string;
  sinkFin: string;
  wall: string;
  portInner: string;
  portBorder: string;
  portFilled: string;
  packet: string;
  packetHead: string;
  burst: string;
  burstGap: string;
  pulse: string;
  relayOn: string;
  relayOff: string;
  bit: string;
  bitCore: string;
  bitDead: string;
  /** Contorno del bit: lo separa de pulsos y relés del mismo tono. */
  bitOutline: string;
  energyHigh: string;
  energyMid: string;
  energyLow: string;
  energyTrack: string;
  /** `shadowBlur` (px) de los pulsos; máximo 20. */
  pulseGlow: number;
  /** `shadowBlur` (px) del bit; máximo 20. */
  bitGlow: number;
  /** Scanlines tenues de monitor CRT sobre el canvas. */
  scanlines: boolean;
  /** Color de las scanlines (solo si `scanlines`). */
  scanlineColor: string;
}
