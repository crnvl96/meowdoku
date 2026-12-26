package play

import (
	"context"
	"errors"
	"testing"

	"github.com/crnvl96/meowdoku/api/internal/game"
)

type fakeBoardStore struct {
	puzzle    game.Puzzle
	board     game.Board
	loadErr   error
	saveErr   error
	saved     []game.Board
	saveCalls int
}

func newFakeBoardStore(t *testing.T) *fakeBoardStore {
	t.Helper()
	puzzle, err := game.NewPuzzle(
		"1x1-starter",
		1,
		[]int{0},
		game.DifficultyEasy,
		[]game.Position{{Row: 0, Col: 0}},
	)
	if err != nil {
		t.Fatalf("NewPuzzle() error = %v", err)
	}
	board, err := game.NewBoard(1, []game.Cell{game.NewCell()})
	if err != nil {
		t.Fatalf("NewBoard() error = %v", err)
	}
	return &fakeBoardStore{puzzle: puzzle, board: board}
}

func (f *fakeBoardStore) LoadBoard(context.Context) (game.Puzzle, game.Board, error) {
	if f.loadErr != nil {
		return game.Puzzle{}, game.Board{}, f.loadErr
	}
	return f.puzzle, f.board, nil
}

func (f *fakeBoardStore) SaveBoard(_ context.Context, board game.Board) error {
	f.saveCalls++
	if f.saveErr != nil {
		return f.saveErr
	}
	f.board = board
	f.saved = append(f.saved, board)
	return nil
}

func TestCurrentBoardEvaluatesSolvedStatus(t *testing.T) {
	store := newFakeBoardStore(t)
	service := NewService(store)

	snapshot, err := service.CurrentBoard(t.Context())
	if err != nil {
		t.Fatalf("CurrentBoard() error = %v", err)
	}
	if snapshot.Solved {
		t.Fatal("Solved = true, want false for unmarked board")
	}
	if snapshot.Puzzle.ID != "1x1-starter" || snapshot.Board.Size != 1 {
		t.Fatalf("snapshot = %+v, want started puzzle", snapshot)
	}

	store.board, err = game.NewBoard(1, []game.Cell{{State: game.StateOccupied}})
	if err != nil {
		t.Fatalf("NewBoard() error = %v", err)
	}
	snapshot, err = service.CurrentBoard(t.Context())
	if err != nil {
		t.Fatalf("CurrentBoard() error = %v", err)
	}
	if !snapshot.Solved {
		t.Fatal("Solved = false, want true for occupied 1x1 board")
	}
}

func TestCurrentBoardWrapsStoreErrors(t *testing.T) {
	store := newFakeBoardStore(t)
	store.loadErr = errors.New("load failed")
	service := NewService(store)

	if _, err := service.CurrentBoard(t.Context()); !errors.Is(err, store.loadErr) {
		t.Fatalf("CurrentBoard() error = %v, want wrapped %v", err, store.loadErr)
	}
}

func TestSaveBoardPersistsAndEvaluatesBoard(t *testing.T) {
	store := newFakeBoardStore(t)
	service := NewService(store)

	snapshot, err := service.SaveBoard(t.Context(), 1, []game.Cell{{State: game.StateOccupied}})
	if err != nil {
		t.Fatalf("SaveBoard() error = %v", err)
	}
	if !snapshot.Solved {
		t.Fatal("Solved = false, want true for occupied 1x1 board")
	}
	if snapshot.Board.Cells[0].State != game.StateOccupied {
		t.Fatalf("board state = %q, want %q", snapshot.Board.Cells[0].State, game.StateOccupied)
	}
	if len(store.saved) != 1 || store.saved[0].Cells[0].State != game.StateOccupied {
		t.Fatalf("saved boards = %v, want one occupied board", store.saved)
	}
}

func TestSaveBoardRejectsInvalidBoard(t *testing.T) {
	tests := []struct {
		name  string
		size  int
		cells []game.Cell
	}{
		{name: "invalid size", size: 0, cells: nil},
		{name: "wrong cell count", size: 1, cells: []game.Cell{}},
		{name: "invalid state", size: 1, cells: []game.Cell{{State: "sleeping"}}},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			store := newFakeBoardStore(t)
			service := NewService(store)

			_, err := service.SaveBoard(t.Context(), test.size, test.cells)
			if !errors.Is(err, ErrInvalidBoard) {
				t.Fatalf("SaveBoard() error = %v, want %v", err, ErrInvalidBoard)
			}
			if store.saveCalls != 0 {
				t.Fatalf("SaveBoard() calls = %d, want 0", store.saveCalls)
			}
		})
	}
}

func TestSaveBoardRejectsSizeMismatch(t *testing.T) {
	store := newFakeBoardStore(t)
	service := NewService(store)
	cells := []game.Cell{
		game.NewCell(),
		game.NewCell(),
		game.NewCell(),
		game.NewCell(),
	}

	_, err := service.SaveBoard(t.Context(), 2, cells)
	if !errors.Is(err, ErrBoardSizeMismatch) {
		t.Fatalf("SaveBoard() error = %v, want %v", err, ErrBoardSizeMismatch)
	}
	if store.saveCalls != 0 {
		t.Fatalf("SaveBoard() calls = %d, want 0", store.saveCalls)
	}
}

func TestSaveBoardWrapsStoreErrors(t *testing.T) {
	store := newFakeBoardStore(t)
	store.loadErr = errors.New("load failed")
	service := NewService(store)
	occupied := []game.Cell{{State: game.StateOccupied}}

	if _, err := service.SaveBoard(t.Context(), 1, occupied); !errors.Is(err, store.loadErr) {
		t.Fatalf("SaveBoard() load error = %v, want wrapped %v", err, store.loadErr)
	}

	store.loadErr = nil
	store.saveErr = errors.New("save failed")
	if _, err := service.SaveBoard(t.Context(), 1, occupied); !errors.Is(err, store.saveErr) {
		t.Fatalf("SaveBoard() save error = %v, want wrapped %v", err, store.saveErr)
	}
}
