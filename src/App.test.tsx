import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { App } from './App'

beforeEach(() => {
  localStorage.clear()
  window.location.hash = ''
})
afterEach(cleanup)

test('lists the game and opens it from the URL hash', () => {
  render(<App />)
  const link = screen.getByRole('link', { name: /Palavra Vetada/ })
  expect(link.getAttribute('href')).toBe('#/palavra-vetada')
  act(() => {
    window.location.hash = '#/palavra-vetada'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
  expect(screen.getByRole('button', { name: 'Começar partida' })).toBeTruthy()
})
