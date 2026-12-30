// All sound is synthesised, so there are no audio files.
let ac, out, noiseBuf, wind, windGain, muted = false;
export function start() {
  if (ac) { ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.55; out.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; wind = ac.createBiquadFilter(); wind.type = 'lowpass'; wind.frequency.value = 380; windGain = ac.createGain(); windGain.gain.value = 0.06; s.connect(wind).connect(windGain).connect(out); s.start();
  } catch { ac = null; }
}
export function mute(v) { muted = v; if (out) out.gain.value = v ? 0 : 0.55; }
function noise(dur, freq, vol, type = 'bandpass', to = freq, q = 1) {
  if (!ac || vol < 0.005) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(place || out); s.start(t, Math.random()); s.stop(t + dur);
}
function tone(freq, dur, vol, type = 'sine', to = freq, delay = 0) {
  if (!ac || vol < 0.004) return; const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(place || out); o.start(t); o.stop(t + dur + 0.05);
}
export const sfx = {
  step: v => noise(0.07, 300, 0.09 * v, 'lowpass', 120), swing: v => noise(0.2, 700, 0.3 * v, 'bandpass', 2200, 2),
  hit: v => { noise(0.13, 900, 0.6 * v, 'lowpass', 140); tone(130, 0.12, 0.5 * v, 'triangle', 60); }, block: v => { tone(620, 0.16, 0.25 * v, 'square', 480); noise(0.08, 2500, 0.3 * v); },
  drum: n => { tone(62, 0.35, 0.55 + n * 0.03, 'sine', 38); noise(0.08, 200, 0.4, 'lowpass', 80); },
  engine: () => { tone(46, 0.62, 0.13, 'sawtooth', 48); tone(93, 0.6, 0.05, 'triangle', 91); noise(0.62, 420, 0.1, 'lowpass', 380); }, idle: () => { tone(34, 0.6, 0.1, 'sawtooth', 33); noise(0.6, 300, 0.06, 'lowpass', 260); }, klaxon: () => { tone(392, 0.32, 0.16, 'square', 388); tone(294, 0.36, 0.16, 'square', 290, 0.36); },
  creak: () => { const f = 70 + Math.random() * 50; tone(f, 0.9, 0.05, 'sawtooth', f * 1.35); noise(1.9, 240, 0.16, 'lowpass', 90); }, gate: () => { tone(58, 1.6, 0.4, 'sawtooth', 34); noise(1.8, 700, 0.6, 'lowpass', 160); },
  flood: () => { noise(1.9, 900, 0.4, 'lowpass', 260); tone(70, 1.8, 0.12, 'sine', 120); }, lift: () => { tone(52, 3.2, 0.24, 'sawtooth', 96); noise(3, 500, 0.12, 'lowpass', 900); },
  toll: n => { for (let i = 0; i < Math.min(n, 6); i++) { tone(130.8, 2.6, 0.22, 'sine', 129, i * 0.9); tone(311, 1.6, 0.07, 'sine', 309, i * 0.9); } },
  parry: v => { tone(1760, 0.5, 0.22 * v, 'triangle', 1700); tone(2640, 0.35, 0.12 * v, 'sine', 2600); noise(0.06, 5000, 0.4 * v, 'highpass'); },
  crit: () => { tone(90, 0.28, 0.6, 'triangle', 42); noise(0.2, 1600, 0.6, 'lowpass', 120); },
  hurt: () => tone(190, 0.2, 0.3, 'sawtooth', 90), shoot: v => { tone(240, 0.12, 0.3 * v, 'triangle', 90); noise(0.22, 2600, 0.2 * v, 'highpass', 5000); },
  bell: () => [174, 349, 437, 698].forEach((f, i) => tone(f, 3.4 - i * 0.6, 0.24 / (i + 1))), horn: () => { tone(98, 2.6, 0.3, 'sawtooth', 104); tone(147, 2.6, 0.16, 'sawtooth', 156, 0.3); },
  thunder: v => { noise(0.12, 4000, 0.8 * v, 'highpass', 1500); noise(1.8, 260, 0.9 * v, 'lowpass', 40); }, open: () => { noise(0.18, 500, 0.3, 'bandpass', 250); tone(523, 0.12, 0.12, 'triangle', 523, 0.08); tone(784, 0.2, 0.12, 'triangle', 784, 0.16); },
  pick: () => noise(0.12, 1400, 0.25, 'bandpass', 600), chop: () => { noise(0.09, 1100, 0.45, 'lowpass', 200); tone(210, 0.08, 0.25, 'triangle', 120); }, eat: () => { noise(0.08, 1800, 0.2); setTimeout(() => noise(0.08, 1500, 0.2), 130); }, drink: () => [0, 0.12, 0.24].forEach((d, i) => tone(320 + i * 60, 0.09, 0.16, 'sine', 520, d)),
  craft: () => [0, 0.09, 0.2].forEach((d, i) => tone([392, 523, 659][i], 0.18, 0.15, 'triangle', undefined, d)), sworn: () => [392, 494, 587].forEach((f, i) => tone(f, 0.7, 0.13, 'sine', f, i * 0.13)), bad: () => [330, 311, 233].forEach((f, i) => tone(f, 0.5, 0.13, 'sawtooth', f, i * 0.15)),
  howl: () => [0, 0.5, 0.9].forEach((d, i) => tone(300 + i * 60, 1.6, 0.13, 'sawtooth', 520 - i * 90, d)),
  win: () => [261, 329, 392, 523, 659, 784].forEach((f, i) => tone(f, 1.6, 0.16, 'triangle', f, i * 0.16)), lose: () => [220, 208, 165, 110].forEach((f, i) => tone(f, 1.4, 0.18, 'triangle', f, i * 0.3)),
};
// Sounds made by others, placed left or right of the listener: footfalls, brushed leaves, snapped twigs.
let place = null;
export function near(kind, v, pan) {
  if (!ac || v < 0.02) return; const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(out); place = p;
  if (kind === 'step') noise(0.09, 260, 0.3 * v, 'lowpass', 90); if (kind === 'rustle') { noise(0.28, 3200, 0.16 * v, 'bandpass', 1900, 0.8); noise(0.1, 240, 0.16 * v, 'lowpass', 90); } if (kind === 'twig') { noise(0.035, 2400, 0.75 * v, 'bandpass', 1500, 1.5); noise(0.05, 700, 0.3 * v, 'lowpass', 200); }
  place = null; setTimeout(() => p.disconnect(), 900);
}
let next = 0;
// The woods: wind, far-off creaks and calls, insects after dark, and a low pulse when few are left.
export function ambience(danger, storm, night = false, woods = true) {
  if (!ac) return; windGain.gain.value += ((storm ? 0.2 : 0.05 + danger * 0.03) - windGain.gain.value) * 0.02;
  if (ac.currentTime < next) return; next = ac.currentTime + 3 + Math.random() * 8;
  const r = Math.random(), p = Math.random() * 1.6 - 0.8; const s = ac.createStereoPanner(); s.pan.value = p; s.connect(out); place = s;
  if (danger > 0.8 && r < 0.4) { tone(49, 1.4, 0.2, 'sine', 44); tone(49, 1.2, 0.14, 'sine', 43, 0.45); }
  else if (night && r < 0.65) for (let i = 0; i < 5; i++) tone(3900 + p * 300, 0.05, 0.018, 'sine', 3800, i * 0.09);
  else if (woods && r < 0.6) tone(88 + p * 20, 1.1, 0.05, 'sawtooth', 61 + p * 12);
  else if (r < 0.8) { tone(520 + p * 90, 0.5, 0.03, 'sine', 430); tone(430, 0.8, 0.025, 'sine', 380, 0.7); }
  else noise(2.4, 500, 0.05, 'bandpass', 260, 1);
  place = null; setTimeout(() => s.disconnect(), 4000);
}
