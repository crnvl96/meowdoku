import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { loadBoard, saveBoard } from '../../api/board'
import type { BoardSnapshot } from '../../game/board'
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
  const [storedBoard] = useState(readStoredBoard)
  const [board, setBoard] = useState<BoardSnapshot>(
    () => storedBoard?.board ?? createBoard(BOARD_SIZE),
  )
  const puzzle = useMemo(() => createPuzzle(board.size), [board.size])
  const boardRef = useRef(board)
  const hasEditedBoard = useRef(storedBoard?.pending ?? false)
  const pendingBoard = useRef<BoardSnapshot | undefined>(
    storedBoard?.pending === true ? storedBoard.board : undefined,
  )
  const isSaving = useRef(false)
  const flush = useCallback((): void => {
    flushSaveQueue(pendingBoard, isSaving)
  }, [])

  useEffect(() => {
    if (hasEditedBoard.current) {
      flush()
      return
    }
    let active = true
    void loadBoard()
      .then((loaded) => {
        if (!active || hasEditedBoard.current) {
          return
        }
        boardRef.current = loaded
        setBoard(loaded)
        storeBoard(loaded, false)
      })
      .catch(() => {
        // Keep the local board playable if the server cannot be reached.
      })
    return () => {
      active = false
    }
  }, [flush])

  useEffect(() => {
    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') {
        flush()
      }
    }
    window.addEventListener('online', flush)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.removeEventListener('online', flush)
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

  const updateCell = useCallback(
    (index: number, transition: (state: CellState) => CellState): void => {
      const currentBoard = boardRef.current
      const currentCell = currentBoard.cells[index] as Cell
      const nextState = transition(currentCell.state)
      if (nextState === currentCell.state) {
        return
      }
      hasEditedBoard.current = true
      const cells = currentBoard.cells.map((cell, cellIndex) =>
        cellIndex === index ? { state: nextState } : cell,
      )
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
      updateCell(index, toggleMark)
    },
    [updateCell],
  )

  const doublePressCell = useCallback(
    (index: number): void => {
      updateCell(index, toggleCat)
    },
    [updateCell],
  )

  return {
    board,
    doublePressCell,
    feedback: getGameFeedback(board, puzzle),
    pressCell,
    puzzle,
  }
}
