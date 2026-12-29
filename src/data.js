// Static game data for Conquest.

export const WEAPONS = {
  fists:   { name: 'Fists',       dmg: 7,  reach: 1.7, arc: 0.8,  dur: 0.42, stam: 5 },
  knife:   { name: 'Gutting knife', dmg: 14, reach: 1.8, arc: 0.8, dur: 0.38, stam: 6, bleed: 0.3 },
  hatchet: { name: 'Hatchet',     dmg: 21, reach: 2.0, arc: 0.85, dur: 0.62, stam: 10 },
  spear:   { name: 'Reed spear',  dmg: 20, reach: 3.1, arc: 0.42, dur: 0.66, stam: 10 },
  cutlass: { name: 'Cutlass',     dmg: 25, reach: 2.3, arc: 1.0,  dur: 0.6,  stam: 12, bleed: 0.3 },
  twins:   { name: 'Twin hooks',  dmg: 13, reach: 1.9, arc: 1.0,  dur: 0.3,  stam: 6, bleed: 0.25 },
  maul:    { name: 'Anchor maul', dmg: 38, reach: 2.4, arc: 0.8,  dur: 1.0,  stam: 20, stagger: 0.7 },
  glaive:  { name: 'Oar glaive',  dmg: 26, reach: 3.2, arc: 1.3,  dur: 0.85, stam: 15, sweep: true },
  darts:   { name: 'Urchin darts', dmg: 9, reach: 30,  arc: 0,    dur: 0.45, stam: 3, ranged: true, poison: 7, ammo: 'darts' },
  bow:     { name: 'Bow',         dmg: 13, reach: 60,  arc: 0,    dur: 0.5,  stam: 4, ranged: true, ammo: 'arrows' },
};
// How good each weapon is, used by rivals to judge a fight.
export const WEAPON_RANK = { fists: 0.5, knife: 0.85, hatchet: 1, spear: 1.1, bow: 1.15, darts: 0.95, twins: 1.2, cutlass: 1.35, maul: 1.3, glaive: 1.4 };

export const ITEMS = {
  food: 'Dried fish', skin: 'Waterskin', bandage: 'Bandage', arrows: 'Arrow',
  wood: 'Wood', stone: 'Stone', fibre: 'Fibre', herb: 'Herb', snare: 'Snare', tonic: 'Tonic', darts: 'Urchin dart',
};
// How many of each fit in one pack space, and how many spaces you carry.
export const STACK = { food: 3, skin: 3, bandage: 3, tonic: 3, snare: 2, arrows: 15, darts: 10, wood: 8, stone: 8, fibre: 8, herb: 8 };
export const PACK = 12, HOTBAR = 6;
export const USABLE = ['bandage', 'food', 'skin', 'tonic', 'snare'];

export const BEASTS = {
  crawler: { name: 'Tidecrawler', hp: 48, dmg: 11, speed: 4.7, sight: 20, cd: 1.5, reach: 1.9 },
  stalker: { name: 'Fenstalker', hp: 34, dmg: 9, speed: 6.3, sight: 30, cd: 1.1, reach: 1.7, bleed: 0.35 },
  bogback: { name: 'Bogback', hp: 90, dmg: 16, speed: 3.6, sight: 5.5, cd: 2, reach: 2.2, poison: 6 },
};

export const PERKS = {
  coldblood: ['Cold blood', 'You lose warmth half as fast.'],
  quickhands: ['Quick hands', 'Bandages heal more, and using supplies takes half the time.'],
  rhythm: ['Rhythm', 'Landing a melee hit gives back half its stamina.'],
  softtread: ['Soft tread', 'Rivals and beasts notice you later.'],
  hide: ['Salt hide', 'Beasts deal 35% less damage to you.'],
  redwork: ['Red work', 'Wounds you open bleed twice as long.'],
  pockets: ['Deep pockets', 'Your pack has four more spaces.'],
  tidewise: ['Tidewise', 'You always see where the sea will stop next.'],
  darling: ['Crowd darling', 'Start every match with 30 favour.'],
  fletcher: ['Fletcher', 'Your arrows never break.'],
  secondwind: ['Second wind', 'Once a match, a killing blow leaves you at 20 health.'],
  nighteyes: ['Night eyes', 'The dark is brighter to you.'],
  ironbelly: ['Iron belly', 'Poison lasts half as long and food fills you more.'],
};
// Things a fallen player can pay for while watching.
export const DISASTERS = [
  { id: 'aid', name: 'Send aid', cost: 15 }, { id: 'arms', name: 'Send a weapon', cost: 30 },
  { id: 'squall', name: 'Call a squall', cost: 30 }, { id: 'stalkers', name: 'Loose fenstalkers', cost: 40 },
];

export const RECIPES = [
  { id: 'bandage', name: 'Bandage',      need: { fibre: 2, herb: 1 }, give: { bandage: 1 } },
  { id: 'spear',   name: 'Reed spear',   need: { wood: 2, stone: 1 }, weapon: 'spear' },
  { id: 'hatchet', name: 'Hatchet',      need: { wood: 1, stone: 2 }, weapon: 'hatchet' },
  { id: 'bow',     name: 'Bow',          need: { wood: 3, fibre: 3 }, weapon: 'bow' },
  { id: 'arrows',  name: 'Arrows ×5',    need: { wood: 1, stone: 1 }, give: { arrows: 5 } },
  { id: 'snare',   name: 'Snare',        need: { wood: 1, fibre: 2 }, give: { snare: 1 } },
  { id: 'tonic',   name: 'Tonic',        need: { herb: 3 }, give: { tonic: 1 } },
  { id: 'darts',   name: 'Urchin darts ×4', need: { wood: 1, herb: 2 }, give: { darts: 4 } },
  { id: 'maul',    name: 'Anchor maul',  need: { wood: 3, stone: 4 }, weapon: 'maul' },
  { id: 'fire',    name: 'Campfire',     need: { wood: 3 }, place: 'fire' },
];

export const GIFTS = [
  { id: 'meal',    name: 'Meal and waterskin', cost: 25, inv: { food: 2, skin: 2 } },
  { id: 'medic',   name: 'Three bandages',     cost: 40, inv: { bandage: 3 } },
  { id: 'archer',  name: 'Bow and 12 arrows',  cost: 60, inv: { arrows: 12 }, weapon: 'bow' },
  { id: 'vest',    name: 'Scale vest',         cost: 70, armour: 80 },
  { id: 'cutlass', name: 'Cutlass',            cost: 85, weapon: 'cutlass' },
];

export const CALLINGS = {
  diver:   { name: 'Diver',   perk: 'Swims twice as long and sprints for less stamina.' },
  fowler:  { name: 'Fowler',  perk: 'Draws a bow faster and starts with a snare.' },
  mason:   { name: 'Mason',   perk: 'Takes 15% less damage and blocks for less stamina.' },
  gleaner: { name: 'Gleaner', perk: 'Gathers double and gets hungry more slowly.' },
};

export const TRAITS = {
  steadfast:   { name: 'Steadfast',   aggr: 0.35, truce: 0.8,  betray: 0 },
  wary:        { name: 'Wary',        aggr: 0.15, truce: 0.5,  betray: 0.12 },
  proud:       { name: 'Proud',       aggr: 0.75, truce: 0.2,  betray: 0.15 },
  opportunist: { name: 'Opportunist', aggr: 0.5,  truce: 0.75, betray: 0.7 },
};

export const RIVALS = [
  ['Orsolya Vane', 'steadfast'], ['Tam Quillon', 'wary'], ['Isaura Pell', 'proud'],
  ['Brannoch Dray', 'proud'], ['Neve Castellan', 'opportunist'], ['Udo Marrick', 'steadfast'],
  ['Sabela Roux', 'opportunist'], ['Corin Ashdown', 'wary'], ['Yevka Thorne', 'proud'],
  ['Lucan Obery', 'opportunist'], ['Mirren Stole', 'steadfast'], ['Dace Halloran', 'proud'],
  ['Fenna Brisk', 'wary'], ['Osric Lamb', 'steadfast'], ['Zell Whitlow', 'opportunist'],
];

export const DIFFICULTY = {
  calm:   { name: 'Calm seas',  dmg: 0.6, aggr: -0.15, aim: 0.11 },
  rough:  { name: 'Rough seas', dmg: 0.85, aggr: 0,    aim: 0.06 },
  deadly: { name: 'Black tide', dmg: 1.1, aggr: 0.2,   aim: 0.03 },
};

// The sea climbs in steps: [time the rise starts, seconds it takes, new level]
export const TIDES = [
  [110, 35, 5], [215, 35, 10], [320, 35, 15.5], [420, 35, 21], [515, 35, 26.5], [605, 35, 31], [690, 60, 37],
];
export const DAY = 760; // seconds in a match's dawn-to-night arc
