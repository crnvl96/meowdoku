import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import App from './App'

describe('App', (): void => {
  it('renders the title and rules hint', (): void => {
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'Meowdoku' })).toBeInTheDocument()
    expect(screen.getByText('One cat per row, column and region.')).toBeInTheDocument()
  })
})
