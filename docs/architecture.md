# App and server architecture

Meowdoku is a single-player logic puzzle. The app owns the play session and gives immediate local rule feedback. The server validates board snapshots for persistence and computes the stored `solved` status.

```mermaid
flowchart LR
    player([Player]) --> app["App — React + TypeScript"]
    app -->|"local rule feedback"| player
    app -->|"GET / PUT /api/board"| api["API — Go"]
    api --> db[("SQLite")]
```

## App

The app is responsible for the game experience:

- **Owns puzzle and board setup.** `createPuzzle(4)` builds the local 4×4 region map and `createBoard(4)` creates the initial unmarked board.
- **Runs the play session.** Tapping a cell cycles it through `clear → X → cat → clear`.
- **Evaluates rules locally.** `evaluateRules` and `isSolved` run on every board state and drive violation highlighting, status messages, and the solved state immediately.
- **Renders feedback.** `Board`, `Cell`, and `GameStatus` display regions, marks, violations, and progress.
- **Syncs through the API.** On mount the app requests the saved board with `GET /api/board`. Each cell press updates local state immediately and sends the full board snapshot with `PUT /api/board`. If loading or saving fails, play continues locally.

## Server

The server owns durable state and validation:

- **HTTP transport (`internal/httpapi`).** Serves `GET /healthz`, `GET /api/board`, and `PUT /api/board`; decodes requests, maps known errors to `400`/`500`, and writes JSON responses.
- **Play use cases (`internal/play`).** Loads the current board, validates a submitted board's structure and matching puzzle size, persists it, and computes `solved` using the Go `RuleSet`.
- **Domain (`internal/game`).** Defines `Cell`, `Board`, `Puzzle`, and the standard row/column/region/touching rules.
- **Persistence (`internal/store`).** Seeds the `4x4-starter` puzzle and unmarked board in SQLite on startup, then loads and updates the singleton board row. Queries are generated with `sqlc`.

## Current data flow

```mermaid
sequenceDiagram
    actor Player
    participant App
    participant API as Go API
    participant DB as SQLite

    App->>API: GET /api/board
    API->>DB: Load current puzzle + board
    DB-->>API: Stored snapshot
    API-->>App: size, cells, solved

    loop While playing
        Player->>App: Tap a cell
        App->>App: Update local board
        App->>App: Evaluate rules locally
        App-->>Player: Immediate violation/solved feedback
        App->>API: PUT /api/board (full snapshot)
        API->>API: Validate board and size match
        API->>DB: Save cells
        API->>API: Compute solved with RuleSet
        API-->>App: Saved board + solved flag
    end
```
