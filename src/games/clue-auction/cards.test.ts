import { expect, test } from 'vitest'
import { normalize } from '../../shared/text'
import { cards, categoryNames, parseDeck } from './cards'

const clues = [
  'Levei cerca de nove anos para ficar pronto.',
  'Sou revestido de pedra-sabão.',
  'Fui inaugurado num 12 de outubro.',
  'Um raio já danificou um dos meus dedos.',
  'Fico a mais de 700 metros de altitude.',
  'Sou uma das novas sete maravilhas do mundo.',
  'Dá para chegar até mim de trenzinho.',
  'Estou de braços abertos sobre o Rio.',
]
const source = 'fonte: https://example.com'
const block = (...lines: string[]) => lines.join('\n')

test('parses cards separated by blank lines and ignores comments', () => {
  const text = `# nota\n\n${block('Cristo Redentor', ...clues, source)}\n\n`
  expect(parseDeck('lugar', text)).toEqual([
    { id: 'lugar:cristo redentor', category: 'lugar', answer: 'Cristo Redentor', clues },
  ])
})

test.each([
  ['seven clues', [...clues.slice(1), source], 'tem 7 pistas'],
  ['a repeated clue', [...clues.slice(1), clues[1]!, source], 'repetida'],
  ['no source', clues, 'não tem fonte'],
  ['a long clue', ['x'.repeat(71), ...clues.slice(1), source], 'mais de 70'],
  ['the answer in a clue', ['Sou um cristo famoso.', ...clues.slice(1), source], 'entrega'],
])('rejects a card with %s', (_name, lines, message) => {
  expect(() => parseDeck('lugar', block('Cristo Redentor', ...lines))).toThrow(message)
})

test('a short one-word answer is also protected', () => {
  expect(() => parseDeck('lugar', block('Lua', 'Sou a lua.', ...clues.slice(1), source))).toThrow('entrega')
})

test('every category has the same number of cards and no answer appears twice', () => {
  const counts = Object.keys(categoryNames).map((id) => cards.filter((c) => c.category === id).length)
  expect(counts).toEqual([30, 30, 30, 30, 30])
  expect(new Set(cards.map((card) => normalize(card.answer))).size).toBe(cards.length)
})
