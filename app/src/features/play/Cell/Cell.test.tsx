import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Cell } from './Cell'

describe('Cell', (): void => {
  it('renders an unmarked cell with no mark', (): void => {
    render(<Cell state="unmarked" />)

    const cell = screen.getByRole('img', { name: 'Unmarked cell' })
    expect(cell).toHaveAttribute('data-state', 'unmarked')
    expect(cell).toBeEmptyDOMElement()
  })

  it('renders a circle for a cat in an occupied cell', (): void => {
    render(<Cell state="occupied" />)

    const cell = screen.getByRole('img', { name: 'Cell with a cat' })
    expect(cell).toHaveAttribute('data-state', 'occupied')
    expect(cell.firstElementChild).toBeInTheDocument()
    expect(cell).not.toHaveTextContent(/\S/)
  })

  it('renders an X for an excluded cell', (): void => {
    render(<Cell state="excluded" />)

    const cell = screen.getByRole('img', { name: 'Excluded cell' })
    expect(cell).toHaveAttribute('data-state', 'excluded')
    expect(cell).toHaveTextContent('X')
  })

  it('includes a position label when provided', (): void => {
    render(<Cell label="Row 1, column 2" state="occupied" />)

    expect(
      screen.getByRole('img', { name: 'Row 1, column 2: cell with a cat' }),
    ).toBeInTheDocument()
  })

  it('acts as a button when pressable', async (): Promise<void> => {
    const user = userEvent.setup()
    const onPress = vi.fn()
    render(<Cell onPress={onPress} state="unmarked" />)

    await user.click(screen.getByRole('button', { name: 'Unmarked cell' }))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('applies region colors and marks invalid placements', (): void => {
    render(<Cell invalid label="Row 1, column 1" region={3} state="occupied" />)

    const cell = screen.getByRole('img', {
      name: 'Row 1, column 1: cell with a cat, breaks a rule',
    })
    expect(cell).toHaveAttribute('data-invalid', 'true')
    expect(cell).toHaveAttribute('data-region', '3')
    expect(cell.style.getPropertyValue('--cell-region-color')).toBe('var(--color-region-3)')
  })
})
