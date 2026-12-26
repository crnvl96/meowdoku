import type { CSSProperties, ReactElement } from 'react'

import { getRegionColor } from '../Cell/Cell'
import type { GameStatus as GameStatusValue } from '../gameFeedback'

import styles from './GameStatus.module.css'

export type GameStatusProps = {
  readonly filledRegions: ReadonlySet<number>
  readonly size: number
  readonly status: GameStatusValue
}

function CatSilhouette(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className={styles['cat']}
      focusable="false"
      viewBox="0 0 64 64"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        className={styles['catShape']}
        d="M10 20 9 5l15 10a27 27 0 0 1 16 0L55 5l-1 15c4 4 6 9 6 15 0 14-12 24-28 24S4 49 4 35c0-6 2-11 6-15Z"
      />
    </svg>
  )
}

export function GameStatus({ filledRegions, size, status }: GameStatusProps): ReactElement {
  if (status.kind === 'solved') {
    return (
      <p aria-live="polite" className={styles['status']} data-status="solved" role="status">
        <span aria-hidden="true" className={styles['sparkle']}>
          ✦
        </span>
        <span>{status.message}</span>
        <span aria-hidden="true" className={styles['sparkle']}>
          ✦
        </span>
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
          >
            <CatSilhouette />
          </span>
        )
      })}
    </div>
  )
}
