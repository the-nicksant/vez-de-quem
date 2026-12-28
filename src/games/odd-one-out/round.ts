import { drawCard } from '../../shared/draw'
import type { Random } from '../../shared/draw'
import { normalize } from '../../shared/text'
import type { CategoryId } from '../../shared/words/cards'
import type { Word } from './words'

export const minPeople = 3
export const maxPeople = 8

export type Phase = 'pass' | 'view' | 'clues' | 'accuse' | 'caught' | 'judge' | 'escaped' | 'score' | 'over'

export interface Settings {
  /** In seating order. */
  names: string[]
  target: number
  categories: CategoryId[]
}

/** People are identified by their position in `settings.names`. */
export interface Match {
  settings: Settings
  phase: Phase
  scores: number[]
  used: string[]
  wordId: string
  /** The person who does not know the word. */
  out: number
  /** Who gives the first clue. */
  starter: number
  /** Whose turn it is to look at the phone. */
  seat: number
  /** One person is checking the word again, so nobody else gets the phone. */
  again: boolean
  /** After a first tie, the only people who can be accused. */
  tied: number[] | null
}

/** Returns what is wrong with the names, or null. Blank names are not playing. */
export function namesProblem(names: string[]): string | null {
  const playing = names.map((name) => name.trim()).filter(Boolean)
  if (playing.length < minPeople) return `Escreva o nome de pelo menos ${minPeople} pessoas.`
  const plain = playing.map(normalize)
  const repeated = playing.find((_, i) => plain.indexOf(plain[i]!) !== i)
  return repeated ? `Há mais de uma pessoa com o nome ${repeated}. Mude um deles.` : null
}

const pickSeat = (count: number, random: Random) => Math.floor(random() * count)

function deal(
  match: Pick<Match, 'settings' | 'scores' | 'used'>,
  words: Word[],
  random: Random,
): Match {
  const { names, categories } = match.settings
  const pool = words.filter((word) => categories.includes(word.category)).map((word) => word.id)
  const last = match.used.at(-1)
  const { cardId, used } = drawCard(pool, match.used, last ? [last] : [], random)
  return {
    settings: match.settings,
    scores: match.scores,
    phase: 'pass',
    used,
    wordId: cardId,
    // Both draws ignore past rounds. Any fairer order would let people rule someone out.
    out: pickSeat(names.length, random),
    starter: pickSeat(names.length, random),
    seat: 0,
    again: false,
    tied: null,
  }
}

export function createMatch(
  settings: Settings,
  used: string[],
  words: Word[],
  random: Random,
): Match {
  return deal({ settings, scores: settings.names.map(() => 0), used }, words, random)
}

export function look(match: Match): Match {
  return match.phase === 'pass' ? { ...match, phase: 'view' } : match
}

/** The person has finished looking, so the phone moves on. */
export function passOn(match: Match): Match {
  if (match.phase !== 'view') return match
  const last = match.again || match.seat === match.settings.names.length - 1
  if (last) return { ...match, phase: 'clues', again: false }
  return { ...match, phase: 'pass', seat: match.seat + 1 }
}

/** Covers the word without moving on, for example when the phone is locked. */
export function cover(match: Match): Match {
  return match.phase === 'view' ? { ...match, phase: 'pass' } : match
}

export function lookAgain(match: Match, seat: number): Match {
  if (match.phase !== 'clues' || !(seat in match.settings.names)) return match
  return { ...match, phase: 'pass', seat, again: true }
}

/** Someone saw another person's screen. Nobody scores. */
export function redeal(match: Match, words: Word[], random: Random): Match {
  return match.phase === 'clues' ? deal(match, words, random) : match
}

export function startPointing(match: Match): Match {
  return match.phase === 'clues' ? { ...match, phase: 'accuse' } : match
}

export function candidates(match: Match): number[] {
  return match.tied ?? match.settings.names.map((_, seat) => seat)
}

function escape(match: Match): Match {
  return { ...match, phase: 'escaped', scores: add(match.scores, [match.out], 2) }
}

export function accuse(match: Match, seat: number): Match {
  if (match.phase !== 'accuse' || !candidates(match).includes(seat)) return match
  return seat === match.out ? { ...match, phase: 'caught' } : escape(match)
}

/** The first tie limits the accused. A second one lets the person out escape. */
export function tie(match: Match, seats: number[]): Match {
  if (match.phase !== 'accuse') return match
  if (match.tied) return escape(match)
  return seats.length < 2 ? match : { ...match, tied: seats }
}

export function showWord(match: Match): Match {
  return match.phase === 'caught' ? { ...match, phase: 'judge' } : match
}

const add = (scores: number[], seats: number[], points: number) =>
  scores.map((score, seat) => (seats.includes(seat) ? score + points : score))

/** `pointedRight` only matters when the guess was wrong. */
export function judge(match: Match, guessed: boolean, pointedRight: number[]): Match {
  if (match.phase !== 'judge') return match
  const scores = guessed
    ? add(match.scores, [match.out], 2)
    : add(match.scores, pointedRight.filter((seat) => seat !== match.out), 1)
  return finish({ ...match, scores })
}

/** One person alone in the lead, at or above the target. */
export function winner(match: Match): number | null {
  const best = Math.max(...match.scores)
  const leaders = match.scores.filter((score) => score === best)
  return best >= match.settings.target && leaders.length === 1 ? match.scores.indexOf(best) : null
}

export function finish(match: Match): Match {
  if (match.phase !== 'judge' && match.phase !== 'escaped') return match
  return { ...match, phase: winner(match) === null ? 'score' : 'over' }
}

export function nextRound(match: Match, words: Word[], random: Random): Match {
  return match.phase === 'score' ? deal(match, words, random) : match
}

export function rematch(match: Match, words: Word[], random: Random): Match {
  return match.phase === 'over' ? createMatch(match.settings, match.used, words, random) : match
}

/** Seats from the highest score to the lowest. Ties keep the seating order. */
export function ranking(match: Match): number[] {
  return match.scores.map((_, seat) => seat).sort((a, b) => match.scores[b]! - match.scores[a]!)
}
