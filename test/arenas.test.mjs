// Every arena, and the long match, must play through to one survivor.
import assert from 'node:assert/strict';
import { Sim } from '../src/sim.js';
import { ARENAS } from '../src/data.js';
for (const [arena, pace] of [...Object.keys(ARENAS).map(a => [a, 1]), ['forest', 2.2], ['reef', 2.2]]) {
  let nights = 0, was = false; const s = new Sim({ seed: 21, arena, pace, autopilot: true });
  while (!s.over && s.time < 900 * pace) { s.step(1 / 30); s.events.length = 0; if (s.isNight() && !was) nights++; was = s.isNight(); }
  assert(s.over, arena); assert(s.actors.every(a => Number.isFinite(a.x + a.z + a.hp)));
  console.log(arena, pace, 'ended at', Math.round(s.time), 'nights', nights);
}
