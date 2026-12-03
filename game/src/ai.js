// Opponent drivers: follow the racing line, brake early for corners,
// hold a personal lateral offset, and rubber-band gently to the player
// so the field stays close for a whole race.

import { PHYSICS } from './config.js';

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

export function aiInput(car, track, raceTime, playerProgress) {
  const input = { up: false, down: false, left: false, right: false, drift: false };
  if (car.finished) return input;

  const len = track.length;
  const speed = Math.abs(car.speed);
  const lookahead = 90 + speed * 0.55;
  const target = track.pointAt(car.s + lookahead);
  // Personal line: a slow sine across the track width, so cars don't
  // stack on one line and the pack reads as a field, not a train.
  const weave = Math.sin(raceTime * 0.45 + car.gridSlot * 1.7) * 22 + car.lateralOffset;
  const nx = Math.cos(target.angle + Math.PI / 2);
  const ny = Math.sin(target.angle + Math.PI / 2);
  const tx = target.x + nx * weave;
  const ty = target.y + ny * weave;

  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const diff = wrapAngle(wantAngle - car.angle);
  if (diff > 0.06) input.right = true;
  else if (diff < -0.06) input.left = true;

  // Corner speed: brake early when the road ahead bends hard.
  const bend = track.curvatureAhead(car.s, lookahead + 120);
  const cornerSpeed = bend > 0.0004 ? Math.sqrt(950 / bend) : PHYSICS.maxSpeed;
  let targetSpeed = Math.min(PHYSICS.maxSpeed * car.skill, cornerSpeed);

  // Rubber band: reel the field back towards the player.
  const gap = playerProgress - car.progress;
  if (gap > 500) targetSpeed *= 1.06;
  else if (gap < -500) targetSpeed *= 0.94;

  if (speed < targetSpeed) input.up = true;
  else if (speed > targetSpeed + 25) input.down = true;

  // Drift the hairpin when it is tight and we are quick.
  if (bend > 0.0016 && speed > 300 && Math.abs(diff) > 0.25) input.drift = true;
  return input;
}
