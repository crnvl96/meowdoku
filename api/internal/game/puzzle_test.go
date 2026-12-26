package game

import (
	"errors"
	"testing"
)

func starterPuzzle() Puzzle {
	puzzle, err := NewPuzzle("1x1-starter", 1, []int{0})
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
}

func TestNewPuzzleFourByFour(t *testing.T) {
	puzzle := sizeFourPuzzle()

	if puzzle.Size != 4 {
		t.Fatalf("Size = %d, want 4", puzzle.Size)
	}
	if len(puzzle.Regions) != 16 {
		t.Fatalf("len(Regions) = %d, want 16", len(puzzle.Regions))
	}
}

func TestNewPuzzleCopiesInputSlices(t *testing.T) {
	regions := []int{0}
	puzzle, err := NewPuzzle("copy-test", 1, regions)
	if err != nil {
		t.Fatalf("NewPuzzle() error = %v", err)
	}

	regions[0] = 99
	if puzzle.Regions[0] != 0 {
		t.Fatalf("Regions mutated through input: %v", puzzle.Regions)
	}
}

func TestNewPuzzleRejectsInvalidBasicFields(t *testing.T) {
	tests := []struct {
		name    string
		id      string
		size    int
		regions []int
		wantErr error
	}{
		{
			name:    "empty id",
			id:      "",
			size:    1,
			regions: []int{0},
			wantErr: ErrInvalidPuzzleID,
		},
		{
			name:    "non-positive size",
			id:      "bad-size",
			size:    0,
			regions: nil,
			wantErr: ErrInvalidPuzzleSize,
		},
		{
			name:    "wrong region count",
			id:      "bad-region-count",
			size:    2,
			regions: []int{0, 1, 1},
			wantErr: ErrInvalidRegionCount,
		},
		{
			name:    "region id out of range",
			id:      "bad-region-id",
			size:    2,
			regions: []int{0, 2, 1, 1},
			wantErr: ErrInvalidRegionID,
		},
		{
			name:    "negative region id",
			id:      "negative-region-id",
			size:    2,
			regions: []int{-1, 0, 1, 1},
			wantErr: ErrInvalidRegionID,
		},
		{
			name:    "missing region",
			id:      "missing-region",
			size:    2,
			regions: []int{0, 0, 0, 0},
			wantErr: ErrMissingRegion,
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			_, err := NewPuzzle(test.id, test.size, test.regions)
			if !errors.Is(err, test.wantErr) {
				t.Fatalf("NewPuzzle() error = %v, want %v", err, test.wantErr)
			}
		})
	}
}
