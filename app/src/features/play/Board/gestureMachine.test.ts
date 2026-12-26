import { describe, expect, it } from 'vitest'

import type { CellState } from '../../../game/cell'
import type { GestureEvent, GestureState } from './gestureMachine'
import {
  DOUBLE_TAP_WINDOW_MS,
  TOUCH_CLICK_SUPPRESSION_MS,
  createGestureState,
  transitionGesture,
} from './gestureMachine'

const pointerPoint = { x: 4, y: 8 }

function pointerDown(
  cell: number | undefined,
  pointerType = 'mouse',
  overrides: Partial<Extract<GestureEvent, { type: 'pointerDown' }>> = {},
): GestureEvent {
  return {
    button: 0,
    cell,
    cellState: cell === undefined ? undefined : 'unmarked',
    isPrimary: true,
    point: pointerPoint,
    pointerId: 1,
    pointerType,
    type: 'pointerDown',
    ...overrides,
  }
}

function pressingState(
  cell: number,
  pointerType = 'mouse',
  cellState: CellState = 'unmarked',
): GestureState {
  return transitionGesture(createGestureState(), pointerDown(cell, pointerType, { cellState }))
    .state
}

function tappedState(cell: number, at: number): GestureState {
  const pressing = pressingState(cell, 'touch')
  return transitionGesture(pressing, {
    cancelled: false,
    now: at,
    pointerId: 1,
    releasedCell: cell,
    type: 'pointerEnd',
  }).state
}

describe('gesture machine pointer lifecycle', (): void => {
  it('starts idle with no tap candidate or mouse suppression', (): void => {
    expect(createGestureState()).toEqual({
      mouseSuppression: undefined,
      pointer: { kind: 'idle' },
      touchTap: { kind: 'idle' },
    })
  })

  it('enters pressing on a primary button press over a cell and presses that cell', (): void => {
    const result = transitionGesture(createGestureState(), pointerDown(3))

    expect(result.actions).toEqual([
      { type: 'beginPress' },
      { cell: 3, markMode: 'mark', type: 'pressCell' },
    ])
    expect(result.state.pointer).toEqual({
      gesture: {
        lastPoint: pointerPoint,
        markMode: 'mark',
        pointerId: 1,
        pointerType: 'mouse',
        slid: false,
        startCell: 3,
        visitedCells: new Set([3]),
      },
      kind: 'pressing',
    })
  })

  it('chooses clear mode when pressing an X cell', (): void => {
    const result = transitionGesture(
      createGestureState(),
      pointerDown(3, 'mouse', { cellState: 'excluded' }),
    )

    expect(result.actions).toEqual([
      { type: 'beginPress' },
      { cell: 3, markMode: 'clear', type: 'pressCell' },
    ])
    if (result.state.pointer.kind === 'pressing') {
      expect(result.state.pointer.gesture.markMode).toBe('clear')
    }
  })

  it('does not mark or clear when pressing a cat cell', (): void => {
    const pressed = transitionGesture(
      createGestureState(),
      pointerDown(1, 'mouse', { cellState: 'occupied' }),
    )

    expect(pressed.actions).toEqual([{ type: 'beginPress' }])
    if (pressed.state.pointer.kind === 'pressing') {
      expect(pressed.state.pointer.gesture.markMode).toBeUndefined()
    }
    const moved = transitionGesture(pressed.state, {
      cells: [1, 2, 3],
      point: { x: 10, y: 20 },
      pointerId: 1,
      type: 'pointerMove',
    })
    expect(moved.actions).toEqual([])
  })

  it.each([
    ['non-primary pointer', pointerDown(3, 'mouse', { isPrimary: false })],
    ['non-primary button', pointerDown(3, 'mouse', { button: 2 })],
    ['pointer outside a cell', pointerDown(undefined)],
  ])('ignores pointer down for %s', (_name, event): void => {
    const initial = createGestureState()
    const result = transitionGesture(initial, event)

    expect(result.state).toBe(initial)
    expect(result.actions).toEqual([])
  })

  it('ignores pointer moves without a matching active pointer', (): void => {
    const initial = createGestureState()
    const idleMove = transitionGesture(initial, {
      cells: [0],
      point: pointerPoint,
      pointerId: 1,
      type: 'pointerMove',
    })
    expect(idleMove.state).toBe(initial)
    expect(idleMove.actions).toEqual([])

    const pressing = pressingState(0)
    const mismatched = transitionGesture(pressing, {
      cells: [1],
      point: pointerPoint,
      pointerId: 2,
      type: 'pointerMove',
    })
    expect(mismatched.state).toBe(pressing)
    expect(mismatched.actions).toEqual([])
  })

  it('visits each crossed cell once, presses new cells, and records sliding', (): void => {
    const pressing = pressingState(2)
    const moved = transitionGesture(pressing, {
      cells: [2, 3, 3, 1],
      point: { x: 10, y: 20 },
      pointerId: 1,
      type: 'pointerMove',
    })

    expect(moved.actions).toEqual([
      { cell: 3, markMode: 'mark', type: 'pressCell' },
      { cell: 1, markMode: 'mark', type: 'pressCell' },
    ])
    expect(moved.state.pointer).toEqual({
      gesture: {
        lastPoint: { x: 10, y: 20 },
        markMode: 'mark',
        pointerId: 1,
        pointerType: 'mouse',
        slid: true,
        startCell: 2,
        visitedCells: new Set([2, 3, 1]),
      },
      kind: 'pressing',
    })
  })

  it('carries the start cell mark mode across the whole slide', (): void => {
    const pressing = pressingState(2, 'mouse', 'excluded')
    const moved = transitionGesture(pressing, {
      cells: [2, 3, 1],
      point: { x: 10, y: 20 },
      pointerId: 1,
      type: 'pointerMove',
    })

    expect(moved.actions).toEqual([
      { cell: 3, markMode: 'clear', type: 'pressCell' },
      { cell: 1, markMode: 'clear', type: 'pressCell' },
    ])
  })

  it('does not treat revisiting the start cell as sliding but clears a pending tap on movement', (): void => {
    const tapped = tappedState(0, 1000)
    const pressing = transitionGesture(tapped, pointerDown(0, 'touch')).state

    const sameCell = transitionGesture(pressing, {
      cells: [0],
      point: { x: 1, y: 1 },
      pointerId: 1,
      type: 'pointerMove',
    })
    expect(sameCell.actions).toEqual([])
    expect(sameCell.state.touchTap).toEqual(tapped.touchTap)
    expect(sameCell.state.pointer.kind).toBe('pressing')
    if (sameCell.state.pointer.kind === 'pressing') {
      expect(sameCell.state.pointer.gesture.slid).toBe(false)
      expect(sameCell.state.pointer.gesture.lastPoint).toEqual({ x: 1, y: 1 })
    }

    const moved = transitionGesture(sameCell.state, {
      cells: [1],
      point: { x: 2, y: 2 },
      pointerId: 1,
      type: 'pointerMove',
    })
    expect(moved.actions).toEqual([{ cell: 1, markMode: 'mark', type: 'pressCell' }])
    expect(moved.state.touchTap).toEqual({ kind: 'idle' })
    if (moved.state.pointer.kind === 'pressing') {
      expect(moved.state.pointer.gesture.slid).toBe(true)
    }
  })

  it('ignores pointer ends without a matching active pointer', (): void => {
    const initial = createGestureState()
    const result = transitionGesture(initial, {
      cancelled: false,
      now: 1000,
      pointerId: 1,
      releasedCell: 0,
      type: 'pointerEnd',
    })

    expect(result.state).toBe(initial)
    expect(result.actions).toEqual([])
  })

  it('ends non-touch presses without touching touch tap candidates or suppression', (): void => {
    const tapped = tappedState(0, 1000)
    const pressing = transitionGesture(tapped, pointerDown(1, 'mouse')).state

    const ended = transitionGesture(pressing, {
      cancelled: false,
      now: 1100,
      pointerId: 1,
      releasedCell: 1,
      type: 'pointerEnd',
    })

    expect(ended.actions).toEqual([{ type: 'endPress' }])
    expect(ended.state.pointer).toEqual({ kind: 'idle' })
    expect(ended.state.touchTap).toEqual(tapped.touchTap)
    expect(ended.state.mouseSuppression).toBe(tapped.mouseSuppression)
  })

  it('clears a tap candidate and pointer state on blur while keeping mouse suppression', (): void => {
    const tapped = tappedState(0, 1000)
    const pressing = transitionGesture(tapped, pointerDown(0, 'touch')).state

    const blurred = transitionGesture(pressing, { type: 'blur' })

    expect(blurred.actions).toEqual([{ type: 'endPress' }])
    expect(blurred.state).toEqual({
      mouseSuppression: tapped.mouseSuppression,
      pointer: { kind: 'idle' },
      touchTap: { kind: 'idle' },
    })
  })
})

describe('gesture machine touch taps and double taps', (): void => {
  it('records a touch tap candidate and suppresses synthetic clicks on the tap', (): void => {
    const result = transitionGesture(pressingState(4, 'touch'), {
      cancelled: false,
      now: 1000,
      pointerId: 1,
      releasedCell: 4,
      type: 'pointerEnd',
    })

    expect(result.actions).toEqual([{ type: 'endPress' }])
    expect(result.state).toEqual({
      mouseSuppression: {
        cells: [4],
        until: 1000 + TOUCH_CLICK_SUPPRESSION_MS,
      },
      pointer: { kind: 'idle' },
      touchTap: { at: 1000, cell: 4, kind: 'candidate' },
    })
  })

  it('fires a double press when the same cell is tapped again within the window', (): void => {
    const tapped = tappedState(4, 1000)
    const pressing = transitionGesture(tapped, pointerDown(4, 'touch')).state

    const ended = transitionGesture(pressing, {
      cancelled: false,
      now: 1000 + DOUBLE_TAP_WINDOW_MS,
      pointerId: 1,
      releasedCell: 4,
      type: 'pointerEnd',
    })

    expect(ended.actions).toEqual([{ cell: 4, type: 'doublePressCell' }, { type: 'endPress' }])
    expect(ended.state.touchTap).toEqual({ kind: 'idle' })
    expect(ended.state.pointer).toEqual({ kind: 'idle' })
  })

  it('does not fire a double press after the window expires or for a different cell', (): void => {
    const expiredPress = transitionGesture(
      transitionGesture(tappedState(4, 1000), pointerDown(4, 'touch')).state,
      {
        cancelled: false,
        now: 1000 + DOUBLE_TAP_WINDOW_MS + 1,
        pointerId: 1,
        releasedCell: 4,
        type: 'pointerEnd',
      },
    )
    expect(expiredPress.actions).toEqual([{ type: 'endPress' }])
    expect(expiredPress.state.touchTap).toEqual({
      at: 1000 + DOUBLE_TAP_WINDOW_MS + 1,
      cell: 4,
      kind: 'candidate',
    })

    const otherCellPress = transitionGesture(
      transitionGesture(tappedState(4, 1000), pointerDown(5, 'touch')).state,
      {
        cancelled: false,
        now: 1100,
        pointerId: 1,
        releasedCell: 5,
        type: 'pointerEnd',
      },
    )
    expect(otherCellPress.actions).toEqual([{ type: 'endPress' }])
    expect(otherCellPress.state.touchTap).toEqual({
      at: 1100,
      cell: 5,
      kind: 'candidate',
    })
  })

  it('clears a pending tap when a touch slides or releases over another cell', (): void => {
    const tapped = tappedState(0, 1000)
    const pressing = transitionGesture(tapped, pointerDown(0, 'touch')).state
    const sliding = transitionGesture(pressing, {
      cells: [1],
      point: { x: 20, y: 20 },
      pointerId: 1,
      type: 'pointerMove',
    }).state

    const slidEnd = transitionGesture(sliding, {
      cancelled: false,
      now: 1200,
      pointerId: 1,
      releasedCell: 1,
      type: 'pointerEnd',
    })
    expect(slidEnd.actions).toEqual([{ type: 'endPress' }])
    expect(slidEnd.state.touchTap).toEqual({ kind: 'idle' })
    expect(slidEnd.state.mouseSuppression).toEqual({
      cells: [0, 1],
      until: 1200 + TOUCH_CLICK_SUPPRESSION_MS,
    })

    const releasedElsewhere = transitionGesture(
      transitionGesture(tappedState(0, 1000), pointerDown(0, 'touch')).state,
      {
        cancelled: false,
        now: 1300,
        pointerId: 1,
        releasedCell: 1,
        type: 'pointerEnd',
      },
    )
    expect(releasedElsewhere.actions).toEqual([{ type: 'endPress' }])
    expect(releasedElsewhere.state.touchTap).toEqual({ kind: 'idle' })
    expect(releasedElsewhere.state.mouseSuppression).toEqual({
      cells: [0, 1],
      until: 1300 + TOUCH_CLICK_SUPPRESSION_MS,
    })
  })

  it('clears a pending tap on cancellation but still suppresses the touched cells', (): void => {
    const touched = transitionGesture(
      transitionGesture(tappedState(0, 1000), pointerDown(0, 'touch')).state,
      {
        cancelled: true,
        now: 1400,
        pointerId: 1,
        releasedCell: 1,
        type: 'pointerEnd',
      },
    )
    expect(touched.actions).toEqual([{ type: 'endPress' }])
    expect(touched.state.touchTap).toEqual({ kind: 'idle' })
    expect(touched.state.pointer).toEqual({ kind: 'idle' })
    expect(touched.state.mouseSuppression).toEqual({
      cells: [0, 1],
      until: 1400 + TOUCH_CLICK_SUPPRESSION_MS,
    })

    const mouse = transitionGesture(
      transitionGesture(tappedState(0, 1000), pointerDown(1, 'mouse')).state,
      {
        cancelled: true,
        now: 1500,
        pointerId: 1,
        releasedCell: undefined,
        type: 'pointerEnd',
      },
    )
    expect(mouse.actions).toEqual([{ type: 'endPress' }])
    expect(mouse.state.touchTap).toEqual({ kind: 'idle' })
  })

  it('handles a touch released outside every cell without double tapping', (): void => {
    const result = transitionGesture(
      transitionGesture(tappedState(0, 1000), pointerDown(0, 'touch')).state,
      {
        cancelled: false,
        now: 1200,
        pointerId: 1,
        releasedCell: undefined,
        type: 'pointerEnd',
      },
    )

    expect(result.actions).toEqual([{ type: 'endPress' }])
    expect(result.state.touchTap).toEqual({ kind: 'idle' })
    expect(result.state.mouseSuppression).toEqual({
      cells: [0],
      until: 1200 + TOUCH_CLICK_SUPPRESSION_MS,
    })
  })
})

describe('gesture machine click and double click events', (): void => {
  it('presses cells only for detail-0 activation outside suppression', (): void => {
    const initial = createGestureState()

    expect(
      transitionGesture(initial, {
        cell: 1,
        cellState: 'unmarked',
        detail: 1,
        now: 1000,
        type: 'click',
      }),
    ).toEqual({ actions: [], state: initial })
    expect(
      transitionGesture(initial, {
        cell: undefined,
        cellState: undefined,
        detail: 0,
        now: 1000,
        type: 'click',
      }),
    ).toEqual({ actions: [], state: initial })

    const activated = transitionGesture(initial, {
      cell: 1,
      cellState: 'unmarked',
      detail: 0,
      now: 1000,
      type: 'click',
    })
    expect(activated.actions).toEqual([{ cell: 1, markMode: 'mark', type: 'pressCell' }])
    expect(activated.state).toBe(initial)
  })

  it('chooses clear mode for activated X cells and ignores activated cats', (): void => {
    const initial = createGestureState()

    const cleared = transitionGesture(initial, {
      cell: 1,
      cellState: 'excluded',
      detail: 0,
      now: 1000,
      type: 'click',
    })
    expect(cleared.actions).toEqual([{ cell: 1, markMode: 'clear', type: 'pressCell' }])

    const catPressed = transitionGesture(initial, {
      cell: 1,
      cellState: 'occupied',
      detail: 0,
      now: 1000,
      type: 'click',
    })
    expect(catPressed).toEqual({ actions: [], state: initial })
  })

  it('suppresses clicks on touched cells until the suppression window ends', (): void => {
    const tapped = tappedState(0, 1000)
    const until = 1000 + TOUCH_CLICK_SUPPRESSION_MS

    const suppressed = transitionGesture(tapped, {
      cell: 0,
      cellState: 'unmarked',
      detail: 0,
      now: until - 1,
      type: 'click',
    })
    expect(suppressed.actions).toEqual([])
    expect(suppressed.state).toBe(tapped)

    const otherCell = transitionGesture(tapped, {
      cell: 1,
      cellState: 'unmarked',
      detail: 0,
      now: until - 1,
      type: 'click',
    })
    expect(otherCell.actions).toEqual([{ cell: 1, markMode: 'mark', type: 'pressCell' }])

    const expired = transitionGesture(tapped, {
      cell: 0,
      cellState: 'unmarked',
      detail: 0,
      now: until,
      type: 'click',
    })
    expect(expired.actions).toEqual([{ cell: 0, markMode: 'mark', type: 'pressCell' }])
  })

  it('suppresses double clicks on touched cells and activates others', (): void => {
    const tapped = tappedState(0, 1000)

    const suppressed = transitionGesture(tapped, {
      cell: 0,
      now: 1100,
      type: 'doubleClick',
    })
    expect(suppressed.actions).toEqual([])
    expect(suppressed.state).toBe(tapped)

    const activated = transitionGesture(tapped, {
      cell: 1,
      now: 1100,
      type: 'doubleClick',
    })
    expect(activated.actions).toEqual([{ cell: 1, type: 'doublePressCell' }])

    const outside = transitionGesture(tapped, {
      cell: undefined,
      now: 1100,
      type: 'doubleClick',
    })
    expect(outside.actions).toEqual([])
  })
})
