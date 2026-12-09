import {
  COLS,
  DEATH_MS,
  H,
  HOP_MS,
  INITIAL_LIVES,
  MAX_DT,
  MAX_SCORE,
  POINTS_ENERGY,
  POINTS_PORT,
  POINTS_ROUND,
  POINTS_ROW,
  PORT_COLS,
  ROW_PORTS,
  ROW_START,
  START_COL,
  START_ROW,
  W,
  energyFor,
} from "./constants";
import {
  bitPose,
  buildLanes,
  createBoardLayer,
  createScanlineLayer,
  drawBit,
  drawEnergy,
  drawFilledPorts,
  drawLanes,
  getSupport,
  hitsTraffic,
  isBusRow,
  isSubstrateRow,
  moveLanes,
  portAt,
} from "./entities";
import type { GameAction } from "@/lib/games/registry";
import { SpriteCache } from "@/lib/games/render-cache";
import { DEFAULT_SKIN, type SkinId } from "@/lib/games/skins";
import { SKINS } from "./skins";
import type {
  Bit,
  CircuitCallbacks,
  CircuitPalette,
  CircuitEngine,
  CircuitPhase,
  CircuitSnapshot,
  HopDir,
  Lane,
} from "./types";

const KEY_TO_ACTION: Record<string, GameAction> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};

const ACTION_TO_DIR: Partial<Record<GameAction, HopDir>> = {
  up: "up",
  down: "down",
  left: "left",
  right: "right",
};

function isFormField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

const newBit = (): Bit => ({
  col: START_COL,
  row: START_ROW,
  hopping: false,
  hopT: 0,
  fromCol: START_COL,
  fromRow: START_ROW,
  toCol: START_COL,
  toRow: START_ROW,
});

export function createCircuitRunnerEngine(
  canvas: HTMLCanvasElement,
  callbacks: CircuitCallbacks,
  skin: SkinId = DEFAULT_SKIN,
): CircuitEngine {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D no disponible");

  // ── Estado (todo dentro de la closure) ─────────────────────────────────────
  let lanes: Lane[] = [];
  let bit: Bit = newBit();
  let ports: boolean[] = [];
  let score = 0;
  let lives = INITIAL_LIVES;
  let level = 1;
  let phase: CircuitPhase = "playing";
  /** Segundos de energía restantes del cruce actual. */
  let energy = 0;
  /** Fila más alta (número menor) alcanzada en el cruce actual. */
  let bestRow = ROW_START;
  /** Búfer de 1 dirección para la pulsación durante un salto. */
  let buffered: HopDir | null = null;
  /** ms restantes del destello de muerte (0 = vivo). */
  let deathMs = 0;
  /** El bit se dibuja en rojo (destello o muerte final). */
  let deadFlash = false;
  /** Reloj de juego en s (solo avanza jugando): ciclo de los relés. */
  let clock = 0;

  let started = false;
  let paused = false;
  let destroyed = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let lastSnapshot: CircuitSnapshot | null = null;
  /** Paleta activa; `setSkin` la cambia en caliente. */
  let palette: CircuitPalette = SKINS[skin];

  // ── Caché de dibujo (SPEC 13): sin shadowBlur ni tablero redibujado en el frame
  const sprites = new SpriteCache();
  let boardLayer: HTMLCanvasElement;
  let scanlineLayer: HTMLCanvasElement | null;
  /** Regenera las capas y vacía los sprites; al crear el motor y en `setSkin`. */
  function buildCaches(): void {
    sprites.clear();
    boardLayer = createBoardLayer(palette);
    scanlineLayer = palette.scanlines ? createScanlineLayer(palette) : null;
  }
  buildCaches();

  // ── Emisión hacia React ────────────────────────────────────────────────────
  function emit(): void {
    const snap: CircuitSnapshot = { score, lives, level, phase };
    const prev = lastSnapshot;
    if (
      prev &&
      prev.score === snap.score &&
      prev.lives === snap.lives &&
      prev.level === snap.level &&
      prev.phase === snap.phase
    ) {
      return;
    }
    lastSnapshot = snap;
    callbacks.onChange(snap);
  }

  // ── Lógica del juego ───────────────────────────────────────────────────────
  function addScore(points: number): void {
    score = Math.min(MAX_SCORE, Math.floor(score + points));
  }

  function initGame(): void {
    lanes = buildLanes(1);
    ports = PORT_COLS.map(() => false);
    score = 0;
    lives = INITIAL_LIVES;
    level = 1;
    phase = "playing";
    clock = 0;
    deathMs = 0;
    deadFlash = false;
    respawn();
  }

  /** Bit en la entrada, energía llena y nuevo cruce. */
  function respawn(): void {
    bit = newBit();
    energy = energyFor(level);
    bestRow = ROW_START;
    buffered = null;
    deadFlash = false;
  }

  function finishGame(): void {
    if (phase !== "playing") return;
    phase = "gameover";
    buffered = null;
    stopLoop();
    draw();
    emit();
    callbacks.onGameOver(score);
  }

  function killBit(): void {
    if (phase !== "playing" || deathMs > 0) return;
    // Congela el bit donde está (si moría a mitad de salto).
    const pose = bitPose(bit);
    bit.col = pose.col;
    bit.row = pose.row;
    bit.hopping = false;
    buffered = null;
    deadFlash = true;
    lives = Math.max(0, lives - 1);
    if (lives === 0) {
      finishGame();
      return;
    }
    deathMs = DEATH_MS;
  }

  function completeRound(): void {
    addScore(POINTS_ROUND);
    level += 1;
    ports = PORT_COLS.map(() => false);
    lanes = buildLanes(level);
  }

  function startHop(dir: HopDir): void {
    let toCol = bit.col;
    let toRow = bit.row;
    if (dir === "up") toRow -= 1;
    else if (dir === "down") toRow += 1;
    else if (dir === "left") toCol -= 1;
    else toCol += 1;
    // No se baja de la fila de entrada (la 14 es la barra de energía).
    if (toRow > ROW_START || toRow < ROW_PORTS) return;
    // Un salto lateral que deja el centro fuera del tablero se ignora.
    const center = toCol + 0.5;
    if (center < 0 || center >= COLS) return;
    bit.hopping = true;
    bit.hopT = 0;
    bit.fromCol = bit.col;
    bit.fromRow = bit.row;
    bit.toCol = toCol;
    bit.toRow = toRow;
  }

  function land(): void {
    bit.hopping = false;
    bit.col = bit.toCol;
    bit.row = bit.toRow;
    if (!isSubstrateRow(bit.row)) {
      bit.col = Math.max(0, Math.min(COLS - 1, Math.round(bit.col)));
    }

    if (bit.row === ROW_PORTS) {
      const idx = portAt(bit.col);
      if (idx < 0 || ports[idx]) {
        killBit();
        return;
      }
      ports[idx] = true;
      addScore(POINTS_PORT + Math.floor(energy) * POINTS_ENERGY);
      if (ports.every(Boolean)) completeRound();
      respawn();
      return;
    }

    if (bit.row < bestRow) {
      bestRow = bit.row;
      addScore(POINTS_ROW);
    }
  }

  function update(dt: number): void {
    clock += dt;
    moveLanes(lanes, dt);

    if (deathMs > 0) {
      deathMs -= dt * 1000;
      if (deathMs <= 0) {
        deathMs = 0;
        respawn();
      }
      return;
    }

    energy -= dt;
    if (energy <= 0) {
      energy = 0;
      killBit();
      return;
    }

    if (bit.hopping) {
      bit.hopT += dt * 1000;
      if (bit.hopT >= HOP_MS) land();
      if (phase !== "playing" || deathMs > 0) return;
    }

    if (!bit.hopping) {
      if (isSubstrateRow(bit.row)) {
        const support = getSupport(bit, lanes, clock);
        if (!support) {
          killBit(); // cortocircuito o relé apagado
          return;
        }
        bit.col += support.lane.speed * support.lane.dir * dt;
        const center = bit.col + 0.5;
        if (center < 0 || center >= COLS) {
          killBit(); // arrastrado fuera del borde
          return;
        }
      } else if (isBusRow(bit.row) && hitsTraffic(bit, lanes)) {
        killBit();
        return;
      }

      if (buffered) {
        const dir = buffered;
        buffered = null;
        startHop(dir);
      }
    }
  }

  // ── Dibujo (sin HUD: solo la barra de energía) ─────────────────────────────
  function draw(): void {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(boardLayer, 0, 0);
    drawFilledPorts(ctx, palette, ports);
    drawLanes(ctx, sprites, palette, lanes, clock);
    drawBit(ctx, sprites, palette, bit, deadFlash);
    drawEnergy(ctx, palette, energy / energyFor(level));
    if (scanlineLayer) ctx.drawImage(scanlineLayer, 0, 0);
  }

  // ── Input ──────────────────────────────────────────────────────────────────
  /** Punto único de entrada para teclado y mando táctil. */
  function applyAction(action: GameAction, pressed: boolean): void {
    if (destroyed || paused || phase !== "playing") return;
    if (!pressed) return; // Acción discreta: soltar no hace nada.
    if (deathMs > 0) return; // Durante el destello la entrada se ignora.
    const dir = ACTION_TO_DIR[action];
    if (!dir) return;
    if (bit.hopping) buffered = dir;
    else startHop(dir);
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (isFormField(e.target)) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const action = KEY_TO_ACTION[e.code];
    if (!action) return;
    if (phase !== "playing" || paused) return;
    e.preventDefault();
    applyAction(action, true);
  }

  // ── Bucle principal ────────────────────────────────────────────────────────
  function loop(ts: number): void {
    if (destroyed || paused || phase !== "playing") {
      rafId = null;
      return;
    }
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_DT);
    lastTime = ts;
    update(dt);
    if (phase === "playing") {
      draw();
      emit();
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  }

  function startLoop(): void {
    if (destroyed || !started || paused || rafId !== null) return;
    if (phase !== "playing") return;
    // Reinicia la referencia de tiempo: el tiempo en pausa no cuenta en dt.
    lastTime = null;
    rafId = requestAnimationFrame(loop);
  }

  function stopLoop(): void {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  // ── API pública ────────────────────────────────────────────────────────────
  initGame();

  return {
    start() {
      if (destroyed || started) return;
      started = true;
      window.addEventListener("keydown", onKeyDown);
      emit();
      draw();
      startLoop();
    },
    pause() {
      if (destroyed || paused) return;
      paused = true;
      stopLoop();
    },
    resume() {
      if (destroyed || !paused) return;
      paused = false;
      startLoop();
    },
    restart() {
      if (destroyed) return;
      stopLoop();
      initGame();
      paused = false;
      draw();
      emit();
      startLoop();
    },
    end() {
      if (destroyed) return;
      finishGame();
    },
    input(action, pressed) {
      applyAction(action, pressed);
    },
    setSkin(next) {
      // Solo cambia la paleta: el estado de la partida no se toca.
      palette = SKINS[next];
      buildCaches();
      if (!destroyed) draw();
    },
    destroy() {
      destroyed = true;
      stopLoop();
      window.removeEventListener("keydown", onKeyDown);
    },
  };
}
