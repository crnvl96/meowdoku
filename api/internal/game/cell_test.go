package game

import "testing"

func TestNewCellIsUnmarked(t *testing.T) {
	cell := NewCell()

	if cell.State != StateUnmarked {
		t.Fatalf("State = %q, want %q", cell.State, StateUnmarked)
	}
}

func TestCellStates(t *testing.T) {
	states := []CellState{StateUnmarked, StateOccupied, StateExcluded}
	want := []string{"unmarked", "occupied", "excluded"}

	for i, state := range states {
		if string(state) != want[i] {
			t.Fatalf("states[%d] = %q, want %q", i, state, want[i])
		}
	}
}
