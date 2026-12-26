import type { ReactElement } from 'react'

import type { GameStatus as GameStatusValue } from '../gameFeedback'

import styles from './GameStatus.module.css'

export type GameStatusProps = {
  readonly status: GameStatusValue
}

export function GameStatus({ status }: GameStatusProps): ReactElement {
  return (
    <p aria-live="polite" className={styles['status']} data-status={status.kind} role="status">
      {status.message}
    </p>
  )
}
