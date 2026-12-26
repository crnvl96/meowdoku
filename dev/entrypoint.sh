#!/usr/bin/env bash
set -euo pipefail

api_pid=""
web_pid=""

cleanup() {
  local status=$?
  trap - EXIT INT TERM

  if [[ -n "$api_pid" ]] && kill -0 "$api_pid" 2>/dev/null; then
    kill "$api_pid" 2>/dev/null || true
  fi
  if [[ -n "$web_pid" ]] && kill -0 "$web_pid" 2>/dev/null; then
    kill "$web_pid" 2>/dev/null || true
  fi
  if [[ -n "$api_pid" ]]; then
    wait "$api_pid" 2>/dev/null || true
  fi
  if [[ -n "$web_pid" ]]; then
    wait "$web_pid" 2>/dev/null || true
  fi

  exit "$status"
}
trap cleanup EXIT INT TERM

cd /workspace/api
go run ./cmd/api &
api_pid=$!

cd /workspace/app
pnpm install --frozen-lockfile --store-dir /pnpm-store --package-import-method=copy
pnpm exec vite --host 0.0.0.0 --port 5173 --strictPort &
web_pid=$!

wait -n "$api_pid" "$web_pid"
