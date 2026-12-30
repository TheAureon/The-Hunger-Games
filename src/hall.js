// The Sluice House, an old flood-pumping station: where claimants wait between matches. Nobody fights here.
import { Sim, yawTo } from './sim.js';
import { RIVALS } from './data.js';

const SPOTS = [[-6, -13], [6, -14], [-10, -5], [10, -5], [-10, 7], [10, 8], [-6, 2], [6, 1], [5, -8], [-5, -8], [-5, 13], [6, 14]];
export class Hall extends Sim {
  constructor(o) {
    super({ ...o, seed: 11, yard: 'hall' });
    const p = this.player, Actor = p.constructor; Object.assign(p, { x: 0, z: 9, y: 4, yaw: 0, landing: { x: 0, z: -24, yaw: Math.PI } });
    [...RIVALS].sort(() => Math.random() - 0.5).slice(0, 9).forEach(([name, trait, home], i) => {
      const [x, z] = SPOTS[i], a = new Actor(name, x, z); Object.assign(a, { y: 4, trait, home, aggr: 0, calling: 'diver', yaw: Math.random() * 6, landing: { x: (i - 4) * 4.4 + (i >= 4 ? 4.4 : 0), z: -24 + Math.abs(i - 4) * 1.2, yaw: Math.PI }, idle: 2 + Math.random() * 9 });
      this.actors.push(a);
    });
  }
  damage() {}
  step(dt, input) {
    for (const a of this.actors) if (a !== this.player) {
      a.thinkT = 9; a.idle -= dt;
      if (a.plan && Math.hypot(a.x - a.plan.to.x, a.z - a.plan.to.z) < 2.2) { a.plan = null; a.idle = 4 + Math.random() * 12; }
      if (!a.plan && a.idle < 0) { const [x, z] = SPOTS[Math.floor(Math.random() * SPOTS.length)]; a.plan = { mode: 'roam', to: { x, z }, until: 1e9 }; a.idle = 25; }
      if (!a.plan) { const o = this.actors.find(b => b !== a && Math.hypot(a.x - b.x, a.z - b.z) < 4); if (o) a.yaw += Math.atan2(Math.sin(yawTo(a, o) - a.yaw), Math.cos(yawTo(a, o) - a.yaw)) * dt * 3; }
    }
    super.step(dt, input);
    const d = Math.hypot(this.player.x, this.player.z); if (d > 23.5) { this.player.x *= 23.5 / d; this.player.z *= 23.5 / d; }
  }
}
