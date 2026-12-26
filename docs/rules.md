# How to play Meowdoku

Meowdoku is a cozy cat logic puzzle played on a square grid divided into regions.

## Goal

Place cats on the board so that:

- every row has exactly one cat;
- every column has exactly one cat;
- every region has exactly one cat;
- no two cats touch each other, not even diagonally.

The puzzle is solved when all four conditions are true. The default size-9 board needs nine cats.

## Cells and marks

Each cell can show one of three things:

- **Clear** — nothing has been decided for that cell yet.
- **X** — a note that the cell is ruled out. X marks never count as cats.
- **Cat** — your answer for that cell.

X marks are there to help you think; you can place them freely and clear them again.

## Rule feedback

Breaking a rule never blocks or pauses the game. Cats that break a rule glow with red borders on the board so you can correct them and keep playing until the board is solved. When all four conditions hold, the puzzle is solved.

## Controls

- **Tap or click** a cell to toggle it between **clear** and **X**.
- **Press and slide** your finger or mouse across cells. The starting cell decides the whole gesture: starting on a clear cell marks every crossed clear cell as **X** (existing X marks and cats stay unchanged); starting on an **X** clears every crossed X (clear cells and cats stay unchanged). Starting on a cat changes nothing.
- **Double-tap or double-click** a cell to place a cat. Double-tap or double-click a cell with a cat to clear it.
- **Keyboard:** press <kbd>Tab</kbd> or <kbd>Shift</kbd>+<kbd>Tab</kbd> to move between cells, <kbd>Enter</kbd> or <kbd>Space</kbd> to toggle clear and X, and <kbd>Shift</kbd>+<kbd>Enter</kbd> or <kbd>Shift</kbd>+<kbd>Space</kbd> to place or remove a cat.
