import { afterEach, describe, expect, it, vi } from 'vitest'

import { loadBoard, saveBoard } from './board'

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
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        cells: [{ state: 'excluded' }],
        size: 1,
        solved: false,
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const board = await loadBoard()

    expect(board).toEqual({
      cells: [{ state: 'excluded' }],
      size: 1,
      solved: false,
    })
    expect(fetchMock).toHaveBeenCalledWith('/api/board', {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      method: 'GET',
    })
  })

  it('throws when the server responds with an error status', async (): Promise<void> => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ error: 'failed' }, 500))
    vi.stubGlobal('fetch', fetchMock)

    await expect(loadBoard()).rejects.toThrow('Board request failed with status 500')
  })

  it.each([
    ['not an object', 'nope', 'Invalid board response'],
    ['invalid size', { cells: [], size: 0, solved: false }, 'Invalid board size'],
    ['wrong cell count', { cells: [], size: 1, solved: false }, 'Invalid board cells'],
    [
      'invalid solved flag',
      { cells: [{ state: 'unmarked' }], size: 1, solved: 'yes' },
      'Invalid board solved flag',
    ],
    ['invalid cell entry', { cells: [null], size: 1, solved: false }, 'Invalid cell state'],
    [
      'invalid cell state',
      { cells: [{ state: 'sleeping' }], size: 1, solved: false },
      'Invalid cell state',
    ],
  ])('rejects %s responses', async (_name, payload, message): Promise<void> => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(payload)))

    await expect(loadBoard()).rejects.toThrow(message)
  })
})

describe('saveBoard', (): void => {
  it('sends the snapshot to the API and returns the saved board', async (): Promise<void> => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        cells: [{ state: 'occupied' }],
        size: 1,
        solved: true,
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const board = await saveBoard({ cells: [{ state: 'occupied' }], size: 1 })

    expect(board).toEqual({
      cells: [{ state: 'occupied' }],
      size: 1,
      solved: true,
    })
    expect(fetchMock).toHaveBeenCalledWith('/api/board', {
      body: JSON.stringify({ cells: [{ state: 'occupied' }], size: 1 }),
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      method: 'PUT',
    })
  })

  it('throws when saving fails', async (): Promise<void> => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ error: 'failed' }, 500)))

    await expect(saveBoard({ cells: [{ state: 'occupied' }], size: 1 })).rejects.toThrow(
      'Board request failed with status 500',
    )
  })
})
