import type { CircuitPalette, LaneSpec } from "./types";

export const W = 800;
export const H = 600;
export const CELL = 40;
export const COLS = 20;
export const ROWS = 15;

// Filas del tablero
export const ROW_PORTS = 0;
export const ROW_SUBSTRATE_TOP = 1;
export const ROW_SUBSTRATE_BOTTOM = 5;
export const ROW_SINK = 6;
export const ROW_BUS_TOP = 7;
export const ROW_BUS_BOTTOM = 12;
export const ROW_START = 13;
export const ROW_ENERGY = 14; // no jugable

export const START_COL = 9;
export const START_ROW = ROW_START;

/** Puertos de salida (fila 0): 5 puertos de 2 casillas. */
export const PORT_COLS: readonly number[] = [1, 5, 9, 13, 17];
export const PORT_WIDTH = 2;

export const INITIAL_LIVES = 3;
export const HOP_MS = 120;
export const HOP_SCALE = 0.15; // +15 % en la mitad del salto
export const MAX_DT = 0.05; // s (50 ms)
export const DEATH_MS = 400;

/** Pista circular: columnas -4 .. 20 (24 casillas). */
export const TRACK = 24;
export const TRACK_MIN = -4;

/** Margen del bit en el bus (colisiones más justas). */
export const BUS_MARGIN = 0.15;

// Relés: 3 s encendido + 1,5 s apagado; los últimos 0,5 s encendido parpadean.
export const RELAY_CYCLE = 4.5;
export const RELAY_ON = 3;
export const RELAY_WARN = 0.5;
export const RELAY_BLINK_HZ = 8;
/** Desfase de cada grupo que hace ciclo (por índice de grupo). */
export const RELAY_OFFSETS: Readonly<Record<number, number>> = {
  0: 0,
  2: 2.25,
};

// Puntuación
export const POINTS_ROW = 10;
export const POINTS_PORT = 50;
export const POINTS_ENERGY = 10; // por segundo de energía restante
export const POINTS_ROUND = 200;
export const MAX_SCORE = 9_999_999;

/** ×1 en el nivel 1, +15 % por nivel, tope en el nivel 8 (×2,05). */
export const speedFactor = (level: number): number =>
  1 + 0.15 * (Math.min(level, 8) - 1);

/** Energía por cruce en segundos: 15 s en el nivel 1, mínimo 8 s. */
export const energyFor = (level: number): number => Math.max(8, 16 - level);

/** Tabla de carriles (velocidades a nivel 1, casillas/s). */
export const LANES: readonly LaneSpec[] = [
  { row: 1, kind: "pulse", width: 4, count: 3, dir: 1, speed: 1.5 },
  {
    row: 2,
    kind: "relay",
    width: 2,
    count: 4,
    dir: -1,
    speed: 2.0,
    cycling: [0],
    extraCycling: [2],
    extraFromLevel: 3,
  },
  { row: 3, kind: "pulse", width: 3, count: 3, dir: 1, speed: 2.5 },
  {
    row: 4,
    kind: "relay",
    width: 3,
    count: 3,
    dir: -1,
    speed: 1.8,
    cycling: [0],
    extraCycling: [2],
    extraFromLevel: 3,
  },
  { row: 5, kind: "pulse", width: 2, count: 4, dir: 1, speed: 3.0 },
  { row: 7, kind: "burst", width: 3, count: 2, dir: -1, speed: 2.0 },
  { row: 8, kind: "packet", width: 1, count: 4, dir: 1, speed: 3.5 },
  { row: 9, kind: "burst", width: 2, count: 3, dir: -1, speed: 2.5 },
  { row: 10, kind: "packet", width: 1, count: 3, dir: 1, speed: 4.0 },
  { row: 11, kind: "burst", width: 2, count: 3, dir: -1, speed: 1.8 },
  { row: 12, kind: "packet", width: 1, count: 3, dir: 1, speed: 2.2 },
];

/** Paleta inicial (fondo oscuro). Única fuente de colores del juego. */
export const PALETTE: CircuitPalette = {
  background: "#05080f",
  bus: "#0b0f1a",
  busLine: "rgba(0, 245, 255, 0.2)",
  substrate: "#0a1712",
  substrateTrace: "rgba(184, 115, 51, 0.3)",
  sink: "#141d33",
  sinkFin: "#2a3a5e",
  wall: "#0d1b2a",
  portInner: "#02040a",
  portBorder: "#ffd166",
  portFilled: "#00f5ff",
  packet: "#ff2e88",
  packetHead: "#ffd1e3",
  burst: "#ffd166",
  burstGap: "#05080f",
  pulse: "#00f5ff",
  relayOn: "#00ff88",
  relayOff: "rgba(0, 255, 136, 0.25)",
  bit: "#e6fbff",
  bitCore: "#00f5ff",
  bitDead: "#ff3b3b",
  energyHigh: "#00ff88",
  energyMid: "#ffd166",
  energyLow: "#ff3b3b",
  energyTrack: "#0d1b2a",
};
