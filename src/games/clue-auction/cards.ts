import { normalize } from '../../shared/text'
import biblia from './decks/biblia.txt?raw'
import coisa from './decks/coisa.txt?raw'
import lugar from './decks/lugar.txt?raw'
import obra from './decks/obra.txt?raw'
import pessoa from './decks/pessoa.txt?raw'

export const clueCount = 8
/** Keeps eight clues on a 320 px wide phone without scrolling. */
export const maxClueLength = 70

export const categories = [
  { id: 'pessoa', name: 'Pessoa' },
  { id: 'lugar', name: 'Lugar' },
  { id: 'coisa', name: 'Coisa' },
  { id: 'obra', name: 'Obra' },
  { id: 'biblia', name: 'Bíblia' },
] as const

export type CategoryId = (typeof categories)[number]['id']

export interface Card {
  id: string
  category: CategoryId
  answer: string
  /** Hardest first. */
  clues: string[]
}

function findProblem(answer: string, clues: string[], sources: string[]): string | null {
  if (clues.length !== clueCount) return `tem ${clues.length} pistas, precisa de ${clueCount}`
  if (new Set(clues.map(normalize)).size !== clueCount) return 'tem pista repetida'
  if (sources.length === 0) return 'não tem fonte'
  const long = clues.find((clue) => clue.length > maxClueLength)
  if (long) return `tem pista com mais de ${maxClueLength} letras: "${long}"`

  const words = (text: string) => normalize(text).split(/[^a-z0-9]+/).filter(Boolean)
  const answerWords = words(answer)
  const secret = answerWords.filter((word) => word.length >= 4 || answerWords.length === 1)
  const leak = clues.find((clue) => words(clue).some((word) => secret.includes(word)))
  return leak ? `entrega a resposta: "${leak}"` : null
}

/**
 * Cards are separated by a blank line: the answer, eight clues from hardest to
 * easiest, then one or more `fonte:` lines. Lines starting with # are ignored.
 */
export function parseDeck(category: CategoryId, text: string): Card[] {
  return text
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== '' && !line.startsWith('#')),
    )
    .filter((lines) => lines.length > 0)
    .map(([answer = '', ...rest]) => {
      const sources = rest.filter((line) => line.startsWith('fonte:'))
      const clues = rest.filter((line) => !line.startsWith('fonte:'))
      const problem = findProblem(answer, clues, sources)
      if (problem) throw new Error(`Carta "${answer}" em ${category} ${problem}`)
      return { id: `${category}:${normalize(answer)}`, category, answer, clues }
    })
}

export const categoryNames = Object.fromEntries(
  categories.map(({ id, name }) => [id, name]),
) as Record<CategoryId, string>

export const cards: Card[] = [
  ...parseDeck('pessoa', pessoa),
  ...parseDeck('lugar', lugar),
  ...parseDeck('coisa', coisa),
  ...parseDeck('obra', obra),
  ...parseDeck('biblia', biblia),
]
