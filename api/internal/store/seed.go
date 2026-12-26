package store

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/crnvl96/meowdoku/api/internal/game"
	"github.com/crnvl96/meowdoku/api/internal/store/db"
)

const starterPuzzleID = "4x4-starter"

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
