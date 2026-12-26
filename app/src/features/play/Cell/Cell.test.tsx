import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { Cell } from './Cell'

const baseProps = {
  index: 0,
  invalid: false,
  label: 'Row 1, column 1',
  onDoublePress: vi.fn(),
  region: 0,
  regionEdges: { bottom: false, left: false, right: false, top: false },
  state: 'unmarked' as const,
}

describe('Cell', (): void => {
  it('renders an unmarked cell with no mark', (): void => {
    render(<Cell {...baseProps} />)

    const cell = screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' })
    expect(cell).toHaveAttribute('data-cell-index', '0')
    expect(cell).toHaveAttribute('data-state', 'unmarked')
    expect(cell).toHaveAttribute('aria-keyshortcuts', 'Shift+Enter Shift+Space')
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

  it('calls onDoublePress with Shift+Enter and Shift+Space', (): void => {
    const onDoublePress = vi.fn()
    render(<Cell {...baseProps} onDoublePress={onDoublePress} />)
    const cell = screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' })

    fireEvent.keyDown(cell, { key: 'Enter' })
    fireEvent.keyDown(cell, { key: 'a', shiftKey: true })
    expect(onDoublePress).not.toHaveBeenCalled()

    expect(fireEvent.keyDown(cell, { key: 'Enter', shiftKey: true })).toBe(false)
    expect(onDoublePress).toHaveBeenCalledTimes(1)

    expect(fireEvent.keyDown(cell, { key: ' ', shiftKey: true })).toBe(false)
    expect(onDoublePress).toHaveBeenCalledTimes(2)
  })

  it('applies region colors, boundaries, and marks invalid placements', (): void => {
    render(
      <Cell
        {...baseProps}
        index={5}
        invalid
        region={3}
        regionEdges={{ bottom: true, left: false, right: true, top: true }}
        state="occupied"
      />,
    )

    const cell = screen.getByRole('button', {
      name: 'Row 1, column 1: cell with a cat, breaks a rule',
    })
    expect(cell).toHaveAttribute('data-cell-index', '5')
    expect(cell).toHaveAttribute('data-invalid', 'true')
    expect(cell).toHaveAttribute('data-region', '3')
    expect(cell).toHaveAttribute('data-region-bottom', 'true')
    expect(cell).toHaveAttribute('data-region-left', 'false')
    expect(cell).toHaveAttribute('data-region-right', 'true')
    expect(cell).toHaveAttribute('data-region-top', 'true')
    expect(cell.style.getPropertyValue('--cell-region-color')).toBe('var(--color-region-3)')
  })
})
