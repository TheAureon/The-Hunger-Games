// People, weapons and props, built from primitives.
import { WEAPONS } from './data.js';
import { MOVES, JOINTS } from './moves.js';
import * as THREE from 'three';

const mats = new Map();
export const mat = (c, o = {}) => {
  const k = c + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: c === '#d0d7d9' ? 0.5 : 0.9, ...o }));
  return mats.get(k);
};
// The same colour as flat paint, without the grain that rock, cloth and bark have.
const paints = new Map(), painted = m => { if (!paints.has(m)) { const q = m.clone(); q.defines = { ...q.defines, PLAIN_PAINT: '0.' }; paints.set(m, q); } return paints.get(m); };
const geo = new Map();
const g = (k, f) => { if (!geo.has(k)) geo.set(k, f()); return geo.get(k); };
// A block with its upright corners cut off and its top narrower or wider than its base: the shape everyone here is built from.
function Cut(w, h, d, c = 0.03, taper = 1) {
  const x = w / 2, z = d / 2, ring = [[x - c, z], [x, z - c], [x, -z + c], [x - c, -z], [-x + c, -z], [-x, -z + c], [-x, z - c], [-x + c, z]], v = [], e = Math.min(c, h / 3) * 0.7;
  const L = [[-h / 2, 1 - e / x, 1], [-h / 2 + e, 1, 1], [h / 2 - e, 1, taper], [h / 2, 1 - e / x, taper]].map(([y, k, t]) => ring.map(([a, b]) => [a * k * t, y, b * k]));
  const tri = (a, b, q) => v.push(...a, ...b, ...q); for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) { const n = (i + 1) % 8; tri(L[j][i], L[j][n], L[j + 1][i]); tri(L[j][n], L[j + 1][n], L[j + 1][i]); }
  for (let i = 1; i < 7; i++) { tri(L[3][0], L[3][i], L[3][i + 1]); tri(L[0][0], L[0][i + 1], L[0][i]); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); o.computeVertexNormals();
  // Wind every face outwards.
  const q = o.attributes.position, n = o.attributes.normal; let out = 0; for (let i = 0; i < 48; i++) out += q.getX(i) * n.getX(i) + q.getZ(i) * n.getZ(i); if (out < 0) { for (let i = 0; i < v.length; i += 9) for (let k = 0; k < 3; k++) [v[i + k], v[i + 3 + k]] = [v[i + 3 + k], v[i + k]]; o.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); o.computeVertexNormals(); }
  return o;
}
export function part(parent, kind, args, color, x = 0, y = 0, z = 0, opts) {
  const G = { box: THREE.BoxGeometry, cyl: THREE.CylinderGeometry, cone: THREE.ConeGeometry, ico: THREE.IcosahedronGeometry, torus: THREE.TorusGeometry, cut: Cut }[kind];
  const m = new THREE.Mesh(g(kind + args, () => new G(...args)), mat(color, opts));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m);
  return m;
}

const like = w => WEAPONS[w]?.like || w; // some weapons share another's swing
const WOOD = '#4b382b', IRON = '#858c8c', ROPE = '#8a7a5c';
// Weapons point along -Z from the hand.
export function weapon(id) {
  const w = new THREE.Group();
  if (id === 'knife') { part(w, 'box', [0.045, 0.06, 0.16], WOOD); part(w, 'cone', [0.045, 0.32, 4], IRON, 0, 0, -0.23).rotation.x = -Math.PI / 2; }
  if (id === 'hatchet') { part(w, 'box', [0.045, 0.05, 0.72], WOOD, 0, 0, -0.2); part(w, 'box', [0.035, 0.26, 0.15], IRON, 0, 0.1, -0.5); part(w, 'box', [0.02, 0.32, 0.05], '#a8afae', 0, 0.12, -0.59); }
  if (id === 'spear') { part(w, 'cyl', [0.025, 0.025, 2.1, 5], ROPE, 0, 0, -0.35).rotation.x = Math.PI / 2; part(w, 'cone', [0.065, 0.36, 4], IRON, 0, 0, -1.55).rotation.x = -Math.PI / 2; part(w, 'cyl', [0.045, 0.045, 0.12, 6], '#7a2a22', 0, 0, -1.32).rotation.x = Math.PI / 2; }
  if (id === 'cutlass') { part(w, 'cyl', [0.018, 0.02, 0.2, 8], '#2a211c', 0, 0, 0.02).rotation.x = 1.57; part(w, 'ico', [0.032, 1], '#6b6350', 0, 0, 0.14); part(w, 'box', [0.03, 0.24, 0.035], '#6b6350', 0, 0, -0.1); part(w, 'box', [0.016, 0.066, 0.78], IRON, 0, 0, -0.5); part(w, 'box', [0.021, 0.016, 0.66], '#5f6666', 0, 0, -0.45); const t = part(w, 'cone', [0.046, 0.15, 4], IRON, 0, 0, -0.96); t.rotation.set(-1.57, 0.785, 0); t.scale.x = 0.7; }
  if (id === 'twins') { part(w, 'cyl', [0.017, 0.019, 0.17, 8], '#2a211c', 0, 0, 0.01).rotation.x = 1.57; part(w, 'box', [0.028, 0.14, 0.03], '#4c5152', 0, 0, -0.09); part(w, 'box', [0.014, 0.055, 0.42], IRON, 0, 0, -0.31); const t = part(w, 'box', [0.014, 0.045, 0.17], '#a8afae', 0, 0.022, -0.57); t.rotation.x = 0.28; }
  if (id === 'maul') { part(w, 'cyl', [0.026, 0.032, 1.2, 8], WOOD, 0, 0, -0.35).rotation.x = Math.PI / 2; part(w, 'box', [0.16, 0.4, 0.18], '#4f5657', 0, 0, -0.92); for (const y of [0.22, -0.22]) part(w, 'box', [0.19, 0.06, 0.21], IRON, 0, y, -0.92); part(w, 'cyl', [0.036, 0.036, 0.16, 8], '#2a211c', 0, 0, 0.1).rotation.x = Math.PI / 2; }
  if (id === 'glaive') { part(w, 'cyl', [0.028, 0.028, 1.9, 5], WOOD, 0, 0, -0.35).rotation.x = Math.PI / 2; part(w, 'box', [0.03, 0.2, 0.75], IRON, 0, 0.03, -1.6); part(w, 'box', [0.02, 0.08, 0.7], '#a8afae', 0, 0.16, -1.62); part(w, 'cyl', [0.05, 0.05, 0.14, 6], '#4c6a66', 0, 0, -1.2).rotation.x = Math.PI / 2; }
  if (id === 'trident') { part(w, 'cyl', [0.027, 0.027, 1.9, 5], '#3f5a58', 0, 0, -0.3).rotation.x = Math.PI / 2; part(w, 'box', [0.3, 0.035, 0.05], IRON, 0, 0, -1.26); for (const x of [-0.14, 0, 0.14]) part(w, 'cone', [0.032, x ? 0.36 : 0.48, 4], IRON, x, 0, x ? -1.45 : -1.5).rotation.x = -Math.PI / 2; for (const x of [-0.05, 0.05]) part(w, 'ico', [0.045, 0], '#7d6a40', x, 0, -1.18); }
  if (id === 'mace') { part(w, 'cyl', [0.024, 0.028, 0.72, 8], WOOD, 0, 0, -0.18).rotation.x = Math.PI / 2; part(w, 'ico', [0.105, 1], '#5d6465', 0, 0, -0.62, { metalness: 0.5, roughness: 0.5 }); for (let i = 0; i < 6; i++) { const q = part(w, 'box', [0.02, 0.085, 0.2], IRON, Math.sin(i * 1.047) * 0.11, Math.cos(i * 1.047) * 0.11, -0.62); q.rotation.z = -i * 1.047; } part(w, 'cone', [0.03, 0.12, 6], IRON, 0, 0, -0.77).rotation.x = -Math.PI / 2; }
  if (id === 'axe') { part(w, 'cyl', [0.03, 0.036, 1.25, 5], WOOD, 0, 0, -0.35).rotation.x = Math.PI / 2; part(w, 'box', [0.045, 0.34, 0.2], '#6d7f86', 0, 0.16, -0.86); part(w, 'box', [0.025, 0.12, 0.5], '#a8afae', 0, 0.36, -0.88); part(w, 'box', [0.06, 0.14, 0.16], '#7a2a22', 0, -0.07, -0.86); }
  if (id === 'darts') { for (const x of [-0.05, 0, 0.05]) { part(w, 'cone', [0.022, 0.34, 4], '#56425f', x, 0, -0.18).rotation.x = -Math.PI / 2; part(w, 'ico', [0.035, 0], '#3a2a2a', x, 0, 0.02); } }
  if (id === 'bow') {
    for (const s of [1, -1]) { const a = part(w, 'cyl', [0.018, 0.03, 0.62, 5], WOOD, 0, s * 0.28, 0.05); a.rotation.x = s * 0.32; }
    const str = part(w, 'cyl', [0.006, 0.006, 1.14, 3], '#f3ead6', 0, 0, 0.15); w.userData.string = str;
    const ar = arrow(); ar.position.z = -0.25; w.add(ar); w.userData.arrow = ar;
  }
  return w;
}
export function arrow() {
  const a = new THREE.Group();
  part(a, 'cyl', [0.012, 0.012, 0.75, 4], ROPE).rotation.x = Math.PI / 2;
  part(a, 'cone', [0.03, 0.1, 4], IRON, 0, 0, -0.42).rotation.x = -Math.PI / 2;
  part(a, 'box', [0.07, 0.005, 0.12], '#7a2a22', 0, 0, 0.32);
  return a;
}

const SKIN = ['#8d5a3c', '#c98f66', '#e2b48c', '#5e3b29', '#b57a52'], HAIR = ['#2b2020', '#6b3a22', '#c9a25a', '#d9d2c4', '#8a2f22'];
export const COATS = ['#e2553d', '#2f7f86', '#7d6a40', '#7c5aa6', '#4d8f5b', '#c96f9b', '#3f5fa8', '#e8dcc0', '#8b3b3b', '#5fb0a5', '#b8622b', '#51466e', '#a3b04a', '#d47f5e', '#2e4a5b', '#c0b0d8'];

// A block with cut corners that can taper: [top width, top depth, bottom width, bottom depth, height, corner cut].
export function block(parent, a, color, x = 0, y = 0, z = 0, opts) {
  const G = g('block' + a, () => {
    const [tw, td, bw, bd, h, c] = a, ring = (w, d, v) => { const X = w / 2, Z = d / 2; return [[X, v, Z - c], [X - c, v, Z], [c - X, v, Z], [-X, v, Z - c], [-X, v, c - Z], [c - X, v, -Z], [X - c, v, -Z], [X, v, c - Z]]; }, T = ring(tw, td, h / 2), B = ring(bw, bd, -h / 2), p = [];
    for (let k = 0; k < 8; k++) { const n = (k + 1) % 8; p.push(...T[k], ...T[n], ...B[k], ...B[k], ...T[n], ...B[n]); if (k > 0 && k < 7) p.push(...T[0], ...T[n], ...T[k], ...B[0], ...B[k], ...B[n]); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(p.filter((_, k) => k % 3 < 2), 2)); q.computeVertexNormals(); return q;
  });
  const m = new THREE.Mesh(G, mat(color, opts)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const slab = block;
// Where each joint turns, and where our part's own origin sits from there: the animations were made for a body with
// shoulders that turn at the chest's edge and hips that turn at the outside.
const PIVOT = { body: [0, 1.15, 0, 0, -0.25, 0, 0.4], head: [0, 0.6, 0, 0, 0.24, 0, 0.35], armR: [0.375, 0.45, 0, 0.135, 0.08, 0, 0.35], armL: [-0.375, 0.45, 0, -0.135, 0.08, 0, 0.35], legR: [0.344, -0.06, 0, -0.162, 0, 0, 0.4], legL: [-0.344, -0.06, 0, 0.162, 0, 0, 0.4] };
const Qa = new THREE.Quaternion(), Qb = new THREE.Quaternion(), Qt = new THREE.Quaternion(), Va = new THREE.Vector3(), Vb = new THREE.Vector3();
export class Person {
  constructor(i, look = null) {
    const drab = (c, k) => '#' + new THREE.Color(c).lerp(new THREE.Color('#15191a'), k).offsetHSL(0, -0.04, 0.02).getHexString();
    const skin = SKIN[(i * 3) % 5], bright = drab(look?.scarf || COATS[i % 16], 0.12), coat = drab(look?.coat || COATS[i % 16], look ? 0.12 : 0.36), dark = drab(look?.coat || COATS[i % 16], 0.8), hair = drab(HAIR[(i * 2 + 1) % 5], 0.45), trouser = ['#3c3a30', '#2c3a42', '#4a3b2c', '#33383a'][i % 4], strap = '#2a241e', boot = '#1c1815';
    const r = (this.root = new THREE.Group()), b = (this.body = new THREE.Group()), set = (m, x, y, z) => (m.scale.set(x, y, z), m);
    r.add(b); b.position.y = 0.9;
    // Squared off: sides run nearly straight and corners are only just clipped.
    const block = (o, [w1, d1, w0, d0, y, c], ...rest) => { const k = 0.72, w = (w1 + w0) / 2, d = (d1 + d0) / 2, f = (v, m) => +(v + (m - v) * k).toFixed(4); return slab(o, [f(w1, w), f(d1, d), f(w0, w), f(d0, d), y, Math.min(c, 0.012)], ...rest); };
    // Conquest's fighters are cut from slabs: a straight-sided coat with a belt, pouches and a strap across the chest, and a hewn head.
    block(b, [0.52, 0.28, 0.52, 0.28, 0.7, 0.01], coat, 0, 0.25, 0);
    block(b, [0.532, 0.292, 0.532, 0.292, 0.07, 0.01], strap, 0, 0.165, 0); block(b, [0.1, 0.02, 0.1, 0.02, 0.4, 0.004], dark, 0, 0.4, -0.136); block(b, [0.055, 0.02, 0.055, 0.02, 0.52, 0.004], strap, 0.02, 0.39, -0.143).rotation.z = 0.72;
    for (const x of [-0.14, 0.14]) block(b, [0.11, 0.06, 0.11, 0.06, 0.12, 0.012], strap, x, 0.08, -0.15);
    this.packs = [[0.26, 0.26, 0.11], [0.33, 0.38, 0.15], [0.4, 0.5, 0.19]].map(([w, h, d], k) => { const q = new THREE.Group(); b.add(q); block(q, [w * 0.85, d, w, d, h, 0.025], '#2a2b26', 0, 0.38, 0.13 + d / 2); block(q, [w * 0.7, 0.05, w * 0.7, 0.05, h * 0.35, 0.01], '#34342d', 0, 0.3, 0.14 + d); if (k) block(q, [w + 0.06, 0.1, w + 0.06, 0.1, 0.1, 0.025], '#3d3c33', 0, 0.42 + h / 2, 0.2); q.visible = false; return q; });
    this.wool = new THREE.Group(); b.add(this.wool); block(this.wool, [0.56, 0.325, 0.56, 0.325, 0.8, 0.01], '#45423a', 0, 0.21, 0); block(this.wool, [0.34, 0.3, 0.42, 0.34, 0.1, 0.05], '#8a8577', 0, 0.62, 0); this.wool.visible = false;
    this.vest = block(b, [0.545, 0.32, 0.545, 0.32, 0.4, 0.01], '#4d5657', 0, 0.4, 0, { metalness: 0.45, roughness: 0.55 }); this.vest.visible = false;
    this.gore = [[-0.1, 0.44, 0.13], [0.11, 0.3, 0.1], [0.06, 0.53, 0.08]].map(([x, y, q]) => { const m = block(b, [q * 0.7, 0.012, q, 0.012, q * 1.3, 0.004], '#3d0f0c', x, y, -0.15, { roughness: 0.35 }); m.visible = false; return m; });
    // The head narrows to a hard jaw, with a ledge of brow over slit eyes and a stripe of the fighter's own colour.
    const h = (this.head = new THREE.Group()); h.position.y = 0.79; b.add(h);
    block(h, [0.13, 0.13, 0.15, 0.15, 0.12, 0.03], skin, 0, -0.14, 0.01); block(h, [0.27, 0.27, 0.28, 0.28, 0.16, 0.055], skin, 0, 0.07, 0); block(h, [0.28, 0.28, 0.17, 0.21, 0.12, 0.05], skin, 0, -0.07, -0.008);
    block(h, [0.23, 0.03, 0.21, 0.02, 0.03, 0.006], hair, 0, 0.082, -0.142); block(h, [0.03, 0.02, 0.045, 0.045, 0.07, 0.008], skin, 0, 0.015, -0.148); block(h, [0.08, 0.01, 0.07, 0.01, 0.012, 0.002], '#4a2620', 0, -0.075, -0.121);
    for (const k of [-1, 1]) { block(h, [0.058, 0.012, 0.05, 0.012, 0.026, 0.003], '#d6d2c6', k * 0.062, 0.047, -0.138); block(h, [0.024, 0.012, 0.024, 0.012, 0.026, 0.003], '#0c0a09', k * 0.056, 0.047, -0.1425); } block(h, [0.07, 0.01, 0.05, 0.01, 0.022, 0.003], bright, 0.085, 0.005, -0.1385).rotation.z = 0.25;
    if (i % 3 === 2) { block(h, [0.22, 0.24, 0.33, 0.33, 0.13, 0.06], coat, 0, 0.17, 0.02); block(h, [0.33, 0.1, 0.3, 0.12, 0.3, 0.04], coat, 0, -0.03, 0.13); for (const k of [-1, 1]) block(h, [0.05, 0.25, 0.05, 0.2, 0.28, 0.015], coat, k * 0.15, -0.02, 0.03); }
    else { block(h, [0.24, 0.23, 0.3, 0.3, 0.08, 0.055], hair, 0, 0.175, 0.005); block(h, [0.3, 0.09, 0.24, 0.08, i % 3 ? 0.16 : 0.24, 0.03], hair, 0, i % 3 ? 0.07 : 0.03, 0.115); block(h, [0.13, 0.06, 0.1, 0.03, 0.06, 0.01], hair, -0.05, 0.145, -0.135).rotation.z = 0.18; if (i % 3 === 0) block(h, [0.09, 0.09, 0.06, 0.06, 0.17, 0.02], hair, 0, -0.05, 0.18); }
    block(b, [0.24, 0.25, 0.36, 0.31, 0.1, 0.05], bright, 0, 0.625, 0); block(b, [0.11, 0.022, 0.08, 0.022, 0.26, 0.006], bright, -0.11, 0.48, -0.15).rotation.z = -0.1;
    this.lamp = block(b, [0.05, 0.05, 0.08, 0.08, 0.11, 0.012], '#ffe2a0', 0.27, 0, 0.02, { emissive: look?.lamp || '#ffc35a', emissiveIntensity: 2.5 }); this.lamp.visible = false;
    // Arms and legs are plain rectangles, one width all the way down, told apart by sleeve, cuff, glove, trouser and boot.
    const bar = (o, w, d, top, h, c, x = 0) => slab(o, [w, d, w, d, h, 0.008], c, x, top - h / 2, 0);
    const arm = x => { const p = new THREE.Group(); p.position.set(x, 0.53, 0); bar(p, 0.13, 0.155, 0.09, 0.36, coat); bar(p, 0.13, 0.155, -0.27, 0.19, dark); bar(p, 0.13, 0.155, -0.46, 0.14, skin); bar(p, 0.143, 0.17, 0.1, 0.1, bright); b.add(p); return p; };
    const leg = x => { const p = new THREE.Group(), k = new THREE.Group(); p.position.set(x, -0.06, 0); bar(p, 0.18, 0.19, 0.01, 0.42, trouser); k.position.y = -0.41; p.add(k); bar(k, 0.18, 0.19, 0, 0.2, trouser); bar(k, 0.188, 0.2, -0.2, 0.23, boot); p.knee = k; b.add(p); return p; };
    this.armR = arm(0.51); this.armL = arm(-0.51); this.legR = leg(0.182); this.legL = leg(-0.182); h.scale.setScalar(1.28); h.position.y = 0.84;
    this.band = block(this.armL, [0.15, 0.18, 0.145, 0.17, 0.1, 0.03], '#a3281c', 0, -0.17, 0, { emissive: '#7a1a10', emissiveIntensity: 0.7 }); this.band.visible = false;
    // Bulk: everything but the head is broadened sideways and front to back, limbs most of all.
    const wide = (o, x, z) => { o.scale.x *= x; o.scale.z *= z; o.position.x *= x; o.position.z *= z; };
    for (const o of b.children) if (![h, this.armR, this.armL, this.legR, this.legL].includes(o)) wide(o, 1.3, 1.4);
    for (const l of [this.armR, this.armL]) for (const o of l.children) wide(o, 2.1, 1.75);
    for (const l of [this.legR, this.legL]) for (const q of [l, l.knee]) for (const o of q.children) if (o.isMesh) wide(o, 1.8, 1.55);
    r.traverse(o => { if (o.isMesh) o.material = painted(o.material); });
    this.held = null; this.id = ''; this.phase = i; this.fall = 0; this.targets = JOINTS.map(j => this[j]);
  }
  // Which of the borrowed movements suits this moment, if any, and how fast it should play.
  pick(a, way) {
    if (!a.alive || a.climb || a.swimming || a.dodge > 0 || a.work || a.attack?.kick || a.hurtT < 0.15) return null;
    if (a.resting && a.speed < 0.3) return ['rest', 1];
    if (a.crouch) return null;
    const busy = a.attack || a.blocking || a.drawing;
    if (a.ground === false) return !busy && (this.now === 'leap' || (this.now === 'run' && a.vy > 3)) ? ['leap', 1] : null;
    if (a.speed > 1) {
      const m = Math.abs(way); if (m > 0.8 && m < 2.35) return [way > 0 ? 'left' : 'right', Math.max(0.6, Math.min(1.35, a.speed / 3.9)), busy];
      if (busy || m >= 2.35) return null;
      if (a.leg > 0 || (a.hp < 25 && a.speed < 6)) return ['limp', Math.max(0.6, Math.min(1.25, a.speed / 3.6))];
      return a.speed > 6 ? ['run', a.speed / 7.6] : null;
    }
    return !busy && a.speed < 0.3 ? ['stance', 1] : null;
  }
  // Lays the movement over the pose underneath, easing in and out. The pose is kept aside and put back before the next frame.
  mime(a, dt, way) {
    const got = this.pick(a, way), id = got?.[0] || null;
    if (id && id !== this.now) { this.from = this.mix > 0.05 ? this.shown : null; if (this.from) this.mix = 1; this.fade = 0; this.clip = id; this.at = 0;
      // Join a repeating movement where it best matches the way the limbs are now, a little ahead to allow for the blend.
      const M = MOVES[id], P = this.shown; if (M.loop && P && M.len < 1.2) { let best = 1e9; for (let f = 0; f < M.n; f++) { let c = 0; for (let n = 2; n < 6; n++) { const h = ((f + Math.round((0.06 / M.len) * M.n)) % M.n) * 7, K = M.k[n]; c = Math.max(c, P[n][0].angleTo(Qa.set(K[h], K[h + 1], K[h + 2], K[h + 3]).normalize())); } if (c < best) { best = c; this.at = f / M.n; } } }
    }
    if (id !== (this.now || null)) this.ease = 0.35; this.ease = Math.max(0, (this.ease || 0) - dt);
    this.now = id; this.mix = Math.max(0, Math.min(1, (this.mix || 0) + (id ? dt * 9 : -dt * 9))); this.legsOnly = Math.max(0, Math.min(1, (this.legsOnly || 0) + (got?.[2] ? dt * 12 : -dt * 12)));
    this.kept = JOINTS.map(j => [this[j].rotation.clone(), this[j].position.clone()]); this.knees = [this.legR.knee.rotation.x, this.legL.knee.rotation.x];
    if (!this.mix || !this.clip) { this.settle(dt); return; }
    const M = MOVES[this.clip], w = this.mix * this.mix * (3 - 2 * this.mix); this.at += (dt * (got ? got[1] : 1)) / M.len; if (M.loop) this.at %= 1; else this.at = Math.min(1, this.at); this.fade = Math.min(1, (this.fade ?? 1) + dt * 9);
    const f = Math.min(M.n - 1e-6, this.at * M.n), i = Math.floor(f), u = f - i;
    JOINTS.forEach((j, n) => {
      const o = this.targets[n], K = M.k[n], x = i * 7, y = x + 7, P = PIVOT[j];
      Qa.set(K[x], K[x + 1], K[x + 2], K[x + 3]).normalize(); Qb.set(K[y], K[y + 1], K[y + 2], K[y + 3]).normalize(); Qa.slerp(Qb, u);
      const s = P[6] / 1000; Va.set(P[0] + (K[x + 4] + (K[y + 4] - K[x + 4]) * u) * s, P[1] + (K[x + 5] + (K[y + 5] - K[x + 5]) * u) * s, P[2] + (K[x + 6] + (K[y + 6] - K[x + 6]) * u) * s).add(Vb.set(P[3], P[4], P[5]).applyQuaternion(Qa));
      if (this.from && this.fade < 1) { Qa.slerpQuaternions(this.from[n][0], Qt.copy(Qa), this.fade); Va.lerpVectors(this.from[n][1], Vb.copy(Va), this.fade); }
      if (j === 'body') this.turned = (this.turned || new THREE.Quaternion()).copy(Qa);
      let k = this.clip === 'stance' && j === 'armR' ? 0 : w; if (this.legsOnly > 0) { if (j === 'legR' || j === 'legL') Qa.slerp(Qb.copy(this.turned).multiply(Qa), this.legsOnly); else k *= 1 - this.legsOnly; }
      o.quaternion.slerp(Qa, k); o.position.lerp(Va, k);
    });
    this.body.position.y += ({ rest: -0.5, run: 0.09, limp: 0.07, left: 0.03 }[this.clip] || 0) * w * (1 - this.legsOnly);
    this.settle(dt);
    for (const l of [this.legR, this.legL]) l.knee.rotation.x *= 1 - w;
  }
  // Just after a change of movement no limb may whip round faster than an arm could.
  settle(dt) {
    if (this.ease > 0 && this.shown) this.targets.forEach((o, n) => { Qt.copy(o.quaternion); o.quaternion.copy(this.shown[n][0]).rotateTowards(Qt, dt * 30); });
    this.shown = this.targets.map(o => [o.quaternion.clone(), o.position.clone()]);
  }
  unmime() { if (!this.kept) return; this.kept.forEach(([r, p], n) => { this.targets[n].rotation.copy(r); this.targets[n].position.copy(p); }); this.legR.knee.rotation.x = this.knees[0]; this.legL.knee.rotation.x = this.knees[1]; this.kept = null; }
  hold(id) {
    if (id === this.id) return;
    this.id = id; if (this.held) this.held.removeFromParent(); this.off?.removeFromParent(); this.off = null; if (id === 'twins') { this.off = weapon('twins'); this.off.position.set(0, -0.56, 0); this.armL.add(this.off); }
    this.held = id === 'fists' ? null : weapon(id);
    if (this.held) { this.held.position.set(0, -0.56, 0); (id === 'bow' ? this.armL : this.armR).add(this.held); }
  }
  // Whatever they are not holding hangs on their back, so you can see what someone has before you pick a fight.
  sling(a) {
    const l = a.weapons.filter(w => w !== 'fists' && w !== 'darts' && w !== a.weapon).slice(0, 2), key = l.join(); if (key === this.slung) return; this.slung = key; this.back?.removeFromParent(); const g = (this.back = new THREE.Group()); this.body.add(g);
    l.forEach((id, k) => { const m = weapon(id), box = new THREE.Box3().setFromObject(m), mid = box.getCenter(new THREE.Vector3()), h = new THREE.Group(); m.position.sub(mid); h.add(m); const size = box.getSize(new THREE.Vector3()); if (id === 'bow') h.rotation.y = Math.PI / 2; else if (size.z > size.y) h.rotation.x = Math.PI / 2; const o = new THREE.Group(); o.add(h); o.position.set(0, 0.34, 0.23 + k * 0.05); o.rotation.z = k ? -0.62 : 0.62; g.add(o); });
  }
  update(a, dt, time) {
    this.unmime();
    this.sling(a); if (this.back) this.back.position.z = a.bag ? [0, 0.22, 0.28, 0.34][a.bag] : 0.08;
    this.hold(a.weapon); this.band.visible = a.pact === 'hunt'; this.packs.forEach((g, k) => (g.visible = a.bag === k + 1)); this.wool.visible = !!a.coat && !(a.armour > 0); this.vest.visible = a.armour > 0; this.lamp.visible = a.lantern; this.gore.forEach((m, k) => { m.visible = a.hp < 72 - k * 22 && !this.vest.visible; });
    // Heavy, even strides whose pace follows the ground speed. go is how much of a stride is showing, dash how much of it
    // is a sprint. The swing is a plain wave, a touch fuller at the ends, so limbs never snap through the middle.
    const slew = (v, w, k) => v + (w - v) * Math.min(1, dt * k); this.go = slew(this.go || 0, Math.min(1, a.speed / 3), a.speed > 0.5 ? 13 : 17); this.dash = slew(this.dash || 0, Math.max(0, Math.min(1, (a.speed - 5) / 2)), 9);
    // The hips turn towards where the feet are going, and the stride runs backwards when backing away.
    const going = a.speed > 0.6 && a.mx !== undefined && Math.hypot(a.mx, a.mz) > 0.4; let rel = 0, way = 0; if (going) { rel = Math.atan2(-a.mx, -a.mz) - this.root.rotation.y; rel = way = Math.atan2(Math.sin(rel), Math.cos(rel)); const m = Math.abs(rel); if (this.rev ? m < 1.35 : m > 1.8) this.rev = !this.rev; if (this.rev) rel -= Math.sign(rel) * Math.PI; } else this.rev = false;
    const dir = this.rev ? -1 : 1; this.hip = slew(this.hip || 0, a.attack?.kick || a.ground === false ? 0 : Math.max(-0.95, Math.min(0.95, rel)), 16); for (const q of [this.legR, this.legL]) { q.rotation.order = 'YXZ'; q.rotation.y = this.hip; }
    if (this.go < 0.04) this.phase = 0; // every start leads with the same clean step
    this.phase += dir * dt * Math.min(a.speed * 1.9, 7.6 + this.dash * 2.6);
    const wave = Math.sin(this.phase), s = Math.tanh(wave * 0.9) / Math.tanh(0.9), go = this.go, dash = this.dash, amp = go * (0.7 + dash * 0.3), e = 1 - Math.exp(-dt * 30);
    const to = (o, k, v) => { o.rotation[k] += (v - o.rotation[k]) * e; };
    if (!a.alive) {
      this.fall = Math.min(1, this.fall + dt * 2.2);
      this.root.rotation.x = 1.5 * this.fall * this.fall; this.root.position.y += 0.15 * this.fall;
      to(this.armR, 'z', 0.9); to(this.armL, 'z', -0.7); return;
    }
    const squat = a.crouch ? 0.85 : 0, tilt = 0.18 * dash; // the hips give back some of the lean, so the feet stay under the body
    to(this.legR, 'x', s * amp + squat + tilt); to(this.legL, 'x', -s * amp + squat + tilt);
    // The trailing leg folds a little as it comes through.
    const lift = Math.cos(this.phase) * dir, fold = go * (0.03 + dash * 0.14); to(this.legR.knee, 'x', -squat * 1.6 - Math.max(0, lift) * fold); to(this.legL.knee, 'x', -squat * 1.6 - Math.max(0, -lift) * fold);
    // Arms swing opposite the legs and flare away from the body at each end; a hand with a weapon in it swings less.
    const load = a.weapon === 'fists' ? 1 : 0.62, arc = go * (0.74 + dash * 0.4), breath = Math.sin(time * 1.9 + this.phase * 0.1) * (1 - go), flare = go * Math.sin(this.phase - 0.32 * dir) ** 2 * (0.02 + dash * 0.03);
    // They trail the legs by a hair; the body itself stays quiet.
    const sa = Math.tanh(Math.sin(this.phase - 0.14 * dir) * 0.9) / Math.tanh(0.9), beat = Math.cos(this.phase * 2);
    let r = -sa * arc * load + 0.06 + dash * 0.12 + breath * 0.03, l = sa * arc + 0.06 + dash * 0.12 + breath * 0.03, rz = 0.025 + flare * load + breath * 0.02, lz = -0.025 - flare - breath * 0.02, lean = -0.05 * go - 0.27 * dash, tw = s * go * (0.06 + dash * 0.05), quick = 0, sway = s * go * 0.012; const air = a.ground === false && !a.climb && !a.swimming && a.speed !== undefined;
    if (air) {
      // Up: one knee drives and the far arm punches through. Down: arms out for balance, feet reaching for the ground.
      const v = a.vy || 0, up = Math.max(0, Math.min(1, (v + 1.5) / 5)), dn = 1 - up, wob = Math.sin(time * 7) * 0.09 * dn, mix = (x, y) => x * up + y * dn;
      to(this.legR, 'x', mix(1.05, 0.38 + wob)); to(this.legL, 'x', mix(-0.4, -0.16 - wob)); to(this.legR.knee, 'x', mix(-1.15, -0.4)); to(this.legL.knee, 'x', mix(-0.25, -0.3));
      r = mix(-0.75, 0.3 + wob) * load; l = mix(1.75, 0.3 - wob); rz = mix(0.12, 0.55 + wob); lz = mix(-0.1, -0.55 + wob); lean = mix(-0.16, 0.06); tw = 0.18 * up; this.drop = 0.07 + Math.min(0.24, Math.max(0, -v) * 0.021); this.sink = 0;
    } else if (this.drop > 0) { this.sink = (this.sink || 0) + dt; if (this.sink > 0.06) this.drop = Math.max(0, this.drop - dt * 1.1); lean -= this.drop * 0.7; const q = this.drop * 2.4 * (1 - go * 0.6); to(this.legR, 'x', s * amp + squat + tilt + q); to(this.legL, 'x', -s * amp + squat + tilt + q); to(this.legR.knee, 'x', -squat * 1.6 - q * 1.9); to(this.legL.knee, 'x', -squat * 1.6 - q * 1.9); rz += this.drop; lz -= this.drop; }
    if (this.held) this.held.visible = !a.climb; if (this.off) this.off.visible = !a.climb;
    if (a.climb) {
      // Three points on the rock: one hand reaches while the opposite knee comes up, then the body rises past them. Over the lip, both hands press down and a knee swings up.
      const q = a.climb.gone * 2.9, w = Math.sin(q), hang = 0.5 + 0.5 * Math.cos(q * 2), o = a.climb.over, kR = 0.75 - w * 0.6, kL = 0.75 + w * 0.6; this.drop = 0; tw = w * 0.1; sway = 0;
      if (o > 0) { const m = Math.sin(Math.min(1, o) * Math.PI); r = l = 1.5 - o * 1.4; rz = 0.3; lz = -0.3; lean = -0.55 * m; to(this.legR, 'x', 1.5 * m); to(this.legR.knee, 'x', -1.7 * m); to(this.legL, 'x', -0.2); to(this.legL.knee, 'x', -0.3); }
      else { r = 2.15 + w * 0.55; l = 2.15 - w * 0.55; rz = -0.1; lz = 0.1; lean = -0.06 - hang * 0.07; to(this.legR, 'x', kR); to(this.legL, 'x', kL); to(this.legR.knee, 'x', -kR * 1.5); to(this.legL.knee, 'x', -kL * 1.5); }
    }
    if (a.crouch) lean = a.resting ? -0.25 : -0.5;
    if (a.work) { const q = Math.sin(time * 11) * 0.16; lean = -0.72; r = 1.25 + q; l = 1.25 - q; rz = -0.12; lz = 0.12; }
    if (a.swimming) { lean = -1.1; r = 2.2 + Math.sin(time * 4) * 0.9; l = 2.2 - Math.sin(time * 4) * 0.9; }
    if (a.hurtT < 0.22) { lean += 0.45 * (1 - a.hurtT / 0.22); tw = 0.3; }
    if (a.dodge > 0) { lean = -0.9; r = -0.9; l = -0.9; }
    if (a.blocking) { r = 1.5; l = 1.3; rz = -0.5; lz = 0.4; }
    const bow = a.weapon === 'bow';
    if (bow && (a.drawing || a.attack)) { l = 1.55; r = 1.5; rz = -0.35 + a.draw * 0.5; tw = -0.35; }
    if (a.attack?.kick) { const k = a.attack.t / a.attack.dur, u = k < 0.35 ? k / 0.35 : Math.max(0, 1 - (k - 0.6) / 0.4); this.legR.rotation.x = k < 0.35 ? u * 0.9 : 1.55 * Math.min(1, u); this.legR.knee.rotation.x = 0; lean = 0.28 * Math.min(1, u); r = -0.5; l = 0.9; to(this.armR, 'x', r); }
    else if (a.attack && a.weapon === 'fists') {
      // Left, right, uppercut, with the hips behind each one.
      const k = a.attack.t / a.attack.dur, C = a.attack.combo, w = a.attack.charge && !a.attack.hit ? a.attack.charge : 0, out = k < 0.28 ? -k * 1.6 : Math.sin(Math.min(1, (k - 0.28) / 0.5) * Math.PI), up = C === 2; const g0 = 1.05, hitArm = up ? 0.5 + out * 1.9 - w * 0.6 : g0 + out * 0.55 - w * 0.5;
      const left = C === 0; r = left ? g0 : hitArm; l = left ? hitArm : g0; rz = left ? -0.35 : -0.35 + out * 0.3; lz = left ? 0.35 - out * 0.3 : 0.35; tw = (left ? -1 : 1) * (out * 0.75 - w * 0.4); lean = up ? 0.16 * out : -0.16 * out; quick = 1;
      this.armR.rotation.x += (r - this.armR.rotation.x) * Math.min(1, dt * 34);
    } else if (a.attack && !bow) {
      const k = a.attack.t / a.attack.dur, wind = a.attack.charge && !a.attack.hit ? a.attack.charge : 0;
      if (like(a.weapon) === 'spear' || a.weapon === 'fists' || a.weapon === 'darts') { r = k < 0.3 ? 0.2 - k : 1.45 - Math.max(0, k - 0.5) * 2; tw = k < 0.3 ? -0.5 : 0.5; }
      else {
        // Three different blows: across, back across, then down. The whole body turns through each one.
        const C = a.attack.combo, back = k < 0.3; quick = 1;
        if (C === 2) { r = back ? 0.6 + k * 8 : 3 - (k - 0.3) * 5.2; tw = back ? -0.35 : 0.3; rz = 0.1; lean += back ? 0.25 : -0.45 * Math.min(1, (k - 0.3) * 4) * (k > 0.75 ? (1 - k) * 4 : 1); }
        else { const D = C === 1 ? -1 : 1, u = back ? 0 : Math.min(1, (k - 0.3) / 0.35); r = 1.35; rz = D > 0 ? 0.9 - u * 1.5 : -0.7 + u * 1.7; tw = D * (back ? -0.95 : -0.95 + u * 2.05); lean -= 0.14; if (k > 0.78) { const f = (1 - k) / 0.22; tw *= f; rz *= f; r = 0.3 + 1.05 * f; } } if (a.weapon === 'twins') l = r * 0.8; if (like(a.weapon) === 'maul' || like(a.weapon) === 'glaive') { l = r; lz = 0.5; } }
      if (wind) { r += wind * (like(a.weapon) === 'spear' ? -0.5 : 0.5); tw -= wind * 0.4; lean += wind * 0.15; }
      this.armR.rotation.x += (r - this.armR.rotation.x) * Math.min(1, dt * 28); if (quick) this.armR.rotation.z += (rz - this.armR.rotation.z) * Math.min(1, dt * 26);
    } else to(this.armR, 'x', r);
    to(this.armL, 'x', l); to(this.armR, 'z', rz); to(this.armL, 'z', lz);
    to(this.body, 'x', lean); if (quick) this.body.rotation.y += (tw - this.body.rotation.y) * Math.min(1, dt * 26); else to(this.body, 'y', tw); to(this.head, 'x', -lean * 0.8 );
    // Each shoulder pushes forward and lifts as its arm swings through, and drops back behind it, so the work shows there and not in the hips.
    { const u = air || a.climb || a.swimming || a.attack || a.blocking || a.drawing || a.dodge > 0 || a.work ? 0 : go * (0.075 + dash * 0.055); for (const [arm, k] of [[this.armR, -sa], [this.armL, sa]]) { arm.position.z += (-k * u - arm.position.z) * e; arm.position.y += (0.53 + k * u * 0.45 - arm.position.y) * e; } }
    // Shoulders roll over the planted foot; the head stays nearly level.
    { const z = air || a.swimming || a.crouch || a.dodge > 0 || a.attack ? 0 : sway; this.body.rotation.z += (z - this.body.rotation.z) * e; this.head.rotation.z = -this.body.rotation.z * 0.55; }
    this.body.position.y += ((a.crouch ? 0.64 : 0.9) - (this.drop || 0) * (air ? 0 : 1) + (air || a.swimming ? 0 : go * (beat * 0.006 * (1 - dash) - beat * 0.018 * dash)) - this.body.position.y) * e;
    if (this.held) {
      if (like(this.id) === 'spear' || like(this.id) === 'glaive') this.held.rotation.x = -this.armR.rotation.x + 0.05;
      if (bow) { this.held.rotation.x = -this.armL.rotation.x; poseBow(this.held, a); }
    }
    this.mime(a, dt, way);
  }
}
export function poseBow(w, a) {
  w.userData.string.position.z = 0.15 + a.draw * 0.22;
  w.userData.arrow.visible = a.inv.arrows > 0 && !a.attack; w.userData.arrow.position.z = -0.22 + a.draw * 0.25;
}

export function crawler() {
  const r = new THREE.Group(), b = new THREE.Group(); r.add(b); r.userData.legs = []; b.position.y = 0.45;
  part(b, 'ico', [0.75, 1], '#4e2f2b', 0, 0.1, 0).scale.set(1.15, 0.5, 0.85);
  part(b, 'ico', [0.42, 0], '#6a5145', 0, 0.28, 0.12).scale.set(1.2, 0.5, 1);
  for (const s of [1, -1]) {
    part(b, 'cyl', [0.03, 0.04, 0.26, 5], '#4e2f2b', s * 0.2, 0.42, -0.5); part(b, 'ico', [0.075, 0], '#1d1818', s * 0.2, 0.58, -0.5);
    const c = new THREE.Group(); c.position.set(s * 0.72, 0.05, -0.5); b.add(c); part(c, 'ico', [0.28, 0], '#7a2a22', 0, 0, -0.25).scale.set(0.75, 0.7, 1.35); part(c, 'cone', [0.11, 0.42, 4], '#8b7c6b', s * -0.06, 0.05, -0.68).rotation.x = -1.57; r.userData[s > 0 ? 'clawR' : 'clawL'] = c;
    for (let i = 0; i < 3; i++) { const l = new THREE.Group(); l.position.set(s * 0.65, 0.05, i * 0.32 - 0.2); b.add(l); const m = part(l, 'cone', [0.075, 0.85, 4], '#37211f', s * 0.3, -0.18, 0); m.rotation.z = s * -2.2; r.userData.legs.push(l); }
  }
  return r;
}
export function crate(tier, kind) {
  const r = new THREE.Group(), lid = new THREE.Group(); r.userData.lid = lid;
  if (kind === 'pack') { part(r, 'ico', [0.36, 0], '#8b5e3c', 0, 0.24, 0).scale.set(1, 0.8, 0.8); part(r, 'box', [0.5, 0.06, 0.6], ROPE, 0, 0.3, 0); part(lid, 'ico', [0.13, 0], '#7a2a22', 0, 0.56, 0); r.add(lid); return r; }
  const c = kind === 'gift' ? '#5b2520' : tier === 3 ? '#34484a' : tier === 2 ? '#4e4034' : '#5c5142', trim = tier === 3 ? '#7d6a40' : '#2b2a28';
  part(r, 'box', [1.05, 0.55, 0.7], c, 0, 0.28, 0);
  for (const x of [-0.4, 0.4]) part(r, 'box', [0.1, 0.58, 0.74], trim, x, 0.28, 0);
  lid.position.set(0, 0.56, 0.35); r.add(lid); part(lid, 'box', [1.1, 0.13, 0.76], c, 0, 0.06, -0.35); for (const x of [-0.4, 0.4]) part(lid, 'box', [0.11, 0.16, 0.79], trim, x, 0.06, -0.35);
  return r;
}
// A supply crate under a parachute: ribbed canopy, open vent, shroud lines.
export function chute() {
  const r = new THREE.Group(), g = new THREE.SphereGeometry(2.3, 16, 6, 0, 6.2832, 0.16, 1.2), c = new THREE.Mesh(g, mat('#6b2a24', { side: THREE.DoubleSide })); c.scale.y = 0.72; c.position.y = 3.7; c.castShadow = true; r.add(c); r.userData.canopy = c;
  for (let i = 0; i < 8; i++) { const a = i * 0.785, e = new THREE.Vector3(Math.sin(a) * 2.24, 4.05, Math.cos(a) * 2.24), o = new THREE.Vector3(Math.sin(a) * 0.35, 0.7, Math.cos(a) * 0.3), m = part(r, 'cyl', [0.012, 0.012, 1, 3], '#8a8478'); m.scale.y = e.distanceTo(o); m.position.copy(e).add(o).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), e.sub(o).normalize()); }
  r.add(crate(3, 'gift')); return r;
}
// Red signal smoke, climbing and spreading above a drop.
let puff;
export function smoke() {
  if (!puff) { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 128; for (let i = 0; i < 46; i++) { const a = i * 2.4, d = (i / 46) * 36, r = 16 + ((i * 7) % 13), X = 64 + Math.cos(a) * d, Y = 64 + Math.sin(a) * d, g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, 'rgba(255,255,255,.15)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } puff = new THREE.CanvasTexture(c); }
  const r = new THREE.Group(), P = []; for (let i = 0; i < 34; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: i % 3 ? '#7d2a22' : '#4f1d19', transparent: true, depthWrite: false, rotation: i * 1.9 })); r.add(m); P.push(m); }
  r.userData.tick = t => P.forEach((m, i) => { const k = (t * 0.07 + i / 34) % 1; m.position.set(Math.sin(i * 2.4 + t * 0.2) * k * 1.3 + k * k * 7, 0.3 + k * 21, Math.cos(i * 1.7) * k * 1.3); m.scale.setScalar(0.9 + k * 6); m.material.rotation = i * 1.9 + t * 0.12; m.material.opacity = 0.95 * Math.pow(1 - k, 1.3) * Math.min(1, k * 14); }); return r;
}
// The Long Patience: the Wardens' hovercraft. Black skirt, pale panelled hull, two ducted fans astern, ramp at the bow (-Z).
export function hovercraft() {
  const r = new THREE.Group(), O = '#1f272b', W = '#cdd4d6', K = '#1c2022', S = '#59646a'; r.userData.fans = [];
  const skirt = new THREE.Group(); r.add(skirt); r.userData.skirt = skirt;
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) part(skirt, 'ico', [1.05, 1], i % 2 ? K : '#262b2d', s * 4, 0.75, -7.6 + i * 1.9).scale.set(0.95, 0.85, 1.15);
  for (const z of [-8.2, 8.2]) for (let i = -2; i <= 2; i++) part(skirt, 'ico', [1.05, 1], i % 2 ? K : '#262b2d', i * 1.7, 0.75, z).scale.set(1.05, 0.85, 0.95);
  part(r, 'box', [9.2, 0.55, 17.6], S, 0, 1.65, 0); part(r, 'box', [9.4, 0.22, 17.8], O, 0, 1.95, 0);
  for (const s of [-1, 1]) { part(r, 'box', [0.35, 2.7, 13], W, s * 3.1, 3.4, 0.6); part(r, 'box', [0.38, 0.5, 13.05], O, s * 3.12, 2.75, 0.6); for (let i = 0; i < 5; i++) part(r, 'box', [0.1, 0.75, 1.3], '#20323a', s * 3.3, 3.85, -3.9 + i * 2.1, { emissive: '#ffb45a', emissiveIntensity: 0.35 }); part(r, 'box', [0.8, 0.08, 14], '#3c4447', s * 4, 2.1, 0); }
  part(r, 'box', [6.6, 0.3, 13.4], S, 0, 4.85, 0.6); part(r, 'box', [6.5, 2.8, 0.3], W, 0, 3.4, 7.1); for (const s of [-1, 1]) part(r, 'box', [1.75, 2.7, 0.3], W, s * 2.35, 3.4, -5.9); part(r, 'box', [6.5, 0.45, 0.32], O, 0, 4.55, -5.92); part(r, 'box', [2.9, 2.2, 0.1], '#10171a', 0, 3.1, -5.4);
  // Wheelhouse, set off to one side, with a mast and lamps
  part(r, 'box', [2.7, 1.5, 2.8], W, -1.5, 5.7, -3); part(r, 'box', [2.75, 0.6, 2.85], '#20323a', -1.5, 5.95, -3.03, { roughness: 0.2 }); part(r, 'box', [3, 0.18, 3.2], O, -1.5, 6.5, -3); part(r, 'cyl', [0.05, 0.07, 2.6, 5], K, -1.5, 7.8, -2.6); part(r, 'ico', [0.16, 0], '#ff5a3a', -1.5, 9.1, -2.6, { emissive: '#ff3a1a', emissiveIntensity: 3 });
  for (const s of [-1, 1]) part(r, 'ico', [0.2, 1], '#fff0c8', s * 2.7, 4.3, -6.1, { emissive: '#ffe2a0', emissiveIntensity: 4 });
  for (const s of [-1, 1]) { // fans
    part(r, 'box', [0.5, 2, 0.9], S, s * 2.3, 2.9, 7.7); part(r, 'torus', [1.5, 0.2, 6, 18], O, s * 2.3, 4.7, 7.8); part(r, 'torus', [1.5, 0.14, 6, 18], K, s * 2.3, 4.7, 8.1);
    const f = new THREE.Group(); f.position.set(s * 2.3, 4.7, 7.85); r.add(f); r.userData.fans.push(f); for (let i = 0; i < 4; i++) { const b = part(f, 'box', [0.24, 1.35, 0.06], '#c4c8c4', 0, 0, 0); b.rotation.z = i * 1.571; b.translateY(0.68); b.rotation.y = 0.5; } part(f, 'ico', [0.24, 1], K, 0, 0, 0); part(r, 'box', [0.08, 2.6, 0.9], W, s * 2.3, 4.7, 8.75);
  }
  const ramp = new THREE.Group(); ramp.position.set(0, 1.95, -5.95); r.add(ramp); r.userData.ramp = ramp; part(ramp, 'box', [2.8, 5.4, 0.14], S, 0, 2.7, 0); for (let i = 0; i < 5; i++) part(ramp, 'box', [2.6, 0.12, 0.05], i % 2 ? '#e0b23c' : K, 0, 0.6 + i * 1.05, 0.08);
  return r;
}
export function fire() {
  const r = new THREE.Group();
  for (let i = 0; i < 4; i++) { const l = part(r, 'cyl', [0.07, 0.08, 0.9, 5], WOOD, 0, 0.12, 0); l.rotation.set(1.45, 0, i * 0.8); l.rotation.order = 'YXZ'; l.rotation.y = i * 0.8; }
  const f = part(r, 'cone', [0.28, 0.9, 5], '#ff9a3c', 0, 0.55, 0, { emissive: '#ff6a1c', emissiveIntensity: 2 }); f.castShadow = false; r.userData.flame = f;
  const L = new THREE.PointLight('#ff9a4c', 14, 16, 1.6); L.position.y = 1; r.add(L); r.userData.glow = L; return r;
}
export function snare() {
  const r = new THREE.Group(); part(r, 'torus', [0.42, 0.03, 4, 10], ROPE, 0, 0.05, 0).rotation.x = 1.57; for (let i = 0; i < 5; i++) part(r, 'cone', [0.03, 0.26, 4], WOOD, Math.cos(i * 1.26) * 0.42, 0.12, Math.sin(i * 1.26) * 0.42); return r;
}

export function stalker() { // a lean grey wolf, head low
  const r = new THREE.Group(), b = new THREE.Group(), F = '#33373a', D = '#1f2224', P = '#5a5d5b', set = (m, x, y, z) => (m.scale.set(x, y, z), m); r.add(b); r.userData.legs = []; b.position.y = 0.78;
  set(part(b, 'ico', [0.27, 2], F, 0, 0.02, -0.34), 0.82, 1.08, 1.15); set(part(b, 'ico', [0.22, 2], F, 0, 0, 0.12), 0.8, 0.95, 1.9); set(part(b, 'ico', [0.22, 2], F, 0, 0, 0.5), 0.82, 1, 1.05); set(part(b, 'ico', [0.2, 1], D, 0, 0.17, -0.2), 0.7, 0.62, 2.3);
  const n = part(b, 'cyl', [0.12, 0.19, 0.42, 9], F, 0, 0.14, -0.66); n.rotation.x = -1; set(part(b, 'ico', [0.2, 1], D, 0, 0.14, -0.58), 1, 1.05, 0.8); const t = part(b, 'cone', [0.085, 0.62, 8], D, 0, -0.08, 0.86); t.rotation.x = 2.5;
  const h = new THREE.Group(); h.position.set(0, 0.26, -0.92); b.add(h); r.userData.head = h; set(part(h, 'ico', [0.13, 2], F, 0, 0, 0), 0.95, 0.88, 1.1);
  part(h, 'cyl', [0.042, 0.078, 0.24, 8], P, 0, -0.035, -0.2).rotation.x = -1.57; part(h, 'cyl', [0.03, 0.05, 0.19, 8], D, 0, -0.09, -0.16).rotation.x = -1.4; part(h, 'ico', [0.027, 1], '#0c0d0d', 0, -0.015, -0.325);
  for (const k of [1, -1]) { part(h, 'cone', [0.05, 0.15, 4], D, k * 0.075, 0.14, 0.03).rotation.z = k * -0.15; part(h, 'ico', [0.014, 1], '#b9a24e', k * 0.062, 0.025, -0.112); part(h, 'cone', [0.009, 0.045, 4], '#d8d2c0', k * 0.026, -0.078, -0.28).rotation.x = Math.PI; }
  for (const [x, z] of [[0.13, -0.38], [-0.13, -0.38], [0.13, 0.52], [-0.13, 0.52]]) { const l = new THREE.Group(), back = z > 0; l.position.set(x, -0.06, z); b.add(l); part(l, 'cyl', [back ? 0.09 : 0.07, 0.042, 0.36, 8], F, 0, -0.15, 0).rotation.x = back ? -0.3 : 0.12; part(l, 'cyl', [0.04, 0.028, 0.38, 8], P, 0, -0.47, back ? 0.04 : -0.01).rotation.x = back ? 0.22 : -0.05; set(part(l, 'ico', [0.05, 1], D, 0, -0.68, -0.02), 0.9, 0.6, 1.3); r.userData.legs.push(l); }
  return r;
}
export function bogback() { // a heavy brown bear with a humped back
  const r = new THREE.Group(), b = new THREE.Group(), F = '#35281f', D = '#231a15', P = '#6a5442', set = (m, x, y, z) => (m.scale.set(x, y, z), m); r.add(b); r.userData.legs = []; b.position.y = 0.95;
  set(part(b, 'ico', [0.55, 2], F, 0, 0.05, 0.45), 0.92, 0.92, 1.1); set(part(b, 'ico', [0.52, 2], F, 0, 0.12, -0.2), 0.9, 0.98, 1.15); set(part(b, 'ico', [0.36, 1], D, 0, 0.45, -0.3), 0.95, 0.72, 1.15); part(b, 'ico', [0.1, 1], D, 0, 0.12, 1.05);
  part(b, 'cyl', [0.27, 0.4, 0.42, 10], F, 0, 0.16, -0.78).rotation.x = -1.35; const h = new THREE.Group(); h.position.set(0, 0.14, -0.92); b.add(h); r.userData.head = h; set(part(h, 'ico', [0.27, 2], F, 0, 0.04, -0.12), 1, 0.92, 1.05);
  part(h, 'cyl', [0.095, 0.15, 0.26, 9], P, 0, -0.04, -0.42).rotation.x = -1.57; part(h, 'cyl', [0.07, 0.1, 0.2, 8], D, 0, -0.13, -0.36).rotation.x = -1.4; set(part(h, 'ico', [0.05, 1], '#0d0b0a', 0, 0.02, -0.55), 1.2, 0.8, 0.7);
  for (const k of [1, -1]) { set(part(h, 'ico', [0.085, 1], D, k * 0.2, 0.25, -0.02), 1, 1, 0.55); part(h, 'ico', [0.021, 1], '#0b0908', k * 0.115, 0.08, -0.345); part(h, 'cone', [0.018, 0.08, 4], '#d8d2c0', k * 0.055, -0.11, -0.5).rotation.x = Math.PI; }
  for (const [x, z] of [[0.33, -0.35], [-0.33, -0.35], [0.33, 0.7], [-0.33, 0.7]]) { const l = new THREE.Group(); l.position.set(x, -0.12, z); b.add(l); part(l, 'cyl', [0.19, 0.14, 0.62, 10], F, 0, -0.3, 0); set(part(l, 'ico', [0.16, 1], D, 0, -0.72, -0.05), 1, 0.6, 1.3); for (const c of [-0.08, 0, 0.08]) part(l, 'cone', [0.016, 0.1, 4], '#b8b09c', c, -0.78, -0.27).rotation.x = -1.8; r.userData.legs.push(l); }
  return r;
}
export function dummy() {
  const r = new THREE.Group(); part(r, 'cyl', [0.05, 0.05, 1.9, 5], WOOD, 0, 0.95, 0); part(r, 'cyl', [0.24, 0.3, 0.8, 7], '#8c7b58', 0, 1, 0); part(r, 'box', [1.2, 0.12, 0.12], WOOD, 0, 1.25, 0); part(r, 'ico', [0.2, 1], '#8c7b58', 0, 1.65, 0); part(r, 'torus', [0.29, 0.03, 4, 9], '#4c6a66', 0, 1, 0).rotation.x = 1.57; return r;
}
export function butt() { // an upright diamond board: pale edge, dark field, red heart. Its rings match RANGE in yard.js
  const r = new THREE.Group(); part(r, 'box', [0.16, 1.2, 0.12], '#2b3337', 0, 0.55, -0.16);
  for (const [half, z, c, e] of [[1.2, 0, '#cfd6d6', 0.35], [1.12, 0.02, '#1b2226', 0], [0.7, 0.04, '#cfd6d6', 0.45], [0.3, 0.06, '#c4382b', 1.1]]) part(r, 'box', [half * 1.414, half * 1.414, 0.1], c, 0, 1.7, z, e ? { emissive: c, emissiveIntensity: e } : undefined).rotation.z = 0.785;
  return r;
}
export function fish() { // a floating square target, turned on its corner
  const r = new THREE.Group(); for (const [q, z, c, e] of [[0.8, 0, '#1b2226', 0], [0.62, 0.03, '#dfe6e6', 0.9], [0.38, 0.06, '#1b2226', 0], [0.2, 0.09, '#c4382b', 1.6]]) part(r, 'box', [q, q, 0.05 + z * 2], c, 0, 1.3, 0, e ? { emissive: c, emissiveIntensity: e } : undefined).rotation.z = 0.785;
  return r;
}
export function rack(id) {
  const r = new THREE.Group(), C = '#d0d7d9'; part(r, 'box', [1.3, 0.22, 0.9], '#1b2226', 0, 0.11, 0); part(r, 'box', [1.05, 1.2, 0.4], C, 0, 0.6, -0.16);
  const w = weapon(id); w.position.set(0, 0.95, 0.16); w.rotation.set(Math.PI / 2 - 0.1, 0, 0); w.position.y = id === 'bow' ? 1.3 : 0.75; if (id === 'bow') w.rotation.set(0, Math.PI / 2, 0); r.add(w); return r;
}
export function post(id) {
  const r = new THREE.Group(); part(r, 'box', [0.34, 2.5, 0.34], '#d0d7d9', 0, 1.25, 0); part(r, 'box', [0.9, 0.22, 0.9], '#1b2226', 0, 0.11, 0);
  if (id === 'trial') { part(r, 'box', [0.9, 0.1, 0.1], '#26333a', 0.35, 2.35, 0); part(r, 'cyl', [0.12, 0.3, 0.45, 8], '#7d6a40', 0.65, 2, 0, { metalness: 0.7, roughness: 0.35 }); } else { part(r, 'box', [0.8, 0.55, 0.06], id === 'creep' ? '#4f5f4a' : '#8f3328', 0.42, 2, 0); }
  return r;
}

// A lamp on a swivel that sweeps the filter bed, with the edge of its gaze drawn on the floor.
export function watchlamp(reach, half) {
  const r = new THREE.Group(), h = new THREE.Group(); part(r, 'cyl', [0.35, 0.5, 0.4, 8], '#6f777a', 0, 0.2, 0); part(r, 'cyl', [0.09, 0.12, 2, 6], '#2b3337', 0, 1.3, 0); r.add(h); h.position.y = 2.45;
  part(h, 'cyl', [0.3, 0.38, 0.55, 9], '#d9702f', 0, 0, 0).rotation.x = Math.PI / 2; const e = part(h, 'cyl', [0.3, 0.3, 0.05, 12], '#fff0c0', 0, 0, -0.3, { emissive: '#ffe2a0', emissiveIntensity: 3 }); e.rotation.x = Math.PI / 2; e.material = e.material.clone();
  const f = new THREE.Mesh(new THREE.CircleGeometry(reach, 26, Math.PI / 2 - half, half * 2), new THREE.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })); f.rotation.x = -Math.PI / 2; f.position.y = -2.3; h.add(f); r.userData = { h, e, f }; return r;
}
export function tent() {
  const r = new THREE.Group(); for (const s of [1, -1]) { const m = part(r, 'box', [0.06, 2.3, 2.6], '#4d5a4a', s * 0.72, 0.85, 0); m.rotation.z = s * 0.68; } part(r, 'cyl', [0.05, 0.05, 3, 5], WOOD, 0, 1.72, 0).rotation.x = 1.57; for (const z of [1.35, -1.35]) for (const s of [1, -1]) { const p = part(r, 'cyl', [0.04, 0.05, 2.2, 5], WOOD, s * 0.7, 0.85, z); p.rotation.z = s * 0.68; } return r;
}
// Furniture of the hall, one piece per post.
export function station(id) {
  const r = new THREE.Group(), glow = (c, x, y, z, s = 0.12) => part(r, 'ico', [s, 1], c, x, y, z, { emissive: c, emissiveIntensity: 2 }), D = '#1b2226', M = '#c3cacc';
  if (id === 'sail') { for (let i = 0; i < 6; i++) part(r, 'box', [0.5, 0.06, 0.5], i % 2 ? '#1c2022' : '#e0b23c', i * 0.5 - 1.25, 0.04, -1); for (const x of [-1.6, 1.6]) { part(r, 'box', [0.5, 1.5, 0.9], '#d0d7d9', x, 0.75, 0); glow('#e6f0ee', x, 1.62, 0, 0.14); } }
  if (id === 'chart') { part(r, 'box', [2.3, 0.24, 2], '#d0d7d9', 0, 0.94, 0); part(r, 'box', [1.1, 0.9, 1], '#1b2226', 0, 0.42, 0); part(r, 'cyl', [0.85, 0.85, 0.04, 9], '#1d6672', 0, 1.08, 0); part(r, 'cone', [0.45, 0.32, 7], '#3f6b3d', 0.1, 1.24, 0); part(r, 'cone', [0.18, 0.16, 5], '#dfe8e8', -0.5, 1.16, 0.3); glow('#ffc878', 0.8, 1.25, -0.6); }
  if (id === 'perks') { part(r, 'box', [2.4, 2.2, 0.14], D, 0, 1.4, 0); for (let i = 0; i < 12; i++) part(r, 'torus', [0.13, 0.045, 5, 8], i % 5 === 1 ? '#5fe6d0' : ROPE, (i % 4) * 0.55 - 0.82, 0.75 + Math.floor(i / 4) * 0.65, 0.12, i % 5 === 1 ? { emissive: '#22d6bd', emissiveIntensity: 1 } : undefined); }
  if (id === 'board') { part(r, 'box', [2.1, 1.5, 0.1], M, 0, 1.7, 0); for (const x of [-0.9, 0.9]) part(r, 'box', [0.12, 2.5, 0.12], D, x, 1.2, -0.05); for (let i = 0; i < 6; i++) part(r, 'box', [0.45, 0.5, 0.03], ['#eef1ea', '#d9cda8'][i % 2], (i % 3) * 0.62 - 0.62, 1.4 + Math.floor(i / 3) * 0.62, 0.08).rotation.z = (i * 7 % 5 - 2) * 0.05; }
  if (id === 'mirror') { r.add(crate(3, 'crate')); part(r, 'box', [1, 1.9, 0.08], '#7d6a40', 0, 1.5, -0.6, { metalness: 0.6, roughness: 0.35 }); part(r, 'box', [0.82, 1.7, 0.06], '#9fc4c8', 0, 1.5, -0.56, { metalness: 0.9, roughness: 0.15 }); }
  if (id === 'islet') { for (const x of [-1.3, 1.3]) for (const z of [-1.1, 1.1]) part(r, 'box', [0.2, 3, 0.2], D, x, 1.5, z); part(r, 'box', [2.8, 0.14, 2.4], D, 0, 3.05, 0); part(r, 'box', [2.7, 0.08, 2.3], M, 0, 0.05, 0); for (const y of [0.6, 1.1]) for (const x of [-1.3, 1.3]) part(r, 'box', [0.05, 0.05, 2.2], D, x, y, 0); part(r, 'cyl', [0.04, 0.04, 6, 5], D, 0, 6, 0); glow('#ffb45a', 0, 2.8, 0, 0.14); }
  return r;
}
// Item models used only for their pictures.
export function thing(id) {
  if (['knife', 'hatchet', 'spear', 'cutlass', 'twins', 'maul', 'glaive', 'trident', 'mace', 'axe', 'bow', 'darts'].includes(id)) { const w = weapon(id); if (id === 'bow') w.userData.arrow.visible = false; return w; }
  const r = new THREE.Group();
  if (id === 'fists') { part(r, 'box', [0.4, 0.42, 0.46], '#c98f66', 0, 0, 0); for (let i = 0; i < 4; i++) part(r, 'box', [0.09, 0.2, 0.12], '#dba57c', i * 0.1 - 0.15, 0.08, -0.26); part(r, 'cyl', [0.16, 0.19, 0.35, 7], '#4a2a28', 0, 0, 0.38).rotation.x = 1.57; }
  if (id === 'bag') { part(r, 'box', [0.62, 0.8, 0.34], '#4a4b3e', 0, 0, 0); part(r, 'box', [0.46, 0.3, 0.12], '#5c5c4c', 0, -0.16, 0.22); part(r, 'box', [0.64, 0.16, 0.36], '#5c5c4c', 0, 0.36, 0.01); part(r, 'cyl', [0.12, 0.12, 0.66, 8], '#6d6a58', 0, 0.54, 0).rotation.z = 1.57; for (const x of [-0.18, 0.18]) part(r, 'box', [0.06, 0.82, 0.02], '#26241f', x, 0, 0.18); }
  if (id === 'coat') { part(r, 'box', [0.6, 0.62, 0.2], '#6b6250', 0, 0, 0); for (const x of [-0.4, 0.4]) part(r, 'box', [0.2, 0.56, 0.18], '#6b6250', x, 0.02, 0).rotation.z = x * 0.7; part(r, 'torus', [0.17, 0.075, 6, 12], '#b3ab98', 0, 0.34, 0.02).rotation.x = 1.2; part(r, 'box', [0.03, 0.6, 0.02], '#2f2b24', 0, -0.02, 0.11); }
  if (id === 'food') { part(r, 'ico', [0.4, 1], '#c98a52', 0, 0, 0).scale.set(0.4, 0.55, 1.15); part(r, 'cone', [0.26, 0.35, 4], '#a86a3a', 0, 0, 0.6).rotation.x = -1.57; part(r, 'ico', [0.05, 0], '#1d1818', 0.14, 0.07, -0.3); }
  if (id === 'skin') { part(r, 'ico', [0.4, 1], '#3f8fae', 0, -0.05, 0).scale.set(0.8, 1, 0.55); part(r, 'cyl', [0.09, 0.12, 0.25, 6], '#8a7a5c', 0, 0.42, 0); part(r, 'torus', [0.36, 0.03, 4, 10], ROPE, 0, 0.1, 0); }
  if (id === 'flask') { part(r, 'ico', [0.4, 1], '#6f6a5c', 0, -0.05, 0).scale.set(0.8, 0.7, 0.3); part(r, 'cyl', [0.09, 0.12, 0.25, 6], '#8a7a5c', 0, 0.28, 0); }
  if (id === 'bandage') { part(r, 'cyl', [0.32, 0.32, 0.3, 12], '#eef1ea', 0, 0, 0).rotation.x = 1.2; part(r, 'cyl', [0.12, 0.12, 0.32, 8], '#c9c2b0', 0, 0, 0).rotation.x = 1.2; part(r, 'box', [0.32, 0.05, 0.4], '#7a2a22', 0.28, -0.2, 0.1); }
  if (id === 'tonic') { part(r, 'ico', [0.3, 1], '#5fe6d0', 0, -0.12, 0, { emissive: '#1f8f80', emissiveIntensity: 0.6 }); part(r, 'cyl', [0.09, 0.12, 0.35, 6], '#9fe8dc', 0, 0.25, 0); part(r, 'cyl', [0.1, 0.1, 0.12, 6], WOOD, 0, 0.46, 0); }
  if (id === 'snare') r.add(snare());
  if (id === 'arrows') for (const x of [-0.08, 0, 0.08]) { const a = arrow(); a.position.x = x; a.rotation.y = x * 2; r.add(a); }
  if (id === 'wood') for (const [x, y] of [[-0.14, 0], [0.14, 0], [0, 0.23]]) { part(r, 'cyl', [0.13, 0.13, 0.8, 7], '#6b4a35', x, y, 0).rotation.x = 1.57; part(r, 'cyl', [0.1, 0.1, 0.82, 7], '#c9a273', x, y, 0).rotation.x = 1.57; }
  if (id === 'stone') { part(r, 'ico', [0.34, 0], '#8b9694', 0, 0, 0); part(r, 'ico', [0.2, 0], '#a9b3b0', 0.3, -0.14, -0.15); }
  if (id === 'fibre') for (let i = 0; i < 5; i++) part(r, 'cone', [0.05, 0.9, 4], '#d8d29a', (i - 2) * 0.1, 0, 0).rotation.z = (2 - i) * 0.16;
  if (id === 'herb') { for (let i = 0; i < 4; i++) part(r, 'ico', [0.16, 0], '#5b8f4e', Math.cos(i * 1.57) * 0.18, -0.05, Math.sin(i * 1.57) * 0.18); part(r, 'ico', [0.14, 0], '#c9a4ff', 0, 0.15, 0, { emissive: '#7a4fa0', emissiveIntensity: 0.6 }); }
  return r;
}
export function icons(ids) { // photographs each item model once, at start-up
  const out = {}, gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20), sun = new THREE.DirectionalLight('#fff4dc', 3.2), box = new THREE.Box3(), c = new THREE.Vector3(), z = new THREE.Vector3();
  gl.setSize(112, 112, false); sun.position.set(2, 4, 3); s.add(sun, new THREE.HemisphereLight('#dff', '#665', 2));
  for (const id of ids) { const o = new THREE.Group(), m = thing(id); o.add(m); if (WEAPON_LIKE.has(id)) { m.rotation.y = -Math.PI / 2; o.rotation.z = 0.75; if (id === 'bow') m.rotation.y = Math.PI / 2; } else o.rotation.set(0.45, -0.65, 0); s.add(o); o.updateMatrixWorld(true); box.setFromObject(o); box.getCenter(c); box.getSize(z); const h = Math.max(z.x, z.y) * 0.54; cam.left = cam.bottom = -h; cam.right = cam.top = h; cam.updateProjectionMatrix(); cam.position.set(c.x, c.y, c.z + 8); gl.render(s, cam); out[id] = gl.domElement.toDataURL(); s.remove(o); }
  gl.dispose(); gl.forceContextLoss(); return out;
}
const WEAPON_LIKE = new Set(['knife', 'hatchet', 'spear', 'cutlass', 'twins', 'maul', 'glaive', 'trident', 'mace', 'axe', 'bow', 'darts', 'arrows']);

// The Breakwater: slabs of pale panel and black glass that lean over like a wave about to fall, edged in light, around a split shard.
export function breakwater(hub, fins) {
  const r = new THREE.Group(), P = '#c9d2d4', K = '#0c1316', G = { roughness: 0.12, metalness: 0.6 }, SAT = { roughness: 0.4, metalness: 0.1 }, L = { emissive: '#bff3ee', emissiveIntensity: 2.4 };
  fins.forEach((f, i) => {
    const g = new THREE.Group(), h = f.h; g.position.set(f.x - hub.x, 0, f.z - hub.z); g.rotation.y = f.a; r.add(g);
    part(g, 'box', [4.4, 0.5, 2.6], K, 0, 0.1, 0, G); const lean = new THREE.Group(); lean.rotation.x = -0.14 - i * 0.012; g.add(lean);
    part(lean, 'box', [3.7, h + 0.6, 0.7], P, 0, h / 2 - 0.3, 0.2, SAT); part(lean, 'box', [3.1, h - 0.3, 0.3], K, 0, h / 2, -0.28, G); for (const s of [-1, 1]) part(lean, 'box', [0.08, h, 0.1], '#eafcfa', s * 1.68, h / 2, -0.2, L);
    const crest = new THREE.Group(); crest.position.set(0, h, 0.1); crest.rotation.x = -0.72; lean.add(crest); part(crest, 'box', [3.7, 1.5 + i * 0.22, 0.6], P, 0, 0.6 + i * 0.1, 0, SAT); part(crest, 'box', [3.7, 0.09, 0.64], '#eafcfa', 0, 1.36 + i * 0.21, 0, L);
  });
  for (const s of [-1, 1]) { const q = part(r, 'box', [0.62, 9, 1.1], K, s * 0.5, 4.2, 0, G); q.rotation.z = -s * 0.045; } part(r, 'box', [0.16, 8.4, 0.7], '#eafcfa', 0, 4.1, 0, L); part(r, 'box', [4.4, 0.24, 4.4], K, 0, 0.06, 0, G).rotation.y = 0.5;
  return r;
}
