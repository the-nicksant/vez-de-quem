import { useRef, useState } from 'react'
import { useTurnClock } from '../../shared/useTurnClock'
import { useWakeLock } from '../../shared/useWakeLock'
import { categories } from '../../shared/words/cards'
import {
  accuse, cover, createMatch, finish, judge, look, lookAgain, nextRound, outsOfGroup, passOn, redeal,
  rematch, showWord, startPointing, tie,
} from './round'
import type { Match, Settings } from './round'
import { loadSaved, saveGame } from './saved'
import { Accuse, Caught, Clues, Escaped, Judge, Over, Pass, Scores, Setup, View } from './screens'
import { words } from './words'

const doubleTapMs = 400
const wordById = new Map(words.map((word) => [word.id, word]))
const categoryNames = new Map<string, string>(categories.map(({ id, name }) => [id, name]))
const ignoreTick = () => {}

export function Game() {
  const [saved, setSaved] = useState(loadSaved)
  const latest = useRef(saved)
  const lastTap = useRef(0)
  const { match } = saved

  function commit(next: Match | null, settings: Settings = latest.current.settings) {
    const previous = latest.current
    if (next === previous.match && settings === previous.settings) return
    const used = next?.used ?? previous.match?.used ?? previous.used
    const outs = next?.outs ?? previous.match?.outs ?? previous.outs
    latest.current = { settings, used, outs, match: next }
    // Saved immediately: a phone may freeze the page before React renders again.
    saveGame(latest.current)
    setSaved(latest.current)
  }

  /** Applies a tap, unless it is the second half of an accidental double tap. */
  function act(change: (match: Match) => Match) {
    const time = Date.now()
    const current = latest.current.match
    if (!current || time - lastTap.current < doubleTapMs) return
    lastTap.current = time
    commit(change(current))
  }

  useWakeLock(match?.phase === 'pass' || match?.phase === 'view')
  // Only its interruption signal matters here: a locked phone must not show the word later.
  useTurnClock(match?.phase === 'view', ignoreTick, () => {
    const current = latest.current.match
    if (current) commit(cover(current))
  })

  if (!match) {
    return (
      <Setup
        initial={saved.settings}
        onStart={(settings) => {
          lastTap.current = Date.now()
          const outs = outsOfGroup(settings.names, { names: saved.settings.names, outs: saved.outs })
          commit(createMatch(settings, saved.used, words, Math.random, outs), settings)
        }}
      />
    )
  }

  const quit = () => commit(null)
  const { word, category: categoryId } = wordById.get(match.wordId)!
  const category = categoryNames.get(categoryId)!

  // The word is given only to the private screen and to the ones after the last guess.
  switch (match.phase) {
    case 'pass':
      return (
        <Pass key={match.seat} match={match} onLook={() => act(look)} onQuit={quit} />
      )
    case 'view':
      return (
        <View
          category={category}
          word={match.seat === match.out ? null : word}
          onHide={() => act(passOn)}
        />
      )
    case 'clues':
      return (
        <Clues
          match={match}
          category={category}
          onPoint={() => act(startPointing)}
          onAgain={(seat) => act((m) => lookAgain(m, seat))}
          onCancel={() => act((m) => redeal(m, words, Math.random))}
        />
      )
    case 'accuse':
      return (
        <Accuse
          match={match}
          onAccuse={(seat) => act((m) => accuse(m, seat))}
          onTie={(seats) => act((m) => tie(m, seats))}
        />
      )
    case 'caught':
      return <Caught match={match} category={category} onShow={() => act(showWord)} />
    case 'judge':
      return (
        <Judge
          match={match}
          word={word}
          onConfirm={(guessed, right) => act((m) => judge(m, guessed, right))}
        />
      )
    case 'escaped':
      return <Escaped match={match} word={word} onNext={() => act(finish)} />
    case 'score':
      return (
        <Scores
          match={match}
          onNext={() => act((m) => nextRound(m, words, Math.random))}
          onQuit={quit}
        />
      )
    case 'over':
      return (
        <Over
          match={match}
          onRematch={() => act((m) => rematch(m, words, Math.random))}
          onSetup={quit}
        />
      )
  }
}
