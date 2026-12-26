import type { CSSProperties, KeyboardEvent, ReactElement } from 'react'

import type { CellState } from '../../../game/cell'

import styles from './Cell.module.css'

// Matches the --color-region-0..11 tokens in styles/tokens.css.
export const REGION_COLOR_COUNT = 12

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
  readonly index: number
  readonly invalid: boolean
  readonly label: string
  readonly onDoublePress: () => void
  readonly region: number
  readonly regionEdges: RegionEdges
  readonly state: CellState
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
  index,
  invalid,
  label,
  onDoublePress,
  region,
  regionEdges,
  state,
}: CellProps): ReactElement {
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
      onKeyDown={handleKeyDown}
      style={style}
      type="button"
    >
      <Mark state={state} />
    </button>
  )
}
