import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Board } from './api/board'
import { loadBoard, saveBoard } from './api/board'
import App from './App'

vi.mock('./api/board', () => ({
  loadBoard: vi.fn(),
  saveBoard: vi.fn(),
}))

const loadBoardMock = vi.mocked(loadBoard)
const saveBoardMock = vi.mocked(saveBoard)

const unmarkedBoard: Board = {
  cells: [{ state: 'unmarked' }],
  size: 1,
  solved: false,
}

beforeEach((): void => {
  loadBoardMock.mockReset()
  saveBoardMock.mockReset()
  loadBoardMock.mockResolvedValue(unmarkedBoard)
  saveBoardMock.mockResolvedValue(unmarkedBoard)
})

describe('App', (): void => {
  it('renders only a single cell and an accessible page heading', async (): Promise<void> => {
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'Meowdoku' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Unmarked cell' })).toBeInTheDocument()
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })
  })

  it('loads the saved cell state from the server', async (): Promise<void> => {
    loadBoardMock.mockResolvedValue({
      cells: [{ state: 'excluded' }],
      size: 1,
      solved: false,
    })

    render(<App />)

    const cell = await screen.findByRole('button', { name: 'Excluded cell' })
    expect(cell).toHaveTextContent('X')
  })

  it('cycles the cell and saves each new state to the server', async (): Promise<void> => {
    const user = userEvent.setup()
    render(<App />)
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })

    await user.click(screen.getByRole('button', { name: 'Unmarked cell' }))
    expect(screen.getByRole('button', { name: 'Excluded cell' })).toHaveTextContent('X')
    expect(saveBoardMock).toHaveBeenLastCalledWith({
      cells: [{ state: 'excluded' }],
      size: 1,
    })

    await user.click(screen.getByRole('button', { name: 'Excluded cell' }))
    expect(screen.getByRole('button', { name: 'Cell with a cat' })).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenLastCalledWith({
      cells: [{ state: 'occupied' }],
      size: 1,
    })

    await user.click(screen.getByRole('button', { name: 'Cell with a cat' }))
    expect(screen.getByRole('button', { name: 'Unmarked cell' })).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenLastCalledWith({
      cells: [{ state: 'unmarked' }],
      size: 1,
    })
  })

  it('stays playable when loading and saving fail', async (): Promise<void> => {
    loadBoardMock.mockRejectedValue(new Error('offline'))
    saveBoardMock.mockRejectedValue(new Error('offline'))
    const user = userEvent.setup()

    render(<App />)
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })

    await user.click(screen.getByRole('button', { name: 'Unmarked cell' }))
    expect(screen.getByRole('button', { name: 'Excluded cell' })).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenCalledWith({
      cells: [{ state: 'excluded' }],
      size: 1,
    })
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
    await user.click(screen.getByRole('button', { name: 'Unmarked cell' }))
    expect(screen.getByRole('button', { name: 'Excluded cell' })).toBeInTheDocument()

    await act(async (): Promise<void> => {
      resolveLoad?.({
        cells: [{ state: 'occupied' }],
        size: 1,
        solved: true,
      })
      await pendingLoad
    })

    expect(screen.getByRole('button', { name: 'Excluded cell' })).toBeInTheDocument()
  })
})
