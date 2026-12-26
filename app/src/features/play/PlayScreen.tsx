import type { ReactElement } from 'react'

import { Board } from './Board/Board'
import { GameStatus } from './GameStatus/GameStatus'
import { useGameSession } from './useGameSession'

import styles from './PlayScreen.module.css'

export function PlayScreen(): ReactElement {
  const { board, doublePressCell, feedback, pressCell, puzzle } = useGameSession()

  return (
    <div className={styles['play']}>
      <Board
        board={board}
        invalidCells={feedback.invalidCells}
        onCellDoublePress={doublePressCell}
        onCellPress={pressCell}
        regions={puzzle.regions}
      />
      <GameStatus status={feedback.status} />
    </div>
  )
}
