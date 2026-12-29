import { expect, test } from 'vitest'
import { normalize } from '../text'
import { cards, categories, parseDeck } from './cards'

test('parses cards and ignores blank lines and comments', () => {
  expect(parseDeck('lugares', '# nota\n\nPraia | mar, areia, sol, onda, verão\n')).toEqual([
    {
      id: 'lugares:praia',
      category: 'lugares',
      word: 'Praia',
      forbidden: ['mar', 'areia', 'sol', 'onda', 'verão'],
    },
  ])
})

test.each([
  ['four forbidden words', 'Praia | mar, areia, sol, onda'],
  ['a repeated forbidden word', 'Praia | mar, Mar, sol, onda, verão'],
  ['the word itself', 'Praia | praia, areia, sol, onda, verão'],
  ['no separator', 'Praia mar, areia, sol, onda, verão'],
])('rejects a card with %s', (_name, line) => {
  expect(() => parseDeck('lugares', line)).toThrow('Carta inválida')
})

test('every category has at least 150 cards and no word appears twice', () => {
  for (const { id } of categories) {
    expect(cards.filter((card) => card.category === id).length).toBeGreaterThanOrEqual(150)
  }
  const words = cards.map((card) => normalize(card.word))
  expect(words.filter((word, i) => words.indexOf(word) !== i)).toEqual([])
})

test('every card fits a small screen and no forbidden word is part of the word', () => {
  const parts = (text: string) => normalize(text).split(/[\s-]+/).filter((part) => part.length > 3)
  const problems = cards.filter(
    ({ word, forbidden }) =>
      word.length > 22 ||
      parts(word).some((part) => part.length > 14) ||
      forbidden.some((item) => item.length > 20 || parts(item).some((part) => parts(word).includes(part))),
  )
  expect(problems.map(({ word }) => word)).toEqual([])
})
