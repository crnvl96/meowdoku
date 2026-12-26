# Meowdoku

A cozy cat logic puzzle: **one cat per row, column, and region, with no two cats touching — even diagonally.** The project is a Go REST API backed by SQLite and a React + Vite frontend.

The current playable slice is a 4×4 board with colored regions. Single click toggles a cell between clear and X; double click places or removes a cat. The app evaluates all game rules locally for immediate violation and solved feedback, and board state is loaded from and saved through the API so it survives reloads and server restarts.

## Architecture

- **API** (`api/`) — Go domain model (`Cell`, `Board`), play use cases, SQLite storage via `modernc.org/sqlite`, typed queries generated with `sqlc`, and REST endpoints:
  - `GET /healthz`
  - `GET /api/board`
  - `PUT /api/board`
- **App** (`app/`) — React + TypeScript + Vite frontend with a typed API client, CSS Modules, feature-oriented play screen, and local puzzle/rules domain.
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

- [Rules](docs/rules.md) — how to play: goal, marks, and controls
- [Architecture](docs/architecture.md) — current app and server responsibilities and data flow
- [Entities](docs/entities.md) — domain model and persistence
- [Development guide](DEVELOPMENT.md) — Docker/local workflow, project layout, sqlc changes, verification, and coding notes
- [API README](api/README.md) — API development, configuration, SQL generation, verification
- [App README](app/README.md) — frontend development, styling, verification
- [Agent guide](AGENTS.md) — canonical commands and repository rules for contributors/agents
