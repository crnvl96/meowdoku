# Meowdoku

A cozy cat logic puzzle: **one cat per row, column, and region, with no two cats touching — even diagonally.** The project is a Go REST API backed by SQLite and a React + Vite frontend, built toward an offline-capable PWA.

The current playable slice is a 1×1 board with a single interactive cell that cycles through `empty → X → cat → empty`. Board state is saved through the API and survives reloads and server restarts.

## Architecture

- **API** (`api/`) — Go domain model (`Cell`, `Board`, `Puzzle`, `RuleSet`), SQLite storage via `modernc.org/sqlite`, typed queries generated with `sqlc`, and REST endpoints:
  - `GET /healthz`
  - `GET /api/board`
  - `PUT /api/board`
- **App** (`app/`) — React + TypeScript + Vite frontend with a typed API client, CSS Modules, and a minimal bare-bones cell renderer.
- **E2E** — `agent-browser` drives the production build against the real API container (built and run with Testcontainers) and real SQLite inside the container.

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

See [`api/README.md`](api/README.md) and [`app/README.md`](app/README.md) for details.

## Verification

```sh
make -C api check     # sqlc compile/diff, build, vet, lint, tests
make -C app check     # typecheck, lint, format, tests, build
make -C app e2e       # Testcontainers API + SQLite + agent-browser E2E
```

E2E requires a Docker-compatible container runtime.

## Documentation index

- [Architecture](docs/architecture.md) — app and server responsibilities: gameplay and rules in the app, persistence and content on the server
- [Development guide](DEVELOPMENT.md) — Docker/local workflow, project layout, sqlc changes, verification, and coding notes
- [Entities](docs/entities.md) — high-level domain model (`Cell`, `Board`, `Puzzle`, `RuleSet`) and their relationships
- [API README](api/README.md) — API development, configuration, SQL generation, verification
- [App README](app/README.md) — frontend development, styling, verification
- [Agent guide](AGENTS.md) — canonical commands and repository rules for contributors/agents
