import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { GameControls } from './GameControls'

describe('GameControls', (): void => {
  it('lets the player reset or give up while playing', (): void => {
    const onNextStage = vi.fn()
    const onReset = vi.fn()
    render(<GameControls canReset onNextStage={onNextStage} onReset={onReset} solved={false} />)

    const controls = screen.getByRole('group', { name: 'Game controls' })
    const reset = within(controls).getByRole('button', { name: 'Reset board' })
    const giveUp = within(controls).getByRole('button', { name: 'Give up' })
    expect(reset).toBeEnabled()
    expect(giveUp).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Next stage' })).not.toBeInTheDocument()

    fireEvent.click(reset)
    expect(onReset).toHaveBeenCalledTimes(1)
    fireEvent.click(giveUp)
    expect(onNextStage).toHaveBeenCalledTimes(1)
  })

  it('disables reset when there is nothing on the board to clear', (): void => {
    render(<GameControls canReset={false} onNextStage={vi.fn()} onReset={vi.fn()} solved={false} />)

    expect(screen.getByRole('button', { name: 'Reset board' })).toBeDisabled()
  })

  it('shows the next stage action instead of give up when solved', (): void => {
    const onNextStage = vi.fn()
    render(<GameControls canReset onNextStage={onNextStage} onReset={vi.fn()} solved />)

    const nextStage = screen.getByRole('button', { name: 'Next stage' })
    expect(nextStage).toBeEnabled()
    expect(nextStage).toHaveAttribute('data-variant', 'primary')
    expect(screen.queryByRole('button', { name: 'Give up' })).not.toBeInTheDocument()

    fireEvent.click(nextStage)
    expect(onNextStage).toHaveBeenCalledTimes(1)
  })
})
