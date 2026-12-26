PNPM ?= pnpm

.PHONY: install dev build preview typecheck lint fmt fmt-check test test-watch test-coverage e2e fix audit check

install:
	$(PNPM) install --frozen-lockfile

dev:
	$(PNPM) dev

build:
	$(PNPM) build

preview:
	$(PNPM) preview

typecheck:
	$(PNPM) typecheck

lint:
	$(PNPM) lint

fmt:
	$(PNPM) fmt

fmt-check:
	$(PNPM) fmt:check

test:
	$(PNPM) test

test-watch:
	$(PNPM) test:watch

test-coverage:
	$(PNPM) test:coverage

e2e:
	$(PNPM) test:e2e

fix:
	$(PNPM) fmt
	$(PNPM) lint:fix

audit:
	$(PNPM) audit --audit-level high

check:
	$(PNPM) install --frozen-lockfile
	$(PNPM) typecheck
	$(PNPM) lint
	$(PNPM) fmt:check
	$(PNPM) test:coverage
	$(PNPM) build
