// ASHFALL GP — entry point. Wires the track, race, renderer, input and
// audio together, runs a fixed 60 Hz simulation, and hosts two
// headless modes: ?shot=<name>&seed=<n> renders one deterministic
// frame for screenshots, ?selftest=1 runs the in-page checks.

import { CONFIG } from './config.js';
import { Track } from './track.js';
import { Race } from './race.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { Particles } from './particles.js';
import { drawHud, drawPaused, drawResults, drawTitle } from './hud.js';
import { SHOT_NAMES, shotSeed, stageScene } from './shots.js';
import { aiInput } from './ai.js';

const params = new URLSearchParams(window.location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const track = new Track();
const race = new Race(track);
const renderer = new Renderer(canvas, track);
const input = new Input(canvas);
const audio = new AudioEngine();
const particles = new Particles();

race.playerInput = { up: false, down: false, left: false, right: false, drift: false };

const state = { track, cars: race.cars, particles, race, canvas, renderer };
let startButton = null;
let resultsButton = null;
let lastTime = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
let prevPositions = new Map();

function snapshotPositions() {
  prevPositions = new Map(race.cars.map((c) => [c, { x: c.x, y: c.y }]));
}

function step(dt) {
  // Feed live input into the race.
  race.playerInput = {
    up: input.up,
    down: input.down,
    left: input.left,
    right: input.right,
    drift: input.drift,
  };
  snapshotPositions();
  race.update(dt, input, audio);
  // Particles from car events: drift smoke, wall sparks, boost flames.
  for (const car of race.cars) {
    const prev = prevPositions.get(car);
    if (!prev) continue;
    if (car.drifting) {
      const bx = car.x - Math.cos(car.angle) * 14;
      const by = car.y - Math.sin(car.angle) * 14;
      particles.smoke(bx, by, 2);
      particles.tyreMark(prev.x, prev.y, car.x, car.y);
    }
    if (car.scraping) particles.sparks(car.x, car.y, 3);
    if (car.boostTimer > 0.5) particles.flame(car.x, car.y, car.angle, 2);
  }
  if (race.phase === 'results' && !state.confettiDone) {
    state.confettiDone = true;
    const player = race.player;
    particles.confetti(player.x, player.y, 42);
  }
  if (race.phase !== 'results') state.confettiDone = false;
  particles.update(dt);
  const player = race.player;
  audio.update(player.speed, race.playerInput.up, player.drifting, player.offTrack, race.phase === 'racing');
  if (player.scraping) renderer.shake = Math.max(renderer.shake, 0.5);
  renderer.updateCamera(player, dt);
}

function render() {
  renderer.draw(state);
  if (race.phase === 'title') {
    startButton = drawTitle(ctx, state);
  } else if (race.phase === 'results') {
    resultsButton = drawResults(ctx, state);
  } else if (!race.paused) {
    drawHud(ctx, state);
  }
  if (race.paused) drawPaused(ctx, canvas);
}

function handleKeys() {
  if (input.pressed('enter')) {
    if (race.phase === 'title') {
      audio.ensure();
      race.startRace();
    } else if (race.phase === 'results') {
      race.startRace();
    }
  }
  if (input.pressed('r') && (race.phase === 'racing' || race.phase === 'results' || race.paused)) {
    audio.ensure();
    race.startRace();
  }
  if (input.pressed('p') && race.phase !== 'title' && race.phase !== 'results') {
    race.paused = !race.paused;
  }
  if (input.pressed('m')) {
    audio.ensure();
    audio.setMuted(!audio.muted);
  }
  if (input.pressed('t') && race.phase !== 'title') race.toTitle();
  // Edge-triggered keys: consume them so holding one does not re-fire.
  for (const key of ['enter', 'r', 'p', 'm', 't']) input.keys.delete(key);
}

function handleClicks() {
  let click;
  while ((click = input.takeClick())) {
    audio.ensure();
    if (race.phase === 'title' && startButton) {
      if (click.x >= startButton.x && click.x <= startButton.x + startButton.w && click.y >= startButton.y && click.y <= startButton.y + startButton.h) {
        race.startRace();
      }
    } else if (race.phase === 'results' && resultsButton) {
      if (click.x >= resultsButton.x && click.x <= resultsButton.x + resultsButton.w && click.y >= resultsButton.y && click.y <= resultsButton.y + resultsButton.h) {
        race.startRace();
      }
    }
  }
}

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  handleKeys();
  handleClicks();
  accumulator += dt;
  while (accumulator >= STEP) {
    step(STEP);
    accumulator -= STEP;
  }
  render();
  requestAnimationFrame(frame);
}

// ---- deterministic screenshot mode ----
function renderShot(name) {
  // The page hint sits below the canvas and would crop into the frame.
  const hint = document.getElementById('hint');
  if (hint) hint.style.display = 'none';
  const seed = Number(params.get('seed') || shotSeed(name));
  const scene = stageScene(race, name, seed);
  race.playerInput = { up: true, down: false, left: false, right: false, drift: false };
  // Settle the world: a few fixed steps so particles and the camera sit
  // where a real frame would, then draw once.
  if (scene.cameraAt) {
    renderer.camX = scene.cameraAt.x;
    renderer.camY = scene.cameraAt.y;
  } else {
    renderer.camX = race.player.x;
    renderer.camY = race.player.y;
  }
  renderer.zoom = scene.cameraZoom;
  for (let i = 0; i < 12; i++) {
    if (name === 'play') {
      // Let the pack roll a little so the shot has motion in it.
      for (const car of race.cars) {
        const inp = car.isPlayer
          ? { up: true, down: false, left: false, right: false, drift: true }
          : aiInput(car, track, race.raceTime, race.player.progress);
        car.update(STEP, inp, race.raceTime, []);
      }
      race.raceTime += STEP;
    }
    particles.update(STEP);
  }
  if (name === 'finish') particles.confetti(race.player.x, race.player.y, 11);
  if (name === 'play') {
    const p = race.player;
    particles.smoke(p.x - Math.cos(p.angle) * 14, p.y - Math.sin(p.angle) * 14, 6);
  }
  renderer.updateCamera(race.player, 1, scene.cameraZoom);
  if (scene.cameraAt) {
    renderer.camX = scene.cameraAt.x;
    renderer.camY = scene.cameraAt.y;
  }
  renderer.draw(state);
  if (name === 'title') {
    startButton = drawTitle(ctx, state);
  } else {
    drawHud(ctx, state);
  }
  document.title = `SHOT ${name}`;
}

// ---- self-test mode: checks the game headlessly ----
function runSelfTest() {
  const results = [];
  const check = (name, ok, detail = '') => {
    results.push({ name, ok: !!ok, detail });
  };
  const t = new Track();
  check('track length over 4000', t.length > 4000, `len=${Math.round(t.length)}`);
  const start = t.startPose();
  const nearStart = t.closest(start.x, start.y);
  check('start line is on the track', nearStart.dist < 1, `dist=${nearStart.dist.toFixed(2)}`);
  const mid = t.pointAt(t.length / 2);
  const nearMid = t.closest(mid.x, mid.y);
  // Samples sit ~6.6 units apart, so the closest sample can be a few
  // units off the exact midpoint in both s and distance.
  check('closest point roundtrips', nearMid.dist < 5 && Math.abs(nearMid.s - t.length / 2) < 8, `s=${nearMid.s.toFixed(1)}`);
  const bend = t.curvatureAhead(0, 400);
  check('curvature ahead is finite', isFinite(bend) && bend >= 0, `bend=${bend.toFixed(5)}`);

  const r = new Race(t);
  const player = r.player;
  r.playerInput = { up: true, down: false, left: false, right: false, drift: false };
  r.startRace();
  r.phase = 'racing';
  const speed0 = player.speed;
  player.update(STEP, r.playerInput, 0, []);
  check('car accelerates', player.speed > speed0, `speed=${player.speed.toFixed(1)}`);
  const fast = player.speed;
  player.update(STEP, { up: false, down: true, left: false, right: false, drift: false }, 0, []);
  check('brake slows the car', player.speed < fast, `speed=${player.speed.toFixed(1)}`);
  const angle0 = player.angle;
  player.speed = 300;
  player.update(STEP, { up: true, down: false, left: true, right: false, drift: false }, 0, []);
  check('steering turns the car', Math.abs(player.angle - angle0) > 0.001, `dAngle=${(player.angle - angle0).toFixed(4)}`);
  // Off-track: move far from the centreline and check the flag + slowdown.
  const off = t.pointAt(300);
  player.x = off.x + 400;
  player.y = off.y + 400;
  player.update(STEP, { up: true, down: false, left: false, right: false, drift: false }, 0, []);
  check('off-track is detected', player.offTrack === true, `offTrack=${player.offTrack}`);
  // Wall clamp: shove the car way outside and confirm it comes back.
  player.x = off.x + 900;
  player.y = off.y;
  player.vx = 500;
  player.vy = 0;
  player.update(STEP, { up: false, down: false, left: false, right: false, drift: false }, 0, []);
  const back = t.closest(player.x, player.y);
  check('wall clamps the car inside', back.dist < t.halfWidth + 40, `dist=${back.dist.toFixed(1)}`);
  // Lap counting: checkpoint then cross the line.
  player.reset();
  player.lapStartTime = 0;
  const lapEvents = [];
  player.s = t.length * 0.5;
  player.prevS = t.length * 0.5;
  player.updateLap(10, lapEvents);
  check('mid-lap checkpoint arms', player.checkpoint === true);
  player.prevS = t.length * 0.95;
  player.s = t.length * 0.02;
  player.updateLap(30, lapEvents);
  check('crossing the line counts a lap', player.lap === 2, `lap=${player.lap}`);
  check('lap event fires', lapEvents.some((e) => e.type === 'lap'));
  // AI advances along the track.
  const aiCar = r.cars.find((c) => !c.isPlayer);
  const aiStart = aiCar.progress;
  for (let i = 0; i < 120; i++) {
    const inp = aiInput(aiCar, t, i * STEP, player.progress);
    aiCar.update(STEP, inp, i * STEP, []);
  }
  check('AI cars advance', aiCar.progress > aiStart + 500, `progress=${Math.round(aiCar.progress - aiStart)}`);
  // Boost pad: park on one and confirm the speed jump.
  const pad = { at: 0.18, length: 110 };
  const padPose = t.pointAt(pad.at * t.length);
  player.reset();
  player.x = padPose.x;
  player.y = padPose.y;
  player.speed = 200;
  player.boostPadCooldown = 0;
  player.update(STEP, { up: true, down: false, left: false, right: false, drift: false }, 0, []);
  check('boost pad adds speed', player.speed > 300, `speed=${player.speed.toFixed(1)}`);
  // Drift raises the turn rate.
  player.reset();
  player.speed = 350;
  const a0 = player.angle;
  player.update(STEP, { up: true, down: false, left: true, right: false, drift: false }, 0, []);
  const turnPlain = player.angle - a0;
  player.reset();
  player.speed = 350;
  player.update(STEP, { up: true, down: false, left: true, right: false, drift: true }, 0, []);
  const turnDrift = player.angle - a0;
  check('drift turns harder', Math.abs(turnDrift) > Math.abs(turnPlain), `plain=${turnPlain.toFixed(3)} drift=${turnDrift.toFixed(3)}`);
  // Countdown reaches racing.
  const r2 = new Race(t);
  r2.startRace();
  for (let i = 0; i < 240; i++) r2.update(STEP, input, null);
  check('countdown reaches racing', r2.phase === 'racing' || r2.phase === 'go', `phase=${r2.phase}`);
  // Finishing 3 laps ends the race.
  const r3 = new Race(t);
  r3.startRace();
  r3.phase = 'racing';
  const p3 = r3.player;
  p3.lap = 3;
  p3.checkpoint = true;
  p3.prevS = t.length * 0.95;
  p3.s = t.length * 0.02;
  p3.updateLap(60, []);
  check('third lap finishes the race', p3.finished === true, `finished=${p3.finished}`);
  // Determinism: two identical AI runs match.
  const runSim = () => {
    const rr = new Race(t);
    rr.startRace();
    rr.phase = 'racing';
    for (let i = 0; i < 60; i++) {
      for (const car of rr.cars) {
        if (car.isPlayer) continue;
        const inp = aiInput(car, t, i * STEP, rr.player.progress);
        car.update(STEP, inp, i * STEP, []);
      }
    }
    return rr.cars.map((c) => Math.round(c.progress));
  };
  const runA = runSim();
  const runB = runSim();
  check('AI simulation is deterministic', JSON.stringify(runA) === JSON.stringify(runB));

  const passed = results.filter((x) => x.ok).length;
  const lines = results.map((x) => `${x.ok ? 'PASS' : 'FAIL'} ${x.name}${x.detail ? ` — ${x.detail}` : ''}`);
  const pre = document.createElement('pre');
  pre.id = 'selftest';
  pre.textContent = `SELFTEST ${passed}/${results.length}\n${lines.join('\n')}`;
  document.body.appendChild(pre);
  document.title = `SELFTEST ${passed}/${results.length}`;
}

if (params.get('selftest') === '1') {
  runSelfTest();
} else if (params.get('shot') && SHOT_NAMES.includes(params.get('shot'))) {
  renderShot(params.get('shot'));
} else {
  race.toTitle();
  requestAnimationFrame(frame);
}
