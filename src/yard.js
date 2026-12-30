// The Dry Basin, a drained water tank under the Sluice House: weapon racks, dummies, a sparring partner, a timed trial and a stealth run.
import { Sim, yawTo } from './sim.js';

// How far the watch-lamp reaches, and half the width of its light in radians. The light on the floor is drawn to match.
export const LAMP = { reach: 22, half: 0.95 };

export const TRIAL = { need: 12, time: 60, life: 7 };
// The archery range: ten arrows at three boards. A board pays its ring times its own multiplier.
export const RANGE = { arrows: 10, time: 60, line: 7, rings: [[0.3, 10], [0.7, 6], [1.2, 3]], medals: [['Bronze', 80, 30], ['Silver', 140, 60], ['Gold', 200, 100]] };
export const medal = n => RANGE.medals.filter(m => n >= m[1]).pop() || null;
export class Yard extends Sim {
  constructor(o) {
    super({ ...o, seed: 7, yard: true });
    const p = this.player; p.x = 0; p.z = 14; p.y = 4; p.yaw = 0; p.landing = { x: 0, z: 30, yaw: 0 };
    this.trial = null; this.creep = null; this.wave = null; this.range = null;
    this.butts = [{ x: -16.4, z: -1, m: 1 }, { x: -18.3, z: -8, m: 2, slide: 0.95 }, { x: -20.5, z: -15.5, m: 3 }].map(b => ({ ...b, x0: b.x, y: 5.7 }));
    this.watcher = { x: 17.5, z: -14.5, y: 4, yaw: Math.PI, lit: 0 }; this.goal = { x: 17.5, z: -6.6, y: 4 };
    [[-6, 0], [0, 1], [6, 0]].forEach(([x, z]) => this.prop('dummy', x, z, 90));
    [[-9, -20], [1.5, -22]].forEach(([x, z], i) => { const d = this.prop('dummy', x, z, 60); d.rail = { x, w: 5, s: 0.7 + i * 0.4 }; });
  }
  prop(kind, x, z, hp) { const b = { beast: true, kind, name: kind === 'dummy' ? 'Training dummy' : 'Target', id: kind + Math.random(), x, z, y: 4, yaw: 0, hp, max: hp, alive: true, speed: 0, born: this.time }; this.beasts.push(b); return b; }
  interact(a) {
    const i = super.interact(a);
    if (i?.o.id === 'trial' && !this.trial) { this.trial = { hits: 0, until: this.time + TRIAL.time, next: 0 }; this.emit('trialStart'); }
    if (i?.o.id === 'creep' && !this.creep) { this.creep = { seen: 0 }; this.emit('creepStart'); }
    if (i?.o.id === 'range' && !this.range) { this.range = { left: RANGE.arrows, score: 0, until: this.time + RANGE.time }; this.loose = []; this.addWeapon(a, 'bow', true); a.weapon = 'bow'; a.inv.arrows = RANGE.arrows; this.emit('rangeStart'); }
    if (i?.o.id === 'spar' && !this.wave && !this.actors.some(x => x.spar && x.alive)) this.callPartner();
    if (i?.o.id === 'waves' && !this.wave) { for (const x of this.actors) if (x.spar && x.alive) { x.alive = false; x.diedAt = this.time; } this.wave = { n: 0, next: this.time + 1 }; a.hp = 100; }
    return i;
  }
  // The watch-lamp swings to and fro. During a run it calls out anyone it holds in its light for a moment.
  watch(dt) {
    const w = this.watcher, p = this.player; w.yaw = Math.PI + Math.sin(this.time * 0.8) * 2.05; const c = this.creep; w.lit = Math.max(0, w.lit - dt); if (!c) return;
    if (p.z > 17 || p.x < 11) { this.creep = null; this.emit('creepEnd', { won: false, left: true }); return; }
    const d = Math.hypot(p.x - w.x, p.z - w.z), off = Math.atan2(Math.sin(yawTo(w, p) - w.yaw), Math.cos(yawTo(w, p) - w.yaw));
    c.seen = d < LAMP.reach && Math.abs(off) < LAMP.half && !(p.crouch && this.world.cover(p.x, p.z) > 0.5) ? c.seen + dt : Math.max(0, c.seen - dt * 2);
    if (c.seen > (p.crouch ? 0.25 : 0.1)) // someone on their feet is spotted sooner
    { w.lit = 1.5; this.creep = null; this.emit('creepEnd', { won: false }); }
    else if (Math.hypot(p.x - this.goal.x, p.z - this.goal.z) < 1.6) { this.creep = null; this.emit('creepEnd', { won: true }); }
  }
  // Six waves, each tougher than the last: one opponent, then two, then three.
  stepWaves() {
    const w = this.wave; if (!w) return; const foes = this.actors.filter(a => a.spar && a.alive);
    // They take turns: while one presses, the others circle and wait.
    if (foes.length) { const up = foes[Math.floor(this.time / 2.2) % foes.length]; for (const a of foes) if (a !== up && !a.attack) a.recoil = Math.max(a.recoil, 0.12); return; }
    if (!w.next) { if (w.n >= 6) { this.wave = null; this.emit('wavesEnd', { won: true, n: 6 }); return; } w.next = this.time + 2.5; const P = this.player; P.hp = Math.min(100, P.hp + 45); P.stam = 100; P.bleed = 0; return; }
    if (this.time < w.next) return; w.next = 0; w.n++; this.actors = this.actors.filter(a => !a.spar); this.emit('wave', { n: w.n });
    const n = [1, 1, 2, 2, 2, 3][w.n - 1], P = this.player; for (let k = 0; k < n; k++) { const t = Math.atan2(-P.x, -P.z) + (k - (n - 1) / 2) * 0.7, a = this.callPartner(Math.sin(t) * 9, Math.cos(t) * 9); a.pact = 'waves'; a.hp = 22 + w.n * 4; a.weapons = ['fists', ['knife', 'hatchet', 'spear', 'cutlass', 'twins', 'mace'][(w.n + k) % 6]]; }
  }
  callPartner(x = -9, z = 2) {
    const Actor = this.player.constructor, a = new Actor('Sparring partner', x, z);
    Object.assign(a, { y: 4, spar: true, trait: 'proud', aggr: 1, calling: 'diver', landing: { x: 0, z: 30, yaw: 0 }, weapons: ['fists', ['cutlass', 'spear', 'hatchet', 'twins'][Math.floor(Math.random() * 4)]] });
    a.yaw = yawTo(a, this.player); a.foes.set(this.player.id, 1e9); this.actors.push(a); this.emit('partner', { a }); return a;
  }
  // Nobody hits at full strength in the wave fight.
  damage(t, n, by, kind) { super.damage(t, this.wave && by?.spar ? n * 0.5 : n, by, kind); }
  kill(t, by) {
    if (t === this.player) { t.hp = 100; t.bleed = t.poison = 0; for (const a of this.actors) if (a.spar) { a.alive = false; a.diedAt = this.time; } if (this.wave) { this.emit('wavesEnd', { won: false, n: this.wave.n }); this.wave = null; } else this.emit('yardDown'); return; }
    t.alive = false; t.diedAt = this.time;
    if (t.kind === 'fish') { if (this.trial && by) { this.trial.hits++; this.emit('fish'); } } else if (t.spar) this.emit('partnerDown');
  }
  shoot(a, dir, charge) {
    const r = this.range, ok = super.shoot(a, dir, charge); if (ok && r && a === this.player && a.weapon === 'bow') { r.left--; this.arrows.at(-1).scored = a.z > RANGE.line; } return ok;
  }
  // Boards are scored where the arrow crosses their face, measured the way the diamonds are painted.
  stepRange(from) {
    for (const b of this.butts) if (b.slide) b.x = b.x0 + Math.sin(this.time * 0.9) * b.slide;
    for (const l of this.loose) if (l.on) l.x = l.on.x + l.off;
    for (const a of this.arrows) {
      const p = from.get(a); if (!p) continue;
      for (const b of this.butts) {
        if (!(p.z > b.z && a.z <= b.z)) continue; const k = (p.z - b.z) / (p.z - a.z), x = p.x + (a.x - p.x) * k, y = p.y + (a.y - p.y) * k, ring = RANGE.rings.find(q => Math.abs(x - b.x) + Math.abs(y - b.y) < q[0]); if (!ring) continue;
        if (a.toss) { a.done = true; this.land(a, x, b.z + 0.8); this.emit('board', { x, y, z: b.z, n: ring[1], bull: ring[1] === 10 }); break; }
        a.done = true; this.loose.push({ x, y, z: b.z + 0.2, vx: a.vx, vy: a.vy, vz: a.vz, on: b, off: x - b.x }); const n = ring[1] * b.m; if (this.range && a.scored) this.range.score += n; this.emit('board', { x, y, z: b.z, n, bull: ring[1] === 10 }); break;
      }
    }
    this.arrows = this.arrows.filter(a => !a.done);
    const r = this.range, P = this.player; if (!r) return;
    const away = P.x > -13 || P.z < 2; if (away || this.time > r.until || (r.left <= 0 && !this.arrows.some(a => a.scored))) { this.range = null; P.inv.arrows = 15; this.emit('rangeEnd', { score: r.score, away }); }
  }
  step(dt, input) {
    const from = new Map(this.arrows.map(a => [a, { x: a.x, y: a.y, z: a.z }]));
    super.step(dt, input); this.stepRange(from);
    for (const b of this.beasts) {
      if (b.rail && b.alive) { const x = b.rail.x + Math.sin(this.time * b.rail.s) * b.rail.w; b.speed = 1; b.x = x; }
      if (b.kind === 'dummy' && !b.alive && this.time - b.diedAt > 2.5) { b.alive = true; b.hp = b.max; }
      if (b.kind === 'fish' && b.alive && this.time - b.born > TRIAL.life) { b.alive = false; b.diedAt = -99; }
    }
    const P = this.player, far = Math.hypot(P.x, P.z); if (far > 25.8) { P.x *= 25.8 / far; P.z *= 25.8 / far; }
    this.stepWaves(); this.watch(dt); const t = this.trial; if (!t) return;
    if (this.time > t.next && this.beasts.filter(b => b.kind === 'fish' && b.alive).length < 3) {
      t.next = this.time + 0.8; const a = this.r() * 6.28, d = 6 + this.r() * 17, f = this.prop('fish', Math.cos(a) * d, Math.sin(a) * d, 1); f.y = 4.2;
    }
    if (t.hits >= TRIAL.need || this.time > t.until) { this.trial = null; for (const b of this.beasts) if (b.kind === 'fish') { b.alive = false; b.diedAt = -99; } this.emit('trialEnd', { won: t.hits >= TRIAL.need, hits: t.hits }); }
  }
}
