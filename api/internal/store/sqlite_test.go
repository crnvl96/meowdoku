package store

import (
	"context"
	"errors"
	"path/filepath"
	"slices"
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
	if puzzle.Size != 4 {
		t.Fatalf("puzzle.Size = %d, want 4", puzzle.Size)
	}
	wantRegions := []int{
		0, 0, 1, 1,
		0, 0, 1, 1,
		2, 2, 3, 3,
		2, 2, 3, 3,
	}
	if !slices.Equal(puzzle.Regions, wantRegions) {
		t.Fatalf("puzzle.Regions = %v, want %v", puzzle.Regions, wantRegions)
	}
	if puzzle.Difficulty != game.DifficultyEasy {
		t.Fatalf("puzzle.Difficulty = %q, want %q", puzzle.Difficulty, game.DifficultyEasy)
	}
	wantSolution := []game.Position{
		{Row: 0, Col: 1},
		{Row: 1, Col: 3},
		{Row: 2, Col: 0},
		{Row: 3, Col: 2},
	}
	if !slices.Equal(puzzle.Solution, wantSolution) {
		t.Fatalf("puzzle.Solution = %v, want %v", puzzle.Solution, wantSolution)
	}
	if board.Size != 4 || len(board.Cells) != 16 {
		t.Fatalf("board = %+v, want size 4 with 16 cells", board)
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

	cells := make([]game.Cell, 16)
	for index := range cells {
		cells[index] = game.NewCell()
	}
	cells[0] = game.Cell{State: game.StateOccupied}
	board, err := game.NewBoard(4, cells)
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
	if loaded.Size != 4 || len(loaded.Cells) != 16 {
		t.Fatalf("loaded board = %+v, want size 4 with 16 cells", loaded)
	}
	if loaded.Cells[0].State != game.StateOccupied {
		t.Fatalf("loaded state = %q, want %q", loaded.Cells[0].State, game.StateOccupied)
	}
}

func TestOpenSQLiteReplacesBoardFromDifferentPuzzle(t *testing.T) {
	path := filepath.Join(t.TempDir(), "meowdoku.db")
	store, err := OpenSQLite(t.Context(), path)
	if err != nil {
		t.Fatalf("OpenSQLite() error = %v", err)
	}
	_, err = store.db.ExecContext(t.Context(), `
INSERT INTO puzzles (id, size, regions, difficulty, solution)
VALUES ('old-starter', 1, '[0]', 'easy', '[{"row":0,"col":0}]')`)
	if err != nil {
		t.Fatalf("insert old puzzle error = %v", err)
	}
	_, err = store.db.ExecContext(
		t.Context(),
		`UPDATE boards SET puzzle_id = 'old-starter', cells = '[{"state":"excluded"}]' WHERE id = 1`,
	)
	if err != nil {
		t.Fatalf("update old board error = %v", err)
	}
	if err := store.Close(); err != nil {
		t.Fatalf("Close() error = %v", err)
	}

	reopened := openTestStore(t, path)
	puzzle, board, err := reopened.LoadBoard(t.Context())
	if err != nil {
		t.Fatalf("LoadBoard() error = %v", err)
	}
	if puzzle.ID != starterPuzzleID || board.Size != 4 || len(board.Cells) != 16 {
		t.Fatalf("loaded puzzle %q board %+v, want %s size 4 with 16 cells", puzzle.ID, board, starterPuzzleID)
	}
	for index, cell := range board.Cells {
		if cell.State != game.StateUnmarked {
			t.Fatalf("cell %d state = %q, want %q", index, cell.State, game.StateUnmarked)
		}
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
	if board.Size != 4 {
		t.Fatalf("board.Size = %d, want 4", board.Size)
	}
}
