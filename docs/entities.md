# Entities

This document gives a high-level view of the Meowdoku domain model and how the pieces relate. The Go implementation lives in [`api/internal/game`](../api/internal/game).

## Overview

### Cell

A `Cell` is the smallest unit of the game: one square on the board. It holds a single state:

- `unmarked` — nothing has been decided (rendered as nothing)
- `excluded` — ruled out (rendered as `X`)
- `occupied` — contains a cat (rendered as a circle)

Cells are value objects owned by a `Board`; they are not saved or loaded independently.

### Board

A `Board` is the mutable play session state. It owns a square grid of `Size × Size` cells stored in row-major order, so a size-8 board contains 64 cells and the current size-4 board contains 16 cells.

The board:

- enforces structural invariants: positive size, exactly `N²` cells, and valid cell states
- preserves cell order and positions
- is the unit persisted in SQLite and sent through `GET/PUT /api/board`

In the current MVP there is one seeded `4×4` board. Over time the board can also carry session metadata such as an ID, puzzle reference, elapsed time, status, and sync revision.

### Puzzle

A `Puzzle` is the immutable definition of a Meowdoku challenge. It describes:

- `id` — stable identifier
- `size` — grid side length `N`
- `regions` — `N²` region IDs in row-major order
- `difficulty` — `easy`, `medium`, or `hard`
- `solution` — the `N` valid cat positions that solve the puzzle

The puzzle supplies the facts that rules need (size and region map) without knowing anything about the mutable player board. The initial seeded puzzle is `4x4-starter`.

### RuleSet

A `RuleSet` is a pure rule evaluator, separate from both `Board` and `Puzzle`. It takes a board and its puzzle and evaluates constraints without mutating either:

- one cat per row
- one cat per column
- one cat per region
- no two cats touching, including diagonally

It returns `Violation` values describing broken constraints and can determine whether a board is solved. The standard rules are used by the server's play service to validate saved puzzle solutions and to compute the `solved` flag returned by the board API.

### Supporting value objects

- **Position** — `{ row, col }` coordinates used by puzzle solutions and rule violations.
- **Violation** — a broken rule plus the pair of offending positions.
- **CellState / Difficulty** — small value enums with validation.

## Entity relationships

```mermaid
erDiagram
    PUZZLE ||--o{ BOARD : "defines challenges for"
    BOARD ||--|{ CELL : "contains N^2 cells"
    RULESET ||--o{ RULE : "contains"
    RULE ||--o{ VIOLATION : "produces"
    RULESET ||--o{ VIOLATION : "reports"
    RULESET }o--|| BOARD : "evaluates"
    RULESET }o--|| PUZZLE : "reads size and regions from"

    PUZZLE {
        string id PK
        int size
        int[] regions
        string difficulty
        Position[] solution
    }

    BOARD {
        int size
        Cell[] cells
    }

    CELL {
        CellState state
    }

    RULESET {
        Rule[] rules
    }

    RULE {
        RuleName name
    }

    VIOLATION {
        RuleName rule
        Position[] cells
    }
```

## Persistence

SQLite currently stores the model as two tables:

- `puzzles` — serialized puzzle definitions (`regions` and `solution` as JSON)
- `boards` — a singleton board row (`id = 1`) referencing its puzzle, with `cells` serialized as JSON and a `revision` counter

The `Board` aggregate is always saved and loaded as a whole snapshot alongside its `Puzzle`; cells are never persisted as independent rows. The shape is ready to grow to multiple boards per puzzle later.
