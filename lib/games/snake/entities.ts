import {
  CELL,
  COLS,
  FRUIT_DRAW_H,
  FRUIT_SPRITES,
  INITIAL_DIRECTION,
  INITIAL_SNAKE,
  ROWS,
  H,
  W,
} from "./constants";
import {
  createGlowSprite,
  createLayer,
  type Sprite,
  type SpriteCache,
} from "@/lib/games/render-cache";
import type { SnakePalette } from "./skins";
import type { Cell, Direction } from "./types";
export const DIR_VECTORS: Record<Direction, Cell> = {
  up: { col: 0, row: -1 },
  down: { col: 0, row: 1 },
  left: { col: -1, row: 0 },
  right: { col: 1, row: 0 },
};
export const OPPOSITE: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};
export const sameCell = (a: Cell, b: Cell): boolean =>
  a.col === b.col && a.row === b.row;
export const inBounds = (c: Cell): boolean =>
  c.col >= 0 && c.col < COLS && c.row >= 0 && c.row < ROWS;
export class Snake {
  /** Segmentos con la cabeza primero. */
  segments: Cell[];
  direction: Direction;
  /** Última casilla liberada por la cola en `step`; `grow` la recupera. */
  private lastTail: Cell | null = null;
  constructor() {
    this.segments = INITIAL_SNAKE.map((c) => ({ ...c }));
    this.direction = INITIAL_DIRECTION;
  }
  get head(): Cell {
    return this.segments[0];
  }
  /** Casilla que ocuparía la cabeza al avanzar en `dir`. */
  nextHead(dir: Direction): Cell {
    const v = DIR_VECTORS[dir];
    return { col: this.head.col + v.col, row: this.head.row + v.row };
  }
  /** `ignoreTail`: no cuenta la última casilla (la cola se libera en el mismo paso). */
  occupies(cell: Cell, ignoreTail = false): boolean {
    const end = ignoreTail ? this.segments.length - 1 : this.segments.length;
    for (let i = 0; i < end; i++) {
      if (sameCell(this.segments[i], cell)) return true;
    }
    return false;
  }
  /** Avanza una casilla en `dir`: añade la cabeza y quita la cola. */
  step(dir: Direction): void {
    this.direction = dir;
    this.segments.unshift(this.nextHead(dir));
    this.lastTail = this.segments.pop() ?? null;
  }
  /** Crece una casilla: devuelve la cola que `step` acaba de quitar. */
  grow(): void {
    if (this.lastTail) {
      this.segments.push(this.lastTail);
      this.lastTail = null;
    }
  }
}
export interface Fruit {
  cell: Cell;
  /** Clave de `FRUIT_SPRITES`. */
  sprite: string;
}
function drawBoard(ctx: CanvasRenderingContext2D, palette: SnakePalette): void {
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      ctx.fillStyle = palette.board[(col + row) % 2];
      ctx.fillRect(col * CELL, row * CELL, CELL, CELL);
    }
  }
}
/**
 * Capa estática del tablero (damero). Se crea al arrancar el motor y en
 * `setSkin`; en el frame solo se copia.
 */
export function createBoardLayer(palette: SnakePalette): HTMLCanvasElement {
  return createLayer(W, H, (ctx) => drawBoard(ctx, palette));
}
/** Scanlines tenues de monitor CRT (skin retro), cacheadas en una capa. */
export function createScanlineLayer(palette: SnakePalette): HTMLCanvasElement {
  return createLayer(W, H, (ctx) => {
    ctx.fillStyle = palette.scanlineColor;
    for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
  });
}
/**
 * Sprite de la fruta: disco, anillo con glow y el recorte del atlas ya
 * filtrado con `palette.fruitFilter`. Uno por tipo de fruta.
 */
function fruitSprite(
  cache: SpriteCache,
  img: HTMLImageElement,
  name: string,
  palette: SnakePalette,
): Sprite | null {
  const s = FRUIT_SPRITES[name];
  if (!s) return null;
  return cache.get(`fruit:${name}`, () =>
    createGlowSprite(CELL, CELL, palette.glow, (c) => {
      // Disco con anillo: la fruta se localiza aunque su sprite sea oscuro.
      const r = CELL / 2;
      c.save();
      c.shadowBlur = 0;
      c.beginPath();
      c.arc(r, r, r - 2, 0, Math.PI * 2);
      c.fillStyle = palette.fruitHalo;
      c.fill();
      c.restore();
      c.shadowColor = palette.fruitRing;
      c.lineWidth = 2;
      c.strokeStyle = palette.fruitRing;
      c.stroke();
      c.shadowBlur = 0;
      const dh = FRUIT_DRAW_H;
      const dw = (s.w / s.h) * dh;
      c.imageSmoothingEnabled = true;
      c.filter = palette.fruitFilter;
      c.drawImage(
        img,
        s.x,
        s.y,
        s.w,
        s.h,
        (CELL - dw) / 2,
        (CELL - dh) / 2,
        dw,
        dh,
      );
    }),
  );
}
export function drawFruit(
  ctx: CanvasRenderingContext2D,
  cache: SpriteCache,
  img: HTMLImageElement,
  fruit: Fruit,
  palette: SnakePalette,
): void {
  const s = fruitSprite(cache, img, fruit.sprite, palette);
  if (!s) return;
  const x = fruit.cell.col * CELL;
  const y = fruit.cell.row * CELL;
  ctx.drawImage(s.canvas, x + s.ox, y + s.oy);
}
/** Margen de cada segmento dentro de su casilla. */
const INSET = 3;
const SEG = CELL - INSET * 2;
/** Segmento redondeado con glow (`body` o `head`). */
function segmentSprite(
  cache: SpriteCache,
  color: string,
  key: "body" | "head",
  palette: SnakePalette,
): Sprite {
  return cache.get(`seg:${key}`, () =>
    createGlowSprite(SEG, SEG, palette.glow, (c) => {
      c.shadowColor = color;
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(0, 0, SEG, SEG, 10);
      c.fill();
    }),
  );
}
/** Conector con glow entre dos segmentos: horizontal (CELL×SEG) o vertical. */
function connectorSprite(
  cache: SpriteCache,
  horizontal: boolean,
  palette: SnakePalette,
): Sprite {
  const w = horizontal ? CELL : SEG;
  const h = horizontal ? SEG : CELL;
  return cache.get(horizontal ? "conn:h" : "conn:v", () =>
    createGlowSprite(w, h, palette.glow, (c) => {
      c.shadowColor = palette.body;
      c.fillStyle = palette.body;
      c.fillRect(0, 0, w, h);
    }),
  );
}
export function drawSnake(
  ctx: CanvasRenderingContext2D,
  cache: SpriteCache,
  snake: Snake,
  palette: SnakePalette,
): void {
  const body = segmentSprite(cache, palette.body, "body", palette);
  for (let i = 0; i < snake.segments.length; i++) {
    const seg = snake.segments[i];
    const x = seg.col * CELL + INSET;
    const y = seg.row * CELL + INSET;
    ctx.drawImage(body.canvas, x + body.ox, y + body.oy);
    // Conector con el segmento anterior para que el cuerpo sea continuo.
    if (i > 0) {
      const prev = snake.segments[i - 1];
      const px = prev.col * CELL + INSET;
      const py = prev.row * CELL + INSET;
      const horizontal = prev.row === seg.row;
      const conn = connectorSprite(cache, horizontal, palette);
      const cx = Math.min(x, px) + (prev.col === seg.col ? 0 : SEG / 2);
      const cy = Math.min(y, py) + (prev.row === seg.row ? 0 : SEG / 2);
      ctx.drawImage(conn.canvas, cx + conn.ox, cy + conn.oy);
    }
  }
  // Cabeza encima del cuerpo con su propio color (en clásico coincide).
  const head = segmentSprite(cache, palette.head, "head", palette);
  ctx.drawImage(
    head.canvas,
    snake.head.col * CELL + INSET + head.ox,
    snake.head.row * CELL + INSET + head.oy,
  );
  drawEyes(ctx, snake, palette);
}
function drawEyes(
  ctx: CanvasRenderingContext2D,
  snake: Snake,
  palette: SnakePalette,
): void {
  const v = DIR_VECTORS[snake.direction];
  const cx = snake.head.col * CELL + CELL / 2;
  const cy = snake.head.row * CELL + CELL / 2;
  // Perpendicular a la dirección de avance.
  const px = -v.row;
  const py = v.col;
  for (const side of [-1, 1]) {
    const ex = cx + v.col * 6 + px * side * 8;
    const ey = cy + v.row * 6 + py * side * 8;
    ctx.fillStyle = palette.eyeWhite;
    ctx.beginPath();
    ctx.arc(ex, ey, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.eyePupil;
    ctx.beginPath();
    ctx.arc(ex + v.col * 2, ey + v.row * 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}
