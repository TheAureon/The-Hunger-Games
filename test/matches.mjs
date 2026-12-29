// Runs whole matches without graphics: every match must end with one survivor.
import assert from 'node:assert/strict';
import { Sim } from '../src/sim.js';

export function matches(from, to) {
const kinds = {}, ends = [], curve = {};
for (let seed = from; seed <= to; seed++) {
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
  assert.deepEqual(s.actors.map(a => a.place).sort((a, b) => a - b), Array.from({ length: 24 }, (_, i) => i + 1));
  ends.push(Math.round(s.time));
}
console.log('match lengths (s):', ends.join(' '));
console.log('causes:', kinds);
console.log('average left by minute:', Object.values(curve).map(o => { const v = Object.values(o); return (v.reduce((a, b) => a + b) / v.length).toFixed(1); }).join(' '));

}
