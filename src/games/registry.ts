import type { ComponentType } from 'react'
import { Game as ClueAuction } from './clue-auction/Game'
import { Game as ForbiddenWords } from './forbidden-words/Game'
import { Game as OddOneOut } from './odd-one-out/Game'

export interface GameEntry {
  id: string
  name: string
  description: string
  players: string
  Component: ComponentType
}

export const games: GameEntry[] = [
  {
    id: 'palavra-vetada',
    name: 'Palavra Vetada',
    description: 'Faça seu time adivinhar sem dizer as palavras proibidas.',
    players: '4 ou mais pessoas, 2 times',
    Component: ForbiddenWords,
  },
  {
    id: 'quem-da-menos',
    name: 'Quem dá menos?',
    description: 'Adivinhe com menos pistas que o outro time.',
    players: '2 ou mais pessoas, 2 times',
    Component: ClueAuction,
  },
  {
    id: 'quem-ta-por-fora',
    name: 'Quem tá por fora?',
    description: 'Todos sabem a palavra, menos um. Descubra quem está fingindo.',
    players: '3 a 8 pessoas',
    Component: OddOneOut,
  },
]
