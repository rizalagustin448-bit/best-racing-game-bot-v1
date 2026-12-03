// Deterministic screenshot scenes: each ?shot= name places the cars,
// the lap and the speed at a fixed, seeded moment so the screenshots
// are reproducible renders of the game's own code.

import { CONFIG, SHOTS as CONFIG_SHOTS } from './config.js';
import { makeRng } from './random.js';

// Put the field at a spread of progress values around the lap so the
// shot shows a race, not a parade: leader near the hairpin, the pack
// strung through the S-curve, the player mid-pack.
export function stageScene(race, name, seed) {
  const rng = makeRng(seed);
  const track = race.track;
  const len = track.length;
  const cars = race.cars;

  if (name === 'title') {
    race.toTitle();
    // Cars on the grid, camera pulled wide over the island.
    cars.forEach((car, i) => {
      car.reset();
      car.angle = track.startPose().angle;
    });
    return { phase: 'title', cameraZoom: 0.32, cameraAt: { x: 1400, y: 950 } };
  }

  if (name === 'start') {
    race.startRace();
    race.phase = 'countdown';
    race.countdown = 1.05;
    race.lastBeep = 1;
    // Frame the grid, the line and the first corner — not the ocean.
    const line = track.pointAt(60);
    const at = {
      x: line.x + (1400 - line.x) * 0.3,
      y: line.y + (950 - line.y) * 0.3,
    };
    return { phase: 'countdown', cameraZoom: 0.62, cameraAt: at };
  }

  if (name === 'play') {
    race.startRace();
    race.phase = 'racing';
    race.raceTime = 52.4;
    // Lap 2, spread through the lap: leader at 62%, player at 41%.
    const spread = [0.62, 0.58, 0.53, 0.47, 0.41, 0.36, 0.31, 0.26];
    cars.forEach((car, i) => {
      const s = spread[i] * len;
      const pose = track.pointAt(s);
      const side = (i % 2 === 0 ? -1 : 1) * (10 + rng.range(0, 22));
      const nx = Math.cos(pose.angle + Math.PI / 2);
      const ny = Math.sin(pose.angle + Math.PI / 2);
      car.x = pose.x + nx * side;
      car.y = pose.y + ny * side;
      car.angle = pose.angle + rng.range(-0.08, 0.08);
      car.speed = 380 + rng.range(0, 120);
      const fwd = car.speed;
      car.vx = Math.cos(car.angle) * fwd;
      car.vy = Math.sin(car.angle) * fwd;
      car.lap = 2;
      car.s = s;
      car.prevS = s;
      car.checkpoint = true;
      car.distance = len + s;
      car.progress = car.distance;
      car.lapStartTime = 26.1;
      car.bestLap = 24.8 + i * 0.4;
      car.lastLapTime = 25.1 + i * 0.3;
      if (car.isPlayer) {
        car.speed = 460;
        car.vx = Math.cos(car.angle) * 460;
        car.vy = Math.sin(car.angle) * 460;
        car.drifting = true;
        car.driftCharge = 0.7;
      }
    });
    race.showBanner('LAP 2', '#ffffff', 99);
    return { phase: 'racing', cameraZoom: 0.62, cameraAt: null };
  }

  if (name === 'finish') {
    race.startRace();
    race.phase = 'racing';
    race.raceTime = 78.9;
    // Final straight: the player crosses the line in P2, confetti up.
    const spread = [0.985, 0.975, 0.93, 0.88, 0.83, 0.77, 0.71, 0.64];
    cars.forEach((car, i) => {
      const s = spread[i] * len;
      const pose = track.pointAt(s);
      const side = (i % 2 === 0 ? -1 : 1) * (8 + rng.range(0, 18));
      const nx = Math.cos(pose.angle + Math.PI / 2);
      const ny = Math.sin(pose.angle + Math.PI / 2);
      car.x = pose.x + nx * side;
      car.y = pose.y + ny * side;
      car.angle = pose.angle;
      car.speed = 480 + rng.range(0, 60);
      car.vx = Math.cos(car.angle) * car.speed;
      car.vy = Math.sin(car.angle) * car.speed;
      car.lap = 3;
      car.s = s;
      car.prevS = s;
      car.checkpoint = true;
      car.distance = 2 * len + s;
      car.progress = car.distance;
      car.lapStartTime = 52.3;
      car.bestLap = 24.6 + i * 0.35;
      car.lastLapTime = 25.0 + i * 0.3;
    });
    race.showBanner('FINAL LAP', '#ffd43b', 99);
    // The player leads into the line: frame the car, the line and the
    // bend after it, pulling the camera off the ocean.
    const leader = cars[0];
    const at = {
      x: leader.x + (1400 - leader.x) * 0.32,
      y: leader.y + (950 - leader.y) * 0.32,
    };
    return { phase: 'racing', cameraZoom: 0.52, cameraAt: at };
  }

  return { phase: 'title', cameraZoom: 0.5, cameraAt: null };
}

export const SHOT_NAMES = ['title', 'start', 'play', 'finish'];

export function shotSeed(name) {
  const found = CONFIG_SHOTS.find((s) => s.name === name);
  return found ? found.seed : 1;
}
