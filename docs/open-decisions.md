# Open decisions

Questions to settle before implementing [local-first generation and sync](local-first-sync.md). The overall boundary is agreed; the details below are still open.

## Already accepted

- The app owns puzzle definition or generation and the local board; the game works offline.
- Rules live in the app for immediate feedback; the server validates snapshots as a gate.
- The server accepts generic snapshots for any valid board size, extracts metadata, and persists them.
- The client may receive the puzzle definition, including regions and solution; this is an accepted trade-off.
- The server computes derived metadata such as `solved` and does not trust client-reported flags.

## Startup and resume shape

```mermaid
flowchart LR
    start["App starts"] --> local["Generate local puzzle + fresh board"]
    local --> play["Playable immediately"]
    play --> question{"How is saved progress restored?"}
    question -->|"Local cache only"| cache["No startup request;<br/>sync snapshot later"]
    question -->|"Optional background GET"| background["Load saved snapshot when online;<br/>apply only if no local edits"]
    question -->|"Blocking GET before play"| blocking["Wait for server"]
    blocking -.->|"Rejected: breaks offline-first"| rejected["Not the direction"]
```

## 1. Snapshot payload and API shape

- Include the full puzzle definition in every save, or register a puzzle once and reference it by ID?
- Nested shape such as `{ "puzzle": ..., "board": ... }`, or a flatter payload?
- Keep `GET/PUT /api/board`, or name and structure the snapshot endpoints differently?
- What does the response include: puzzle, board, `solved`, violations, revision, timestamps?
- Do payloads or puzzle definitions need a schema/version field?

Simplest starting point: one snapshot containing the full puzzle plus board; exact naming and response fields still to confirm.

## 2. Missing snapshot and startup behavior

- Confirm the server starts with no seeded puzzle or board.
- What should `GET` return when nothing has been saved yet: `404`, `204`, or an empty/default shape?
- Does the app make an optional background load for resume, or stay purely local with server sync later?
- If the app loads a saved snapshot, what happens if local edits already exist?

## 3. Sync, save timing, and conflicts

- What is the conflict policy between local and server state: local wins, last write wins, or revision/`If-Match` checks?
- How does this interact with [the save requests proposal](save-requests.md): gesture-end saves, quiet-pause fallback, one in-flight request, retries, and page-hide flush?
- Is there a local cache (IndexedDB or similar)? If so, how is it versioned and migrated?
- How are retries and duplicate snapshots handled safely?

## 4. Persistence identity and schema

- Keep the single current-board row (`boards.id = 1`), or introduce board/session/user IDs and multiple saves?
- Keep the `puzzles` table with upsert-by-ID, or store the puzzle definition alongside the board snapshot?
- What happens to existing seeded development databases and Docker volumes: ignore old rows, reset, or migrate?
- Which metadata should be stored versus derived on read: size, solved, violations, counts, revision, timestamps?

## 5. Validation contract and limits

- Exact server validation rules: puzzle structure and solution validity, board shape and states, and matching sizes.
- Should the server reject boards that violate gameplay rules, or store any structurally valid board and report violations/`solved`? Current behavior allows any valid cell-state board and computes `solved`.
- Should solution uniqueness or puzzle quality ever be verified server-side?
- Maximum board size and payload limits; error response shape and status codes; behavior on unknown JSON fields.

## 6. Rule parity between app and server

- The app will evaluate rules in TypeScript; the server keeps the Go `RuleSet` as the validation gate.
- How do we keep them aligned: shared JSON rule fixtures, contract tests, or a single generated definition?
- Which behaviors must match exactly: violations list, `solved`, valid-state rules, hint/check logic?

## 7. Trust and future outcomes

- Confirm the accepted trade-offs: solution visible to the client, arbitrary client-supplied puzzles, and no proof of honest play.
- If progress later unlocks content, feeds leaderboards, or supports multiple devices, what becomes server-authoritative?
- How should telemetry/statistics be validated, deduplicated, and versioned when that work starts?

## 8. Seed removal and development workflow

- Remove starter puzzle/board seeding from server startup.
- Decide how developers reset old local SQLite files and Docker volumes containing seeded data.
- Update E2E and docs to verify: empty server, app-generated board, successful sync, and restore/resume behavior.
