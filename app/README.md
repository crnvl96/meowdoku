# Meowdoku app

React + TypeScript frontend for Meowdoku, built with Vite and managed with pnpm.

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

Vite proxies `/api` to `http://127.0.0.1:8080`; override the target with `MEOWDOKU_API_URL` if needed. The API stores the current board in SQLite.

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
- `pnpm build` — production Vite build

Additional targets:

- `make test` / `make test-watch` — unit and component tests
- `make test-coverage` — unit and component tests with coverage thresholds
- `make e2e` — builds the API container image with Testcontainers and runs it with an isolated SQLite database inside the container, serves the production build, and drives `agent-browser` through game state persistence and reload checks plus its axe-core accessibility audit
- `make fix` — applies `oxfmt` then `oxlint --fix`
- `make fmt` / `make fmt-check` / `make lint` / `make typecheck` / `make build` — individual checks
- `make audit` — `pnpm audit --audit-level high` against the live advisory database; advisory and not part of the deterministic `check` gate

## Source layout

- `src/api/` — typed HTTP client for board snapshots.
- `src/game/` — pure game domain: cells, puzzle factory, rules, validation.
- `src/features/play/` — gameplay feature:
  - `PlayScreen.tsx` — feature container composing the board and status.
  - `useGameSession.ts` — stateful session hook for puzzle setup, loading, saving, and cell presses.
  - `gameFeedback.ts` — pure derived state for violations, invalid cells, and status messages.
  - `Board/`, `Cell/`, `GameStatus/` — presentational components with colocated CSS Modules and tests.
- `src/styles/` — shared design tokens and global base styles.
- `src/App.tsx` — thin application shell and composition root.

Feature-specific components and state live inside the feature. Promote code to shared folders only when a second feature genuinely needs it.

## Styling

- Component styles live next to their component in `*.module.css` files (CSS Modules).
- Shared design tokens are CSS custom properties defined in `src/styles/tokens.css`.
- Global resets and base element styles live in `src/styles/global.css`.

## Test layout

- `src/**/*.test.ts(x)` — Vitest unit and React Testing Library component tests (jsdom)
- `e2e/run.ts` — end-to-end verification driven by `agent-browser`; `e2e/agent-browser.json` holds its pinned launch configuration
