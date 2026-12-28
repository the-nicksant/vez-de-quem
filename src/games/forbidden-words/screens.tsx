import { useState } from 'react'
import { FitText, splitLines } from '../../shared/FitText'
import { Icon } from '../../shared/Icon'
import { categories } from './cards'
import type { Card } from './cards'
import { currentTeam, turnPoints, winner } from './match'
import type { Match, Result, Settings, Team } from './match'

const resultNames: Record<Result, string> = {
  correct: 'Acertou',
  skip: 'Pulou',
  foul: 'Não pode!',
  none: 'Sem resposta',
}

function other(team: Team): Team {
  return team === 0 ? 1 : 0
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
      <div className="numbers">
        {props.options.map((option) => (
          <label key={option} className="option">
            <input
              type="radio"
              name={props.label}
              checked={option === props.value}
              onChange={() => props.onChange(option)}
            />
            <span>
              {option}
              {props.suffix}
            </span>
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
      <a className="back" href="#/">
        ← Jogos
      </a>
      <h1>
        <FitText lines={['Palavra', 'vetada']} />
      </h1>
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
          <div className="categories">
            {categories.map(({ id, name }) => (
              <label key={id} className="option">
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
                <span>
                  {name}
                  <Icon name="check" />
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {settings.categories.length === 0 && <p role="alert">Escolha pelo menos uma categoria.</p>}
        <button className="block big" disabled={settings.categories.length === 0}>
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
        <div key={team}>
          <dt>{match.settings.teams[team]}</dt>
          <dd>{match.scores[team]}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Ready(props: { match: Match; onStart: () => void; onQuit: () => void }) {
  const [quitting, setQuitting] = useState(false)
  const team = currentTeam(props.match)
  const { teams, target } = props.match.settings

  if (quitting) {
    return (
      <main className="screen full dark">
        <h1>
          <FitText fill lines={['Encerrar', 'a partida?']} />
        </h1>
        <p>O placar será perdido.</p>
        <button className="block big" onClick={() => setQuitting(false)}>
          Continuar jogando
        </button>
        <button className="block danger" onClick={props.onQuit}>
          Encerrar partida
        </button>
      </main>
    )
  }

  return (
    <main className={`screen full team-${team}`}>
      <Score match={props.match} />
      <h1>
        <FitText fill lines={['Passe o', 'celular para', ...splitLines(teams[team])]} />
      </h1>
      <p>
        Quem vai descrever segura o celular. Alguém do time {teams[other(team)]} fica ao lado, de
        olho. Vence quem chegar a {target} pontos.
      </p>
      <button className="block big" onClick={props.onStart}>
        Mostrar carta
      </button>
      <button className="plain" onClick={() => setQuitting(true)}>
        Encerrar partida
      </button>
    </main>
  )
}

export function Playing(props: {
  card: Card
  team: Team
  /** The result that brought up this card, which decides how it enters. */
  previous: Result | undefined
  secondsLeft: number
  totalSeconds: number
  onPlay: (result: Exclude<Result, 'none'>) => void
  onPause: () => void
}) {
  const { card, secondsLeft } = props
  return (
    <main className={`screen full playing team-${props.team}`}>
      <div className="time-bar">
        <i style={{ transform: `scaleX(${secondsLeft / props.totalSeconds})` }} />
      </div>
      <header>
        <span className={secondsLeft <= 10 ? 'timer low' : 'timer'} role="timer">
          {secondsLeft}
        </span>
        <button className="block" onClick={props.onPause}>
          Pausar
        </button>
      </header>
      <h1 key={card.id} className={`word after-${props.previous ?? 'start'}`}>
        <FitText fill lines={splitLines(card.word)} />
      </h1>
      <section className="forbidden">
        <h2>Não pode dizer</h2>
        <ul>
          {card.forbidden.map((word) => (
            <li key={word}>{word}</li>
          ))}
        </ul>
      </section>
      <div className="actions">
        <button className="correct" onClick={() => props.onPlay('correct')}>
          <Icon name="check" />
          Acertou
        </button>
        <button className="skip" onClick={() => props.onPlay('skip')}>
          <Icon name="skip" />
          Pular
        </button>
        <button className="foul" onClick={() => props.onPlay('foul')}>
          <Icon name="cross" />
          Não pode!
        </button>
      </div>
    </main>
  )
}

export function Paused(props: { secondsLeft: number; onResume: () => void; onEnd: () => void }) {
  return (
    <main className="screen full dark">
      <h1>
        <FitText fill lines={['Jogo', 'pausado']} />
      </h1>
      <p>Faltam {props.secondsLeft} segundos. A carta está escondida.</p>
      <button className="block big" onClick={props.onResume}>
        Continuar
      </button>
      <button className="plain" onClick={props.onEnd}>
        Terminar turno
      </button>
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
    <main className={`screen team-${team}`}>
      <h1>
        <FitText lines={['Fim do turno!']} />
      </h1>
      <p>Confira as cartas e corrija o que precisar.</p>
      <ol className="review">
        {match.plays.map((play, index) => {
          const word = props.wordOf(play.cardId)
          return (
            <li key={index}>
              <span>{word}</span>
              <select
                className={play.result}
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
      <p className="points" aria-live="polite">
        {teams[team]}: +{points.own}. {teams[other(team)]}: +{points.opponent}.
      </p>
      <button className="block big" onClick={props.onConfirm}>
        Confirmar pontos
      </button>
    </main>
  )
}

export function Over(props: { match: Match; onRematch: () => void; onSetup: () => void }) {
  const { match } = props
  const team = winner(match) ?? 0
  return (
    <main className={`screen full over team-${team}`}>
      <h1>
        <FitText fill lines={['Deu', ...splitLines(`${match.settings.teams[team]}!`)]} />
      </h1>
      <dl className="final">
        {[team, other(team)].map((t) => (
          <div key={t}>
            <dt>{match.settings.teams[t]}</dt>
            <dd>{match.scores[t]}</dd>
          </div>
        ))}
      </dl>
      <button className="block big" onClick={props.onRematch}>
        Jogar de novo
      </button>
      <div className="links">
        <button className="plain" onClick={props.onSetup}>
          Mudar ajustes
        </button>
        <a className="plain" href="#/">
          Outros jogos
        </a>
      </div>
    </main>
  )
}
