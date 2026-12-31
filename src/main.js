// Input, interface and the game loop.
import { viewRange } from './ai.js';
import { canSee } from './ai.js';
import { Sim } from './sim.js';
import { View, PAINT } from './render.js';
import { BAGS, WEAPONS, ITEMS, RECIPES, GIFTS, CALLINGS, DIFFICULTY, TRAITS, PERKS, BEASTS, DISASTERS, STACK, ARENAS, PACES, CHALLENGES, LOOKS } from './data.js';
import { HOMES } from './data.js';
import { Hall } from './hall.js';
import { icons } from './models.js';
import { Ride, RIDE, GATE, HORN, skill } from './ride.js';
import { Sounding, LIMIT } from './sounding.js';
import { RANGE, medal, Yard, TRIAL } from './yard.js';
import * as P from './profile.js';
import { start as startAudio, mute, sfx, ambience, near } from './audio.js';

const $ = id => document.getElementById(id);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('conquest.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('conquest.' + k, JSON.stringify(v)); } catch { /* storage is optional */ } } };
const KEYS = [['W A S D', 'Move'], ['Shift', 'Sprint. Everyone nearby will hear you'], ['Space', 'Jump. Facing an outcrop, climb it: W up, S down, Space to push off'], ['C', 'Crouch to hide'], ['Z', 'Lie down and rest until something comes near'], ['Left mouse', 'Attack. Hold for a heavy blow, or to draw a bow. Strike at a sprint or in a jump to hit harder'], ['Right mouse, timed', 'Block just as a blow lands to stun the attacker'], ['H or middle mouse', 'Kick. It breaks a guard and throws people back'], ['Fists', 'Three quick punches. The third staggers and can knock a weapon away'], ['G', 'Throw your knife, hatchet, spear or trident, then pick it up again. Aim for the head'], ['X', 'Dodge. Your next hit after a clean dodge does far more damage'], ['Right mouse', 'Block'], ['1–6', 'Use a hotbar slot'], ['Wheel', 'Change weapon'], ['E, held', 'Pick up, gather, open or drink. Heavy things take longer, and being hit stops you'], ['Q', 'Bandage'], ['F', 'Eat'], ['R', 'Drink from water bottle'], ['L', 'Lantern on or off'], ['T', 'Offer an alliance'], ['M', 'Show or hide the map and your favour'], ['Tab', 'Backpack and crafting'], ['B', 'Ask sponsors for a gift'], ['V', 'First or third person'], ['P or Esc', 'Pause']];
document.querySelectorAll('.keys').forEach(d => (d.innerHTML = KEYS.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')));

let view;
try { view = new View($('view')); } catch { $('menu').querySelector('p').textContent = 'Conquest needs WebGL to draw the island, and this browser has it turned off.'; $('begin').disabled = true; throw new Error('WebGL unavailable'); }
let calling = store.get('calling', 'diver'), level = store.get('level', 'rough'), sens = store.get('sens', 1), quiet = store.get('mute', false);
let arena = store.get('arena', 'forest'), pace = store.get('length', 'mid'); if (!ARENAS[arena]) arena = 'forest'; if (!PACES[pace]) pace = 'mid';
const PIC = icons(['fists', ...Object.keys(WEAPONS).filter(w => w !== 'fists'), ...Object.keys(ITEMS).filter(k => k !== 'darts')]), pic = id => `<img src="${PIC[id]}" alt="">`;
if (!CALLINGS[calling]) calling = 'diver'; if (!DIFFICULTY[level]) level = 'rough';
let prof = P.clean(store.get('profile', null)), picked = null, watchT = 0;
const saveProf = () => store.set('profile', prof);
let home = store.get('home', null); if (!HOMES.includes(home)) store.set('home', (home = HOMES[Math.floor(Math.random() * HOMES.length)]));
let showMap = store.get('map', false);
let hpWas = 100, run = {}, sheet = null, sheetFrom = 'menu', stop = 0; // run: totals from this match that count towards challenges
const tick = (k, n = 1) => (run[k] = (run[k] || 0) + n);
let sim, mode = 'menu', count = 0, acc = 0, last = 0, panel = null, focus = null, endT = 0, everLocked = false, stepD = 0, mapSea = -99;
const keys = new Set(), mouse = { fire: false, block: false, x: 0 }; let crouch = false, jump = false, roll = false, tap = false;
view.first = store.get('first', false);

function picks(id, data, get, set) {
  const box = $(id), draw = () => { box.innerHTML = Object.entries(data).map(([k, v]) => `<button type="button" id="${id}-${k}" aria-pressed="${k === get()}">${v.name}</button>`).join(''); $('perk').textContent = CALLINGS[calling].perk; };
  box.onclick = e => { const b = e.target.closest('button'); if (b) { set(b.id.split('-')[1]); draw(); $(b.id).focus(); } }; draw();
}
picks('callings', CALLINGS, () => calling, v => store.set('calling', (calling = v)));
picks('levels', DIFFICULTY, () => level, v => store.set('level', (level = v)));
picks('paces', PACES, () => pace, v => store.set('length', (pace = v)));
function drawArenas() { $('arenas').innerHTML = Object.entries(ARENAS).map(([k, a]) => `<button type="button" id="a-${k}" style="--c:${a.hue}" aria-pressed="${k === arena}"><b>${a.name}</b><small>${a.text}</small></button>`).join(''); }
$('arenas').onclick = e => { const b = e.target.closest('button'); if (b) { store.set('arena', (arena = b.id.slice(2))); drawArenas(); $(b.id).focus(); } }; drawArenas();
function record() { const r = store.get('record', null); $('record').textContent = r ? `${r.wins} ${r.wins === 1 ? 'win' : 'wins'} in ${r.played} ${r.played === 1 ? 'match' : 'matches'}. Best finish: ${ord(r.best)}.` : ''; }
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const look = () => Object.fromEntries(Object.keys(LOOKS).map(k => [k, LOOKS[k][prof.look[k]][1]]));
function newSim(yard) {
  view.look = look(); run = {};
  sim = yard === 'hall' ? new Hall({ calling }) : yard ? new Yard({ calling, perks: prof.worn }) : new Sim({ home, arena, pace: PACES[pace].k, seed: (Math.random() * 1e9) | 0, calling, difficulty: level, perks: prof.worn });
  view.load(sim); mapSea = -99; view.markAlways = prof.worn.includes('tidewise'); view.nightEyes = prof.worn.includes('nighteyes');
}
function drawRank() {
  const l = P.level(prof), n = P.points(prof); $('lvl').textContent = `Level ${l.l}`; $('xp').firstElementChild.style.transform = `scaleX(${l.left / l.need})`; $('xpn').textContent = `${l.left} of ${l.need} XP`;
  $('perkinfo').textContent = `${n} ${n === 1 ? 'point' : 'points'} to spend. ${prof.worn.length} of ${P.slots(prof)} ${P.slots(prof) === 1 ? 'slot' : 'slots'} in use. You get more slots at levels 3, 6 and 9.`;
  $('perklist').innerHTML = Object.entries(PERKS).map(([k, [name, text]]) => { const own = prof.owned.includes(k), on = prof.worn.includes(k); return `<button type="button" id="p-${k}" class="${on ? 'worn' : own ? 'own' : n ? '' : 'locked'}" aria-pressed="${on}"><b>${name}<span>${on ? 'Equipped' : own ? 'Equip' : n ? 'Unlock' : 'Locked'}</span></b><small>${text}</small></button>`; }).join('');
}
$('perklist').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.id.slice(2); if (prof.owned.includes(k) ? P.wear(prof, k) : P.unlock(prof, k)) { saveProf(); startAudio(); mute(quiet); sfx.sworn(); drawRank(); } else $('perkinfo').textContent = prof.owned.includes(k) ? 'Every slot is in use. Take a perk off first.' : 'You need a perk point. Level up, or pass the trial on the training islet.'; $(b.id).focus(); };
function drawBoard() { $('goals').innerHTML = Object.entries(CHALLENGES).map(([k, c]) => { const n = Math.min(c.need, prof.stats[c.stat] || 0), won = prof.done.includes(k), gift = Object.values(LOOKS).flatMap(Object.values).find(l => l[2] === k); return `<div class="${won ? 'won' : ''}"><b>${c.name}<span>${won ? 'Done' : `${n} of ${c.need}`}</span></b><small>${c.text}</small><small>${c.xp} XP${gift ? ` and the ${gift[0].toLowerCase()} ${Object.keys(LOOKS).find(t => Object.values(LOOKS[t]).includes(gift)).replace('lamp', 'lantern')}` : ''}</small><i style="--p:${(n / c.need) * 100}%"></i></div>`; }).join(''); }
function drawLooks() { $('looks').innerHTML = Object.entries(LOOKS).map(([kind, set]) => `<h3>${{ coat: 'Coat', scarf: 'Scarf', lamp: 'Lantern' }[kind]}</h3><div>${Object.entries(set).map(([k, l]) => `<button type="button" id="l-${kind}-${k}" style="--c:${l[1]}" aria-pressed="${prof.look[kind] === k}" ${P.owns(prof, kind, k) ? '' : 'disabled'}><span>${l[0]}${P.owns(prof, kind, k) ? '' : `<small>${CHALLENGES[l[2]].name}</small>`}</span></button>`).join('')}</div>`).join(''); }
$('looks').onclick = e => { const b = e.target.closest('button'); if (!b) return; const [, kind, k] = b.id.split('-'); prof.look[kind] = k; saveProf(); drawLooks(); $(b.id).focus(); view.dress(look()); };
const SHEETS = { chart: () => { drawArenas(); $('perk').textContent = CALLINGS[calling].perk; }, perks: drawRank, board: drawBoard, mirror: drawLooks };
function openSheet(id) { SHEETS[id](); sheetFrom = mode; setMode('sheet'); sheet = id; $(id).hidden = false; document.exitPointerLock?.(); $(id).querySelector('.done').focus({ preventScroll: true }); $(id).scrollTop = 0; }
function closeSheet() { if (!sheet) return; $(sheet).hidden = true; sheet = null; if (sheetFrom === 'play') resume(); else setMode(sheetFrom); }
document.querySelectorAll('.done').forEach(b => (b.onclick = closeSheet));
function setMode(m) { mode = m; document.body.className = m === 'sheet' ? 'sheeted' : m === 'sound' ? 'ride' : ['menu', 'watch', 'ride', 'end'].includes(m) ? m : sim.world.yard === 'hall' ? 'hall' : ''; $('ride').hidden = m !== 'ride' && m !== 'sound'; for (const k in SHEETS) $(k).hidden = true; $('menu').hidden = m !== 'menu'; $('pause').hidden = m !== 'pause'; $('end').hidden = m !== 'end'; if (m !== 'play') { keys.clear(); mouse.fire = mouse.block = tap = false; } }
function begin(yard = false) {
  startAudio(); mute(quiet); newSim(yard); $('feed').innerHTML = $('toast').innerHTML = $('count').textContent = ''; count = yard ? 0 : 11; focus = null; endT = 0; crouch = false; acc = 0; picked = null; panel = null; drawPanel();
  view.yaw = sim.player.yaw; view.pitch = -0.08; view.cd = undefined; lock();
  if (yard) { setMode('play'); toast(yard === 'hall' ? 'Walk up to anything and press E, or use the keys below.' : 'Take any weapon from the racks. Leave from the pause menu.'); hud(); } else { view.ride = new Ride(sim, look()); view.yaw = -Math.PI / 2; view.pitch = -0.05; setMode('ride'); rideHud(); }
}
function arrive() { view.ride = null; view.sound = new Sounding(sim, home); view.yaw = 0; view.pitch = 0; setMode('sound'); sfx.gate(); soundHud(); }
// The Sounding Room: walk about, take one thing, step into the lock.
const bar = k => (k > 0 ? `<i class="grab"><u style="transform:scaleX(${Math.min(1, k).toFixed(2)})"></u></i>` : '');
function soundHud() {
  const r = view.sound; $('aboard').textContent = r.up >= 0 ? (r.up < 2.9 ? 'The lock is sealed' : 'Going up') : r.t < 4 ? 'The start room, under the arena' : r.t < LIMIT ? 'Step into the Sea Lock' : 'Out of time';
  setHTML('facing', r.near ? `<kbd>E</kbd> Hold to take ${r.near.name}<br>You can only take one${bar((r.grab || 0) / 0.5)}` : ''); setHTML('spoken', r.say ? `<b>${r.say.name}</b>${r.say.text}` : '');
  setHTML('ridekeys', r.up < 0 ? '<span><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> Walk</span><span><kbd>Space</kbd> Skip</span>' : '<span><kbd>Space</kbd> Skip</span>'); $('glare').style.opacity = r.glare || 0;
}
// What you can see and do on the crossing.
function rideHud() {
  const r = view.ride, o = r.target, t = r.t, seen = o && r.done.has(o);
  $('aboard').textContent = t < 3.5 ? 'Aboard the hovercraft Long Patience' : t < 8 ? 'These are the people you will have to outlive.' : t < HORN ? '' : t < GATE ? 'The horn. Get ready.' : 'Docked. On your feet!';
  setHTML('facing', !o || t > GATE ? '' : `<b>${o.a.name}</b>${o.a.home}<br>${TRAITS[o.a.trait].name}. ${skill(o.a)}.${seen ? `<br><em>${o.mark === 'nod' ? (o.a.trait === 'proud' ? 'Not interested' : 'More likely to join you') : o.a.trait === 'wary' ? 'Will keep away from you' : 'Will come looking for you'}</em>` : ''}`);
  setHTML('spoken', r.say ? `<b>${r.say.name}</b>${r.text}` : '');
  setHTML('ridekeys', t > GATE ? '' : `${r.left ? `<span><kbd>T</kbd> Nod</span><span><kbd>Click</kbd> Stare down</span><span>${r.left} ${r.left === 1 ? 'look' : 'looks'} left</span>` : ''}<span><kbd>Space</kbd> Skip</span>`);
  $('glare').style.opacity = Math.max(0, Math.min(1, (t - GATE - 2.2) / 1.6));
}
function gesture(kind) { const r = view.ride?.gesture(kind); if (r) (r === 'warm' ? sfx.sworn : r === 'grudge' ? () => sfx.drum(3) : sfx.pick)(); }
function land() { view.ride = view.sound = null; view.rise = 0; $('glare').style.opacity = 0; const b = sim.world.hub, q = sim.player; view.yaw = Math.atan2(q.x - b.x, q.z - b.z); toast('The best gear is inside the Breakwater. So is everyone who wants it.'); view.pitch = -0.08; setMode('play'); hud(); }
function lock() { try { const p = $('view').requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* falls back to unlocked mouse look */ } }
const pause = () => { if (mode === 'play') { setMode('pause'); document.exitPointerLock?.(); $('resume').focus(); } };
const resume = () => { setMode('play'); lock(); setTimeout(() => { if (mode === 'play' && everLocked && !document.pointerLockElement) toast('Click the island to look around again.'); }, 500); };
$('begin').onclick = $('again').onclick = () => begin(); $('enter').onclick = () => begin('hall'); $('resume').onclick = resume;
$('home').onclick = () => begin('hall'); $('watch').onclick = () => { setMode('watch'); };
$('quit').onclick = () => { if (sim.world.yard !== 'hall') return begin('hall'); newSim('hall'); setMode('menu'); record(); drawRank(); };
$('sens').value = sens; $('sens').oninput = e => store.set('sens', (sens = +e.target.value)); $('mute').checked = quiet; $('mute').onchange = e => { store.set('mute', (quiet = e.target.checked)); mute(quiet); };

document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) everLocked = true; else if (mode === 'play' && everLocked && panel !== 'pack') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('blur', () => keys.clear());
addEventListener('mousemove', e => {
  mouse.x = e.clientX / innerWidth; if (!['play', 'ride', 'sound'].includes(mode) || panel === 'pack' || (everLocked && !document.pointerLockElement)) return;
  const k = 0.0023 * sens * (sim.player.drawing ? 0.6 : 1); view.yaw -= Math.max(-250, Math.min(250, e.movementX)) * k; view.pitch = Math.max(-1.35, Math.min(1.3, view.pitch - Math.max(-250, Math.min(250, e.movementY)) * k));
});
$('view').addEventListener('mousedown', e => { if (e.button === 1) { e.preventDefault(); if (mode === 'play' && panel !== 'pack') boot = true; } });
$('view').addEventListener('mousedown', e => { if (mode === 'ride' || mode === 'sound') { if (!document.pointerLockElement && everLocked) lock(); else if (e.button === 0 && mode === 'ride') gesture('stare'); return; } if (mode !== 'play') return; if (panel === 'pack') return closePanel(); if (!document.pointerLockElement && everLocked) { lock(); return; } if (e.button === 0) mouse.fire = tap = true; if (e.button === 2) mouse.block = true; });
addEventListener('mouseup', e => { if (e.button === 0) mouse.fire = false; if (e.button === 2) mouse.block = false; });
addEventListener('contextmenu', e => { if (mode !== 'menu') e.preventDefault(); });
addEventListener('wheel', e => { if (mode !== 'play') return; const p = sim.player, l = ['fists', ...p.hot.filter(h => WEAPONS[h] && h !== 'fists' && p.weapons.includes(h))], i = Math.max(0, l.indexOf(p.weapon)); if (!panel) arm(l[(i + Math.sign(e.deltaY) + l.length) % l.length]); }, { passive: true });
addEventListener('keydown', e => {
  if (mode === 'sheet' && e.code === 'Escape') return closeSheet();
  if (mode === 'pause' && (e.code === 'KeyP') && !e.repeat) return resume();
  if ((mode === 'sound' || mode === 'ride') && (e.code === 'Space' || e.code === 'Escape')) { e.preventDefault(); if (!e.repeat) mode === 'ride' ? arrive() : land(); return; }
  if (mode === 'sound') { keys.add(e.code); if (/^(Tab|Arrow)/.test(e.code)) e.preventDefault(); return; }
  if (mode === 'ride') { if (e.code === 'KeyT' && !e.repeat) gesture('nod'); return; }
  if (mode === 'watch') { if (e.code === 'Escape') return setMode('end'); if (e.code === 'KeyA' || e.code === 'ArrowLeft') return cycle(-1); if (e.code === 'KeyD' || e.code === 'ArrowRight') return cycle(1); const n = /^Digit(\d)$/.exec(e.code)?.[1]; if (n) meddle(n - 1); return; }
  if (mode !== 'play' || e.metaKey || e.ctrlKey || e.altKey) return;
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  keys.add(e.code); if (e.repeat) return;
  const p = sim.player, c = e.code; if (c === 'KeyP' || c === 'Escape') { if (panel && c === 'Escape') return closePanel(); return pause(); }
  if (c === 'KeyV') { store.set('first', (view.first = !view.first)); return; } if (!p.alive || count > 0) return;
  const d = sim.world.yard === 'hall' ? 0 : /^Digit(\d)$/.exec(c)?.[1]; if (d) { if (panel === 'gifts') choose(+d - 1); else if (panel === 'pack' && picked && d <= 6) { sim.assign(p, picked, d - 1); drawPanel(); } else slot(d - 1); return; }
  const use = { KeyQ: ['bandage', 'No bandages. Craft one from fibre and herbs.'], KeyF: ['food', 'No food. Look for fruit bushes and crates.'], KeyR: ['skin', 'No water bottles. Find a spring.'], }[c];
  if (use) { if (!(p.inv[use[0]] > 0)) toast(use[1]); else sim.use(p, use[0]); }
  if (sim.world.yard === 'hall') { if (c === 'Space') jump = true; if (DOCK[c]) { e.preventDefault(); goTo(DOCK[c]); } return; }
  if (c === 'KeyX') roll = true; if (c === 'KeyH') boot = true; if (c === 'KeyG') { if (WEAPONS[p.weapon].toss) hurl = true; else toast('You can throw a knife, hatchet, spear or trident.'); } if (c === 'Space') jump = true; if (c === 'KeyM') { showMap = !showMap; store.set('map', showMap); hud(); } if (c === 'KeyC') { crouch = !crouch; lie = false; } if (c === 'KeyZ') { lie = !lie; crouch = lie; if (lie) toast(sim.world.yard ? 'You can only rest on the island.' : 'Lying down to rest. Move to get up.'); } if (c === 'Tab') openPanel('pack'); if (c === 'KeyL') { p.lantern = !p.lantern; sfx.pick(); } if (c === 'KeyB') openPanel('gifts'); if (c === 'KeyT') pact();
});
addEventListener('keyup', e => keys.delete(e.code));
function arm(w) { const p = sim.player; if (!p.attack) { p.weapon = w; p.draw = 0; p.drawing = false; } }
const WANT = { bandage: 'You are not hurt.', food: 'You are full.', skin: 'You are not thirsty.', tonic: 'You do not need medicine.' };
function slot(i) {
  const p = sim.player, id = p.hot[i]; if (!id) return; if (WEAPONS[id]) { if (p.weapons.includes(id)) arm(p.weapon === id ? 'fists' : id); return; }
  if (!(p.inv[id] > 0)) toast(`No ${ITEMS[id].toLowerCase()} left.`); else if (p.useCd <= 0 && !sim.use(p, id)) toast(WANT[id] || 'You cannot use that now.');
}
function cycle(n) { const l = sim.living(), i = l.indexOf(focus); focus = l[(i + n + l.length) % l.length]; $('watchbar')._h = ''; }
function meddle(i) { const d = DISASTERS[i]; if (d && focus && sim.meddle(d.id, d.cost, focus)) toast(d.id === 'squall' ? 'The sky darkens.' : `${d.name}: ${focus.name}.`); }
$('watchbar').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.c) cycle(+b.dataset.c); else if (b.dataset.m) meddle(+b.dataset.m); else setMode('end'); };
function pact() {
  const t = view.lookedAt(), p = sim.player; if (!t || t.beast || Math.hypot(t.x - p.x, t.z - p.z) > 16) return toast('Look at a rival within 16 metres to offer an alliance.');
  const r = sim.offerPact(p, t); toast({ sworn: `${t.name} joins your alliance.`, refused: `${t.name} refuses.`, already: `${t.name} is already your ally.`, full: 'You can hold only two allies at once.', none: 'The time for alliances is over.' }[r]); if (r === 'sworn') { tick('pacts'); } r === 'sworn' ? sfx.sworn() : sfx.bad();
}
function openPanel(k) { if (panel === k) return closePanel(); const was = panel; panel = k; picked = null; mouse.fire = mouse.block = false; if (k === 'pack') document.exitPointerLock?.(); else if (was === 'pack') lock(); drawPanel(); }
function closePanel() { const was = panel; panel = null; drawPanel(); if (was === 'pack' && mode === 'play') lock(); }
function drawPanel() {
  const el = $('panel'), p = sim?.player; el.hidden = !panel; if (!panel) return;
  el.className = panel; const ids = [...p.weapons.filter(w => w !== 'fists' && w !== 'darts'), ...Object.keys(p.inv).filter(k => p.inv[k] > 0)], cap = sim.capacity(p); if (picked && !ids.includes(picked)) picked = null;
  const nameOf = id => WEAPONS[id] && id !== 'darts' ? WEAPONS[id].name : `${ITEMS[id]} ×${p.inv[id]}`;
  const html = panel === 'pack'
    ? `<div><h3>${BAGS[p.bag][0]}${cap < 99 ? `, ${sim.spaces(p)} of ${cap} spaces` : ''}</h3>${ids.map(id => `<div class="item ${picked === id ? 'sel' : ''}"><button type="button" data-pick="${id}" aria-pressed="${picked === id}">${pic(id)}${nameOf(id)}</button>${STACK[id] && ['food', 'skin', 'bandage', 'tonic', 'snare'].includes(id) ? `<button type="button" data-use="${id}">Use</button>` : '<span></span>'}<button type="button" data-drop="${id}">Drop</button></div>`).join('') || '<p>Nothing yet. Open crates and gather from the forest.</p>'}<p>${picked ? `Press 1–6 to put ${WEAPONS[picked]?.name || ITEMS[picked]} in a hotbar slot.` : 'Select a weapon or supply to move it to the hotbar.'}</p></div><div><h3>Craft</h3>` + RECIPES.map((r, i) => `<button type="button" data-i="${i}" ${sim.has(p, r.need) && !(r.weapon && p.weapons.includes(r.weapon)) ? '' : 'disabled'}><span style="grid-column:1/3">${r.name}</span><small>${r.weapon && p.weapons.includes(r.weapon) ? 'Owned' : Object.entries(r.need).map(([k, n]) => `${ITEMS[k]} ${Math.min(p.inv[k] || 0, n)}/${n}`).join(', ')}</small></button>`).join('') + '</div>'
    : `<h3>Ask your sponsors</h3>` + GIFTS.map((g, i) => `<button type="button" data-i="${i}" ${p.favour >= g.cost ? '' : 'disabled'}><kbd>${i + 1}</kbd><span>${g.name}</span><small>${g.cost} support</small></button>`).join('');
  if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
}
$('panel').onclick = e => { const b = e.target.closest('button'), d = b?.dataset, p = sim.player; if (!b || b.disabled) return; if (d.pick) picked = WEAPONS[d.pick] || WANT[d.pick] || d.pick === 'snare' ? (picked === d.pick ? null : d.pick) : null; else if (d.drop) sim.drop(p, d.drop); else if (d.use) { if (!sim.use(p, d.use)) toast(WANT[d.use] || 'You cannot use that now.'); } else return choose(+d.i); drawPanel(); };
function choose(i) {
  const p = sim.player;
  if (panel === 'pack' && RECIPES[i]) { if (!sim.craft(p, RECIPES[i].id)) toast('You are missing materials for that.'); }
  else if (panel === 'gifts' && GIFTS[i]) { if (sim.buyGift(p, GIFTS[i].id)) { toast('A sponsor drop is on its way. It lands nearby, where anyone can reach it.'); closePanel(); } else toast('Not enough support. Win fights and survive tides to earn more.'); }
  drawPanel();
}

// What you have just picked up, listed out of the way.
function note(t) { const p = document.createElement('p'), g = $('got'); p.textContent = t; p.onanimationend = () => p.remove(); g.append(p); while (g.children.length > 6) g.firstChild.remove(); }
function banner(t) { const b = $('banner'); b.textContent = t; b.className = ''; void b.offsetWidth; b.className = 'on'; }
$('banner').onanimationend = () => ($('banner').className = '');
// Shortcuts along the bottom of the hall, so nobody has to walk anywhere.
const DOCK = { Digit1: 'chart', Digit2: 'perks', Digit3: 'board', Digit4: 'mirror', Digit5: 'islet', Enter: 'sail' };
const goTo = id => handle({ type: 'post', id });
function drawDock() { const l = P.level(prof), n = P.points(prof), c = Object.keys(CHALLENGES).find(k => !prof.done.includes(k)), g = CHALLENGES[c]; setHTML('dock', [['chart', 1, 'Match', ARENAS[arena].name], ['perks', 2, `Level ${l.l}`, n ? `${n} to spend` : `${l.left} of ${l.need} XP`], ['sail', 'Enter', 'Play', ''], ['board', 3, 'Challenges', g ? `${g.name}, ${Math.min(g.need, prof.stats[g.stat] || 0)} of ${g.need}` : 'All done'], ['mirror', 4, 'Clothes', 'Change your look'], ['islet', 5, 'Training', 'Try every weapon']].map(([id, k, t, s]) => `<button type="button" data-go="${id}" class="${id === 'sail' ? 'go' : ''}"><kbd>${k}</kbd>${t}${s ? `<small>${s}</small>` : ''}</button>`).join('')); }
$('dock').onclick = e => { const b = e.target.closest('button'); if (b) goTo(b.dataset.go); };
function line(box, text, ms, max) { const p = document.createElement('p'); p.textContent = text; if ($(box).lastChild?.textContent === text) $(box).lastChild.remove(); $(box).append(p); while ($(box).children.length > max) $(box).firstChild.remove(); setTimeout(() => p.remove(), ms); }
const toast = t => line('toast', t, 3800, 3), feed = t => line('feed', t, 9000, 6);
const vol = o => Math.max(0, 1 - Math.hypot(o.x - view.camera.position.x, o.z - view.camera.position.z) / 45);
const cause = { hunger: 'starved', thirst: 'died of thirst', 'the sea': 'drowned', lightning: 'was struck by lightning', 'falling ice': 'was crushed by falling ice', 'a steam vent': 'was caught by a steam vent', 'dry lightning': 'was struck by lightning', 'falling slates': 'was killed by falling slates', 'a falling boulder': 'was crushed by a boulder', 'a spore burst': 'was killed by a spore burst', 'marsh fire': 'burned in a marsh fire', burns: 'burned to death', 'a fall': 'died in a fall', crawler: 'was killed by a tidecrawler', stalker: 'was run down by fenstalkers', bogback: 'was crushed by a bogback', 'blood loss': 'bled out', poison: 'died of poison', 'the cold': 'froze' };
function handle(e) {
  const me = sim.player, mine = e.a === me;
  switch (e.type) {
    case 'swing': sfx.swing(vol(e.a)); break; case 'shoot': if (mine) tick('shots'); sfx.shoot(vol(e.a)); break;
    case 'hit': { const v = vol(e.t), y = e.t.y + (e.t.beast ? 0.5 : 1.2); e.blocked ? sfx.block(v) : sfx.hit(v); if (e.by === me) { mark(e.blocked ? 'blk' : e.t.hp <= 0 ? 'down' : 'hit'); stop = e.heavy ? 0.09 : e.blocked ? 0.03 : 0.045; view.shake = Math.max(view.shake, e.heavy ? 0.5 : 0.15); if (e.heavy) sfx.thunder(0.25); } if (v > 0) view.burst(e.t.x, y, e.t.z, e.blocked ? '#ffe7a0' : e.t.kind === 'dummy' ? '#cdb37a' : e.t.beast ? '#5f7f7a' : '#a3271b', e.blocked ? 4 : 7); if (e.by === me || e.t === me) view.number(e.t.x, y + 0.75, e.t.z, Math.max(1, Math.round(e.n)), e.t === me ? '#d2493b' : e.blocked ? '#8fa3a6' : '#eceee9', e.heavy || e.by?.attack?.combo === 2); if (e.t.beast) e.t.hurtT = 0; if (e.t === me) { if (!e.blocked) { const w = $('wound'); w.className = ''; void w.offsetWidth; w.className = 'on'; } view.shake = Math.min(1, e.n / 18); $('hurt').style.opacity = Math.min(1, 0.35 + e.n / 40); if (!e.blocked) sfx.hurt(); } break; }
    case 'loot': if (mine) { sfx.open(); const l = [...e.got.map(w => (w === 'bag' ? BAGS[me.bag][0] : w === 'coat' ? 'Warm coat' : WEAPONS[w]?.name || 'Body armour')), ...Object.entries(e.inv).map(([k, n]) => `${ITEMS[k]} ×${n}`)]; l.length ? l.forEach(x => note(x)) : note('Empty'); } break;
    case 'climb': if (mine) sfx.step(0.9); else near('step', vol(e.a) * 0.6, 0); break;
    case 'winded': if (mine) toast('Winded. No jumping for a few seconds.'); break; case 'stoke': if (mine) { sfx.chop(); toast(`The fire will last ${Math.round(e.o.until - sim.time)} more seconds.`); } break;
    case 'work': if (mine) sfx.step(0.9); else if (e.a) near('step', vol(e.a) * 0.6, 0); break;
    case 'gather': if (mine) { const k = Object.keys(e.got)[0]; k === 'wood' || k === 'stone' ? sfx.chop() : sfx.pick(); note(`${ITEMS[k]} ×${e.got[k]}`); } break;
    case 'spent': view.spent(e.node); break; case 'eat': if (mine) sfx.eat(); break; case 'drink': if (mine) sfx.drink(); break; case 'arrow': if (mine) sfx.pick(); break;
    case 'use': if (mine) ({ food: sfx.eat, skin: sfx.drink })[e.what]?.() ?? sfx.pick(); break; case 'craft': if (mine) { tick('crafts'); sfx.craft(); note(`Made: ${e.r.name}`); } break;
    case 'death': sfx.bell(); if (mode !== 'play' || e.by === me || e.t === me || sim.allied(e.t, me) || Math.hypot(e.t.x - me.x, e.t.z - me.z) < 30) feed(e.by && !e.by.beast ? `${e.by === me ? 'You' : e.by.name} brought ${e.t === me ? 'you' : e.t.name} down` : `${e.t.name} ${cause[e.kind] || 'died'}`); if (e.t === me) finish(e); break;
    case 'beastDown': if (e.by === me) tick('beasts'), toast(`${e.t.name} killed. You take its meat.`); break;
    case 'post': if (sim.world.yard === 'hall') { sfx.open(); keys.clear(); if (e.id === 'sail') setTimeout(begin, 0); else if (e.id === 'islet') setTimeout(() => begin(true), 0); else openSheet(e.id); } break;
    case 'dodge': sfx.swing(vol(e.a) * 0.7); break; case 'dodged': if (e.t === me) { tick('dodges'); toast('Dodged. Strike back!'); mark('open'); } break;
    case 'parry': { const v = vol(e.t); sfx.parry(v); view.burst(e.t.x - Math.sin(e.t.yaw) * 0.6, e.t.y + 1.3, e.t.z - Math.cos(e.t.yaw) * 0.6, '#fff3b8', 12); if (e.t === me) { stop = 0.11; view.shake = Math.max(view.shake, 0.3); toast('Perfect block. Strike back!'); mark('open'); } break; }
    case 'disarm': sfx.block(vol(e.t)); if (e.t === me) { view.shake = 0.6; toast(`Your ${WEAPONS[e.id].name.toLowerCase()} was knocked away!`); } else if (e.by === me) toast(`You knocked the ${WEAPONS[e.id].name.toLowerCase()} away!`); break;
    case 'broken': sfx.block(vol(e.t)); sfx.thunder(0.3 * vol(e.t)); if (e.t === me) { view.shake = 0.8; toast('Guard broken'); } else if (e.by === me) toast('Guard broken!'); break;
    case 'crit': if (e.a === me) { stop = 0.12; view.shake = Math.max(view.shake, 0.5); sfx.crit(); mark('crit'); } break; case 'longshot': tick('longshots'); break;
    case 'full': if (mine) { sfx.bad(); toast(me.bag < 3 ? `Your ${me.bag ? 'backpack is' : 'pockets are'} full. Drop something or find a ${me.bag ? 'bigger' : ''} backpack.`.replace('  ', ' ') : 'Your backpack is full. Drop something first.'); } break;
    case 'secondWind': if (e.t === me) { sfx.win(); toast('Second wind! You are still standing.'); } break;
    case 'stalkers': sfx.howl(); banner('Wolves have been released.'); break;
    case 'trialStart': sfx.bell(); toast(`Break ${TRIAL.need} targets in ${TRIAL.time} seconds.`); break; case 'fish': sfx.open(); break;
    case 'wave': sfx.horn(); banner(e.n > 5 ? 'Final wave' : `Wave ${e.n}`); break;
    case 'wavesEnd': { const first = e.won && !prof.waves; if (e.won) { sfx.win(); prof.xp += first ? 100 : 20; prof.waves = true; saveProf(); } else sfx.bad(); toast(e.won ? `All six waves beaten. +${first ? 100 : 20} XP.` : `Beaten on wave ${e.n} of 6.`); break; }
    case 'rangeStart': sfx.bell(); toast('Ten arrows. Shoot from behind the line, and aim high for the far board.'); break;
    case 'board': near('step', 1, 0); view.number(e.x, e.y + 0.5, e.z + 0.4, e.n, e.bull ? '#e8c06a' : '#eceee9', true); mark(e.bull ? 'crit' : 'hit'); break;
    case 'rangeEnd': {
      if (e.away) { toast('You left the range.'); break; }
      const m = medal(e.score), best = e.score > (prof.range || 0), gain = RANGE.medals.filter(q => e.score >= q[1] && (prof.range || 0) < q[1]).reduce((n, q) => n + q[2], 0);
      if (best) prof.range = e.score; prof.xp += gain; saveProf(); m ? sfx.win() : sfx.bell(); banner(`${e.score} points${m ? `, ${m[0].toLowerCase()}` : ''}`); toast(gain ? `${m[0]} medal earned. +${gain} XP.` : best ? 'A new best score.' : `Your best is ${prof.range}.`); if (!m) toast(`Score ${RANGE.medals[0][1]} for bronze.`); break;
    }
    case 'creepStart': sfx.pick(); toast('Reach the far marker unseen. Crouch with C, and cross the gaps when the lamp turns away.'); break;
    case 'creepEnd': { const first = e.won && !prof.crept; if (e.won) { sfx.win(); prof.xp += first ? 60 : 10; if (first) prof.crept = true; saveProf(); } else if (!e.left) sfx.bad(); toast(e.won ? `Unseen. +${first ? 60 : 10} XP.` : e.left ? 'You left the run.' : 'The lamp caught you. Go back to the start and try again.'); break; }
    case 'trialEnd': { const first = e.won && !prof.trial; e.won ? sfx.win() : sfx.lose(); if (first) { prof.trial = true; prof.bonus++; saveProf(); } else if (e.won) { prof.xp += 10; saveProf(); } toast(e.won ? (first ? 'Trial passed. You earned a perk point.' : 'Trial passed. +10 XP.') : `Out of time with ${e.hits} of ${TRIAL.need}. Ring the bell to try again.`); break; }
    case 'partner': sfx.horn(); sim.wave || toast('Your sparring partner steps up.'); break; case 'partnerDown': sfx.bell(); sim.wave || toast('You win the bout.'); break; case 'yardDown': sfx.bell(); toast('You were beaten. Nobody dies here, so dust yourself off.'); break;
    case 'tideWarn': sfx.horn(); toast(e.last ? 'The last tide is coming. It will cover everything.' : 'The tide rises in 30 seconds. Get above the red line.'); break;
    case 'tideRise': sfx.horn(); toast(`The sea is climbing. ${sim.living().length} alive.`); break;
    case 'airdrop': sfx.engine?.(0.5); sfx.horn(); banner('Airdrop. Follow the red smoke.'); break; case 'restockSoon': sfx.horn(); banner('Fresh supplies reach the summit in 30 seconds.'); break; case 'restock': sfx.klaxon(); banner('The summit is stocked. Go.'); break;
    case 'havoc': if (dist2(e.h) < 45) { banner(sim.world.arena.rush); sfx.thunder(0.5); } break;
    case 'drawn': if (dist2(e) < 32) { toast({ stalker: 'The noise has drawn wolves.', bogback: 'The noise has drawn a bear.', crawler: 'The noise has drawn giant crabs.' }[e.kind]); if (e.kind === 'stalker') sfx.howl(); } break;
    case 'squall': banner(sim.world.arena.strike.warn); break; case 'squallEnd': banner('The storm has passed.'); break;
    case 'leg': if (mine) { sfx.hurt(); toast('Your leg is broken. A bandage will splint it.'); } break; case 'infected': if (mine) toast('Your wound is infected. You need medicine.'); break; case 'refill': if (mine) toast(e.n > 1 ? `Filled ${e.n} water bottles.` : 'Water bottle filled.'); break; case 'strike': if (!sim.havoc || Math.random() < 0.4) sfx.thunder(0.35 + vol(e.s) * 0.65); view.flash = 1; view.burst(e.s.x, e.s.y + 0.4, e.s.z, '#fff27a', 14, 6); break;
    case 'toss': sfx.swing(vol(e.a)); if (e.a === me) toast('Thrown. Go and pick it up again.'); break; case 'lost': if (e.a === me) toast('Your weapon is lost to the sea.'); break;
    case 'headshot': toast('Headshot.'); break; case 'huntOn': toast(`${['', '', 'Two', 'Three', 'Four'][e.n]} fighters in red armbands are hunting together.`); break; case 'huntOver': banner('The hunting party has turned on itself'); break;
    case 'betrayal': sfx.bad(); toast(e.by === me ? `You betrayed ${e.victim.name}. Word will get round.` : `${e.by.name} has betrayed you!`); break;
    case 'pactsOver': banner('Too few remain. Every alliance is over.'); break; case 'snared': if (e.t === me) toast('You stepped in a trap!'); else if (e.by === me) toast(`Your trap caught ${e.t.name}.`); break;
    case 'giftLanded': if (e.g.a?.isPlayer) { sfx.open(); toast('Your sponsor drop has landed.'); } else if (e.g.air) { sfx.open(); toast('The airdrop is down.'); } break; case 'over': if (e.winner === me) finish(e); else if (mode === 'watch' || mode === 'end') { feed(`${e.winner.name} wins the match`); $('watch').hidden = true; if (mode === 'watch') { $('how').textContent = `${e.winner.name} took the throne.`; setMode('end'); } } break;
  }
}
function finish(e) {
  const p = sim.player, won = e.type === 'over'; endT = won ? 1.6 : 2.4; won ? sfx.win() : sfx.lose(); closePanel();
  $('verdict').textContent = won ? 'Victory' : `You finished ${ord(p.place)}`;
  $('how').textContent = won ? `Twenty-three harbours are in mourning. ${home} gets its wall.` : e.by && !e.by.beast ? `You were brought down by the fighter from ${e.by.home}. ${home} waits for the flood.` : `You ${(cause[e.kind] || 'died').replace('was', 'were')}. ${home} waits for the flood.`;
  { const k = !won && e.by && !e.by.beast, w = k && WEAPONS[e.kind]; $('slayer').innerHTML = k ? `${w ? pic(e.kind) : ''}<div><b>${e.by.name}</b>${w ? `with ${/^(Fists|Twin|Poison)/.test(w.name) ? '' : 'the '}${w.name.toLowerCase()}` : 'left you to die of your wounds'}, ${Math.ceil(e.by.hp)} health left</div>` : ''; }
  $('tally').innerHTML = [['Survived', sim.pace > 1 ? `Day ${1 + Math.floor(sim.time / 560)}` : clock(sim.time)], ['Kills', p.kills], ['Crates', p.crates], ['Support', Math.round(p.favour)]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join(''); $('watch').hidden = won || sim.over;
  const r = store.get('record', { wins: 0, played: 0, best: 24 }); store.set('record', { wins: r.wins + won, played: r.played + 1, best: Math.min(r.best, p.place) });
  const xp = Math.round(P.earned(p, sim.time, won) * (sim.pace > 2 ? 1.5 : sim.pace > 1 ? 1.2 : 1)), was = P.level(prof).l; prof.xp += xp;
  tick('kills', p.kills); if (won) tick('wins'); if (won && !run.shots) tick('meleeWins'); if (sim.world.arenaId === 'reef' && p.place <= 5) tick('reefFive'); if (p.place <= 10 && !(prof.seen ||= []).includes(sim.world.arenaId)) { prof.seen.push(sim.world.arenaId); tick('islands'); } if (sim.pace > 2 && p.place <= 3) tick('longThree');
  const done = P.judge(prof, run); run = {}; saveProf(); const now = P.level(prof).l; $('gain').textContent = `+${xp} XP${now > was ? `. You reached level ${now} and earned a perk point` : ''}${done.length ? `. Challenge complete: ${done.map(k => `${CHALLENGES[k].name} (+${CHALLENGES[k].xp} XP)`).join(', ')}` : ''}`;
}

// ---- HUD ----
const setHTML = (id, h) => { const e = $(id); if (e._h !== h) { e._h = h; e.innerHTML = h; } };
// Status effects: name, colour, icon strokes on a 24-unit grid, and the short version of what to do about it.
const EFFECTS = p => [
  p.bleed > 0 && ['Bleeding', '#c4382b', 'M12 3 6 13l2 6h8l2-6z', 'Bandage it with Q'], p.burn > 0 && ['Burning', '#c96a3c', 'M12 2 7 10l-2 6 4 5h7l3-6-4-6-1 4z', 'Dodge or get wet'], p.leg > 0 && ['Broken leg', '#e8e0c8', 'M9 2v8l4 3-3 3v6h8M15 2v7', 'You cannot sprint. Bandage it'],
  p.infected && ['Infected', '#8fc04a', 'M12 7 7 10v5l5 3 5-3v-5zM12 7V2M7 10 3 7M17 10l4-3M7 15l-4 3M17 15l4 3', 'Take medicine'], p.heat && ['Heatstroke', '#d09a48', 'M12 8 8 12l4 4 4-4zM12 2v3M12 19v3M2 12h3M19 12h3', 'Drink, or get wet'], p.poison > 0 && ['Poisoned', '#a07bb8', 'M9 2h6M10 2v6L5 19l2 3h10l2-3-5-11V2M8 15h8', 'Take medicine'],
  p.warmth < 8 ? ['Freezing', '#9fd8ff', 'M12 2v20M3 7l18 10M21 7 3 17', 'Light a fire now'] : p.warmth < 35 && ['Cold', '#6fb4e8', 'M12 4v16M5 8l14 8M19 8 5 16', 'Find fire or shelter'], p.wet > 40 && ['Soaked', '#4f9bd0', 'M8 3 4 10l2 4h4l2-4zM17 10l-3 6 2 4h3l2-4z', 'You lose heat faster'],
  p.fatigue > 55 && !p.resting && ['Exhausted', '#b8b8a8', 'M4 5h8l-8 8h8M14 12h6l-6 7h6', 'Rest with Z'], p.food < 15 && ['Starving', '#b0935a', 'M6 2v7l3 2v11M12 2v7l-3 2M9 2v6M17 2l-2 7v4h3v9', 'Eat with F'], p.water < 15 && ['Thirsty', '#6fa8bd', 'M9 2h6v4l3 4v12H6V10l3-4zM6 15h12', 'Drink with R'],
  p.sheltered && ['Sheltered', '#7fae8a', 'M2 20 12 4l10 16M9 20l3-6 3 6', 'Out of the weather'], p.healLeft > 0 && ['Healing', '#86a88b', 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z', ''], p.coat && p.warmth < 60 && ['Warm coat', '#a39a80', 'M8 3h8l5 5-3 3v10H6V11L3 8z', ''], p.armour > 0 && ['Armour', '#9fb0b0', 'M5 3l4 2h6l4-2v9l-7 9-7-9z', ''],
].filter(Boolean);
const fxSeen = new Map();
// How easily rivals could pick you out here, from 0 to 1, by the same rules their eyes use.
const dist2 = o => Math.hypot(o.x - sim.player.x, o.z - sim.player.z);
function exposure(p) {
  const w = sim.world, h = w.cover(p.x, p.z) > 0.55; let r = viewRange(sim, p) * (p.crouch ? (h ? 0.16 : 0.45) : h ? 0.6 : 1);
  if (p.lantern) r = Math.max(r, sim.squall > 0 ? 9 : 20) * (sim.isNight() ? 1.7 : 1.1); if (p.speed > 5) r = Math.max(r, 13); if (p.perks.has('softtread')) r *= 0.75; return Math.min(1, r / 40);
}
let spotT = 0, spotted = false;
function hud() {
  const p = sim.player, t = sim.nextTide(), left = sim.living().length, yard = sim.world.yard, tr = sim.trial; setHTML('left', yard === 'hall' ? 'Lobby' : yard ? (sim.range ? `${sim.range.score} points` : sim.wave ? `Wave ${sim.wave.n} of 6` : tr ? `${tr.hits} of ${TRIAL.need}` : 'Training') : `${left} alive`);
  const wait = t ? t[0] - sim.time : 0; $('tide').textContent = yard === 'hall' ? `Next: ${ARENAS[arena].name}, ${PACES[pace].name.toLowerCase()}, ${DIFFICULTY[level].name.toLowerCase()}` : yard ? (sim.range ? `${sim.range.left} ${sim.range.left === 1 ? 'arrow' : 'arrows'}, ${Math.max(0, Math.ceil(sim.range.until - sim.time))} seconds` : tr ? `${Math.ceil(tr.until - sim.time)} seconds` : prof.trial ? 'Trial passed' : 'Pass the trial for a perk point') : (!t ? 'The island is gone' : wait > 0 ? `Tide in ${clock(Math.ceil(wait))}` : 'Tide rising');  $('hud').classList.toggle('map', showMap); const hr = (6 + (sim.sun() * 14) / 575) % 24; setHTML('clock', yard ? '' : `${String(Math.floor(hr)).padStart(2, '0')}:${String(Math.floor((hr % 1) * 6) * 10).padStart(2, '0')}, ${Math.round(sim.air(focus || p))} °C`); if (!yard && t && wait > 40 && !showMap && mode !== 'watch') $('tide').textContent = ''; $('tide').className = !yard && t && wait < 30 ? 'soon' : '';
  if (mode === 'watch') { setHTML('watchbar', focus ? `<h3>${focus.name}, ${Math.ceil(focus.hp)} health</h3><div><button type="button" data-c="-1">Previous</button>${DISASTERS.map((d, i) => `<button type="button" data-m="${i}" ${p.favour < d.cost ? 'disabled' : ''}>${d.name} (${d.cost})</button>`).join('')}<button type="button" data-c="1">Next</button></div><p>${Math.floor(p.favour)} support to spend, and you earn more by watching. <button type="button">Back to results</button></p>` : ''); drawMap(); return; }
  // The health you have just lost stays pale for a moment before it drains away.
  hpWas = p.hp > hpWas || !p.alive ? p.hp : p.hurtT < 0.5 ? hpWas : Math.max(p.hp, hpWas - 2.2);
  setHTML('needs', [['hp', p.hp, '#8a2c25'], ['', p.stam, '#a9afad'], ['', p.food, '#7a6c4b'], ['', p.water, '#4f6b77']].map(([k, v, c], i) => `<div class="${k}${v < 25 && i !== 1 ? ' low' : ''}">${i ? '' : `<i style="--c:#d9d6cc;transform:scaleX(${(hpWas / 100).toFixed(2)})"></i>`}<i style="--c:${c};transform:scaleX(${(v / 100).toFixed(2)})"></i>${i === 1 && p.fatigue > 40 ? `<u style="width:${(100 - sim.maxStam(p)).toFixed(0)}%"></u>` : ''}</div>`).join(''));
  { const now = EFFECTS(p); for (const k of fxSeen.keys()) if (!now.some(e => e[0] === k)) fxSeen.delete(k); // a new effect explains itself for a few seconds, then shrinks to its icon
    setHTML('fx', now.map(([n, c, d, tip]) => { if (!fxSeen.has(n)) fxSeen.set(n, performance.now()); const fresh = performance.now() - fxSeen.get(n) < 6000 || panel === 'pack'; return `<span class="${fresh ? 'new' : ''}" style="--c:${c}" title="${n}. ${tip}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>${fresh ? `<b>${n}</b>${tip}` : `<u>${n}</u>`}</span>`; }).join('')); }
  { const e = exposure(p); if (sim.time > spotT || sim.time < spotT - 1) { spotT = sim.time + 0.25; spotted = !yard && [...sim.actors].some(a => a !== p && a.alive && !sim.allied(a, p) && Math.hypot(a.x - p.x, a.z - p.z) < 60 && canSee(sim, a, p)); }
    $('eye').className = yard || !p.alive || !(p.crouch || spotted) ? 'off' : spotted ? 'seen' : ''; setHTML('eye', `<svg viewBox="0 0 48 24" aria-hidden="true"><path d="M2 12 14 3h20l12 9-12 9H14z"/><path class="iris" d="M24 6l6 6-6 6-6-6z"/></svg><i><b style="transform:scaleX(${e.toFixed(2)})"></b></i><em>${spotted ? 'Seen' : e < 0.2 ? 'Hidden' : e < 0.55 ? 'Hard to see' : 'Exposed'}</em>`); }
  setHTML('belt', p.hot.map((h, i) => { const w = h && WEAPONS[h], n = !h ? '' : w ? (w.ammo ? p.inv[w.ammo] || 0 : '') : p.inv[h] || 0, has = w ? p.weapons.includes(h) : n > 0; return `<span class="${h && h === p.weapon ? 'on' : has ? '' : 'none'}"><em>${i + 1}</em>${n === '' ? '' : `<b>${n}</b>`}${h ? pic(h) : ''}</span>`; }).join('') + `<span class="bag"><em>Tab</em><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6V3h6v3M6 6h12l2 4v11H4V10zM4 13h16M10 13v3h4v-3"/></svg></span>`);
  $('keys2').className = sim.time > 40 ? 'off' : ''; setHTML('keys2', `<kbd>M</kbd> Map<br><kbd>Z</kbd> Rest<br>${WEAPONS[p.weapon].toss ? '<kbd>G</kbd> Throw<br>' : ''}<kbd>L</kbd> Lantern ${p.lantern ? 'on' : 'off'}`);
  setHTML('favour', `<b>${Math.round(p.favour)}</b> support`);
  const i = sim.interactable(p); setHTML('prompt', i && p.alive && !count && panel !== 'pack' ? `<kbd>E</kbd> ${sim.grabTime(p, i) > 0 ? `Hold: ${i.act.toLowerCase()}` : i.act}${p.work ? bar(p.work.t / p.work.dur) : ''}` : p.alive && !count && p.climb && !p.climb.over ? '<kbd>W</kbd> Climb <kbd>Space</kbd> Push off' : p.alive && !count && sim.hold(p) ? '<kbd>Space</kbd> Climb' : '');
  const f = p.alive ? view.lookedAt() : null, ally = f && !f.beast && sim.allied(p, f), near = f && Math.hypot(f.x - p.x, f.z - p.z) < 16, known = near || ally || yard;
  setHTML('target', !f || !known ? '' : f.beast ? f.name : f.spar ? 'Sparring partner' : yard === 'hall' ? TRAITS[f.trait].name : `<b>${f.name}</b> of ${f.home}, ${f.pact === 'hunt' ? 'hunting party' : TRAITS[f.trait].name.toLowerCase()}, ${f.hp > 75 ? 'healthy' : f.hp > 40 ? 'wounded' : 'badly hurt'}${ally ? ', your ally' : near && f.pact !== 'hunt' && !sim.pactsOver && !yard ? '<br><kbd>T</kbd> Offer an alliance' : ''}`);
  const x = $('cross'); x.className = (p.drawing ? 'draw ' : '') + (f && !ally ? 'foe' : ''); x.style.setProperty('--d', `${34 - p.draw * 24}px`);
  if (yard === 'hall') drawDock(); if (panel) drawPanel(); if (yard) $('map').style.visibility = 'hidden'; else drawMap();
}
const mapC = $('map').getContext('2d'), base = document.createElement('canvas'); base.width = base.height = 75; const baseC = base.getContext('2d');
function drawMap() {
  $('map').style.visibility = '';
  const w = sim.world, R = 200, S = 150, t = sim.nextTide(), warn = t && sim.time > t[0] - 30 ? t[2] : -9;
  if (Math.abs(sim.sea - mapSea) > 0.25 || warn !== drawMap.w) {
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), Z = PAINT[w.arenaId], land = [Z.sand, Z.grass, Z.heath].map(rgb);
    mapSea = sim.sea; drawMap.w = warn; const im = baseC.createImageData(75, 75);
    for (let j = 0; j < 75; j++) for (let i = 0; i < 75; i++) { const h = w.height((i / 75) * 2 * R - R, (j / 75) * 2 * R - R), k = (j * 75 + i) * 4, b = 1 - (Math.floor(h / 5) % 2) * 0.09; const mx = (i / 75) * 2 * R - R, mz = (j / 75) * 2 * R - R; const c = h < sim.sea ? [16, 44, 52] : w.towers.some(t => Math.abs(t.x - mx) < 2.7 && Math.abs(t.z - mz) < 2.7) ? [70, 66, 62] : w.mire(mx, mz) > 0.5 ? [34, 36, 26] : h < warn ? [190, 74, 54] : h < 3 ? land[0] : h < 16 ? land[1] : h < 34 ? land[2] : [190, 198, 188]; im.data.set([c[0] * b, c[1] * b, c[2] * b, 255], k); }
    baseC.putImageData(im, 0, 0);
  }
  const X = v => ((v + R) / (2 * R)) * S, dot = (o, c, r) => { mapC.fillStyle = c; mapC.fillRect(X(o.x) - r, X(o.z) - r, r * 2, r * 2); }, p = focus || sim.player;
  mapC.drawImage(base, 0, 0, S, S); for (const s of w.springs) if (s.y > sim.sea) dot(s, '#a9d0d8', 2.4); for (const c of w.crates) if (!c.open && c.kind === 'gift') dot(c, '#d0402f', 4); for (const g of sim.gifts) dot(g, '#d0402f', 4); for (const a of sim.actors) if (a.alive && sim.allied(a, p)) dot(a, '#e2e3de', 3.5);
  mapC.save(); mapC.translate(X(p.x), X(p.z)); mapC.rotate(-(mode === 'play' ? view.yaw : p.yaw)); mapC.fillStyle = '#ffffff'; mapC.beginPath(); mapC.moveTo(0, -8); mapC.lineTo(5.5, 6); mapC.lineTo(0, 3); mapC.lineTo(-5.5, 6); mapC.fill(); mapC.restore();
  mapC.strokeStyle = '#e2e3de'; mapC.lineWidth = 4; mapC.beginPath(); for (const [x, y] of [[30, 0], [120, 0], [150, 30], [150, 120], [120, 150], [30, 150], [0, 120], [0, 30]]) mapC.lineTo(x, y); mapC.closePath(); mapC.stroke(); // eight-sided frame
}

// ---- loop ----
const STEP = 1 / 60;
let hurl = false, boot = false;
function input() {
  const k = c => (keys.has(c) ? 1 : 0), i = { x: k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), z: k('KeyS') + k('ArrowDown') - k('KeyW') - k('ArrowUp'), run: keys.has('ShiftLeft') || keys.has('ShiftRight'), jump, dodge: roll, crouch, fire: mouse.fire && panel !== 'pack' && sim.world.yard !== 'hall', pressed: tap && panel !== 'pack' && sim.world.yard !== 'hall', block: mouse.block, yaw: view.yaw, aim: null };
  if (lie && (i.x || i.z || i.jump || i.fire)) lie = crouch = i.crouch = false; if (lie && sim.player.crouch && sim.player.still < 2 && sim.player.speed < 0.1 && sim.player.hurtT > 3) sim.player.still = 2; if (i.run && (i.x || i.z)) crouch = i.crouch = false; if (hurl) { i.toss = true; hurl = false; } if (boot) { i.kick = true; boot = false; } if (sim.player.drawing || i.toss) i.aim = view.aim(); return i;
}
// Flashes the crosshair: hit, blocked, counter ready or kill.
function mark(k) { const c = $('mark'); c.className = ''; void c.offsetWidth; c.className = k; }
// Footsteps of everyone nearby, louder and rustling when they run or push through growth. Crouching is almost silent.
const strides = new Map();
function listen(dt) {
  const me = focus || sim.player, y = view.camera.rotation.y;
  for (const o of [...sim.actors, ...sim.beasts]) {
    if (o === me || !o.alive || !(o.speed > 0.5) || sim.world.yard) continue; const x = o.x - me.x, z = o.z - me.z, d = Math.hypot(x, z); if (d > 26) continue;
    const n = (strides.get(o) || 0) + o.speed * dt; if (n < 2.4) { strides.set(o, n); continue; } strides.set(o, 0);
    const yaw = mode === 'play' ? view.yaw : y, v = Math.pow(1 - d / 26, 1.5) * (o.crouch ? 0.15 : o.speed > 5 ? 1.5 : 0.8), pan = (x * Math.cos(yaw) - z * Math.sin(yaw)) / Math.max(d, 3), g = sim.world.cover(o.x, o.z);
    near(g > 0.3 ? 'rustle' : 'step', v, pan); if (g > 0.3 && !o.crouch && Math.random() < 0.09) near('twig', v, pan);
  }
}
let asleep = false, lie = false;
const tideNear = () => { const t = sim.nextTide(); return t && sim.time > t[0] - 32 && sim.player.y < t[2] + 1.5; }, dayClock = () => { const h = (6 + (sim.sun() * 14) / 575) % 24; return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}`; };
function advance(dt) {
  const p = sim.player;
  if (mode === 'pause' || mode === 'menu' || mode === 'sheet') return;
  if (stop > 0) { stop -= dt; return; }
  if (mode === 'ride') { for (const e of view.ride.events.splice(0)) ({ thunder: () => sfx.thunder(0.7), klaxon: sfx.klaxon, gate: sfx.gate, engine: sfx.engine, idle: sfx.idle })[e](); rideHud(); if (view.ride.t >= RIDE) arrive(); return; }
  if (mode === 'sound') {
    const r = view.sound; for (const e of r.events.splice(0)) ({ step: () => sfx.step(0.7), tick: () => sfx.drum(2), seal: sfx.gate, flood: sfx.flood, lift: sfx.lift, hatch: sfx.klaxon })[e]();
    r.move = { x: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0), z: (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) }; if (keys.has('KeyE')) { if (r.reach(dt)) sfx.pick(); } else r.grab = 0; soundHud(); if (r.done) land(); return;
  }
  if (count > 0) { const was = Math.ceil(count); count = Math.max(0, count - dt); $('count').textContent = count > 1 ? Math.ceil(count - 1) : count > 0 ? 'Go' : ''; if (Math.ceil(count) !== was) { count > 1 ? sfx.drum(11 - count) : sfx.horn(); } if (count > 1) return; }
  // Lie low somewhere safe and the hours slip by; anything moving nearby wakes you.
  const calm = mode === 'play' && p.alive && p.still > 3 && !sim.world.yard && sim.squall <= 0 && p.bleed <= 0 && p.burn <= 0 && p.poison <= 0 && p.warmth > 12 && p.food > 8 && p.water > 8 && !tideNear() && ![...sim.actors, ...sim.beasts].some(o => o !== p && o.alive && !sim.allied(p, o) && Math.hypot(o.x - p.x, o.z - p.z) < 24);
  if (calm !== asleep) { asleep = calm; if (!calm && p.alive && p.crouch) { sfx.pick(); toast(lie && [...sim.actors, ...sim.beasts].some(o => o !== p && o.alive && !sim.allied(p, o) && Math.hypot(o.x - p.x, o.z - p.z) < 24) ? 'Something is close. You wake.' : 'You wake up.'); } } $('rest').className = calm ? 'on' : ''; if (calm) setHTML('rest', `<b>Resting</b>${dayClock()}<i><u style="transform:scaleX(${(1 - p.fatigue / 100).toFixed(2)})"></u></i><small>Energy ${Math.round(100 - p.fatigue)}. Press Z or move to get up.</small>`);
  acc += dt * (calm ? 6 : 1); while (acc >= STEP) { acc -= STEP; if (p.alive && keys.has('KeyE')) sim.reach(p, STEP); if (sim.world.yard === 'hall' && mode !== 'play') break; for (const o of [...sim.actors, ...sim.beasts]) o.was = [o.x, o.y, o.z]; sim.step(STEP, input()); jump = roll = tap = false; for (const e of sim.events) handle(e); sim.events.length = 0; }
  if (p.alive && p.ground && !p.swimming) { stepD += p.speed * dt; if (stepD > (p.speed > 6 ? 1.9 : 2.4)) { stepD = 0; sfx.step(p.crouch ? 0.3 : p.speed > 5 ? 1.3 : 0.8); } }
  if (mode === 'play' || mode === 'watch') listen(dt); ambience(1 - sim.living().length / sim.actors.length, sim.squall > 0, sim.isNight(), !sim.world.yard && sim.world.arena.cover > 0.5);
  if (endT > 0 && (endT -= dt) <= 0) { document.exitPointerLock?.(); if (mode === 'play') { setMode('end'); $('again').focus(); } }
  if (mode === 'watch') { if (!focus?.alive) focus = sim.living()[0] || null; if (!sim.over && (watchT += dt) > 4) { watchT = 0; p.favour += 2; } } else focus = null;
}
let hudT = 0;
// The game thinks 60 times a second, but screens draw at 60, 120 or anything else. Everyone is drawn part-way between
// their last two places, so movement is even at any rate; their true places are put back straight after.
function between(draw) {
  const k = Math.min(1, acc / STEP), all = mode === 'play' || mode === 'watch' ? [...sim.actors, ...sim.beasts].filter(o => o.was && Math.hypot(o.x - o.was[0], o.z - o.was[2]) < 1.5) : [], at = all.map(o => [o.x, o.y, o.z]);
  for (const o of all) { o.x = o.was[0] + (o.x - o.was[0]) * k; o.y = o.was[1] + (o.y - o.was[1]) * k; o.z = o.was[2] + (o.z - o.was[2]) * k; }
  try { draw(); } finally { all.forEach((o, i) => { [o.x, o.y, o.z] = at[i]; }); }
}
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  // Without pointer lock (some embedded pages refuse it), the screen edges keep turning the view.
  if (['play', 'ride', 'sound'].includes(mode) && !everLocked) { const e = mouse.x < 0.08 ? 1 : mouse.x > 0.92 ? -1 : 0; if (mouse.x) view.yaw += e * dt * 2.2 * sens; }
  advance(dt); const h = $('hurt'); if (+h.style.opacity > 0) h.style.opacity = Math.max(sim.player.alive && sim.player.hp < 25 ? 0.3 : 0, h.style.opacity - dt * 1.2); else if (sim.player.hp < 25 && sim.player.alive) h.style.opacity = 0.3;
  if (mode !== 'pause' || !view.t) between(() => view.frameUpdate(dt, mode === 'end' && sim.player.alive ? 'watch' : mode === 'end' ? 'watch' : mode === 'sheet' ? (sheetFrom === 'menu' ? 'menu' : 'play') : mode === 'play' && !sim.player.alive ? 'watch' : mode, focus));
  if (!['menu', 'sound', 'ride', 'sheet'].includes(mode) && (hudT -= dt) <= 0) { hudT = 0.06; hud(); }
}
newSim('hall'); setMode('menu'); record(); drawRank(); requestAnimationFrame(frame);
// Test hook: lets the automated check drive a match.
window.conquest = { hud, get sim() { return sim; }, get mode() { return mode; }, get ride() { return view.ride; }, get sound() { return view.sound; }, view, advance, land };
