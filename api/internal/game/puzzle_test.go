package game

import (
	"errors"
	"testing"
)

func starterPuzzle() Puzzle {
	puzzle, err := NewPuzzle(
		"1x1-starter",
		1,
		[]int{0},
		DifficultyEasy,
		[]Position{{Row: 0, Col: 0}},
	)
	if err != nil {
		panic(err)
	}
	return puzzle
}

func sizeFourPuzzle() Puzzle {
	puzzle, err := NewPuzzle(
		"4x4-test",
		4,
		[]int{
			0, 0, 1, 1,
			0, 0, 1, 1,
			2, 2, 3, 3,
			2, 2, 3, 3,
		},
		DifficultyMedium,
		[]Position{
			{Row: 0, Col: 1},
			{Row: 1, Col: 3},
			{Row: 2, Col: 0},
			{Row: 3, Col: 2},
		},
	)
	if err != nil {
		panic(err)
	}
	return puzzle
}

func TestNewPuzzle(t *testing.T) {
	puzzle := starterPuzzle()

	if puzzle.ID != "1x1-starter" {
		t.Fatalf("ID = %q, want %q", puzzle.ID, "1x1-starter")
	}
	if puzzle.Size != 1 {
		t.Fatalf("Size = %d, want 1", puzzle.Size)
	}
	if len(puzzle.Regions) != 1 || puzzle.Regions[0] != 0 {
		t.Fatalf("Regions = %v, want [0]", puzzle.Regions)
	}
	if puzzle.Difficulty != DifficultyEasy {
		t.Fatalf("Difficulty = %q, want %q", puzzle.Difficulty, DifficultyEasy)
	}
	if len(puzzle.Solution) != 1 || puzzle.Solution[0] != (Position{Row: 0, Col: 0}) {
		t.Fatalf("Solution = %v, want [{0 0}]", puzzle.Solution)
	}
}

func TestNewPuzzleFourByFour(t *testing.T) {
	puzzle := sizeFourPuzzle()

	if puzzle.Size != 4 {
		t.Fatalf("Size = %d, want 4", puzzle.Size)
	}
	if len(puzzle.Regions) != 16 {
		t.Fatalf("len(Regions) = %d, want 16", len(puzzle.Regions))
	}
	if len(puzzle.Solution) != 4 {
		t.Fatalf("len(Solution) = %d, want 4", len(puzzle.Solution))
	}
}

func TestNewPuzzleCopiesInputSlices(t *testing.T) {
	regions := []int{0}
	solution := []Position{{Row: 0, Col: 0}}
	puzzle, err := NewPuzzle("copy-test", 1, regions, DifficultyEasy, solution)
	if err != nil {
		t.Fatalf("NewPuzzle() error = %v", err)
	}

	regions[0] = 99
	solution[0] = Position{Row: 9, Col: 9}
	if puzzle.Regions[0] != 0 {
		t.Fatalf("Regions mutated through input: %v", puzzle.Regions)
	}
	if puzzle.Solution[0] != (Position{Row: 0, Col: 0}) {
		t.Fatalf("Solution mutated through input: %v", puzzle.Solution)
	}
}

func TestNewPuzzleRejectsInvalidBasicFields(t *testing.T) {
	tests := []struct {
		name       string
		id         string
		size       int
		regions    []int
		difficulty Difficulty
		solution   []Position
		wantErr    error
	}{
		{
			name:       "empty id",
			id:         "",
			size:       1,
			regions:    []int{0},
			difficulty: DifficultyEasy,
			solution:   []Position{{Row: 0, Col: 0}},
			wantErr:    ErrInvalidPuzzleID,
		},
		{
			name:       "non-positive size",
			id:         "bad-size",
			size:       0,
			regions:    nil,
			difficulty: DifficultyEasy,
			solution:   nil,
			wantErr:    ErrInvalidPuzzleSize,
		},
		{
			name:       "wrong region count",
			id:         "bad-region-count",
			size:       2,
			regions:    []int{0, 1, 1},
			difficulty: DifficultyEasy,
			solution:   []Position{{Row: 0, Col: 0}, {Row: 1, Col: 1}},
			wantErr:    ErrInvalidRegionCount,
		},
		{
			name:       "region id out of range",
			id:         "bad-region-id",
			size:       2,
			regions:    []int{0, 2, 1, 1},
			difficulty: DifficultyEasy,
			solution:   []Position{{Row: 0, Col: 0}, {Row: 1, Col: 1}},
			wantErr:    ErrInvalidRegionID,
		},
		{
			name:       "negative region id",
			id:         "negative-region-id",
			size:       2,
			regions:    []int{-1, 0, 1, 1},
			difficulty: DifficultyEasy,
			solution:   []Position{{Row: 0, Col: 0}, {Row: 1, Col: 1}},
			wantErr:    ErrInvalidRegionID,
		},
		{
			name:       "missing region",
			id:         "missing-region",
			size:       2,
			regions:    []int{0, 0, 0, 0},
			difficulty: DifficultyEasy,
			solution:   []Position{{Row: 0, Col: 0}, {Row: 1, Col: 1}},
			wantErr:    ErrMissingRegion,
		},
		{
			name:       "invalid difficulty",
			id:         "bad-difficulty",
			size:       1,
			regions:    []int{0},
			difficulty: Difficulty("impossible"),
			solution:   []Position{{Row: 0, Col: 0}},
			wantErr:    ErrInvalidDifficulty,
		},
		{
			name:       "solution wrong length",
			id:         "bad-solution-length",
			size:       4,
			regions:    []int{0, 0, 1, 1, 0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 3, 3},
			difficulty: DifficultyMedium,
			solution:   []Position{{Row: 0, Col: 1}},
			wantErr:    ErrInvalidSolution,
		},
		{
			name:       "solution out of bounds",
			id:         "bad-solution-bounds",
			size:       1,
			regions:    []int{0},
			difficulty: DifficultyEasy,
			solution:   []Position{{Row: 0, Col: 1}},
			wantErr:    ErrInvalidSolution,
		},
		{
			name:       "solution violates rules",
			id:         "bad-solution-rules",
			size:       4,
			regions:    []int{0, 0, 1, 1, 0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 3, 3},
			difficulty: DifficultyMedium,
			solution: []Position{
				{Row: 0, Col: 0},
				{Row: 1, Col: 1},
				{Row: 2, Col: 2},
				{Row: 3, Col: 3},
			},
			wantErr: ErrInvalidSolution,
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			_, err := NewPuzzle(
				test.id,
				test.size,
				test.regions,
				test.difficulty,
				test.solution,
			)
			if !errors.Is(err, test.wantErr) {
				t.Fatalf("NewPuzzle() error = %v, want %v", err, test.wantErr)
			}
		})
	}
}

func TestDifficultyValid(t *testing.T) {
	for _, difficulty := range []Difficulty{
		DifficultyEasy,
		DifficultyMedium,
		DifficultyHard,
	} {
		if !difficulty.Valid() {
			t.Fatalf("Difficulty(%q).Valid() = false, want true", difficulty)
		}
	}
	if Difficulty("impossible").Valid() {
		t.Fatal(`Difficulty("impossible").Valid() = true, want false`)
	}
}
