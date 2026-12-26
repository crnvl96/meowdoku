-- name: GetCurrentBoard :one
SELECT size, cells
FROM boards
WHERE id = 1;

-- name: UpdateCurrentBoard :execresult
UPDATE boards
SET size = ?, cells = ?
WHERE id = 1;

-- name: InsertBoardIfMissing :exec
INSERT OR IGNORE INTO boards (id, size, cells)
VALUES (1, ?, ?);
