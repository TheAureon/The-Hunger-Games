// Input, interface and the game loop.
import { Sim } from './sim.js';
import { View } from './render.js';
import { WEAPONS, ITEMS, RECIPES, GIFTS, CALLINGS, DIFFICULTY, TRAITS } from './data.js';
import { start as startAudio, mute, sfx, ambience } from './audio.js';

const $ = id => document.getElementById(id);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('conquest.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('conquest.' + k, JSON.stringify(v)); } catch { /* storage is optional */ } } };
const KEYS = [['W A S D', 'Move'], ['Shift', 'Sprint'], ['Space', 'Jump'], ['C', 'Crouch, harder to spot'], ['Left mouse', 'Attack, or hold to draw a bow'], ['Right mouse', 'Block'], ['1–6 or wheel', 'Change weapon'], ['E', 'Gather, open, drink'], ['Q', 'Bandage'], ['F', 'Eat'], ['R', 'Drink from waterskin'], ['G', 'Set a snare'], ['T', 'Offer a pact'], ['Tab', 'Craft'], ['B', 'Ask patrons for a gift'], ['V', 'First or third person'], ['P or Esc', 'Pause']];
document.querySelectorAll('.keys').forEach(d => (d.innerHTML = KEYS.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')));

let view;
try { view = new View($('view')); } catch { $('menu').querySelector('p').textContent = 'Conquest needs WebGL to draw the island, and this browser has it turned off.'; $('begin').disabled = true; throw new Error('WebGL unavailable'); }
let calling = store.get('calling', 'diver'), level = store.get('level', 'rough'), sens = store.get('sens', 1), quiet = store.get('mute', false);
if (!CALLINGS[calling]) calling = 'diver'; if (!DIFFICULTY[level]) level = 'rough';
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

function newSim() { sim = new Sim({ seed: (Math.random() * 1e9) | 0, calling, difficulty: level }); view.load(sim); mapSea = -99; }
function setMode(m) { mode = m; document.body.className = m === 'menu' ? 'menu' : m === 'watch' ? 'watch' : ''; $('menu').hidden = m !== 'menu'; $('pause').hidden = m !== 'pause'; $('end').hidden = m !== 'end'; if (m !== 'play') { keys.clear(); mouse.fire = mouse.block = false; } }
function begin() {
  startAudio(); mute(quiet); newSim(); $('feed').innerHTML = $('toast').innerHTML = ''; count = 4; focus = null; endT = 0; crouch = false; closePanel();
  view.yaw = sim.player.yaw; view.pitch = -0.08; view.cd = undefined; setMode('play'); lock(); hud();
}
function lock() { try { const p = $('view').requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* falls back to unlocked mouse look */ } }
const pause = () => { if (mode === 'play') { setMode('pause'); document.exitPointerLock?.(); $('resume').focus(); } };
const resume = () => { setMode('play'); lock(); setTimeout(() => { if (mode === 'play' && everLocked && !document.pointerLockElement) toast('Click the island to look around again.'); }, 500); };
$('begin').onclick = $('again').onclick = begin; $('resume').onclick = resume;
$('home').onclick = () => { setMode('menu'); record(); }; $('watch').onclick = () => { setMode('watch'); toast('Press Esc to go back to your results.'); };
$('quit').onclick = () => { setMode('menu'); record(); };
$('sens').value = sens; $('sens').oninput = e => store.set('sens', (sens = +e.target.value)); $('mute').checked = quiet; $('mute').onchange = e => { store.set('mute', (quiet = e.target.checked)); mute(quiet); };

document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) everLocked = true; else if (mode === 'play' && everLocked) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('blur', () => keys.clear());
addEventListener('mousemove', e => {
  mouse.x = e.clientX / innerWidth; if (mode !== 'play' || (everLocked && !document.pointerLockElement)) return;
  const k = 0.0023 * sens * (sim.player.drawing ? 0.6 : 1); view.yaw -= Math.max(-250, Math.min(250, e.movementX)) * k; view.pitch = Math.max(-1.35, Math.min(1.3, view.pitch - Math.max(-250, Math.min(250, e.movementY)) * k));
});
$('view').addEventListener('mousedown', e => { if (mode !== 'play') return; if (!document.pointerLockElement && everLocked) { lock(); return; } if (e.button === 0) mouse.fire = true; if (e.button === 2) mouse.block = true; });
addEventListener('mouseup', e => { if (e.button === 0) mouse.fire = false; if (e.button === 2) mouse.block = false; });
addEventListener('contextmenu', e => { if (mode !== 'menu') e.preventDefault(); });
addEventListener('wheel', e => { if (mode !== 'play') return; const p = sim.player, i = p.weapons.indexOf(p.weapon); arm(p.weapons[(i + Math.sign(e.deltaY) + p.weapons.length) % p.weapons.length]); }, { passive: true });
addEventListener('keydown', e => {
  if (mode === 'pause' && (e.code === 'KeyP') && !e.repeat) return resume();
  if (mode === 'watch' && e.code === 'Escape') return setMode('end');
  if (mode !== 'play' || e.metaKey || e.ctrlKey || e.altKey) return;
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  keys.add(e.code); if (e.repeat) return;
  const p = sim.player, c = e.code; if (c === 'KeyP' || c === 'Escape') { if (panel && c === 'Escape') return closePanel(); return pause(); }
  if (c === 'KeyV') { store.set('first', (view.first = !view.first)); return; } if (!p.alive || count > 0) return;
  const d = /^Digit(\d)$/.exec(c)?.[1]; if (d) { if (panel) choose(+d - 1); else if (p.weapons[d - 1]) arm(p.weapons[d - 1]); return; }
  const use = { KeyQ: ['bandage', 'No bandages. Craft one from fibre and herbs.'], KeyF: ['food', 'No food. Look for fruit bushes and crates.'], KeyR: ['skin', 'No waterskins. Find a spring.'], KeyG: ['snare', 'No snares. Craft one from wood and fibre.'] }[c];
  if (use) { if (!(p.inv[use[0]] > 0)) toast(use[1]); else sim.use(p, use[0]); }
  if (c === 'Space') jump = true; if (c === 'KeyC') crouch = !crouch; if (c === 'Tab') openPanel('craft'); if (c === 'KeyB') openPanel('gifts'); if (c === 'KeyT') pact();
});
addEventListener('keyup', e => keys.delete(e.code));
function arm(w) { const p = sim.player; if (!p.attack) { p.weapon = w; p.draw = 0; p.drawing = false; } }
function pact() {
  const t = view.lookedAt(), p = sim.player; if (!t || t.beast || Math.hypot(t.x - p.x, t.z - p.z) > 16) return toast('Look at a rival within 16 metres to offer a pact.');
  const r = sim.offerPact(p, t); toast({ sworn: `${t.name} swears a pact with you.`, refused: `${t.name} refuses.`, already: `${t.name} is already sworn to you.`, full: 'You can hold only two pacts at once.', none: 'The time for pacts is over.' }[r]); r === 'sworn' ? sfx.sworn() : sfx.bad();
}
function openPanel(k) { panel = panel === k ? null : k; drawPanel(); }
function closePanel() { panel = null; drawPanel(); }
function drawPanel() {
  const el = $('panel'), p = sim?.player; el.hidden = !panel; if (!panel) return;
  const html = panel === 'craft'
    ? '<h3>Craft</h3>' + RECIPES.map((r, i) => `<button type="button" data-i="${i}" ${sim.has(p, r.need) && !(r.weapon && p.weapons.includes(r.weapon)) ? '' : 'disabled'}><kbd>${i + 1}</kbd><span>${r.name}</span><small>${r.weapon && p.weapons.includes(r.weapon) ? 'Owned' : Object.entries(r.need).map(([k, n]) => `${ITEMS[k]} ${Math.min(p.inv[k] || 0, n)}/${n}`).join(', ')}</small></button>`).join('')
    : `<h3>Ask your patrons</h3>` + GIFTS.map((g, i) => `<button type="button" data-i="${i}" ${p.favour >= g.cost ? '' : 'disabled'}><kbd>${i + 1}</kbd><span>${g.name}</span><small>${g.cost} favour</small></button>`).join('');
  if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
}
$('panel').onmousedown = e => { const b = e.target.closest('button'); if (b && !b.disabled) choose(+b.dataset.i); };
function choose(i) {
  const p = sim.player;
  if (panel === 'craft' && RECIPES[i]) { if (!sim.craft(p, RECIPES[i].id)) toast('You are missing materials for that.'); }
  else if (panel === 'gifts' && GIFTS[i]) { if (sim.buyGift(p, GIFTS[i].id)) { toast('A kite is on its way. It lands nearby, where anyone can reach it.'); closePanel(); } else toast('Not enough favour. Win fights and survive tides to earn more.'); }
  drawPanel();
}

function line(box, text, ms, max) { const p = document.createElement('p'); p.textContent = text; if ($(box).lastChild?.textContent === text) $(box).lastChild.remove(); $(box).append(p); while ($(box).children.length > max) $(box).firstChild.remove(); setTimeout(() => p.remove(), ms); }
const toast = t => line('toast', t, 3800, 3), feed = t => line('feed', t, 9000, 6);
const vol = o => Math.max(0, 1 - Math.hypot(o.x - view.camera.position.x, o.z - view.camera.position.z) / 45);
const cause = { hunger: 'starved', thirst: 'died of thirst', 'the sea': 'drowned', lightning: 'was struck by lightning', tidecrawler: 'was killed by a tidecrawler' };
function handle(e) {
  const me = sim.player, mine = e.a === me;
  switch (e.type) {
    case 'swing': sfx.swing(vol(e.a)); break; case 'shoot': sfx.shoot(vol(e.a)); break;
    case 'hit': { const v = vol(e.t), y = e.t.y + (e.t.beast ? 0.5 : 1.2); e.blocked ? sfx.block(v) : sfx.hit(v); if (v > 0) view.burst(e.t.x, y, e.t.z, e.blocked ? '#ffe7a0' : e.t.beast ? '#e8b08a' : '#c4311f', e.blocked ? 4 : 7); if (e.t === me) { view.shake = Math.min(1, e.n / 18); $('hurt').style.opacity = Math.min(1, 0.35 + e.n / 40); if (!e.blocked) sfx.hurt(); } break; }
    case 'loot': if (mine) { sfx.open(); const l = [...e.got.map(w => WEAPONS[w]?.name || 'Scale vest'), ...Object.entries(e.inv).map(([k, n]) => `${ITEMS[k]} ×${n}`)]; toast(l.length ? 'Found: ' + l.join(', ') : 'Empty.'); } break;
    case 'gather': if (mine) { const k = Object.keys(e.got)[0]; k === 'wood' || k === 'stone' ? sfx.chop() : sfx.pick(); toast(`${ITEMS[k]} +${e.got[k]}`); } break;
    case 'spent': view.spent(e.node); break; case 'eat': if (mine) sfx.eat(); break; case 'drink': if (mine) sfx.drink(); break; case 'arrow': if (mine) sfx.pick(); break;
    case 'use': if (mine) ({ food: sfx.eat, skin: sfx.drink })[e.what]?.() ?? sfx.pick(); break; case 'craft': if (mine) { sfx.craft(); toast(`Made: ${e.r.name}`); } break;
    case 'death': sfx.bell(); feed(e.by && !e.by.beast ? `${e.by === me ? 'You' : e.by.name} brought down ${e.t === me ? 'you' : e.t.name}` : `${e.t.name} ${cause[e.kind] || 'died'}`); if (e.t === me) finish(e); break;
    case 'beastDown': if (e.by === me) toast('Tidecrawler killed. You take its meat.'); break;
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
}

// ---- HUD ----
const setHTML = (id, h) => { const e = $(id); if (e._h !== h) { e._h = h; e.innerHTML = h; } };
function hud() {
  const p = sim.player, t = sim.nextTide(), left = sim.living().length; setHTML('left', `${left} left`);
  const wait = t ? t[0] - sim.time : 0; $('tide').textContent = !t ? 'The island is gone' : wait > 0 ? `Tide in ${clock(Math.ceil(wait))}` : 'Tide rising'; $('tide').className = t && wait < 30 ? 'soon' : '';
  setHTML('needs', [['Health', p.hp, '#d8452f'], ['Stamina', p.stam, '#c78a1e'], ['Food', p.food, '#5f8f3f'], ['Water', p.water, '#23848f']].map(([n, v, c]) => `<div class="${v < 25 && n !== 'Stamina' ? 'low' : ''}"><i style="--c:${c};transform:scaleX(${(v / 100).toFixed(2)})"></i><span>${n}</span></div>`).join('') + (p.armour > 0 ? `<div><i style="--c:#6f8585;transform:scaleX(${(Math.min(80, p.armour) / 80).toFixed(2)})"></i><span>Vest</span></div>` : ''));
  setHTML('arms', p.weapons.map((w, i) => `<span class="${w === p.weapon ? 'on' : ''}">${i + 1} ${WEAPONS[w].name}${w === 'bow' ? ` (${p.inv.arrows || 0})` : ''}</span>`).join(''));
  setHTML('bag', [['Q', 'bandage', 'Bandage'], ['F', 'food', 'Food'], ['R', 'skin', 'Waterskin'], ['G', 'snare', 'Snare']].map(([k, i, n]) => `<span class="${p.inv[i] ? '' : 'none'}"><kbd>${k}</kbd> ${n} ${p.inv[i] || 0}</span>`).join(''));
  setHTML('favour', `<b>${Math.round(p.favour)}</b> favour`);
  const i = sim.interactable(p); setHTML('prompt', i && p.alive && !count ? `<kbd>E</kbd> ${i.act}` : '');
  const f = p.alive ? view.lookedAt() : null, ally = f && !f.beast && sim.allied(p, f), near = f && Math.hypot(f.x - p.x, f.z - p.z) < 16;
  setHTML('target', !f ? '' : f.beast ? 'Tidecrawler' : `<b>${f.name}</b>, ${TRAITS[f.trait].name.toLowerCase()}, ${f.hp > 75 ? 'healthy' : f.hp > 40 ? 'wounded' : 'badly hurt'}${ally ? ', sworn to you' : near && !sim.pactsOver ? '<br><kbd>T</kbd> Offer a pact' : ''}`);
  const x = $('cross'); x.className = (p.drawing ? 'draw ' : '') + (f && !ally ? 'foe' : ''); x.style.setProperty('--d', `${34 - p.draw * 24}px`);
  if (panel) drawPanel(); drawMap();
}
const mapC = $('map').getContext('2d'), base = document.createElement('canvas'); base.width = base.height = 75; const baseC = base.getContext('2d');
function drawMap() {
  const w = sim.world, R = 200, S = 150, t = sim.nextTide(), warn = t && sim.time > t[0] - 30 ? t[2] : -9;
  if (Math.abs(sim.sea - mapSea) > 0.25 || warn !== drawMap.w) {
    mapSea = sim.sea; drawMap.w = warn; const im = baseC.createImageData(75, 75);
    for (let j = 0; j < 75; j++) for (let i = 0; i < 75; i++) { const h = w.height((i / 75) * 2 * R - R, (j / 75) * 2 * R - R), k = (j * 75 + i) * 4, b = 1 - (Math.floor(h / 5) % 2) * 0.09; const c = h < sim.sea ? [22, 92, 104] : h < warn ? [214, 92, 66] : h < 3 ? [236, 211, 160] : h < 16 ? [205, 160, 74] : h < 34 ? [178, 104, 72] : [240, 230, 208]; im.data.set([c[0] * b, c[1] * b, c[2] * b, 255], k); }
    baseC.putImageData(im, 0, 0);
  }
  const X = v => ((v + R) / (2 * R)) * S, dot = (o, c, r) => { mapC.fillStyle = c; mapC.beginPath(); mapC.arc(X(o.x), X(o.z), r, 0, 7); mapC.fill(); }, p = focus || sim.player;
  mapC.drawImage(base, 0, 0, S, S); for (const s of w.springs) if (s.y > sim.sea) dot(s, '#7ff0f5', 2.6); for (const c of w.crates) if (!c.open && c.kind === 'gift') dot(c, '#ff3d2a', 4); for (const g of sim.gifts) dot(g, '#ff3d2a', 4); for (const a of sim.actors) if (a.alive && sim.allied(a, p)) dot(a, '#0b6b5c', 4);
  mapC.save(); mapC.translate(X(p.x), X(p.z)); mapC.rotate(-(mode === 'play' ? view.yaw : p.yaw)); mapC.fillStyle = '#062730'; mapC.beginPath(); mapC.moveTo(0, -8); mapC.lineTo(5.5, 6); mapC.lineTo(0, 3); mapC.lineTo(-5.5, 6); mapC.fill(); mapC.restore();
}

// ---- loop ----
const STEP = 1 / 60;
function input() {
  const k = c => (keys.has(c) ? 1 : 0), i = { x: k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), z: k('KeyS') + k('ArrowDown') - k('KeyW') - k('ArrowUp'), run: keys.has('ShiftLeft') || keys.has('ShiftRight'), jump, crouch, fire: mouse.fire, block: mouse.block, yaw: view.yaw, aim: null };
  if (i.run && (i.x || i.z)) crouch = i.crouch = false; if (sim.player.drawing) i.aim = view.aim(); return i;
}
function advance(dt) {
  const p = sim.player;
  if (mode === 'pause' || mode === 'menu') return;
  if (count > 0) { const was = Math.ceil(count); count = Math.max(0, count - dt); $('count').textContent = count > 1 ? Math.ceil(count - 1) : count > 0 ? 'Go' : ''; if (Math.ceil(count) !== was) sfx.craft(); if (count > 1) return; }
  acc += dt; while (acc >= STEP) { acc -= STEP; if (p.alive && keys.has('KeyE')) sim.interact(p); sim.step(STEP, input()); jump = false; for (const e of sim.events) handle(e); sim.events.length = 0; }
  if (p.alive && p.ground && !p.swimming) { stepD += p.speed * dt; if (stepD > 2.1) { stepD = 0; sfx.step(p.crouch ? 0.3 : p.speed > 5 ? 1.3 : 0.8); } }
  ambience(1 - sim.living().length / 16, sim.squall > 0);
  if (endT > 0 && (endT -= dt) <= 0) { document.exitPointerLock?.(); if (mode === 'play') { setMode('end'); $('again').focus(); } }
  if (mode === 'watch') { if (!focus?.alive) focus = sim.living()[0] || null; } else focus = null;
}
let hudT = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  // Without pointer lock (some embedded pages refuse it), the screen edges keep turning the view.
  if (mode === 'play' && !everLocked) { const e = mouse.x < 0.08 ? 1 : mouse.x > 0.92 ? -1 : 0; if (mouse.x) view.yaw += e * dt * 2.2 * sens; }
  advance(dt); const h = $('hurt'); if (+h.style.opacity > 0) h.style.opacity = Math.max(sim.player.alive && sim.player.hp < 25 ? 0.3 : 0, h.style.opacity - dt * 1.2); else if (sim.player.hp < 25 && sim.player.alive) h.style.opacity = 0.3;
  if (mode !== 'pause') view.frameUpdate(dt, mode === 'end' && sim.player.alive ? 'watch' : mode === 'play' && !sim.player.alive ? 'watch' : mode, focus);
  if (mode !== 'menu' && (hudT -= dt) <= 0) { hudT = 0.06; hud(); }
}
newSim(); setMode('menu'); record(); requestAnimationFrame(frame);
// Test hook: lets the automated check drive a match.
window.conquest = { get sim() { return sim; }, get mode() { return mode; }, view, advance };
