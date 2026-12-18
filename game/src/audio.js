// audio.js — tiny WebAudio voices for Lantern Duel. No audio files:
// each suit has a pitch, hits thud, heals chime, the win lands with a
// small arpeggio. Sound starts on the first user gesture; M mutes.

let ctx = null;
let muted = false;

const SUIT_PITCH = { ember: 392, frost: 587, thorn: 440, starlight: 784 };

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export const sfx = {
  unlock() { ensure(); },
  play(suit) { tone(SUIT_PITCH[suit] || 440, 0.18, 'triangle', 0.14); tone((SUIT_PITCH[suit] || 440) * 1.5, 0.22, 'sine', 0.07, 0.05); },
  hit() { tone(160, 0.16, 'square', 0.1, 0, 70); },
  blocked() { tone(300, 0.12, 'triangle', 0.1, 0, 210); },
  heal() { tone(659, 0.25, 'sine', 0.1); tone(880, 0.3, 'sine', 0.08, 0.09); },
  draw() { tone(520, 0.07, 'triangle', 0.05, 0, 700); },
  turn() { tone(330, 0.12, 'triangle', 0.08); },
  blessing() { [523, 659, 784].forEach((f, i) => tone(f, 0.3, 'sine', 0.1, i * 0.09)); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.45, 'triangle', 0.13, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'sine', 0.11, i * 0.16)); },
  denied() { tone(180, 0.12, 'square', 0.06, 0, 140); },
};
