import { useEffect, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { FitText, splitLines } from '../../shared/FitText'
import { Icon } from '../../shared/Icon'
import { Choice, QuitScreen } from '../../shared/match-ui'
import { CategoryPicker } from '../../shared/CategoryPicker'
import { categories } from '../../shared/words/cards'
import { candidates, maxPeople, namesProblem, ranking, winner } from './round'
import type { Match, Settings } from './round'

/** Long enough that the tap that opened the word cannot also close it. */
const minLookMs = 1000

const color = (seat: number) => `team-${seat % 2}`

function focusNext(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== 'Enter') return
  event.preventDefault()
  const inputs = [...event.currentTarget.form!.querySelectorAll<HTMLInputElement>('input[type=text]')]
  const next = inputs[inputs.indexOf(event.currentTarget) + 1]
  if (next) next.focus()
  else event.currentTarget.blur()
}

export function Setup(props: { initial: Settings; onStart: (settings: Settings) => void }) {
  const [settings, setSettings] = useState(props.initial)
  const [names, setNames] = useState(() => [
    ...props.initial.names,
    ...Array<string>(Math.max(0, 4 - props.initial.names.length)).fill(''),
  ])
  const [problem, setProblem] = useState<string | null>(null)

  return (
    <main className="screen">
      <a className="back" href="#/">
        ← Jogos
      </a>
      <h1>
        <FitText lines={['Quem tá', 'por fora?']} />
      </h1>
      <details>
        <summary>Como jogar</summary>
        <p>
          O celular passa por todos, e cada um vê a mesma palavra em segredo. Só uma pessoa está por
          fora: ela vê apenas a categoria e precisa disfarçar.
        </p>
        <p>
          Em duas voltas, cada um diz uma palavra ligada ao segredo, sem repetir nem dizer a própria
          palavra ou parte dela. Depois, alguém conta até três e todos apontam ao mesmo tempo para um suspeito.
        </p>
        <p>
          Quem está por fora ganha 2 pontos se escapar, ou se for pego e adivinhar a palavra. Se
          errar, cada um que apontou certo ganha 1 ponto.
        </p>
      </details>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          const found = namesProblem(names)
          setProblem(found)
          if (found) return
          const playing = names.map((name) => name.trim()).filter(Boolean)
          props.onStart({ ...settings, names: playing })
        }}
      >
        <fieldset className="people">
          <legend>Quem vai jogar, na ordem da roda</legend>
          {names.map((name, i) => (
            <label key={i}>
              <b aria-hidden="true">{i + 1}</b>
              <input
                type="text"
                aria-label={`Pessoa ${i + 1}`}
                maxLength={14}
                autoComplete="off"
                enterKeyHint="next"
                value={name}
                onKeyDown={focusNext}
                onChange={(e) => {
                  setProblem(null)
                  setNames(names.map((old, j) => (j === i ? e.target.value : old)))
                }}
              />
            </label>
          ))}
          {names.length < maxPeople && (
            <button type="button" className="plain" onClick={() => setNames([...names, ''])}>
              Adicionar pessoa
            </button>
          )}
          <p className="hint">Deixe em branco o lugar de quem não for jogar.</p>
        </fieldset>
        <Choice
          label="Pontos para vencer"
          options={[3, 5, 10]}
          suffix=""
          value={settings.target}
          onChange={(target) => setSettings({ ...settings, target })}
        />
        <CategoryPicker
          categories={categories}
          selected={settings.categories}
          onChange={(selected) => setSettings({ ...settings, categories: selected })}
        />
        {problem && <p role="alert">{problem}</p>}
        <button className="block big" disabled={settings.categories.length === 0}>
          Começar partida
        </button>
      </form>
    </main>
  )
}

export function Pass(props: { match: Match; onLook: () => void; onQuit: () => void }) {
  const [quitting, setQuitting] = useState(false)
  const { seat, settings } = props.match
  const name = settings.names[seat]!
  if (quitting) return <QuitScreen onStay={() => setQuitting(false)} onQuit={props.onQuit} />
  return (
    <main className={`screen full ${color(seat)}`}>
      <h1>
        <FitText fill lines={['Passe para', ...splitLines(name)]} />
      </h1>
      <p>Só {name} pode olhar. Os outros viram o rosto.</p>
      <button className="block big" onClick={props.onLook}>
        Ver em segredo
      </button>
      <button className="plain" onClick={() => setQuitting(true)}>
        Encerrar partida
      </button>
    </main>
  )
}

/**
 * Both roles get exactly the same screen; only the words differ. It is dark and the
 * type is smaller than on other screens, so it is hard to read from the side.
 */
export function View(props: { category: string; word: string | null; onHide: () => void }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), minLookMs)
    return () => clearTimeout(timer)
  }, [])
  return (
    <main className="screen full dark secret">
      <p>Categoria: {props.category}</p>
      <h1>{props.word ?? 'Você tá por fora'}</h1>
      <p>
        {props.word === null
          ? 'Disfarce nas dicas e tente descobrir a palavra.'
          : 'Dê dicas sem entregar a palavra a quem está por fora.'}
      </p>
      <button className="block big" disabled={!ready} onClick={props.onHide}>
        Esconder
      </button>
    </main>
  )
}

/** A question with one button per person. */
function People(props: { names: string[]; seats: number[]; onPick: (seat: number) => void }) {
  return (
    <div className="names">
      {props.seats.map((seat) => (
        <button key={seat} className="block" onClick={() => props.onPick(seat)}>
          {props.names[seat]}
        </button>
      ))}
    </div>
  )
}

function Dark(props: { lines: string[]; children: ReactNode }) {
  return (
    <main className="screen full dark">
      <h1>
        <FitText fill lines={props.lines} />
      </h1>
      {props.children}
    </main>
  )
}

export function Clues(props: {
  match: Match
  category: string
  onPoint: () => void
  onAgain: (seat: number) => void
  onCancel: () => void
}) {
  const [asking, setAsking] = useState<'again' | 'cancel' | null>(null)
  const { starter, settings } = props.match
  const { names } = settings
  const back = (
    <button className="plain" onClick={() => setAsking(null)}>
      Voltar
    </button>
  )
  if (asking === 'again') {
    return (
      <Dark lines={['Quem quer', 'rever?']}>
        <People names={names} seats={names.map((_, seat) => seat)} onPick={props.onAgain} />
        {back}
      </Dark>
    )
  }
  if (asking === 'cancel') {
    return (
      <Dark lines={['Cancelar', 'a rodada?']}>
        <p>Ninguém ganha pontos. O celular passa de novo por todos, com outra palavra.</p>
        <button className="block danger" onClick={props.onCancel}>
          Cancelar rodada
        </button>
        {back}
      </Dark>
    )
  }
  return (
    <main className={`screen full ${color(starter)}`}>
      <p className="category">Categoria: {props.category}</p>
      <h1>
        <FitText fill lines={[...splitLines(names[starter]!), 'começa']} />
      </h1>
      <p>
        Cada um diz uma palavra ligada ao segredo, seguindo a roda. São duas voltas. Não vale repetir
        dica nem dizer a palavra ou parte dela.
      </p>
      <button className="block big" onClick={props.onPoint}>
        Hora de apontar
      </button>
      <div className="links">
        <button className="plain" onClick={() => setAsking('again')}>
          Rever palavra
        </button>
        <button className="plain" onClick={() => setAsking('cancel')}>
          Cancelar rodada
        </button>
      </div>
    </main>
  )
}

export function Accuse(props: {
  match: Match
  onAccuse: (seat: number) => void
  onTie: (seats: number[]) => void
}) {
  const { names } = props.match.settings
  const again = props.match.tied !== null
  const seats = candidates(props.match)
  const [tying, setTying] = useState(false)
  const [picked, setPicked] = useState<number[]>([])
  const single = picked.length === 1 ? picked[0]! : null

  return (
    <main className={`screen full accuse ${again || tying ? 'team-1' : 'team-0'}`}>
      <h1>
        <FitText
          fill
          lines={tying ? ['Quem', 'empatou?'] : again ? ['Apontem', 'de novo!'] : ['Quem tá', 'por fora?']}
        />
      </h1>
      <p>
        {tying
          ? 'Marque todos os que empataram com mais dedos.'
          : again
            ? 'Agora só vale apontar para um destes. Se empatar outra vez, quem está por fora escapa.'
            : 'Contem até três e apontem juntos para outra pessoa. Quem recebeu mais dedos?'}
      </p>
      <fieldset className="names">
        <legend className="sr-only">{tying ? 'Quem empatou' : 'Quem recebeu mais dedos'}</legend>
        {seats.map((seat) => (
          <label key={seat} className="option">
            <input
              type={tying ? 'checkbox' : 'radio'}
              name="accused"
              checked={picked.includes(seat)}
              onChange={() => {
                if (!tying) setPicked([seat])
                else setPicked(picked.includes(seat) ? picked.filter((p) => p !== seat) : [...picked, seat])
              }}
            />
            <span>{names[seat]}</span>
          </label>
        ))}
      </fieldset>
      {tying ? (
        <button
          className="block big"
          disabled={picked.length < 2}
          onClick={() => {
            props.onTie(seats.filter((seat) => picked.includes(seat)))
            setTying(false)
            setPicked([])
          }}
        >
          Apontar de novo
        </button>
      ) : (
        <button
          className="block big"
          disabled={single === null}
          onClick={() => single !== null && props.onAccuse(single)}
        >
          {single === null ? 'Acusar' : `Acusar ${names[single]}`}
        </button>
      )}
      <button
        className="plain"
        onClick={() => {
          setPicked([])
          if (again) props.onTie([])
          else setTying(!tying)
        }}
      >
        {tying ? 'Voltar' : again ? 'Empatou outra vez' : 'Deu empate'}
      </button>
    </main>
  )
}

export function Caught(props: { match: Match; category: string; onShow: () => void }) {
  const { out, settings } = props.match
  const name = settings.names[out]!
  return (
    <main className={`screen full ${color(out)}`}>
      <p className="category">Categoria: {props.category}</p>
      <h1>
        <FitText fill lines={['Pegaram', ...splitLines(`${name}!`)]} />
      </h1>
      <p>{name} ainda tem uma chance: dizer em voz alta qual é a palavra.</p>
      <button className="block big" onClick={props.onShow}>
        Mostrar a palavra
      </button>
    </main>
  )
}

export function Judge(props: {
  match: Match
  word: string
  onConfirm: (guessed: boolean, pointedRight: number[]) => void
}) {
  const { out, settings } = props.match
  const { names } = settings
  const others = names.map((_, seat) => seat).filter((seat) => seat !== out)
  const [guessed, setGuessed] = useState<boolean | null>(null)
  const [right, setRight] = useState(others)
  return (
    <main className={`screen full judge ${color(out)}`}>
      <h1>
        <FitText fill lines={splitLines(props.word)} />
      </h1>
      <fieldset>
        <legend>{names[out]} adivinhou?</legend>
        <div className="names">
          {[true, false].map((value) => (
            <label key={String(value)} className="option">
              <input
                type="radio"
                name="guessed"
                checked={guessed === value}
                onChange={() => setGuessed(value)}
              />
              <span>
                {value ? 'Acertou' : 'Errou'}
                {value && <b>+2</b>}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {/* Keeps its space, so nothing moves under a finger. */}
      <fieldset className={guessed === false ? undefined : 'unused'} disabled={guessed !== false}>
        <legend>Quem apontou para {names[out]} ganha 1</legend>
        <div className="names">
          {others.map((seat) => (
            <label key={seat} className="option">
              <input
                type="checkbox"
                checked={right.includes(seat)}
                onChange={() =>
                  setRight(right.includes(seat) ? right.filter((r) => r !== seat) : [...right, seat])
                }
              />
              <span>
                {names[seat]}
                <Icon name="check" />
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <button
        className="block big"
        disabled={guessed === null}
        onClick={() => guessed !== null && props.onConfirm(guessed, right)}
      >
        Confirmar pontos
      </button>
    </main>
  )
}

export function Escaped(props: { match: Match; word: string; onNext: () => void }) {
  const { out, settings } = props.match
  const name = settings.names[out]!
  return (
    <main className={`screen full ${color(out)}`}>
      <h1>
        <FitText fill lines={[...splitLines(name), 'escapou!']} />
      </h1>
      <p className="answer">
        Quem estava por fora era {name}, que ganha 2 pontos. A palavra era <strong>{props.word}</strong>
      </p>
      <button className="block big" onClick={props.onNext}>
        Ver placar
      </button>
    </main>
  )
}

function Ranking({ match }: { match: Match }) {
  return (
    <dl className="ranking">
      {ranking(match).map((seat) => (
        <div key={seat}>
          <dt>{match.settings.names[seat]}</dt>
          <dd>{match.scores[seat]}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Scores(props: { match: Match; onNext: () => void; onQuit: () => void }) {
  const [quitting, setQuitting] = useState(false)
  const { scores, settings } = props.match
  if (quitting) return <QuitScreen onStay={() => setQuitting(false)} onQuit={props.onQuit} />
  const tied = Math.max(...scores) >= settings.target
  return (
    <main className="screen full standings">
      <h1>
        <FitText fill lines={['Placar']} />
      </h1>
      <Ranking match={props.match} />
      <p>
        {tied
          ? 'Empate na frente! Joguem mais uma rodada.'
          : `Vence quem chegar a ${settings.target} pontos e estiver sozinho na frente.`}
      </p>
      <button className="block big" onClick={props.onNext}>
        Próxima rodada
      </button>
      <button className="plain" onClick={() => setQuitting(true)}>
        Encerrar partida
      </button>
    </main>
  )
}

export function Over(props: { match: Match; onRematch: () => void; onSetup: () => void }) {
  const best = winner(props.match) ?? 0
  return (
    <main className={`screen full standings ${color(best)}`}>
      <h1>
        <FitText fill lines={['Deu', ...splitLines(`${props.match.settings.names[best]}!`)]} />
      </h1>
      <Ranking match={props.match} />
      <button className="block big" onClick={props.onRematch}>
        Jogar de novo
      </button>
      <div className="links">
        <button className="plain" onClick={props.onSetup}>
          Mudar pessoas
        </button>
        <a className="plain" href="#/">
          Outros jogos
        </a>
      </div>
    </main>
  )
}
