# Entities

This document gives a high-level view of the entities used by Meowdoku. The Go implementation lives in [`api/internal/game`](../api/internal/game); the app's puzzle and rule domain lives in [`app/src/game`](../app/src/game).

## Board and cells (app and server)

### Cell

A `Cell` is one square on the board. It holds a single state:

- `unmarked` — nothing has been decided (rendered as nothing)
- `excluded` — ruled out (rendered as `X`)
- `occupied` — contains a cat (rendered as a circle)

Cells are value objects owned by a `Board`; they are never saved or loaded independently.

### Board

A `Board` is the current play state. It owns a square grid of `Size × Size` cells stored in row-major order.

The board:

- enforces structural invariants: size between 4 and 9, exactly `N²` cells, and valid cell states
- preserves cell order and positions
- is the unit persisted in SQLite and sent through `GET/PUT /api/board`

## App-only domain

### Puzzle

A `Puzzle` is the local Meowdoku challenge definition, created by the app. It contains:

- `size` — grid side length `N`
- `regions` — `N²` region IDs in row-major order, forming `N` orthogonally connected regions

Puzzles are generated procedurally from a valid hidden cat placement. Regions grow around one solution cell each, then an exact solver counts solutions and boundary cells are repaired until exactly one solution remains. Generation is parameterized by board size and works across all supported sizes. See [Puzzle generation](puzzle-generation.md).

### Rules

The app evaluates the four standard rules against the board and puzzle:

- one cat per row
- one cat per column
- one cat per region
- no two cats touching, including diagonally

Rule evaluation returns violations used to outline rule-breaking cats with emphasized red borders and determines when the board is solved. Breaking a rule keeps the board playable so the player can fix it and continue. The server does not evaluate these rules.

## Persistence

SQLite stores a single current board row:

- `boards` — singleton row (`id = 1`) with `size` and `cells` serialized as JSON

The `Board` is always saved and loaded as a whole snapshot; cells are never persisted as independent rows.

### App offline cache

The app also keeps a browser-local copy of the latest `Board` snapshot in `localStorage` (`meowdoku.board.v1`) together with a `pending` flag, and caches the generated `Puzzle` in `localStorage` (`meowdoku.puzzle.v1`):

- when a cell changes, the snapshot is cached immediately with `pending: true`;
- a successful `PUT /api/board` for that same snapshot marks the cache `pending: false`;
- on launch, a pending snapshot is restored and retried instead of being overwritten by an older server snapshot;
- the puzzle cache restores the same regions across reloads and offline launches; a missing or invalid cache generates and stores a new unique puzzle;
- the service worker caches the app shell, while board API requests always go to the network.

The server's SQLite row remains the durable copy across devices/reinstalls; the browser cache is what keeps offline play immediate and restorable.
