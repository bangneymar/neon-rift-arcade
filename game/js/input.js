// NEON RIFT — keyboard and mouse input. The ship answers in the same
// frame: held keys are read every update, and presses (flip, confirm,
// restart) are edges consumed exactly once.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 640, y: 400, inside: false, down: false, clicked: false, movedAt: 0 };
    this.lastDevice = 'keyboard';

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.keys.add(event.code);
      this.pressed.add(event.code);
      this.lastDevice = 'keyboard';
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });

    canvas.addEventListener('pointermove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * 1280;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * 800;
      this.mouse.inside = true;
      this.mouse.movedAt = performance.now();
      this.lastDevice = 'mouse';
    });
    canvas.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.mouse.down = true;
      this.mouse.clicked = true;
      this.lastDevice = 'mouse';
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * 1280;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * 800;
    });
    window.addEventListener('pointerup', () => {
      this.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  beginFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  // Thrust direction from keys; zero when nothing is held.
  thrustVector() {
    let x = 0;
    let y = 0;
    if (this.isDown('ArrowLeft') || this.isDown('KeyA')) x -= 1;
    if (this.isDown('ArrowRight') || this.isDown('KeyD')) x += 1;
    if (this.isDown('ArrowUp') || this.isDown('KeyW')) y -= 1;
    if (this.isDown('ArrowDown') || this.isDown('KeyS')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.sqrt(2);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  wantsFlip() {
    return this.wasPressed('Space') || this.mouse.clicked;
  }

  wantsConfirm() {
    return this.wasPressed('Enter') || this.mouse.clicked;
  }

  wantsRestart() {
    return this.wasPressed('KeyR') || this.wasPressed('Enter') || this.mouse.clicked;
  }
}
