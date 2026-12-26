# Development

This guide covers running Meowdoku locally, using the development container, changing the API/domain, and running the verification suite.

For the domain model, see [Entities](docs/entities.md). For the project overview, see the [README](README.md).

## Requirements

Tools are pinned in `.mise.toml`:

```sh
mise install
```

- Go `1.27.5`
- Node `26.15.0`
- pnpm `12.31.0`

Additional requirements:

- `make`, `git`
- A C toolchain (such as `gcc`) for `make -C api test-race`
- A Docker-compatible runtime (Docker or Podman) for the development container and Testcontainers E2E
- Chrome for E2E: system Chrome, or install it with `cd app && pnpm exec agent-browser install --with-deps`

## Run everything with Docker

From the repository root:

```sh
docker compose up --build
```

Open:

- App: http://localhost:5173
- API: http://localhost:8080/api/board

The development container (`Dockerfile.dev`) includes Go, Node, and pnpm. The entrypoint (`dev/entrypoint.sh`) starts the Go API and the Vite dev server together, and forwards shutdown signals to both.

How the compose setup works:

- The repository is bind-mounted at `/workspace`, so frontend changes are live reloaded by Vite.
- `app/node_modules`, the pnpm store, Go build cache, and the SQLite database live in named volumes.
- The SQLite database is stored at `/data/meowdoku.db` inside the container.
- Vite proxies `/api` to `http://127.0.0.1:8080` inside the container.

Useful commands:

```sh
docker compose logs -f dev       # follow API + Vite logs
docker compose restart dev       # restart both servers (needed after Go changes)
docker compose down              # stop container, keep volumes/DB
docker compose down -v           # stop and reset caches + SQLite data
```

## Run locally without Docker

### API

From the repository root:

```sh
make -C api run
```

Defaults:

- Port: `8080` (`PORT`)
- SQLite database: `data/meowdoku.db` relative to `api/` (`DATABASE_PATH`)

Useful direct checks:

```sh
curl http://127.0.0.1:8080/healthz
curl http://127.0.0.1:8080/api/board
```

Example save request:

```sh
curl -X PUT http://127.0.0.1:8080/api/board \
  -H 'Content-Type: application/json' \
  -d '{
    "size": 8,
    "cells": [
      {"state": "excluded"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"},
      {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"},
      {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"},
      {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"},
      {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"},
      {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"},
      {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"},
      {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}, {"state": "unmarked"}
    ]
  }'
```

### Frontend

In a second terminal:

```sh
cd app
pnpm install
pnpm dev
```

Vite proxies `/api` to `http://127.0.0.1:8080` by default. Override with `MEOWDOKU_API_URL` if the API is elsewhere:

```sh
MEOWDOKU_API_URL=http://127.0.0.1:9090 pnpm dev
```

## Project layout

```text
api/                 Go REST API + board persistence + SQLite store
  cmd/api/           Entry point and dependency wiring
  internal/game/     Domain: Cell states and Board validation
  internal/play/     Board use cases and snapshot coordination
  internal/store/    SQLite persistence, migrations, sqlc queries
  internal/store/db/ Generated sqlc code (do not edit by hand)
  internal/httpapi/  HTTP transport for /healthz and /api/board
app/                 React + TypeScript + Vite PWA frontend
  src/api/           Typed API client for board load/save
  src/game/          Frontend cell model, board snapshot schema/geometry, puzzle factory, rules
  src/features/play/ Gameplay feature container, session hook, local board cache, components, board gesture hook
  pwa/               Service worker template (build injects precache manifest)
  public/            Manifest, icons, and iOS splash screens
  e2e/               agent-browser + Testcontainers E2E harness
docs/                Rules, architecture, and domain documentation
dev/                 Development container entrypoint
```

## Database and sqlc workflow

The SQLite schema is in `api/internal/store/migrations/schema.sql` and queries are in `api/internal/store/queries.sql`. Generated Go code lives in `api/internal/store/db/` and is checked in.

After changing the schema or queries:

```sh
make -C api generate
make -C api check
```

`make -C api check` includes `sqlc compile` and `sqlc diff` so invalid SQL and stale generated code are caught before commit. Do not edit files under `api/internal/store/db/` manually.

## Verification

Run the required gates before declaring work complete:

```sh
make -C api check
make -C app check
make -C app e2e      # required for UI/flow changes
```

### API targets

- `make -C api check` — module hygiene, sqlc compile/diff, build, vet, lint, formatting, tests
- `make -C api fix` — regenerates sqlc code and applies safe automatic fixes; review the diff and rerun `check`
- `make -C api generate` — regenerates sqlc output
- `make -C api test-race` — tests with race detector
- `make -C api test-shuffle` — randomized test order with replay seed
- `make -C api vuln` — advisory vulnerability scan against the live database

### App targets

- `make -C app check` — frozen lockfile install, strict typecheck, lint, formatting, tests with coverage thresholds, production build (including generated `dist/sw.js`)
- `make -C app fix` — applies formatter and linter fixes
- `make -C app test` / `test-watch` / `test-coverage` — unit/component tests
- `make -C app e2e` — builds the API container image with Testcontainers, runs the real API + SQLite container, serves the production frontend build, and drives `agent-browser` through persistence/reload checks, touch double-taps, PWA metadata/service-worker checks, offline launch/local persistence, reconnect sync, and an axe accessibility audit
- `make -C app audit` — advisory dependency audit

E2E uses Testcontainers to build and start the real API image, so Docker must be running. The harness chooses a free preview port and passes `--bypass-lock`, so it can run while your local `pnpm preview` is running.

The production build generates `app/dist/sw.js` from `app/pwa/service-worker.js` and precaches the built app shell. `pnpm dev` does not register the service worker; use `pnpm build && pnpm preview` for local PWA/offline testing. Deployments should serve `sw.js` with `Cache-Control: no-cache` and HTTPS.

## Coding notes

- Keep frontend styling in CSS Modules with design tokens as CSS custom properties.
- Keep tests deterministic and hermetic:
  - API: `httptest`, `testing/synctest`, fakes, injected clocks; no real network or wall clock.
  - App: Vitest, React Testing Library, deterministic fixtures; E2E via `agent-browser` and pinned `app/e2e/agent-browser.json`.
- Use the pinned toolchains and tools from `api/go.mod` / `app/package.json`; do not install unpinned versions or use `@latest`.
- Rules, violations, and solved state are evaluated locally in the app; the server only validates board structure and size before persisting it.
- iOS Safari is the primary PWA target: safe-area padding, touch pointer handling, standalone metadata, opaque icons/splash images, and offline shell caching should be preserved when changing UI or build behavior.
- Add regression tests for bug fixes and run the applicable checks before committing.

## Environment reference

| Variable | Default | Used by | Purpose |
| --- | --- | --- | --- |
| `PORT` | `8080` | API | HTTP listen port |
| `DATABASE_PATH` | `data/meowdoku.db` (host) / `/data/meowdoku.db` (container) | API | SQLite database file |
| `MEOWDOKU_API_URL` | `http://127.0.0.1:8080` | Vite dev/preview proxy | Upstream API target |
