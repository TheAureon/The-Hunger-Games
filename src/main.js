// Input, interface and the game loop.
import { Sim } from './sim.js';
import { View } from './render.js';
import { WEAPONS, ITEMS, RECIPES, GIFTS, CALLINGS, DIFFICULTY, TRAITS, PERKS, BEASTS, DISASTERS, STACK } from './data.js';
import { Yard, TRIAL } from './yard.js';
import * as P from './profile.js';
import { start as startAudio, mute, sfx, ambience } from './audio.js';

const $ = id => document.getElementById(id);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('conquest.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('conquest.' + k, JSON.stringify(v)); } catch { /* storage is optional */ } } };
const KEYS = [['W A S D', 'Move'], ['Shift', 'Sprint'], ['Space', 'Jump'], ['C', 'Crouch to hide; stay still to rest'], ['Left mouse', 'Attack, or hold to draw a bow'], ['Right mouse', 'Block'], ['1–6', 'Use a hotbar slot'], ['Wheel', 'Change weapon'], ['E', 'Gather, open, drink'], ['Q', 'Bandage'], ['F', 'Eat'], ['R', 'Drink from waterskin'], ['L', 'Lantern on or off'], ['T', 'Offer a pact'], ['Tab', 'Backpack and crafting'], ['B', 'Ask patrons for a gift'], ['V', 'First or third person'], ['P or Esc', 'Pause']];
document.querySelectorAll('.keys').forEach(d => (d.innerHTML = KEYS.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')));

let view;
try { view = new View($('view')); } catch { $('menu').querySelector('p').textContent = 'Conquest needs WebGL to draw the island, and this browser has it turned off.'; $('begin').disabled = true; throw new Error('WebGL unavailable'); }
let calling = store.get('calling', 'diver'), level = store.get('level', 'rough'), sens = store.get('sens', 1), quiet = store.get('mute', false);
if (!CALLINGS[calling]) calling = 'diver'; if (!DIFFICULTY[level]) level = 'rough';
let prof = P.clean(store.get('profile', null)), introT = 0, picked = null, watchT = 0;
const INTRO = 11, saveProf = () => store.set('profile', prof);
let sim, mode = 'menu', count = 0, acc = 0, last = 0, panel = null, focus = null, endT = 0, everLocked = false, stepD = 0, mapSea = -99;
const keys = new Set(), mouse = { fire: false, block: false, x: 0 }; let crouch = false, jump = false;
view.first = store.get('first', false);

function picks(id, data, get, set) {
  const box = $(id), draw = () => { box.innerHTML = Object.entries(data).map(([k, v]) => `<button type="button" id="${id}-${k}" aria-pressed="${k === get()}">${v.name}</button>`).join(''); $('perk').textContent = CALLINGS[calling].perk; };
  box.onclick = e => { const b = e.target.closest('button'); if (b) { set(b.id.split('-')[1]); draw(); $(b.id).focus(); } }; draw();
}
picks('callings', CALLINGS, () => calling, v => store.set('calling', (calling = v)));
picks('levels', DIFFICULTY, () => level, v => store.set('level', (level = v)));
function record() { const r = store.get('record', null); $('record').textContent = r ? `${r.wins} ${r.wins === 1 ? 'win' : 'wins'} in ${r.played} ${r.played === 1 ? 'match' : 'matches'}. Best finish: ${ord(r.best)}.` : ''; }
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function newSim(yard) {
  sim = yard ? new Yard({ calling, perks: prof.worn }) : new Sim({ seed: (Math.random() * 1e9) | 0, calling, difficulty: level, perks: prof.worn });
  view.load(sim); mapSea = -99; view.markAlways = prof.worn.includes('tidewise'); view.nightEyes = prof.worn.includes('nighteyes');
}
function drawRank() {
  const l = P.level(prof), n = P.points(prof); $('lvl').textContent = `Level ${l.l}`; $('xp').firstElementChild.style.transform = `scaleX(${l.left / l.need})`; $('xpn').textContent = `${l.left} of ${l.need} XP`;
  $('openperks').textContent = n ? `Perks: ${n} ${n === 1 ? 'point' : 'points'} to spend` : `Perks: ${prof.worn.length} of ${P.slots(prof)} equipped`;
  $('perkinfo').textContent = `${n} ${n === 1 ? 'point' : 'points'} to spend. ${prof.worn.length} of ${P.slots(prof)} ${P.slots(prof) === 1 ? 'slot' : 'slots'} in use. You get more slots at levels 3, 6 and 9.`;
  $('perklist').innerHTML = Object.entries(PERKS).map(([k, [name, text]]) => { const own = prof.owned.includes(k), on = prof.worn.includes(k); return `<button type="button" id="p-${k}" class="${on ? 'worn' : own ? 'own' : n ? '' : 'locked'}" aria-pressed="${on}"><b>${name}<span>${on ? 'Equipped' : own ? 'Equip' : n ? 'Unlock' : 'Locked'}</span></b><small>${text}</small></button>`; }).join('');
}
$('perklist').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.id.slice(2); if (prof.owned.includes(k) ? P.wear(prof, k) : P.unlock(prof, k)) { saveProf(); startAudio(); mute(quiet); sfx.sworn(); drawRank(); } else $('perkinfo').textContent = prof.owned.includes(k) ? 'Every slot is in use. Take a perk off first.' : 'You need a perk point. Level up, or pass the trial on the training islet.'; $(b.id).focus(); };
$('openperks').onclick = () => { $('menu').hidden = true; $('perks').hidden = false; drawRank(); };
$('perksback').onclick = () => { $('perks').hidden = true; $('menu').hidden = false; $('openperks').focus(); };
function setMode(m) { mode = m; document.body.className = ['menu', 'watch', 'intro', 'end'].includes(m) ? m : ''; $('bars').hidden = m !== 'intro'; $('perks').hidden = true; $('menu').hidden = m !== 'menu'; $('pause').hidden = m !== 'pause'; $('end').hidden = m !== 'end'; if (m !== 'play') { keys.clear(); mouse.fire = mouse.block = false; } }
function begin(yard = false) {
  startAudio(); mute(quiet); newSim(yard); $('feed').innerHTML = $('toast').innerHTML = $('count').textContent = ''; count = yard ? 0 : 4; focus = null; endT = 0; crouch = false; acc = 0; picked = null; panel = null; drawPanel();
  view.yaw = sim.player.yaw; view.pitch = -0.08; view.cd = undefined; lock();
  if (yard) { setMode('play'); toast('Take any weapon from the racks. Leave from the pause menu.'); hud(); } else { introT = 0; view.stageIntro(0); setMode('intro'); sfx.horn(); }
}
function land() { view.stageIntro(1); view.yaw = sim.player.yaw; view.pitch = -0.08; setMode('play'); hud(); }
function lock() { try { const p = $('view').requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* falls back to unlocked mouse look */ } }
const pause = () => { if (mode === 'play') { setMode('pause'); document.exitPointerLock?.(); $('resume').focus(); } };
const resume = () => { setMode('play'); lock(); setTimeout(() => { if (mode === 'play' && everLocked && !document.pointerLockElement) toast('Click the island to look around again.'); }, 500); };
$('begin').onclick = $('again').onclick = () => begin(); $('train').onclick = () => begin(true); $('resume').onclick = resume;
$('home').onclick = () => { setMode('menu'); if (sim.world.yard) newSim(); record(); drawRank(); }; $('watch').onclick = () => { setMode('watch'); };
$('quit').onclick = () => { setMode('menu'); if (sim.world.yard) newSim(); record(); drawRank(); };
$('sens').value = sens; $('sens').oninput = e => store.set('sens', (sens = +e.target.value)); $('mute').checked = quiet; $('mute').onchange = e => { store.set('mute', (quiet = e.target.checked)); mute(quiet); };

document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) everLocked = true; else if (mode === 'play' && everLocked && panel !== 'pack') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('blur', () => keys.clear());
addEventListener('mousemove', e => {
  mouse.x = e.clientX / innerWidth; if (mode !== 'play' || panel === 'pack' || (everLocked && !document.pointerLockElement)) return;
  const k = 0.0023 * sens * (sim.player.drawing ? 0.6 : 1); view.yaw -= Math.max(-250, Math.min(250, e.movementX)) * k; view.pitch = Math.max(-1.35, Math.min(1.3, view.pitch - Math.max(-250, Math.min(250, e.movementY)) * k));
});
$('view').addEventListener('mousedown', e => { if (mode !== 'play') return; if (panel === 'pack') return closePanel(); if (!document.pointerLockElement && everLocked) { lock(); return; } if (e.button === 0) mouse.fire = true; if (e.button === 2) mouse.block = true; });
addEventListener('mouseup', e => { if (e.button === 0) mouse.fire = false; if (e.button === 2) mouse.block = false; });
addEventListener('contextmenu', e => { if (mode !== 'menu') e.preventDefault(); });
addEventListener('wheel', e => { if (mode !== 'play') return; const p = sim.player, l = ['fists', ...p.hot.filter(h => WEAPONS[h] && h !== 'fists' && p.weapons.includes(h))], i = Math.max(0, l.indexOf(p.weapon)); if (!panel) arm(l[(i + Math.sign(e.deltaY) + l.length) % l.length]); }, { passive: true });
addEventListener('keydown', e => {
  if (mode === 'pause' && (e.code === 'KeyP') && !e.repeat) return resume();
  if (mode === 'intro' && (e.code === 'Space' || e.code === 'Escape')) { e.preventDefault(); return land(); }
  if (mode === 'watch') { if (e.code === 'Escape') return setMode('end'); if (e.code === 'KeyA' || e.code === 'ArrowLeft') return cycle(-1); if (e.code === 'KeyD' || e.code === 'ArrowRight') return cycle(1); const n = /^Digit(\d)$/.exec(e.code)?.[1]; if (n) meddle(n - 1); return; }
  if (mode !== 'play' || e.metaKey || e.ctrlKey || e.altKey) return;
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  keys.add(e.code); if (e.repeat) return;
  const p = sim.player, c = e.code; if (c === 'KeyP' || c === 'Escape') { if (panel && c === 'Escape') return closePanel(); return pause(); }
  if (c === 'KeyV') { store.set('first', (view.first = !view.first)); return; } if (!p.alive || count > 0) return;
  const d = /^Digit(\d)$/.exec(c)?.[1]; if (d) { if (panel === 'gifts') choose(+d - 1); else if (panel === 'pack' && picked && d <= 6) { sim.assign(p, picked, d - 1); drawPanel(); } else slot(d - 1); return; }
  const use = { KeyQ: ['bandage', 'No bandages. Craft one from fibre and herbs.'], KeyF: ['food', 'No food. Look for fruit bushes and crates.'], KeyR: ['skin', 'No waterskins. Find a spring.'], }[c];
  if (use) { if (!(p.inv[use[0]] > 0)) toast(use[1]); else sim.use(p, use[0]); }
  if (c === 'Space') jump = true; if (c === 'KeyC') crouch = !crouch; if (c === 'Tab') openPanel('pack'); if (c === 'KeyL') { p.lantern = !p.lantern; sfx.pick(); } if (c === 'KeyB') openPanel('gifts'); if (c === 'KeyT') pact();
});
addEventListener('keyup', e => keys.delete(e.code));
function arm(w) { const p = sim.player; if (!p.attack) { p.weapon = w; p.draw = 0; p.drawing = false; } }
const WANT = { bandage: 'You are not hurt.', food: 'You are full.', skin: 'You are not thirsty.', tonic: 'You do not need a tonic.' };
function slot(i) {
  const p = sim.player, id = p.hot[i]; if (!id) return; if (WEAPONS[id]) { if (p.weapons.includes(id)) arm(p.weapon === id ? 'fists' : id); return; }
  if (!(p.inv[id] > 0)) toast(`No ${ITEMS[id].toLowerCase()} left.`); else if (p.useCd <= 0 && !sim.use(p, id)) toast(WANT[id] || 'You cannot use that now.');
}
function cycle(n) { const l = sim.living(), i = l.indexOf(focus); focus = l[(i + n + l.length) % l.length]; $('watchbar')._h = ''; }
function meddle(i) { const d = DISASTERS[i]; if (d && focus && sim.meddle(d.id, d.cost, focus)) toast(d.id === 'squall' ? 'The sky darkens.' : `${d.name}: ${focus.name}.`); }
$('watchbar').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.c) cycle(+b.dataset.c); else if (b.dataset.m) meddle(+b.dataset.m); else setMode('end'); };
function pact() {
  const t = view.lookedAt(), p = sim.player; if (!t || t.beast || Math.hypot(t.x - p.x, t.z - p.z) > 16) return toast('Look at a rival within 16 metres to offer a pact.');
  const r = sim.offerPact(p, t); toast({ sworn: `${t.name} swears a pact with you.`, refused: `${t.name} refuses.`, already: `${t.name} is already sworn to you.`, full: 'You can hold only two pacts at once.', none: 'The time for pacts is over.' }[r]); r === 'sworn' ? sfx.sworn() : sfx.bad();
}
function openPanel(k) { if (panel === k) return closePanel(); const was = panel; panel = k; picked = null; mouse.fire = mouse.block = false; if (k === 'pack') document.exitPointerLock?.(); else if (was === 'pack') lock(); drawPanel(); }
function closePanel() { const was = panel; panel = null; drawPanel(); if (was === 'pack' && mode === 'play') lock(); }
function drawPanel() {
  const el = $('panel'), p = sim?.player; el.hidden = !panel; if (!panel) return;
  el.className = panel; const ids = [...p.weapons.filter(w => w !== 'fists' && w !== 'darts'), ...Object.keys(p.inv).filter(k => p.inv[k] > 0)], cap = sim.capacity(p); if (picked && !ids.includes(picked)) picked = null;
  const nameOf = id => WEAPONS[id] && id !== 'darts' ? WEAPONS[id].name : `${ITEMS[id]} ×${p.inv[id]}`;
  const html = panel === 'pack'
    ? `<div><h3>Backpack${cap < 99 ? `, ${sim.spaces(p)} of ${cap} spaces` : ''}</h3>${ids.map(id => `<div class="item ${picked === id ? 'sel' : ''}"><button type="button" data-pick="${id}" aria-pressed="${picked === id}">${nameOf(id)}</button>${STACK[id] && ['food', 'skin', 'bandage', 'tonic', 'snare'].includes(id) ? `<button type="button" data-use="${id}">Use</button>` : '<span></span>'}<button type="button" data-drop="${id}">Drop</button></div>`).join('') || '<p>Nothing yet. Open crates and gather from the forest.</p>'}<p>${picked ? `Press 1–6 to put ${WEAPONS[picked]?.name || ITEMS[picked]} in a hotbar slot.` : 'Select a weapon or supply to move it to the hotbar.'}</p></div><div><h3>Craft</h3>` + RECIPES.map((r, i) => `<button type="button" data-i="${i}" ${sim.has(p, r.need) && !(r.weapon && p.weapons.includes(r.weapon)) ? '' : 'disabled'}><span style="grid-column:1/3">${r.name}</span><small>${r.weapon && p.weapons.includes(r.weapon) ? 'Owned' : Object.entries(r.need).map(([k, n]) => `${ITEMS[k]} ${Math.min(p.inv[k] || 0, n)}/${n}`).join(', ')}</small></button>`).join('') + '</div>'
    : `<h3>Ask your patrons</h3>` + GIFTS.map((g, i) => `<button type="button" data-i="${i}" ${p.favour >= g.cost ? '' : 'disabled'}><kbd>${i + 1}</kbd><span>${g.name}</span><small>${g.cost} favour</small></button>`).join('');
  if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
}
$('panel').onclick = e => { const b = e.target.closest('button'), d = b?.dataset, p = sim.player; if (!b || b.disabled) return; if (d.pick) picked = WEAPONS[d.pick] || WANT[d.pick] || d.pick === 'snare' ? (picked === d.pick ? null : d.pick) : null; else if (d.drop) sim.drop(p, d.drop); else if (d.use) { if (!sim.use(p, d.use)) toast(WANT[d.use] || 'You cannot use that now.'); } else return choose(+d.i); drawPanel(); };
function choose(i) {
  const p = sim.player;
  if (panel === 'pack' && RECIPES[i]) { if (!sim.craft(p, RECIPES[i].id)) toast('You are missing materials for that.'); }
  else if (panel === 'gifts' && GIFTS[i]) { if (sim.buyGift(p, GIFTS[i].id)) { toast('A kite is on its way. It lands nearby, where anyone can reach it.'); closePanel(); } else toast('Not enough favour. Win fights and survive tides to earn more.'); }
  drawPanel();
}

function line(box, text, ms, max) { const p = document.createElement('p'); p.textContent = text; if ($(box).lastChild?.textContent === text) $(box).lastChild.remove(); $(box).append(p); while ($(box).children.length > max) $(box).firstChild.remove(); setTimeout(() => p.remove(), ms); }
const toast = t => line('toast', t, 3800, 3), feed = t => line('feed', t, 9000, 6);
const vol = o => Math.max(0, 1 - Math.hypot(o.x - view.camera.position.x, o.z - view.camera.position.z) / 45);
const cause = { hunger: 'starved', thirst: 'died of thirst', 'the sea': 'drowned', lightning: 'was struck by lightning', crawler: 'was killed by a tidecrawler', stalker: 'was run down by fenstalkers', bogback: 'was crushed by a bogback', 'blood loss': 'bled out', poison: 'died of poison', 'the cold': 'froze' };
function handle(e) {
  const me = sim.player, mine = e.a === me;
  switch (e.type) {
    case 'swing': sfx.swing(vol(e.a)); break; case 'shoot': sfx.shoot(vol(e.a)); break;
    case 'hit': { const v = vol(e.t), y = e.t.y + (e.t.beast ? 0.5 : 1.2); e.blocked ? sfx.block(v) : sfx.hit(v); if (v > 0) view.burst(e.t.x, y, e.t.z, e.blocked ? '#ffe7a0' : e.t.kind === 'dummy' ? '#cdb37a' : e.t.beast ? '#5f7f7a' : '#a3271b', e.blocked ? 4 : 7); if (e.t.beast) e.t.hurtT = 0; if (e.t === me) { view.shake = Math.min(1, e.n / 18); $('hurt').style.opacity = Math.min(1, 0.35 + e.n / 40); if (!e.blocked) sfx.hurt(); } break; }
    case 'loot': if (mine) { sfx.open(); const l = [...e.got.map(w => WEAPONS[w]?.name || 'Scale vest'), ...Object.entries(e.inv).map(([k, n]) => `${ITEMS[k]} ×${n}`)]; toast(l.length ? 'Found: ' + l.join(', ') : 'Empty.'); } break;
    case 'gather': if (mine) { const k = Object.keys(e.got)[0]; k === 'wood' || k === 'stone' ? sfx.chop() : sfx.pick(); toast(`${ITEMS[k]} +${e.got[k]}`); } break;
    case 'spent': view.spent(e.node); break; case 'eat': if (mine) sfx.eat(); break; case 'drink': if (mine) sfx.drink(); break; case 'arrow': if (mine) sfx.pick(); break;
    case 'use': if (mine) ({ food: sfx.eat, skin: sfx.drink })[e.what]?.() ?? sfx.pick(); break; case 'craft': if (mine) { sfx.craft(); toast(`Made: ${e.r.name}`); } break;
    case 'death': sfx.bell(); feed(e.by && !e.by.beast ? `${e.by === me ? 'You' : e.by.name} brought ${e.t === me ? 'you' : e.t.name} down` : `${e.t.name} ${cause[e.kind] || 'died'}`); if (e.t === me) finish(e); break;
    case 'beastDown': if (e.by === me) toast(`${e.t.name} killed. You take its meat.`); break;
    case 'full': if (mine) { sfx.bad(); toast('Your pack is full. Drop something first.'); } break;
    case 'secondWind': if (e.t === me) { sfx.win(); toast('Second wind! You are still standing.'); } break;
    case 'stalkers': sfx.howl(); toast('Fenstalkers are loose. They hunt in threes.'); break;
    case 'trialStart': sfx.bell(); toast(`Break ${TRIAL.need} lit fish in ${TRIAL.time} seconds.`); break; case 'fish': sfx.open(); break;
    case 'trialEnd': { const first = e.won && !prof.trial; e.won ? sfx.win() : sfx.lose(); if (first) { prof.trial = true; prof.bonus++; saveProf(); } else if (e.won) { prof.xp += 10; saveProf(); } toast(e.won ? (first ? 'Trial passed. You earned a perk point.' : 'Trial passed. +10 XP.') : `Out of time with ${e.hits} of ${TRIAL.need}. Ring the bell to try again.`); break; }
    case 'partner': sfx.horn(); toast('Your sparring partner steps up.'); break; case 'partnerDown': sfx.bell(); toast('You win the bout.'); break; case 'yardDown': sfx.bell(); toast('You were beaten. Nobody dies here, so dust yourself off.'); break;
    case 'tideWarn': sfx.horn(); toast(e.last ? 'The last tide is coming. It will cover everything.' : 'The tide rises in 30 seconds. Get above the red line.'); break;
    case 'tideRise': sfx.horn(); toast('The sea is climbing.'); break;
    case 'squall': toast('A squall blows in. Lightning marks the ground before it hits.'); break; case 'strike': sfx.thunder(0.35 + vol(e.s) * 0.65); view.flash = 1; view.burst(e.s.x, e.s.y + 0.4, e.s.z, '#fff27a', 14, 6); break;
    case 'betrayal': sfx.bad(); toast(e.by === me ? `You broke your pact with ${e.victim.name}. Your patrons are displeased.` : `${e.by.name} has betrayed you!`); break;
    case 'pactsOver': toast('Too few remain. Every pact is over.'); break; case 'snared': if (e.t === me) toast('You stepped in a snare!'); else if (e.by === me) toast(`Your snare caught ${e.t.name}.`); break;
    case 'giftLanded': sfx.open(); toast('Your gift has landed.'); break; case 'over': if (e.winner === me) finish(e); else if (mode === 'watch' || mode === 'end') { feed(`${e.winner.name} takes the throne`); $('watch').hidden = true; if (mode === 'watch') { $('how').textContent = `${e.winner.name} took the throne.`; setMode('end'); } } break;
  }
}
function finish(e) {
  const p = sim.player, won = e.type === 'over'; endT = won ? 1.6 : 2.4; won ? sfx.win() : sfx.lose(); closePanel();
  $('verdict').textContent = won ? 'The throne is yours' : `You finished ${ord(p.place)}`;
  $('how').textContent = won ? 'Fifteen rivals fell and the sea took the rest. You rule what is left.' : e.by && !e.by.beast ? `${e.by.name} brought you down.` : `You ${(cause[e.kind] || 'died').replace('was', 'were')}.`;
  $('tally').innerHTML = [['Survived', clock(sim.time)], ['Kills', p.kills], ['Crates', p.crates], ['Favour', Math.round(p.favour)]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join(''); $('watch').hidden = won || sim.over;
  const r = store.get('record', { wins: 0, played: 0, best: 16 }); store.set('record', { wins: r.wins + won, played: r.played + 1, best: Math.min(r.best, p.place) });
  const xp = P.earned(p, sim.time, won), was = P.level(prof).l; prof.xp += xp; saveProf(); const now = P.level(prof).l; $('gain').textContent = `+${xp} XP${now > was ? `. You reached level ${now} and earned a perk point.` : ''}`;
}

// ---- HUD ----
const setHTML = (id, h) => { const e = $(id); if (e._h !== h) { e._h = h; e.innerHTML = h; } };
const EFFECTS = p => [
  p.bleed > 0 && ['Bleeding', '#ff4f3a'], p.poison > 0 && ['Poisoned', '#b06bd8'], p.warmth < 8 ? ['Freezing', '#9fd8ff'] : p.warmth < 35 && ['Cold', '#6fb4e8'], p.wet > 40 && ['Soaked', '#4f9bd0'],
  p.resting ? ['Resting', '#5fe6d0'] : p.fatigue > 55 && ['Exhausted', '#b8b8a8'], p.food < 15 && ['Starving', '#d99a3a'], p.water < 15 && ['Parched', '#d9c23a'], p.crouch && sim.world.cover(p.x, p.z) > 0.55 && ['Hidden', '#6fae5a'], p.healLeft > 0 && ['Mending', '#7fe08a'],
].filter(Boolean);
function hud() {
  const p = sim.player, t = sim.nextTide(), left = sim.living().length, yard = sim.world.yard, tr = sim.trial; setHTML('left', yard ? (tr ? `${tr.hits} of ${TRIAL.need}` : 'Training islet') : `${left} left`);
  const wait = t ? t[0] - sim.time : 0; $('tide').textContent = yard ? (tr ? `${Math.ceil(tr.until - sim.time)} seconds` : prof.trial ? 'Trial passed' : 'Pass the trial for a perk point') : (!t ? 'The island is gone' : wait > 0 ? `Tide in ${clock(Math.ceil(wait))}` : 'Tide rising') + `, ${Math.round(sim.air(focus || p))} °C`; $('tide').className = !yard && t && wait < 30 ? 'soon' : '';
  if (mode === 'watch') { setHTML('watchbar', focus ? `<h3>${focus.name}, ${Math.ceil(focus.hp)} health</h3><div><button type="button" data-c="-1">Previous</button>${DISASTERS.map((d, i) => `<button type="button" data-m="${i}" ${p.favour < d.cost ? 'disabled' : ''}>${d.name} (${d.cost})</button>`).join('')}<button type="button" data-c="1">Next</button></div><p>${Math.floor(p.favour)} favour to spend, and you earn more by watching. <button type="button">Back to results</button></p>` : ''); drawMap(); return; }
  setHTML('needs', [['hp', p.hp, '#ff5a45'], ['', p.stam, '#dfe6dc'], ['', p.food, '#e09a3e'], ['', p.water, '#4aa8e0']].map(([k, v, c], i) => `<div class="${k}${v < 25 && i !== 1 ? ' low' : ''}"><i style="--c:${c};transform:scaleX(${(v / 100).toFixed(2)})"></i>${i === 1 && p.fatigue > 40 ? `<u style="width:${(100 - sim.maxStam(p)).toFixed(0)}%"></u>` : ''}</div>`).join(''));
  setHTML('fx', EFFECTS(p).map(([n, c]) => `<span style="--c:${c}">${n}</span>`).join('') + (p.armour > 0 ? `<span style="--c:#9fb0b0">Vest ${Math.ceil(p.armour)}</span>` : ''));
  setHTML('belt', p.hot.map((h, i) => { const w = h && WEAPONS[h], n = !h ? '' : w ? (w.ammo ? p.inv[w.ammo] || 0 : '') : p.inv[h] || 0, has = w ? p.weapons.includes(h) : n > 0; return `<span class="${h && h === p.weapon ? 'on' : has ? '' : 'none'}"><em>${i + 1}</em>${n === '' ? '' : `<b>${n}</b>`}${h ? (w ? w.name : ITEMS[h]) : ''}</span>`; }).join(''));
  setHTML('keys2', `<kbd>Tab</kbd> Backpack<br><kbd>L</kbd> Lantern ${p.lantern ? 'on' : 'off'}`);
  setHTML('favour', `<b>${Math.round(p.favour)}</b> favour`);
  const i = sim.interactable(p); setHTML('prompt', i && p.alive && !count && panel !== 'pack' ? `<kbd>E</kbd> ${i.act}` : '');
  const f = p.alive ? view.lookedAt() : null, ally = f && !f.beast && sim.allied(p, f), near = f && Math.hypot(f.x - p.x, f.z - p.z) < 16;
  setHTML('target', !f ? '' : f.beast ? f.name : f.spar ? 'Sparring partner' : `<b>${f.name}</b>, ${TRAITS[f.trait].name.toLowerCase()}, ${f.hp > 75 ? 'healthy' : f.hp > 40 ? 'wounded' : 'badly hurt'}${ally ? ', sworn to you' : near && !sim.pactsOver ? '<br><kbd>T</kbd> Offer a pact' : ''}`);
  const x = $('cross'); x.className = (p.drawing ? 'draw ' : '') + (f && !ally ? 'foe' : ''); x.style.setProperty('--d', `${34 - p.draw * 24}px`);
  if (panel) drawPanel(); if (yard) $('map').style.visibility = 'hidden'; else drawMap();
}
const mapC = $('map').getContext('2d'), base = document.createElement('canvas'); base.width = base.height = 75; const baseC = base.getContext('2d');
function drawMap() {
  $('map').style.visibility = '';
  const w = sim.world, R = 200, S = 150, t = sim.nextTide(), warn = t && sim.time > t[0] - 30 ? t[2] : -9;
  if (Math.abs(sim.sea - mapSea) > 0.25 || warn !== drawMap.w) {
    mapSea = sim.sea; drawMap.w = warn; const im = baseC.createImageData(75, 75);
    for (let j = 0; j < 75; j++) for (let i = 0; i < 75; i++) { const h = w.height((i / 75) * 2 * R - R, (j / 75) * 2 * R - R), k = (j * 75 + i) * 4, b = 1 - (Math.floor(h / 5) % 2) * 0.09; const c = h < sim.sea ? [16, 44, 52] : h < warn ? [190, 74, 54] : h < 3 ? [150, 148, 128] : h < 16 ? [74, 100, 62] : h < 34 ? [60, 78, 66] : [190, 198, 188]; im.data.set([c[0] * b, c[1] * b, c[2] * b, 255], k); }
    baseC.putImageData(im, 0, 0);
  }
  const X = v => ((v + R) / (2 * R)) * S, dot = (o, c, r) => { mapC.fillStyle = c; mapC.beginPath(); mapC.arc(X(o.x), X(o.z), r, 0, 7); mapC.fill(); }, p = focus || sim.player;
  mapC.drawImage(base, 0, 0, S, S); for (const s of w.springs) if (s.y > sim.sea) dot(s, '#7ff0f5', 2.6); for (const c of w.crates) if (!c.open && c.kind === 'gift') dot(c, '#ff3d2a', 4); for (const g of sim.gifts) dot(g, '#ff3d2a', 4); for (const a of sim.actors) if (a.alive && sim.allied(a, p)) dot(a, '#5fe6d0', 4);
  mapC.save(); mapC.translate(X(p.x), X(p.z)); mapC.rotate(-(mode === 'play' ? view.yaw : p.yaw)); mapC.fillStyle = '#ffffff'; mapC.beginPath(); mapC.moveTo(0, -8); mapC.lineTo(5.5, 6); mapC.lineTo(0, 3); mapC.lineTo(-5.5, 6); mapC.fill(); mapC.restore();
}

// ---- loop ----
const STEP = 1 / 60;
function input() {
  const k = c => (keys.has(c) ? 1 : 0), i = { x: k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), z: k('KeyS') + k('ArrowDown') - k('KeyW') - k('ArrowUp'), run: keys.has('ShiftLeft') || keys.has('ShiftRight'), jump, crouch, fire: mouse.fire && panel !== 'pack', block: mouse.block, yaw: view.yaw, aim: null };
  if (i.run && (i.x || i.z)) crouch = i.crouch = false; if (sim.player.drawing) i.aim = view.aim(); return i;
}
function advance(dt) {
  const p = sim.player;
  if (mode === 'pause' || mode === 'menu') return;
  if (mode === 'intro') { introT += dt; view.stageIntro(Math.min(1, introT / INTRO)); $('caption').textContent = introT < 4 ? 'Sixteen boats. Seven tides. One throne.' : introT < 7.2 ? `You are the ${CALLINGS[calling].name.toLowerCase()}.` : 'Climb, or drown.'; if (introT >= INTRO) land(); return; }
  if (count > 0) { const was = Math.ceil(count); count = Math.max(0, count - dt); $('count').textContent = count > 1 ? Math.ceil(count - 1) : count > 0 ? 'Go' : ''; if (Math.ceil(count) !== was) sfx.craft(); if (count > 1) return; }
  acc += dt; while (acc >= STEP) { acc -= STEP; if (p.alive && keys.has('KeyE')) sim.interact(p); sim.step(STEP, input()); jump = false; for (const e of sim.events) handle(e); sim.events.length = 0; }
  if (p.alive && p.ground && !p.swimming) { stepD += p.speed * dt; if (stepD > 2.1) { stepD = 0; sfx.step(p.crouch ? 0.3 : p.speed > 5 ? 1.3 : 0.8); } }
  ambience(1 - sim.living().length / 16, sim.squall > 0);
  if (endT > 0 && (endT -= dt) <= 0) { document.exitPointerLock?.(); if (mode === 'play') { setMode('end'); $('again').focus(); } }
  if (mode === 'watch') { if (!focus?.alive) focus = sim.living()[0] || null; if (!sim.over && (watchT += dt) > 4) { watchT = 0; p.favour += 2; } } else focus = null;
}
let hudT = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  // Without pointer lock (some embedded pages refuse it), the screen edges keep turning the view.
  if (mode === 'play' && !everLocked) { const e = mouse.x < 0.08 ? 1 : mouse.x > 0.92 ? -1 : 0; if (mouse.x) view.yaw += e * dt * 2.2 * sens; }
  advance(dt); const h = $('hurt'); if (+h.style.opacity > 0) h.style.opacity = Math.max(sim.player.alive && sim.player.hp < 25 ? 0.3 : 0, h.style.opacity - dt * 1.2); else if (sim.player.hp < 25 && sim.player.alive) h.style.opacity = 0.3;
  if (mode !== 'pause') view.frameUpdate(dt, mode === 'end' && sim.player.alive ? 'watch' : mode === 'end' ? 'watch' : mode === 'play' && !sim.player.alive ? 'watch' : mode, focus);
  if (mode !== 'menu' && mode !== 'intro' && (hudT -= dt) <= 0) { hudT = 0.06; hud(); }
}
newSim(); setMode('menu'); record(); drawRank(); requestAnimationFrame(frame);
// Test hook: lets the automated check drive a match.
window.conquest = { get sim() { return sim; }, get mode() { return mode; }, view, advance, land };
