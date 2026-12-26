import type { ReactElement } from 'react'

import type { BoardSnapshot } from '../../../game/factory'
import { Cell } from '../Cell/Cell'

import styles from './Board.module.css'

export type BoardProps = {
  readonly board: BoardSnapshot
  readonly invalidCells: ReadonlySet<number>
  readonly onCellDoublePress: (index: number) => void
  readonly onCellPress: (index: number) => void
  readonly regions: ReadonlyArray<number>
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
            state={cell.state}
          />
        )
      })}
    </div>
  )
}
