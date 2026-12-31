// Static game data for Conquest.

// toss: damage when thrown. A thrown weapon has to be picked up again.
export const WEAPONS = {
  fists:   { name: 'Fists',       dmg: 10, reach: 1.75, arc: 0.85, dur: 0.36, stam: 5 },
  knife:   { name: 'Knife', toss: 24, dmg: 14, reach: 1.8, arc: 0.8, dur: 0.38, stam: 6, bleed: 0.3 },
  hatchet: { name: 'Hatchet',     toss: 34, dmg: 21, reach: 2.0, arc: 0.85, dur: 0.62, stam: 10 },
  spear:   { name: 'Spear',  toss: 46, dmg: 20, reach: 3.1, arc: 0.42, dur: 0.66, stam: 10 },
  cutlass: { name: 'Sword',     dmg: 25, reach: 2.3, arc: 1.0,  dur: 0.6,  stam: 12, bleed: 0.3 },
  twins:   { name: 'Twin blades',  dmg: 13, reach: 1.9, arc: 1.0,  dur: 0.3,  stam: 6, bleed: 0.25 },
  maul:    { name: 'War hammer', dmg: 38, reach: 2.4, arc: 0.8,  dur: 1.0,  stam: 20, stagger: 0.7, blunt: true },
  glaive:  { name: 'Glaive',  dmg: 26, reach: 3.2, arc: 1.3,  dur: 0.85, stam: 15, sweep: true },
  trident: { name: 'Trident', toss: 44, dmg: 23, reach: 2.9, arc: 0.5,  dur: 0.72, stam: 12, bleed: 0.45, like: 'spear' },
  mace:    { name: 'Mace',   dmg: 24, reach: 2.0, arc: 0.85, dur: 0.7,  stam: 13, stagger: 0.3, blunt: true },
  axe:     { name: 'Battle axe', dmg: 34, reach: 2.5, arc: 1.1, dur: 0.95, stam: 19, bleed: 0.35, sweep: true, like: 'maul' },
  darts:   { name: 'Poison darts', dmg: 9, reach: 30,  arc: 0,    dur: 0.45, stam: 3, ranged: true, poison: 7, ammo: 'darts' },
  bow:     { name: 'Bow',         dmg: 13, reach: 60,  arc: 0,    dur: 0.5,  stam: 4, ranged: true, ammo: 'arrows' },
};
// How good each weapon is, used by rivals to judge a fight.
export const WEAPON_RANK = { fists: 0.5, knife: 0.85, hatchet: 1, spear: 1.1, bow: 1.15, darts: 0.95, twins: 1.2, cutlass: 1.35, maul: 1.3, glaive: 1.4, trident: 1.25, mace: 1.2, axe: 1.35 };

export const ITEMS = {
  food: 'Food', skin: 'Water bottle', flask: 'Empty bottle', bandage: 'Bandage', arrows: 'Arrow',
  wood: 'Wood', stone: 'Stone', fibre: 'Fibre', herb: 'Herb', snare: 'Trap', tonic: 'Medicine', darts: 'Poison dart',
};
// How many of each fit in one pack space, and how many spaces you carry.
export const STACK = { food: 3, skin: 3, flask: 3, bandage: 3, tonic: 3, snare: 2, arrows: 15, darts: 10, wood: 8, stone: 8, fibre: 8, herb: 8 };
// You start with only your pockets. A backpack adds spaces, and a bigger one replaces a smaller one.
export const BAGS = [['Pockets', 0], ['Small backpack', 4], ['Backpack', 8], ['Large backpack', 12]];
export const PACK = 6, HOTBAR = 6;
export const USABLE = ['bandage', 'food', 'skin', 'tonic', 'snare'];

// Seconds of holding E to pick up, gather or open something. Heavier and bulkier things take longer.
export const GRAB = { knife: 0.3, darts: 0.3, twins: 0.45, hatchet: 0.5, cutlass: 0.5, spear: 0.6, mace: 0.6, bow: 0.6, trident: 0.7, glaive: 0.8, axe: 0.9, maul: 1.1,
  bag: 0.7, coat: 1,
  food: 0.3, skin: 0.35, flask: 0.3, bandage: 0.25, tonic: 0.25, arrows: 0.3, snare: 0.5, herb: 0.3, fibre: 0.35, wood: 0.5, stone: 0.6 };
export const GATHER = { herb: 0.7, fruit: 0.8, fibre: 0.9, giant: 1.4, cypress: 1.4, coral: 1.4, rock: 1.8 };
export const OPEN = { crate: 1.5, gift: 2.5, spring: 1.2, fire: 0.5 };

// What rivals pack first when space is short, one space at a time: supplies, then ammunition, then materials.
export const PACKING = ['bandage', 'food', 'skin', 'arrows', 'tonic', 'darts', 'bandage', 'flask', 'food', 'snare', 'fibre', 'herb', 'skin', 'wood', 'stone', 'arrows', 'tonic', 'darts', 'bandage', 'food'];

export const BEASTS = {
  crawler: { name: 'Giant crab', hp: 48, dmg: 11, speed: 4.7, sight: 20, cd: 1.5, reach: 1.9 },
  stalker: { name: 'Wolf', hp: 34, dmg: 8, speed: 6.4, sight: 30, cd: 1.1, reach: 1.7, bleed: 0.35 },
  bogback: { name: 'Bear', hp: 110, dmg: 18, speed: 4.7, sight: 4.5, cd: 1.8, reach: 2.3, bleed: 0.5 },
};

export const PERKS = {
  coldblood: ['Cold blood', 'You lose warmth half as fast.'],
  quickhands: ['Quick hands', 'Bandages heal more, and using supplies takes half the time. You also pick things up a third faster.'],
  rhythm: ['Rhythm', 'Landing a melee hit gives back half its stamina.'],
  softtread: ['Quiet steps', 'Rivals and beasts notice you later.'],
  hide: ['Thick hide', 'Beasts deal 35% less damage to you.'],
  redwork: ['Deep cuts', 'Wounds you open bleed twice as long.'],
  pockets: ['Deep pockets', 'You carry four more things, with or without a backpack.'],
  tidewise: ['Tide reader', 'You always see where the sea will stop next.'],
  darling: ['Sponsored', 'Start every match with 30 support.'],
  fletcher: ['Fletcher', 'Your arrows never break.'],
  secondwind: ['Second wind', 'Once a match, a killing blow leaves you at 20 health.'],
  nighteyes: ['Night eyes', 'The dark is brighter to you.'],
  brawler: ['Brawler', 'Your punches and kicks hit 40% harder, and your uppercut always knocks the weapon away.'],
  ironbelly: ['Iron belly', 'Poison lasts half as long and food fills you more.'],
};
// Things a fallen player can pay for while watching.
export const DISASTERS = [
  { id: 'aid', name: 'Send aid', cost: 15 }, { id: 'arms', name: 'Send a weapon', cost: 30 },
  { id: 'squall', name: 'Call a storm', cost: 30 }, { id: 'stalkers', name: 'Release wolves', cost: 40 },
];

export const RECIPES = [
  { id: 'bandage', name: 'Bandage',      need: { fibre: 2, herb: 1 }, give: { bandage: 1 } },
  { id: 'spear',   name: 'Spear',   need: { wood: 2, stone: 1 }, weapon: 'spear' },
  { id: 'hatchet', name: 'Hatchet',      need: { wood: 1, stone: 2 }, weapon: 'hatchet' },
  { id: 'bow',     name: 'Bow',          need: { wood: 3, fibre: 3 }, weapon: 'bow' },
  { id: 'arrows',  name: 'Arrows ×5',    need: { wood: 1, stone: 1 }, give: { arrows: 5 } },
  { id: 'snare',   name: 'Trap',        need: { wood: 1, fibre: 2 }, give: { snare: 1 } },
  { id: 'tonic',   name: 'Medicine',        need: { herb: 3 }, give: { tonic: 1 } },
  { id: 'darts',   name: 'Poison darts ×4', need: { wood: 1, herb: 2 }, give: { darts: 4 } },
  { id: 'maul',    name: 'War hammer',  need: { wood: 3, stone: 4 }, weapon: 'maul' },
  { id: 'mace',    name: 'Mace',    need: { wood: 2, stone: 3 }, weapon: 'mace' },
  { id: 'tent',    name: 'Shelter',      need: { wood: 4, fibre: 2 }, place: 'tent' },
  { id: 'fire',    name: 'Campfire',     need: { wood: 3 }, place: 'fire' },
];

export const GIFTS = [
  { id: 'meal',    name: 'Food and water', cost: 25, inv: { food: 2, skin: 2 } },
  { id: 'medic',   name: 'Three bandages',     cost: 40, inv: { bandage: 3 } },
  { id: 'archer',  name: 'Bow and 12 arrows',  cost: 60, inv: { arrows: 12 }, weapon: 'bow' },
  { id: 'vest',    name: 'Body armour',         cost: 70, armour: 80 },
  { id: 'cutlass', name: 'Sword',            cost: 85, weapon: 'cutlass' },
];

export const CALLINGS = {
  diver:   { name: 'Runner',   perk: 'Swims twice as long and sprints for less stamina.' },
  fowler:  { name: 'Archer',  perk: 'Draws a bow faster and starts with a trap.' },
  mason:   { name: 'Defender',   perk: 'Takes 15% less damage and blocks for less stamina.' },
  gleaner: { name: 'Scavenger', perk: 'Gathers double and gets hungry more slowly.' },
};

export const TRAITS = {
  steadfast:   { name: 'Loyal',   aggr: 0.35, truce: 0.8,  betray: 0 },
  wary:        { name: 'Cautious',        aggr: 0.15, truce: 0.5,  betray: 0.12 },
  proud:       { name: 'Aggressive',       aggr: 0.75, truce: 0.2,  betray: 0.15 },
  opportunist: { name: 'Treacherous', aggr: 0.5,  truce: 0.75, betray: 0.7 },
};

export const HOMES = ['Gallowmere', 'Tarn Harbour', 'Eelgate', 'Cold Anchorage', 'Merrow Steps'];
// Name, temper and the harbour each one fights for.
export const RIVALS = [
  ['Orsolya Vane', 'steadfast', 'Saltmarrow'], ['Tam Quillon', 'wary', 'Fennick Quay'], ['Isaura Pell', 'proud', 'High Corrow'],
  ['Brannoch Dray', 'proud', 'Dray Head'], ['Neve Castellan', 'opportunist', 'Castel Rock'], ['Udo Marrick', 'steadfast', 'Low Marrick'],
  ['Sabela Roux', 'opportunist', 'Rouxhaven'], ['Corin Ashdown', 'wary', 'Ashdown Pier'], ['Yevka Thorne', 'proud', 'Thornmouth'],
  ['Lucan Obery', 'opportunist', 'Obery Sound'], ['Mirren Stole', 'steadfast', 'Stolewick'], ['Dace Halloran', 'proud', 'Hallow Bar'],
  ['Fenna Brisk', 'wary', 'Briskwater'], ['Osric Lamb', 'steadfast', 'Lambs Landing'], ['Zell Whitlow', 'opportunist', 'Whitlow Reach'],
  ['Hesper Croy', 'wary', 'Croy Shallows'], ['Joss Tenby', 'proud', 'Tenby Wall'], ['Maud Ferrow', 'opportunist', 'Ferrow Point'],
  ['Piran Sall', 'steadfast', 'Sallwick'], ['Edda Lorne', 'wary', 'Lorne Ferry'], ['Garrick Moyle', 'proud', 'Moyle Deep'],
  ['Wren Astley', 'opportunist', 'Astley Weir'], ['Tobin Rusk', 'steadfast', 'Rusk Harbour'],
];

// react: seconds a rival takes to respond. turn: how fast they can swing round, in radians a second.
// guard, heavy: how often rivals block or wind up a heavy blow. tell: speed of their wind-up. tempo: gap between their swings.
export const DIFFICULTY = {
  calm:   { react: 0.42, turn: 4.6, name: 'Easy',  dmg: 0.6, aggr: -0.15, aim: 0.11, guard: 0.2, heavy: 0.15, tell: 0.6, tempo: 1.2 },
  rough:  { react: 0.3, turn: 6, name: 'Normal', dmg: 0.85, aggr: 0,    aim: 0.06, guard: 0.32, heavy: 0.25, tell: 0.72, tempo: 0.9 },
  deadly: { react: 0.21, turn: 7.5, name: 'Hard', dmg: 1.1, aggr: 0.2,   aim: 0.03, guard: 0.45, heavy: 0.32, tell: 0.85, tempo: 0.65 },
};

// The sea climbs in steps: [time the rise starts, seconds it takes, new level]
export const TIDES = [
  [110, 35, 5], [215, 35, 10], [320, 35, 15.5], [420, 35, 21], [515, 35, 26.5], [605, 35, 31], [690, 60, 37],
];
export const DAY = 760; // seconds in a match's dawn-to-night arc

// Each arena changes the plants, temperature, thirst, beasts and what falls from the sky.
// mix: how many of each thing grow. air: degrees added to the day and the night.
export const ARENAS = {
  forest: { hue: '#2f7d6d', name: 'Drowned forest', text: 'Dark, close woods full of places to hide. Storms bring lightning.', cover: 1, air: [0, 0], thirst: 1, beasts: ['bogback', 'stalker'],
    mix: { giant: 215, cypress: 230, coral: 110, rock: 130, fibre: 95, herb: 60, fruit: 65 }, rush: 'Lightning is gathering here. Run!', dust: '#3d4a50', strike: { name: 'lightning', warn: 'A storm blows in. Lightning marks the ground before it hits.', wet: 5, burn: 0 } },
  reef: { open: true, hue: '#bfe0ec', name: 'Frozen reef', text: 'Wide snowfields between frozen thickets. Light fires or freeze. Ice falls in the whiteouts.', cover: 0.45, air: [-13, -10], thirst: 0.8, beasts: ['stalker', 'stalker'],
    mix: { giant: 45, cypress: 190, coral: 170, rock: 200, fibre: 95, herb: 70, fruit: 55 }, rush: 'The ice is breaking loose above you. Run!', dust: '#c3cdd2', strike: { name: 'falling ice', warn: 'Whiteout. Ice is coming down, so watch for the marks.', wet: 3, burn: 0 } },
  ash: { open: true, hue: '#ff6a3a', name: 'Ash coast', text: 'Bare black sand between stands of burnt trunks. Steam vents burst and set you alight.', cover: 0.6, air: [7, 6], thirst: 1.35, beasts: ['bogback', 'crawler'],
    mix: { giant: 130, cypress: 60, coral: 90, rock: 230, fibre: 90, herb: 65, fruit: 60 }, rush: 'The ground is splitting open. Run!', dust: '#4a3d36', strike: { name: 'a steam vent', warn: 'The ground is venting. Get off the marks before they burst.', wet: 0, burn: 5 } },
  salt: { open: true, hue: '#eec9a4', name: 'Salt barrens', text: 'Open white ground with little cover. Hot days, bitter nights, constant thirst.', cover: 0.22, air: [13, -7], thirst: 1.7, beasts: ['crawler', 'stalker'],
    mix: { giant: 18, cypress: 50, coral: 130, rock: 270, fibre: 110, herb: 65, fruit: 80 }, rush: 'Dry lightning is gathering here. Run!', dust: '#a8906c', strike: { name: 'dry lightning', warn: 'A dust storm rolls over. Dry lightning marks the ground first.', wet: 0, burn: 3 } },
  town: { open: true, hue: '#e0a052', name: 'Lantern Town', text: 'Broken round towers around open squares. Corners hide people, and slates fall in storms.', cover: 0.4, air: [0, -2], thirst: 1.1, beasts: ['crawler', 'stalker'], towers: true,
    mix: { giant: 25, cypress: 90, coral: 45, rock: 150, fibre: 100, herb: 65, fruit: 65 }, rush: 'The towers are coming down. Run!', dust: '#5b6266', strike: { name: 'falling slates', warn: 'The towers are coming apart. Falling slates mark the ground first.', wet: 4, burn: 0, bleed: 7 } },
  splits: { open: true, hue: '#c4573a', name: 'The Splits', text: 'Red rock cut by deep ravines. Each tide floods them, and boulders fall in storms.', cover: 0.35, air: [8, -4], thirst: 1.4, beasts: ['stalker', 'crawler'], ravines: true,
    mix: { giant: 40, cypress: 110, coral: 60, rock: 250, fibre: 105, herb: 65, fruit: 75 }, rush: 'The cliffs are collapsing. Run!', dust: '#8a5a42', strike: { name: 'a falling boulder', warn: 'The cliffs are giving way. Boulders mark the ground before they land.', wet: 0, burn: 0, leg: true } },
  tangle: { hue: '#4fa83a', name: 'The Tangle', text: 'Hot growth so thick you hear rivals before you see them. Spore pods burst with poison.', cover: 1.12, air: [9, 9], thirst: 1.25, beasts: ['bogback', 'bogback'],
    mix: { giant: 270, cypress: 190, coral: 190, rock: 80, fibre: 110, herb: 95, fruit: 95 }, rush: 'The pods are all bursting. Run!', dust: '#4f5a38', strike: { name: 'a spore burst', warn: 'The pods are swelling. Get clear of the marks before they burst.', wet: 6, burn: 0, poison: 7, dmg: 18 } },
  fen: { open: true, hue: '#8a8f4a', name: 'Black Fen', text: 'Low open marsh with islands of thick trees. The dark mire slows and soaks you, and marsh gas catches fire.', cover: 0.75, air: [-4, -4], thirst: 0.9, beasts: ['bogback', 'stalker'], mire: true,
    mix: { giant: 95, cypress: 150, coral: 150, rock: 90, fibre: 130, herb: 85, fruit: 65 }, rush: 'The marsh is catching fire. Run!', dust: '#5a5c44', strike: { name: 'marsh fire', warn: 'Marsh gas is rising. It burns where the ground is marked.', wet: 0, burn: 5, dmg: 26 } },
};
export const PACES = { short: { name: 'One day', k: 1 }, mid: { name: 'Two days', k: 1.6 }, long: { name: 'Three days', k: 2.2 } };

// need: how many. stat: which running total counts towards it. best: counts a single match, not a total.
export const CHALLENGES = {
  firstfall: { name: 'First kill', text: 'Bring down a rival.', stat: 'kills', need: 1, xp: 30 },
  reaper: { name: 'Fifteen down', text: 'Bring down 15 rivals in all.', stat: 'kills', need: 15, xp: 120 },
  throne: { name: 'Victory', text: 'Win a match.', stat: 'wins', need: 1, xp: 150 },
  hunter: { name: 'Beast hunter', text: 'Kill 10 beasts.', stat: 'beasts', need: 10, xp: 80 },
  bowless: { name: 'Close quarters', text: 'Win without shooting or throwing.', stat: 'meleeWins', need: 1, xp: 150 },
  longshot: { name: 'Long shot', text: 'Hit a rival from over 28 metres, 5 times.', stat: 'longshots', need: 5, xp: 80 },
  maker: { name: 'Crafter', text: 'Craft 25 things.', stat: 'crafts', need: 25, xp: 60 },
  oath: { name: 'Allies', text: 'Form 5 alliances.', stat: 'pacts', need: 5, xp: 60 },
  dodger: { name: 'Untouched', text: 'Dodge 5 blows.', stat: 'dodges', need: 5, xp: 60 },
  winter: { name: 'Wintered', text: 'Reach the last five on the Frozen reef.', stat: 'reefFive', need: 1, xp: 100 },
  wayfarer: { name: 'Wayfarer', text: 'Reach the last ten on every island.', stat: 'islands', need: 8, xp: 200 },
  survivor: { name: 'Long haul', text: 'Reach the last three in a three-day match.', stat: 'longThree', need: 1, xp: 120 },
};
export const LOOKS = {
  coat: { oilskin: ['Oilskin', '#4a2a28'], moss: ['Moss', '#2f4230', 'firstfall'], ink: ['Ink', '#1b2136', 'reaper'], bone: ['Bone', '#b9b3a0', 'winter'], rust: ['Rust', '#8a4526', 'maker'], royal: ['Victor', '#5a3a78', 'throne'] },
  scarf: { coral: ['Coral', '#e2553d'], foam: ['Foam', '#5fe6d0', 'hunter'], gold: ['Gold', '#e9b44c', 'bowless'], white: ['White', '#eef1ea', 'dodger'], violet: ['Violet', '#a77be0', 'oath'] },
  lamp: { amber: ['Amber', '#ffc878'], sea: ['Sea', '#6fe8ff', 'longshot'], ember: ['Ember', '#ff6a4a', 'survivor'], moon: ['Moon', '#dfe6ff', 'wayfarer'] },
};
