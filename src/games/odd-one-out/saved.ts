import { load, save } from '../../shared/storage'
import { categories } from '../../shared/words/cards'
import { cover, maxPeople, minPeople } from './round'
import type { Match, Settings } from './round'
import { words } from './words'

const key = 'quem-ta-por-fora:v1'

export interface Saved {
  settings: Settings
  used: string[]
  match: Match | null
}

export const defaultSettings: Settings = {
  names: [],
  target: 5,
  categories: categories.map(({ id }) => id),
}

const phases = ['pass', 'view', 'clues', 'accuse', 'caught', 'judge', 'escaped', 'score', 'over']

function isSettings(value: Partial<Settings> | undefined): boolean {
  return (
    Array.isArray(value?.names) && Array.isArray(value.categories) && typeof value.target === 'number'
  )
}

function isMatch(match: Partial<Match> | undefined): boolean {
  const people = match?.settings?.names?.length ?? 0
  const isSeat = (seat: unknown) => Number.isInteger(seat) && (seat as number) >= 0 && (seat as number) < people
  return (
    isSettings(match?.settings) &&
    people >= minPeople &&
    people <= maxPeople &&
    Array.isArray(match?.scores) &&
    match.scores.length === people &&
    Array.isArray(match.used) &&
    phases.includes(match.phase!) &&
    [match.out, match.starter, match.seat].every(isSeat) &&
    (match.tied === null || (Array.isArray(match.tied) && match.tied.every(isSeat)))
  )
}

function isSaved(value: unknown): value is Saved {
  if (typeof value !== 'object' || value === null) return false
  const saved = value as Partial<Saved>
  return (
    Array.isArray(saved.used) &&
    isSettings(saved.settings) &&
    (saved.match === null || isMatch(saved.match))
  )
}

/** A private screen always comes back covered. */
export function loadSaved(): Saved {
  const saved = load(key, isSaved)
  if (!saved) return { settings: defaultSettings, used: [], match: null }
  const { match } = saved
  if (!match) return saved
  if (!words.some((word) => word.id === match.wordId)) {
    return { ...saved, used: match.used, match: null }
  }
  return { ...saved, match: cover(match) }
}

export function saveGame(saved: Saved): void {
  save(key, saved)
}
