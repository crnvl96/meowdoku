import type { ReactElement } from 'react'

import type { CellState } from '../../game/cell'

import styles from './Cell.module.css'

const stateAriaLabels: Record<CellState, string> = {
  excluded: 'Excluded cell',
  occupied: 'Cell with a cat',
  unmarked: 'Unmarked cell',
}

export type CellProps = {
  readonly state: CellState
  readonly label?: string
  readonly onPress?: () => void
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

export function Cell({ label, onPress, state }: CellProps): ReactElement {
  const ariaLabel =
    label === undefined
      ? stateAriaLabels[state]
      : `${label}: ${stateAriaLabels[state].toLowerCase()}`

  if (onPress !== undefined) {
    return (
      <button
        aria-label={ariaLabel}
        className={styles['cell']}
        data-state={state}
        onClick={onPress}
        type="button"
      >
        <Mark state={state} />
      </button>
    )
  }

  return (
    <div aria-label={ariaLabel} className={styles['cell']} data-state={state} role="img">
      <Mark state={state} />
    </div>
  )
}
