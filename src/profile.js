// What carries over between matches: experience, perk points and equipped perks.
import { PERKS } from './data.js';
export const fresh = () => ({ xp: 0, spent: 0, bonus: 1, owned: [], worn: [], trial: false });
export function clean(p) {
  const f = { ...fresh(), ...(p && typeof p === 'object' ? p : {}) };
  f.owned = (Array.isArray(f.owned) ? f.owned : []).filter(k => PERKS[k]); f.worn = (Array.isArray(f.worn) ? f.worn : []).filter(k => f.owned.includes(k)).slice(0, slots(f));
  return f;
}
// Level 2 takes 100 XP, and each level after that 40 more than the last.
export function level(p) { let l = 1, need = 100, left = p.xp; while (left >= need) { left -= need; l++; need += 40; } return { l, left, need }; }
export const slots = p => { const { l } = level(p); return 1 + (l >= 3) + (l >= 6) + (l >= 9); };
export const points = p => level(p).l - 1 + p.bonus - p.spent;
export function unlock(p, k) { if (points(p) < 1 || p.owned.includes(k)) return false; p.owned.push(k); p.spent++; if (p.worn.length < slots(p)) p.worn.push(k); return true; }
export function wear(p, k) { if (!p.owned.includes(k)) return false; if (p.worn.includes(k)) p.worn = p.worn.filter(x => x !== k); else if (p.worn.length < slots(p)) p.worn.push(k); else return false; return true; }
export const earned = (a, time, won) => Math.round(15 + (16 - a.place) * 6 + a.kills * 20 + a.crates * 2 + time / 12 + (won ? 80 : 0));
