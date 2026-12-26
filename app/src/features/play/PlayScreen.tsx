import type { ReactElement } from 'react'

import { Board } from './Board/Board'
import { GameControls } from './GameControls/GameControls'
import { GameStatus } from './GameStatus/GameStatus'
import { RuleGuide } from './RuleGuide/RuleGuide'
import { useGameSession } from './useGameSession'

import styles from './PlayScreen.module.css'

export function PlayScreen(): ReactElement {
  const {
    advanceStage,
    beginPress,
    board,
    doublePressCell,
    endPress,
    feedback,
    pressCell,
    puzzle,
    resetBoard,
  } = useGameSession()
  const solved = feedback.status.kind === 'solved'
  const canReset = board.cells.some((cell) => cell.state !== 'unmarked')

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
        solved={solved}
      />
      <GameControls
        canReset={canReset}
        onNextStage={advanceStage}
        onReset={resetBoard}
        solved={solved}
      />
    </div>
  )
}
