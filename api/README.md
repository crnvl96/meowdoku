# API

Go HTTP backend for Meowdoku.

## Requirements

- Go 1.27.5 (pinned in `.mise.toml` at the repository root; run `mise install` if you use mise)
- `make`
- A C toolchain such as `gcc` is required for `make test-race`

## Package layout

- `cmd/api` — entry point and dependency wiring (`store -> play -> httpapi`)
- `internal/game` — pure domain model: cell states and board validation
- `internal/play` — board use cases: load/save, board validation, and size matching; defines the store interface it consumes
- `internal/httpapi` — HTTP transport: request decoding, status mapping, JSON responses
- `internal/store` — SQLite persistence adapter, schema migrations, board seeding, and sqlc queries
- `internal/store/db` — sqlc-generated code (do not edit by hand)

## Development

Run the server:

```sh
make run
```

Build the binary:

```sh
make build
```

## SQL code generation

SQLite schema lives in `internal/store/migrations/schema.sql`, queries in `internal/store/queries.sql`, and generated Go code in `internal/store/db`. sqlc is pinned as a Go tool in `go.mod`:

```sh
make generate
```

## Container

```sh
docker build -t meowdoku-api .
docker run --rm -p 8080:8080 meowdoku-api
```

The container stores the SQLite database at `/data/meowdoku.db`.

## Verification

All Go tools are pinned in `go.mod` via Go's `tool` directive and invoked with `go tool`, so no global tool installs are needed.

```sh
make check
```

`make check` is the deterministic verification gate. It runs:

- `go mod tidy -diff` and `go mod verify`
- `sqlc compile` and `sqlc diff` (validates queries/schema and generated code freshness)
- `go build -trimpath ./...`
- `go vet ./...`
- `golangci-lint config verify`
- `golangci-lint fmt --diff ./...`
- `golangci-lint run ./...` (standard linters plus `errorlint`, `bodyclose`, `noctx`, and `gosec`)
- `go test -count=1 -timeout=60s ./...`

Additional targets:

- `make generate` — regenerates sqlc code from the schema and queries
- `make fix` — applies safe automatic fixes (`sqlc generate`, `go mod tidy`, `go fix`, `golangci-lint fmt`, `golangci-lint run --fix`); review the diff and rerun `make check`
- `make fmt` / `make fmt-check` / `make lint` / `make vet` / `make test` — individual checks
- `make test-race` — runs tests with the race detector
- `make test-shuffle` — runs tests in randomized order (Go prints the seed for replay)
- `make vuln` — runs `govulncheck ./...` against the live Go vulnerability database; advisory and scheduled in CI, not part of the deterministic `check` gate

## Configuration

| Variable        | Default            | Description                              |
| --------------- | ------------------ | ---------------------------------------- |
| `PORT`          | `8080`             | Port the HTTP server listens on          |
| `DATABASE_PATH` | `data/meowdoku.db` | SQLite database file for the saved board |

The database is created on startup and seeded with an 8×8 unmarked board.

## Endpoints

- `GET /healthz` — returns `200 OK` with `{"status":"ok"}`
- `GET /api/board` — returns the current board with its `size` and `cells`
- `PUT /api/board` — saves a full board snapshot (for example `{"size":8,"cells":[...]}` with 64 cells) and returns its `size` and `cells`; size must be between 4 and 9 and match the current board
