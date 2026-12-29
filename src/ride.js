// The crossing: everyone in the match sits face to face in the hold of the Long Patience until the bow gate drops.
import * as THREE from 'three';
import { Person, part, crate } from './models.js';

export const RIDE = 32, GATE = 26.5, LOOKS_LEFT = 3;
const FACE = -Math.PI / 2, SEAT = 0.92; // you sit on the port bench, looking across
const TALK = {
  steadfast: ['When the gate drops, bend your knees. The first step is the deep one.', 'My daughter tied this scarf. I mean to bring it home.', 'If you see me out there, I will not lie to you.'],
  wary: ['Do not look at me. Please.', 'I counted the lamps on the way in. Twenty-four. It was always twenty-four.', 'I am not staying on that beach. Not for a second.'],
  proud: ['Look around. I only need to remember one of these faces, and it is mine.', 'You are sitting in front of the winner. Enjoy the view.', 'Run for the wreck. I would like the company.'],
  opportunist: ['Two of us could empty that wreck before the rest find their feet.', 'Everyone here has a price. Mine is very reasonable.', 'You look useful. That is a compliment.'],
};
const NOD = { steadfast: 'Good. That makes two of us with some sense.', wary: 'You mean that? All right. All right.', proud: 'Save it.', opportunist: 'Now that is how friends begin.' };
const STARE = { steadfast: 'So be it. I will find you.', wary: 'I will stay out of your way. I swear.', proud: 'Finally. Somebody worth the trouble.', opportunist: 'Oh, you will regret that.' };
const pickOne = l => l[Math.floor(Math.random() * l.length)];

export class Ride {
  constructor(sim, look) {
    this.sim = sim; this.t = 0; this.left = LOOKS_LEFT; this.done = new Set(); this.say = null; this.sayT = 0; this.sayFor = 0; this.events = []; this.beat = 0; this.lurch = 0; this.flash = 0; this.target = null;
    const s = (this.scene = new THREE.Scene()); s.background = new THREE.Color('#05090b'); s.fog = new THREE.Fog('#0a1114', 5, 17);
    s.add(new THREE.HemisphereLight('#8fb0c0', '#3a3230', 1.15)); const H = (this.hull = new THREE.Group()); s.add(H); this.build(H);
    const seats = []; for (let i = 0; i < 12; i++) for (const side of [-1, 1]) if (i !== 5 || side > 0) seats.push([side, i]);
    const rivals = sim.actors.slice(1), order = rivals.map((_, i) => i).sort(() => Math.random() - 0.5);
    this.folk = [this.seat(sim.player, 0, -1, 5, look), ...order.map((r, k) => this.seat(rivals[r], r + 1, ...seats[k]))]; const me = this.folk[0]; me.p.head.visible = false; this.eye = new THREE.Vector3(me.x + 0.16, 1.42, me.z);
  }
  seat(a, i, side, n, look = null) {
    const p = new Person(i, look), z = (n - 5.5) * SEAT, x = side * 1.72, yaw = side < 0 ? FACE : -FACE; p.root.position.set(x, 0, z); p.root.rotation.y = yaw; p.legL.visible = p.legR.visible = p.vest.visible = false; p.body.position.y = 0.64; this.hull.add(p.root);
    const cloth = i % 2 ? '#2a2725' : '#1f2a2f'; for (const k of [-0.13, 0.13]) { const t = part(p.root, 'cyl', [0.1, 0.085, 0.46, 6], cloth, k, 0.58, -0.24); t.rotation.x = Math.PI / 2; part(p.root, 'cyl', [0.085, 0.07, 0.5, 6], cloth, k, 0.32, -0.46); part(p.root, 'box', [0.13, 0.1, 0.26], '#2b2020', k, 0.07, -0.51); }
    return { a, p, x, z, yaw, side, seed: Math.random() * 9, gaze: 0, gazeT: Math.random() * 5, act: null, actT: 0 };
  }
  build(H) {
    const D = '#2b2119', B = '#4a3726', C = '#3c2d20';
    for (let i = -6; i <= 6; i++) part(H, 'box', [0.44, 0.1, 12.6], i % 2 ? B : '#443222', i * 0.45, -0.05, 0);
    for (let k = 0; k <= 16; k++) { const a = -0.28 + (k / 16) * (Math.PI + 0.56), m = part(H, 'box', [0.7, 0.09, 12.8], k % 2 ? C : '#35281d', Math.cos(a) * 2.62, 1.12 + Math.sin(a) * 1.62, 0); m.rotation.z = Math.atan2(Math.cos(a) * 1.62, -Math.sin(a) * 2.62); }
    for (let i = 0; i <= 8; i++) { const z = -6 + i * 1.5, r = part(H, 'torus', [1, 0.045, 5, 20, Math.PI + 0.5], D, 0, 1.12, z); r.rotation.z = -0.25; r.scale.set(2.55, 1.56, 2.6); if (i % 2) part(H, 'box', [4.4, 0.16, 0.2], D, 0, 2.42, z); }
    for (const s of [-1, 1]) { part(H, 'box', [0.62, 0.08, 11.6], '#5a4430', s * 1.86, 0.5, 0); part(H, 'box', [0.06, 0.42, 11.6], C, s * 1.62, 0.25, 0); part(H, 'cyl', [0.022, 0.022, 11.6, 5], '#b9a274', s * 1.95, 1.72, 0).rotation.x = Math.PI / 2; }
    this.ports = []; for (const s of [-1, 1]) for (const z of [-3.75, -0.75, 2.25]) { const g = new THREE.Group(); g.position.set(s * 2.46, 1.62, z); g.rotation.y = -s * Math.PI / 2; H.add(g); part(g, 'torus', [0.2, 0.045, 5, 12], '#8a6a34', 0, 0, 0.04, { metalness: 0.6, roughness: 0.4 }); const m = new THREE.Mesh(new THREE.CircleGeometry(0.19, 14), new THREE.MeshBasicMaterial({ color: '#29404b' })); m.position.z = 0.045; g.add(m); this.ports.push(m); }
    // Stern bulkhead with stores stacked against it.
    part(H, 'box', [5.4, 3.4, 0.15], C, 0, 1.2, 6.35); [[-0.9, 2, 5.4], [0.5, 1, 5.5], [-0.1, 3, 4.75]].forEach(([x, t, z], i) => { const c = crate(t, 'crate'); c.position.set(x, 0, z); c.rotation.y = i * 1.3; c.scale.setScalar(0.72); H.add(c); }); for (const [x, y] of [[1.15, 0.36], [1.25, 1.05]]) part(H, 'cyl', [0.27, 0.27, 0.68, 9], '#5d4430', x, y, 5.7);
    this.bell = new THREE.Group(); this.bell.position.set(0, 2.5, 5.3); H.add(this.bell); part(this.bell, 'cyl', [0.09, 0.2, 0.26, 9], '#b08a3e', 0, -0.32, 0, { metalness: 0.7, roughness: 0.35 });
    // The bow gate, hinged at the floor, and the grey dawn behind it.
    for (const s of [-1, 1]) part(H, 'box', [1.3, 3.4, 0.16], C, s * 2.05, 1.2, -6.35); part(H, 'box', [5.4, 0.7, 0.16], C, 0, 2.55, -6.35);
    this.gate = new THREE.Group(); this.gate.position.set(0, 0, -6.33); H.add(this.gate); for (let i = -3; i <= 3; i++) part(this.gate, 'box', [0.4, 2.2, 0.1], i % 2 ? '#4f3b29' : '#5a4430', i * 0.41, 1.1, 0); for (const y of [0.45, 1.7]) part(this.gate, 'box', [2.85, 0.16, 0.07], '#6d7f86', 0, y, 0.08);
    this.dawn = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), new THREE.MeshBasicMaterial({ color: '#b9d2d6', fog: false })); this.dawn.position.set(0, 1.5, -13); this.dawn.visible = false; this.scene.add(this.dawn);
    this.day = new THREE.PointLight('#d3ecf2', 0, 16, 1.1); this.day.position.set(0, 1.5, -6.8); this.scene.add(this.day);
    this.lamps = [-3.9, 0.3, 4.1].map((z, i) => { const g = new THREE.Group(); g.position.set(0, 2.55, z); H.add(g); part(g, 'cyl', [0.012, 0.012, 0.5, 4], D, 0, -0.25, 0); part(g, 'cyl', [0.1, 0.13, 0.05, 7], '#2a3236', 0, -0.5, 0); part(g, 'ico', [0.085, 1], '#ffd08a', 0, -0.62, 0, { emissive: '#ffae4a', emissiveIntensity: 3 }); part(g, 'cyl', [0.12, 0.12, 0.04, 7], '#2a3236', 0, -0.75, 0); const l = new THREE.PointLight('#ffcb92', 6, 8, 1.5); l.position.y = -0.68; g.add(l); g.userData = { l, i }; return g; });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(3, 12), new THREE.MeshStandardMaterial({ color: '#29474c', roughness: 0.5, metalness: 0.1, transparent: true, opacity: 0.5 })); this.water.rotation.order = 'ZXY'; this.water.rotation.x = -Math.PI / 2; this.water.position.y = 0.01; H.add(this.water);
  }
  // Everyone across from you, nearest the middle of your view first.
  find(cam) {
    if (this.t > GATE) return null; const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), v = new THREE.Vector3(); let best = null, bd = 0.2;
    for (const o of this.folk.slice(1)) { v.set(o.x, 1.3, o.z).sub(this.eye); const L = v.length(), a = Math.acos(Math.min(1, v.dot(f) / L)) - 0.12 / L; if (L > 0.9 && a < bd) { bd = a; best = o; } }
    return best;
  }
  speak(o, text) { this.say = o.a; this.text = text; this.sayT = 4.6; this.sayFor = this.t; o.gaze = 1; o.gazeT = 4; }
  gesture(kind) {
    const o = this.target; if (!o || this.left < 1 || this.done.has(o)) return null;
    this.done.add(o); this.left--; const r = this.sim.greet(o.a, kind); o.act = kind === 'nod' ? (o.a.trait === 'proud' ? 'scoff' : 'nod') : o.a.trait === 'wary' ? 'shrink' : 'lean'; o.actT = 2.2; o.mark = kind;
    this.speak(o, (kind === 'nod' ? NOD : STARE)[o.a.trait]); return r;
  }
  update(dt, view) {
    const t = (this.t += dt), roll = Math.sin(t * 0.75) * 0.055 + Math.sin(t * 1.9) * 0.014, cam = view.camera, open = Math.max(0, Math.min(1, (t - GATE) / 1.6));
    this.sayT -= dt; if (this.sayT <= 0) this.say = null;
    const step = (at, f) => { if (t >= at && t - dt < at) f(); };
    for (const at of [8.5, 19.5]) step(at, () => { this.lurch = 1; this.flash = 1; this.events.push('thunder'); });
    for (const at of [5.5, 12, 17.5, 22]) step(at, () => { if (this.say) return; const l = this.folk.slice(1).filter(o => o.side > 0 && Math.abs(o.z - this.eye.z) < 3 && !o.spoke && !this.done.has(o)); if (l.length) { const o = pickOne(l); o.spoke = true; this.speak(o, pickOne(TALK[o.a.trait])); } });
    step(24.6, () => this.events.push('bell')); step(GATE, () => this.events.push('gate')); if ((this.beat -= dt) < 0) { this.beat = 2.6 + Math.random() * 2.4; this.events.push('creak'); }
    this.lurch = Math.max(0, this.lurch - dt * 0.8); this.flash = Math.max(0, this.flash - dt * 1.8);
    const jolt = Math.sin(t * 17) * this.lurch * this.lurch * 0.05; this.hull.rotation.z = roll + jolt; this.hull.rotation.x = Math.sin(t * 0.52) * 0.018;
    for (const g of this.lamps) { const i = g.userData.i; g.rotation.z = -roll * 2.6 + Math.sin(t * 2.1 + i) * 0.05 - jolt * 5; g.rotation.x = Math.sin(t * 1.4 + i * 2) * 0.07; g.userData.l.intensity = 6 * (1 + Math.sin(t * 11 + i * 4) * 0.05 + Math.sin(t * 23 + i) * 0.04) * (1 - this.lurch * 0.45 * (Math.sin(t * 40) > 0 ? 1 : 0)); }
    this.bell.rotation.z = -roll * 3 + (t > 24.6 && t < 26.5 ? Math.sin(t * 13) * 0.5 : 0); this.water.rotation.z = 0; this.water.rotation.y = -roll * 0.5; for (const m of this.ports) m.material.color.set('#29404b').lerp(new THREE.Color('#e8f6ff'), this.flash);
    this.gate.rotation.x = -1.5 * open * open * (3 - 2 * open); this.dawn.visible = open > 0; this.day.intensity = open * 16;
    // Camera: your own seat, swaying half as much as the ship.
    if (open > 0) { view.yaw += ((t > GATE + 1 ? -0.05 : -0.3) - view.yaw) * Math.min(1, dt * 2.6); view.pitch += (0.02 - view.pitch) * Math.min(1, dt * 2.6); }
    view.yaw = Math.max(FACE - 1.3, Math.min(FACE + (open ? 1.6 : 1.3), view.yaw)); view.pitch = Math.max(-0.95, Math.min(0.6, view.pitch));
    const up = Math.max(0, Math.min(1, (t - GATE - 0.5) / 1.5)), rise = up * up * (3 - 2 * up), walk = Math.max(0, t - GATE - 2.2); // on your feet once the gate is down
    this.folk[0].p.root.visible = !up; cam.position.set(this.eye.x + rise * 1.3, this.eye.y + rise * 0.24 + Math.sin(t * 1.1) * 0.008 + jolt * 0.6 + Math.abs(Math.sin(walk * 5)) * 0.03, this.eye.z - walk * 0.85); cam.rotation.set(view.pitch, view.yaw, 0, 'YXZ'); cam.rotateOnWorldAxis(Z, roll * 0.45 + jolt * 0.5); if (Math.abs(cam.fov - 62) > 0.1) { cam.fov = 62; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld(); this.target = this.find(cam);
    for (const o of this.folk) this.sit(o, dt, t, roll);
  }
  sit(o, dt, t, roll) {
    const p = o.p, e = Math.min(1, dt * 5), to = (m, k, v) => { m.rotation[k] += (v - m.rotation[k]) * e; }, b = Math.sin(t * 1.6 + o.seed), me = o === this.folk[0];
    if ((o.gazeT -= dt) < 0) { o.gazeT = 2 + Math.random() * 5; const r = Math.random(); o.gaze = r < (o === this.target ? 0.75 : 0.12) ? 1 : r < 0.6 ? 0 : 2; o.side2 = Math.random() * 1.6 - 0.8; }
    if (o.actT > 0) o.actT -= dt; else o.act = null;
    let lean = -0.12, turn = 0, nod = 0.1, r = 0.72, l = 0.72, rz = 0.06, lz = -0.06; const T = me ? 'steadfast' : o.a.trait;
    if (T === 'wary') { lean = -0.42; r = l = 0.95; rz = -0.32; lz = 0.32; nod = 0.2; } if (T === 'proud') { lean = 0.06; r = l = 1.05; rz = -0.75; lz = 0.75; nod = -0.08; } if (T === 'opportunist') { lean = 0.02; r = 2.75; rz = 0.12; }
    if (o.gaze === 1 || this.t > GATE - 1.9) { const q = this.t > GATE - 1.9 ? { x: 0, z: -7 } : this.eye, d = Math.atan2(-(q.x - o.x), -(q.z - o.z)) - o.yaw; turn = Math.max(-1.15, Math.min(1.15, Math.atan2(Math.sin(d), Math.cos(d)))); nod = 0; } else if (o.gaze === 2) turn = o.side2 || 0; else nod -= 0.32;
    if (o.act === 'nod') nod = -0.35 * Math.max(0, Math.sin(o.actT * 7)); if (o.act === 'lean') { lean = -0.5; r = l = 0.6; nod = 0.4; } if (o.act === 'shrink') { lean = -0.6; turn = 1; nod = -0.5; } if (o.act === 'scoff') { turn = -0.9; nod = 0.25; }
    to(p.body, 'x', lean + b * 0.02 + this.lurch * 0.1); to(p.body, 'z', -roll * 1.5 * o.side); if (!me) { to(p.head, 'y', turn); to(p.head, 'x', nod - lean * 0.6); }
    if (me) { r = l = 0.62; rz = -0.12; lz = 0.12; } to(p.armR, 'x', r + b * 0.02); to(p.armL, 'x', l + b * 0.02); to(p.armR, 'z', rz); to(p.armL, 'z', lz);
  }
}
const Z = new THREE.Vector3(0, 0, 1); // the ship rolls about its length
export const skill = a => ({ steadfast: 'Keeps promises', wary: 'Hides and runs', proud: 'Looks for fights', opportunist: 'Turns on friends' })[a.trait];
