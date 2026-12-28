import { expect, test } from 'vitest'
import {
  accuse, candidates, cover, createMatch, finish, judge, look, lookAgain, namesProblem, nextRound,
  passOn, ranking, redeal, rematch, showWord, startPointing, tie, winner,
} from './round'
import type { Match } from './round'
import { words } from './words'

const names = ['Ana', 'Bia', 'Caio', 'Duda']
const settings = { names, target: 5, categories: ['comida' as const] }
/** Returns the given numbers in order: word, person out, starter. */
const sequence = (...values: number[]) => () => values.shift() ?? 0
const start = () => createMatch(settings, [], words, sequence(0, 0.5, 0.25)) // Caio is out, Bia starts.
const at = (phase: Match['phase'], change: Partial<Match> = {}): Match => ({ ...start(), phase, ...change })

test('names need three different people, ignoring blanks, case and accents', () => {
  expect(namesProblem(['Ana', ' ', 'Bia', ''])).toMatch('pelo menos 3')
  expect(namesProblem(['José', 'Bia', 'jose '])).toMatch('jose')
  expect(namesProblem(['Ana', '', 'Bia', 'Caio'])).toBeNull()
})

test('leaves out the five ambiguous words', () => {
  expect(words).toHaveLength(295)
  const all = words.map(({ word }) => word)
  for (const word of ['Quadrilha', 'Rede', 'Manga', 'Banco', 'Bateria']) expect(all).not.toContain(word)
})

test('deals from the chosen categories, with independent draws for the person out and the starter', () => {
  expect(start()).toMatchObject({ out: 2, starter: 1, phase: 'pass', seat: 0, scores: [0, 0, 0, 0] })
  expect(start().wordId).toMatch(/^comida:/)
  const outs = Array.from({ length: 400 }, (_, i) =>
    createMatch(settings, [], words, sequence(0, i / 400, 0)).out,
  )
  expect(names.map((_, seat) => outs.filter((out) => out === seat).length)).toEqual([100, 100, 100, 100])
})

test('the phone visits everyone once, then the clues begin', () => {
  let match = start()
  for (const seat of [0, 1, 2, 3]) {
    expect(match).toMatchObject({ phase: 'pass', seat })
    match = passOn(look(match))
  }
  expect(match.phase).toBe('clues')
})

test('covering the screen keeps the same person', () => {
  const match = cover(look(at('pass', { seat: 2 })))
  expect(match).toMatchObject({ phase: 'pass', seat: 2 })
})

test('one person can look again without passing the phone to everyone', () => {
  const again = lookAgain(at('clues'), 1)
  expect(again).toMatchObject({ phase: 'pass', seat: 1 })
  expect(passOn(look(again))).toMatchObject({ phase: 'clues', again: false })
})

test('a cancelled round draws another word and scores nothing', () => {
  const match = redeal(at('clues', { scores: [1, 0, 2, 0] }), words, sequence(0, 0, 0))
  expect(match).toMatchObject({ phase: 'pass', scores: [1, 0, 2, 0], out: 0 })
  expect(match.wordId).not.toBe(start().wordId)
})

test('accusing the wrong person gives the person out 2 points', () => {
  const match = accuse(startPointing(at('clues')), 0)
  expect(match).toMatchObject({ phase: 'escaped', scores: [0, 0, 2, 0] })
  expect(finish(match).phase).toBe('score')
})

test('a tie limits the accused, and a second tie is an escape', () => {
  const once = tie(at('accuse'), [0, 2])
  expect(candidates(once)).toEqual([0, 2])
  expect(accuse(once, 1)).toBe(once)
  expect(accuse(once, 2).phase).toBe('caught')
  expect(tie(once, [])).toMatchObject({ phase: 'escaped', scores: [0, 0, 2, 0] })
  expect(tie(at('accuse'), [1]).tied).toBeNull()
})

test('a caught person who guesses the word takes the 2 points alone', () => {
  const match = judge(showWord(accuse(at('accuse'), 2)), true, [0, 1, 3])
  expect(match).toMatchObject({ phase: 'score', scores: [0, 0, 2, 0] })
})

test('a wrong guess gives 1 point only to those who pointed right', () => {
  expect(judge(at('judge'), false, [0, 2, 3]).scores).toEqual([1, 0, 0, 1])
})

test('winning needs the target and a lone leader', () => {
  expect(winner(at('score', { scores: [4, 0, 0, 0] }))).toBeNull()
  expect(winner(at('score', { scores: [5, 5, 0, 0] }))).toBeNull()
  expect(winner(at('score', { scores: [5, 6, 0, 0] }))).toBe(1)
  expect(judge(at('judge', { scores: [4, 0, 0, 3] }), false, [0, 3]).phase).toBe('over')
  expect(judge(at('judge', { scores: [4, 4, 0, 0] }), false, [0, 1]).phase).toBe('score')
})

test('the next round keeps the scores and a rematch clears them', () => {
  expect(nextRound(at('score', { scores: [1, 0, 0, 0] }), words, sequence()).scores).toEqual([1, 0, 0, 0])
  expect(rematch(at('over', { scores: [5, 0, 0, 0] }), words, sequence())).toMatchObject({
    phase: 'pass',
    scores: [0, 0, 0, 0],
  })
})

test('ranks by score, then by seat', () => {
  expect(ranking(at('score', { scores: [1, 3, 1, 5] }))).toEqual([3, 1, 0, 2])
})
