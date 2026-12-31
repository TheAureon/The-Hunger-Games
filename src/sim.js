// Match rules. No rendering or DOM here, so whole matches can run headless in tests.
import { GRAB, GATHER, OPEN, BAGS, PACKING, WEAPON_RANK, HOMES, ITEMS } from './data.js';
import { World, rng } from './world.js';
import { WEAPONS, RECIPES, GIFTS, RIVALS, TRAITS, DIFFICULTY, TIDES, STACK, PACK, HOTBAR, USABLE, BEASTS } from './data.js';
import { think, act } from './ai.js';

export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
// Yaw convention: yaw 0 faces -Z, matching the camera.
export const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));

let nextId = 1;
class Actor {
  constructor(name, x, z) {
    Object.assign(this, {
      id: nextId++, name, x, z, y: 0, vy: 0, yaw: 0, hp: 100, stam: 100, food: 100, water: 100,
      weapon: 'fists', weapons: ['fists'], inv: {}, armour: 0, alive: true, kills: 0, crates: 0, favour: 0,
      speed: 0, attack: null, draw: 0, drawing: false, blocking: false, crouch: false, swimming: false, rooted: 0,
      healLeft: 0, useCd: 0, hurtT: 9, tired: 0, pact: null, foes: new Map(), calling: null, isPlayer: false,
      dodge: 0, dodgeCd: 0, push: null, burn: 0, winding: false, held: false, struck: -99, recoil: 0, spent: 0, guardT: 9, lowT: 9, riposte: -1, buffer: 0, combo: 0, flurry: 0, lastSwing: -9,
      leg: 0, bleedT: 0, infected: false, heat: false, bleed: 0, poison: 0, wet: 0, warmth: 100, bag: 0, coat: false, hops: 0, hopT: -9, hopLock: 0, fatigue: 0, still: 0, resting: false, lantern: false, perks: new Set(), hot: null,
    });
  }
}

const MELEE = 0.8; // scales every hand weapon; lower means longer fights
const STORM = 26; // seconds a storm lasts
export class Sim {
  constructor({ seed = 1, calling = 'diver', difficulty = 'rough', autopilot = false, perks = [], yard = false, arena = 'forest', pace = 1, home = HOMES[0] } = {}) {
    nextId = 1;
    this.world = new World(seed, yard, arena); this.pace = pace; this.tents = [];
    this.r = rng(seed ^ 0x9e3779b9);
    this.diff = DIFFICULTY[difficulty];
    this.time = 0; this.sea = 0; this.phase = 0; this.over = false;
    this.events = []; this.arrows = []; this.loose = []; this.snares = []; this.fires = []; this.beasts = []; this.gifts = []; this.strikes = [];
    this.squallAt = (pace > 2 ? [90, 190, 290, 390, 500] : [85, 200, 320, 450]).map(t => (t + this.r() * 40) * pace); this.brawls = []; this.havoc = null; this.surprise = { mine: 40, theirs: 55 }; this.squall = 0; this.strikeCd = 0;
    this.stalkAt = (pace > 2 ? [150, 290, 420, 540] : [310, 520]).map(t => (t + this.r() * 45) * pace);
    this.dropAt = (pace > 1 ? [95, 230, 380] : [70, 165, 255, 385, 480]).map(t => (t + this.r() * 25) * pace); this.stockAt = 205 * pace;
    this.actors = [];
    const roster = yard ? [['You', null]] : [['You', null], ...RIVALS], turn = this.r() * 6.28;
    const slots = roster.map((_, i) => i).sort(() => this.r() - 0.5);
    // Everyone comes up in one circle around the Breakwater.
    if (!yard) this.world.breakwater(turn); this.quiet = 0;
    roster.forEach(([name, trait, from], i) => {
      const p = yard ? { x: 0, z: 30 } : this.world.hatch(slots[i]);
      const a = new Actor(name, p.x, p.z);
      a.y = this.world.height(p.x, p.z); a.yaw = yawTo(a, this.world.hub || { x: 0, z: 0 }); a.landing = { ...p, yaw: a.yaw };
      a.home = from || home;
      if (trait) { a.trait = trait; a.aggr = Math.max(0.05, TRAITS[trait].aggr + this.diff.aggr); a.calling = Object.keys({ diver: 1, fowler: 1, mason: 1, gleaner: 1 })[i % 4]; }
      else { a.isPlayer = true; a.calling = calling; a.auto = autopilot; a.trait = 'steadfast'; a.aggr = 0.4; a.perks = new Set(perks); a.hot = Array(HOTBAR).fill(null); if (a.perks.has('darling')) a.favour = 30; if (calling === 'fowler') this.give(a, { snare: 1 }); }
      a.carry = this.r() < 0.4; // carries a lit lantern after dark
      if (trait) a.favour = Math.floor(this.r() * 60); // some arrive with sponsors already
      a.rush = !!trait && this.r() < 0.3 + a.aggr * 0.7;
      this.actors.push(a);
    });
    this.player = this.actors[0];
    if (yard) return;
    for (const p of this.world.springs.filter((_, i) => i % 2)) this.spawnBeast(this.world.arena.beasts[0], p.x + 5, p.z + 4);
    // A few rivals arrive already sworn to each other.
    const free = this.actors.slice(1).sort(() => this.r() - 0.5);
    for (let i = 0; i < 3; i++) { const a = free.pop(), b = free.pop(); a.pact = b.pact = 'r' + i; }
    // The hunting party: the four boldest of the rest. They take the best gear, move together and turn on each other late.
    for (const a of free.sort((a, b) => b.aggr - a.aggr).slice(0, 4)) { a.pact = 'hunt'; a.rush = true; a.armour = 60; a.hands = 0.7 + this.r() * 0.2; }
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  living() { return this.actors.filter(a => a.alive); }
  allied(a, b) { return a !== b && a.pact && a.pact === b.pact; }
  nextTide() { const t = TIDES[this.phase]; return t ? [t[0] * this.pace, t[1], t[2]] : null; }
  // Match time as if it were a one-day match; drives how bold rivals get.
  get clock() { return this.time / this.pace; }
  // Time of day on the one-day scale. Longer matches see several nights.
  sun() { if (this.pace === 1) return this.time; const m = this.time % 560; return m < 430 ? m * 1.7 : ((560 - m) / 130) * 731; }
  // Level the sea will reach soon; rivals treat anything lower as unsafe.
  dangerLevel() {
    const t = this.nextTide();
    return t && this.time > t[0] - 32 ? t[2] : this.sea;
  }
  isNight() { return this.sun() > 520; }
  has(a, need) { return Object.entries(need).every(([k, n]) => (a.inv[k] || 0) >= n); }
  // Only a human player is held to pack space, cold and tiredness; rivals manage off-screen.
  human(a) { return a.isPlayer && !a.auto; }
  capacity(a) { return !this.world.yard ? PACK + BAGS[a.bag][1] + (a.perks.has('pockets') ? 4 : 0) : Infinity; }
  spaces(a) { return a.weapons.filter(w => w !== 'fists' && w !== 'darts').length + Object.entries(a.inv).reduce((n, [k, v]) => n + Math.ceil(v / STACK[k]), 0); }
  room(a, k) { const n = a.inv[k] || 0; return Math.max(0, this.capacity(a) - this.spaces(a)) * STACK[k] + ((STACK[k] - (n % STACK[k])) % STACK[k]); }
  // Adds what fits and returns what didn't, or null.
  give(a, inv, force = false) {
    let left = null;
    for (const k in inv) {
      const n = force ? inv[k] : Math.min(inv[k], this.room(a, k));
      if (n > 0) { a.inv[k] = (a.inv[k] || 0) + n; if (k === 'darts' && !a.weapons.includes('darts')) a.weapons.push('darts'); this.toHotbar(a, k); }
      if (n < inv[k]) (left ??= {})[k] = inv[k] - n;
    }
    return left;
  }
  toHotbar(a, id) { if (!a.hot || a.hot.includes(id) || !(WEAPONS[id] || USABLE.includes(id))) return; const i = a.hot.indexOf(null); if (i >= 0) a.hot[i] = id; }
  assign(a, id, slot) { const was = a.hot.indexOf(id); if (was >= 0) a.hot[was] = a.hot[slot]; a.hot[slot] = id; }
  addWeapon(a, w, force = false) {
    if (a.weapons.includes(w) || (!force && this.capacity(a) - this.spaces(a) < 1)) return false;
    a.weapons.push(w); this.toHotbar(a, w);
    return true;
  }
  drop(a, id) {
    const c = { kind: 'pack', x: a.x - Math.sin(a.yaw) * 1.4, z: a.z - Math.cos(a.yaw) * 1.4, inv: {}, weapons: [], armour: 0, open: false, tier: 1, rot: a.yaw };
    if (WEAPONS[id] && id !== 'darts') { if (id === 'fists' || !a.weapons.includes(id)) return false; a.weapons = a.weapons.filter(w => w !== id); c.weapons = [id]; }
    else { if (!(a.inv[id] > 0)) return false; c.inv[id] = a.inv[id]; a.inv[id] = 0; }
    if (!a.weapons.includes(a.weapon) || a.weapon === id) a.weapon = 'fists';
    if (a.hot) a.hot = a.hot.map(h => (h === id ? null : h));
    c.y = this.world.height(c.x, c.z); this.world.crates.push(c);
    return true;
  }
  spawnBeast(kind, x, z) { const b = { beast: true, kind, id: 'b' + nextId++, name: BEASTS[kind].name, x, z, y: this.world.height(x, z), yaw: this.r() * 6, hp: BEASTS[kind].hp, alive: true, cd: 0, speed: 0, rooted: 0, bleed: 0, poison: 0 }; this.beasts.push(b); return b; }
  addFavour(a, n) { a.favour = Math.max(0, a.favour + n); if (a.isPlayer) this.emit('favour', { n }); }

  // ---- movement -------------------------------------------------------------
  // dx,dz is a direction of length 0..1; run is sprint.
  move(a, dx, dz, run, dt) {
    if (a.climb) return this.stepClimb(a, dx, dz, dt);
    const w = this.world, ground = w.height(a.x, a.z), depth = this.sea - ground;
    a.swimming = depth > 1.25;
    let sp = 0, wx = 0, wz = 0;
    const len = Math.hypot(dx, dz);
    if (len > 0.01 && a.rooted <= 0) {
      if (len > 1) { dx /= len; dz /= len; }
      const canRun = run && a.stam > 1 && a.tired <= 0 && a.leg <= 0 && !a.crouch && !a.blocking && !a.drawing;
      sp = a.crouch ? 2.1 : a.blocking || a.drawing ? 2.6 : canRun ? 7.6 : 4.9;
      if (a.attack && !WEAPONS[a.weapon].ranged) sp *= a.attack.charge > 0 && !a.attack.hit ? 0.55 : a.attack.dur > 0.8 ? 0.65 : 0.82; if (a.work) sp = Math.min(sp, 1.2); if (a.leg > 0) sp *= 0.7; if (a.swimming) sp = 2.6; else if (depth > 0.4) sp *= 0.65;
      if (!a.swimming && w.arena.mire) sp *= 1 - 0.45 * w.mire(a.x, a.z);
      const rise = (w.height(a.x + dx, a.z + dz) - ground);
      if (!a.swimming && rise > 0.3) sp *= Math.max(0.5, 1 - (rise - 0.3) * 0.55); // only real climbs slow you, not every bump
      if (canRun) { a.stam -= (a.calling === 'diver' ? 8 : 12) * dt; if (a.stam <= 1) a.tired = 1.5; }
      wx = dx * sp; wz = dz * sp;
    }
    // The player answers the keys almost at once, and can still steer in the air. Rivals build up speed.
    { const ex = wx - (a.mx || 0), ez = wz - (a.mz || 0), gap = Math.hypot(ex, ez), k = Math.min(1, ((a.ground === false && !a.swimming ? (a.isPlayer ? 30 : 11) : a.rooted > 0 ? 70 : a.isPlayer ? 130 : 60) * dt) / (gap || 1)); a.mx = (a.mx || 0) + ex * k; a.mz = (a.mz || 0) + ez * k; a.x += a.mx * dt; a.z += a.mz * dt; sp = Math.hypot(a.mx, a.mz); if (sp < 0.05) sp = 0; }
    if (a.dodge > 0) { a.x += a.dodgeDir[0] * 11 * dt; a.z += a.dodgeDir[1] * 11 * dt; sp = 6; }
    if (a.push) { a.x += a.push[0] * dt; a.z += a.push[1] * dt; a.push[0] *= 1 - 9 * dt; a.push[1] *= 1 - 9 * dt; if (Math.hypot(...a.push) < 0.2) a.push = null; }
    a.speed = sp;
    for (const c of w.near(a.x, a.z)) {
      const ox = a.x - c.x, oz = a.z - c.z, d = Math.hypot(ox, oz), m = c.r + 0.4;
      if (d < m && a.y < (c.climb ? c.top - 0.35 : c.top)) { const k = d || 1; a.x = c.x + (ox / k) * m; a.z = c.z + (oz / k) * m; }
    }
    const rr = Math.hypot(a.x, a.z); if (rr > 205) { a.x *= 205 / rr; a.z *= 205 / rr; }
    const floor = Math.max(w.footing(a.x, a.z, a.y), this.sea - 1.25);
    a.vy -= 20 * dt; a.y += a.vy * dt;
    a.ground = a.y <= floor + 0.02 || (a.vy <= 0 && a.y < floor + 0.35);
    if (a.ground) { if (a.vy < -12.5 && !a.swimming) { this.breakLeg(a); this.wither(a, (-a.vy - 10) * 4, 'a fall'); } a.y = floor; a.vy = 0; }
  }
  // ---- climbing -------------------------------------------------------------
  // The outcrop someone could get hold of: close by, in front of them, and higher than they can step.
  hold(a) {
    if (a.climb || a.attack || a.leg > 0 || a.stam < 10 || a.rooted > 0 || a.dodge > 0 || a.crouch && a.resting) return null;
    return this.world.near(a.x, a.z).find(c => c.climb && c.top - a.y > 0.5 && Math.hypot(c.x - a.x, c.z - a.z) < c.r + 0.95 && Math.abs(angDiff(yawTo(a, c), a.yaw)) < 1.1) || null;
  }
  climb(a) {
    const c = this.hold(a); if (!c) return false;
    a.climb = { c, over: 0, gone: 0 }; a.blocking = false; a.drawing = false; a.draw = 0; a.work = null; a.crouch = false; a.mx = a.mz = a.vy = 0; a.push = null; a.ground = false; this.emit('climb', { a }); return true;
  }
  letGo(a, kick = 0) { const c = a.climb?.c; if (!c) return; const d = Math.hypot(a.x - c.x, a.z - c.z) || 1; a.climb = null; a.mx = ((a.x - c.x) / d) * kick; a.mz = ((a.z - c.z) / d) * kick; a.vy = kick ? 5 : 0; }
  // Into the rock is up, away from it is down, and sideways works round it.
  stepClimb(a, dx, dz, dt) {
    const k = a.climb, c = k.c; let nx = a.x - c.x, nz = a.z - c.z; const d = Math.hypot(nx, nz) || 1; nx /= d; nz /= d; a.speed = 0; a.vy = 0; a.ground = false; a.swimming = false;
    if (k.over > 0) { // pulling up over the lip
      k.over = Math.min(1, k.over + dt / 0.38); const u = Math.min(1, dt * 9); a.y += (c.top - a.y) * Math.min(1, dt * 16); const to = Math.max(0, c.r - 0.55), m = d + (to - d) * u; a.x = c.x + nx * m; a.z = c.z + nz * m;
      if (k.over >= 1) { a.climb = null; a.y = c.top; a.ground = true; } return;
    }
    const up = -(dx * nx + dz * nz), side = dx * -nz + dz * nx, v = up > 0.1 ? 2.3 * up : up < -0.1 ? 2.8 * up : 0, w = Math.abs(side) > 0.3 ? side * 1.5 : 0;
    const R = c.r + 0.42, m = d + (R - d) * Math.min(1, dt * 14), t = (w * dt) / R, cs = Math.cos(t), sn = Math.sin(t); [nx, nz] = [nx * cs - nz * sn, nx * sn + nz * cs];
    a.x = c.x + nx * m; a.z = c.z + nz * m; a.y += v * dt; k.gone += (Math.abs(v) + Math.abs(w)) * dt; if (!a.isPlayer) a.yaw = Math.atan2(nx, nz);
    a.stam = Math.max(0, a.stam - (v || w ? 9 : 3) * dt); const g = this.world.height(a.x, a.z);
    if (a.y >= c.top - 0.7 && up > 0.1) k.over = 0.01; else if (a.y <= g) { a.y = g; if (v < 0) { a.climb = null; a.ground = true; } } else if (a.stam <= 0 || a.hurtT < 0.1) this.letGo(a);
  }
  breakLeg(a) { if (a.leg <= 0) this.emit('leg', { a }); a.leg = 45; }
  // Each jump straight after another costs more, and four in a row leaves you winded.
  jump(a) {
    if (a.leg > 0 || !a.ground || a.swimming || a.rooted > 0 || a.stam <= 8 || this.time < a.hopLock) return false;
    a.hops = this.time - a.hopT < 1.4 ? a.hops + 1 : 1; a.hopT = this.time; a.vy = 7.6; a.stam = Math.max(0, a.stam - 6 - (a.hops - 1) * 5); a.ground = false;
    if (a.hops >= 4) { a.hops = 0; a.hopLock = this.time + 4; this.emit('winded', { a }); } return true;
  }

  dodge(a, dx, dz) {
    if (a.dodge > 0 || a.dodgeCd > 0 || a.stam < 16 || !a.ground || a.swimming || a.rooted > 0) return false;
    if (Math.hypot(dx, dz) < 0.1) { dx = Math.sin(a.yaw); dz = Math.cos(a.yaw); }
    const l = Math.hypot(dx, dz); a.dodge = 0.3; a.dodgeCd = 0.75; a.dodgeDir = [dx / l, dz / l]; a.stam -= 16; a.attack = null; a.crouch = false; a.mx = a.dodgeDir[0] * 5; a.mz = a.dodgeDir[1] * 5;
    this.emit('dodge', { a }); return true;
  }
  shove(t, x, z, n) { const d = Math.hypot(t.x - x, t.z - z) || 1; t.push = [((t.x - x) / d) * n, ((t.z - z) / d) * n]; }

  // ---- combat ---------------------------------------------------------------
  swing(a) {
    const w = WEAPONS[a.weapon];
    if (a.climb || a.attack || a.recoil > 0 || w.ranged || a.stam < w.stam * 0.6) return false;
    const chain = this.time - a.lastSwing < w.dur + 0.4; a.combo = chain ? (a.combo + 1) % 3 : 0; a.flurry = chain ? a.flurry + 1 : 0; a.lastSwing = this.time; a.spent = w.dur + 0.35;
    a.stam = Math.max(0, a.stam - w.stam); a.blocking = false;
    // A swing thrown at a sprint or in mid-air carries the body with it and lands harder.
    const leap = (a.speed > 6 || (!a.ground && a.speed > 3)) && a.stam > 6; if (leap) { a.stam -= 5; this.shove(a, a.x + Math.sin(a.yaw), a.z + Math.cos(a.yaw), 5); }
    a.attack = { t: 0, dur: w.dur, hit: false, combo: leap ? 2 : a.combo, leap };
    // Step into the swing when someone is just out of reach.
    let near = null, nd = w.reach + 1.3;
    for (const t of [...this.actors, ...this.beasts]) { const d = dist(a, t); if (t !== a && t.alive && d < nd && !this.allied(a, t) && Math.abs(angDiff(yawTo(a, t), a.yaw)) < 0.7) { near = t; nd = d; } }
    // Rivals only lunge the way they are facing. The step does not steer them on to anyone.
    if (near && nd > 1.3 && a.ground) { const n = Math.min(8, (nd - 1.2) * 9); a.isPlayer && !a.auto ? this.shove(a, near.x, near.z, -n) : this.shove(a, a.x + Math.sin(a.yaw), a.z + Math.cos(a.yaw), n * 0.8); }
    this.emit('swing', { a });
    return true;
  }
  // A kick does little harm, but it opens a guard, throws people back and costs them their footing.
  kick(a) {
    if (a.attack || a.recoil > 0 || a.rooted > 0 || a.swimming || !a.ground || a.stam < 12 || this.time < (a.kickAt || 0)) return false;
    a.stam -= 12; a.kickAt = this.time + 1.3; a.blocking = false; a.crouch = false; a.drawing = false; a.draw = 0; a.spent = 0.8;
    a.attack = { t: 0, dur: 0.5, hit: false, combo: 0, kick: true }; this.emit('swing', { a }); return true;
  }
  resolveKick(a) {
    let best = null, bd = 2.1; for (const t of [...this.actors, ...this.beasts]) { const d = dist(a, t) - (t.beast ? 0.7 : 0.3); if (t !== a && t.alive && d < bd && Math.abs(t.y - a.y) < 1.8 && !(this.allied(a, t) && !a.isPlayer) && Math.abs(angDiff(yawTo(a, t), a.yaw)) < 0.75) { bd = d; best = t; } }
    if (!best) return; if (best.dodge > 0) { this.emit('dodged', { t: best, by: a }); return; }
    const open = best.blocking; best.blocking = false; this.damage(best, 6 * (a.perks.has('brawler') ? 1.4 : 1), a, 'kick'); if (!best.alive) return;
    this.shove(best, a.x, a.z, best.kind === 'bogback' ? 2 : 8.5); best.rooted = Math.max(best.rooted || 0, open ? 0.95 : 0.4); best.attack = best.beast ? best.attack : null; if (!best.beast) best.recoil = Math.max(best.recoil || 0, open ? 0.9 : 0.4); best.cd = Math.max(best.cd || 0, 0.9);
    if (open) { best.stam = Math.max(0, best.stam - 20); a.riposte = this.time + 1.1; this.emit('broken', { t: best, by: a }); }
  }
  // Knocks the weapon out of someone's hand. It lands a few steps away, for whoever gets there first.
  disarm(t, by) {
    const id = t.weapon; if (t.beast || !t.alive || id === 'fists' || id === 'darts' || this.world.yard) return false;
    t.weapons = t.weapons.filter(w => w !== id); if (t.hot) t.hot = t.hot.map(h => (h === id ? null : h)); t.weapon = 'fists'; t.attack = null; t.drawing = false; t.draw = 0;
    const an = yawTo(by, t) + (this.r() - 0.5) * 1.6; this.scatter(t, id, an, 1.8 + this.r() * 1.2); this.emit('disarm', { t, by, id }); return true;
  }
  scatter(t, id, an, d) {
    let x = t.x - Math.sin(an) * d, z = t.z - Math.cos(an) * d; if (this.world.height(x, z) < this.sea) { x = t.x; z = t.z; }
    this.world.crates.push({ kind: 'drop', weapon: id, x, z, y: Math.max(this.world.height(x, z), 0), inv: {}, open: false, tier: 1, rot: this.r() * 6.28 });
  }
  resolveSwing(a) {
    if (a.attack?.kick) return this.resolveKick(a);
    const w = WEAPONS[a.weapon], ch = a.attack?.charge || 0, crit = this.time < a.riposte, power = (1 + ch * 0.7) * (a.attack?.combo === 2 ? 1.25 : 1) * (crit ? 1.8 : 1), arc = w.arc + (a.isPlayer ? 0.15 : 0);
    a.heavy = ch > 0.85;
    let best = null, bd = 99, landed = 0;
    for (const t of [...this.actors, ...this.beasts]) {
      if (t === a || !t.alive) continue;
      const d = dist(a, t) - (t.beast ? 0.7 : 0.35);
      if (d > w.reach || Math.abs(t.y - a.y) > 2.4) continue;
      if (d > 0.5 && Math.abs(angDiff(yawTo(a, t), a.yaw)) > arc) continue;
      if (this.allied(a, t) && !a.isPlayer) continue;
      if (w.sweep) { this.damage(t, w.dmg * power * MELEE * (0.9 + this.r() * 0.2), a, a.weapon); landed++; } else if (d < bd) { bd = d; best = t; }
    }
    if (best) {
      const bare = a.weapon === 'fists', upper = bare && (a.attack?.combo === 2 || a.heavy), held = best.blocking;
      this.damage(best, w.dmg * power * MELEE * (0.9 + this.r() * 0.2) * (bare && a.perks.has('brawler') ? 1.4 : 1), a, a.weapon); landed++;
      // The third punch is an uppercut: it staggers, and can send a weapon flying.
      if (upper && !held && best.alive && a.recoil <= 0) { best.rooted = Math.max(best.rooted || 0, 0.55); if (!best.beast) { best.attack = null; if (this.r() < (a.perks.has('brawler') ? 1 : a.isPlayer ? 0.5 : 0.25)) this.disarm(best, a); } }
    }
    a.heavy = false; if (landed && crit) { a.riposte = -1; this.emit('crit', { a }); }
    if (landed && a.perks.has('rhythm')) a.stam = Math.min(100, a.stam + w.stam / 2);
  }
  // Throws the weapon in hand. It leaves you without it until you fetch it.
  toss(a, dir) {
    const id = a.weapon, w = WEAPONS[id]; if (!w.toss || !dir || a.climb || a.attack || a.swimming || a.stam < 8) return false;
    a.weapons = a.weapons.filter(x => x !== id); if (a.hot) a.hot = a.hot.map(x => (x === id ? null : x));
    a.weapon = a.weapons.filter(x => !WEAPONS[x].ammo).at(-1) || 'fists'; a.stam -= 8; a.combo = 0;
    this.arrows.push({ x: a.x + dir.x * 0.6, y: a.y + 1.5, z: a.z + dir.z * 0.6, vx: dir.x * 32, vy: dir.y * 32, vz: dir.z * 32, by: a, kind: id, toss: true, dmg: w.toss, t: 0, from: { x: a.x, z: a.z } });
    a.attack = { t: 0, dur: 0.5, hit: true }; this.emit('toss', { a, id }); return true;
  }
  land(p, x = p.x, z = p.z) { // a thrown weapon comes to rest, unless the sea has it
    const y = this.world.height(x, z); if (y < this.sea) { this.emit('lost', { a: p.by, id: p.kind }); return; }
    this.world.crates.push({ kind: 'drop', weapon: p.kind, x, z, y, inv: {}, open: false, tier: 1, rot: Math.atan2(-p.vx, -p.vz) });
  }
  shoot(a, dir, charge) {
    const w = WEAPONS[a.weapon], ammo = w.ammo;
    if (!ammo || !(a.inv[ammo] > 0) || a.climb || a.attack) return false;
    a.inv[ammo]--; a.stam = Math.max(0, a.stam - 5);
    const dart = ammo === 'darts', v = dart ? 24 + 8 * charge : 26 + 26 * charge;
    this.arrows.push({ x: a.x + dir.x * 0.6, y: a.y + 1.5, z: a.z + dir.z * 0.6, vx: dir.x * v, vy: dir.y * v, vz: dir.z * v, by: a, kind: a.weapon, dmg: dart ? w.dmg : 12 + 24 * charge, t: 0, from: { x: a.x, z: a.z } });
    a.attack = { t: 0, dur: 0.35, hit: true };
    if (dart && !a.inv.darts) { a.weapons = a.weapons.filter(x => x !== 'darts'); a.weapon = 'fists'; }
    this.emit('shoot', { a });
    return true;
  }
  damage(t, n, by, kind) {
    if (!t.alive || this.over) return;
    if (t.dodge > 0 && by && kind !== 'snare') { if (by.alive) { t.riposte = this.time + 1.4; if (by.attack || by.beast) { by.recoil = 0.6; by.rooted = Math.max(by.rooted || 0, 0.45); } } this.emit('dodged', { t, by }); return; }
    if (by?.isPlayer) t.struck = this.time;
    if (by && !by.beast && !by.isPlayer && t.isPlayer) n *= this.diff.dmg;
    const w = by && !by.beast && kind !== 'snare' ? WEAPONS[kind] : null;
    if (by?.beast && t.perks?.has('hide')) n *= 0.65;
    let blocked = false;
    if (t.blocking && by && kind !== 'snare' && t.stam > 4 && Math.abs(angDiff(yawTo(t, by), t.yaw)) < 1.2) {
      const melee = by.beast || (w && !w.ranged && !this.thrown);
      if (t.guardT < 0.22) { // raised just in time: no harm done, and the attacker is left open
        if (melee) { by.rooted = Math.max(by.rooted || 0, 1.1); by.recoil = 1.1; t.stam = Math.min(100, t.stam + 15); by.attack = null; if (by.beast) by.cd = Math.max(by.cd, 1.2); t.riposte = this.time + 1.4; }
        this.emit('parry', { t, by }); return;
      }
      blocked = true;
      if (by.heavy) { n *= 0.6; t.stam = Math.max(0, t.stam - 25); t.blocking = false; t.recoil = 0.7; t.rooted = Math.max(t.rooted || 0, 0.6); this.emit('broken', { t, by }); }
      else { n *= w?.stagger ? 0.55 : 0.2; t.stam -= t.calling === 'mason' ? 6 : 11; if (melee && !by.beast) by.recoil = 0.55; }
    }
    if (t.calling === 'mason') n *= 0.85;
    if (t.armour > 0 && by) { const s = n * 0.35; t.armour -= s; n -= s; }
    const src = w || (by?.beast && BEASTS[by.kind]) || null;
    if (src && !blocked && t.kind !== 'dummy') {
      if (src.bleed && this.r() < src.bleed) t.bleed = Math.max(t.bleed || 0, by.perks?.has('redwork') ? 18 : 9);
      if (src.poison) t.poison = Math.max(t.poison || 0, src.poison * (t.perks?.has('ironbelly') ? 0.5 : 1));
      if (src.blunt && by.heavy && !t.beast && this.r() < 0.4) this.breakLeg(t);
      if (src.stagger) { t.rooted = Math.max(t.rooted || 0, src.stagger); if (!t.beast) t.attack = null; }
    }
    if (by && kind !== 'snare') { this.shove(t, by.x, by.z, (blocked ? 1.2 : 1.6) + Math.min(3, n / 12) + (by.attack?.combo === 2 ? 2 : 0) + (by.heavy ? 3 : 0)); if (by.heavy && !blocked) t.rooted = Math.max(t.rooted || 0, 0.45); }
    if (by && !by.beast && !t.beast && by !== t) this.brawl(t, by);
    t.work = null; t.hp -= n; t.hurtT = 0; t.healLeft *= 0.5; t.lastHit = kind;
    this.emit('hit', { t, by, n, kind, blocked, heavy: !!by?.heavy });
    if (by && !by.beast && !t.beast) {
      t.foes.set(by.id, this.time); t.lastFoe = by;
      if (this.allied(t, by)) this.breakPact(by, t);
      if (by.isPlayer) this.addFavour(by, 1);
    }
    if (t.hp <= 0) this.kill(t, by, kind);
  }
  kill(t, by, kind) {
    if (t.perks?.has('secondwind') && !t.windUsed) { t.windUsed = true; t.hp = 20; t.bleed = t.poison = 0; this.emit('secondWind', { t }); return; }
    t.alive = false; t.hp = 0; t.diedAt = this.time;
    if (t.beast) { this.emit('beastDown', { t, by }); if (by && !by.beast) { this.give(by, { food: 1 }); this.addFavour(by, t.kind === 'bogback' ? 20 : 8); } return; }
    // Hits soon before a drowning or fall still earn the kill.
    this.quiet = this.time;
    const killer = by && !by.beast ? by : null;
    t.place = this.living().length + 1;
    if (killer) { killer.kills++; this.addFavour(killer, 25); if (killer.hp > 0) killer.foes.delete(t.id); }
    const inv = { ...t.inv }; for (const k in inv) inv[k] = Math.ceil(inv[k] * 0.7);
    // Their weapons spill out around them; everything else stays in the pack.
    t.weapons.filter(w => w !== 'fists' && w !== 'darts').forEach((w, i) => this.scatter(t, w, t.yaw + 1.2 + i * 2.1 + this.r(), 1 + this.r() * 0.9));
    this.world.crates.push({ kind: 'pack', x: t.x, z: t.z, y: Math.max(this.world.height(t.x, t.z), 0), inv, weapons: [], armour: t.armour > 15 ? t.armour : 0, bag: t.bag, coat: t.coat, open: false, tier: 2, rot: t.yaw });
    this.emit('death', { t, by, kind, left: this.living().length });
    const left = this.living();
    const party = left.filter(a => a.pact === 'hunt');
    if (party.length && (left.length <= 7 || party.length < 2)) { for (const a of party) { a.pact = null; for (const b of party) if (a !== b && this.r() < 0.5) a.foes.set(b.id, this.time); } if (party.length > 1) this.emit('huntOver', { n: party.length }); }
    if (left.length <= 3 && !this.pactsOver) this.endPacts();
    if (left.length === 1) { this.over = true; left[0].place = 1; this.emit('over', { winner: left[0] }); }
  }
  endPacts() {
    this.pactsOver = true;
    if (this.living().some(a => a.pact)) this.emit('pactsOver');
    for (const a of this.actors) a.pact = null;
  }

  // ---- pacts ----------------------------------------------------------------
  breakPact(by, victim) {
    if (by.isPlayer) this.addFavour(by, -20);
    if (by.isPlayer || victim.isPlayer) this.emit('betrayal', { by, victim });
    // The traitor leaves; anyone else keeps the pact and remembers.
    for (const a of this.actors) if (a.pact && a.pact === victim.pact && a !== by) a.foes.set(by.id, this.time);
    by.pact = null;
    const rest = this.living().filter(a => a.pact === victim.pact);
    if (rest.length < 2) for (const a of rest) a.pact = null;
  }
  // A look exchanged on the crossing. A nod warms most rivals to a pact; a stare makes an enemy, or scares off the wary.
  greet(t, kind) {
    const p = this.player;
    if (kind === 'nod') { if (t.trait === 'proud') return 'scorned'; t.warm = 0.3; return 'warm'; }
    this.addFavour(p, 6); if (t.trait === 'wary') { t.shy = true; return 'shy'; }
    t.foes.set(p.id, this.time + 45); return 'grudge';
  }
  offerPact(a, t) {
    if (!t || t.beast || this.pactsOver) return 'none';
    if (this.allied(a, t)) return 'already';
    if ((t.noPactUntil || 0) > this.time) return 'refused';
    t.noPactUntil = this.time + 25;
    const mates = this.living().filter(o => a.pact && o.pact === a.pact).length;
    let chance = TRAITS[t.trait].truce + Math.min(0.2, a.favour / 300) - (t.foes.has(a.id) ? 0.6 : 0) + (a.isPlayer && t.warm ? t.warm : 0) + (t.hp < 45 ? 0.15 : 0);
    if (mates >= 3) return 'full';
    if (t.pact) chance = 0;
    if (this.r() > chance) return 'refused';
    if (!a.pact) a.pact = 'p' + a.id;
    t.pact = a.pact; t.sworn = this.time; t.foes.delete(a.id); a.foes.delete(t.id);
    return 'sworn';
  }

  // ---- items ----------------------------------------------------------------
  // Rivals weigh what they carry against what they have found, keep the best that fits and leave the rest.
  sortPack(a, c) {
    const cap = this.capacity(a), found = c.weapons || (c.weapon ? [c.weapon] : []), own = a.weapons.filter(w => w !== 'fists' && w !== 'darts'), had = a.inv;
    const arrows = (had.arrows || 0) + (c.inv.arrows || 0), worth = w => (w === 'bow' && !arrows ? 0 : WEAPON_RANK[w]);
    const keep = [...new Set([...own, ...found])].sort((x, y) => worth(y) - worth(x)).slice(0, 3), left = {}, inv = {}; let free = cap - keep.length;
    for (const k of new Set([...Object.keys(had), ...Object.keys(c.inv)])) left[k] = (had[k] || 0) + (c.inv[k] || 0);
    for (const k of [...PACKING, ...Object.keys(left)]) { if (free < 1) break; if (!(left[k] > 0) || (k === 'arrows' && !keep.includes('bow'))) continue; const n = Math.min(left[k], STACK[k]); inv[k] = (inv[k] || 0) + n; left[k] -= n; free--; }
    const got = keep.filter(w => !own.includes(w)), gain = {}; for (const k in inv) if (inv[k] > (had[k] || 0)) gain[k] = inv[k] - (had[k] || 0);
    if (!got.length && !Object.keys(gain).length) return { got, gain, stay: found, rest: c.inv };
    // Whatever was theirs and no longer fits is put down for anyone to take.
    const shed = {}, rest = {}; for (const k in left) if (left[k] > 0) { const mine = Math.min(left[k], Math.max(0, (had[k] || 0) - (inv[k] || 0))); if (mine) shed[k] = mine; if (left[k] > mine) rest[k] = left[k] - mine; }
    const out = own.filter(w => !keep.includes(w)); if (out.length || Object.keys(shed).length) this.putDown(a, shed, out);
    a.inv = inv; a.weapons = ['fists', ...keep, ...(inv.darts ? ['darts'] : [])]; if (!a.weapons.includes(a.weapon)) a.weapon = 'fists';
    if (a.hot) { a.hot = a.hot.map(h => (h && (a.weapons.includes(h) || inv[h] > 0) ? h : null)); for (const id of [...got, ...Object.keys(gain)]) this.toHotbar(a, id); }
    return { got, gain, stay: found.filter(w => !keep.includes(w)), rest };
  }
  putDown(a, inv, weapons) {
    const x = a.x + Math.sin(a.yaw) * 0.9, z = a.z + Math.cos(a.yaw) * 0.9, c = { kind: 'pack', x, z, y: Math.max(this.world.height(x, z), 0), inv, weapons, armour: 0, open: false, counted: true, tier: 1, rot: a.yaw };
    this.world.crates.push(c); this.pass(a, c);
  }
  // Something a rival has already looked at and does not want again for a while.
  pass(a, o) { (a.passed ??= new Map()).set(o, this.time); }
  wants(a, o) { return !(this.time - (a.passed?.get(o) ?? -999) < 90); }
  // Frees one space for a material that is needed now. False if there is nothing they would give up.
  makeRoom(a, k) {
    const with_ = { herb: 'fibre', fibre: 'herb', stone: 'wood', wood: 'stone' }[k], id = ['stone', 'wood', 'snare', 'flask', 'fibre', 'herb', 'darts', 'arrows'].find(q => q !== k && q !== with_ && a.inv[q] > 0); if (!id) return false;
    const n = a.inv[id] % STACK[id] || STACK[id]; a.inv[id] -= n; if (id === 'darts' && !a.inv.darts) { a.weapons = a.weapons.filter(w => w !== 'darts'); if (a.weapon === 'darts') a.weapon = 'fists'; } this.putDown(a, { [id]: n }, []); return this.room(a, k) > 0;
  }
  // A backpack no bigger than your own, or a second coat, is left where it lies.
  spare(a, c) { return c.kind === 'drop' && ((c.bag > 0 && c.bag <= a.bag) || (c.coat && a.coat)); }
  interactable(a) {
    const near = (o, r) => Math.hypot(o.x - a.x, o.z - a.z) < r && Math.abs(o.y - a.y) < 3;
    let best = null, bd = 9;
    const consider = (o, r, act, kind) => {
      if (!near(o, r)) return;
      const d = Math.hypot(o.x - a.x, o.z - a.z) + Math.abs(angDiff(yawTo(a, o), a.yaw)) * 0.5 - (kind === 'crate' ? 1 : 0) - (a.work?.o === o ? 3 : 0);
      if (d < bd) { bd = d; best = { o, act, kind }; }
    };
    for (const c of this.world.crates) if (!c.open && !this.spare(a, c) && (a.isPlayer || this.wants(a, c))) consider(c, 2.3, c.kind === 'rack' ? `Take the ${WEAPONS[c.weapon].name.toLowerCase()}` : c.kind === 'drop' ? `Pick up ${(c.bag ? BAGS[c.bag][0] : c.coat ? 'Warm coat' : c.weapon ? WEAPONS[c.weapon].name : ITEMS[Object.keys(c.inv)[0]]).toLowerCase()}` : c.kind === 'pack' ? 'Search the pack' : 'Open the crate', 'crate');
    for (const p of this.world.posts) consider(p, 2.6, p.act, 'post');
    if (a.isPlayer && a.inv.wood > 0) for (const f of this.fires) if (f.until - this.time < 150 * Math.sqrt(this.pace)) consider(f, 2.4, 'Add wood to the fire', 'fire');
    for (const s of this.world.springs) if (s.y > this.sea) consider(s, 2.6, 'Drink from the spring', 'spring');
    for (const n of this.world.nodes) if (n.charges > 0 && n.y > this.sea - 0.6 && (a.isPlayer || this.wants(a, n))) {
      if (Math.abs(n.x - a.x) > 3 || Math.abs(n.z - a.z) > 3) continue;
      consider(n, 2.4, { giant: 'Cut wood', cypress: 'Cut wood', coral: 'Cut wood', rock: 'Break stone', fibre: 'Pull fibre', herb: 'Pick herbs', fruit: 'Eat fruit' }[n.type], 'node');
    }
    return best;
  }
  // How long this takes to pick up, search or gather.
  grabTime(a, { o, kind }) {
    let t = 0;
    if (kind === 'node') t = GATHER[o.type];
    else if (kind === 'spring' || kind === 'fire') t = OPEN[kind];
    else if (kind === 'crate') {
      if (o.kind === 'rack' || o.kind === 'drop') t = GRAB[o.bag ? 'bag' : o.coat ? 'coat' : o.weapon || Object.keys(o.inv)[0]] || 0.4;
      else if (o.kind === 'pack') t = Math.min(2.4, 0.7 + 0.2 * ((o.weapons?.length || 0) + Object.values(o.inv).filter(n => n > 0).length + (o.armour ? 1 : 0) + (o.bag > a.bag ? 1 : 0) + (o.coat && !a.coat ? 1 : 0)));
      else t = o.kind === 'gift' ? (o.air ? OPEN.gift : OPEN.crate) : OPEN.crate + (o.tier - 1) * 0.25;
    }
    return a.perks.has('quickhands') ? t * 0.67 : t;
  }
  // Called every step that someone keeps at it. Moving off, fighting or being hit starts it over.
  reach(a, dt) {
    if (a.climb || a.useCd > 0 || a.hurtT < 0.35 || a.attack || a.drawing || a.blocking || a.dodge > 0) { a.work = null; return null; }
    const i = this.interactable(a); if (!i) { a.work = null; return null; }
    const dur = this.grabTime(a, i);
    if (dur > 0) {
      if (a.work?.o !== i.o) { a.work = { o: i.o, t: 0, dur }; this.emit('work', { a, kind: i.kind, o: i.o }); }
      a.work.at = this.time; a.work.t += dt; if (a.work.t < dur) return null;
    }
    const done = this.interact(a); a.work = null; if (dur > 0) a.useCd = 0.2; return done;
  }
  interact(a) {
    if (a.useCd > 0) return null;
    const i = this.interactable(a); if (!i) return null;
    a.useCd = 0.45;
    const { o, kind } = i;
    if (kind === 'crate') { this.openCrate(a, o); }
    else if (kind === 'fire') { a.inv.wood--; o.until += 30 * Math.sqrt(this.pace); this.emit('stoke', { a, o }); }
    else if (kind === 'post') this.emit('post', { id: o.id });
    else if (kind === 'spring') { a.water = Math.min(100, a.water + 40); if (a.inv.flask > 0) { const n = a.inv.flask; a.inv.flask = 0; const left = this.give(a, { skin: n }); if (left) a.inv.flask = left.skin; this.emit('refill', { a, n }); } this.emit('drink', { a }); }
    else {
      o.charges--;
      const n = a.calling === 'gleaner' ? 2 : 1;
      if (o.type === 'fruit') { a.food = Math.min(100, a.food + 20 * (n === 2 ? 1.5 : 1)); a.water = Math.min(100, a.water + 10); this.emit('eat', { a }); }
      else {
        const k = { giant: 'wood', cypress: 'wood', coral: 'wood', rock: 'stone', fibre: 'fibre', herb: 'herb' }[o.type];
        const got = { [k]: k === 'fibre' ? 2 * n : n };
        if (this.room(a, k) < 1 && !this.human(a) && !this.makeRoom(a, k)) this.pass(a, o);
        if (this.room(a, k) < 1) { o.charges++; this.emit('full', { a }); return i; }
        this.give(a, got); this.emit('gather', { a, got, node: o });
      }
      if (o.charges <= 0) this.emit('spent', { node: o });
    }
    return i;
  }
  openCrate(a, c) {
    if (c.kind === 'rack') { this.addWeapon(a, c.weapon, true); this.give(a, c.inv, true); a.weapon = c.weapon; this.emit('loot', { a, inv: c.inv, got: [c.weapon], crate: c }); return; }
    const got = [], stay = [], inv = {};
    if (c.bag > a.bag) { a.bag = c.bag; got.push('bag'); c.bag = 0; } // first, so that the rest has somewhere to go
    if (c.coat && !a.coat) { a.coat = true; got.push('coat'); c.coat = false; }
    if (!this.human(a) && !this.world.yard) {
      if (c.armour > a.armour) { a.armour = c.armour; got.push('vest'); c.armour = 0; }
      const r = this.sortPack(a, c); got.push(...r.got); if (r.got.length && a.weapon === 'fists') a.weapon = r.got[0];
      if (!c.counted && c.kind !== 'drop') { c.counted = true; a.crates++; this.addFavour(a, 2); }
      if (r.stay.length || Object.values(r.rest).some(n => n > 0)) { c.inv = r.rest; c.weapon = c.kind === 'drop' ? r.stay[0] || null : null; c.weapons = r.stay; this.pass(a, c); } else c.open = true;
      if (got.length || Object.keys(r.gain).length) this.emit('loot', { a, inv: r.gain, got, crate: c }); return;
    }
    for (const w of c.weapons || (c.weapon ? [c.weapon] : [])) { if (this.addWeapon(a, w)) got.push(w); else if (!a.weapons.includes(w)) stay.push(w); }
    if (c.armour > a.armour) { a.armour = c.armour; got.push('vest'); c.armour = 0; }
    const left = this.give(a, c.inv);
    for (const k in c.inv) { const n = c.inv[k] - (left?.[k] || 0); if (n > 0) inv[k] = n; }
    if (got.length && a.weapon === 'fists') a.weapon = got.find(w => WEAPONS[w]) || 'fists';
    if (!c.counted && c.kind !== 'drop') { c.counted = true; a.crates++; this.addFavour(a, 2); }
    if (left || stay.length) { c.inv = left || {}; c.weapon = null; c.weapons = stay; this.emit('full', { a }); if (!got.length && !Object.keys(inv).length) return; } else c.open = true;
    this.emit('loot', { a, inv, got, crate: c });
  }
  use(a, what) {
    if (a.useCd > 0 || !(a.inv[what] > 0)) return false;
    if (what === 'bandage') { if (a.hp >= 99 && a.bleed <= 0 && a.leg <= 0) return false; a.bleed = a.bleedT = a.leg = 0; a.healLeft = Math.min(80, a.healLeft + (a.perks.has('quickhands') ? 55 : 40)); }
    else if (what === 'tonic') { if (a.poison <= 0 && !a.infected && a.warmth > 80 && a.fatigue < 30) return false; a.poison = 0; a.infected = false; a.warmth = Math.min(100, a.warmth + 40); a.fatigue = Math.max(0, a.fatigue - 35); }
    else if (what === 'food') { if (a.food > 97) return false; a.food = Math.min(100, a.food + (a.perks.has('ironbelly') ? 60 : 40)); }
    else if (what === 'skin') { if (a.water > 97) return false; a.water = Math.min(100, a.water + 45); this.give(a, { flask: 1 }); }
    else if (what === 'snare') {
      const x = a.x - Math.sin(a.yaw) * 1.2, z = a.z - Math.cos(a.yaw) * 1.2;
      this.snares.push({ x, z, y: this.world.height(x, z), by: a, armed: this.time + 1.2 });
    } else return false;
    a.inv[what]--; a.useCd = a.perks.has('quickhands') ? 0.35 : 0.7;
    this.emit('use', { a, what });
    return true;
  }
  craft(a, id) {
    const r = RECIPES.find(o => o.id === id);
    if (!r || !this.has(a, r.need) || (r.weapon && a.weapons.includes(r.weapon)) || (r.place && a.swimming)) return false;
    for (const k in r.need) a.inv[k] -= r.need[k];
    if (r.give) this.give(a, r.give, true);
    if (r.weapon) { this.addWeapon(a, r.weapon, true); if (a.weapon === 'fists') a.weapon = r.weapon; }
    if (r.place) { const x = a.x - Math.sin(a.yaw) * 1.6, z = a.z - Math.cos(a.yaw) * 1.6; (r.place === 'tent' ? this.tents : this.fires).push({ x, z, y: this.world.height(x, z), yaw: a.yaw, until: this.time + (r.place === 'tent' ? 1e9 : 50 * Math.sqrt(this.pace)) }); }
    this.emit('craft', { a, r });
    return true;
  }
  buyGift(a, id) {
    const g = GIFTS.find(o => o.id === id);
    if (!g || a.favour < g.cost) return false;
    a.favour -= g.cost;
    let x = a.x, z = a.z;
    for (let i = 0; i < 20; i++) {
      const an = this.r() * 6.28, d = 6 + this.r() * 8; x = a.x + Math.cos(an) * d; z = a.z + Math.sin(an) * d;
      if (this.world.height(x, z) > this.sea + 0.5) break;
      x = a.x; z = a.z;
    }
    this.gifts.push({ x, z, g, a, land: this.time + 7, y: this.world.height(x, z) });
    this.emit('giftSent', { a, g });
    return true;
  }
  // An airdrop for whoever gets there first: it comes down slowly, trailing smoke, close to several fighters at once.
  airdrop() {
    const L = this.living(), floor = Math.max(this.sea, this.nextTide()?.[2] ?? this.sea) + 1.5; let best = null, score = -1e9;
    for (let i = 0; i < 40; i++) {
      const an = this.r() * 6.28, d = 14 + this.r() * 130, x = Math.cos(an) * d, z = Math.sin(an) * d, y = this.world.height(x, z); if (y < floor || this.world.slope(x, z) > 0.6 || this.world.near(x, z).some(c => Math.hypot(c.x - x, c.z - z) < c.r + 1.2)) continue;
      const near = L.map(a => Math.hypot(a.x - x, a.z - z)).sort((a, b) => a - b).slice(0, 4), s = -near.reduce((a, b) => a + b, 0) / near.length - (near[0] < 18 ? 60 : 0); if (s > score) { score = s; best = { x, z, y }; }
    }
    if (!best) return false;
    const g = { name: 'Airdrop', weapon: ['axe', 'glaive', 'trident', 'maul', 'cutlass', 'bow'][Math.floor(this.r() * 6)], armour: 60, inv: { bandage: 2, tonic: 1, food: 2, arrows: 10 } };
    this.gifts.push({ ...best, g, air: true, land: this.time + 13 }); this.emit('airdrop', best); return true;
  }
  // Early in the hunt, the high ground is stocked again, with warning, and everyone hears about it.
  restock() {
    for (let i = 0; i < 6; i++) { const a = i * 1.047, x = Math.sin(a) * 6.2, z = Math.cos(a) * 6.2; this.world.crates.push({ kind: 'gift', air: i === 0, x, z, y: this.world.height(x, z), inv: [{ bandage: 3 }, { food: 3, skin: 2 }, { tonic: 2 }][i % 3], weapon: i % 2 ? ['axe', 'trident', 'bow'][i >> 1] : null, armour: i % 2 ? 0 : 60, open: false, tier: 3, rot: a }); }
    this.emit('restock');
  }

  // Bought by a fallen player for whoever they are watching.
  meddle(id, cost, near) {
    const p = this.player; if (p.favour < cost || !near?.alive || this.over) return false;
    p.favour -= cost;
    if (id === 'squall') { this.squall = STORM; this.emit('squall'); }
    else if (id === 'stalkers') this.loosePack(near);
    else { const g = id === 'aid' ? { name: 'Aid', inv: { food: 2, bandage: 2 } } : { name: 'Weapon', weapon: ['cutlass', 'glaive', 'maul', 'trident', 'axe'][Math.floor(this.r() * 5)], inv: {} }; this.gifts.push({ x: near.x + 3, z: near.z + 2, g, a: p, land: this.time + 5, y: this.world.height(near.x + 3, near.z + 2) }); this.emit('giftSent', { a: p, g }); }
    return true;
  }
  loosePack(near) {
    const an = this.r() * 6.28; let x = 0, z = 0;
    for (let d = 45; d > 8; d -= 6) { x = near.x + Math.cos(an) * d; z = near.z + Math.sin(an) * d; if (this.world.height(x, z) > this.sea + 0.5) break; }
    for (let i = 0; i < 3; i++) { const b = this.spawnBeast('stalker', x + i * 1.5, z + (i % 2)); b.hunt = near; b.huntT = this.time + 25; }
    this.emit('stalkers');
  }

  // ---- step -----------------------------------------------------------------
  step(dt, input) {
    if (this.over) return;
    this.time += dt;
    if (!this.world.yard) { this.stepSea(dt); this.stepSquall(dt); this.stepSurprises(dt); }
    if (this.stalkAt.length && this.time > this.stalkAt[0] && !this.world.yard) { this.stalkAt.shift(); const l = this.living(); this.loosePack(this.player.alive && this.r() < 0.4 ? this.player : l[Math.floor(this.r() * l.length)]); }
    // When nobody has met anybody for a long while, a pack comes looking.
    if (!this.world.yard && !this.hunted && this.clock > 45) { this.hunted = true; const n = this.living().filter(a => a.pact === 'hunt').length; if (n > 1) this.emit('huntOn', { n }); }
    if (!this.world.yard && this.clock > 150 && this.time - this.quiet > 125 * Math.sqrt(this.pace) && this.living().length > 3) { this.quiet = this.time; this.loosePack(this.player.alive && this.r() < 0.4 ? this.player : this.living()[Math.floor(this.r() * this.living().length)]); }
    for (const a of this.actors) {
      if (!a.alive) continue;
      if (a.isPlayer && !a.auto) this.stepPlayer(a, input, dt);
      else { a.thinkT = (a.thinkT || 0) - dt; if (a.thinkT <= 0) { a.thinkT = 0.25 + this.r() * 0.25; think(this, a); } act(this, a, dt); }
      this.upkeep(a, dt);
      if (this.over) return;
    }
    this.stepBeasts(dt); this.stepArrows(dt); this.stepThings();
  }
  stepSea() {
    const t = this.nextTide(); if (!t) return;
    if (!this.warned && this.time > t[0] - 30) { this.warned = true; this.emit('tideWarn', { last: this.phase === TIDES.length - 1 }); }
    if (this.time < t[0]) return;
    if (!this.rising) { this.rising = true; this.seaFrom = this.sea; this.emit('tideRise', { phase: this.phase }); }
    const k = Math.min(1, (this.time - t[0]) / t[1]);
    this.sea = this.seaFrom + (t[2] - this.seaFrom) * k;
    if (k >= 1) {
      this.phase++; this.rising = this.warned = false;
      if (this.phase === 6 && !this.pactsOver) this.endPacts();
      const n = this.phase < 6 ? 2 + (this.phase % 2) : 0;
      this.beasts = this.beasts.filter(b => b.alive || this.time - b.diedAt < 15);
      for (let i = 0; i < n && this.beasts.filter(b => b.alive && b.kind === 'crawler').length < 7; i++) {
        const p = this.world.shore(this.r() * 6.28, this.sea + 0.3);
        this.spawnBeast('crawler', p.x, p.z);
      }
      for (const a of this.living()) if (a.isPlayer) this.addFavour(a, 8);
    }
  }
  // Fights make noise, and noise brings trouble: a storm, a disaster or whatever was hunting nearby.
  brawl(a, b) {
    const f = this.brawls.find(q => Math.hypot(q.x - a.x, q.z - a.z) < 16); if (!f) { this.brawls.push({ x: a.x, z: a.z, from: this.time, last: this.time, who: new Set([a, b]) }); return; }
    f.x = a.x; f.z = a.z; f.last = this.time; f.who.add(a).add(b);
  }
  stepSurprises(dt) {
    this.brawls = this.brawls.filter(f => this.time - f.last < 5);
    if (this.havoc) this.stepHavoc();
    if (this.clock < 32 || this.havoc) return;
    this.surprise.mine -= dt; this.surprise.theirs -= dt;
    for (const f of this.brawls) {
      if (this.time - f.from < 1.8) continue;
      const mine = this.player.alive && dist(this.player, f) < 16, key = mine ? 'mine' : 'theirs'; if (this.surprise[key] > 0) continue;
      const can = ['havoc', 'beasts']; if (this.squall <= 0 && this.squallAt.length && this.time > this.squallAt[0]) can.push('storm', 'storm');
      const fresh = can.filter(k => k !== this.lastSurprise), pick = fresh[Math.floor(this.r() * fresh.length)]; this.lastSurprise = pick;
      this.surprise[key] = (mine ? 38 : 55) + this.r() * 25; this.surprise.mine = Math.max(this.surprise.mine, 14);
      if (pick === 'storm') { this.squallAt.shift(); this.squall = STORM; this.emit('squall'); }
      else if (pick === 'beasts') this.drawBeasts(f);
      else this.startHavoc(f);
      return;
    }
  }
  // Either a patch of ground that is hammered until everyone leaves it, or a front that sweeps across it.
  startHavoc(f) { const dir = this.r() * 6.283, sweep = this.r() < 0.45; this.havoc = { x: f.x, z: f.z, y: this.world.height(f.x, f.z), r: 19, dir, sweep, from: this.time + 2.2, until: this.time + (sweep ? 11 : 10), next: 0 }; this.emit('havoc', { h: this.havoc }); }
  stepHavoc() {
    const h = this.havoc; if (this.time > h.until) { this.havoc = null; return; }
    if (this.time < h.from - 1 || this.time < h.next) return; h.next = this.time + (h.sweep ? 0.2 : 0.17);
    let x, z; if (h.sweep) { const go = -24 + (this.time - h.from + 1) * 5.4, side = (this.r() - 0.5) * 34; x = h.x + Math.sin(h.dir) * go + Math.cos(h.dir) * side; z = h.z + Math.cos(h.dir) * go - Math.sin(h.dir) * side; }
    else { const a = this.r() * 6.283, d = Math.sqrt(this.r()) * h.r; x = h.x + Math.sin(a) * d; z = h.z + Math.cos(a) * d; }
    this.strikes.push({ x, z, y: Math.max(this.world.height(x, z), this.sea), at: this.time + 1.1, r: 3.6 });
  }
  // Animals close by come to the noise. If none are, some were on their way.
  drawBeasts(f) {
    const who = [...f.who].filter(a => a.alive), prey = who.sort((a, b) => a.hp - b.hp)[0]; if (!prey) return;
    let come = this.beasts.filter(b => b.alive && BEASTS[b.kind] && dist(b, f) < 70 && b.y > this.sea - 0.5).sort((a, b) => dist(a, f) - dist(b, f)).slice(0, 3);
    if (!come.length) {
      const kinds = this.world.arena.beasts, kind = kinds[Math.floor(this.r() * kinds.length)], n = kind === 'bogback' ? 1 : 2; let best = null, bs = -1;
      for (let i = 0; i < 14; i++) { const a = this.r() * 6.283, d = 26 + this.r() * 12, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (this.world.height(x, z) < this.sea + 0.5) continue; const s = this.world.wood(x, z) + this.world.cover(x, z); if (s > bs) { bs = s; best = [x, z]; } }
      if (!best) return; for (let i = 0; i < n; i++) come.push(this.spawnBeast(kind, best[0] + i * 1.8, best[1]));
    }
    come.forEach((b, i) => { b.hunt = who[i % who.length] || prey; b.huntT = this.time + 24; });
    this.emit('drawn', { kind: come[0].kind, n: come.length, x: f.x, z: f.z });
  }
  stepSquall(dt) {
    // Storms wait for a fight to break over, but not for ever.
    if (this.squallAt.length && this.time > this.squallAt[0] + 40 * this.pace) { this.squallAt.shift(); if (this.squall <= 0) { this.squall = STORM; this.emit('squall'); } }
    if (this.squall > 0) {
      this.squall -= dt; this.strikeCd -= dt; if (this.squall <= 0) this.emit('squallEnd');
      if (this.strikeCd <= 0) {
        this.strikeCd = 1.4 + this.r() * 1.8;
        const near = this.living(), a = near[Math.floor(this.r() * near.length)];
        const t = this.r() < 0.5 ? a : this.player.alive ? this.player : a, an = this.r() * 6.28, d = this.r() * 16;
        const x = t.x + Math.cos(an) * d, z = t.z + Math.sin(an) * d;
        this.strikes.push({ x, z, y: Math.max(this.world.height(x, z), this.sea), at: this.time + 1.5, r: 3.6 });
      }
      if (this.squall <= 0) this.emit('squallOver');
    }
    for (const s of this.strikes) if (!s.done && this.time > s.at) {
      s.done = true; this.emit('strike', { s });
      for (const a of [...this.living(), ...this.beasts]) if (a.alive && Math.hypot(a.x - s.x, a.z - s.z) < s.r) { const k = this.world.arena.strike; this.damage(a, k.dmg || 34, null, k.name); if (a.beast) continue; a.burn = k.burn; if (k.poison) a.poison = Math.max(a.poison, k.poison); if (k.bleed) a.bleed = Math.max(a.bleed, k.bleed); if (k.leg && a.alive && this.r() < 0.5) this.breakLeg(a); }
    }
    this.strikes = this.strikes.filter(s => this.time < s.at + 0.35);
  }
  stepPlayer(a, i, dt) {
    if (!i) return;
    a.yaw = i.yaw; a.crouch = i.crouch;
    const ranged = WEAPONS[a.weapon].ranged;
    a.blocking = i.block && !ranged && !a.attack && a.recoil <= 0 && a.stam > 5 && !a.swimming;
    const s = Math.sin(i.yaw), c = Math.cos(i.yaw);
    // On the rock: move to climb, jump to push off. Facing one, jump takes hold of it.
    if (a.climb ? i.jump && !a.climb.over : i.jump && this.climb(a)) { if (a.climb?.gone > 0 || a.climb?.held) this.letGo(a, 5); i = { ...i, jump: false }; }
    if (a.climb) { a.climb.held = true; a.blocking = false; a.crouch = false; this.move(a, i.x * c + i.z * s, -i.x * s + i.z * c, false, dt); if (!this.world.yard) this.stepBody(a, dt); return; }
    // A jump pressed just before landing still counts, and so does one just after stepping off an edge.
    a.air = a.ground ? 0 : (a.air || 0) + dt; if (i.jump) a.leap = 0.14; else a.leap = (a.leap || 0) - dt;
    if (a.leap > 0) { const edge = !a.ground && a.air < 0.1 && a.vy <= 0; if (edge) a.ground = true; if (this.jump(a)) { a.leap = 0; a.air = 1; } else if (edge) a.ground = false; }
    if (i.toss) this.toss(a, i.aim);
    if (ranged) {
      if (i.fire && a.inv[WEAPONS[a.weapon].ammo] > 0 && !a.attack && !a.swimming) { a.drawing = true; a.draw = Math.min(1, a.draw + dt / (a.weapon === 'darts' ? 0.35 : a.calling === 'fowler' ? 0.65 : 0.95)); }
      else if (a.drawing) { if (a.draw > 0.15 && !i.fire) this.shoot(a, i.aim, a.draw); a.drawing = false; a.draw = 0; }
    } else { a.drawing = false; a.draw = 0; // A click is remembered briefly, so one made late in a swing starts the next.
      a.winding = i.fire; a.buffer -= dt; if (i.pressed || (i.fire && !a.held)) a.buffer = 0.32; a.held = i.fire;
      if (a.buffer > 0 && !a.swimming && a.dodge <= 0 && this.swing(a)) a.buffer = 0;
    }
    if (i.kick) this.kick(a);
    if (i.dodge) this.dodge(a, i.x * c + i.z * s, -i.x * s + i.z * c);
    this.move(a, i.x * c + i.z * s, -i.x * s + i.z * c, i.run, dt);
    if (!this.world.yard) this.stepBody(a, dt);
  }
  // Air temperature in °C where someone stands.
  air(a) {
    const t = this.sun(), n = Math.max(0, Math.min(1, (t - 380) / 180)), [d, e] = this.world.arena.air;
    return (19 + d) * (1 - n) + (5 + e) * n - (this.squall > 0 ? 5 : 0) - a.y * 0.08;
  }
  stepBody(a, dt) {
    const depth = this.sea - this.world.height(a.x, a.z), fire = this.fires.some(f => dist(a, f) < 4.5), tent = (a.sheltered = this.tents.some(f => dist(a, f) < 2.6)), storm = this.squall > 0 && !fire && !tent ? this.world.arena.strike.wet : 0;
    if (a.swimming) a.wet = 100; else if (depth > 0.4) a.wet = Math.min(100, Math.max(a.wet, 45) + dt * 8);
    else if (this.world.mire(a.x, a.z) > 0.5 && a.wet < 50) a.wet = Math.min(50, a.wet + dt * 5);
    else if (storm) a.wet = Math.min(100, a.wet + dt * storm); else a.wet = Math.max(0, a.wet - dt * (fire ? 9 : 1.3));
    const want = Math.max(0, Math.min(100, (this.air(a) - a.wet * 0.08 + (fire ? 26 : 0) + (tent ? 9 : 0) + (a.coat ? 5 : 0) + 2) * 5.5));
    a.warmth += Math.sign(want - a.warmth) * Math.min(Math.abs(want - a.warmth), dt * (want > a.warmth ? (fire ? 7 : 2) : (a.perks.has('coldblood') ? 0.6 : 1.2) * (a.coat ? 0.5 : 1)));
    a.heat = this.air(a) > 26 && a.wet < 10 && (a.heat ? a.water < 60 : a.water < 40);
    if (a.warmth < 8) this.wither(a, dt * 0.8, 'the cold');
    a.still = a.speed < 0.1 && a.crouch && a.hurtT > 3 ? a.still + dt : 0; a.resting = a.still > 1.5;
    a.fatigue = Math.max(0, Math.min(100, a.fatigue + dt * (a.resting ? (fire || tent ? -16 : -8) : (a.speed > 5 ? 0.42 : 0.07 / this.pace) + (this.isNight() ? 0.2 : 0))));
    if (a.resting && a.bleed <= 0 && a.food > 15 && a.water > 15) a.hp = Math.min(Math.max(a.hp, 85), a.hp + dt * 0.45); // sleep mends most things, slowly
    a.stam = Math.min(a.stam, this.maxStam(a));
  }
  maxStam(a) { return 100 - Math.max(0, a.fatigue - 40) * 0.95; }
  upkeep(a, dt) {
    if (a.work && this.time - a.work.at > 0.04) a.work = null;
    a.hurtT += dt; a.useCd -= dt; a.rooted -= dt; a.dodge -= dt; a.dodgeCd = (a.dodgeCd || 0) - dt; a.tired -= dt; a.recoil -= dt; a.spent -= dt; if (a.blocking) { if (a.guardT > 8) a.guardT = a.lowT > 0.45 && a.isPlayer ? 0 : 1; a.guardT = Math.min(8, a.guardT + dt); a.lowT = 0; } else { a.guardT = 9; a.lowT += dt; }
    if (a.attack) {
      // Holding the button at the top of a swing winds it up into a heavy blow.
      const A = a.attack; if (a.winding && !A.kick && !A.hit && A.t >= A.dur * 0.28 && (A.charge || 0) < 1 && !WEAPONS[a.weapon].ranged) A.charge = Math.min(1, (A.charge || 0) + dt / 0.55); else A.t += dt * (a.isPlayer || A.hit ? 1 : Math.min(this.diff.tell, (A.dur * 0.45) / 0.36));
      if (!a.attack.hit && a.attack.t > a.attack.dur * 0.45) { a.attack.hit = true; this.resolveSwing(a); }
      if (a.attack && a.attack.t >= a.attack.dur) a.attack = null;
    }
    if (a.leg > 0) a.leg -= dt;
    // A wound left open too long turns bad. It saps you but never finishes you off by itself.
    if (a.bleed > 0 && !this.world.yard) { a.bleedT += dt; if (a.bleedT > 8 && !a.infected) { a.infected = true; this.emit('infected', { a }); } } else a.bleedT = Math.max(0, a.bleedT - dt * 0.2);
    if (a.infected && a.hp > 30) a.hp -= dt * 0.35;
    if (a.bleed > 0) { a.bleed -= dt; this.wither(a, dt * 1.3, 'blood loss'); }
    if (a.burn > 0) { a.burn -= dt * (a.wet > 40 || a.swimming || a.dodge > 0 ? 6 : 1); this.wither(a, dt * 3, 'burns'); }
    if (a.poison > 0) { a.poison -= dt; this.wither(a, dt * 1.9, 'poison'); }
    if (this.world.yard) { a.food = a.water = 100; if (a.hurtT > 3) a.hp = Math.min(100, a.hp + dt * 20); }
    const slow = a.calling === 'gleaner' ? 0.7 : 1;
    a.food = Math.max(0, a.food - (dt * 0.2 * slow) / Math.sqrt(this.pace)); a.water = Math.max(0, a.water - (dt * (a.heat ? 0.5 : 0.29) * this.world.arena.thirst) / Math.sqrt(this.pace));
    if (!a.swimming && !a.blocking && !a.attack && a.spent <= 0 && a.tired < 1) a.stam = Math.min(100, a.stam + dt * (a.food < 15 || a.water < 15 || a.warmth < 35 ? 7 : 15) * (a.infected || a.heat ? 0.6 : 1) * (a.speed > 5 ? 0.15 : 1));
    if (a.food <= 0) this.wither(a, dt * 0.7, 'hunger');
    if (a.water <= 0) this.wither(a, dt * 1.1, 'thirst');
    if (a.swimming) { a.stam = Math.max(0, a.stam - dt * (a.calling === 'diver' ? 5 : 10)); if (a.stam <= 0) this.wither(a, dt * 9, 'the sea'); }
    if (a.healLeft > 0) { const h = Math.min(a.healLeft, dt * 9); a.healLeft -= h; a.hp = Math.min(100, a.hp + h); }
    for (const f of this.fires) if (dist(a, f) < 4.5 && a.hurtT > 4) a.hp = Math.min(100, a.hp + dt * 2.5);
    if (a.food > 60 && a.water > 60 && a.hurtT > 12 && a.alive) a.hp = Math.min(100, a.hp + dt * 0.6);
    if (a.foes.size) for (const [id, t] of a.foes) if (this.time - t > 45) a.foes.delete(id);
    // Pick up spent arrows by walking over them.
    for (const l of this.loose) if (!l.taken && this.room(a, 'arrows') > 0 && Math.hypot(l.x - a.x, l.z - a.z) < 1.3 && Math.abs(l.y - a.y) < 2.5) { l.taken = true; this.give(a, { arrows: 1 }); this.emit('arrow', { a }); }
  }
  wither(a, n, kind) {
    if (!a.alive) return;
    a.hp -= n; a.lastHit = kind;
    if (a.hp <= 0) this.kill(a, a.lastFoe && a.lastFoe.alive && this.time - (a.foes.get(a.lastFoe.id) ?? -99) < 12 ? a.lastFoe : null, kind);
  }
  stepBeasts(dt) {
    for (const b of this.beasts) {
      if (!b.alive || !BEASTS[b.kind]) continue;
      const K = BEASTS[b.kind]; b.cd -= dt; b.rooted -= dt; b.speed = 0;
      for (const k of ['bleed', 'poison']) if (b[k] > 0) { b[k] -= dt; b.hp -= dt * 1.6; }
      if (b.hp <= 0) { this.kill(b, null, 'blood loss'); continue; }
      if (b.push) { b.x += b.push[0] * dt; b.z += b.push[1] * dt; b.push[0] *= 1 - 9 * dt; b.push[1] *= 1 - 9 * dt; if (Math.hypot(...b.push) < 0.2) b.push = null; }
      const h = this.world.height(b.x, b.z);
      let prey = null, pd = b.hurtT !== undefined && b.hp < K.hp ? Math.max(18, K.sight) : K.sight;
      for (const a of this.actors) if (a.alive) { const d = dist(a, b) + (a.crouch ? 8 : 0) + (a.perks.has('softtread') ? 4 : 0) - (a.lantern ? 6 : 0); if (d < pd) { pd = d; prey = a; } }
      if (!prey && b.hunt?.alive && this.time < b.huntT) prey = b.hunt;
      let go = null, sp = b.kind === 'bogback' ? 0 : 1.2;
      if (h < this.sea - 0.8) { go = { x: 0, z: 0 }; sp = 4; } else if (prey) { go = prey; sp = K.speed; }
      else { b.wander = (b.wander ?? this.r() * 6) + (this.r() - 0.5) * dt * 3; go = { x: b.x + Math.cos(b.wander), z: b.z + Math.sin(b.wander) }; }
      // A wolf that has bitten breaks off, then circles back.
      if (b.kind === 'stalker' && prey && b.cd > 0.55) { go = { x: b.x * 2 - prey.x + 1, z: b.z * 2 - prey.z }; sp = 4; }
      b.yaw += angDiff(yawTo(b, go), b.yaw) * Math.min(1, dt * 6);
      if (b.rooted > 0) sp = 0;
      if (prey && Math.abs(prey.y - b.y) < 1.9 && dist(prey, b) < K.reach && b.cd <= 0 && b.rooted <= 0) { b.cd = K.cd; b.snap = this.time; this.damage(prey, K.dmg, b, b.kind); }
      else if (!prey || dist(prey, b) > K.reach * 0.8 || b.cd > 0.55) { b.speed = sp; b.x -= Math.sin(b.yaw) * sp * dt; b.z -= Math.cos(b.yaw) * sp * dt; }
      for (const c of this.world.near(b.x, b.z)) { const d = Math.hypot(b.x - c.x, b.z - c.z), m = c.r + 0.8; if (d < m) { b.x = c.x + ((b.x - c.x) / (d || 1)) * m; b.z = c.z + ((b.z - c.z) / (d || 1)) * m; } }
      b.y = this.world.height(b.x, b.z);
    }
    this.beasts = this.beasts.filter(b => b.alive || this.time - b.diedAt < 15);
  }
  stepArrows(dt) {
    for (const p of this.arrows) {
      p.t += dt; p.vy -= 9 * dt;
      const steps = 5;
      for (let i = 0; i < steps && !p.done; i++) {
        p.x += (p.vx * dt) / steps; p.y += (p.vy * dt) / steps; p.z += (p.vz * dt) / steps;
        for (const t of [...this.actors, ...this.beasts]) {
          if (t === p.by || !t.alive || (this.allied(p.by, t) && !p.by.isPlayer)) continue;
          const dy = p.y - t.y;
          if (Math.hypot(p.x - t.x, p.z - t.z) < (t.beast ? 0.9 : 0.5) && dy > 0 && dy < (t.crouch ? 1.4 : 1.95)) {
            const far = dist(p.from, t) > 28;
            if (p.by.isPlayer && far) { this.addFavour(p.by, 6); if (!t.beast) this.emit('longshot'); }
            const head = !t.beast && dy > 1.5; if (head && p.toss && p.by.isPlayer) this.emit('headshot', { t, by: p.by });
            this.thrown = p.toss; this.damage(t, p.dmg * (head ? (p.toss && p.by.isPlayer ? 2.2 : 1.5) : 1), p.by, p.kind); this.thrown = false; p.done = true; if (p.toss) this.land(p, t.x, t.z); break;
          }
        }
        if (p.done) break;
        const g = this.world.height(p.x, p.z);
        if (p.y < g || this.world.near(p.x, p.z).some(c => Math.hypot(c.x - p.x, c.z - p.z) < c.r * 0.8 && p.y < c.top)) {
          p.done = true; if (p.toss) this.land(p);
          if (p.kind === 'bow' && (this.r() < 0.7 || p.by.perks.has('fletcher'))) this.loose.push({ x: p.x, z: p.z, y: Math.max(g, p.y), vx: p.vx, vy: p.vy, vz: p.vz });
        } else if (p.y < this.sea || p.t > 6) { p.done = true; if (p.toss) this.land(p); }
      }
    }
    this.arrows = this.arrows.filter(p => !p.done);
    this.loose = this.loose.filter(l => !l.taken);
  }
  stepThings() {
    if (!this.world.yard && this.clock > 0) {
      if (this.dropAt.length && this.time > this.dropAt[0]) { this.dropAt.shift(); if (this.living().length > 2) this.airdrop(); }
      if (this.stockAt && this.time > this.stockAt - 30 && !this.stockWarned) { this.stockWarned = true; if (this.living().length > 2) this.emit('restockSoon'); else this.stockAt = 0; }
      if (this.stockAt && this.time > this.stockAt) { this.stockAt = 0; this.restock(); }
    }
    for (const s of this.snares) if (!s.done && this.time > s.armed) for (const t of [...this.actors, ...this.beasts]) {
      if (!t.alive || t === s.by || this.allied(s.by, t) || Math.hypot(t.x - s.x, t.z - s.z) > 0.95) continue;
      s.done = true; t.rooted = 3.5; this.damage(t, 18, s.by, 'snare'); this.emit('snared', { t, by: s.by }); break;
    }
    this.snares = this.snares.filter(s => !s.done);
    this.tents = this.tents.filter(f => f.y > this.sea);
    this.fires = this.fires.filter(f => this.time < f.until && f.y > this.sea);
    for (const g of this.gifts) if (!g.done && this.time > g.land) {
      g.done = g.open = true;
      this.world.crates.push({ kind: 'gift', air: g.air, x: g.x, z: g.z, y: g.y, inv: g.g.inv || {}, weapon: g.g.weapon, armour: g.g.armour || 0, open: false, tier: 3, rot: 0 });
      this.emit('giftLanded', { g });
    }
    this.gifts = this.gifts.filter(g => !g.done);
  }
}
