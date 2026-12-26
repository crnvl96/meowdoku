import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Cell } from '../game/cell'
import { loadBoard, saveBoard } from './board'

const boardCells: ReadonlyArray<Cell> = Array.from({ length: 16 }, () => ({
  state: 'unmarked',
}))

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
    status,
  })
}

afterEach((): void => {
  vi.unstubAllGlobals()
})

describe('loadBoard', (): void => {
  it('loads the board from the API', async (): Promise<void> => {
    const cells: ReadonlyArray<Cell> = [{ state: 'excluded' }, ...boardCells.slice(1)]
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ cells, size: 4 }))
    vi.stubGlobal('fetch', fetchMock)

    const board = await loadBoard()

    expect(board).toEqual({ cells, size: 4 })
    expect(fetchMock).toHaveBeenCalledWith('/api/board', {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      method: 'GET',
    })
  })

  it('loads a maximum-size board from the API', async (): Promise<void> => {
    const cells = Array.from({ length: 81 }, () => ({ state: 'unmarked' }))
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ cells, size: 9 })))

    await expect(loadBoard()).resolves.toEqual({ cells, size: 9 })
  })

  it('throws when the server responds with an error status', async (): Promise<void> => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ error: 'failed' }, 500))
    vi.stubGlobal('fetch', fetchMock)

    await expect(loadBoard()).rejects.toThrow('Board request failed with status 500')
  })

  it.each([
    ['not an object', 'nope', 'Invalid board snapshot'],
    ['size below minimum', { cells: [], size: 3 }, 'Invalid board size'],
    ['size above maximum', { cells: [], size: 10 }, 'Invalid board size'],
    ['invalid size', { cells: [], size: 0 }, 'Invalid board size'],
    ['wrong cell count', { cells: boardCells.slice(0, -1), size: 4 }, 'Invalid board cells'],
    [
      'invalid cell entry',
      { cells: [null, ...boardCells.slice(1)], size: 4 },
      'Invalid cell state',
    ],
    [
      'invalid cell state',
      { cells: [{ state: 'sleeping' }, ...boardCells.slice(1)], size: 4 },
      'Invalid cell state',
    ],
  ])('rejects %s responses', async (_name, payload, message): Promise<void> => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(payload)))

    await expect(loadBoard()).rejects.toThrow(message)
  })
})

describe('saveBoard', (): void => {
  it('sends the snapshot to the API', async (): Promise<void> => {
    const occupiedCells: ReadonlyArray<Cell> = [{ state: 'occupied' }, ...boardCells.slice(1)]
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ cells: occupiedCells, size: 4 }))
    vi.stubGlobal('fetch', fetchMock)

    await saveBoard({ cells: occupiedCells, size: 4 })

    expect(fetchMock).toHaveBeenCalledWith('/api/board', {
      body: JSON.stringify({ cells: occupiedCells, size: 4 }),
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      method: 'PUT',
    })
  })

  it('throws when saving fails', async (): Promise<void> => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ error: 'failed' }, 500)))

    await expect(saveBoard({ cells: boardCells, size: 4 })).rejects.toThrow(
      'Board request failed with status 500',
    )
  })
})
