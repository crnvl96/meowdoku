package store

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/crnvl96/meowdoku/api/internal/game"
	"github.com/crnvl96/meowdoku/api/internal/store/db"
)

func encodeCells(cells []game.Cell) (string, error) {
	encoded, err := json.Marshal(cells)
	if err != nil {
		return "", fmt.Errorf("encode cells: %w", err)
	}
	return string(encoded), nil
}

// LoadBoard loads the saved board snapshot.
func (s *SQLite) LoadBoard(ctx context.Context) (game.Board, error) {
	row, err := s.queries.GetCurrentBoard(ctx)
	if err != nil {
		return game.Board{}, fmt.Errorf("load board row: %w", err)
	}

	var cells []game.Cell
	if err := json.Unmarshal([]byte(row.Cells), &cells); err != nil {
		return game.Board{}, fmt.Errorf("decode cells: %w", err)
	}

	board, err := game.NewBoard(int(row.Size), cells)
	if err != nil {
		return game.Board{}, fmt.Errorf("validate stored board: %w", err)
	}
	return board, nil
}

// SaveBoard persists the board as the current snapshot.
func (s *SQLite) SaveBoard(ctx context.Context, board game.Board) error {
	validated, err := game.NewBoard(board.Size, board.Cells)
	if err != nil {
		return fmt.Errorf("validate board: %w", err)
	}
	cellsJSON, err := encodeCells(validated.Cells)
	if err != nil {
		return err
	}

	result, err := s.queries.UpdateCurrentBoard(ctx, db.UpdateCurrentBoardParams{
		Size:  int64(validated.Size),
		Cells: cellsJSON,
	})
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
	return nil
}
