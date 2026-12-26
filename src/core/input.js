// Ввод: клавиатура, мышь, pointer lock + drag-фолбэк обзора.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.lookDX = 0;
    this.lookDY = 0;
    this.wheel = 0;
    this.locked = false;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.enabled = false; // активен ли геймплей (для обзора)
    this.canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('pointerlockchange', this._onLockChange);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.onMouseDown = null;
    this.onWheel = null;
    this.onAction = null;
    this.onLockLost = null;
  }

  _onMouseDown = (e) => {
    this.dragging = true;
    this.lastX = e.clientX; this.lastY = e.clientY;
    if (this.onMouseDown) this.onMouseDown(e.button, e);
    if (this.enabled && e.button === 0 && document.pointerLockElement !== this.canvas) {
      this.requestLock();
    }
  };
  _onMouseUp = () => { this.dragging = false; };
  _onMouseMove = (e) => {
    if (!this.enabled) return;
    if (document.pointerLockElement === this.canvas) {
      this.lookDX += e.movementX || 0;
      this.lookDY += e.movementY || 0;
    } else if (this.dragging) {
      const dx = e.clientX - this.lastX, dy = e.clientY - this.lastY;
      this.lastX = e.clientX; this.lastY = e.clientY;
      this.lookDX += dx * 1.4;
      this.lookDY += dy * 1.4;
    }
  };
  _onKeyDown = (e) => {
    const code = e.code;
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (!e.repeat) {
      this.keys.add(code);
      if (this.onAction) this.onAction(code, e);
    }
  };
  _onKeyUp = (e) => { this.keys.delete(e.code); };
  _onBlur = () => { this.keys.clear(); this.dragging = false; };
  _onWheel = (e) => {
    e.preventDefault();
    this.wheel += Math.sign(e.deltaY);
    if (this.onWheel) this.onWheel(Math.sign(e.deltaY));
  };
  _onLockChange = () => {
    const was = this.locked;
    this.locked = document.pointerLockElement === this.canvas;
    if (!this.locked && this.releasing) {
      this.releasing = false;
      if (this.enabled) this.requestLock();
      return;
    }
    if (was && !this.locked && this.onLockLost) this.onLockLost();
  };

  requestLock() {
    if (document.pointerLockElement === this.canvas) return;
    try {
      const p = this.canvas.requestPointerLock && this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* ignore */ }
  }
  exitLock() {
    if (document.pointerLockElement === this.canvas) {
      // Событие приходит асинхронно и может застать уже закрытый диалог.
      this.releasing = true;
      try { document.exitPointerLock(); } catch (e) { this.releasing = false; }
    }
  }
  consumeLook() {
    const d = { dx: this.lookDX, dy: this.lookDY };
    this.lookDX = 0; this.lookDY = 0;
    return d;
  }
  consumeWheel() {
    const w = this.wheel; this.wheel = 0; return w;
  }
  reset() {
    this.keys.clear();
    this.lookDX = 0; this.lookDY = 0; this.wheel = 0; this.dragging = false;
  }
  isDown(code) { return this.keys.has(code); }
}
