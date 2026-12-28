import { expect, test } from 'vitest'
import { normalize } from '../../shared/text'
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

test('every category has at least 40 cards and no word appears twice', () => {
  for (const { id } of categories) {
    expect(cards.filter((card) => card.category === id).length).toBeGreaterThanOrEqual(40)
  }
  const words = cards.map((card) => normalize(card.word))
  expect(words.filter((word, i) => words.indexOf(word) !== i)).toEqual([])
})
