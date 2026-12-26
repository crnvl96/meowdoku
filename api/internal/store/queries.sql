-- name: GetCurrentBoard :one
SELECT size, cells
FROM boards
WHERE id = 1;

-- name: UpdateCurrentBoardCells :execresult
UPDATE boards
SET cells = ?, revision = revision + 1
WHERE id = 1;

-- name: InsertBoardIfMissing :exec
INSERT OR IGNORE INTO boards (id, size, cells, revision)
VALUES (1, ?, ?, 0);
