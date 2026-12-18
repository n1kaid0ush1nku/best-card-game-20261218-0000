# Lantern Duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/n1kaid0ush1nku/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/n1kaid0ush1nku/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Entered in the [make.fun best card game bounty](https://make.fun/bounty/best-card-game-20261218-0000).

A card duel for the last light of dusk. Three foes want your lantern
before dawn — Pip the Ember Moth, Sable the Dusk Owl, and Vesper the
Gloaming Fox. Beat all three in one run with a 24-card deck of four
suits: ▲ Ember, ◆ Frost, ● Thorn, ★ Starlight (28 cards in the pool).

## How to play

- Click a card (or press `1`–`7`) to play it; `Enter` ends your turn.
  The number in the gold orb is the energy cost; energy grows as the
  rounds pass. A contextual tutorial coaches your first duel.
- **Chain suits:** the second card of a suit in a row is +2, the third
  and beyond +4 — damage, shield and healing alike. **Kindle:** every
  fifth card you play burns brighter for a further +5. Card faces
  always print the true number, bonuses included, in gold.
- **Read the intent:** each foe telegraphs its next *two* moves.
  Block the big strike, chill it weaker, shatter a guard, set up a
  Backdraft on a burning foe, or race it to zero.
- **Grow the deck:** a lantern blessing every fourth round (choose 1
  of 3), and between duels draft a rare card or a run-long relic.
  Sable shuffles Gloom curses into your deck; Vesper enrages below
  40% life. Shield fades after the foe's turn.
- Three difficulties — Cozy, Standard, Nightmare — a graded score
  (S/A/B/C) with run statistics, and `?seed=N` replays a run exactly.
  `M` mutes.

## Run it

Static files, no build step, no network: open `game/index.html` in a
desktop browser, or `node serve.ts` and visit http://localhost:8080.

## Layout

- `game/src/cards.js` — suits, all 28 cards, the starting deck
- `game/src/foes.js` — the three foes, difficulties, blessings, relics
- `game/src/engine.js` — rules: chains, Kindle, intents, drafts, scoring
- `game/src/art.js` — the dusk clearing, table and duelists, drawn in code
- `game/src/render.js` — cards, HUD, title / draft / end screens
- `game/src/audio.js` — WebAudio voices, no audio files
- `game/src/main.js` — input, animation loop, screenshot staging
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes the dossier)

MIT licensed. Original art, names and rules; drawn entirely in code.
