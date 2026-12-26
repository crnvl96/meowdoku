# Procedural puzzle generation

Implemented in [`app/src/game/puzzleGenerator.ts`](../app/src/game/puzzleGenerator.ts) and the
exact solver in [`app/src/game/puzzle.ts`](../app/src/game/puzzle.ts). `createPuzzle(size, seed?)`
in [`factory.ts`](../app/src/game/factory.ts) is the public entry point.

The generator is parameterized by board size and has no size-specific branches. It works for every
supported board size (4 through 9) and can be seeded for deterministic tests; callers that omit the
seed get a random seed.

## Rules being enforced

Meowdoku is a Queens/Star Battle-style puzzle:

- one cat in every row;
- one cat in every column;
- one cat in every region;
- no two cats touch, not even diagonally.

## Generate, solve, repair

The implementation follows the standard generate-solve-repair pattern used by Star Battle and
Queens generators:

1. **Generate a target solution first.** A seeded Fisher-Yates shuffle and row-by-row backtracking
   place one cat per row and column, rejecting columns adjacent to the previous row's cat. This
   guarantees a valid non-touching placement before regions exist.
2. **Grow connected regions around the solution.** Each target cat seeds its own region. Unassigned
   orthogonal neighbors grow outward in balanced multi-source frontier growth, always expanding the
   smallest available region so no region starves or balloons while other solution cells remain
   protected.
3. **Count solutions with an exact solver.** `solvePuzzle` performs complete row-by-row backtracking
   over columns, unused regions, and the diagonal/orthogonal adjacency restriction, stopping as soon
   as the requested solution limit is reached. Uniqueness uses a limit of two, because finding one
   solution does not prove there is no second.
4. **Repair ambiguous boundaries.** When a second solution exists, its cats that differ from the
   target are "impostors". A non-solution boundary cell among those impostors is reassigned to an
   adjacent region, preserving orthogonal connectivity and keeping region sizes within
   `max(2, floor(size / 2))` to `2 * size` cells. The exact solver is re-run; up to 100 repairs are
   attempted before starting a fresh target/partition attempt.
5. **Accept only proven unique puzzles.** A candidate is returned only when the exact solver finds
   exactly one solution. The outer attempt limit is 1,000 and the process is deterministic for a
   given seed.

The hidden solution is used only to construct and validate regions; it is not stored in the
`Puzzle`. Each region is orthogonally connected and every cell belongs to exactly one of the `N`
regions.

## Local persistence

Because the puzzle is defined in the app, `useGameSession` caches the generated puzzle in
`localStorage` under `meowdoku.puzzle.v1`. Reloads and offline launches reuse the same regions when
the size matches; missing or invalid caches generate and store a new unique puzzle. The server keeps
persisting only the board cell states and size.

## Research references

- [How We Make and Test Our Daily Star Battle and Queens Puzzles](https://tryhardpuzzles.com/blog/how-we-make-daily-puzzles)
  — generate the solution, grow regions around each star, count to two, repair boundary cells using
  impostor cells from alternate solutions.
- [From constraint models to playable puzzle games](https://zayenz.se/blog/post/constraint-generated-puzzle-games/)
  — one variable per row for Queens, region lookup at the queen position, region connectivity, and
  boundary mutation repair with size bounds.
- [How I Generated 4,235 Unique-Solution Star Battle Puzzles](https://dev.to/placidomakes/how-i-generated-4235-unique-solution-star-battle-puzzles-and-why-players-still-bounced-4ob1)
  and [Designing a Zero-Guess Puzzle Generator for Star Battle](https://dev.to/a353551071/designing-a-zero-guess-puzzle-generator-for-star-battle-two-not-touch-using-constraint-logic-1ghj)
  — backtracking solvers that stop after two solutions, connected region growth, and boundary
  mutation uniqueness repair.
