# API

Go HTTP backend for Meowdoku.

## Requirements

- Go 1.27.5 (pinned in `.mise.toml` at the repository root)

## Development

Run the server:

```sh
make run
```

Run tests and checks:

```sh
make check
```

Build the binary:

```sh
make build
```

## Configuration

| Variable | Default | Description                  |
| -------- | ------- | ---------------------------- |
| `PORT`   | `8080`  | Port the HTTP server listens on |

## Endpoints

- `GET /healthz` — returns `200 OK` with `{"status":"ok"}`
