import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { BoardSnapshot } from '../../../game/factory'
import { Board } from './Board'

const board: BoardSnapshot = {
  cells: [
    { state: 'unmarked' },
    { state: 'occupied' },
    { state: 'excluded' },
    { state: 'unmarked' },
  ],
  size: 2,
}

describe('Board', (): void => {
  it('renders sized cells with regions and invalid markers', async (): Promise<void> => {
    const user = userEvent.setup()
    const onCellDoublePress = vi.fn()
    const onCellPress = vi.fn()
    render(
      <Board
        board={board}
        invalidCells={new Set([1])}
        onCellDoublePress={onCellDoublePress}
        onCellPress={onCellPress}
        regions={[0, 0, 1, 1]}
      />,
    )

    const group = screen.getByRole('group', { name: 'Meowdoku board' })
    expect(group.style.gridTemplateColumns).toBe('repeat(2, minmax(0px, 1fr))')
    expect(screen.getAllByRole('button')).toHaveLength(4)

    const occupiedCell = screen.getByRole('button', {
      name: 'Row 1, column 2: cell with a cat, breaks a rule',
    })
    expect(occupiedCell).toHaveAttribute('data-invalid', 'true')
    expect(occupiedCell).toHaveAttribute('data-region', '0')
    expect(occupiedCell).toHaveAttribute('data-region-top', 'true')
    expect(occupiedCell).toHaveAttribute('data-region-right', 'true')
    expect(occupiedCell).toHaveAttribute('data-region-bottom', 'true')
    expect(occupiedCell).toHaveAttribute('data-region-left', 'false')

    const topLeftCell = screen.getByRole('button', { name: 'Row 1, column 1: unmarked cell' })
    expect(topLeftCell).toHaveAttribute('data-invalid', 'false')
    expect(topLeftCell).toHaveAttribute('data-region-top', 'true')
    expect(topLeftCell).toHaveAttribute('data-region-left', 'true')
    expect(topLeftCell).toHaveAttribute('data-region-right', 'false')
    expect(topLeftCell).toHaveAttribute('data-region-bottom', 'true')

    const excludedCell = screen.getByRole('button', { name: 'Row 2, column 1: excluded cell' })
    expect(excludedCell).toHaveAttribute('data-region', '1')
    expect(excludedCell).toHaveAttribute('data-region-top', 'true')
    expect(excludedCell).toHaveAttribute('data-region-left', 'true')
    expect(excludedCell).toHaveAttribute('data-region-right', 'false')
    expect(excludedCell).toHaveAttribute('data-region-bottom', 'true')

    const bottomRightCell = screen.getByRole('button', { name: 'Row 2, column 2: unmarked cell' })
    expect(bottomRightCell).toHaveAttribute('data-region-top', 'true')
    expect(bottomRightCell).toHaveAttribute('data-region-left', 'false')
    expect(bottomRightCell).toHaveAttribute('data-region-right', 'true')
    expect(bottomRightCell).toHaveAttribute('data-region-bottom', 'true')

    await user.click(occupiedCell)
    expect(onCellPress).toHaveBeenCalledWith(1)

    await user.dblClick(occupiedCell)
    expect(onCellDoublePress).toHaveBeenCalledWith(1)
  })
})
