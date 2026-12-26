-- name: GetCurrentBoard :one
SELECT p.id, p.size, p.regions, p.difficulty, p.solution, b.cells
FROM boards b
JOIN puzzles p ON p.id = b.puzzle_id
WHERE b.id = 1;

-- name: GetCurrentPuzzleSize :one
SELECT p.size
FROM boards b
JOIN puzzles p ON p.id = b.puzzle_id
WHERE b.id = 1;

-- name: UpdateCurrentBoardCells :execresult
UPDATE boards
SET cells = ?, revision = revision + 1
WHERE id = 1;

-- name: InsertPuzzleIfMissing :exec
INSERT OR IGNORE INTO puzzles (id, size, regions, difficulty, solution)
VALUES (?, ?, ?, ?, ?);

-- name: InsertBoardIfMissing :exec
INSERT OR IGNORE INTO boards (id, puzzle_id, cells, revision)
VALUES (1, ?, ?, 0);

-- name: ReplaceBoardIfDifferentPuzzle :execresult
UPDATE boards
SET puzzle_id = sqlc.arg(puzzle_id), cells = sqlc.arg(cells), revision = revision + 1
WHERE id = 1 AND puzzle_id <> sqlc.arg(puzzle_id);
