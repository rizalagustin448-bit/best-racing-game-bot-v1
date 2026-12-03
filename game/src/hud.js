// HUD and screens: lap counter, speed readout, position, minimap, race
// timer, countdown lights, banners, title and results. The interface
// stays off the road — everything sits in the frame's corners.

import { CONFIG } from './config.js';

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function drawHud(ctx, state) {
  const { race, cars, track, canvas } = state;
  const player = cars.find((c) => c.isPlayer);
  const w = canvas.width;
  const h = canvas.height;

  // Top-left: lap + race time.
  panel(ctx, 16, 14, 218, 74);
  ctx.fillStyle = '#868e96';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('LAP', 32, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${Math.min(player.lap, CONFIG.laps)} / ${CONFIG.laps}`, 32, 66);
  ctx.fillStyle = '#868e96';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('TIME', 132, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(formatTime(race.raceTime), 132, 60);
  if (player.bestLap !== null) {
    ctx.fillStyle = '#69db7c';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(`BEST ${formatTime(player.bestLap)}`, 132, 80);
  }

  // Top-right: position + field.
  panel(ctx, w - 234, 14, 218, 74);
  ctx.fillStyle = '#868e96';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('POSITION', w - 218, 36);
  ctx.fillStyle = '#ffb300';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${race.positionOf(player)} / ${cars.length}`, w - 218, 66);
  ctx.fillStyle = '#868e96';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('LAST LAP', w - 118, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(player.lastLapTime === null ? '--:--.---' : formatTime(player.lastLapTime), w - 118, 58);

  // Bottom-right: speed, big and legible at a glance.
  panel(ctx, w - 234, h - 104, 218, 88);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(player.speedKmh()), w - 76, h - 44);
  ctx.fillStyle = '#868e96';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('km/h', w - 30, h - 44);
  // Speed bar.
  const ratio = Math.min(1, Math.abs(player.speed) / 660);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(w - 218, h - 30, 186, 8);
  ctx.fillStyle = ratio > 0.85 ? '#ff6b35' : '#22b8cf';
  ctx.fillRect(w - 218, h - 30, 186 * ratio, 8);
  ctx.textAlign = 'left';
  if (player.drifting) {
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('DRIFT!', w - 218, h - 40);
  }

  // Bottom-left: minimap — the whole circuit in one glance.
  drawMinimap(ctx, state, 16, h - 168, 220, 148);

  // Centre banners.
  if (race.banner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, race.bannerLife);
    ctx.fillStyle = race.bannerColor || '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(race.banner, w / 2, 150);
    ctx.restore();
  }
  if (player.offTrack && race.phase === 'racing') {
    ctx.fillStyle = '#ffa94d';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — SLOWING DOWN', w / 2, h - 130);
  }

  // Countdown lights.
  if (race.phase === 'countdown') {
    const lights = 3;
    const lit = 3 - Math.floor(race.countdown / (race.countdownTotal / 3));
    for (let i = 0; i < lights; i++) {
      const x = w / 2 + (i - 1) * 64;
      const y = 220;
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, Math.PI * 2);
      ctx.fillStyle = i < lit ? '#ff6b6b' : 'rgba(255,255,255,0.25)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GET READY', w / 2, 280);
  }
  if (race.phase === 'go') {
    ctx.save();
    ctx.globalAlpha = Math.min(1, race.goLife);
    ctx.fillStyle = '#69db7c';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GO!', w / 2, 260);
    ctx.restore();
  }
  ctx.textAlign = 'left';
}

function drawMinimap(ctx, state, x, y, w, h) {
  const { track, cars } = state;
  panel(ctx, x, y, w, h);
  const pts = track.samples;
  const minX = 400;
  const maxX = 2450;
  const minY = 450;
  const maxY = 1600;
  const sx = (w - 24) / (maxX - minX);
  const sy = (h - 24) / (maxY - minY);
  const s = Math.min(sx, sy);
  const ox = x + 12 + ((w - 24) - (maxX - minX) * s) / 2;
  const oy = y + 12 + ((h - 24) - (maxY - minY) * s) / 2;
  const map = (px, py) => [ox + (px - minX) * s, oy + (py - minY) * s];
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...map(pts[0].x, pts[0].y));
  for (let i = 1; i < pts.length; i++) ctx.lineTo(...map(pts[i].x, pts[i].y));
  ctx.closePath();
  ctx.strokeStyle = '#868e96';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#f8f9fa';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Start line tick.
  const start = track.pointAt(0);
  const [sx0, sy0] = map(start.x, start.y);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx0 - 3, sy0 - 3, 6, 6);
  // Cars as dots; the player is amber and bigger.
  for (const car of cars) {
    const [cx, cy] = map(car.x, car.y);
    ctx.fillStyle = car.spec.color;
    ctx.beginPath();
    ctx.arc(cx, cy, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = '#868e96';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('CINDER ISLAND CIRCUIT', x + 10, y + h - 8);
}

// Title screen: the whole island behind, title, controls, START button.
// Returns the START button rect for click handling.
export function drawTitle(ctx, state) {
  const { canvas } = state;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = 'rgba(8,12,18,0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb300';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('ASHFALL GP', w / 2, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Volcano Island Circuit  ·  3 laps  ·  8 racers', w / 2, 244);
  ctx.fillStyle = '#ced4da';
  ctx.font = '16px sans-serif';
  ctx.fillText('Brake early, drift the hairpin, ride the boost pads — and stay off the lava.', w / 2, 278);
  // Controls.
  ctx.fillStyle = '#868e96';
  ctx.font = '15px sans-serif';
  ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → steer    SPACE drift    P pause    M mute', w / 2, 330);
  // Start button.
  const bw = 260;
  const bh = 64;
  const bx = w / 2 - bw / 2;
  const by = 380;
  ctx.fillStyle = '#ff6b35';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('START RACE', w / 2, by + 41);
  ctx.fillStyle = '#868e96';
  ctx.font = '13px sans-serif';
  ctx.fillText('or press ENTER', w / 2, by + 92);
  ctx.textAlign = 'left';
  return { x: bx, y: by, w: bw, h: bh };
}

// Results screen: the finishing order with times.
export function drawResults(ctx, state) {
  const { canvas, race } = state;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = 'rgba(8,12,18,0.72)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb300';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('RACE COMPLETE', w / 2, 130);
  const order = race.results;
  const rowH = 40;
  const tableY = 180;
  const tableW = 560;
  const tx = w / 2 - tableW / 2;
  panel(ctx, tx, tableY - 14, tableW, order.length * rowH + 52);
  ctx.font = 'bold 18px sans-serif';
  order.forEach((entry, i) => {
    const y = tableY + 22 + i * rowH;
    const isPlayer = entry.car.isPlayer;
    ctx.fillStyle = isPlayer ? '#ffb300' : '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}`, tx + 24, y);
    ctx.fillStyle = entry.car.spec.color;
    ctx.fillRect(tx + 52, y - 13, 16, 16);
    ctx.fillStyle = isPlayer ? '#ffb300' : '#e9ecef';
    ctx.fillText(`${entry.car.spec.name}  #${entry.car.spec.number}`, tx + 80, y);
    ctx.textAlign = 'right';
    ctx.fillText(
      entry.time === null ? 'DNF' : i === 0 ? formatTime(entry.time) : `+${(entry.time - order[0].time).toFixed(3)}`,
      tx + tableW - 24,
      y,
    );
    ctx.textAlign = 'left';
  });
  const playerPlace = order.findIndex((e) => e.car.isPlayer) + 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    playerPlace === 1 ? 'YOU WIN — champion of Cinder Island!' : `You finished P${playerPlace} of ${order.length}`,
    w / 2,
    tableY + order.length * rowH + 72,
  );
  const bw = 260;
  const bh = 56;
  const bx = w / 2 - bw / 2;
  const by = tableY + order.length * rowH + 108;
  ctx.fillStyle = '#ff6b35';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('RACE AGAIN  (R)', w / 2, by + 36);
  ctx.textAlign = 'left';
  return { x: bx, y: by, w: bw, h: bh };
}

// Pause overlay.
export function drawPaused(ctx, canvas) {
  ctx.fillStyle = 'rgba(8,12,18,0.6)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2 - 10);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#ced4da';
  ctx.fillText('P to resume  ·  R to restart  ·  M to mute', canvas.width / 2, canvas.height / 2 + 28);
  ctx.textAlign = 'left';
}
