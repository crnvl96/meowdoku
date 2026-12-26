import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { BoardSnapshot } from '../../../game/board'
import { Board } from './Board'

const board: BoardSnapshot = {
  cells: [
    { state: 'unmarked' },
    { state: 'occupied' },
    { state: 'excluded' },
    { state: 'unmarked' },
  ],
  size: 2,
}

const puzzle = {
  regions: [0, 0, 1, 1],
  size: 2,
}

const mousePointer = {
  button: 0,
  isPrimary: true,
  pointerId: 1,
  pointerType: 'mouse',
}

const touchPointer = {
  button: 0,
  isPrimary: true,
  pointerId: 1,
  pointerType: 'touch',
}

function getCells(): [HTMLElement, HTMLElement, HTMLElement, HTMLElement] {
  return screen.getAllByRole('button') as [HTMLElement, HTMLElement, HTMLElement, HTMLElement]
}

type RenderBoardResult = {
  readonly onCellDoublePress: ReturnType<typeof vi.fn>
  readonly onCellPress: ReturnType<typeof vi.fn>
  readonly onPressEnd: ReturnType<typeof vi.fn>
  readonly onPressStart: ReturnType<typeof vi.fn>
}

function renderBoard(solved = false): RenderBoardResult {
  const onCellDoublePress = vi.fn()
  const onCellPress = vi.fn()
  const onPressEnd = vi.fn()
  const onPressStart = vi.fn()
  render(
    <Board
      board={board}
      invalidCells={new Set([1])}
      onCellDoublePress={onCellDoublePress}
      onCellPress={onCellPress}
      onPressEnd={onPressEnd}
      onPressStart={onPressStart}
      puzzle={puzzle}
      solved={solved}
    />,
  )
  return { onCellDoublePress, onCellPress, onPressEnd, onPressStart }
}

afterEach((): void => {
  Reflect.deleteProperty(document, 'elementFromPoint')
  vi.restoreAllMocks()
})

describe('Board', (): void => {
  it('renders sized cells with regions and invalid markers', async (): Promise<void> => {
    const user = userEvent.setup()
    const { onCellDoublePress, onCellPress } = renderBoard()

    const group = screen.getByRole('group', { name: 'Meowdoku board' })
    expect(group).toHaveAttribute('data-solved', 'false')
    expect(group.style.gridTemplateColumns).toMatch(/^repeat\(2, minmax\(0(?:px)?, 1fr\)\)$/)
    expect(screen.getAllByRole('button')).toHaveLength(4)

    const occupiedCell = screen.getByRole('button', {
      name: 'Row 1, column 2: cell with a cat, breaks a rule',
    })
    expect(occupiedCell).toHaveAttribute('data-invalid', 'true')
    expect(occupiedCell).toHaveAttribute('data-region-top', 'true')
    expect(occupiedCell).toHaveAttribute('data-region-right', 'true')
    expect(occupiedCell).toHaveAttribute('data-region-bottom', 'true')
    expect(occupiedCell).toHaveAttribute('data-region-left', 'false')

    const topLeftCell = screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' })
    expect(topLeftCell).toHaveAttribute('data-invalid', 'false')
    expect(topLeftCell).toHaveAttribute('data-region-top', 'true')
    expect(topLeftCell).toHaveAttribute('data-region-left', 'true')
    expect(topLeftCell).toHaveAttribute('data-region-right', 'false')
    expect(topLeftCell).toHaveAttribute('data-region-bottom', 'true')

    const excludedCell = screen.getByRole('button', { name: 'Row 2, column 1: excluded cell' })
    expect(excludedCell).toHaveAttribute('data-region-top', 'true')
    expect(excludedCell).toHaveAttribute('data-region-left', 'true')
    expect(excludedCell).toHaveAttribute('data-region-right', 'false')
    expect(excludedCell).toHaveAttribute('data-region-bottom', 'true')

    const bottomRightCell = screen.getByRole('button', { name: 'Row 2, column 2: unmarked cell' })
    expect(bottomRightCell).toHaveAttribute('data-region-top', 'true')
    expect(bottomRightCell).toHaveAttribute('data-region-left', 'false')
    expect(bottomRightCell).toHaveAttribute('data-region-right', 'true')
    expect(bottomRightCell).toHaveAttribute('data-region-bottom', 'true')

    await user.click(topLeftCell)
    expect(onCellPress).toHaveBeenCalledTimes(1)
    expect(onCellPress).toHaveBeenCalledWith(0, 'mark')

    await user.click(excludedCell)
    expect(onCellPress).toHaveBeenCalledTimes(2)
    expect(onCellPress).toHaveBeenCalledWith(2, 'clear')

    await user.click(occupiedCell)
    expect(onCellPress).toHaveBeenCalledTimes(2)

    await user.dblClick(occupiedCell)
    expect(onCellDoublePress).toHaveBeenCalledTimes(1)
    expect(onCellDoublePress).toHaveBeenCalledWith(1)
  })

  it('brackets pointer presses with start and end notifications', (): void => {
    const { onPressEnd, onPressStart } = renderBoard()
    const cells = getCells()

    fireEvent.pointerDown(cells[0], { ...mousePointer, isPrimary: false })
    expect(onPressStart).not.toHaveBeenCalled()

    fireEvent.pointerDown(cells[0], mousePointer)
    expect(onPressStart).toHaveBeenCalledTimes(1)
    expect(onPressEnd).not.toHaveBeenCalled()

    fireEvent.pointerUp(cells[0], mousePointer)
    expect(onPressEnd).toHaveBeenCalledTimes(1)

    fireEvent.pointerDown(cells[0], mousePointer)
    fireEvent.blur(window)
    expect(onPressEnd).toHaveBeenCalledTimes(2)

    fireEvent.pointerDown(cells[0], mousePointer)
    fireEvent.pointerCancel(cells[0], mousePointer)
    expect(onPressEnd).toHaveBeenCalledTimes(3)
    expect(onPressStart).toHaveBeenCalledTimes(3)
  })

  it('marks the board solved for the winning celebration', (): void => {
    renderBoard(true)

    expect(screen.getByRole('group', { name: 'Meowdoku board' })).toHaveAttribute(
      'data-solved',
      'true',
    )
  })

  it('stamps a touch pulse onto each cell crossed during a slide', (): void => {
    renderBoard()
    const cells = getCells()

    fireEvent.pointerDown(cells[0], mousePointer)
    expect(cells[0].querySelector('[data-touch-pulse="true"]')).toBeInTheDocument()
    fireEvent.pointerMove(cells[1], mousePointer)
    expect(cells[1].querySelector('[data-touch-pulse="true"]')).toBeInTheDocument()
    fireEvent.pointerMove(cells[2], mousePointer)
    expect(cells[2].querySelector('[data-touch-pulse="true"]')).toBeInTheDocument()
  })

  it('applies the start cell mark mode to each newly visited cell once while sliding', (): void => {
    const { onCellPress, onPressEnd, onPressStart } = renderBoard()
    const cells = getCells()

    fireEvent.pointerDown(cells[0], mousePointer)
    expect(onPressStart).toHaveBeenCalledTimes(1)
    expect(onCellPress).toHaveBeenCalledTimes(1)
    expect(onCellPress).toHaveBeenLastCalledWith(0, 'mark')

    fireEvent.pointerMove(cells[1], mousePointer)
    expect(onCellPress).toHaveBeenCalledTimes(2)
    expect(onCellPress).toHaveBeenLastCalledWith(1, 'mark')

    fireEvent.pointerMove(cells[1], mousePointer)
    expect(onCellPress).toHaveBeenCalledTimes(2)

    fireEvent.pointerMove(cells[2], mousePointer)
    fireEvent.pointerMove(cells[3], mousePointer)
    fireEvent.pointerMove(cells[0], mousePointer)
    expect(onCellPress.mock.calls).toEqual([
      [0, 'mark'],
      [1, 'mark'],
      [2, 'mark'],
      [3, 'mark'],
    ])

    fireEvent.pointerUp(cells[3], mousePointer)
    expect(onPressEnd).toHaveBeenCalledTimes(1)
    fireEvent.pointerMove(cells[0], mousePointer)
    expect(onCellPress).toHaveBeenCalledTimes(4)
  })

  it('ignores secondary pointers, non-primary buttons, mismatched pointer ids, and cancelled gestures', (): void => {
    const { onCellPress } = renderBoard()
    const cells = getCells()
    const group = screen.getByRole('group', { name: 'Meowdoku board' })

    fireEvent.pointerDown(cells[0], { ...mousePointer, isPrimary: false })
    fireEvent.pointerDown(cells[0], { ...mousePointer, button: 2 })
    fireEvent.pointerDown(group, mousePointer)
    fireEvent.pointerMove(cells[1], mousePointer)
    expect(onCellPress).not.toHaveBeenCalled()

    fireEvent.pointerDown(cells[0], mousePointer)
    fireEvent.pointerMove(cells[1], { ...mousePointer, pointerId: 2 })
    expect(onCellPress).toHaveBeenCalledTimes(1)

    fireEvent.pointerCancel(cells[0], mousePointer)
    fireEvent.pointerMove(cells[2], mousePointer)
    fireEvent.pointerUp(cells[2], mousePointer)
    expect(onCellPress).toHaveBeenCalledTimes(1)

    fireEvent.pointerDown(cells[0], mousePointer)
    fireEvent.blur(window)
    fireEvent.pointerMove(cells[2], mousePointer)
    expect(onCellPress).toHaveBeenCalledTimes(2)
  })

  it('recognizes touch double taps within 500ms and resets candidates after gaps, drags, or cancellation', (): void => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000)
    const { onCellDoublePress, onCellPress } = renderBoard()
    const cells = getCells()

    const tap = (index: number, at: number, pointerId = 1): void => {
      const cell = cells[index]
      if (cell === undefined) {
        throw new Error(`Missing cell ${String(index)}`)
      }
      now.mockReturnValue(at)
      fireEvent.pointerDown(cell, { ...touchPointer, pointerId })
      fireEvent.pointerUp(cell, { ...touchPointer, pointerId })
    }

    tap(0, 1000)
    expect(onCellPress).toHaveBeenCalledTimes(1)
    expect(onCellDoublePress).not.toHaveBeenCalled()

    tap(0, 1500)
    expect(onCellPress).toHaveBeenCalledTimes(2)
    expect(onCellDoublePress).toHaveBeenCalledTimes(1)
    expect(onCellDoublePress).toHaveBeenCalledWith(0)

    tap(0, 1600)
    tap(1, 1700)
    expect(onCellDoublePress).toHaveBeenCalledTimes(1)

    tap(1, 2201)
    expect(onCellDoublePress).toHaveBeenCalledTimes(1)

    tap(1, 2300)
    expect(onCellDoublePress).toHaveBeenCalledTimes(2)
    expect(onCellDoublePress).toHaveBeenLastCalledWith(1)

    tap(0, 3000)
    now.mockReturnValue(3100)
    fireEvent.pointerDown(cells[0], touchPointer)
    fireEvent.pointerMove(cells[1], touchPointer)
    fireEvent.pointerUp(cells[1], touchPointer)
    tap(0, 3200)
    expect(onCellDoublePress).toHaveBeenCalledTimes(2)

    tap(0, 4000)
    now.mockReturnValue(4100)
    fireEvent.pointerDown(cells[0], touchPointer)
    fireEvent.pointerUp(cells[1], touchPointer)
    tap(0, 4200)
    expect(onCellDoublePress).toHaveBeenCalledTimes(2)

    tap(0, 5000)
    now.mockReturnValue(5100)
    fireEvent.pointerDown(cells[1], touchPointer)
    fireEvent.pointerCancel(cells[1], touchPointer)
    tap(1, 5200)
    expect(onCellDoublePress).toHaveBeenCalledTimes(2)
  })

  it('suppresses detail-0 and double-click activation on touched cells but not on other cells', (): void => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000)
    const { onCellDoublePress, onCellPress } = renderBoard()
    const cells = getCells()

    fireEvent.pointerDown(cells[0], touchPointer)
    fireEvent.pointerUp(cells[0], touchPointer)
    expect(onCellPress).toHaveBeenCalledTimes(1)

    now.mockReturnValue(1200)
    fireEvent.click(cells[0])
    fireEvent.doubleClick(cells[0])
    fireEvent.click(cells[0], { detail: 1 })
    expect(onCellPress).toHaveBeenCalledTimes(1)
    expect(onCellDoublePress).not.toHaveBeenCalled()

    fireEvent.click(cells[3])
    fireEvent.doubleClick(cells[3])
    expect(onCellPress).toHaveBeenCalledTimes(2)
    expect(onCellPress).toHaveBeenLastCalledWith(3, 'mark')
    expect(onCellDoublePress).toHaveBeenCalledTimes(1)
    expect(onCellDoublePress).toHaveBeenCalledWith(3)

    now.mockReturnValue(1601)
    fireEvent.click(cells[0])
    expect(onCellPress).toHaveBeenCalledTimes(3)
    expect(onCellPress).toHaveBeenLastCalledWith(0, 'mark')
  })

  it('includes cells crossed between pointer events when sliding quickly', (): void => {
    const { onCellPress } = renderBoard()
    const cells = getCells()
    const group = screen.getByRole('group', { name: 'Meowdoku board' })
    vi.spyOn(group, 'getBoundingClientRect').mockReturnValue({
      bottom: 200,
      height: 200,
      left: 0,
      right: 200,
      top: 0,
      width: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: vi.fn((x: number) => {
        if (x < 100) {
          return cells[0]
        }
        if (150 <= x) {
          return cells[2]
        }
        return cells[1]
      }),
    })

    fireEvent.pointerDown(cells[0], { ...mousePointer, clientX: 10, clientY: 10 })
    const stay = new PointerEvent('pointermove', {
      bubbles: true,
      cancelable: true,
      clientX: 10,
      clientY: 10,
      pointerId: 1,
      pointerType: 'mouse',
    })
    act((): void => {
      window.dispatchEvent(stay)
    })
    const coalesced = new PointerEvent('pointermove', { clientX: 125, clientY: 10 })
    const move = new PointerEvent('pointermove', {
      bubbles: true,
      cancelable: true,
      clientX: 180,
      clientY: 10,
      pointerId: 1,
      pointerType: 'mouse',
    })
    Object.defineProperty(move, 'getCoalescedEvents', { value: () => [coalesced] })
    act((): void => {
      window.dispatchEvent(move)
    })

    expect(onCellPress.mock.calls).toEqual([
      [0, 'mark'],
      [1, 'mark'],
      [2, 'mark'],
    ])
  })
})
