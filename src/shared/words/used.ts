import { load, save } from '../storage'

/** Shared by every game that uses these words, so a word seen in one does not return in the other. */
const key = 'palavras-usadas:v1'

/** Before this list existed, each game saved its own. */
const oldKeys = ['palavra-vetada:v1', 'quem-ta-por-fora:v1']

const isList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((id) => typeof id === 'string')

const hasUsed = (value: unknown): value is { used: string[] } =>
  typeof value === 'object' && value !== null && isList((value as { used?: unknown }).used)

export function loadUsed(): string[] {
  const shared = load(key, isList)
  if (shared) return shared
  return [...new Set(oldKeys.flatMap((oldKey) => load(oldKey, hasUsed)?.used ?? []))]
}

export function saveUsed(used: string[]): void {
  save(key, used)
}
