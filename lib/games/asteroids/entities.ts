import { H, POWERUP_TTL, RADII, SPEEDS, TRIPLE_SPREAD, W } from "./constants";
import {
  createGlowSprite,
  type Sprite,
  type SpriteCache,
} from "@/lib/games/render-cache";
import type { AsteroidsPalette } from "./skins";
// ── Utils ────────────────────────────────────────────────────────────────────
export const wrap = (v: number, max: number): number => ((v % max) + max) % max;
export const dist = (
  a: { x: number; y: number },
  b: { x: number; y: number },
): number => Math.hypot(a.x - b.x, a.y - b.y);
export const rand = (min: number, max: number): number =>
  min + Math.random() * (max - min);
export const randInt = (min: number, max: number): number =>
  Math.floor(rand(min, max + 1));
export type AsteroidSize = 1 | 2 | 3;
/** `shadowBlur` del skin, con el tope de 20 px. */
const glowOf = (palette: AsteroidsPalette): number =>
  Math.max(0, Math.min(palette.glow, 20));
/**
 * Sprite con el glow del skin para una figura vectorial centrada en el origen.
 * `box` es la semianchura/semialtura de la caja lógica (con margen para el
 * trazo); `paint` dibuja en coordenadas de la entidad. Pintar con `blitAt`.
 */
function vectorSprite(
  boxX: number,
  boxY: number,
  color: string,
  palette: AsteroidsPalette,
  paint: (ctx: CanvasRenderingContext2D) => void,
): Sprite {
  const s = createGlowSprite(boxX * 2, boxY * 2, glowOf(palette), (c) => {
    c.shadowColor = color;
    c.translate(boxX, boxY);
    paint(c);
  });
  // ox/oy pasan a ser relativos al centro de la entidad.
  return { canvas: s.canvas, ox: s.ox - boxX, oy: s.oy - boxY };
}
/** Dibuja un sprite centrado en el origen actual (tras translate/rotate). */
function blitAt(ctx: CanvasRenderingContext2D, s: Sprite, scale = 1): void {
  if (scale === 1) {
    ctx.drawImage(s.canvas, s.ox, s.oy);
    return;
  }
  ctx.drawImage(
    s.canvas,
    s.ox * scale,
    s.oy * scale,
    s.canvas.width * scale,
    s.canvas.height * scale,
  );
}
// ── Bullet ───────────────────────────────────────────────────────────────────
export class Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttl = 1.1;
  radius = 2;
  dead = false;
  constructor(x: number, y: number, angle: number) {
    const SPEED = 520;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
  }
  update(dt: number): void {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }
  draw(
    ctx: CanvasRenderingContext2D,
    cache: SpriteCache,
    palette: AsteroidsPalette,
  ): void {
    const r = this.radius;
    const s = cache.get(`bullet:${r}`, () =>
      vectorSprite(r + 1, r + 1, palette.bullet, palette, (c) => {
        c.fillStyle = palette.bullet;
        c.beginPath();
        c.arc(0, 0, r, 0, Math.PI * 2);
        c.fill();
      }),
    );
    ctx.drawImage(s.canvas, this.x + s.ox, this.y + s.oy);
  }
}
// ── Asteroid ─────────────────────────────────────────────────────────────────
/** Id único por asteroide: clave de su sprite (la forma es fija). */
let nextAsteroidId = 0;
export class Asteroid {
  readonly id = nextAsteroidId++;
  x: number;
  y: number;
  size: AsteroidSize;
  radius: number;
  vx: number;
  vy: number;
  rotSpeed: number;
  rot: number;
  verts: Array<[number, number]> = [];
  dead = false;
  constructor(x: number, y: number, size: AsteroidSize = 3) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.radius = RADII[size];
    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);
    // Polígono irregular
    const n = randInt(8, 13);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }
  update(dt: number): void {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }
  split(): Asteroid[] {
    if (this.size <= 1) return [];
    const next = (this.size - 1) as AsteroidSize;
    return [
      new Asteroid(this.x, this.y, next),
      new Asteroid(this.x, this.y, next),
    ];
  }
  /** Clave de su sprite en la caché del motor; se libera al destruirlo. */
  get spriteKey(): string {
    return `ast:${this.id}`;
  }
  draw(
    ctx: CanvasRenderingContext2D,
    cache: SpriteCache,
    palette: AsteroidsPalette,
  ): void {
    const box = this.radius + 2;
    const s = cache.get(this.spriteKey, () =>
      vectorSprite(box, box, palette.asteroid, palette, (c) => {
        c.strokeStyle = palette.asteroid;
        c.lineWidth = 1.5;
        c.lineJoin = "round";
        c.beginPath();
        c.moveTo(this.verts[0][0], this.verts[0][1]);
        for (let i = 1; i < this.verts.length; i++)
          c.lineTo(this.verts[i][0], this.verts[i][1]);
        c.closePath();
        c.stroke();
      }),
    );
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    blitAt(ctx, s);
    ctx.restore();
  }
}
// ── PowerUp ──────────────────────────────────────────────────────────────────
export class PowerUp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius = 12;
  ttl = POWERUP_TTL;
  dead = false;
  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(20, 40);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }
  update(dt: number): void {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }
  draw(
    ctx: CanvasRenderingContext2D,
    cache: SpriteCache,
    palette: AsteroidsPalette,
  ): void {
    if (this.ttl < 2 && Math.floor(this.ttl * 8) % 2 === 0) return;
    const pulse = 0.85 + Math.sin(performance.now() / 150) * 0.15;
    // Sprite al tamaño máximo del pulso; se escala con drawImage.
    const r = this.radius;
    const s = cache.get(`powerup:${r}`, () =>
      vectorSprite(r + 2, r + 2, palette.powerUp, palette, (c) => {
        c.strokeStyle = palette.powerUp;
        c.lineWidth = 2;
        c.strokeRect(-r, -r, r * 2, r * 2);
      }),
    );
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(Math.PI / 4);
    blitAt(ctx, s, pulse);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = palette.powerUpText;
    ctx.font = "bold 12px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("3x", this.x, this.y);
    ctx.restore();
  }
}
// ── Ship ─────────────────────────────────────────────────────────────────────
/** Teclas de control que el motor vuelca en la nave antes de cada `update`. */
export interface ShipInput {
  left: boolean;
  right: boolean;
  up: boolean;
}
export class Ship {
  x = W / 2;
  y = H / 2;
  angle = -Math.PI / 2;
  vx = 0;
  vy = 0;
  radius = 12;
  thrusting = false;
  invincible = 3;
  shootCooldown = 0;
  tripleShot = 0;
  dead = false;
  input: ShipInput = { left: false, right: false, up: false };
  reset(): void {
    this.x = W / 2;
    this.y = H / 2;
    this.angle = -Math.PI / 2;
    this.vx = 0;
    this.vy = 0;
    this.radius = 12;
    this.thrusting = false;
    this.invincible = 3;
    this.shootCooldown = 0;
    this.dead = false;
  }
  update(dt: number): void {
    if (this.dead) return;
    if (this.invincible > 0) this.invincible -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.tripleShot > 0) this.tripleShot -= dt;
    const ROT = 3.5; // rad/s
    const THRUST = 260; // px/s²
    const DRAG = 0.987;
    if (this.input.left) this.angle -= ROT * dt;
    if (this.input.right) this.angle += ROT * dt;
    this.thrusting = this.input.up;
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }
    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }
  tryShoot(): Bullet[] {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    if (this.tripleShot > 0) {
      return [
        new Bullet(ox, oy, this.angle - TRIPLE_SPREAD),
        new Bullet(ox, oy, this.angle),
        new Bullet(ox, oy, this.angle + TRIPLE_SPREAD),
      ];
    }
    return [new Bullet(ox, oy, this.angle)];
  }
  draw(
    ctx: CanvasRenderingContext2D,
    cache: SpriteCache,
    palette: AsteroidsPalette,
  ): void {
    if (this.dead) return;
    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0)
      return;
    // Silueta clásica: triángulo con muesca trasera. Caja simétrica que cubre
    // de la nariz (x = 20) al ala (x = -12) con margen para el trazo.
    const hull = cache.get("ship", () =>
      vectorSprite(22, 11, palette.ship, palette, (c) => {
        c.strokeStyle = palette.ship;
        c.lineWidth = 1.5;
        c.lineJoin = "round";
        c.beginPath();
        c.moveTo(20, 0); // nariz
        c.lineTo(-12, -9); // ala izquierda
        c.lineTo(-7, 0); // muesca trasera
        c.lineTo(-12, 9); // ala derecha
        c.closePath();
        c.stroke();
      }),
    );
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    blitAt(ctx, hull);
    // Llama del propulsor: un sprite por longitud entera (6..14 px).
    if (this.thrusting && Math.random() > 0.35) {
      const len = Math.round(rand(6, 14));
      const flame = cache.get(`flame:${len}`, () =>
        vectorSprite(8 + len + 2, 6, palette.thrust, palette, (c) => {
          c.strokeStyle = palette.thrust;
          c.lineWidth = 1.5;
          c.lineJoin = "round";
          c.beginPath();
          c.moveTo(-8, -4);
          c.lineTo(-8 - len, 0);
          c.lineTo(-8, 4);
          c.stroke();
        }),
      );
      blitAt(ctx, flame);
    }
    ctx.restore();
  }
}
// ── Partículas (explosión) ───────────────────────────────────────────────────
export class Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  ttl: number;
  dead = false;
  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl = this.life;
  }
  update(dt: number): void {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }
  draw(ctx: CanvasRenderingContext2D, palette: AsteroidsPalette): void {
    const alpha = this.ttl / this.life;
    ctx.strokeStyle = `rgba(${palette.particleRgb}, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}
