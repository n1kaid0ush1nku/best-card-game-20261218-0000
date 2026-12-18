// art.js — every picture in Lantern Duel, drawn in code: the dusk
// clearing, the felt table, hanging lanterns, the Lantern Keeper and
// the three foes (Pip the moth, Sable the owl, Vesper the fox).
// No image files; suits and foes are told apart by shape and colour.

export const W = 1280;
export const H = 720;

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function text(ctx, str, x, y, size, color, align = 'center', weight = '700') {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function wrap(ctx, str, x, y, maxW, size, color, lineH = 19) {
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

// One hanging paper lantern with its glow; sway is a sine of time.
export function hangingLantern(ctx, x, len, hue, t) {
  const sway = Math.sin(t / 1100 + x) * 5;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + sway, len); ctx.stroke();
  const glow = ctx.createRadialGradient(x + sway, len + 22, 2, x + sway, len + 22, 66);
  glow.addColorStop(0, hue + 'cc'); glow.addColorStop(1, hue + '00');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x + sway, len + 22, 66, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = hue;
  rr(ctx, x + sway - 15, len, 30, 44, 13); ctx.fill();
  ctx.fillStyle = 'rgba(60,30,0,0.85)';
  ctx.fillRect(x + sway - 15, len + 12, 30, 3);
  ctx.fillRect(x + sway - 15, len + 29, 30, 3);
}

function pineTree(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    const w = (44 - i * 11) * s, yy = y - i * 26 * s;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, yy); ctx.lineTo(x + w / 2, yy); ctx.lineTo(x, yy - 40 * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(x - 3 * s, y, 6 * s, 12 * s);
}

// The clearing at dusk: gradient sky, stars, crescent moon, layered
// hills and pines, fireflies, and the oval felt table with a brass
// rim and a lantern medallion inlaid at its centre.
export function backdrop(ctx, t, dawn = 0) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, dawn ? '#3a2a5e' : '#171233');
  g.addColorStop(0.55, dawn ? '#8a4a6b' : '#2a1b4a');
  g.addColorStop(1, dawn ? '#c97b4a' : '#120e26');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,244,214,0.85)';
  for (let i = 0; i < 110; i++) {
    const x = (i * 173) % W, y = (i * 97) % 320;
    const tw = 0.5 + 0.5 * Math.sin(t / 700 + i * 1.7);
    ctx.globalAlpha = (0.25 + 0.55 * tw) * (1 - dawn * 0.7);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // crescent moon
  ctx.fillStyle = '#f7ead0';
  ctx.beginPath(); ctx.arc(1152, 78, 32, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dawn ? '#4a3566' : '#1d1540';
  ctx.beginPath(); ctx.arc(1168, 68, 28, 0, Math.PI * 2); ctx.fill();
  // hills and pine silhouettes
  ctx.fillStyle = 'rgba(24,16,48,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, 330);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, 300 + Math.sin(x / 190) * 34);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 14; i++) {
    const x = 30 + i * 96 + (i % 3) * 18;
    if (x > 330 && x < 950) continue; // keep the table's backdrop clear
    pineTree(ctx, x, 372 + (i % 4) * 10, 1.15, 'rgba(14,10,34,0.95)');
  }
  for (const [x, len, hue] of [[120, 84, '#ffb35c'], [300, 54, '#ff8a3d'], [980, 60, '#c792ff'], [1160, 98, '#4fd8e8']]) {
    hangingLantern(ctx, x, len, hue, t);
  }
  // fireflies drifting over the felt
  for (let i = 0; i < 26; i++) {
    const x = (i * 211 + Math.sin(t / 1600 + i * 2.3) * 26) % W;
    const y = 300 + ((i * 83) % 330) + Math.cos(t / 1300 + i) * 10;
    ctx.globalAlpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t / 500 + i * 1.9));
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // the table
  const tg = ctx.createRadialGradient(W / 2, 440, 80, W / 2, 440, 640);
  tg.addColorStop(0, '#41755c');
  tg.addColorStop(0.7, '#294e3c');
  tg.addColorStop(1, '#16291f');
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.ellipse(W / 2, 452, 618, 262, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a3b';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.ellipse(W / 2, 452, 618, 262, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,160,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(W / 2, 452, 566, 228, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,160,0.16)';
  ctx.beginPath(); ctx.ellipse(W / 2, 452, 330, 128, 0, 0, Math.PI * 2); ctx.stroke();
  // inlaid lantern medallion at the centre of the felt
  ctx.save();
  ctx.translate(W / 2, 452);
  ctx.strokeStyle = 'rgba(255,209,102,0.35)';
  ctx.lineWidth = 2.5;
  rr(ctx, -26, -38, 52, 76, 18); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-26, -12); ctx.lineTo(26, -12);
  ctx.moveTo(-26, 14); ctx.lineTo(26, 14);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,209,102,0.5)';
  ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// The lantern keeper: hooded cloak, scarf, and the lit lantern itself.
export function drawKeeper(ctx, x, y, s, t, hurtFlash) {
  const bob = Math.sin(t / 700 + 2) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  ctx.fillStyle = hurtFlash ? '#ff6b5e' : '#31556e';
  ctx.beginPath(); ctx.ellipse(0, 10, 54, 60, 0, 0, Math.PI * 2); ctx.fill(); // cloak
  ctx.fillStyle = hurtFlash ? '#ffb0a6' : '#f2c9a0';
  ctx.beginPath(); ctx.ellipse(0, -18, 29, 31, 0, 0, Math.PI * 2); ctx.fill(); // face
  ctx.fillStyle = '#274b63';
  ctx.beginPath(); ctx.ellipse(0, -40, 40, 25, 0, Math.PI, Math.PI * 2); ctx.fill(); // hood
  ctx.beginPath(); ctx.ellipse(-34, -16, 10, 24, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(34, -16, 10, 24, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff8a3d'; // scarf
  rr(ctx, -20, 9, 40, 11, 5); ctx.fill();
  rr(ctx, 6, 18, 11, 22, 5); ctx.fill();
  ctx.fillStyle = '#e06a1e';
  rr(ctx, 6, 34, 11, 4, 2); ctx.fill();
  ctx.fillStyle = '#241a33';
  for (const dir of [-1, 1]) { ctx.beginPath(); ctx.ellipse(dir * 11, -18, 3.4, 5, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,138,61,0.55)'; // cheeks
  for (const dir of [-1, 1]) { ctx.beginPath(); ctx.ellipse(dir * 19, -7, 6, 4, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -6, 9, 0.3, Math.PI - 0.3); ctx.stroke();
  // the lantern, held out toward the foe
  const glow = ctx.createRadialGradient(60, 24, 2, 60, 24, 62);
  glow.addColorStop(0, 'rgba(255,190,90,0.95)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(60, 24, 62, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(34, 18); ctx.lineTo(58, 2); ctx.stroke(); // arm + handle
  ctx.fillStyle = '#ffcf7d';
  rr(ctx, 46, 4, 28, 42, 9); ctx.fill();
  rr(ctx, 46, 4, 28, 42, 9); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(46, 18); ctx.lineTo(74, 18); ctx.moveTo(46, 32); ctx.lineTo(74, 32); ctx.stroke();
  ctx.restore();
}

// Vesper, the gloaming fox: ears, tail, mask and a lantern-lit grin.
function drawFox(ctx, x, y, s, t, hurtFlash, enraged) {
  const bob = Math.sin(t / 600) * 4;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  const fur = hurtFlash ? '#ff6b5e' : enraged ? '#5e2a4a' : '#4a3566';
  // tail sweeping round the side
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(70, 30, 16, 38, -0.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8dcc8';
  ctx.beginPath(); ctx.ellipse(82, 54, 10, 16, -0.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = fur;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 34, -38); ctx.lineTo(dir * 58, -98); ctx.lineTo(dir * 8, -62);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath();
    ctx.moveTo(dir * 32, -48); ctx.lineTo(dir * 48, -84); ctx.lineTo(dir * 16, -60);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = fur;
  }
  ctx.beginPath(); ctx.ellipse(0, 0, 62, 54, 0, 0, Math.PI * 2); ctx.fill(); // head
  ctx.beginPath(); ctx.ellipse(0, 52, 44, 26, 0, 0, Math.PI * 2); ctx.fill(); // chest
  ctx.fillStyle = '#e8dcc8';
  ctx.beginPath(); ctx.ellipse(0, 26, 30, 22, 0, 0, Math.PI * 2); ctx.fill(); // muzzle
  ctx.beginPath(); ctx.ellipse(0, 56, 24, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#241a33';
  ctx.beginPath(); ctx.ellipse(0, 14, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#241a33'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 24, 14, 0.25, Math.PI - 0.25); ctx.stroke();
  if (enraged) { // bared fangs
    ctx.fillStyle = '#ffffff';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 10 - 4, 34); ctx.lineTo(dir * 10 + 4, 34); ctx.lineTo(dir * 10, 46);
      ctx.closePath(); ctx.fill();
    }
  }
  for (const dir of [-1, 1]) {
    ctx.fillStyle = enraged ? '#ff6b5e' : '#ffb35c';
    ctx.beginPath(); ctx.ellipse(dir * 26, -14, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1026';
    ctx.beginPath(); ctx.ellipse(dir * 26, -14, 3.5, 10, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffd166'; // collar of little bells
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * 22, 62 + Math.abs(i) * -3, 7, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

// Pip, the ember moth: huge patterned wings, feathery antennae.
function drawMoth(ctx, x, y, s, t, hurtFlash) {
  const bob = Math.sin(t / 480) * 6;
  const flap = Math.sin(t / 160) * 0.16;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  const wing = hurtFlash ? '#ff6b5e' : '#c96a2e';
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.rotate(dir * flap);
    ctx.fillStyle = wing;
    ctx.beginPath(); ctx.ellipse(dir * 58, -22, 52, 30, dir * -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(dir * 46, 30, 38, 24, dir * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166'; // eyespots
    ctx.beginPath(); ctx.arc(dir * 72, -34, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a2408';
    ctx.beginPath(); ctx.arc(dir * 72, -34, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,209,102,0.75)';
    ctx.beginPath(); ctx.arc(dir * 52, 34, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = hurtFlash ? '#ffb0a6' : '#8a4a1e'; // fuzzy body
  ctx.beginPath(); ctx.ellipse(0, 8, 26, 44, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f7e3c2';
  ctx.beginPath(); ctx.ellipse(0, -26, 24, 22, 0, 0, Math.PI * 2); ctx.fill(); // face
  ctx.strokeStyle = '#8a4a1e'; ctx.lineWidth = 3;
  for (const dir of [-1, 1]) { // antennae
    ctx.beginPath();
    ctx.moveTo(dir * 10, -44);
    ctx.quadraticCurveTo(dir * 34, -74, dir * 52, -66);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(dir * 52, -66, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#241a33';
  for (const dir of [-1, 1]) { ctx.beginPath(); ctx.ellipse(dir * 10, -28, 4.5, 6.5, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = '#8a5a3b';
  ctx.beginPath(); ctx.arc(0, -16, 8, 0.3, Math.PI - 0.3); ctx.stroke();
  ctx.restore();
}

// Sable, the dusk owl: ear tufts, great moon eyes, folded wings.
function drawOwl(ctx, x, y, s, t, hurtFlash) {
  const bob = Math.sin(t / 800) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  const feather = hurtFlash ? '#ff6b5e' : '#3d4a6b';
  ctx.fillStyle = feather;
  for (const dir of [-1, 1]) { // ear tufts
    ctx.beginPath();
    ctx.moveTo(dir * 30, -44); ctx.lineTo(dir * 52, -84); ctx.lineTo(dir * 12, -58);
    ctx.closePath(); ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(0, 6, 56, 62, 0, 0, Math.PI * 2); ctx.fill(); // body
  ctx.fillStyle = hurtFlash ? '#ffb0a6' : '#2e3852'; // folded wings
  for (const dir of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(dir * 46, 18, 18, 44, dir * 0.22, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#c9d4ea'; // pale belly with scallops
  ctx.beginPath(); ctx.ellipse(0, 34, 32, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(61,74,107,0.6)'; ctx.lineWidth = 2;
  for (let row = 0; row < 3; row++) {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.arc(i * 18, 22 + row * 16, 8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }
  }
  ctx.fillStyle = '#e8ecf7'; // heart-shaped face discs
  for (const dir of [-1, 1]) { ctx.beginPath(); ctx.ellipse(dir * 20, -26, 21, 23, 0, 0, Math.PI * 2); ctx.fill(); }
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(dir * 20, -26, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1026';
    ctx.beginPath(); ctx.arc(dir * 20, -26, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(dir * 20 - 3, -30, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ff8a3d'; // beak
  ctx.beginPath();
  ctx.moveTo(-7, -10); ctx.lineTo(7, -10); ctx.lineTo(0, 2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; // talons on a branch
  ctx.beginPath(); ctx.moveTo(-52, 74); ctx.lineTo(52, 74); ctx.stroke();
  ctx.restore();
}

export function drawFoe(ctx, foeId, x, y, s, t, hurtFlash, enraged = false) {
  if (foeId === 'pip') drawMoth(ctx, x, y, s, t, hurtFlash);
  else if (foeId === 'sable') drawOwl(ctx, x, y, s, t, hurtFlash);
  else drawFox(ctx, x, y, s, t, hurtFlash, enraged);
}
