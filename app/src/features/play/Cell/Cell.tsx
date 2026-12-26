import type { CSSProperties, KeyboardEvent, ReactElement } from 'react'

import type { CellState } from '../../../game/cell'
import { CatFace } from '../CatFace'

import styles from './Cell.module.css'

// Matches the --color-region-0..8 tokens in styles/tokens.css.
export const REGION_COLOR_COUNT = 9

export function getRegionColor(region: number): string {
  return `var(--color-region-${String(region % REGION_COLOR_COUNT)})`
}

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
  readonly col: number
  readonly index: number
  readonly invalid: boolean
  readonly label: string
  readonly onDoublePress: () => void
  readonly region: number
  readonly regionEdges: RegionEdges
  readonly row: number
  readonly state: CellState
  readonly touchToken?: number | undefined
}

function Mark({ state }: { readonly state: CellState }): ReactElement | null {
  if (state === 'occupied') {
    return <CatFace className={styles['cat']} />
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
  col,
  index,
  invalid,
  label,
  onDoublePress,
  region,
  regionEdges,
  row,
  state,
  touchToken,
}: CellProps): ReactElement {
  const baseAriaLabel = `${label}: ${stateAriaLabels[state].toLowerCase()}`
  const ariaLabel = invalid ? `${baseAriaLabel}, breaks a rule` : baseAriaLabel
  const style = {
    '--cell-col': String(col),
    '--cell-region-color': getRegionColor(region),
    '--cell-row': String(row),
  } as CSSProperties

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (!isCatShortcut(event)) {
      return
    }
    event.preventDefault()
    onDoublePress()
  }

  return (
    <button
      aria-keyshortcuts="Shift+Enter Shift+Space"
      aria-label={ariaLabel}
      className={styles['cell']}
      data-cell-index={String(index)}
      data-invalid={String(invalid)}
      data-region-bottom={String(regionEdges.bottom)}
      data-region-left={String(regionEdges.left)}
      data-region-right={String(regionEdges.right)}
      data-region-top={String(regionEdges.top)}
      data-state={state}
      onKeyDown={handleKeyDown}
      style={style}
      type="button"
    >
      <Mark state={state} />
      {touchToken === undefined ? null : (
        <span
          aria-hidden="true"
          className={styles['touchPulse']}
          data-touch-pulse="true"
          key={touchToken}
        />
      )}
    </button>
  )
}
