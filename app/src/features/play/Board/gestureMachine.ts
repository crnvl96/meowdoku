import type { CellState, MarkMode } from '../../../game/cell'

export const DOUBLE_TAP_WINDOW_MS = 500
export const TOUCH_CLICK_SUPPRESSION_MS = 600

export type PointerPoint = {
  readonly x: number
  readonly y: number
}

export type PressingGesture = {
  readonly lastPoint: PointerPoint
  readonly markMode: MarkMode | undefined
  readonly pointerId: number
  readonly pointerType: string
  readonly slid: boolean
  readonly startCell: number
  readonly visitedCells: ReadonlySet<number>
}

export type GesturePointerState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'pressing'; readonly gesture: PressingGesture }

export type TouchTapState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'candidate'; readonly at: number; readonly cell: number }

export type MouseSuppression = {
  readonly cells: ReadonlyArray<number>
  readonly until: number
}

export type GestureState = {
  readonly mouseSuppression: MouseSuppression | undefined
  readonly pointer: GesturePointerState
  readonly touchTap: TouchTapState
}

export type GestureEvent =
  | {
      readonly button: number
      readonly cell: number | undefined
      readonly cellState: CellState | undefined
      readonly isPrimary: boolean
      readonly point: PointerPoint
      readonly pointerId: number
      readonly pointerType: string
      readonly type: 'pointerDown'
    }
  | {
      readonly cells: ReadonlyArray<number>
      readonly point: PointerPoint
      readonly pointerId: number
      readonly type: 'pointerMove'
    }
  | {
      readonly cancelled: boolean
      readonly now: number
      readonly pointerId: number
      readonly releasedCell: number | undefined
      readonly type: 'pointerEnd'
    }
  | { readonly type: 'blur' }
  | {
      readonly cell: number | undefined
      readonly cellState: CellState | undefined
      readonly detail: number
      readonly now: number
      readonly type: 'click'
    }
  | { readonly cell: number | undefined; readonly now: number; readonly type: 'doubleClick' }

export type GestureAction =
  | { readonly type: 'beginPress' }
  | { readonly cell: number; readonly markMode: MarkMode; readonly type: 'pressCell' }
  | { readonly cell: number; readonly type: 'doublePressCell' }
  | { readonly type: 'endPress' }

export type GestureTransition = {
  readonly actions: ReadonlyArray<GestureAction>
  readonly state: GestureState
}

const NO_ACTIONS: ReadonlyArray<GestureAction> = []

export function createGestureState(): GestureState {
  return {
    mouseSuppression: undefined,
    pointer: { kind: 'idle' },
    touchTap: { kind: 'idle' },
  }
}

export function getPressedGesture(
  state: GestureState,
  pointerId: number,
): PressingGesture | undefined {
  if (state.pointer.kind !== 'pressing' || state.pointer.gesture.pointerId !== pointerId) {
    return undefined
  }
  return state.pointer.gesture
}

function unchanged(state: GestureState): GestureTransition {
  return { actions: NO_ACTIONS, state }
}

function isSuppressed(state: GestureState, cell: number, now: number): boolean {
  const suppression = state.mouseSuppression
  return suppression !== undefined && now < suppression.until && suppression.cells.includes(cell)
}

function getMarkMode(state: CellState | undefined): MarkMode | undefined {
  if (state === 'unmarked') {
    return 'mark'
  }
  if (state === 'excluded') {
    return 'clear'
  }
  return undefined
}

export function transitionGesture(state: GestureState, event: GestureEvent): GestureTransition {
  switch (event.type) {
    case 'pointerDown': {
      if (!event.isPrimary || event.button !== 0 || event.cell === undefined) {
        return unchanged(state)
      }
      const markMode = getMarkMode(event.cellState)
      const gesture: PressingGesture = {
        lastPoint: event.point,
        markMode,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        slid: false,
        startCell: event.cell,
        visitedCells: new Set([event.cell]),
      }
      const pressActions: Array<GestureAction> = [{ type: 'beginPress' }]
      if (markMode !== undefined) {
        pressActions.push({ cell: event.cell, markMode, type: 'pressCell' })
      }
      return {
        actions: pressActions,
        state: {
          ...state,
          pointer: { gesture, kind: 'pressing' },
        },
      }
    }
    case 'pointerMove': {
      const gesture = getPressedGesture(state, event.pointerId)
      if (gesture === undefined) {
        return unchanged(state)
      }
      const visitedCells = new Set(gesture.visitedCells)
      const newlyVisited: Array<number> = []
      let slid = gesture.slid
      let touchTap = state.touchTap
      for (const cell of event.cells) {
        if (visitedCells.has(cell)) {
          continue
        }
        visitedCells.add(cell)
        newlyVisited.push(cell)
        if (cell !== gesture.startCell) {
          slid = true
          touchTap = { kind: 'idle' }
        }
      }
      const { markMode } = gesture
      return {
        actions:
          markMode === undefined
            ? NO_ACTIONS
            : newlyVisited.map((cell): GestureAction => ({ cell, markMode, type: 'pressCell' })),
        state: {
          ...state,
          pointer: {
            gesture: {
              ...gesture,
              lastPoint: event.point,
              slid,
              visitedCells,
            },
            kind: 'pressing',
          },
          touchTap,
        },
      }
    }
    case 'pointerEnd': {
      const gesture = getPressedGesture(state, event.pointerId)
      if (gesture === undefined) {
        return unchanged(state)
      }
      let mouseSuppression = state.mouseSuppression
      if (gesture.pointerType === 'touch') {
        const cells = [gesture.startCell]
        if (event.releasedCell !== undefined && event.releasedCell !== gesture.startCell) {
          cells.push(event.releasedCell)
        }
        mouseSuppression = {
          cells,
          until: event.now + TOUCH_CLICK_SUPPRESSION_MS,
        }
      }
      if (event.cancelled) {
        return {
          actions: [{ type: 'endPress' }],
          state: {
            ...state,
            mouseSuppression,
            pointer: { kind: 'idle' },
            touchTap: { kind: 'idle' },
          },
        }
      }
      if (gesture.pointerType !== 'touch') {
        return {
          actions: [{ type: 'endPress' }],
          state: {
            ...state,
            mouseSuppression,
            pointer: { kind: 'idle' },
          },
        }
      }
      if (gesture.slid || event.releasedCell !== gesture.startCell) {
        return {
          actions: [{ type: 'endPress' }],
          state: {
            ...state,
            mouseSuppression,
            pointer: { kind: 'idle' },
            touchTap: { kind: 'idle' },
          },
        }
      }
      const previousTap = state.touchTap
      if (
        previousTap.kind === 'candidate' &&
        previousTap.cell === gesture.startCell &&
        event.now - previousTap.at <= DOUBLE_TAP_WINDOW_MS
      ) {
        return {
          actions: [{ cell: gesture.startCell, type: 'doublePressCell' }, { type: 'endPress' }],
          state: {
            ...state,
            mouseSuppression,
            pointer: { kind: 'idle' },
            touchTap: { kind: 'idle' },
          },
        }
      }
      return {
        actions: [{ type: 'endPress' }],
        state: {
          ...state,
          mouseSuppression,
          pointer: { kind: 'idle' },
          touchTap: { at: event.now, cell: gesture.startCell, kind: 'candidate' },
        },
      }
    }
    case 'blur': {
      const idleState: GestureState = {
        ...state,
        pointer: { kind: 'idle' },
        touchTap: { kind: 'idle' },
      }
      if (state.pointer.kind !== 'pressing') {
        return {
          actions: NO_ACTIONS,
          state: idleState,
        }
      }
      return {
        actions: [{ type: 'endPress' }],
        state: idleState,
      }
    }
    case 'click': {
      if (
        event.detail !== 0 ||
        event.cell === undefined ||
        isSuppressed(state, event.cell, event.now)
      ) {
        return unchanged(state)
      }
      const markMode = getMarkMode(event.cellState)
      if (markMode === undefined) {
        return unchanged(state)
      }
      return {
        actions: [{ cell: event.cell, markMode, type: 'pressCell' }],
        state,
      }
    }
    case 'doubleClick': {
      if (event.cell === undefined || isSuppressed(state, event.cell, event.now)) {
        return unchanged(state)
      }
      return {
        actions: [{ cell: event.cell, type: 'doublePressCell' }],
        state,
      }
    }
  }
}
