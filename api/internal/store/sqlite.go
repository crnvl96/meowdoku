// Package store persists Meowdoku domain entities.
package store

import (
	"context"
	"database/sql"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"

	_ "modernc.org/sqlite"

	"github.com/crnvl96/meowdoku/api/internal/game"
	"github.com/crnvl96/meowdoku/api/internal/store/db"
)

const (
	starterPuzzleID = "4x4-starter"
	databaseFileDir = 0o750
)

// ErrBoardSizeMismatch reports a board whose size does not match the current puzzle.
var ErrBoardSizeMismatch = errors.New("board size does not match current puzzle")

//go:embed migrations/schema.sql
var schema string

// SQLite stores the current puzzle and board in a SQLite database.
type SQLite struct {
	db      *sql.DB
	queries *db.Queries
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

	sqlDB, err := sql.Open("sqlite", path)
	if err != nil {
		return nil, fmt.Errorf("open sqlite: %w", err)
	}
	sqlDB.SetMaxOpenConns(1)

	if err := sqlDB.PingContext(ctx); err != nil {
		_ = sqlDB.Close()
		return nil, fmt.Errorf("ping sqlite: %w", err)
	}

	store := &SQLite{db: sqlDB, queries: db.New(sqlDB)}
	if err := store.migrate(ctx); err != nil {
		_ = sqlDB.Close()
		return nil, err
	}
	if err := store.seed(ctx); err != nil {
		_ = sqlDB.Close()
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
		4,
		[]int{
			0, 0, 1, 1,
			0, 0, 1, 1,
			2, 2, 3, 3,
			2, 2, 3, 3,
		},
		game.DifficultyEasy,
		[]game.Position{
			{Row: 0, Col: 1},
			{Row: 1, Col: 3},
			{Row: 2, Col: 0},
			{Row: 3, Col: 2},
		},
	)
	if err != nil {
		return fmt.Errorf("create starter puzzle: %w", err)
	}
	cells := make([]game.Cell, puzzle.Size*puzzle.Size)
	for index := range cells {
		cells[index] = game.NewCell()
	}
	board, err := game.NewBoard(puzzle.Size, cells)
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
	queries := s.queries.WithTx(tx)

	if err := queries.InsertPuzzleIfMissing(ctx, db.InsertPuzzleIfMissingParams{
		ID:         puzzle.ID,
		Size:       int64(puzzle.Size),
		Regions:    string(regionsJSON),
		Difficulty: string(puzzle.Difficulty),
		Solution:   string(solutionJSON),
	}); err != nil {
		return fmt.Errorf("seed puzzle: %w", err)
	}
	if err := queries.InsertBoardIfMissing(ctx, db.InsertBoardIfMissingParams{
		PuzzleID: puzzle.ID,
		Cells:    string(cellsJSON),
	}); err != nil {
		return fmt.Errorf("seed board: %w", err)
	}
	if _, err := queries.ReplaceBoardIfDifferentPuzzle(ctx, db.ReplaceBoardIfDifferentPuzzleParams{
		PuzzleID: puzzle.ID,
		Cells:    string(cellsJSON),
	}); err != nil {
		return fmt.Errorf("replace starter board: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit seed: %w", err)
	}
	return nil
}

// LoadBoard loads the current puzzle and its saved board.
func (s *SQLite) LoadBoard(ctx context.Context) (game.Puzzle, game.Board, error) {
	row, err := s.queries.GetCurrentBoard(ctx)
	if err != nil {
		return game.Puzzle{}, game.Board{}, fmt.Errorf("load board row: %w", err)
	}

	var regions []int
	if err := json.Unmarshal([]byte(row.Regions), &regions); err != nil {
		return game.Puzzle{}, game.Board{}, fmt.Errorf("decode regions: %w", err)
	}
	var solution []game.Position
	if err := json.Unmarshal([]byte(row.Solution), &solution); err != nil {
		return game.Puzzle{}, game.Board{}, fmt.Errorf("decode solution: %w", err)
	}
	var cells []game.Cell
	if err := json.Unmarshal([]byte(row.Cells), &cells); err != nil {
		return game.Puzzle{}, game.Board{}, fmt.Errorf("decode cells: %w", err)
	}

	puzzle, err := game.NewPuzzle(
		row.ID,
		int(row.Size),
		regions,
		game.Difficulty(row.Difficulty),
		solution,
	)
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
	queries := s.queries.WithTx(tx)

	puzzleSize, err := queries.GetCurrentPuzzleSize(ctx)
	if err != nil {
		return fmt.Errorf("load current puzzle size: %w", err)
	}
	if validated.Size != int(puzzleSize) {
		return fmt.Errorf("%w: got %d, want %d", ErrBoardSizeMismatch, validated.Size, puzzleSize)
	}

	result, err := queries.UpdateCurrentBoardCells(ctx, string(cellsJSON))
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
