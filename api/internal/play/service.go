// Package play implements Meowdoku's gameplay use cases.
package play

import (
	"context"
	"errors"
	"fmt"

	"github.com/crnvl96/meowdoku/api/internal/game"
)

var (
	// ErrInvalidBoard reports a board that fails domain validation.
	ErrInvalidBoard = errors.New("invalid board")
	// ErrBoardSizeMismatch reports a board whose size differs from the current puzzle.
	ErrBoardSizeMismatch = errors.New("board size does not match current puzzle")
)

// BoardStore loads and saves the current board and its puzzle.
type BoardStore interface {
	LoadBoard(ctx context.Context) (game.Puzzle, game.Board, error)
	SaveBoard(ctx context.Context, board game.Board) error
}

// Snapshot is the current puzzle and board with its evaluated solved status.
type Snapshot struct {
	Puzzle game.Puzzle
	Board  game.Board
	Solved bool
}

// Service coordinates board loading, validation, persistence, and rule evaluation.
type Service struct {
	store BoardStore
	rules game.RuleSet
}

// NewService returns a play service backed by store and the standard rules.
func NewService(store BoardStore) *Service {
	return &Service{store: store, rules: game.StandardRules()}
}

// CurrentBoard returns the current puzzle and board with its solved status.
func (s *Service) CurrentBoard(ctx context.Context) (Snapshot, error) {
	puzzle, board, err := s.store.LoadBoard(ctx)
	if err != nil {
		return Snapshot{}, fmt.Errorf("load board: %w", err)
	}
	return s.newSnapshot(puzzle, board), nil
}

// SaveBoard validates and persists a board for the current puzzle.
func (s *Service) SaveBoard(ctx context.Context, size int, cells []game.Cell) (Snapshot, error) {
	board, err := game.NewBoard(size, cells)
	if err != nil {
		return Snapshot{}, fmt.Errorf("%w: %w", ErrInvalidBoard, err)
	}
	puzzle, _, err := s.store.LoadBoard(ctx)
	if err != nil {
		return Snapshot{}, fmt.Errorf("load current puzzle: %w", err)
	}
	if board.Size != puzzle.Size {
		return Snapshot{}, ErrBoardSizeMismatch
	}
	if err := s.store.SaveBoard(ctx, board); err != nil {
		return Snapshot{}, fmt.Errorf("save board: %w", err)
	}
	return s.newSnapshot(puzzle, board), nil
}

func (s *Service) newSnapshot(puzzle game.Puzzle, board game.Board) Snapshot {
	return Snapshot{
		Puzzle: puzzle,
		Board:  board,
		Solved: s.rules.IsSolved(board, puzzle),
	}
}
