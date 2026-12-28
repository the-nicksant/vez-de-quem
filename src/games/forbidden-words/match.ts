import type { Card, CategoryId } from './cards'

export type Pair<T> = [T, T]
export type Team = 0 | 1
export type Result = 'correct' | 'skip' | 'foul' | 'none'
export type Phase = 'ready' | 'playing' | 'paused' | 'review' | 'over'

export interface Settings {
  teams: Pair<string>
  seconds: number
  target: number
  categories: CategoryId[]
}

export interface Play {
  cardId: string
  result: Result
}

export interface Match {
  settings: Settings
  phase: Phase
  scores: Pair<number>
  /** Completed turns. Even: team 0 is next. Odd: team 1 is next. */
  turn: number
  cardId: string | null
  plays: Play[]
  /** Cards already shown and not yet returned to the deck. */
  used: string[]
  /** Timestamp when the turn ends, only while playing. */
  endsAt: number | null
  /** Time left, only while paused. */
  remainingMs: number
}

type Random = () => number

export function createMatch(settings: Settings, used: string[] = []): Match {
  return {
    settings,
    phase: 'ready',
    scores: [0, 0],
    turn: 0,
    cardId: null,
    plays: [],
    used,
    endsAt: null,
    remainingMs: 0,
  }
}

export function currentTeam(match: Match): Team {
  return match.turn % 2 === 0 ? 0 : 1
}

function draw(match: Match, cards: Card[], random: Random): Match {
  const pool = cards
    .filter((card) => match.settings.categories.includes(card.category))
    .map((card) => card.id)
  if (pool.length === 0) throw new Error('Nenhuma carta nas categorias escolhidas')

  let used = match.used
  let available = pool.filter((id) => !used.includes(id))
  if (available.length === 0) {
    // The selection ran out. Return its cards, except those seen this turn.
    const seen = match.plays.map((play) => play.cardId)
    used = used.filter((id) => !pool.includes(id) || seen.includes(id))
    available = pool.filter((id) => !used.includes(id))
  }
  if (available.length === 0) {
    // This one turn used the whole selection, so repeating is unavoidable.
    used = used.filter((id) => !pool.includes(id))
    available = pool
  }
  const cardId = available[Math.floor(random() * available.length)]!
  return { ...match, cardId, used: [...used, cardId] }
}

export function startTurn(match: Match, cards: Card[], now: number, random: Random): Match {
  if (match.phase !== 'ready') return match
  const endsAt = now + match.settings.seconds * 1000
  return draw({ ...match, phase: 'playing', plays: [], endsAt }, cards, random)
}

export function endTurn(match: Match): Match {
  if ((match.phase !== 'playing' && match.phase !== 'paused') || !match.cardId) return match
  return {
    ...match,
    phase: 'review',
    plays: [...match.plays, { cardId: match.cardId, result: 'none' }],
    cardId: null,
    endsAt: null,
    remainingMs: 0,
  }
}

function isExpired(match: Match, now: number): boolean {
  return match.endsAt !== null && now >= match.endsAt
}

export function tick(match: Match, now: number): Match {
  return match.phase === 'playing' && isExpired(match, now) ? endTurn(match) : match
}

export function play(
  match: Match,
  result: Exclude<Result, 'none'>,
  cards: Card[],
  now: number,
  random: Random,
): Match {
  if (match.phase !== 'playing' || !match.cardId) return match
  if (isExpired(match, now)) return endTurn(match)
  const plays = [...match.plays, { cardId: match.cardId, result }]
  return draw({ ...match, plays }, cards, random)
}

export function pause(match: Match, now: number): Match {
  if (match.phase !== 'playing' || match.endsAt === null) return match
  if (isExpired(match, now)) return endTurn(match)
  return { ...match, phase: 'paused', remainingMs: match.endsAt - now, endsAt: null }
}

export function resume(match: Match, now: number): Match {
  if (match.phase !== 'paused') return match
  return { ...match, phase: 'playing', endsAt: now + match.remainingMs, remainingMs: 0 }
}

export function setResult(match: Match, index: number, result: Result): Match {
  if (match.phase !== 'review') return match
  return {
    ...match,
    plays: match.plays.map((play, i) => (i === index ? { ...play, result } : play)),
  }
}

export function turnPoints(plays: Play[]): { own: number; opponent: number } {
  const count = (result: Result) => plays.filter((play) => play.result === result).length
  return {
    own: count('correct'),
    opponent: count('foul') + Math.max(0, count('skip') - 1),
  }
}

export function winner(match: Match): Team | null {
  const [a, b] = match.scores
  const equalTurns = match.turn > 0 && match.turn % 2 === 0
  if (!equalTurns || a === b || Math.max(a, b) < match.settings.target) return null
  return a > b ? 0 : 1
}

export function confirmTurn(match: Match): Match {
  if (match.phase !== 'review') return match
  const team = currentTeam(match)
  const { own, opponent } = turnPoints(match.plays)
  const scores: Pair<number> = [
    match.scores[0] + (team === 0 ? own : opponent),
    match.scores[1] + (team === 1 ? own : opponent),
  ]
  const next: Match = { ...match, scores, turn: match.turn + 1, plays: [], phase: 'ready' }
  return winner(next) === null ? next : { ...next, phase: 'over' }
}
