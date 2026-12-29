// Scripted duels against one rival. Used to tune combat: skill should beat mashing.
import { Sim, yawTo, dist } from '../src/sim.js';
export function duel(style, weapon, foeWeapon, difficulty, seed) {
  const s = new Sim({ seed: 50 + seed, difficulty }), [p, t] = s.actors; let hits = 0, taken = 0;
  s.actors.length = 2; s.beasts.length = 0; s.world.colliders.length = 0; s.world.grid.clear(); s.stalkAt = []; s.squallAt = []; s.time = 0;
  for (const [a, w, x] of [[p, weapon, 0], [t, foeWeapon, 6]]) { a.weapons = ['fists', w]; a.weapon = w; a.inv = {}; a.x = 40 + x; a.z = 40; a.y = s.world.height(a.x, a.z); a.pact = null; a.calling = 'diver'; }
  t.trait = 'proud'; t.aggr = 0.8 + s.diff.aggr; t.foes.set(p.id, 0);
  let clicked = 0, react = 0, seen = null;
  while (s.time < 90 && p.alive && t.alive) {
    const d = dist(p, t), i = { x: 0, z: d > 1.7 ? -1 : 0, yaw: yawTo(p, t), aim: null, run: d > 5, fire: false };
    const threat = t.attack && !t.attack.hit && d < 3.6; if (threat && seen !== t.attack) { seen = t.attack; react = s.time + 0.22 + s.r() * 0.1 + (t.winding ? 0.5 : 0); }
    const defend = threat && s.time > react;
    if (style === 'mash') i.fire = d < 2.6 && Math.floor(s.time * 12) % 2 === 0;
    if (style === 'block') { i.block = defend; i.fire = !threat && d < 2.4 && p.stam > 30 && s.time > clicked; if (i.fire) clicked = s.time + 0.1; }
    if (style === 'dodge') { i.dodge = defend && p.stam > 20; i.x = i.dodge ? 1 : 0; i.fire = !threat && d < 2.4 && p.stam > 30 && s.time > clicked; if (i.fire) clicked = s.time + 0.1; }
    if (style === 'parry') { i.block = defend && s.time < react + 0.5; i.fire = !threat && d < 2.4 && p.stam > 30 && s.time > clicked; if (i.fire) clicked = s.time + (p.riposte > s.time ? 0.1 : 0.35); }
    if (style === 'heavy') i.fire = d < 2.6 && !(p.attack?.charge >= 1) && !p.attack?.hit;
    s.step(1 / 60, i); for (const e of s.events) if (e.type === 'hit') e.t === p ? taken++ : hits++; s.events.length = 0;
  }
  return { won: !t.alive && p.alive, time: s.time, hp: p.alive ? p.hp : 0, hits, taken };
}
export function table(levels, n = 60) {
  for (const difficulty of levels) for (const style of ['mash', 'heavy', 'block', 'dodge', 'parry']) {
    const r = []; for (let k = 0; k < n; k++) r.push(duel(style, ['cutlass', 'hatchet', 'knife', 'maul'][k % 4], ['cutlass', 'hatchet', 'spear', 'knife'][(k >> 2) % 4], difficulty, k));
    const m = f => (r.reduce((a, b) => a + +f(b), 0) / n).toFixed(2); console.log(difficulty.padEnd(7), style.padEnd(6), 'wins', m(x => x.won), 'time', m(x => x.time), 'hp left', m(x => x.hp), 'hits', m(x => x.hits), 'taken', m(x => x.taken));
  }
}
if (process.argv[1]?.endsWith('duel.mjs')) table(process.argv[2] ? [process.argv[2]] : ['calm', 'rough', 'deadly']);
