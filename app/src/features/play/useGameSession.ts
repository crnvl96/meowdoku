import { useEffect, useRef, useState } from 'react'

import type { BoardSnapshot } from '../../api/board'
import { loadBoard, saveBoard } from '../../api/board'
import type { Cell, CellState } from '../../game/cell'
import { toggleCat, toggleMark } from '../../game/cell'
import type { Puzzle } from '../../game/factory'
import { BOARD_SIZE, createBoard, createPuzzle } from '../../game/factory'
import type { GameFeedback } from './gameFeedback'
import { getGameFeedback } from './gameFeedback'

export type GameSession = {
  readonly board: BoardSnapshot
  readonly feedback: GameFeedback
  readonly pressCell: (index: number) => void
  readonly doublePressCell: (index: number) => void
  readonly puzzle: Puzzle
}

export function useGameSession(): GameSession {
  const [puzzle] = useState(() => createPuzzle(BOARD_SIZE))
  const [board, setBoard] = useState<BoardSnapshot>(() => createBoard(puzzle.size))
  const hasEdited = useRef(false)
  const pendingBoard = useRef<BoardSnapshot | undefined>(undefined)
  const isSaving = useRef(false)

  useEffect(() => {
    let active = true
    void loadBoard()
      .then((loaded) => {
        if (!active || hasEdited.current) {
          return
        }
        setBoard({ cells: loaded.cells, size: loaded.size })
      })
      .catch(() => {
        // Keep the local board playable if the server cannot be reached.
      })
    return () => {
      active = false
    }
  }, [])

  const persist = (snapshot: BoardSnapshot): void => {
    pendingBoard.current = snapshot
    if (isSaving.current) {
      return
    }
    const drain = (): void => {
      const nextBoard = pendingBoard.current
      if (nextBoard === undefined) {
        isSaving.current = false
        return
      }
      pendingBoard.current = undefined
      isSaving.current = true
      void saveBoard(nextBoard)
        .catch(() => {
          // Keep the local marks when saving fails.
        })
        .finally(drain)
    }
    drain()
  }

  const updateCell = (index: number, transition: (state: CellState) => CellState): void => {
    const cell = board.cells[index] as Cell
    const nextState = transition(cell.state)
    if (nextState === cell.state) {
      return
    }
    hasEdited.current = true
    const cells = board.cells.map((currentCell, cellIndex) =>
      cellIndex === index ? { state: nextState } : currentCell,
    )
    const nextBoard: BoardSnapshot = { cells, size: board.size }
    setBoard(nextBoard)
    persist(nextBoard)
  }

  const pressCell = (index: number): void => {
    updateCell(index, toggleMark)
  }

  const doublePressCell = (index: number): void => {
    updateCell(index, toggleCat)
  }

  return {
    board,
    doublePressCell,
    feedback: getGameFeedback(board, puzzle),
    pressCell,
    puzzle,
  }
}
