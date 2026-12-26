// Package game defines the Meowdoku domain model.
package game

// CellState is the mark placed on a cell.
type CellState string

const (
	// StateUnmarked is a cell with no mark.
	StateUnmarked CellState = "unmarked"
	// StateOccupied is a cell holding a cat.
	StateOccupied CellState = "occupied"
	// StateExcluded is a cell that has been ruled out.
	StateExcluded CellState = "excluded"
)

// Cell is a single square of the puzzle grid.
type Cell struct {
	State CellState
}

// NewCell returns an unmarked cell.
func NewCell() Cell {
	return Cell{State: StateUnmarked}
}
