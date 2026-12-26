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

function CatMark(): ReactElement {
  return (
    <svg aria-hidden="true" className={styles['cat']} focusable="false" viewBox="0 0 64 64">
      <path className={styles['catEar']} d="M13 31 9.5 9.5 27 19Z" />
      <path className={styles['catEar']} d="M51 31 54.5 9.5 37 19Z" />
      <path className={styles['catInnerEar']} d="m14.8 25.5-2-10 9.2 5.4Z" />
      <path className={styles['catInnerEar']} d="m49.2 25.5 2-10-9.2 5.4Z" />
      <ellipse className={styles['catHead']} cx="32" cy="36" rx="21" ry="18" />
      <ellipse className={styles['catCheek']} cx="21" cy="41" rx="4" ry="2.4" />
      <ellipse className={styles['catCheek']} cx="43" cy="41" rx="4" ry="2.4" />
      <circle className={styles['catEye']} cx="25" cy="34" r="3.1" />
      <circle className={styles['catEye']} cx="39" cy="34" r="3.1" />
      <circle className={styles['catShine']} cx="24" cy="33" r="1" />
      <circle className={styles['catShine']} cx="38" cy="33" r="1" />
      <path className={styles['catNose']} d="M29.5 40.6h5L32 43.4Z" />
      <path
        className={styles['catMouth']}
        d="M32 43.4c0 2.3-1.8 3.3-3.7 3.3m3.7-3.3c0 2.3 1.8 3.3 3.7 3.3"
      />
      <path className={styles['catWhisker']} d="M17.5 39h-7M17.5 44h-6.5M46.5 39h7M46.5 44h6.5" />
    </svg>
  )
}

function ExcludedMark(): ReactElement {
  return (
    <svg aria-hidden="true" className={styles['cross']} focusable="false" viewBox="0 0 64 64">
      <path className={styles['crossStroke']} d="M18 18 46 46M46 18 18 46" />
    </svg>
  )
}

export function Cell({ label, onPress, state }: CellProps): ReactElement {
  const ariaLabel =
    label === undefined
      ? stateAriaLabels[state]
      : `${label}: ${stateAriaLabels[state].toLowerCase()}`

  const artwork = (
    <>
      {state === 'occupied' ? <CatMark /> : null}
      {state === 'excluded' ? <ExcludedMark /> : null}
    </>
  )

  if (onPress !== undefined) {
    return (
      <button
        aria-label={ariaLabel}
        className={styles['cell']}
        data-state={state}
        onClick={onPress}
        type="button"
      >
        {artwork}
      </button>
    )
  }

  return (
    <div aria-label={ariaLabel} className={styles['cell']} data-state={state} role="img">
      {artwork}
    </div>
  )
}
