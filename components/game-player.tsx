"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { saveScore } from "@/app/juegos/[id]/jugar/actions";
import type { Game } from "@/lib/games";
import TouchPad, { useBlockTouchGestures } from "@/components/touch-pad";
import FpsMeter from "@/components/fps-meter";
import {
  REAL_GAMES,
  type GameAction,
  type GameEngine,
  type GameSnapshot,
} from "@/lib/games/registry";
import {
  DEFAULT_SKIN,
  SKIN_IDS,
  SKIN_LABELS,
  loadSkin,
  saveSkin,
  type SkinId,
} from "@/lib/games/skins";
const INITIAL_LIVES = 3;
const POINTS_PER_LEVEL = 2500;
const INITIALS_PATTERN = /^[A-Z0-9]{3}$/;
const ERROR_MESSAGES = {
  INITIALS: "Escribe 3 letras o números, por ejemplo ABC.",
  NO_SCORE: "Necesitas al menos 1 punto para entrar en el ranking.",
  FAILED: "No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.",
} as const;
const FALLBACK_SNAPSHOT: GameSnapshot = {
  score: 0,
  lives: INITIAL_LIVES,
  level: 1,
  phase: "playing",
};
export default function GamePlayer({
  game,
}: {
  game: Pick<Game, "id" | "title">;
}) {
  // Los juegos del registro usan un motor real; el resto conserva la simulación.
  const realGame = Object.hasOwn(REAL_GAMES, game.id)
    ? REAL_GAMES[game.id]
    : undefined;
  const isReal = realGame !== undefined;
  const hasSkins = realGame?.hasSkins === true;
  // El render de servidor usa el skin por defecto; el guardado se lee en cliente.
  const [skin, setSkin] = useState<SkinId>(DEFAULT_SKIN);
  const engineRef = useRef<GameEngine | null>(null);
  // Mantener pulsado el canvas no debe seleccionar texto ni abrir menús (iOS).
  const screenRef = useRef<HTMLDivElement>(null);
  useBlockTouchGestures(screenRef);
  const [snapshot, setSnapshot] = useState<GameSnapshot>(
    realGame?.initialSnapshot ?? FALLBACK_SNAPSHOT,
  );
  const [fakeScore, setScore] = useState(0);
  const [fakeLives, setLives] = useState(INITIAL_LIVES);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  // Menú ☰ de la barra compacta (solo visible con puntero táctil).
  const [menuOpen, setMenuOpen] = useState(false);
  const [name, setName] = useState("INVITADO");
  const [saved, setSaved] = useState(false);
  // Los juegos reales persisten: iniciales propias (3 caracteres) y estado de guardado.
  const [initials, setInitials] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Evita un segundo envío en el mismo instante, antes de que `saving` se refleje.
  const savingRef = useRef(false);
  const score = isReal ? snapshot.score : fakeScore;
  const lives = isReal ? snapshot.lives : fakeLives;
  // En la simulación el nivel se deriva de la puntuación.
  const level = isReal
    ? snapshot.level
    : 1 + Math.floor(fakeScore / POINTS_PER_LEVEL);
  const handleReady = useCallback((engine: GameEngine) => {
    engineRef.current = engine;
  }, []);
  // Mando táctil → misma entrada lógica que el teclado.
  const handleAction = useCallback((action: GameAction, pressed: boolean) => {
    engineRef.current?.input?.(action, pressed);
  }, []);
  const handleGameOver = useCallback(() => {
    setPaused(false);
    setOver(true);
  }, []);
  useEffect(() => {
    if (!hasSkins) return;
    const stored = loadSkin(game.id);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage solo existe en cliente
    if (stored !== DEFAULT_SKIN) setSkin(stored);
  }, [hasSkins, game.id]);
  // Medidor de FPS: solo con `?fps=1`, leído en cliente (sin useSearchParams).
  const [showFps, setShowFps] = useState(false);
  useEffect(() => {
    const fps = new URLSearchParams(window.location.search).get("fps") === "1";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la URL solo se lee en cliente
    if (fps) setShowFps(true);
  }, []);
  // Fase jugando: sin pausa, sin fin y, en los juegos reales, con el motor en «playing».
  const playing = !paused && !over && (!isReal || snapshot.phase === "playing");
  // Mientras se juega, <html data-playing> congela las animaciones decorativas
  // (SPEC 13). Se quita en pausa, en fin y al desmontar el player.
  useEffect(() => {
    if (!playing) return;
    const root = document.documentElement;
    root.dataset.playing = "";
    return () => {
      delete root.dataset.playing;
    };
  }, [playing]);
  const changeSkin = (next: SkinId) => {
    setSkin(next);
    saveSkin(game.id, next);
  };
  // Temporizador falso: el azar vive solo aquí, dentro del efecto.
  useEffect(() => {
    if (isReal || over || paused) return;
    const t = setInterval(
      () => setScore((s) => s + Math.floor(10 + Math.random() * 90)),
      220,
    );
    return () => clearInterval(t);
  }, [isReal, over, paused]);
  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    if (isReal) {
      if (next) engineRef.current?.pause();
      else engineRef.current?.resume();
    }
  };
  // Abrir el menú pausa la partida; al cerrarlo sigue en pausa hasta ⏸.
  const openMenu = () => {
    if (!paused && !over) togglePause();
    setMenuOpen(true);
  };
  const closeMenu = () => setMenuOpen(false);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);
  const endGame = () => {
    if (isReal) engineRef.current?.end();
    else setOver(true);
  };
  const restart = () => {
    if (isReal) engineRef.current?.restart();
    setScore(0);
    setLives(INITIAL_LIVES);
    setPaused(false);
    setOver(false);
    setMenuOpen(false);
    setSaved(false);
    setSaving(false);
    setSaveError(null);
    savingRef.current = false;
  };
  const handleSave = async () => {
    if (savingRef.current) return;
    if (!isReal) {
      // Simulación: solo feedback, no se persiste nada.
      setSaved(true);
      return;
    }
    const clean = initials.trim().toUpperCase();
    if (!INITIALS_PATTERN.test(clean)) {
      setSaveError(ERROR_MESSAGES.INITIALS);
      return;
    }
    if (score < 1) {
      setSaveError(ERROR_MESSAGES.NO_SCORE);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      const result = await saveScore(game.id, clean, score);
      if (result.ok) setSaved(true);
      else
        setSaveError(
          result.error === "INVALID"
            ? ERROR_MESSAGES.INITIALS
            : ERROR_MESSAGES.FAILED,
        );
    } catch {
      // Sin red u otro fallo del transporte: se puede reintentar.
      setSaveError(ERROR_MESSAGES.FAILED);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  const skinPicker = hasSkins && (
    <div className="skin-picker" role="group" aria-label="Skin del juego">
      <span className="skin-picker-label">SKIN</span>
      {SKIN_IDS.map((id) => (
        <button
          key={id}
          type="button"
          className={`skin-opt skin-${id}`}
          aria-pressed={skin === id}
          // No roba el foco: las teclas siguen llegando al juego.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => changeSkin(id)}
        >
          {SKIN_LABELS[id]}
        </button>
      ))}
    </div>
  );
  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{"♥ ".repeat(lives).trim() || "—"}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        {skinPicker}
        <div className="hud-actions">
          <button type="button" className="btn yellow" onClick={togglePause}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button type="button" className="btn magenta" onClick={endGame}>
            FIN
          </button>
          <Link href={`/juegos/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>
      <div className="player-hud-compact">
        <div className="hc-stats">
          <div className="hc-stat">
            <span className="l">PTS</span>
            <span className="v">{score.toLocaleString("es-ES")}</span>
          </div>
          <div className="hc-stat lives">
            <span className="l">VIDAS</span>
            <span className="v">{"♥".repeat(lives) || "—"}</span>
          </div>
          <div className="hc-stat level">
            <span className="l">NIVEL</span>
            <span className="v">{String(level).padStart(2, "0")}</span>
          </div>
        </div>
        <div className="hc-actions">
          <button
            type="button"
            className="hc-btn hc-pause"
            aria-label={paused ? "Reanudar" : "Pausar"}
            onClick={togglePause}
            disabled={over}
          >
            <span className={paused ? "ic ic-play" : "ic ic-pause"} />
          </button>
          <button
            type="button"
            className="hc-btn hc-end"
            aria-label="Terminar partida"
            onClick={endGame}
            disabled={over}
          >
            <span className="ic ic-close" />
          </button>
          <button
            type="button"
            className="hc-btn hc-menu"
            aria-label="Menú"
            aria-expanded={menuOpen}
            aria-controls="player-menu"
            onClick={menuOpen ? closeMenu : openMenu}
          >
            <span className="ic ic-menu" />
          </button>
        </div>
        {menuOpen && (
          <div
            id="player-menu"
            className="player-menu"
            role="dialog"
            aria-label="Menú de la partida"
          >
            {skinPicker}
            <div className="pm-actions">
              <button type="button" className="btn" onClick={closeMenu}>
                CERRAR
              </button>
              <Link href={`/juegos/${game.id}`} className="btn ghost">
                SALIR
              </Link>
            </div>
          </div>
        )}
      </div>
      <div className="crt">
        <div className="crt-screen" ref={screenRef}>
          {realGame ? (
            <realGame.Canvas
              onReady={handleReady}
              onChange={setSnapshot}
              onGameOver={handleGameOver}
              skin={skin}
            />
          ) : (
            <div className="game-arena">
              <div className="grid-floor" />
              <div className="enemy e1" />
              <div className="enemy e2" />
              <div className="enemy e3" />
              <div className="player-ship" />
            </div>
          )}
          {paused && (
            <div
              className="crt-content"
              style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}
            >
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  EN PAUSA
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--ink-dim)",
                    marginTop: 10,
                    letterSpacing: "0.16em",
                  }}
                >
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
          {showFps && <FpsMeter active={playing} />}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>
      {realGame && (
        <TouchPad
          layout={realGame.touch}
          onAction={handleAction}
          disabled={paused || over}
        />
      )}
      {over && (
        <div className="modal-bd">
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Fin del juego"
          >
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString("es-ES")}</div>
            {!saved ? (
              <>
                <div className="input-row">
                  <input
                    value={isReal ? initials : name}
                    onChange={(e) =>
                      isReal
                        ? setInitials(e.target.value.toUpperCase().slice(0, 3))
                        : setName(e.target.value.toUpperCase().slice(0, 10))
                    }
                    maxLength={isReal ? 3 : undefined}
                    placeholder="TUS INICIALES"
                    aria-label="Tus iniciales"
                    autoComplete="off"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-invalid={saveError ? true : undefined}
                    aria-describedby={saveError ? "save-error" : undefined}
                    disabled={saving}
                  />
                  <button
                    type="button"
                    className="btn yellow"
                    onClick={handleSave}
                    disabled={saving}
                  >
                    {saving ? "GUARDANDO…" : "GUARDAR PUNTUACIÓN"}
                  </button>
                </div>
                {saveError && (
                  <p id="save-error" className="save-error" role="alert">
                    {saveError}
                  </p>
                )}
              </>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button type="button" className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/games" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
