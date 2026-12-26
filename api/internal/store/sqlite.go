// Package store persists Meowdoku domain entities.
package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"

	_ "modernc.org/sqlite"

	"github.com/crnvl96/meowdoku/api/internal/game"
)

const (
	starterPuzzleID = "1x1-starter"
	databaseFileDir = 0o750
)

// ErrBoardSizeMismatch reports a board whose size does not match the current puzzle.
var ErrBoardSizeMismatch = errors.New("board size does not match current puzzle")

const schema = `
CREATE TABLE IF NOT EXISTS puzzles (
	id TEXT PRIMARY KEY,
	size INTEGER NOT NULL CHECK (size > 0),
	regions TEXT NOT NULL,
	difficulty TEXT NOT NULL,
	solution TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS boards (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	puzzle_id TEXT NOT NULL REFERENCES puzzles(id),
	cells TEXT NOT NULL,
	revision INTEGER NOT NULL DEFAULT 0
);
`

// SQLite stores the current puzzle and board in a SQLite database.
type SQLite struct {
	db *sql.DB
}

// OpenSQLite opens or creates the database, migrates the schema, and seeds the starter puzzle.
func OpenSQLite(ctx context.Context, path string) (*SQLite, error) {
	if path == "" {
		return nil, errors.New("database path must not be empty")
	}
	if path != ":memory:" {
		if err := os.MkdirAll(filepath.Dir(path), databaseFileDir); err != nil {
			return nil, fmt.Errorf("create database directory: %w", err)
		}
	}

	db, err := sql.Open("sqlite", path)
	if err != nil {
		return nil, fmt.Errorf("open sqlite: %w", err)
	}
	db.SetMaxOpenConns(1)

	if err := db.PingContext(ctx); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("ping sqlite: %w", err)
	}

	store := &SQLite{db: db}
	if err := store.migrate(ctx); err != nil {
		_ = db.Close()
		return nil, err
	}
	if err := store.seed(ctx); err != nil {
		_ = db.Close()
		return nil, err
	}
	return store, nil
}

// Close closes the database.
func (s *SQLite) Close() error {
	if err := s.db.Close(); err != nil {
		return fmt.Errorf("close sqlite: %w", err)
	}
	return nil
}

func (s *SQLite) migrate(ctx context.Context) error {
	if _, err := s.db.ExecContext(ctx, schema); err != nil {
		return fmt.Errorf("migrate schema: %w", err)
	}
	return nil
}

func (s *SQLite) seed(ctx context.Context) error {
	puzzle, err := game.NewPuzzle(
		starterPuzzleID,
		1,
		[]int{0},
		game.DifficultyEasy,
		[]game.Position{{Row: 0, Col: 0}},
	)
	if err != nil {
		return fmt.Errorf("create starter puzzle: %w", err)
	}
	board, err := game.NewBoard(puzzle.Size, []game.Cell{game.NewCell()})
	if err != nil {
		return fmt.Errorf("create starter board: %w", err)
	}

	regionsJSON, err := json.Marshal(puzzle.Regions)
	if err != nil {
		return fmt.Errorf("encode starter regions: %w", err)
	}
	solutionJSON, err := json.Marshal(puzzle.Solution)
	if err != nil {
		return fmt.Errorf("encode starter solution: %w", err)
	}
	cellsJSON, err := json.Marshal(board.Cells)
	if err != nil {
		return fmt.Errorf("encode starter cells: %w", err)
	}

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin seed: %w", err)
	}
	defer func() {
		_ = tx.Rollback()
	}()

	if _, err := tx.ExecContext(
		ctx,
		`INSERT OR IGNORE INTO puzzles (id, size, regions, difficulty, solution)
		 VALUES (?, ?, ?, ?, ?)`,
		puzzle.ID,
		puzzle.Size,
		string(regionsJSON),
		string(puzzle.Difficulty),
		string(solutionJSON),
	); err != nil {
		return fmt.Errorf("seed puzzle: %w", err)
	}
	if _, err := tx.ExecContext(
		ctx,
		`INSERT OR IGNORE INTO boards (id, puzzle_id, cells, revision)
		 VALUES (1, ?, ?, 0)`,
		puzzle.ID,
		string(cellsJSON),
	); err != nil {
		return fmt.Errorf("seed board: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit seed: %w", err)
	}
	return nil
}

// LoadBoard loads the current puzzle and its saved board.
func (s *SQLite) LoadBoard(ctx context.Context) (game.Puzzle, game.Board, error) {
	var (
		puzzleID     string
		size         int
		regionsJSON  string
		difficulty   string
		solutionJSON string
		cellsJSON    string
	)
	err := s.db.QueryRowContext(
		ctx,
		`SELECT p.id, p.size, p.regions, p.difficulty, p.solution, b.cells
		 FROM boards b
		 JOIN puzzles p ON p.id = b.puzzle_id
		 WHERE b.id = 1`,
	).Scan(&puzzleID, &size, &regionsJSON, &difficulty, &solutionJSON, &cellsJSON)
	if err != nil {
		return game.Puzzle{}, game.Board{}, fmt.Errorf("load board row: %w", err)
	}

	var regions []int
	if err := json.Unmarshal([]byte(regionsJSON), &regions); err != nil {
		return game.Puzzle{}, game.Board{}, fmt.Errorf("decode regions: %w", err)
	}
	var solution []game.Position
	if err := json.Unmarshal([]byte(solutionJSON), &solution); err != nil {
		return game.Puzzle{}, game.Board{}, fmt.Errorf("decode solution: %w", err)
	}
	var cells []game.Cell
	if err := json.Unmarshal([]byte(cellsJSON), &cells); err != nil {
		return game.Puzzle{}, game.Board{}, fmt.Errorf("decode cells: %w", err)
	}

	puzzle, err := game.NewPuzzle(puzzleID, size, regions, game.Difficulty(difficulty), solution)
	if err != nil {
		return game.Puzzle{}, game.Board{}, fmt.Errorf("validate stored puzzle: %w", err)
	}
	board, err := game.NewBoard(puzzle.Size, cells)
	if err != nil {
		return game.Puzzle{}, game.Board{}, fmt.Errorf("validate stored board: %w", err)
	}
	return puzzle, board, nil
}

// SaveBoard persists the board as the current snapshot.
func (s *SQLite) SaveBoard(ctx context.Context, board game.Board) error {
	validated, err := game.NewBoard(board.Size, board.Cells)
	if err != nil {
		return fmt.Errorf("validate board: %w", err)
	}
	cellsJSON, err := json.Marshal(validated.Cells)
	if err != nil {
		return fmt.Errorf("encode board cells: %w", err)
	}

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin save board: %w", err)
	}
	defer func() {
		_ = tx.Rollback()
	}()

	var puzzleSize int
	if err := tx.QueryRowContext(
		ctx,
		`SELECT p.size
		 FROM boards b
		 JOIN puzzles p ON p.id = b.puzzle_id
		 WHERE b.id = 1`,
	).Scan(&puzzleSize); err != nil {
		return fmt.Errorf("load current puzzle size: %w", err)
	}
	if validated.Size != puzzleSize {
		return fmt.Errorf("%w: got %d, want %d", ErrBoardSizeMismatch, validated.Size, puzzleSize)
	}

	result, err := tx.ExecContext(
		ctx,
		`UPDATE boards SET cells = ?, revision = revision + 1 WHERE id = 1`,
		string(cellsJSON),
	)
	if err != nil {
		return fmt.Errorf("update board: %w", err)
	}
	affected, err := result.RowsAffected()
	if err != nil {
		return fmt.Errorf("read update count: %w", err)
	}
	if affected != 1 {
		return fmt.Errorf("update board: affected %d rows, want 1", affected)
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit board: %w", err)
	}
	return nil
}
