import { useCallback, useEffect, useRef } from 'react'
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'

import type { Cell, CellState, MarkMode } from '../../../game/cell'
import type { GestureEvent, GestureState, PointerPoint } from './gestureMachine'
import { createGestureState, getPressedGesture, transitionGesture } from './gestureMachine'

const CELL_SELECTOR = '[data-cell-index]'

export type BoardGestureHandlers = {
  readonly onClick: (event: ReactMouseEvent<HTMLDivElement>) => void
  readonly onDoubleClick: (event: ReactMouseEvent<HTMLDivElement>) => void
  readonly onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void
}

function canHitTestPoints(): boolean {
  return typeof document.elementFromPoint === 'function'
}

function isElement(target: EventTarget | null): target is Element {
  return target !== null && 'closest' in target && typeof target.closest === 'function'
}

function getCellIndex(target: EventTarget | null, board: HTMLDivElement): number | undefined {
  if (!isElement(target)) {
    return undefined
  }
  const cell = target.closest<HTMLElement>(CELL_SELECTOR)
  if (cell === null || !board.contains(cell)) {
    return undefined
  }
  return Number(cell.getAttribute('data-cell-index'))
}

function getCellIndexAtPoint(
  board: HTMLDivElement,
  point: PointerPoint,
  fallbackTarget: EventTarget | null,
): number | undefined {
  if (canHitTestPoints()) {
    const element = document.elementFromPoint(point.x, point.y)
    if (element !== null) {
      return getCellIndex(element, board)
    }
  }
  return getCellIndex(fallbackTarget, board)
}

function sampleCellIndices(
  board: HTMLDivElement,
  from: PointerPoint,
  to: PointerPoint,
  step: number,
): ReadonlyArray<number> {
  const deltaX = to.x - from.x
  const deltaY = to.y - from.y
  const distance = Math.hypot(deltaX, deltaY)
  if (distance === 0) {
    return []
  }
  const sampleCount = Math.max(1, Math.ceil(distance / step))
  const indices: Array<number> = []
  for (let sample = 1; sample <= sampleCount; sample += 1) {
    const ratio = sample / sampleCount
    const element = document.elementFromPoint(from.x + deltaX * ratio, from.y + deltaY * ratio)
    const index = element === null ? undefined : getCellIndex(element, board)
    if (index !== undefined) {
      indices.push(index)
    }
  }
  return indices
}

function collectMovedCells(
  board: HTMLDivElement,
  lastPoint: PointerPoint,
  event: PointerEvent,
  size: number,
): ReadonlyArray<number> {
  const points: Array<PointerPoint> = []
  if (typeof event.getCoalescedEvents === 'function') {
    for (const coalescedEvent of event.getCoalescedEvents()) {
      points.push({ x: coalescedEvent.clientX, y: coalescedEvent.clientY })
    }
  }
  const finalPoint = { x: event.clientX, y: event.clientY }
  points.push(finalPoint)

  const rect = board.getBoundingClientRect()
  const canSample = canHitTestPoints() && rect.width > 0 && rect.height > 0
  const step = canSample ? Math.max(1, Math.min(rect.width, rect.height) / (size * 4)) : undefined
  const indices: Array<number> = []
  let startPoint = lastPoint
  for (const point of points) {
    if (step !== undefined) {
      indices.push(...sampleCellIndices(board, startPoint, point, step))
    }
    startPoint = point
  }
  const finalIndex = getCellIndexAtPoint(board, finalPoint, event.target)
  if (finalIndex !== undefined) {
    indices.push(finalIndex)
  }
  return indices
}

function getCellState(
  cells: ReadonlyArray<Cell>,
  index: number | undefined,
): CellState | undefined {
  if (index === undefined) {
    return undefined
  }
  return cells[index]?.state
}

export function useBoardGestures(
  size: number,
  cells: ReadonlyArray<Cell>,
  onCellPress: (index: number, markMode: MarkMode) => void,
  onCellDoublePress: (index: number) => void,
  onPressStart: () => void,
  onPressEnd: () => void,
  onCellTouch?: (index: number) => void,
): BoardGestureHandlers {
  const gestureState = useRef<GestureState>(createGestureState())
  const gestureBoard = useRef<HTMLDivElement | undefined>(undefined)

  const dispatch = useCallback(
    (event: GestureEvent): void => {
      const transition = transitionGesture(gestureState.current, event)
      gestureState.current = transition.state
      for (const action of transition.actions) {
        switch (action.type) {
          case 'beginPress':
            onPressStart()
            break
          case 'endPress':
            onPressEnd()
            break
          case 'pressCell':
            onCellPress(action.cell, action.markMode)
            onCellTouch?.(action.cell)
            break
          case 'doublePressCell':
            onCellDoublePress(action.cell)
            break
        }
      }
    },
    [onCellDoublePress, onCellPress, onCellTouch, onPressEnd, onPressStart],
  )

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent): void => {
      const gesture = getPressedGesture(gestureState.current, event.pointerId)
      if (gesture === undefined) {
        return
      }
      event.preventDefault()
      const board = gestureBoard.current
      if (board === undefined) {
        return
      }
      dispatch({
        cells: collectMovedCells(board, gesture.lastPoint, event, size),
        point: { x: event.clientX, y: event.clientY },
        pointerId: event.pointerId,
        type: 'pointerMove',
      })
    }

    const handlePointerEnd = (event: PointerEvent, cancelled: boolean): void => {
      const gesture = getPressedGesture(gestureState.current, event.pointerId)
      if (gesture === undefined) {
        return
      }
      const board = gestureBoard.current
      const releasedCell =
        gesture.pointerType === 'touch' && board !== undefined
          ? getCellIndexAtPoint(board, { x: event.clientX, y: event.clientY }, event.target)
          : undefined
      dispatch({
        cancelled,
        now: Date.now(),
        pointerId: event.pointerId,
        releasedCell,
        type: 'pointerEnd',
      })
    }

    const handlePointerUp = (event: PointerEvent): void => {
      handlePointerEnd(event, false)
    }
    const handlePointerCancel = (event: PointerEvent): void => {
      handlePointerEnd(event, true)
    }
    const handleBlur = (): void => {
      dispatch({ type: 'blur' })
    }
    window.addEventListener('blur', handleBlur)
    window.addEventListener('pointercancel', handlePointerCancel)
    window.addEventListener('pointermove', handlePointerMove, { passive: false })
    window.addEventListener('pointerup', handlePointerUp)
    return () => {
      window.removeEventListener('blur', handleBlur)
      window.removeEventListener('pointercancel', handlePointerCancel)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
    }
  }, [dispatch, size])

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    gestureBoard.current = event.currentTarget
    const cell = getCellIndex(event.target, event.currentTarget)
    dispatch({
      button: event.button,
      cell,
      cellState: getCellState(cells, cell),
      isPrimary: event.isPrimary,
      point: { x: event.clientX, y: event.clientY },
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      type: 'pointerDown',
    })
  }

  const handleClick = (event: ReactMouseEvent<HTMLDivElement>): void => {
    // Pointer presses are handled on pointerdown; detail 0 identifies keyboard or programmatic activation.
    const cell = getCellIndex(event.target, event.currentTarget)
    dispatch({
      cell,
      cellState: getCellState(cells, cell),
      detail: event.detail,
      now: Date.now(),
      type: 'click',
    })
  }

  const handleDoubleClick = (event: ReactMouseEvent<HTMLDivElement>): void => {
    dispatch({
      cell: getCellIndex(event.target, event.currentTarget),
      now: Date.now(),
      type: 'doubleClick',
    })
  }

  return {
    onClick: handleClick,
    onDoubleClick: handleDoubleClick,
    onPointerDown: handlePointerDown,
  }
}
