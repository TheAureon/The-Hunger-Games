// The crossing: everyone in the match sits face to face in the cabin of the hovercraft Long Patience until the bow ramp drops.
import * as THREE from 'three';
import { Person, part as solid, crate } from './models.js';
const part = (g, kind, args, color, x, y, z, o) => solid(g, kind, args, color, x, y, z, { roughness: 0.55, ...o }); // clean, machined surfaces

export const RIDE = 17, GATE = 13, HORN = GATE - 1.9, LOOKS_LEFT = 3;
const WL = { thigh: [0.25, 0.46, 0.26, 0.035, 1.08], shin: [0.23, 0.42, 0.24, 0.035, 1.05], boot: [0.26, 0.2, 0.38, 0.04, 0.88] }; // legs of a seated fighter
const FACE = -Math.PI / 2, SEAT = 0.92; // you sit on the port bench, looking across
const TALK = {
  steadfast: ['When the ramp drops, bend your knees. The first step is the deep one.', 'My daughter tied this scarf. I mean to bring it home.', 'If you see me out there, I will not lie to you.'],
  wary: ['Do not look at me. Please.', 'I counted the seats on the way in. There are none for the journey back.', 'I am not staying out in the open. Not for a second.'],
  proud: ['Look around. I only need to remember one of these faces, and it is mine.', 'You are sitting in front of the winner. Enjoy the view.', 'Run for the Breakwater. I would like the company.'],
  opportunist: ['Two of us could empty the Breakwater before the rest find their feet.', 'Everyone here has a price. Mine is very reasonable.', 'You look useful. That is a compliment.'],
};
const NOD = { steadfast: 'Good. That makes two of us with some sense.', wary: 'You mean that? All right. All right.', proud: 'Save it.', opportunist: 'Now that is how friends begin.' };
const STARE = { steadfast: 'So be it. I will find you.', wary: 'I will stay out of your way. I swear.', proud: 'Finally. Somebody worth the trouble.', opportunist: 'Oh, you will regret that.' };
const pickOne = l => l[Math.floor(Math.random() * l.length)];

export class Ride {
  constructor(sim, look) {
    this.sim = sim; this.t = 0; this.left = LOOKS_LEFT; this.done = new Set(); this.say = null; this.sayT = 0; this.sayFor = 0; this.events = []; this.beat = 0; this.lurch = 0; this.flash = 0; this.target = null;
    const s = (this.scene = new THREE.Scene()); s.background = new THREE.Color('#07090a'); s.fog = new THREE.Fog('#0a1114', 5, 17);
    s.add(new THREE.HemisphereLight('#a9c0c8', '#3a3a3c', 1.1)); const H = (this.hull = new THREE.Group()); s.add(H); this.build(H);
    const seats = []; for (let i = 0; i < 12; i++) for (const side of [-1, 1]) if (i !== 5 || side > 0) seats.push([side, i]);
    const rivals = sim.actors.slice(1), order = rivals.map((_, i) => i).sort(() => Math.random() - 0.5);
    this.folk = [this.seat(sim.player, 0, -1, 5, look), ...order.map((r, k) => this.seat(rivals[r], r + 1, ...seats[k]))]; const me = this.folk[0]; me.p.head.visible = false; this.eye = new THREE.Vector3(me.x + 0.16, 1.42, me.z);
  }
  seat(a, i, side, n, look = null) {
    const p = new Person(i, look), z = (n - 5.5) * SEAT, x = side * 1.72, yaw = side < 0 ? FACE : -FACE; p.root.position.set(x, 0, z); p.root.rotation.y = yaw; p.legL.visible = p.legR.visible = p.vest.visible = false; p.body.position.y = 0.64; p.body.scale.set(0.7, 0.92, 0.8); this.hull.add(p.root);
    const cloth = i % 2 ? '#2a2725' : '#1f2a2f'; for (const k of [-0.145, 0.145]) { part(p.root, 'cut', WL.thigh, cloth, k, 0.58, -0.24).rotation.x = Math.PI / 2; part(p.root, 'cut', WL.shin, cloth, k, 0.36, -0.46); part(p.root, 'cut', WL.boot, '#1c1815', k, 0.1, -0.5); }
    return { a, p, x, z, yaw, side, seed: Math.random() * 9, gaze: 0, gazeT: Math.random() * 5, act: null, actT: 0 };
  }
  build(H) {
    const D = '#1f272b', P = '#c3cacc', Q = '#9ba5a9', O = '#dbe3e4';
    // Black deck, pale panels, thick frames, a seam of light and a grab rail.
    for (let i = -5; i <= 5; i++) part(H, 'box', [0.5, 0.1, 12.6], i % 2 ? '#22292d' : '#1c2327', i * 0.52, -0.05, 0, { metalness: 0.4, roughness: 0.6 });
    for (const s of [-1, 1]) {
      part(H, 'box', [0.1, 1.15, 12.8], Q, s * 2.45, 0.55, 0); part(H, 'box', [0.1, 0.62, 12.8], P, s * 2.45, 2.02, 0); const u = part(H, 'box', [0.1, 0.8, 12.8], Q, s * 2.2, 2.52, 0); u.rotation.z = s * 0.72;
      part(H, 'box', [0.03, 0.06, 12.6], '#eafcfa', s * 2.38, 1.06, 0, { emissive: '#d8f4f2', emissiveIntensity: 1.7 }); part(H, 'box', [0.62, 0.07, 11.6], '#20282c', s * 1.86, 0.5, 0); part(H, 'box', [0.06, 0.42, 11.6], D, s * 1.62, 0.25, 0); part(H, 'cyl', [0.026, 0.026, 11.6, 6], O, s * 1.95, 1.78, 0).rotation.x = Math.PI / 2;
      for (let i = 0; i <= 8; i++) { const z = -6 + i * 1.5; part(H, 'box', [0.3, 2.4, 0.42], Q, s * 2.36, 1.15, z); const k = part(H, 'box', [0.34, 1, 0.42], D, s * 2.14, 2.5, z); k.rotation.z = s * 0.72; part(H, 'box', [0.04, 0.6, 0.04], D, s * 1.95, 2.06, z); }
      part(H, 'cyl', [0.07, 0.07, 12.6, 6], '#8d979b', s * 1.3, 2.72, 0).rotation.x = Math.PI / 2; part(H, 'cyl', [0.035, 0.035, 12.6, 5], O, s * 1.05, 2.74, 0).rotation.x = Math.PI / 2;
    }
    part(H, 'box', [3.9, 0.1, 12.8], P, 0, 2.84, 0); for (let i = 0; i <= 8; i++) part(H, 'box', [3.8, 0.3, 0.42], Q, 0, 2.7, -6 + i * 1.5);
    // Long salt-streaked windows with the sea tearing past.
    this.ports = []; this.streaks = []; for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const g = new THREE.Group(); g.position.set(s * 2.5, 1.42, -5.25 + i * 1.5); g.rotation.y = -s * Math.PI / 2; H.add(g); const m = new THREE.Mesh(PANE, new THREE.MeshBasicMaterial({ color: '#4d6a76' })); g.add(m); this.ports.push(m); for (let j = 0; j < 4; j++) { const q = new THREE.Mesh(STREAK, new THREE.MeshBasicMaterial({ color: '#cfe3e8', transparent: true, opacity: 0.4 })); q.position.set(0, -0.24 + j * 0.13 + Math.random() * 0.05, 0.02); q.userData = { s, v: 5 + Math.random() * 7, p: Math.random() * 2 }; g.add(q); this.streaks.push(q); } }
    // Engine bulkhead: a fan turning behind its grille, with stores lashed in front.
    part(H, 'box', [5.2, 3.2, 0.12], Q, 0, 1.3, 6.55); part(H, 'cyl', [1.02, 1.02, 0.1, 18], '#14191b', 0, 1.65, 6.46).rotation.x = Math.PI / 2; part(H, 'torus', [1.02, 0.08, 5, 20], O, 0, 1.65, 6.38);
    this.fan = new THREE.Group(); this.fan.position.set(0, 1.65, 6.36); H.add(this.fan); for (let i = 0; i < 5; i++) { const b = part(this.fan, 'box', [0.26, 0.9, 0.03], '#8d979b', 0, 0, 0); b.rotation.z = i * 1.2566; b.translateY(0.5); } for (let i = -3; i <= 3; i++) part(H, 'box', [0.03, 2, 0.03], D, i * 0.28, 1.65, 6.26);
    [[-1, 2, 5.6], [0.95, 1, 5.7]].forEach(([x, t, z], i) => { const c = crate(t, 'crate'); c.position.set(x, 0, z); c.rotation.y = i * 1.3; c.scale.setScalar(0.62); H.add(c); });
    // The bow ramp, hinged at the deck, the warning lamp over it, and grey daylight beyond.
    for (const s of [-1, 1]) part(H, 'box', [1.2, 3.2, 0.16], Q, s * 2, 1.3, -6.35); part(H, 'box', [5, 0.7, 0.16], Q, 0, 2.6, -6.35);
    this.gate = new THREE.Group(); this.gate.position.set(0, 0, -6.33); H.add(this.gate); part(this.gate, 'box', [2.85, 2.25, 0.1], P, 0, 1.12, 0, { metalness: 0.4, roughness: 0.6 }); for (let i = 0; i < 8; i++) { const h = part(this.gate, 'box', [0.36, 0.22, 0.02], i % 2 ? '#e0b23c' : '#1c2022', i * 0.36 - 1.26, 0.2, 0.06); h.castShadow = false; } for (const y of [0.8, 1.7]) part(this.gate, 'box', [2.7, 0.12, 0.07], D, 0, y, 0.07);
    this.alarm = part(H, 'ico', [0.1, 1], '#ff5a3a', 0, 2.52, -6.18, { emissive: '#ff2a10', emissiveIntensity: 0.4 }); this.alarm.material = this.alarm.material.clone(); this.red = new THREE.PointLight('#ff3a1c', 0, 14, 1.2); this.red.position.set(0, 2.3, -5.6); H.add(this.red);
    this.dawn = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), new THREE.MeshBasicMaterial({ color: '#b9d2d6', fog: false })); this.dawn.position.set(0, 1.5, -13); this.dawn.visible = false; this.scene.add(this.dawn);
    this.day = new THREE.PointLight('#d3ecf2', 0, 16, 1.1); this.day.position.set(0, 1.5, -6.8); this.scene.add(this.day);
    // Caged strip lamps down the middle of the roof.
    this.lamps = [-3.9, 0.3, 4.1].map(z => { const m = part(H, 'box', [0.16, 0.07, 1.3], '#f2fdfc', 0, 2.6, z, { emissive: '#d8f4f2', emissiveIntensity: 2.4 }); m.material = m.material.clone(); for (const k of [-0.5, 0, 0.5]) part(H, 'box', [0.24, 0.1, 0.03], D, 0, 2.62, z + k); const l = new THREE.PointLight('#e2f3f4', 7, 8, 1.4); l.position.set(0, 2.45, z); H.add(l); return { m, l }; });
  }
  // Everyone across from you, nearest the middle of your view first.
  find(cam) {
    if (this.t > GATE) return null; const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), v = new THREE.Vector3(); let best = null, bd = 0.2;
    for (const o of this.folk.slice(1)) { v.set(o.x, 1.3, o.z).sub(this.eye); const L = v.length(), a = Math.acos(Math.min(1, v.dot(f) / L)) - 0.12 / L; if (L > 0.9 && a < bd) { bd = a; best = o; } }
    return best;
  }
  speak(o, text) { this.say = o.a; this.text = text; this.sayT = 3.6; this.sayFor = this.t; o.gaze = 1; o.gazeT = 4; }
  gesture(kind) {
    const o = this.target; if (!o || this.left < 1 || this.done.has(o)) return null;
    this.done.add(o); this.left--; const r = this.sim.greet(o.a, kind); o.act = kind === 'nod' ? (o.a.trait === 'proud' ? 'scoff' : 'nod') : o.a.trait === 'wary' ? 'shrink' : 'lean'; o.actT = 2.2; o.mark = kind;
    this.speak(o, (kind === 'nod' ? NOD : STARE)[o.a.trait]); return r;
  }
  update(dt, view) {
    const t = (this.t += dt), roll = Math.sin(t * 0.9) * 0.022 + Math.sin(t * 2.3) * 0.01, cam = view.camera, open = Math.max(0, Math.min(1, (t - GATE) / 1.6));
    this.sayT -= dt; if (this.sayT <= 0) this.say = null;
    const step = (at, f) => { if (t >= at && t - dt < at) f(); };
    for (const at of [6.5]) step(at, () => { this.lurch = 1; this.flash = 1; this.events.push('thunder'); });
    for (const at of [3, 8.5]) step(at, () => { if (this.say) return; const l = this.folk.slice(1).filter(o => o.side > 0 && Math.abs(o.z - this.eye.z) < 3 && !o.spoke && !this.done.has(o)); if (l.length) { const o = pickOne(l); o.spoke = true; this.speak(o, pickOne(TALK[o.a.trait])); } });
    for (const at of [HORN, HORN + 0.9]) step(at, () => this.events.push('klaxon')); step(GATE, () => this.events.push('gate')); if ((this.beat -= dt) < 0) { this.beat = 0.45; this.events.push(t > GATE + 1 ? 'idle' : 'engine'); }
    this.lurch = Math.max(0, this.lurch - dt * 0.8); this.flash = Math.max(0, this.flash - dt * 1.8);
    const jolt = Math.sin(t * 17) * this.lurch * this.lurch * 0.05; this.hull.rotation.z = roll + jolt; this.hull.rotation.x = Math.sin(t * 0.52) * 0.018;
    this.hull.position.y = Math.sin(t * 61) * 0.0022 + Math.sin(t * 3.1) * 0.012; // engine shiver, and the skirt riding the swell
    const cut = this.lurch > 0.35 && Math.sin(t * 40) > 0 ? 0.25 : 1; for (const { m, l } of this.lamps) { l.intensity = 7 * cut; m.material.emissiveIntensity = 2.4 * cut; }
    const warn = t > HORN ? 0.5 + 0.5 * Math.sin((t - HORN) * 9) : 0; this.alarm.material.emissiveIntensity = 0.4 + warn * 5; this.red.intensity = warn * 22 * (1 - open); this.fan.rotation.z += dt * 17;
    for (const q of this.streaks) { const u = q.userData; u.p = (u.p + dt * u.v * (1 - open * 0.95)) % 2; q.position.x = (u.p - 1) * -u.s * 0.72; q.visible = Math.abs(q.position.x) < 0.5; }
    for (const m of this.ports) m.material.color.set('#4d6a76').lerp(WHITE, this.flash);
    this.gate.rotation.x = -1.5 * open * open * (3 - 2 * open); this.dawn.visible = open > 0; this.day.intensity = open * 16;
    // Camera: your own seat, swaying half as much as the craft.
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
    if (o.gaze === 1 || this.t > HORN) { const q = this.t > HORN ? { x: 0, z: -7 } : this.eye, d = Math.atan2(-(q.x - o.x), -(q.z - o.z)) - o.yaw; turn = Math.max(-1.15, Math.min(1.15, Math.atan2(Math.sin(d), Math.cos(d)))); nod = 0; } else if (o.gaze === 2) turn = o.side2 || 0; else nod -= 0.32;
    if (o.act === 'nod') nod = -0.35 * Math.max(0, Math.sin(o.actT * 7)); if (o.act === 'lean') { lean = -0.5; r = l = 0.6; nod = 0.4; } if (o.act === 'shrink') { lean = -0.6; turn = 1; nod = -0.5; } if (o.act === 'scoff') { turn = -0.9; nod = 0.25; }
    to(p.body, 'x', lean + b * 0.02 + this.lurch * 0.1); to(p.body, 'z', -roll * 1.5 * o.side); if (!me) { to(p.head, 'y', turn); to(p.head, 'x', nod - lean * 0.6); }
    if (me) { r = l = 0.62; rz = -0.12; lz = 0.12; } to(p.armR, 'x', r + b * 0.02); to(p.armL, 'x', l + b * 0.02); to(p.armR, 'z', rz); to(p.armL, 'z', lz);
  }
}
const Z = new THREE.Vector3(0, 0, 1), WHITE = new THREE.Color('#f4fbff'), PANE = new THREE.PlaneGeometry(1.28, 0.6), STREAK = new THREE.PlaneGeometry(0.34, 0.012); // the craft rolls about its length
export const skill = a => ({ steadfast: 'Keeps promises', wary: 'Hides and runs', proud: 'Looks for fights', opportunist: 'Turns on friends' })[a.trait];
