import type { CSSProperties, ReactElement } from 'react'

import { getRegionColor } from '../Cell/Cell'
import type { GameStatus as GameStatusValue } from '../gameFeedback'

import styles from './GameStatus.module.css'

export type GameStatusProps = {
  readonly filledRegions: ReadonlySet<number>
  readonly size: number
  readonly status: GameStatusValue
}

export function GameStatus({ filledRegions, size, status }: GameStatusProps): ReactElement {
  if (status.kind === 'solved') {
    return (
      <p aria-live="polite" className={styles['status']} data-status="solved" role="status">
        {status.message}
      </p>
    )
  }

  const filledCount = filledRegions.size
  return (
    <div
      aria-label="Cats placed by region"
      aria-live="polite"
      aria-valuemax={size}
      aria-valuemin={0}
      aria-valuenow={filledCount}
      aria-valuetext={`${String(filledCount)} of ${String(size)} regions have a cat`}
      className={styles['progress']}
      data-status="playing"
      role="progressbar"
    >
      {Array.from({ length: size }, (_, region) => {
        const style = { '--dot-color': getRegionColor(region) } as CSSProperties
        return (
          <span
            aria-hidden="true"
            className={styles['dot']}
            data-filled={String(filledRegions.has(region))}
            data-region={String(region)}
            key={region}
            style={style}
          />
        )
      })}
    </div>
  )
}
