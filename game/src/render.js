// render.js — draws Lantern Duel on one canvas: the table with both
// hands, readable cards with live bonus previews, telegraphed intents,
// the title with its three foes and difficulties, blessing and reward
// drafts, and the victory / defeat screens with run statistics.
// Layout helpers are exported so input hit-testing uses exactly the
// rectangles that were drawn.

import { SUITS, CARD_BY_ID, cardHeadline } from './cards.js';
import { FOES, DIFFICULTIES } from './foes.js';
import { cardBonus, effectiveHit, tutorialHint } from './engine.js';
import { W, H, rr, text, wrap, backdrop, drawKeeper, drawFoe } from './art.js';

export { W, H };

const CARD_W = 134;
const CARD_H = 190;

// The hand fans across the middle of the table; six cards sit side by
// side with no overlap, seven tuck slightly. Hover lifts a card clear.
export function cardRects(state, hover = -1) {
  const n = state.player.hand.length;
  const spread = n > 1 ? Math.min(142, (842 - CARD_W) / (n - 1)) : 142;
  const totalW = n > 0 ? CARD_W + spread * (n - 1) : 0;
  const x0 = (W - totalW) / 2;
  return state.player.hand.map((_, i) => ({
    x: x0 + i * spread,
    y: H - CARD_H - 30 - (i === hover ? 38 : 0),
    w: CARD_W, h: CARD_H, i,
  }));
}

export const END_TURN = { x: W - 208, y: 436, w: 184, h: 60 };
export const START_BTN = { x: W / 2 - 160, y: 620, w: 320, h: 58 };
export const DIFF_RECTS = DIFFICULTIES.map((d, i) => ({
  x: W / 2 - 306 + i * 212, y: 540, w: 196, h: 52, id: d.id,
}));
export function optionRects() {
  return [0, 1, 2].map((i) => ({ x: W / 2 - 408 + i * 280, y: 292, w: 256, h: 252 }));
}

function panel(ctx, x, y, w, h, fill = 'rgba(10,8,24,0.62)') {
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,160,0.3)';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, 14); ctx.stroke();
}

function button(ctx, rect, label, fill, ink = '#241a33', size = 22) {
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  ctx.fillStyle = fill;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 16); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(255,240,200,0.7)'; ctx.lineWidth = 2;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 16); ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, size, ink);
}

function hpBar(ctx, x, y, w, who, label) {
  text(ctx, label, x, y - 15, 17, '#ffe9c4');
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - w / 2, y, w, 22, 11); ctx.fill();
  const frac = Math.max(0, who.hp / who.maxHp);
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, frac > 0.3 ? '#7ed957' : '#ff6b5e');
  g.addColorStop(1, frac > 0.3 ? '#3f9e4d' : '#c23b2e');
  ctx.fillStyle = g;
  if (frac > 0) { rr(ctx, x - w / 2 + 2, y + 2, (w - 4) * frac, 18, 9); ctx.fill(); }
  text(ctx, `${who.hp} / ${who.maxHp}`, x, y + 11, 15, '#ffffff');
}

// Status pills — shield, strength, burn, chill, thorns, focus,
// vulnerability — each with its own icon and colour.
function statusChips(ctx, cx, y, chips) {
  if (!chips.length) return;
  ctx.font = "700 14px Georgia, serif";
  const widths = chips.map((c) => ctx.measureText(c.label).width + 26);
  let x = cx - (widths.reduce((a, b) => a + b, 0) + (chips.length - 1) * 8) / 2;
  chips.forEach((chip, i) => {
    ctx.fillStyle = 'rgba(10,8,24,0.72)';
    rr(ctx, x, y - 13, widths[i], 26, 13); ctx.fill();
    ctx.strokeStyle = chip.color; ctx.lineWidth = 1.5;
    rr(ctx, x, y - 13, widths[i], 26, 13); ctx.stroke();
    text(ctx, chip.label, x + widths[i] / 2, y + 1, 14, chip.color);
    x += widths[i] + 8;
  });
}

function foeChips(foe) {
  const chips = [];
  if (foe.shield > 0) chips.push({ label: `🛡 ${foe.shield}`, color: '#cfe8ff' });
  if (foe.strength > 0) chips.push({ label: `⚔ +${foe.strength}`, color: '#ffb35c' });
  if (foe.burnTurns > 0) chips.push({ label: `🔥 ${foe.burn}×${foe.burnTurns}`, color: '#ff8a3d' });
  if (foe.chill > 0) chips.push({ label: `❄ −${foe.chill}`, color: '#4fd8e8' });
  if (foe.vulnTurns > 0) chips.push({ label: `◎ +${foe.vuln} taken`, color: '#c792ff' });
  if (foe.enraged) chips.push({ label: '☾ ENRAGED', color: '#ff6b5e' });
  return chips;
}

function playerChips(me) {
  const chips = [];
  if (me.shield > 0) chips.push({ label: `🛡 ${me.shield}`, color: '#cfe8ff' });
  if (me.strength > 0) chips.push({ label: `⚔ +${me.strength}`, color: '#ffb35c' });
  if (me.thorns > 0) chips.push({ label: `🌿 ${me.thorns}`, color: '#7ed957' });
  if (me.focus > 0) chips.push({ label: `✦ +${me.focus}`, color: '#ffd166' });
  if (me.burnTurns > 0) chips.push({ label: `🔥 ${me.burn}×${me.burnTurns}`, color: '#ff8a3d' });
  return chips;
}

// A card face: suit banner, cost orb, big suit art, the headline
// number (live-adjusted by chain / Kindle / focus bonus in gold),
// rules text, and a footer with suit and kind.
export function drawCardFace(ctx, card, rect, opts = {}) {
  const suit = SUITS[card.suit];
  const { x, y, w, h } = rect;
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.55;
  ctx.shadowColor = opts.kindled ? 'rgba(255,180,60,0.9)' : 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = opts.hover ? 28 : opts.kindled ? 22 : 12;
  ctx.shadowOffsetY = opts.hover ? 14 : 6;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#fffaf0');
  g.addColorStop(1, suit.soft);
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = opts.playable ? suit.color : '#9a8f7a';
  ctx.lineWidth = opts.hover ? 4 : 2.5;
  rr(ctx, x, y, w, h, 14); ctx.stroke();
  if (card.rare) { // gold inner frame for drafted rares
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2;
    rr(ctx, x + 5, y + 5, w - 10, h - 10, 10); ctx.stroke();
  }
  // suit banner with the card's name, shrunk to fit
  ctx.fillStyle = suit.deep;
  rr(ctx, x + 6, y + 6, w - 12, 40, 10); ctx.fill();
  let nameSize = 15;
  ctx.font = `700 ${nameSize}px Georgia, serif`;
  while (ctx.measureText(card.name).width > w - 52 && nameSize > 10) {
    nameSize -= 1;
    ctx.font = `700 ${nameSize}px Georgia, serif`;
  }
  text(ctx, card.name, x + w / 2 + 16, y + 26, nameSize, '#fff6e3');
  // cost orb
  ctx.fillStyle = opts.playable ? '#ffd166' : '#b8ab90';
  ctx.beginPath(); ctx.arc(x + 23, y + 26, 16, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, String(card.cost), x + 23, y + 27, 18, '#4a3205');
  // suit art: one bold glyph over two faint echoes
  ctx.globalAlpha *= 0.32;
  text(ctx, suit.glyph, x + w / 2 - 36, y + 76, 28, suit.color);
  text(ctx, suit.glyph, x + w / 2 + 36, y + 100, 28, suit.color);
  ctx.globalAlpha = opts.dim ? 0.55 : 1;
  text(ctx, suit.glyph, x + w / 2, y + 88, 56, suit.color);
  // headline number, gold when a bonus is boosting it
  const bonus = opts.bonus || 0;
  let headline = cardHeadline(card);
  if (opts.effective && card.damage) {
    headline = `⚔ ${opts.effective}${card.hits ? `×${card.hits}` : ''}`;
  } else if (bonus > 0 && (card.guard || card.heal)) {
    const base = card.guard || card.heal;
    headline = `${headline.split(' ')[0]} ${base + bonus}`;
  }
  text(ctx, headline, x + w / 2, y + 126, 21, (bonus > 0 || opts.effective > (card.damage || 0)) ? '#b8860b' : suit.deep);
  wrap(ctx, card.text, x + w / 2, y + 143, w - 20, 13, '#3d3428', 15);
  // footer: suit + kind, and the keyboard number
  text(ctx, `${suit.glyph} ${suit.name} · ${card.tag}`, x + w / 2, y + h - 13, 11.5, suit.deep);
  if (opts.key) text(ctx, opts.key, x + w - 13, y + 58, 12, 'rgba(61,52,40,0.55)');
  if (bonus > 0 && opts.playable) {
    ctx.fillStyle = opts.kindled ? '#ff8a3d' : suit.color;
    rr(ctx, x + w / 2 - 46, y - 11, 92, 22, 11); ctx.fill();
    ctx.strokeStyle = 'rgba(36,26,51,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, opts.kindled ? `KINDLED +${bonus}` : `CHAIN +${bonus}`, x + w / 2, y + 1, 12.5, '#241a33');
  }
  ctx.restore();
}

function drawCardBack(ctx, x, y, w, h, angle, glyph = '★') {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(angle);
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#3a2a5e';
  rr(ctx, -w / 2, -h / 2, w, h, 9); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#c792ff'; ctx.lineWidth = 2;
  rr(ctx, -w / 2, -h / 2, w, h, 9); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 1.5;
  rr(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 6); ctx.stroke();
  text(ctx, glyph, 0, 0, 30, '#ffd166');
  ctx.restore();
}

// A small face for the played zone and discard pile: cost, glyph, name.
function drawMiniCard(ctx, card, x, y, angle = 0) {
  const suit = SUITS[card.suit];
  ctx.save();
  ctx.translate(x + 31, y + 44);
  ctx.rotate(angle);
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
  ctx.fillStyle = suit.soft;
  rr(ctx, -31, -44, 62, 88, 8); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = suit.color; ctx.lineWidth = 2;
  rr(ctx, -31, -44, 62, 88, 8); ctx.stroke();
  ctx.fillStyle = suit.deep;
  rr(ctx, -27, -40, 54, 20, 6); ctx.fill();
  text(ctx, card.name.split(' ')[0], 4, -29, 10.5, '#fff6e3');
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(-19, -30, 9, 0, Math.PI * 2); ctx.fill();
  text(ctx, String(card.cost), -19, -29, 11, '#4a3205');
  text(ctx, suit.glyph, 0, 2, 34, suit.color);
  text(ctx, cardHeadline(card), 0, 30, 13, suit.deep);
  ctx.restore();
}

function wrapLeft(ctx, str, x, y, maxW, size, color, lineH = 17) {
  ctx.font = `600 ${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, yy, size, color, 'left', '600');
      line = word; yy += lineH;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', '600');
  return yy + lineH;
}

export function draw(ctx, state, fx) {
  const t = fx.time;
  ctx.save();
  if (fx.shake > 0) ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
  backdrop(ctx, t, state.phase === 'win' ? 1 : 0);

  if (state.phase === 'title') { drawTitle(ctx, state, fx); ctx.restore(); return; }
  if (state.phase === 'win' || state.phase === 'lose') { drawEnd(ctx, state, t); ctx.restore(); return; }

  const foe = state.foe, me = state.player;

  // --- run progress, top-left ---
  panel(ctx, 20, 20, 216, 104);
  text(ctx, `DUEL ${state.encounter + 1} OF 3`, 128, 44, 17, '#ffd166');
  FOES.forEach((f, i) => {
    const x = 76 + i * 52, y = 76;
    ctx.fillStyle = i < state.encounter ? '#7ed957' : i === state.encounter ? '#ffd166' : 'rgba(255,233,196,0.25)';
    ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill();
    text(ctx, i < state.encounter ? '✓' : String(i + 1), x, y + 1, 14, '#241a33');
  });
  text(ctx, `Round ${state.round} · ${state.difficulty.name}`, 128, 106, 14, 'rgba(255,233,196,0.85)', 'center', '600');

  // --- the foe, its hand and its life ---
  const lunge = fx.foeLunge > 0 ? Math.sin(fx.foeLunge * Math.PI) * 26 : 0;
  drawFoe(ctx, foe.def.id, W / 2, 140 + lunge, 1.02, t, fx.foeFlash > 0, foe.enraged);
  hpBar(ctx, W / 2, 244, 340, foe, foe.name);
  statusChips(ctx, W / 2, 286, foeChips(foe));
  foe.hand.forEach((_, i) => {
    drawCardBack(ctx, 884 + i * 42, 66 + Math.abs(i - 1.5) * 7, 56, 80, (i - 1.5) * 0.09);
  });
  text(ctx, `${foe.short}'s hand · deck ${foe.deckCount}`, 968, 168, 13.5, 'rgba(255,233,196,0.8)', 'center', '600');
  wrap(ctx, foe.def.passive, 968, 190, 300, 12, 'rgba(232,220,255,0.65)', 15);

  // --- telegraphed intent, and the one after it ---
  if (state.intents.length && (state.phase === 'play' || state.phase === 'blessing')) {
    const label = `⚠ ${state.intents[0].label}`;
    ctx.font = "700 19px Georgia, serif";
    const w = ctx.measureText(label).width + 46;
    ctx.fillStyle = 'rgba(90,20,20,0.85)';
    rr(ctx, W / 2 - w / 2, 308, w, 38, 19); ctx.fill();
    ctx.strokeStyle = '#ff8a7a'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, label, W / 2, 328, 19, '#ffe3d9');
    if (state.intents[1]) {
      text(ctx, `then ${state.intents[1].short}`, W / 2 + w / 2 + 58, 328, 14, 'rgba(255,227,217,0.75)', 'center', '600');
    }
  }

  // --- chain banner and the cards just played, centre table ---
  if (state.chain > 0 && state.chainSuit) {
    const suit = SUITS[state.chainSuit];
    const label = `${suit.glyph} CHAIN ×${state.chain} — next ${suit.name} +${state.chain >= 2 ? 4 : 2}`;
    ctx.font = "700 15px Georgia, serif";
    const w = ctx.measureText(label).width + 36;
    ctx.fillStyle = 'rgba(10,8,24,0.72)';
    rr(ctx, W / 2 - w / 2, 358, w, 30, 15); ctx.fill();
    ctx.strokeStyle = suit.color; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, label, W / 2, 374, 15, suit.color);
  }
  state.lastPlayed.forEach((id, i) => {
    const n = state.lastPlayed.length;
    drawMiniCard(ctx, CARD_BY_ID[id], W / 2 - n * 34 + i * 68, 384, (i - (n - 1) / 2) * 0.06);
  });
  if (state.lastPlayed.length) {
    text(ctx, 'just played', W / 2, 484, 12, 'rgba(255,233,196,0.55)', 'center', '600');
  }
  drawCardBack(ctx, 392, 384, 62, 88, -0.05);
  text(ctx, `your deck ${me.deck.length}`, 423, 484, 12, 'rgba(255,233,196,0.65)', 'center', '600');
  if (me.discard.length) {
    drawMiniCard(ctx, CARD_BY_ID[me.discard[me.discard.length - 1]], 826, 384, 0.05);
  } else {
    ctx.strokeStyle = 'rgba(255,233,196,0.3)'; ctx.lineWidth = 1.5;
    rr(ctx, 826, 384, 62, 88, 8); ctx.stroke();
  }
  text(ctx, `discard ${me.discard.length}`, 857, 484, 12, 'rgba(255,233,196,0.65)', 'center', '600');

  // --- duel log, right column ---
  panel(ctx, W - 208, 216, 184, 206);
  text(ctx, 'DUEL LOG', W - 116, 238, 13, '#ffd166');
  let ly = 262;
  for (const line of state.log.slice(-5)) {
    ly = wrapLeft(ctx, line, W - 194, ly, 156, 12.5,
      line === state.log[state.log.length - 1] ? '#ffe9c4' : 'rgba(230,222,255,0.7)', 16) + 5;
    if (ly > 408) break;
  }

  // --- the keeper's corner: portrait, life, energy, Kindle, relics ---
  drawKeeper(ctx, 104, 392, 0.92, t, fx.playerFlash > 0);
  hpBar(ctx, 104, 476, 188, me, 'Lantern Keeper (you)');
  statusChips(ctx, 104, 514, playerChips(me));
  text(ctx, 'ENERGY', 30, 546, 12, 'rgba(255,233,196,0.75)', 'left');
  for (let i = 0; i < me.maxEnergy; i++) {
    const x = 116 + i * 27, y = 546;
    ctx.fillStyle = i < me.energy ? '#ffd166' : 'rgba(255,209,102,0.2)';
    ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = i < me.energy ? '#7a5205' : 'rgba(255,233,196,0.35)'; // bolt
    ctx.beginPath();
    ctx.moveTo(x + 2, y - 7); ctx.lineTo(x - 4, y + 1); ctx.lineTo(x, y + 1);
    ctx.lineTo(x - 2, y + 7); ctx.lineTo(x + 4, y - 1); ctx.lineTo(x, y - 1);
    ctx.closePath(); ctx.fill();
  }
  // Kindle meter: five flames, the fifth card burns brighter
  text(ctx, 'KINDLE', 30, 574, 12, state.kindle >= 4 ? '#ff8a3d' : 'rgba(255,233,196,0.75)', 'left');
  for (let i = 0; i < 5; i++) {
    const x = 104 + i * 24, y = 574;
    const lit = i <= state.kindle;
    text(ctx, '▲', x, y, 17, lit ? (state.kindle >= 4 ? '#ff8a3d' : '#ffb35c') : 'rgba(255,233,196,0.22)');
  }
  if (state.kindle >= 4) text(ctx, 'next card +5!', 104, 598, 13, '#ff8a3d', 'left');
  text(ctx, `deck ${me.deck.length} · discard ${me.discard.length}`, 104, 632, 13.5, 'rgba(255,233,196,0.8)', 'center', '600');
  if (state.relics.length) {
    text(ctx, state.relics.map((r) => `${r.icon} ${r.label}`).join('   '), 104, 660, 12.5, '#ffd166', 'center', '600');
  }

  // --- the player's hand ---
  const rects = cardRects(state, fx.hover);
  rects.forEach((rect, i) => {
    const card = CARD_BY_ID[state.player.hand[i]];
    const playable = state.phase === 'play' && card.cost <= me.energy;
    const bonus = playable ? cardBonus(state, card) : 0;
    const r = i === fx.hover
      ? { x: rect.x - 8, y: rect.y - 12, w: rect.w + 16, h: rect.h + 22 }
      : rect;
    drawCardFace(ctx, card, r, {
      hover: i === fx.hover, playable,
      dim: !playable && state.phase === 'play',
      bonus, effective: playable ? effectiveHit(state, card) : 0,
      kindled: state.kindle >= 4 && bonus >= 5,
      key: String(i + 1),
    });
  });

  if (state.phase === 'play') {
    button(ctx, END_TURN, 'End Turn ⏎', '#ffd166');
    const hint = tutorialHint(state);
    if (hint) {
      ctx.font = "600 15px Georgia, serif";
      const w = Math.min(760, ctx.measureText(hint).width + 44);
      ctx.fillStyle = 'rgba(10,8,24,0.78)';
      rr(ctx, W / 2 - w / 2, 492, w, 32, 16); ctx.fill();
      ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
      text(ctx, hint, W / 2, 509, 15, '#ffe9c4', 'center', '600');
    } else {
      text(ctx, 'Click a card or press 1–7 · Enter ends turn · M mute', W / 2, H - 12, 13.5, 'rgba(255,233,196,0.6)', 'center', '600');
    }
  }

  // --- flying cards, particles, floaters ---
  for (const f of fx.flyers) {
    const p = Math.min(1, f.t);
    const x = f.x + (f.tx - f.x) * p;
    const y = f.y + (f.ty - f.y) * p - Math.sin(p * Math.PI) * 70;
    const scale = 1 - p * 0.45;
    drawCardFace(ctx, CARD_BY_ID[f.cardId],
      { x: x - 67 * scale, y: y - 95 * scale, w: 134 * scale, h: 190 * scale },
      { playable: true });
  }
  for (const p of fx.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of fx.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    text(ctx, f.text, f.x, f.y, f.size, f.color);
  }
  ctx.globalAlpha = 1;

  if (state.phase === 'blessing') drawDraft(ctx, state, fx, '✦ The lantern flares — choose a blessing ✦',
    'One gift, freely given. It lasts the rest of this duel.', state.blessingChoices);
  if (state.phase === 'reward') drawDraft(ctx, state, fx, `✦ ${foe.short} bows out — draft a reward ✦`,
    `Duel ${state.encounter + 1} of 3 won. What you take shapes the next duel.`, state.rewardChoices);
  ctx.restore();
}

// Title: the name, the three foes waiting, how to play in three
// beats, a difficulty choice, and the way in.
function drawTitle(ctx, state, fx) {
  const t = fx.time;
  text(ctx, 'LANTERN DUEL', W / 2, 96, 78, '#ffd166');
  text(ctx, 'a card duel for the last light of dusk — three foes before dawn', W / 2, 148, 21, '#e8dcff', 'center', '600');
  text(ctx, '▲ Ember    ◆ Frost    ● Thorn    ★ Starlight', W / 2, 182, 17, '#ffe9c4', 'center', '600');

  FOES.forEach((foe, i) => {
    const x = 300 + i * 340;
    panel(ctx, x - 152, 206, 304, 200, 'rgba(10,8,24,0.5)');
    drawFoe(ctx, foe.id, x, 272, 0.66, t, false);
    text(ctx, foe.name, x, 344, 17, '#ffe9c4');
    text(ctx, `${foe.hp} life · duel ${i + 1}`, x, 368, 13.5, 'rgba(255,233,196,0.75)', 'center', '600');
    wrap(ctx, foe.passive, x, 388, 280, 11.5, 'rgba(232,220,255,0.8)', 14);
  });

  const beats = [
    ['▲◆●★', 'Chain the suits', 'Same suit in a row strengthens the next card: +2, then +4. Every fifth card is Kindled for +5.'],
    ['⚠', 'Read the intent', 'Each foe telegraphs its next two moves. Block, chill, shatter its guard — or race it to zero.'],
    ['✦', 'Draft & grow', 'Blessings every fourth round; between duels draft rare cards and relics. Beware Sable’s Gloom.'],
  ];
  beats.forEach(([icon, head, body], i) => {
    const x = 300 + i * 340;
    text(ctx, icon, x, 434, 20, '#ffd166');
    text(ctx, head, x, 458, 17, '#ffe9c4');
    wrap(ctx, body, x, 482, 300, 13, 'rgba(240,234,255,0.88)', 17);
  });

  DIFF_RECTS.forEach((rect, i) => {
    const d = DIFFICULTIES[i];
    const selected = state.difficulty.id === d.id;
    ctx.fillStyle = selected ? '#ffd166' : 'rgba(10,8,24,0.62)';
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 14); ctx.fill();
    ctx.strokeStyle = selected ? '#fff0c8' : 'rgba(255,220,160,0.4)';
    ctx.lineWidth = selected ? 3 : 1.5;
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 14); ctx.stroke();
    text(ctx, d.name, rect.x + rect.w / 2, rect.y + 19, 18, selected ? '#241a33' : '#ffe9c4');
    text(ctx, d.blurb, rect.x + rect.w / 2, rect.y + 39, 12, selected ? '#5a4510' : 'rgba(255,233,196,0.7)', 'center', '600');
  });

  button(ctx, START_BTN, '🕯 Light the Lantern', '#ffd166', '#241a33', 24);
  text(ctx, 'mouse or keys 1–7 to play · Enter ends turn · M mute · ?seed=N replays a run', W / 2, 700, 14, 'rgba(255,233,196,0.7)', 'center', '600');
  drawKeeper(ctx, 92, 620, 0.72, t, false);
}

// Blessing and reward drafts share one layout: three big options,
// card rewards shown as the actual card face.
function drawDraft(ctx, state, fx, heading, sub, choices) {
  ctx.fillStyle = 'rgba(8,6,20,0.74)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, heading, W / 2, 216, 33, '#ffd166');
  text(ctx, sub, W / 2, 254, 16, '#e8dcff', 'center', '600');
  optionRects().forEach((rect, i) => {
    const choice = choices[i];
    if (!choice) return;
    const hover = i === fx.hoverOption;
    ctx.fillStyle = hover ? '#4a3566' : '#2e2150';
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 18); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = hover ? 4 : 2; ctx.stroke();
    if (choice.type === 'card') {
      const card = CARD_BY_ID[choice.cardId];
      drawCardFace(ctx, card, { x: rect.x + 61, y: rect.y + 14, w: 134, h: 190 }, { playable: true });
      text(ctx, 'add to your deck', rect.x + rect.w / 2, rect.y + rect.h - 24, 14, '#ffe9c4', 'center', '600');
    } else {
      text(ctx, choice.icon, rect.x + rect.w / 2, rect.y + 62, 52, '#ffd166');
      text(ctx, choice.label, rect.x + rect.w / 2, rect.y + 122, 24, '#ffe9c4');
      wrap(ctx, choice.text, rect.x + rect.w / 2, rect.y + 158, rect.w - 40, 15, '#e8dcff', 20);
      text(ctx, choice.type === 'relic' ? 'relic — lasts the run' : 'rest and recover',
        rect.x + rect.w / 2, rect.y + rect.h - 24, 14, '#ffe9c4', 'center', '600');
    }
    text(ctx, `press ${i + 1}`, rect.x + rect.w / 2, rect.y + rect.h + 22, 13, 'rgba(255,233,196,0.65)', 'center', '600');
  });
}

// Victory at dawn / defeat in the dark, with the run's numbers.
function drawEnd(ctx, state, t) {
  const win = state.phase === 'win';
  ctx.fillStyle = win ? 'rgba(20,10,30,0.45)' : 'rgba(8,6,20,0.82)';
  ctx.fillRect(0, 0, W, H);
  if (win) {
    for (let i = 0; i < 46; i++) {
      const x = (i * 211) % W, y = ((i * 137 + t / 6) % (H + 40)) - 20;
      ctx.fillStyle = ['#ffd166', '#ff8a3d', '#c792ff', '#4fd8e8'][i % 4];
      ctx.globalAlpha = 0.85;
      ctx.fillRect(x, y, 7, 11);
    }
    ctx.globalAlpha = 1;
    drawKeeper(ctx, W / 2, 196, 1.45, t, false);
  } else {
    drawFoe(ctx, state.foe.def.id, W / 2, 196, 1.45, t, false, state.foe.enraged);
  }
  text(ctx, win ? 'THE LANTERN HOLDS' : 'THE LIGHT GOES OUT', W / 2, 348, 56, win ? '#ffd166' : '#ff8a7a');
  text(ctx, win
    ? `Dawn breaks. You kept ${state.player.hp} life through all three duels on ${state.difficulty.name}.`
    : `${state.foe.short} keeps the dark — you fell in duel ${state.encounter + 1} of 3, round ${state.round}.`,
    W / 2, 394, 19, '#e8dcff', 'center', '600');

  const stats = [
    [`${state.stats.damageDealt}`, 'damage dealt'],
    [`${state.stats.cardsPlayed}`, 'cards played'],
    [`×${state.stats.biggestChain}`, 'biggest chain'],
    [`${state.stats.kindled}`, 'kindled cards'],
  ];
  stats.forEach(([value, label], i) => {
    const x = W / 2 - 330 + i * 172;
    panel(ctx, x, 424, 156, 76, 'rgba(10,8,24,0.66)');
    text(ctx, value, x + 78, 452, 27, '#ffd166');
    text(ctx, label, x + 78, 480, 13, 'rgba(255,233,196,0.8)', 'center', '600');
  });

  if (state.relics.length) {
    text(ctx, `Relics: ${state.relics.map((r) => `${r.icon} ${r.label}`).join('   ')}`,
      W / 2, 528, 15, '#ffe9c4', 'center', '600');
  }
  text(ctx, win ? `Score ${state.score} · Grade ${state.grade}` : `Score ${state.score}`,
    W / 2, 562, 27, '#ffe9c4');
  if (!win) {
    text(ctx, 'Tip: shield the telegraphed strike, save Kindled cards for your biggest hit.',
      W / 2, 594, 14.5, 'rgba(232,220,255,0.8)', 'center', '600');
  }
  button(ctx, START_BTN, win ? '🕯 Duel Again' : '🕯 Relight & Retry', '#ffd166', '#241a33', 23);
}
