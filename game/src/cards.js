// cards.js — the four lantern suits and all 28 cards in Lantern Duel.
// A suit is told apart by colour AND shape, never by text alone:
// ember is an orange triangle, frost a cyan diamond, thorn a green
// circle, starlight a violet star. Playing cards of one suit in a row
// builds a chain that strengthens each next card of that suit, and
// every fifth card played is Kindled for a further bonus.
//
// Card fields the engine resolves, in order: damage (hits times,
// bonusIfBurning / bonusIfShielded add first), guard, heal, burn,
// chill, vuln, thorns, might, focus, energy, draw.

export const SUITS = {
  ember:     { name: 'Ember',     glyph: '▲', color: '#ff8a3d', deep: '#8a3b12', soft: '#ffe3c4' },
  frost:     { name: 'Frost',     glyph: '◆', color: '#4fd8e8', deep: '#14586b', soft: '#d2f5fc' },
  thorn:     { name: 'Thorn',     glyph: '●', color: '#7ed957', deep: '#2c5e1e', soft: '#e2f8d2' },
  starlight: { name: 'Starlight', glyph: '★', color: '#c792ff', deep: '#4b2a7a', soft: '#f0e0ff' },
  gloom:     { name: 'Gloom',     glyph: '☾', color: '#8d86a8', deep: '#2c2740', soft: '#d8d4e8' },
};

export const CARDS = [
  // --- Ember ▲ burn and burst ---
  { id: 'cinder-jab',    suit: 'ember', cost: 1, name: 'Cinder Jab',    tag: 'Strike',  damage: 6,  text: 'Deal 6 damage.' },
  { id: 'lantern-flare', suit: 'ember', cost: 2, name: 'Lantern Flare', tag: 'Strike',  damage: 10, text: 'Deal 10 damage.' },
  { id: 'kindling',      suit: 'ember', cost: 1, name: 'Kindling',      tag: 'Burn',    burn: 3,    text: 'Foe burns for 3 each turn (3 turns).' },
  { id: 'hearth-ward',   suit: 'ember', cost: 1, name: 'Hearth Ward',   tag: 'Guard',   guard: 7,   text: 'Gain 7 shield.' },
  { id: 'backdraft',     suit: 'ember', cost: 2, name: 'Backdraft',     tag: 'Strike',  damage: 7, bonusIfBurning: 8, text: 'Deal 7 damage. +8 if the foe is burning.' },
  { id: 'phoenix-plume', suit: 'ember', cost: 2, name: 'Phoenix Plume', tag: 'Mend',    heal: 5, burn: 2, draw: 1, text: 'Heal 5. Foe burns for 2. Draw 1.' },
  // --- Frost ◆ guard, chill, shatter ---
  { id: 'frost-shard',   suit: 'frost', cost: 1, name: 'Frost Shard',   tag: 'Strike',  damage: 5, draw: 1, text: 'Deal 5 damage. Draw 1.' },
  { id: 'glacier-wall',  suit: 'frost', cost: 2, name: 'Glacier Wall',  tag: 'Guard',   guard: 12,  text: 'Gain 12 shield.' },
  { id: 'deep-chill',    suit: 'frost', cost: 1, name: 'Deep Chill',    tag: 'Chill',   chill: 4,   text: "Foe's next attack deals 4 less." },
  { id: 'still-water',   suit: 'frost', cost: 2, name: 'Still Water',   tag: 'Mend',    heal: 8,    text: 'Heal 8 life.' },
  { id: 'shatter',       suit: 'frost', cost: 1, name: 'Shatter',       tag: 'Shatter', damage: 4, bonusIfShielded: 9, text: 'Deal 4 damage. +9 if the foe is shielded.' },
  { id: 'mirror-ice',    suit: 'frost', cost: 2, name: 'Mirror Ice',    tag: 'Guard',   guard: 8, thorns: 3, text: 'Gain 8 shield and 3 thorns this duel.' },
  // --- Thorn ● growth, drain, thorns ---
  { id: 'briar-snap',    suit: 'thorn', cost: 1, name: 'Briar Snap',    tag: 'Strike',  damage: 4, hits: 2, text: 'Deal 4 damage twice.' },
  { id: 'root-armor',    suit: 'thorn', cost: 1, name: 'Root Armor',    tag: 'Guard',   guard: 6, heal: 2, text: 'Gain 6 shield. Heal 2.' },
  { id: 'wild-growth',   suit: 'thorn', cost: 2, name: 'Wild Growth',   tag: 'Growth',  might: 2,   text: 'Gain +2 strength for the duel.' },
  { id: 'seed-rain',     suit: 'thorn', cost: 1, name: 'Seed Rain',     tag: 'Draw',    draw: 2,    text: 'Draw 2 cards.' },
  { id: 'leech-vine',    suit: 'thorn', cost: 2, name: 'Leech Vine',    tag: 'Drain',   damage: 8, drain: 0.5, text: 'Deal 8 damage. Heal half the life taken.' },
  { id: 'bramble-crown', suit: 'thorn', cost: 2, name: 'Bramble Crown', tag: 'Thorns',  guard: 4, thorns: 4, text: 'Gain 4 shield and 4 thorns this duel.' },
  // --- Starlight ★ energy, focus, vulnerability ---
  { id: 'starfall',      suit: 'starlight', cost: 3, name: 'Starfall',    tag: 'Strike', damage: 16, text: 'Deal 16 damage.' },
  { id: 'comet-tail',    suit: 'starlight', cost: 2, name: 'Comet Tail',  tag: 'Surge',  energy: 2, draw: 1, text: 'Gain 2 energy. Draw 1.' },
  { id: 'moon-veil',     suit: 'starlight', cost: 1, name: 'Moon Veil',   tag: 'Guard',  guard: 5, draw: 1, text: 'Gain 5 shield. Draw 1.' },
  { id: 'wish',          suit: 'starlight', cost: 2, name: 'Small Wish',  tag: 'Mend',   heal: 6, draw: 1, text: 'Heal 6 life. Draw 1.' },
  { id: 'gravity-well',  suit: 'starlight', cost: 2, name: 'Gravity Well', tag: 'Hex',   vuln: 3, damage: 3, text: 'Deal 3. Foe takes +3 per hit, 2 turns.' },
  { id: 'echo-bell',     suit: 'starlight', cost: 1, name: 'Echo Bell',   tag: 'Focus',  focus: 6, draw: 1, text: 'Your next card is +6. Draw 1.' },
  // --- Rare rewards, drafted between duels ---
  { id: 'dawn-herald',   suit: 'ember', cost: 3, name: 'Dawn Herald',   tag: 'Rare', rare: true, damage: 20, text: 'Deal 20 damage.' },
  { id: 'absolute-zero', suit: 'frost', cost: 2, name: 'Absolute Zero', tag: 'Rare', rare: true, guard: 8, chill: 8, draw: 1, text: 'Gain 8 shield. Foe hits 8 weaker. Draw 1.' },
  { id: 'worldtree',     suit: 'thorn', cost: 2, name: 'Worldtree',     tag: 'Rare', rare: true, might: 3, heal: 4, text: 'Gain +3 strength. Heal 4.' },
  { id: 'supernova',     suit: 'starlight', cost: 3, name: 'Supernova', tag: 'Rare', rare: true, damage: 11, draw: 2, text: 'Deal 11 damage. Draw 2.' },
  // --- The curse Sable shuffles into your deck ---
  { id: 'gloom',         suit: 'gloom', cost: 1, name: 'Gloom',         tag: 'Curse', draw: 1, text: 'A dead weight. Play it to draw 1 and be rid of it.' },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));
export const RARE_IDS = CARDS.filter((c) => c.rare).map((c) => c.id);

// The starting deck: 24 cards, every suit represented so chains are a
// choice, not luck. Drafted rares and Gloom curses join it mid-run.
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

// The big number printed on a card face, by its main effect.
export function cardHeadline(card) {
  if (card.damage) return `⚔ ${card.damage}${card.hits ? `×${card.hits}` : ''}`;
  if (card.guard) return `🛡 ${card.guard}`;
  if (card.heal) return `✚ ${card.heal}`;
  if (card.burn) return `🔥 ${card.burn}`;
  if (card.chill) return `❄ ${card.chill}`;
  if (card.might) return `⚔ +${card.might}`;
  if (card.energy) return `⚡ +${card.energy}`;
  if (card.focus) return `✦ +${card.focus}`;
  if (card.draw) return `🂠 ${card.draw}`;
  return '✦';
}
