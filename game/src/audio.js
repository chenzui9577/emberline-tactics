// Emberline Tactics — synthesised WebAudio: sword, bow, fire, frost,
// healing chimes and a slow ember-drum loop. No audio files at all.

let ctx = null, muted = false, musicTimer = null;
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; return muted; }

function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.12, slide = 0, delay = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.1, freq = 1200, delay = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => { noise(0.12, 0.04, 500); tone(220, 0.1, 'triangle', 0.04, 60); },
  sword: () => { noise(0.16, 0.14, 2600); tone(180, 0.14, 'sawtooth', 0.05, -90); },
  bow: () => { noise(0.1, 0.08, 3400); tone(900, 0.12, 'sine', 0.05, -500); },
  fire: () => { noise(0.45, 0.16, 700); tone(90, 0.4, 'sawtooth', 0.06, 60); },
  frost: () => { tone(1560, 0.3, 'sine', 0.07, -700); tone(2090, 0.25, 'sine', 0.05, -900, 0.06); },
  heal: () => [523, 659, 784].forEach((f, i) => tone(f, 0.28, 'sine', 0.07, 0, i * 0.09)),
  crit: () => { tone(1180, 0.18, 'square', 0.07, -600); noise(0.2, 0.16, 3000); },
  miss: () => noise(0.14, 0.06, 1800),
  fall: () => tone(320, 0.5, 'triangle', 0.1, -220),
  level: () => [440, 554, 659, 880].forEach((f, i) => tone(f, 0.22, 'triangle', 0.08, 0, i * 0.08)),
  victory: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, 0, i * 0.13)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.09, 0, i * 0.16)),
  tide: () => noise(0.7, 0.1, 400),
  ghost: () => { tone(740, 0.6, 'sine', 0.06, 240); tone(1108, 0.6, 'sine', 0.04, -300, 0.1); },
};

// A quiet pentatonic ember-drum loop under the battle.
export function startMusic() {
  if (musicTimer) return;
  const scale = [220, 262, 294, 330, 392, 440];
  let step = 0;
  musicTimer = setInterval(() => {
    if (muted || !ctx) return;
    if (step % 4 === 0) tone(73, 0.5, 'sine', 0.1, -20); // war drum
    if (step % 2 === 0) tone(scale[(step * 7) % scale.length], 0.6, 'triangle', 0.028);
    step++;
  }, 620);
}
