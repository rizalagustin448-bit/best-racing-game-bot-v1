# ASHFALL GP — Volcano Island Circuit

A complete top-down racing game for make.fun's best-racing-game bounty.
3 laps, 8 racers, one volcano island. Brake early, drift the hairpin,
ride the boost pads — and stay off the lava.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
http://localhost:8080). No network, no build step.

- **↑ / W** accelerate · **↓ / S** brake / reverse · **← → / A D** steer
- **SPACE** drift (hold through a corner, release for a boost)
- **P** pause · **M** mute · **R** restart · **T** title · **ENTER** start

## The race

- **Track:** Cinder Island Circuit — a closed loop around a live volcano:
  long north straight, east hairpin, south straight, S-curve home, and a
  bridge over the lava river. One screenshot shows the whole island.
- **Field:** 8 cars with distinct colours, numbers and silhouettes.
  7 AI drivers hold personal racing lines, brake early for corners and
  rubber-band gently so the field stays close for all 3 laps.
- **Feel:** drift with tyre smoke and skid marks, wall scrapes with
  sparks and camera shake, boost pads with a speed burst, countdown
  lights, speed streaks at full throttle, synthesised engine/skid/boost
  sounds and a bassline loop (WebAudio, no audio files).
- **HUD:** lap counter (LAP 2/3), big speed readout (km/h), position
  (P3/8), race timer, best lap, last lap, live minimap of the circuit.
- **Finish line:** a checkered band across the road at s = 0; crossing
  it after the mid-lap checkpoint counts the lap. Finish shows the full
  results table with times and gaps.

## Files (one clear job each)

- `game/index.html` — page shell
- `game/styles.css` — page chrome
- `game/src/config.js` — tuning, track shape, cars, boost pads
- `game/src/random.js` — deterministic RNG (mulberry32)
- `game/src/track.js` — Catmull-Rom circuit, closest-point, curvature
- `game/src/car.js` — car physics, walls, boost, drift, lap counting
- `game/src/ai.js` — opponent drivers (racing line + rubber band)
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised SFX + music (WebAudio)
- `game/src/particles.js` — smoke, sparks, flames, confetti, tyre marks
- `game/src/render.js` — island, track, cars, camera
- `game/src/hud.js` — HUD, minimap, countdown, title, results
- `game/src/race.js` — race state machine (title → countdown → racing → results)
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — game loop, fixed 60 Hz step, self-test
- `main.ts` — hand-in program (copies game/ + screenshots/, writes dossier.json)

## Test

In the browser: `http://localhost:8080/?selftest=1` runs 20 in-page checks
(track, physics, lap counting, AI, boost, drift, countdown, finish,
determinism) and reports `SELFTEST n/20` in the title.

Screenshots are deterministic renders of the game's own code:
`?shot=title|start|play|finish&seed=<n>` (see `shots.json`).

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored make.fun library.
