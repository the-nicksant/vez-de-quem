import { cards } from '../../shared/words/cards'
import type { CategoryId } from '../../shared/words/cards'

export interface Word {
  id: string
  category: CategoryId
  word: string
}

/** Two common meanings: an honest clue about the other one would look like a bluff. */
export const ambiguous = new Set([
  'brasil:quadrilha',
  'brasil:evidencias',
  'brasil:rede',
  'comida:manga',
  'lugares:banco',
  'profissoes-objetos:bateria',
  'profissoes-objetos:pintor',
])

export const words: Word[] = cards
  .filter((card) => !ambiguous.has(card.id))
  .map(({ id, category, word }) => ({ id, category, word }))
