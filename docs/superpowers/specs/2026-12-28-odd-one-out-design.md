# Quem tá por fora?: design

Date: 2026-12-28. Status: rules approved and built; still to be tested with people.

## Goal

The third game in Vez de Quem?, and the first with bluffing and individual scores. Everyone secretly sees the same word except one person, who is *por fora* and sees only its category. Spoken clues must prove you know the word without giving it away. It works offline on one phone passed around the room. All player-facing text is in Brazilian Portuguese.

This is a well-known party game type with many existing apps, so the idea itself is not new. The name, text and look are ours. **Quem tá por fora?** is a working name: two web searches on 2026-12-28 found no game using it. This was not a trademark check.

## Rules

### Setup

- 3 to 8 people, best with 4 or more. Names are required and must differ, because the phone calls people by name. They are entered in seating order.
- Target: 3, 5 or 10 points. Default 5.
- Categories: the six from Palavra Vetada, all on by default, at least one selected.
- The last names and settings are remembered.

### Round

1. **Secret.** The phone goes around once. Each person taps to see their screen, then hides it before passing. Everyone sees the category. All but one also see the word; that one sees `Você tá por fora`.
2. **Clues.** The phone picks who starts. Going around the circle, each person says one word related to the secret. There are **two laps**. Nobody may say the word, part of it, or repeat a clue.
3. **Point.** After any discussion, someone counts to three and everyone points at one other person at the same time. The person who is por fora points too.
4. **Accuse.** The group taps the person with the most fingers. On a tie, only the tied people can be accused and everyone points again. A second tie means the person por fora escapes.
5. **Reveal.** The phone says whether the group was right. If it was, the person por fora has one spoken guess at the word before it is shown. The group judges the guess.

### Points

| Result | Person por fora | Others |
|---|---|---|
| Escapes (wrong person accused, or two ties) | 2 | 0 |
| Caught, but guesses the word | 2 | 0 |
| Caught and guesses wrong | 0 | 1 for each person whose final finger was on them |

After a catch and a wrong guess, the group marks who pointed correctly. Everyone but the person por fora starts marked, so usually only exceptions need a tap.

### End

When a round ends with one person alone in the lead at or above the target, that person wins. If the leaders are tied, play another round. A rematch keeps names and settings.

### Chance

The starter is drawn evenly every round, regardless of who is por fora.

The person por fora is drawn with weights, changed on 2026-12-29 after a playtest in which one person was never por fora in about ten rounds and another was four times in a row:

- Everyone starts with the same chance. Each time someone has been por fora more than the person who has been least, their chance halves, at most twice.
- Whoever was por fora in the last round has their chance halved once more.
- Nobody reaches zero, so the group can never rule a person out.
- The past is kept between matches while the group has the same names, in any order. It restarts when someone joins or leaves. Cancelled rounds do not count.

With four people and 12 rounds, an even draw leaves someone out of the role on 12.6% of nights and gives someone four in a row on 10.8%. A test checks that each now happens on under 1%.

## Keeping the secret

- Every private screen has the same colours, layout, button position and text size class. Only the words differ.
- The word is absent from the page, including for screen readers, except while a person is viewing it or after the reveal.
- The hide button works only after one second, the same for everyone, so a tap that opened the screen cannot also close it.
- No sound or vibration depends on the role.
- Locking the phone, switching apps, going Back or refreshing hides a private screen and returns to `Passe para <name>`.
- The app cannot stop someone peeking or saving screenshots. The pass screen reminds people to look away.

## Mistakes and interruptions

| Event | Behaviour |
|---|---|
| Someone forgets the word | `Rever palavra` during clues: pick a name, pass the phone, see the same private screen |
| Someone sees another person's screen | `Cancelar rodada` redraws the word and roles; no points |
| Wrong person tapped as accused | A confirmation names the accused before anything is revealed |
| Guess or fingers marked wrongly | Can be changed until the group confirms the points |
| Double tap | Taps within 400 ms of the last accepted tap are ignored, as in the other games |
| Page refreshed | Same step; private screens come back hidden |
| Saved data corrupt, or its word deleted | Match is discarded and setup opens |

## Words

The game reuses Palavra Vetada's words and categories, without the forbidden words. Seven are left out because they have two common meanings and would make honest players look guilty: Quadrilha, Rede, Manga, Banco, Bateria, Evidências and Pintor. That leaves 893 of 900.

A word does not repeat until its selected pool runs out. Used words are shared with Palavra Vetada, under `palavras-usadas:v1`, so a word seen in one game does not come back in the other.

## Architecture

A folder, `src/games/odd-one-out/`, plus one registry entry with ID `quem-ta-por-fora`:

| File | Responsibility |
|---|---|
| `round.ts` | All rules, as pure functions |
| `words.ts` | The word pool and the exclusions |
| `saved.ts` | Names, settings, used words and the match, under `quem-ta-por-fora:v1` |
| `Game.tsx` | Connects rules, screens, storage and phone features |
| `screens.tsx` | Displays state and reports taps |

The word decks and their parser move to `src/shared/`, since two games now read them. Drawing, text, storage, quit screen and setup controls are already shared. Team types and scores are not used: this game has its own list of people. Existing games and their saved matches must keep working.

## Interface

The existing lambe-lambe style, checked at 320 × 568.

| Screen | Largest item | Actions |
|---|---|---|
| Pass | `Passe para` and the name | Ver |
| Private | The word, or `Você tá por fora`; category above | Esconder |
| Clues | `<name> começa`, category, two-lap reminder | Hora de apontar, Rever palavra, Cancelar rodada |
| Accuse | `Quem tá por fora?` and a name grid | A name then confirm, Deu empate |
| Caught | `Pegaram!` and the name, asking for the guess | Mostrar a palavra |
| Judge | The word | Acertou, Errou, who pointed correctly, Confirmar pontos |
| Escaped | `Escapou!`, the name and the word | Ver placar |
| Score | Everyone, highest first | Próxima rodada, Encerrar partida |
| Over | The winner | Jogar de novo, Mudar pessoas |

## Testing

- Unit: weighted draws with a fixed random source, passing order, ties, every row of the points table, leader ties and word reuse.
- Secrecy: the word is not in the page on any non-private screen, and both private screens have the same structure and colours.
- Component: full rounds for an escape, a guess and a catch; restoring; reviewing a word.
- Browser at 320 × 568: a full match with 8 long names, offline opening, and every word fitting the private screen.
- All existing tests for the other two games.
- With people: whether two laps are right for 4, whether the category helps too much, and how often the person por fora escapes. No test can answer these.

## Not included

A timer, more than one person por fora, a similar-but-different decoy word, rounds where nobody is por fora, online play, and custom words.
