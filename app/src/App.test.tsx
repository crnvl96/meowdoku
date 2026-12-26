import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { loadBoard, saveBoard } from './api/board'
import App from './App'
import { readStoredBoard, storeBoard } from './features/play/boardStorage'
import { readStoredPuzzle, storePuzzle } from './features/play/puzzleStorage'
import type { BoardSnapshot } from './game/board'
import type { Cell, CellState } from './game/cell'
import { countPuzzleSolutions, createPuzzle, solvePuzzle } from './game/factory'
import type { PuzzleSolution } from './game/puzzle'

vi.mock('./api/board', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api/board')>()
  return {
    ...actual,
    loadBoard: vi.fn(),
    saveBoard: vi.fn(),
  }
})

const loadBoardMock = vi.mocked(loadBoard)
const saveBoardMock = vi.mocked(saveBoard)

const boardSize = 9
const testPuzzle = createPuzzle(boardSize, 1)
const testSolution = solvePuzzle(testPuzzle, 2)[0] as PuzzleSolution
const unmarkedCells: ReadonlyArray<Cell> = Array.from({ length: boardSize * boardSize }, () => ({
  state: 'unmarked',
}))

const unmarkedSnapshot: BoardSnapshot = {
  cells: unmarkedCells,
  size: boardSize,
}

function snapshotWithFirstCell(state: CellState): BoardSnapshot {
  return {
    cells: unmarkedCells.map((cell, index) => (index === 0 ? { state } : cell)),
    size: boardSize,
  }
}

function snapshotWithStates(states: Readonly<Record<number, CellState>>): BoardSnapshot {
  return {
    cells: unmarkedCells.map((cell, index) => {
      const state = states[index]
      return state === undefined ? { ...cell } : { state }
    }),
    size: boardSize,
  }
}

function getCellButtons(): Array<HTMLElement> {
  return screen.getAllByRole('button', { name: /^Row / })
}

function getCells(): [HTMLElement, HTMLElement, HTMLElement, HTMLElement] {
  return getCellButtons().slice(0, 4) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement]
}

function getProgressbar(): HTMLElement {
  return screen.getByRole('progressbar', { name: 'Cats placed by region' })
}

function filledRegionsFor(
  positions: ReadonlyArray<readonly [row: number, col: number]>,
): Array<number> {
  return [
    ...new Set(positions.map(([row, col]) => testPuzzle.regions[row * boardSize + col] as number)),
  ]
}

function expectFilledRegions(regions: ReadonlyArray<number>): void {
  const expected = [...regions].sort((first, second) => first - second)
  const filledDots = Array.from(
    getProgressbar().querySelectorAll<HTMLElement>('[data-filled="true"]'),
    (dot) => Number(dot.dataset['region']),
  ).sort((first, second) => first - second)
  expect(filledDots).toEqual(expected)
  expect(getProgressbar()).toHaveAttribute('aria-valuenow', String(expected.length))
}

function snapshotWithCats(
  positions: ReadonlyArray<readonly [row: number, col: number]>,
): BoardSnapshot {
  const cells = unmarkedCells.map((cell) => ({ ...cell }))
  for (const [row, col] of positions) {
    cells[row * boardSize + col] = { state: 'occupied' }
  }
  return { cells, size: boardSize }
}

function snapshotWithSolution(): BoardSnapshot {
  return snapshotWithCats(testSolution.map((column, row) => [row, column]))
}

beforeEach((): void => {
  window.localStorage.clear()
  storePuzzle(testPuzzle)
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  loadBoardMock.mockReset()
  saveBoardMock.mockReset()
  loadBoardMock.mockResolvedValue(unmarkedSnapshot)
  saveBoardMock.mockResolvedValue(undefined)
})

afterEach((): void => {
  vi.restoreAllMocks()
})

async function settlePromises(): Promise<void> {
  await act(async (): Promise<void> => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
  })
}

describe('App', (): void => {
  it('generates and stores a unique puzzle when none is cached', async (): Promise<void> => {
    window.localStorage.clear()

    render(<App />)
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })

    await waitFor(() => {
      const storedPuzzle = readStoredPuzzle()
      expect(storedPuzzle).not.toBeNull()
      expect(storedPuzzle?.size).toBe(boardSize)
      if (storedPuzzle !== null) {
        expect(storedPuzzle.regions).toHaveLength(boardSize * boardSize)
        expect(countPuzzleSolutions(storedPuzzle, 2)).toBe(1)
      }
    })
  })

  it('renders a 9x9 board with unique region colors and an accessible page heading', async (): Promise<void> => {
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'Meowdoku' })).toBeInTheDocument()
    expect(getCellButtons()).toHaveLength(81)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Row 9, column 9: unmarked cell' }),
    ).toBeInTheDocument()
    const regionColors = new Set(
      getCellButtons().map((cell) => cell.style.getPropertyValue('--cell-region-color')),
    )
    expect(regionColors.size).toBe(boardSize)
    expect(getProgressbar().querySelectorAll('[data-region]')).toHaveLength(boardSize)
    expectFilledRegions([])
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })
    window.dispatchEvent(new Event('online'))
    expect(saveBoardMock).not.toHaveBeenCalled()
  })

  it('loads the saved cell state from the server', async (): Promise<void> => {
    loadBoardMock.mockResolvedValue(snapshotWithFirstCell('excluded'))

    render(<App />)

    const cell = await screen.findByRole('button', { name: 'Row 1, column 1: excluded cell' })
    expect(cell).toHaveTextContent('X')
    expect(
      screen.getByRole('button', { name: 'Row 1, column 2: unmarked cell' }),
    ).toBeInTheDocument()
    expect(readStoredBoard()).toEqual({ board: snapshotWithFirstCell('excluded'), pending: false })
  })

  it('toggles clear and X with a single press and saves each change', async (): Promise<void> => {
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
      screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }),
    ).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenLastCalledWith(snapshotWithFirstCell('unmarked'))
  })

  it('places and removes a cat with a double press', async (): Promise<void> => {
    const user = userEvent.setup()
    render(<App />)
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })

    await user.dblClick(screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }))
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: cell with a cat' }),
    ).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenLastCalledWith(snapshotWithFirstCell('occupied'))
    expectFilledRegions(filledRegionsFor([[0, 0]]))

    const savesBeforeCatClick = saveBoardMock.mock.calls.length
    await user.click(screen.getByRole('button', { name: 'Row 1, column 1: cell with a cat' }))
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: cell with a cat' }),
    ).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenCalledTimes(savesBeforeCatClick)

    await user.dblClick(screen.getByRole('button', { name: 'Row 1, column 1: cell with a cat' }))
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }),
    ).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenLastCalledWith(snapshotWithFirstCell('unmarked'))
    expectFilledRegions([])
  })

  it('resets the board while keeping the current puzzle', async (): Promise<void> => {
    const user = userEvent.setup()
    render(<App />)
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })

    const reset = screen.getByRole('button', { name: 'Reset board' })
    expect(reset).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Give up' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Next stage' })).not.toBeInTheDocument()
    const regionColorsBefore = getCellButtons().map((cell) =>
      cell.style.getPropertyValue('--cell-region-color'),
    )

    await user.click(screen.getByRole('button', { name: 'Row 1, column 2: unmarked cell' }))
    expect(
      screen.getByRole('button', { name: 'Row 1, column 2: excluded cell' }),
    ).toBeInTheDocument()
    expect(reset).toBeEnabled()

    await user.click(reset)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 2: unmarked cell' }),
    ).toBeInTheDocument()
    expect(reset).toBeDisabled()
    expect(
      getCellButtons().map((cell) => cell.style.getPropertyValue('--cell-region-color')),
    ).toEqual(regionColorsBefore)
    expect(saveBoardMock).toHaveBeenLastCalledWith(unmarkedSnapshot)
    expect(readStoredPuzzle()).toEqual(testPuzzle)
  })

  it('gives up and generates a new unique stage', async (): Promise<void> => {
    const user = userEvent.setup()
    render(<App />)
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })

    await user.click(screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }))
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Give up' }))
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }),
    ).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenLastCalledWith(unmarkedSnapshot)
    expect(screen.getByRole('button', { name: 'Give up' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Next stage' })).not.toBeInTheDocument()
    expectFilledRegions([])

    await waitFor(() => {
      const storedPuzzle = readStoredPuzzle()
      expect(storedPuzzle).not.toBeNull()
      expect(storedPuzzle).not.toEqual(testPuzzle)
      if (storedPuzzle !== null) {
        expect(storedPuzzle.size).toBe(boardSize)
        expect(storedPuzzle.regions).toHaveLength(boardSize * boardSize)
        expect(countPuzzleSolutions(storedPuzzle, 2)).toBe(1)
      }
    })
  })

  it('slides in mark or clear mode chosen by the start cell while leaving cats untouched', async (): Promise<void> => {
    const initial = snapshotWithStates({ 1: 'occupied', 2: 'excluded' })
    loadBoardMock.mockResolvedValue(initial)
    render(<App />)
    await screen.findByRole('button', { name: 'Row 1, column 2: cell with a cat' })
    const [first, second, third, fourth] = getCells()
    const mouse = { button: 0, isPrimary: true, pointerId: 1, pointerType: 'mouse' }

    fireEvent.pointerDown(first, mouse)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }),
    ).toBeInTheDocument()

    fireEvent.pointerMove(second, mouse)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 2: cell with a cat' }),
    ).toBeInTheDocument()

    fireEvent.pointerMove(third, mouse)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 3: excluded cell' }),
    ).toBeInTheDocument()

    fireEvent.pointerMove(fourth, mouse)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 4: excluded cell' }),
    ).toBeInTheDocument()

    fireEvent.pointerMove(first, mouse)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }),
    ).toBeInTheDocument()
    expect(saveBoardMock).not.toHaveBeenCalled()
    fireEvent.pointerUp(fourth, mouse)

    const afterForwardSlide = snapshotWithStates({
      0: 'excluded',
      1: 'occupied',
      2: 'excluded',
      3: 'excluded',
    })
    await waitFor(() => {
      expect(saveBoardMock).toHaveBeenCalledTimes(1)
      expect(saveBoardMock).toHaveBeenLastCalledWith(afterForwardSlide)
      expect(readStoredBoard()).toEqual({ board: afterForwardSlide, pending: false })
    })
    for (const [snapshot] of saveBoardMock.mock.calls) {
      expect(snapshot.cells[1]).toEqual({ state: 'occupied' })
    }

    fireEvent.pointerDown(first, mouse)
    fireEvent.pointerMove(second, mouse)
    fireEvent.pointerMove(third, mouse)
    fireEvent.pointerMove(fourth, mouse)
    fireEvent.pointerUp(fourth, mouse)

    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Row 1, column 2: cell with a cat' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Row 1, column 3: unmarked cell' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Row 1, column 4: unmarked cell' }),
    ).toBeInTheDocument()

    const afterReverseSlide = snapshotWithStates({ 1: 'occupied' })
    await waitFor(() => {
      expect(saveBoardMock).toHaveBeenCalledTimes(2)
      expect(saveBoardMock).toHaveBeenLastCalledWith(afterReverseSlide)
      expect(readStoredBoard()).toEqual({ board: afterReverseSlide, pending: false })
    })
  })

  it('clears only X cells when sliding from an X cell', async (): Promise<void> => {
    loadBoardMock.mockResolvedValue(
      snapshotWithStates({ 0: 'excluded', 2: 'occupied', 3: 'excluded' }),
    )
    render(<App />)
    await screen.findByRole('button', { name: 'Row 1, column 1: excluded cell' })
    const [first, second, third, fourth] = getCells()
    const mouse = { button: 0, isPrimary: true, pointerId: 1, pointerType: 'mouse' }

    fireEvent.pointerDown(first, mouse)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }),
    ).toBeInTheDocument()
    fireEvent.pointerMove(second, mouse)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 2: unmarked cell' }),
    ).toBeInTheDocument()
    fireEvent.pointerMove(third, mouse)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 3: cell with a cat' }),
    ).toBeInTheDocument()
    fireEvent.pointerMove(fourth, mouse)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 4: unmarked cell' }),
    ).toBeInTheDocument()
    fireEvent.pointerUp(fourth, mouse)

    const afterClearSlide = snapshotWithStates({ 2: 'occupied' })
    await waitFor(() => {
      expect(saveBoardMock).toHaveBeenCalledTimes(1)
      expect(saveBoardMock).toHaveBeenLastCalledWith(afterClearSlide)
      expect(readStoredBoard()).toEqual({ board: afterClearSlide, pending: false })
    })
  })

  it('leaves all cells unchanged and skips saving when sliding from a cat', async (): Promise<void> => {
    loadBoardMock.mockResolvedValue(snapshotWithStates({ 0: 'occupied', 2: 'excluded' }))
    render(<App />)
    await screen.findByRole('button', { name: 'Row 1, column 1: cell with a cat' })
    const [first, second, third, fourth] = getCells()
    const mouse = { button: 0, isPrimary: true, pointerId: 1, pointerType: 'mouse' }

    fireEvent.pointerDown(first, mouse)
    fireEvent.pointerMove(second, mouse)
    fireEvent.pointerMove(third, mouse)
    fireEvent.pointerMove(fourth, mouse)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: cell with a cat' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Row 1, column 2: unmarked cell' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Row 1, column 3: excluded cell' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Row 1, column 4: unmarked cell' }),
    ).toBeInTheDocument()
    fireEvent.pointerUp(fourth, mouse)

    await settlePromises()
    expect(saveBoardMock).not.toHaveBeenCalled()
  })

  it('slides marks with touch and does not treat a swipe as a double tap', async (): Promise<void> => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000)
    render(<App />)
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })
    const [first, second] = getCells()
    const touch = { button: 0, isPrimary: true, pointerId: 2, pointerType: 'touch' }

    fireEvent.pointerDown(first, touch)
    fireEvent.pointerMove(second, touch)
    fireEvent.pointerUp(second, touch)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Row 1, column 2: excluded cell' }),
    ).toBeInTheDocument()

    now.mockReturnValue(1100)
    fireEvent.pointerDown(first, touch)
    fireEvent.pointerMove(second, touch)
    fireEvent.pointerUp(second, touch)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Row 1, column 2: unmarked cell' }),
    ).toBeInTheDocument()

    now.mockReturnValue(1200)
    fireEvent.pointerDown(second, touch)
    fireEvent.pointerUp(second, touch)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 2: excluded cell' }),
    ).toBeInTheDocument()

    now.mockReturnValue(1300)
    fireEvent.pointerDown(second, touch)
    fireEvent.pointerUp(second, touch)
    expect(
      screen.getByRole('button', { name: 'Row 1, column 2: cell with a cat' }),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(saveBoardMock).toHaveBeenLastCalledWith(snapshotWithStates({ 1: 'occupied' }))
    })
  })

  it('places a cat and toggles marks with the keyboard', async (): Promise<void> => {
    const user = userEvent.setup()
    render(<App />)
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })
    const cell = screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' })
    cell.focus()

    await user.keyboard('{Shift>}{Enter}{/Shift}')
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: cell with a cat' }),
    ).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenLastCalledWith(snapshotWithFirstCell('occupied'))

    await user.keyboard('{Shift>}{Enter}{/Shift}')
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }),
    ).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenLastCalledWith(snapshotWithFirstCell('unmarked'))

    await user.keyboard('{Enter}')
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }),
    ).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenLastCalledWith(snapshotWithFirstCell('excluded'))
  })

  it('renders the local puzzle region colors on the board', async (): Promise<void> => {
    render(<App />)
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })

    const firstCell = screen.getByRole('button', {
      name: 'Row 1, column 1: unmarked cell',
    })
    const firstRegion = testPuzzle.regions[0] as number
    expect(firstCell).toHaveAttribute('data-invalid', 'false')
    expect(firstCell.style.getPropertyValue('--cell-region-color')).toBe(
      `var(--color-region-${String(firstRegion)})`,
    )

    const otherIndex = testPuzzle.regions.findIndex((region) => region !== firstRegion)
    expect(otherIndex).toBeGreaterThan(0)
    const otherRow = Math.floor(otherIndex / boardSize) + 1
    const otherColumn = (otherIndex % boardSize) + 1
    const otherRegionCell = screen.getByRole('button', {
      name: `Row ${String(otherRow)}, column ${String(otherColumn)}: unmarked cell`,
    })
    expect(otherRegionCell.style.getPropertyValue('--cell-region-color')).toBe(
      `var(--color-region-${String(testPuzzle.regions[otherIndex])})`,
    )
  })

  it('derives the local puzzle regions from the loaded board size', async (): Promise<void> => {
    loadBoardMock.mockResolvedValue({
      cells: Array.from({ length: 25 }, () => ({ state: 'unmarked' })),
      size: 5,
    })

    render(<App />)

    await waitFor(() => {
      expect(getCellButtons()).toHaveLength(25)
    })
    const regionColors = new Set(
      getCellButtons().map((cell) => cell.style.getPropertyValue('--cell-region-color')),
    )
    expect(regionColors.size).toBe(5)
  })

  it('highlights rule-breaking cells instead of showing bottom error messages', async (): Promise<void> => {
    loadBoardMock.mockResolvedValue(
      snapshotWithCats([
        [0, 1],
        [0, 4],
      ]),
    )

    render(<App />)

    const firstCat = await screen.findByRole('button', {
      name: 'Row 1, column 2: cell with a cat, breaks a rule',
    })
    const secondCat = screen.getByRole('button', {
      name: 'Row 1, column 5: cell with a cat, breaks a rule',
    })
    expect(firstCat).toHaveAttribute('data-invalid', 'true')
    expect(secondCat).toHaveAttribute('data-invalid', 'true')
    expect(screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' })).toHaveAttribute(
      'data-invalid',
      'false',
    )
    expect(getProgressbar()).toHaveAttribute('data-status', 'playing')
    expectFilledRegions(
      filledRegionsFor([
        [0, 1],
        [0, 4],
      ]),
    )
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByText('Two cats cannot share a row.')).not.toBeInTheDocument()
  })

  it('keeps playing while rule breaks are highlighted and recovers after correcting them', async (): Promise<void> => {
    const user = userEvent.setup()
    const missingRow = boardSize - 1
    const missingColumn = testSolution[missingRow] as number
    const extraColumn = (missingColumn + 1) % boardSize
    const solutionCats = testSolution
      .slice(0, missingRow)
      .map((column, row): readonly [number, number] => [row, column])
    loadBoardMock.mockResolvedValue(snapshotWithCats([...solutionCats, [missingRow, extraColumn]]))

    render(<App />)

    const extraCell = await screen.findByRole('button', {
      name: `Row ${String(missingRow + 1)}, column ${String(extraColumn + 1)}: cell with a cat, breaks a rule`,
    })
    expect(extraCell).toHaveAttribute('data-invalid', 'true')
    expect(screen.getAllByRole('button', { name: /breaks a rule$/ }).length).toBeGreaterThanOrEqual(
      2,
    )
    expect(getProgressbar()).toHaveAttribute('data-status', 'playing')
    expectFilledRegions(filledRegionsFor([...solutionCats, [missingRow, extraColumn]]))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByText(/cannot share|cannot touch|only one cat/i)).not.toBeInTheDocument()

    const editableCell = screen.getAllByRole('button', { name: /: unmarked cell$/ })[0]
    if (editableCell === undefined) {
      throw new Error('Expected an editable cell')
    }
    await user.click(editableCell)
    expect(screen.getByRole('button', { name: /: excluded cell$/ })).toBeInTheDocument()
    expect(extraCell).toHaveAttribute('data-invalid', 'true')
    await user.click(screen.getByRole('button', { name: /: excluded cell$/ }))
    expect(screen.queryByRole('button', { name: /: excluded cell$/ })).not.toBeInTheDocument()

    await user.dblClick(extraCell)
    expect(
      screen.getByRole('button', {
        name: `Row ${String(missingRow + 1)}, column ${String(extraColumn + 1)}: unmarked cell`,
      }),
    ).toHaveAttribute('data-invalid', 'false')
    expect(screen.queryByRole('button', { name: /breaks a rule$/ })).not.toBeInTheDocument()
    expect(getProgressbar()).toHaveAttribute('data-status', 'playing')
    expectFilledRegions(filledRegionsFor(solutionCats))

    await user.dblClick(
      screen.getByRole('button', {
        name: `Row ${String(missingRow + 1)}, column ${String(missingColumn + 1)}: unmarked cell`,
      }),
    )
    expect(
      await screen.findByText('Puzzle solved! Every row, column, and region has one cat.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveAttribute('data-status', 'solved')
  })

  it('updates placement feedback during play', async (): Promise<void> => {
    const user = userEvent.setup()
    render(<App />)
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })

    await user.dblClick(screen.getByRole('button', { name: 'Row 1, column 2: unmarked cell' }))
    expect(getProgressbar()).toHaveAttribute('data-status', 'playing')
    expectFilledRegions(filledRegionsFor([[0, 1]]))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    await user.dblClick(screen.getByRole('button', { name: 'Row 1, column 5: unmarked cell' }))
    expect(
      screen.getByRole('button', { name: 'Row 1, column 2: cell with a cat, breaks a rule' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Row 1, column 5: cell with a cat, breaks a rule' }),
    ).toBeInTheDocument()
    expect(getProgressbar()).toHaveAttribute('data-status', 'playing')
    expectFilledRegions(
      filledRegionsFor([
        [0, 1],
        [0, 4],
      ]),
    )
    expect(screen.queryByText('Two cats cannot share a row.')).not.toBeInTheDocument()
  })

  it('shows solved feedback for the puzzle solution', async (): Promise<void> => {
    loadBoardMock.mockResolvedValue(snapshotWithSolution())

    render(<App />)

    expect(
      await screen.findByText('Puzzle solved! Every row, column, and region has one cat.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveAttribute('data-status', 'solved')
    expect(screen.getByRole('group', { name: 'Meowdoku board' })).toHaveAttribute(
      'data-solved',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Next stage' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Give up' })).not.toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    const firstColumn = (testSolution[0] as number) + 1
    expect(
      screen.getByRole('button', { name: `Row 1, column ${String(firstColumn)}: cell with a cat` }),
    ).toHaveAttribute('data-invalid', 'false')
  })

  it('advances to a new stage from the solved screen', async (): Promise<void> => {
    const user = userEvent.setup()
    loadBoardMock.mockResolvedValue(snapshotWithSolution())

    render(<App />)

    const nextStage = await screen.findByRole('button', { name: 'Next stage' })
    await user.click(nextStage)

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(getProgressbar()).toHaveAttribute('data-status', 'playing')
    expect(screen.getByRole('button', { name: 'Give up' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Next stage' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reset board' })).toBeDisabled()
    expect(screen.getByRole('group', { name: 'Meowdoku board' })).toHaveAttribute(
      'data-solved',
      'false',
    )
    expect(
      getCellButtons().every((cell) =>
        cell.getAttribute('aria-label')?.endsWith(': unmarked cell'),
      ),
    ).toBe(true)
    expect(saveBoardMock).toHaveBeenLastCalledWith(unmarkedSnapshot)
    expectFilledRegions([])

    await waitFor(() => {
      const storedPuzzle = readStoredPuzzle()
      expect(storedPuzzle).not.toBeNull()
      expect(storedPuzzle).not.toEqual(testPuzzle)
      if (storedPuzzle !== null) {
        expect(countPuzzleSolutions(storedPuzzle, 2)).toBe(1)
      }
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

    await user.click(screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }))
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }),
    ).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenCalledWith(snapshotWithFirstCell('excluded'))
    await act(async (): Promise<void> => {
      await Promise.resolve()
    })
  })

  it('restores the locally cached board when the server is unavailable', async (): Promise<void> => {
    storeBoard(snapshotWithFirstCell('occupied'), false)
    loadBoardMock.mockRejectedValue(new Error('offline'))

    render(<App />)

    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: cell with a cat' }),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: cell with a cat' }),
    ).toBeInTheDocument()
  })

  it('syncs a pending offline board without loading the stale server board', async (): Promise<void> => {
    const pending = snapshotWithFirstCell('excluded')
    storeBoard(pending, true)
    saveBoardMock.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)

    render(<App />)

    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(saveBoardMock).toHaveBeenCalledWith(pending)
    })
    expect(loadBoardMock).not.toHaveBeenCalled()
    await settlePromises()
    expect(readStoredBoard()).toEqual({ board: pending, pending: true })

    window.dispatchEvent(new Event('online'))

    await waitFor(() => {
      expect(saveBoardMock).toHaveBeenCalledTimes(2)
      expect(readStoredBoard()).toEqual({ board: pending, pending: false })
    })
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }),
    ).toBeInTheDocument()
  })

  it('retries pending saves when the app becomes visible or online', async (): Promise<void> => {
    const pending = snapshotWithFirstCell('excluded')
    storeBoard(pending, true)
    saveBoardMock
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(undefined)
    const visibilityState = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')

    render(<App />)

    await waitFor(() => {
      expect(saveBoardMock).toHaveBeenCalledTimes(1)
    })
    await settlePromises()
    document.dispatchEvent(new Event('visibilitychange'))
    expect(saveBoardMock).toHaveBeenCalledTimes(1)

    visibilityState.mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    await waitFor(() => {
      expect(saveBoardMock).toHaveBeenCalledTimes(2)
    })
    await settlePromises()

    window.dispatchEvent(new Event('online'))
    await waitFor(() => {
      expect(saveBoardMock).toHaveBeenCalledTimes(3)
      expect(readStoredBoard()).toEqual({ board: pending, pending: false })
    })
  })

  it('queues newer edits while a save is in flight', async (): Promise<void> => {
    const user = userEvent.setup()
    let resolveSave: (() => void) | undefined
    const firstSave = new Promise<void>((resolve) => {
      resolveSave = resolve
    })
    saveBoardMock.mockReturnValueOnce(firstSave).mockResolvedValue(undefined)

    render(<App />)
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(1)
    })

    await user.click(screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }))
    expect(saveBoardMock).toHaveBeenCalledWith(snapshotWithFirstCell('excluded'))
    await user.click(screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }))
    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }),
    ).toBeInTheDocument()
    expect(saveBoardMock).toHaveBeenCalledTimes(1)
    expect(readStoredBoard()).toEqual({ board: snapshotWithFirstCell('unmarked'), pending: true })

    await act(async (): Promise<void> => {
      resolveSave?.()
      await firstSave
    })

    await waitFor(() => {
      expect(saveBoardMock).toHaveBeenCalledTimes(2)
      expect(saveBoardMock).toHaveBeenLastCalledWith(snapshotWithFirstCell('unmarked'))
      expect(readStoredBoard()).toEqual({
        board: snapshotWithFirstCell('unmarked'),
        pending: false,
      })
    })
  })

  it('ignores a stale StrictMode load failure while the restarted load is still in flight', async (): Promise<void> => {
    let rejectFirst: ((reason?: unknown) => void) | undefined
    const firstLoad = new Promise<BoardSnapshot>((_resolve, reject) => {
      rejectFirst = reject
    })
    let resolveSecond: ((board: BoardSnapshot) => void) | undefined
    const secondLoad = new Promise<BoardSnapshot>((resolve) => {
      resolveSecond = resolve
    })
    loadBoardMock.mockReturnValueOnce(firstLoad).mockReturnValueOnce(secondLoad)

    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
    await waitFor(() => {
      expect(loadBoardMock).toHaveBeenCalledTimes(2)
    })

    await act(async (): Promise<void> => {
      rejectFirst?.(new Error('stale offline'))
      await firstLoad.catch(() => undefined)
    })

    await act(async (): Promise<void> => {
      resolveSecond?.(snapshotWithFirstCell('occupied'))
      await secondLoad
    })

    expect(
      await screen.findByRole('button', { name: 'Row 1, column 1: cell with a cat' }),
    ).toBeInTheDocument()
    expect(readStoredBoard()).toEqual({ board: snapshotWithFirstCell('occupied'), pending: false })
  })

  it('ignores a server load that resolves after unmount', async (): Promise<void> => {
    let resolveLoad: ((board: BoardSnapshot) => void) | undefined
    const pendingLoad = new Promise<BoardSnapshot>((resolve) => {
      resolveLoad = resolve
    })
    loadBoardMock.mockReturnValue(pendingLoad)

    const { unmount } = render(<App />)
    unmount()
    resolveLoad?.(snapshotWithFirstCell('occupied'))
    await act(async (): Promise<void> => {
      await pendingLoad
    })
    expect(readStoredBoard()).toBeNull()
  })

  it('does not overwrite a user click with a late load response', async (): Promise<void> => {
    let resolveLoad: ((board: BoardSnapshot) => void) | undefined
    const pendingLoad = new Promise<BoardSnapshot>((resolve) => {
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
      resolveLoad?.(snapshotWithFirstCell('occupied'))
      await pendingLoad
    })

    expect(
      screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' }),
    ).toBeInTheDocument()
  })
})
