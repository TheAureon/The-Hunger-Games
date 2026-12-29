// Match rules. No rendering or DOM here, so whole matches can run headless in tests.
import { World, rng } from './world.js';
import { WEAPONS, RECIPES, GIFTS, RIVALS, TRAITS, DIFFICULTY, TIDES } from './data.js';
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
    });
  }
}

export class Sim {
  constructor({ seed = 1, calling = 'diver', difficulty = 'rough', autopilot = false } = {}) {
    nextId = 1;
    this.world = new World(seed);
    this.r = rng(seed ^ 0x9e3779b9);
    this.diff = DIFFICULTY[difficulty];
    this.time = 0; this.sea = 0; this.phase = 0; this.over = false;
    this.events = []; this.arrows = []; this.loose = []; this.snares = []; this.fires = []; this.beasts = []; this.gifts = []; this.strikes = [];
    this.squallAt = [160 + this.r() * 60, 440 + this.r() * 60]; this.squall = 0; this.strikeCd = 0;
    this.actors = [];
    const roster = [['You', null], ...RIVALS], turn = this.r() * 6.28;
    const slots = roster.map((_, i) => i).sort(() => this.r() - 0.5);
    roster.forEach(([name, trait], i) => {
      const p = this.world.shore(turn + (slots[i] / roster.length) * Math.PI * 2, 1.6);
      const a = new Actor(name, p.x, p.z);
      a.y = this.world.height(p.x, p.z); a.yaw = yawTo(a, { x: 0, z: 0 }); a.landing = { ...p, yaw: a.yaw };
      if (trait) { a.trait = trait; a.aggr = Math.max(0.05, TRAITS[trait].aggr + this.diff.aggr); a.calling = Object.keys({ diver: 1, fowler: 1, mason: 1, gleaner: 1 })[i % 4]; }
      else { a.isPlayer = true; a.calling = calling; a.auto = autopilot; a.trait = 'steadfast'; a.aggr = 0.4; if (calling === 'fowler') a.inv.snare = 1; }
      this.actors.push(a);
    });
    this.player = this.actors[0];
    // A few rivals arrive already sworn to each other.
    const free = this.actors.slice(1).sort(() => this.r() - 0.5);
    for (let i = 0; i < 3; i++) { const a = free.pop(), b = free.pop(); a.pact = b.pact = 'r' + i; }
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  living() { return this.actors.filter(a => a.alive); }
  allied(a, b) { return a !== b && a.pact && a.pact === b.pact; }
  nextTide() { return TIDES[this.phase] || null; }
  // Level the sea will reach soon; rivals treat anything lower as unsafe.
  dangerLevel() {
    const t = this.nextTide();
    return t && this.time > t[0] - 32 ? t[2] : this.sea;
  }
  isNight() { return this.time > 520; }
  has(a, need) { return Object.entries(need).every(([k, n]) => (a.inv[k] || 0) >= n); }
  give(a, inv) { for (const k in inv) a.inv[k] = (a.inv[k] || 0) + inv[k]; }
  addWeapon(a, w) {
    if (a.weapons.includes(w)) return false;
    a.weapons.push(w);
    return true;
  }
  addFavour(a, n) { a.favour = Math.max(0, a.favour + n); if (a.isPlayer) this.emit('favour', { n }); }

  // ---- movement -------------------------------------------------------------
  // dx,dz is a direction of length 0..1; run is sprint.
  move(a, dx, dz, run, dt) {
    const w = this.world, ground = w.height(a.x, a.z), depth = this.sea - ground;
    a.swimming = depth > 1.25;
    let sp = 0;
    const len = Math.hypot(dx, dz);
    if (len > 0.01 && a.rooted <= 0) {
      if (len > 1) { dx /= len; dz /= len; }
      const canRun = run && a.stam > 1 && a.tired <= 0 && !a.crouch && !a.blocking && !a.drawing;
      sp = a.crouch ? 2.1 : a.blocking || a.drawing ? 2.4 : canRun ? 7 : 4.3;
      if (a.swimming) sp = 2.6; else if (depth > 0.4) sp *= 0.65;
      const rise = (w.height(a.x + dx, a.z + dz) - ground);
      if (!a.swimming && rise > 0) sp *= Math.max(0.4, 1 - rise * 0.45);
      if (canRun) { a.stam -= (a.calling === 'diver' ? 8 : 12) * dt; if (a.stam <= 1) a.tired = 1.5; }
      a.x += dx * sp * dt; a.z += dz * sp * dt;
    }
    a.speed = sp;
    for (const c of w.near(a.x, a.z)) {
      const ox = a.x - c.x, oz = a.z - c.z, d = Math.hypot(ox, oz), m = c.r + 0.4;
      if (d < m && a.y < c.top) { const k = d || 1; a.x = c.x + (ox / k) * m; a.z = c.z + (oz / k) * m; }
    }
    const rr = Math.hypot(a.x, a.z); if (rr > 205) { a.x *= 205 / rr; a.z *= 205 / rr; }
    const floor = Math.max(w.height(a.x, a.z), this.sea - 1.25);
    a.vy -= 20 * dt; a.y += a.vy * dt;
    a.ground = a.y <= floor + 0.02 || (a.vy <= 0 && a.y < floor + 0.35);
    if (a.ground) { a.y = floor; a.vy = 0; }
  }
  jump(a) { if (a.ground && !a.swimming && a.rooted <= 0 && a.stam > 8) { a.vy = 7; a.stam -= 6; a.ground = false; } }

  // ---- combat ---------------------------------------------------------------
  swing(a) {
    const w = WEAPONS[a.weapon];
    if (a.attack || w.ranged || a.stam < w.stam * 0.6) return false;
    a.stam = Math.max(0, a.stam - w.stam); a.blocking = false;
    a.attack = { t: 0, dur: w.dur, hit: false };
    this.emit('swing', { a });
    return true;
  }
  resolveSwing(a) {
    const w = WEAPONS[a.weapon];
    let best = null, bd = 99;
    for (const t of [...this.actors, ...this.beasts]) {
      if (t === a || !t.alive) continue;
      const d = dist(a, t) - (t.beast ? 0.7 : 0.35);
      if (d > w.reach || Math.abs(t.y - a.y) > 2.4) continue;
      if (d > 0.5 && Math.abs(angDiff(yawTo(a, t), a.yaw)) > w.arc) continue;
      if (this.allied(a, t) && !a.isPlayer) continue;
      if (d < bd) { bd = d; best = t; }
    }
    if (best) this.damage(best, w.dmg * (0.9 + this.r() * 0.2), a, a.weapon);
  }
  shoot(a, dir, charge) {
    if (!(a.inv.arrows > 0) || a.attack) return false;
    a.inv.arrows--; a.stam = Math.max(0, a.stam - 5);
    const v = 26 + 26 * charge;
    this.arrows.push({ x: a.x + dir.x * 0.6, y: a.y + 1.5, z: a.z + dir.z * 0.6, vx: dir.x * v, vy: dir.y * v, vz: dir.z * v, by: a, dmg: 12 + 24 * charge, t: 0, from: { x: a.x, z: a.z } });
    a.attack = { t: 0, dur: 0.35, hit: true };
    this.emit('shoot', { a });
    return true;
  }
  damage(t, n, by, kind) {
    if (!t.alive || this.over) return;
    if (by && !by.beast && !by.isPlayer && t.isPlayer) n *= this.diff.dmg;
    let blocked = false;
    if (t.blocking && by && kind !== 'snare' && t.stam > 4 && Math.abs(angDiff(yawTo(t, by), t.yaw)) < 1.2) {
      n *= 0.25; t.stam -= t.calling === 'mason' ? 7 : 13; blocked = true;
    }
    if (t.calling === 'mason') n *= 0.85;
    if (t.armour > 0 && by) { const s = n * 0.35; t.armour -= s; n -= s; }
    t.hp -= n; t.hurtT = 0; t.healLeft *= 0.5; t.lastHit = kind;
    this.emit('hit', { t, by, n, kind, blocked });
    if (by && !by.beast && !t.beast) {
      t.foes.set(by.id, this.time); t.lastFoe = by;
      if (this.allied(t, by)) this.breakPact(by, t);
      if (by.isPlayer) this.addFavour(by, 1);
    }
    if (t.hp <= 0) this.kill(t, by, kind);
  }
  kill(t, by, kind) {
    t.alive = false; t.hp = 0; t.diedAt = this.time;
    if (t.beast) { this.emit('beastDown', { t, by }); if (by && !by.beast) { this.give(by, { food: 1 }); this.addFavour(by, 8); } return; }
    // Hits soon before a drowning or fall still earn the kill.
    const killer = by && !by.beast ? by : null;
    t.place = this.living().length + 1;
    if (killer) { killer.kills++; this.addFavour(killer, 25); if (killer.hp > 0) killer.foes.delete(t.id); }
    const inv = { ...t.inv }; for (const k in inv) inv[k] = Math.ceil(inv[k] * 0.7);
    this.world.crates.push({ kind: 'pack', x: t.x, z: t.z, y: Math.max(this.world.height(t.x, t.z), 0), inv, weapons: t.weapons.filter(w => w !== 'fists'), armour: t.armour > 15 ? t.armour : 0, open: false, tier: 2, rot: t.yaw });
    this.emit('death', { t, by, kind, left: this.living().length });
    const left = this.living();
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
  offerPact(a, t) {
    if (!t || t.beast || this.pactsOver) return 'none';
    if (this.allied(a, t)) return 'already';
    if ((t.noPactUntil || 0) > this.time) return 'refused';
    t.noPactUntil = this.time + 25;
    const mates = this.living().filter(o => a.pact && o.pact === a.pact).length;
    let chance = TRAITS[t.trait].truce + Math.min(0.2, a.favour / 300) - (t.foes.has(a.id) ? 0.6 : 0) + (t.hp < 45 ? 0.15 : 0);
    if (mates >= 3) return 'full';
    if (t.pact) chance = 0;
    if (this.r() > chance) return 'refused';
    if (!a.pact) a.pact = 'p' + a.id;
    t.pact = a.pact; t.sworn = this.time; t.foes.delete(a.id); a.foes.delete(t.id);
    return 'sworn';
  }

  // ---- items ----------------------------------------------------------------
  interactable(a) {
    const near = (o, r) => Math.hypot(o.x - a.x, o.z - a.z) < r && Math.abs(o.y - a.y) < 3;
    let best = null, bd = 9;
    const consider = (o, r, act, kind) => {
      if (!near(o, r)) return;
      const d = Math.hypot(o.x - a.x, o.z - a.z) + Math.abs(angDiff(yawTo(a, o), a.yaw)) * 0.5 - (kind === 'crate' ? 1 : 0);
      if (d < bd) { bd = d; best = { o, act, kind }; }
    };
    for (const c of this.world.crates) if (!c.open) consider(c, 2.3, c.kind === 'pack' ? 'Search the pack' : 'Open the crate', 'crate');
    for (const s of this.world.springs) if (s.y > this.sea) consider(s, 2.6, 'Drink from the spring', 'spring');
    for (const n of this.world.nodes) if (n.charges > 0 && n.y > this.sea - 0.6) {
      if (Math.abs(n.x - a.x) > 3 || Math.abs(n.z - a.z) > 3) continue;
      consider(n, 2.4, { cypress: 'Cut wood', coral: 'Cut wood', rock: 'Break stone', fibre: 'Pull fibre', herb: 'Pick herbs', fruit: 'Eat fruit' }[n.type], 'node');
    }
    return best;
  }
  interact(a) {
    if (a.useCd > 0) return null;
    const i = this.interactable(a); if (!i) return null;
    a.useCd = 0.45;
    const { o, kind } = i;
    if (kind === 'crate') { this.openCrate(a, o); }
    else if (kind === 'spring') { a.water = Math.min(100, a.water + 40); this.emit('drink', { a }); }
    else {
      o.charges--;
      const n = a.calling === 'gleaner' ? 2 : 1;
      if (o.type === 'fruit') { a.food = Math.min(100, a.food + 20 * (n === 2 ? 1.5 : 1)); a.water = Math.min(100, a.water + 10); this.emit('eat', { a }); }
      else {
        const k = { cypress: 'wood', coral: 'wood', rock: 'stone', fibre: 'fibre', herb: 'herb' }[o.type];
        const got = { [k]: k === 'fibre' ? 2 * n : n };
        this.give(a, got); this.emit('gather', { a, got, node: o });
      }
      if (o.charges <= 0) this.emit('spent', { node: o });
    }
    return i;
  }
  openCrate(a, c) {
    c.open = true; a.crates++;
    this.give(a, c.inv);
    const got = [];
    for (const w of c.weapons || (c.weapon ? [c.weapon] : [])) if (this.addWeapon(a, w)) got.push(w);
    if (c.armour > a.armour) { a.armour = c.armour; got.push('vest'); }
    if (got.length && a.weapon === 'fists') a.weapon = got.find(w => WEAPONS[w]) || 'fists';
    this.addFavour(a, 2);
    this.emit('loot', { a, inv: c.inv, got, crate: c });
  }
  use(a, what) {
    if (a.useCd > 0 || !(a.inv[what] > 0)) return false;
    if (what === 'bandage') { if (a.hp >= 99) return false; a.healLeft = Math.min(70, a.healLeft + 40); }
    else if (what === 'food') { if (a.food > 97) return false; a.food = Math.min(100, a.food + 40); }
    else if (what === 'skin') { if (a.water > 97) return false; a.water = Math.min(100, a.water + 45); }
    else if (what === 'snare') {
      const x = a.x - Math.sin(a.yaw) * 1.2, z = a.z - Math.cos(a.yaw) * 1.2;
      this.snares.push({ x, z, y: this.world.height(x, z), by: a, armed: this.time + 1.2 });
    } else return false;
    a.inv[what]--; a.useCd = 0.7;
    this.emit('use', { a, what });
    return true;
  }
  craft(a, id) {
    const r = RECIPES.find(o => o.id === id);
    if (!r || !this.has(a, r.need) || (r.weapon && a.weapons.includes(r.weapon)) || (r.place && a.swimming)) return false;
    for (const k in r.need) a.inv[k] -= r.need[k];
    if (r.give) this.give(a, r.give);
    if (r.weapon) { this.addWeapon(a, r.weapon); if (a.weapon === 'fists') a.weapon = r.weapon; }
    if (r.place) { const x = a.x - Math.sin(a.yaw) * 1.6, z = a.z - Math.cos(a.yaw) * 1.6; this.fires.push({ x, z, y: this.world.height(x, z), until: this.time + 75 }); }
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
    this.gifts.push({ x, z, g, land: this.time + 7, y: this.world.height(x, z) });
    this.emit('giftSent', { a, g });
    return true;
  }

  // ---- step -----------------------------------------------------------------
  step(dt, input) {
    if (this.over) return;
    this.time += dt;
    this.stepSea(dt); this.stepSquall(dt);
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
      for (let i = 0; i < n && this.beasts.filter(b => b.alive).length < 7; i++) {
        const p = this.world.shore(this.r() * 6.28, this.sea + 0.3);
        this.beasts.push({ beast: true, id: 'b' + nextId++, name: 'a tidecrawler', ...p, y: 0, yaw: 0, hp: 48, alive: true, cd: 0, speed: 0 });
      }
      for (const a of this.living()) if (a.isPlayer) this.addFavour(a, 8);
    }
  }
  stepSquall(dt) {
    if (this.squallAt.length && this.time > this.squallAt[0]) { this.squallAt.shift(); this.squall = 42; this.emit('squall'); }
    if (this.squall > 0) {
      this.squall -= dt; this.strikeCd -= dt;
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
      for (const a of [...this.living(), ...this.beasts]) if (a.alive && Math.hypot(a.x - s.x, a.z - s.z) < s.r) this.damage(a, 34, null, 'lightning');
    }
    this.strikes = this.strikes.filter(s => this.time < s.at + 0.35);
  }
  stepPlayer(a, i, dt) {
    if (!i) return;
    a.yaw = i.yaw; a.crouch = i.crouch;
    const ranged = WEAPONS[a.weapon].ranged;
    a.blocking = i.block && !ranged && !a.attack && a.stam > 5 && !a.swimming;
    const s = Math.sin(i.yaw), c = Math.cos(i.yaw);
    if (i.jump) this.jump(a);
    if (ranged) {
      if (i.fire && a.inv.arrows > 0 && !a.attack && !a.swimming) { a.drawing = true; a.draw = Math.min(1, a.draw + dt / (a.calling === 'fowler' ? 0.65 : 0.95)); }
      else if (a.drawing) { if (a.draw > 0.15 && !i.fire) this.shoot(a, i.aim, a.draw); a.drawing = false; a.draw = 0; }
    } else { a.drawing = false; a.draw = 0; if (i.fire && !a.swimming) this.swing(a); }
    this.move(a, i.x * c + i.z * s, -i.x * s + i.z * c, i.run, dt);
  }
  upkeep(a, dt) {
    a.hurtT += dt; a.useCd -= dt; a.rooted -= dt; a.tired -= dt;
    if (a.attack) {
      a.attack.t += dt;
      if (!a.attack.hit && a.attack.t > a.attack.dur * 0.45) { a.attack.hit = true; this.resolveSwing(a); }
      if (a.attack && a.attack.t >= a.attack.dur) a.attack = null;
    }
    const slow = a.calling === 'gleaner' ? 0.7 : 1;
    a.food = Math.max(0, a.food - dt * 0.2 * slow); a.water = Math.max(0, a.water - dt * 0.29);
    if (!a.swimming && !a.blocking && !a.attack && a.tired < 1) a.stam = Math.min(100, a.stam + dt * (a.food < 15 || a.water < 15 ? 7 : 15) * (a.speed > 5 ? 0.15 : 1));
    if (a.food <= 0) this.wither(a, dt * 0.7, 'hunger');
    if (a.water <= 0) this.wither(a, dt * 1.1, 'thirst');
    if (a.swimming) { a.stam = Math.max(0, a.stam - dt * (a.calling === 'diver' ? 5 : 10)); if (a.stam <= 0) this.wither(a, dt * 9, 'the sea'); }
    if (a.healLeft > 0) { const h = Math.min(a.healLeft, dt * 9); a.healLeft -= h; a.hp = Math.min(100, a.hp + h); }
    for (const f of this.fires) if (dist(a, f) < 4.5 && a.hurtT > 4) a.hp = Math.min(100, a.hp + dt * 2.5);
    if (a.food > 60 && a.water > 60 && a.hurtT > 12 && a.alive) a.hp = Math.min(100, a.hp + dt * 0.6);
    if (a.foes.size) for (const [id, t] of a.foes) if (this.time - t > 45) a.foes.delete(id);
    // Pick up spent arrows by walking over them.
    for (const l of this.loose) if (!l.taken && Math.hypot(l.x - a.x, l.z - a.z) < 1.3 && Math.abs(l.y - a.y) < 2.5) { l.taken = true; this.give(a, { arrows: 1 }); this.emit('arrow', { a }); }
  }
  wither(a, n, kind) {
    if (!a.alive) return;
    a.hp -= n; a.lastHit = kind;
    if (a.hp <= 0) this.kill(a, a.lastFoe && a.lastFoe.alive && this.time - (a.foes.get(a.lastFoe.id) ?? -99) < 12 ? a.lastFoe : null, kind);
  }
  stepBeasts(dt) {
    for (const b of this.beasts) {
      if (!b.alive) continue;
      b.cd -= dt; b.speed = 0;
      const h = this.world.height(b.x, b.z);
      let prey = null, pd = 20;
      for (const a of this.actors) if (a.alive) { const d = dist(a, b) + (a.crouch ? 8 : 0); if (d < pd) { pd = d; prey = a; } }
      let go = null, sp = 1.2;
      if (h < this.sea - 0.8) { go = { x: 0, z: 0 }; sp = 4; } else if (prey) { go = prey; sp = 4.7; }
      else { b.wander = (b.wander ?? this.r() * 6) + (this.r() - 0.5) * dt * 3; go = { x: b.x + Math.cos(b.wander), z: b.z + Math.sin(b.wander) }; }
      b.yaw += angDiff(yawTo(b, go), b.yaw) * Math.min(1, dt * 5);
      if (prey && dist(prey, b) < 1.9) { if (b.cd <= 0) { b.cd = 1.5; b.snap = this.time; this.damage(prey, 11, b, 'tidecrawler'); } }
      else { b.speed = sp; b.x -= Math.sin(b.yaw) * sp * dt; b.z -= Math.cos(b.yaw) * sp * dt; }
      for (const c of this.world.near(b.x, b.z)) { const d = Math.hypot(b.x - c.x, b.z - c.z), m = c.r + 0.8; if (d < m) { b.x = c.x + ((b.x - c.x) / (d || 1)) * m; b.z = c.z + ((b.z - c.z) / (d || 1)) * m; } }
      b.y = this.world.height(b.x, b.z);
    }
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
            if (p.by.isPlayer && far) this.addFavour(p.by, 6);
            this.damage(t, p.dmg * (!t.beast && dy > 1.5 ? 1.5 : 1), p.by, 'bow'); p.done = true; break;
          }
        }
        if (p.done) break;
        const g = this.world.height(p.x, p.z);
        if (p.y < g || this.world.near(p.x, p.z).some(c => Math.hypot(c.x - p.x, c.z - p.z) < c.r * 0.8 && p.y < c.top)) {
          p.done = true;
          if (this.r() < 0.7) this.loose.push({ x: p.x, z: p.z, y: Math.max(g, p.y), vx: p.vx, vy: p.vy, vz: p.vz });
        } else if (p.y < this.sea || p.t > 6) p.done = true;
      }
    }
    this.arrows = this.arrows.filter(p => !p.done);
    this.loose = this.loose.filter(l => !l.taken);
  }
  stepThings() {
    for (const s of this.snares) if (!s.done && this.time > s.armed) for (const t of [...this.actors, ...this.beasts]) {
      if (!t.alive || t === s.by || this.allied(s.by, t) || Math.hypot(t.x - s.x, t.z - s.z) > 0.95) continue;
      s.done = true; t.rooted = 3.5; this.damage(t, 18, s.by, 'snare'); this.emit('snared', { t, by: s.by }); break;
    }
    this.snares = this.snares.filter(s => !s.done);
    this.fires = this.fires.filter(f => this.time < f.until && f.y > this.sea);
    for (const g of this.gifts) if (!g.done && this.time > g.land) {
      g.done = true;
      this.world.crates.push({ kind: 'gift', x: g.x, z: g.z, y: g.y, inv: g.g.inv || {}, weapon: g.g.weapon, armour: g.g.armour || 0, open: false, tier: 3, rot: 0 });
      this.emit('giftLanded', { g });
    }
    this.gifts = this.gifts.filter(g => !g.done);
  }
}
