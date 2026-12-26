# Meowdoku

A cozy cat logic puzzle: **one cat per row, column, and region, with no two cats touching — even diagonally.** The project is a Go REST API backed by SQLite and a React + Vite frontend, built as an installable PWA for iOS Home Screen use.

The current playable slice is a 9×9 board with procedurally generated, connected colored regions and a unique solution. Tap or click a cell to toggle it between clear and X; slide your finger or mouse across cells to apply the starting cell's action to the cells you cross without touching cats; double-tap or double-click places or removes a cat. The app evaluates all game rules locally, highlights rule-breaking cats with glowing red borders without interrupting play, keeps a local copy of the board for offline play, and syncs snapshots through the API so progress survives reloads, server restarts, and coming back online.

## Architecture

- **API** (`api/`) — Go domain model (`Cell`, `Board`), play use cases, SQLite storage via `modernc.org/sqlite`, typed queries generated with `sqlc`, and REST endpoints:
  - `GET /healthz`
  - `GET /api/board`
  - `PUT /api/board`
- **App** (`app/`) — React + TypeScript + Vite frontend with a typed API client, CSS Modules, feature-oriented play screen, local puzzle/rules domain, web app manifest, iOS Home Screen icons/splash screens, and a service worker that caches the app shell for offline launches.
- **PWA** — installable from Safari via **Share → Add to Home Screen**. The app shell loads offline, gameplay persists locally, and pending edits sync to the API when the app is online or visible again.
- **E2E** — `agent-browser` drives the production build against the real API container (built and run with Testcontainers) and real SQLite inside the container, including touch double-tap, service worker, offline reload, and reconnect sync checks.

## Quick start with Docker

From the repository root:

```sh
docker compose up --build
```

Then open:

- App: http://localhost:5173
- API: http://localhost:8080/api/board

The development image contains Go 1.27.5, Node 26.15.0, and pnpm 12.31.0, starts both servers, mounts the repository for frontend live reload, and keeps the SQLite database in a Docker volume.

Stop everything with `Ctrl+C` (or `docker compose down`).

## Local development without Docker

Run the API:

```sh
make -C api run
```

Run the frontend in another terminal:

```sh
cd app
pnpm install
pnpm dev
```

The Vite dev server is for local development and does not register the service worker. To test the PWA build locally, run `cd app && pnpm build && pnpm preview` and open the preview URL in Safari (or a browser with a device emulator); service workers require a secure context such as `https://` or `localhost`.

See [`api/README.md`](api/README.md) and [`app/README.md`](app/README.md) for details.

## Verification

```sh
make -C api check     # sqlc compile/diff, build, vet, lint, tests
make -C app check     # typecheck, lint, format, tests, build
make -C app e2e       # Testcontainers API + SQLite + agent-browser E2E
```

E2E requires a Docker-compatible container runtime.

## Documentation index

- [Rules](docs/rules.md) — how to play: goal, marks, and controls
- [Architecture](docs/architecture.md) — current app, PWA, and server responsibilities and data flow
- [Entities](docs/entities.md) — domain model and persistence
- [Puzzle generation](docs/puzzle-generation.md) — unique-solution procedural board generation
- [State machines](docs/state-machines.md) — explicit cell, session-sync, gesture, and game-status state machines
- [Development guide](DEVELOPMENT.md) — Docker/local workflow, project layout, sqlc changes, verification, and coding notes
- [API README](api/README.md) — API development, configuration, SQL generation, verification
- [App README](app/README.md) — frontend/PWA development, styling, verification
- [Agent guide](AGENTS.md) — canonical commands and repository rules for contributors/agents
