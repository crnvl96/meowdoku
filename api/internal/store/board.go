package store

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/crnvl96/meowdoku/api/internal/game"
)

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
	var cells []game.Cell
	if err := json.Unmarshal([]byte(row.Cells), &cells); err != nil {
		return game.Puzzle{}, game.Board{}, fmt.Errorf("decode cells: %w", err)
	}

	puzzle, err := game.NewPuzzle(row.ID, int(row.Size), regions)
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
