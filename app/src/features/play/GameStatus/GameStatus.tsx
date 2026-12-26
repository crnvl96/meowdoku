import type { CSSProperties, ReactElement } from 'react'

import { getRegionColor } from '../Cell/Cell'
import type { GameStatus as GameStatusValue } from '../gameFeedback'

import styles from './GameStatus.module.css'

export type GameStatusProps = {
  readonly filledRegions: ReadonlySet<number>
  readonly size: number
  readonly status: GameStatusValue
}

type ConfettiPiece = {
  readonly color: string
  readonly rotate: string
  readonly x: string
  readonly y: string
}

const CONFETTI_PIECES: ReadonlyArray<ConfettiPiece> = [
  { color: 'var(--color-region-0)', rotate: '-150deg', x: '-42%', y: '-160%' },
  { color: 'var(--color-region-4)', rotate: '110deg', x: '-30%', y: '150%' },
  { color: 'var(--color-region-1)', rotate: '75deg', x: '-16%', y: '-190%' },
  { color: 'var(--color-gold)', rotate: '-105deg', x: '18%', y: '-175%' },
  { color: 'var(--color-region-2)', rotate: '145deg', x: '38%', y: '-130%' },
  { color: 'var(--color-region-8)', rotate: '-65deg', x: '42%', y: '145%' },
  { color: 'var(--color-region-6)', rotate: '195deg', x: '22%', y: '180%' },
  { color: 'var(--color-region-7)', rotate: '-185deg', x: '-34%', y: '130%' },
]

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

function SolvedConfetti(): ReactElement {
  return (
    <span aria-hidden="true" className={styles['confetti']}>
      {CONFETTI_PIECES.map((piece, index) => {
        const style = {
          '--confetti-color': piece.color,
          '--confetti-rotate': piece.rotate,
          '--confetti-x': piece.x,
          '--confetti-y': piece.y,
          animationDelay: `${String(index * 30)}ms`,
        } as CSSProperties
        return (
          <span
            aria-hidden="true"
            className={styles['confettiPiece']}
            data-confetti="true"
            key={piece.color}
            style={style}
          />
        )
      })}
    </span>
  )
}

export function GameStatus({ filledRegions, size, status }: GameStatusProps): ReactElement {
  if (status.kind === 'solved') {
    return (
      <p aria-live="polite" className={styles['status']} data-status="solved" role="status">
        <SolvedConfetti />
        <span aria-hidden="true" className={styles['sparkle']}>
          ✦
        </span>
        <span className={styles['message']}>{status.message}</span>
        <span aria-hidden="true" className={styles['sparkle']} data-sparkle="late">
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
