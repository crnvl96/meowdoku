package store

import (
	"context"
	"fmt"

	"github.com/crnvl96/meowdoku/api/internal/game"
	"github.com/crnvl96/meowdoku/api/internal/store/db"
)

const starterBoardSize = 8

func (s *SQLite) seed(ctx context.Context) error {
	cells := make([]game.Cell, starterBoardSize*starterBoardSize)
	for index := range cells {
		cells[index] = game.NewCell()
	}
	board, err := game.NewBoard(starterBoardSize, cells)
	if err != nil {
		return fmt.Errorf("create starter board: %w", err)
	}

	cellsJSON, err := encodeCells(board.Cells)
	if err != nil {
		return fmt.Errorf("encode starter board: %w", err)
	}

	if err := s.queries.InsertBoardIfMissing(ctx, db.InsertBoardIfMissingParams{
		Size:  int64(board.Size),
		Cells: cellsJSON,
	}); err != nil {
		return fmt.Errorf("seed board: %w", err)
	}
	return nil
}
