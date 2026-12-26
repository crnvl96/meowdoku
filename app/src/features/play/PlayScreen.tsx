import type { ReactElement } from 'react'

import { Board } from './Board/Board'
import { GameStatus } from './GameStatus/GameStatus'
import { RuleGuide } from './RuleGuide/RuleGuide'
import { useGameSession } from './useGameSession'

import styles from './PlayScreen.module.css'

export function PlayScreen(): ReactElement {
  const { beginPress, board, doublePressCell, endPress, feedback, pressCell, puzzle } =
    useGameSession()

  return (
    <div className={styles['play']}>
      <RuleGuide />
      <GameStatus
        filledRegions={feedback.filledRegions}
        size={puzzle.size}
        status={feedback.status}
      />
      <Board
        board={board}
        invalidCells={feedback.invalidCells}
        onCellDoublePress={doublePressCell}
        onCellPress={pressCell}
        onPressEnd={endPress}
        onPressStart={beginPress}
        puzzle={puzzle}
        solved={feedback.status.kind === 'solved'}
      />
    </div>
  )
}
