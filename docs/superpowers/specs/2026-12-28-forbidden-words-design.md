# Party game library: first version design

Date: 2026-12-28. Status: design approved in chat; this document awaits review.

## Goal

A mobile website that lets friends in the same room play party games by passing one phone around. The first version has a library home screen and one finished forbidden-words game. All player-facing text is in Brazilian Portuguese.

Success means a group can open a link, set up a match in under a minute, and finish it without a network connection or anyone explaining the app.

## Names

- `party-games` is only the folder name. Party Games is also the publisher of the card game Não Pode, so it must not be the public name.
- Display names: **Vez de Quem?** (library, chosen by the user on 2026-12-28) and **Palavra Vetada** (game). Each is easy to change later.
- Cards, name and artwork are original. Nothing is copied from a commercial deck.

## Game rules

### Setup

- Two teams of two or more people. Empty names become `Time A` and `Time B`.
- Turn time: 30, 60 or 90 seconds. Default 60.
- Target score: 10, 20 or 30. Default 20.
- Categories: at least one of six. All are selected by default.
- The last settings are remembered.

### Turn

1. A handover screen names the team and shows no card. An opponent stands beside the describer.
2. The describer taps start. The word, five forbidden words and timer appear.
3. The describer may not say the word, a forbidden word, or a part or variation of either. Gestures, spelling and translations are not allowed.
4. Each button resolves the card and shows a new one:

| Button | Effect |
|---|---|
| Acertou | +1 for the describing team |
| Pular | First skip in the turn is free; each later skip gives the opponents +1 |
| Não pode! | +1 for the opponents; the turn continues |

5. At zero, a sound plays and the review opens. The unresolved card is listed as `Sem resposta`, worth nothing.

Taps within 400 ms of a new card are ignored, to prevent accidental double taps.

### Review

The review lists every card in the turn. Any result can be changed to any of the four results. Points are recalculated from the whole list, including which skip was free. Nothing reaches the score until the group confirms.

### End

The match is checked only after both teams have had the same number of turns. If at least one team has reached the target and the scores differ, the higher score wins. If they are tied, both teams play another turn, repeating until the tie breaks. A rematch keeps the settings.

### Cards

- Each card has one word, exactly five distinct forbidden words and one category.
- The first deck had 300 cards. Since 2026-12-29 it has 900, 150 in each category: Dia a dia, Comida, Lugares, Filmes e TV, Brasil, Profissões e objetos.
- A card does not repeat until every card in the selected categories has been shown, including across matches on the same phone. A card never repeats within a turn unless the turn uses the entire selection.
- Cards live in plain text files, one per line, so they can be edited without programming.

## Interruptions

| Event | Behaviour |
|---|---|
| Phone locked, call, or app switched | Turn pauses and the card is hidden |
| Page refreshed or left | Match is restored; an active turn returns paused |
| Pause button | Same as above; the group can continue or end the turn |
| Saved data is corrupt, or refers to a deleted card | Match is discarded and setup opens |
| Storage unavailable | Game works, but a refresh loses the match |
| Screen wake lock unavailable | Game works; the phone may lock and pause the turn |
| Sound blocked or phone muted | The review screen still marks the end of the turn |

If the browser is killed without warning, time keeps counting while it is closed. The turn returns paused with what is left, or in review if time ran out.

## Architecture

React, TypeScript and Vite, built to static files and installable as a web app. There is no server, account, analytics or network request after the first load.

| Unit | Responsibility | Depends on |
|---|---|---|
| `src/App.tsx` | Library screen and choosing a game from the URL hash | Registry |
| `src/games/registry.ts` | List of available games | Each game's component |
| `src/games/forbidden-words/match.ts` | All rules, as pure functions; receives time and randomness | Card type only |
| `src/games/forbidden-words/cards.ts` | Parses the text decks | Deck files |
| `src/games/forbidden-words/Game.tsx` | Connects rules, screens, storage and phone features | All of the game's files |
| `src/games/forbidden-words/screens.tsx` | Displays state and reports taps | Types only |
| `src/shared/` | Safe storage, sound, wake lock | Browser only |

A future game adds a folder and one registry entry. Only pieces already needed by this game are shared.

Saved data lives in `localStorage` under a versioned key: settings, shown-card IDs and the current match.

## Interface

- **Direction: lambe-lambe**, chosen by the user on 2026-12-28 from three mockups in `design/directions.html`. The app looks like Brazilian street posters: fluorescent ink blending down the page, black League Gothic wood type, square printed blocks and light ink specks. Body text is Archivo. Fonts are bundled so the app works offline.
- Titles and card words stretch to the full width, line by line (`src/shared/FitText.tsx`). A short line is at most 1.8 times the smallest line.
- The first team's poster is pink to yellow; the second team's is blue-green to yellow. Pausing or quitting uses a black poster.
- A new card enters according to the last result: pasted, slid or shaken. Reduced-motion settings turn this off.
- Portrait phone first, usable from 320 px wide. No scrolling during a turn with ordinary card text.
- The word is the largest item, readable by the opponent alongside.
- Main buttons are at least 56 px tall. Results use words as well as colour.
- Main text and control colours keep at least 4.5:1 contrast.

## Testing

- Unit tests: scoring, skips, corrections, pausing, expiry, equal turns, ties and card repetition.
- Deck tests: five distinct forbidden words, no duplicate words, no malformed lines.
- Component test: a complete turn and restoring after a refresh.
- Browser test at phone size: play a turn, then reopen the app offline.
- Manual check on a real iPhone and Android phone: sound, locking and readability.

## Not included

Accounts, online rooms, custom cards, payments, other games, adult decks, app stores and choosing a public host.
