import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cards } from './cards'
import { Game } from './Game'

const key = 'quem-da-menos:v1'
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const button = (name: string) => screen.queryByRole<HTMLButtonElement>('button', { name })
const quickTap = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const tap = (...names: string[]) => {
  for (const name of names) {
    wait(500)
    quickTap(name)
  }
}
const answer = () => {
  const { auction } = JSON.parse(localStorage.getItem(key)!)
  return cards.find((card) => card.id === auction.cardId)!.answer
}
const pick = (name: RegExp) => fireEvent.click(screen.getByRole('radio', { name }))
const scores = () => screen.getAllByRole('definition').map((item) => item.textContent)
const openCard = () => tap('Começar partida', 'Abrir carta')

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  render(<Game />)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

test('plays a round without showing the answer before the reveal', () => {
  openCard()
  const secret = answer()
  const hidden = () => expect(document.body.innerHTML).not.toContain(secret)
  hidden()
  tap('5 pistas')
  expect(button('5 pistas')!.disabled).toBe(true)
  expect(button('4 pistas')!.disabled).toBe(false)
  tap('3 pistas', 'Prova!')
  expect(screen.getByText(/com Time B: 60 segundos.*valendo 6 pontos/)).toBeTruthy()
  hidden()
  tap('Começar', 'Próxima pista', 'Próxima pista')
  expect(screen.getAllByRole('listitem')).toHaveLength(3)
  expect(button('Próxima pista')).toBeNull()
  hidden()
  tap('Já temos a resposta')
  expect(screen.getByText(/Depois, outra diferente, de Time A/)).toBeTruthy()
  hidden()
  tap('Mostrar resposta')
  expect(screen.getByRole('heading').textContent!.replace(/\s/g, '')).toBe(secret.replace(/\s/g, ''))
  expect(button('Confirmar pontos')!.disabled).toBe(true)
  pick(/Time B \+6/)
  tap('Confirmar pontos')
  expect(scores()).toEqual(['0', '6'])
  expect(screen.getByRole('heading', { name: 'Abre o leilão: Time B' })).toBeTruthy()
})

test.each([[/^Time A \+6/, '6'], [/Ninguém/, '1']])('the rivals score when %s', (name, score) => {
  openCard()
  tap('5 pistas', '3 pistas', 'Prova!', 'Começar', 'Já temos a resposta', 'Mostrar resposta')
  pick(name)
  tap('Confirmar pontos')
  expect(scores()).toEqual([score, '0'])
})

test('undo returns from the challenge to the same bid', () => {
  openCard()
  tap('5 pistas', 'Prova!', 'Desfazer')
  expect(screen.getByText(/Lance: 5 pistas, de Time A/)).toBeTruthy()
  tap('Desfazer')
  expect(button('Trocar carta')).toBeTruthy()
})

test('a double tap opens only one clue', () => {
  openCard()
  tap('5 pistas', 'Prova!', 'Começar', 'Próxima pista')
  quickTap('Próxima pista')
  expect(screen.getAllByRole('listitem')).toHaveLength(2)
})

test('time running out moves on by itself', () => {
  openCard()
  tap('5 pistas', 'Prova!', 'Começar')
  wait(60_000)
  expect(screen.getByRole('heading', { name: 'Hora do roubo!' })).toBeTruthy()
})

test('locking the phone stops the clock and hides the clues', () => {
  openCard()
  tap('5 pistas', 'Prova!', 'Começar')
  wait(10_000)
  const spy = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  spy.mockRestore()
  wait(120_000)
  expect(screen.getByText(/Faltam 50 segundos/)).toBeTruthy()
  expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  tap('Continuar')
  expect(screen.getByRole('timer').textContent).toBe('50')
})

test('a refresh keeps the bids, and pauses a proof', () => {
  openCard()
  tap('5 pistas')
  cleanup()
  render(<Game />)
  expect(screen.getByText(/Lance: 5 pistas, de Time A/)).toBeTruthy()
  tap('Prova!', 'Começar')
  cleanup()
  render(<Game />)
  expect(screen.getByRole('heading', { name: 'Jogo pausado' })).toBeTruthy()
})

test('only draws from the chosen categories, and needs at least one', () => {
  for (const name of ['Pessoa', 'Lugar', 'Coisa', 'Obra', 'Bíblia']) {
    fireEvent.click(screen.getByRole('checkbox', { name }))
  }
  expect(button('Começar partida')!.disabled).toBe(true)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Bíblia' }))
  openCard()
  for (let i = 0; i < 5; i++) {
    expect(screen.getByText('Bíblia, pista 1')).toBeTruthy()
    tap('Trocar carta')
  }
})

test('a match saved before categories existed continues with all of them', () => {
  openCard()
  const saved = JSON.parse(localStorage.getItem(key)!)
  delete saved.settings.categories
  delete saved.auction.settings.categories
  cleanup()
  localStorage.setItem(key, JSON.stringify(saved))
  render(<Game />)
  tap('Trocar carta')
  expect(JSON.parse(localStorage.getItem(key)!).auction.settings.categories).toHaveLength(5)
})

test('opens setup when saved data is corrupt or refers to a deleted card', () => {
  openCard()
  const saved = JSON.parse(localStorage.getItem(key)!)
  saved.auction.cardId = 'coisa:apagada'
  for (const text of [JSON.stringify(saved), '{"used":[]}']) {
    cleanup()
    localStorage.setItem(key, text)
    render(<Game />)
    expect(button('Começar partida')).toBeTruthy()
  }
})
