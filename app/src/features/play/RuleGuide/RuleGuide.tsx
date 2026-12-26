import type { ReactElement } from 'react'

import { CatFace } from '../CatFace'

import styles from './RuleGuide.module.css'

type MiniCell = 'blank' | 'cat' | 'tint' | 'x'

type RuleCard = {
  readonly cells: ReadonlyArray<MiniCell>
  readonly title: string
}

const RULE_CARDS: ReadonlyArray<RuleCard> = [
  {
    cells: ['cat', 'x', 'tint', 'x', 'blank', 'tint', 'tint', 'tint', 'blank'],
    title: '1 Cat per color',
  },
  {
    cells: ['blank', 'x', 'blank', 'x', 'cat', 'x', 'blank', 'x', 'blank'],
    title: '1 Cat per column and row',
  },
  {
    cells: ['x', 'x', 'x', 'x', 'cat', 'x', 'x', 'x', 'x'],
    title: 'Cats stay apart',
  },
]

export function RuleGuide(): ReactElement {
  return (
    <ul aria-label="How to play" className={styles['rules']}>
      {RULE_CARDS.map((card) => (
        <li className={styles['rule']} key={card.title}>
          <span aria-hidden="true" className={styles['miniGrid']}>
            {card.cells.map((cell, index) => (
              <span
                className={styles['miniCell']}
                data-tone={cell}
                key={`${card.title}-${String(index)}`}
              >
                {cell === 'cat' ? (
                  <CatFace className={styles['miniCat']} />
                ) : cell === 'x' ? (
                  <span className={styles['miniX']}>X</span>
                ) : null}
              </span>
            ))}
          </span>
          <span className={styles['ruleTitle']}>{card.title}</span>
        </li>
      ))}
    </ul>
  )
}
