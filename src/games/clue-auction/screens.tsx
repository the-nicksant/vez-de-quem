import { useState } from 'react'
import { CategoryPicker } from '../../shared/CategoryPicker'
import { FitText, splitLines } from '../../shared/FitText'
import { Choice, QuitScreen, Score, TeamFields, teamNames } from '../../shared/match-ui'
import { other } from '../../shared/teams'
import { bidder, highestAllowed, lowestBid, points, proofMs, prover } from './auction'
import type { Auction, Outcome, Settings } from './auction'
import { categories, categoryNames, clueCount } from './cards'
import type { CategoryId } from './cards'

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const clueText = (n: number) => count(n, 'pista', 'pistas')
const pointText = (n: number) => count(n, 'ponto', 'pontos')

export function Setup(props: { initial: Settings; onStart: (settings: Settings) => void }) {
  const [settings, setSettings] = useState(props.initial)
  return (
    <main className="screen">
      <a className="back" href="#/">
        ← Jogos
      </a>
      <h1>
        <FitText lines={['Quem dá', 'menos?']} />
      </h1>
      <details>
        <summary>Como jogar</summary>
        <p>
          Cada carta esconde uma pessoa, um lugar, uma coisa, uma obra (filme, série, livro ou
          música) ou algo da Bíblia. Todos veem a primeira de oito pistas. Os times se revezam dizendo com quantas pistas acertam, sempre menos que o
          lance anterior.
        </p>
        <p>
          Quem duvidar diz “Prova!”. O outro time abre só as pistas que pediu e tem 60 segundos para
          dar uma resposta. Depois, o time que duvidou pode roubar com uma resposta diferente.
        </p>
        <p>
          Quanto menos pistas, mais pontos: com 1 pista são 8, com 8 pistas é 1. Quem rouba leva os
          mesmos pontos. Se ninguém acertar, o time que duvidou ganha 1.
        </p>
      </details>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          props.onStart({ ...settings, teams: teamNames(settings.teams) })
        }}
      >
        <TeamFields
          teams={settings.teams}
          onChange={(teams) => setSettings({ ...settings, teams })}
        />
        <Choice
          label="Pontos para vencer"
          options={[10, 20, 30]}
          suffix=""
          value={settings.target}
          onChange={(target) => setSettings({ ...settings, target })}
        />
        <CategoryPicker
          categories={categories}
          selected={settings.categories}
          onChange={(selected) => setSettings({ ...settings, categories: selected })}
        />
        <button className="block big" disabled={settings.categories.length === 0}>
          Começar partida
        </button>
      </form>
    </main>
  )
}

export function Ready(props: { auction: Auction; onStart: () => void; onQuit: () => void }) {
  const [quitting, setQuitting] = useState(false)
  const { settings, scores } = props.auction
  const team = bidder(props.auction)
  if (quitting) return <QuitScreen onStay={() => setQuitting(false)} onQuit={props.onQuit} />

  return (
    <main className={`screen full team-${team}`}>
      <Score teams={settings.teams} scores={scores} />
      <h1>
        <FitText fill lines={['Abre o', 'leilão:', ...splitLines(settings.teams[team])]} />
      </h1>
      <p>
        Deixem o celular onde todos possam ver. Este time dá o primeiro lance. Vence quem chegar a{' '}
        {settings.target} pontos.
      </p>
      <button className="block big" onClick={props.onStart}>
        Abrir carta
      </button>
      <button className="plain" onClick={() => setQuitting(true)}>
        Encerrar partida
      </button>
    </main>
  )
}

export function Bidding(props: {
  auction: Auction
  category: CategoryId
  clue: string
  onBid: (clues: number) => void
  onChallenge: () => void
  onUndo: () => void
  onSwap: () => void
}) {
  const { auction } = props
  const { teams } = auction.settings
  const team = bidder(auction)
  const current = lowestBid(auction)
  return (
    <main className={`screen full bidding team-${team}`}>
      <Score teams={teams} scores={auction.scores} />
      <p className="category">{categoryNames[props.category]}, pista 1</p>
      <h1>
        <FitText fill lines={splitLines(props.clue)} />
      </h1>
      <p className="turn" aria-live="polite">
        <strong>Vez de {teams[team]}</strong>
        <span>
          {current === null
            ? 'Com quantas pistas vocês acertam?'
            : `Lance: ${clueText(current)}, de ${teams[other(team)]}. Quem dá menos?`}
        </span>
      </p>
      <div className="bids">
        {Array.from({ length: clueCount }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            className={n === current ? 'current' : undefined}
            aria-label={clueText(n)}
            disabled={n > highestAllowed(auction)}
            onClick={() => props.onBid(n)}
          >
            {n}
          </button>
        ))}
      </div>
      {current === null ? (
        <button className="plain" onClick={props.onSwap}>
          Trocar carta
        </button>
      ) : (
        <div className="row">
          <button className="block" onClick={props.onChallenge}>
            Prova!
          </button>
          <button className="plain" onClick={props.onUndo}>
            Desfazer
          </button>
        </div>
      )}
    </main>
  )
}

export function Called(props: { auction: Auction; onStart: () => void; onUndo: () => void }) {
  const { auction } = props
  const team = prover(auction)
  const clues = lowestBid(auction)!
  return (
    <main className={`screen full team-${team}`}>
      <h1>
        <FitText fill lines={['Prova!', clueText(clues)]} />
      </h1>
      <p>
        Agora é com {auction.settings.teams[team]}: 60 segundos e uma única resposta, valendo{' '}
        {pointText(points(auction, 'prover').prover)}.
      </p>
      <button className="block big" onClick={props.onStart}>
        Começar
      </button>
      <button className="plain" onClick={props.onUndo}>
        Desfazer
      </button>
    </main>
  )
}

/** Sized by the bid, so few clues are readable across a table and never change size. */
function Clues({ clues, bid }: { clues: string[]; bid: number }) {
  const size = bid <= 3 ? 'few' : bid <= 5 ? 'some' : 'many'
  return (
    <ol className={`clues ${size}`} aria-live="polite">
      {clues.map((clue, i) => (
        <li key={clue} className={i === clues.length - 1 ? 'newest' : undefined}>
          <b>{i + 1}</b>
          <span>{clue}</span>
        </li>
      ))}
    </ol>
  )
}

export function Proving(props: {
  auction: Auction
  category: CategoryId
  clues: string[]
  secondsLeft: number
  onPause: () => void
  onNext: () => void
  onAnswer: () => void
}) {
  const { auction, secondsLeft } = props
  const left = lowestBid(auction)! - auction.shown
  return (
    <main className={`screen full playing proving team-${prover(auction)}`}>
      <div className="time-bar">
        <i style={{ transform: `scaleX(${(secondsLeft * 1000) / proofMs})` }} />
      </div>
      <header>
        <span className={secondsLeft <= 10 ? 'timer low' : 'timer'} role="timer">
          {secondsLeft}
        </span>
        <h1>{categoryNames[props.category]}</h1>
        <button className="block" onClick={props.onPause}>
          Pausar
        </button>
      </header>
      <Clues clues={props.clues} bid={lowestBid(auction)!} />
      <div className="actions">
        {left > 0 && (
          <button className="correct" onClick={props.onNext}>
            Próxima pista
          </button>
        )}
        <button className="skip wide" onClick={props.onAnswer}>
          Já temos a resposta
        </button>
      </div>
    </main>
  )
}

export function Steal(props: {
  auction: Auction
  category: CategoryId
  clues: string[]
  onReveal: () => void
}) {
  const { teams } = props.auction.settings
  const team = prover(props.auction)
  return (
    <main className={`screen full steal team-${other(team)}`}>
      <h1>
        <FitText lines={['Hora do roubo!']} />
      </h1>
      <p>
        Primeiro, a resposta final de {teams[team]}. Depois, outra diferente, de{' '}
        {teams[other(team)]}.
      </p>
      <Clues clues={props.clues} bid={lowestBid(props.auction)!} />
      <button className="block big" onClick={props.onReveal}>
        Mostrar resposta
      </button>
    </main>
  )
}

export function Reveal(props: {
  auction: Auction
  answer: string
  onConfirm: (outcome: Outcome) => void
}) {
  const { auction } = props
  const { teams } = auction.settings
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const team = prover(auction)
  const rival = teams[other(team)]
  const options: { id: Outcome; name: string; earns: string }[] = [
    { id: 'prover', name: teams[team], earns: `+${points(auction, 'prover').prover}` },
    { id: 'rival', name: rival, earns: `+${points(auction, 'rival').rival}` },
    { id: 'nobody', name: 'Ninguém', earns: `${rival} +${points(auction, 'nobody').rival}` },
  ]
  return (
    <main className={`screen full reveal team-${team}`}>
      <h1>
        <FitText fill lines={splitLines(props.answer)} />
      </h1>
      <fieldset>
        <legend>Quem acertou?</legend>
        {options.map(({ id, name, earns }) => (
          <label key={id} className="option">
            <input
              type="radio"
              name="outcome"
              checked={outcome === id}
              onChange={() => setOutcome(id)}
            />
            <span>
              {name} <b>{earns}</b>
            </span>
          </label>
        ))}
      </fieldset>
      <button
        className="block big"
        disabled={outcome === null}
        onClick={() => outcome && props.onConfirm(outcome)}
      >
        Confirmar pontos
      </button>
    </main>
  )
}
