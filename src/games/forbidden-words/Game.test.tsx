import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Game } from './Game'

const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

function startTurn() {
  tap('Começar partida')
  tap('Mostrar carta')
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

test('plays a turn, corrects a result and passes the phone', () => {
  render(<Game />)
  startTurn()
  wait(1000)
  tap('Acertou')
  tap('Acertou') // double tap, ignored
  wait(1000)
  tap('Não pode!')
  wait(60_000)

  expect(screen.getByText('Time A: +1. Time B: +1.')).toBeTruthy()
  const results = screen.getAllByRole('combobox')
  expect(results).toHaveLength(3)
  fireEvent.change(results[1]!, { target: { value: 'correct' } })
  expect(screen.getByText('Time A: +2. Time B: +0.')).toBeTruthy()

  tap('Confirmar pontos')
  expect(screen.getByRole('heading', { name: 'Passe o celular para Time B' })).toBeTruthy()
})

test('hides the card and stops the clock when the phone is locked', () => {
  render(<Game />)
  startTurn()
  wait(10_000)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  hidden.mockRestore()
  wait(120_000)
  expect(screen.getByText(/Faltam 50 segundos/)).toBeTruthy()
  tap('Continuar')
  expect(screen.getByRole('timer').textContent).toBe('50')
})

test('restores an active turn as paused after a refresh', () => {
  render(<Game />)
  startTurn()
  wait(5000)
  cleanup()
  render(<Game />)
  expect(screen.getByRole('heading', { name: 'Jogo pausado' })).toBeTruthy()
})

test('opens setup when saved data is corrupt or refers to a deleted card', () => {
  localStorage.setItem('palavra-vetada:v1', '{"used":[]}')
  render(<Game />)
  startTurn()
  cleanup()
  const saved = JSON.parse(localStorage.getItem('palavra-vetada:v1')!)
  saved.match.cardId = 'comida:apagada'
  localStorage.setItem('palavra-vetada:v1', JSON.stringify(saved))
  render(<Game />)
  expect(screen.getByRole('button', { name: 'Começar partida' })).toBeTruthy()
})

test('requires a category', () => {
  render(<Game />)
  for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box)
  expect(screen.getByRole('alert').textContent).toContain('pelo menos uma')
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Começar partida' }).disabled).toBe(true)
})
