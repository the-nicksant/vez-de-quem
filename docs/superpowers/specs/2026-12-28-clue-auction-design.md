# Quem dá menos?: design

Date: 2026-12-28. Status: rules approved in chat; this document awaits review.

## Goal

The second game in Vez de Quem?. Two teams see a hard clue about a secret answer and bid on how few clues they need to guess it. It works offline on one phone lying where everyone can see it. All player-facing text is in Brazilian Portuguese.

The game is inspired by clue games such as Perfil, but its name, clues and artwork are original. "Perfil" is another company's brand and must not appear in the app. **Quem dá menos?** is a working name. A web search on 2026-12-28 found no game with it, but did find a Brazilian auction card game called "Quem Dá Mais?", so the user should confirm the name before publishing. This was not a trademark check.

## Rules

### Setup

- Two teams of one or more people; two or more per team is better. Empty names become `Time A` and `Time B`.
- Target: 10, 20 or 30 points. Default 20.
- Pessoa, Lugar, Coisa, Obra and Bíblia cards are mixed. Since 2026-12-29 the group can turn categories off, mainly because not everyone knows the Bible.
- The last settings are remembered.

### Round

1. **Open.** The phone shows the category and the first of eight clues, which run from hardest to easiest. Before the first bid, the group can swap the card. A swapped card counts as used.
2. **Bid.** Teams alternate. A bid is the total number of clues the team needs, from 8 down to 1, counting the open one. Each bid must be lower than the last. The team that opens changes every round and must bid.
3. **Prova!** Instead of bidding lower, a team can make the other prove its bid. A bid of 1 ends the auction by itself.
4. **Prove.** The team with the lowest bid has 60 seconds. It opens its clues one at a time, up to its bid, and agrees on one spoken answer. It may answer early, but the points still follow the bid. When time runs out, it must answer at once or lose its guess.
5. **Steal.** Before the reveal, the other team says one different answer. It has seen exactly the same clues. There is no timer.
6. **Reveal.** The phone shows the answer. The group picks who got it right and confirms.

### Points

The value of a round is 9 minus the bid.

| Result | Proving team | Other team |
|---|---|---|
| Proving team is right | value | 0 |
| Other team steals | 0 | value |
| Nobody is right | 0 | 1 |

The single point for a double miss gives wild bids a cost.

### End

The match is checked only after an even number of rounds. If a team has reached the target and the scores differ, the higher score wins. If they are tied, two more rounds are played, repeating until the tie breaks. A rematch keeps the settings.

## Mistakes and interruptions

| Event | Behaviour |
|---|---|
| Wrong number or an accidental `Prova!` | `Desfazer` takes back one step until the proof starts |
| Wrong result picked | It can be changed until the group confirms |
| Double tap | Taps within 400 ms of the last accepted tap are ignored |
| Phone locked, app switched or Back during the proof | The clock pauses and the clues are hidden |
| Page refreshed | The match returns at the same step; a proof returns paused |
| Saved data corrupt, or its card deleted | Match is discarded and setup opens |
| Storage, wake lock or sound unavailable | The game still works, as in Palavra Vetada |

## Cards

- The deck has 150 cards, 30 per category, written for this game. The first had 60. After a playtest found it too hard, 13 cards about Brazilian classics and similar subjects were removed on 2026-12-29. New answers must be things that almost any group of friends knows.
- Bíblia cards cite the book and chapter instead of a web page. Clues that come from tradition rather than the text say so.
- Each card has one answer and exactly eight different clues of at most 70 characters, so eight fit a 320 px phone.
- Clues speak in the first person, are true on their own, and never contain the answer. Clue 1 should be true but puzzling; clue 8 should make most people get it.
- **Every fact is checked against a source**, recorded beside the card. Avoid facts that change, such as current records, ages, prices or job titles. No gossip or private matters about living people.
- A card does not repeat until every card in the chosen categories has been shown, including across matches on the same phone.

Cards live in one text file per category:

```text
Cristo Redentor
Levei cerca de nove anos para ficar pronto.
(seven more clues)
fonte: https://...
```

## Architecture

The game is a folder, `src/games/clue-auction/`, plus one registry entry with ID `quem-da-menos`. It has the same shape as the first game:

| File | Responsibility |
|---|---|
| `auction.ts` | All rules, as pure functions |
| `cards.ts`, `decks/*.txt` | Parsing, validation and the cards |
| `saved.ts` | Settings, used cards and the match, under `quem-da-menos:v1` |
| `Game.tsx` | Connects rules, screens, storage and phone features |
| `screens.tsx` | Displays state and reports taps |

Code that both games now need moves from the first game to `src/shared/`: team types, the equal-turns winner, card drawing, text normalising, the setup controls, score strip, quit and pause screens, and the turn clock. Palavra Vetada must behave exactly as before, and its saved matches must still open.

## Interface

The game uses the lambe-lambe style already built. The poster colour always shows whose move it is.

| Screen | Largest item | Actions |
|---|---|---|
| Ready | `Abre o leilão:` and the opening team | Abrir carta, Encerrar partida |
| Bidding | The first clue, with the current bid marked on the numbers | Numbers 1 to 8, Prova!, Desfazer, Trocar carta |
| Called | `Prova!` and the bid, such as `3 pistas` | Começar, Desfazer |
| Proving | Clues in order, newest highlighted; larger when the bid is low | Próxima pista, Já temos a resposta, Pausar |
| Steal | `Hora do roubo!`, with the clues still visible | Mostrar resposta |
| Reveal | The answer | Pick a team or Ninguém, Confirmar pontos |
| Over | The winner | Same as Palavra Vetada |

- Numbers above the allowed bid are disabled but stay in place, so the grid never moves.
- No scrolling in any round screen at 320 × 568 with eight full-length clues.
- The answer never appears in the page before the reveal, including for screen readers.
- The first game's limits still apply: 56 px main buttons, 4.5:1 contrast, results in words as well as colour, reduced motion.

## Testing

- Unit: bidding order and limits, challenge, undo, proof timing, scoring, equal rounds, ties and card reuse.
- Deck: clue count and length, repeated clues or answers, missing sources, leaked answers, 30 cards per category.
- Component: a full round, a steal, pausing, restoring and the double-tap guard.
- Browser at 320 × 568: a full match, offline opening, and every card fitting with all eight clues open.
- All of Palavra Vetada's existing tests.
- With people: whether bidding is fun, points feel fair, and 60 seconds is right. No test can answer these.

## Not included

Perfil-style surprise clues, a board, more than two teams, a timer for bidding or stealing, and custom cards.
