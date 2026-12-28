# Palavra Vetada Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an offline, one-phone party game library with one finished forbidden-words game in Brazilian Portuguese.

**Architecture:** A static React app selects a game from the URL hash. All rules are pure functions in `match.ts`; `Game.tsx` connects them to the screens, clock, storage and phone features. Cards are plain text files bundled at build time.

**Tech Stack:** React 19, TypeScript 7, Vite 8, Vitest, Testing Library, Playwright, vite-plugin-pwa. Node 22.12 or newer.

**Spec:** [Design](../specs/2026-12-28-forbidden-words-design.md)

---

Run all commands from the project folder. In file blocks, the bold path above each block is the file to create or replace in full.

Commit steps apply only if the user agreed to commits when choosing how to run this plan. Do not push or deploy.

## File map

| Path | Responsibility |
|---|---|
| `src/App.tsx`, `src/games/registry.ts` | Library and game selection |
| `src/games/forbidden-words/match.ts` | Rules |
| `src/games/forbidden-words/cards.ts`, `decks/*.txt` | Card parsing and content |
| `src/games/forbidden-words/saved.ts` | Restoring a match safely |
| `src/games/forbidden-words/Game.tsx`, `screens.tsx` | Coordination; display |
| `src/shared/` | Storage, sound, wake lock |
| `e2e/game.spec.ts` | Browser checks at phone size |

### Task 1: Project setup and safe storage

- [ ] **Step 1: Initialize the repository**

```bash
git init -b main
```

- [ ] **Step 2: Create the configuration**

**`package.json`**

```json
{
  "name": "party-games",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "e2e": "playwright test"
  }
}
```

**`.gitignore`**

```text
node_modules
dist
test-results
playwright-report
.DS_Store
```

**`tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": ["vite/client", "node"]
  },
  "include": ["src", "e2e", "*.config.ts"]
}
```

**`vite.config.ts`**

```ts
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [react()],
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'] },
})
```


- [ ] **Step 3: Install dependencies**

```bash
npm i react@^19.3.1 react-dom@^19.3.1
```

```bash
npm i -D vite@^8.4.6 @vitejs/plugin-react@^6.4.0 typescript@^7.1.2 vitest@^5.1.2 jsdom@^31.3.0 @testing-library/react@^16.3.3 @testing-library/dom@^10.4.2 @types/react@^19 @types/react-dom@^19 @types/node@^22
```

- [ ] **Step 4: Write the failing storage test**

**`src/shared/storage.test.ts`**

```ts
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { load, save } from './storage'

const isNumber = (v: unknown): v is number => typeof v === 'number'

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

test('round-trips a value', () => {
  save('k', 3)
  expect(load('k', isNumber)).toBe(3)
})

test('returns null for missing, corrupt and invalid data', () => {
  expect(load('k', isNumber)).toBeNull()
  localStorage.setItem('k', '{oops')
  expect(load('k', isNumber)).toBeNull()
  localStorage.setItem('k', '"text"')
  expect(load('k', isNumber)).toBeNull()
})

test('does not throw when storage is unavailable', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota')
  })
  expect(() => save('k', 1)).not.toThrow()
})
```

- [ ] **Step 5: Run `npm test`.** Expected: FAIL because `./storage` does not exist.

- [ ] **Step 6: Implement storage**

**`src/shared/storage.ts`**

```ts
/** Reads saved JSON. Returns null when it is missing, corrupt or fails validation. */
export function load<T>(key: string, isValid: (value: unknown) => value is T): T | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    return isValid(value) ? value : null
  } catch {
    return null
  }
}

/** Saves JSON. The app keeps working in memory when storage is unavailable. */
export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private mode or full storage: only surviving a refresh is lost.
  }
}
```

- [ ] **Step 7: Run `npm test && npx tsc --noEmit`.** Expected: 3 tests pass, no type errors.

- [ ] **Step 8: Commit**

```bash
git add -A && git commit -m "chore: set up project and safe storage" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

### Task 2: Card format and starter decks

- [ ] **Step 1: Write the failing test**

**`src/games/forbidden-words/cards.test.ts`**

```ts
import { expect, test } from 'vitest'
import { cards, categories, normalize, parseDeck } from './cards'

test('parses cards and ignores blank lines and comments', () => {
  expect(parseDeck('lugares', '# nota\n\nPraia | mar, areia, sol, onda, verão\n')).toEqual([
    {
      id: 'lugares:praia',
      category: 'lugares',
      word: 'Praia',
      forbidden: ['mar', 'areia', 'sol', 'onda', 'verão'],
    },
  ])
})

test.each([
  ['four forbidden words', 'Praia | mar, areia, sol, onda'],
  ['a repeated forbidden word', 'Praia | mar, Mar, sol, onda, verão'],
  ['the word itself', 'Praia | praia, areia, sol, onda, verão'],
  ['no separator', 'Praia mar, areia, sol, onda, verão'],
])('rejects a card with %s', (_name, line) => {
  expect(() => parseDeck('lugares', line)).toThrow('Carta inválida')
})

test('every category has cards and no word appears twice', () => {
  for (const { id } of categories) {
    expect(cards.some((card) => card.category === id)).toBe(true)
  }
  const words = cards.map((card) => normalize(card.word))
  expect(words.filter((word, i) => words.indexOf(word) !== i)).toEqual([])
})
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL because `./cards` does not exist.

- [ ] **Step 3: Add two starter cards per category.** Task 7 completes the decks.

**`src/games/forbidden-words/decks/dia-a-dia.txt`**

```text
Despertador | acordar, hora, cedo, celular, tocar
Guarda-chuva | molhar, tempo, abrir, água, sombrinha
```

**`src/games/forbidden-words/decks/comida.txt`**

```text
Brigadeiro | chocolate, festa, leite condensado, granulado, doce
Pipoca | milho, cinema, estourar, panela, filme
```

**`src/games/forbidden-words/decks/lugares.txt`**

```text
Praia | mar, areia, sol, onda, verão
Aeroporto | avião, voar, viagem, mala, embarque
```

**`src/games/forbidden-words/decks/telas.txt`**

```text
Titanic | navio, iceberg, afundar, Jack, Rose
Novela | capítulo, Globo, atriz, vilã, televisão
```

**`src/games/forbidden-words/decks/brasil.txt`**

```text
Carnaval | samba, fantasia, bloco, fevereiro, desfile
Capivara | animal, roedor, rio, grande, Curitiba
```

**`src/games/forbidden-words/decks/profissoes-objetos.txt`**

```text
Dentista | boca, dor, cárie, escovar, consultório
Tesoura | cortar, papel, cabelo, ponta, lâmina
```

- [ ] **Step 4: Implement the parser**

**`src/games/forbidden-words/cards.ts`**

```ts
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
```

- [ ] **Step 5: Run `npm test && npx tsc --noEmit`.** Expected: 9 tests pass, no type errors.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: add card format and starter decks" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

### Task 3: Match rules

- [ ] **Step 1: Write the failing tests**

**`src/games/forbidden-words/match.test.ts`**

```ts
import { describe, expect, test } from 'vitest'
import type { Card } from './cards'
import {
  confirmTurn, createMatch, currentTeam, endTurn, pause, play, resume, setResult, startTurn,
  tick, turnPoints, winner,
} from './match'
import type { Match, Result, Settings } from './match'

const cards: Card[] = ['a', 'b', 'c', 'd'].map((id) => ({
  id, category: 'comida', word: id, forbidden: ['1', '2', '3', '4', '5'],
}))
const outsider: Card = { ...cards[0]!, id: 'z', category: 'brasil' }
const settings: Settings = { teams: ['A', 'B'], seconds: 60, target: 10, categories: ['comida'] }
const first = () => 0

const start = (match = createMatch(settings)) => startTurn(match, cards, 0, first)
const plays = (...results: Result[]) => results.map((result) => ({ cardId: 'a', result }))
const review = (scores: [number, number], turn: number, ...results: Result[]): Match => ({
  ...createMatch(settings), phase: 'review', scores, turn, plays: plays(...results),
})

describe('turn', () => {
  test('starts with a card from the selected categories and a deadline', () => {
    const match = startTurn(createMatch(settings), [outsider, ...cards], 1000, first)
    expect(match).toMatchObject({ phase: 'playing', cardId: 'a', endsAt: 61_000, used: ['a'] })
  })

  test('each play records the result and shows another card', () => {
    const match = play(start(), 'foul', cards, 1, first)
    expect(match).toMatchObject({ phase: 'playing', cardId: 'b' })
    expect(match.plays).toEqual([{ cardId: 'a', result: 'foul' }])
  })

  test('ends at the deadline and keeps the unresolved card', () => {
    expect(tick(start(), 59_999).phase).toBe('playing')
    const match = tick(start(), 60_000)
    expect(match).toMatchObject({ phase: 'review', cardId: null })
    expect(match.plays).toEqual([{ cardId: 'a', result: 'none' }])
  })

  test('a tap after the deadline does not score', () => {
    const match = play(start(), 'correct', cards, 60_000, first)
    expect(match.plays).toEqual([{ cardId: 'a', result: 'none' }])
  })

  test('pausing preserves the remaining time', () => {
    const paused = pause(start(), 20_000)
    expect(paused).toMatchObject({ phase: 'paused', remainingMs: 40_000, endsAt: null })
    expect(tick(paused, 999_999)).toBe(paused)
    expect(resume(paused, 500_000)).toMatchObject({ phase: 'playing', endsAt: 540_000 })
  })

  test('pausing after the deadline opens the review', () => {
    expect(pause(start(), 60_001).phase).toBe('review')
  })

  test('a paused turn can be ended early', () => {
    expect(endTurn(pause(start(), 1)).phase).toBe('review')
  })
})

describe('deck', () => {
  test('returns cards only after the selection runs out', () => {
    const match = startTurn(createMatch(settings, ['a', 'b', 'c', 'z']), cards, 0, first)
    expect(match.cardId).toBe('d')
    const next = play(match, 'correct', cards, 1, first)
    expect(next.cardId).toBe('a')
    expect(next.used).toEqual(['z', 'd', 'a'])
  })

  test('repeats within a turn only when the turn used every card', () => {
    let match = start()
    for (let i = 0; i < 4; i++) match = play(match, 'correct', cards, 1, first)
    expect(match.plays.map((p) => p.cardId)).toEqual(['a', 'b', 'c', 'd'])
    expect(match.cardId).toBe('a')
  })
})

describe('scoring', () => {
  test('first skip is free; later skips and fouls give points to opponents', () => {
    expect(turnPoints(plays('correct', 'correct', 'skip', 'none'))).toEqual({ own: 2, opponent: 0 })
    expect(turnPoints(plays('skip', 'skip', 'skip', 'foul'))).toEqual({ own: 0, opponent: 3 })
  })

  test('a correction in the review changes what is scored', () => {
    const match = confirmTurn(setResult(review([0, 0], 0, 'foul'), 0, 'correct'))
    expect(match).toMatchObject({ scores: [1, 0], turn: 1, phase: 'ready', plays: [] })
    expect(currentTeam(match)).toBe(1)
  })

  test('credits the second team on its turn', () => {
    expect(confirmTurn(review([0, 0], 1, 'correct', 'foul', 'foul')).scores).toEqual([2, 1])
  })
})

describe('end', () => {
  test('waits for both teams to have the same number of turns', () => {
    const match = confirmTurn(review([9, 0], 0, 'correct'))
    expect(match).toMatchObject({ scores: [10, 0], phase: 'ready' })
    expect(winner(match)).toBeNull()
  })

  test('the higher score wins after equal turns', () => {
    const match = confirmTurn(review([10, 10], 1, 'correct'))
    expect(match.phase).toBe('over')
    expect(winner(match)).toBe(1)
  })

  test('a tie at the target continues', () => {
    expect(confirmTurn(review([10, 9], 1, 'correct')).phase).toBe('ready')
  })
})
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL because `./match` does not exist.

- [ ] **Step 3: Implement the rules**

**`src/games/forbidden-words/match.ts`**

```ts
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
```

- [ ] **Step 4: Run `npm test && npx tsc --noEmit`.** Expected: 24 tests pass, no type errors.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: add match rules" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

### Task 4: Playable game

- [ ] **Step 1: Write the failing component tests**

**`src/games/forbidden-words/Game.test.tsx`**

```tsx
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Game } from './Game'

const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

function startTurn() {
  tap('Começar partida')
  tap('Mostrar carta')
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

test('plays a turn, corrects a result and passes the phone', () => {
  render(<Game />)
  startTurn()
  wait(1000)
  tap('Acertou')
  tap('Acertou') // double tap, ignored
  wait(1000)
  tap('Não pode!')
  wait(60_000)

  expect(screen.getByText('Time A: +1. Time B: +1.')).toBeTruthy()
  const results = screen.getAllByRole('combobox')
  expect(results).toHaveLength(3)
  fireEvent.change(results[1]!, { target: { value: 'correct' } })
  expect(screen.getByText('Time A: +2. Time B: +0.')).toBeTruthy()

  tap('Confirmar pontos')
  expect(screen.getByRole('heading', { name: 'Passe o celular para Time B' })).toBeTruthy()
})

test('hides the card and stops the clock when the phone is locked', () => {
  render(<Game />)
  startTurn()
  wait(10_000)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  hidden.mockRestore()
  wait(120_000)
  expect(screen.getByText(/Faltam 50 segundos/)).toBeTruthy()
  tap('Continuar')
  expect(screen.getByRole('timer').textContent).toBe('50')
})

test('restores an active turn as paused after a refresh', () => {
  render(<Game />)
  startTurn()
  wait(5000)
  cleanup()
  render(<Game />)
  expect(screen.getByRole('heading', { name: 'Jogo pausado' })).toBeTruthy()
})

test('opens setup when saved data is corrupt or refers to a deleted card', () => {
  localStorage.setItem('palavra-vetada:v1', '{"used":[]}')
  render(<Game />)
  startTurn()
  cleanup()
  const saved = JSON.parse(localStorage.getItem('palavra-vetada:v1')!)
  saved.match.cardId = 'comida:apagada'
  localStorage.setItem('palavra-vetada:v1', JSON.stringify(saved))
  render(<Game />)
  expect(screen.getByRole('button', { name: 'Começar partida' })).toBeTruthy()
})

test('requires a category', () => {
  render(<Game />)
  for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box)
  expect(screen.getByRole('alert').textContent).toContain('pelo menos uma')
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Começar partida' }).disabled).toBe(true)
})
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL because `./Game` does not exist.

- [ ] **Step 3: Add sound, wake lock and match restoration**

**`src/shared/sound.ts`**

```ts
let context: AudioContext | null = null

/** Call from a tap: phones only allow sound that a person started. */
export function unlockSound(): void {
  try {
    context ??= new AudioContext()
    void context.resume().catch(() => {})
  } catch {
    // No audio support: the screen change still marks the end of the turn.
  }
}

export function playTimeUp(): void {
  if (!context) return
  for (const delay of [0, 0.25, 0.5]) {
    const start = context.currentTime + delay
    const tone = context.createOscillator()
    const volume = context.createGain()
    tone.type = 'square'
    tone.frequency.value = 440
    volume.gain.setValueAtTime(0.25, start)
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.2)
    tone.connect(volume).connect(context.destination)
    tone.start(start)
    tone.stop(start + 0.2)
  }
}
```

**`src/shared/useWakeLock.ts`**

```ts
import { useEffect } from 'react'

/** Keeps the screen on while active, on phones that support it. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let cancelled = false
    let lock: WakeLockSentinel | null = null
    navigator.wakeLock
      .request('screen')
      .then((granted) => {
        if (cancelled) void granted.release()
        else lock = granted
      })
      .catch(() => {})
    return () => {
      cancelled = true
      void lock?.release()
    }
  }, [active])
}
```

**`src/games/forbidden-words/saved.ts`**

```ts
import { load, save } from '../../shared/storage'
import { cards, categories } from './cards'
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
  if (!saved) return { settings: defaultSettings, used: [], match: null }
  const { match } = saved
  if (!match) return saved

  const known = new Set(cards.map((card) => card.id))
  const shown = [...match.plays.map((play) => play.cardId), ...(match.cardId ? [match.cardId] : [])]
  if (!shown.every((id) => known.has(id))) return { ...saved, used: match.used, match: null }
  return { ...saved, match: pause(match, now) }
}

export function saveGame(saved: Saved): void {
  save(key, saved)
}
```

- [ ] **Step 4: Add the screens**

**`src/games/forbidden-words/screens.tsx`**

```tsx
import { useState } from 'react'
import { categories } from './cards'
import type { Card } from './cards'
import { currentTeam, turnPoints, winner } from './match'
import type { Match, Result, Settings } from './match'

const resultNames: Record<Result, string> = {
  correct: 'Acertou',
  skip: 'Pulou',
  foul: 'Não pode!',
  none: 'Sem resposta',
}

function Choice(props: {
  label: string
  options: number[]
  suffix: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <fieldset>
      <legend>{props.label}</legend>
      <div className="row">
        {props.options.map((option) => (
          <label key={option} className="chip">
            <input
              type="radio"
              name={props.label}
              checked={option === props.value}
              onChange={() => props.onChange(option)}
            />
            {option}
            {props.suffix}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Setup(props: { initial: Settings; onStart: (settings: Settings) => void }) {
  const [settings, setSettings] = useState(props.initial)
  const { teams } = settings

  return (
    <main className="screen">
      <a href="#/">← Jogos</a>
      <h1>Palavra Vetada</h1>
      <details>
        <summary>Como jogar</summary>
        <p>
          Descreva a palavra para o seu time sem dizer nenhuma das cinco palavras proibidas. Também
          não vale dizer parte ou variação delas, soletrar, traduzir ou fazer gestos. Alguém do
          outro time fica ao seu lado, de olho na carta.
        </p>
        <p>
          Acertou: 1 ponto para o seu time. Não pode: 1 ponto para o outro time. O primeiro pulo do
          turno é grátis; cada pulo depois dá 1 ponto para o outro time.
        </p>
      </details>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          props.onStart({
            ...settings,
            teams: [teams[0].trim() || 'Time A', teams[1].trim() || 'Time B'],
          })
        }}
      >
        <label>
          Primeiro time
          <input
            type="text"
            maxLength={20}
            value={teams[0]}
            onChange={(e) => setSettings({ ...settings, teams: [e.target.value, teams[1]] })}
          />
        </label>
        <label>
          Segundo time
          <input
            type="text"
            maxLength={20}
            value={teams[1]}
            onChange={(e) => setSettings({ ...settings, teams: [teams[0], e.target.value] })}
          />
        </label>
        <Choice
          label="Tempo por turno"
          options={[30, 60, 90]}
          suffix="s"
          value={settings.seconds}
          onChange={(seconds) => setSettings({ ...settings, seconds })}
        />
        <Choice
          label="Pontos para vencer"
          options={[10, 20, 30]}
          suffix=""
          value={settings.target}
          onChange={(target) => setSettings({ ...settings, target })}
        />
        <fieldset>
          <legend>Categorias</legend>
          <div className="row">
            {categories.map(({ id, name }) => (
              <label key={id} className="chip">
                <input
                  type="checkbox"
                  checked={settings.categories.includes(id)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      categories: e.target.checked
                        ? [...settings.categories, id]
                        : settings.categories.filter((c) => c !== id),
                    })
                  }
                />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        {settings.categories.length === 0 && <p role="alert">Escolha pelo menos uma categoria.</p>}
        <button className="primary" disabled={settings.categories.length === 0}>
          Começar partida
        </button>
      </form>
    </main>
  )
}

function Score({ match }: { match: Match }) {
  return (
    <dl className="score">
      {([0, 1] as const).map((team) => (
        <div key={team} className={`team-${team}`}>
          <dt>{match.settings.teams[team]}</dt>
          <dd>{match.scores[team]}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Ready(props: { match: Match; onStart: () => void; onQuit: () => void }) {
  const team = currentTeam(props.match)
  const { teams, target } = props.match.settings
  return (
    <main className={`screen center team-${team}`}>
      <Score match={props.match} />
      <h1>Passe o celular para {teams[team]}</h1>
      <p>
        Quem vai descrever segura o celular. Alguém de {teams[team === 0 ? 1 : 0]} fica ao lado para
        fiscalizar.
      </p>
      <button className="primary" onClick={props.onStart}>
        Mostrar carta
      </button>
      <p>Vence quem chegar a {target} pontos.</p>
      <button
        onClick={() => {
          if (window.confirm('Encerrar esta partida? O placar será perdido.')) props.onQuit()
        }}
      >
        Encerrar partida
      </button>
    </main>
  )
}

export function Playing(props: {
  card: Card
  secondsLeft: number
  onPlay: (result: Exclude<Result, 'none'>) => void
  onPause: () => void
}) {
  const { card, secondsLeft } = props
  return (
    <main className="screen playing">
      <header>
        <span className={secondsLeft <= 10 ? 'timer low' : 'timer'} role="timer">
          {secondsLeft}
        </span>
        <button onClick={props.onPause}>Pausar</button>
      </header>
      <section className="card">
        <h1>{card.word}</h1>
        <ul>
          {card.forbidden.map((word) => (
            <li key={word}>{word}</li>
          ))}
        </ul>
      </section>
      <div className="actions">
        <button className="correct" onClick={() => props.onPlay('correct')}>
          Acertou
        </button>
        <button onClick={() => props.onPlay('skip')}>Pular</button>
        <button className="foul" onClick={() => props.onPlay('foul')}>
          Não pode!
        </button>
      </div>
    </main>
  )
}

export function Paused(props: { secondsLeft: number; onResume: () => void; onEnd: () => void }) {
  return (
    <main className="screen center">
      <h1>Jogo pausado</h1>
      <p>Faltam {props.secondsLeft} segundos. A carta está escondida.</p>
      <button className="primary" onClick={props.onResume}>
        Continuar
      </button>
      <button onClick={props.onEnd}>Terminar turno</button>
    </main>
  )
}

export function Review(props: {
  match: Match
  wordOf: (cardId: string) => string
  onChange: (index: number, result: Result) => void
  onConfirm: () => void
}) {
  const { match } = props
  const team = currentTeam(match)
  const { teams } = match.settings
  const points = turnPoints(match.plays)
  return (
    <main className="screen">
      <h1>Fim do tempo!</h1>
      <p>Confira as cartas e corrija o que precisar.</p>
      <ol className="review">
        {match.plays.map((play, index) => {
          const word = props.wordOf(play.cardId)
          return (
            <li key={index}>
              <span>{word}</span>
              <select
                aria-label={`Resultado de ${word}`}
                value={play.result}
                onChange={(e) => props.onChange(index, e.target.value as Result)}
              >
                {Object.entries(resultNames).map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            </li>
          )
        })}
      </ol>
      <p>
        {teams[team]}: +{points.own}. {teams[team === 0 ? 1 : 0]}: +{points.opponent}.
      </p>
      <button className="primary" onClick={props.onConfirm}>
        Confirmar pontos
      </button>
    </main>
  )
}

export function Over(props: { match: Match; onRematch: () => void; onSetup: () => void }) {
  const team = winner(props.match) ?? 0
  return (
    <main className={`screen center team-${team}`}>
      <h1>{props.match.settings.teams[team]} venceu!</h1>
      <Score match={props.match} />
      <button className="primary" onClick={props.onRematch}>
        Jogar de novo
      </button>
      <button onClick={props.onSetup}>Mudar configurações</button>
      <a href="#/">← Jogos</a>
    </main>
  )
}
```

- [ ] **Step 5: Connect the game**

**`src/games/forbidden-words/Game.tsx`**

```tsx
import { useEffect, useRef, useState } from 'react'
import { playTimeUp, unlockSound } from '../../shared/sound'
import { useWakeLock } from '../../shared/useWakeLock'
import { cards } from './cards'
import {
  confirmTurn, createMatch, endTurn, pause, play, resume, setResult, startTurn, tick,
} from './match'
import type { Match, Settings } from './match'
import { loadSaved, saveGame } from './saved'
import { Over, Paused, Playing, Ready, Review, Setup } from './screens'

const doubleTapMs = 400
const cardById = new Map(cards.map((card) => [card.id, card]))
const toSeconds = (ms: number) => Math.max(0, Math.ceil(ms / 1000))

export function Game() {
  const [saved, setSaved] = useState(() => loadSaved(Date.now()))
  const [now, setNow] = useState(() => Date.now())
  const latest = useRef(saved)
  const cardShownAt = useRef(0)
  const { match } = saved

  function commit(next: Match | null, settings: Settings = latest.current.settings) {
    const previous = latest.current
    if (next === previous.match && settings === previous.settings) return
    if (previous.match?.phase === 'playing' && next?.phase === 'review') playTimeUp()
    const used = next?.used ?? previous.match?.used ?? previous.used
    latest.current = { settings, used, match: next }
    // Saved immediately: a phone may freeze the page before React renders again.
    saveGame(latest.current)
    setSaved(latest.current)
  }

  const phase = match?.phase
  useWakeLock(phase === 'playing')

  useEffect(() => {
    if (phase !== 'playing') return
    const timer = setInterval(() => {
      const time = Date.now()
      setNow(time)
      const current = latest.current.match
      if (current) commit(tick(current, time))
    }, 100)
    const pauseNow = () => {
      const current = latest.current.match
      if (current) commit(pause(current, Date.now()))
    }
    const onVisibility = () => {
      if (document.hidden) pauseNow()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', pauseNow)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', pauseNow)
      pauseNow() // Leaving the game, for example with the Back button.
    }
  }, [phase])

  if (!match) {
    return (
      <Setup
        initial={saved.settings}
        onStart={(settings) => commit(createMatch(settings, saved.used), settings)}
      />
    )
  }

  const beginPlaying = (change: (time: number) => Match) => {
    const time = Date.now()
    unlockSound()
    cardShownAt.current = time
    setNow(time)
    commit(change(time))
  }

  switch (match.phase) {
    case 'ready':
      return (
        <Ready
          match={match}
          onStart={() => beginPlaying((time) => startTurn(match, cards, time, Math.random))}
          onQuit={() => commit(null)}
        />
      )
    case 'playing':
      return (
        <Playing
          card={cardById.get(match.cardId!)!}
          secondsLeft={toSeconds(match.endsAt! - now)}
          onPause={() => commit(pause(match, Date.now()))}
          onPlay={(result) => {
            const time = Date.now()
            if (time - cardShownAt.current < doubleTapMs) return
            cardShownAt.current = time
            commit(play(match, result, cards, time, Math.random))
          }}
        />
      )
    case 'paused':
      return (
        <Paused
          secondsLeft={toSeconds(match.remainingMs)}
          onResume={() => beginPlaying((time) => resume(match, time))}
          onEnd={() => commit(endTurn(match))}
        />
      )
    case 'review':
      return (
        <Review
          match={match}
          wordOf={(id) => cardById.get(id)!.word}
          onChange={(index, result) => commit(setResult(match, index, result))}
          onConfirm={() => commit(confirmTurn(match))}
        />
      )
    case 'over':
      return (
        <Over
          match={match}
          onRematch={() => commit(createMatch(match.settings, match.used))}
          onSetup={() => commit(null)}
        />
      )
  }
}
```

- [ ] **Step 6: Run `npm test && npx tsc --noEmit`.** Expected: 29 tests pass, no type errors.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "feat: add playable forbidden-words game" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

### Task 5: Library and visual design

- [ ] **Step 1: Write the failing library test**

**`src/App.test.tsx`**

```tsx
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { App } from './App'

beforeEach(() => {
  localStorage.clear()
  window.location.hash = ''
})
afterEach(cleanup)

test('lists the game and opens it from the URL hash', () => {
  render(<App />)
  const link = screen.getByRole('link', { name: /Palavra Vetada/ })
  expect(link.getAttribute('href')).toBe('#/palavra-vetada')
  act(() => {
    window.location.hash = '#/palavra-vetada'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
  expect(screen.getByRole('button', { name: 'Começar partida' })).toBeTruthy()
})
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL because `./App` does not exist.

- [ ] **Step 3: Add the library and page entry**

**`src/games/registry.ts`**

```ts
import type { ComponentType } from 'react'
import { Game as ForbiddenWords } from './forbidden-words/Game'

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
]
```

**`src/App.tsx`**

```tsx
import { useSyncExternalStore } from 'react'
import { games } from './games/registry'

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function App() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  const game = games.find((g) => hash === `#/${g.id}`)
  if (game) return <game.Component />

  return (
    <main className="screen">
      <h1>Jogos da Galera</h1>
      <p>Um celular, todo mundo junto.</p>
      <ul className="library">
        {games.map((g) => (
          <li key={g.id}>
            <a href={`#/${g.id}`}>
              <strong>{g.name}</strong>
              <span>{g.description}</span>
              <small>{g.players}</small>
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}
```

**`src/main.tsx`**

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

**`index.html`**

```html
<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#201a3d" />
    <meta name="description" content="Jogos para a galera com um celular só." />
    <link rel="icon" href="./logo.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="./apple-touch-icon-180x180.png" />
    <title>Jogos da Galera</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

**`public/logo.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#201a3d"/>
  <rect x="136" y="96" width="240" height="320" rx="32" fill="#fff8e7"/>
  <path d="M190 190l132 132M322 190L190 322" stroke="#e5383b" stroke-width="44" stroke-linecap="round"/>
</svg>
```

- [ ] **Step 4: Add the styles**

**`src/styles.css`**

```css
:root {
  --ink: #201a3d;
  --paper: #fff8e7;
  --yellow: #ffd23f;
  --green: #17633a;
  --red: #b3202a;
  --team-0: #ffb347;
  --team-1: #7bdff2;
  color: var(--paper);
  background: var(--ink);
  font: 18px/1.4 system-ui, sans-serif;
}
* { box-sizing: border-box; }
body { margin: 0; }
h1 { margin: 0; font-size: 2rem; line-height: 1.1; overflow-wrap: anywhere; }
p { margin: 0; }
a { color: inherit; padding: 12px 0; }
:focus-visible { outline: 3px solid var(--yellow); outline-offset: 3px; }

.screen {
  min-height: 100dvh;
  max-width: 520px;
  margin: auto;
  padding: max(20px, env(safe-area-inset-top)) 20px max(20px, env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.center { justify-content: center; text-align: center; }

button, input[type='text'], select {
  min-height: 56px;
  border: 2px solid var(--paper);
  border-radius: 14px;
  padding: 8px 16px;
  color: inherit;
  background: transparent;
  font: inherit;
  touch-action: manipulation;
}
button { font-weight: 700; cursor: pointer; }
button:disabled { opacity: 0.45; }
.primary { background: var(--yellow); border-color: var(--yellow); color: var(--ink); }
option { color: var(--ink); }

form, form > label { display: flex; flex-direction: column; gap: 8px; }
form { gap: 18px; }
fieldset { border: 0; margin: 0; padding: 0; }
legend { padding: 0 0 8px; }
.row { display: flex; flex-wrap: wrap; gap: 8px; }
.chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
  padding: 0 14px;
  border: 2px solid #8d86ad;
  border-radius: 24px;
}
.chip:has(:checked) { border-color: var(--yellow); }
.chip input { accent-color: var(--yellow); }

.library { list-style: none; margin: 0; padding: 0; }
.library a {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 24px;
  border-radius: 20px;
  background: var(--paper);
  color: var(--ink);
  text-decoration: none;
}
.library strong { font-size: 1.6rem; }

.score { display: flex; gap: 12px; margin: 0; }
.score div { flex: 1; min-width: 0; padding: 12px; border-radius: 14px; color: var(--ink); }
.score .team-0 { background: var(--team-0); }
.score .team-1 { background: var(--team-1); }
.score dt { overflow-wrap: anywhere; }
.score dd { margin: 0; font-size: 2.4rem; font-weight: 800; }
.screen.team-0 h1 { color: var(--team-0); }
.screen.team-1 h1 { color: var(--team-1); }

.playing { height: 100dvh; gap: 12px; }
.playing header { display: flex; justify-content: space-between; align-items: center; }
.timer { font-size: 3rem; line-height: 1; font-weight: 800; font-variant-numeric: tabular-nums; }
.timer.low { color: var(--yellow); }
.card {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 20px;
  border-radius: 20px;
  background: var(--paper);
  color: var(--ink);
  text-align: center;
}
.card h1 { font-size: clamp(1.8rem, 10vw, 3rem); padding-bottom: 14px; border-bottom: 4px solid var(--red); }
.card ul { list-style: none; margin: 14px 0 0; padding: 0; font-size: 1.35rem; }
.actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.actions .correct { grid-column: 1 / -1; min-height: 72px; background: var(--green); font-size: 1.4rem; }
.actions .foul { background: var(--red); }

.review { list-style: none; margin: 0; padding: 0; }
.review li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 6px 0; }
.review span { min-width: 0; overflow-wrap: anywhere; }
```

- [ ] **Step 5: Run `npm test && npm run build`.** Expected: 30 tests pass and `dist/` is created.

- [ ] **Step 6: Look at every screen.** Start the dev server and check library, setup, handover, playing, paused, review and winner at 320 x 568 and 390 x 844. Text must not overlap or be cut off, and the word must dominate the playing screen.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "feat: add game library and styles" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

### Task 6: Offline installation and browser tests

- [ ] **Step 1: Install the tools**

```bash
npm i -D vite-plugin-pwa@^2.0.0 @vite-pwa/assets-generator@^1.0.4 @playwright/test@^1.66.1
```

`npm audit` reported 4 moderate advisories here on 2026-12-28, all in the offline plugin's build-time file matching. They do not ship to players. Do not run `npm audit fix --force`, which downgrades the plugin; check for a fixed release instead.

- [ ] **Step 2: Write the browser tests.** They use the installed Google Chrome, so no browser download is needed.

**`playwright.config.ts`**

```ts
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  use: {
    baseURL: 'http://localhost:4173',
    channel: 'chrome',
    viewport: { width: 320, height: 568 },
    hasTouch: true,
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
  },
})
```

**`e2e/game.spec.ts`**

```ts
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function startTurn(page: Page) {
  await page.goto('/')
  await page.getByRole('link', { name: /Palavra Vetada/ }).tap()
  await page.getByRole('button', { name: 'Começar partida' }).tap()
  await page.getByRole('button', { name: 'Mostrar carta' }).tap()
}

test('plays a turn on a small phone without scrolling', async ({ page }) => {
  await startTurn(page)
  const fits = await page.evaluate(() => {
    const card = document.querySelector('.card')!
    const root = document.documentElement
    return (
      root.scrollHeight <= root.clientHeight &&
      root.scrollWidth <= root.clientWidth &&
      card.scrollHeight <= card.clientHeight
    )
  })
  expect(fits).toBe(true)

  await page.waitForTimeout(450) // Past the double-tap guard.
  await page.getByRole('button', { name: 'Acertou' }).tap()
  await page.getByRole('button', { name: 'Pausar' }).tap()
  await page.getByRole('button', { name: 'Terminar turno' }).tap()
  await expect(page.getByText('Time A: +1. Time B: +0.')).toBeVisible()
  await page.getByRole('button', { name: 'Confirmar pontos' }).tap()
  await expect(page.getByRole('heading', { name: 'Passe o celular para Time B' })).toBeVisible()
})

test('leaving with Back pauses the turn', async ({ page }) => {
  await startTurn(page)
  await page.goBack()
  await page.waitForTimeout(1500)
  await page.goForward()
  await expect(page.getByText('Faltam 60 segundos.', { exact: false })).toBeVisible()
})

test('opens offline after the first visit', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('link', { name: /Palavra Vetada/ })).toBeVisible()
})
```

- [ ] **Step 3: Run `npm run e2e`.** Expected: the offline test FAILS by timing out because there is no service worker; the other 2 tests pass.

- [ ] **Step 4: Generate the icons**

```bash
npx pwa-assets-generator --preset minimal-2023 public/logo.svg
```

- [ ] **Step 5: Enable offline support**

**`vite.config.ts`**

```ts
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Jogos da Galera',
        short_name: 'Jogos',
        description: 'Jogos para a galera com um celular só.',
        lang: 'pt-BR',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#201a3d',
        background_color: '#201a3d',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'] },
})
```

- [ ] **Step 6: Run `npm test`, `npx tsc --noEmit` and `npm run e2e`.** Expected: 30 unit tests and 3 browser tests pass, no type errors.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "feat: support offline play" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

### Task 7: Complete the 300-card deck

- [ ] **Step 1: Require full categories.** The minimum is 40 so weak cards can be cut later without breaking the test.

**`src/games/forbidden-words/cards.test.ts`**

```ts
import { expect, test } from 'vitest'
import { cards, categories, normalize, parseDeck } from './cards'

test('parses cards and ignores blank lines and comments', () => {
  expect(parseDeck('lugares', '# nota\n\nPraia | mar, areia, sol, onda, verão\n')).toEqual([
    {
      id: 'lugares:praia',
      category: 'lugares',
      word: 'Praia',
      forbidden: ['mar', 'areia', 'sol', 'onda', 'verão'],
    },
  ])
})

test.each([
  ['four forbidden words', 'Praia | mar, areia, sol, onda'],
  ['a repeated forbidden word', 'Praia | mar, Mar, sol, onda, verão'],
  ['the word itself', 'Praia | praia, areia, sol, onda, verão'],
  ['no separator', 'Praia mar, areia, sol, onda, verão'],
])('rejects a card with %s', (_name, line) => {
  expect(() => parseDeck('lugares', line)).toThrow('Carta inválida')
})

test('every category has at least 40 cards and no word appears twice', () => {
  for (const { id } of categories) {
    expect(cards.filter((card) => card.category === id).length).toBeGreaterThanOrEqual(40)
  }
  const words = cards.map((card) => normalize(card.word))
  expect(words.filter((word, i) => words.indexOf(word) !== i)).toEqual([])
})
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL because each category has only 2 cards.

- [ ] **Step 3: Write one card for every word below.** Keep the starter cards and use the same line format. For each word, choose the five clues a Brazilian adult would say first. Do not list the word itself, near-synonyms of another clue, or trivia few people know. Prefer single words. Write the clues from scratch; do not consult a commercial deck.

**Dia a dia:** Despertador, Guarda-chuva, Trânsito, Fila, Segunda-feira, Boleto, Senha, Wi-Fi, Carregador, Selfie, Fofoca, Ressaca, Academia, Dieta, Faxina, Chinelo, Mochila, Elevador, Vizinho, Sogra, Aniversário, Casamento, Férias, Feriado, Atraso, Preguiça, Soneca, Pesadelo, Banho, Perfume, Espelho, Travesseiro, Geladeira, Micro-ondas, Chave, Carteira, Troco, Promoção, Mudança, Aluguel, Condomínio, Goteira, Apagão, Mosquito, Cachorro, Tatuagem, Bigode, Óculos, Soluço, Cócegas

**Comida:** Brigadeiro, Pipoca, Coxinha, Pão de queijo, Feijoada, Churrasco, Farofa, Vinagrete, Pastel, Caldo de cana, Tapioca, Açaí, Acarajé, Moqueca, Strogonoff, Lasanha, Pizza, Hambúrguer, Cachorro-quente, Batata frita, Sushi, Omelete, Miojo, Arroz, Feijão, Salada, Abacaxi, Banana, Melancia, Jabuticaba, Manga, Coco, Pimenta, Alho, Cebola, Queijo, Presunto, Manteiga, Requeijão, Goiabada, Paçoca, Rapadura, Pudim, Sorvete, Bolo de cenoura, Panetone, Café, Chimarrão, Caipirinha, Guaraná

**Lugares:** Praia, Aeroporto, Hospital, Farmácia, Supermercado, Feira, Shopping, Cinema, Teatro, Museu, Biblioteca, Escola, Universidade, Igreja, Cemitério, Delegacia, Prisão, Tribunal, Banco, Lotérica, Padaria, Restaurante, Boteco, Balada, Motel, Hotel, Acampamento, Fazenda, Floresta, Deserto, Ilha, Cachoeira, Vulcão, Caverna, Montanha, Rodoviária, Metrô, Posto de gasolina, Estacionamento, Oficina, Lavanderia, Salão de beleza, Estádio, Piscina, Parque de diversões, Circo, Zoológico, Aquário, Castelo, Lua

**Filmes e TV:** Titanic, Novela, Harry Potter, Star Wars, Matrix, Jurassic Park, Tubarão, Shrek, Frozen, O Rei Leão, Toy Story, Procurando Nemo, Barbie, Avatar, Homem-Aranha, Batman, Superman, Mulher-Maravilha, Coringa, Pantera Negra, King Kong, Godzilla, Indiana Jones, James Bond, Rocky Balboa, Forrest Gump, E.T., Esqueceram de Mim, Cidade de Deus, Tropa de Elite, O Auto da Compadecida, Central do Brasil, Minha Mãe É uma Peça, Chaves, Os Simpsons, Friends, Game of Thrones, Stranger Things, Round 6, Breaking Bad, Big Brother, MasterChef, Bob Esponja, Pokémon, Scooby-Doo, Turma da Mônica, Jornal, Reality show, Dublador, Legenda

**Brasil:** Carnaval, Capivara, Festa junina, Quadrilha, Saci-Pererê, Curupira, Iara, Boto-cor-de-rosa, Lobisomem, Cristo Redentor, Pão de Açúcar, Copacabana, Amazônia, Pantanal, Lençóis Maranhenses, Cataratas do Iguaçu, Fernando de Noronha, Brasília, Avenida Paulista, Pelourinho, Capoeira, Samba, Forró, Sertanejo, Funk, Bossa nova, Axé, Frevo, Berimbau, Pandeiro, Trio elétrico, Pelé, Ayrton Senna, Marta, Santos Dumont, Tiradentes, Dom Pedro, Lampião, Machado de Assis, Tarsila do Amaral, Silvio Santos, Xuxa, Pix, SUS, CPF, Jogo do bicho, Rede, Havaianas, Tucano, Vira-lata caramelo

**Profissões e objetos:** Dentista, Tesoura, Médico, Enfermeira, Professor, Bombeiro, Policial, Advogado, Juiz, Pedreiro, Eletricista, Encanador, Marceneiro, Mecânico, Motorista, Piloto, Astronauta, Cozinheiro, Garçom, Padeiro, Açougueiro, Cabeleireiro, Manicure, Fotógrafo, Jornalista, Palhaço, Mágico, Detetive, Veterinário, Carteiro, Martelo, Furadeira, Escada, Vassoura, Balde, Ventilador, Televisão, Controle remoto, Relógio, Lanterna, Vela, Isqueiro, Violão, Bateria, Microfone, Binóculo, Bússola, Bicicleta, Paraquedas, Extintor

- [ ] **Step 4: Verify the count**

```bash
cat src/games/forbidden-words/decks/*.txt | grep -c '|'
```

Expected: `300`.

- [ ] **Step 5: Run `npm test`, `npx tsc --noEmit` and `npm run e2e`.** Expected: all pass.

- [ ] **Step 6: Ask the user to review the deck.** Remove or rewrite the cards they reject, then rerun `npm test`.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "content: complete first card deck" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
```

### Task 8: Real phone check

This needs the user and an HTTPS address; wake lock and offline use do not work over a plain local-network address. Ask the user where to host it before publishing anything.

- [ ] **Step 1:** On an iPhone and an Android phone, play one full match with two teams.
- [ ] **Step 2:** Confirm the time-up sound plays with the ringer on.
- [ ] **Step 3:** Confirm the screen stays on for a 90-second turn.
- [ ] **Step 4:** Lock the phone mid-turn. Confirm the card is hidden and the time is preserved.
- [ ] **Step 5:** Add the app to the home screen, enable airplane mode and open it.
- [ ] **Step 6:** Confirm an opponent standing beside the describer can read the card.

## Status and next round

Tasks 1-7 were implemented on 2026-12-28 without the commit steps. During the build, two browser tests were added (a full match, and every card fitting a 320 x 568 screen) along with a compact card style for short phones. The library was later renamed from Jogos da Galera to Vez de Quem?. The source files are now authoritative where they differ from the code above. The user's review of the deck (Task 7, Step 6) and Task 8 are still open.

### Task 9: Visual redesign (done 2026-12-28, lambe-lambe direction)

The original styling was a disposable placeholder that the user rejected. The brief was: start from a new visual direction using the `ui-ux-pro-max` skill, get the user's choice of direction, then restyle every screen. Rules and tests must keep passing, including the card-fit test.
