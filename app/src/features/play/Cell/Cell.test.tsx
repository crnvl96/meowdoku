import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Cell } from './Cell'

const baseProps = {
  invalid: false,
  label: 'Row 1, column 1',
  onDoublePress: vi.fn(),
  onPress: vi.fn(),
  region: 0,
  regionEdges: { bottom: false, left: false, right: false, top: false },
  state: 'unmarked' as const,
}

afterEach((): void => {
  vi.restoreAllMocks()
})

describe('Cell', (): void => {
  it('renders an unmarked cell with no mark', (): void => {
    render(<Cell {...baseProps} />)

    const cell = screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' })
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

  it('calls onDoublePress with Shift+Enter and Shift+Space', (): void => {
    const onDoublePress = vi.fn()
    const onPress = vi.fn()
    render(<Cell {...baseProps} onDoublePress={onDoublePress} onPress={onPress} />)
    const cell = screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' })

    fireEvent.keyDown(cell, { key: 'Enter' })
    fireEvent.keyDown(cell, { key: 'a', shiftKey: true })
    expect(onDoublePress).not.toHaveBeenCalled()

    expect(fireEvent.keyDown(cell, { key: 'Enter', shiftKey: true })).toBe(false)
    expect(onDoublePress).toHaveBeenCalledTimes(1)

    expect(fireEvent.keyDown(cell, { key: ' ', shiftKey: true })).toBe(false)
    expect(onDoublePress).toHaveBeenCalledTimes(2)
    expect(onPress).not.toHaveBeenCalled()
  })

  it('handles touch taps and double taps directly with pointer events', (): void => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000)
    const onDoublePress = vi.fn()
    const onPress = vi.fn()
    render(<Cell {...baseProps} onDoublePress={onDoublePress} onPress={onPress} />)
    const cell = screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' })

    fireEvent.pointerUp(cell, { isPrimary: false, pointerType: 'touch' })
    fireEvent.pointerUp(cell, { isPrimary: true, pointerType: 'mouse' })
    expect(onPress).not.toHaveBeenCalled()
    expect(onDoublePress).not.toHaveBeenCalled()

    fireEvent.pointerUp(cell, { isPrimary: true, pointerType: 'touch' })
    expect(onPress).toHaveBeenCalledTimes(1)

    fireEvent.click(cell)
    fireEvent.doubleClick(cell)
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(onDoublePress).not.toHaveBeenCalled()

    now.mockReturnValue(1600)
    fireEvent.pointerUp(cell, { isPrimary: true, pointerType: 'touch' })
    expect(onPress).toHaveBeenCalledTimes(2)
    expect(onDoublePress).not.toHaveBeenCalled()

    now.mockReturnValue(2100)
    fireEvent.pointerUp(cell, { isPrimary: true, pointerType: 'touch' })
    expect(onPress).toHaveBeenCalledTimes(2)
    expect(onDoublePress).toHaveBeenCalledTimes(1)

    fireEvent.click(cell)
    fireEvent.doubleClick(cell)
    expect(onPress).toHaveBeenCalledTimes(2)
    expect(onDoublePress).toHaveBeenCalledTimes(1)

    now.mockReturnValue(3000)
    fireEvent.pointerUp(cell, { isPrimary: true, pointerType: 'touch' })
    expect(onPress).toHaveBeenCalledTimes(3)

    now.mockReturnValue(4000)
    fireEvent.click(cell)
    expect(onPress).toHaveBeenCalledTimes(4)
    fireEvent.doubleClick(cell)
    expect(onDoublePress).toHaveBeenCalledTimes(2)
  })

  it('applies region colors, boundaries, and marks invalid placements', (): void => {
    render(
      <Cell
        {...baseProps}
        invalid
        region={3}
        regionEdges={{ bottom: true, left: false, right: true, top: true }}
        state="occupied"
      />,
    )

    const cell = screen.getByRole('button', {
      name: 'Row 1, column 1: cell with a cat, breaks a rule',
    })
    expect(cell).toHaveAttribute('data-invalid', 'true')
    expect(cell).toHaveAttribute('data-region', '3')
    expect(cell).toHaveAttribute('data-region-bottom', 'true')
    expect(cell).toHaveAttribute('data-region-left', 'false')
    expect(cell).toHaveAttribute('data-region-right', 'true')
    expect(cell).toHaveAttribute('data-region-top', 'true')
    expect(cell.style.getPropertyValue('--cell-region-color')).toBe('var(--color-region-3)')
  })
})
