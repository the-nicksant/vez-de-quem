import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Game } from './Game'
import { words } from './words'

const key = 'quem-ta-por-fora:v1'
const people = ['Ana', 'Bia', 'Caio', 'Duda']
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const button = (name: string) => screen.queryByRole<HTMLButtonElement>('button', { name })
const quickTap = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const tap = (...names: string[]) => {
  for (const name of names) {
    wait(1100)
    quickTap(name)
  }
}
const match = () => JSON.parse(localStorage.getItem(key)!).match
const secret = () => words.find((word) => word.id === match().wordId)!.word
const hidden = () => expect(document.body.innerHTML).not.toContain(secret())
const heading = () => screen.getByRole('heading').textContent!.replace(/\s+/g, ' ').trim()
const scores = () => {
  const names = screen.getAllByRole('term').map((item) => item.textContent)
  const points = screen.getAllByRole('definition').map((item) => Number(item.textContent))
  return Object.fromEntries(names.map((name, i) => [name, points[i]]))
}
const type = (names: string[]) =>
  names.forEach((name, i) =>
    fireEvent.change(screen.getByLabelText(`Pessoa ${i + 1}`), { target: { value: name } }),
  )
const start = () => {
  type(people)
  tap('Começar partida')
}
const passAround = () => people.forEach(() => tap('Ver em segredo', 'Esconder'))
const accuse = (seat: number) => {
  fireEvent.click(screen.getByRole('radio', { name: people[seat] }))
  tap(`Acusar ${people[seat]}`)
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  render(<Game />)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

test('setup asks for three different names', () => {
  type(['Ana', 'ana', 'Bia'])
  tap('Começar partida')
  expect(screen.getByRole('alert').textContent).toMatch('ana')
  type(['Ana', '', 'Bia'])
  tap('Começar partida')
  expect(screen.getByRole('alert').textContent).toMatch('pelo menos 3')
  type(['Ana', '', 'Bia', 'Caio'])
  tap('Começar partida')
  expect(match().settings.names).toEqual(['Ana', 'Bia', 'Caio'])
})

test('only one person misses the word, and both screens are built the same way', () => {
  start()
  const shapes = new Set<string>()
  people.forEach((name, seat) => {
    expect(heading()).toBe(`Passe para ${name}`)
    hidden()
    tap('Ver em segredo')
    const out = seat === match().out
    expect(heading()).toBe(out ? 'Você tá por fora' : secret())
    if (out) hidden()
    shapes.add(document.body.innerHTML.replace(/>[^<]+</g, '><'))
    tap('Esconder')
  })
  expect(shapes.size).toBe(1)
  expect(heading()).toBe(`${people[match().starter]} começa`)
  hidden()
})

test('the tap that opens the word cannot also close it', () => {
  start()
  tap('Ver em segredo')
  expect(button('Esconder')!.disabled).toBe(true)
  wait(900)
  expect(button('Esconder')!.disabled).toBe(true)
  wait(200)
  expect(button('Esconder')!.disabled).toBe(false)
})

test('a wrong accusation lets the person out escape with 2 points', () => {
  start()
  passAround()
  tap('Hora de apontar')
  hidden()
  const { out } = match()
  accuse((out + 1) % 4)
  expect(heading()).toBe(`${people[out]} escapou!`)
  expect(screen.getByText(secret())).toBeTruthy()
  tap('Ver placar')
  expect(scores()).toEqual({ ...Object.fromEntries(people.map((p) => [p, 0])), [people[out]!]: 2 })
  tap('Próxima rodada')
  expect(heading()).toBe('Passe para Ana')
})

test('a catch hides the word until the guess, then rewards those who pointed right', () => {
  start()
  passAround()
  tap('Hora de apontar')
  const { out } = match()
  accuse(out)
  expect(heading()).toBe(`Pegaram ${people[out]}!`)
  hidden()
  tap('Mostrar a palavra')
  expect(button('Confirmar pontos')!.disabled).toBe(true)
  fireEvent.click(screen.getByRole('radio', { name: 'Errou' }))
  const fooled = (out + 1) % 4
  fireEvent.click(screen.getByRole('checkbox', { name: people[fooled] }))
  tap('Confirmar pontos')
  expect(scores()).toEqual(
    Object.fromEntries(people.map((p, seat) => [p, seat === out || seat === fooled ? 0 : 1])),
  )
})

test('a right guess takes the points, and ties are pointed again', () => {
  start()
  passAround()
  tap('Hora de apontar', 'Deu empate')
  const { out } = match()
  const other = (out + 1) % 4
  expect(button('Apontar de novo')!.disabled).toBe(true)
  for (const seat of [out, other]) fireEvent.click(screen.getByRole('checkbox', { name: people[seat] }))
  tap('Apontar de novo')
  expect(screen.getAllByRole('radio')).toHaveLength(2)
  accuse(out)
  tap('Mostrar a palavra')
  fireEvent.click(screen.getByRole('radio', { name: /Acertou/ }))
  tap('Confirmar pontos')
  expect(scores()[people[out]!]).toBe(2)
})

test('someone can check the word again, and a round can be cancelled', () => {
  start()
  passAround()
  tap('Rever palavra', 'Caio')
  expect(heading()).toBe('Passe para Caio')
  tap('Ver em segredo', 'Esconder')
  expect(heading()).toMatch('começa')
  const before = match().wordId
  tap('Cancelar rodada', 'Cancelar rodada')
  expect(match().wordId).not.toBe(before)
  expect(heading()).toBe('Passe para Ana')
})

test('locking the phone or refreshing covers the word for the same person', () => {
  start()
  tap('Ver em segredo', 'Esconder', 'Ver em segredo')
  const spy = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  spy.mockRestore()
  expect(heading()).toBe('Passe para Bia')
  hidden()
  tap('Ver em segredo')
  cleanup()
  render(<Game />)
  expect(heading()).toBe('Passe para Bia')
  hidden()
})

test('remembers who was out after the match ends, and opens rounds saved before it did', () => {
  start()
  const name = people[match().out]!.toLowerCase()
  tap('Encerrar partida', 'Encerrar partida', 'Começar partida')
  expect(match().outs).toHaveLength(2)
  expect(match().outs[0]).toBe(name)

  cleanup()
  const saved = JSON.parse(localStorage.getItem(key)!)
  delete saved.outs
  delete saved.match.outs
  localStorage.setItem(key, JSON.stringify(saved))
  render(<Game />)
  expect(heading()).toBe('Passe para Ana')
})

test('does not draw a word already seen in the other game', () => {
  cleanup()
  const left = words.at(-1)!.id
  localStorage.setItem('palavras-usadas:v1', JSON.stringify(words.map(({ id }) => id).filter((id) => id !== left)))
  render(<Game />)
  start()
  expect(match().wordId).toBe(left)
})

test('opens setup when saved data is corrupt or refers to a deleted word', () => {
  start()
  const saved = JSON.parse(localStorage.getItem(key)!)
  const broken = [
    { ...saved, match: { ...saved.match, wordId: 'comida:apagada' } },
    { ...saved, match: { ...saved.match, out: 9 } },
    { used: [] },
  ]
  for (const value of broken) {
    cleanup()
    localStorage.setItem(key, JSON.stringify(value))
    render(<Game />)
    expect(button('Começar partida')).toBeTruthy()
  }
})
