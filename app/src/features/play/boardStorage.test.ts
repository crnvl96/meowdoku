import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { BoardSnapshot } from '../../game/board'
import { BOARD_STORAGE_KEY, readStoredBoard, storeBoard } from './boardStorage'

const board: BoardSnapshot = {
  cells: [
    { state: 'occupied' },
    { state: 'excluded' },
    ...Array.from({ length: 14 }, () => ({ state: 'unmarked' as const })),
  ],
  size: 4,
}

beforeEach((): void => {
  window.localStorage.clear()
})

afterEach((): void => {
  vi.restoreAllMocks()
})

describe('boardStorage', (): void => {
  it('returns null when no board is stored', (): void => {
    expect(readStoredBoard()).toBeNull()
  })

  it('stores and restores a board with its pending flag', (): void => {
    storeBoard(board, true)

    expect(readStoredBoard()).toEqual({ board, pending: true })

    storeBoard(board, false)

    expect(readStoredBoard()).toEqual({ board, pending: false })
  })

  it.each([
    ['invalid json', '{'],
    ['null', 'null'],
    ['array', '[]'],
    ['string', '"board"'],
    ['missing pending', JSON.stringify({ cells: board.cells, size: board.size })],
    ['invalid pending', JSON.stringify({ cells: board.cells, pending: 'yes', size: board.size })],
    ['size below minimum', JSON.stringify({ cells: board.cells, pending: false, size: 3 })],
    ['size above maximum', JSON.stringify({ cells: board.cells, pending: false, size: 10 })],
    [
      'invalid board',
      JSON.stringify({
        cells: [{ state: 'sleeping' }, ...board.cells.slice(1)],
        pending: false,
        size: board.size,
      }),
    ],
  ])('ignores an unreadable stored value: %s', (_name, raw): void => {
    window.localStorage.setItem(BOARD_STORAGE_KEY, raw)

    expect(readStoredBoard()).toBeNull()
  })

  it('ignores storage read failures', (): void => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage disabled')
    })

    expect(readStoredBoard()).toBeNull()
  })

  it('ignores storage write failures', (): void => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded')
    })

    expect(() => {
      storeBoard(board, true)
    }).not.toThrow()
  })
})
