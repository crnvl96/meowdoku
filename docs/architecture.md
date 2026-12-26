# App and server architecture

Meowdoku is a single-player logic puzzle built as an installable PWA for iOS Home Screen use. The app owns gameplay, local puzzle/rules evaluation, and all rule feedback. The server only validates the board structure and persists snapshots.

```mermaid
flowchart LR
    player([Player]) --> app["App — React + TypeScript"]
    app -->|"local rules, red highlights, solved"| player
    app -->|"board snapshot + pending flag"| local[("localStorage")]
    sw["Service worker"] -->|"cached app shell"| app
    app -->|"GET / PUT /api/board"| api["API — Go"]
    api --> db[("SQLite")]
```

## App

The app is responsible for the game experience:

- **Owns puzzle and board setup.** `createBoard(9)` creates the initial unmarked board, the factory validates sizes from 4 to 9, and `createPuzzle(board.size)` procedurally generates connected regions with exactly one solution for the current board size. The generated puzzle is cached locally so reloads keep the same regions. Reset board clears the current board against the same puzzle; Give up and the solved-state Next stage action generate and cache a new same-size puzzle with an empty synced board.
- **Runs the play session.** Tap or click a cell to toggle between `clear` and `X`; press and slide across cells to apply the starting cell's action to all crossed cells—starting on clear marks clear cells, starting on X clears X cells, and cats are never touched; double-tap or double-click places or removes a cat. Pointer edits are batched while pressed and saved as one request on release. Touch double-taps and slides are recognized directly from pointer events for iOS Safari, and keyboard controls are available as well.
- **Evaluates rules locally.** `evaluateBoard` runs once per board state and drives glowing red borders on rule-breaking cells and the solved state immediately, while `GameStatus` shows a cat-silhouette tracker filled with each region's color as its cat is placed. Rule breaks never block or pause play; the player corrects the highlighted cells and keeps going.
- **Renders feedback.** `RuleGuide`, `Board`, `Cell`, `GameStatus`, and `GameControls` present the three cozy rule cards, colored rounded tiles, tuxedo cat pieces, emphasized red rule-break borders, the cat-silhouette region tracker, the solved state, and reset/give-up/next-stage controls.
- **Restores locally and syncs through the API.** The latest snapshot is cached in `localStorage` with a pending-sync flag. On launch, the app restores that snapshot; if an edit is still pending, it retries saving instead of overwriting with an older server snapshot. Otherwise it requests the saved board with `GET /api/board`. Each cell change updates local state and the local cache immediately and sends the full board snapshot with `PUT /api/board`. Failed saves stay pending and retry when the app becomes visible, reconnects online, or receives another edit.
- **Ships a PWA shell.** `manifest.webmanifest`, Apple touch icons, and portable iOS splash screens make the app installable from Safari. A service worker precaches the built app shell (HTML, JS, CSS, icons, manifest, splash images) so the app launches offline; `/api/` requests are never cached by the service worker.

## Server

The server owns durable state and structural validation:

- **HTTP transport (`internal/httpapi`).** Serves `GET /healthz`, `GET /api/board`, and `PUT /api/board`; decodes requests, maps known errors to `400`/`500`, and writes JSON responses.
- **Board use cases (`internal/play`).** Loads the current board, validates a submitted board's structure and that its size matches the current board size, and persists it.
- **Domain (`internal/game`).** Defines `Cell` states and `Board` structural validation, including board sizes from 4 to 9. The server does not evaluate game rules or compute `solved`.
- **Persistence (`internal/store`).** Seeds the 9×9 unmarked board in SQLite on startup, then loads and updates the singleton board row, persisting its size and cells together. Queries are generated with `sqlc`.

## Current data flow

```mermaid
sequenceDiagram
    actor Player
    participant App
    participant Local as localStorage
    participant SW as Service worker
    participant API as Go API
    participant DB as SQLite

    SW->>App: Serve precached app shell offline or online
    App->>Local: Restore cached board + pending flag
    alt Pending offline edit exists
        App->>API: PUT /api/board (retry when online/visible)
    else No pending edit
        App->>API: GET /api/board
        API->>DB: Load current board
        DB-->>API: Stored size + cells
        API-->>App: size, cells
        App->>Local: Cache board as synced
    end

    loop While playing
        Player->>App: Tap, slide, double-tap, double-click, or keyboard action
        App->>App: Update local board
        App->>App: Evaluate rules locally
        App-->>Player: Immediate red rule-break/solved feedback
        App->>Local: Cache board as pending
        App->>API: PUT /api/board (full snapshot)
        API->>API: Validate board structure and size match
        API->>DB: Save cells
        API-->>App: Saved size, cells
        App->>Local: Mark cache synced
    end
```
