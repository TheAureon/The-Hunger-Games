// The training islet: every weapon on a rack, dummies, a sparring partner and a timed trial.
import { Sim, yawTo } from './sim.js';

export const TRIAL = { need: 12, time: 60, life: 7 };
export class Yard extends Sim {
  constructor(o) {
    super({ ...o, seed: 7, yard: true });
    const p = this.player; p.x = 0; p.z = 14; p.y = 4; p.yaw = 0; p.landing = { x: 0, z: 30, yaw: 0 };
    this.trial = null;
    [[-6, 0], [0, 1], [6, 0]].forEach(([x, z]) => this.prop('dummy', x, z, 90));
    [[-10, -24], [9, -27]].forEach(([x, z], i) => { const d = this.prop('dummy', x, z, 60); d.rail = { x, w: 6, s: 0.7 + i * 0.4 }; });
  }
  prop(kind, x, z, hp) { const b = { beast: true, kind, name: kind === 'dummy' ? 'Straw claimant' : 'Lit fish', id: kind + Math.random(), x, z, y: 4, yaw: 0, hp, max: hp, alive: true, speed: 0, born: this.time }; this.beasts.push(b); return b; }
  interact(a) {
    const i = super.interact(a);
    if (i?.o.id === 'trial' && !this.trial) { this.trial = { hits: 0, until: this.time + TRIAL.time, next: 0 }; this.emit('trialStart'); }
    if (i?.o.id === 'spar' && !this.actors.some(x => x.spar && x.alive)) this.callPartner();
    return i;
  }
  callPartner() {
    const Actor = this.player.constructor, a = new Actor('Sparring partner', -9, 2);
    Object.assign(a, { y: 4, spar: true, trait: 'proud', aggr: 1, calling: 'diver', landing: { x: 0, z: 30, yaw: 0 }, weapons: ['fists', ['cutlass', 'spear', 'hatchet', 'twins'][Math.floor(Math.random() * 4)]] });
    a.yaw = yawTo(a, this.player); a.foes.set(this.player.id, 1e9); this.actors.push(a); this.emit('partner', { a });
  }
  kill(t, by) {
    if (t === this.player) { t.hp = 100; t.bleed = t.poison = 0; for (const a of this.actors) if (a.spar) { a.alive = false; a.diedAt = this.time; } this.emit('yardDown'); return; }
    t.alive = false; t.diedAt = this.time;
    if (t.kind === 'fish') { if (this.trial && by) { this.trial.hits++; this.emit('fish'); } } else if (t.spar) this.emit('partnerDown');
  }
  step(dt, input) {
    super.step(dt, input);
    for (const b of this.beasts) {
      if (b.rail && b.alive) { const x = b.rail.x + Math.sin(this.time * b.rail.s) * b.rail.w; b.speed = 1; b.x = x; }
      if (b.kind === 'dummy' && !b.alive && this.time - b.diedAt > 2.5) { b.alive = true; b.hp = b.max; }
      if (b.kind === 'fish' && b.alive && this.time - b.born > TRIAL.life) { b.alive = false; b.diedAt = -99; }
    }
    const t = this.trial; if (!t) return;
    if (this.time > t.next && this.beasts.filter(b => b.kind === 'fish' && b.alive).length < 3) {
      t.next = this.time + 0.8; const a = this.r() * 6.28, d = 6 + this.r() * 17, f = this.prop('fish', Math.cos(a) * d, Math.sin(a) * d, 1); f.y = 4.2;
    }
    if (t.hits >= TRIAL.need || this.time > t.until) { this.trial = null; for (const b of this.beasts) if (b.kind === 'fish') { b.alive = false; b.diedAt = -99; } this.emit('trialEnd', { won: t.hits >= TRIAL.need, hits: t.hits }); }
  }
}
