GO ?= go
GOLANGCI_LINT = $(GO) tool golangci-lint
GOVULNCHECK = $(GO) tool govulncheck
SQLC = $(GO) tool sqlc

.PHONY: run build generate fmt fmt-check fix lint vet test test-race test-shuffle vuln check

run:
	$(GO) run ./cmd/api

build:
	$(GO) build -trimpath -o bin/api ./cmd/api

generate:
	$(SQLC) generate

fmt:
	$(GOLANGCI_LINT) fmt ./...

fmt-check:
	$(GOLANGCI_LINT) fmt --diff ./...

fix:
	$(SQLC) generate
	$(GO) mod tidy
	$(GO) fix ./...
	$(GOLANGCI_LINT) fmt ./...
	$(GOLANGCI_LINT) run --fix ./...

lint:
	$(GOLANGCI_LINT) run ./...

vet:
	$(GO) vet ./...

test:
	$(GO) test -count=1 -timeout=60s ./...

test-race:
	$(GO) test -race -count=1 -timeout=120s ./...

test-shuffle:
	$(GO) test -count=1 -shuffle=on -timeout=60s ./...

vuln:
	$(GOVULNCHECK) ./...

check:
	$(GO) mod tidy -diff
	$(GO) mod verify
	$(SQLC) compile
	$(SQLC) diff
	$(GO) build -trimpath ./...
	$(GO) vet ./...
	$(GOLANGCI_LINT) config verify
	$(GOLANGCI_LINT) fmt --diff ./...
	$(GOLANGCI_LINT) run ./...
	$(GO) test -count=1 -timeout=60s ./...
