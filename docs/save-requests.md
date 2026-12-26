# Saving changes without overloading the server

> Proposal: keep the game local and instant, and save only the latest snapshot once a change settles — never one request per cell.

## Current situation: a request for every cell change

Today, every cell change immediately sends a board update to the server. A finger sliding across the grid turns into a burst of requests, one per cell touched, even though only the final board matters.

```mermaid
sequenceDiagram
    actor Player
    participant App
    participant Server
    participant DB as SQLite

    Player->>App: Slide across 6 cells (X ↔ clear)
    loop Every cell change
        App->>Server: PUT /api/board (full snapshot)
        Server->>DB: Read puzzle, rewrite board
        DB-->>Server: Stored
        Server-->>App: Board response
    end
    Note over App,DB: 6 cell changes = 6 requests = 6 database writes
```

**Why this is a problem**

- A fast swipe over 20 cells sends **20 requests** and causes **20 writes**.
- Intermediate snapshots are wasted work; only the final state matters.
- Overlapping requests can arrive out of order, letting an older board overwrite a newer one.
- A failure doesn't stop the next requests from piling up.

## Proposal: one save per settled change

Keep the board and rule feedback local and instant. Collect changes while the player plays, then send the **latest snapshot once** when the gesture ends, after a brief pause, or when the player leaves the page. At most one save is in flight at a time.

```mermaid
sequenceDiagram
    actor Player
    participant App
    participant Server
    participant DB as SQLite

    Player->>App: Slide across 6 cells (X ↔ clear)
    loop During the gesture
        App->>App: Update board locally
        App->>App: Check rules locally
        App-->>Player: Instant feedback
    end
    Note over Player,App: Gesture ends
    App-)Server: One PUT with the latest snapshot
    Server->>Server: Check structure and puzzle match
    Server->>DB: Save snapshot
    DB-->>Server: Stored
    Server--)App: Saved
    Note over App: Keep playing without waiting
```

### How the save queue behaves

Every change still updates the screen immediately, but only the newest unsaved state is kept. Older intermediate states are dropped, and changes made during a slow save wait for one follow-up save instead of stacking up requests.

```mermaid
flowchart TD
    A["Cell or gesture changes"] --> B["Update board locally<br/>Show rule feedback now"]
    B --> C["Remember the latest unsaved snapshot<br/>Drop older intermediate ones"]
    C --> D{"Ready to save?<br/>Gesture ended, brief pause,<br/>or page hidden / closed"}
    D -->|"Not yet"| C
    D -->|"Yes"| E{"Save already<br/>in flight?"}
    E -->|"No"| F["Send the latest snapshot"]
    E -->|"Yes"| G["Keep only the newest snapshot"]
    G -->|"Current save finishes"| F
    F --> H{"Saved?"}
    H -->|"Yes"| I{"Anything newer<br/>changed meanwhile?"}
    I -->|"No"| J["Everything is saved"]
    I -->|"Yes"| E
    H -->|"No"| K["Keep playing<br/>Retry when possible"]
    K --> E
```

## What this gives us

- A tap saves once; a slide across the whole board saves once.
- A burst of interactions collapses into a single save.
- Changes made during a slow save become one follow-up save with the newest state.
- If the server is down, the game stays playable and retries later.
- Leaving or reloading the page flushes the latest snapshot instead of losing it.
- The server only ever stores complete, ordered snapshots.
