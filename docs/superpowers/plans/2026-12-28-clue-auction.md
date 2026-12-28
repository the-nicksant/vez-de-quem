# Quem dá menos? Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the clue auction game to Vez de Quem?, with 60 checked cards.

**Architecture:** A new folder with the same shape as the first game: pure rules, a card parser, thin React screens. Code both games need moves to `src/shared/` first, protected by the first game's tests.

**Tech Stack:** React 19, TypeScript 7, Vite 8, Vitest 5, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-28-clue-auction-design.md`

Run commands from the project folder. The code in Tasks 1 to 3 was run in a throwaway copy: typecheck clean, 59 of 59 tests passing. Tasks 4 to 7 describe screens and content by exact behaviour instead of full code, and have not been tried.

Commit after each task only if the user has asked for commits. Pushing and deploying always need the user's go-ahead.

---

### Task 1: Share the rules both games need

**Files:** create `src/shared/{teams,draw,text}.ts` and `src/shared/shared-rules.test.ts`; modify `match.ts`, `cards.ts`, `cards.test.ts` and `screens.tsx` in `src/games/forbidden-words/`.

- [ ] **Step 1: Add the test.** `src/shared/shared-rules.test.ts`

```ts
import { expect, test } from 'vitest'
import { drawCard } from './draw'
import { equalTurnsWinner } from './teams'

const first = () => 0

test('a winner needs equal turns, the target and a lead', () => {
  expect(equalTurnsWinner([20, 3], 3, 20)).toBeNull()
  expect(equalTurnsWinner([19, 3], 4, 20)).toBeNull()
  expect(equalTurnsWinner([21, 21], 4, 20)).toBeNull()
  expect(equalTurnsWinner([20, 22], 4, 20)).toBe(1)
})

test('cards return only when the pool runs out, except those to avoid', () => {
  expect(drawCard(['a', 'b'], ['a'], [], first)).toEqual({ cardId: 'b', used: ['a', 'b'] })
  expect(drawCard(['a', 'b'], ['a', 'b', 'z'], ['a'], first)).toEqual({ cardId: 'b', used: ['a', 'z', 'b'] })
  expect(drawCard(['a'], ['a'], ['a'], first)).toEqual({ cardId: 'a', used: ['a'] })
})
```

- [ ] **Step 2:** Run `npx vitest run src/shared`. Expected: fails, `./draw` not found.
- [ ] **Step 3: Add the shared files.**

`src/shared/teams.ts`

```ts
export type Pair<T> = [T, T]
export type Team = 0 | 1

export function other(team: Team): Team {
  return team === 0 ? 1 : 0
}

/** The leader at or above the target, checked only after equal turns. Null on a tie. */
export function equalTurnsWinner(scores: Pair<number>, turns: number, target: number): Team | null {
  const [a, b] = scores
  if (turns === 0 || turns % 2 !== 0 || a === b || Math.max(a, b) < target) return null
  return a > b ? 0 : 1
}
```

`src/shared/draw.ts`

```ts
export type Random = () => number

/**
 * Draws a card that has not been used. When the pool runs out its cards return,
 * except those in `avoid`, unless nothing else is left.
 */
export function drawCard(
  pool: string[],
  used: string[],
  avoid: string[],
  random: Random,
): { cardId: string; used: string[] } {
  if (pool.length === 0) throw new Error('Nenhuma carta para sortear')
  let available = pool.filter((id) => !used.includes(id))
  if (available.length === 0) {
    used = used.filter((id) => !pool.includes(id) || avoid.includes(id))
    available = pool.filter((id) => !used.includes(id))
  }
  if (available.length === 0) {
    used = used.filter((id) => !pool.includes(id))
    available = pool
  }
  const cardId = available[Math.floor(random() * available.length)]!
  return { cardId, used: [...used, cardId] }
}
```

`src/shared/text.ts`

```ts
/** Lower case without accents, for comparing words and building card IDs. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}
```

- [ ] **Step 4: Move the first game onto them.**
  - `match.ts`: delete its `Pair`, `Team` and `Random` types and import them. In `draw`, keep the category filter and replace everything after it with:

```ts
  const seen = match.plays.map((play) => play.cardId)
  return { ...match, ...drawCard(pool, match.used, seen, random) }
```

  - `match.ts`: the body of `winner` becomes:

```ts
  return equalTurnsWinner(match.scores, match.turn, match.settings.target)
```

  - `cards.ts` and `cards.test.ts`: import `normalize` from `../../shared/text` and delete the local copy.
  - `screens.tsx`: import `other` and `Team` from `../../shared/teams` and delete the local `other`.
- [ ] **Step 5:** Run `npx tsc --noEmit && npm test`. Expected: 38 tests pass (36 existing, 2 new).

### Task 2: Card format

**Files:** create `cards.ts` and `cards.test.ts` in `src/games/clue-auction/`.

- [ ] **Step 1: Add the test.** `src/games/clue-auction/cards.test.ts`

```ts
import { expect, test } from 'vitest'
import { parseDeck } from './cards'

const clues = [
  'Levei cerca de nove anos para ficar pronto.',
  'Sou revestido de pedra-sabão.',
  'Fui inaugurado num 12 de outubro.',
  'Um raio já danificou um dos meus dedos.',
  'Fico a mais de 700 metros de altitude.',
  'Sou uma das novas sete maravilhas do mundo.',
  'Dá para chegar até mim de trenzinho.',
  'Estou de braços abertos sobre o Rio.',
]
const source = 'fonte: https://example.com'
const block = (...lines: string[]) => lines.join('\n')

test('parses cards separated by blank lines and ignores comments', () => {
  const text = `# nota\n\n${block('Cristo Redentor', ...clues, source)}\n\n`
  expect(parseDeck('lugar', text)).toEqual([
    { id: 'lugar:cristo redentor', category: 'lugar', answer: 'Cristo Redentor', clues },
  ])
})

test.each([
  ['seven clues', [...clues.slice(1), source], 'tem 7 pistas'],
  ['a repeated clue', [...clues.slice(1), clues[1]!, source], 'repetida'],
  ['no source', clues, 'não tem fonte'],
  ['a long clue', ['x'.repeat(71), ...clues.slice(1), source], 'mais de 70'],
  ['the answer in a clue', ['Sou um cristo famoso.', ...clues.slice(1), source], 'entrega'],
])('rejects a card with %s', (_name, lines, message) => {
  expect(() => parseDeck('lugar', block('Cristo Redentor', ...lines))).toThrow(message)
})

test('a short one-word answer is also protected', () => {
  expect(() => parseDeck('lugar', block('Lua', 'Sou a lua.', ...clues.slice(1), source))).toThrow('entrega')
})
```

- [ ] **Step 2:** Run `npx vitest run src/games/clue-auction`. Expected: fails, `./cards` not found.
- [ ] **Step 3: Add the parser.** `src/games/clue-auction/cards.ts`

```ts
import { normalize } from '../../shared/text'

export const clueCount = 8
/** Keeps eight clues on a 320 px wide phone without scrolling. */
export const maxClueLength = 70

export type CategoryId = 'pessoa' | 'lugar' | 'coisa' | 'obra'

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
```

- [ ] **Step 4:** Run it again. Expected: 7 tests pass.

### Task 3: Auction rules

**Files:** create `auction.ts` and `auction.test.ts` in `src/games/clue-auction/`.

- [ ] **Step 1: Add the test.** `src/games/clue-auction/auction.test.ts`

```ts
import { describe, expect, test } from 'vitest'
import {
  bid, bidder, challenge, confirmRound, createAuction, endProof, highestAllowed, pause, points,
  prover, resume, reveal, showClue, startProof, startRound, swapCard, tick, undo,
} from './auction'
import type { Auction, Outcome } from './auction'
import type { Card } from './cards'

const cards: Card[] = ['a', 'b', 'c'].map((id) => ({
  id, category: 'coisa', answer: id, clues: ['1', '2', '3', '4', '5', '6', '7', '8'],
}))
const first = () => 0
const start = (extra: Partial<Auction> = {}) =>
  startRound({ ...createAuction({ teams: ['A', 'B'], target: 20 }), ...extra }, cards, first)
const bids = (auction: Auction, ...list: number[]) => list.reduce(bid, auction)
const proving = (...list: number[]) => startProof(challenge(bids(start(), ...list)), 0)
const finish = (auction: Auction, outcome: Outcome) => confirmRound(reveal(endProof(auction)), outcome)

describe('auction', () => {
  test('teams alternate and each bid must be lower', () => {
    const opened = bids(start(), 5)
    expect(bidder(opened)).toBe(1)
    expect(highestAllowed(opened)).toBe(4)
    expect(bid(opened, 5)).toBe(opened)
    expect(bid(opened, 0)).toBe(opened)
    expect(bids(opened, 3)).toMatchObject({ bids: [5, 3], phase: 'bidding' })
  })

  test('the other team opens the next round', () => {
    expect(bidder(start({ round: 1 }))).toBe(1)
  })

  test('a challenge makes the last bidder prove it, but needs a bid', () => {
    expect(challenge(start()).phase).toBe('bidding')
    const called = challenge(bids(start(), 5, 3))
    expect(called.phase).toBe('called')
    expect(prover(called)).toBe(1)
  })

  test('a bid of 1 ends the auction', () => {
    const called = bids(start(), 1)
    expect(called.phase).toBe('called')
    expect(prover(called)).toBe(0)
  })

  test('undo takes back one step', () => {
    expect(undo(challenge(bids(start(), 5, 3)))).toMatchObject({ phase: 'bidding', bids: [5, 3] })
    expect(undo(bids(start(), 5, 3))).toMatchObject({ phase: 'bidding', bids: [5] })
    expect(undo(bids(start(), 5, 1))).toMatchObject({ phase: 'bidding', bids: [5] })
    expect(undo(proving(5)).phase).toBe('proving')
  })

  test('a card can be swapped only before the first bid', () => {
    expect(swapCard(start(), cards, first)).toMatchObject({ cardId: 'b', used: ['a', 'b'] })
    expect(swapCard(bids(start(), 5), cards, first).cardId).toBe('a')
  })
})

describe('proof', () => {
  test('shows no more clues than the bid', () => {
    const auction = showClue(showClue(showClue(proving(3), 1), 2), 3)
    expect(auction.shown).toBe(3)
  })

  test('time running out moves to the steal without showing another clue', () => {
    expect(tick(proving(3), 59_999).phase).toBe('proving')
    expect(tick(proving(3), 60_000).phase).toBe('steal')
    expect(showClue(proving(3), 60_000)).toMatchObject({ phase: 'steal', shown: 1 })
  })

  test('pausing keeps the time left', () => {
    const paused = pause(proving(3), 20_000)
    expect(paused).toMatchObject({ phase: 'paused', remainingMs: 40_000, endsAt: null })
    expect(resume(paused, 100_000)).toMatchObject({ phase: 'proving', endsAt: 140_000 })
    expect(pause(proving(3), 60_000).phase).toBe('steal')
  })
})

describe('scoring', () => {
  test.each([[1, 8], [3, 6], [8, 1]])('a bid of %i is worth %i', (clues, value) => {
    const auction = bids(start(), clues)
    expect(points(auction, 'prover')).toEqual({ prover: value, rival: 0 })
    expect(points(auction, 'rival')).toEqual({ prover: 0, rival: value })
    expect(points(auction, 'nobody')).toEqual({ prover: 0, rival: 1 })
  })

  test('points go to the right team and the next round is clean', () => {
    expect(finish(proving(5, 3), 'prover')).toMatchObject({
      scores: [0, 6], round: 1, phase: 'ready', cardId: null, bids: [], shown: 1,
    })
    expect(finish(proving(5, 3), 'rival').scores).toEqual([6, 0])
    expect(finish(proving(5, 3), 'nobody').scores).toEqual([1, 0])
  })

  test('the match ends only after equal rounds and without a tie', () => {
    const end = (scores: [number, number], round: number) =>
      confirmRound({ ...proving(8), phase: 'reveal', scores, round }, 'nobody')
    expect(end([25, 0], 2).phase).toBe('ready')
    expect(end([25, 0], 3).phase).toBe('over')
    expect(end([20, 21], 3).phase).toBe('ready') // 21 x 21
  })
})
```

- [ ] **Step 2:** Run `npx vitest run src/games/clue-auction`. Expected: fails, `./auction` not found.
- [ ] **Step 3: Add the rules.** `src/games/clue-auction/auction.ts`

```ts
import { drawCard } from '../../shared/draw'
import type { Random } from '../../shared/draw'
import { equalTurnsWinner } from '../../shared/teams'
import type { Pair, Team } from '../../shared/teams'
import { clueCount } from './cards'
import type { Card } from './cards'

export const proofMs = 60_000

export type Phase =
  | 'ready' | 'bidding' | 'called' | 'proving' | 'paused' | 'steal' | 'reveal' | 'over'
export type Outcome = 'prover' | 'rival' | 'nobody'

export interface Settings {
  teams: Pair<string>
  target: number
}

export interface Auction {
  settings: Settings
  phase: Phase
  scores: Pair<number>
  /** Completed rounds. Even: team 0 opens. Odd: team 1 opens. */
  round: number
  cardId: string | null
  /** Bids in order. Teams alternate, starting with the team that opens. */
  bids: number[]
  /** Clues on screen. The first is always open. */
  shown: number
  used: string[]
  /** Timestamp when the proof ends, only while proving. */
  endsAt: number | null
  /** Time left, only while paused. */
  remainingMs: number
}

export function createAuction(settings: Settings, used: string[] = []): Auction {
  return {
    settings, phase: 'ready', scores: [0, 0], round: 0, cardId: null,
    bids: [], shown: 1, used, endsAt: null, remainingMs: 0,
  }
}

/** The team that must bid or challenge now. */
export function bidder(auction: Auction): Team {
  return (auction.round + auction.bids.length) % 2 === 0 ? 0 : 1
}

/** The team that made the lowest bid and has to prove it. */
export function prover(auction: Auction): Team {
  return bidder(auction) === 0 ? 1 : 0
}

export function lowestBid(auction: Auction): number | null {
  return auction.bids.at(-1) ?? null
}

export function highestAllowed(auction: Auction): number {
  return (lowestBid(auction) ?? clueCount + 1) - 1
}

function draw(auction: Auction, cards: Card[], random: Random): Auction {
  const avoid = auction.cardId ? [auction.cardId] : []
  return { ...auction, ...drawCard(cards.map((card) => card.id), auction.used, avoid, random) }
}

export function startRound(auction: Auction, cards: Card[], random: Random): Auction {
  if (auction.phase !== 'ready') return auction
  return draw({ ...auction, phase: 'bidding', bids: [], shown: 1 }, cards, random)
}

export function swapCard(auction: Auction, cards: Card[], random: Random): Auction {
  if (auction.phase !== 'bidding' || auction.bids.length > 0) return auction
  return draw(auction, cards, random)
}

export function bid(auction: Auction, clues: number): Auction {
  const allowed = Number.isInteger(clues) && clues >= 1 && clues <= highestAllowed(auction)
  if (auction.phase !== 'bidding' || !allowed) return auction
  // Nobody can go below 1, so that bid ends the auction.
  return { ...auction, bids: [...auction.bids, clues], phase: clues === 1 ? 'called' : 'bidding' }
}

export function challenge(auction: Auction): Auction {
  if (auction.phase !== 'bidding' || auction.bids.length === 0) return auction
  return { ...auction, phase: 'called' }
}

/** Takes back the last bid or challenge, before any new clue is shown. */
export function undo(auction: Auction): Auction {
  const { phase, bids } = auction
  if (phase === 'called' && lowestBid(auction) !== 1) return { ...auction, phase: 'bidding' }
  if ((phase === 'called' || phase === 'bidding') && bids.length > 0) {
    return { ...auction, phase: 'bidding', bids: bids.slice(0, -1) }
  }
  return auction
}

export function startProof(auction: Auction, now: number): Auction {
  if (auction.phase !== 'called') return auction
  return { ...auction, phase: 'proving', endsAt: now + proofMs }
}

/** The proving team has answered, or its time is up. */
export function endProof(auction: Auction): Auction {
  if (auction.phase !== 'proving' && auction.phase !== 'paused') return auction
  return { ...auction, phase: 'steal', endsAt: null, remainingMs: 0 }
}

export function tick(auction: Auction, now: number): Auction {
  const expired = auction.endsAt !== null && now >= auction.endsAt
  return auction.phase === 'proving' && expired ? endProof(auction) : auction
}

export function showClue(auction: Auction, now: number): Auction {
  const current = tick(auction, now)
  if (current.phase !== 'proving' || current.shown >= (lowestBid(current) ?? 0)) return current
  return { ...current, shown: current.shown + 1 }
}

export function pause(auction: Auction, now: number): Auction {
  const current = tick(auction, now)
  if (current.phase !== 'proving' || current.endsAt === null) return current
  return { ...current, phase: 'paused', remainingMs: current.endsAt - now, endsAt: null }
}

export function resume(auction: Auction, now: number): Auction {
  if (auction.phase !== 'paused') return auction
  return { ...auction, phase: 'proving', endsAt: now + auction.remainingMs, remainingMs: 0 }
}

export function reveal(auction: Auction): Auction {
  return auction.phase === 'steal' ? { ...auction, phase: 'reveal' } : auction
}

export function points(auction: Auction, outcome: Outcome): { prover: number; rival: number } {
  const value = clueCount + 1 - (lowestBid(auction) ?? clueCount)
  if (outcome === 'prover') return { prover: value, rival: 0 }
  return { prover: 0, rival: outcome === 'rival' ? value : 1 }
}

export function winner(auction: Auction): Team | null {
  return equalTurnsWinner(auction.scores, auction.round, auction.settings.target)
}

export function confirmRound(auction: Auction, outcome: Outcome): Auction {
  if (auction.phase !== 'reveal') return auction
  const earned = points(auction, outcome)
  const team = prover(auction)
  const scores: Pair<number> = [
    auction.scores[0] + (team === 0 ? earned.prover : earned.rival),
    auction.scores[1] + (team === 1 ? earned.prover : earned.rival),
  ]
  const next: Auction = {
    ...auction, scores, round: auction.round + 1, phase: 'ready', cardId: null, bids: [], shown: 1,
  }
  return winner(next) === null ? next : { ...next, phase: 'over' }
}
```

- [ ] **Step 4:** Run `npx tsc --noEmit && npm test`. Expected: 59 tests pass.

### Task 4: Share the screens and clock both games need

**Files:** create `src/shared/match-ui.tsx` and `src/shared/useTurnClock.ts`; modify `Game.tsx` and `screens.tsx` in `src/games/forbidden-words/`.

This only moves code. Markup, class names and text stay identical.

- [ ] **Step 1:** Move these from `screens.tsx` to `match-ui.tsx`:
  - `Choice`, unchanged.
  - `TeamFields({ teams, onChange })`: the two labelled name inputs. Export `teamNames(teams)`, which trims and applies `Time A` and `Time B`.
  - `Score({ teams, scores })`.
  - `QuitScreen({ onStay, onQuit })`: the black "Encerrar a partida?" screen.
  - `Paused({ secondsLeft, hidden, endLabel, onResume, onEnd })`. The first game passes `hidden="A carta está escondida."` and `endLabel="Terminar turno"`.
  - `Over({ teams, scores, winner, onRematch, onSetup })`.
- [ ] **Step 2:** Move the `phase === 'playing'` effect from `Game.tsx` to `useTurnClock(active, onTick, onPause)`. It calls `onTick(time)` every 100 ms and `onPause(time)` when the page is hidden, on `pagehide`, and on cleanup. Callbacks are captured when the clock starts, so callers must read state from a ref, as `Game.tsx` already does with `latest`.
- [ ] **Step 3:** Run `npx tsc --noEmit && npm test`, and `npm run e2e` in parallel. Expected: 59 unit and 11 browser tests pass with no test edited.

### Task 5: Playable game with sample cards

**Files:** create `saved.ts`, `Game.tsx`, `screens.tsx`, `Game.test.tsx` and `decks/{pessoa,lugar,coisa,obra}.txt` in `src/games/clue-auction/`; modify `cards.ts`, `src/games/registry.ts`, `src/App.test.tsx` and `src/styles.css`.

- [ ] **Step 1: Sample cards.** Write the first three cards of each list in Task 6, following its checking steps. In `cards.ts`, import the four files with `?raw` and export `cards` and `categoryNames` (`Pessoa`, `Lugar`, `Coisa`, `Obra`).
- [ ] **Step 2: Failing component tests** in `Game.test.tsx`, with fake timers, waiting 500 ms between taps:
  - Time A bids 5, Time B bids 3, Time A taps `Prova!`: the proof belongs to Time B, `Próxima pista` works twice and then disappears. Picking Time B gives it 6 points, and Time B opens the next round.
  - The same auction with Time A picked gives Time A 6; `Ninguém` gives Time A 1.
  - After a bid of 5, buttons 5 to 8 are disabled and 1 to 4 are not.
  - `Desfazer` after `Prova!` returns to bidding with the same bid.
  - Two quick taps on `Próxima pista` show one clue.
  - The answer is not in `document.body.textContent` in any phase before the reveal.
  - Locking the phone at 10 seconds pauses with 50 left and no clue in the page.
  - A refresh during the proof returns paused; a refresh during bidding keeps the bids.
  - Corrupt data, or a match whose card no longer exists, opens setup.
- [ ] **Step 3: Storage.** `saved.ts` follows the first game's file: key `quem-da-menos:v1`, target 20, validation of every array and of `phase`, discarding a match with an unknown card, and `pause(match, now)` on load.
- [ ] **Step 4: Screens and `Game.tsx`** as in the spec's interface table. In `Game.tsx`, one `act(change)` function ignores taps within 400 ms of the last accepted tap, then commits. `useWakeLock` and `useTurnClock` run while proving; `playTimeUp` sounds only when the clock ends the proof, not when the team answers early. `unlockSound` is called from `Começar` and `Continuar`.
- [ ] **Step 5: Register it** as `quem-da-menos`, "Quem dá menos?", "Adivinhe com menos pistas que o outro time.", "2 ou mais pessoas, 2 times". Add its link to `App.test.tsx`.
- [ ] **Step 6:** Run `npx tsc --noEmit && npm test`. Expected: all pass.
- [ ] **Step 7: Look at it.** Use the ui-ux-pro-max skill. Capture every screen at 320 × 568 and 390 × 844 and fix what looks weak before writing the other cards. Show the user the captures.

### Task 6: The 60 cards

**Files:** the four deck files; modify `cards.test.ts`.

- [ ] **Step 1: Deck test.** Every category has 15 cards and no answer appears twice, compared with `normalize`. Expected: fails with 3 per category.
- [ ] **Step 2: Write the cards** from this list:

| Pessoa | Lugar | Coisa | Obra |
|---|---|---|---|
| Pelé | Cristo Redentor | Bicicleta | Cidade de Deus |
| Ayrton Senna | Cataratas do Iguaçu | Guarda-chuva | O Auto da Compadecida |
| Santos Dumont | Fernando de Noronha | Café | Central do Brasil |
| Machado de Assis | Brasília | Chocolate | Titanic |
| Carmen Miranda | Rio Amazonas | Berimbau | O Rei Leão |
| Marta | Machu Picchu | Geladeira | Chaves |
| Albert Einstein | Torre Eiffel | Relógio | Harry Potter |
| Cleópatra | Muralha da China | Xadrez | Dom Casmurro |
| Frida Kahlo | Veneza | Pix | O Pequeno Príncipe |
| Charles Chaplin | Antártida | Espelho | Garota de Ipanema |
| Marie Curie | Lua | Capivara | Aquarela do Brasil |
| Leonardo da Vinci | Maracanã | Abelha | Os Simpsons |
| Oscar Niemeyer | Pelourinho | Polvo | Star Wars |
| Dom Pedro II | Japão | Arco-íris | Turma da Mônica |
| Michael Jackson | Lençóis Maranhenses | Papel | Dom Quixote |

- [ ] **Step 3: Check every clue.** Open a source for each card, confirm all eight clues in it, and record its address in a `fonte:` line. Add another source for anything the first does not cover. Replace a clue that cannot be confirmed; never keep it from memory. Write clues in your own words.
- [ ] **Step 4: Read each card as a player.** Clue 1 must fit the answer without giving it away, difficulty must fall steadily, and clue 8 must be easy. No clue may be true of a more obvious answer by the time clue 8 is read.
- [ ] **Step 5:** Run `npm test`. Expected: all pass.
- [ ] **Step 6:** Give the user all 60 cards to review, naming any clue that sources disagree about.

### Task 7: Check the finished game

**Files:** create `e2e/clue-auction.spec.ts`; modify `README.md` and `docs/screenshot.png`.

- [ ] **Step 1: Browser tests** at 320 × 568: a match to 10 points with a winner and rematch; opening the game offline; Back during the proof pauses it; and, for each deck, every card with eight clues open. The card test restores a paused match with `bids: [8]` and `shown: 8`, continues it, and checks that the page does not scroll, no clue is cut off, and the buttons are inside the screen. It then checks the steal and reveal screens the same way.
- [ ] **Step 2:** Run typecheck, unit and browser tests in parallel. Expected: all pass, including Palavra Vetada's.
- [ ] **Step 3:** Add the rules and the card format to the README, and retake its screenshot, since the home screen now lists two games.
- [ ] **Step 4:** Give the user a local address to try on a phone. Commit, push or deploy only when asked.
