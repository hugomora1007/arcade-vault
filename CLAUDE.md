# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Arcade Vault: a platform to play games online and compete for the highest score. UI text, code comments and specs are written in Spanish.

Current state: marketing home, about page with a real contact form, game library, game detail, player, hall of fame and a visual-only auth screen. Catalog and leaderboards live in Supabase. Some games have real canvas engines (e.g. Asteroides, Tetris, Arkanoid, Snake); the rest of the catalog still uses the simulated player. Full list of games (real and simulated): `references/implemented-games.md`.

## Commands

- `npm run dev` — dev server (Turbopack)
- `npm run build` / `npm run start` — production build / serve (the build fails if the Supabase catalog can't be read)
- `npm run lint` — ESLint (flat config in `eslint.config.mjs`, `eslint-config-next`; `references/**` is ignored)
- Prettier 3 with default config (`.prettierrc` is `{}`).

No test runner is configured. Verify changes in the running app (Playwright MCP screenshots/logs land in `.playwright-mcp/`).

## Next.js version warning

`AGENTS.md` states this is a Next.js (16.x) with breaking changes versus training data. Before writing Next.js code, read the relevant guide in `node_modules/next/dist/docs/` (`01-app`, `02-pages`, `03-architecture`, ...) and heed deprecation notices. `next dev` rewrites the `nextjs-agent-rules` and `nextjs-agent-feedback` blocks in `AGENTS.md`; leave them intact.

## Workflow: Spec Driven Design

Every feature starts as a spec in `specs/NN-slug.md` (Spanish; header with `Status`, `Depends on`, `Date`, `Objective`). Specs 01–09 are all `Implementado`.

- `/spec <feature>` — designs a spec section by section (asks questions first). Writes only the `.md`.
- `game-planner` — project subagent (`.claude/agents/game-planner.md`) that decides which game fits the platform next. Remembers past suggestions in `.claude/agent-memory/game-planner/` (`memory: project`, versioned) and keeps the ToDo `references/game-suggestions-todo.md`. Never writes specs or code; its pick feeds `/game-spec`.
- `/game-spec <folder in references/started-games | game idea>` — project skill (`.claude/skills/game-spec/`) that writes the spec to bring a game into the platform (canvas engine, `games` row via migration, real leaderboard), following specs 05–09.
- `game-jam` — project subagent (`.claude/agents/game-jam.md`): given a theme, designs one original game and writes a draft spec package in `specs/game-jam/<game-id>/` (`README.md` + `01-…-juego-real.md` + `02-…` ampliación [+ `03-…` pulido]), same format as specs 07–09. Drafts there are not implemented directly: once approved, promote each to `specs/NN-slug.md` and run `/spec-impl`.
- `/spec-impl <NN-spec-name>` — implements an approved spec: creates and switches to branch `spec-NN-slug` (`specs/.spec-config.yml` → `AutoCreateBranch: true`), works step by step, then the spec status is set to `Implementado`. Each spec is merged via PR.
- `/spec-impl-game <NN-spec-name>` — project skill (`.claude/skills/spec-impl-game/`) for game specs: reads and follows phases 1–4 of `spec-impl/SKILL.md` verbatim, then (lint + dev server check) launches `skin-designer` for the new game id and, only after it finishes, `mobile-porter` for `/juegos/<id>/jugar` and then `game-performance-booster` for `<id>`, asking for confirmation before each agent. Never in parallel, never commits.

`spec` and `spec-impl` come from `Klerith/fernando-skills` (`npx skills@latest add Klerith/fernando-skills`, pinned in `skills-lock.json`; copies in `.claude/skills/` and `.agents/skills/`).

## Skills

Usa siempre /frontend-design para diseñar las interfaces de usuario.

## Agents

Project subagents live in `.claude/agents/` (loaded at session start; restart after adding one).

- **`game-planner`** (`.claude/agents/game-planner.md`, model `opus`) — plans and decides which game fits Arcade Vault next. Use it when the user asks for game ideas or "the next game".
  - Reads the catalog (`references/implemented-games.md`), `lib/games.ts`, `lib/games/registry.ts`, `specs/`, `references/started-games/`, `references/source-assets/` and the `cover-*` classes before proposing.
  - Scores 1–3 candidates (leaderboard fit, HUD mapping to `GameSnapshot`, 4:3 canvas, keyboard, neon look, replayability, feasibility, category balance, reuse) and recommends one. Original/genre games only, never recreations of a specific title.
  - Memory: `memory: project` → `.claude/agent-memory/game-planner/` (`MEMORY.md` index, `suggestions.md`, `preferences.md`), versioned in git so past suggestions are never repeated.
  - Keeps the ToDo `references/game-suggestions-todo.md` (sections Pendientes / En spec / implementados / Descartados; entries are moved, never deleted).
  - Writes only those two locations: no specs, code, migrations or DB changes. Next step is always `/game-spec <idea>`.
- **`game-jam`** (`.claude/agents/game-jam.md`, model `opus`) — receives a theme and designs one original game for it, without asking questions. Use it when the user gives a game-jam theme.
  - Reads specs 07–09 in full, the `game-spec` template, the catalog, `lib/games/registry.ts`, migrations (next `sort_order`), `cover-*` classes and assets before designing.
  - Writes `specs/game-jam/<game-id>/`: `README.md` (pitch, criteria table, discarded concepts), `01-<id>-juego-real.md` (playable core + migration + leaderboard) and `02-<id>-<ampliación>.md`, both complete; optional `03-<id>-<pulido>.md`. All `Borrador`; own decisions marked «(decisión del agente, pendiente de revisar)».
  - Memory: `memory: project` → `.claude/agent-memory/game-jam/MEMORY.md` (theme → game-id index, discarded concepts).
  - Writes only those two locations: no code, migrations, CSS or DB changes; never overwrites an existing jam folder.
- **`skin-designer`** (`.claude/agents/skin-designer.md`, model `opus`) — audits and implements skins for real games, **one game at a time: the one the user names** (if none is given it returns the list of `REAL_GAMES` and asks which). Use it when the user asks to review or set up a game's skins/themes.
  - Every game in `REAL_GAMES` must have at least 3 skins: `clasico` (default), `neon`, `retro`; each must look good on the dark theme (dark board bg, WCAG contrast ≥ 3:1 entities / ≥ 4.5:1 canvas text, computed with a script). Simulated games are out of scope.
  - Contract it creates/enforces: `lib/games/skins.ts` (`SkinId`, `DEFAULT_SKIN`, `SKIN_LABELS`, `loadSkin/saveSkin` with key `arcade-vault:skin:<gameId>`), `lib/games/<slug>/skins.ts` (`SKINS: Record<SkinId, Palette>`), `GameEngine.setSkin`, `GameCanvasProps.skin`, skin selector in `game-player.tsx`. Guide: `references/started-games/03-tetris/`.
  - Verifies with lint, `tsc` and Playwright screenshots (`.playwright-mcp/skins/`). Keeps the matrix `references/game-with-themes.md`; memory in `.claude/agent-memory/skin-designer/`. Never touches migrations, DB, mechanics or scoring. «Solo auditar» → report only.
- **`mobile-porter`** (`.claude/agents/mobile-porter.md`, model `opus`) — audits and fixes how the site looks and works on desktop and in the phone browser (no PWA), **one route at a time: the one the user names** (if none is given it returns the route list with its status and asks which). Use it when the user asks to review mobile, responsive layout or touch controls.
  - `specs/10-controles-tactiles-movil.md` is the contract for the player on mobile (touch pad, compact HUD, ☰ menu, hidden nav/footer); it never reverts its decisions.
  - Checks at 390×844 / 360×740 / 844×390 with touch emulated via CDP (`browser_run_code_unsafe`; `browser_resize` alone doesn't match `pointer: coarse`) and 1280×800 desktop: no horizontal overflow, touch targets ≥ 44 px, inputs ≥ 16 px, no console errors, desktop unchanged.
  - Writes only responsive CSS in `app/globals.css` (no `:root` tokens / `cover-*`), presentational JSX/classes in `components/**` and `app/**`, the matrix `references/mobile-status.md` and memory `.claude/agent-memory/mobile-porter/`. Never engines, mechanics, skins, DB, specs or PWA. Screenshots in `.playwright-mcp/mobile/`. «Solo auditar» → report only.
- **`game-performance-booster`** (`.claude/agents/game-performance-booster.md`, model `opus`) — audits and optimizes the rendering performance of real games, **one game at a time: the id of `REAL_GAMES` the user names** (if none is given it returns the list with its status in `references/performance.md` and asks which). Use it when the user asks to review a game's performance, FPS or mobile stutter.
  - `specs/13-rendimiento-juegos-movil.md` is the contract: checks the engine against the SPEC 13 anti-patterns (per-frame `shadowBlur`/`ctx.filter`, static backgrounds and scanlines redrawn each frame, near-static entities rescaled each frame, `setSkin` not invalidating caches, cache leaks) and fixes them with `lib/games/render-cache.ts`.
  - Measures before/after with `?fps=1` on a production build (`:3100`) following the protocol in `references/performance.md` (mobile 390×844 touch + CPU 4× ≥ 55 fps / p95 ≤ 20 ms; desktop ≥ 58 fps), compares screenshots in `.playwright-mcp/perf/antes|despues/` and updates that matrix; memory in `.claude/agent-memory/game-performance-booster/`.
  - Writes only drawing/cache code in `lib/games/<slug>/**` and its canvas component, additions to `render-cache.ts`, the matrix and its memory. Never changes look (glow, scanlines, resolution), mechanics, palettes, `game-player.tsx`/`globals.css`, DB or specs; never commits. «Solo auditar» → report only.

## Hooks

No hooks are active. `.claude/hooks/format-and-lint.mjs` (Prettier + ESLint + blank-line stripping on `Write|Edit`) was an experiment and is no longer registered in `.claude/settings.json`; the script is kept for reference. Format with `npx prettier --write <file>` and `npm run lint` when needed.

## Architecture

- App Router only (`app/`), React 19, TypeScript strict, path alias `@/*` → repo root.
- `next.config.ts` enables `cacheComponents` and `partialPrefetching`, plus `experimental.agentFeedback`. `cacheComponents` changes caching/dynamic-rendering semantics, so consult the docs before writing data fetching or dynamic code.
- Tailwind CSS v4, wired through a Turbopack rule (`@tailwindcss/turbopack` loader for `*.css`) rather than PostCSS. Theme tokens and the arcade/neon styles (cover classes like `cover-snake`) live in `app/globals.css`.
- `app/layout.tsx` uses the globally generated `LayoutProps<"/">` type (no import needed).
- UI prototype to port from: `references/templates/` (React via CDN). Original games/assets to port: `references/started-games/`, `references/source-assets/`. Reference code only — never imported.

### Routes

| Route                | Purpose                                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------- |
| `/`                  | Landing (`components/home/*`, mock data in `lib/home.ts`)                                                   |
| `/about`             | About + contact form → Server Action `app/about/actions.ts` (Resend, honeypot, `lib/contact.ts` validation) |
| `/games`             | Library with category filter (`components/library.tsx`, `game-card.tsx`)                                    |
| `/juegos/[id]`       | Game detail + top scores                                                                                    |
| `/juegos/[id]/jugar` | Player (`components/game-player.tsx`); score saving via `app/juegos/[id]/jugar/actions.ts`                  |
| `/salon`             | Hall of fame (`components/hall-of-fame.tsx`, `ranking-state.tsx`)                                           |
| `/auth`              | Visual only (`components/auth-form.tsx`); real auth is a future spec                                        |
| `/api/health`        | Checks the Supabase connection                                                                              |

`proxy.ts` (Next 16 replacement for middleware) matches `/juegos/:id` and `/juegos/:id/jugar` and rewrites unknown game ids to a real 404, because with `cacheComponents` `notFound()` would otherwise answer 200.

### Supabase

- Clients in `lib/supabase/`: `server.ts` (cookies), `client.ts` (browser), `public.ts` (no cookies — use it inside `"use cache"` and `generateStaticParams`), `env.ts` (validates `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; static `process.env.X` access only). Types in `database.types.ts` (regenerate after schema changes).
- Schema (`supabase/migrations/`): `games` (slug `id` `^[a-z0-9-]+$`, `cat`, `cover`, `color`, unique `sort_order`), `scores` (`player_name` = 3 chars `^[A-Z0-9]{3}$`, `score` 1..9 999 999), view `game_stats` (`best`, `plays`). RLS: public select on both, public insert on `scores`, no update/delete.
- The DB is the single source for catalog and rankings. `lib/games.ts` only keeps types (`Game`, `Category`, `CATS`); `lib/scores.ts` keeps `ScoreRow`.
- Reads: `lib/db/games.ts` (`getGames`, `getGame`, `getTopScores`, `getStaticGameParams`) use `"use cache"` + `cacheLife("hours")` + `cacheTag(SCORES_CACHE_TAG)`. `saveScore` validates at runtime, inserts and calls `updateTag(SCORES_CACHE_TAG)`.
- New catalog rows go in as a migration (`supabase/migrations/<timestamp>_add_game_<slug>.sql`). The Supabase MCP server is configured in `.mcp.json`.
- Env vars: see `specs/.env.template` (copy to `.env.local`). Resend vars (`RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`) are server-only — never prefix them with `NEXT_PUBLIC_`.

### Real games

- `lib/games/registry.ts` defines the shared contract (`GameEngine`: `start/pause/resume/restart/end/destroy`; `GameSnapshot`: `score/lives/level/phase`; `GameCanvasProps`: `onReady/onChange/onGameOver`) and `REAL_GAMES`, keyed by `game.id`. `game-player.tsx` uses the engine when the id is in `REAL_GAMES`, otherwise the simulation.
- Each game lives in `lib/games/<slug>/` (`constants.ts`, `types.ts`, `entities.ts` for pure logic/drawing, `engine.ts` for loop/input/lifecycle) plus `components/games/<slug>-canvas.tsx`. Sprites go in `public/games/<slug>/` and are loaded on the client only (no `Image` during SSR).
- Registered (examples): `asteroides`, `tetris`, `arkanoid` (spritesheet, 5 levels, win condition), `snake` (fruit atlas, built from scratch). For the complete list see `references/implemented-games.md`.
- Adding a game: `/game-spec` → approve → `/spec-impl-game` (engine + canvas + registry entry + migration, then `skin-designer` → `mobile-porter` → `game-performance-booster`; plain `/spec-impl` also works but skips the agents).
- Performance (SPEC 13): nothing in the per-frame draw may call `shadowBlur` or `ctx.filter` per entity. Pre-render glow into sprites with `lib/games/render-cache.ts` (`createGlowSprite`, `createLayer`, `SpriteCache`), cache static backgrounds/scanlines in layers, and rebuild the caches in `setSkin`. Before closing a game spec, measure with `?fps=1` (protocol and baseline in `references/performance.md`): mobile profile (390×844, touch, CPU 4×) ≥ 55 fps mean and p95 ≤ 20 ms, desktop ≥ 58 fps. `game-performance-booster` runs this audit and measurement for one game.
- Skins: every real game needs `clasico`/`neon`/`retro` palettes that pass the dark-mode rules; run `skin-designer` after adding a game (status in `references/game-with-themes.md`).
