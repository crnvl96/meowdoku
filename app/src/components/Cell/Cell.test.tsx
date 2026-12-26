import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Cell } from './Cell'

describe('Cell', (): void => {
  it('renders an unmarked cell', (): void => {
    render(<Cell state="unmarked" />)

    const cell = screen.getByRole('img', { name: 'Unmarked cell' })
    expect(cell).toHaveAttribute('data-state', 'unmarked')
  })

  it('renders a cat in an occupied cell', (): void => {
    const { container } = render(<Cell state="occupied" />)

    const cell = screen.getByRole('img', { name: 'Cell with a cat' })
    expect(cell).toHaveAttribute('data-state', 'occupied')
    expect(container.querySelector('svg')).toBeInTheDocument()
  })

  it('renders an excluded cell with a cross', (): void => {
    const { container } = render(<Cell state="excluded" />)

    const cell = screen.getByRole('img', { name: 'Excluded cell' })
    expect(cell).toHaveAttribute('data-state', 'excluded')
    expect(container.querySelector('svg')).toBeInTheDocument()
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
})
