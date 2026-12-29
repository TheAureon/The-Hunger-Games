// What carries over between matches: experience, perk points and equipped perks.
import { PERKS, CHALLENGES, LOOKS } from './data.js';
export const fresh = () => ({ xp: 0, spent: 0, bonus: 1, owned: [], worn: [], trial: false, stats: {}, done: [], look: { coat: 'oilskin', scarf: 'coral', lamp: 'amber' } });
export function clean(p) {
  const f = { ...fresh(), ...(p && typeof p === 'object' ? p : {}) };
  f.owned = (Array.isArray(f.owned) ? f.owned : []).filter(k => PERKS[k]); f.worn = (Array.isArray(f.worn) ? f.worn : []).filter(k => f.owned.includes(k)).slice(0, slots(f));
  f.stats = { ...f.stats }; f.done = (Array.isArray(f.done) ? f.done : []).filter(k => CHALLENGES[k]); f.look = { ...fresh().look, ...f.look };
  for (const k in LOOKS) if (!owns(f, k, f.look[k])) f.look[k] = fresh().look[k];
  return f;
}
// Level 2 takes 100 XP, and each level after that 40 more than the last.
export function level(p) { let l = 1, need = 100, left = p.xp; while (left >= need) { left -= need; l++; need += 40; } return { l, left, need }; }
export const slots = p => { const { l } = level(p); return 1 + (l >= 3) + (l >= 6) + (l >= 9); };
export const points = p => level(p).l - 1 + p.bonus - p.spent;
export function unlock(p, k) { if (points(p) < 1 || p.owned.includes(k)) return false; p.owned.push(k); p.spent++; if (p.worn.length < slots(p)) p.worn.push(k); return true; }
export function wear(p, k) { if (!p.owned.includes(k)) return false; if (p.worn.includes(k)) p.worn = p.worn.filter(x => x !== k); else if (p.worn.length < slots(p)) p.worn.push(k); else return false; return true; }
export const earned = (a, time, won) => Math.round(15 + (16 - a.place) * 6 + a.kills * 20 + a.crates * 2 + time / 12 + (won ? 80 : 0));
export const owns = (p, kind, id) => { const l = LOOKS[kind]?.[id]; return !!l && (!l[2] || p.done.includes(l[2])); };
// Adds a match's totals and returns the challenges it finished.
export function judge(p, add) {
  for (const k in add) p.stats[k] = (p.stats[k] || 0) + add[k];
  const won = Object.keys(CHALLENGES).filter(k => !p.done.includes(k) && (p.stats[CHALLENGES[k].stat] || 0) >= CHALLENGES[k].need);
  for (const k of won) { p.done.push(k); p.xp += CHALLENGES[k].xp; }
  return won;
}
