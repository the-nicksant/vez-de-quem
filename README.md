# Vez de Quem?

Party games in Brazilian Portuguese for friends in the same room, played on one phone. Nobody needs an account, and after the first visit it works offline.

**[Play it](https://vez-de-quem.nickthedev.workers.dev)**

![The home screen, a Palavra Vetada card, a Quem dá menos? auction, and choosing a suspect in Quem tá por fora?](docs/screenshot.png)

## Palavra Vetada

Get your team to guess the word without saying any of the five forbidden ones, while someone from the other team watches the card beside you.

- **Acertou:** your team scores a point.
- **Pular:** the first skip in a turn is free. Each one after that gives the other team a point.
- **Não pode!:** you said a forbidden word, so the other team scores a point.

At the end of a turn, the group can correct any result before it counts. The game has 900 original cards in six categories.

## Quem dá menos?

A clue auction. Each card hides a person, place, thing, work (a film, book, song or show) or something from the Bible, described by eight clues from hardest to easiest. Everyone sees the first clue.

1. **Bid:** teams take turns saying how many clues they need, each time fewer than the last bid.
2. **Prova!:** if you doubt the other team, make them prove it. They open only the clues they bid, and have 60 seconds to give one answer.
3. **Steal:** the team that doubted can then give a different answer.

A correct answer is worth 8 points with one clue, down to 1 point with all eight, whether proved or stolen. If nobody gets it, the team that doubted scores 1. The game has 150 original cards in five categories, with sources for their facts. Any category can be turned off before a match.

## Quem tá por fora?

A bluffing game for 3 to 8 people, each playing for themselves. The phone goes around and everyone secretly sees the same word, except one person, who sees only its category.

1. **Clues:** go around the circle twice. Each person says one word related to the secret, without giving it away.
2. **Point:** count to three, and everyone points at a suspect together. If the most-pointed person is tied, point again among those tied. A second tie is an escape.
3. **Last chance:** a person who is caught can still say what they think the word is.

Escaping, or being caught and guessing the word, is worth 2 points. If the guess is wrong, everyone who pointed correctly scores 1. The draw remembers who has been out: the more often it was you, the less likely you are to be next, but nobody is ever ruled out.

The game uses 893 of the Palavra Vetada words, leaving out seven that have two common meanings. A word seen in one of these two games does not come back in the other until the chosen categories run out.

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

Cards are plain text files, and `npm test` reports badly written or repeated ones.

**Palavra Vetada** cards are in [`src/shared/words/decks`](src/shared/words/decks), one per line, with exactly five forbidden words:

```text
Brigadeiro | chocolate, festa, leite condensado, granulado, doce
```

The words also appear in **Quem tá por fora?**. If a new word has two common meanings, add it to the exclusions in [`words.ts`](src/games/odd-one-out/words.ts). To write many cards at once in Claude Code, ask for the [`criador-de-cartas`](.claude/agents/criador-de-cartas.md) agent, which knows these rules.

**Quem dá menos?** cards are in [`src/games/clue-auction/decks`](src/games/clue-auction/decks), separated by a blank line. Each has the answer, eight clues from hardest to easiest, and at least one source:

```text
Bicicleta
Um barão alemão é considerado meu inventor.
Os irmãos Wright me vendiam antes de fazer aviões.
Somos mais de 1 bilhão no mundo.
Sou um dos jeitos mais eficientes de usar a força humana.
Uso corrente, mas não estou presa.
Muita gente cai enquanto aprende a me usar.
Tenho selim e guidão.
Tenho duas rodas e dois pedais.
fonte: https://pt.wikipedia.org/wiki/Bicicleta
```

A clue can have up to 70 characters and can't contain the answer. If you add or remove cards, update the expected count in [`cards.test.ts`](src/games/clue-auction/cards.test.ts).

## Add a game

Create a folder in `src/games` and add one entry to [`src/games/registry.ts`](src/games/registry.ts). The library screen and its address come from that entry.

## Credits

Built with React, TypeScript and Vite. Set in [League Gothic](src/assets/fonts/league-gothic-LICENSE.txt) and [Archivo](src/assets/fonts/archivo-LICENSE.txt), both under the SIL Open Font License.

The project has no open-source license, so please ask before reusing the code or cards.
