import { useCallback, useEffect, useRef, useState } from 'react'

import type { BoardSnapshot } from '../../api/board'
import { loadBoard, saveBoard } from '../../api/board'
import type { Cell, CellState } from '../../game/cell'
import { toggleCat, toggleMark } from '../../game/cell'
import type { Puzzle } from '../../game/factory'
import { BOARD_SIZE, createBoard, createPuzzle } from '../../game/factory'
import { readStoredBoard, storeBoard } from './boardStorage'
import type { GameFeedback } from './gameFeedback'
import { getGameFeedback } from './gameFeedback'

export type GameSession = {
  readonly board: BoardSnapshot
  readonly feedback: GameFeedback
  readonly pressCell: (index: number) => void
  readonly doublePressCell: (index: number) => void
  readonly puzzle: Puzzle
}

type MutableRef<T> = {
  current: T
}

function flushSaveQueue(
  pendingBoard: MutableRef<BoardSnapshot | undefined>,
  isSaving: MutableRef<boolean>,
): void {
  if (isSaving.current) {
    return
  }
  const snapshot = pendingBoard.current
  if (snapshot === undefined) {
    return
  }
  isSaving.current = true
  void saveBoard(snapshot)
    .then(() => {
      if (pendingBoard.current === snapshot) {
        pendingBoard.current = undefined
        storeBoard(snapshot, false)
      }
    })
    .catch(() => {
      // Keep the snapshot pending; retry when back online or visible again.
    })
    .finally(() => {
      isSaving.current = false
      if (pendingBoard.current !== undefined && pendingBoard.current !== snapshot) {
        flushSaveQueue(pendingBoard, isSaving)
      }
    })
}

export function useGameSession(): GameSession {
  const [puzzle] = useState(() => createPuzzle(BOARD_SIZE))
  const [storedBoard] = useState(readStoredBoard)
  const [board, setBoard] = useState<BoardSnapshot>(
    () => storedBoard?.board ?? createBoard(puzzle.size),
  )
  const hasLocalChanges = useRef(storedBoard?.pending ?? false)
  const pendingBoard = useRef<BoardSnapshot | undefined>(
    storedBoard?.pending === true ? storedBoard.board : undefined,
  )
  const isSaving = useRef(false)
  const flush = useCallback((): void => {
    flushSaveQueue(pendingBoard, isSaving)
  }, [])

  useEffect(() => {
    if (hasLocalChanges.current) {
      flush()
      return
    }
    let active = true
    void loadBoard()
      .then((loaded) => {
        if (!active || hasLocalChanges.current) {
          return
        }
        const snapshot: BoardSnapshot = { cells: loaded.cells, size: loaded.size }
        setBoard(snapshot)
        storeBoard(snapshot, false)
      })
      .catch(() => {
        // Keep the local board playable if the server cannot be reached.
      })
    return () => {
      active = false
    }
  }, [flush])

  useEffect(() => {
    const retry = (): void => {
      flush()
    }
    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') {
        flush()
      }
    }
    window.addEventListener('online', retry)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.removeEventListener('online', retry)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [flush])

  const persist = (snapshot: BoardSnapshot): void => {
    pendingBoard.current = snapshot
    flush()
  }

  const updateCell = (index: number, transition: (state: CellState) => CellState): void => {
    const cell = board.cells[index] as Cell
    const nextState = transition(cell.state)
    if (nextState === cell.state) {
      return
    }
    hasLocalChanges.current = true
    const cells = board.cells.map((currentCell, cellIndex) =>
      cellIndex === index ? { state: nextState } : currentCell,
    )
    const nextBoard: BoardSnapshot = { cells, size: board.size }
    storeBoard(nextBoard, true)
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
