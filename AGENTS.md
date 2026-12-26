# Agent guide

This repository relies on deterministic verification: work is complete only when the repository's mechanical checks pass.

## Canonical commands

Run from the repository root:

- `make -C api check` — required deterministic verification gate. It checks module hygiene, build, `go vet`, golangci-lint config, formatting, lint, and tests with `-count=1`.
- `make -C api fix` — applies safe automatic fixes (`go mod tidy`, `go fix`, `golangci-lint fmt`, `golangci-lint run --fix`). Review the diff and rerun `make -C api check`.
- `make -C api test-race` — runs tests with the race detector (requires a C toolchain).
- `make -C api test-shuffle` — runs tests in randomized order and prints the seed for replay.
- `make -C api vuln` — runs `govulncheck` against the live vulnerability database. Advisory; scheduled in CI and not part of the deterministic `check` gate.

## Rules

- Run `make -C api check` before declaring work complete. It must pass on a clean checkout in CI as well.
- Do not edit, skip, or weaken tests, linter rules, or build configuration just to make a check pass. Fix the root cause or report the blocker.
- Add a regression test for every bug fix, and keep tests hermetic: no real network, wall clock, or unseeded randomness. Use `httptest`, `testing/synctest`, fakes, and injected clocks.
- Use the pinned toolchain and tools: Go 1.27.5 via `.mise.toml`, and tools from `api/go.mod` via `go tool ...`. Do not install unpinned tool versions or use `@latest`.
- Do not commit built binaries; `api/bin/` is git-ignored.
