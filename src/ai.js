// Rival behaviour: think() picks a plan a few times a second, act() carries it out every tick.
import { WEAPONS, WEAPON_RANK, TRAITS } from './data.js';
import { dist, angDiff, yawTo } from './sim.js';

const best = a => a.weapons.filter(w => !WEAPONS[w].ammo || a.inv[WEAPONS[w].ammo] > 0).reduce((m, w) => (WEAPON_RANK[w] > WEAPON_RANK[m] ? w : m), 'fists');
const power = a => (0.25 + a.hp / 130) * WEAPON_RANK[a.weapon === 'bow' && !(a.inv.arrows > 0) ? 'fists' : a.weapon] * (a.armour > 0 ? 1.25 : 1);

// How far off somebody standing at t can be made out, before crouching and growth. Storms blind everyone alike.
export function viewRange(sim, t) {
  const w = sim.world, c = Math.min(1, w.arena.cover), k = w.arena.open ? w.wood(t.x, t.z) : 1, night = sim.isNight();
  const clear = w.arena.open ? (night ? 30 - 9 * k : 64 - 30 * k) : night ? 25 - c * 9 : 44 - c * 13;
  return sim.squall > 0 && !w.yard ? Math.min(clear, 10) : clear;
}
export function canSee(sim, a, t) {
  const d = dist(a, t);
  // A sprint carries through the trees whichever way they face.
  if (t.speed > 5 && !t.perks.has('softtread') && d < (sim.squall > 0 ? 7 : 13)) return true;
  let range = viewRange(sim, t);
  const hidden = sim.world.cover(t.x, t.z) > 0.55;
  if (t.crouch) range *= hidden ? 0.16 : 0.45; else if (hidden) range *= 0.6;
  if (t.lantern) range = Math.max(range, sim.squall > 0 ? 9 : 20) * (sim.isNight() ? 1.7 : 1.1);
  if (t.perks.has('softtread')) range *= 0.75;
  if (d > range) return false;
  if (d > 7 && Math.abs(angDiff(yawTo(a, t), a.yaw)) > 1.25) return false;
  if (sim.world.walled(a, t)) return false;
  for (let k = 0.2; k < 1; k += 0.2) {
    const x = a.x + (t.x - a.x) * k, z = a.z + (t.z - a.z) * k;
    if (d > 9 && sim.world.cover(x, z) > 0.6 && (range -= 2.5) < d) return false; // undergrowth in the way
    if (sim.world.height(x, z) > a.y + 1.6 + (t.y - a.y) * k) return false;
  }
  return true;
}

// Everyone has their own hands: some rivals are quick and steady, others slow and clumsy. Lower is better.
const hands = (sim, a) => (a.hands ??= 0.7 + sim.r() * 0.75);
const bell = sim => sim.r() + sim.r() + sim.r() - 1.5; // roughly a bell curve, from -1.5 to 1.5
// Where they believe someone is: a little behind the truth, with a hand that never quite holds still.
function watch(sim, a, f, dt) {
  const lag = sim.diff.react * hands(sim, a), nerves = 1 + (a.hp < 40 ? 0.6 : 0) + (a.hurtT < 0.6 ? 0.8 : 0);
  if (!a.eye || a.eye.id !== f.id) a.eye = { id: f.id, x: f.x, z: f.z, vx: 0, vz: 0, sway: bell(sim) * 0.2, to: 0, next: 0, shots: 0, since: sim.time };
  const e = a.eye, k = 1 - Math.exp(-dt / (lag * 0.55)), ox = e.x, oz = e.z; e.x += (f.x - e.x) * k; e.z += (f.z - e.z) * k;
  const q = Math.min(1, dt * 5); e.vx += ((e.x - ox) / dt - e.vx) * q; e.vz += ((e.z - oz) / dt - e.vz) * q;
  if (sim.time > e.next) { e.next = sim.time + 0.25 + sim.r() * 0.5; e.to = bell(sim) * 0.12 * hands(sim, a) * nerves; } e.sway += (e.to - e.sway) * Math.min(1, dt * 4);
  return e;
}

// The nearest thick woods that do not lie past whoever is chasing.
function haven(sim, a, foe) {
  const w = sim.world; if (!w.arena.open) return null; const back = yawTo(foe, a); let best = null, bs = 1e9;
  for (let i = 0; i < 18; i++) for (const d of [14, 26, 40]) { const an = (i / 18) * 6.283, x = a.x - Math.sin(an) * d, z = a.z - Math.cos(an) * d, off = Math.abs(angDiff(an, back)); if (off > 1.75 || w.height(x, z) < sim.sea + 2 || w.cover(x, z) < 0.55) continue; const s = d + off * 9; if (s < bs) { bs = s; best = { x, z }; } }
  return best;
}
export function think(sim, a) {
  const w = sim.world, r = sim.r, T = TRAITS[a.trait], ground = w.height(a.x, a.z), safe = sim.dangerLevel() + 1.2;
  const left = sim.living().length, late = Math.min(0.9, sim.clock / 700);
  a.crouch = false; a.lantern = a.isPlayer ? a.lantern : a.carry && sim.isNight() && a.plan?.mode !== 'lurk';
  if (a.healLeft <= 0 && (a.hp < 55 || (a.bleed > 4 && a.hp < 80) || a.leg > 20) && a.hurtT > 2) sim.use(a, 'bandage');
  if (a.poison > 3 || a.infected) sim.use(a, 'tonic');
  if (a.food < 45) sim.use(a, 'food');
  if (a.water < 45) sim.use(a, 'skin');
  if (!a.attack && !a.drawing) a.weapon = best(a);
  if (sim.has(a, { fibre: 2, herb: 1 }) && !(a.inv.bandage > 1)) sim.craft(a, 'bandage');
  if (a.weapons.length === 1) sim.craft(a, 'spear') || sim.craft(a, 'hatchet');

  // A sworn opportunist may turn on the player when it pays.
  if (a.pact && a.pact === sim.player.pact && !a.isPlayer && sim.time - (a.sworn || 0) > 60 && sim.player.alive && dist(a, sim.player) < 14) {
    const tempting = (left <= 7 ? 1 : 0.15) * (sim.player.hp < 45 ? 3 : 0.6);
    if (r() < T.betray * 0.012 * tempting) sim.breakPact(a, sim.player), a.foes.set(sim.player.id, sim.time);
  }

  // Who is around?
  let foe = null, score = -1e9;
  for (const t of sim.actors) {
    if (t === a || !t.alive || sim.allied(a, t) || !canSee(sim, a, t)) continue;
    const s = -dist(a, t) - t.hp * 0.12 + (a.foes.has(t.id) ? 22 : 0) - (t.isPlayer ? (a.shy ? 24 : a.warm ? 10 : 0) : 0);
    if (s > score) { score = s; foe = t; }
  }
  // It takes a moment to notice somebody, longer from the corner of the eye or in the dark, and a blow wakes them up fast.
  if (foe && !(a.spot?.id === foe.id && sim.time - a.spot.last < 5)) a.spot = { id: foe.id, at: sim.time + sim.diff.react * hands(sim, a) * (a.hurtT < 1 ? 0.6 : (Math.abs(angDiff(yawTo(a, foe), a.yaw)) > 0.7 ? 2 : 1.2) * (sim.isNight() ? 1.4 : 1) * (0.7 + r() * 0.9)), last: sim.time };
  if (foe) { a.spot.last = sim.time; if (sim.time < a.spot.at && dist(a, foe) > 2.5) { a.glance = yawTo(a, foe); a.glanceT = 0.6; foe = null; } }
  // The hunting party, once its members have armed themselves: whoever one of them is fighting, they all fight.
  const party = a.pact === 'hunt' && sim.clock > 5, mates = party ? sim.actors.filter(o => o !== a && o.alive && o.pact === 'hunt' && dist(a, o) < 22) : [];
  if (party && !(foe && dist(a, foe) < 5)) for (const m of mates) if (m.lastFoe?.alive && !sim.allied(a, m.lastFoe) && m.hurtT < 4 && dist(a, m.lastFoe) < 26) { foe = m.lastFoe; a.foes.set(foe.id, sim.time); break; }
  // Defend and follow sworn friends.
  const friend = a.pact ? sim.actors.find(o => o !== a && o.alive && o.pact === a.pact && (!a.isPlayer) && (o.isPlayer || o.id < a.id)) : null;
  if (friend && friend.lastFoe?.alive && friend.foes.has(friend.lastFoe.id) && !sim.allied(a, friend.lastFoe) && dist(a, friend.lastFoe) < 35) { foe = friend.lastFoe; a.foes.set(foe.id, sim.time); }

  // The ground itself is turning on them: get out of it, whatever else was going on.
  const h = sim.havoc; if (h && sim.time > h.from - 1.9 + sim.diff.react * hands(sim, a) && dist(a, h) < h.r + (h.sweep ? 6 : 2)) {
    const side = (a.x - h.x) * Math.cos(h.dir) - (a.z - h.z) * Math.sin(h.dir) >= 0 ? 1 : -1;
    a.plan = { mode: 'dodge', from: h.sweep ? { x: a.x - Math.cos(h.dir) * side * 5 - Math.sin(h.dir) * 2, z: a.z + Math.sin(h.dir) * side * 5 - Math.cos(h.dir) * 2 } : h }; return;
  }
  if (a.strike = sim.strikes.find(s => !s.done && dist(a, s) < s.r + 1)) { a.plan = { mode: 'dodge', from: a.strike }; return; }

  const crab = sim.beasts.find(b => b.alive && dist(a, b) < (b.kind === 'stalker' ? 9 : 5) && (b.kind !== 'bogback' || b.hp < 110));
  // Nobody sensible stands near a bear that is still in good health.
  const bear = sim.beasts.find(b => b.alive && b.kind === 'bogback' && b.hp >= 60 && dist(a, b) < 11);
  if (bear && !(foe && dist(a, foe) < 5) && a.stam > 8) { a.plan = { mode: 'flee', foe: bear, until: sim.time + 1.8 }; return; }
  if (foe) {
    a.seen = { x: foe.x, z: foe.z, y: foe.y, id: foe.id, t: sim.time };
    const d = dist(a, foe), grudge = a.foes.has(foe.id);
    let nerve = (power(a) / power(foe)) * (0.42 + a.aggr * 0.55 + late * 0.6) + (friend && dist(a, friend) < 15 ? 0.35 : 0) + 0.25 * mates.length;
    // One against a group is a bad bet, and they know it.
    const gang = foe.pact === 'hunt' && !party ? sim.actors.filter(o => o !== foe && o.alive && o.pact === 'hunt' && dist(o, foe) < 12).length : 0; if (gang) nerve *= 1 - 0.17 * gang;
    const plain = sim.world.arena.open ? 1 - sim.world.wood(foe.x, foe.z) : 0; // out in the open they can be run down
    const roam = grudge ? (d > 18 + plain * 16 && a.hurtT > 6 + plain * 8 ? 0 : 26 + plain * 16) : 4 + a.aggr * (9 + plain * 7) + late * 24;
    const scramble = a.rush && sim.clock < 60 && dist(a, sim.world.hub) < 24;
    const endgame = sim.phase >= 6 || (left <= 3 && sim.phase >= 4);
    if (endgame || (d < roam && nerve > (a.plan?.mode === 'lurk' ? 0.7 : scramble && a.weapons.length > 1 ? 0.75 : sim.clock < 75 ? 1.15 : 0.92)) || (d < (a.work ? 5 : 3) && (a.stam < 20 || nerve > (a.work ? 0.55 : 0.75))) || (grudge && d < 9 && (nerve > 0.5 || a.stam < 40))) { a.plan = { mode: 'fight', foe }; if (ground < safe - 1 && d > 6) a.plan = climb(); return; }
    if (d < 18 + plain * 6 && (nerve < (grudge ? 1 : 0.7)) && a.stam > 8) { if (!(sim.time < a.havenT)) { a.haven = haven(sim, a, foe); a.havenT = sim.time + 9; } a.plan = { mode: 'flee', foe, to: a.haven, until: sim.time + 2.5 }; return; }
  }
  if (a.plan?.mode === 'flee' && a.plan.until > sim.time) return;
  // Out of sight, but keep going until the trees close behind them.
  if (a.haven && sim.time < a.havenT && a.hurtT < 20 && dist(a, a.haven) > 3) { a.plan = { mode: 'go', to: a.haven, near: 2, run: a.stam > 8 }; return; }
  // Lost sight of someone they were after: go to where they last were and look about.
  const S = a.seen, hunting = S && a.foes.has(S.id) && sim.time - S.t < 14 && a.hp > 45;
  if (hunting && !crab && ground > safe) {
    if (!S.look && dist(a, S) < 3) S.look = 1;
    if (S.look && (!a.plan?.poke || dist(a, a.plan.to) < 2.5)) { const an = r() * 6.28, q = 5 + r() * 6; a.plan = { mode: 'go', poke: true, to: { x: S.x + Math.cos(an) * q, z: S.z + Math.sin(an) * q }, near: 2 }; }
    else if (!S.look) a.plan = { mode: 'go', to: S, near: 2, run: sim.world.arena.open && a.stam > 45 };
    return;
  }
  if (crab) { a.plan = { mode: 'fight', foe: crab }; return; }
  if (ground < safe) { a.plan = climb(); return; }
  if (friend?.isPlayer && dist(a, friend) > 7) { a.plan = { mode: 'go', to: friend, near: 4.5, run: dist(a, friend) > 13 }; return; }

  if (party && sim.clock > 35 && friend && dist(a, friend) > 9) { a.plan = { mode: 'go', to: friend, near: 5, run: dist(a, friend) > 14 && a.stam > 20 }; return; }

  // The opening: the bold race for the Breakwater, the rest get clear of it.
  if (sim.clock < 28 && !a.rush && !a.isPlayer) {
    if (!a.away) { const an = Math.atan2(a.z, a.x) + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.9), d = Math.hypot(a.x, a.z) * 0.72; a.away = { x: Math.cos(an) * d, z: Math.sin(an) * d }; }
    if (dist(a, a.away) > 8) { a.plan = { mode: 'go', to: a.away, near: 5, run: a.stam > 15 }; return; }
  }

  // Errands, nearest useful thing first.
  if (a.plan?.mode === 'errand' && a.plan.until > sim.time && !a.plan.to.open && a.plan.to.charges !== 0 && a.plan.to.y > sim.sea) return;
  const pick = (list, max, ok = () => true) => {
    let b = null, bd = max;
    for (const o of list) { if (o.y < safe || !ok(o) || o === a.gaveUp || !sim.wants(a, o)) continue; const d = dist(a, o); if (d < bd) { bd = d; b = o; } }
    return b;
  };
  // Rivals have sponsors as well, and spend what they have earned.
  if (!a.isPlayer) { if (a.favour >= 40 && a.hp < 75 && !(a.inv.bandage > 0)) sim.buyGift(a, 'medic'); else if (a.favour >= 85 && a.weapons.length < 3) sim.buyGift(a, 'cutlass'); else if (a.favour >= 25 && Math.min(a.food, a.water) < 40) sim.buyGift(a, 'meal'); }
  let to = null;
  // Smoke in the sky, or fresh crates on the summit: the bold go straight for them.
  if (a.hp > 45 && (a.aggr > 0.42 || a.weapons.length === 1)) to = pick([...sim.gifts, ...w.crates].filter(o => o.air), 115, c => !c.open && !sim.spare(a, c));
  if (!to && sim.stockWarned && sim.stockAt && a.hp > 55 && a.aggr > 0.42 && Math.hypot(a.x, a.z) > 24) { a.plan = { mode: 'go', to: { x: 0, z: 0 }, near: 20, run: a.stam > 40 }; return; }
  if (!to) to = pick(w.crates, 20, c => c.kind === 'gift' && !c.open);
  if (a.water < 45) to = pick(w.springs, 110);
  if (!to && a.food < 45) to = pick(w.nodes, 80, n => n.type === 'fruit' && n.charges > 0);
  if (!to) to = pick(w.crates, friend?.isPlayer ? 10 : party && friend && sim.clock > 35 ? 14 : 55, c => !c.open && !sim.spare(a, c));
  if (!to && a.weapons.length === 1) to = pick(w.nodes, 40, n => n.charges > 0 && (a.inv.wood >= 2 ? n.type === 'rock' : n.type === 'cypress' || n.type === 'giant'));
  if (!to && !(a.inv.bandage > 0)) to = pick(w.nodes, 30, n => n.charges > 0 && n.type === (a.inv.herb > 0 ? 'fibre' : 'herb'));
  if (to) { a.plan = { mode: 'errand', to, until: sim.time + 14 + dist(a, to) / 3 }; return; }
  // Whoever leads the hunting party follows signs of the nearest fighter, never knowing quite where they are.
  if (party && !friend && sim.clock > 35) {
    // Nobody is dragged on while hurt: the leader holds still until the wounded have had time to recover.
    if (!a.foes.size && [a, ...mates].some(m => m.hp < 55) && sim.time > (a.moveOn || 0)) { if (!a.halt) a.halt = sim.time + 20; if (sim.time < a.halt) { a.crouch = true; a.plan = { mode: 'lurk', until: sim.time + 1 }; return; } a.halt = 0; a.moveOn = sim.time + 45; }
    if (a.plan?.mode === 'go' && a.plan.track && dist(a, a.plan.to) > 5 && a.plan.until > sim.time) return;
    const q = sim.living().filter(t => t !== a && !sim.allied(a, t)).sort((x, y) => dist(a, x) - dist(a, y))[0];
    if (q) { const an = r() * 6.28, d = 8 + r() * 16, to = { x: q.x + Math.cos(an) * d, z: q.z + Math.sin(an) * d }; if (w.height(to.x, to.z) > safe) { a.plan = { mode: 'go', track: true, to, near: 3, run: false, until: sim.time + 25 }; return; } }
  }
  // After dark most of them find cover, lie still and wait for the light.
  if (sim.isNight() && !friend?.isPlayer && ground > safe + 1 && left > 2 && a.weapons.length > 1 && !party && w.cover(a.x, a.z) > 0.5 && a.aggr < 0.85 && r() < 0.3) { a.crouch = true; a.plan = { mode: 'lurk', until: sim.time + 25 + r() * 30 }; return; }
  // The patient ones settle into the undergrowth and wait for somebody to walk past.
  if (a.plan?.mode === 'lurk' && a.plan.until > sim.time && ground > safe) { a.crouch = true; return; }
  if ((a.trait === 'wary' || a.trait === 'opportunist') && a.weapons.length > 1 && !friend && left > 4 && w.cover(a.x, a.z) > 0.55 && r() < 0.12 && sim.time > (a.lurkAgain || 0)) { a.lurkAgain = sim.time + 60; a.crouch = true; a.plan = { mode: 'lurk', until: sim.time + 12 + r() * 16 }; return; }
  if (a.plan?.mode === 'roam' && dist(a, a.plan.to) > 3 && a.plan.until > sim.time) return;
  let p = { x: 0, z: 0 };
  for (let i = 0; i < 12; i++) {
    const an = r() * 6.28, d = 15 + r() * 45, x = a.x + Math.cos(an) * d, z = a.z + Math.sin(an) * d;
    if (w.height(x, z) > safe + 1) { p = { x, z }; break; }
  }
  a.plan = { mode: 'roam', to: p, until: sim.time + 18 };
}
const climb = () => ({ mode: 'climb', to: { x: 0, z: 0 } });

export function act(sim, a, dt) {
  const p = a.plan;
  const guarding = a.blocking; a.blocking = false; a.pause = (a.pause || 0) - dt; a.glanceT = (a.glanceT || 0) - dt;
  if (!p) return sim.move(a, 0, 0, false, dt);
  let tx = 0, tz = 0, run = false, face = null;
  const toward = (o, s = 1) => { const d = dist(a, o) || 1; tx = ((o.x - a.x) / d) * s; tz = ((o.z - a.z) / d) * s; };
  if (p.mode !== 'fight') { a.drawing = false; a.draw = 0; }
  if (p.mode === 'fight') {
    const f = p.foe, d = dist(a, f), w = WEAPONS[a.weapon];
    if (!f.alive) { a.plan = null; return sim.move(a, 0, 0, false, dt); }
    const e = watch(sim, a, f, dt), H = hands(sim, a); face = yawTo(a, e) + e.sway; const off = Math.abs(angDiff(face, a.yaw));
    a.side = a.side || (sim.r() < 0.5 ? -1 : 1); if (sim.r() < dt * 0.5) a.side *= -1;
    if (w.ranged) {
      const far = a.weapon === 'darts' ? 14 : 26, clear = (a.clearT = (a.clearT || 0) - dt) > 0 ? a.clear : ((a.clearT = 0.3), (a.clear = f.beast ? !sim.world.walled(a, f) : canSee(sim, a, f)));
      if (d > far || !clear) { toward(f); run = d > far + 8; } else if (d < 9) toward(f, -1); else if (sim.time % 5 < 2.6) { toward(f); [tx, tz] = [-tz * a.side * 0.6, tx * a.side * 0.6]; }
      if (d < far + 6 && clear && !a.attack && !a.swimming && a.pause <= 0 && off < 0.4) {
        if (!a.drawing) a.hold = 1 + sim.r() * 0.7 * H; // how long they steady themselves before letting go
        a.drawing = true; a.draw = Math.min(1, a.draw + dt / 1.25); a.hold -= dt / 1.25;
        if (a.draw >= 1 && a.hold <= 0 && off < 0.14) {
          // They judge range and lead by eye, shake more when hurt or moving, and get their eye in shot by shot.
          const dart = a.weapon === 'darts', guess = d * (1 + bell(sim) * 0.13 * H), t = guess / (dart ? 30 : 47), lead = 0.45 + sim.r() * 0.6, settle = 1.5 - Math.min(0.6, e.shots++ * 0.2);
          const err = (sim.diff.aim + 0.014 + (Math.hypot(e.vx, e.vz) > 1.5 ? 0.022 : 0) + (a.speed > 1 ? 0.012 : 0) + (a.hurtT < 1.5 ? 0.02 : 0)) * H * settle, yaw = Math.atan2(-(e.x + e.vx * t * lead - a.x), -(e.z + e.vz * t * lead - a.z)) + bell(sim) * err;
          const rise = Math.atan2(f.y + (f.beast ? 0.5 : f.crouch ? 0.8 : 1.15) - (a.y + 1.5) + 4.5 * t * t, d) + bell(sim) * err * 0.55;
          sim.shoot(a, { x: -Math.sin(yaw) * Math.cos(rise), y: Math.sin(rise), z: -Math.cos(yaw) * Math.cos(rise) }, 0.8);
          a.drawing = false; a.draw = 0; a.pause = 0.25 + sim.r() * 0.9 * H;
        }
      } else if (a.drawing && (!clear || a.swimming)) { a.drawing = false; a.draw = 0; }
    } else {
      // They misjudge reach, throw one to three blows, then step off to breathe. Being hurt makes them back away or flail.
      const reach = w.reach * (a.gauge ??= 0.8 + sim.r() * 0.32); a.waitT = (a.waitT ?? 0) - dt;
      const rest = a.pause > 0;
      if (rest) { toward(f, d < w.reach + 1.1 ? -0.8 : 0.15); if (d > w.reach + 0.6) [tx, tz] = [tx * 0.4 - tz * a.side * 0.5, tz * 0.4 + tx * a.side * 0.5]; }
      else if (d > reach) { toward(f); run = d > 5 && a.stam > 25; }
      else { toward(f, d < 1.2 ? -0.5 : 0); const cx = (f.x - a.x) / (d || 1), cz = (f.z - a.z) / (d || 1); if (sim.time % 3.1 > 1.2) { tx -= cz * a.side * 0.5; tz += cx * a.side * 0.5; } }
      // With a second weapon to fall back on, some will throw the one in hand.
      if (w.toss && d > 4.5 && d < 12 && !rest && off < 0.15 && a.stam > 30 && sim.r() < dt * 0.35 && a.weapons.some(x => x !== a.weapon && x !== 'fists' && !WEAPONS[x].ammo) && !sim.world.walled(a, f)) {
        const t = d / 32, err = (sim.diff.aim + 0.03) * H, yaw = Math.atan2(-(e.x + e.vx * t * 0.7 - a.x), -(e.z + e.vz * t * 0.7 - a.z)) + bell(sim) * err, rise = Math.atan2(f.y + (f.beast ? 0.5 : 1.05) - (a.y + 1.5) + 4.5 * t * t, d) + bell(sim) * err * 0.5;
        sim.toss(a, { x: -Math.sin(yaw) * Math.cos(rise), y: Math.sin(rise), z: -Math.cos(yaw) * Math.cos(rise) });
      }
      if (a.hurtT < dt * 1.5) { const x = sim.r(); if (x < 0.22) a.pause = 0.4 + sim.r() * 0.6; else if (x < 0.4 && a.stam > 35) { if (f.isPlayer && f.flurry > 1) sim.dodge(a, a.x - f.x, a.z - f.z); } else if (x < 0.55) a.waitT = Math.min(a.waitT, 0.12); }
      if (f.recoil > 0.3 && a.waitT > 0.25 * H) a.waitT = Math.max(0.12, sim.diff.react * H * 0.8); // see the opening, then take it
      // Someone hiding behind a guard gets the boot.
      if (!f.beast && f.blocking && d < 1.9 && off < 0.5 && a.stam > 30 && sim.r() < dt * (0.5 + a.aggr) && sim.kick(a)) a.waitT = 0.55;
      if (!rest && d < reach + 0.35 && a.waitT <= 0 && off < 0.5 && !guarding && sim.swing(a)) {
        a.gauge = 0.8 + sim.r() * 0.32; a.winding = sim.r() < sim.diff.heavy * (f.blocking ? 2 : 1); a.string = (a.string || 0) > 0 ? a.string - 1 : Math.floor(sim.r() * 3);
        if (a.string > 0) a.waitT = w.dur + (a.winding ? 0.55 : 0) + 0.04 + sim.r() * 0.16; else { a.waitT = w.dur + (a.winding ? 0.55 : 0) + (0.25 + sim.r() * 0.8) * sim.diff.tempo; if (sim.r() < 0.4) a.pause = w.dur + 0.3 + sim.r() * 0.7 * sim.diff.tempo; }
      }
      // A blow has to be seen before it can be answered, and the guard stays up a beat too long.
      if (f.attack && !f.attack.hit && d < 4 && a.guard !== f.attack) { a.guard = f.attack; a.guardOn = !a.attack && sim.r() < (f.isPlayer ? sim.diff.guard : 0.3) + Math.min(3, f.flurry || 0) * 0.17; a.guardAt = sim.time + sim.diff.react * H * (f.flurry > 0 ? 0.35 : 0.75) * (0.6 + sim.r() * 0.6); if (!a.guardOn && a.stam > 45 && sim.r() < 0.18) a.rollAt = a.guardAt; }
      if (a.rollAt && sim.time > a.rollAt) { a.rollAt = 0; if (!a.attack && d < 3.2) sim.dodge(a, -(f.z - a.z) * a.side, (f.x - a.x) * a.side); }
      if (a.guardOn && sim.time > a.guardAt && f.attack === a.guard) a.guardEnd = sim.time + 0.15 + sim.r() * 0.3;
      // Between blows they sometimes put a guard up on a guess, more often once you keep swinging.
      if (!a.attack && d < 3.2 && a.stam > 40 && sim.time > (a.guardEnd || 0) + 0.5 && sim.r() < dt * sim.diff.guard * (1.6 + Math.min(3, f.flurry || 0) * 1.5)) a.guardEnd = sim.time + 0.35 + sim.r() * 0.5;
      a.blocking = !a.attack && a.stam > 15 && d < 4.5 && sim.time < (a.guardEnd || 0);
    }
  } else if (p.mode === 'flee' && p.to && dist(a, p.to) > 2) { toward(p.to); run = true; }
  else if (p.mode === 'flee') { toward(p.foe, -1); const c = Math.hypot(a.x, a.z) || 1; tx -= (a.x / c) * 0.7; tz -= (a.z / c) * 0.7; run = true; }
  else if (p.mode === 'dodge') { toward(p.from, -1); run = true; }
  else if (p.mode === 'climb') { if (Math.hypot(a.x, a.z) > 5) toward(p.to); run = sim.world.height(a.x, a.z) < sim.sea + 3 && a.stam > 15; }
  else if (p.mode === 'errand') {
    if (dist(a, p.to) > (p.to.type === 'giant' ? 2.3 : 1.7)) { toward(p.to); run = sim.clock < 25 && a.stam > 25; }
    else { a.yaw = yawTo(a, p.to); const i = sim.reach(a, dt); if (i && (i.kind !== 'spring' || a.water > 90)) { a.plan = null; if (sim.clock > 40) a.pause = 0.3 + sim.r() * 1.1; } }
  } else if (p.mode === 'go') { if (dist(a, p.to) > p.near) toward(p.to); run = p.run; }
  else if (p.mode === 'roam') { if (dist(a, p.to) > 2) toward(p.to); }
  // Out of a fight they stop to look over what they found, glance about, and never walk a ruler-straight line.
  if (p.mode !== 'fight' && p.mode !== 'flee' && p.mode !== 'dodge') {
    if (p.mode === 'roam' && a.pause < -8 && sim.r() < dt * 0.12) { a.pause = 0.8 + sim.r() * 1.8; a.glance = a.yaw + (sim.r() < 0.5 ? -1 : 1) * (0.7 + sim.r() * 1.2); a.glanceT = a.pause; }
    if (a.pause > 0 && p.mode !== 'climb') tx = tz = 0; else if (tx || tz) { const v = Math.sin(sim.time * 0.7 + a.id) * 0.16 + Math.sin(sim.time * 1.9 + a.id * 2) * 0.07; [tx, tz] = [tx - tz * v, tz + tx * v]; }
    if (a.glanceT > 0) face = a.glance;
  }

  // Slip round obstacles when progress stalls.
  const moving = Math.hypot(tx, tz) > 0.1;
  if (moving && a.lastX !== undefined && Math.hypot(a.x - a.lastX, a.z - a.lastZ) < dt * 0.9) a.stuck = (a.stuck || 0) + dt; else a.stuck = Math.max(0, (a.stuck || 0) - dt);
  if (a.stuck > 0.25) { a.detour = 0.7; a.detourSide = sim.r() < 0.5 ? 1 : -1; a.stuck = 0; if (p.mode === 'errand' && (a.fails = (a.fails || 0) + 1) > 6) { a.gaveUp = p.to; a.fails = 0; a.plan = null; } }
  if (a.detour > 0) { a.detour -= dt; [tx, tz] = [tx * 0.3 - tz * a.detourSide, tz * 0.3 + tx * a.detourSide]; }
  a.lastX = a.x; a.lastZ = a.z;
  if (face === null && moving) face = Math.atan2(-tx, -tz);
  // Turning takes time, and once a swing has begun there is little steering it.
  if (face !== null) { const cap = sim.diff.turn * dt * (a.attack ? 0.22 : a.drawing ? 0.6 : 1), t = angDiff(face, a.yaw) * Math.min(1, dt * 9); a.yaw += Math.max(-cap, Math.min(cap, t)); }
  // Someone, or something, worth having is up on the rocks: go up after it.
  const aim = p.foe || p.to; if (a.climb) { const c = a.climb.c, q = dist(a, c) || 1; tx = (c.x - a.x) / q; tz = (c.z - a.z) / q; a.attack = null; }
  else if (aim && aim.y - a.y > 1.4 && p.mode !== 'flee') { const c = sim.world.near(aim.x, aim.z).find(o => o.climb && Math.hypot(o.x - aim.x, o.z - aim.z) < o.r + 0.6); if (c && dist(a, c) < c.r + 0.95 && a.stam > 35) { a.yaw = yawTo(a, c); sim.climb(a); } }
  sim.move(a, tx, tz, run, dt);
  // Hop low ledges now and then when stuck on them.
  if (a.detour > 0.65 && sim.r() < 0.3) sim.jump(a);
}
