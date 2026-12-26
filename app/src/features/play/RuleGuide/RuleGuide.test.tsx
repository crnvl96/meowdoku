import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { RuleGuide } from './RuleGuide'

describe('RuleGuide', (): void => {
  it('shows the three rule cards with decorative diagrams', (): void => {
    render(<RuleGuide />)

    const guide = screen.getByRole('list', { name: 'How to play' })
    expect(guide).toBeInTheDocument()
    expect(screen.getByText('1 Cat per color')).toBeInTheDocument()
    expect(screen.getByText('1 Cat per column and row')).toBeInTheDocument()
    expect(screen.getByText('Cats stay apart')).toBeInTheDocument()
    expect(guide.querySelectorAll('[data-tone="cat"]')).toHaveLength(3)
    expect(guide.querySelectorAll('[data-tone="x"]')).toHaveLength(14)
    expect(guide.querySelectorAll('svg')).toHaveLength(3)
  })
})
