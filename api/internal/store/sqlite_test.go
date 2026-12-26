package store

import (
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

func TestOpenSQLiteSeedsStarterBoard(t *testing.T) {
	path := filepath.Join(t.TempDir(), "nested", "meowdoku.db")
	store := openTestStore(t, path)

	board, err := store.LoadBoard(t.Context())
	if err != nil {
		t.Fatalf("LoadBoard() error = %v", err)
	}
	if board.Size != starterBoardSize || len(board.Cells) != starterBoardSize*starterBoardSize {
		t.Fatalf("board = %+v, want size %d with %d cells", board, starterBoardSize, starterBoardSize*starterBoardSize)
	}
	for index, cell := range board.Cells {
		if cell.State != game.StateUnmarked {
			t.Fatalf("cell %d state = %q, want %q", index, cell.State, game.StateUnmarked)
		}
	}
}

func TestSaveBoardPersistsAcrossReopen(t *testing.T) {
	path := filepath.Join(t.TempDir(), "meowdoku.db")
	store, err := OpenSQLite(t.Context(), path)
	if err != nil {
		t.Fatalf("OpenSQLite() error = %v", err)
	}

	cells := make([]game.Cell, 4)
	for index := range cells {
		cells[index] = game.NewCell()
	}
	cells[0] = game.Cell{State: game.StateOccupied}
	board, err := game.NewBoard(2, cells)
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

	loaded, err := reopened.LoadBoard(t.Context())
	if err != nil {
		t.Fatalf("LoadBoard() error = %v", err)
	}
	if loaded.Size != 2 || len(loaded.Cells) != 4 {
		t.Fatalf("loaded board = %+v, want size 2 with 4 cells", loaded)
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
	board, err := store.LoadBoard(t.Context())
	if err != nil {
		t.Fatalf("LoadBoard() error = %v", err)
	}
	if board.Size != starterBoardSize {
		t.Fatalf("board.Size = %d, want %d", board.Size, starterBoardSize)
	}
}
