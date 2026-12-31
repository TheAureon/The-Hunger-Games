// Checks individual rules.
import assert from 'node:assert/strict';
import { Sim, yawTo } from '../src/sim.js';
import { CALLINGS, PERKS, PACK } from '../src/data.js';
import { Yard, TRIAL } from '../src/yard.js';
import { canSee, think } from '../src/ai.js';
import { duel } from './duel.mjs';
import { Hall } from '../src/hall.js';
import * as P from '../src/profile.js';

const idle = { x: 0, z: 0, yaw: 0, aim: { x: 0, y: 0, z: -1 } };
// Rules
{
  const s = new Sim({ seed: 3 }), [p, t] = s.actors;
  s.give(p, { wood: 2, stone: 1 });
  assert(s.craft(p, 'spear')); assert.equal(p.weapon, 'spear'); assert.equal(p.inv.wood, 0); assert(!s.craft(p, 'spear'));
  t.x = p.x; t.z = p.z - 2; t.y = p.y; p.yaw = yawTo(p, t); t.calling = 'diver'; t.pact = null;
  s.swing(p); for (let i = 0; i < 20; i++) s.upkeep(p, 1 / 30);
  assert(t.hp < 100, 'spear should connect');
  const before = t.hp; t.blocking = true; t.yaw = yawTo(t, p); s.damage(t, 20, p, 'spear');
  assert(before - t.hp < 6, 'block should absorb most of a hit');
  t.blocking = false; t.foes.clear(); s.r = () => 0.01;
  assert.equal(s.offerPact(p, t), 'sworn'); assert(s.allied(p, t));
  s.damage(t, 5, p, 'spear'); assert(!s.allied(p, t), 'hitting an ally ends the pact');
  p.favour = 30; assert(!s.buyGift(p, 'cutlass')); assert(s.buyGift(p, 'meal')); assert.equal(p.favour, 5);
}
for (const c in CALLINGS) { const s = new Sim({ seed: 5, calling: c }); for (let i = 0; i < 300; i++) s.step(1 / 30, idle); }
{ // An idle player drowns or falls, and the match stays valid
  const s = new Sim({ seed: 8 }); while (s.player.alive && s.time < 900) s.step(1 / 30, idle);
  assert(!s.player.alive); console.log('idle player died at', Math.round(s.time), 'of', s.player.lastHit);
}
{ // Pack space
  const s = new Sim({ seed: 4 }), p = s.player;
  assert.equal(s.give(p, { wood: 5, food: 2 }), null); assert.equal(s.spaces(p), 2); assert.equal(p.hot[0], 'food');
  const left = s.give(p, { stone: 500 }); assert.equal(s.spaces(p), PACK); assert.equal(left.stone, 500 - (PACK - 2) * 8);
  assert(!s.addWeapon(p, 'maul')); assert(s.drop(p, 'stone')); assert(s.addWeapon(p, 'maul'));
  const c = { kind: 'crate', x: 0, z: 0, inv: { wood: 900 }, weapon: 'bow', open: false }; s.openCrate(p, c);
  assert(!c.open && c.inv.wood > 0, 'a full pack leaves the rest behind'); assert(p.weapons.includes('bow'));
}
{ // Body and wounds
  const s = new Sim({ seed: 4 }), [p, t] = s.actors; p.wet = 100; s.time = 600;
  for (let i = 0; i < 60 * 100; i++) { p.food = p.water = p.wet = 100; s.stepBody(p, 1 / 60); } assert(p.warmth < 8 && p.hp < 100, 'wet nights freeze');
  s.fires.push({ x: p.x, z: p.z, y: p.y, until: 1e9 }); p.crouch = true; p.fatigue = 90; for (let i = 0; i < 60 * 25; i++) { p.hurtT = 9; s.stepBody(p, 1 / 60); } assert(p.warmth > 90 && p.wet < 5 && p.fatigue < 5, 'fire and rest help');
  p.bleed = 9; p.hp = 60; p.inv.bandage = 1; p.useCd = 0; s.use(p, 'bandage'); assert.equal(p.bleed, 0);
  p.poison = 9; p.inv.tonic = 1; p.useCd = 0; s.use(p, 'tonic'); assert.equal(p.poison, 0);
  t.hp = 100; t.calling = 'diver'; s.damage(t, 5, p, 'darts'); assert(t.poison > 0); s.damage(t, 5, p, 'maul'); assert(t.rooted > 0);
}
for (const k in PERKS) { const s = new Sim({ seed: 2, perks: [k], autopilot: true }); for (let i = 0; i < 900; i++) s.step(1 / 30); }
{ const s = new Sim({ seed: 2, perks: ['secondwind'] }); s.damage(s.player, 500, s.actors[1], 'maul'); assert.equal(s.player.hp, 20); s.damage(s.player, 500, s.actors[1], 'maul'); assert(!s.player.alive); s.player.favour = 100; assert(s.meddle('stalkers', 40, s.actors[1])); assert(s.meddle('aid', 15, s.actors[1])); assert.equal(s.player.favour, 45); }
{ // The stealth run: creeping through in the lamp's blind moments works, walking in the open does not
  const go = (crouch, patient, delay) => { const y = new Yard({}), p = y.player; for (let i = 0; i < delay * 30; i++) y.step(1 / 60, idle); Object.assign(p, { x: 15.5, z: 12.2, yaw: 0, useCd: 0 }); y.interact(p); assert(y.creep); p.x = 17.5; let won, was = 0;
    for (let i = 0; i < 60 * 120 && won === undefined; i++) { const off = Math.abs(y.watcher.yaw - Math.PI), clear = off > 1 && off > was, edge = y.world.cover(p.x, p.z) > 0 && y.world.cover(p.x, p.z - 0.4) < 1; was = off;
      y.step(1 / 60, { ...idle, crouch, z: patient && edge && !clear ? 0 : -1 }); for (const e of y.events) if (e.type === 'creepEnd') won = e.won; y.events.length = 0; } return won; };
  const wins = (...a) => Array.from({ length: 20 }, (_, d) => go(...a, d)).filter(Boolean).length, r = [wins(true, true), wins(true, false), wins(false, false)]; console.log('# stealth run wins of 20: timed', r[0], 'crouched only', r[1], 'upright', r[2]);
  assert(r[0] === 20 && r[1] < 12 && r[2] < 3);
}
{ // The Dry Basin
  const y = new Yard({}), p = y.player; for (const r of y.world.crates) { p.x = r.x; p.z = r.z + 0.5; p.useCd = 0; y.interact(p); } assert.equal(p.weapons.length, 13);
  p.x = 7; p.z = 10.5; p.useCd = 0; p.yaw = 0; y.interact(p); assert(y.trial); let won;
  for (let i = 0; i < 60 * 70 && won === undefined; i++) { y.step(1 / 60, idle); if (i % 30 === 0) { const f = y.beasts.find(b => b.kind === 'fish' && b.alive); if (f) y.damage(f, 5, p, 'knife'); } for (const e of y.events) if (e.type === 'trialEnd') won = e.won; y.events.length = 0; }
  assert.equal(won, true); p.x = -7; p.useCd = 0; y.interact(p); for (let i = 0; i < 60 * 40; i++) y.step(1 / 60, idle); assert(p.alive);
}
{ // Weighty combat
  const s = new Sim({ seed: 9 }), [p, t] = s.actors; Object.assign(t, { x: p.x, z: p.z - 1.5, y: p.y, calling: 'diver', pact: null }); p.pact = null; p.yaw = 0; p.weapon = 'hatchet'; s.r = () => 0.5;
  const blow = hold => { t.hp = 100; t.x = p.x; t.z = p.z - 1.5; t.rooted = 0; p.stam = 100; p.attack = null; s.swing(p); for (let i = 0; i < 120 && p.attack; i++) { p.winding = i < hold; s.upkeep(p, 1 / 60); } return 100 - t.hp; };
  const light = blow(0), heavy = blow(90); assert(light > 15 && heavy > light * 1.5, `${light} ${heavy}`); assert(t.rooted > 0); assert(t.push);
  t.hp = 100; t.stam = 100; t.rooted = 0; t.ground = true; assert(s.dodge(t, 1, 0)); s.damage(t, 50, p, 'hatchet'); assert.equal(t.hp, 100); for (let i = 0; i < 30; i++) s.upkeep(t, 1 / 60); s.damage(t, 50, p, 'hatchet'); assert(t.hp < 100);
}
{ // The same, through real player input: tap, hold and dodge
  for (const [hold, least] of [[2, 15], [90, 30]]) {
    const s = new Sim({ seed: 9 }), [p, t] = s.actors; s.world.colliders.length = 0; s.world.grid.clear(); s.addWeapon(p, 'cutlass'); p.weapon = 'cutlass'; p.pact = t.pact = null; t.calling = 'diver';
    for (let i = 0; i < 130; i++) { Object.assign(t, { x: p.x, z: p.z - 1.6, y: p.y, plan: null, thinkT: 9, attack: null, blocking: false }); s.step(1 / 60, { ...idle, fire: i < hold }); }
    assert(100 - t.hp > least, `held ${hold}: ${100 - t.hp}`); for (const k in p) if (typeof p[k] === 'number') assert(!Number.isNaN(p[k]), k);
    const x = p.x; s.step(1 / 60, { ...idle, x: 1, dodge: true }); assert(p.dodge > 0); for (let i = 0; i < 20; i++) s.step(1 / 60, idle); assert(Math.abs(p.x - x) > 1.5);
  }
}
{ // Counters: timed block, heavy against block, late clicks, and rivals who stand and fight
  const mk = () => { const s = new Sim({ seed: 9 }), [p, t] = s.actors; Object.assign(t, { x: p.x, z: p.z - 1.5, y: p.y, calling: 'diver', pact: null }); Object.assign(p, { yaw: 0, pact: null, calling: 'diver' }); t.yaw = Math.PI; s.r = () => 0.5; return [s, p, t]; };
  let [s, p, t] = mk(); p.blocking = true; s.upkeep(p, 1 / 60); s.damage(p, 30, t, 'hatchet'); assert.equal(p.hp, 100); assert(t.recoil > 1 && p.riposte > s.time);
  [s, p, t] = mk(); p.blocking = true; for (let i = 0; i < 30; i++) s.upkeep(p, 1 / 60); s.damage(p, 30, t, 'hatchet'); assert(p.hp < 100 && p.hp > 90 && p.blocking); t.heavy = true; s.damage(p, 30, t, 'hatchet'); assert(!p.blocking && p.recoil > 0);
  [s, p, t] = mk(); t.x += 50; s.addWeapon(p, 'cutlass'); p.weapon = 'cutlass'; s.step(1 / 60, { ...idle, pressed: true }); assert(p.attack); const first = p.attack; for (let i = 0; i < 28; i++) s.step(1 / 60, idle); s.step(1 / 60, { ...idle, pressed: true }); assert.equal(p.attack, first); for (let i = 0; i < 12; i++) s.step(1 / 60, idle); assert(p.attack && p.attack !== first);
  const won = k => { let hp = 0; for (let i = 0; i < 12; i++) hp += duel(k, 'cutlass', 'hatchet', 'rough', i).hp; return hp / 12; }; const m = won('mash'), b = won('block'), d = won('dodge'); assert(b > m + 5 && d > m + 5, `mash ${m} block ${b} dodge ${d}`);
}
{ // Stealth: undergrowth hides, sprinting is heard, and a lost quarry is searched for
  const s = new Sim({ seed: 5 }), [p, t] = s.actors, w = s.world; let at = null; for (let i = 0; i < 9000 && !at; i++) { const x = Math.cos(i) * (40 + i % 90), z = Math.sin(i) * (40 + i % 90); if (w.cover(x, z) > 0.8 && w.slope(x, z) < 0.2) at = { x, z }; } assert(at);
  Object.assign(p, at, { y: w.height(at.x, at.z), crouch: true, speed: 0 }); Object.assign(t, { x: at.x + 9, z: at.z, y: w.height(at.x + 9, at.z), pact: null }); t.yaw = Math.PI / 2;
  assert(!canSee(s, t, p)); p.crouch = false; p.speed = 7; t.yaw = -Math.PI / 2; assert(canSee(s, t, p));
  p.crouch = true; p.speed = 0; s.actors.length = 2; s.beasts.length = 0; t.foes.set(p.id, 0); t.seen = { x: p.x, z: p.z, y: p.y, id: p.id, t: 0 }; t.food = t.water = 100; s.time = 1; think(s, t); assert.equal(t.plan.mode, 'go'); assert.equal(t.plan.to, t.seen);
  assert(new Sim({ seed: 5 }).world.crates.filter(c => c.kind === 'drop').length > 40);
}
{ // Injuries, their cures, and refilling a waterskin
  const s = new Sim({ seed: 6 }), p = s.player; s.breakLeg(p); assert(p.leg > 0); s.give(p, { bandage: 1, tonic: 1, skin: 1 }); assert(s.use(p, 'bandage')); assert.equal(p.leg, 0);
  p.bleed = 20; for (let i = 0; i < 600; i++) s.upkeep(p, 1 / 60); assert(p.infected); p.useCd = 0; assert(s.use(p, 'tonic')); assert(!p.infected);
  p.useCd = 0; p.water = 20; assert(s.use(p, 'skin')); assert.equal(p.inv.flask, 1); const w = s.world.springs[0]; Object.assign(p, { x: w.x + 1.6, z: w.z, y: w.y, useCd: 0 }); p.yaw = Math.PI / 2; s.sea = 0; s.world.crates.length = s.world.nodes.length = 0; assert.equal(s.interact(p)?.kind, 'spring'); assert.equal(p.inv.flask, 0); assert.equal(p.inv.skin, 1);
}
{ // What sets the newer arenas apart: towers block sight, mire slows, ravines cut the slopes
  const t = new Sim({ seed: 3, arena: 'town' }).world, k = t.towers.find(o => o.h > 4); assert(t.towers.length > 60); assert(t.walled({ x: k.x - 6, z: k.z }, { x: k.x + 6, z: k.z }));
  const s = new Sim({ seed: 3, arena: 'fen' }), w = s.world, p = s.player; let bog, firm; for (let i = 0; i < 9000 && !(bog && firm); i++) { const q = w.spot(6, 20, 2), m = w.mire(q.x, q.z); if (m > 0.95) bog ||= q; if (!m) firm ||= q; }
  const pace = q => { Object.assign(p, { x: q.x, z: q.z, y: q.y, stam: 100 }); s.sea = 0; s.move(p, 0.001, 0, false, 1 / 60); for (let i = 0; i < 40; i++) { s.move(p, 0.5, 0, false, 1 / 60); Object.assign(p, { x: q.x, z: q.z, y: q.y }); } return p.speed; }; assert(pace(bog) < pace(firm));
  const a = new Sim({ seed: 3, arena: 'splits' }).world, b = new Sim({ seed: 3 }).world; let deep = 0; for (let i = 0; i < a.h.length; i++) if (b.h[i] - a.h[i] > 4) deep++; assert(deep > 400, 'ravines ' + deep);
}
{ // Looks exchanged on the crossing carry into the match
  const s = new Sim({ seed: 8 }), of = t => s.actors.find(a => a.trait === t);
  assert.equal(s.greet(of('steadfast'), 'nod'), 'warm'); assert(of('steadfast').warm > 0); assert.equal(s.greet(of('proud'), 'nod'), 'scorned');
  const f = s.player.favour; assert.equal(s.greet(of('proud'), 'stare'), 'grudge'); assert(of('proud').foes.has(s.player.id)); assert.equal(s.greet(of('wary'), 'stare'), 'shy'); assert(!of('wary').foes.has(s.player.id)); assert(s.player.favour > f);
}
{ // Shelter keeps the storm off
  const s = new Sim({ seed: 9, arena: 'reef' }), p = s.player; s.squall = 99; s.stepBody(p, 1); assert(p.wet > 0); p.wet = 0; s.give(p, { wood: 4, fibre: 2 }); assert(s.craft(p, 'tent')); s.stepBody(p, 1); assert.equal(p.wet, 0);
}
{ const h = new Hall({}); for (let i = 0; i < 3600; i++) h.step(1 / 60, { ...idle, z: -1 }); assert(h.actors.every(a => a.alive && Math.hypot(a.x, a.z) < 25)); }
{ // Challenges
  const p = P.clean({}); assert(!P.owns(p, 'coat', 'moss')); assert.deepEqual(P.judge(p, { kills: 1 }), ['firstfall']); assert.equal(p.xp, 30); assert(P.owns(p, 'coat', 'moss')); assert.deepEqual(P.judge(p, { kills: 1 }), []);
}
{ // Progress
  const p = P.clean({ xp: 105, owned: ['bogus'] }); assert.equal(P.level(p).l, 2); assert.equal(P.points(p), 2); assert(P.unlock(p, 'pockets')); assert(P.unlock(p, 'hide')); assert(!P.unlock(p, 'rhythm'));
  assert.deepEqual(p.worn, ['pockets']); assert(!P.wear(p, 'hide')); P.wear(p, 'pockets'); assert(P.wear(p, 'hide'));
}
{ // An even circle, contested airdrops, a restock, and rivals with sponsors of their own
  const s = new Sim({ seed: 4, autopilot: true }), h = s.world.hub, far = s.actors.map(a => Math.hypot(a.x - h.x, a.z - h.z)); assert(Math.max(...far) - Math.min(...far) < 0.01);
  assert(s.airdrop()); const g = s.gifts[0]; assert(g.y > s.sea + 1); s.time = g.land + 0.1; s.stepThings(); assert(g.open && s.world.crates.some(c => c.air && c.x === g.x));
  s.restock(); assert.equal(s.world.crates.filter(c => Math.hypot(c.x, c.z) < 7 && c.kind === 'gift').length, 6);
  s.actors[1].favour = 40; assert(s.buyGift(s.actors[1], 'medic')); assert.equal(s.gifts.at(-1).a, s.actors[1]);
}
{ // One Breakwater, twenty-four harbours, and nobody starts much closer than anyone else
  for (let seed = 1; seed < 9; seed++) { const s = new Sim({ seed, home: 'Eelgate' }), b = s.world.hub; assert(s.actors.every(a => Math.hypot(a.x - b.x, a.z - b.z) < 65)); assert.equal(new Set(s.actors.map(a => a.home)).size, 24); const far = s.actors.map(q => Math.hypot(q.x - b.x, q.z - b.z)); assert(Math.max(...far) - Math.min(...far) < 7 && s.actors.every(q => Math.abs(q.y - b.y) < 0.3)); assert(s.world.crates.filter(c => Math.hypot(c.x - b.x, c.z - b.z) < 12).length >= 10); assert(s.world.nodes.every(n => Math.hypot(n.x - b.x, n.z - b.z) > 30)); }
}
{ // Lying still in safety rests you, mends you and brings the morning on; the start is grassy but no hiding place
  const s = new Sim({ seed: 5, pace: 1.6 }), p = s.player; s.actors.slice(1).forEach(a => { a.alive = false; }); s.over = false; Object.assign(p, { hp: 50, fatigue: 70, food: 50, water: 50 });
  for (let i = 0; i < 1200; i++) { s.upkeep(p, 1 / 60); p.crouch = true; p.speed = 0; s.exposure?.(p, 1 / 60); }
  const h = s.world.hub, c = s.world.cover(h.x + 20, h.z); assert(c > 0 && c < 0.55);
  const night = [...Array(1000)].map((_, i) => { s.time = i; return s.isNight(); }); assert(night.includes(true) && !night[200] && !night[500], 'night falls and lifts within a two-day match');
}
{ // Bodies take only a moment to reach a sprint and to stop, and a running blow lands harder than a standing one
  const s = new Sim({ seed: 5 }), p = s.player, t = s.actors[1]; s.world.colliders.length = 0; s.world.grid.clear(); Object.assign(p, { x: s.world.hub.x + 20, z: s.world.hub.z, stam: 100 }); p.y = s.world.height(p.x, p.z);
  s.move(p, 0, 1, true, 1 / 60); assert(p.speed > 0 && p.speed < 3); for (let i = 0; i < 40; i++) s.move(p, 0, 1, true, 1 / 60); assert(p.speed > 7);
  p.weapons.push('cutlass'); p.weapon = 'cutlass'; assert(s.swing(p) && p.attack.leap); p.attack = null; p.push = null; for (let i = 0; i < 40; i++) s.move(p, 0, 0, false, 1 / 60); assert.equal(p.speed, 0); p.lastSwing = -9; assert(s.swing(p) && !p.attack.leap);
}
{ // The wave fight runs from one opponent up to three, then pays out; losing ends it
  const run = win => { const y = new Yard({}), p = y.player; Object.assign(p, { x: -15.5, z: 12, useCd: 0 }); y.interact(p); assert(y.wave); let most = 0, end; for (let i = 0; i < 60 * 60 && !end; i++) { y.step(1 / 60, idle); const f = y.actors.filter(a => a.spar && a.alive); most = Math.max(most, f.length); if (win) f.forEach(a => y.kill(a, p)); else if (f.length) y.kill(p, f[0]); for (const e of y.events) if (e.type === 'wavesEnd') end = e; y.events.length = 0; } return [end?.won, most, y.wave]; };
  assert.deepEqual(run(true), [true, 3, null]); assert.deepEqual(run(false), [false, 1, null]);
}
{ // The archery range: ten arrows, rings times multiplier, nothing for shots from over the line, and it ends by itself
  const run = (z, off = 0) => { const y = new Yard({}), p = y.player; Object.assign(p, { x: -20, z: 11.4, useCd: 0 }); y.interact(p); assert(y.range && p.weapon === 'bow'); Object.assign(p, { x: -16.4, z }); let end, shots = 0;
    for (let i = 0; i < 60 * 65 && !end; i++) { const D = p.z - y.butts[0].z, t = D / 52, v = Math.hypot(off, 0.2 + 4.5 * t * t, D), full = p.draw >= 1; y.step(1 / 60, { ...idle, fire: !full, aim: { x: off / v, y: (0.2 + 4.5 * t * t) / v, z: -D / v } }); for (const e of y.events) { if (e.type === 'shoot') shots++; if (e.type === 'rangeEnd') end = e; } y.events.length = 0; }
    return [end.score, shots, y.range]; };
  assert.deepEqual(run(8), [100, 10, null]); assert.deepEqual(run(8, 0.5), [60, 10, null]); assert.deepEqual(run(8, 2), [0, 10, null]); assert.equal(run(4)[0], 0);
}
{ // Rivals have human hands: sideways movement spoils most of their arrows, and circling spoils most of their swings
  const rate = (weapon, gap, side) => { let tries = 0, hits = 0; for (let k = 0; k < 6; k++) { const s = new Sim({ seed: 60 + k, difficulty: 'deadly' }), [p, t] = s.actors; s.actors.length = 2; s.beasts.length = 0; s.world.colliders.length = 0; s.world.grid.clear(); s.stalkAt = []; s.squallAt = []; s.dropAt = []; s.stockAt = 1e9; s.time = 5; s.world.height = () => 20; s.world.cover = () => 0;
    [p, t].forEach((a, i) => Object.assign(a, { x: 40 + i * gap, z: 40, y: 20, pact: null })); Object.assign(t, { weapons: ['fists', weapon], weapon, inv: { arrows: 99 }, trait: 'proud', aggr: 1 }); t.foes.set(p.id, 0);
    while (s.time < 30) { p.hp = t.hp = p.stam = 100; p.bleed = 0; s.step(1 / 60, { ...idle, x: side(s.time), yaw: Math.atan2(p.x - t.x, p.z - t.z) }); for (const e of s.events) { if ((e.type === 'shoot' || e.type === 'swing') && e.a === t) tries++; if (e.type === 'hit' && e.t === p) hits++; } s.events.length = 0; } }
    assert(tries > 20); return hits / tries; };
  assert(rate('bow', 16, t => (Math.floor(t / 1.1) % 2 ? 1 : -1)) < 0.35); assert(rate('cutlass', 5, () => 1) < 0.45);
}
{ // Thrown weapons: a spear to the head kills, one to the body does not, and it can be picked up again
  const cast = rise => { const s = new Sim({ seed: 5 }), [p, t] = s.actors; s.actors.length = 2; s.beasts.length = 0; s.world.crates.length = 0; s.world.colliders.length = 0; s.world.grid.clear(); s.world.height = () => 20; s.time = 5; p.pact = t.pact = null;
    Object.assign(p, { x: 40, z: 40, y: 20, weapons: ['fists', 'spear'], weapon: 'spear' }); Object.assign(t, { x: 40, z: 34, y: 20, armour: 0, calling: 'diver', plan: null, thinkT: 99 });
    assert(s.toss(p, { x: 0, y: rise, z: -1 })); assert(!p.weapons.includes('spear')); for (let i = 0; i < 40; i++) s.step(1 / 60, idle); const c = s.world.crates.find(q => q.weapon === 'spear'); assert(c); p.x = c.x; p.z = c.z; p.attack = null; for (let i = 0; i < 2; i++) { p.useCd = 0; s.interact(p); } /* a pack may lie on top */ assert(p.weapons.includes('spear')); return t; };
  assert.equal(cast(0.055).alive, false); const t = cast(-0.05); assert(t.alive && t.hp < 80);
}
{ // The hunting party: four sworn rivals, who fall out before the end
  const s = new Sim({ seed: 8, autopilot: true }), n = () => s.living().filter(a => a.pact === 'hunt').length; assert.equal(n(), 4);
  let over = false; for (let i = 0; i < 60 * 1500 && !s.over; i++) { s.step(1 / 60, null); s.events.length = 0; if (s.living().length <= 7) { assert.equal(n(), 0); over = true; } } assert(s.over && over);
}
{ // Picking things up takes time that depends on the thing, and a blow or letting go starts it over
  const s = new Sim({ seed: 5 }), p = s.player; s.actors.length = 1; s.beasts.length = 0; s.world.crates.length = s.world.nodes.length = s.world.springs.length = 0; s.world.height = () => 20; s.time = 5; Object.assign(p, { x: 40, z: 40, y: 20 });
  const lay = o => { s.world.crates.length = 0; const c = { kind: 'drop', inv: {}, tier: 1, open: false, x: 40, z: 39, y: 20, ...o }; s.world.crates.push(c); p.weapons = ['fists']; p.weapon = 'fists'; p.work = null; p.useCd = 0; p.hurtT = 9; return c; }, hold = n => { let i = 0; for (; i < n; i++) { if (s.reach(p, 1 / 60)) break; s.step(1 / 60, idle); } return i / 60; };
  lay({ weapon: 'knife' }); const quick = hold(300); lay({ weapon: 'maul' }); const slow = hold(300); lay({ kind: 'crate' }); const box = hold(300); assert(quick > 0.2 && slow > quick * 2 && box > slow);
  const c = lay({ weapon: 'maul' }); hold(50); assert(p.work); s.damage(p, 1, null, 'x'); assert(!p.work && !c.open); hold(10); assert(!p.work); hold(40); assert(p.work && !c.open);
  for (let i = 0; i < 10; i++) s.step(1 / 60, idle); assert(!p.work);
}
{ // Backpacks, coats, fires that need feeding, and no endless hopping
  const s = new Sim({ seed: 4 }), p = s.player, box = o => ({ kind: 'crate', x: 0, z: 0, inv: {}, open: false, ...o }); assert.equal(s.capacity(p), PACK);
  s.openCrate(p, box({ bag: 2, inv: { stone: 80 } })); assert.equal(p.bag, 2); assert.equal(s.capacity(p), PACK + 8); assert.equal(p.inv.stone, 80); s.openCrate(p, box({ bag: 1 })); assert.equal(p.bag, 2);
  Object.assign(p, { x: 0, z: 0, y: 5 }); s.world.springs.length = s.world.nodes.length = 0; s.world.crates = [box({ kind: 'drop', bag: 1, y: 5 })]; assert.equal(s.interactable(p), null); s.world.crates[0].bag = 3; assert.equal(s.interactable(p).kind, 'crate');
  const cold = coat => { const q = new Sim({ seed: 4, arena: 'reef' }), a = q.player; q.air = () => -10; a.coat = coat; for (let i = 0; i < 60 * 30; i++) q.stepBody(a, 1 / 60); return a.warmth; }; assert(cold(true) > cold(false) + 10);
  const f = { x: p.x, z: p.z - 1, y: p.y, until: s.time + 20 }; s.fires.push(f); s.world.crates.length = s.world.nodes.length = 0; p.yaw = 0; p.useCd = 0; p.inv.wood = 2; const was = f.until; s.interact(p); assert(f.until > was + 20 && p.inv.wood === 1); p.inv.wood = 0; assert.notEqual(s.interactable(p)?.kind, 'fire');
  let n = 0; for (let i = 0; i < 60 * 6; i++) { p.stam = 100; p.leg = 0; s.time += 1 / 60; if (i % 50 === 0) { p.ground = true; if (s.jump(p)) n++; } } assert(n >= 4 && n < 7);
}
{ // Rivals carry no more than the player could, keep what is best, and nothing disappears on the way
  const s = new Sim({ seed: 4 }), a = s.actors[3], box = o => ({ kind: 'crate', x: 0, z: 0, inv: {}, open: false, ...o }); Object.assign(a, { bag: 0, inv: { stone: 30, wood: 8 }, weapons: ['fists', 'knife'] }); assert.equal(s.capacity(a), PACK);
  const c = box({ weapons: ['cutlass', 'hatchet', 'axe'], inv: { bandage: 2, food: 3, stone: 8 } }), n = s.world.crates.length; s.openCrate(a, c); const down = s.world.crates.slice(n);
  assert(s.spaces(a) <= PACK && !c.open && a.weapons.includes('cutlass') && a.weapons.includes('axe') && !a.weapons.includes('knife') && a.inv.bandage === 2); assert.equal(down.length, 1); assert(down[0].weapons.includes('knife'));
  const sum = k => [a.inv, c.inv, down[0].inv].reduce((t, i) => t + (i[k] || 0), 0); assert.equal(sum('stone'), 38); assert.equal(sum('wood'), 8); assert(!s.wants(a, c) && !s.wants(a, down[0]) && s.wants(s.actors[4], c));
  let full = 0, over = 0, most = 0; const seen = new Map(), m = new Sim({ seed: 21, autopilot: true }), open = m.openCrate.bind(m); m.openCrate = (q, o) => { if (!q.isPlayer) { const id = q.id + ' ' + m.world.crates.indexOf(o), k = (seen.get(id) || 0) + 1; seen.set(id, k); most = Math.max(most, k); } return open(q, o); }; for (let i = 0; i < 60 * 300 && !m.over; i++) { m.step(1 / 60, null); m.events.length = 0; if (i % 60 === 0) for (const q of m.living()) { if (m.spaces(q) >= m.capacity(q)) full++; if (m.spaces(q) > m.capacity(q) + 1) over++; } } assert(full > 0 && over === 0 && most <= 5, 'nobody fusses over the same pile');
}
{ // Open arenas have clear ground and real woods; the forest and jungle stay woods all through
  for (const arena of ['reef', 'ash', 'salt', 'town', 'splits', 'fen', 'forest', 'tangle']) {
    const w = new Sim({ seed: 8, arena }).world; let open = 0, n = 0, hide = 0; for (let i = 0; i < 3000; i++) { const x = Math.cos(i * 0.61) * (40 + i % 110), z = Math.sin(i * 0.61) * (40 + i % 110); if (w.height(x, z) < 3.8) continue; n++; if (w.wood(x, z) < 0.3) { open++; assert(w.cover(x, z) < 0.55); } else if (w.cover(x, z) > 0.55) hide++; }
    if (arena === 'forest' || arena === 'tangle') assert.equal(open, 0); else assert(open / n > 0.3 && open / n < 0.7 && hide / n > 0.05, arena + ' ' + open / n + ' ' + hide / n);
  }
}
{ // A fight brings trouble: never the same kind twice running, and a disaster is survivable by leaving
  const s = new Sim({ seed: 5, arena: 'salt' }), [p, q] = s.actors; s.time += 60 + 0; const kinds = []; for (const k of ['startHavoc', 'drawBeasts']) { const f = s[k].bind(s); s[k] = x => { kinds.push(k); return f(x); }; }
  for (let i = 0; i < 12; i++) { s.squallAt.length = 0; s.havoc = null; s.surprise.mine = s.surprise.theirs = 0; s.brawls = [{ x: p.x, z: p.z, from: s.time - 3, last: s.time, who: new Set([p, q]) }]; s.stepSurprises(0.1); }
  assert.equal(kinds.length, 12); for (let i = 1; i < 12; i++) assert.notEqual(kinds[i], kinds[i - 1]);
  const run = stay => { const t = new Sim({ seed: 5, arena: 'salt' }), a = t.actors[0]; t.actors.length = 1; t.startHavoc({ x: a.x, z: a.z }); Object.assign(t.havoc, { sweep: false, until: t.time + 10 }); const x0 = a.x; for (let i = 0; i < 60 * 11; i++) { t.time += 1 / 60; if (t.havoc) t.stepHavoc(); t.stepSquall(1 / 60); if (!stay) a.x = x0 + Math.min(40, Math.max(0, i / 60 - 0.8) * 6.5); } return a.hp; };
  assert.equal(run(false), 100); assert(run(true) < 40, 'standing still hurts');
}
{ // Storms blind rivals and player alike
  const s = new Sim({ seed: 5, arena: 'salt' }), a = s.actors[2], t = s.actors[3]; let sp; for (let i = 0; !sp; i++) { const x = Math.cos(i) * (50 + i % 60), z = Math.sin(i) * (50 + i % 60); if (s.world.wood(x, z) === 0 && s.world.wood(x, z - 25) === 0 && s.world.height(x, z) > 4) sp = [x, z]; }
  Object.assign(a, { x: sp[0], z: sp[1], y: 5, yaw: 0 }); Object.assign(t, { x: sp[0], z: sp[1] - 25, y: 5, crouch: false, speed: 0 }); s.world.height = () => 5; s.world.walled = () => false; assert(canSee(s, a, t)); s.squall = 10; assert(!canSee(s, a, t));
}
{ // Fists, kicks and spilled weapons
  const pair = () => { const s = new Sim({ seed: 9 }), [p, t] = s.actors; s.actors.length = 2; s.beasts.length = 0; s.world.crates.length = 0; Object.assign(p, { x: 0, z: 0, y: 35.6, yaw: 0, stam: 100, ground: true }); Object.assign(t, { x: 0, z: -1.5, y: 35.6, yaw: Math.PI, stam: 100, hp: 100, armour: 0, pact: null, weapons: ['fists', 'cutlass'], weapon: 'cutlass' }); return [s, p, t]; };
  { const [s, p, t] = pair(); t.blocking = true; assert(s.kick(p)); s.resolveSwing(p); assert(!t.blocking && t.rooted > 0.9 && t.hp > 90 && t.push && p.riposte > s.time); p.attack = null; assert(!s.kick(p), 'kicks have to be spaced out'); }
  { const [s, p, t] = pair(); p.perks.add('brawler'); p.weapon = 'fists'; p.attack = { t: 0, dur: 1, combo: 2 }; s.resolveSwing(p); assert(t.weapon === 'fists' && !t.weapons.includes('cutlass')); assert.deepEqual(s.world.crates.map(c => c.weapon), ['cutlass']); assert(t.hp < 100 && t.rooted > 0.5); }
  { const [s, p, t] = pair(); t.weapons.push('bow'); t.inv = { food: 2 }; s.actors.push(s.actors[1]); s.kill(t, p, 'cutlass'); const c = s.world.crates; assert.deepEqual(c.filter(o => o.kind === 'drop').map(o => o.weapon).sort(), ['bow', 'cutlass']); assert.equal(c.find(o => o.kind === 'pack').inv.food, 2); }
}
console.log('ok');
{ // Controls: quick to start, turn and stop, steady over bumps, and forgiving about when jump is pressed
  const s = new Sim({ seed: 4 }), p = s.player; s.world.height = () => 10; s.sea = 0; s.world.near = () => []; s.actors.length = 1; s.beasts.length = 0; p.x = p.z = 0; p.y = 10; p.ground = true; p.stam = 100;
  const go = (n, o) => { for (let i = 0; i < n; i++) s.stepPlayer(p, { x: 0, z: 0, yaw: 0, ...o }, 1 / 60); };
  go(6, { z: -1, run: true }); assert(p.speed > 7.5, 'full sprint within a tenth of a second'); go(8, { z: 1, run: true }); assert(p.mz > 7, 'turns straight round'); go(5, {}); assert.equal(p.speed, 0);
  go(1, { jump: true }); assert(!p.ground); let n = 0; while (!(p.vy < 0 && p.y < 10.7) && n++ < 90) go(1, {}); go(1, { jump: true }); go(8, {}); assert(!p.ground && p.y > 10, 'an early jump press still counts');
}
{ // Climbing: take hold with jump, climb with W, stand on top, tire on the way, push off, and rivals follow
  const s = new Sim({ seed: 6 }), p = s.player, f = s.actors[1], c = s.world.colliders.find(o => o.climb); assert(c && s.world.crags.length > 5); s.sea = -5; s.beasts.length = 0; s.actors.length = 2;
  const foot = a => { a.z = c.z; a.x = c.x + c.r + 0.5; a.y = s.world.height(a.x, a.z); a.ground = true; a.vy = a.mx = a.mz = 0; a.climb = null; a.stam = 100; }, go = (n, o = {}) => { for (let i = 0; i < n; i++) s.stepPlayer(p, { x: 0, z: 0, yaw: Math.PI / 2, ...o }, 1 / 60); };
  foot(p); go(1, { jump: true }); assert(p.climb, 'takes hold'); for (let n = 0; p.climb && n < 300; n++) go(1, { z: -1 }); go(12); assert(!p.climb && p.ground && Math.abs(p.y - c.top) < 0.01 && p.stam < 100, 'stands on top'); go(60); assert(Math.abs(p.y - c.top) < 0.01);
  const swing = p.y; f.x = c.x + c.r + 0.5; f.z = c.z; foot(f); f.yaw = Math.PI / 2; assert(s.climb(f)); for (let i = 0; i < 240 && f.climb; i++) s.move(f, -1, 0, false, 1 / 60); assert(Math.abs(f.y - swing) < 0.01, 'rivals climb too');
  foot(p); go(1, { jump: true }); go(20, { z: -1 }); assert(p.climb); go(1, { jump: true }); assert(!p.climb && p.mx > 3, 'pushes off');
  foot(p); go(1, { jump: true }); go(20, { z: -1 }); p.stam = 0.05; go(2, { z: -1 }); assert(!p.climb, 'too tired to hold on');
}
{ // Borrowed movements: every frame is complete, and the looping ones join up
  const { MOVES, JOINTS } = await import('../src/moves.js');
  for (const [id, m] of Object.entries(MOVES)) { assert.equal(m.k.length, JOINTS.length); for (const k of m.k) { assert.equal(k.length, (m.n + 1) * 7, id); for (let i = 0; i < k.length; i += 7) assert(Math.abs(Math.hypot(k[i], k[i + 1], k[i + 2], k[i + 3]) - 1000) < 4, id); if (m.loop) { const e = k.length - 7, dot = Math.abs(k[0] * k[e] + k[1] * k[e + 1] + k[2] * k[e + 2] + k[3] * k[e + 3]) / 1e6; assert(dot > 0.985, `${id} joins up`); } } }
}
