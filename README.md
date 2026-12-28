# Vez de Quem?

Party games in Brazilian Portuguese for friends in the same room, played on one phone. Nobody needs an account, and after the first visit it works offline.

**[Play it](https://vez-de-quem.nickthedev.workers.dev)**

![The home screen, a card being played, and the screen for passing the phone to the other team](docs/screenshot.png)

## Palavra Vetada

The first game. Get your team to guess the word without saying any of the five forbidden ones, while someone from the other team watches the card beside you.

- **Acertou:** your team scores a point.
- **Pular:** the first skip in a turn is free. Each one after that gives the other team a point.
- **Não pode!:** you said a forbidden word, so the other team scores a point.

At the end of a turn, the group can correct any result before it counts. The game has 300 original cards in six categories.

## Run it locally

You need Node 22.12 or newer.

```bash
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Runs the unit tests |
| `npm run e2e` | Plays the game in a browser at phone size (needs Google Chrome) |
| `npm run build` | Creates the static site in `dist/` |
| `npm run deploy` | Builds and publishes to Cloudflare Workers, using your own account |

## Add or change cards

Cards are plain text files in [`src/games/forbidden-words/decks`](src/games/forbidden-words/decks), one per line, with exactly five forbidden words:

```text
Brigadeiro | chocolate, festa, leite condensado, granulado, doce
```

`npm test` reports badly written or repeated cards.

## Add a game

Create a folder in `src/games` and add one entry to [`src/games/registry.ts`](src/games/registry.ts). The library screen and its address come from that entry.

## Credits

Built with React, TypeScript and Vite. Set in [League Gothic](src/assets/fonts/league-gothic-LICENSE.txt) and [Archivo](src/assets/fonts/archivo-LICENSE.txt), both under the SIL Open Font License.

The project has no open-source license, so please ask before reusing the code or cards.
