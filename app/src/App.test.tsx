import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import App from './App'

describe('App', (): void => {
  it('renders the title and rules hint', (): void => {
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'Meowdoku' })).toBeInTheDocument()
    expect(screen.getByText('One cat per row, column and region.')).toBeInTheDocument()
  })

  it('cycles a single cell through empty, X, cat, and back to empty on click', async (): Promise<void> => {
    const user = userEvent.setup()
    render(<App />)

    expect(screen.getByRole('button', { name: 'Unmarked cell' })).toBeInTheDocument()
    expect(screen.getByText('Empty')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Unmarked cell' }))
    expect(screen.getByRole('button', { name: 'Excluded cell' })).toBeInTheDocument()
    expect(screen.getByText('X')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Excluded cell' }))
    expect(screen.getByRole('button', { name: 'Cell with a cat' })).toBeInTheDocument()
    expect(screen.getByText('Cat')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cell with a cat' }))
    expect(screen.getByRole('button', { name: 'Unmarked cell' })).toBeInTheDocument()
    expect(screen.getByText('Empty')).toBeInTheDocument()
  })
})
