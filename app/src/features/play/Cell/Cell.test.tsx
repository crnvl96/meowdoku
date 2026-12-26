import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Cell } from './Cell'

const baseProps = {
  invalid: false,
  label: 'Row 1, column 1',
  onDoublePress: vi.fn(),
  onPress: vi.fn(),
  region: 0,
  state: 'unmarked' as const,
}

describe('Cell', (): void => {
  it('renders an unmarked cell with no mark', (): void => {
    render(<Cell {...baseProps} />)

    const cell = screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' })
    expect(cell).toHaveAttribute('data-state', 'unmarked')
    expect(cell).toBeEmptyDOMElement()
  })

  it('renders a circle for a cat in an occupied cell', (): void => {
    render(<Cell {...baseProps} state="occupied" />)

    const cell = screen.getByRole('button', { name: 'Row 1, column 1: cell with a cat' })
    expect(cell).toHaveAttribute('data-state', 'occupied')
    expect(cell.firstElementChild).toBeInTheDocument()
    expect(cell).not.toHaveTextContent(/\S/)
  })

  it('renders an X for an excluded cell', (): void => {
    render(<Cell {...baseProps} state="excluded" />)

    const cell = screen.getByRole('button', { name: 'Row 1, column 1: excluded cell' })
    expect(cell).toHaveAttribute('data-state', 'excluded')
    expect(cell).toHaveTextContent('X')
  })

  it('calls onPress when pressed', async (): Promise<void> => {
    const user = userEvent.setup()
    const onPress = vi.fn()
    render(<Cell {...baseProps} onPress={onPress} />)

    await user.click(screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('calls onDoublePress when double pressed', async (): Promise<void> => {
    const user = userEvent.setup()
    const onDoublePress = vi.fn()
    render(<Cell {...baseProps} onDoublePress={onDoublePress} />)

    await user.dblClick(screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' }))
    expect(onDoublePress).toHaveBeenCalledTimes(1)
  })

  it('applies region colors and marks invalid placements', (): void => {
    render(<Cell {...baseProps} invalid region={3} state="occupied" />)

    const cell = screen.getByRole('button', {
      name: 'Row 1, column 1: cell with a cat, breaks a rule',
    })
    expect(cell).toHaveAttribute('data-invalid', 'true')
    expect(cell).toHaveAttribute('data-region', '3')
    expect(cell.style.getPropertyValue('--cell-region-color')).toBe('var(--color-region-3)')
  })
})
