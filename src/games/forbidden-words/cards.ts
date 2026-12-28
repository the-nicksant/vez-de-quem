import brasil from './decks/brasil.txt?raw'
import comida from './decks/comida.txt?raw'
import diaADia from './decks/dia-a-dia.txt?raw'
import lugares from './decks/lugares.txt?raw'
import profissoesObjetos from './decks/profissoes-objetos.txt?raw'
import telas from './decks/telas.txt?raw'

export const categories = [
  { id: 'dia-a-dia', name: 'Dia a dia' },
  { id: 'comida', name: 'Comida' },
  { id: 'lugares', name: 'Lugares' },
  { id: 'telas', name: 'Filmes e TV' },
  { id: 'brasil', name: 'Brasil' },
  { id: 'profissoes-objetos', name: 'Profissões e objetos' },
] as const

export type CategoryId = (typeof categories)[number]['id']

export interface Card {
  id: string
  category: CategoryId
  word: string
  forbidden: string[]
}

export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/** One card per line: `Palavra | proibida 1, proibida 2, proibida 3, proibida 4, proibida 5` */
export function parseDeck(category: CategoryId, text: string): Card[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
    .map((line) => {
      const [word = '', list = '', ...extra] = line.split('|').map((part) => part.trim())
      const forbidden = list.split(',').map((item) => item.trim()).filter(Boolean)
      const distinct = new Set([word, ...forbidden].map(normalize))
      if (!word || extra.length > 0 || forbidden.length !== 5 || distinct.size !== 6) {
        throw new Error(`Carta inválida em ${category}: "${line}"`)
      }
      return { id: `${category}:${normalize(word)}`, category, word, forbidden }
    })
}

export const cards: Card[] = [
  ...parseDeck('dia-a-dia', diaADia),
  ...parseDeck('comida', comida),
  ...parseDeck('lugares', lugares),
  ...parseDeck('telas', telas),
  ...parseDeck('brasil', brasil),
  ...parseDeck('profissoes-objetos', profissoesObjetos),
]
