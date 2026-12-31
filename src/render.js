import './grit.js';
import { RANGE, LAMP } from './yard.js';
import { WEAPONS } from './data.js';
// Draws a Sim with three.js.
import * as THREE from 'three';
import { CELL, N, HALF } from './world.js';
import { DAY } from './data.js';
import { butt, Person, crawler, stalker, bogback, dummy, fish, rack, post, station, watchlamp, tent, thing, breakwater, crate, chute, smoke, hovercraft, fire, snare, arrow, weapon, poseBow, part, mat, COATS } from './models.js';

const C = h => new THREE.Color(h);
// time of match -> sky top, horizon, sun colour, sun strength, ambient strength
const SKY = [
  [0, '#3c6f8c', '#c3c9b8', '#ffe3bd', 1.35, 1.15], [130, '#3a7ea6', '#b7d3d6', '#fff3da', 1.9, 1.35], [380, '#3f789c', '#d3cfae', '#ffe6b8', 1.75, 1.2],
  [500, '#38406a', '#dd8a5c', '#ff9d62', 1.3, 0.8], [575, '#0a1428', '#24405a', '#8fb0e0', 0.62, 0.48], [DAY, '#070f1e', '#1a3044', '#8fb0e0', 0.56, 0.44],
].map(k => [k[0], C(k[1]), C(k[2]), C(k[3]), k[4], k[5]]);
// Ground, plant and sky colours for each arena.
export const PAINT = {
  forest: { sand: '#9a9784', grass: '#4a6136', moss: '#2f4a33', heath: '#4d4a42', trunk: '#4a3a33', crown: ['#1d3a33', '#244a3c'], sapling: ['#1c4038', '#28564a'], cap: '#1f5f62', glow: ['#2fae9f', '#22d6bd'], rock: '#6d7674', fern: '#3f6b3d', blade: ['#3c5a2c', '#7a8f4a'], sea: '#173f47', sky: null, fall: ['#d5eef2', 26, 0.7] },
  reef: { sand: '#c4d2d6', grass: '#dfe9ec', moss: '#b4c9d2', heath: '#93aab8', trunk: '#4b5560', crown: ['#8fb0bd', '#c9dde4'], sapling: ['#3d6470', '#d5e6ea'], cap: '#7b5f86', glow: ['#e39ab8', '#ff5f9a'], rock: '#8ea3b0', fern: '#8fb3b8', blade: ['#8fa9ad', '#dbe8e6'], sea: '#28566b', sky: ['#a9c4d6', 0.5], fall: ['#ffffff', 5, 0.1] },
  ash: { sand: '#2f2c2e', grass: '#4a4342', moss: '#383236', heath: '#5e3a30', trunk: '#231f20', crown: ['#3a2f2e', '#54403a'], sapling: ['#2d2828', '#6b4336'], cap: '#4d2a24', glow: ['#ff8a4a', '#ff4a1a'], rock: '#3b3a3f', fern: '#5e5140', blade: ['#4d4338', '#8a7350'], sea: '#2a3038', sky: ['#8a5a4a', 0.5], fall: ['#8c8583', 3, 0.1] },
  salt: { sand: '#e6dccb', grass: '#ddd0ba', moss: '#cdbb9d', heath: '#c79f86', trunk: '#8d7a68', crown: ['#7d8462', '#99a077'], sapling: ['#707a56', '#949a6c'], cap: '#a86a76', glow: ['#ffb8a4', '#ff7f6a'], rock: '#cfc2b2', fern: '#a7a472', blade: ['#a79a62', '#d9c98a'], sea: '#3c8088', sky: ['#e3b99a', 0.45], fall: ['#e8d2ac', 14, 0.35] },
  town: { sand: '#8d8a86', grass: '#6b6f63', moss: '#575e58', heath: '#6a625c', trunk: '#443a38', crown: ['#3c4a3a', '#586348'], sapling: ['#3a4a40', '#5d6a4c'], cap: '#5a4a66', glow: ['#ffc070', '#ff9a3a'], rock: '#7b7f82', fern: '#5f6f4c', blade: ['#5c6648', '#959a6c'], sea: '#22404e', sky: ['#7f8fa6', 0.3], fall: ['#cfdbe6', 24, 0.6] },
  splits: { sand: '#c98f62', grass: '#b0664a', moss: '#8f4d3c', heath: '#d08a5e', trunk: '#6a4636', crown: ['#5f6a40', '#7d8450'], sapling: ['#56643c', '#858a52'], cap: '#4a7f86', glow: ['#7fe0d8', '#3ac8c0'], rock: '#a35a40', fern: '#8c8a4e', blade: ['#8d7a44', '#c9a964'], sea: '#1f6470', sky: ['#e0a27c', 0.35], fall: ['#d8a27a', 12, 0.3] },
  tangle: { sand: '#a39a6c', grass: '#3f6a2a', moss: '#2a5224', heath: '#55602e', trunk: '#4d3f2c', crown: ['#1f4a1e', '#357028'], sapling: ['#23561f', '#4d8a2e'], cap: '#8a3a6a', glow: ['#f07ac0', '#e83aa0'], rock: '#59634a', fern: '#3f8a2c', blade: ['#356a20', '#86b03e'], sea: '#1a5a4c', sky: ['#a9bf7e', 0.3], fall: ['#d8f0c8', 24, 0.6] },
  fen: { sand: '#6f6b52', grass: '#5c5f3a', moss: '#444a30', heath: '#514a3a', trunk: '#3a352e', crown: ['#39422c', '#525a38'], sapling: ['#3a4630', '#5e663c'], cap: '#6a5a3a', glow: ['#c8e860', '#9ad02a'], rock: '#5a5e52', fern: '#5f6b38', blade: ['#5a5c30', '#a39c58'], sea: '#26352c', sky: ['#8f9a7c', 0.45], fall: ['#b8c49a', 4, 0.08] },
};
// Paint goes on stronger than the swatches above: clean, bold colour that reads at a distance.
for (const p of Object.values(PAINT)) for (const k in p) { if (k === 'fall' || k === 'glow' || !p[k]) continue; const bold = c => { const q = C(c), h = {}; q.getHSL(h); return '#' + q.setHSL(h.h, Math.min(0.72, h.s * 1.45 + (h.s > 0.05 ? 0.03 : 0)), Math.min(0.88, h.l * (h.l < 0.45 ? 1.2 : 1.04))).getHexString(); }; p[k] = Array.isArray(p[k]) ? p[k].map(c => (typeof c === 'string' ? bold(c) : k === 'sky' ? c * 0.4 : c)) : bold(p[k]); }
const like = w => WEAPONS[w]?.like || w;
const V = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();

// One fern: arching fronds with paired leaflets.
function fernGeo() {
  const p = []; for (let f = 0; f < 7; f++) { const a = f * 0.9, c = Math.cos(a), s = Math.sin(a), at = (r, w) => { const y = Math.sin(r * 2.1) * 0.95 * (1 - r * 0.25); return [c * r * 1.35 - s * w, y, s * r * 1.35 + c * w]; };
    for (let i = 1; i < 9; i++) { const r = i / 9, w = 0.3 * Math.sin(Math.min(1, r * 1.25 + 0.1) * Math.PI) + 0.03; for (const k of [w, -w]) p.push(...at(r - 0.05, 0), ...at(r + 0.045, 0), ...at(r + 0.09, k)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}

const tris = p => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
// Conifer foliage, in the space of a unit cone: ragged tiers of drooping boughs with gaps between them.
function boughs() {
  const p = [], T = 7; for (let t = 0; t < T; t++) { const y = 0.5 - (t + 0.15) / T, R = 0.16 + ((t + 1) / T) * 0.86, n = 6 + t; for (let i = 0; i < n; i++) { const h = ((i * 7 + t * 5) % 9) / 9, a = ((i + t * 0.37 + h * 0.5) / n) * 6.283, w = 0.75 * (3.4 / n), r = R * (0.62 + h * 0.42), d = 0.2 * R + h * 0.05, at = (q, k, v) => [Math.sin(q) * k, v, Math.cos(q) * k];
    const top = at(a, 0.03, y + 0.09), l = at(a - w * 0.55, r * 0.6, y - d * 0.62), m = at(a, r * 0.62, y - d * 0.3), e = at(a + w * 0.55, r * 0.6, y - d * 0.62), tip = at(a, r, y - d); p.push(...top, ...l, ...m, ...top, ...m, ...e, ...m, ...l, ...tip, ...m, ...tip, ...e); } }
  return tris(p);
}
// A dead tree: a leaning, tapering stem broken off short, with a few bare limbs.
function snagGeo() {
  const p = [], tube = (a, b, r0, r1) => { const d = new THREE.Vector3().subVectors(b, a).normalize(), u = new THREE.Vector3(d.y, -d.x, 0.3).cross(d).normalize(), v = u.clone().cross(d), at = (o, r, k) => { const q = (k / 6) * 6.283; return [o.x + (u.x * Math.cos(q) + v.x * Math.sin(q)) * r, o.y + (u.y * Math.cos(q) + v.y * Math.sin(q)) * r, o.z + (u.z * Math.cos(q) + v.z * Math.sin(q)) * r]; }; for (let k = 0; k < 6; k++) p.push(...at(a, r0, k), ...at(a, r0, k + 1), ...at(b, r1, k), ...at(b, r1, k), ...at(a, r0, k + 1), ...at(b, r1, k + 1)); }, P = (x, y, z) => new THREE.Vector3(x, y, z);
  tube(P(0, 0, 0), P(0.1, 1.5, 0.05), 0.27, 0.17); tube(P(0.1, 1.5, 0.05), P(0, 3, -0.05), 0.17, 0.11); tube(P(0, 3, -0.05), P(0.16, 4.2, 0), 0.11, 0.03);
  for (const [y, a, l] of [[1.7, 0.4, 0.9], [2.2, 2.6, 1.25], [2.7, 4.4, 1], [3.1, 1.3, 0.8], [3.5, 3.3, 0.55]]) { const o = P(0.04, y, 0), m = P(Math.cos(a) * l * 0.55, y + l * 0.2, Math.sin(a) * l * 0.55), e = P(Math.cos(a + 0.35) * l, y + l * 0.12, Math.sin(a + 0.35) * l); tube(o, m, 0.055, 0.035); tube(m, e, 0.035, 0.008); tube(m, P(m.x + Math.cos(a - 0.8) * l * 0.35, m.y + l * 0.3, m.z + Math.sin(a - 0.8) * l * 0.35), 0.022, 0.005); }
  return tris(p);
}
// A split boulder: a sphere with its faces knocked in.
// A rough-sided outcrop with ledges to grip and a flat top, one unit across and one high.
function cragGeo() {
  const n = 11, rings = [[-0.7, 1.22], [0, 1.1], [0.24, 1.06], [0.29, 0.98], [0.55, 1.03], [0.6, 0.95], [0.86, 1], [1, 0.93]], j = (a, b) => ((Math.sin(a * 12.9 + b * 78.2) * 43758.5) % 1 + 1) % 1, at = (i, k) => { const [y, r] = rings[k], t = ((i % n) + (j(i % n, 1) - 0.5) * 0.5) / n * 6.2832, q = r * (0.93 + j(i % n, k > 5 ? 9 : k) * 0.12); return [Math.cos(t) * q, k > 0 && k < 7 ? y + (j(i % n, 3) - 0.5) * 0.09 : y, Math.sin(t) * q]; }, p = [];
  for (let i = 0; i < n; i++) { for (let k = 0; k < 7; k++) p.push(...at(i, k), ...at(i, k + 1), ...at(i + 1, k), ...at(i + 1, k), ...at(i, k + 1), ...at(i + 1, k + 1)); p.push(0, 1, 0, ...at(i + 1, 7), ...at(i, 7)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.filter((_, k) => k % 3 < 2), 2)); g.computeVertexNormals(); return g;
}
function rockGeo() { const g = new THREE.IcosahedronGeometry(1, 3), q = g.attributes.position; for (let i = 0; i < q.count; i++) { V.fromBufferAttribute(q, i); let m = 1; for (const [x, y, z, d] of [[1, 0.3, 0.2, 0.72], [-0.6, 0.7, 0.4, 0.7], [0.1, 0.5, -0.86, 0.74], [-0.7, -0.1, -0.7, 0.78], [0.3, 0.9, 0.3, 0.76], [0.2, 0, 0.98, 0.7]]) { const k = V.x * x + V.y * y + V.z * z; if (k > d) m = Math.min(m, d / k); } q.setXYZ(i, V.x * m, V.y * m, V.z * m); } g.computeVertexNormals(); return g; }

// Something dropped on the ground, with a faint glint so it can be found in the dark.
function lying(c) {
  const g = new THREE.Group(), id = c.bag ? 'bag' : c.coat ? 'coat' : c.weapon || Object.keys(c.inv)[0], m = thing(id); m.position.y = c.bag ? 0.2 + c.bag * 0.06 : 0.22; if (!c.weapon) m.scale.setScalar(c.bag ? 0.5 + c.bag * 0.13 : c.coat ? 0.85 : 0.55); else m.rotation.z = 1.4; g.add(m);
  const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), new THREE.MeshBasicMaterial({ color: '#e9dfb8', transparent: true, opacity: 0.75 })); b.position.y = 0.62; g.add(b); return g;
}
export class View {
  constructor(canvas) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.toneMapping = THREE.ACESFilmicToneMapping; this.gl.toneMappingExposure = 0.94;
    this.ratio = Math.min(devicePixelRatio, 1.75); this.gl.setPixelRatio(this.ratio);
    this.camera = new THREE.PerspectiveCamera(68, 1, 0.06, 900);
    this.yaw = 0; this.pitch = -0.1; this.first = false; this.shake = 0; this.slow = 0; this.t = 0;
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = innerHeight; this.gl.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  load(sim) {
    if (this.scene) this.scene.traverse(o => { if (o.userData.own) { o.geometry?.dispose(); } if (o.isInstancedMesh) o.dispose(); });
    this.tags = []; this.sim = sim; this.glints = null; this.paint = PAINT[sim.world.arenaId]; this.hall = sim.world.yard === 'hall'; this.trails = []; this.slashT = 0;
    const s = (this.scene = new THREE.Scene()); this.shroud = null; s.fog = new THREE.Fog('#cdeae2', 60, 330); s.add(this.camera);
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true;
    const sh = this.sun.shadow; sh.mapSize.set(2048, 2048); sh.camera.left = sh.camera.bottom = -45; sh.camera.right = sh.camera.top = 45; sh.camera.far = 220; sh.bias = -0.0006; sh.normalBias = 0.05;
    s.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight('#cfe8ee', '#a8794a', 1.3); s.add(this.hemi);
    this.buildSky(); this.buildLand(); this.buildPlants(); this.buildStone(); this.buildSea(); this.buildRain(); this.buildGrass();
    this.lamp = new THREE.PointLight('#ffc878', 0, 20, 1.3); s.add(this.lamp);
    this.people = sim.actors.map((a, i) => { const p = new Person(i, i ? null : this.look); s.add(p.root); return p; });
    this.badges = sim.actors.map(() => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: '#7ff0d8' })); m.visible = false; s.add(m); return m; });
    this.live = new Map(); this.bits = []; this.nums = []; this.facing = this.eye = undefined; this.hand = null; this.handId = '';
    this.craft = null;
    if (this.hall) { const c = (this.craft = hovercraft()); s.add(c); c.position.set(1, 1.9, -39); c.rotation.y = Math.PI + 0.2; c.userData.ramp.rotation.x = -1.75; c.userData.ramp.scale.y = 0.9; }
    if (!sim.world.yard) this.hatches();
    this.rise = 9;
    const vm = (this.vm = new THREE.Group()); this.camera.clear(); this.camera.add(vm);
    this.vmR = new THREE.Group(); this.vmL = new THREE.Group(); vm.add(this.vmR, this.vmL);
    for (const g of [this.vmR, this.vmL]) { const m = part(g, 'cut', [0.12, 0.5, 0.12, 0.008], this.look?.coat || '#4a2a28', 0, -0.1, 0.3); m.rotation.x = 1.25; const q = part(g, 'cut', [0.128, 0.05, 0.128, 0.008], '#2a241e', 0, -0.018, 0.085); q.rotation.x = 1.25; part(g, 'cut', [0.1, 0.1, 0.13, 0.008], '#8d5a3c', 0, 0, 0); }
    this.flash = 0;
    this.lamp.color.set(this.look?.lamp || '#ffc878');
    // Drifting motes: pollen by day, fireflies by night.
    const mg = new THREE.BufferGeometry(); this.motePos = Float32Array.from({ length: 360 }, () => Math.random() * 40); mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(360), 3));
    this.motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: '#b8bdb4', size: 0.05, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); this.motes.frustumCulled = false; this.motes.userData.own = true; s.add(this.motes);
    this.slash = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.86, 28, 1, 0, 2.1), new THREE.MeshBasicMaterial({ color: '#f4fffb', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); this.slash.rotation.order = 'YXZ'; s.add(this.slash);
    if (sim.world.hub) { const b = sim.world.hub, m = breakwater(b, sim.world.fins), l = new THREE.PointLight('#cdeeed', 60, 26, 1.5); m.position.set(b.x, b.y, b.z); l.position.set(b.x, b.y + 7, b.z); s.add(m, l); }
    this.lampost = null; this.bars = new Map(); if (this.hall) this.buildHall(); else if (sim.world.yard) this.buildBasin();
  }
  label(text, sub = '') {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 512; c.height = 128; x.textAlign = 'center'; x.shadowColor = '#000'; x.shadowBlur = 8; x.fillStyle = '#e2e3de'; x.font = '700 52px "Saira Condensed","Arial Narrow",sans-serif'; x.fillText(text, 256, 58); x.font = '500 30px Saira,sans-serif'; x.fillStyle = '#b4c4c8'; x.fillText(sub, 256, 104);
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.material.map.colorSpace = THREE.SRGBColorSpace; m.scale.set(2.4, 0.6, 1); return m;
  }
  // Smooth cast panels, drawn once: broad faces, hairline seams and the faintest cloudiness.
  concrete(u, v, color = '#c3cacc', roughness = 0.42) {
    if (!this.pour) {
      const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), R = Math.random; x.fillStyle = '#eceeee'; x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 40; i++) { const X = R() * 512, Y = R() * 512, r = 60 + R() * 110, g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(${R() < 0.5 ? '150,166,172' : '255,255,255'},.09)`); g.addColorStop(1, 'rgba(200,206,208,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); }
      x.fillStyle = 'rgba(28,36,40,.62)'; x.fillRect(0, 0, 512, 3); x.fillRect(0, 0, 3, 512); x.fillStyle = 'rgba(28,36,40,.3)'; x.fillRect(0, 255, 512, 2);
      this.pour = new THREE.CanvasTexture(c); this.pour.wrapS = this.pour.wrapT = THREE.RepeatWrapping; this.pour.colorSpace = THREE.SRGBColorSpace; this.pour.anisotropy = 4;
    }
    const t = this.pour.clone(); t.repeat.set(u, v); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, color, roughness, metalness: 0.08, side: THREE.DoubleSide });
  }
  // One square hatch in the ground for every fighter, its rim still lit, and a line of light closing the circle.
  hatches() {
    const W = this.sim.world; for (let n = 0; n < 24; n++) { const a = W.hatch(n), b = W.hatch(n + 1), d = Math.hypot(b.x - a.x, b.z - a.z), m = part(this.scene, 'box', [0.1, 0.05, 1], '#eafcfa', (a.x + b.x) / 2, W.hub.y + 0.03, (a.z + b.z) / 2, { emissive: '#bff3ee', emissiveIntensity: 1.3 }); m.scale.z = d - 2.1; m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); }
    for (const a of this.sim.actors) { const l = a.landing, w = this.sim.world, g = new THREE.Group(), d = 0.9, sx = Math.atan2(w.height(l.x, l.z + d) - w.height(l.x, l.z - d), 2 * d), sz = -Math.atan2(w.height(l.x + d, l.z) - w.height(l.x - d, l.z), 2 * d); g.position.set(l.x, w.height(l.x, l.z), l.z); g.rotation.set(-sx, 0, -sz); this.scene.add(g); part(g, 'box', [1.9, 0.3, 1.9], '#1b2226', 0, -0.09, 0, { roughness: 0.2, metalness: 0.5 }); for (const k of [-1, 1]) { part(g, 'box', [1.9, 0.05, 0.07], '#eafcfa', 0, 0.06, k * 0.9, { emissive: '#d8f4f2', emissiveIntensity: 1.7 }); part(g, 'box', [0.07, 0.05, 1.9], '#eafcfa', k * 0.9, 0.06, 0, { emissive: '#d8f4f2', emissiveIntensity: 1.7 }); } }
  }
  // A cast block whose panel seams keeps the same scale on every face, whatever the size.
  slab(H, m, w, h, d, x, y, z, ry = 0) {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, F = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], ox = Math.abs(x * 7 + z * 3) % 6, oy = Math.abs(y - h / 2) % 6;
    for (let f = 0; f < 6; f++) for (let v = f * 4; v < f * 4 + 4; v++) uv.setXY(v, (uv.getX(v) * F[f][0] + ox) / 6, (uv.getY(v) * F[f][1] + oy) / 6);
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; o.userData.own = true; H.add(o); return o;
  }
  // A figure or word set into the wall, printed or lit.
  paintOn(H, text, h, x, y, z, ry, color = '#1b2226', lit = false) {
    const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = 512; c.height = 256; q.font = '800 250px "Saira Condensed","Arial Narrow",sans-serif'; q.textAlign = 'center'; q.fillStyle = color; q.fillText(text, 256, 218, 500);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const skin = { map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }, o = new THREE.Mesh(new THREE.PlaneGeometry(h * 2, h), lit ? new THREE.MeshBasicMaterial(skin) : new THREE.MeshStandardMaterial(skin)); o.position.set(x, y, z); o.rotation.y = ry; o.receiveShadow = true; o.userData.own = true; H.add(o); return o;
  }
  // The Sluice House: a square flood-pumping hall cast in one piece. Four piers hold a deep ceiling grid, open to the sky over the basin.
  buildHall() {
    const w = this.sim.world, H = new THREE.Group(); H.position.y = 4; this.scene.add(H); const a = this.concrete(1, 1, '#aab2b5'), dk = this.concrete(1, 1, '#2b3439', 0.2), lt = this.concrete(1, 1, '#d6dcdd', 0.35), S = (...q) => this.slab(H, ...q), void_ = new THREE.MeshBasicMaterial({ color: '#07090a' }), tube = new THREE.MeshBasicMaterial({ color: '#dff6f4' }), glass = new THREE.MeshStandardMaterial({ color: '#0b1114', roughness: 0.1, metalness: 0.6 }), line = (...q) => { const o = S(tube, ...q); o.castShadow = false; return o; };
    // A dark polished floor with lines of light let into it, leading to the sluice.
    S(dk, 53, 0.5, 53, 0, -0.25, 0).castShadow = false; for (const s of [-1, 1]) { line(0.1, 0.02, 44, s * 6.6, 0.01, 0); line(0.1, 0.02, 48, s * 19.4, 0.01, 0); line(12.8, 0.02, 0.1, s * 13, 0.01, -1); }
    // Side walls: a deep row of niches below, and a blind mass leaning out over them.
    for (const s of [-1, 1]) {
      S(dk, 1.5, 7, 52, s * 25.7, 3.5, 0); S(a, 6, 10.5, 52, s * 23.2, 12.2, 0); S(lt, 6.6, 0.9, 52, s * 22.9, 6.6, 0); line(0.06, 0.1, 50, s * 19.58, 6.5, 0);
      // A wall of light as wide as a boat, three waves climbing.
      S(glass, 0.5, 7, 14.6, s * 18.6, 11.4, 0); this.wall(H, s * 18.32, 11.4, 0, -s * Math.PI / 2);
      for (let i = -4; i <= 4; i++) { S(a, 3.4, 6.2, 1.5, s * 24, 3.1, i * 5.6); if (i < 4) S(tube, 0.1, 4.6, 0.22, s * 24.92, 3, i * 5.6 + 2.8).castShadow = false; }
      for (let i = -8; i <= 8; i++) { S(a, 1.5, 7.6, 0.75, s * 19.6, 11.4, i * 2.8); if (i < 8 && i % 2) S(void_, 0.1, 5.2, 1.15, s * 20.18, 11.4, i * 2.8 + 1.4).castShadow = false; }
    }
    // The sluice: a gap in a wall three metres thick, under a lintel the size of a house.
    for (const s of [-1, 1]) { S(a, 18.6, 17, 3, s * 16.8, 8.5, -25.2); S(lt, 1.6, 12, 7, s * 8.8, 6, -23.4, s * 0.3); }
    S(lt, 19, 8.4, 5.4, 0, 12.9, -23.8); part(H, 'box', [14.4, 1.5, 0.5], '#23292c', 0, 8.1, -25, { metalness: 0.5, roughness: 0.3 }); line(18, 0.1, 0.06, 0, 8.76, -21.08); S(dk, 17, 1.6, 9, 0, -0.85, -30.4);
    // The lift shaft at the far end, a tower standing inside the hall.
    S(a, 53, 17, 1.6, 0, 8.5, 25.8); for (const s of [-1, 1]) S(lt, 4.2, 17, 5.4, s * 5.4, 8.5, 23.6); S(lt, 7, 11.5, 4.6, 0, 11.25, 24); S(void_, 6.6, 5.6, 0.1, 0, 2.8, 24.95).castShadow = false; this.paintOn(H, '5', 4.2, 0, 9.4, 21.66, Math.PI); line(6.6, 0.1, 0.06, 0, 5.62, 21.66); for (const s of [-1, 1]) line(0.1, 5.6, 0.06, s * 3.26, 2.8, 20.92);
    // Piers, each with a block for a capital.
    for (const [x, z] of w.piers) { S(a, 3.4, 17, 3.4, x, 8.5, z); S(lt, 5.6, 1.7, 5.6, x, 13.9, z); S(dk, 4, 0.7, 4, x, 0.35, z); line(5.7, 0.08, 5.7, x, 13, z); for (const k of [-1, 1]) { line(0.07, 11.6, 0.04, x + k * 1.1, 6.9, z + 1.71); line(0.07, 11.6, 0.04, x + k * 1.1, 6.9, z - 1.71); } }
    // The ceiling: beams over two metres deep, crossing. Roof slabs leave the middle open, so the grid falls across the floor in shadow.
    for (let i = -4; i <= 4; i++) { S(a, 52, 2.4, 1, 0, 16, i * 5.6); S(a, 1, 2.36, 52, i * 5.6, 16.02, 0); if (i % 2) line(0.1, 0.05, 50, i * 5.6, 14.8, 0); }
    for (const s of [-1, 1]) { S(dk, 53, 1.4, 15.2, 0, 17.9, s * 18.8); S(dk, 15.2, 1.4, 22.4, s * 18.8, 17.9, 0); }
    // The basin, and the gauge: a split tower of black glass marked with how high the water stood, and when.
    S(a, 10, 0.32, 10, 0, 0.16, -3); for (const s of [-1, 1]) { S(lt, 8.4, 0.95, 0.9, 0, 0.47, -3 + s * 3.75); S(lt, 0.9, 0.95, 6.6, s * 3.75, 0.47, -3); } const pool = S(new THREE.MeshStandardMaterial({ color: '#16292e', roughness: 0.1, metalness: 0.4 }), 6.8, 0.1, 6.8, 0, 0.6, -3); pool.castShadow = false;
    for (const s of [-1, 1]) S(glass, 1.15, 13, 1.5, s * 0.8, 6.5, -3); for (let i = 0; i < 11; i++) line(0.3, 0.06, 0.9, 0, 1.6 + i * 1.05, -3);
    for (const [y, t] of [[2.3, '9'], [4.1, '16'], [6.2, '23']]) for (const f of [1, -1]) { S(new THREE.MeshBasicMaterial({ color: '#dcded8' }), 2.8, 0.1, 0.04, 0, y, -3 + f * 0.78).castShadow = false; this.paintOn(H, t, 0.9, f * 0.82, y + 0.52, -3 + f * 0.77, f > 0 ? 0 : Math.PI, '#dff6f4', true); }
    // Every station stands against its own numbered block.
    w.posts.forEach(p => { const n = { chart: '1', perks: '2', board: '3', mirror: '4' }[p.id]; if (!n) return; const r = Math.atan2(-p.x, -p.z), sx = Math.sin(r), sz = Math.cos(r); S(glass, 3.8, 8, 1.3, p.x - sx * 1.75, 4, p.z - sz * 1.75, r); for (const e of [-1, 1]) line(0.07, 8, 0.05, p.x - sx * 1.1 + sz * e * 1.86, 4, p.z - sz * 1.1 - sx * e * 1.86, r); S(dk, 5, 0.3, 4.6, p.x - sx * 0.3, 0.02, p.z - sz * 0.3, r); this.paintOn(H, n, 2.6, p.x - sx * 1.08, 6.4, p.z - sz * 1.08, r, '#dff6f4', true); });
    for (const [x, z] of [[-13, -8], [13, -8], [-13, 9], [13, 9]]) { const l = new THREE.PointLight('#dbe9ea', 150, 34, 1.5); l.position.set(x, 9.5, z); H.add(l); }
    this.shaft = new THREE.Mesh(new THREE.BoxGeometry(22, 16, 22), new THREE.MeshBasicMaterial({ color: '#cfe0e4', transparent: true, opacity: 0.022, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.shaft.position.y = 8; this.shaft.userData.own = true; H.add(this.shaft);
    this.sim.actors.forEach((o, i) => { if (i) { const l = this.label(o.name, o.home); l.position.y = 2.45; l.scale.multiplyScalar(0.72); this.people[i].root.add(l); this.tags.push(l); } });
  }
  // The emblem on a wall of light: three hard-edged waves, each higher than the last.
  wall(H, x, y, z, ry) {
    const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = 1024; c.height = 480; q.fillStyle = '#08161b'; q.fillRect(0, 0, 1024, 480);
    ['#2c6068', '#7fb4b6', '#e4f6f4'].forEach((k, i) => { q.strokeStyle = k; q.lineWidth = 20; q.lineJoin = 'miter'; q.beginPath(); for (let n = 0; n < 7; n++) q.lineTo(60 + n * 60, (n % 2 ? 210 : 300) - i * 62 + 40); q.stroke(); });
    q.fillStyle = '#e4f6f4'; q.font = '800 122px "Saira Condensed","Arial Narrow",sans-serif'; q.fillText('THE SEA', 500, 210); q.fillText('IS COMING', 500, 325); q.fillStyle = '#9fc6c8'; q.font = '700 44px "Saira Condensed","Arial Narrow",sans-serif'; q.fillText('Climb. Hide. Outlast them.', 502, 396);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 6.47), new THREE.MeshBasicMaterial({ map: t })); o.position.set(x, y, z); o.rotation.y = ry; o.userData.own = true; H.add(o);
  }
  // The Dry Basin: an eight-sided tank under the hall, roofed in the same deep grid with slots of daylight between the slabs.
  buildBasin() {
    const w = this.sim.world, H = new THREE.Group(); H.position.y = 4; this.scene.add(H); const a = this.concrete(1, 1, '#aab2b5'), dk = this.concrete(1, 1, '#2b3439', 0.2), lt = this.concrete(1, 1, '#d6dcdd', 0.35), wall = this.concrete(32, 2.4, '#aab2b5'), S = (...q) => this.slab(H, ...q), D = '#2b3337', bone = new THREE.MeshBasicMaterial({ color: '#dff6f4' });
    const add = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; o.userData.own = true; H.add(o); return o; };
    const tube = new THREE.MeshBasicMaterial({ color: '#dff6f4' }), line = (...q) => (S(tube, ...q).castShadow = false);
    S(dk, 64, 0.5, 64, 0, -0.25, 0).castShadow = false;
    // Walls that lean outward, a heavy ledge above head height, and a buttress between every pair of pillars.
    add(new THREE.CylinderGeometry(33, 30.4, 14, 8, 1, true), wall, 0, 6.9, 0);
    for (let i = 0; i < 8; i++) { const r = ((i + 0.5) / 8) * Math.PI * 2, x = Math.sin(r), z = Math.cos(r); S(lt, 25, 1.5, 2.6, x * 28.2, 7.3, z * 28.2, r); line(24, 0.1, 0.06, x * 26.88, 6.62, z * 26.88, r); S(dk, 25, 0.9, 1.2, x * 28, 0.45, z * 28, r); for (const k of [-7, 0, 7]) S(a, 1.3, 6.8, 2, x * 28 + z * k, 3.4, z * 28 - x * k, r); }
    for (let i = -4; i <= 4; i++) { S(a, 64, 2, 1.1, 0, 12, i * 6.3); S(a, 1.1, 1.96, 64, i * 6.3, 12.02, 0); if (i % 2) line(0.1, 0.05, 60, i * 6.3, 11.02, 0); } for (let i = -2; i <= 2; i++) S(dk, 64, 1, 9.6, 0, 13.5, i * 12.6);
    for (const [x, z, r] of w.pillars) { S(a, 2.6, 13, 2.6, x, 6.5, z, r); S(lt, 4.6, 1.5, 4.6, x, 10.3, z, r); S(tube, 4.7, 0.08, 4.7, x, 9.5, z, r).castShadow = false; S(new THREE.MeshBasicMaterial({ color: '#e6f0ee' }), 0.2, 4.4, 0.1, x - Math.sin(r) * 1.32, 3.4, z - Math.cos(r) * 1.32, r).castShadow = false; }
    for (const [x, z] of [[-12, -10], [12, -12], [-12, 12], [11, 11]]) { const l = new THREE.PointLight('#dbe9ea', 125, 30, 1.5); l.position.set(x, 8.6, z); H.add(l); }
    // The sparring floor: one square slab with a painted edge.
    S(dk, 18, 0.18, 15, 0, 0, 1).castShadow = false; for (const s of [-1, 1]) { S(bone, 17, 0.02, 0.16, 0, 0.1, 1 + s * 7).castShadow = false; S(bone, 0.16, 0.02, 14.1, s * 8.42, 0.1, 1).castShadow = false; }
    for (const b of this.sim.beasts) if (b.rail) for (const k of [-0.3, 0.3]) add(new THREE.BoxGeometry(12, 0.08, 0.08), mat(D), b.rail.x, 0.05, b.z + k, false);
    // The archery range: a firing line, a lane to each board and its distance and multiplier overhead.
    S(bone, 7, 0.03, 0.18, -18.6, 0.02, RANGE.line).castShadow = false; for (const b of this.sim.butts) { const m = (b.mesh = butt()); m.position.set(b.x, 0, b.z); H.add(m); S(dk, 2.9, 0.2, 0.5, b.x0, 0.1, b.z - 0.2); const l = this.label(`×${b.m}`, `${Math.round(RANGE.line - b.z + 1)} metres`); const q = 1.3 + b.m * 0.45; l.scale.multiplyScalar(q); l.position.set(b.x0, 3 + q * 0.32, b.z); H.add(l); }
    const rl = new THREE.PointLight('#e8efee', 90, 26, 1.4); rl.position.set(-17.5, 6.5, -5); H.add(rl);
    // The filter bed: thick kerbs, dark soil, growth in three patches, and a marker at the far end.
    const B = w.bed, cx = (B.x0 + B.x1) / 2, bw = B.x1 - B.x0; add(new THREE.BoxGeometry(bw + 0.4, 0.12, 20.6), mat('#2b2a22'), cx, 0.02, 1.4, false); for (const x of [B.x0 - 0.5, B.x1 + 0.5]) S(lt, 0.8, 0.6, 21, x, 0.3, 1.4);
    this.lampost = watchlamp(LAMP.reach, LAMP.half); this.lampost.position.set(this.sim.watcher.x, 0, this.sim.watcher.z); H.add(this.lampost); const G = this.sim.goal; this.goalMark = part(H, 'ico', [0.24, 0], '#5fe6d0', G.x, 1, G.z, { emissive: '#22d6bd', emissiveIntensity: 2.4 }); part(H, 'box', [0.4, 0.7, 0.4], '#2b3439', G.x, 0.35, G.z);
    for (const [t, sub, x, z] of [['Target trial', 'Break the targets', 7, 9], ['Sparring', 'Call a partner', -7, 9], ['Stealth run', 'Slip past the lamp', 15.5, 13.5], ['Wave fight', 'Beat six waves', -15.5, 13.5], ['Archery range', 'Ten arrows, three boards', -20.6, 10]]) { const l = this.label(t, sub); l.position.set(x, 3.1, z); H.add(l); }
  }
  buildSky() {
    this.skyU = { top: { value: C('#3f9fc4') }, low: { value: C('#ffc9a0') }, sun: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: C('#fff') }, night: { value: 0 } };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,low,sun,glow;uniform float night;
        float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.2,37.7)))*43758.5);}
        void main(){vec3 n=normalize(d);float y=max(n.y,0.);vec3 c=mix(low,top,pow(smoothstep(0.,.42,y),.6));
        float s=max(dot(n,sun),0.);c+=glow*(pow(s,9.)*.22+smoothstep(.9985,.9992,s));
        float b=sin(n.x*7.+n.y*19.)*.5+sin(n.z*9.-n.y*31.+n.x*3.)*.5;c=mix(c,mix(low,vec3(1),.25),smoothstep(.35,.9,b)*smoothstep(.02,.14,y)*(1.-smoothstep(.2,.5,y))*.4);
        vec3 g=floor(n*130.);c+=step(.9975,h(g))*night*smoothstep(.1,.4,y)*.8;gl_FragColor=vec4(c,1.);
        gl_FragColor.rgb*=.95;
        #include <colorspace_fragment>
        }` });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 16), m); this.sky.frustumCulled = false; this.scene.add(this.sky);
  }
  buildLand() {
    const w = this.sim.world, W = N + 1, pos = new Float32Array(W * W * 3), col = new Float32Array(W * W * 3), idx = [];
    const c = new THREE.Color(), sand = C(this.paint.sand), grass = C(this.paint.grass), moss = C(this.paint.moss), heath = C(this.paint.heath), stone = C('#a9aca4'), dark = C(w.arena.ravines ? '#7a3524' : '#4c5256'), bog = C('#15170f');
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = i * CELL - HALF, z = j * CELL - HALF, y = w.h[k]; pos.set([x, y, z], k * 3);
      const n = Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) * 0.5 + Math.sin(z * 0.13 + x * 0.05) * 0.5, sl = w.slope(x, z);
      if (y < 2.4) c.copy(sand); else c.copy(grass).lerp(moss, Math.max(0, n)).lerp(heath, THREE.MathUtils.smoothstep(y + n * 6, 20, 36));
      if (y > 1.8 && y < 3.4) c.lerp(sand, 1 - (y - 1.8) / 1.6);
      const mi = w.mire(x, z); if (mi) c.lerp(bog, mi * 0.88);
      c.lerp(dark, THREE.MathUtils.smoothstep(sl, 0.42, 0.75)); if (Math.hypot(x, z) < 17) c.lerp(stone, 0.9);
      const v = 0.94 + ((Math.imul(i, 374761) ^ Math.imul(j, 668265)) & 255) / 2100; col.set([c.r * v, c.g * v, c.b * v], k * 3);
      if (i < N && j < N) idx.push(k, k + W, k + 1, k + 1, k + W, k + W + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (this.hall) col.fill(0.03);
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    this.landU = { sea: { value: 0 }, mark: { value: -9 }, tm: { value: 0 } };
    m.onBeforeCompile = s => { // wet sand, a foam line, and a warning line where the sea will stop next
      Object.assign(s.uniforms, this.landU);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;uniform float sea,mark,tm;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        float e=wp.y-sea-sin(wp.x*.35+tm)*.1-sin(wp.z*.4-tm*1.3)*.1;
        diffuseColor.rgb*=mix(.62,1.,smoothstep(.1,.9,e));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.66,.66),smoothstep(.2,.06,abs(e-.05))*.55);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.12,.08),smoothstep(.16,.05,abs(wp.y-mark))*step(.35,fract((wp.x+wp.z)*.22-tm*.3))*(.6+.4*sin(tm*4.)));`);
    };
    const land = new THREE.Mesh(g, m); land.receiveShadow = true; land.userData.own = true; land.visible = !this.sim.world.yard; this.scene.add(land);
  }
  inst(geo, color, list, set, shadow = true) {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, typeof color === 'string' ? mat(color) : color, list.length);
    list.forEach((o, i) => { set(o, i); m.setMatrixAt(i, M4.compose(V, Q, this.sc)); });
    m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); return m;
  }
  buildPlants() {
    const Z = this.paint, w = this.sim.world, by = t => w.nodes.filter(n => n.type === t); this.sc = new THREE.Vector3(); this.plantMesh = {};
    const at = (n, dy, sx, sy = sx, sz = sx, tilt = 0) => { V.set(n.x, n.y + dy * n.size, n.z); Q.setFromEuler(E.set(tilt, n.rot, tilt * 0.6)); this.sc.set(sx * n.size, sy * n.size, sz * n.size); };
    const leaf = c => mat(c, { side: THREE.DoubleSide, roughness: 1 }), cone = boughs(), snag = snagGeo(), cyl = new THREE.CylinderGeometry(0.7, 1, 1, 6), ico = new THREE.IcosahedronGeometry(1, 0), ico1 = new THREE.IcosahedronGeometry(1, 1), rock = rockGeo();
    const cy = by('cypress'), co = by('coral'), gi = by('giant'), flat = (n, dy, sx, sy = sx, sz = sx) => { V.set(n.x, n.y + dy, n.z); Q.setFromEuler(E.set(0, n.rot, 0)); this.sc.set(sx, sy, sz); };
    // Drowned giants: buttressed trunks that vanish into the canopy.
    this.inst(new THREE.CylinderGeometry(0.62, 1, 1, 14), Z.trunk, gi, n => { const h = 30 * n.size; flat(n, h / 2 - 0.5, 1.2 * n.size, h, 1.2 * n.size); });
    this.inst(new THREE.ConeGeometry(1, 1, 5), Z.trunk, gi, n => flat(n, 1.1, 2 * n.size, 3.4, 2 * n.size));
    const crown = Z.crown[0]; for (const [f, w, h] of [[0.62, 5.4, 6], [0.8, 4.6, 7], [0.98, 3, 8]]) this.inst(cone, leaf(f > 0.7 ? Z.crown[1] : crown), gi, n => { flat(n, 30 * n.size * f, w * n.size, h * n.size); });
    this.glow = new THREE.MeshStandardMaterial({ color: Z.glow[0], emissive: Z.glow[1], emissiveIntensity: 0.12 });
    const shelf = gi.filter((_, i) => i % 2); this.inst(ico, this.glow, shelf, n => { const a = n.rot * 3; V.set(n.x + Math.cos(a) * 1.15 * n.size, n.y + 2.4 + n.size, n.z + Math.sin(a) * 1.15 * n.size); Q.identity(); this.sc.set(0.5, 0.13, 0.5); }, false);
    const fr = []; if (w.bed) for (let i = 0; i < 150; i++) { const x = w.bed.x0 + w.r() * (w.bed.x1 - w.bed.x0), z = -8 + w.r() * 19; if (w.cover(x, z)) fr.push({ x, z, y: 4, size: 0.9 + w.r() * 0.7, rot: w.r() * 6 }); }
    for (let i = 0; i < 3600 * (w.arena.open ? w.arena.cover + 0.6 : w.arena.cover) + 100; i++) { const a = w.r() * 6.28, d = 20 + Math.sqrt(w.r()) * 155, x = Math.cos(a) * d, z = Math.sin(a) * d; if (w.cover(x, z) > 0.2) fr.push({ x, z, y: w.height(x, z), size: (0.8 + w.r() * 0.9) * (1 + THREE.MathUtils.smoothstep(w.cover(x, z), 0.45, 0.85) * 1.4), rot: w.r() * 6 }); }
    const fern = new THREE.MeshStandardMaterial({ color: Z.fern, side: THREE.DoubleSide, roughness: 1 });
    fern.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 fo=instanceMatrix*vec4(0.,0.,0.,1.);transformed*=smoothstep(1.8,5.,length(fo.xz-cameraPosition.xz));'); };
    this.inst(fernGeo(), fern, fr, n => at(n, 0, 1));
    this.inst(cyl, Z.trunk, cy, n => at(n, 0.6, 0.17, 1.6, 0.17)); this.inst(cone, leaf(Z.sapling[0]), cy, n => at(n, 3.1, 1.05, 4.6)); this.inst(cone, leaf(Z.sapling[1]), cy, n => at(n, 4.7, 0.72, 3.4, 0.72));
    this.inst(snag, Z.trunk, co, n => at(n, -0.1, 1.15, 1.25, 1.15, 0.05)); // dead trees, stripped and broken off
    this.inst(rock, Z.rock, by('rock'), n => at(n, 0.3, 1.15, 0.9, 0.95, 0.3));
    this.inst(cragGeo(), Z.rock, w.crags, n => { V.set(n.x, n.y, n.z); Q.setFromEuler(E.set(0, n.rot, 0)); this.sc.set(n.r, n.h, n.r); });
    const tuft = new THREE.ConeGeometry(0.5, 1, 4, 1, true), P = this.plantMesh;
    P.fibre = [this.inst(tuft, '#d8d29a', by('fibre'), n => at(n, 0.7, 0.7, 1.6)), this.inst(tuft, '#c9b45c', by('fibre'), n => at(n, 0.45, 1.3, 0.9))];
    P.herb = [this.inst(ico, '#5b8f4e', by('herb'), n => at(n, 0.2, 0.42, 0.28)), this.inst(ico, '#7d7488', by('herb'), n => at(n, 0.48, 0.2, 0.26))];
    P.fruit = [this.inst(ico1, '#4c8a5a', by('fruit'), n => at(n, 0.45, 0.8, 0.62)), this.inst(ico, '#8a6a2c', by('fruit'), n => { at(n, 0.75, 0.26); V.x += 0.45; })];
    for (const k in P) by(k).forEach((n, i) => (n.slot = i));
  }
  // A field of tall blades that follows the player. Positions are fixed to the ground, so it never swims.
  buildGrass() {
    const g = new THREE.BufferGeometry(), p = [], h = []; for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.1 + (i % 3) * 0.13, x = Math.cos(a) * r, z = Math.sin(a) * r, dx = Math.cos(a + 1.3) * 0.045, dz = Math.sin(a + 1.3) * 0.045, H = 0.75 + (i % 4) * 0.12, bx = Math.cos(a) * 0.22, bz = Math.sin(a) * 0.22, mx = x + bx * 0.3, mz = z + bz * 0.3; p.push(x - dx, 0, z - dz, x + dx, 0, z + dz, mx + dx * 0.8, H * 0.55, mz + dz * 0.8, x - dx, 0, z - dz, mx + dx * 0.8, H * 0.55, mz + dz * 0.8, mx - dx * 0.8, H * 0.55, mz - dz * 0.8, mx - dx * 0.8, H * 0.55, mz - dz * 0.8, mx + dx * 0.8, H * 0.55, mz + dz * 0.8, x + bx, H, z + bz); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, side: THREE.DoubleSide }); this.grassU = { tm: { value: 0 }, who: { value: new THREE.Vector3() } };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, this.grassU);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float tm;uniform vec3 who;varying float gh;').replace('#include <begin_vertex>', `#include <begin_vertex>
        gh=position.y;vec4 o=instanceMatrix*vec4(0.,0.,0.,1.);float k=position.y*position.y;
        transformed.x+=(sin(tm*1.6+o.x*.35+o.z*.2)*.13+sin(tm*3.1+o.z)*.04)*k;
        vec2 aw=o.xz-who.xz;float q=smoothstep(1.9,.5,length(aw));q=max(q,smoothstep(3.,1.4,length(o.xz-cameraPosition.xz))*1.1);transformed.y*=1.-q*.78;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float gh;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.35+gh*.95;').replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
    this.grassMax = 9000; this.grass = new THREE.InstancedMesh(g, m, this.grassMax); this.grass.frustumCulled = false; this.grass.receiveShadow = true; this.grass.userData.own = true; this.grass.count = 0; this.grassAt = null; this.scene.add(this.grass);
    this.grass.setColorAt(0, new THREE.Color());
  }
  plantGrass(px, pz) {
    if (this.hall || (this.grassAt && Math.hypot(px - this.grassAt.x, pz - this.grassAt.z) < 4)) return;
    this.grassAt = { x: px, z: pz }; const w = this.sim.world, S = 0.68, R = this.grassR ?? 34, a = Math.floor(px / S), b = Math.floor(pz / S), k = Math.ceil(R / S), c = new THREE.Color(), lo = C(this.paint.blade[0]), hi = C(this.paint.blade[1]); let n = 0;
    for (let i = -k; i <= k && n < this.grassMax; i++) for (let j = -k; j <= k && n < this.grassMax; j++) {
      const q = i + a, r = j + b, h = (Math.imul(q, 374761393) ^ Math.imul(r, 668265263)) >>> 0, r1 = (h & 1023) / 1023, r2 = ((h >>> 10) & 1023) / 1023, r3 = ((h >>> 20) & 1023) / 1023, x = (q + r1) * S, z = (r + r2) * S, d = Math.hypot(x - px, z - pz); if (d > R) continue;
      const cv = w.cover(x, z) * (1 - w.mire(x, z) * 0.7); const hd = w.hub ? Math.hypot(x - w.hub.x, z - w.hub.z) : 99; if (hd < 13.5 || (hd > 25.5 && hd < 28.5)) continue; if (cv < 0.04 && (w.bed || r3 > 0.22)) continue; const y = w.height(x, z); if (y < this.sim.sea || (!w.bed && Math.hypot(x, z) < 19) || y < 2.4) continue;
      const s = (0.3 + cv * 1.05 + (hd < 35 ? 0.4 : 0)) * (0.75 + r3 * 0.5) * Math.min(1, (R - d) / 7 + 0.05); this.grass.setMatrixAt(n, M4.compose(V.set(x, y - 0.04, z), Q.setFromEuler(E.set(0, r1 * 6.28, 0)), this.sc.set(0.8 + s * 0.5, s, 0.8 + s * 0.5))); this.grass.setColorAt(n, c.copy(lo).lerp(hi, r2 * 0.7)); n++;
    }
    this.grass.count = n; this.grass.instanceMatrix.needsUpdate = true; this.grass.instanceColor.needsUpdate = true;
  }
  buildStone() {
    const w = this.sim.world, s = this.scene, cyl = new THREE.CylinderGeometry(0.88, 1, 1, 9);
    const put = (c, f) => this.inst(cyl, c, w.ruins, r => { Q.identity(); f(r); });
    put('#8f9692', r => { V.set(r.x, w.height(r.x, r.z) + r.h / 2 - 0.2, r.z); this.sc.set(r.r, r.h + 0.4, r.r); });
    put('#7c8482', r => { V.set(r.x, w.height(r.x, r.z) + 0.1, r.z); this.sc.set(r.r * 1.45, 0.5, r.r * 1.45); });
    put('#7c8482', r => { V.set(r.x, w.height(r.x, r.z) + r.h + 0.05, r.z); r.h > 3 ? this.sc.set(r.r * 1.35, 0.35, r.r * 1.35) : this.sc.set(0, 0, 0); });
    this.flags = []; for (const p of w.posts) { const m = this.hall ? station(p.id) : post(p.id); if (this.hall) { m.rotation.y = Math.atan2(-p.x, -p.z); if (p.z > 15) m.rotation.y = 0; const l = this.label(p.label, p.act); l.position.set(p.x, p.y + 3.5, p.z); l.scale.multiplyScalar(1.7); this.tags.push(l); s.add(l); } m.position.set(p.x, p.y, p.z); s.add(m); }
    if (w.yard) return;
    if (w.towers.length) this.buildTowers();
    const T = new THREE.Group(), y = w.height(0, 0); T.position.y = y; s.add(T);
    part(T, 'cyl', [2.6, 3, 0.35, 8], '#7c8482', 0, 0.1, 0); part(T, 'box', [1.7, 0.75, 1.4], '#9aa29d', 0, 0.6, 0); part(T, 'box', [1.8, 3.6, 0.4], '#9aa29d', 0, 2, 0.6); part(T, 'cone', [0.95, 1.3, 4], '#d9a441', 0, 4.4, 0.6, { metalness: 0.6, roughness: 0.35 });
    for (const x of [-0.95, 0.95]) part(T, 'box', [0.3, 0.6, 1.4], '#d9a441', x, 1.15, 0, { metalness: 0.6, roughness: 0.35 });
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6, x = Math.cos(a) * 9.4, z = Math.sin(a) * 9.4; part(T, 'cyl', [0.07, 0.09, 8, 5], '#5d4336', x, 4, z); const f = part(T, 'box', [1.3, 3.4, 0.05], '#4a1f1b', x + 0.7, 6, z); this.flags.push(f); }
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.6, 150, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#7ff0dc', transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.beam.position.y = 78; T.add(this.beam);
    for (const p of w.springs) { const g = new THREE.Group(); g.position.set(p.x, p.y, p.z); part(g, 'torus', [1.05, 0.24, 5, 9], '#9aa29d', 0, 0.18, 0).rotation.x = 1.57; part(g, 'cyl', [1, 1, 0.12, 9], '#3a5f63', 0, 0.2, 0, { roughness: 0.2, emissive: '#143a3e', emissiveIntensity: 0.5 }); part(g, 'cyl', [0.12, 0.2, 1.3, 6], '#9aa29d', 0, 0.7, 0.9); part(g, 'ico', [0.26, 0], '#3a5f63', 0, 1.45, 0.9, { emissive: '#1c4a4e', emissiveIntensity: 1 }); s.add(g); }
  }
  // Round stone houses: some still roofed and lamp-lit, most broken open at the top.
  buildTowers() {
    const w = this.sim.world, L = w.towers, box = new THREE.BoxGeometry(1, 1, 1), whole = t => t.h > 5.5, up = f => t => { Q.setFromEuler(E.set(0, t.rot, 0)); f(t); };
    this.inst(new THREE.CylinderGeometry(0.94, 1, 1, 11), '#8a847c', L, up(t => { V.set(t.x, t.y + t.h / 2 - 1, t.z); this.sc.set(t.r, t.h + 2, t.r); }));
    this.inst(new THREE.CylinderGeometry(1, 1.04, 1, 11), '#6d6862', L, up(t => { V.set(t.x, t.y + 0.1, t.z); this.sc.set(t.r * 1.06, 1.1, t.r * 1.06); }));
    this.inst(new THREE.ConeGeometry(1, 1, 11), '#4a4f5e', L.filter(whole), up(t => { V.set(t.x, t.y + t.h + t.r * 0.55, t.z); this.sc.set(t.r * 1.2, t.r * 1.2, t.r * 1.2); }));
    const stub = L.filter(t => !whole(t)).flatMap(t => [0, 1.1, 2.6, 3.9].map((a, i) => ({ ...t, a: a + t.rot, k: 0.5 + ((i * 7 + Math.floor(t.rot * 9)) % 5) * 0.35 })));
    this.inst(box, '#7d776f', stub, s => { V.set(s.x + Math.cos(s.a) * s.r * 0.78, s.y + s.h + s.k / 2 - 0.1, s.z + Math.sin(s.a) * s.r * 0.78); Q.setFromEuler(E.set(0, -s.a, 0)); this.sc.set(0.5, s.k, 1.3); });
    const at = (dy, sx, sy) => t => { V.set(t.x + Math.cos(t.rot) * t.r * 0.95, t.y + dy(t), t.z + Math.sin(t.rot) * t.r * 0.95); Q.setFromEuler(E.set(0, -t.rot, 0)); this.sc.set(0.3, sy, sx); };
    this.inst(box, '#2b2624', L, at(() => 1, 1.15, 2.2)); const lamps = L.filter(t => t.lit && whole(t)).flatMap(t => [0, 1.6, 3.1, 4.7].map(k => ({ ...t, rot: t.rot + k })));
    this.inst(box, new THREE.MeshBasicMaterial({ color: '#ffb45a' }), lamps, at(t => t.h * 0.72, 0.6, 0.9), false); this.inst(box, '#2b2624', L.filter(t => !t.lit && whole(t)), at(t => t.h * 0.72, 0.6, 0.9));
  }
  buildSea() {
    const g = new THREE.PlaneGeometry(1300, 1300, 70, 70); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { for (const f of ['X', 'Z']) { const v = p['get' + f](i) / 650; p['set' + f](i, Math.sign(v) * Math.pow(Math.abs(v), 1.7) * 650); } }
    this.sea = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: this.paint.sea, flatShading: true, roughness: 0.28, metalness: 0.1, transparent: true, opacity: 0.86 })); this.sea.userData.own = true; this.sea.receiveShadow = true; this.scene.add(this.sea);
    this.marker = new THREE.Group(); this.scene.add(this.marker);
  }
  buildRain() {
    const n = 700, a = new Float32Array(n * 6); this.drops = Array.from({ length: n }, () => [Math.random() * 36 - 18, Math.random() * 18, Math.random() * 36 - 18]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: this.paint.fall[0], transparent: true, opacity: 0.6 })); this.rain.frustumCulled = false; this.rain.visible = false; this.rain.userData.own = true; this.scene.add(this.rain);
  }

  dress(look) { this.look = look; const o = this.people[0]; o.root.removeFromParent(); this.people[0] = new Person(0, look); this.scene.add(this.people[0].root); this.lamp.color.set(look.lamp); }
  spent(n) { for (const m of this.plantMesh[n.type] || []) { m.getMatrixAt(n.slot, M4); M4.scale(V.set(0.001, 0.001, 0.001)); m.setMatrixAt(n.slot, M4); m.instanceMatrix.needsUpdate = true; } }
  // The damage of a hit, drifting up from where it landed.
  number(x, y, z, n, color, big) {
    const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = c.height = 96; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '700 64px "Saira Condensed","Arial Narrow",sans-serif'; q.lineWidth = 9; q.strokeStyle = '#0c0f10'; q.fillStyle = color; q.strokeText(n, 48, 50); q.fillText(n, 48, 50);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, fog: false })); m.renderOrder = 12; m.scale.setScalar(big ? 0.75 : 0.5); m.position.set(x + (Math.random() - 0.5) * 0.5, y, z + (Math.random() - 0.5) * 0.5); this.scene.add(m); this.nums.push({ m, t: 0.8 });
  }
  burst(x, y, z, color, n = 8, v = 3) {
    for (let i = 0; i < n && this.bits.length < 140; i++) { const m = part(this.scene, 'ico', [0.028 + (i % 3) * 0.009, 0], color, x, y, z); m.castShadow = false; this.bits.push({ m, vx: (Math.random() - 0.5) * v * 2, vy: Math.random() * v + 1, vz: (Math.random() - 0.5) * v * 2, t: 0.7 }); }
  }
  // Keeps one mesh per live object, dropping those whose object has gone.
  sync(list, key, make, each) {
    for (const o of list) { let e = this.live.get(o); if (!e) { e = { m: make(o), key }; this.live.set(o, e); this.scene.add(e.m); } e.seen = this.frame; each(e.m, o); }
  }
  // Point the crosshair rests on, as a direction from the player's hand.
  aim() {
    const p = this.sim.player, c = this.camera, d = V.set(0, 0, -1).applyQuaternion(c.quaternion).clone(), o = c.position;
    let t = 4.5; for (; t < 75; t += 0.5) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < this.sim.world.height(x, z) || (this.sim.butts && p.x < -13 && p.z > 2 && this.sim.butts.some(b => Math.abs(z - b.z) < 0.26 && Math.abs(x - b.x) < 1.3 && y > 4 && y < 9))) break; if ([...this.sim.actors, ...this.sim.beasts].some(a => a !== p && a.alive && Math.hypot(a.x - x, a.z - z) < 0.6 && y > a.y && y < a.y + 2)) break; }
    const h = new THREE.Vector3(o.x + d.x * t - p.x, o.y + d.y * t - p.y - 1.5, o.z + d.z * t - p.z); return h.normalize();
  }
  lookedAt() {
    const s = this.sim, p = this.sim.player, f = V.set(0, 0, -1).applyQuaternion(this.camera.quaternion).clone(), o = this.camera.position; let best = null, bd = 0.09;
    for (const a of [...this.sim.actors, ...this.sim.beasts]) {
      if (a === p || !a.alive || Math.hypot(a.x - p.x, a.z - p.z) > (s.isNight() && !p.lantern && !a.lantern ? 11 : 24)) continue;
      if (!a.beast && a.crouch && s.world.cover(a.x, a.z) > 0.55 && Math.hypot(a.x - p.x, a.z - p.z) > 5) continue;
      const x = a.x - o.x, y = a.y + (a.beast ? 0.5 : 1.1) - o.y, z = a.z - o.z, L = Math.hypot(x, y, z), ang = Math.acos(Math.min(1, (x * f.x + y * f.y + z * f.z) / L)) - 0.5 / L;
      if (ang < bd) { bd = ang; best = a; }
    }
    return best;
  }

  frameUpdate(dt, mode, focus) {
    if (mode === 'ride' && this.ride) { this.ride.update(dt, this); this.t += dt; this.adapt(dt); this.gl.render(this.ride.scene, this.camera); return; }
    if (mode === 'sound' && this.sound) { this.sound.update(dt, this, this.sound.move || { x: 0, z: 0 }); this.t += dt; this.adapt(dt); this.gl.render(this.sound.scene, this.camera); return; }
    const s = this.sim, t = (this.t += dt), cam = this.camera, p = focus || s.player; this.frame = (this.frame || 0) + 1;
    // Sky and light
    let nf = 0; const mt = s.world.yard ? 300 : s.sun(); let k = 0; while (k < SKY.length - 2 && mt > SKY[k + 1][0]) k++;
    const A = SKY[k], B = SKY[k + 1], u = Math.min(1, Math.max(0, (mt - A[0]) / (B[0] - A[0]))), storm = (this.storm = (this.storm || 0) + ((s.squall > 0 ? 1 : 0) - (this.storm || 0)) * Math.min(1, dt * 1.3)), grey = C(s.world.arena.dust || '#6f8790').multiplyScalar(1 - 0.88 * THREE.MathUtils.smoothstep(mt, 460, 575));
    this.skyU.top.value.copy(A[1]).lerp(B[1], u).lerp(grey, storm * 0.92); this.skyU.low.value.copy(A[2]).lerp(B[2], u).lerp(grey, storm * 0.92); this.skyU.night.value = THREE.MathUtils.smoothstep(mt, 540, 640) * (1 - storm);
    if (this.paint.sky) { const n = 1 - 0.8 * THREE.MathUtils.smoothstep(mt, 480, 580), c = C(this.paint.sky[0]).multiplyScalar(n); this.skyU.low.value.lerp(c, this.paint.sky[1]); this.skyU.top.value.lerp(c, this.paint.sky[1] * 0.12); }
    this.scene.fog.color.copy(this.skyU.low.value).lerp(this.skyU.top.value, 0.25); nf = THREE.MathUtils.smoothstep(mt, 480, 580); this.scene.fog.near = 9; this.scene.fog.far = this.hall ? 150 : (s.world.arena.open ? 290 - nf * 170 : 135 + (1 - s.world.arena.cover) * 70 - nf * 60); this.glow.emissiveIntensity = 0.06 + nf * 0.5; if (this.beam) this.beam.material.opacity = 0.03 + nf * 0.06;
    this.sun.color.copy(A[3]).lerp(B[3], u); this.sun.intensity = (A[4] + (B[4] - A[4]) * u) * (1 - storm * 0.55); this.hemi.intensity = A[5] + (B[5] - A[5]) * u + this.flash * 4 + (this.nightEyes ? nf * 0.55 : 0); this.flash = Math.max(0, this.flash - dt * 4);
    // Under the canopy: little daylight, close fog, and black nights.
    if (mode !== 'menu' && !s.world.yard) {
      const near = s.world.arena.open ? s.world.wood(p.x, p.z) : 1; this.shade = (this.shade ?? near) + (near - (this.shade ?? near)) * Math.min(1, dt * 0.8);
      const c = s.world.arena.open ? this.shade * Math.min(0.6, s.world.arena.cover + 0.1) : s.world.arena.cover * 0.75, q = 1 - c * 0.5; this.sun.intensity *= q * (1 - nf * 0.35); this.hemi.intensity *= (1 - c * 0.42) * (1 - nf * (this.nightEyes ? -0.4 : -0.7));
      this.scene.fog.color.multiplyScalar((1 - c * 0.45) * (1 - nf * 0.45)); this.scene.fog.near = 5; this.scene.fog.far *= 1 - c * 0.42;
      // A storm shuts the world down to a few strides.
      this.scene.fog.near += (0.5 - this.scene.fog.near) * storm; this.scene.fog.far += (19 - this.scene.fog.far) * storm;
      this.scene.fog.color.lerp(C(s.world.arena.dust).multiplyScalar(0.8 - nf * 0.66), storm);
      if (!this.shroud) { this.shroud = new THREE.Mesh(new THREE.SphereGeometry(27, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, transparent: true })); this.shroud.renderOrder = 5; this.shroud.frustumCulled = false; this.scene.add(this.shroud); }
      this.shroud.visible = storm > 0.02; this.shroud.position.copy(this.camera.position); this.shroud.material.opacity = storm * storm;
    }
    if (!s.world.yard) { const pale = s.world.arenaId === 'reef' ? 0.68 : s.world.arenaId === 'salt' ? 0.8 : 1; this.sun.intensity *= 2.3 * pale; this.hemi.intensity *= (3.4 - nf * 0.6) * pale; this.hemi.color.set('#cfe0ea'); this.hemi.groundColor.set('#6a665c'); } // the ground and faces stay readable under a dull sky
    this.skyU.glow.value.copy(this.sun.color).multiplyScalar(1 - storm);
    const day = mt / 560, el = mt < 560 ? Math.sin(Math.min(1, 0.1 + day * 0.85) * Math.PI) * 1.05 + 0.12 : 0.8, az = 0.5 + day * 2.6; const sd = this.skyU.sun.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize();

    this.lamp.intensity += ((p.lantern && p.alive ? 10 : 0) - this.lamp.intensity) * Math.min(1, dt * 8); this.lamp.position.set(p.x + Math.cos(p.yaw) * 0.4, p.y + 1.5, p.z - Math.sin(p.yaw) * 0.4);
    this.grassU.tm.value = t; this.grassU.who.value.set(p.x, p.y, p.z); if (mode !== 'menu') this.plantGrass(p.x, p.z);

    // People, who come up out of their locks when a match opens
    if (mode === 'play') this.rise += dt;
    s.actors.forEach((a, i) => {
      if (!this.people[i]) { this.people[i] = new Person(i + 3); this.scene.add(this.people[i].root); const m = this.badges[0].clone(); this.badges[i] = m; this.scene.add(m); }
      const P = this.people[i], r = P.root; r.visible = !(a === s.player && this.first && a.alive && mode === 'play') && (a.alive || s.time - a.diedAt < 240);
      r.position.set(a.x, a.y - (this.rise < 1.8 ? 2.1 * Math.pow(1 - this.rise / 1.8, 2) : 0), a.z); 
      // Seen from behind, the player's body turns to face the way it runs, and squares up to fight.
      let face = a.yaw, roll = 0;
      if (a === s.player && a.alive) {
        if (a.attack || a.blocking || a.drawing || a.dodge > 0) this.square = 0.5; else this.square = (this.square || 0) - dt;
        const want = this.square > 0 || a.swimming ? a.yaw : a.speed > 0.6 && a.mx !== undefined ? Math.atan2(-a.mx, -a.mz) : this.facing ?? a.yaw;
        this.facing ??= a.yaw; const turn = Math.atan2(Math.sin(want - this.facing), Math.cos(want - this.facing)); this.facing += turn * Math.min(1, dt * (this.square > 0 ? 28 : 20)); face = this.facing; roll = Math.max(-0.09, Math.min(0.09, turn * 0.12)) * Math.min(1, a.speed / 6);
      }
      // Feet follow the lie of the land without popping over every bump.
      if (a.alive && a.ground && !a.swimming && this.rise > 1.8) { P.ry = P.ry === undefined || Math.abs(P.ry - a.y) > 0.6 ? a.y : P.ry + (a.y - P.ry) * (1 - Math.exp(-dt * 22)); r.position.y = P.ry; } else P.ry = undefined;
      if (a.climb) { face = Math.atan2(a.x - a.climb.c.x, a.z - a.climb.c.z); roll = 0; if (a === s.player) this.facing = face; }
      r.rotation.set(0, face, roll, 'YXZ');
      if (r.visible) P.update(a, dt, t);
      const b = this.badges[i]; b.visible = a.alive && a !== s.player && s.allied(a, s.player) && s.player.alive; if (b.visible) { b.position.set(a.x, a.y + 2.35 + Math.sin(t * 3) * 0.06, a.z); b.rotation.y = t * 2; }
    });
    this.sync(s.beasts.filter(b => b.kind !== 'dummy' && b.kind !== 'fish'), 'beast', b => ({ crawler, stalker, bogback })[b.kind](), (m, b) => {
      m.position.set(b.x, b.y, b.z); m.rotation.y = b.yaw; m.userData.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * b.speed * 3 + i * 2) * 0.4 * (b.speed > 0 ? 1 : 0)));
      const sn = s.time - (b.snap ?? -9) < 0.25; if (m.userData.clawR) m.userData.clawR.position.z = sn ? -1 : -0.5; if (m.userData.head) m.userData.head.position.z = sn ? -1.5 : -0.92; if (!b.alive) { m.rotation.z = Math.min(3, (s.time - b.diedAt) * 8); m.position.y += 0.5; }
    });
    this.sync(s.beasts.filter(b => b.kind === 'dummy'), 'dummy', dummy, (m, b) => { m.position.set(b.x, b.y, b.z); m.rotation.x += ((b.alive ? (b.hurtT = (b.hurtT ?? 9) + dt) < 0.2 ? -0.25 : 0 : -1.4) - m.rotation.x) * Math.min(1, dt * 12); });
    this.sync(s.beasts.filter(b => b.kind === 'fish' && b.alive), 'fish', fish, (m, b) => { m.position.set(b.x, b.y, b.z); m.rotation.y = t * 1.5; });
    const nearP = o => Math.hypot(o.x - p.x, o.z - p.z) < 130;
    this.sync(s.world.crates.filter(nearP), 'crate', c => { const m = c.kind === 'drop' ? lying(c) : c.kind === 'rack' ? rack(c.weapon) : crate(c.tier, c.kind); m.position.set(c.x, c.y - 0.05, c.z); m.rotation.y = c.rot; return m; }, (m, c) => { if (c.kind === 'rack') return; if (c.kind === 'drop') { m.visible = !c.open; return; } const l = m.userData.lid; if (c.kind === 'pack') l.visible = !c.open; else l.rotation.x += ((c.open ? 1.9 : 0) - l.rotation.x) * Math.min(1, dt * 7); });
    this.sync(s.arrows, 'arrow', a => (a.toss ? weapon(a.kind) : arrow()), (m, a) => { m.position.set(a.x, a.y, a.z); m.lookAt(a.x - a.vx, a.y - a.vy, a.z - a.vz); });
    this.sync(s.loose, 'arrow', arrow, (m, a) => { m.position.set(a.x, a.y, a.z); m.lookAt(a.x - a.vx, a.y - a.vy, a.z - a.vz); });
    this.sync(s.snares, 'snare', snare, (m, a) => m.position.set(a.x, a.y, a.z));
    this.sync(s.tents, 'tent', tent, (m, a) => { m.position.set(a.x, a.y, a.z); m.rotation.y = a.yaw; });
    this.sync(s.fires, 'fire', fire, (m, a) => { const k = Math.min(1.25, 0.35 + (a.until - s.time) / 45); m.position.set(a.x, a.y, a.z); m.userData.flame.scale.set(k * (1 + Math.sin(t * 13) * 0.12), k * (1 + Math.sin(t * 17) * 0.2), k); m.userData.glow.intensity = 14 * Math.min(1, k); });
    this.sync(s.gifts, 'gift', chute, (m, g) => { const h = Math.max(0, g.land - s.time); m.position.set(g.x + Math.sin(h) * h * 0.6, g.y + h * 5, g.z + h * 1.4); m.rotation.set(Math.sin(t * 1.3) * 0.07, t * 0.15, Math.sin(t * 1.7) * 0.1); });
    this.sync(s.world.crates.filter(c => c.air && !c.open).map(c => (c.sm ||= { c })), 'smoke', smoke, (m, o) => { m.position.set(o.c.x, o.c.y + 0.5, o.c.z); m.userData.tick(t); });
    // The edge of a danger zone: a low red curtain that follows the ground.
    this.sync(s.havoc && !s.havoc.sweep ? [s.havoc] : [], 'havoc', o => {
      const n = 96, p = [], c = [], ix = [], R = o.r + 2; for (let k = 0; k <= n; k++) { const a = (k / n) * 6.2832, x = o.x + Math.sin(a) * R, z = o.z + Math.cos(a) * R, y = s.world.height(x, z); p.push(x, y - 0.2, z, x, y + 2.6, z); c.push(0.85, 0.13, 0.08, 0.9, 0.85, 0.13, 0.08, 0); if (k < n) ix.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(ix);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; return m;
    }, m => { m.material.opacity = 0.75 + Math.sin(s.time * 9) * 0.25; });
    this.sync(s.strikes, 'strike', () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.RingGeometry(3.3, 3.6, 28), new THREE.MeshBasicMaterial({ color: '#c9b98a', transparent: true, depthTest: false })); m.rotation.x = -1.57; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 70, 5), new THREE.MeshBasicMaterial({ color: '#fffbd8' })); b.position.y = 35; g.add(m, b); g.userData = { m, b }; return g; }, (m, o) => { m.position.set(o.x, o.y + 0.5, o.z); m.userData.m.material.opacity = 0.35 + 0.5 * Math.abs(Math.sin(t * 14)); m.userData.b.visible = !!o.done; });
    // Health bars over anything the player has struck lately.
    const foes = [...s.actors, ...s.beasts].filter(o => o.alive && o !== s.player && s.time - (o.struck ?? -9) < 4 && o.kind !== 'fish');
    for (const [o, b] of this.bars) if (!foes.includes(o)) { this.scene.remove(b); this.bars.delete(o); }
    for (const o of foes) {
      let b = this.bars.get(o); if (!b) { b = new THREE.Group(); for (const [c, w, z] of [['#0d0f11', 1.06, 0], ['#e2e3de', 1, 0.004], ['#b5382c', 1, 0.008]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, z ? 0.055 : 0.1), new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, fog: false })); m.position.z = z; m.renderOrder = 9 + z * 100; b.add(m); } b.lag = 1; this.bars.set(o, b); this.scene.add(b); }
      const f = Math.max(0, o.hp / (o.beast ? (o.max || { crawler: 48, stalker: 34, bogback: 110 }[o.kind]) : 100)); b.lag += (f - b.lag) * Math.min(1, dt * 3); if (b.lag < f) b.lag = f; [b.lag, f].forEach((v, i) => { b.children[i + 1].scale.x = Math.max(0.001, v); b.children[i + 1].position.x = (v - 1) / 2; }); b.position.set(o.x, o.y + (o.beast ? 1.75 : 2.3), o.z); b.quaternion.copy(cam.quaternion); b.scale.setScalar(Math.max(0.3, Math.min(1, b.position.distanceTo(cam.position) / 4.5)));
    }
    // A glint over the weapon warns that a rival is winding up a heavy blow.
    this.glints ||= new Map();
    for (const a of s.actors) {
      const c = a !== s.player && a.alive && a.attack && !a.attack.hit ? a.attack.charge || 0 : 0; let g = this.glints.get(a);
      if (!c) { if (g) g.visible = false; continue; }
      if (!g) { g = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: '#ff8a3a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.glints.set(a, g); this.scene.add(g); }
      g.visible = true; g.position.set(a.x + Math.cos(a.yaw) * 0.4, a.y + 2.15, a.z - Math.sin(a.yaw) * 0.4); g.scale.set(0.6 + c * 0.6, 0.8 + c * 1.6, 0.6 + c * 0.6); g.scale.multiplyScalar(Math.max(0.25, Math.min(1, g.position.distanceTo(cam.position) / 5))); g.rotation.y = t * 9;
    }
    const A0 = s.player.attack; if (A0 && !['bow', 'darts', 'spear', 'fists'].includes(like(s.player.weapon)) && mode === 'play') { const k = A0.t / A0.dur; if (k > 0.3 && k < 0.75) { const j = (k - 0.3) / 0.45; this.slash.position.set(s.player.x, s.player.y + 1.25, s.player.z); A0.combo === 2 ? this.slash.rotation.set(-0.15, s.player.yaw + 1.35, 0.9 - j * 1.7) : this.slash.rotation.set(-1.25, s.player.yaw + 0.35 + (A0.combo === 1 ? 0.5 - j : j - 0.5) * 1.6, A0.combo === 1 ? -0.3 : 0.3); this.slash.scale.setScalar(like(s.player.weapon) === 'glaive' ? 1.45 : 1); this.slash.material.opacity = Math.sin(j * Math.PI) * (this.first ? 0.18 : 0.3 + (A0.charge || 0) * 0.35); this.slash.material.color.set(A0.charge > 0.85 ? '#ffb27a' : '#f4fffb'); } else this.slash.material.opacity = 0; } else this.slash.material.opacity = 0;
    const mp = this.motes.geometry.attributes.position; for (let i = 0; i < 120; i++) { const w = (v, c) => ((((v - c) % 40) + 40) % 40) - 20 + c; const j = i * 3; mp.setXYZ(i, w(this.motePos[j] + Math.sin(t * 0.3 + i) * 2, p.x), p.y + 0.4 + (this.motePos[j + 1] % 5) + Math.sin(t * 0.7 + i) * 0.4, w(this.motePos[j + 2] + Math.cos(t * 0.25 + i) * 2, p.z)); } mp.needsUpdate = true; this.motes.material.opacity = 0.12 + nf * 0.25; this.motes.visible = mode !== 'menu';
    if (this.craft) for (const f of this.craft.userData.fans) f.rotation.z += dt * 0.8;
    if (s.butts) for (const b of s.butts) if (b.mesh) b.mesh.position.x = b.x;
    if (this.lampost && s.watcher) { const u = this.lampost.userData, on = !!s.creep, hot = s.watcher.lit > 0; u.h.rotation.y = s.watcher.yaw; u.e.material.emissive.set(hot ? '#ff3a1a' : '#ffe2a0'); u.f.material.color.set(hot ? '#ff4a2a' : '#ffe2a0'); u.f.material.opacity = hot ? 0.3 : on ? 0.26 : 0.08; this.goalMark.rotation.y = t * 1.5; this.goalMark.material.emissiveIntensity = on ? 2.6 + Math.sin(t * 6) : 0.8; }
    if (s.world.yard) { this.hemi.groundColor.set('#5d6a70'); this.sun.intensity *= 2.1; this.hemi.intensity *= 0.34; for (const l of this.tags) l.visible = mode !== 'menu'; }
    for (const [o, e] of this.live) if (e.seen !== this.frame) { this.scene.remove(e.m); this.live.delete(o); }
    this.nums = this.nums.filter(o => { o.t -= dt; o.m.position.y += dt * 1.1; o.m.material.opacity = Math.min(1, o.t * 3); if (o.t <= 0) { this.scene.remove(o.m); o.m.material.map.dispose(); o.m.material.dispose(); } return o.t > 0; });
    this.bits = this.bits.filter(b => { b.t -= dt; b.vy -= 12 * dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; b.m.visible = b.m.position.distanceTo(this.camera.position) > 1.6; if (b.t < 0) this.scene.remove(b.m); return b.t > 0; });

    // Camera
    const zoom = mode === 'play' && s.player.drawing ? 54 : mode === 'play' && s.player.attack?.charge > 0.2 && !s.player.attack.hit ? 62 : p.speed > 6 && mode === 'play' ? 76 : 68; if (Math.abs(cam.fov - zoom) > 0.1) { cam.fov += (zoom - cam.fov) * Math.min(1, dt * 8); cam.updateProjectionMatrix(); }
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    if (mode === 'menu') { const a = Math.sin(t * 0.06); cam.position.set(9 + a * 2.5, 5.7, 17.5); cam.lookAt(-1, 11.4, -6); if (innerWidth > 760) cam.rotateY(0.3); }
    else if (mode === 'play' && this.first) cam.position.set(p.x, p.y + (p.crouch ? 1.12 : 1.64) + Math.sin(t * p.speed * 2.2) * 0.025 * Math.min(1, p.speed / 4), p.z);
    else {
      if (mode !== 'play') { this.yaw += dt * 0.12; cam.rotation.set(-0.3, this.yaw, 0, 'YXZ'); }
      this.fx ??= p.x; const f = V.set(0, 0, -1).applyQuaternion(cam.quaternion), K = p.climb?.c, kd = K ? Math.hypot(p.x - K.x, p.z - K.z) || 1 : 1; this.off = (this.off || 0) + ((K ? 0.75 : 0) - (this.off || 0)) * Math.min(1, dt * 10); if (K) this.offN = [(p.x - K.x) / kd, (p.z - K.z) / kd]; const side = mode === 'play' ? 0.62 * (1 - this.off / 0.75) : 0; if (!this.eye || Math.hypot(this.eye.x - p.x, this.eye.z - p.z) > 6 || Math.abs(this.eye.y - p.y) > 5) this.eye = { x: p.x, y: p.y + 1.72, z: p.z };
      // The camera trails a little behind, so starts, stops and jumps can be felt.
      const E = this.eye, ek = 1 - Math.exp(-dt * 60); E.x += (p.x - E.x) * ek; E.z += (p.z - E.z) * ek; E.y += (p.y + (p.crouch ? 1.3 : 1.72) - E.y) * (1 - Math.exp(-dt * 9)); const cy = E.y;
      // On a rock face the view swings out from the wall, so the climber never fills it.
      const [ox, oz] = this.offN || [0, 0], px = E.x + Math.cos(this.yaw) * side + ox * this.off, pz = E.z - Math.sin(this.yaw) * side + oz * this.off; let d = mode === 'play' ? (s.player.drawing ? 2.5 : 5.7) : 6.5;
      for (let q = 0.4; q < d; q += 0.3) if (cy - f.y * q < s.world.height(px - f.x * q, pz - f.z * q) + 0.25 || s.world.near(px - f.x * q, pz - f.z * q).some(c => c.r > 0.65 && c.top > cy - f.y * q - 0.3 && Math.hypot(c.x - px + f.x * q, c.z - pz + f.z * q) < c.r + 0.2)) { d = Math.max(0.6, q - 0.3); break; }
      this.cd = Math.min(d, (this.cd ?? d) + dt * 5); if (d < this.cd) this.cd = d;
      cam.position.set(px - f.x * this.cd, Math.max(cy - f.y * this.cd, s.sea + 0.25, s.world.height(px - f.x * this.cd, pz - f.z * this.cd) + 0.25), pz - f.z * this.cd);
    }
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2.5); cam.position.x += (Math.random() - 0.5) * this.shake * 0.25; cam.position.y += (Math.random() - 0.5) * this.shake * 0.25; }

    // First-person hands
    this.vm.visible = mode === 'play' && this.first && s.player.alive && !s.player.swimming; if (this.vm.visible) this.pose(s.player, t);
    const cx = mode === 'menu' ? 0 : p.x, cz = mode === 'menu' ? 0 : p.z, gy = mode === 'menu' ? 4 : p.y;
    this.sun.target.position.set(cx, gy, cz); this.sun.position.set(cx, gy, cz).addScaledVector(sd, 110); this.sky.position.copy(cam.position);

    // Sea
    this.sea.position.y = s.sea; const g = this.sea.geometry.attributes.position; for (let i = 0; i < g.count; i++) { const x = g.getX(i), z = g.getZ(i); g.setY(i, Math.sin(x * 0.16 + t * 1.1) * 0.16 + Math.sin(z * 0.21 - t * 0.9 + x * 0.05) * 0.16); } g.needsUpdate = true;
    this.landU.sea.value = s.sea; this.landU.tm.value = t; const nt = s.nextTide(); this.landU.mark.value = mode !== 'menu' && nt && (this.markAlways || s.time > nt[0] - 30) && nt[2] < 36 && !s.world.yard ? nt[2] : -9;
    this.flags.forEach((f, i) => (f.rotation.y = Math.sin(t * 1.7 + i) * 0.22));
    this.rain.visible = storm > 0.1; if (this.rain.visible) { const a = this.rain.geometry.attributes.position; this.drops.forEach((d, i) => { d[1] -= dt * this.paint.fall[1]; if (this.paint.fall[1] < 9) d[0] += Math.sin(t + i) * dt * 2; if (d[1] < -4) d[1] += 20; a.setXYZ(i * 2, d[0], d[1], d[2]); a.setXYZ(i * 2 + 1, d[0] + 0.08, d[1] + this.paint.fall[2], d[2]); }); a.needsUpdate = true; this.rain.position.copy(cam.position); }
    this.adapt(dt); this.gl.render(this.scene, cam); // resizing wipes the picture, so it has to come first
  }
  pose(a, t) {
    if (this.handId !== a.weapon) { this.hand?.removeFromParent(); this.hand2?.removeFromParent(); this.hand2 = a.weapon === 'twins' ? weapon('twins') : null; if (this.hand2) this.vmL.add(this.hand2); this.handId = a.weapon; this.hand = a.weapon === 'fists' ? null : weapon(a.weapon); if (this.hand) (a.weapon === 'bow' ? this.vmL : this.vmR).add(this.hand); }
    if (this.boot) this.boot.visible = false; const R = this.vmR, L = this.vmL, bob = Math.sin(t * a.speed * 2.2) * 0.012 * Math.min(1, a.speed / 4), k = a.attack ? a.attack.t / a.attack.dur : -1; R.rotation.set(0, 0, 0); L.rotation.set(0, 0, 0);
    if (a.weapon === 'bow') { L.position.set(-0.3 - (1 - a.draw) * 0.1, -0.2 + bob, -0.95); L.rotation.set(0, -0.16, 0.3); R.position.set(-0.08 + (1 - a.draw) * 0.3, -0.24 - (a.drawing ? 0 : 0.12), -0.5 + a.draw * 0.12); poseBow(this.hand, a); return; }
    R.position.set(0.34, -0.34 + bob, -0.62); L.position.set(-0.36, -0.42 - bob, -0.6); R.rotation.set(like(a.weapon) === 'spear' || like(a.weapon) === 'glaive' ? 0.08 : a.weapon === 'darts' ? 0.3 + a.draw * 0.5 : 0.75, 0.15, 0); if (a.weapon === 'twins') L.rotation.set(0.75, -0.15, 0); if (a.weapon === 'darts') R.position.z += a.draw * 0.15;
    if (a.blocking) { R.position.set(0.12, -0.18, -0.55); R.rotation.set(0.5, 1, 0.4); L.position.set(-0.18, -0.26, -0.55); }
    if (k >= 0) {
      const c0 = a.attack.charge && !a.attack.hit ? a.attack.charge : 0; R.rotation.x += c0 * 0.35; R.position.y += c0 * 0.08; const w = k < 0.32 ? k / 0.32 : 1 - (k - 0.32) / 0.68, hit = k > 0.32 ? Math.sin(Math.min(1, (k - 0.32) / 0.4) * Math.PI) : 0;
      if (a.attack.kick) { R.position.y -= 0.12; L.position.y -= 0.12; if (!this.boot) { const g = (this.boot = new THREE.Group()); part(g, 'cut', [0.19, 0.7, 0.2, 0.012], '#3c3a30', 0, 0, 0.42).rotation.x = Math.PI / 2; part(g, 'cut', [0.2, 0.2, 0.21, 0.012], '#1c1815', 0, 0, 0).rotation.x = Math.PI / 2; part(g, 'cut', [0.2, 0.32, 0.11, 0.012], '#1c1815', 0, 0.06, -0.12); } if (this.boot.parent !== this.vm) this.vm.add(this.boot); this.boot.visible = true; this.boot.position.set(0.12, -0.75 + hit * 0.42, -0.35 - hit * 0.75); }
      else if (a.weapon === 'fists') { const H = a.attack.combo === 0 ? L : R, side = H === L ? 1 : -1, up = a.attack.combo === 2; H.position.z += k < 0.32 ? w * 0.18 : -hit * (up ? 0.35 : 0.6); H.position.x += hit * 0.24 * side; H.position.y += k < 0.32 && up ? -w * 0.25 : hit * (up ? 0.42 : 0.18); }
      else if (like(a.weapon) === 'spear' || a.weapon === 'darts') { R.position.z += (k < 0.32 ? w * 0.22 : -hit * 0.55); R.position.x -= hit * 0.18; R.position.y += hit * 0.12; }
      else { const D = a.attack.combo === 1 ? -1 : a.attack.combo === 2 ? 0.15 : 1; if (D < 0) R.position.x -= 0.3 * (k < 0.32 ? w : 1 - hit); R.rotation.x += k < 0.32 ? w * 0.9 : -hit * (D === 0.15 ? 1.6 : 1.1) + w * 0.3; R.rotation.y += hit * 1.2 * D; R.position.x -= hit * 0.3 * D; R.position.y += k < 0.32 ? w * 0.18 : 0; R.position.z -= hit * 0.2; if (a.weapon === 'twins') { L.rotation.x -= hit; L.position.x += hit * 0.25; L.position.z -= hit * 0.2; } }
    }
  }
  // Step quality down if the machine can't keep up.
  adapt(dt) {
    this.slow = this.slow * 0.97 + dt * 0.03; this.wait = (this.wait || 0) + dt;
    if (this.wait > 4 && this.slow > 0.03 && document.visibilityState === 'visible') { this.wait = 0; if (this.ratio > 0.8) { this.ratio = Math.max(0.8, this.ratio * 0.75); this.gl.setPixelRatio(this.ratio); this.resize(); } else if ((this.grassR ?? 34) > 20) { this.grassR = 20; this.grassAt = null; } else if (this.sun.castShadow) this.sun.castShadow = false; }
  }
}
