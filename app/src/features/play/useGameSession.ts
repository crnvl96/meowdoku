import { useEffect, useRef, useState } from 'react'

import type { BoardSnapshot } from '../../api/board'
import { loadBoard, saveBoard } from '../../api/board'
import { nextCellState } from '../../game/cell'
import type { Puzzle } from '../../game/factory'
import { BOARD_SIZE, createBoard, createPuzzle } from '../../game/factory'
import type { GameFeedback } from './gameFeedback'
import { getGameFeedback } from './gameFeedback'

export type GameSession = {
  readonly board: BoardSnapshot
  readonly feedback: GameFeedback
  readonly pressCell: (index: number) => void
  readonly puzzle: Puzzle
}

export function useGameSession(): GameSession {
  const [puzzle] = useState(() => createPuzzle(BOARD_SIZE))
  const [board, setBoard] = useState<BoardSnapshot>(() => createBoard(puzzle.size))
  const hasEdited = useRef(false)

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

  const pressCell = (index: number): void => {
    hasEdited.current = true
    const cells = board.cells.map((cell, cellIndex) =>
      cellIndex === index ? { state: nextCellState(cell.state) } : cell,
    )
    const nextBoard: BoardSnapshot = { cells, size: board.size }
    setBoard(nextBoard)
    void saveBoard(nextBoard).catch(() => {
      // Keep the local marks when saving fails.
    })
  }

  return {
    board,
    feedback: getGameFeedback(board, puzzle),
    pressCell,
    puzzle,
  }
}
