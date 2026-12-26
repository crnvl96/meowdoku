import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { GameStatus } from './GameStatus'

describe('GameStatus', (): void => {
  it('renders one region-colored progress dot per region', (): void => {
    render(<GameStatus filledRegions={new Set([0, 2])} size={4} status={{ kind: 'playing' }} />)

    const progress = screen.getByRole('progressbar', { name: 'Cats placed by region' })
    expect(progress).toHaveAttribute('data-status', 'playing')
    expect(progress).toHaveAttribute('aria-valuemin', '0')
    expect(progress).toHaveAttribute('aria-valuemax', '4')
    expect(progress).toHaveAttribute('aria-valuenow', '2')
    expect(progress).toHaveAttribute('aria-valuetext', '2 of 4 regions have a cat')

    const dots = Array.from(progress.querySelectorAll<HTMLElement>('[data-region]'))
    expect(dots.map((dot) => dot.dataset['region'])).toEqual(['0', '1', '2', '3'])
    expect(dots.map((dot) => dot.dataset['filled'])).toEqual(['true', 'false', 'true', 'false'])
    expect(dots.map((dot) => dot.style.getPropertyValue('--dot-color'))).toEqual([
      'var(--color-region-0)',
      'var(--color-region-1)',
      'var(--color-region-2)',
      'var(--color-region-3)',
    ])
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('renders the solved message as a live region', (): void => {
    render(
      <GameStatus
        filledRegions={new Set([0, 1, 2, 3])}
        size={4}
        status={{
          kind: 'solved',
          message: 'Puzzle solved! Every row, column, and region has one cat.',
        }}
      />,
    )

    const status = screen.getByRole('status')
    expect(status).toHaveAttribute('data-status', 'solved')
    expect(status).toHaveTextContent('Puzzle solved! Every row, column, and region has one cat.')
    expect(status.querySelectorAll('[data-confetti="true"]')).toHaveLength(8)
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })
})
