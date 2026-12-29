// Runs whole matches without graphics: every match must end with one survivor.
import assert from 'node:assert/strict';
import { Sim, yawTo } from '../src/sim.js';
import { CALLINGS } from '../src/data.js';

const idle = { x: 0, z: 0, yaw: 0, aim: { x: 0, y: 0, z: -1 } };
const kinds = {}, ends = [], curve = {};
for (let seed = 1; seed <= 12; seed++) {
  const s = new Sim({ seed, autopilot: true });
  while (!s.over && s.time < 900) {
    s.step(1 / 30);
    for (const e of s.events) if (e.type === 'death') kinds[e.by && !e.by.beast ? 'fight' : e.kind] = (kinds[e.by && !e.by.beast ? 'fight' : e.kind] || 0) + 1;
    s.events.length = 0;
    const m = Math.floor(s.time / 60); if (!curve[m]?.[seed]) (curve[m] ??= {})[seed] = s.living().length;
  }
  assert(s.over, `seed ${seed} never ended`);
  assert.equal(s.living().length, 1);
  for (const a of s.actors) for (const k of ['x', 'y', 'z', 'hp', 'stam']) assert(Number.isFinite(a[k]), `${a.name}.${k}`);
  assert.deepEqual(s.actors.map(a => a.place).sort((a, b) => a - b), Array.from({ length: 16 }, (_, i) => i + 1));
  ends.push(Math.round(s.time));
}
console.log('match lengths (s):', ends.join(' '));
console.log('causes:', kinds);
console.log('average left by minute:', Object.values(curve).map(o => { const v = Object.values(o); return (v.reduce((a, b) => a + b) / v.length).toFixed(1); }).join(' '));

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
console.log('ok');
