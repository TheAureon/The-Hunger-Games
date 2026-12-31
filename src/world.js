import { ARENAS } from './data.js';
// The island: height field, colliders, things to gather and open.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const CELL = 2, N = 216, HALF = (CELL * N) / 2;
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

export class World {
  constructor(seed, yard = false, arena = 'forest') {
    this.arena = ARENAS[arena] || ARENAS.forest; this.arenaId = arena;
    this.seed = seed; this.yard = yard;
    const r = (this.r = rng(seed));
    const perm = Array.from({ length: 1024 }, () => r());
    const hash = (x, y) => perm[(Math.imul(x, 73) ^ Math.imul(y, 179)) & 1023];
    const noise = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), u = smooth(0, 1, x - xi), v = smooth(0, 1, y - yi);
      const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
      return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
    };
    this.noise = noise;
    this.h = new Float32Array((N + 1) * (N + 1));
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const x = i * CELL - HALF, z = j * CELL - HALF;
      const ang = Math.atan2(z, x), d = Math.hypot(x, z);
      const coast = 182 + noise(Math.cos(ang) * 2.4 + 9, Math.sin(ang) * 2.4 + 9) * 16;
      const t = d / coast;
      let y = t < 1 ? 35 * Math.pow(1 - t, 0.92) + 0.4 : -(t - 1) * 60 + 0.4;
      const rough = smooth(0.08, 0.3, t) * (1 - smooth(0.85, 1, t));
      y += (noise(x / 38, z / 38) * 3.4 + noise(x / 15 + 40, z / 15) * 1.1) * rough * (this.arena.mire ? 0.45 : 1);
      // Ravines wind between the slopes; their floors flood long before the ground above them.
      if (this.arena.ravines) y -= Math.min(7, Math.max(0, y - 2.6)) * smooth(0.17, 0.07, Math.abs(noise(x / 58 + 20, z / 58 + 20))) * smooth(0.14, 0.24, t) * smooth(0.92, 0.8, t);
      const top = smooth(20, 11, d);          // flat summit court
      y = y * (1 - top) + 35.6 * top;
      if (yard) y = d < 29 ? 4 : 14; // the tank wall, so the camera stays inside
      if (yard === 'hall') y = Math.max(Math.abs(x), Math.abs(z)) < 25 ? 4 : 14;
      this.h[j * (N + 1) + i] = y;
    }
    this.colliders = []; this.fins = []; this.crags = [];
    this.grid = new Map();
    this.nodes = [];    // gatherable things
    this.crates = [];
    this.springs = [];
    this.ruins = [];
    this.towers = [];
    this.posts = [];
    yard === 'hall' ? this.populateHall() : yard ? this.populateYard() : this.populate();
  }
  // Height using the same triangles the mesh is drawn with, so feet touch the ground.
  height(x, z) {
    const fx = Math.min(N - 0.001, Math.max(0, (x + HALF) / CELL)), fz = Math.min(N - 0.001, Math.max(0, (z + HALF) / CELL));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, W = N + 1, h = this.h;
    const a = h[j * W + i], b = h[j * W + i + 1], c = h[(j + 1) * W + i], d = h[(j + 1) * W + i + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  // 1 = in the woods, 0 = out in the open. The forest and the Tangle are woods all through.
  wood(x, z) { return this.arena.open && !this.yard ? smooth(-0.04, 0.14, this.noise(x / 46 + 200, z / 46 + 200)) : 1; }
  // 0 = bare, 1 = growth tall enough to hide a crouching person.
  cover(x, z) {
    if (this.bed) return x > this.bed.x0 && x < this.bed.x1 && this.bed.rows.some(([a, b]) => z > a && z < b) ? 1 : 0;
    const d = Math.hypot(x, z), y = this.height(x, z);
    if (this.yard || d < 19 || y < 2.2) return 0; if (this.hub && Math.hypot(x - this.hub.x, z - this.hub.z) < 35) return 0.19;
    return smooth(-0.35, 0.3, this.noise(x / 17 + 80, z / 17) * 0.65 + this.noise(x / 6, z / 6 + 80) * 0.35) * smooth(2.2, 3.6, y) * smooth(19, 24, d) * (this.arena.open ? this.wood(x, z) * Math.min(1, this.arena.cover + 0.45) : Math.min(1, this.arena.cover * 1.15));
  }
  // 0 = firm, 1 = deep mire. Only the fen has any.
  mire(x, z) {
    if (!this.arena.mire || this.yard || Math.hypot(x, z) < 24 || (this.hub && Math.hypot(x - this.hub.x, z - this.hub.z) < 38)) return 0;
    const y = this.height(x, z); return smooth(0.08, 0.26, this.noise(x / 21 + 150, z / 21 + 30)) * smooth(2.4, 3.4, y) * smooth(30, 26, y);
  }
  // True if a tower stands between two points.
  walled(a, b) {
    if (!this.towers.length && !this.fins.length) return false;
    const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz || 1;
    return [...this.towers, ...this.fins].some(t => { const k = ((t.x - a.x) * dx + (t.z - a.z) * dz) / L; return k > 0 && k < 1 && t.h > 2.5 && Math.hypot(a.x + dx * k - t.x, a.z + dz * k - t.z) < t.r * 0.9; });
  }
  slope(x, z) {
    return Math.hypot(this.height(x + 1, z) - this.height(x - 1, z), this.height(x, z + 1) - this.height(x, z - 1)) / 2;
  }
  addCollider(x, z, r, h = 5) {
    const c = { x, z, r, top: this.height(x, z) + h };
    this.colliders.push(c);
    const k = `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
    if (!this.grid.has(k)) this.grid.set(k, []);
    this.grid.get(k).push(c);
  }
  // Outcrops of rock to climb: a way out of trouble, a view, and now and then a crate on top.
  raiseCrags() {
    for (let i = 0; i < 16; i++) {
      let s; for (let t = 0; t < 30; t++) { s = this.spot(5, 30, 4); if (this.slope(s.x, s.z) < 0.3 && Math.hypot(s.x, s.z) > 24 && (!this.hub || Math.hypot(s.x - this.hub.x, s.z - this.hub.z) > 40)) break; s = null; }
      if (!s) continue;
      const h = 2.5 + this.r() * 0.9, r = 1.9 + this.r() * 1.1; this.addCollider(s.x, s.z, r, h); const c = this.colliders.at(-1); c.climb = true;
      this.crags.push({ x: s.x, z: s.z, y: s.y, r, h, rot: this.r() * 6.28 });
      if (i % 3 === 0) { this.crate(s.x, s.z, 2); this.crates.at(-1).y = c.top; }
    }
  }
  // What is underfoot: the ground, or the top of an outcrop for someone already up there.
  footing(x, z, y) {
    let g = this.height(x, z); if (this.crags.length) for (const c of this.near(x, z)) if (c.climb && y > c.top - 0.4 && c.top > g && Math.hypot(c.x - x, c.z - z) < c.r + 0.15) g = c.top;
    return g;
  }
  near(x, z) {
    const out = [], a = Math.floor(x / 8), b = Math.floor(z / 8);
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) {
      const g = this.grid.get(`${i},${j}`);
      if (g) out.push(...g);
    }
    return out;
  }
  spot(minH, maxH, minGap = 0) {
    for (let k = 0; k < 400; k++) {
      const a = this.r() * Math.PI * 2, d = 24 + Math.sqrt(this.r()) * 165;
      const x = Math.cos(a) * d, z = Math.sin(a) * d, y = this.height(x, z);
      if (y < minH || y > maxH || this.slope(x, z) > 0.75) continue;
      if (minGap && this.near(x, z).some(c => Math.hypot(c.x - x, c.z - z) < c.r + minGap)) continue;
      return { x, z, y };
    }
    return { x: 30, z: 0, y: this.height(30, 0) };
  }
  populate() {
    const r = this.r;
    // Summit court: a throne and a ring of columns.
    this.addCollider(0, 0, 1.5, 5);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2, x = Math.cos(a) * 12.5, z = Math.sin(a) * 12.5;
      this.ruins.push({ x, z, h: i % 3 === 1 ? 2.2 : 5, r: 0.6 });
      this.addCollider(x, z, 0.7, 5);
    }
    // Lantern Town: towers on a loose street grid, with lanes left open between them.
    if (this.arena.towers) for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
      const x = i * 16 + (r() - 0.5) * 5, z = j * 16 + (r() - 0.5) * 5, d = Math.hypot(x, z), R = 2.5 + r() * 1.5, h = 3 + r() * r() * 13, y = this.height(x, z), skip = r() < 0.27;
      if (skip || (this.wood(x, z) < 0.3 && r() < 0.7) || d < 27 || y < 3.6 || this.slope(x, z) > 0.75) continue;
      this.towers.push({ x, z, y, r: R, h, rot: r() * 6.28, lit: r() < 0.45 }); this.addCollider(x, z, R, h);
    }
    // Ruined halls scattered over the slopes.
    this.halls = [];
    for (let k = 0; k < 9; k++) {
      let s;
      for (let t = 0; t < 40; t++) { s = this.spot(4, 29, this.towers.length ? 3.5 : 1); if (this.halls.every(o => Math.hypot(o.x - s.x, o.z - s.z) > 42)) break; }
      this.halls.push(s);
      const rot = r() * Math.PI;
      for (let i = 0; i < 8; i++) {
        if (r() < 0.2) continue;
        const u = (i % 4) * 3.4 - 5.1, v = i < 4 ? -3.2 : 3.2;
        const x = s.x + Math.cos(rot) * u - Math.sin(rot) * v, z = s.z + Math.sin(rot) * u + Math.cos(rot) * v;
        this.ruins.push({ x, z, h: 1.2 + r() * 3.6, r: 0.5 });
        this.addCollider(x, z, 0.6, 4);
      }
      for (let i = 0; i < 2; i++) this.crate(s.x + (r() - 0.5) * 5, s.z + (r() - 0.5) * 3, 2);
    }
    for (let i = 0; i < 9; i++) {
      const s = this.spot(3 + i * 3, 6.5 + i * 3.1, 2);
      this.springs.push(s);
    }
    const add = (n, type, lo, hi, charges, collide) => {
      for (let i = 0; i < n; i++) {
        let s = this.spot(lo, hi, 1.6);
        if (type === 'giant' || type === 'cypress' || type === 'coral') for (let t = 0; t < 8 && this.wood(s.x, s.z) < 0.35 + r() * 0.3; t++) s = this.spot(lo, hi, 1.6);
        if (Math.hypot(s.x, s.z) < 20) continue;
        const size = 0.75 + r() * 0.6;
        this.nodes.push({ ...s, type, charges, size, rot: r() * 6.28, id: this.nodes.length });
        if (collide) this.addCollider(s.x, s.z, collide * size, type === 'rock' ? 1.6 : type === 'giant' ? 40 : 6);
      }
    };
    const m = this.arena.mix;
    add(m.giant, 'giant', 2.6, 31, 5, 1.35);
    add(m.cypress, 'cypress', 2.2, 33, 2, 0.45);
    add(m.coral, 'coral', 1.6, 31, 2, 0.45);
    add(m.rock, 'rock', 0.8, 34, 2, 1.0);
    add(m.fibre, 'fibre', 1.5, 34, 1, 0);
    add(m.herb, 'herb', 5, 34, 1, 0);
    add(m.fruit, 'fruit', 2, 34, 1, 0);
    for (let i = 0; i < 18; i++) { const s = this.spot(2, 31, 1); this.crate(s.x, s.z, 1); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28 + 0.5; this.crate(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 3); }
  }
  // The Breakwater: a curl of leaning slabs on levelled ground, with the best supplies inside. The sea takes it in time.
  breakwater(angle) {
    const s = this.shore(angle, 1.6), d = Math.hypot(s.x, s.z), k = (d - 48) / d, x = s.x * k, z = s.z * k, Y = 6.4, R = 36;
    // Level the ground, easing back into the slopes around it, and settle whatever stood on the edges.
    const was = [...this.nodes, ...this.ruins, ...this.towers, ...this.crates, ...this.springs, ...this.colliders].map(o => [o, this.height(o.x, o.z)]);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const q = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z); if (q < 54) { const m = smooth(54, R, q), n = j * (N + 1) + i; this.h[n] = this.h[n] * (1 - m) + Y * m; } }
    for (const [o, h] of was) { const up = this.height(o.x, o.z) - h; if ('y' in o) o.y += up; if ('top' in o) o.top += up; }
    const clear = o => Math.hypot(o.x - x, o.z - z) > R;
    this.nodes = this.nodes.filter(clear); this.ruins = this.ruins.filter(clear); this.towers = this.towers.filter(clear); this.crates = this.crates.filter(clear); this.springs = this.springs.filter(clear); this.colliders = this.colliders.filter(clear); for (const [q, g] of this.grid) this.grid.set(q, g.filter(clear));
    this.hub = { x, z, y: Y, turn: angle };
    const at = (a, r) => [x + Math.sin(a) * r, z + Math.cos(a) * r];
    // Nine slabs, each taller and closer in than the last, like a wave winding up to break.
    this.fins = []; for (let i = 0; i < 9; i++) { const a = angle + i * 0.68, r = 11.4 - i * 0.24, [u, v] = at(a, r); this.fins.push({ x: u, z: v, a, h: 2.8 + i * 0.75, r: 1.9 }); for (const e of [-1.05, 1.05]) this.addCollider(u + Math.cos(a) * e, v - Math.sin(a) * e, 0.85, 3 + i * 0.7); }
    this.addCollider(x, z, 1, 9);
    for (let i = 0; i < 5; i++) this.crate(...at(angle + i * 1.257, 3.4), 3);
    for (let i = 0; i < 5; i++) this.crate(...at(angle + 0.5 + i * 1.257, 7), 2);
    // Loose supplies: a scatter around it, and more lying about the woods.
    for (let i = 0; i < 18; i++) this.drop(...at(this.r() * 6.283, 14 + this.r() * 8));
    for (let i = 0; i < 46; i++) { const q = this.spot(3, 32, 1); this.drop(q.x, q.z); }
    this.raiseCrags();
  }
  // Where the hatches open: an even circle, everyone the same distance from the middle.
  hatch(n) { const h = this.hub, a = h.turn + 0.13 + n * Math.PI / 12, r = 27; return { x: h.x + Math.sin(a) * r, z: h.z + Math.cos(a) * r }; }
  populateHall() {
    const P = (id, label, act, x, z) => { this.posts.push({ id, label, act, x, z, y: 4 }); this.addCollider(x, z, 0.8, 4); };
    P('sail', 'Hovercraft', 'Start a match', 0, -18.5); P('chart', 'Match setup', 'Choose your arena and class', -9, -9); P('perks', 'Perks', 'Choose your perks', 9, -9);
    P('board', 'Challenges', 'Read the challenges', -13, 4); P('mirror', 'Clothes', 'Change your clothes', 13, 4); P('islet', 'Training', 'Go down to train', 0, 19);
    this.addCollider(0, -3, 4.9, 4); this.piers = [[-15, -15.5], [15, -15.5], [-15, 14], [15, 14]]; for (const [x, z] of this.piers) this.addCollider(x, z, 2.3, 17);
    for (const p of this.posts) if (p.id !== 'sail' && p.id !== 'islet') { const d = Math.hypot(p.x, p.z), k = 1 + 1.9 / d; for (const e of [-1.2, 1.2]) this.addCollider(p.x * k + (p.z / d) * e, p.z * k - (p.x / d) * e, 0.85, 8); }
  }
  populateYard() {
    const ids = ['knife', 'hatchet', 'spear', 'cutlass', 'twins', 'maul', 'glaive', 'trident', 'mace', 'axe', 'bow', 'darts'];
    ids.forEach((weapon, i) => { const a = -Math.PI / 2 + (i - (ids.length - 1) / 2) * 0.17, x = Math.cos(a) * 15, z = Math.sin(a) * 15 + 6; this.crates.push({ kind: 'rack', weapon, x, z, y: 4, inv: weapon === 'bow' ? { arrows: 15 } : weapon === 'darts' ? { darts: 10 } : {}, open: false, tier: 1, rot: Math.atan2(-x, -z - 6) }); });
this.posts.push({ id: 'trial', act: 'Start the target trial', x: 7, z: 9, y: 4 }, { id: 'spar', act: 'Call a sparring partner', x: -7, z: 9, y: 4 }, { id: 'waves', act: 'Start the wave fight', x: -15.5, z: 13.5, y: 4 }, { id: 'range', act: 'Start the archery range', x: -20.6, z: 10, y: 4 }, { id: 'creep', act: 'Start the stealth run', x: 15.5, z: 13.5, y: 4 });
    for (const p of this.posts) this.addCollider(p.x, p.z, 0.5, 3);
    // Eight pillars, and the old filter bed that has gone to seed: growth in three patches with bare strips between.
    this.pillars = []; for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2, x = Math.sin(a) * 25.4, z = Math.cos(a) * 25.4; this.pillars.push([x, z, a]); this.addCollider(x, z, 1.7, 9); }
    this.bed = { x0: 13.5, x1: 21.5, rows: [[4.5, 11], [-2, 2.2], [-8, -4.4]] };
  }
  drop(x, z) {
    const r = this.r(), c = { x, z, y: this.height(x, z), kind: 'drop', tier: 1, inv: {}, open: false, rot: this.r() * 6.28 };
    const q = this.r(); if (q < 0.12) c.bag = this.r() < 0.7 ? 1 : 2; else if (q < 0.19) c.coat = true;
    else if (r < 0.24) c.weapon = ['knife', 'knife', 'hatchet', 'spear'][Math.floor(this.r() * 4)];
    else { const [k, n] = [['food', 1], ['skin', 1], ['bandage', 1], ['arrows', 4], ['darts', 3], ['wood', 2], ['fibre', 2], ['tonic', 1]][Math.floor(this.r() * 8)]; c.inv[k] = n; }
    this.crates.push(c);
  }
  crate(x, z, tier) {
    const r = this.r, inv = {}, c = { x, z, y: this.height(x, z), kind: 'crate', tier, inv, open: false, rot: r() * 6.28 };
    const give = (k, n) => (inv[k] = (inv[k] || 0) + n);
    if (r() < 0.65) give('food', 1); if (r() < 0.6) give('skin', 1);
    if (r() < 0.25 + tier * 0.15) give('bandage', 1);
    const roll = r();
    if (tier === 3) c.weapon = ['cutlass', 'bow', 'glaive', 'maul', 'twins', 'trident', 'mace', 'axe'][Math.floor(r() * 8)];
    else if (roll < 0.5 + tier * 0.12) c.weapon = r() < 0.09 * tier ? ['cutlass', 'glaive', 'maul', 'twins', 'trident', 'mace', 'axe'][Math.floor(r() * 7)] : ['knife', 'knife', 'hatchet', 'spear', 'bow'][Math.floor(r() * 5)];
    if (c.weapon === 'bow' || r() < 0.25) give('arrows', 4 + Math.floor(r() * 5));
    if (r() < 0.05 + tier * 0.07) c.armour = 60;
    if (r() < [0, 0.14, 0.4, 0.6][tier]) c.bag = Math.min(3, tier - 1 + (r() < 0.5 ? 1 : 0)) || 1; if (r() < 0.05 + tier * 0.05) c.coat = true;
    if (r() < 0.35) give('fibre', 2);
    if (r() < 0.2) give('snare', 1); if (r() < 0.22) give('tonic', 1); if (r() < 0.16) give('darts', 5);
    this.crates.push(c);
  }
  shore(angle, level) {
    for (let d = 210; d > 4; d -= 1.5) {
      const x = Math.cos(angle) * d, z = Math.sin(angle) * d;
      if (this.height(x, z) > level) return { x, z };
    }
    return { x: 4, z: 4 };
  }
}
