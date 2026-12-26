package game

import (
	"slices"
	"testing"
)

func boardWithCats(t *testing.T, size int, cats ...Position) Board {
	t.Helper()
	cells := make([]Cell, size*size)
	for index := range cells {
		cells[index] = NewCell()
	}
	for _, cat := range cats {
		cells[cat.Row*size+cat.Col] = Cell{State: StateOccupied}
	}
	board, err := NewBoard(size, cells)
	if err != nil {
		t.Fatalf("NewBoard() error = %v", err)
	}
	return board
}

func TestStandardRulesNames(t *testing.T) {
	names := make([]RuleName, 0)
	for _, rule := range StandardRules() {
		names = append(names, rule.Name())
	}
	want := []RuleName{RuleRow, RuleColumn, RuleRegion, RuleTouching}
	if !slices.Equal(names, want) {
		t.Fatalf("rule names = %v, want %v", names, want)
	}
}

func TestRuleSetEvaluateNoViolationsOnEmptyBoard(t *testing.T) {
	puzzle := sizeFourPuzzle()
	board := boardWithCats(t, puzzle.Size)

	if violations := StandardRules().Evaluate(board, puzzle); len(violations) != 0 {
		t.Fatalf("violations = %v, want none", violations)
	}
}

func TestRuleSetEvaluateViolations(t *testing.T) {
	puzzle := sizeFourPuzzle()
	tests := []struct {
		name string
		cats []Position
		want []Violation
	}{
		{
			name: "row",
			cats: []Position{{Row: 0, Col: 1}, {Row: 0, Col: 3}},
			want: []Violation{{
				Rule:  RuleRow,
				Cells: [2]Position{{Row: 0, Col: 1}, {Row: 0, Col: 3}},
			}},
		},
		{
			name: "column",
			cats: []Position{{Row: 0, Col: 0}, {Row: 3, Col: 0}},
			want: []Violation{{
				Rule:  RuleColumn,
				Cells: [2]Position{{Row: 0, Col: 0}, {Row: 3, Col: 0}},
			}},
		},
		{
			name: "region and touching",
			cats: []Position{{Row: 0, Col: 0}, {Row: 1, Col: 1}},
			want: []Violation{
				{
					Rule:  RuleRegion,
					Cells: [2]Position{{Row: 0, Col: 0}, {Row: 1, Col: 1}},
				},
				{
					Rule:  RuleTouching,
					Cells: [2]Position{{Row: 0, Col: 0}, {Row: 1, Col: 1}},
				},
			},
		},
		{
			name: "touching only",
			cats: []Position{{Row: 0, Col: 2}, {Row: 1, Col: 1}},
			want: []Violation{{
				Rule:  RuleTouching,
				Cells: [2]Position{{Row: 0, Col: 2}, {Row: 1, Col: 1}},
			}},
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			board := boardWithCats(t, puzzle.Size, test.cats...)
			got := StandardRules().Evaluate(board, puzzle)
			if !slices.Equal(got, test.want) {
				t.Fatalf("violations = %v, want %v", got, test.want)
			}
		})
	}
}

func TestRuleSetIsSolved(t *testing.T) {
	puzzle := sizeFourPuzzle()
	rules := StandardRules()

	if rules.IsSolved(boardWithCats(t, puzzle.Size), puzzle) {
		t.Fatal("empty board reported solved")
	}
	if rules.IsSolved(boardWithCats(t, puzzle.Size, puzzle.Solution[:3]...), puzzle) {
		t.Fatal("partial board reported solved")
	}
	if !rules.IsSolved(boardWithCats(t, puzzle.Size, puzzle.Solution...), puzzle) {
		t.Fatal("valid complete board not reported solved")
	}
	if rules.IsSolved(boardWithCats(t, puzzle.Size,
		Position{Row: 0, Col: 0},
		Position{Row: 1, Col: 1},
		Position{Row: 2, Col: 2},
		Position{Row: 3, Col: 3},
	), puzzle) {
		t.Fatal("conflicting complete board reported solved")
	}
}

func TestRuleSetRejectsMismatchedBoardAndPuzzle(t *testing.T) {
	puzzle := sizeFourPuzzle()
	board := boardWithCats(t, 1)
	rules := StandardRules()

	if got := rules.Evaluate(board, puzzle); len(got) != 0 {
		t.Fatalf("Evaluate() = %v, want none for mismatched pair", got)
	}
	if rules.IsSolved(board, puzzle) {
		t.Fatal("mismatched board and puzzle reported solved")
	}
	if rules.IsSolved(Board{}, puzzle) {
		t.Fatal("zero board reported solved")
	}
}
