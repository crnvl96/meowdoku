import type { ReactElement } from 'react'

import type { BoardPosition, BoardSnapshot } from '../../../game/board'
import { cellPosition } from '../../../game/board'
import type { MarkMode } from '../../../game/cell'
import type { Puzzle } from '../../../game/factory'
import type { RegionEdges } from '../Cell/Cell'
import { Cell } from '../Cell/Cell'
import { useBoardGestures } from './useBoardGestures'

import styles from './Board.module.css'

export type BoardProps = {
  readonly board: BoardSnapshot
  readonly invalidCells: ReadonlySet<number>
  readonly onCellDoublePress: (index: number) => void
  readonly onCellPress: (index: number, markMode: MarkMode) => void
  readonly onPressEnd: () => void
  readonly onPressStart: () => void
  readonly puzzle: Puzzle
}

function getRegionEdges(
  regions: ReadonlyArray<number>,
  size: number,
  index: number,
  position: BoardPosition,
): RegionEdges {
  const region = regions[index] as number
  const { col, row } = position
  return {
    bottom: row === size - 1 || regions[index + size] !== region,
    left: col === 0 || regions[index - 1] !== region,
    right: col === size - 1 || regions[index + 1] !== region,
    top: row === 0 || regions[index - size] !== region,
  }
}

export function Board({
  board,
  invalidCells,
  onCellDoublePress,
  onCellPress,
  onPressEnd,
  onPressStart,
  puzzle,
}: BoardProps): ReactElement {
  const { onClick, onDoubleClick, onPointerDown } = useBoardGestures(
    board.size,
    board.cells,
    onCellPress,
    onCellDoublePress,
    onPressStart,
    onPressEnd,
  )

  return (
    <div
      aria-label="Meowdoku board"
      className={styles['board']}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onPointerDown={onPointerDown}
      role="group"
      style={{ gridTemplateColumns: `repeat(${String(board.size)}, minmax(0, 1fr))` }}
    >
      {board.cells.map((cell, index) => {
        const position = cellPosition(index, board.size)
        const label = `Row ${String(position.row + 1)}, column ${String(position.col + 1)}`
        return (
          <Cell
            index={index}
            invalid={invalidCells.has(index)}
            key={label}
            label={label}
            onDoublePress={() => {
              onCellDoublePress(index)
            }}
            region={puzzle.regions[index] as number}
            regionEdges={getRegionEdges(puzzle.regions, board.size, index, position)}
            state={cell.state}
          />
        )
      })}
    </div>
  )
}
