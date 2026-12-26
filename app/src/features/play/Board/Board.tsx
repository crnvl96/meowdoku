import { useEffect, useRef } from 'react'
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
} from 'react'

import type { BoardSnapshot } from '../../../game/factory'
import type { RegionEdges } from '../Cell/Cell'
import { Cell } from '../Cell/Cell'

import styles from './Board.module.css'

const DOUBLE_TAP_WINDOW_MS = 500
const TOUCH_CLICK_SUPPRESSION_MS = 600
const CELL_SELECTOR = '[data-cell-index]'

type PointerPoint = {
  readonly x: number
  readonly y: number
}

type CellGesture = {
  readonly board: HTMLDivElement
  readonly pointerId: number
  readonly pointerType: string
  readonly startCell: number
  readonly visitedCells: Set<number>
  lastPoint: PointerPoint
  slid: boolean
}

type LastTouchTap = {
  readonly at: number
  readonly cell: number
}

type MouseSuppression = {
  readonly cells: ReadonlyArray<number>
  readonly until: number
}

export type BoardProps = {
  readonly board: BoardSnapshot
  readonly invalidCells: ReadonlySet<number>
  readonly onCellDoublePress: (index: number) => void
  readonly onCellPress: (index: number) => void
  readonly regions: ReadonlyArray<number>
}

function getRegionEdges(regions: ReadonlyArray<number>, size: number, index: number): RegionEdges {
  const region = regions[index] as number
  const row = Math.floor(index / size)
  const column = index % size
  return {
    bottom: row === size - 1 || regions[index + size] !== region,
    left: column === 0 || regions[index - 1] !== region,
    right: column === size - 1 || regions[index + 1] !== region,
    top: row === 0 || regions[index - size] !== region,
  }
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
  if (typeof document.elementFromPoint === 'function') {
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
  gesture: CellGesture,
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
  const canSample =
    typeof document.elementFromPoint === 'function' && rect.width > 0 && rect.height > 0
  const step = canSample ? Math.max(1, Math.min(rect.width, rect.height) / (size * 4)) : undefined
  const indices: Array<number> = []
  let startPoint = gesture.lastPoint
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

export function Board({
  board,
  invalidCells,
  onCellDoublePress,
  onCellPress,
  regions,
}: BoardProps): ReactElement {
  const activeGesture = useRef<CellGesture | undefined>(undefined)
  const lastTouchTap = useRef<LastTouchTap | undefined>(undefined)
  const mouseSuppression = useRef<MouseSuppression | undefined>(undefined)
  const { size } = board

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent): void => {
      const gesture = activeGesture.current
      if (gesture === undefined || event.pointerId !== gesture.pointerId) {
        return
      }
      event.preventDefault()
      const newlyVisitedCells: Array<number> = []
      for (const index of collectMovedCells(gesture.board, gesture, event, size)) {
        if (gesture.visitedCells.has(index)) {
          continue
        }
        gesture.visitedCells.add(index)
        newlyVisitedCells.push(index)
        if (index !== gesture.startCell) {
          gesture.slid = true
          lastTouchTap.current = undefined
        }
      }
      gesture.lastPoint = { x: event.clientX, y: event.clientY }
      for (const index of newlyVisitedCells) {
        onCellPress(index)
      }
    }

    const handlePointerEnd = (event: PointerEvent, cancelled: boolean): void => {
      const gesture = activeGesture.current
      if (gesture === undefined || event.pointerId !== gesture.pointerId) {
        return
      }
      activeGesture.current = undefined
      const now = Date.now()
      const releasedCell =
        gesture.pointerType === 'touch'
          ? getCellIndexAtPoint(gesture.board, { x: event.clientX, y: event.clientY }, event.target)
          : undefined
      if (gesture.pointerType === 'touch') {
        const suppressedCells = [gesture.startCell]
        if (releasedCell !== undefined && releasedCell !== gesture.startCell) {
          suppressedCells.push(releasedCell)
        }
        mouseSuppression.current = {
          cells: suppressedCells,
          until: now + TOUCH_CLICK_SUPPRESSION_MS,
        }
      }
      if (cancelled) {
        lastTouchTap.current = undefined
        return
      }
      if (gesture.pointerType !== 'touch') {
        return
      }
      if (gesture.slid || releasedCell !== gesture.startCell) {
        lastTouchTap.current = undefined
        return
      }
      const previousTap = lastTouchTap.current
      if (
        previousTap !== undefined &&
        previousTap.cell === gesture.startCell &&
        now - previousTap.at <= DOUBLE_TAP_WINDOW_MS
      ) {
        lastTouchTap.current = undefined
        onCellDoublePress(gesture.startCell)
        return
      }
      lastTouchTap.current = { at: now, cell: gesture.startCell }
    }

    const handlePointerUp = (event: PointerEvent): void => {
      handlePointerEnd(event, false)
    }
    const handlePointerCancel = (event: PointerEvent): void => {
      handlePointerEnd(event, true)
    }
    const handleBlur = (): void => {
      activeGesture.current = undefined
      lastTouchTap.current = undefined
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
  }, [onCellDoublePress, onCellPress, size])

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!event.isPrimary || event.button !== 0) {
      return
    }
    const boardElement = event.currentTarget
    const index = getCellIndex(event.target, boardElement)
    if (index === undefined) {
      return
    }
    activeGesture.current = {
      board: boardElement,
      lastPoint: { x: event.clientX, y: event.clientY },
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      slid: false,
      startCell: index,
      visitedCells: new Set([index]),
    }
    onCellPress(index)
  }

  const isMouseSuppressed = (index: number): boolean => {
    const suppression = mouseSuppression.current
    return (
      suppression !== undefined &&
      Date.now() < suppression.until &&
      suppression.cells.includes(index)
    )
  }

  const handleClick = (event: ReactMouseEvent<HTMLDivElement>): void => {
    if (event.detail !== 0) {
      return
    }
    const index = getCellIndex(event.target, event.currentTarget)
    if (index !== undefined && !isMouseSuppressed(index)) {
      onCellPress(index)
    }
  }

  const handleDoubleClick = (event: ReactMouseEvent<HTMLDivElement>): void => {
    const index = getCellIndex(event.target, event.currentTarget)
    if (index !== undefined && !isMouseSuppressed(index)) {
      onCellDoublePress(index)
    }
  }

  return (
    <div
      aria-label="Meowdoku board"
      className={styles['board']}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onPointerDown={handlePointerDown}
      role="group"
      style={{ gridTemplateColumns: `repeat(${String(board.size)}, minmax(0, 1fr))` }}
    >
      {board.cells.map((cell, index) => {
        const row = Math.floor(index / board.size) + 1
        const column = (index % board.size) + 1
        const label = `Row ${String(row)}, column ${String(column)}`
        return (
          <Cell
            index={index}
            invalid={invalidCells.has(index)}
            key={label}
            label={label}
            onDoublePress={() => {
              onCellDoublePress(index)
            }}
            region={regions[index] as number}
            regionEdges={getRegionEdges(regions, board.size, index)}
            state={cell.state}
          />
        )
      })}
    </div>
  )
}
