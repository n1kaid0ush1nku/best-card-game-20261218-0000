// engine.js — Lantern Duel's rules: a run of three duels before dawn,
// suit chains, the Kindle meter, statuses, telegraphed foe intents,
// blessings, drafted rewards and relics. Pure state transitions with
// an event log the renderer animates from; no drawing, no DOM, so the
// same code stages the screenshot moments and plays the real run.

import { CARD_BY_ID, RARE_IDS, startingDeck } from './cards.js';
import { FOES, BLESSINGS, RELICS, DIFFICULTIES } from './foes.js';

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

function pick(rand, list) { return list[Math.floor(rand() * list.length)]; }

export function newGame(seed = 1, difficultyId = 'standard') {
  const rand = mulberry32(seed);
  const difficulty = DIFFICULTIES.find((d) => d.id === difficultyId) || DIFFICULTIES[1];
  const state = {
    rand, difficulty,
    phase: 'title', // title | play | blessing | reward | win | lose
    encounter: 0, round: 1, totalRounds: 0,
    player: {
      name: 'You — Lantern Keeper', hp: 42, maxHp: 42, shield: 0,
      strength: 0, thorns: 0, focus: 0, energy: 3, maxEnergy: 3,
      deck: [], hand: [], discard: [], burn: 0, burnTurns: 0,
    },
    foe: null,
    masterDeck: startingDeck(),
    relics: [],
    chainSuit: null, chain: 0, kindle: 0,
    intents: [], log: [], events: [], lastPlayed: [],
    blessingChoices: [], rewardChoices: [],
    stats: { cardsPlayed: 0, damageDealt: 0, biggestChain: 0, kindled: 0 },
    score: 0, grade: '',
  };
  setupDuel(state);
  return state;
}

function hasRelic(state, id) { return state.relics.some((r) => r.id === id); }

// Reset per-duel state and bring in the next foe. Life, deck and
// relics carry through the run; strength, thorns and burn do not.
export function setupDuel(state) {
  const def = FOES[state.encounter];
  const me = state.player;
  me.shield = hasRelic(state, 'fox-bell') ? 8 : 0;
  me.strength = 0; me.thorns = 0; me.focus = 0; me.burn = 0; me.burnTurns = 0;
  me.deck = shuffled(state.masterDeck, state.rand);
  me.hand = []; me.discard = [];
  me.maxEnergy = 3 + (hasRelic(state, 'long-wick') ? 1 : 0);
  me.energy = me.maxEnergy;
  const hp = Math.round(def.hp * state.difficulty.foeHp);
  state.foe = {
    def, name: def.name, short: def.short, hp, maxHp: hp, shield: 0,
    strength: 0, chill: 0, burn: 0, burnTurns: 0, vuln: 0, vulnTurns: 0,
    hand: Array.from({ length: def.hand }, () => 'back'), deckCount: 16,
    enraged: false,
  };
  state.round = 1;
  state.chainSuit = null; state.chain = 0;
  state.lastPlayed = [];
  draw(state, me, 5);
  state.intents = [planIntent(state), planIntent(state)];
  say(state, def.intro);
}

function say(state, text) {
  state.log.push(text);
  if (state.log.length > 7) state.log.shift();
}

export function draw(state, who, n) {
  for (let i = 0; i < n; i++) {
    if (who.hand.length >= 7) return;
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
  if (who === state.foe) state.stats.damageDealt += lost;
  state.events.push({ kind: 'hit', side: who === state.player ? 'player' : 'foe', amount: lost, blocked, text: source });
  return lost;
}

function heal(state, who, amount) {
  const gained = Math.min(who.maxHp - who.hp, amount);
  who.hp += gained;
  state.events.push({ kind: 'heal', side: who === state.player ? 'player' : 'foe', amount: gained });
  return gained;
}

// The bonus a card would get right now: suit chain (+2, then +4),
// the Kindle meter (+5 on every fifth card) and Echo Bell focus.
export function cardBonus(state, card) {
  let bonus = 0;
  if (state.chainSuit === card.suit && card.suit !== 'gloom') bonus += state.chain >= 2 ? 4 : 2;
  if (state.kindle >= 4) bonus += 5;
  if (state.player.focus > 0 && !card.focus) bonus += state.player.focus;
  return bonus;
}

// What one hit of this card would actually deal right now — chain,
// Kindle, focus, strength, vulnerability and conditional bonuses —
// so the number printed on the card face never lies.
export function effectiveHit(state, card) {
  if (!card.damage) return 0;
  let per = card.damage + cardBonus(state, card) + state.player.strength;
  if (card.bonusIfBurning && state.foe.burnTurns > 0) per += card.bonusIfBurning;
  if (card.bonusIfShielded && state.foe.shield > 0) per += card.bonusIfShielded;
  if (state.foe.vulnTurns > 0) per += state.foe.vuln;
  return per;
}

export function canPlay(state, index) {
  if (state.phase !== 'play') return false;
  const card = CARD_BY_ID[state.player.hand[index]];
  return !!card && card.cost <= state.player.energy;
}

export function playCard(state, index) {
  if (!canPlay(state, index)) return false;
  const me = state.player, foe = state.foe;
  const card = CARD_BY_ID[me.hand[index]];
  me.hand.splice(index, 1);
  me.discard.push(card.id);
  me.energy -= card.cost;
  const bonus = cardBonus(state, card);
  const kindled = state.kindle >= 4;
  state.kindle = kindled ? 0 : state.kindle + 1;
  if (kindled) state.stats.kindled += 1;
  if (state.chainSuit === card.suit && card.suit !== 'gloom') state.chain += 1;
  else { state.chainSuit = card.suit === 'gloom' ? null : card.suit; state.chain = card.suit === 'gloom' ? 0 : 1; }
  state.stats.biggestChain = Math.max(state.stats.biggestChain, state.chain);
  state.stats.cardsPlayed += 1;
  const hit = effectiveHit(state, card); // before focus is spent
  if (me.focus > 0 && !card.focus) me.focus = 0;
  state.lastPlayed.push(card.id);
  if (state.lastPlayed.length > 3) state.lastPlayed.shift();
  state.events.push({ kind: 'play', side: 'player', suit: card.suit, cardId: card.id, text: card.name, kindled });
  const note = bonus ? ` (+${bonus}${kindled ? ' kindled' : ''})` : '';
  const parts = [];

  if (card.damage) {
    const per = hit;
    const hits = card.hits || 1;
    let lost = 0;
    for (let i = 0; i < hits; i++) lost += hurt(state, foe, per, card.name);
    parts.push(`${card.name} hits ${foe.short} for ${per}${hits > 1 ? ` ×${hits}` : ''}${note}`);
    if (card.drain && lost > 0) parts.push(`drains ${heal(state, me, Math.floor(lost * card.drain))} life`);
  }
  if (card.guard) { me.shield += card.guard + bonus; parts.push(`+${card.guard + bonus} shield${note}`); }
  if (card.heal) parts.push(`mends ${heal(state, me, card.heal + bonus)} life${note}`);
  if (card.burn) {
    foe.burn = Math.max(foe.burn, card.burn + Math.floor(bonus / 2));
    foe.burnTurns = 3;
    parts.push(`${foe.short} will burn for ${foe.burn} a turn`);
  }
  if (card.chill) { foe.chill += card.chill + bonus; parts.push(`${foe.short}'s next attack is ${foe.chill} weaker`); }
  if (card.vuln) { foe.vuln = card.vuln; foe.vulnTurns = 2; parts.push(`${foe.short} takes +${card.vuln} from every hit`); }
  if (card.thorns) { me.thorns += card.thorns; parts.push(`+${card.thorns} thorns`); }
  if (card.might) { me.strength += card.might; parts.push(`+${card.might} strength`); }
  if (card.focus) { me.focus += card.focus; parts.push(`next card +${me.focus}`); }
  if (card.energy) { me.energy += card.energy; parts.push(`+${card.energy} energy`); }
  if (card.draw) { draw(state, me, card.draw); parts.push(`draw ${card.draw}`); }
  say(state, `${parts.join(' · ')}.`);
  checkEnd(state);
  return true;
}

// Weighted intent from the foe's move table, scaled by difficulty,
// round escalation and enrage. Two are queued so the player can plan
// this turn and the next — counterplay, not guessing.
function planIntent(state) {
  const foe = state.foe;
  const total = foe.def.moves.reduce((s, m) => s + m.weight, 0);
  let roll = state.rand() * total;
  let move = foe.def.moves[0];
  for (const m of foe.def.moves) { roll -= m.weight; if (roll <= 0) { move = m; break; } }
  const escalation = Math.floor((state.round - 1) / 4);
  let value = move.min + Math.floor(state.rand() * (move.max - move.min + 1));
  if (move.kind === 'strike' || move.kind === 'double') {
    value = Math.round((value + escalation + foe.strength) * state.difficulty.foeHit);
  }
  if (move.kind === 'guard') value += escalation * 2;
  const shown = move.kind === 'double' ? `${value}×2`
    : move.kind === 'burn' ? `${value}/turn`
    : (move.kind === 'curse' || move.kind === 'might') ? '' : `${value}`;
  return {
    kind: move.kind, value, icon: move.icon,
    label: `${move.icon} ${foe.short} ${move.verb}${shown ? ` for ${shown}` : ''}`,
    short: `${move.icon} ${shown || move.kind}`,
  };
}

function foeTurn(state) {
  const foe = state.foe, me = state.player;
  if (foe.burnTurns > 0) {
    hurt(state, foe, foe.burn, 'Burn');
    say(state, `Burn singes ${foe.short} for ${foe.burn}.`);
    foe.burnTurns -= 1;
    if (foe.burnTurns === 0) foe.burn = 0;
    if (checkEnd(state)) return;
  }
  const intent = state.intents.shift();
  state.intents.push(planIntent(state));
  state.events.push({ kind: 'foeMove', side: 'foe', move: intent.kind, text: intent.label });
  const strikeOnce = (raw) => {
    const value = Math.max(0, raw - foe.chill);
    foe.chill = 0;
    hurt(state, me, value, `${foe.short} strikes`);
    say(state, `${foe.short} strikes for ${value}.`);
    if (me.thorns > 0 && foe.hp > 0) {
      hurt(state, foe, me.thorns, 'Thorns');
      say(state, `Thorns bite ${foe.short} for ${me.thorns}.`);
    }
  };
  if (intent.kind === 'strike') strikeOnce(intent.value);
  else if (intent.kind === 'double') { strikeOnce(intent.value); if (me.hp > 0) strikeOnce(intent.value); }
  else if (intent.kind === 'guard') { foe.shield += intent.value; say(state, `${foe.short} guards: +${intent.value} shield.`); }
  else if (intent.kind === 'burn') {
    me.burn = Math.max(me.burn, intent.value);
    me.burnTurns = foe.def.id === 'pip' ? 4 : 3;
    say(state, `Embers catch your sleeve: you burn for ${me.burn} a turn.`);
  } else if (intent.kind === 'curse') {
    state.masterDeck.push('gloom');
    me.discard.push('gloom');
    state.events.push({ kind: 'curse', side: 'player', text: 'Gloom' });
    say(state, 'Sable drops a Gloom curse into your deck.');
  } else if (intent.kind === 'might') {
    foe.strength += 1;
    say(state, `${foe.short} grows bolder: +1 strength.`);
  }
  if (foe.vulnTurns > 0) { foe.vulnTurns -= 1; if (foe.vulnTurns === 0) foe.vuln = 0; }
  // Vesper's Moonrise enrage, once, below 40% life.
  if (foe.def.id === 'vesper' && !foe.enraged && foe.hp > 0 && foe.hp <= foe.maxHp * 0.4) {
    foe.enraged = true;
    foe.strength += 2;
    state.events.push({ kind: 'enrage', side: 'foe', text: 'Moonrise' });
    say(state, 'Moonrise! Vesper enrages: +2 strength.');
  }
}

// End the player's turn: the foe acts on its telegraphed intent,
// statuses tick, a new round begins — fresh energy, two drawn cards,
// and every fourth round a lantern blessing to choose.
export function endTurn(state) {
  if (state.phase !== 'play') return;
  const me = state.player;
  state.chainSuit = null; state.chain = 0;
  state.totalRounds += 1;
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
  const growth = Math.min(2, Math.floor((state.round - 1) / 2));
  me.maxEnergy = 3 + growth + (hasRelic(state, 'long-wick') ? 1 : 0) + (state.bonusEnergy || 0);
  me.energy = me.maxEnergy;
  draw(state, me, 2 + (hasRelic(state, 'star-map') ? 1 : 0));
  if (state.round % 4 === 0) {
    state.phase = 'blessing';
    state.blessingChoices = shuffled(BLESSINGS, state.rand).slice(0, 3);
    say(state, 'The lantern flares. Choose a blessing.');
  }
}

export function chooseBlessing(state, index) {
  if (state.phase !== 'blessing') return;
  const choice = state.blessingChoices[index];
  if (!choice) return;
  const me = state.player;
  if (choice.id === 'mend') heal(state, me, 8);
  if (choice.id === 'energy') { state.bonusEnergy = (state.bonusEnergy || 0) + 1; me.maxEnergy += 1; me.energy += 1; }
  if (choice.id === 'might') me.strength += 2;
  if (choice.id === 'kindle') state.kindle = 4;
  if (choice.id === 'ward') { me.shield += 10; draw(state, me, 2); }
  if (choice.id === 'thorns') me.thorns += 3;
  state.events.push({ kind: 'blessing', side: 'player', text: choice.label });
  say(state, `Blessing taken: ${choice.label}.`);
  state.phase = 'play';
}

// Between duels: draft one of three — two rare cards and a relic (or
// a deep heal once the relics run out). The run's build takes shape.
function offerReward(state) {
  const rares = shuffled(RARE_IDS, state.rand).slice(0, 2);
  const unowned = RELICS.filter((r) => !hasRelic(state, r.id));
  const third = unowned.length
    ? { type: 'relic', ...pick(state.rand, unowned) }
    : { type: 'heal', icon: '☀', label: 'Deep Rest', text: 'Heal 14 life and +4 max life.' };
  state.rewardChoices = [
    { type: 'card', cardId: rares[0] },
    { type: 'card', cardId: rares[1] },
    third,
  ];
  state.phase = 'reward';
  say(state, `${state.foe.short} bows out. The lantern offers a reward.`);
}

export function chooseReward(state, index) {
  if (state.phase !== 'reward') return;
  const choice = state.rewardChoices[index];
  if (!choice) return;
  const me = state.player;
  if (choice.type === 'card') {
    state.masterDeck.push(choice.cardId);
    say(state, `${CARD_BY_ID[choice.cardId].name} joins your deck.`);
  } else if (choice.type === 'relic') {
    state.relics.push(choice);
    if (choice.id === 'ember-heart') { me.maxHp += 8; heal(state, me, 8); }
    say(state, `Relic taken: ${choice.label}.`);
  } else {
    me.maxHp += 4;
    heal(state, me, 14);
    say(state, 'You rest by the lantern light.');
  }
  state.events.push({ kind: 'blessing', side: 'player', text: choice.label || CARD_BY_ID[choice.cardId]?.name });
  state.encounter += 1;
  state.bonusEnergy = 0;
  heal(state, me, 4); // a breath between duels
  setupDuel(state);
  state.phase = 'play';
}

function finish(state, won) {
  state.phase = won ? 'win' : 'lose';
  const base = won ? 1200 : state.encounter * 300;
  const raw = base + state.player.hp * 20 + state.stats.damageDealt * 2
    + state.stats.biggestChain * 40 - state.totalRounds * 10;
  state.score = Math.max(0, Math.round(raw * state.difficulty.score));
  state.grade = !won ? '—'
    : state.score >= 2200 ? 'S' : state.score >= 1800 ? 'A'
    : state.score >= 1400 ? 'B' : 'C';
  say(state, won
    ? 'Vesper bows and melts into the dusk. Dawn finds the lantern lit.'
    : 'The lantern gutters out. The dark keeps its prize — this time.');
}

function checkEnd(state) {
  if (state.foe.hp <= 0) {
    if (state.encounter >= FOES.length - 1) finish(state, true);
    else offerReward(state);
    return true;
  }
  if (state.player.hp <= 0) { finish(state, false); return true; }
  return false;
}

// Contextual onboarding for the first duel; silent once you know.
export function tutorialHint(state) {
  if (state.phase !== 'play' || state.encounter > 0) return '';
  if (state.round === 1 && state.stats.cardsPlayed === 0)
    return 'Click a card (or press 1–7). The number in the gold orb is its energy cost.';
  if (state.round === 1)
    return 'Same suit in a row = a chain: the next card of that suit is +2, then +4.';
  if (state.round === 2)
    return `Read ${state.foe.short}'s intent above the table — shield or chill before the big hit lands.`;
  if (state.round === 3)
    return 'Every fifth card is Kindled (+5). Watch the flame meter by your portrait.';
  return '';
}
