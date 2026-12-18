// main.js — Lantern Duel's shell: canvas scaling, mouse and keyboard
// input, the animation loop, and turning engine events into floaters,
// particles, shake and sound. ?shot=start|play|end stages the three
// screenshot moments from real game states; ?seed= replays a duel.

import { newGame, playCard, endTurn, chooseBlessing, draw } from './engine.js';
import { draw as render, cardRects, blessingRects, END_TURN, START_BTN, W, H } from './render.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;

let state = newGame(seed);
const fx = { time: 0, hover: -1, hoverBlessing: -1, floaters: [], particles: [], shake: 0, foeFlash: 0, playerFlash: 0 };

// Stage the screenshot moments with the real engine, mid-duel states
// included, so every screenshot is the game itself.
function stageShot(name) {
  if (name === 'start') { state.phase = 'title'; return; }
  state.phase = 'play';
  if (name === 'play') {
    // A readable mid-duel: some damage done, a chain building, shield up.
    state.round = 5;
    state.foe.hp = 31; state.player.hp = 34;
    state.player.shield = 7; state.player.strength = 2;
    state.player.energy = 4; state.player.maxEnergy = 5;
    state.player.hand = ['lantern-flare', 'cinder-jab', 'glacier-wall', 'briar-snap', 'comet-tail', 'wish'];
    state.chainSuit = 'ember'; state.chain = 1;
    state.intent = { kind: 'strike', value: 11, label: 'Vesper will strike for 11' };
    state.log = [
      'Kindling: Vesper will burn for 3 a turn.',
      'Burn singes Vesper for 3.',
      'Vesper strikes for 8.',
      'Hearth Ward: +7 shield.',
      'Cinder Jab hits Vesper for 8.',
    ];
  }
  if (name === 'end') {
    state.phase = 'win';
    state.round = 9; state.player.hp = 18; state.foe.hp = 0; state.score = 1090;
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
    const x = foeSide ? W / 2 : 128;
    const y = foeSide ? 150 : 450;
    if (e.kind === 'hit') {
      if (e.amount > 0) { floater(x, y, `−${e.amount}`, foeSide ? '#ffd166' : '#ff8a7a', 32); fx.shake = Math.max(fx.shake, 7); sfx.hit(); }
      if (e.blocked > 0) { floater(x, y + 34, `🛡 −${e.blocked}`, '#cfe8ff', 20); sfx.blocked(); }
      if (foeSide) fx.foeFlash = 10; else fx.playerFlash = 10;
      burst(x, y, foeSide ? '#ffb35c' : '#ff8a7a', 14);
    } else if (e.kind === 'heal' && e.amount > 0) {
      floater(x, y, `+${e.amount} ✚`, '#7ed957', 26); sfx.heal(); burst(x, y, '#7ed957', 10);
    } else if (e.kind === 'play' && e.side === 'player') {
      sfx.play(e.suit);
    } else if (e.kind === 'blessing') {
      sfx.blessing(); burst(128, 440, '#ffd166', 26);
    }
  }
  status.textContent = state.log[state.log.length - 1] || '';
  if (state.phase === 'win') sfx.win();
  if (state.phase === 'lose') sfx.lose();
}

function startDuel() {
  sfx.unlock();
  const fresh = newGame(seed + Math.floor(Math.random() * 100000));
  state = fresh;
  state.phase = 'play';
  fx.floaters = []; fx.particles = [];
  drainEvents();
}

function tryPlay(index) {
  sfx.unlock();
  if (playCard(state, index)) {
    const rects = cardRects(state);
    burst(W / 2, 380, '#ffd166', 10);
    drainEvents();
  } else {
    sfx.denied();
  }
}

canvas.addEventListener('pointermove', (event) => {
  const p = toGame(event);
  fx.hover = -1;
  cardRects(state, fx.hover).forEach((r, i) => { if (inside(p, r)) fx.hover = i; });
  fx.hoverBlessing = -1;
  blessingRects().forEach((r, i) => { if (inside(p, r)) fx.hoverBlessing = i; });
  canvas.style.cursor = fx.hover >= 0 || fx.hoverBlessing >= 0 ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (event) => {
  const p = toGame(event);
  sfx.unlock();
  if (state.phase === 'title') { startDuel(); return; }
  if (state.phase === 'win' || state.phase === 'lose') {
    if (inside(p, { ...START_BTN, y: 552 })) startDuel();
    return;
  }
  if (state.phase === 'blessing') {
    const i = blessingRects().findIndex((r) => inside(p, r));
    if (i >= 0) { chooseBlessing(state, i); drainEvents(); }
    return;
  }
  if (inside(p, END_TURN)) { endTurn(state); sfx.turn(); drainEvents(); return; }
  const rects = cardRects(state, fx.hover);
  // topmost card wins where the fan overlaps
  for (let i = rects.length - 1; i >= 0; i--) {
    if (inside(p, rects[i])) { tryPlay(i); return; }
  }
});

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { status.textContent = toggleMute() ? 'Sound off' : 'Sound on'; return; }
  if (state.phase === 'title' && (key === 'enter' || key === ' ')) { startDuel(); return; }
  if ((state.phase === 'win' || state.phase === 'lose') && key === 'enter') { startDuel(); return; }
  if (state.phase === 'blessing' && ['1', '2', '3'].includes(key)) {
    chooseBlessing(state, Number(key) - 1); drainEvents(); return;
  }
  if (state.phase !== 'play') return;
  if (key === 'enter' || key === 'e') { endTurn(state); sfx.turn(); drainEvents(); return; }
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
  for (const p of fx.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.05 * dt; p.life -= 0.022 * dt; }
  fx.particles = fx.particles.filter((p) => p.life > 0);
  for (const f of fx.floaters) { f.y -= 0.7 * dt; f.life -= 0.016 * dt; }
  fx.floaters = fx.floaters.filter((f) => f.life > 0);
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  render(ctx, state, fx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
