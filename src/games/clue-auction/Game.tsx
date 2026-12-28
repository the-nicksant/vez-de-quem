import { useRef, useState } from 'react'
import { Over, Paused } from '../../shared/match-ui'
import { playTimeUp, unlockSound } from '../../shared/sound'
import { useTurnClock } from '../../shared/useTurnClock'
import { useWakeLock } from '../../shared/useWakeLock'
import {
  bid, challenge, confirmRound, createAuction, endProof, pause, resume, reveal, showClue,
  startProof, startRound, swapCard, tick, undo, winner,
} from './auction'
import type { Auction, Settings } from './auction'
import { cards } from './cards'
import { loadSaved, saveGame } from './saved'
import { Bidding, Called, Proving, Ready, Reveal, Setup, Steal } from './screens'

const doubleTapMs = 400
const cardById = new Map(cards.map((card) => [card.id, card]))
const toSeconds = (ms: number) => Math.max(0, Math.ceil(ms / 1000))

export function Game() {
  const [saved, setSaved] = useState(() => loadSaved(Date.now()))
  const [now, setNow] = useState(() => Date.now())
  const latest = useRef(saved)
  const lastTap = useRef(0)
  const { auction } = saved

  function commit(next: Auction | null, settings: Settings = latest.current.settings) {
    const previous = latest.current
    if (next === previous.auction && settings === previous.settings) return
    const used = next?.used ?? previous.auction?.used ?? previous.used
    latest.current = { settings, used, auction: next }
    // Saved immediately: a phone may freeze the page before React renders again.
    saveGame(latest.current)
    setSaved(latest.current)
  }

  /** Applies a tap, unless it is the second half of an accidental double tap. */
  function act(change: (auction: Auction, time: number) => Auction) {
    const time = Date.now()
    const current = latest.current.auction
    if (!current || time - lastTap.current < doubleTapMs) return
    lastTap.current = time
    setNow(time)
    commit(change(current, time))
  }

  const proving = auction?.phase === 'proving'
  useWakeLock(proving)
  useTurnClock(
    proving,
    (time) => {
      setNow(time)
      const current = latest.current.auction
      if (!current) return
      const next = tick(current, time)
      if (current.phase === 'proving' && next.phase === 'steal') playTimeUp()
      commit(next)
    },
    (time) => {
      const current = latest.current.auction
      if (current) commit(pause(current, time))
    },
  )

  if (!auction) {
    return (
      <Setup
        initial={saved.settings}
        onStart={(settings) => {
          lastTap.current = Date.now()
          commit(createAuction(settings, saved.used), settings)
        }}
      />
    )
  }

  const undoTap = () => act(undo)
  if (auction.phase === 'ready') {
    return (
      <Ready
        auction={auction}
        onStart={() => act((a) => startRound(a, cards, Math.random))}
        onQuit={() => commit(null)}
      />
    )
  }
  if (auction.phase === 'over') {
    return (
      <Over
        teams={auction.settings.teams}
        scores={auction.scores}
        winner={winner(auction) ?? 0}
        onRematch={() => act((a) => createAuction(a.settings, a.used))}
        onSetup={() => commit(null)}
      />
    )
  }

  const { answer, category, clues } = cardById.get(auction.cardId!)!
  // Only the reveal receives the answer, so it cannot be found in the page earlier.
  const open = clues.slice(0, auction.shown)

  switch (auction.phase) {
    case 'bidding':
      return (
        <Bidding
          auction={auction}
          category={category}
          clue={clues[0]!}
          onBid={(count) => act((a) => bid(a, count))}
          onChallenge={() => act(challenge)}
          onUndo={undoTap}
          onSwap={() => act((a) => swapCard(a, cards, Math.random))}
        />
      )
    case 'called':
      return (
        <Called
          auction={auction}
          onStart={() => {
            unlockSound()
            act(startProof)
          }}
          onUndo={undoTap}
        />
      )
    case 'proving':
      return (
        <Proving
          auction={auction}
          category={category}
          clues={open}
          secondsLeft={toSeconds(auction.endsAt! - now)}
          onPause={() => act(pause)}
          onNext={() => act(showClue)}
          onAnswer={() => act(endProof)}
        />
      )
    case 'paused':
      return (
        <Paused
          secondsLeft={toSeconds(auction.remainingMs)}
          hidden="As pistas estão escondidas."
          endLabel="Já temos a resposta"
          onResume={() => {
            unlockSound()
            act(resume)
          }}
          onEnd={() => act(endProof)}
        />
      )
    case 'steal':
      return (
        <Steal auction={auction} category={category} clues={open} onReveal={() => act(reveal)} />
      )
    case 'reveal':
      return (
        <Reveal
          auction={auction}
          answer={answer}
          onConfirm={(outcome) => act((a) => confirmRound(a, outcome))}
        />
      )
  }
}
