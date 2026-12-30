// Rival behaviour: think() picks a plan a few times a second, act() carries it out every tick.
import { WEAPONS, WEAPON_RANK, TRAITS } from './data.js';
import { dist, angDiff, yawTo } from './sim.js';

const best = a => a.weapons.filter(w => !WEAPONS[w].ammo || a.inv[WEAPONS[w].ammo] > 0).reduce((m, w) => (WEAPON_RANK[w] > WEAPON_RANK[m] ? w : m), 'fists');
const power = a => (0.25 + a.hp / 130) * WEAPON_RANK[a.weapon === 'bow' && !(a.inv.arrows > 0) ? 'fists' : a.weapon] * (a.armour > 0 ? 1.25 : 1);

export function canSee(sim, a, t) {
  const d = dist(a, t);
  // A sprint carries through the trees whichever way they face.
  if (t.speed > 5 && !t.perks.has('softtread') && d < (sim.squall > 0 ? 7 : 13)) return true;
  const c = Math.min(1, sim.world.arena.cover); let range = sim.isNight() ? 25 - c * 9 : 44 - c * 13;
  if (sim.squall > 0) range *= 0.7;
  const hidden = sim.world.cover(t.x, t.z) > 0.55;
  if (t.crouch) range *= hidden ? 0.16 : 0.45; else if (hidden) range *= 0.6;
  if (t.lantern) range = Math.max(range, 20) * (sim.isNight() ? 1.7 : 1.1);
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
  // Defend and follow sworn friends.
  const friend = a.pact ? sim.actors.find(o => o !== a && o.alive && o.pact === a.pact && (!a.isPlayer) && (o.isPlayer || o.id < a.id)) : null;
  if (friend && friend.lastFoe?.alive && friend.foes.has(friend.lastFoe.id) && !sim.allied(a, friend.lastFoe) && dist(a, friend.lastFoe) < 35) { foe = friend.lastFoe; a.foes.set(foe.id, sim.time); }

  if (a.strike = sim.strikes.find(s => !s.done && dist(a, s) < s.r + 1)) { a.plan = { mode: 'dodge', from: a.strike }; return; }

  const crab = sim.beasts.find(b => b.alive && dist(a, b) < (b.kind === 'stalker' ? 9 : 5) && (b.kind !== 'bogback' || b.hp < 110));
  // Nobody sensible stands near a bear that is still in good health.
  const bear = sim.beasts.find(b => b.alive && b.kind === 'bogback' && b.hp >= 60 && dist(a, b) < 11);
  if (bear && !(foe && dist(a, foe) < 5) && a.stam > 8) { a.plan = { mode: 'flee', foe: bear, until: sim.time + 1.8 }; return; }
  if (foe) {
    a.seen = { x: foe.x, z: foe.z, y: foe.y, id: foe.id, t: sim.time };
    const d = dist(a, foe), grudge = a.foes.has(foe.id);
    const nerve = (power(a) / power(foe)) * (0.42 + a.aggr * 0.55 + late * 0.6) + (friend && dist(a, friend) < 15 ? 0.35 : 0);
    const roam = grudge ? (d > 18 && a.hurtT > 6 ? 0 : 26) : 4 + a.aggr * 9 + late * 24;
    const scramble = a.rush && sim.clock < 60 && dist(a, sim.world.hub) < 24;
    const endgame = sim.phase >= 6 || (left <= 3 && sim.phase >= 4);
    if (endgame || (d < roam && nerve > (a.plan?.mode === 'lurk' ? 0.7 : scramble && a.weapons.length > 1 ? 0.75 : sim.clock < 75 ? 1.15 : 0.92)) || (d < 3 && (a.stam < 20 || nerve > 0.75)) || (grudge && d < 9 && (nerve > 0.5 || a.stam < 40))) { a.plan = { mode: 'fight', foe }; if (ground < safe - 1 && d > 6) a.plan = climb(); return; }
    if (d < 18 && (nerve < (grudge ? 1 : 0.7)) && a.stam > 8) { a.plan = { mode: 'flee', foe, until: sim.time + 2.5 }; return; }
  }
  if (a.plan?.mode === 'flee' && a.plan.until > sim.time) return;
  // Lost sight of someone they were after: go to where they last were and look about.
  const S = a.seen, hunting = S && a.foes.has(S.id) && sim.time - S.t < 14 && a.hp > 45;
  if (hunting && !crab && ground > safe) {
    if (!S.look && dist(a, S) < 3) S.look = 1;
    if (S.look && (!a.plan?.poke || dist(a, a.plan.to) < 2.5)) { const an = r() * 6.28, q = 5 + r() * 6; a.plan = { mode: 'go', poke: true, to: { x: S.x + Math.cos(an) * q, z: S.z + Math.sin(an) * q }, near: 2 }; }
    else if (!S.look) a.plan = { mode: 'go', to: S, near: 2, run: false };
    return;
  }
  if (crab) { a.plan = { mode: 'fight', foe: crab }; return; }
  if (ground < safe) { a.plan = climb(); return; }
  if (friend?.isPlayer && dist(a, friend) > 7) { a.plan = { mode: 'go', to: friend, near: 4.5, run: dist(a, friend) > 13 }; return; }

  // The opening: the bold race for the Breakwater, the rest get clear of it.
  if (sim.clock < 28 && !a.rush && !a.isPlayer) {
    if (!a.away) { const an = Math.atan2(a.z, a.x) + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.9), d = Math.hypot(a.x, a.z) * 0.72; a.away = { x: Math.cos(an) * d, z: Math.sin(an) * d }; }
    if (dist(a, a.away) > 8) { a.plan = { mode: 'go', to: a.away, near: 5, run: a.stam > 15 }; return; }
  }

  // Errands, nearest useful thing first.
  if (a.plan?.mode === 'errand' && a.plan.until > sim.time && !a.plan.to.open && a.plan.to.charges !== 0 && a.plan.to.y > sim.sea) return;
  const pick = (list, max, ok = () => true) => {
    let b = null, bd = max;
    for (const o of list) { if (o.y < safe || !ok(o) || o === a.gaveUp) continue; const d = dist(a, o); if (d < bd) { bd = d; b = o; } }
    return b;
  };
  // Rivals have sponsors as well, and spend what they have earned.
  if (!a.isPlayer) { if (a.favour >= 40 && a.hp < 75 && !(a.inv.bandage > 0)) sim.buyGift(a, 'medic'); else if (a.favour >= 85 && a.weapons.length < 3) sim.buyGift(a, 'cutlass'); else if (a.favour >= 25 && Math.min(a.food, a.water) < 40) sim.buyGift(a, 'meal'); }
  let to = null;
  // Smoke in the sky, or fresh crates on the summit: the bold go straight for them.
  if (a.hp > 45 && (a.aggr > 0.42 || a.weapons.length === 1)) to = pick([...sim.gifts, ...w.crates].filter(o => o.air), 115, c => !c.open);
  if (!to && sim.stockWarned && sim.stockAt && a.hp > 55 && a.aggr > 0.42 && Math.hypot(a.x, a.z) > 24) { a.plan = { mode: 'go', to: { x: 0, z: 0 }, near: 20, run: a.stam > 40 }; return; }
  if (!to) to = pick(w.crates, 20, c => c.kind === 'gift' && !c.open);
  if (a.water < 45) to = pick(w.springs, 110);
  if (!to && a.food < 45) to = pick(w.nodes, 80, n => n.type === 'fruit' && n.charges > 0);
  if (!to) to = pick(w.crates, friend?.isPlayer ? 10 : 55, c => !c.open);
  if (!to && a.weapons.length === 1) to = pick(w.nodes, 40, n => n.charges > 0 && (a.inv.wood >= 2 ? n.type === 'rock' : n.type === 'cypress' || n.type === 'giant'));
  if (!to && !(a.inv.bandage > 0)) to = pick(w.nodes, 30, n => n.charges > 0 && n.type === (a.inv.herb > 0 ? 'fibre' : 'herb'));
  if (to) { a.plan = { mode: 'errand', to, until: sim.time + 14 + dist(a, to) / 3 }; return; }
  // After dark most of them find cover, lie still and wait for the light.
  if (sim.isNight() && !friend?.isPlayer && ground > safe + 1 && left > 2 && a.weapons.length > 1 && w.cover(a.x, a.z) > 0.5 && a.aggr < 0.85 && r() < 0.3) { a.crouch = true; a.plan = { mode: 'lurk', until: sim.time + 25 + r() * 30 }; return; }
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
  a.blocking = false;
  if (!p) return sim.move(a, 0, 0, false, dt);
  let tx = 0, tz = 0, run = false, face = null;
  const toward = (o, s = 1) => { const d = dist(a, o) || 1; tx = ((o.x - a.x) / d) * s; tz = ((o.z - a.z) / d) * s; };
  if (p.mode !== 'fight') { a.drawing = false; a.draw = 0; }
  if (p.mode === 'fight') {
    const f = p.foe, d = dist(a, f), w = WEAPONS[a.weapon];
    if (!f.alive) { a.plan = null; return sim.move(a, 0, 0, false, dt); }
    face = yawTo(a, f);
    a.side = a.side || (sim.r() < 0.5 ? -1 : 1); if (sim.r() < dt * 0.5) a.side *= -1;
    if (w.ranged) {
      const far = a.weapon === 'darts' ? 14 : 26;
      if (d > far) { toward(f); run = d > far + 8; } else if (d < 9) toward(f, -1); else { toward(f); [tx, tz] = [-tz * a.side * 0.7, tx * a.side * 0.7]; }
      if (d < far + 6 && !a.attack && !a.swimming && Math.abs(angDiff(face, a.yaw)) < 0.3) {
        a.drawing = true; a.draw = Math.min(1, a.draw + dt / 1.25);
        if (a.draw >= 1) {
          const t = d / (a.weapon === 'darts' ? 30 : 47), err = sim.diff.aim + (f.speed > 5 ? 0.03 : 0), g = () => (sim.r() - 0.5) * 2 * err;
          const fx = f.x - Math.sin(f.yaw) * f.speed * t * 0.5, fz = f.z - Math.cos(f.yaw) * f.speed * t * 0.5;
          let dx = fx - a.x, dz = fz - a.z, dy = f.y + (f.beast ? 0.5 : 1.1) - (a.y + 1.5) + 4.5 * t * t; const L = Math.hypot(dx, dy, dz);
          sim.shoot(a, { x: dx / L + g(), y: dy / L + g() * 0.5, z: dz / L + g() }, 0.8);
          a.drawing = false; a.draw = 0;
        }
      }
    } else {
      const reach = w.reach * 0.88;
      if (d > reach) { toward(f); run = d > 5 && a.stam > 25; }
      else {
        toward(f); [tx, tz] = [-tz * a.side * 0.6, tx * a.side * 0.6];
        a.waitT = (a.waitT ?? 0) - dt;
        if (f.recoil > 0.3 && a.waitT > 0.1) a.waitT = 0.1; // punish an opening
        if (f.isPlayer && f.flurry > 1 && a.hurtT < 0.2 && !a.attack && sim.r() < sim.diff.guard * dt * 12) sim.dodge(a, a.x - f.x, a.z - f.z); // back out of a beating
        if (a.waitT <= 0 && Math.abs(angDiff(face, a.yaw)) < 0.4 && sim.swing(a)) { a.winding = sim.r() < sim.diff.heavy * (f.blocking ? 2 : 1); a.waitT = w.dur + (a.winding ? 0.55 : 0) + (0.2 + sim.r() * 0.6) * sim.diff.tempo; }
      }
      if (!a.attack && d < 4 && f.attack && !f.attack.hit && a.guard !== f.attack) { a.guard = f.attack; a.guardOn = sim.r() < (f.isPlayer ? sim.diff.guard : 0.3) + Math.min(3, f.flurry || 0) * 0.2; }
      if (a.guard === f.attack && f.attack && !a.guardOn && !a.rolled && !a.attack && d < 3 && a.stam > 45 && sim.r() < dt * 1.6) { a.rolled = f.attack; sim.dodge(a, -tz * a.side, tx * a.side); }
      if (!f.attack) a.rolled = null;
      a.blocking = !a.attack && f.attack && a.guard === f.attack && a.guardOn && a.stam > 15;
    }
  } else if (p.mode === 'flee') { toward(p.foe, -1); const c = Math.hypot(a.x, a.z) || 1; tx -= (a.x / c) * 0.7; tz -= (a.z / c) * 0.7; run = true; }
  else if (p.mode === 'dodge') { toward(p.from, -1); run = true; }
  else if (p.mode === 'climb') { if (Math.hypot(a.x, a.z) > 5) toward(p.to); run = sim.world.height(a.x, a.z) < sim.sea + 3 && a.stam > 15; }
  else if (p.mode === 'errand') {
    if (dist(a, p.to) > (p.to.type === 'giant' ? 2.3 : 1.7)) { toward(p.to); run = sim.clock < 25 && a.stam > 25; }
    else { a.yaw = yawTo(a, p.to); const i = sim.interact(a); if (i && (i.kind !== 'spring' || a.water > 90)) a.plan = null; }
  } else if (p.mode === 'go') { if (dist(a, p.to) > p.near) toward(p.to); run = p.run; }
  else if (p.mode === 'roam') { if (dist(a, p.to) > 2) toward(p.to); }

  // Slip round obstacles when progress stalls.
  const moving = Math.hypot(tx, tz) > 0.1;
  if (moving && a.lastX !== undefined && Math.hypot(a.x - a.lastX, a.z - a.lastZ) < dt * 0.9) a.stuck = (a.stuck || 0) + dt; else a.stuck = Math.max(0, (a.stuck || 0) - dt);
  if (a.stuck > 0.25) { a.detour = 0.7; a.detourSide = sim.r() < 0.5 ? 1 : -1; a.stuck = 0; if (p.mode === 'errand' && (a.fails = (a.fails || 0) + 1) > 6) { a.gaveUp = p.to; a.fails = 0; a.plan = null; } }
  if (a.detour > 0) { a.detour -= dt; [tx, tz] = [tx * 0.3 - tz * a.detourSide, tz * 0.3 + tx * a.detourSide]; }
  a.lastX = a.x; a.lastZ = a.z;
  if (face === null && moving) face = Math.atan2(-tx, -tz);
  if (face !== null) a.yaw += angDiff(face, a.yaw) * Math.min(1, dt * 9);
  sim.move(a, tx, tz, run, dt);
  // Hop low ledges now and then when stuck on them.
  if (a.detour > 0.65 && sim.r() < 0.3) sim.jump(a);
}
