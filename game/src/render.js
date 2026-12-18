// render.js — draws Lantern Duel on one canvas: the dusk table, both
// duelists, readable cards, telegraphed intent, and the title / win /
// loss screens. Layout helpers are exported so input hit-testing uses
// exactly the rectangles that were drawn.

import { SUITS, CARD_BY_ID } from './cards.js';
import { chainBonus } from './engine.js';

export const W = 1280;
export const H = 720;

const CARD_W = 158;
const CARD_H = 222;

export function cardRects(state, hover = -1) {
  const n = state.player.hand.length;
  const spread = Math.min(140, n > 1 ? 700 / (n - 1) : 140);
  const totalW = n > 0 ? CARD_W + spread * (n - 1) : 0;
  const x0 = (W - totalW) / 2 + 36;
  return state.player.hand.map((_, i) => ({
    x: x0 + i * spread,
    y: H - CARD_H - 26 - (i === hover ? 34 : 0),
    w: CARD_W, h: CARD_H, i,
  }));
}

export const END_TURN = { x: W - 216, y: 428, w: 184, h: 62 };
export const START_BTN = { x: W / 2 - 150, y: 470, w: 300, h: 68 };
export function blessingRects() {
  return [0, 1, 2].map((i) => ({ x: W / 2 - 390 + i * 270, y: 300, w: 240, h: 170 }));
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, str, x, y, size, color, align = 'center', weight = '700') {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, size, color, lineH = 19) {
  ctx.font = `600 ${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, yy, size, color, 'center', '600');
      line = word; yy += lineH;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, size, color, 'center', '600');
  return yy;
}

function backdrop(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#171233');
  g.addColorStop(0.55, '#2a1b4a');
  g.addColorStop(1, '#120e26');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // stars
  ctx.fillStyle = 'rgba(255,244,214,0.8)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 173) % W, y = (i * 97) % 300;
    const tw = 0.5 + 0.5 * Math.sin(t / 700 + i * 1.7);
    ctx.globalAlpha = 0.25 + 0.55 * tw;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // moon
  ctx.fillStyle = '#f7ead0';
  ctx.beginPath(); ctx.arc(1140, 86, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d1540';
  ctx.beginPath(); ctx.arc(1156, 76, 30, 0, Math.PI * 2); ctx.fill();
  // hanging lanterns
  for (const [x, len, hue] of [[120, 90, '#ffb35c'], [300, 60, '#ff8a3d'], [980, 66, '#c792ff'], [1160, 104, '#4fd8e8']]) {
    const sway = Math.sin(t / 1100 + x) * 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + sway, len); ctx.stroke();
    const glow = ctx.createRadialGradient(x + sway, len + 22, 2, x + sway, len + 22, 64);
    glow.addColorStop(0, hue + 'cc'); glow.addColorStop(1, hue + '00');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x + sway, len + 22, 64, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hue;
    rr(ctx, x + sway - 15, len, 30, 44, 13); ctx.fill();
    ctx.fillStyle = 'rgba(60,30,0,0.85)';
    ctx.fillRect(x + sway - 15, len + 12, 30, 3);
    ctx.fillRect(x + sway - 15, len + 29, 30, 3);
  }
  // the table
  const tg = ctx.createRadialGradient(W / 2, 420, 80, W / 2, 420, 620);
  tg.addColorStop(0, '#3d6b57');
  tg.addColorStop(0.7, '#27493a');
  tg.addColorStop(1, '#16291f');
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.ellipse(W / 2, 430, 610, 268, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a3b';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.ellipse(W / 2, 430, 610, 268, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,160,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(W / 2, 430, 560, 232, 0, 0, Math.PI * 2); ctx.stroke();
}

// Vesper, the gloaming fox: ears, mask and a lantern-lit grin.
function drawFox(ctx, x, y, s, t, hurtFlash) {
  const bob = Math.sin(t / 600) * 4;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  ctx.fillStyle = hurtFlash ? '#ff6b5e' : '#4a3566';
  // ears
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 34, -38); ctx.lineTo(dir * 58, -96); ctx.lineTo(dir * 8, -62);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath();
    ctx.moveTo(dir * 32, -48); ctx.lineTo(dir * 48, -84); ctx.lineTo(dir * 16, -60);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = hurtFlash ? '#ff6b5e' : '#4a3566';
  }
  // head
  ctx.beginPath(); ctx.ellipse(0, 0, 62, 54, 0, 0, Math.PI * 2); ctx.fill();
  // muzzle
  ctx.fillStyle = '#e8dcc8';
  ctx.beginPath(); ctx.ellipse(0, 26, 30, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#241a33';
  ctx.beginPath(); ctx.ellipse(0, 14, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#241a33'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 24, 14, 0.25, Math.PI - 0.25); ctx.stroke();
  // eyes: amber slits that track the lantern
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath(); ctx.ellipse(dir * 26, -14, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1026';
    ctx.beginPath(); ctx.ellipse(dir * 26, -14, 3.5, 10, 0, 0, Math.PI * 2); ctx.fill();
  }
  // collar of little bells
  ctx.fillStyle = '#ffd166';
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * 22, 56 + Math.abs(i) * -3, 7, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

// The lantern keeper: hooded, holding the light Vesper wants.
function drawKeeper(ctx, x, y, s, t, hurtFlash) {
  const bob = Math.sin(t / 700 + 2) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  ctx.fillStyle = hurtFlash ? '#ff6b5e' : '#31556e';
  ctx.beginPath(); ctx.ellipse(0, 6, 56, 62, 0, 0, Math.PI * 2); ctx.fill(); // cloak
  ctx.fillStyle = hurtFlash ? '#ffb0a6' : '#f2c9a0';
  ctx.beginPath(); ctx.ellipse(0, -18, 30, 32, 0, 0, Math.PI * 2); ctx.fill(); // face
  ctx.fillStyle = '#274b63';
  ctx.beginPath(); ctx.ellipse(0, -38, 40, 26, 0, Math.PI, Math.PI * 2); ctx.fill(); // hood
  ctx.fillStyle = '#241a33';
  for (const dir of [-1, 1]) { ctx.beginPath(); ctx.ellipse(dir * 11, -18, 3.4, 5, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -4, 9, 0.3, Math.PI - 0.3); ctx.stroke();
  // the lantern
  const glow = ctx.createRadialGradient(58, 26, 2, 58, 26, 58);
  glow.addColorStop(0, 'rgba(255,190,90,0.95)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(58, 26, 58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffcf7d';
  rr(ctx, 44, 6, 28, 40, 9); ctx.fill();
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3;
  rr(ctx, 44, 6, 28, 40, 9); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(44, 19); ctx.lineTo(72, 19); ctx.moveTo(44, 33); ctx.lineTo(72, 33); ctx.stroke();
  ctx.restore();
}

function hpBar(ctx, x, y, w, who, label) {
  text(ctx, label, x, y - 16, 17, '#ffe9c4');
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - w / 2, y, w, 22, 11); ctx.fill();
  const frac = Math.max(0, who.hp / who.maxHp);
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, frac > 0.3 ? '#7ed957' : '#ff6b5e');
  g.addColorStop(1, frac > 0.3 ? '#3f9e4d' : '#c23b2e');
  ctx.fillStyle = g;
  if (frac > 0) { rr(ctx, x - w / 2 + 2, y + 2, (w - 4) * frac, 18, 9); ctx.fill(); }
  text(ctx, `${who.hp} / ${who.maxHp}`, x, y + 11, 15, '#ffffff');
  const badges = [];
  if (who.shield > 0) badges.push(`🛡 ${who.shield}`);
  if (who.strength > 0) badges.push(`⚔ +${who.strength}`);
  if (who.burnTurns > 0) badges.push(`🔥 ${who.burn}×${who.burnTurns}`);
  if (who.chill > 0) badges.push(`❄ −${who.chill}`);
  if (badges.length) text(ctx, badges.join('   '), x, y + 38, 16, '#cfe8ff');
}

function drawCardFace(ctx, card, rect, opts) {
  const suit = SUITS[card.suit];
  const { x, y, w, h } = rect;
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.55;
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = opts.hover ? 26 : 12;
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
  // suit banner
  ctx.fillStyle = suit.deep;
  rr(ctx, x + 6, y + 6, w - 12, 44, 10); ctx.fill();
  text(ctx, `${suit.glyph} ${card.name}`, x + w / 2 + 17, y + 28, card.name.length > 12 ? 14 : 16, '#fff6e3');
  // cost orb
  ctx.fillStyle = opts.playable ? '#ffd166' : '#b8ab90';
  ctx.beginPath(); ctx.arc(x + 24, y + 28, 17, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, String(card.cost), x + 24, y + 29, 19, '#4a3205');
  // big suit glyph art
  ctx.fillStyle = suit.color;
  text(ctx, suit.glyph, x + w / 2, y + 96, 62, suit.color);
  ctx.globalAlpha *= 0.35;
  text(ctx, suit.glyph, x + w / 2 - 38, y + 84, 30, suit.color);
  text(ctx, suit.glyph, x + w / 2 + 38, y + 110, 30, suit.color);
  ctx.globalAlpha = opts.dim ? 0.55 : 1;
  // value + rules text
  const valueLabel = { strike: `⚔ ${card.value}${card.hits ? '×2' : ''}`, guard: `🛡 ${card.value}`, mend: `✚ ${card.value}`, draw: `🂠 ${card.value}`, burn: `🔥 ${card.value}`, chill: `❄ ${card.value}`, surge: `⚡ +${card.value}`, might: `⚔ +${card.value}` }[card.kind];
  text(ctx, valueLabel, x + w / 2, y + 140, 21, suit.deep);
  wrap(ctx, card.text, x + w / 2, y + 166, w - 24, 14.5, '#3d3428', 18);
  if (opts.chain > 0) {
    ctx.fillStyle = suit.color;
    rr(ctx, x + w / 2 - 52, y + h - 30, 104, 24, 12); ctx.fill();
    text(ctx, `CHAIN +${opts.chain}`, x + w / 2, y + h - 17, 14, '#241a33');
  }
  if (opts.key) text(ctx, opts.key, x + w - 16, y + h - 16, 13, 'rgba(61,52,40,0.6)');
  ctx.restore();
}

function drawCardBack(ctx, x, y, w, h, angle) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(angle);
  ctx.fillStyle = '#3a2a5e';
  rr(ctx, -w / 2, -h / 2, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#c792ff'; ctx.lineWidth = 2;
  rr(ctx, -w / 2, -h / 2, w, h, 10); ctx.stroke();
  text(ctx, '★', 0, 0, 34, '#ffd166');
  ctx.restore();
}

function button(ctx, rect, label, fill, ink = '#241a33') {
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  ctx.fillStyle = fill;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 16); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(255,240,200,0.7)'; ctx.lineWidth = 2;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 16); ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 22, ink);
}

export function draw(ctx, state, fx) {
  const t = fx.time;
  ctx.save();
  if (fx.shake > 0) ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
  backdrop(ctx, t);

  if (state.phase === 'title') { drawTitle(ctx, t); ctx.restore(); return; }

  // Vesper and its face-down hand
  drawFox(ctx, W / 2, 168, 1.05, t, fx.foeFlash > 0);
  hpBar(ctx, W / 2, 248, 320, state.foe, 'Vesper, the Gloaming Fox');
  state.foe.hand.forEach((_, i) => {
    drawCardBack(ctx, W / 2 + 250 + i * 44, 84 + Math.abs(i - 1.5) * 6, 62, 90, (i - 1.5) * 0.09);
  });
  text(ctx, `deck ${state.foe.deck.length}`, W / 2 + 330, 196, 14, 'rgba(255,233,196,0.75)');

  // telegraphed intent
  if (state.intent && (state.phase === 'play' || state.phase === 'blessing')) {
    const label = `⚠ ${state.intent.label}`;
    ctx.font = "700 19px Georgia, serif";
    const w = ctx.measureText(label).width + 44;
    ctx.fillStyle = 'rgba(90,20,20,0.82)';
    rr(ctx, W / 2 - w / 2, 300, w, 38, 19); ctx.fill();
    ctx.strokeStyle = '#ff8a7a'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, label, W / 2, 320, 19, '#ffe3d9');
  }

  // round + chain banner
  text(ctx, `Round ${state.round}`, 28, 56, 22, '#ffe9c4', 'left');
  if (state.chain > 0 && state.chainSuit) {
    const suit = SUITS[state.chainSuit];
    text(ctx, `${suit.glyph} chain ×${state.chain} — next ${suit.name} +${state.chain >= 2 ? 4 : 2}`, 28, 86, 16, suit.color, 'left');
  }

  // log panel
  ctx.fillStyle = 'rgba(10,8,24,0.62)';
  rr(ctx, 28, 150, 300, 168, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,160,0.3)'; ctx.lineWidth = 1.5; ctx.stroke();
  state.log.slice(-6).forEach((line, i) => {
    wrap(ctx, line, 178, 176 + i * 24, 276, 14, i === state.log.slice(-6).length - 1 ? '#ffe9c4' : 'rgba(230,222,255,0.72)', 17);
  });

  // keeper, energy, piles
  drawKeeper(ctx, 112, 462, 0.9, t, fx.playerFlash > 0);
  hpBar(ctx, 112, 544, 204, state.player, 'You — Lantern Keeper');
  for (let i = 0; i < state.player.maxEnergy; i++) {
    const x = 52 + i * 34, y = 628;
    ctx.fillStyle = i < state.player.energy ? '#ffd166' : 'rgba(255,209,102,0.22)';
    ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, '⚡', x, y + 1, 13, '#4a3205');
  }
  text(ctx, `deck ${state.player.deck.length} · discard ${state.player.discard.length}`, 112, 662, 14, 'rgba(255,233,196,0.8)');

  // hand
  const rects = cardRects(state, fx.hover);
  rects.forEach((rect, i) => {
    const card = CARD_BY_ID[state.player.hand[i]];
    const playable = state.phase === 'play' && card.cost <= state.player.energy;
    drawCardFace(ctx, card, rect, {
      hover: i === fx.hover, playable, dim: !playable && state.phase === 'play',
      chain: playable ? chainBonus(state, card) : 0, key: String(i + 1),
    });
  });

  if (state.phase === 'play') {
    button(ctx, END_TURN, 'End Turn ⏎', '#ffd166');
    text(ctx, 'Click a card or press 1–8 · M mute', W / 2, H - 14, 14, 'rgba(255,233,196,0.65)');
  }

  // particles + floaters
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

  if (state.phase === 'blessing') drawBlessing(ctx, state, fx.hoverBlessing);
  if (state.phase === 'win' || state.phase === 'lose') drawEnd(ctx, state, t);
  ctx.restore();
}

function drawTitle(ctx, t) {
  drawFox(ctx, W / 2 + 478, 310, 1.25, t, false);
  drawKeeper(ctx, W / 2 - 478, 330, 1.2, t, false);
  text(ctx, 'LANTERN DUEL', W / 2, 150, 84, '#ffd166');
  text(ctx, 'a card duel for the last light of dusk', W / 2, 208, 24, '#e8dcff', 'center', '600');
  const lines = [
    'Vesper the Gloaming Fox wants your lantern. Outplay her with a 24-card deck',
    'of four suits — ▲ Ember  ◆ Frost  ● Thorn  ★ Starlight.',
    'Chain cards of one suit to strengthen the next. Her intent is always shown:',
    'block the big strike, chill it, or race her to zero. Survive to round 4, 8, 12…',
    'for lantern blessings. She grows stronger every four rounds.',
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 272 + i * 30, 19, 'rgba(240,234,255,0.92)', 'center', '600'));
  // suit showcase cards
  const showcase = ['lantern-flare', 'glacier-wall', 'briar-snap', 'starfall'];
  showcase.forEach((id, i) => {
    drawCardFace(ctx, CARD_BY_ID[id], { x: W / 2 - 330 + i * 172, y: 398, w: 150, h: 210 }, { playable: true });
  });
  button(ctx, { ...START_BTN, y: 622, h: 58 }, 'Light the Lantern', '#ffd166');
  text(ctx, 'mouse or keys 1–8 to play · Enter ends turn · M mute', W / 2, 700, 15, 'rgba(255,233,196,0.7)');
}

function drawBlessing(ctx, state, hover) {
  ctx.fillStyle = 'rgba(8,6,20,0.72)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, '✦ The lantern flares — choose a blessing ✦', W / 2, 238, 34, '#ffd166');
  blessingRects().forEach((rect, i) => {
    const choice = state.blessingChoices[i];
    ctx.fillStyle = i === hover ? '#4a3566' : '#2e2150';
    rr(ctx, rect.x, rect.y, rect.w, rect.h, 18); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = i === hover ? 4 : 2; ctx.stroke();
    text(ctx, ['☀', '🕯', '🔥'][i], rect.x + rect.w / 2, rect.y + 44, 40, '#ffd166');
    text(ctx, choice.label, rect.x + rect.w / 2, rect.y + 92, 24, '#ffe9c4');
    wrap(ctx, choice.text, rect.x + rect.w / 2, rect.y + 126, rect.w - 36, 16, '#e8dcff', 20);
    text(ctx, `press ${i + 1}`, rect.x + rect.w / 2, rect.y + rect.h - 20, 13, 'rgba(255,233,196,0.6)');
  });
}

function drawEnd(ctx, state, t) {
  ctx.fillStyle = 'rgba(8,6,20,0.8)';
  ctx.fillRect(0, 0, W, H);
  const win = state.phase === 'win';
  if (win) {
    for (let i = 0; i < 40; i++) {
      const x = (i * 211) % W, y = ((i * 137 + t / 6) % (H + 40)) - 20;
      ctx.fillStyle = ['#ffd166', '#ff8a3d', '#c792ff', '#4fd8e8'][i % 4];
      ctx.globalAlpha = 0.8;
      ctx.fillRect(x, y, 7, 11);
    }
    ctx.globalAlpha = 1;
    drawKeeper(ctx, W / 2, 250, 1.6, t, false);
  } else {
    drawFox(ctx, W / 2, 250, 1.6, t, false);
  }
  text(ctx, win ? 'THE LANTERN HOLDS' : 'THE LIGHT GOES OUT', W / 2, 420, 58, win ? '#ffd166' : '#ff8a7a');
  text(ctx, win
    ? `Vesper bows into the dusk. You kept ${state.player.hp} life in ${state.round} rounds.`
    : `Vesper keeps the dark — she had ${state.foe.hp} life left in round ${state.round}.`,
    W / 2, 472, 21, '#e8dcff', 'center', '600');
  text(ctx, `Score ${state.score}`, W / 2, 512, 26, '#ffe9c4');
  button(ctx, { ...START_BTN, y: 552 }, win ? 'Duel Again' : 'Relight & Retry', '#ffd166');
}
