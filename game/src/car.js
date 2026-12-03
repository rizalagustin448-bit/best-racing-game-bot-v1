// One race car: arcade top-down physics, wall clamping, boost pads,
// drift with a release boost, and lap counting with a mid-lap checkpoint
// so cutting the start line backwards never counts a lap.

import { BOOST_PADS, CAR_LENGTH, CAR_WIDTH, PHYSICS } from './config.js';

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

export class Car {
  constructor(track, spec, gridSlot) {
    this.track = track;
    this.spec = spec;
    this.isPlayer = !!spec.player;
    this.skill = spec.skill;
    this.gridSlot = gridSlot;
    this.reset();
  }

  reset() {
    const start = this.track.startPose();
    // Grid: 2 columns, 4 rows behind the line, 55 units apart.
    const col = this.gridSlot % 2;
    const row = Math.floor(this.gridSlot / 2);
    const back = 70 + row * 62;
    const side = (col === 0 ? -1 : 1) * 30;
    const nx = Math.cos(start.angle + Math.PI / 2);
    const ny = Math.sin(start.angle + Math.PI / 2);
    this.x = start.x - Math.cos(start.angle) * back + nx * side;
    this.y = start.y - Math.sin(start.angle) * back + ny * side;
    this.angle = start.angle;
    this.speed = 0;
    this.vx = 0;
    this.vy = 0;
    this.lap = 1;
    this.lapStartS = 0;
    this.s = this.track.closest(this.x, this.y).s;
    this.prevS = this.s;
    this.checkpoint = false;
    // Distance travelled since the grid: progress is this, not s, so
    // crossing the start line from the grid never drops it backwards.
    this.distance = 0;
    this.progress = 0;
    this.finished = false;
    this.finishTime = null;
    this.bestLap = null;
    this.lastLapTime = null;
    this.lapStartTime = 0;
    this.offTrack = false;
    this.drifting = false;
    this.driftTime = 0;
    this.driftCharge = 0;
    this.boostTimer = 0;
    this.boostPadCooldown = 0;
    this.scraping = false;
    this.lateralOffset = (this.gridSlot % 3 - 1) * 14;
    this.wrongWay = false;
  }

  // input: { up, down, left, right, drift } — booleans.
  update(dt, input, raceTime, events) {
    if (this.finished) {
      // Coast to a stop after the line.
      this.speed = Math.max(0, this.speed - PHYSICS.brake * dt * 0.6);
    } else {
      this.applyInput(dt, input, events);
    }
    this.integrate(dt, events);
    this.updateLap(raceTime, events);
  }

  applyInput(dt, input, events) {
    const p = PHYSICS;
    const speedRatio = Math.min(1, Math.abs(this.speed) / p.maxSpeed);
    const steerAuthority = 1 - (1 - p.steerAtSpeed) * speedRatio;

    this.drifting = !!input.drift && Math.abs(this.speed) > p.driftMinSpeed;
    if (this.drifting) {
      this.driftTime += dt;
      this.driftCharge = Math.min(1, this.driftTime / 0.9);
    } else if (this.driftCharge > 0.45 && this.driftTime > 0.3) {
      // Release a held drift: a short burst of speed.
      this.boostTimer = p.driftBoostTime;
      if (events) events.push({ type: 'driftBoost', car: this });
      this.driftCharge = 0;
      this.driftTime = 0;
    } else {
      this.driftCharge = 0;
      this.driftTime = 0;
    }

    let steer = 0;
    if (input.left) steer -= 1;
    if (input.right) steer += 1;
    const steerRate = p.steerRate * steerAuthority * (this.drifting ? p.driftSteerBoost : 1);
    this.angle += steer * steerRate * dt * (this.speed >= 0 ? 1 : -1);

    const maxSpeed = this.boostTimer > 0 ? p.boostPadMaxSpeed : p.maxSpeed;
    if (this.boostTimer > 0) this.boostTimer -= dt;

    if (input.up) {
      const cap = this.offTrack ? maxSpeed * p.offTrackMaxFactor : maxSpeed;
      this.speed = Math.min(cap, this.speed + p.accel * dt);
    } else if (input.down) {
      if (this.speed > 5) this.speed = Math.max(0, this.speed - p.brake * dt);
      else this.speed = Math.max(-p.maxReverse, this.speed - p.reverseAccel * dt);
    } else {
      // Coast: drag + rolling resistance.
      const drag = this.offTrack ? p.offTrackDrag : p.drag;
      this.speed -= this.speed * drag * dt;
      if (Math.abs(this.speed) < 2) this.speed = 0;
    }
    if (this.boostPadCooldown > 0) this.boostPadCooldown -= dt;
  }

  integrate(dt, events) {
    const p = PHYSICS;
    // Split velocity into forward and lateral parts; lateral grip bleeds
    // the slide away (much less while drifting or off track).
    const fx = Math.cos(this.angle);
    const fy = Math.sin(this.angle);
    const forward = this.vx * fx + this.vy * fy;
    let lx = this.vx - forward * fx;
    let ly = this.vy - forward * fy;
    const grip = this.drifting ? p.gripDrift : this.offTrack ? p.gripOffTrack : p.gripOnTrack;
    const decay = Math.exp(-grip * dt);
    lx *= decay;
    ly *= decay;
    const fwd = forward + (this.speed - forward) * (1 - Math.exp(-14 * dt));
    this.vx = fwd * fx + lx;
    this.vy = fwd * fy + ly;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Track position, walls and surface.
    const near = this.track.closest(this.x, this.y);
    this.offTrack = near.dist > this.track.halfWidth;
    this.scraping = false;
    const wallAt = this.track.halfWidth + CAR_WIDTH * 0.45;
    if (near.dist > wallAt) {
      // Push the car back inside the wall and scrub speed.
      const over = near.dist - wallAt;
      const nx = Math.cos(near.angle + Math.PI / 2) * near.side;
      const ny = Math.sin(near.angle + Math.PI / 2) * near.side;
      this.x -= nx * over;
      this.y -= ny * over;
      const intoWall = this.vx * nx + this.vy * ny;
      if (intoWall > 0) {
        this.vx -= nx * intoWall * 1.4;
        this.vy -= ny * intoWall * 1.4;
        this.speed *= p.wallSlow;
        this.scraping = true;
        if (events && intoWall > 60) events.push({ type: 'scrape', car: this });
      }
    }

    // Boost pads: crossing one fires once per pass.
    if (this.boostPadCooldown <= 0) {
      for (const pad of BOOST_PADS) {
        const padS = pad.at * this.track.length;
        const ds = Math.abs(((near.s - padS + this.track.length * 1.5) % this.track.length) - this.track.length / 2);
        if (ds < pad.length / 2 && near.dist < this.track.halfWidth) {
          this.speed = Math.min(PHYSICS.boostPadMaxSpeed, this.speed + PHYSICS.boostPadSpeed);
          this.boostTimer = Math.max(this.boostTimer, 0.6);
          this.boostPadCooldown = 2;
          if (events) events.push({ type: 'boost', car: this });
          break;
        }
      }
    }
    this.s = near.s;
  }

  updateLap(raceTime, events) {
    const len = this.track.length;
    // Distance travelled: the wrapped step along the loop, so progress
    // grows continuously through the start line and the grid alike.
    let ds = this.s - this.prevS;
    if (ds > len / 2) ds -= len;
    if (ds < -len / 2) ds += len;
    this.distance += ds;
    this.progress = this.distance;
    // Mid-lap checkpoint guards against start-line cutting.
    if (!this.checkpoint && this.s > len * 0.45 && this.s < len * 0.6) {
      this.checkpoint = true;
    }
    // Crossed the line forward (s wrapped from near the end to near 0).
    if (this.prevS > len * 0.9 && this.s < len * 0.1 && this.checkpoint) {
      this.checkpoint = false;
      const lapTime = raceTime - this.lapStartTime;
      this.lastLapTime = lapTime;
      if (this.bestLap === null || lapTime < this.bestLap) this.bestLap = lapTime;
      this.lap += 1;
      this.lapStartTime = raceTime;
      if (events) events.push({ type: 'lap', car: this, lap: this.lap, lapTime });
      if (this.lap > 3) {
        this.finished = true;
        this.finishTime = raceTime;
        if (events) events.push({ type: 'finish', car: this, time: raceTime });
      }
    }
    this.prevS = this.s;
    this.wrongWay = ds < -len * 0.25;
  }

  speedKmh() {
    return Math.round(Math.abs(this.speed) * 0.36);
  }
}
