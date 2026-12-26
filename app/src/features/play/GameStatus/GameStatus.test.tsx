import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { GameStatus as GameStatusValue } from '../gameFeedback'
import { GameStatus } from './GameStatus'

const statuses: ReadonlyArray<GameStatusValue> = [
  { kind: 'playing', message: '1 of 4 cats placed.' },
  { kind: 'violation', message: 'Two cats cannot share a row.' },
  { kind: 'solved', message: 'Puzzle solved! Every row, column, and region has one cat.' },
]

describe('GameStatus', (): void => {
  it.each(statuses)('renders the $kind status as a live region', (status): void => {
    render(<GameStatus status={status} />)

    const element = screen.getByRole('status')
    expect(element).toHaveAttribute('data-status', status.kind)
    expect(element).toHaveTextContent(status.message)
  })
})
