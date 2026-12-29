import { load, save } from '../../shared/storage'
import { cards, categories } from '../../shared/words/cards'
import { loadUsed, saveUsed } from '../../shared/words/used'
import { pause } from './match'
import type { Match, Settings } from './match'

const key = 'palavra-vetada:v1'

export interface Saved {
  settings: Settings
  used: string[]
  match: Match | null
}

export const defaultSettings: Settings = {
  teams: ['Time A', 'Time B'],
  seconds: 60,
  target: 20,
  categories: categories.map(({ id }) => id),
}

function isSaved(value: unknown): value is Saved {
  if (typeof value !== 'object' || value === null) return false
  const saved = value as Partial<Saved>
  return (
    Array.isArray(saved.used) &&
    Array.isArray(saved.settings?.teams) &&
    Array.isArray(saved.settings.categories) &&
    typeof saved.settings.seconds === 'number' &&
    typeof saved.settings.target === 'number' &&
    (saved.match === null ||
      (Array.isArray(saved.match?.plays) &&
        Array.isArray(saved.match.scores) &&
        Array.isArray(saved.match.used) &&
        typeof saved.match.phase === 'string'))
  )
}

export function loadSaved(now: number): Saved {
  const saved = load(key, isSaved)
  const used = loadUsed()
  if (!saved) return { settings: defaultSettings, used, match: null }
  const { match } = saved
  if (!match) return { ...saved, used }

  const known = new Set(cards.map((card) => card.id))
  const shown = [...match.plays.map((play) => play.cardId), ...(match.cardId ? [match.cardId] : [])]
  if (!shown.every((id) => known.has(id))) return { ...saved, used, match: null }
  return { ...saved, used, match: pause({ ...match, used }, now) }
}

export function saveGame(saved: Saved): void {
  save(key, saved)
  saveUsed(saved.used)
}
