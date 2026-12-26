# Agent guide

This repository relies on deterministic verification: work is complete only when the repository's mechanical checks pass.

## Canonical commands

Run from the repository root.

### API

- `make -C api check` — required deterministic verification gate. It checks module hygiene, sqlc query compilation/generated-code freshness, build, `go vet`, golangci-lint config, formatting, lint, and tests with `-count=1`.
- `make -C api generate` — regenerates sqlc Go code from `api/internal/store/migrations/schema.sql` and `api/internal/store/queries.sql` into `api/internal/store/db`.
- `make -C api fix` — applies safe automatic fixes (`sqlc generate`, `go mod tidy`, `go fix`, `golangci-lint fmt`, `golangci-lint run --fix`). Review the diff and rerun `make -C api check`.
- `make -C api test-race` — runs tests with the race detector (requires a C toolchain).
- `make -C api test-shuffle` — runs tests in randomized order and prints the seed for replay.
- `make -C api vuln` — runs `govulncheck` against the live vulnerability database. Advisory; scheduled in CI and not part of the deterministic `check` gate.

### App

- `make -C app check` — required deterministic verification gate. It verifies the frozen pnpm lockfile, strict `tsc -b`, `oxlint --deny-warnings` with `@nkzw/oxlint-config` and type-aware `tsrs`, `oxfmt --check`, Vitest coverage thresholds, and the production build.
- `make -C app e2e` — builds the API container image with Testcontainers, runs the real API/SQLite container plus the production frontend build, and drives the `agent-browser` verification harness (including its axe accessibility audit). Requires a Docker-compatible container runtime; install the browser once locally with `cd app && pnpm exec agent-browser install` if system Chrome is unavailable. Required for UI or flow changes.
- `make -C app fix` — applies `oxfmt` and `oxlint --fix`. Review the diff and rerun `make -C app check`.
- `make -C app test-coverage` — unit and component tests with coverage thresholds.
- `make -C app audit` — runs `pnpm audit --audit-level high`. Advisory; scheduled in CI and not part of the deterministic `check` gate.

## Rules

- Run `make -C api check` and `make -C app check` before declaring work complete. They must pass on a clean checkout in CI as well. Run `make -C app e2e` for UI or flow changes.
- Do not edit, skip, or weaken tests, linter rules, formatter settings, tsconfig strictness, or build configuration just to make a check pass. Fix the root cause or report the blocker.
- Add a regression test for every bug fix, and keep tests hermetic: no real network, wall clock, or unseeded randomness. Use `httptest`, `testing/synctest`, fakes, and injected clocks on the API; use Vitest, React Testing Library, and `agent-browser` with deterministic fixtures and pinned config on the app.
- Use `agent-browser` for browser automation and UI verification. Its project config is `app/e2e/agent-browser.json`; from `app/`, load the core agent guide with `pnpm exec agent-browser skills get core` before exploratory use.
- Use the pinned toolchain and tools: Go 1.27.5, Node 26.15.0, and pnpm 12.31.0 via `.mise.toml`, with Go tools from `api/go.mod` via `go tool ...` (including sqlc) and frontend tools from `app/package.json`. Do not install unpinned tool versions or use `@latest`.
- Keep frontend styling in CSS Modules with design tokens as CSS custom properties.
- Do not commit built binaries or generated build/test output; `api/bin/`, `app/dist/`, and test reports are git-ignored.
