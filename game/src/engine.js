// engine.js — Lantern Duel's rules: turns, chains, statuses, the foe.
// Pure state transitions with an event log the renderer animates from;
// no drawing and no DOM in here, so the same code stages the
// screenshot moments and plays the real duel.

import { CARD_BY_ID, startingDeck, foeDeck } from './cards.js';

// Small deterministic RNG so ?seed= replays a duel exactly.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(ids, rand) {
  const deck = ids.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function fighter(name, hp, deckIds, rand) {
  return {
    name, hp, maxHp: hp, shield: 0, strength: 0,
    energy: 3, maxEnergy: 3,
    deck: shuffled(deckIds, rand), hand: [], discard: [],
    burn: 0, burnTurns: 0, chill: 0,
  };
}

export function newGame(seed = 1) {
  const rand = mulberry32(seed);
  const state = {
    rand,
    phase: 'title', // title | play | blessing | win | lose
    round: 1,
    player: fighter('You, the Lantern Keeper', 38, startingDeck(), rand),
    foe: fighter('Vesper, the Gloaming Fox', 92, foeDeck(), rand),
    chainSuit: null, chain: 0,
    intent: null,
    log: [],
    events: [], // {kind, side, amount, text} for floaters and sound
    blessingChoices: [],
    score: 0,
  };
  draw(state, state.player, 5);
  draw(state, state.foe, 4);
  planIntent(state);
  say(state, 'Vesper circles the lantern light. Your move.');
  return state;
}

function say(state, text) {
  state.log.push(text);
  if (state.log.length > 6) state.log.shift();
}

export function draw(state, who, n) {
  for (let i = 0; i < n; i++) {
    if (who.hand.length >= 8) return;
    if (who.deck.length === 0) {
      who.deck = shuffled(who.discard, state.rand);
      who.discard = [];
      if (who.deck.length === 0) return;
    }
    who.hand.push(who.deck.pop());
  }
}

// Damage passes through shield first; returns life actually lost.
function hurt(state, who, amount, source) {
  const blocked = Math.min(who.shield, amount);
  who.shield -= blocked;
  const lost = amount - blocked;
  who.hp = Math.max(0, who.hp - lost);
  state.events.push({ kind: 'hit', side: who === state.player ? 'player' : 'foe', amount: lost, blocked, text: source });
  return lost;
}

function heal(state, who, amount) {
  const gained = Math.min(who.maxHp - who.hp, amount);
  who.hp += gained;
  state.events.push({ kind: 'heal', side: who === state.player ? 'player' : 'foe', amount: gained });
  return gained;
}

// The chain bonus: the 2nd card of a suit in a row is +2, the 3rd and
// beyond +4, applied to damage, shield and healing alike.
export function chainBonus(state, card) {
  if (state.chainSuit !== card.suit) return 0;
  return state.chain >= 2 ? 4 : 2;
}

export function canPlay(state, index) {
  if (state.phase !== 'play') return false;
  const card = CARD_BY_ID[state.player.hand[index]];
  return card && card.cost <= state.player.energy;
}

// Play the player's hand card at `index`. Returns true if it resolved.
export function playCard(state, index) {
  if (!canPlay(state, index)) return false;
  const me = state.player, foe = state.foe;
  const card = CARD_BY_ID[me.hand[index]];
  me.hand.splice(index, 1);
  me.discard.push(card.id);
  me.energy -= card.cost;
  const bonus = chainBonus(state, card);
  if (state.chainSuit === card.suit) state.chain += 1;
  else { state.chainSuit = card.suit; state.chain = 1; }
  const power = card.value + bonus + (card.kind === 'strike' ? me.strength : 0);
  const chainNote = bonus ? ` (chain +${bonus})` : '';
  state.events.push({ kind: 'play', side: 'player', suit: card.suit, text: card.name });

  switch (card.kind) {
    case 'strike': {
      const hits = card.hits || 1;
      for (let i = 0; i < hits; i++) hurt(state, foe, power, card.name);
      say(state, `${card.name} hits Vesper for ${power}${hits > 1 ? ` ×${hits}` : ''}${chainNote}.`);
      break;
    }
    case 'guard':
      me.shield += power;
      say(state, `${card.name}: +${power} shield${chainNote}.`);
      if (card.heal) heal(state, me, card.heal);
      break;
    case 'mend':
      say(state, `${card.name} mends ${heal(state, me, power)} life${chainNote}.`);
      break;
    case 'draw':
      draw(state, me, card.value);
      say(state, `${card.name}: draw ${card.value}.`);
      break;
    case 'burn':
      foe.burn = Math.max(foe.burn, card.value + bonus);
      foe.burnTurns = 3;
      say(state, `${card.name}: Vesper will burn for ${foe.burn} a turn.`);
      break;
    case 'chill':
      foe.chill += card.value + bonus;
      say(state, `${card.name}: Vesper's next attack is ${foe.chill} weaker.`);
      break;
    case 'surge':
      me.energy += card.value;
      say(state, `${card.name}: +${card.value} energy.`);
      break;
    case 'might':
      me.strength += card.value;
      say(state, `${card.name}: your strikes gain +${card.value} strength.`);
      break;
  }
  if (card.draw) draw(state, me, card.draw);
  checkEnd(state);
  return true;
}

// Vesper telegraphs one intent and then does exactly that, so every
// turn is a readable decision: block the big hit, or race it.
function planIntent(state) {
  const foe = state.foe, rand = state.rand;
  const escalation = Math.floor((state.round - 1) / 4); // +1 strength every 4 rounds
  const roll = rand();
  if (foe.hp <= foe.maxHp * 0.35 && roll < 0.3) {
    state.intent = { kind: 'guard', value: 10 + escalation * 2, label: `Vesper will guard for ${10 + escalation * 2}` };
  } else if (roll < 0.18) {
    state.intent = { kind: 'burn', value: 2 + escalation, label: `Vesper will set you burning (${2 + escalation}/turn)` };
  } else if (roll < 0.3) {
    state.intent = { kind: 'might', value: 1, label: 'Vesper is gathering strength (+1)' };
  } else {
    const value = 12 + Math.floor(rand() * 8) + escalation * 2 + foe.strength;
    state.intent = { kind: 'strike', value, label: `Vesper will strike for ${value}` };
  }
}

function foeTurn(state) {
  const foe = state.foe, me = state.player;
  // Burn ticks before Vesper acts.
  if (foe.burnTurns > 0) {
    hurt(state, foe, foe.burn, 'Burn');
    say(state, `Burn singes Vesper for ${foe.burn}.`);
    foe.burnTurns -= 1;
    if (foe.burnTurns === 0) foe.burn = 0;
    if (checkEnd(state)) return;
  }
  const intent = state.intent;
  state.events.push({ kind: 'play', side: 'foe', suit: 'ember', text: intent.label });
  if (intent.kind === 'strike') {
    const value = Math.max(0, intent.value - foe.chill);
    foe.chill = 0;
    hurt(state, me, value, 'Vesper strikes');
    say(state, `Vesper strikes for ${value}.`);
  } else if (intent.kind === 'guard') {
    foe.shield += intent.value;
    say(state, `Vesper curls behind shadow: +${intent.value} shield.`);
  } else if (intent.kind === 'burn') {
    me.burn = Math.max(me.burn, intent.value);
    me.burnTurns = 3;
    say(state, `Embers catch your sleeve: you burn for ${me.burn} a turn.`);
  } else if (intent.kind === 'might') {
    foe.strength += 1;
    say(state, 'Vesper grows bolder: +1 strength.');
  }
  // Vesper sheds a card and draws to keep its hand honest.
  if (foe.hand.length) foe.discard.push(foe.hand.pop());
  draw(state, foe, 1);
}

// End the player's turn: Vesper acts, statuses tick, a new round
// begins with fresh energy, two drawn cards, and — every fourth
// round — a lantern blessing to choose.
export function endTurn(state) {
  if (state.phase !== 'play') return;
  const me = state.player;
  state.chainSuit = null; state.chain = 0;
  foeTurn(state);
  if (checkEnd(state)) return;
  if (me.burnTurns > 0) {
    hurt(state, me, me.burn, 'Burn');
    say(state, `Burn singes you for ${me.burn}.`);
    me.burnTurns -= 1;
    if (me.burnTurns === 0) me.burn = 0;
    if (checkEnd(state)) return;
  }
  state.round += 1;
  me.shield = 0; // shield lasts one enemy turn, then fades
  me.maxEnergy = Math.min(6, 3 + Math.floor((state.round - 1) / 2));
  me.energy = me.maxEnergy;
  draw(state, me, 2);
  planIntent(state);
  if (state.round % 4 === 0) {
    state.phase = 'blessing';
    state.blessingChoices = [
      { id: 'mend', label: 'Warm Light', text: 'Heal 8 life now.' },
      { id: 'energy', label: 'Second Wick', text: '+1 max energy for the duel.' },
      { id: 'might', label: 'Bright Flame', text: '+2 strength for the duel.' },
    ];
    say(state, 'The lantern flares. Choose a blessing.');
  }
}

export function chooseBlessing(state, index) {
  if (state.phase !== 'blessing') return;
  const choice = state.blessingChoices[index];
  if (!choice) return;
  const me = state.player;
  if (choice.id === 'mend') heal(state, me, 8);
  if (choice.id === 'energy') { me.maxEnergy = Math.min(7, me.maxEnergy + 1); me.energy += 1; }
  if (choice.id === 'might') me.strength += 2;
  state.events.push({ kind: 'blessing', side: 'player', text: choice.label });
  say(state, `Blessing taken: ${choice.label}.`);
  state.phase = 'play';
}

function checkEnd(state) {
  if (state.foe.hp <= 0) {
    state.phase = 'win';
    state.score = Math.max(100, 1000 + state.player.hp * 25 - state.round * 40);
    say(state, 'Vesper bows and melts into the dusk. The lantern holds.');
    return true;
  }
  if (state.player.hp <= 0) {
    state.phase = 'lose';
    state.score = Math.max(0, (state.foe.maxHp - state.foe.hp) * 10);
    say(state, 'The lantern gutters out. Vesper keeps the dark.');
    return true;
  }
  return false;
}
