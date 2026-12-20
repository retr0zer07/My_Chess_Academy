import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'
import { beforeEach } from 'vitest'

describe('App', () => {
  beforeEach(() => localStorage.clear())

  it('shows the primary workflow and validates the username', async () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { name: /descubre dónde/i }),
    ).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/usuario de chess.com/i), {
      target: { value: 'x' },
    })
    fireEvent.click(screen.getByRole('button', { name: /analizar partidas/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /usuario de Chess.com válido/i,
    )
  })
})
