# App and server architecture

Meowdoku is a single-player logic puzzle. The app owns gameplay, local puzzle/rules evaluation, and all rule feedback. The server only validates the board structure and persists snapshots.

```mermaid
flowchart LR
    player([Player]) --> app["App — React + TypeScript"]
    app -->|"local rules, violations, solved"| player
    app -->|"GET / PUT /api/board"| api["API — Go"]
    api --> db[("SQLite")]
```

## App

The app is responsible for the game experience:

- **Owns puzzle and board setup.** `createPuzzle(4)` builds the local 4×4 region map and `createBoard(4)` creates the initial unmarked board.
- **Runs the play session.** Single click toggles a cell between `clear` and `X`; double click places or removes a cat.
- **Evaluates rules locally.** `evaluateRules` and `isSolved` run on every board state and drive violation highlighting, status messages, and the solved state immediately.
- **Renders feedback.** `Board`, `Cell`, and `GameStatus` display regions, marks, violations, progress, and the solved state.
- **Syncs through the API.** On mount the app requests the saved board with `GET /api/board`. Each cell change updates local state immediately and sends the full board snapshot with `PUT /api/board`. If loading or saving fails, play continues locally.

## Server

The server owns durable state and structural validation:

- **HTTP transport (`internal/httpapi`).** Serves `GET /healthz`, `GET /api/board`, and `PUT /api/board`; decodes requests, maps known errors to `400`/`500`, and writes JSON responses.
- **Board use cases (`internal/play`).** Loads the current board, validates a submitted board's structure and that its size matches the current board size, and persists it.
- **Domain (`internal/game`).** Defines `Cell` states and `Board` structural validation. The server does not evaluate game rules or compute `solved`.
- **Persistence (`internal/store`).** Seeds the 4×4 unmarked board in SQLite on startup, then loads and updates the singleton board row. Queries are generated with `sqlc`.

## Current data flow

```mermaid
sequenceDiagram
    actor Player
    participant App
    participant API as Go API
    participant DB as SQLite

    App->>API: GET /api/board
    API->>DB: Load current board
    DB-->>API: Stored size + cells
    API-->>App: size, cells

    loop While playing
        Player->>App: Single click / double click a cell
        App->>App: Update local board
        App->>App: Evaluate rules locally
        App-->>Player: Immediate violation/solved feedback
        App->>API: PUT /api/board (full snapshot)
        API->>API: Validate board structure and size match
        API->>DB: Save cells
        API-->>App: Saved size, cells
    end
```
