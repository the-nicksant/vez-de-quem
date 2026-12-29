import { expect, test } from 'vitest'
import {
  accuse, candidates, cover, createMatch, finish, judge, look, lookAgain, namesProblem, nextRound,
  outsOfGroup, outWeights, passOn, ranking, redeal, rematch, showWord, startPointing, tie, winner,
} from './round'
import type { Match } from './round'
import { cards } from '../../shared/words/cards'
import { ambiguous, words } from './words'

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

test('leaves out ambiguous words, and only those', () => {
  expect(words).toHaveLength(cards.length - ambiguous.size)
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

test('the more often someone was out, the less likely they are, but never impossible', () => {
  expect(outWeights(names, [])).toEqual([1, 1, 1, 1])
  expect(outWeights(names, ['ana'])).toEqual([0.25, 1, 1, 1])
  expect(outWeights(names, ['ana', 'bia'])).toEqual([0.5, 0.25, 1, 1])
  expect(outWeights(names, ['ana', 'bia', 'caio', 'duda'])).toEqual([1, 1, 1, 0.5])
  expect(outWeights(names, Array(9).fill('ana'))).toEqual([0.125, 1, 1, 1])
})

test('over 12 rounds with four people, everyone gets a turn and long streaks are rare', () => {
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const nights = 3000
  let missed = 0
  let streaks = 0
  let repeats = 0
  for (let night = 0; night < nights; night++) {
    let match = createMatch(settings, [], words, random)
    for (let round = 1; round < 12; round++) match = nextRound({ ...match, phase: 'score' }, words, random)
    const { outs } = match
    expect(outs).toHaveLength(12)
    if (new Set(outs).size < 4) missed++
    if (outs.some((out, i) => i > 2 && [1, 2, 3].every((back) => outs[i - back] === out))) streaks++
    repeats += outs.filter((out, i) => i > 0 && outs[i - 1] === out).length
  }
  expect(missed / nights).toBeLessThan(0.01) // 12.6% with an even draw.
  expect(streaks / nights).toBeLessThan(0.01) // 10.8% with an even draw.
  expect(repeats / nights / 11).toBeGreaterThan(0.05) // Still not predictable.
})

test('the past follows the same group into a new match, in any order, and restarts with a new person', () => {
  const previous = { names, outs: ['ana', 'bia'] }
  expect(outsOfGroup(['duda', 'Caio', 'Bia', 'Ana'], previous)).toEqual(['ana', 'bia'])
  expect(outsOfGroup([...names, 'Edu'], previous)).toEqual([])
  expect(rematch(at('over', { outs: ['ana', 'bia'] }), words, sequence()).outs).toHaveLength(3)
})

test('a cancelled round does not count as a time out', () => {
  expect(redeal(at('clues', { outs: ['ana', 'bia'] }), words, sequence(0, 0.99, 0)).outs).toEqual(['ana', 'duda'])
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
