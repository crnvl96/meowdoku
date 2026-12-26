import { useCallback, useRef, useState } from 'react'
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
  readonly solved?: boolean | undefined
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
  solved = false,
}: BoardProps): ReactElement {
  const [touchTokens, setTouchTokens] = useState<ReadonlyMap<number, number>>(() => new Map())
  const nextTouchToken = useRef(0)
  const handleCellTouch = useCallback((index: number): void => {
    nextTouchToken.current += 1
    const token = nextTouchToken.current
    setTouchTokens((current) => {
      const next = new Map(current)
      next.set(index, token)
      return next
    })
  }, [])

  const { onClick, onDoubleClick, onPointerDown } = useBoardGestures(
    board.size,
    board.cells,
    onCellPress,
    onCellDoublePress,
    onPressStart,
    onPressEnd,
    handleCellTouch,
  )

  return (
    <div
      aria-label="Meowdoku board"
      className={styles['board']}
      data-solved={String(solved)}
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
            col={position.col}
            index={index}
            invalid={invalidCells.has(index)}
            key={label}
            label={label}
            onDoublePress={() => {
              onCellDoublePress(index)
            }}
            region={puzzle.regions[index] as number}
            regionEdges={getRegionEdges(puzzle.regions, board.size, index, position)}
            row={position.row}
            state={cell.state}
            touchToken={touchTokens.get(index)}
          />
        )
      })}
    </div>
  )
}
