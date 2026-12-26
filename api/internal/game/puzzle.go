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
	// ErrInvalidDifficulty reports an unknown difficulty value.
	ErrInvalidDifficulty = errors.New("invalid difficulty")
	// ErrInvalidSolution reports a solution that does not solve the puzzle.
	ErrInvalidSolution = errors.New("invalid puzzle solution")
)

// Position identifies a cell by row and column.
type Position struct {
	Row int `json:"row"`
	Col int `json:"col"`
}

// Difficulty is the challenge rating of a puzzle.
type Difficulty string

const (
	// DifficultyEasy is an easy puzzle.
	DifficultyEasy Difficulty = "easy"
	// DifficultyMedium is a medium-difficulty puzzle.
	DifficultyMedium Difficulty = "medium"
	// DifficultyHard is a hard puzzle.
	DifficultyHard Difficulty = "hard"
)

// Valid reports whether the difficulty is a known value.
func (d Difficulty) Valid() bool {
	switch d {
	case DifficultyEasy, DifficultyMedium, DifficultyHard:
		return true
	default:
		return false
	}
}

// Puzzle is the immutable definition of a Meowdoku level.
// Regions maps each cell in row-major order to its region id.
type Puzzle struct {
	ID         string     `json:"id"`
	Size       int        `json:"size"`
	Regions    []int      `json:"regions"`
	Difficulty Difficulty `json:"difficulty"`
	Solution   []Position `json:"solution"`
}

// NewPuzzle validates the puzzle definition and returns an immutable copy.
func NewPuzzle(
	id string,
	size int,
	regions []int,
	difficulty Difficulty,
	solution []Position,
) (Puzzle, error) {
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

	if !difficulty.Valid() {
		return Puzzle{}, fmt.Errorf("%w: %q", ErrInvalidDifficulty, difficulty)
	}
	if len(solution) != size {
		return Puzzle{}, fmt.Errorf(
			"%w: size %d requires %d cats, got %d",
			ErrInvalidSolution,
			size,
			size,
			len(solution),
		)
	}

	puzzle := Puzzle{
		ID:         id,
		Size:       size,
		Regions:    append([]int(nil), regions...),
		Difficulty: difficulty,
		Solution:   append([]Position(nil), solution...),
	}
	if err := validateSolution(size, puzzle.Regions, solution); err != nil {
		return Puzzle{}, err
	}

	return puzzle, nil
}

func validateSolution(size int, regions []int, solution []Position) error {
	usedRows := make([]bool, size)
	usedColumns := make([]bool, size)
	usedRegions := make([]bool, size)

	for index, position := range solution {
		if position.Row < 0 || position.Row >= size || position.Col < 0 || position.Col >= size {
			return fmt.Errorf(
				"%w: position (%d,%d) is out of bounds",
				ErrInvalidSolution,
				position.Row,
				position.Col,
			)
		}
		region := regions[position.Row*size+position.Col]
		if usedRows[position.Row] || usedColumns[position.Col] || usedRegions[region] {
			return fmt.Errorf(
				"%w: duplicate row, column, or region at (%d,%d)",
				ErrInvalidSolution,
				position.Row,
				position.Col,
			)
		}
		for _, other := range solution[:index] {
			if absInt(position.Row-other.Row) <= 1 && absInt(position.Col-other.Col) <= 1 {
				return fmt.Errorf(
					"%w: cats at (%d,%d) and (%d,%d) touch",
					ErrInvalidSolution,
					other.Row,
					other.Col,
					position.Row,
					position.Col,
				)
			}
		}
		usedRows[position.Row] = true
		usedColumns[position.Col] = true
		usedRegions[region] = true
	}
	return nil
}

func absInt(value int) int {
	if value < 0 {
		return -value
	}
	return value
}
