# Local-first generation and sync

This document records the agreed direction for where game data comes from and how it reaches the server.

The app owns the game: it defines or generates the puzzle and initial board, runs the rules locally, and keeps working offline. The server is a generic validation gate in front of the database: it receives snapshots from the app, validates them for any board size, extracts metadata, and persists valid snapshots when the app syncs.

The first version is deliberately simple: a static 4×4 puzzle lives in the app. We accept that the client has the full puzzle definition, including regions and the solution, because offline play and local rule evaluation need it.

> Current build note: the repository still uses the server-seeded 4×4 starter board. This is the target boundary for the upcoming implementation; open points are tracked in [the roadmap](../ROADMAP.md#open-questions-to-settle).

## Boundary at a glance

```mermaid
flowchart LR
    player([Player])

    subgraph app["App — owns the game"]
        direction TB
        definition["Puzzle definition<br/>static 4×4<br/>size, regions, difficulty, solution"]
        generate["Generate initial board<br/>size² unmarked cells"]
        play["Play & rules<br/>local updates, violations, solved"]
        snapshot["Snapshot<br/>puzzle + board"]

        definition --> generate --> play --> snapshot
    end

    subgraph server["Server — generic persistence gate"]
        direction TB
        validate["Validate snapshot<br/>puzzle, board, size match"]
        metadata["Extract metadata<br/>size, violations, solved"]
        persist["Persist snapshot"]
        database[("SQLite")]

        validate --> metadata --> persist --> database
    end

    player --> play
    snapshot -->|"sync when online"| validate
    validate -.->|"invalid: keep playing locally"| play
    persist -.->|"accepted"| snapshot
```

## The server gate

The server does not generate boards and does not need a seeded puzzle. It accepts a snapshot containing a puzzle definition and a board of any size, validates both, computes metadata, and stores the result. The app remains responsible for immediate feedback; the server gate protects stored data and produces trusted derived metadata.

```mermaid
flowchart TD
    incoming["Snapshot from app<br/>puzzle + board"] --> puzzle{"Valid puzzle?<br/>id, positive size,<br/>size² regions, difficulty,<br/>valid size-cat solution"}
    puzzle -->|"No"| rejectPuzzle["Reject"]
    puzzle -->|"Yes"| board{"Valid board?<br/>size² cells,<br/>known cell states"}
    board -->|"No"| rejectBoard["Reject"]
    board -->|"Yes"| match{"Board size matches<br/>puzzle size?"}
    match -->|"No"| rejectMatch["Reject"]
    match -->|"Yes"| extract["Compute metadata:<br/>size, violations, solved"]
    extract --> save["Upsert puzzle and<br/>save board snapshot"]
    save --> accepted["Accepted snapshot<br/>with metadata"]
    rejectPuzzle --> rejected["400 invalid snapshot"]
    rejectBoard --> rejected
    rejectMatch --> rejected
```

What the gate checks:

- puzzle structure, regions, difficulty value, and that the supplied solution is valid;
- board size, cell count, and cell states;
- that the board size matches the puzzle size;
- derived metadata such as violations and `solved`.

What it does not prove (accepted for now):

- that the puzzle has a unique solution or is well designed;
- that the difficulty label is meaningful;
- that the player actually played honestly — a client can submit any board.

## Offline play, sync later

```mermaid
sequenceDiagram
    actor Player
    participant App
    participant Server
    participant DB as SQLite

    Note over App: Start without needing the server
    App->>App: Load app-defined puzzle
    App->>App: Generate fresh unmarked board

    opt Optional resume from server
        App->>Server: Request saved snapshot
        Server->>DB: Load saved snapshot
        DB-->>Server: Puzzle + board
        Server-->>App: Saved snapshot or not found
        Note over App: Apply only if no local edits yet
    end

    loop Playing
        Player->>App: Tap, slide, or clear cells
        App->>App: Update board locally
        App->>App: Evaluate rules locally
        App-->>Player: Instant feedback
    end

    opt Sync when online
        App-)Server: Send puzzle + board snapshot
        Server->>Server: Validate puzzle, board, and size match
        alt Valid snapshot
            Server->>Server: Extract metadata (violations, solved)
            Server->>DB: Upsert puzzle and board snapshot
            DB-->>Server: Stored
            Server--)App: Accepted with metadata
        else Invalid snapshot
            Server--)App: Rejected
            Note over App: Keep local state; play continues
        end
    end

    opt Offline or server unavailable
        Note over App: Keep playing; retry sync later
    end
```

## Consequences

- The server can start empty; no starter puzzle or board seed is required.
- Snapshots carry the puzzle definition and board, and the server accepts any valid board size.
- Rules live in the app for instant offline feedback, while the Go domain remains the server-side gate; the two evaluations must stay aligned.
- The client knows the puzzle regions and solution. This is an accepted trade-off for offline-first single-player play.
- Save timing and coalescing will follow [the save requests proposal](save-requests.md); remaining implementation choices are listed in [the roadmap](../ROADMAP.md#open-questions-to-settle).
