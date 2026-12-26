import { useCallback, useEffect, useRef, useState } from 'react'

import type { BoardSnapshot } from '../../api/board'
import { loadBoard, saveBoard } from '../../api/board'
import type { CellState } from '../../game/cell'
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
  const boardRef = useRef(board)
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
        boardRef.current = snapshot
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

  const persist = useCallback(
    (snapshot: BoardSnapshot): void => {
      pendingBoard.current = snapshot
      flush()
    },
    [flush],
  )

  const updateCells = useCallback(
    (indices: ReadonlyArray<number>, transition: (state: CellState) => CellState): void => {
      const currentBoard = boardRef.current
      const targetIndices = new Set(indices)
      let changed = false
      const cells = currentBoard.cells.map((currentCell, cellIndex) => {
        if (!targetIndices.has(cellIndex)) {
          return currentCell
        }
        const nextState = transition(currentCell.state)
        if (nextState === currentCell.state) {
          return currentCell
        }
        changed = true
        return { state: nextState }
      })
      if (!changed) {
        return
      }
      hasLocalChanges.current = true
      const nextBoard: BoardSnapshot = { cells, size: currentBoard.size }
      storeBoard(nextBoard, true)
      boardRef.current = nextBoard
      setBoard(nextBoard)
      persist(nextBoard)
    },
    [persist],
  )

  const pressCell = useCallback(
    (index: number): void => {
      updateCells([index], toggleMark)
    },
    [updateCells],
  )

  const doublePressCell = useCallback(
    (index: number): void => {
      updateCells([index], toggleCat)
    },
    [updateCells],
  )

  return {
    board,
    doublePressCell,
    feedback: getGameFeedback(board, puzzle),
    pressCell,
    puzzle,
  }
}
