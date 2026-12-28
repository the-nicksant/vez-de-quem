import { FitText, splitLines } from './FitText'
import { other } from './teams'
import type { Pair, Team } from './teams'

export function Choice(props: {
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

/** The names to play with, once the group has finished typing. */
export function teamNames(teams: Pair<string>): Pair<string> {
  return [teams[0].trim() || 'Time A', teams[1].trim() || 'Time B']
}

export function TeamFields(props: { teams: Pair<string>; onChange: (teams: Pair<string>) => void }) {
  const { teams, onChange } = props
  return (
    <>
      <label>
        Primeiro time
        <input
          type="text"
          maxLength={20}
          value={teams[0]}
          onChange={(e) => onChange([e.target.value, teams[1]])}
        />
      </label>
      <label>
        Segundo time
        <input
          type="text"
          maxLength={20}
          value={teams[1]}
          onChange={(e) => onChange([teams[0], e.target.value])}
        />
      </label>
    </>
  )
}

export function Score({ teams, scores }: { teams: Pair<string>; scores: Pair<number> }) {
  return (
    <dl className="score">
      {([0, 1] as const).map((team) => (
        <div key={team}>
          <dt>{teams[team]}</dt>
          <dd>{scores[team]}</dd>
        </div>
      ))}
    </dl>
  )
}

export function QuitScreen(props: { onStay: () => void; onQuit: () => void }) {
  return (
    <main className="screen full dark">
      <h1>
        <FitText fill lines={['Encerrar', 'a partida?']} />
      </h1>
      <p>O placar será perdido.</p>
      <button className="block big" onClick={props.onStay}>
        Continuar jogando
      </button>
      <button className="block danger" onClick={props.onQuit}>
        Encerrar partida
      </button>
    </main>
  )
}

export function Paused(props: {
  secondsLeft: number
  /** Says what the pause is hiding. */
  hidden: string
  endLabel: string
  onResume: () => void
  onEnd: () => void
}) {
  return (
    <main className="screen full dark">
      <h1>
        <FitText fill lines={['Jogo', 'pausado']} />
      </h1>
      <p>
        Faltam {props.secondsLeft} segundos. {props.hidden}
      </p>
      <button className="block big" onClick={props.onResume}>
        Continuar
      </button>
      <button className="plain" onClick={props.onEnd}>
        {props.endLabel}
      </button>
    </main>
  )
}

export function Over(props: {
  teams: Pair<string>
  scores: Pair<number>
  winner: Team
  onRematch: () => void
  onSetup: () => void
}) {
  const { teams, scores, winner } = props
  return (
    <main className={`screen full over team-${winner}`}>
      <h1>
        <FitText fill lines={['Deu', ...splitLines(`${teams[winner]}!`)]} />
      </h1>
      <dl className="final">
        {[winner, other(winner)].map((team) => (
          <div key={team}>
            <dt>{teams[team]}</dt>
            <dd>{scores[team]}</dd>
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
