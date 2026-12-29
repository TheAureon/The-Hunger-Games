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
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur);
}
function tone(freq, dur, vol, type = 'sine', to = freq, delay = 0) {
  if (!ac || vol < 0.004) return; const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
}
export const sfx = {
  step: v => noise(0.07, 300, 0.09 * v, 'lowpass', 120), swing: v => noise(0.2, 700, 0.3 * v, 'bandpass', 2200, 2),
  hit: v => { noise(0.13, 900, 0.6 * v, 'lowpass', 140); tone(130, 0.12, 0.5 * v, 'triangle', 60); }, block: v => { tone(620, 0.16, 0.25 * v, 'square', 480); noise(0.08, 2500, 0.3 * v); },
  drum: n => { tone(62, 0.35, 0.55 + n * 0.03, 'sine', 38); noise(0.08, 200, 0.4, 'lowpass', 80); },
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
let next = 0;
const scale = [146.8, 174.6, 196, 220, 261.6, 293.7];
export function ambience(danger, storm) { // sparse plucks that quicken as the field thins
  if (!ac) return; windGain.gain.value += ((storm ? 0.2 : 0.055 + danger * 0.05) - windGain.gain.value) * 0.02;
  if (ac.currentTime > next) { next = ac.currentTime + 1.6 + Math.random() * (5 - danger * 3.5); const f = scale[Math.floor(Math.random() * 6)]; tone(f, 2.2, 0.045, 'triangle'); if (Math.random() < 0.4) tone(f * 1.5, 2, 0.03, 'sine', f * 1.5, 0.35); if (danger > 0.6) tone(73, 0.5, 0.12, 'sine', 55); }
}
