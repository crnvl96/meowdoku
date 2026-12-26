import type { ReactElement } from 'react'

import styles from './GameControls.module.css'

export type GameControlsProps = {
  readonly canReset: boolean
  readonly onNextStage: () => void
  readonly onReset: () => void
  readonly solved: boolean
}

export function GameControls({
  canReset,
  onNextStage,
  onReset,
  solved,
}: GameControlsProps): ReactElement {
  return (
    <div aria-label="Game controls" className={styles['controls']} role="group">
      <button
        className={styles['button']}
        data-variant="secondary"
        disabled={!canReset}
        onClick={onReset}
        type="button"
      >
        Reset board
      </button>
      <button
        className={styles['button']}
        data-variant={solved ? 'primary' : 'secondary'}
        onClick={onNextStage}
        type="button"
      >
        {solved ? 'Next stage' : 'Give up'}
      </button>
    </div>
  )
}
