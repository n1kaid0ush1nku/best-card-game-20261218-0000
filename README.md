# Lantern Duel

A card duel for the last light of dusk. Vesper, the Gloaming Fox, wants
your lantern; you keep it lit with a 24-card deck of four suits —
▲ Ember, ◆ Frost, ● Thorn, ★ Starlight.

## How to play

- Click a card (or press `1`–`8`) to play it; `Enter` ends your turn.
- **Chain suits:** the second card of a suit in a row is +2, the third
  and beyond +4 — damage, shield and healing alike.
- **Read her intent:** Vesper telegraphs exactly what she will do.
  Block the big strike, chill it weaker, burn her down, or race her.
- Shield fades after her turn. Energy grows as rounds pass; every
  fourth round the lantern offers a blessing. She gains strength
  every four rounds too — finish her before the dark does.
- `M` mutes. `?seed=N` replays a shuffled duel deterministically.

## Run it

Static files, no build step, no network: open `game/index.html` in a
desktop browser, or `node serve.ts` and visit http://localhost:8080.

## Layout

- `game/src/cards.js` — suits, the card pool, both decks
- `game/src/engine.js` — rules: turns, chains, statuses, Vesper's intent
- `game/src/render.js` — the canvas table, cards and screens
- `game/src/audio.js` — WebAudio voices, no audio files
- `game/src/main.js` — input, animation loop, screenshot staging
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes the dossier)

MIT licensed. Original art, names and rules; drawn entirely in code.
