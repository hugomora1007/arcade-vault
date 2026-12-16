/**
 * Caché de dibujo compartida por los motores canvas (SPEC 13).
 *
 * `shadowBlur` y `ctx.filter` son lo más caro del canvas 2D en móvil: aplican
 * un desenfoque en cada llamada. Aquí se pagan una sola vez, al crear un
 * sprite o una capa en un canvas offscreen; en el frame solo queda `drawImage`.
 *
 * Solo cliente: usa `document.createElement("canvas")`, así que se llama desde
 * los motores (que ya viven en cliente), nunca durante el SSR.
 */

/** Canvas offscreen con el resultado de `draw`, con margen para el glow. */
export type Sprite = {
  canvas: HTMLCanvasElement;
  /** Desplazamiento desde el origen lógico de la entidad hasta la esquina del sprite. */
  ox: number;
  oy: number;
};

function makeCanvas(
  w: number,
  h: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("render-cache: canvas 2D no disponible");
  return { canvas, ctx };
}

/**
 * Sprite con glow: se dibuja una vez con shadowBlur y después solo con drawImage.
 *
 * `w`×`h` es el tamaño lógico de la entidad. El sprite añade un margen de
 * `ceil(glow * 2)` px por lado para que el halo no se recorte. Antes de llamar
 * a `draw`, el contexto ya está trasladado al origen lógico de la entidad y
 * tiene `shadowBlur = glow`; `draw` pone el `shadowColor` (y puede cambiar el
 * blur entre trazos). Para pintar: `drawImage(s.canvas, x + s.ox, y + s.oy)`.
 */
export function createGlowSprite(
  w: number,
  h: number,
  glow: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): Sprite {
  const margin = Math.ceil(Math.max(0, glow) * 2);
  const { canvas, ctx } = makeCanvas(w + margin * 2, h + margin * 2);
  ctx.translate(margin, margin);
  ctx.shadowBlur = glow;
  draw(ctx);
  return { canvas, ox: -margin, oy: -margin };
}

/** Capa estática a tamaño de canvas (fondo, scanlines). */
export function createLayer(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(w, h);
  draw(ctx);
  return canvas;
}

/** Caché por clave (p. ej. `${kind}:${width}:${color}`); `clear()` en setSkin. */
export class SpriteCache {
  private readonly sprites = new Map<string, Sprite>();

  get(key: string, make: () => Sprite): Sprite {
    let sprite = this.sprites.get(key);
    if (!sprite) {
      sprite = make();
      this.sprites.set(key, sprite);
    }
    return sprite;
  }

  /** Libera una entrada (p. ej. el sprite de un asteroide destruido). */
  delete(key: string): void {
    this.sprites.delete(key);
  }

  clear(): void {
    this.sprites.clear();
  }
}
