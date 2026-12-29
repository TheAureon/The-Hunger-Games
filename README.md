# Conquest

An original single-player survival-arena game for the browser. Sixteen claimants land on a drowning island; the sea climbs in seven tides, and whoever is left alive takes the throne.

**To play:** open `dist/index.html` in a desktop browser. No install or server is needed.

## Controls

| Key | Action |
| --- | --- |
| WASD, Shift, Space, C | Move, sprint, jump, crouch |
| Left mouse | Attack; hold and release to fire a bow |
| Right mouse | Block |
| 1–6 or wheel | Change weapon |
| E | Gather, open crates, drink from springs |
| Q / F / R / G | Bandage / eat / waterskin / set a snare |
| T | Offer a pact to the rival you are looking at |
| Tab / B | Craft / ask patrons for a gift |
| V | Switch first and third person |
| P or Esc | Pause |

## Working on it

```bash
npm install
npm run build   # writes dist/index.html
npm test        # plays whole matches without graphics
```

- `src/data.js`: weapons, recipes, gifts, rivals, difficulty and tide times. Most balance changes go here.
- `src/sim.js`, `src/ai.js`, `src/world.js`: rules, rivals and the island. No graphics code.
- `src/render.js`, `src/models.js`, `src/audio.js`: drawing and sound.
- `src/main.js`, `src/index.html`, `src/style.css`: input, interface and game loop.
