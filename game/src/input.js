// Keyboard + mouse input. Keys are read live each frame; mouse clicks
// are queued once so title and results buttons fire a single time.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.clickQueue = [];
    this.mouse = { x: 0, y: 0 };
    this.onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      this.keys.add(e.key.toLowerCase());
    };
    this.onKeyUp = (e) => {
      this.keys.delete(e.key.toLowerCase());
    };
    this.onMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
      this.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
    };
    this.onMouseDown = (e) => {
      this.onMouseMove(e);
      this.clickQueue.push({ x: this.mouse.x, y: this.mouse.y });
    };
    this.onTouchStart = (e) => {
      const t = e.touches[0];
      const rect = canvas.getBoundingClientRect();
      this.clickQueue.push({
        x: (t.clientX - rect.left) * (canvas.width / rect.width),
        y: (t.clientY - rect.top) * (canvas.height / rect.height),
      });
    };
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
  }

  get up() {
    return this.keys.has('arrowup') || this.keys.has('w');
  }

  get down() {
    return this.keys.has('arrowdown') || this.keys.has('s');
  }

  get left() {
    return this.keys.has('arrowleft') || this.keys.has('a');
  }

  get right() {
    return this.keys.has('arrowright') || this.keys.has('d');
  }

  get drift() {
    return this.keys.has(' ') || this.keys.has('shift');
  }

  pressed(key) {
    return this.keys.has(key.toLowerCase());
  }

  // One queued click, or null. Buttons consume it.
  takeClick() {
    return this.clickQueue.shift() || null;
  }

  clearClicks() {
    this.clickQueue.length = 0;
  }

  detach() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('touchstart', this.onTouchStart);
  }
}
