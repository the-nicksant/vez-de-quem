import { drawCard } from '../../shared/draw'
import type { Random } from '../../shared/draw'
import { equalTurnsWinner } from '../../shared/teams'
import type { Pair, Team } from '../../shared/teams'
import { clueCount } from './cards'
import type { Card, CategoryId } from './cards'

export const proofMs = 60_000

export type Phase =
  | 'ready' | 'bidding' | 'called' | 'proving' | 'paused' | 'steal' | 'reveal' | 'over'
export type Outcome = 'prover' | 'rival' | 'nobody'

export interface Settings {
  teams: Pair<string>
  target: number
  categories: CategoryId[]
}

export interface Auction {
  settings: Settings
  phase: Phase
  scores: Pair<number>
  /** Completed rounds. Even: team 0 opens. Odd: team 1 opens. */
  round: number
  cardId: string | null
  /** Bids in order. Teams alternate, starting with the team that opens. */
  bids: number[]
  /** Clues on screen. The first is always open. */
  shown: number
  used: string[]
  /** Timestamp when the proof ends, only while proving. */
  endsAt: number | null
  /** Time left, only while paused. */
  remainingMs: number
}

export function createAuction(settings: Settings, used: string[] = []): Auction {
  return {
    settings, phase: 'ready', scores: [0, 0], round: 0, cardId: null,
    bids: [], shown: 1, used, endsAt: null, remainingMs: 0,
  }
}

/** The team that must bid or challenge now. */
export function bidder(auction: Auction): Team {
  return (auction.round + auction.bids.length) % 2 === 0 ? 0 : 1
}

/** The team that made the lowest bid and has to prove it. */
export function prover(auction: Auction): Team {
  return bidder(auction) === 0 ? 1 : 0
}

export function lowestBid(auction: Auction): number | null {
  return auction.bids.at(-1) ?? null
}

export function highestAllowed(auction: Auction): number {
  return (lowestBid(auction) ?? clueCount + 1) - 1
}

function draw(auction: Auction, cards: Card[], random: Random): Auction {
  const avoid = auction.cardId ? [auction.cardId] : []
  const pool = cards
    .filter((card) => auction.settings.categories.includes(card.category))
    .map((card) => card.id)
  return { ...auction, ...drawCard(pool, auction.used, avoid, random) }
}

export function startRound(auction: Auction, cards: Card[], random: Random): Auction {
  if (auction.phase !== 'ready') return auction
  return draw({ ...auction, phase: 'bidding', bids: [], shown: 1 }, cards, random)
}

export function swapCard(auction: Auction, cards: Card[], random: Random): Auction {
  if (auction.phase !== 'bidding' || auction.bids.length > 0) return auction
  return draw(auction, cards, random)
}

export function bid(auction: Auction, clues: number): Auction {
  const allowed = Number.isInteger(clues) && clues >= 1 && clues <= highestAllowed(auction)
  if (auction.phase !== 'bidding' || !allowed) return auction
  // Nobody can go below 1, so that bid ends the auction.
  return { ...auction, bids: [...auction.bids, clues], phase: clues === 1 ? 'called' : 'bidding' }
}

export function challenge(auction: Auction): Auction {
  if (auction.phase !== 'bidding' || auction.bids.length === 0) return auction
  return { ...auction, phase: 'called' }
}

/** Takes back the last bid or challenge, before any new clue is shown. */
export function undo(auction: Auction): Auction {
  const { phase, bids } = auction
  if (phase === 'called' && lowestBid(auction) !== 1) return { ...auction, phase: 'bidding' }
  if ((phase === 'called' || phase === 'bidding') && bids.length > 0) {
    return { ...auction, phase: 'bidding', bids: bids.slice(0, -1) }
  }
  return auction
}

export function startProof(auction: Auction, now: number): Auction {
  if (auction.phase !== 'called') return auction
  return { ...auction, phase: 'proving', endsAt: now + proofMs }
}

/** The proving team has answered, or its time is up. */
export function endProof(auction: Auction): Auction {
  if (auction.phase !== 'proving' && auction.phase !== 'paused') return auction
  return { ...auction, phase: 'steal', endsAt: null, remainingMs: 0 }
}

export function tick(auction: Auction, now: number): Auction {
  const expired = auction.endsAt !== null && now >= auction.endsAt
  return auction.phase === 'proving' && expired ? endProof(auction) : auction
}

export function showClue(auction: Auction, now: number): Auction {
  const current = tick(auction, now)
  if (current.phase !== 'proving' || current.shown >= (lowestBid(current) ?? 0)) return current
  return { ...current, shown: current.shown + 1 }
}

export function pause(auction: Auction, now: number): Auction {
  const current = tick(auction, now)
  if (current.phase !== 'proving' || current.endsAt === null) return current
  return { ...current, phase: 'paused', remainingMs: current.endsAt - now, endsAt: null }
}

export function resume(auction: Auction, now: number): Auction {
  if (auction.phase !== 'paused') return auction
  return { ...auction, phase: 'proving', endsAt: now + auction.remainingMs, remainingMs: 0 }
}

export function reveal(auction: Auction): Auction {
  return auction.phase === 'steal' ? { ...auction, phase: 'reveal' } : auction
}

export function points(auction: Auction, outcome: Outcome): { prover: number; rival: number } {
  const value = clueCount + 1 - (lowestBid(auction) ?? clueCount)
  if (outcome === 'prover') return { prover: value, rival: 0 }
  return { prover: 0, rival: outcome === 'rival' ? value : 1 }
}

export function winner(auction: Auction): Team | null {
  return equalTurnsWinner(auction.scores, auction.round, auction.settings.target)
}

export function confirmRound(auction: Auction, outcome: Outcome): Auction {
  if (auction.phase !== 'reveal') return auction
  const earned = points(auction, outcome)
  const team = prover(auction)
  const scores: Pair<number> = [
    auction.scores[0] + (team === 0 ? earned.prover : earned.rival),
    auction.scores[1] + (team === 1 ? earned.prover : earned.rival),
  ]
  const next: Auction = {
    ...auction, scores, round: auction.round + 1, phase: 'ready', cardId: null, bids: [], shown: 1,
  }
  return winner(next) === null ? next : { ...next, phase: 'over' }
}
