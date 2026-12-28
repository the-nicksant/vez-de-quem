import { expect, test } from 'vitest'
import { drawCard } from './draw'
import { equalTurnsWinner } from './teams'

const first = () => 0

test('a winner needs equal turns, the target and a lead', () => {
  expect(equalTurnsWinner([20, 3], 3, 20)).toBeNull()
  expect(equalTurnsWinner([19, 3], 4, 20)).toBeNull()
  expect(equalTurnsWinner([21, 21], 4, 20)).toBeNull()
  expect(equalTurnsWinner([20, 22], 4, 20)).toBe(1)
})

test('cards return only when the pool runs out, except those to avoid', () => {
  expect(drawCard(['a', 'b'], ['a'], [], first)).toEqual({ cardId: 'b', used: ['a', 'b'] })
  expect(drawCard(['a', 'b'], ['a', 'b', 'z'], ['a'], first)).toEqual({ cardId: 'b', used: ['a', 'z', 'b'] })
  expect(drawCard(['a'], ['a'], ['a'], first)).toEqual({ cardId: 'a', used: ['a'] })
})
