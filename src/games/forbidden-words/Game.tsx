import { useEffect, useRef, useState } from 'react'
import { playTimeUp, unlockSound } from '../../shared/sound'
import { useWakeLock } from '../../shared/useWakeLock'
import { cards } from './cards'
import {
  confirmTurn, createMatch, currentTeam, endTurn, pause, play, resume, setResult, startTurn, tick,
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
          team={currentTeam(match)}
          previous={match.plays.at(-1)?.result}
          secondsLeft={toSeconds(match.endsAt! - now)}
          totalSeconds={match.settings.seconds}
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
