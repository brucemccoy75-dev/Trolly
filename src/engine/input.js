// Two actions: STOP (hold) and JUMP (tap / hold). Touch zones + keyboard.
export class Input {
  constructor(stopEl, jumpEl, canvas = null) {
    this.canvas = canvas;
    this.tap = null; // last pointer-down position in canvas pixels, for menus; consumed by consumeTap()
    this.stop = false;
    this.jump = false;
    this._jumpPressed = false; // edge, consumed each frame
    this._anyPressed = false;
    this.touched = false;
    const pointers = new Map(); // pointerId -> 'stop' | 'jump'

    const press = (which) => {
      if (which === 'stop') { this.stop = true; stopEl.classList.add('held'); }
      else { if (!this.jump) this._jumpPressed = true; this.jump = true; jumpEl.classList.add('held'); }
      this._anyPressed = true;
    };
    const release = (which) => {
      if (which === 'stop') { this.stop = false; stopEl.classList.remove('held'); }
      else { this.jump = false; jumpEl.classList.remove('held'); }
    };

    const zoneFor = (el, which) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.touched = true;
        pointers.set(e.pointerId, which);
        if (this.canvas) {
          const r = this.canvas.getBoundingClientRect();
          this.tap = { x: (e.clientX - r.left) / r.width * this.canvas.width, y: (e.clientY - r.top) / r.height * this.canvas.height };
        }
        press(which);
      });
      const up = (e) => {
        const w = pointers.get(e.pointerId);
        if (!w) return;
        pointers.delete(e.pointerId);
        // only release if no other pointer still holds that zone
        if (![...pointers.values()].includes(w)) release(w);
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
    };
    zoneFor(stopEl, 'stop');
    zoneFor(jumpEl, 'jump');
    window.addEventListener('blur', () => { pointers.clear(); release('stop'); release('jump'); });

    const keyMap = (code) => {
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || code === 'KeyK' || code === 'Enter') return 'jump';
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowDown' || code === 'KeyS' || code === 'KeyJ') return 'stop';
      return null;
    };
    const keys = new Set();
    const typing = (e) => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    window.addEventListener('keydown', (e) => {
      if (typing(e)) return; // a text field (the high score name entry) owns the keyboard
      const w = keyMap(e.code);
      if (!w) return;
      e.preventDefault();
      if (keys.has(e.code)) return;
      keys.add(e.code);
      press(w);
    });
    window.addEventListener('keyup', (e) => {
      if (typing(e)) return;
      const w = keyMap(e.code);
      if (!w) return;
      keys.delete(e.code);
      if (![...keys].some(k => keyMap(k) === w) && ![...pointers.values()].includes(w)) release(w);
    });
  }

  // Returns true once per press of JUMP.
  consumeJumpPress() { const p = this._jumpPressed; this._jumpPressed = false; return p; }
  consumeAnyPress() { const p = this._anyPressed; this._anyPressed = false; return p; }
  consumeTap() { const t = this.tap; this.tap = null; return t; }
}
