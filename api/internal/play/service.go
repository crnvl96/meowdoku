// Package play implements Meowdoku's board use cases.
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
	// ErrBoardSizeMismatch reports a board whose size differs from the current board.
	ErrBoardSizeMismatch = errors.New("board size does not match current board")
)

// BoardStore loads and saves the current board.
type BoardStore interface {
	LoadBoard(ctx context.Context) (game.Board, error)
	SaveBoard(ctx context.Context, board game.Board) error
}

// Service coordinates board loading, validation, and persistence.
type Service struct {
	store BoardStore
}

// NewService returns a play service backed by store.
func NewService(store BoardStore) *Service {
	return &Service{store: store}
}

// CurrentBoard returns the saved board.
func (s *Service) CurrentBoard(ctx context.Context) (game.Board, error) {
	board, err := s.store.LoadBoard(ctx)
	if err != nil {
		return game.Board{}, fmt.Errorf("load board: %w", err)
	}
	return board, nil
}

// SaveBoard validates and persists a board with the current board size.
func (s *Service) SaveBoard(ctx context.Context, size int, cells []game.Cell) (game.Board, error) {
	board, err := game.NewBoard(size, cells)
	if err != nil {
		return game.Board{}, fmt.Errorf("%w: %w", ErrInvalidBoard, err)
	}
	current, err := s.store.LoadBoard(ctx)
	if err != nil {
		return game.Board{}, fmt.Errorf("load current board: %w", err)
	}
	if board.Size != current.Size {
		return game.Board{}, ErrBoardSizeMismatch
	}
	if err := s.store.SaveBoard(ctx, board); err != nil {
		return game.Board{}, fmt.Errorf("save board: %w", err)
	}
	return board, nil
}
