# Atlas Hero Run — Wassim vs Rachid

A mobile-first, three-lane endless runner set in Marrakech and the Atlas Mountains.
**Wassim**, a little superhero, races down the tram tracks of the medina while his dad
**Rachid** (in playful beast mode) chases him for a giant bear hug.

Plain HTML5 Canvas 2D with pseudo-3D perspective. No build step, no libraries, no external assets.
Music and sound effects are synthesized live with the Web Audio API.

## Run it locally

Any static web server works. From this folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

or `npx serve .`. On a phone on the same Wi-Fi, open `http://<your-computer-ip>:8000`.
Opening `index.html` directly from disk also works in most browsers, but a server is recommended.

To publish it for free: push to GitHub, then **Settings → Pages → Deploy from branch → main / root**.
(GitHub Pages needs a public repo on the free plan.)

## How to play

| Action | Keyboard | Touch |
|---|---|---|
| Change lane | ← → or A / D | swipe left / right, or ◀ ▶ buttons |
| Jump | ↑, W or Space | swipe up, or ▲ |
| Slide | ↓ or S | swipe down, or ▼ (in the air: fast drop) |
| Pause | P or Esc | ❚❚ button |
| Mute | M | 🔊 button |

- **Crates**: jump over them. **Barriers**: slide under them. **Trains**: change lane (some trains drive toward you; watch for headlights).
- Bumping into something makes Wassim stumble and Rachid catches up (see the meter at the top).
  A second bump while he's still close, or running straight into a train, ends the run with a bear hug.
- Rachid drops back again if you run clean for a few seconds.

### Power-ups

| Item | Effect |
|---|---|
| Coin | +10 points |
| Magnet | pulls in coins from every lane (10 s) |
| Shield | absorbs one bump (12 s) |
| Dash (»») | speed burst; smash through anything (4 s) |
| Lightning | score ×2 (12 s) |

Speed increases gradually. The city changes every 550 m: Koutoubia Avenue → Jemaa el-Fna Souk →
Bab Agnaou Gate → Atlas Foothills → Lantern Night, and then it loops.
Score, distance, coins and your best score are saved in `localStorage`.

## Project layout

```
index.html          screens, HUD, touch controls
style.css           responsive layout (portrait + landscape), Moroccan palette
game.js             the whole game: renderer, physics, spawner, audio, UI
assets/             cleaned, game-ready sprites (generated)
assets/source/      the original concept-sheet crops and reference sheet
tools/clean_assets.py   turns the crops into sprites
tests/test_game.py  automated browser tests
```

## How the art is used

The supplied PNGs were crops of an illustrated concept sheet, not clean sprites.
`tools/clean_assets.py` removes the panel backgrounds and stray neighbouring artwork
(e.g. the red caption bar under two run frames), feathers the edges, crops to content,
and puts each animation on a shared canvas with the feet on the bottom line.

```bash
pip install pillow numpy scipy
python3 tools/clean_assets.py assets/source assets
```

- Gameplay camera is behind Wassim, so he's drawn from `hero/back.png` with a procedural
  run cycle (the leg halves pump alternately, torso bobs and twists, leans into lane changes).
  Rachid uses `beast/back.png` with a bouncy gallop.
- The side-view run and jump frames animate the tutorial cards and the "caught" vignette.
- The five background thumbnails are small (≈180 px), so they're shown as postcards when you enter
  each district. The 3D scenery itself (palms, riads, souk stalls with spice cones, rugs, tagine pots,
  brass lanterns, kasbah walls, the gate arch, the minaret skyline and snowy Atlas peaks) is drawn procedurally.
- If any image fails to load, the game logs a warning and draws a simple placeholder shape instead.

## Tests

```bash
pip install playwright && python3 -m playwright install chromium
python3 tests/test_game.py
```

44 checks covering lane changes and track edges, jump/slide timing, collision boxes
(crates vs jump, barriers vs slide, trains head-on vs side bump), the stumble → caught rule,
every power-up and its expiry, pause/resume, restart, keyboard + touch buttons + swipes,
fair spawning, high-score persistence, and running with a missing sprite.

The game exposes `window.AtlasHeroRun` for these tests (`step(seconds)`, `spawn(type, lane, z)`, …);
open the page with `?seed=123` for a repeatable obstacle layout.
