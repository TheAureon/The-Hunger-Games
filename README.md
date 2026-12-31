# Conquest

An original single-player survival-arena game for the browser. Twenty-four fighters land on a drowning island; the sea climbs in seven tides, and whoever is left alive takes the throne.

**To play:** open `dist/index.html` in a desktop browser. No install or server is needed.

## Controls

| Key | Action |
| --- | --- |
| WASD, Shift, Space, C | Move, sprint, jump, crouch. Facing a rock outcrop, Space takes hold: W up, S down, Space again pushes off |
| Left mouse | Attack; hold for a heavy blow, or to draw a bow. Attack while sprinting or jumping for a harder, lunging blow |
| X | Dodge |
| G | Throw your knife, hatchet, spear or trident |
| M | Show or hide the map and support |
| Right mouse | Block |
| 1–6 | Use a hotbar slot |
| Wheel | Change weapon |
| E (hold) | Pick up, gather, open crates, drink from springs. Heavier things take longer |
| Q / F / R | Bandage / eat / waterskin |
| Tab | Backpack and crafting. You start with six spaces; backpacks you find add 4, 8 or 12 |
| L | Lantern: helps you see, and be seen |
| C | Crouch to hide |
| Z | Lie down and rest; time passes until something comes near |
| T / B | Offer an alliance / ask sponsors for a gift |
| V | Switch first and third person |
| P or Esc | Pause |

After you die, watch the survivors and spend support to help or hinder them. Matches earn XP; levels earn perk points. The Dry Basin, a drained water tank, has every weapon, a target trial, a wave fight, a stealth run and an archery range (ten arrows, three boards, with medals at 80, 140 and 200 points). Progress is saved in your browser.

Between matches you walk around the Sluice House, a vast flood-pumping hall of pale panels, black glass and light: the chart table sets the island, length, difficulty and class; the perks wall holds perks; the board holds challenges; the clothes stand holds clothes; and the hovercraft and lift lead to a match or the Dry Basin.

Each match opens aboard the hovercraft Long Patience (`src/ride.js`), where you sit across from the rivals you are about to face. A nod or a stare there changes how they treat you.

Every fighter fights for a home harbour, whose prize is a sea wall. After the crossing comes the Sounding Room (`src/sounding.js`), on the sea bed under the island: take one supply, then step into the Sea Lock, which lifts you to the surface. All twenty-four come up around the Breakwater, a ring of leaning slabs with the best gear inside.

In the hall, keys 1–5 open each station and Enter starts a match. Broken legs need a bandage, infected wounds need medicine, and springs refill empty water bottles.

Unarmed fighting has its own rules: three quick punches end in an uppercut that staggers and can knock a weapon away, and a kick (**H** or the middle mouse button) breaks a guard and throws people back. Spare weapons hang on people's backs and spill out when they fall.

There are eight arenas (Drowned forest, Frozen reef, Ash coast, Salt barrens, Lantern Town, The Splits, The Tangle, Black Fen) and three match lengths. Six of them mix open ground with thick woods; the Drowned forest and The Tangle are woods all through. Long fights draw trouble: a blinding storm, a disaster that forces everyone to move, or animals.

## Working on it

```bash
npm install
npm run build   # writes dist/index.html
npm test        # plays whole matches without graphics
```

- `src/data.js`: weapons, recipes, gifts, rivals, difficulty and tide times. Most balance changes go here.
- `src/sim.js`, `src/ai.js`, `src/world.js`: rules, rivals and the island. No graphics code.
- `test/duel.mjs`: scripted duels that compare fighting styles; run `node test/duel.mjs` after changing combat.
- `src/hall.js`: the hall between matches.
- `src/yard.js`, `src/profile.js`: the Dry Basin training hall, and levels and perks.
- `src/render.js`, `src/models.js`, `src/audio.js`: drawing and sound.
- `src/main.js`, `src/index.html`, `src/style.css`: input, interface and game loop.

The weathered surfaces and the cold colour grade are in `src/grit.js`.

## Credits

The sprint, sidesteps, limp, standing, resting and running-leap movements in `src/moves.js` were animated by a friend of the project and are used with their permission.
