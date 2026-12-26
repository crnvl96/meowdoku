package store

import (
	"context"
	"errors"
	"path/filepath"
	"testing"

	"github.com/crnvl96/meowdoku/api/internal/game"
)

func openTestStore(t *testing.T, path string) *SQLite {
	t.Helper()
	store, err := OpenSQLite(t.Context(), path)
	if err != nil {
		t.Fatalf("OpenSQLite() error = %v", err)
	}
	t.Cleanup(func() {
		if err := store.Close(); err != nil {
			t.Errorf("Close() error = %v", err)
		}
	})
	return store
}

func TestOpenSQLiteSeedsStarterPuzzleAndBoard(t *testing.T) {
	path := filepath.Join(t.TempDir(), "nested", "meowdoku.db")
	store := openTestStore(t, path)

	puzzle, board, err := store.LoadBoard(context.Background())
	if err != nil {
		t.Fatalf("LoadBoard() error = %v", err)
	}
	if puzzle.ID != starterPuzzleID {
		t.Fatalf("puzzle.ID = %q, want %q", puzzle.ID, starterPuzzleID)
	}
	if puzzle.Size != 1 {
		t.Fatalf("puzzle.Size = %d, want 1", puzzle.Size)
	}
	if len(puzzle.Regions) != 1 || puzzle.Regions[0] != 0 {
		t.Fatalf("puzzle.Regions = %v, want [0]", puzzle.Regions)
	}
	if puzzle.Difficulty != game.DifficultyEasy {
		t.Fatalf("puzzle.Difficulty = %q, want %q", puzzle.Difficulty, game.DifficultyEasy)
	}
	if len(puzzle.Solution) != 1 || puzzle.Solution[0] != (game.Position{Row: 0, Col: 0}) {
		t.Fatalf("puzzle.Solution = %v, want [{0 0}]", puzzle.Solution)
	}
	if board.Size != 1 || len(board.Cells) != 1 {
		t.Fatalf("board = %+v, want size 1 with one cell", board)
	}
	if board.Cells[0].State != game.StateUnmarked {
		t.Fatalf("cell state = %q, want %q", board.Cells[0].State, game.StateUnmarked)
	}
}

func TestSaveBoardPersistsAcrossReopen(t *testing.T) {
	path := filepath.Join(t.TempDir(), "meowdoku.db")
	store, err := OpenSQLite(t.Context(), path)
	if err != nil {
		t.Fatalf("OpenSQLite() error = %v", err)
	}

	board, err := game.NewBoard(1, []game.Cell{{State: game.StateOccupied}})
	if err != nil {
		t.Fatalf("NewBoard() error = %v", err)
	}
	if err := store.SaveBoard(t.Context(), board); err != nil {
		t.Fatalf("SaveBoard() error = %v", err)
	}
	if err := store.Close(); err != nil {
		t.Fatalf("Close() error = %v", err)
	}

	reopened, err := OpenSQLite(t.Context(), path)
	if err != nil {
		t.Fatalf("reopen OpenSQLite() error = %v", err)
	}
	t.Cleanup(func() {
		if err := reopened.Close(); err != nil {
			t.Errorf("Close() error = %v", err)
		}
	})

	_, loaded, err := reopened.LoadBoard(t.Context())
	if err != nil {
		t.Fatalf("LoadBoard() error = %v", err)
	}
	if loaded.Cells[0].State != game.StateOccupied {
		t.Fatalf("loaded state = %q, want %q", loaded.Cells[0].State, game.StateOccupied)
	}
}

func TestSaveBoardRejectsInvalidBoard(t *testing.T) {
	store := openTestStore(t, filepath.Join(t.TempDir(), "meowdoku.db"))

	tests := []struct {
		name  string
		board game.Board
		want  error
	}{
		{
			name:  "invalid size",
			board: game.Board{Size: 0},
			want:  game.ErrInvalidBoardSize,
		},
		{
			name: "size mismatch",
			board: game.Board{
				Size: 2,
				Cells: []game.Cell{
					game.NewCell(),
					game.NewCell(),
					game.NewCell(),
					game.NewCell(),
				},
			},
			want: ErrBoardSizeMismatch,
		},
		{
			name:  "invalid cell state",
			board: game.Board{Size: 1, Cells: []game.Cell{{State: "sleeping"}}},
			want:  game.ErrInvalidCellState,
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if err := store.SaveBoard(t.Context(), test.board); !errors.Is(err, test.want) {
				t.Fatalf("SaveBoard() error = %v, want %v", err, test.want)
			}
		})
	}
}

func TestOpenSQLiteRejectsEmptyPath(t *testing.T) {
	if _, err := OpenSQLite(t.Context(), ""); err == nil {
		t.Fatal("OpenSQLite() error = nil, want error")
	}
}

func TestOpenSQLiteMemory(t *testing.T) {
	store := openTestStore(t, ":memory:")
	_, board, err := store.LoadBoard(t.Context())
	if err != nil {
		t.Fatalf("LoadBoard() error = %v", err)
	}
	if board.Size != 1 {
		t.Fatalf("board.Size = %d, want 1", board.Size)
	}
}
