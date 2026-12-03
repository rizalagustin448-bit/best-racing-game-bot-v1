// Race orchestration: title → countdown → racing → results. Owns the
// clock, the positions, the banners and the finish order. The cars do
// the driving; this file decides what the race means.

import { CARS, CONFIG, COUNTDOWN_SECONDS, FINISH_WAIT_AFTER_PLAYER } from './config.js';
import { Car } from './car.js';
import { aiInput } from './ai.js';

export class Race {
  constructor(track) {
    this.track = track;
    this.phase = 'title';
    this.cars = CARS.map((spec, i) => new Car(track, spec, i));
    this.player = this.cars.find((c) => c.isPlayer);
    this.raceTime = 0;
    this.countdown = COUNTDOWN_SECONDS;
    this.countdownTotal = COUNTDOWN_SECONDS;
    this.goLife = 0;
    this.banner = null;
    this.bannerLife = 0;
    this.bannerColor = '#ffffff';
    this.results = [];
    this.finishTimer = null;
    this.events = [];
    this.paused = false;
    this.lastBeep = 4;
  }

  get phaseName() {
    return this.phase;
  }

  startRace() {
    for (const car of this.cars) car.reset();
    this.raceTime = 0;
    this.countdown = COUNTDOWN_SECONDS;
    this.lastBeep = 4;
    this.phase = 'countdown';
    this.results = [];
    this.finishTimer = null;
    this.banner = null;
    this.bannerLife = 0;
    this.goLife = 0;
  }

  toTitle() {
    this.phase = 'title';
    for (const car of this.cars) car.reset();
    this.raceTime = 0;
    this.results = [];
  }

  positionOf(car) {
    const order = [...this.cars].sort((a, b) => b.progress - a.progress);
    return order.indexOf(car) + 1;
  }

  sortedField() {
    return [...this.cars].sort((a, b) => b.progress - a.progress);
  }

  showBanner(text, color, life = 2.2) {
    this.banner = text;
    this.bannerColor = color;
    this.bannerLife = life;
  }

  update(dt, input, audio) {
    if (this.paused) return;
    if (this.bannerLife > 0) this.bannerLife -= dt;
    if (this.goLife > 0) this.goLife -= dt;

    if (this.phase === 'countdown') {
      this.countdown -= dt;
      const light = Math.ceil(this.countdown / (this.countdownTotal / 3));
      if (light !== this.lastBeep && light > 0) {
        this.lastBeep = light;
        if (audio) audio.countdownBeep(false);
      }
      if (this.countdown <= 0) {
        this.phase = 'go';
        this.goLife = 1.1;
        if (audio) {
          audio.countdownBeep(true);
          audio.startMusic();
        }
      }
      return;
    }
    if (this.phase === 'go') {
      // Lights out: the cars hold for the GO banner, then launch.
      if (this.goLife <= 0) this.phase = 'racing';
      return;
    }
    if (this.phase === 'racing') {
      this.raceTime += dt;
      this.driveCars(dt, audio);
      this.checkFinish(dt, audio);
      return;
    }
    if (this.phase === 'results') {
      // Cars coast; nothing to drive.
      for (const car of this.cars) {
        if (!car.finished) car.update(dt, { up: false, down: true, left: false, right: false, drift: false }, this.raceTime, this.events);
        else car.update(dt, { up: false, down: false, left: false, right: false, drift: false }, this.raceTime, this.events);
      }
    }
  }

  driveCars(dt, audio) {
    this.events.length = 0;
    for (const car of this.cars) {
      let input;
      if (car.isPlayer) {
        input = {
          up: this.playerInput.up,
          down: this.playerInput.down,
          left: this.playerInput.left,
          right: this.playerInput.right,
          drift: this.playerInput.drift,
        };
      } else {
        input = aiInput(car, this.track, this.raceTime, this.player.progress);
      }
      car.update(dt, input, this.raceTime, this.events);
    }
    this.handleEvents(audio);
  }

  handleEvents(audio) {
    for (const ev of this.events) {
      if (ev.type === 'lap' && ev.car.isPlayer) {
        if (ev.lap === CONFIG.laps) this.showBanner('FINAL LAP', '#ffd43b', 2.4);
        else this.showBanner(`LAP ${ev.lap}`, '#ffffff', 1.6);
      }
      if (ev.type === 'boost' && ev.car.isPlayer && audio) audio.boost();
      if (ev.type === 'finish' && ev.car.isPlayer && audio) audio.fanfare();
    }
  }

  checkFinish(dt, audio) {
    if (this.player.finished && this.finishTimer === null) {
      this.finishTimer = FINISH_WAIT_AFTER_PLAYER;
      const place = this.positionOf(this.player);
      this.showBanner(place === 1 ? 'YOU WIN!' : `P${place} — FINISH`, place === 1 ? '#69db7c' : '#ffffff', 3);
    }
    if (this.finishTimer !== null) this.finishTimer -= dt;
    const allFinished = this.cars.every((c) => c.finished);
    if (allFinished || (this.finishTimer !== null && this.finishTimer <= 0)) {
      this.finishRace(audio);
    }
  }

  finishRace(audio) {
    this.phase = 'results';
    if (audio) audio.stopMusic();
    const finished = this.cars.filter((c) => c.finished).sort((a, b) => a.finishTime - b.finishTime);
    const unfinished = this.cars.filter((c) => !c.finished).sort((a, b) => b.progress - a.progress);
    this.results = [
      ...finished.map((car) => ({ car, time: car.finishTime })),
      ...unfinished.map((car) => ({ car, time: null })),
    ];
  }
}
