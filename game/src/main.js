// main.js — Lantern Duel's shell: canvas scaling, mouse and keyboard
// input, the animation loop, and turning engine events into flying
// cards, floaters, particles, shake and sound. ?shot=duel|title|win|
// lose stages the four screenshot moments from real game states;
// ?seed= replays a run deterministically.

import { newGame, setupDuel, playCard, endTurn, chooseBlessing, chooseReward } from './engine.js';
import { draw as render, cardRects, optionRects, END_TURN, START_BTN, DIFF_RECTS, W, H } from './render.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;

let difficulty = 'standard';
let state = newGame(seed, difficulty);
const fx = {
  time: 0, hover: -1, hoverOption: -1,
  floaters: [], particles: [], flyers: [],
  shake: 0, foeFlash: 0, playerFlash: 0, foeLunge: 0,
};
let lastPhase = state.phase;

// Stage the screenshot moments with the real engine, mid-run states
// included, so every screenshot is the game itself at its best.
function stageShot(name) {
  if (name === 'title') { state.phase = 'title'; return; }
  if (name === 'duel') {
    // Duel 2 against Sable, round 5: a chain building, the Kindle
    // meter full, burn and vulnerability ticking, intent telegraphed.
    state.encounter = 1;
    state.relics = [
      { id: 'fox-bell', icon: '🔔', label: 'Fox Bell' },
      { id: 'star-map', icon: '★', label: 'Star Map' },
    ];
    setupDuel(state);
    state.phase = 'play';
    state.round = 5;
    state.foe.hp = 38; state.foe.burn = 3; state.foe.burnTurns = 2;
    state.foe.vuln = 3; state.foe.vulnTurns = 2; state.foe.shield = 6;
    state.player.hp = 29; state.player.shield = 7;
    state.player.strength = 2; state.player.thorns = 3;
    state.player.energy = 4; state.player.maxEnergy = 5;
    state.player.hand = ['lantern-flare', 'backdraft', 'glacier-wall', 'briar-snap', 'gravity-well', 'wish'];
    state.chainSuit = 'ember'; state.chain = 1; state.kindle = 4;
    state.lastPlayed = ['kindling', 'cinder-jab'];
    state.intents = [
      { kind: 'strike', value: 13, icon: '⚔', label: '⚔ Sable will strike for 13', short: '⚔ 13' },
      { kind: 'curse', value: 1, icon: '☾', label: '☾ Sable will curse your deck with Gloom', short: '☾ curse' },
    ];
    state.log = [
      'Sable lands without a sound.',
      'Kindling: Sable will burn for 3 a turn.',
      'Burn singes Sable for 3.',
      'Cinder Jab hits Sable for 8 (+2).',
      'Gravity Well: Sable takes +3 from every hit.',
    ];
    return;
  }
  if (name === 'reward') {
    state.phase = 'reward';
    state.foe.hp = 0;
    state.rewardChoices = [
      { type: 'card', cardId: 'dawn-herald' },
      { type: 'card', cardId: 'supernova' },
      { type: 'relic', id: 'long-wick', icon: '🕯', label: 'Long Wick', text: '+1 energy every turn, all run.' },
    ];
    return;
  }
  if (name === 'win' || name === 'lose') {
    state.encounter = 2;
    state.relics = [
      { id: 'fox-bell', icon: '🔔', label: 'Fox Bell' },
      { id: 'ember-heart', icon: '♥', label: 'Ember Heart' },
    ];
    setupDuel(state);
    state.stats = { cardsPlayed: 41, damageDealt: 238, biggestChain: 4, kindled: 7 };
    state.totalRounds = 17;
    if (name === 'win') {
      state.phase = 'win';
      state.player.hp = 18; state.player.maxHp = 50; state.foe.hp = 0;
      state.score = 2310; state.grade = 'S';
    } else {
      state.phase = 'lose';
      state.round = 8; state.player.hp = 0;
      state.foe.hp = 24; state.foe.enraged = true;
      state.score = 1180; state.grade = '—';
    }
  }
}
if (params.get('shot')) stageShot(params.get('shot'));

function resize() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.width = Math.round(W * scale * devicePixelRatio);
  canvas.height = Math.round(H * scale * devicePixelRatio);
  canvas.style.width = `${Math.round(W * scale)}px`;
  canvas.style.height = `${Math.round(H * scale)}px`;
}
addEventListener('resize', resize);
resize();

function toGame(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H,
  };
}

function inside(p, r) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }

function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 3.2;
    fx.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2, r: 2 + Math.random() * 3.5, life: 1, color });
  }
}

function floater(x, y, text, color, size = 26) {
  fx.floaters.push({ x, y, text, color, size, life: 1.4 });
}

// Drain engine events into juice + sound + the aria status line.
function drainEvents() {
  for (const e of state.events.splice(0)) {
    const foeSide = e.side === 'foe';
    const x = foeSide ? W / 2 : 104;
    const y = foeSide ? 150 : 400;
    if (e.kind === 'hit') {
      if (e.amount > 0) { floater(x, y, `−${e.amount}`, foeSide ? '#ffd166' : '#ff8a7a', 34); fx.shake = Math.max(fx.shake, 7); sfx.hit(); }
      if (e.blocked > 0) { floater(x, y + 36, `🛡 −${e.blocked}`, '#cfe8ff', 20); sfx.blocked(); }
      if (foeSide) fx.foeFlash = 10; else fx.playerFlash = 10;
      burst(x, y, foeSide ? '#ffb35c' : '#ff8a7a', 14);
    } else if (e.kind === 'heal' && e.amount > 0) {
      floater(x, y, `+${e.amount} ✚`, '#7ed957', 26); sfx.heal(); burst(x, y, '#7ed957', 10);
    } else if (e.kind === 'play' && e.side === 'player') {
      sfx.play(e.suit);
      if (e.kindled) { floater(W / 2, 380, 'KINDLED!', '#ff8a3d', 30); burst(W / 2, 420, '#ff8a3d', 22); }
    } else if (e.kind === 'foeMove') {
      fx.foeLunge = 1;
      sfx.turn();
    } else if (e.kind === 'enrage') {
      floater(W / 2, 110, '☾ MOONRISE — ENRAGED', '#ff6b5e', 28);
      fx.shake = Math.max(fx.shake, 10);
      burst(W / 2, 150, '#ff6b5e', 26);
    } else if (e.kind === 'curse') {
      floater(104, 560, '☾ Gloom added', '#c792ff', 22);
    } else if (e.kind === 'blessing') {
      sfx.blessing(); burst(104, 400, '#ffd166', 26);
    }
  }
  status.textContent = state.log[state.log.length - 1] || '';
  if (state.phase !== lastPhase) {
    if (state.phase === 'win') sfx.win();
    if (state.phase === 'lose') sfx.lose();
    lastPhase = state.phase;
  }
}

function startRun() {
  sfx.unlock();
  state = newGame(seed + Math.floor(Math.random() * 100000), difficulty);
  state.phase = 'play';
  fx.floaters = []; fx.particles = []; fx.flyers = [];
  lastPhase = 'play';
  drainEvents();
}

function tryPlay(index) {
  sfx.unlock();
  const rect = cardRects(state, fx.hover)[index];
  const cardId = state.player.hand[index];
  if (playCard(state, index)) {
    if (rect) {
      fx.flyers.push({
        cardId, t: 0,
        x: rect.x + rect.w / 2, y: rect.y + rect.h / 2,
        tx: W / 2, ty: 440,
      });
    }
    fx.hover = -1;
    drainEvents();
  } else {
    sfx.denied();
  }
}

canvas.addEventListener('pointermove', (event) => {
  const p = toGame(event);
  fx.hover = -1;
  cardRects(state, fx.hover).forEach((r, i) => { if (inside(p, r)) fx.hover = i; });
  fx.hoverOption = -1;
  optionRects().forEach((r, i) => { if (inside(p, r)) fx.hoverOption = i; });
  const overButton = inside(p, START_BTN) || inside(p, END_TURN)
    || DIFF_RECTS.some((r) => inside(p, r));
  canvas.style.cursor = fx.hover >= 0 || fx.hoverOption >= 0 || overButton ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (event) => {
  const p = toGame(event);
  sfx.unlock();
  if (state.phase === 'title') {
    const diff = DIFF_RECTS.find((r) => inside(p, r));
    if (diff) {
      difficulty = diff.id;
      state = newGame(seed, difficulty);
      sfx.play('starlight');
      return;
    }
    if (inside(p, START_BTN)) startRun();
    return;
  }
  if (state.phase === 'win' || state.phase === 'lose') {
    if (inside(p, START_BTN)) startRun();
    return;
  }
  if (state.phase === 'blessing' || state.phase === 'reward') {
    const i = optionRects().findIndex((r) => inside(p, r));
    if (i >= 0) {
      if (state.phase === 'blessing') chooseBlessing(state, i);
      else chooseReward(state, i);
      drainEvents();
    }
    return;
  }
  if (inside(p, END_TURN)) { endTurn(state); drainEvents(); return; }
  const rects = cardRects(state, fx.hover);
  for (let i = rects.length - 1; i >= 0; i--) {
    if (inside(p, rects[i])) { tryPlay(i); return; }
  }
});

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { status.textContent = toggleMute() ? 'Sound off' : 'Sound on'; return; }
  if (state.phase === 'title') {
    if (['1', '2', '3'].includes(key)) {
      difficulty = DIFF_RECTS[Number(key) - 1].id;
      state = newGame(seed, difficulty);
    }
    if (key === 'enter' || key === ' ') startRun();
    return;
  }
  if ((state.phase === 'win' || state.phase === 'lose') && key === 'enter') { startRun(); return; }
  if ((state.phase === 'blessing' || state.phase === 'reward') && ['1', '2', '3'].includes(key)) {
    if (state.phase === 'blessing') chooseBlessing(state, Number(key) - 1);
    else chooseReward(state, Number(key) - 1);
    drainEvents();
    return;
  }
  if (state.phase !== 'play') return;
  if (key === 'enter' || key === 'e') { endTurn(state); drainEvents(); return; }
  const n = Number(key);
  if (n >= 1 && n <= state.player.hand.length) tryPlay(n - 1);
});

let last = performance.now();
function frame(now) {
  fx.time = now;
  const dt = Math.min(50, now - last) / 16.7;
  last = now;
  fx.shake = Math.max(0, fx.shake - dt * 0.9);
  fx.foeFlash = Math.max(0, fx.foeFlash - dt);
  fx.playerFlash = Math.max(0, fx.playerFlash - dt);
  fx.foeLunge = Math.max(0, fx.foeLunge - dt * 0.045);
  for (const f of fx.flyers) f.t += dt * 0.05;
  fx.flyers = fx.flyers.filter((f) => f.t < 1);
  for (const p of fx.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.05 * dt; p.life -= 0.022 * dt; }
  fx.particles = fx.particles.filter((p) => p.life > 0);
  for (const f of fx.floaters) { f.y -= 0.7 * dt; f.life -= 0.016 * dt; }
  fx.floaters = fx.floaters.filter((f) => f.life > 0);
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  render(ctx, state, fx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
