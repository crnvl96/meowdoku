package game

import (
	"errors"
	"fmt"
)

var (
	// ErrInvalidPuzzleID reports a puzzle without an identifier.
	ErrInvalidPuzzleID = errors.New("puzzle id must not be empty")
	// ErrInvalidPuzzleSize reports a non-positive puzzle size.
	ErrInvalidPuzzleSize = errors.New("puzzle size must be positive")
	// ErrInvalidRegionCount reports a region map whose length is not size squared.
	ErrInvalidRegionCount = errors.New("puzzle must contain size squared regions")
	// ErrInvalidRegionID reports a region id outside the valid range.
	ErrInvalidRegionID = errors.New("region id out of range")
	// ErrMissingRegion reports a region that does not contain any cells.
	ErrMissingRegion = errors.New("region has no cells")
)

// Position identifies a cell by row and column.
type Position struct {
	Row int `json:"row"`
	Col int `json:"col"`
}

// Puzzle is the immutable definition of a Meowdoku level.
// Regions maps each cell in row-major order to its region id.
type Puzzle struct {
	ID      string `json:"id"`
	Size    int    `json:"size"`
	Regions []int  `json:"regions"`
}

// NewPuzzle validates the puzzle definition and returns an immutable copy.
func NewPuzzle(id string, size int, regions []int) (Puzzle, error) {
	if id == "" {
		return Puzzle{}, ErrInvalidPuzzleID
	}
	if size <= 0 {
		return Puzzle{}, fmt.Errorf("%w: %d", ErrInvalidPuzzleSize, size)
	}

	expectedCells := size * size
	if len(regions) != expectedCells {
		return Puzzle{}, fmt.Errorf(
			"%w: size %d requires %d region entries, got %d",
			ErrInvalidRegionCount,
			size,
			expectedCells,
			len(regions),
		)
	}

	seenRegions := make([]bool, size)
	for index, region := range regions {
		if region < 0 || region >= size {
			return Puzzle{}, fmt.Errorf(
				"%w at cell %d: %d",
				ErrInvalidRegionID,
				index,
				region,
			)
		}
		seenRegions[region] = true
	}
	for region, seen := range seenRegions {
		if !seen {
			return Puzzle{}, fmt.Errorf("%w: region %d", ErrMissingRegion, region)
		}
	}

	return Puzzle{
		ID:      id,
		Size:    size,
		Regions: append([]int(nil), regions...),
	}, nil
}
