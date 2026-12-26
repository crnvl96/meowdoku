package game

import (
	"errors"
	"math"
	"testing"
)

func unmarkedCells(size int) []Cell {
	cells := make([]Cell, size*size)
	for index := range cells {
		cells[index] = NewCell()
	}
	return cells
}

func TestNewBoardAcceptsSupportedSizes(t *testing.T) {
	if MinBoardSize != 4 || MaxBoardSize != 9 {
		t.Fatalf("board size bounds = %d..%d, want 4..9", MinBoardSize, MaxBoardSize)
	}
	for size := MinBoardSize; size <= MaxBoardSize; size++ {
		board, err := NewBoard(size, unmarkedCells(size))
		if err != nil {
			t.Fatalf("NewBoard(%d) error = %v", size, err)
		}
		if board.Size != size {
			t.Fatalf("Size = %d, want %d", board.Size, size)
		}
		if len(board.Cells) != size*size {
			t.Fatalf("len(Cells) = %d, want %d", len(board.Cells), size*size)
		}
		for index, cell := range board.Cells {
			if cell.State != StateUnmarked {
				t.Fatalf("Cells[%d].State = %q, want %q", index, cell.State, StateUnmarked)
			}
		}
	}
}

func TestNewBoardAcceptsAllCellStates(t *testing.T) {
	states := []CellState{StateUnmarked, StateExcluded, StateOccupied}
	for _, state := range states {
		cells := unmarkedCells(MinBoardSize)
		cells[0] = Cell{State: state}
		board, err := NewBoard(MinBoardSize, cells)
		if err != nil {
			t.Fatalf("NewBoard(%q) error = %v", state, err)
		}
		if board.Cells[0].State != state {
			t.Fatalf("Cells[0].State = %q, want %q", board.Cells[0].State, state)
		}
	}
}

func TestNewBoardSizeSquaredCells(t *testing.T) {
	cells := unmarkedCells(8)

	board, err := NewBoard(8, cells)
	if err != nil {
		t.Fatalf("NewBoard() error = %v", err)
	}
	if board.Size != 8 {
		t.Fatalf("Size = %d, want 8", board.Size)
	}
	if len(board.Cells) != 64 {
		t.Fatalf("len(Cells) = %d, want 64", len(board.Cells))
	}
}

func TestNewBoardCopiesCells(t *testing.T) {
	cells := unmarkedCells(MinBoardSize)
	board, err := NewBoard(MinBoardSize, cells)
	if err != nil {
		t.Fatalf("NewBoard() error = %v", err)
	}

	cells[0] = Cell{State: StateOccupied}
	if board.Cells[0].State != StateUnmarked {
		t.Fatalf("board mutated through input: got %q, want %q", board.Cells[0].State, StateUnmarked)
	}
}

func TestNewBoardRejectsInvalidSize(t *testing.T) {
	for _, size := range []int{0, -1, -8, MinBoardSize - 1, MaxBoardSize + 1} {
		_, err := NewBoard(size, nil)
		if !errors.Is(err, ErrInvalidBoardSize) {
			t.Fatalf("NewBoard(%d) error = %v, want %v", size, err, ErrInvalidBoardSize)
		}
	}
}

func TestNewBoardRejectsOverflowingSize(t *testing.T) {
	for _, size := range []int{math.MaxInt, math.MaxInt/2 + 2} {
		if _, err := NewBoard(size, nil); !errors.Is(err, ErrInvalidBoardSize) {
			t.Fatalf("NewBoard(%d) error = %v, want %v", size, err, ErrInvalidBoardSize)
		}
	}
}

func TestNewBoardRejectsWrongCellCount(t *testing.T) {
	validCells := unmarkedCells(MinBoardSize)
	tests := []struct {
		name  string
		size  int
		cells []Cell
	}{
		{name: "too few", size: MinBoardSize, cells: validCells[:len(validCells)-1]},
		{
			name:  "too many",
			size:  MinBoardSize,
			cells: append(unmarkedCells(MinBoardSize), NewCell()),
		},
		{name: "empty", size: MaxBoardSize, cells: nil},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if _, err := NewBoard(test.size, test.cells); !errors.Is(err, ErrInvalidCellCount) {
				t.Fatalf("NewBoard() error = %v, want %v", err, ErrInvalidCellCount)
			}
		})
	}
}

func TestNewBoardRejectsInvalidCellState(t *testing.T) {
	cells := unmarkedCells(MinBoardSize)
	cells[3] = Cell{State: "sleeping"}
	_, err := NewBoard(MinBoardSize, cells)
	if !errors.Is(err, ErrInvalidCellState) {
		t.Fatalf("NewBoard() error = %v, want %v", err, ErrInvalidCellState)
	}
}

func TestCellStateValid(t *testing.T) {
	if !StateUnmarked.Valid() || !StateExcluded.Valid() || !StateOccupied.Valid() {
		t.Fatal("valid states reported invalid")
	}
	if CellState("sleeping").Valid() {
		t.Fatal("unknown state reported valid")
	}
}
