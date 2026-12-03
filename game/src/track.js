// The circuit: a closed Catmull-Rom spline through the control points,
// sampled into a dense polyline with cumulative distance, curvature and
// fast closest-point queries. Everything about "where am I on track"
// lives here.

import { TRACK_HALF_WIDTH, TRACK_POINTS, TRACK_SAMPLES_PER_SEGMENT } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 *
    (2 * p1[0] +
      (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y =
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

export class Track {
  constructor(points = TRACK_POINTS, halfWidth = TRACK_HALF_WIDTH) {
    this.halfWidth = halfWidth;
    this.controlPoints = points;
    this.samples = [];
    const n = points.length;
    for (let i = 0; i < n; i++) {
      const p0 = points[(i - 1 + n) % n];
      const p1 = points[i];
      const p2 = points[(i + 1) % n];
      const p3 = points[(i + 2) % n];
      for (let k = 0; k < TRACK_SAMPLES_PER_SEGMENT; k++) {
        const [x, y] = catmullRom(p0, p1, p2, p3, k / TRACK_SAMPLES_PER_SEGMENT);
        this.samples.push({ x, y, angle: 0, dist: 0, curvature: 0 });
      }
    }
    // Cumulative distance along the loop.
    let total = 0;
    const m = this.samples.length;
    for (let i = 0; i < m; i++) {
      const a = this.samples[i];
      const b = this.samples[(i + 1) % m];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const seg = Math.hypot(dx, dy);
      a.angle = Math.atan2(dy, dx);
      a.dist = total;
      total += seg;
    }
    this.length = total;
    // Curvature from the turn between neighbouring sample angles.
    for (let i = 0; i < m; i++) {
      const prev = this.samples[(i - 1 + m) % m];
      const next = this.samples[(i + 1) % m];
      let turn = next.angle - prev.angle;
      while (turn > Math.PI) turn -= 2 * Math.PI;
      while (turn < -Math.PI) turn += 2 * Math.PI;
      const segLen = Math.max(1, next.dist - prev.dist + (next.dist < prev.dist ? total : 0));
      this.samples[i].curvature = turn / segLen;
    }
    // Coarse index for closest-point lookups: every 16th sample.
    this.coarseStride = 16;
  }

  // Point + heading at distance s along the lap (wraps).
  pointAt(s) {
    const len = this.length;
    let d = ((s % len) + len) % len;
    // Binary search on cumulative distance.
    let lo = 0;
    let hi = this.samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.samples[mid].dist <= d) lo = mid;
      else hi = mid - 1;
    }
    const a = this.samples[lo];
    const b = this.samples[(lo + 1) % this.samples.length];
    const span = (b.dist - a.dist + len) % len || 1;
    const t = Math.min(1, Math.max(0, (d - a.dist) / span));
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: a.angle,
      curvature: a.curvature,
      dist: d,
    };
  }

  // Closest point on the centreline to (x, y): { s, dist, side, angle }.
  // side is +1 left of travel direction, -1 right.
  closest(x, y) {
    const m = this.samples.length;
    let best = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < m; i += this.coarseStride) {
      const s = this.samples[i];
      const d2 = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
    // Refine around the coarse winner.
    for (let k = -this.coarseStride; k <= this.coarseStride; k++) {
      const i = (best + k + m) % m;
      const s = this.samples[i];
      const d2 = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
    const p = this.samples[best];
    const dx = x - p.x;
    const dy = y - p.y;
    const dist = Math.sqrt(bestD2);
    const cross = Math.cos(p.angle) * dy - Math.sin(p.angle) * dx;
    return { s: p.dist, dist, side: cross >= 0 ? 1 : -1, angle: p.angle };
  }

  isOffTrack(x, y) {
    return this.closest(x, y).dist > this.halfWidth;
  }

  // Sharpness ahead of s: max |curvature| over the next `ahead` units.
  curvatureAhead(s, ahead) {
    let max = 0;
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const c = Math.abs(this.pointAt(s + (ahead * i) / steps).curvature);
      if (c > max) max = c;
    }
    return max;
  }

  // Start-line pose: point 0 of the loop, facing along the track.
  startPose() {
    const p = this.pointAt(0);
    return { x: p.x, y: p.y, angle: p.angle };
  }
}
