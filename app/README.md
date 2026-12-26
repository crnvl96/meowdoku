# Meowdoku app

React + TypeScript frontend for Meowdoku, built with Vite and managed with pnpm. It is an installable PWA designed primarily for iOS Safari Home Screen use.

## Requirements

- Node, pnpm, and Go pinned in `.mise.toml` at the repository root (`mise install`); Go is needed to run the API locally
- Docker-compatible container runtime (Docker or Podman) for E2E tests; Testcontainers builds and runs the API image
- Chrome for E2E tests: system Chrome, or run `pnpm exec agent-browser install`

## Development

Start the API from the repository root, then the frontend:

```sh
make -C api run
```

```sh
cd app
pnpm install
pnpm dev
```

Vite proxies `/api` to `http://127.0.0.1:8080`; override the target with `MEOWDOKU_API_URL` if needed. The API stores the current board in SQLite. The dev server does not register the service worker; use `pnpm build && pnpm preview` to test the production PWA shell and offline behavior locally.

## PWA

- `public/manifest.webmanifest` describes the standalone app, theme/background colors, and SVG/PNG/maskable icons.
- `index.html` includes iOS Home Screen metadata, versioned `apple-touch-icon` links, and portrait startup images for current iPhone/iPad screen sizes under `public/splash/`.
- `pwa/service-worker.js` is the service worker template. The Vite build plugin in `vite.config.ts` verifies its build placeholders, injects a content-derived cache version and precache manifest, and generates `dist/sw.js`.
- The service worker serves navigations network-first with the cached `index.html` fallback, serves built static assets cache-first, and bypasses `/api/` so board snapshots are never served stale.
- `src/main.tsx` registers `/sw.js` with `updateViaCache: 'none'` in production and requests persistent storage when available.
- `src/features/play/boardStorage.ts` caches the latest board snapshot and pending-sync flag in `localStorage`. `useGameSession` restores it, retries pending saves on `online` and `visibilitychange`, and queues rapid edits in order.
- `Board/useBoardGestures.ts` owns pointer gestures: pressing a cell marks or clears it, and sliding across cells applies the starting cell's action to each newly crossed cell. Starting on clear marks clear cells (existing X marks and cats are immune); starting on X clears X cells (clear cells and cats are immune); starting on a cat changes nothing. Touch double-taps are detected from pointer events so placing/removing cats does not depend on native iOS Safari `dblclick` behavior. Mouse double-clicks and keyboard controls continue to work. Pointer edits accumulate in a session batch so a slide sends one save request on release. Cells use `touch-action: none` so touch drags mark cells instead of scrolling.

When deploying the production build, serve `sw.js` with `Cache-Control: no-cache` so browsers pick up new service worker versions promptly. Use HTTPS (or localhost during development) because service workers require a secure context.

## Verification

```sh
make check
```

`make check` is the deterministic verification gate. It runs:

- `pnpm install --frozen-lockfile` — verifies the lockfile matches `package.json`
- `pnpm typecheck` — strict `tsc -b` across app, config, and E2E projects
- `pnpm lint` — `oxlint --deny-warnings` using `@nkzw/oxlint-config` with type-aware rules via `tsrs`
- `pnpm fmt:check` — `oxfmt --check` with the project formatter configuration
- `pnpm test:coverage` — Vitest + React Testing Library with 80% coverage thresholds
- `pnpm build` — production Vite build plus generated `dist/sw.js`

Additional targets:

- `make test` / `make test-watch` — unit and component tests
- `make test-coverage` — unit and component tests with coverage thresholds
- `make e2e` — builds the API container image with Testcontainers and runs it with an isolated SQLite database inside the container, serves the production build, and drives `agent-browser` through game persistence, touch double-tap, PWA asset checks, service-worker offline reload, offline local persistence, reconnect sync, and an axe-core accessibility audit
- `make fix` — applies `oxfmt` then `oxlint --fix`
- `make fmt` / `make fmt-check` / `make lint` / `make typecheck` / `make build` — individual checks
- `make audit` — `pnpm audit --audit-level high` against the live advisory database; advisory and not part of the deterministic `check` gate

## Source layout

- `src/api/` — typed HTTP client for loading and saving board snapshots.
- `src/game/` — pure game domain: cells, board snapshot schema/parsing and grid geometry, procedural puzzle generation and solver, rules.
- `src/features/play/` — gameplay feature:
  - `PlayScreen.tsx` — feature container composing the rule guide, cat-silhouette region tracker, board, reset/give-up/next-stage controls, and solved status.
  - `CatFace.tsx` — reusable tuxedo cat illustration used by board pieces and the rule guide.
  - `useGameSession.ts` — stateful session hook for initial board state, puzzle loading/generation, loading, local persistence, save queue/retry, and cell presses.
  - `boardStorage.ts` — validated `localStorage` cache for the board snapshot + pending flag.
  - `puzzleStorage.ts` — validated `localStorage` cache for the generated puzzle regions.
  - `gameFeedback.ts` — pure derived state for invalid (rule-breaking) cells, filled regions, and progress/solved status.
  - `RuleGuide/`, `GameControls/`, `Board/`, `Cell/`, `GameStatus/` — presentational components with colocated CSS Modules and tests. `RuleGuide` shows the three illustrated rule cards; `GameControls` provides Reset board plus Give up or the solved-state Next stage action; `Board` renders the grid and delegates input to `useBoardGestures.ts`, which coordinates slide, touch double-tap, and click/double-click activation; `Cell` renders cat/X marks and handles the Shift keyboard shortcut; `GameStatus` renders the cat-silhouette region tracker and solved banner.
- `src/styles/` — shared design tokens and global base styles.
- `src/App.tsx` — thin application shell and composition root.
- `src/main.tsx` — root render, service worker registration, persistent storage request.
- `pwa/service-worker.js` — offline app-shell service worker template injected at build time.
- `public/` — favicon, web app manifest, icons, and iOS splash images.

Feature-specific components and state live inside the feature. Promote code to shared folders only when a second feature genuinely needs it.

## Styling

- Component styles live next to their component in `*.module.css` files (CSS Modules).
- Shared design tokens are CSS custom properties defined in `src/styles/tokens.css`.
- Global resets and base element styles live in `src/styles/global.css`.
- The light Root Loops theme with a white padded board on a nude backdrop, safe-area padding, reduced-motion handling, forced-colors fallbacks, and responsive board/status sizing are part of the iOS Home Screen experience.

## Test layout

- `src/**/*.test.ts(x)` — Vitest unit and React Testing Library component tests (jsdom)
- `e2e/run.ts` — end-to-end verification driven by `agent-browser`; `e2e/agent-browser.json` holds its pinned launch configuration
