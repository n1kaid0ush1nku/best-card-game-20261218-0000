// cards.js — the four lantern suits and every card in Lantern Duel.
// A suit is told apart by colour AND shape, never by text alone:
// ember is an orange triangle, frost a cyan diamond, thorn a green
// circle, starlight a violet star. Playing cards of one suit in a row
// builds a chain that strengthens each next card of that suit.

export const SUITS = {
  ember:     { name: 'Ember',     glyph: '▲', color: '#ff8a3d', deep: '#8a3b12', soft: '#ffd9b8' },
  frost:     { name: 'Frost',     glyph: '◆', color: '#4fd8e8', deep: '#14586b', soft: '#c9f4fb' },
  thorn:     { name: 'Thorn',     glyph: '●', color: '#7ed957', deep: '#2c5e1e', soft: '#dcf7c9' },
  starlight: { name: 'Starlight', glyph: '★', color: '#c792ff', deep: '#4b2a7a', soft: '#ecd9ff' },
};

// kind: strike (damage), guard (shield), mend (heal), draw, burn
// (damage over time on the foe), chill (weaken the foe's next hit),
// surge (energy now), might (permanent +strength).
export const CARDS = [
  { id: 'cinder-jab',    suit: 'ember',     cost: 1, kind: 'strike', value: 6,  name: 'Cinder Jab',    text: 'Deal 6 damage.' },
  { id: 'lantern-flare', suit: 'ember',     cost: 2, kind: 'strike', value: 10, name: 'Lantern Flare', text: 'Deal 10 damage.' },
  { id: 'kindling',      suit: 'ember',     cost: 1, kind: 'burn',   value: 3,  name: 'Kindling',      text: 'Foe burns for 3 each turn (3 turns).' },
  { id: 'hearth-ward',   suit: 'ember',     cost: 1, kind: 'guard',  value: 7,  name: 'Hearth Ward',   text: 'Gain 7 shield.' },
  { id: 'frost-shard',   suit: 'frost',     cost: 1, kind: 'strike', value: 5,  name: 'Frost Shard',   text: 'Deal 5 damage. Draw 1.', draw: 1 },
  { id: 'glacier-wall',  suit: 'frost',     cost: 2, kind: 'guard',  value: 12, name: 'Glacier Wall',  text: 'Gain 12 shield.' },
  { id: 'deep-chill',    suit: 'frost',     cost: 1, kind: 'chill',  value: 4,  name: 'Deep Chill',    text: "Foe's next attack deals 4 less." },
  { id: 'still-water',   suit: 'frost',     cost: 2, kind: 'mend',   value: 8,  name: 'Still Water',   text: 'Heal 8 life.' },
  { id: 'briar-snap',    suit: 'thorn',     cost: 1, kind: 'strike', value: 4,  name: 'Briar Snap',    text: 'Deal 4 damage twice.', hits: 2 },
  { id: 'root-armor',    suit: 'thorn',     cost: 1, kind: 'guard',  value: 6,  name: 'Root Armor',    text: 'Gain 6 shield. Heal 2.', heal: 2 },
  { id: 'wild-growth',   suit: 'thorn',     cost: 2, kind: 'might',  value: 2,  name: 'Wild Growth',   text: 'Gain +2 strength for the duel.' },
  { id: 'seed-rain',     suit: 'thorn',     cost: 1, kind: 'draw',   value: 2,  name: 'Seed Rain',     text: 'Draw 2 cards.' },
  { id: 'starfall',      suit: 'starlight', cost: 3, kind: 'strike', value: 16, name: 'Starfall',      text: 'Deal 16 damage.' },
  { id: 'comet-tail',    suit: 'starlight', cost: 2, kind: 'surge',  value: 2,  name: 'Comet Tail',    text: 'Gain 2 energy. Draw 1.', draw: 1 },
  { id: 'moon-veil',     suit: 'starlight', cost: 1, kind: 'guard',  value: 5,  name: 'Moon Veil',     text: 'Gain 5 shield. Draw 1.', draw: 1 },
  { id: 'wish',          suit: 'starlight', cost: 2, kind: 'mend',   value: 6,  name: 'Small Wish',    text: 'Heal 6 life. Draw 1.', draw: 1 },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// The starting deck: two copies of the cheap workhorses, one of the
// finishers — 24 cards, every suit represented so chains are a choice,
// not luck.
export function startingDeck() {
  const recipe = [
    ['cinder-jab', 3], ['lantern-flare', 1], ['kindling', 1], ['hearth-ward', 2],
    ['frost-shard', 2], ['glacier-wall', 1], ['deep-chill', 1], ['still-water', 1],
    ['briar-snap', 2], ['root-armor', 2], ['wild-growth', 1], ['seed-rain', 1],
    ['starfall', 1], ['comet-tail', 1], ['moon-veil', 2], ['wish', 1],
  ];
  const deck = [];
  for (const [id, n] of recipe) for (let i = 0; i < n; i++) deck.push(id);
  return deck;
}

// The opponent's deck is simpler and meaner: mostly strikes, a little
// guard, one burn. Its hand is shown face-down; its intent is not.
export function foeDeck() {
  return [
    'cinder-jab', 'cinder-jab', 'lantern-flare', 'kindling', 'hearth-ward',
    'frost-shard', 'briar-snap', 'briar-snap', 'root-armor', 'starfall',
    'cinder-jab', 'lantern-flare', 'hearth-ward', 'frost-shard', 'briar-snap',
    'kindling', 'root-armor', 'cinder-jab', 'lantern-flare', 'starfall',
  ];
}
