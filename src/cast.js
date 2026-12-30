// The Long Watch: two hosts who talk over the match, and the size of their audience.
const LINES = {
  open: ['Bel: Up they come. Twenty-four hatches, and only one of them goes home.', 'Orrin: There is the Breakwater. Everything worth having, and everyone who wants it.', 'Bel: Look at their hands. You can always tell from the hands.'],
  go: ['Orrin: And they are off! Who runs for the Breakwater, and who runs for their life?', 'Bel: Go on, then. Show us who you are.'],
  first: ['Bel: First blood. {t} of {home}. Somebody over there has stopped watching.', 'Orrin: And that is our first! {home} had such hopes for {t}.'],
  kill: ['Orrin: {you} does it! They felt that one in {myhome}.', 'Bel: No hesitation from {you}. I am not sure whether to clap.', 'Orrin: {t} is finished, and {you} is still standing!', 'Bel: {home} will remember the name {you}.'],
  death: ['Bel: {t} of {home}, gone. {n} left.', 'Orrin: Turn the lamps down in {home}. {n} remain.', 'Bel: {t} said the water would never reach {home}.', 'Orrin: That is {t} out. Our audience is wide awake now.'],
  low: ['Bel: {you} is badly hurt. Look away if you are watching from {myhome}.', 'Orrin: {you} is hanging on by a thread. Do not touch that dial!'],
  crit: ['Orrin: Oh, beautifully done! Play that one again.', 'Bel: Patient. Cold, but patient.'],
  pact: ['Bel: An alliance! How long do we give it?', 'Orrin: Friends, on this island. How sweet. How brief.'],
  betrayal: ['Orrin: Betrayal! I had money on this!', 'Bel: And there it is. There it always is.'],
  tide: ['Orrin: The Wardens have opened the sea gates. Climb, my darlings!', 'Bel: Here comes the water. It has never once been late.'],
  squall: ['Orrin: The Wardens are playing with the weather again.', 'Bel: Somebody upstairs wants a better picture.'],
  bored: ['Orrin: Too quiet for you at home? The Wardens agree.', 'Bel: Nobody has died in a while. They will not allow that for long.'],
  hide: ['Bel: {you} is in the grass, barely breathing. Clever.', 'Orrin: Can you see {you}? No? Neither can they.'],
  five: ['Orrin: Five left! Five harbours still have a candle in the window.', 'Bel: Five. Nobody is anybody’s friend from here.'],
  two: ['Bel: Two left. One sea wall. You know the rules.', 'Orrin: And then there were two! Nobody is going to bed now!'],
  airdrop: ['Orrin: Parachute! Red smoke! Everyone on this island just looked up.', 'Bel: One crate, and I count at least three pairs of eyes on it.'],
  restock: ['Orrin: Fresh crates on the summit in thirty seconds. Run, or miss it.', 'Bel: Everything they need, in the one place they should not go.'],
  gift: ['Orrin: A parachute for {you}! Somebody out there is in love.', 'Bel: A gift. They only feed the ones they enjoy.'],
};
const RANK = { hide: 0, crit: 1, pact: 1, gift: 1, airdrop: 3, restock: 4, squall: 1, death: 2, low: 2, kill: 3, tide: 3, bored: 4, open: 4, go: 4, first: 4, betrayal: 4, five: 5, two: 6 };
export class Cast {
  constructor(sim, show) { this.sim = sim; this.show = show; this.t = 0; this.wait = 0; this.next = null; this.heat = 0; this.used = {}; this.fallen = []; this.hideT = 0; this.lowSaid = -99; }
  // They only break the silence for the big moments.
  say(kind, v = {}) {
    if (RANK[kind] < 4) return;
    if (this.next && RANK[this.next[0]] > RANK[kind]) return;
    this.next = [kind, v, this.t];
  }
  stir(n) { this.heat = Math.min(9, this.heat + n); }
  // Audience in millions: grows with favour, blood and a thinning field.
  get viewers() { return 3 + this.sim.player.favour / 25 + (this.sim.actors.length - this.sim.living().length) * 0.25 + this.heat; }
  death(e) {
    const left = this.sim.living().length, me = this.sim.player; this.fallen.push(e.t); this.stir(1.2); if (e.t === me) return;
    this.say(left === this.sim.actors.length - 1 ? 'first' : left === 2 ? 'two' : left === 5 ? 'five' : e.by === me ? 'kill' : 'death', { t: e.t.name, home: e.t.home, n: left });
  }
  // Names lost since the last call.
  roll() { const f = this.fallen; this.fallen = []; return f; }
  tick(dt) {
    const p = this.sim.player; this.t += dt; this.wait -= dt; this.heat = Math.max(0, this.heat - dt * 0.05);
    if (p.alive && p.hp < 28 && this.t - this.lowSaid > 60) { this.lowSaid = this.t; this.say('low'); }
    this.hideT = p.alive && p.crouch && this.sim.world.cover(p.x, p.z) > 0.55 ? this.hideT + dt : 0; if (this.hideT > 5) { this.hideT = -90; this.say('hide'); }
    if (!this.next || this.wait > (RANK[this.next[0]] > 3 ? 4 : 0)) return;
    const [kind, v, at] = this.next; this.next = null; if (this.t - at > 9) return;
    const set = LINES[kind], i = (this.used[kind] ??= Math.floor(Math.random() * set.length))  % set.length; this.used[kind]++;
    const all = { you: p.name === 'You' ? 'Our fighter' : p.name, myhome: p.home, ...v }, [who, ...rest] = set[i].replace(/\{(\w+)\}/g, (_, k) => all[k]).split(': ');
    this.show(who, rest.join(': ')); this.wait = 8;
  }
}
