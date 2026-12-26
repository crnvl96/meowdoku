import { useRef } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactElement } from 'react'

import type { CellState } from '../../../game/cell'

import styles from './Cell.module.css'

const REGION_COLOR_COUNT = 12
const DOUBLE_TAP_WINDOW_MS = 350
const TOUCH_CLICK_SUPPRESSION_MS = 600

const stateAriaLabels: Record<CellState, string> = {
  excluded: 'Excluded cell',
  occupied: 'Cell with a cat',
  unmarked: 'Unmarked cell',
}

export type RegionEdges = {
  readonly bottom: boolean
  readonly left: boolean
  readonly right: boolean
  readonly top: boolean
}

export type CellProps = {
  readonly state: CellState
  readonly label: string
  readonly region: number
  readonly regionEdges: RegionEdges
  readonly invalid: boolean
  readonly onDoublePress: () => void
  readonly onPress: () => void
}

function Mark({ state }: { readonly state: CellState }): ReactElement | null {
  if (state === 'occupied') {
    return <span aria-hidden="true" className={styles['circle']} />
  }
  if (state === 'excluded') {
    return (
      <span aria-hidden="true" className={styles['cross']}>
        X
      </span>
    )
  }
  return null
}

function isCatShortcut(event: KeyboardEvent<HTMLButtonElement>): boolean {
  return event.shiftKey && (event.key === 'Enter' || event.key === ' ')
}

export function Cell({
  invalid,
  label,
  onDoublePress,
  onPress,
  region,
  regionEdges,
  state,
}: CellProps): ReactElement {
  const lastTouchPressAt = useRef<number | undefined>(undefined)
  const suppressMouseEventsUntil = useRef(0)
  const baseAriaLabel = `${label}: ${stateAriaLabels[state].toLowerCase()}`
  const ariaLabel = invalid ? `${baseAriaLabel}, breaks a rule` : baseAriaLabel
  const style = {
    '--cell-region-color': `var(--color-region-${String(region % REGION_COLOR_COUNT)})`,
  } as CSSProperties

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (!isCatShortcut(event)) {
      return
    }
    event.preventDefault()
    onDoublePress()
  }

  const handlePointerUp = (event: PointerEvent<HTMLButtonElement>): void => {
    if (event.pointerType !== 'touch' || !event.isPrimary) {
      return
    }
    const now = Date.now()
    suppressMouseEventsUntil.current = now + TOUCH_CLICK_SUPPRESSION_MS
    const lastPress = lastTouchPressAt.current
    if (lastPress !== undefined && now - lastPress <= DOUBLE_TAP_WINDOW_MS) {
      lastTouchPressAt.current = undefined
      onDoublePress()
      return
    }
    lastTouchPressAt.current = now
    onPress()
  }

  const handleClick = (): void => {
    if (Date.now() < suppressMouseEventsUntil.current) {
      return
    }
    onPress()
  }

  const handleDoubleClick = (): void => {
    if (Date.now() < suppressMouseEventsUntil.current) {
      return
    }
    onDoublePress()
  }

  return (
    <button
      aria-keyshortcuts="Shift+Enter Shift+Space"
      aria-label={ariaLabel}
      className={styles['cell']}
      data-invalid={String(invalid)}
      data-region={String(region)}
      data-region-bottom={String(regionEdges.bottom)}
      data-region-left={String(regionEdges.left)}
      data-region-right={String(regionEdges.right)}
      data-region-top={String(regionEdges.top)}
      data-state={state}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onKeyDown={handleKeyDown}
      onPointerUp={handlePointerUp}
      style={style}
      type="button"
    >
      <Mark state={state} />
    </button>
  )
}
