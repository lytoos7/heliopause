// HELIOPAUSE — keyboard and mouse state, mapped to the 1280x800 canvas space.
(function () {
  'use strict';
  const H = (window.Heliopause = window.Heliopause || {});

  const GAME_KEYS = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyU', 'KeyM', 'KeyE',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight',
    'Digit1', 'Digit2', 'Escape', 'KeyP', 'Enter',
  ]);

  class InputManager {
    constructor(canvas) {
      this.canvas = canvas;
      this.down = new Set();
      this.pressed = new Set();
      this.mouse = { x: 0, y: 0, down: false };
      this.clicks = [];
      this.bindEvents();
    }
    bindEvents() {
      window.addEventListener('keydown', (e) => {
        if (GAME_KEYS.has(e.code)) e.preventDefault();
        if (!e.repeat) this.pressed.add(e.code);
        this.down.add(e.code);
      });
      window.addEventListener('keyup', (e) => {
        this.down.delete(e.code);
      });
      window.addEventListener('blur', () => {
        this.down.clear();
      });
      this.canvas.addEventListener('mousemove', (e) => {
        const p = this.getMouseCanvasPos(e);
        this.mouse.x = p.x;
        this.mouse.y = p.y;
      });
      this.canvas.addEventListener('mousedown', (e) => {
        this.mouse.down = true;
        const p = this.getMouseCanvasPos(e);
        this.clicks.push({ x: p.x, y: p.y });
      });
      window.addEventListener('mouseup', () => {
        this.mouse.down = false;
      });
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    isDown(code) {
      return this.down.has(code);
    }
    wasPressed(code) {
      return this.pressed.has(code);
    }
    getMouseCanvasPos(e) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * H.TUNING.canvasW,
        y: ((e.clientY - rect.top) / rect.height) * H.TUNING.canvasH,
      };
    }
    consumeClick() {
      return this.clicks.length > 0 ? this.clicks.shift() : null;
    }
    endFrame() {
      this.pressed.clear();
    }
  }

  H.InputManager = InputManager;
})();
