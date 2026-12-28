import { useSyncExternalStore } from 'react'
import { games } from './games/registry'
import { FitText, splitLines } from './shared/FitText'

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
      <h1>
        <FitText lines={['Jogos', 'da galera']} />
      </h1>
      <ul className="library">
        {games.map((g) => (
          <li key={g.id}>
            <a href={`#/${g.id}`}>
              <strong>
                <FitText lines={splitLines(g.name)} />
              </strong>
              <span>{g.description}</span>
              <span>{g.players}</span>
              <span className="block">Jogar</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="end">Mais jogos em breve.</p>
    </main>
  )
}
