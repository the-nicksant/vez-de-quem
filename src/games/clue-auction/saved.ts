import { load, save } from '../../shared/storage'
import { pause } from './auction'
import type { Auction, Settings } from './auction'
import { cards } from './cards'

const key = 'quem-da-menos:v1'

export interface Saved {
  settings: Settings
  used: string[]
  auction: Auction | null
}

export const defaultSettings: Settings = { teams: ['Time A', 'Time B'], target: 20 }

function isSaved(value: unknown): value is Saved {
  if (typeof value !== 'object' || value === null) return false
  const { settings, used, auction } = value as Partial<Saved>
  return (
    Array.isArray(used) &&
    Array.isArray(settings?.teams) &&
    typeof settings.target === 'number' &&
    (auction === null ||
      (Array.isArray(auction?.bids) &&
        Array.isArray(auction.scores) &&
        Array.isArray(auction.used) &&
        Array.isArray(auction.settings?.teams) &&
        typeof auction.round === 'number' &&
        typeof auction.shown === 'number' &&
        typeof auction.phase === 'string'))
  )
}

export function loadSaved(now: number): Saved {
  const saved = load(key, isSaved)
  if (!saved) return { settings: defaultSettings, used: [], auction: null }
  const { auction } = saved
  if (!auction) return saved

  const needsCard = auction.phase !== 'ready' && auction.phase !== 'over'
  if (needsCard && !cards.some((card) => card.id === auction.cardId)) {
    return { ...saved, used: auction.used, auction: null }
  }
  return { ...saved, auction: pause(auction, now) }
}

export function saveGame(saved: Saved): void {
  save(key, saved)
}
