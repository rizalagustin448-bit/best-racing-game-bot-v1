// World rendering: ocean, island, volcano, the circuit itself, cars,
// camera. The camera follows the player with a lookahead and a zoom
// that keeps a bend of the track readable in one frame.

import { BOOST_PADS, CAR_LENGTH, CAR_WIDTH, CONFIG, TRACK_HALF_WIDTH } from './config.js';

export class Renderer {
  constructor(canvas, track) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.track = track;
    this.camX = 0;
    this.camY = 0;
    this.zoom = 0.62;
    this.shake = 0;
    this.island = this.buildIsland();
  }

  // Static island art, drawn once to an offscreen canvas: ocean, sand,
  // grass, volcano cone, lava crater and the lava river the bridge
  // crosses. Redrawing it every frame would cost the budget.
  buildIsland() {
    const c = document.createElement('canvas');
    c.width = 2800;
    c.height = 1900;
    const g = c.getContext('2d');
    // Ocean.
    const ocean = g.createLinearGradient(0, 0, 2800, 1900);
    ocean.addColorStop(0, '#1971c2');
    ocean.addColorStop(0.5, '#1864ab');
    ocean.addColorStop(1, '#0b4d8f');
    g.fillStyle = ocean;
    g.fillRect(0, 0, 2800, 1900);
    // Wave rings.
    g.strokeStyle = 'rgba(255,255,255,0.10)';
    g.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.ellipse(1400, 950, 1180 + i * 90, 760 + i * 60, 0, 0, Math.PI * 2);
      g.stroke();
    }
    // Sand ring.
    g.fillStyle = '#e9c46a';
    g.beginPath();
    g.ellipse(1400, 950, 1230, 810, 0, 0, Math.PI * 2);
    g.fill();
    // Grass.
    g.fillStyle = '#5aa843';
    g.beginPath();
    g.ellipse(1400, 950, 1160, 745, 0, 0, Math.PI * 2);
    g.fill();
    // Grass mottling.
    g.fillStyle = 'rgba(0,0,0,0.06)';
    for (let i = 0; i < 260; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random());
      const x = 1400 + Math.cos(a) * r * 1100;
      const y = 950 + Math.sin(a) * r * 700;
      g.beginPath();
      g.arc(x, y, 14 + Math.random() * 30, 0, Math.PI * 2);
      g.fill();
    }
    // Volcano cone, centre-north of the island.
    const cone = g.createRadialGradient(1400, 830, 60, 1400, 830, 430);
    cone.addColorStop(0, '#3d2c29');
    cone.addColorStop(0.55, '#5c3d33');
    cone.addColorStop(1, '#6d4a3a');
    g.fillStyle = cone;
    g.beginPath();
    g.ellipse(1400, 830, 430, 330, 0, 0, Math.PI * 2);
    g.fill();
    // Lava crater.
    const lava = g.createRadialGradient(1400, 830, 10, 1400, 830, 150);
    lava.addColorStop(0, '#ffd43b');
    lava.addColorStop(0.5, '#ff6b35');
    lava.addColorStop(1, '#c22525');
    g.fillStyle = lava;
    g.beginPath();
    g.ellipse(1400, 830, 150, 105, 0, 0, Math.PI * 2);
    g.fill();
    // Lava river flowing south from the crater to the sea.
    g.strokeStyle = '#ff6b35';
    g.lineWidth = 34;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(1400, 920);
    g.bezierCurveTo(1460, 1080, 1330, 1240, 1420, 1420);
    g.bezierCurveTo(1470, 1520, 1440, 1620, 1450, 1740);
    g.stroke();
    g.strokeStyle = '#ffd43b';
    g.lineWidth = 16;
    g.beginPath();
    g.moveTo(1400, 920);
    g.bezierCurveTo(1460, 1080, 1330, 1240, 1420, 1420);
    g.bezierCurveTo(1470, 1520, 1440, 1620, 1450, 1740);
    g.stroke();
    return c;
  }

  updateCamera(player, dt, zoomOverride) {
    const look = 0.35;
    const tx = player.x + Math.cos(player.angle) * 130 * look + player.vx * 0.12;
    const ty = player.y + Math.sin(player.angle) * 130 * look + player.vy * 0.12;
    const k = 1 - Math.exp(-5 * dt);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
    const speedRatio = Math.min(1, Math.abs(player.speed) / 545);
    const targetZoom = zoomOverride ?? 0.66 - speedRatio * 0.1;
    this.zoom += (targetZoom - this.zoom) * (1 - Math.exp(-3 * dt));
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.2);
  }

  // Convert world -> screen for HUD helpers (minimap uses its own map).
  worldToScreen(x, y) {
    const { width, height } = this.canvas;
    const sx = (x - this.camX) * this.zoom + width / 2 + (this.shake > 0 ? (Math.random() - 0.5) * this.shake * 14 : 0);
    const sy = (y - this.camY) * this.zoom + height / 2 + (this.shake > 0 ? (Math.random() - 0.5) * this.shake * 14 : 0);
    return [sx, sy];
  }

  draw(state) {
    const { ctx, canvas } = this;
    const { track, cars, particles, race } = state;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    const w = canvas.width;
    const h = canvas.height;
    ctx.translate(w / 2, h / 2);
    ctx.scale(this.zoom, this.zoom);
    const shx = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 16 : 0;
    const shy = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 16 : 0;
    ctx.translate(-this.camX + shx, -this.camY + shy);

    // Island.
    ctx.drawImage(this.island, 0, 0);
    this.drawTrack(ctx, track);
    particles.draw(ctx);
    // Cars, slowest first so the leader draws on top.
    const ordered = [...cars].sort((a, b) => a.progress - b.progress);
    for (const car of ordered) this.drawCar(ctx, car);
    ctx.restore();

    // Speed streaks at high speed: the frame itself shows velocity.
    const player = cars.find((c) => c.isPlayer);
    if (player && Math.abs(player.speed) > 430 && race.phase === 'racing') {
      const ratio = (Math.abs(player.speed) - 430) / 115;
      ctx.save();
      ctx.globalAlpha = ratio * 0.35;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 320 + Math.random() * 260;
        const x = w / 2 + Math.cos(a) * r;
        const y = h / 2 + Math.sin(a) * r;
        const len = 26 + Math.random() * 40;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawTrack(ctx, track) {
    const pts = track.samples;
    const n = pts.length;
    // Asphalt: a stroked centreline, round joins, exact road width.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i <= n; i++) ctx.lineTo(pts[i % n].x, pts[i % n].y);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#343a40';
    ctx.lineWidth = TRACK_HALF_WIDTH * 2;
    ctx.stroke();
    // Edge lines.
    ctx.strokeStyle = '#f8f9fa';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const p = pts[i % n];
      const nx = Math.cos(p.angle + Math.PI / 2);
      const ny = Math.sin(p.angle + Math.PI / 2);
      const x = p.x + nx * (TRACK_HALF_WIDTH - 5);
      const y = p.y + ny * (TRACK_HALF_WIDTH - 5);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const p = pts[i % n];
      const nx = Math.cos(p.angle + Math.PI / 2);
      const ny = Math.sin(p.angle + Math.PI / 2);
      const x = p.x - nx * (TRACK_HALF_WIDTH - 5);
      const y = p.y - ny * (TRACK_HALF_WIDTH - 5);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    // Centre dashes.
    ctx.strokeStyle = 'rgba(248,249,250,0.35)';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 34]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i <= n; i++) ctx.lineTo(pts[i % n].x, pts[i % n].y);
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    // Red/white curbs where the road bends hard.
    for (let i = 0; i < n; i += 2) {
      const p = pts[i];
      if (Math.abs(p.curvature) < 0.0009) continue;
      const q = pts[(i + 2) % n];
      const side = p.curvature > 0 ? 1 : -1;
      const nx = Math.cos(p.angle + Math.PI / 2) * side;
      const ny = Math.sin(p.angle + Math.PI / 2) * side;
      ctx.strokeStyle = Math.floor(i / 4) % 2 === 0 ? '#e03131' : '#f8f9fa';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(p.x + nx * (TRACK_HALF_WIDTH + 2), p.y + ny * (TRACK_HALF_WIDTH + 2));
      ctx.lineTo(q.x + nx * (TRACK_HALF_WIDTH + 2), q.y + ny * (TRACK_HALF_WIDTH + 2));
      ctx.stroke();
    }
    ctx.restore();

    // Start / finish: a checkered band across the road at s = 0.
    const start = track.pointAt(0);
    const rows = 2;
    const cols = 8;
    const bandW = TRACK_HALF_WIDTH * 2;
    const cellW = bandW / cols;
    const cellH = 11;
    ctx.save();
    ctx.translate(start.x, start.y);
    ctx.rotate(start.angle);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f8f9fa' : '#111111';
        ctx.fillRect(-TRACK_HALF_WIDTH + c * cellW, -cellH + r * cellH, cellW, cellH);
      }
    }
    ctx.restore();

    // Boost pads: cyan chevrons on the asphalt.
    for (const pad of BOOST_PADS) {
      const centre = track.pointAt(pad.at * track.length);
      ctx.save();
      ctx.translate(centre.x, centre.y);
      ctx.rotate(centre.angle);
      ctx.fillStyle = 'rgba(34,184,207,0.85)';
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(-14 + k * 34, -26);
        ctx.lineTo(10 + k * 34, 0);
        ctx.lineTo(-14 + k * 34, 26);
        ctx.lineTo(-2 + k * 34, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawCar(ctx, car) {
    const spec = car.spec;
    ctx.save();
    ctx.translate(car.x, car.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(3, 5, CAR_LENGTH / 2, CAR_WIDTH / 2 + 1, car.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(car.angle);
    // Body.
    ctx.fillStyle = spec.color;
    ctx.beginPath();
    const L = CAR_LENGTH / 2;
    const W = CAR_WIDTH / 2;
    ctx.moveTo(L, -W + 5);
    ctx.lineTo(L - 6, -W);
    ctx.lineTo(-L + 4, -W);
    ctx.lineTo(-L, -W + 5);
    ctx.lineTo(-L, W - 5);
    ctx.lineTo(-L + 4, W);
    ctx.lineTo(L - 6, W);
    ctx.lineTo(L, W - 5);
    ctx.closePath();
    ctx.fill();
    // Stripe.
    ctx.fillStyle = spec.stripe;
    ctx.fillRect(-L + 6, -3, L * 2 - 12, 6);
    // Roof / cockpit.
    ctx.fillStyle = 'rgba(20,24,30,0.92)';
    if (spec.roof === 'spoiler') {
      ctx.beginPath();
      ctx.ellipse(-2, 0, 9, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = spec.stripe;
      ctx.fillRect(-L - 1, -W - 1, 4, W * 2 + 2);
    } else if (spec.roof === 'fin') {
      ctx.beginPath();
      ctx.ellipse(1, 0, 10, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = spec.stripe;
      ctx.beginPath();
      ctx.moveTo(2, -W + 2);
      ctx.lineTo(10, 0);
      ctx.lineTo(2, W - 2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Number on the roof.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(spec.number), 0, 0.5);
    // Boost flame.
    if (car.boostTimer > 0) {
      ctx.fillStyle = '#ff922b';
      ctx.beginPath();
      ctx.moveTo(-L, -6);
      ctx.lineTo(-L - 16 - Math.random() * 10, 0);
      ctx.lineTo(-L, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Player marker: a small amber triangle above the car.
    if (car.isPlayer) {
      ctx.save();
      ctx.translate(car.x, car.y - 34);
      ctx.fillStyle = '#ffb300';
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(-7, -4);
      ctx.lineTo(7, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}
