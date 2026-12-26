import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { loadBoard, saveBoard } from '../../api/board'
import type { BoardSnapshot } from '../../game/board'
import type { Cell, CellState, MarkMode } from '../../game/cell'
import { clearCell, markCell, toggleCat } from '../../game/cell'
import type { Puzzle } from '../../game/factory'
import { BOARD_SIZE, createBoard, createPuzzle } from '../../game/factory'
import { readStoredBoard, storeBoard } from './boardStorage'
import type { GameFeedback } from './gameFeedback'
import { getGameFeedback } from './gameFeedback'
import { readStoredPuzzle, storePuzzle } from './puzzleStorage'
import type { SessionCommand, SessionEvent, SessionState } from './sessionMachine'
import { createSessionState, transitionSession } from './sessionMachine'

export type GameSession = {
  readonly beginPress: () => void
  readonly board: BoardSnapshot
  readonly doublePressCell: (index: number) => void
  readonly endPress: () => void
  readonly feedback: GameFeedback
  readonly pressCell: (index: number, markMode: MarkMode) => void
  readonly puzzle: Puzzle
}

export function useGameSession(): GameSession {
  const [storedBoard] = useState(readStoredBoard)
  const [board, setBoard] = useState<BoardSnapshot>(
    () => storedBoard?.board ?? createBoard(BOARD_SIZE),
  )
  const puzzle = useMemo(() => {
    const storedPuzzle = readStoredPuzzle()
    if (storedPuzzle !== null && storedPuzzle.size === board.size) {
      return storedPuzzle
    }
    return createPuzzle(board.size)
  }, [board.size])
  const boardRef = useRef(board)
  const sessionState = useRef<SessionState>(createSessionState(storedBoard))
  const dispatchRef = useRef<(event: SessionEvent) => void>(() => undefined)
  const loadAttempt = useRef(0)
  const mountedRef = useRef(true)

  const runCommand = useCallback((command: SessionCommand): void => {
    switch (command.type) {
      case 'applyBoard':
        boardRef.current = command.board
        setBoard(command.board)
        break
      case 'cachePending':
        storeBoard(command.snapshot, true)
        break
      case 'cacheSynced':
        storeBoard(command.snapshot, false)
        break
      case 'loadBoard': {
        loadAttempt.current += 1
        const attempt = loadAttempt.current
        void loadBoard()
          .then((loaded) => {
            if (mountedRef.current && loadAttempt.current === attempt) {
              dispatchRef.current({ board: loaded, type: 'loadSucceeded' })
            }
          })
          .catch(() => {
            if (mountedRef.current && loadAttempt.current === attempt) {
              dispatchRef.current({ type: 'loadFailed' })
            }
          })
        break
      }
      case 'saveBoard':
        void saveBoard(command.snapshot)
          .then(() => {
            dispatchRef.current({ snapshot: command.snapshot, type: 'saveSucceeded' })
          })
          .catch(() => {
            dispatchRef.current({ snapshot: command.snapshot, type: 'saveFailed' })
          })
        break
    }
  }, [])

  const dispatch = useCallback(
    (event: SessionEvent): void => {
      const { commands, state } = transitionSession(sessionState.current, event)
      sessionState.current = state
      for (const command of commands) {
        runCommand(command)
      }
    },
    [runCommand],
  )

  useEffect(() => {
    dispatchRef.current = dispatch
  }, [dispatch])

  useEffect(() => {
    mountedRef.current = true
    dispatch({ type: 'mount' })
    return () => {
      mountedRef.current = false
    }
  }, [dispatch])

  useEffect(() => {
    storePuzzle(puzzle)
  }, [puzzle])

  useEffect(() => {
    const retry = (): void => {
      dispatch({ type: 'retry' })
    }
    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') {
        retry()
      }
    }
    window.addEventListener('online', retry)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.removeEventListener('online', retry)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [dispatch])

  const updateCell = useCallback(
    (index: number, transition: (state: CellState) => CellState): void => {
      const currentBoard = boardRef.current
      const currentCell = currentBoard.cells[index] as Cell
      const nextState = transition(currentCell.state)
      if (nextState === currentCell.state) {
        return
      }
      const cells = currentBoard.cells.map((cell, cellIndex) =>
        cellIndex === index ? { state: nextState } : cell,
      )
      const nextBoard: BoardSnapshot = { cells, size: currentBoard.size }
      boardRef.current = nextBoard
      setBoard(nextBoard)
      dispatch({ snapshot: nextBoard, type: 'edit' })
    },
    [dispatch],
  )

  const pressCell = useCallback(
    (index: number, markMode: MarkMode): void => {
      updateCell(index, markMode === 'mark' ? markCell : clearCell)
    },
    [updateCell],
  )

  const doublePressCell = useCallback(
    (index: number): void => {
      updateCell(index, toggleCat)
    },
    [updateCell],
  )

  const beginPress = useCallback((): void => {
    dispatch({ type: 'beginEditBatch' })
  }, [dispatch])

  const endPress = useCallback((): void => {
    dispatch({ type: 'commitEditBatch' })
  }, [dispatch])

  return {
    beginPress,
    board,
    doublePressCell,
    endPress,
    feedback: getGameFeedback(board, puzzle),
    pressCell,
    puzzle,
  }
}
