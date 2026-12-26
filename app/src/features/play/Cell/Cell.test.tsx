import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { Cell, REGION_COLOR_COUNT } from './Cell'

const baseProps = {
  col: 0,
  index: 0,
  invalid: false,
  label: 'Row 1, column 1',
  onDoublePress: vi.fn(),
  region: 0,
  regionEdges: { bottom: false, left: false, right: false, top: false },
  row: 0,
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

  it('renders a fresh touch pulse for slide feedback', (): void => {
    const { rerender } = render(<Cell {...baseProps} touchToken={1} />)
    const cell = screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' })
    expect(cell.querySelectorAll('[data-touch-pulse="true"]')).toHaveLength(1)

    rerender(<Cell {...baseProps} touchToken={2} />)
    expect(cell.querySelectorAll('[data-touch-pulse="true"]')).toHaveLength(1)

    rerender(<Cell {...baseProps} touchToken={undefined} />)
    expect(cell.querySelectorAll('[data-touch-pulse="true"]')).toHaveLength(0)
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

  it('matches unique and wrapping region color tokens', (): void => {
    const tokensCss = readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8')
    const tokenIndices = Array.from(tokensCss.matchAll(/--color-region-(\d+):/g), (match) =>
      Number(match[1]),
    ).sort((first, second) => first - second)
    expect(tokenIndices).toEqual(Array.from({ length: REGION_COLOR_COUNT }, (_, index) => index))
    const tokenColors = Array.from(tokensCss.matchAll(/--color-region-\d+:\s*([^;]+);/g), (match) =>
      match[1]?.trim(),
    )
    expect(new Set(tokenColors).size).toBe(REGION_COLOR_COUNT)

    render(<Cell {...baseProps} region={REGION_COLOR_COUNT + 1} />)
    const cell = screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' })
    expect(cell.style.getPropertyValue('--cell-region-color')).toBe('var(--color-region-1)')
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
    expect(cell).toHaveAttribute('data-region-bottom', 'true')
    expect(cell).toHaveAttribute('data-region-left', 'false')
    expect(cell).toHaveAttribute('data-region-right', 'true')
    expect(cell).toHaveAttribute('data-region-top', 'true')
    expect(cell.style.getPropertyValue('--cell-region-color')).toBe('var(--color-region-3)')
  })
})
