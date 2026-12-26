package game

import (
	"errors"
	"math"
	"testing"
)

func TestNewBoardOneCell(t *testing.T) {
	board, err := NewBoard(1, []Cell{NewCell()})
	if err != nil {
		t.Fatalf("NewBoard() error = %v", err)
	}
	if board.Size != 1 {
		t.Fatalf("Size = %d, want 1", board.Size)
	}
	if len(board.Cells) != 1 {
		t.Fatalf("len(Cells) = %d, want 1", len(board.Cells))
	}
	if board.Cells[0].State != StateUnmarked {
		t.Fatalf("Cells[0].State = %q, want %q", board.Cells[0].State, StateUnmarked)
	}
}

func TestNewBoardAcceptsAllCellStates(t *testing.T) {
	states := []CellState{StateUnmarked, StateExcluded, StateOccupied}
	for _, state := range states {
		board, err := NewBoard(1, []Cell{{State: state}})
		if err != nil {
			t.Fatalf("NewBoard(%q) error = %v", state, err)
		}
		if board.Cells[0].State != state {
			t.Fatalf("Cells[0].State = %q, want %q", board.Cells[0].State, state)
		}
	}
}

func TestNewBoardSizeSquaredCells(t *testing.T) {
	cells := make([]Cell, 8*8)
	for index := range cells {
		cells[index] = NewCell()
	}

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
	cells := []Cell{NewCell()}
	board, err := NewBoard(1, cells)
	if err != nil {
		t.Fatalf("NewBoard() error = %v", err)
	}

	cells[0] = Cell{State: StateOccupied}
	if board.Cells[0].State != StateUnmarked {
		t.Fatalf("board mutated through input: got %q, want %q", board.Cells[0].State, StateUnmarked)
	}
}

func TestNewBoardRejectsInvalidSize(t *testing.T) {
	for _, size := range []int{0, -1, -8} {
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
	tests := []struct {
		name  string
		size  int
		cells []Cell
	}{
		{name: "too few", size: 2, cells: []Cell{NewCell(), NewCell(), NewCell()}},
		{name: "too many", size: 1, cells: []Cell{NewCell(), NewCell()}},
		{name: "empty", size: 1, cells: nil},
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
	_, err := NewBoard(2, []Cell{
		NewCell(),
		NewCell(),
		NewCell(),
		{State: "sleeping"},
	})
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
