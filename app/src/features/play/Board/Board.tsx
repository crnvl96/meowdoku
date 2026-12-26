import type { ReactElement } from 'react'

import type { BoardSnapshot } from '../../../game/factory'
import type { RegionEdges } from '../Cell/Cell'
import { Cell } from '../Cell/Cell'

import styles from './Board.module.css'

export type BoardProps = {
  readonly board: BoardSnapshot
  readonly invalidCells: ReadonlySet<number>
  readonly onCellDoublePress: (index: number) => void
  readonly onCellPress: (index: number) => void
  readonly regions: ReadonlyArray<number>
}

function getRegionEdges(regions: ReadonlyArray<number>, size: number, index: number): RegionEdges {
  const region = regions[index] as number
  const row = Math.floor(index / size)
  const column = index % size
  return {
    bottom: row === size - 1 || regions[index + size] !== region,
    left: column === 0 || regions[index - 1] !== region,
    right: column === size - 1 || regions[index + 1] !== region,
    top: row === 0 || regions[index - size] !== region,
  }
}

export function Board({
  board,
  invalidCells,
  onCellDoublePress,
  onCellPress,
  regions,
}: BoardProps): ReactElement {
  return (
    <div
      aria-label="Meowdoku board"
      className={styles['board']}
      role="group"
      style={{ gridTemplateColumns: `repeat(${String(board.size)}, minmax(0, 1fr))` }}
    >
      {board.cells.map((cell, index) => {
        const row = Math.floor(index / board.size) + 1
        const column = (index % board.size) + 1
        const label = `Row ${String(row)}, column ${String(column)}`
        return (
          <Cell
            invalid={invalidCells.has(index)}
            key={label}
            label={label}
            onDoublePress={() => {
              onCellDoublePress(index)
            }}
            onPress={() => {
              onCellPress(index)
            }}
            region={regions[index] as number}
            regionEdges={getRegionEdges(regions, board.size, index)}
            state={cell.state}
          />
        )
      })}
    </div>
  )
}
