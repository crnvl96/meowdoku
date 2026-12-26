package game

import (
	"errors"
	"fmt"
	"math"
)

var (
	// ErrInvalidBoardSize reports a board size that is not positive.
	ErrInvalidBoardSize = errors.New("board size must be positive")
	// ErrInvalidCellCount reports a cell count that does not match size squared.
	ErrInvalidCellCount = errors.New("board must contain size squared cells")
	// ErrInvalidCellState reports a cell with an unknown state.
	ErrInvalidCellState = errors.New("invalid cell state")
)

// Board is a square grid of cells with a side length of Size.
// Cells are stored in row-major order and always has Size*Size entries.
type Board struct {
	Size  int    `json:"size"`
	Cells []Cell `json:"cells"`
}

// NewBoard validates size and cells and returns a board that owns a copy of cells.
func NewBoard(size int, cells []Cell) (Board, error) {
	if size <= 0 || size > math.MaxInt/size {
		return Board{}, fmt.Errorf("%w: %d", ErrInvalidBoardSize, size)
	}
	expected := size * size
	if len(cells) != expected {
		return Board{}, fmt.Errorf(
			"%w: size %d requires %d cells, got %d",
			ErrInvalidCellCount,
			size,
			expected,
			len(cells),
		)
	}
	for index, cell := range cells {
		if !cell.State.Valid() {
			return Board{}, fmt.Errorf(
				"%w at cell %d: %q",
				ErrInvalidCellState,
				index,
				cell.State,
			)
		}
	}
	return Board{
		Size:  size,
		Cells: append([]Cell(nil), cells...),
	}, nil
}
