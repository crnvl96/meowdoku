# App and server responsibilities

Meowdoku is a cozy single-player puzzle. Marking a cell, seeing that a placement breaks a rule, or noticing the puzzle is solved should feel immediate and should never wait on a network round trip. The app owns the game experience; the server owns durable state and shared content.

This document describes the boundary the app and server are meant to keep as features grow. The current build implements only part of it.

```mermaid
flowchart LR
    player([Player])

    subgraph app["App — owns the play experience"]
        direction TB
        play["Play session<br/>taps, slices, board state"]
        rules["Rules & validation<br/>moves, violations, solved, hints"]
        local[("Offline state")]
        save["Save scheduler<br/>coalesce gestures, retry"]
        progress["Progress & telemetry<br/>best-effort reports"]

        play -->|"move"| rules
        rules -->|"instant feedback"| play
        play <--> local
        local --> save
        play --> progress
    end

    subgraph server["Server — owns durable state and content"]
        direction TB
        content["Puzzle content<br/>size, regions, catalogue"]
        persistence["Board snapshots<br/>per player and puzzle"]
        metadata["Progress & statistics<br/>completed levels, telemetry"]
        verify["Authoritative checks<br/>valuable outcomes only"]
        database[("SQLite")]

        content --> database
        persistence --> database
        metadata --> database
        verify --> database
    end

    player --> play

    content -->|"puzzle"| local
    persistence -->|"saved snapshot"| local
    save -->|"PUT snapshot<br/>not per cell"| persistence
    progress -->|"events & stats"| metadata
    verify -.->|"confirms at completion,<br/>not on every move"| persistence
    rules -.->|"same rules,<br/>kept in agreement"| verify
```

## The app

The app is the player's game. It knows the rules and runs the play session:

- **Runs the game.** Applies taps, clicks, and drag gestures, manages the board, and supports undo/redo and movement through a puzzle.
- **Evaluates the rules.** Decides which placements are valid, shows violations and hints while the player works, and recognizes when a puzzle is solved. Feedback is immediate and local.
- **Keeps play responsive.** The game stays usable when the network is slow or unavailable. Saves happen in the background, and a failed save does not interrupt play.
- **Decides when to save.** Changes are collected locally and persisted as snapshots when it makes sense — for example, once a gesture settles — instead of sending a request for every cell touched.
- **Reports progress.** Sends along what the player would expect to keep: the current board, completed levels, attempts, hints, timing, and other statistics. Reports are best-effort; the app can queue them while offline and retry later.

## The server

The server is the memory of the game, not the referee of every move. It:

- **Serves puzzle content.** Provides the puzzle catalogue and the facts a player needs to play, such as grid size, regions, difficulty, and identifiers. Puzzle generation and solutions stay on the server/content side.
- **Persists the current game.** Stores the latest board snapshot so the player can reload or resume later, tied to the right puzzle and player.
- **Stores progress and statistics.** Keeps completed levels, telemetry, and other long-lived metadata, with server-side timestamps where they matter.
- **Protects stored data.** Rejects malformed snapshots, mismatched puzzle sizes, oversized payloads, and stale writes from older sessions. A save may be untrusted, but it still has to be a coherent Meowdoku board.
- **Verifies valuable outcomes when needed.** If completing a level later unlocks something or feeds a leaderboard, the server can confirm the result from the saved snapshot before recording it. That check happens when an outcome matters, not on every move.

The server should not:

- sit between the player and rule feedback;
- require a successful save before the player can continue;
- be the only place that knows whether a move is legal or a board is solved.

## Shared understanding

Both sides share the same picture of what a board and puzzle look like, and of what the rules mean. The app is the primary place rules are evaluated for the player; the server's checks keep stored data coherent and, where necessary, confirm meaningful results.

Because both sides can evaluate the same rules, they must stay in agreement: the app's answer is what the player sees, while the server's answer is what gets trusted for durable outcomes.

Client-reported statistics are useful but not tamper-proof. For a cozy single-player puzzle, trusting the player's own progress is usually fine. The moment a result carries real value — unlocks, purchases, rankings — the server becomes the authority for that result, while the app keeps handling the moment-to-moment play experience.

## In practice

- A player marks, drags, or clears cells and sees the board react without waiting for the server.
- Rule feedback, hints, and the solved celebration come from the app.
- A completed gesture becomes a background save of the latest snapshot.
- On load, the app asks for the puzzle and saved snapshot; if that fails, the game stays playable from what it already knows and catches up later.
- Progress, metadata, and statistics build on the saved snapshot; they never become a requirement for playing.

## Play session flow

How playing a game moves between the player, the app, and the server:

```mermaid
sequenceDiagram
    actor Player
    participant App
    participant Server
    participant DB as SQLite

    Player->>App: Open the game
    App->>Server: Request puzzle and saved snapshot
    Server->>DB: Load puzzle and saved board
    DB-->>Server: Puzzle and snapshot
    Server-->>App: Puzzle and snapshot
    Note over App: If the server is unreachable,<br/>keep playing from what is<br/>already on the device

    loop While playing
        Player->>App: Tap, slide through, or clear cells
        App->>App: Update local board immediately
        App->>App: Evaluate rules locally
        App-->>Player: Feedback, hints, solved state
    end

    App->>App: Coalesce the gesture into one snapshot
    App-)Server: Save snapshot in background
    Server->>Server: Check structure and puzzle match
    Server->>DB: Persist snapshot
    Server--)App: Confirm save or report failure
    Note over App: On failure, keep playing<br/>and retry later

    opt Valuable outcome: unlock, ranking, or purchase
        App-)Server: Report completion
        Server->>Server: Verify result from saved snapshot
        Server->>DB: Store verified progress and statistics
    end

    App-)Server: Send progress and telemetry events
    Server->>DB: Store metadata and statistics
```
