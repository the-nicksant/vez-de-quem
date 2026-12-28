import { describe, expect, test } from 'vitest'
import type { Card } from '../../shared/words/cards'
import {
  confirmTurn, createMatch, currentTeam, endTurn, pause, play, resume, setResult, startTurn,
  tick, turnPoints, winner,
} from './match'
import type { Match, Result, Settings } from './match'

const cards: Card[] = ['a', 'b', 'c', 'd'].map((id) => ({
  id, category: 'comida', word: id, forbidden: ['1', '2', '3', '4', '5'],
}))
const outsider: Card = { ...cards[0]!, id: 'z', category: 'brasil' }
const settings: Settings = { teams: ['A', 'B'], seconds: 60, target: 10, categories: ['comida'] }
const first = () => 0

const start = (match = createMatch(settings)) => startTurn(match, cards, 0, first)
const plays = (...results: Result[]) => results.map((result) => ({ cardId: 'a', result }))
const review = (scores: [number, number], turn: number, ...results: Result[]): Match => ({
  ...createMatch(settings), phase: 'review', scores, turn, plays: plays(...results),
})

describe('turn', () => {
  test('starts with a card from the selected categories and a deadline', () => {
    const match = startTurn(createMatch(settings), [outsider, ...cards], 1000, first)
    expect(match).toMatchObject({ phase: 'playing', cardId: 'a', endsAt: 61_000, used: ['a'] })
  })

  test('each play records the result and shows another card', () => {
    const match = play(start(), 'foul', cards, 1, first)
    expect(match).toMatchObject({ phase: 'playing', cardId: 'b' })
    expect(match.plays).toEqual([{ cardId: 'a', result: 'foul' }])
  })

  test('ends at the deadline and keeps the unresolved card', () => {
    expect(tick(start(), 59_999).phase).toBe('playing')
    const match = tick(start(), 60_000)
    expect(match).toMatchObject({ phase: 'review', cardId: null })
    expect(match.plays).toEqual([{ cardId: 'a', result: 'none' }])
  })

  test('a tap after the deadline does not score', () => {
    const match = play(start(), 'correct', cards, 60_000, first)
    expect(match.plays).toEqual([{ cardId: 'a', result: 'none' }])
  })

  test('pausing preserves the remaining time', () => {
    const paused = pause(start(), 20_000)
    expect(paused).toMatchObject({ phase: 'paused', remainingMs: 40_000, endsAt: null })
    expect(tick(paused, 999_999)).toBe(paused)
    expect(resume(paused, 500_000)).toMatchObject({ phase: 'playing', endsAt: 540_000 })
  })

  test('pausing after the deadline opens the review', () => {
    expect(pause(start(), 60_001).phase).toBe('review')
  })

  test('a paused turn can be ended early', () => {
    expect(endTurn(pause(start(), 1)).phase).toBe('review')
  })
})

describe('deck', () => {
  test('returns cards only after the selection runs out', () => {
    const match = startTurn(createMatch(settings, ['a', 'b', 'c', 'z']), cards, 0, first)
    expect(match.cardId).toBe('d')
    const next = play(match, 'correct', cards, 1, first)
    expect(next.cardId).toBe('a')
    expect(next.used).toEqual(['z', 'd', 'a'])
  })

  test('repeats within a turn only when the turn used every card', () => {
    let match = start()
    for (let i = 0; i < 4; i++) match = play(match, 'correct', cards, 1, first)
    expect(match.plays.map((p) => p.cardId)).toEqual(['a', 'b', 'c', 'd'])
    expect(match.cardId).toBe('a')
  })
})

describe('scoring', () => {
  test('first skip is free; later skips and fouls give points to opponents', () => {
    expect(turnPoints(plays('correct', 'correct', 'skip', 'none'))).toEqual({ own: 2, opponent: 0 })
    expect(turnPoints(plays('skip', 'skip', 'skip', 'foul'))).toEqual({ own: 0, opponent: 3 })
  })

  test('a correction in the review changes what is scored', () => {
    const match = confirmTurn(setResult(review([0, 0], 0, 'foul'), 0, 'correct'))
    expect(match).toMatchObject({ scores: [1, 0], turn: 1, phase: 'ready', plays: [] })
    expect(currentTeam(match)).toBe(1)
  })

  test('credits the second team on its turn', () => {
    expect(confirmTurn(review([0, 0], 1, 'correct', 'foul', 'foul')).scores).toEqual([2, 1])
  })
})

describe('end', () => {
  test('waits for both teams to have the same number of turns', () => {
    const match = confirmTurn(review([9, 0], 0, 'correct'))
    expect(match).toMatchObject({ scores: [10, 0], phase: 'ready' })
    expect(winner(match)).toBeNull()
  })

  test('the higher score wins after equal turns', () => {
    const match = confirmTurn(review([10, 10], 1, 'correct'))
    expect(match.phase).toBe('over')
    expect(winner(match)).toBe(1)
  })

  test('a tie at the target continues', () => {
    expect(confirmTurn(review([10, 9], 1, 'correct')).phase).toBe('ready')
  })
})
