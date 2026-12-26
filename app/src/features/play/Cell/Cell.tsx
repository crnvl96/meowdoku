import type { CSSProperties, ReactElement } from 'react'

import type { CellState } from '../../../game/cell'

import styles from './Cell.module.css'

const REGION_COLOR_COUNT = 12

const stateAriaLabels: Record<CellState, string> = {
  excluded: 'Excluded cell',
  occupied: 'Cell with a cat',
  unmarked: 'Unmarked cell',
}

export type CellProps = {
  readonly state: CellState
  readonly label: string
  readonly region: number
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

export function Cell({
  invalid,
  label,
  onDoublePress,
  onPress,
  region,
  state,
}: CellProps): ReactElement {
  const baseAriaLabel = `${label}: ${stateAriaLabels[state].toLowerCase()}`
  const ariaLabel = invalid ? `${baseAriaLabel}, breaks a rule` : baseAriaLabel
  const style = {
    '--cell-region-color': `var(--color-region-${String(region % REGION_COLOR_COUNT)})`,
  } as CSSProperties

  return (
    <button
      aria-label={ariaLabel}
      className={styles['cell']}
      data-invalid={String(invalid)}
      data-region={String(region)}
      data-state={state}
      onClick={onPress}
      onDoubleClick={onDoublePress}
      style={style}
      type="button"
    >
      <Mark state={state} />
    </button>
  )
}
