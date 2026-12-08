import {
  BUS_MARGIN,
  CELL,
  HOP_MS,
  HOP_SCALE,
  LANES,
  PORT_COLS,
  PORT_WIDTH,
  RELAY_BLINK_HZ,
  RELAY_CYCLE,
  RELAY_OFFSETS,
  RELAY_ON,
  RELAY_WARN,
  ROW_BUS_BOTTOM,
  ROW_BUS_TOP,
  ROW_ENERGY,
  ROW_PORTS,
  ROW_SINK,
  ROW_START,
  ROW_SUBSTRATE_BOTTOM,
  ROW_SUBSTRATE_TOP,
  TRACK,
  TRACK_MIN,
  W,
  speedFactor,
} from "./constants";
import type { Bit, CircuitPalette, Lane, LaneEntity } from "./types";

// ─── Zonas ───────────────────────────────────────────────────────────

export const isSubstrateRow = (row: number): boolean =>
  row >= ROW_SUBSTRATE_TOP && row <= ROW_SUBSTRATE_BOTTOM;

export const isBusRow = (row: number): boolean =>
  row >= ROW_BUS_TOP && row <= ROW_BUS_BOTTOM;

// ─── Carriles ────────────────────────────────────────────────────────

/** Construye los 11 carriles de la tabla con la velocidad del nivel. */
export function buildLanes(level: number): Lane[] {
  const factor = speedFactor(level);
  return LANES.map((spec) => {
    const spacing = TRACK / spec.count;
    const cycling = new Set<number>(spec.cycling ?? []);
    if (
      spec.extraCycling &&
      spec.extraFromLevel !== undefined &&
      level >= spec.extraFromLevel
    ) {
      for (const i of spec.extraCycling) cycling.add(i);
    }
    const entities: LaneEntity[] = [];
    for (let i = 0; i < spec.count; i++) {
      const entity: LaneEntity = {
        col: TRACK_MIN + i * spacing,
        width: spec.width,
        kind: spec.kind,
      };
      if (spec.kind === "relay") {
        entity.cycles = cycling.has(i);
        if (entity.cycles) entity.phaseOffset = RELAY_OFFSETS[i] ?? 0;
      }
      entities.push(entity);
    }
    return {
      row: spec.row,
      speed: spec.speed * factor,
      dir: spec.dir,
      entities,
    };
  });
}

/** Mantiene `col` en la pista circular `[TRACK_MIN, TRACK_MIN + TRACK)`. */
export function wrapCol(col: number): number {
  const max = TRACK_MIN + TRACK;
  let c = col;
  while (c >= max) c -= TRACK;
  while (c < TRACK_MIN) c += TRACK;
  return c;
}

/** Avanza todas las entidades `dt` segundos (muta los carriles). */
export function moveLanes(lanes: Lane[], dt: number): void {
  for (const lane of lanes) {
    const delta = lane.speed * lane.dir * dt;
    for (const e of lane.entities) e.col = wrapCol(e.col + delta);
  }
}

export type RelayState = "on" | "warn" | "off";

/** Estado de un relé en el instante `t` (s); los que no hacen ciclo, siempre "on". */
export function relayState(entity: LaneEntity, t: number): RelayState {
  if (!entity.cycles) return "on";
  const raw = (t + (entity.phaseOffset ?? 0)) % RELAY_CYCLE;
  const ph = raw < 0 ? raw + RELAY_CYCLE : raw;
  if (ph >= RELAY_ON) return "off";
  if (ph >= RELAY_ON - RELAY_WARN) return "warn";
  return "on";
}

/** true si el relé sostiene al bit (encendido o parpadeando). */
export const relayOn = (entity: LaneEntity, t: number): boolean =>
  relayState(entity, t) !== "off";

const laneAt = (lanes: Lane[], row: number): Lane | undefined =>
  lanes.find((l) => l.row === row);

/** Bus: true si el bit (con margen) se solapa con un paquete o ráfaga. */
export function hitsTraffic(bit: Bit, lanes: Lane[]): boolean {
  if (!isBusRow(bit.row)) return false;
  const lane = laneAt(lanes, bit.row);
  if (!lane) return false;
  const a0 = bit.col + BUS_MARGIN;
  const a1 = bit.col + 1 - BUS_MARGIN;
  return lane.entities.some((e) => a0 < e.col + e.width && a1 >= e.col);
}

export interface Support {
  lane: Lane;
  entity: LaneEntity;
}

/** Sustrato: plataforma que contiene el centro del bit, o null (cortocircuito). */
export function getSupport(bit: Bit, lanes: Lane[], t: number): Support | null {
  const lane = laneAt(lanes, bit.row);
  if (!lane) return null;
  const center = bit.col + 0.5;
  const entity = lane.entities.find(
    (e) => center >= e.col && center < e.col + e.width,
  );
  if (!entity) return null;
  if (entity.kind === "relay" && !relayOn(entity, t)) return null;
  return { lane, entity };
}

/** Índice del puerto que contiene el centro de `col`, o -1 (pared). */
export function portAt(col: number): number {
  const center = col + 0.5;
  return PORT_COLS.findIndex((p) => center >= p && center < p + PORT_WIDTH);
}

// ─── Dibujo ──────────────────────────────────────────────────────────

const rowY = (row: number): number => row * CELL;

/** Fondo de todas las zonas (sin entidades ni puertos). */
export function drawBoard(
  ctx: CanvasRenderingContext2D,
  palette: CircuitPalette,
): void {
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, W, CELL * (ROW_ENERGY + 1));

  // Sustrato con pistas de cobre
  const subY = rowY(ROW_SUBSTRATE_TOP);
  const subH = (ROW_SUBSTRATE_BOTTOM - ROW_SUBSTRATE_TOP + 1) * CELL;
  ctx.fillStyle = palette.substrate;
  ctx.fillRect(0, subY, W, subH);
  ctx.strokeStyle = palette.substrateTrace;
  ctx.lineWidth = 2;
  for (let row = ROW_SUBSTRATE_TOP; row <= ROW_SUBSTRATE_BOTTOM; row++) {
    for (const f of [0.22, 0.78]) {
      const y = rowY(row) + CELL * f;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  }

  // Disipador y puerto de entrada con aletas
  for (const row of [ROW_SINK, ROW_START]) {
    const y = rowY(row);
    ctx.fillStyle = palette.sink;
    ctx.fillRect(0, y, W, CELL);
    ctx.fillStyle = palette.sinkFin;
    for (let x = 6; x < W; x += 16) ctx.fillRect(x, y + 6, 4, CELL - 12);
  }

  // Bus de datos con líneas de carril discontinuas
  const busY = rowY(ROW_BUS_TOP);
  const busH = (ROW_BUS_BOTTOM - ROW_BUS_TOP + 1) * CELL;
  ctx.fillStyle = palette.bus;
  ctx.fillRect(0, busY, W, busH);
  ctx.strokeStyle = palette.busLine;
  ctx.lineWidth = 2;
  ctx.setLineDash([16, 12]);
  for (let row = ROW_BUS_TOP + 1; row <= ROW_BUS_BOTTOM; row++) {
    const y = rowY(row);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

/** Fila 0: pared y 5 puertos (rellenos los ocupados). */
export function drawPorts(
  ctx: CanvasRenderingContext2D,
  palette: CircuitPalette,
  filled: readonly boolean[],
): void {
  const y = rowY(ROW_PORTS);
  ctx.fillStyle = palette.wall;
  ctx.fillRect(0, y, W, CELL);
  PORT_COLS.forEach((col, i) => {
    const x = col * CELL;
    const w = PORT_WIDTH * CELL;
    ctx.fillStyle = palette.portInner;
    ctx.fillRect(x + 3, y + 3, w - 6, CELL - 3);
    ctx.strokeStyle = palette.portBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, y + 3, w - 6, CELL - 3);
    if (filled[i]) {
      drawDiamond(ctx, x + w / 2, y + CELL / 2 + 2, 22, palette.portFilled);
    }
  });
}

/** Entidades de todos los carriles. `t` es el reloj de juego (s) para los relés. */
export function drawLanes(
  ctx: CanvasRenderingContext2D,
  palette: CircuitPalette,
  lanes: Lane[],
  t: number,
): void {
  for (const lane of lanes) {
    const y = rowY(lane.row);
    for (const e of lane.entities) {
      const x = e.col * CELL;
      const w = e.width * CELL;
      if (x + w < 0 || x > W) continue;
      switch (e.kind) {
        case "packet":
          drawPacket(ctx, palette, x, y, w, lane.dir);
          break;
        case "burst":
          drawBurst(ctx, palette, x, y, e.width);
          break;
        case "pulse":
          drawPulse(ctx, palette, x, y, w);
          break;
        case "relay":
          drawRelay(ctx, palette, x, y, e.width, relayState(e, t), t);
          break;
      }
    }
  }
}

function drawPacket(
  ctx: CanvasRenderingContext2D,
  palette: CircuitPalette,
  x: number,
  y: number,
  w: number,
  dir: 1 | -1,
): void {
  ctx.fillStyle = palette.packet;
  ctx.fillRect(x + 4, y + 8, w - 8, CELL - 16);
  ctx.fillStyle = palette.packetHead;
  const headX = dir === 1 ? x + w - 12 : x + 4;
  ctx.fillRect(headX, y + 8, 8, CELL - 16);
}

function drawBurst(
  ctx: CanvasRenderingContext2D,
  palette: CircuitPalette,
  x: number,
  y: number,
  cells: number,
): void {
  ctx.fillStyle = palette.burst;
  ctx.fillRect(x + 3, y + 7, cells * CELL - 6, CELL - 14);
  ctx.fillStyle = palette.burstGap;
  for (let i = 1; i < cells; i++)
    ctx.fillRect(x + i * CELL - 2, y + 7, 4, CELL - 14);
}

function drawPulse(
  ctx: CanvasRenderingContext2D,
  palette: CircuitPalette,
  x: number,
  y: number,
  w: number,
): void {
  ctx.save();
  ctx.shadowColor = palette.pulse;
  ctx.shadowBlur = palette.pulseGlow;
  ctx.fillStyle = palette.pulse;
  ctx.fillRect(x + 3, y + 10, w - 6, CELL - 20);
  ctx.restore();
}

function drawRelay(
  ctx: CanvasRenderingContext2D,
  palette: CircuitPalette,
  x: number,
  y: number,
  cells: number,
  state: RelayState,
  t: number,
): void {
  // Aviso: parpadeo a 8 Hz entre encendido y apagado.
  const lit =
    state === "on" ||
    (state === "warn" && Math.floor(t * RELAY_BLINK_HZ * 2) % 2 === 0);
  for (let i = 0; i < cells; i++) {
    const cx = x + i * CELL;
    if (lit) {
      ctx.fillStyle = palette.relayOn;
      ctx.fillRect(cx + 5, y + 5, CELL - 10, CELL - 10);
    } else {
      ctx.strokeStyle = palette.relayOff;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx + 5, y + 5, CELL - 10, CELL - 10);
    }
  }
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
): void {
  const h = size / 2;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - h);
  ctx.lineTo(cx + h, cy);
  ctx.lineTo(cx, cy + h);
  ctx.lineTo(cx - h, cy);
  ctx.closePath();
  ctx.fill();
}

/** Posición interpolada del bit (en casillas) y escala del salto. */
export function bitPose(bit: Bit): { col: number; row: number; scale: number } {
  if (!bit.hopping) return { col: bit.col, row: bit.row, scale: 1 };
  const p = Math.min(1, bit.hopT / HOP_MS);
  return {
    col: bit.fromCol + (bit.toCol - bit.fromCol) * p,
    row: bit.fromRow + (bit.toRow - bit.fromRow) * p,
    scale: 1 + HOP_SCALE * Math.sin(Math.PI * p),
  };
}

/** Rombo 28×28 con núcleo y contorno; color `bitDead` durante el destello de muerte. */
export function drawBit(
  ctx: CanvasRenderingContext2D,
  palette: CircuitPalette,
  bit: Bit,
  dead: boolean,
): void {
  const { col, row, scale } = bitPose(bit);
  const cx = col * CELL + CELL / 2;
  const cy = row * CELL + CELL / 2;
  const size = 28 * scale;
  ctx.save();
  ctx.shadowColor = dead ? palette.bitDead : palette.bitCore;
  ctx.shadowBlur = palette.bitGlow;
  drawDiamond(ctx, cx, cy, size, dead ? palette.bitDead : palette.bit);
  ctx.restore();
  // Contorno oscuro: separa el bit de la plataforma sobre la que viaja.
  ctx.save();
  ctx.strokeStyle = palette.bitOutline;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  if (!dead) drawDiamond(ctx, cx, cy, size * 0.45, palette.bitCore);
}

/** Barra de energía en la fila 14; `ratio` en [0, 1]. */
export function drawEnergy(
  ctx: CanvasRenderingContext2D,
  palette: CircuitPalette,
  ratio: number,
): void {
  const y = rowY(ROW_ENERGY);
  const r = Math.max(0, Math.min(1, ratio));
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, y, W, CELL);
  const x0 = CELL / 2;
  const bw = W - CELL;
  ctx.fillStyle = palette.energyTrack;
  ctx.fillRect(x0, y + 14, bw, CELL - 28);
  ctx.fillStyle =
    r > 0.5
      ? palette.energyHigh
      : r > 0.25
        ? palette.energyMid
        : palette.energyLow;
  ctx.fillRect(x0, y + 14, bw * r, CELL - 28);
}
