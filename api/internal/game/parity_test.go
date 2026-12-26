package game

import (
	"bytes"
	"encoding/json"
	"io/fs"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

type goldenFixture struct {
	Name        string             `json:"name"`
	Description string             `json:"description"`
	Puzzle      Puzzle             `json:"puzzle"`
	Board       Board              `json:"board"`
	Expected    goldenExpectations `json:"expected"`
}

type goldenExpectations struct {
	PuzzleValid bool        `json:"puzzleValid"`
	BoardValid  bool        `json:"boardValid"`
	ValidPair   bool        `json:"validPair"`
	Violations  []Violation `json:"violations"`
	Solved      bool        `json:"solved"`
}

func TestGoldenFixtures(t *testing.T) {
	fixtureDir := filepath.Join("..", "..", "..", "testdata", "parity")
	fixtures := os.DirFS(fixtureDir)
	entries, err := fs.ReadDir(fixtures, ".")
	if err != nil {
		t.Fatalf("ReadDir(%q) error = %v", fixtureDir, err)
	}

	checked := 0
	for _, entry := range entries {
		if entry.IsDir() || !strings.HasSuffix(entry.Name(), ".json") {
			continue
		}
		checked++
		t.Run(entry.Name(), func(t *testing.T) {
			data, err := fs.ReadFile(fixtures, entry.Name())
			if err != nil {
				t.Fatalf("ReadFile(%q) error = %v", entry.Name(), err)
			}

			var fixture goldenFixture
			decoder := json.NewDecoder(bytes.NewReader(data))
			decoder.DisallowUnknownFields()
			if err := decoder.Decode(&fixture); err != nil {
				t.Fatalf("decode %q error = %v", entry.Name(), err)
			}

			puzzle, puzzleErr := NewPuzzle(
				fixture.Puzzle.ID,
				fixture.Puzzle.Size,
				fixture.Puzzle.Regions,
				fixture.Puzzle.Difficulty,
				fixture.Puzzle.Solution,
			)
			puzzleValid := puzzleErr == nil
			if puzzleValid != fixture.Expected.PuzzleValid {
				t.Fatalf("puzzle valid = %t, want %t (error = %v)", puzzleValid, fixture.Expected.PuzzleValid, puzzleErr)
			}

			board, boardErr := NewBoard(fixture.Board.Size, fixture.Board.Cells)
			boardValid := boardErr == nil
			if boardValid != fixture.Expected.BoardValid {
				t.Fatalf("board valid = %t, want %t (error = %v)", boardValid, fixture.Expected.BoardValid, boardErr)
			}

			validPair := puzzleValid && boardValid && puzzle.Size == board.Size
			if validPair != fixture.Expected.ValidPair {
				t.Fatalf("valid pair = %t, want %t", validPair, fixture.Expected.ValidPair)
			}
			if !puzzleValid || !boardValid {
				return
			}

			rules := StandardRules()
			violations := rules.Evaluate(board, puzzle)
			if !slices.Equal(violations, fixture.Expected.Violations) {
				t.Fatalf("violations = %v, want %v", violations, fixture.Expected.Violations)
			}
			solved := rules.IsSolved(board, puzzle)
			if solved != fixture.Expected.Solved {
				t.Fatalf("solved = %t, want %t", solved, fixture.Expected.Solved)
			}
		})
	}

	if checked == 0 {
		t.Fatal("no golden fixtures found")
	}
}
