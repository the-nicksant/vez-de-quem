import { describe, expect, test } from 'vitest'
import {
  bid, bidder, challenge, confirmRound, createAuction, endProof, highestAllowed, pause, points,
  prover, resume, reveal, showClue, startProof, startRound, swapCard, tick, undo,
} from './auction'
import type { Auction, Outcome } from './auction'
import type { Card } from './cards'

const cards: Card[] = ['a', 'b', 'c'].map((id) => ({
  id, category: 'coisa', answer: id, clues: ['1', '2', '3', '4', '5', '6', '7', '8'],
}))
const first = () => 0
const start = (extra: Partial<Auction> = {}) =>
  startRound({ ...createAuction({ teams: ['A', 'B'], target: 20, categories: ['coisa'] }), ...extra }, cards, first)
const bids = (auction: Auction, ...list: number[]) => list.reduce(bid, auction)
const proving = (...list: number[]) => startProof(challenge(bids(start(), ...list)), 0)
const finish = (auction: Auction, outcome: Outcome) => confirmRound(reveal(endProof(auction)), outcome)

describe('auction', () => {
  test('teams alternate and each bid must be lower', () => {
    const opened = bids(start(), 5)
    expect(bidder(opened)).toBe(1)
    expect(highestAllowed(opened)).toBe(4)
    expect(bid(opened, 5)).toBe(opened)
    expect(bid(opened, 0)).toBe(opened)
    expect(bids(opened, 3)).toMatchObject({ bids: [5, 3], phase: 'bidding' })
  })

  test('the other team opens the next round', () => {
    expect(bidder(start({ round: 1 }))).toBe(1)
  })

  test('a challenge makes the last bidder prove it, but needs a bid', () => {
    expect(challenge(start()).phase).toBe('bidding')
    const called = challenge(bids(start(), 5, 3))
    expect(called.phase).toBe('called')
    expect(prover(called)).toBe(1)
  })

  test('a bid of 1 ends the auction', () => {
    const called = bids(start(), 1)
    expect(called.phase).toBe('called')
    expect(prover(called)).toBe(0)
  })

  test('undo takes back one step', () => {
    expect(undo(challenge(bids(start(), 5, 3)))).toMatchObject({ phase: 'bidding', bids: [5, 3] })
    expect(undo(bids(start(), 5, 3))).toMatchObject({ phase: 'bidding', bids: [5] })
    expect(undo(bids(start(), 5, 1))).toMatchObject({ phase: 'bidding', bids: [5] })
    expect(undo(proving(5)).phase).toBe('proving')
  })

  test('a card can be swapped only before the first bid', () => {
    expect(swapCard(start(), cards, first)).toMatchObject({ cardId: 'b', used: ['a', 'b'] })
    expect(swapCard(bids(start(), 5), cards, first).cardId).toBe('a')
  })
})

describe('proof', () => {
  test('shows no more clues than the bid', () => {
    const auction = showClue(showClue(showClue(proving(3), 1), 2), 3)
    expect(auction.shown).toBe(3)
  })

  test('time running out moves to the steal without showing another clue', () => {
    expect(tick(proving(3), 59_999).phase).toBe('proving')
    expect(tick(proving(3), 60_000).phase).toBe('steal')
    expect(showClue(proving(3), 60_000)).toMatchObject({ phase: 'steal', shown: 1 })
  })

  test('pausing keeps the time left', () => {
    const paused = pause(proving(3), 20_000)
    expect(paused).toMatchObject({ phase: 'paused', remainingMs: 40_000, endsAt: null })
    expect(resume(paused, 100_000)).toMatchObject({ phase: 'proving', endsAt: 140_000 })
    expect(pause(proving(3), 60_000).phase).toBe('steal')
  })
})

describe('scoring', () => {
  test.each([[1, 8], [3, 6], [8, 1]])('a bid of %i is worth %i', (clues, value) => {
    const auction = bids(start(), clues)
    expect(points(auction, 'prover')).toEqual({ prover: value, rival: 0 })
    expect(points(auction, 'rival')).toEqual({ prover: 0, rival: value })
    expect(points(auction, 'nobody')).toEqual({ prover: 0, rival: 1 })
  })

  test('points go to the right team and the next round is clean', () => {
    expect(finish(proving(5, 3), 'prover')).toMatchObject({
      scores: [0, 6], round: 1, phase: 'ready', cardId: null, bids: [], shown: 1,
    })
    expect(finish(proving(5, 3), 'rival').scores).toEqual([6, 0])
    expect(finish(proving(5, 3), 'nobody').scores).toEqual([1, 0])
  })

  test('the match ends only after equal rounds and without a tie', () => {
    const end = (scores: [number, number], round: number) =>
      confirmRound({ ...proving(8), phase: 'reveal', scores, round }, 'nobody')
    expect(end([25, 0], 2).phase).toBe('ready')
    expect(end([25, 0], 3).phase).toBe('over')
    expect(end([20, 21], 3).phase).toBe('ready') // 21 x 21
  })
})
