# How to play Meowdoku

Meowdoku is a cozy cat logic puzzle played on a square grid divided into regions.

## Goal

Place cats on the board so that:

- every row has exactly one cat;
- every column has exactly one cat;
- every region has exactly one cat;
- no two cats touch each other, not even diagonally.

The puzzle is solved when all four conditions are true. A size-4 board, for example, needs four cats.

## Cells and marks

Each cell can show one of three things:

- **Clear** — nothing has been decided for that cell yet.
- **X** — a note that the cell is ruled out. X marks never count as cats.
- **Cat** — your answer for that cell.

X marks are there to help you think; you can place them freely and clear them again.

## Controls

- **Tap** a cell to advance it through the fixed cycle: **clear → X → cat → clear**. The first tap marks an X, the second places a cat, and the third clears the cell. A double tap is simply two taps in a row, so it changes a clear cell to X and then to a cat.
- **Slide** your finger across the board to mark cells between clear and X only: a clear cell becomes X, and an X becomes clear. Sliding never places a cat, and cells that already hold a cat stay as they are.

To place a cat from clear, tap the cell twice. To clear a cell again, keep tapping until it is clear, or slide across it while it shows an X.
