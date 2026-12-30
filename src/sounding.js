// The Sounding Room, on the sea bed under the island: a window on the dark water, one supply to take, and the Sea Lock, a square
// armoured chamber that floods outside its slits and drives you up to the island.
import * as THREE from 'three';
import { thing, part as solid } from './models.js';
const part = (g, kind, args, color, x, y, z, o) => solid(g, kind, args, color, x, y, z, { roughness: 0.55, ...o }); // clean, machined surfaces

export const LIMIT = 14, RISE = 6.4; // seconds before the lock takes you anyway, and how long the trip up lasts
export const SUPPLIES = [['bandage', 'a bandage'], ['food', 'some food'], ['skin', 'a full waterskin']];
const TIPS = {
  forest: 'Dark woods up there. Stay low in the growth and they will walk right past you.', reef: 'It is bitter cold. Get a fire going before night, whatever it costs you.',
  ash: 'Watch the ground for steam. When it hisses, be somewhere else.', salt: 'No cover and no shade. Find a spring first and fight second.',
  town: 'Every tower has a blind side. Stay on it.', splits: 'The ravines hide you until the tide comes. Then they drown you.',
  tangle: 'You will hear them before you see them. So will they.', fen: 'Keep to firm ground. The mire takes your legs from under you.',
};
const PALE = '#cfd6d8', STEEL = '#8d989c', DARK = '#1b2226', LIGHT = { emissive: '#d8f4f2', emissiveIntensity: 1.7 }, GLASS = { roughness: 0.12, metalness: 0.5 }, SATIN = { roughness: 0.38, metalness: 0.15 };
const ease = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

export class Sounding {
  constructor(sim, home) {
    this.sim = sim; this.home = home; this.t = 0; this.up = -1; this.events = []; this.say = null; this.sayT = 0; this.x = 0; this.z = 2.7; this.stride = 0;
    const s = (this.scene = new THREE.Scene()); s.background = new THREE.Color('#05080a'); s.fog = new THREE.Fog('#0b1215', 8, 26); s.add(new THREE.HemisphereLight('#d5e6ea', '#2a3438', 0.95));
    this.took = null; this.near = null; this.build(s);
  }
  build(s) {
    const B = (p, w, h, d, x, y, z, c = PALE, o = SATIN) => part(p, 'box', [w, h, d], c, x, y, z, o);
    // Room: polished black floor, pale walls that fold inward above head height, seams of light.
    B(s, 8.4, 0.2, 8.6, 0, -0.1, 0, '#20282c', GLASS); B(s, 8.4, 0.2, 8.6, 0, 4.1, 0, STEEL);
    for (const k of [-1, 1]) {
      for (let i = 0; i < 4; i++) { if (k > 0) B(s, 0.3, 2.5, 2.04, 4.1, 1.25, i * 2.1 - 3.15); const u = B(s, 0.3, 2, 2.04, k * 3.68, 3.3, i * 2.1 - 3.15); u.rotation.z = k * 0.5; }
      B(s, 0.06, 0.05, 8.4, k * 3.93, 2.5, 0, '#eafcfa', LIGHT); B(s, 0.05, 0.05, 8.4, k * 3.9, 0.04, 0, '#eafcfa', LIGHT); B(s, 0.07, 0.02, 7.4, k * 1.25, 0.01, 0.2, '#eafcfa', LIGHT);
      B(s, 2.4, 4.2, 0.5, k * 2.9, 2.05, -4.3); B(s, 0.12, 3.2, 0.1, k * 1.66, 1.6, -4.02, '#eafcfa', LIGHT);
    }
    B(s, 8.4, 4.2, 0.3, 0, 2.05, 4.2); B(s, 3.6, 1.1, 0.5, 0, 3.65, -4.3); B(s, 1.8, 2.5, 0.06, 0, 1.25, 4.03, DARK, GLASS);
    // The window: a deep sill and leaning fins, with the other fighters' locks standing out in the dark.
    B(s, 0.7, 0.75, 8.4, -4, 0.37, 0, STEEL); for (let i = 0; i < 5; i++) { const f = B(s, 0.6, 2.1, 0.14, -4, 1.65, i * 2 - 4, DARK, GLASS); f.rotation.x = 0.22; }
    const deep = new THREE.Mesh(new THREE.PlaneGeometry(60, 26), new THREE.MeshBasicMaterial({ color: '#0b2a33', fog: false })); deep.position.set(-26, 2, 0); deep.rotation.y = Math.PI / 2; s.add(deep); this.far = [];
    for (let i = 0; i < 14; i++) { const g = new THREE.Group(), r = 9 + (i % 3) * 4; g.position.set(-r, -1.4, (i - 6.5) * 2.5); s.add(g); const add = (w, h, d, y, c) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c, fog: false })); o.position.y = y; g.add(o); return o; }; add(1.3, 16, 1.3, 6, '#071a20'); const lit = add(1.36, 0.1, 1.36, 1.2, '#7fb9bd'); lit.userData.v = 0.5 + (i * 7 % 5) * 0.12; this.far.push(lit); }
    // Three supplies on lit blocks. You may take one.
    this.stands = SUPPLIES.map(([id, name], i) => { const g = new THREE.Group(), z = 1.9 - i * 1.25; g.position.set(3.2, 0, z); s.add(g); B(g, 0.8, 0.95, 0.8, 0, 0.47, 0, DARK, GLASS); B(g, 0.82, 0.04, 0.82, 0, 0.93, 0, '#eafcfa', LIGHT); const m = thing(id); m.scale.setScalar(0.55); m.position.y = 1.14; g.add(m); return { id, name, m, x: 3.2, z }; });
    // Wall screen: where you are going, and how long you have.
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 512; this.ink = cv.getContext('2d'); this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.SRGBColorSpace; B(s, 0.1, 1.75, 2.45, 3.93, 1.62, -2.75, '#05080a', GLASS);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.53), new THREE.MeshBasicMaterial({ map: this.tex })); m.position.set(3.87, 1.62, -2.75); m.rotation.y = -Math.PI / 2; s.add(m); this.draw(LIMIT);
    // The lock itself: square, plated, with two tall window slits a side for the sea to climb.
    const L = (this.cell = new THREE.Group()); L.position.z = -6.1; s.add(L); B(L, 3.2, 0.2, 3.4, 0, -0.1, 0, DARK, GLASS); B(L, 2.3, 0.03, 2.3, 0, 0.01, 0, STEEL); for (const k of [-1, 1]) { B(L, 2.3, 0.04, 0.06, 0, 0.02, k * 1.15, '#eafcfa', LIGHT); B(L, 0.06, 0.04, 2.3, k * 1.15, 0.02, 0, '#eafcfa', LIGHT); }
    const sea = new THREE.MeshBasicMaterial({ color: '#1d5560' }), band = new THREE.MeshBasicMaterial({ color: '#d8f4f2' }); this.seas = []; this.bands = [];
    for (let f = 0; f < 3; f++) { // left, back, right
      const w = new THREE.Group(); w.rotation.y = Math.PI / 2 - f * Math.PI / 2; L.add(w); for (const [x, ww] of [[-1.25, 0.7], [0, 1], [1.25, 0.7]]) B(w, ww, 4.4, 0.24, x, 2.1, -1.6, f === 1 ? PALE : STEEL); B(w, 3.2, 0.5, 0.3, 0, 0.25, -1.58, DARK); B(w, 3.2, 0.6, 0.3, 0, 3.7, -1.58, DARK);
      for (const x of [-0.7, 0.7]) { const q = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.4, 0.02), new THREE.MeshBasicMaterial({ color: '#070d10' })); q.position.set(x, 2, -1.72); w.add(q); const v = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3, 0.02), sea); v.position.set(x, 0.5, -1.69); w.add(v); this.seas.push(v); for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.02), band); b.position.set(x, 0, -1.67); b.userData.p = i * 1.5; b.visible = false; w.add(b); this.bands.push(b); } }
    }
    this.leaves = [-1, 1].map(k => { const g = new THREE.Group(); g.position.set(k * 2.35, 0, 1.55); L.add(g); B(g, 1.62, 3.4, 0.16, 0, 1.65, 0, STEEL); B(g, 1.3, 0.5, 0.05, 0, 1.1, -0.1, DARK); const e = B(g, 0.06, 3.3, 0.18, -k * 0.79, 1.65, 0, '#eafcfa', LIGHT); e.castShadow = false; return g; });
    this.hatch = [-1, 1].map(k => B(L, 1.7, 0.16, 3.4, k * 0.8, 3.95, 0, DARK, GLASS)); this.sky = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 3.4), new THREE.MeshBasicMaterial({ color: '#dcebee', fog: false })); this.sky.rotation.x = Math.PI / 2; this.sky.position.y = 4.2; L.add(this.sky);
    const lamp = (x, y, z, i, c = '#e2f3f4') => { const l = new THREE.PointLight(c, i, 14, 1.4); l.position.set(x, y, z); s.add(l); return l; }; lamp(0, 3.6, 1.6, 14); lamp(0, 3.5, -2, 11); this.inner = lamp(0, 3.3, -6.1, 13); this.red = lamp(0, 3, -4.8, 0, '#ff4a34');
  }
  draw(left) {
    const x = this.ink, w = this.sim.world.arena; x.fillStyle = '#071014'; x.fillRect(0, 0, 768, 512); x.textAlign = 'left'; const f = (s, t, X, Y, c = '#e8f0ef', b = 800) => { x.font = `${b} ${s}px "Saira Condensed","Arial Narrow",sans-serif`; x.fillStyle = c; x.fillText(t, X, Y, 690); };
    f(76, w.name.toUpperCase(), 40, 96); let line = '', y = 152; for (const q of `${w.text} `.split(' ')) { x.font = '700 34px "Saira Condensed","Arial Narrow",sans-serif'; if (x.measureText(line + q).width > 660) { f(34, line, 40, y, '#a9c3c6', 700); y += 42; line = ''; } line += `${q} `; } f(34, line, 40, y, '#a9c3c6', 700);
    f(34, `Fighter from ${this.home}`, 40, 330, '#a9c3c6', 700); f(150, left > 0 ? `0:${String(Math.ceil(left)).padStart(2, '0')}` : 'SEALED', 36, 478, left > 5 ? '#e8f0ef' : '#e2705f'); this.tex.needsUpdate = true; this.shown = Math.ceil(left);
  }
  // Hold E: true on the step the item comes free.
  reach(dt) { if (!this.near || this.took) { this.grab = 0; return false; } this.grab = (this.grab || 0) + dt; return this.grab >= 0.5 && this.take(); }
  take() { const q = this.near; if (!q || this.took || this.up >= 0) return false; this.took = q; const p = this.sim.player; p.inv[q.id] = (p.inv[q.id] || 0) + 1; return true; }
  talk(text) { this.say = { name: '', text }; this.sayT = 4; }
  // move: x and z from the keys, already in the range -1 to 1.
  update(dt, view, move) {
    const t = (this.t += dt), cam = view.camera, at = (k, f) => { if (t >= k && t - dt < k) f(); }; if ((this.sayT -= dt) <= 0) this.say = null;
    let u = this.up;
    if (u < 0) {
      at(0.6, () => this.talk('Take one thing. You will not get a second.')); at(5.2, () => this.talk(TIPS[this.sim.world.arenaId])); at(10, () => this.talk('The locks are about to close. Get in.'));
      for (let k = LIMIT - 4; k < LIMIT; k++) at(k, () => this.events.push('tick')); const left = LIMIT - t; if (Math.ceil(left) !== this.shown) this.draw(left);
      let vx = 0, vz = 0; const n = Math.hypot(move.x, move.z);
      if (left <= 0) { const gx = this.z < -3.4 || Math.abs(this.x) < 0.15 ? 0 : -this.x, gz = Math.abs(this.x) < 0.9 ? -6.1 - this.z : 0, g = Math.hypot(gx, gz) || 1; vx = (gx / g) * 3.4; vz = (gz / g) * 3.4; }
      else if (n) { const c = Math.cos(view.yaw), q = Math.sin(view.yaw); vx = ((move.x * c + move.z * q) / Math.max(1, n)) * 2.8; vz = ((move.z * c - move.x * q) / Math.max(1, n)) * 2.8; }
      this.x += vx * dt; this.z += vz * dt; const inLock = this.z < -3.6; this.x = Math.max(inLock ? -0.95 : -2.95, Math.min(inLock ? 0.95 : 2.6, this.x)); if (!inLock || Math.abs(this.x) > 0.96) this.z = Math.max(Math.abs(this.x) < 0.95 ? -6.4 : -3.55, Math.min(3.3, this.z));
      const go = Math.hypot(vx, vz); this.stride += go * dt; if (this.stride > 1.5) { this.stride = 0; this.events.push('step'); } this.bob = (this.bob || 0) + go * dt * 2.6;
      if (this.z < -5.7) { this.up = u = 0; this.say = null; this.events.push('seal'); this.draw(0); }
    } else {
      const was = u; this.up = u += dt; const hit = (k, e) => { if (u >= k && was < k) this.events.push(e); }; hit(1.5, 'flood'); hit(2.9, 'lift'); hit(5, 'hatch'); this.x += -this.x * Math.min(1, dt * 3); this.z += (-6.1 - this.z) * Math.min(1, dt * 3);
    }
    const shut = ease(u / 1.3), wet = ease((u - 1.4) / 1.7), go = ease((u - 2.9) / 1.2), open = ease((u - 5) / 1.2);
    this.leaves.forEach((g, i) => (g.position.x = (i ? 1 : -1) * (2.35 - shut * 1.55))); for (const v of this.seas) { v.scale.y = Math.max(0.001, wet); v.position.y = 0.4 + wet * 1.5; v.visible = wet > 0; }
    for (const b of this.bands) { b.visible = go > 0.05 && open < 0.9; b.userData.p = (b.userData.p + dt * go * 7) % 3; b.position.y = 3.5 - b.userData.p; }
    this.hatch.forEach((h, i) => (h.position.x = (i ? 1 : -1) * (0.8 + open * 1.7))); this.sky.visible = open > 0; this.inner.intensity = 13 + open * 60; this.red.intensity = u >= 0 && u < 3 ? 14 * (0.5 + 0.5 * Math.sin(u * 9)) : 0;
    this.near = u < 0 && !this.took ? this.stands.find(q => Math.hypot(q.x - this.x, q.z - this.z) < 1.15) || null : null; for (const q of this.stands) { q.m.rotation.y = t * 0.8; q.m.visible = this.took !== q; q.m.position.y = 1.14 + Math.sin(t * 2 + q.z) * 0.03; } // the ones you leave stay behind
    for (const l of this.far) l.position.y = u > 2.9 || t > LIMIT ? Math.min(13, l.position.y + dt * l.userData.v * 6) : 1.2 + Math.sin(t * l.userData.v) * 0.1;
    const j = go * (1 - open * 0.6) * 0.012; cam.position.set(this.x + Math.sin(t * 47) * j, 1.62 + Math.abs(Math.sin(this.bob || 0)) * 0.035 + Math.sin(t * 61) * j - go * (1 - go) * 0.12, this.z); if (open > 0) view.pitch += (0.5 - view.pitch) * Math.min(1, dt * 1.6);
    cam.rotation.set(view.pitch, view.yaw, 0, 'YXZ'); if (cam.fov !== 66) { cam.fov = 66; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld(); // it belongs to the island's scene, which is not being drawn
    this.glare = u < 0 ? Math.max(0, 1 - t / 0.9) : Math.max(0, Math.min(1, (u - 5.5) / 0.8)); this.done = u >= RISE;
  }
}
