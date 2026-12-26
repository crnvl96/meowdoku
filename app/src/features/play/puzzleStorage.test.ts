import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createPuzzle } from '../../game/factory'
import { PUZZLE_STORAGE_KEY, readStoredPuzzle, storePuzzle } from './puzzleStorage'

const puzzle = createPuzzle(4, 123)

beforeEach((): void => {
  window.localStorage.clear()
})

afterEach((): void => {
  vi.restoreAllMocks()
})

describe('puzzleStorage', (): void => {
  it('returns null when no puzzle is stored', (): void => {
    expect(readStoredPuzzle()).toBeNull()
  })

  it('stores and restores a puzzle', (): void => {
    storePuzzle(puzzle)

    expect(readStoredPuzzle()).toEqual(puzzle)
  })

  it.each([
    ['invalid json', '{'],
    ['null', 'null'],
    ['array', '[]'],
    ['string', '"puzzle"'],
    ['size below minimum', JSON.stringify({ regions: [], size: 3 })],
    ['size above maximum', JSON.stringify({ regions: [], size: 10 })],
    [
      'wrong region count',
      JSON.stringify({ regions: puzzle.regions.slice(0, -1), size: puzzle.size }),
    ],
    [
      'invalid region value',
      JSON.stringify({
        regions: [puzzle.size, ...puzzle.regions.slice(1)],
        size: puzzle.size,
      }),
    ],
    [
      'missing region',
      JSON.stringify({
        regions: puzzle.regions.map((region) => (region === puzzle.size - 1 ? 0 : region)),
        size: puzzle.size,
      }),
    ],
  ])('ignores an unreadable stored value: %s', (_name, raw): void => {
    window.localStorage.setItem(PUZZLE_STORAGE_KEY, raw)

    expect(readStoredPuzzle()).toBeNull()
  })

  it('ignores storage read failures', (): void => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage disabled')
    })

    expect(readStoredPuzzle()).toBeNull()
  })

  it('ignores storage write failures', (): void => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded')
    })

    expect(() => {
      storePuzzle(puzzle)
    }).not.toThrow()
  })
})
