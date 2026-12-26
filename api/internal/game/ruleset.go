package game

// RuleName identifies a game rule.
type RuleName string

const (
	// RuleRow forbids two cats in the same row.
	RuleRow RuleName = "row"
	// RuleColumn forbids two cats in the same column.
	RuleColumn RuleName = "column"
	// RuleRegion forbids two cats in the same region.
	RuleRegion RuleName = "region"
	// RuleTouching forbids two cats touching, including diagonally.
	RuleTouching RuleName = "touching"
)

// Violation describes a pair of cats that breaks a rule.
type Violation struct {
	Rule  RuleName    `json:"rule"`
	Cells [2]Position `json:"cells"`
}

// Rule is a single pure constraint evaluated against a board and puzzle.
type Rule interface {
	Name() RuleName
	Evaluate(board Board, puzzle Puzzle) []Violation
}

// RuleSet is a collection of rules evaluated together.
type RuleSet []Rule

// StandardRules returns the rules for standard Meowdoku gameplay.
func StandardRules() RuleSet {
	return RuleSet{
		rowRule{},
		columnRule{},
		regionRule{},
		touchingRule{},
	}
}

// Evaluate returns every violation produced by the rule set.
func (r RuleSet) Evaluate(board Board, puzzle Puzzle) []Violation {
	if !validBoardPuzzlePair(board, puzzle) {
		return nil
	}
	violations := make([]Violation, 0)
	for _, rule := range r {
		violations = append(violations, rule.Evaluate(board, puzzle)...)
	}
	return violations
}

// IsSolved reports whether the board contains a valid complete placement.
func (r RuleSet) IsSolved(board Board, puzzle Puzzle) bool {
	if !validBoardPuzzlePair(board, puzzle) {
		return false
	}
	if len(occupiedPositions(board)) != puzzle.Size {
		return false
	}
	return len(r.Evaluate(board, puzzle)) == 0
}

func validBoardPuzzlePair(board Board, puzzle Puzzle) bool {
	size := board.Size
	if size <= 0 || size != puzzle.Size {
		return false
	}
	expectedCells := size * size
	return len(board.Cells) == expectedCells && len(puzzle.Regions) == expectedCells
}

func occupiedPositions(board Board) []Position {
	if board.Size <= 0 || len(board.Cells) != board.Size*board.Size {
		return nil
	}
	positions := make([]Position, 0)
	for index, cell := range board.Cells {
		if cell.State == StateOccupied {
			positions = append(positions, Position{
				Row: index / board.Size,
				Col: index % board.Size,
			})
		}
	}
	return positions
}

func pairViolations(
	board Board,
	rule RuleName,
	matches func(first, second Position) bool,
) []Violation {
	positions := occupiedPositions(board)
	violations := make([]Violation, 0)
	for index, first := range positions {
		for _, second := range positions[index+1:] {
			if matches(first, second) {
				violations = append(violations, Violation{
					Rule:  rule,
					Cells: [2]Position{first, second},
				})
			}
		}
	}
	return violations
}

type rowRule struct{}

func (rowRule) Name() RuleName {
	return RuleRow
}

func (rowRule) Evaluate(board Board, _ Puzzle) []Violation {
	return pairViolations(board, RuleRow, func(first, second Position) bool {
		return first.Row == second.Row
	})
}

type columnRule struct{}

func (columnRule) Name() RuleName {
	return RuleColumn
}

func (columnRule) Evaluate(board Board, _ Puzzle) []Violation {
	return pairViolations(board, RuleColumn, func(first, second Position) bool {
		return first.Col == second.Col
	})
}

type regionRule struct{}

func (regionRule) Name() RuleName {
	return RuleRegion
}

func (regionRule) Evaluate(board Board, puzzle Puzzle) []Violation {
	return pairViolations(board, RuleRegion, func(first, second Position) bool {
		firstIndex := first.Row*puzzle.Size + first.Col
		secondIndex := second.Row*puzzle.Size + second.Col
		return puzzle.Regions[firstIndex] == puzzle.Regions[secondIndex]
	})
}

type touchingRule struct{}

func (touchingRule) Name() RuleName {
	return RuleTouching
}

func (touchingRule) Evaluate(board Board, _ Puzzle) []Violation {
	return pairViolations(board, RuleTouching, func(first, second Position) bool {
		return absInt(first.Row-second.Row) <= 1 && absInt(first.Col-second.Col) <= 1
	})
}
