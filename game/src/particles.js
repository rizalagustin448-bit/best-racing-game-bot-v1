// Particles: drift smoke, wall sparks, boost flames, finish confetti,
// and the tyre marks a sliding car leaves on the asphalt.

import { makeRng } from './random.js';

export class Particles {
  constructor() {
    this.list = [];
    this.marks = [];
  }

  smoke(x, y, n = 1) {
    for (let i = 0; i < n; i++) {
      this.list.push({
        kind: 'smoke',
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 30,
        vy: (Math.random() - 0.5) * 30 - 12,
        life: 0.7,
        max: 0.7,
        size: 7 + Math.random() * 8,
      });
    }
  }

  sparks(x, y, n = 6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 220;
      this.list.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.35,
        max: 0.35,
        size: 2 + Math.random() * 2,
      });
    }
  }

  flame(x, y, angle, n = 3) {
    for (let i = 0; i < n; i++) {
      const back = angle + Math.PI + (Math.random() - 0.5) * 0.5;
      this.list.push({
        kind: 'flame',
        x: x + Math.cos(back) * 20,
        y: y + Math.sin(back) * 20,
        vx: Math.cos(back) * 140,
        vy: Math.sin(back) * 140,
        life: 0.28,
        max: 0.28,
        size: 5 + Math.random() * 6,
      });
    }
  }

  confetti(x, y, seed = 1) {
    const rng = makeRng(seed);
    const colors = ['#ffb300', '#e33f2f', '#2f7fe3', '#37b24d', '#f783ac', '#ffffff'];
    for (let i = 0; i < 160; i++) {
      const a = rng.next() * Math.PI * 2;
      const sp = 60 + rng.next() * 260;
      this.list.push({
        kind: 'confetti',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 80,
        life: 1.6 + rng.next(),
        max: 2.2,
        size: 3 + rng.next() * 4,
        color: colors[i % colors.length],
        spin: rng.range(-6, 6),
        rot: rng.next() * Math.PI,
      });
    }
  }

  tyreMark(x1, y1, x2, y2) {
    this.marks.push({ x1, y1, x2, y2, life: 5 });
    if (this.marks.length > 500) this.marks.shift();
  }

  update(dt) {
    for (const p of this.list) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke') {
        p.size += 14 * dt;
        p.vy -= 8 * dt;
      }
      if (p.kind === 'confetti') {
        p.vy += 160 * dt;
        p.rot += p.spin * dt;
      }
      if (p.kind === 'spark') {
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
    }
    this.list = this.list.filter((p) => p.life > 0);
    for (const m of this.marks) m.life -= dt;
    this.marks = this.marks.filter((m) => m.life > 0);
  }

  draw(ctx) {
    // Tyre marks first (under the cars).
    ctx.save();
    for (const m of this.marks) {
      ctx.globalAlpha = Math.min(0.5, m.life * 0.12);
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(m.x1, m.y1);
      ctx.lineTo(m.x2, m.y2);
      ctx.stroke();
    }
    ctx.restore();
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'smoke') {
        ctx.globalAlpha = a * 0.45;
        ctx.fillStyle = '#cfd4da';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.globalAlpha = a;
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else if (p.kind === 'flame') {
        ctx.globalAlpha = a;
        ctx.fillStyle = '#ff922b';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a + 1, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.globalAlpha = Math.min(1, a * 1.5);
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }
}
