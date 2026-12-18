// foes.js — the three duels before dawn. Each foe telegraphs its next
// two intents, so every turn is a readable decision: block the big
// strike, chill it weaker, shatter the guard, or race it to zero.
// Pip teaches burn, Sable curses your deck, Vesper enrages.

export const DIFFICULTIES = [
  { id: 'cozy',      name: 'Cozy',      foeHp: 0.8,  foeHit: 0.8,  score: 0.7, blurb: 'a gentler dusk' },
  { id: 'standard',  name: 'Standard',  foeHp: 1,    foeHit: 1,    score: 1,   blurb: 'the intended duel' },
  { id: 'nightmare', name: 'Nightmare', foeHp: 1.15, foeHit: 1.25, score: 1.6, blurb: 'the dark bites back' },
];

export const FOES = [
  {
    id: 'pip', name: 'Pip, the Ember Moth', short: 'Pip', hp: 58, hand: 3,
    passive: 'Scorched Wings — Pip loves fire: its burn lasts a turn longer.',
    intro: 'Pip flutters at the lantern glass, drunk on the light.',
    moves: [
      { kind: 'strike', weight: 5, min: 8, max: 11, icon: '⚔', verb: 'will strike' },
      { kind: 'double', weight: 2, min: 4, max: 4,  icon: '⚔⚔', verb: 'will flutter-strike twice' },
      { kind: 'burn',   weight: 2, min: 2, max: 2,  icon: '🔥', verb: 'will set you burning' },
      { kind: 'guard',  weight: 1, min: 8, max: 8,  icon: '🛡', verb: 'will fold its wings and guard' },
    ],
  },
  {
    id: 'sable', name: 'Sable, the Dusk Owl', short: 'Sable', hp: 92, hand: 4,
    passive: 'Gloomfeather — Sable shuffles Gloom curses into your deck.',
    intro: 'Sable lands without a sound. Your deck feels heavier already.',
    moves: [
      { kind: 'strike', weight: 4, min: 12, max: 15, icon: '⚔', verb: 'will strike' },
      { kind: 'double', weight: 2, min: 6, max: 7,   icon: '⚔⚔', verb: 'will rake twice' },
      { kind: 'curse',  weight: 2, min: 1, max: 1,   icon: '☾', verb: 'will curse your deck with Gloom' },
      { kind: 'guard',  weight: 2, min: 10, max: 10, icon: '🛡', verb: 'will mantle in shadow and guard' },
      { kind: 'might',  weight: 1, min: 1, max: 1,   icon: '▲', verb: 'is gathering strength' },
    ],
  },
  {
    id: 'vesper', name: 'Vesper, the Gloaming Fox', short: 'Vesper', hp: 142, hand: 4,
    passive: 'Moonrise — below 40% life Vesper enrages: +2 strength, bigger strikes.',
    intro: 'Vesper smiles with all her teeth. The lantern is hers, she thinks.',
    moves: [
      { kind: 'strike', weight: 5, min: 14, max: 18, icon: '⚔', verb: 'will strike' },
      { kind: 'double', weight: 2, min: 7, max: 8,   icon: '⚔⚔', verb: 'will pounce twice' },
      { kind: 'burn',   weight: 1, min: 3, max: 3,   icon: '🔥', verb: 'will set you burning' },
      { kind: 'guard',  weight: 1, min: 12, max: 12, icon: '🛡', verb: 'will curl behind shadow and guard' },
      { kind: 'might',  weight: 1, min: 1, max: 1,   icon: '▲', verb: 'is gathering strength' },
    ],
  },
];

// Lantern blessings offered every fourth round — three are shown,
// one is taken. Relics are the between-duel versions and last the run.
export const BLESSINGS = [
  { id: 'mend',   icon: '☀', label: 'Warm Light',   text: 'Heal 8 life now.' },
  { id: 'energy', icon: '🕯', label: 'Second Wick',  text: '+1 max energy for the duel.' },
  { id: 'might',  icon: '🔥', label: 'Bright Flame', text: '+2 strength for the duel.' },
  { id: 'kindle', icon: '✦', label: 'Dry Tinder',   text: 'Kindle meter fills at once: next card +5.' },
  { id: 'ward',   icon: '🛡', label: 'Glass Shield', text: 'Gain 10 shield and draw 2.' },
  { id: 'thorns', icon: '🌿', label: 'Thorn Halo',   text: '+3 thorns for the duel.' },
];

export const RELICS = [
  { id: 'ember-heart', icon: '♥', label: 'Ember Heart',  text: '+8 max life, heal 8.' },
  { id: 'long-wick',   icon: '🕯', label: 'Long Wick',    text: '+1 energy every turn, all run.' },
  { id: 'fox-bell',    icon: '🔔', label: 'Fox Bell',     text: 'Start each duel with 8 shield.' },
  { id: 'star-map',    icon: '★', label: 'Star Map',     text: 'Draw +1 card each turn, all run.' },
];
