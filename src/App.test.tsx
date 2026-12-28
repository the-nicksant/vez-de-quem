import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { App } from './App'

beforeEach(() => {
  localStorage.clear()
  window.location.hash = ''
})
afterEach(cleanup)

test.each([
  [/Palavra Vetada/, '#/palavra-vetada', 'Palavra vetada'],
  [/Quem dá menos/, '#/quem-da-menos', 'Quem dá menos?'],
  [/Quem tá por fora/, '#/quem-ta-por-fora', 'Quem tá por fora?'],
])('lists %s and opens it from the URL hash', (name, hash, title) => {
  render(<App />)
  expect(screen.getByRole('link', { name }).getAttribute('href')).toBe(hash)
  act(() => {
    window.location.hash = hash
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
  expect(screen.getByRole('heading', { name: title })).toBeTruthy()
})
