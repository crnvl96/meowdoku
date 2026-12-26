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
  readonly label?: string
  readonly region?: number | undefined
  readonly invalid?: boolean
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

export function Cell({ invalid = false, label, onPress, region, state }: CellProps): ReactElement {
  const baseAriaLabel =
    label === undefined
      ? stateAriaLabels[state]
      : `${label}: ${stateAriaLabels[state].toLowerCase()}`
  const ariaLabel = invalid ? `${baseAriaLabel}, breaks a rule` : baseAriaLabel
  const style =
    region === undefined
      ? undefined
      : ({
          '--cell-region-color': `var(--color-region-${String(region % REGION_COLOR_COUNT)})`,
        } as CSSProperties)
  const dataRegion = region === undefined ? undefined : String(region)

  if (onPress !== undefined) {
    return (
      <button
        aria-label={ariaLabel}
        className={styles['cell']}
        data-invalid={String(invalid)}
        data-region={dataRegion}
        data-state={state}
        onClick={onPress}
        style={style}
        type="button"
      >
        <Mark state={state} />
      </button>
    )
  }

  return (
    <div
      aria-label={ariaLabel}
      className={styles['cell']}
      data-invalid={String(invalid)}
      data-region={dataRegion}
      data-state={state}
      role="img"
      style={style}
    >
      <Mark state={state} />
    </div>
  )
}
