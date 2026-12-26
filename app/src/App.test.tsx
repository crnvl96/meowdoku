import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Board, BoardCell, BoardSnapshot } from './api/board'
import { loadBoard, saveBoard } from './api/board'
import App from './App'
import type { CellState } from './game/cell'

vi.mock('./api/board', () => ({
  loadBoard: vi.fn(),
  saveBoard: vi.fn(),
}))

const loadBoardMock = vi.mocked(loadBoard)
const saveBoardMock = vi.mocked(saveBoard)

const unmarkedCells: ReadonlyArray<BoardCell> = Array.from({ length: 16 }, () => ({
  state: 'unmarked',
}))

const unmarkedSnapshot: BoardSnapshot = {
  cells: unmarkedCells,
  size: 4,
}

const unmarkedBoard: Board = {
  ...unmarkedSnapshot,
  solved: false,
}

function snapshotWithFirstCell(state: CellState): BoardSnapshot {
  return {
    cells: unmarkedCells.map((cell, index) => (index === 0 ? { state } : cell)),
    size: 4,
  }
}

function boardWithFirstCell(state: CellState): Board {
  return {
    ...snapshotWithFirstCell(state),
    solved: false,
  }
}

beforeEach((): void => {
  loadBoardMock.mockReset()
  saveBoardMock.mockReset()
  loadBoardMock.mockResolvedValue(unmarkedBoard)
  saveBoardMock.mockResolvedValue(unmarkedBoard)
})

describe('App', (): void => {
  it('renders a 4x4 board and an accessible page heading', async (): Promise<void> => {
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'Meowdoku' })).toBeInTheDocument()
    expect(screen.getAllByRole('button')).toHaveLength(16)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Row 4, column 4: unmarked cell' }),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })
  })

  it('loads the saved cell state from the server', async (): Promise<void> => {
    loadBoardMock.mockResolvedValue(boardWithFirstCell('excluded'))

    render(<App />)

    const cell = await screen.findByRole('button', { name: 'Row 1, column 1: excluded cell' })
    expect(cell).toHaveTextContent('X')
    expect(
      screen.getByRole('button', { name: 'Row 1, column 2: unmarked cell' }),
    ).toBeInTheDocument()
  })

  it('cycles the cell and saves the full board snapshot to the server', async (): Promise<void> => {
    const user = userEvent.setup()
    render(<App />)
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })

    await user.click(screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }))
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }),
    ).toHaveTextContent('X')
    expect(saveBoardMock).toHaveBeenLastCalledWith(snapshotWithFirstCell('excluded'))

    await user.click(screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }))
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: cell with a cat' }),
    ).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenLastCalledWith(snapshotWithFirstCell('occupied'))

    await user.click(screen.getByRole('button', { name: 'Row 1, column 1: cell with a cat' }))
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }),
    ).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenLastCalledWith(snapshotWithFirstCell('unmarked'))
  })

  it('stays playable when loading and saving fail', async (): Promise<void> => {
    loadBoardMock.mockRejectedValue(new Error('offline'))
    saveBoardMock.mockRejectedValue(new Error('offline'))
    const user = userEvent.setup()

    render(<App />)
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })

    await user.click(screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }))
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }),
    ).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenCalledWith(snapshotWithFirstCell('excluded'))
    await act(async (): Promise<void> => {
      await Promise.resolve()
    })
  })

  it('does not overwrite a user click with a late load response', async (): Promise<void> => {
    let resolveLoad: ((board: Board) => void) | undefined
    const pendingLoad = new Promise<Board>((resolve) => {
      resolveLoad = resolve
    })
    loadBoardMock.mockReturnValue(pendingLoad)
    const user = userEvent.setup()

    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }))
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }),
    ).toBeInTheDocument()

    await act(async (): Promise<void> => {
      resolveLoad?.({
        cells: unmarkedCells.map((cell, index) => (index === 0 ? { state: 'occupied' } : cell)),
        size: 4,
        solved: false,
      })
      await pendingLoad
    })

    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }),
    ).toBeInTheDocument()
  })
})
