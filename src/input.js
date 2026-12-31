// Teclado, toque e controle físico viram a mesma coisa: direção + salto.
export class Input {
  constructor(area, stickEl, jumpEl) {
    this.keys = new Set(); this.kind = matchMedia('(pointer: coarse)').matches ? 'touch' : 'key';
    this.tap = false; this.jumpEdge = false; this.stick = null; this.jumps = new Set(); this.stickEl = stickEl; this.jumpEl = jumpEl; this.padPrev = false;
    const J = ['Space', 'KeyZ', 'KeyK', 'KeyX', 'Enter'];
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button')) return;
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
      if (e.repeat) return; this.kind = 'key'; this.keys.add(e.code);
      if (J.includes(e.code)) this.jumpEdge = true;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.endAll(); });
    this.jumpKeys = J;
    area.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault(); this.kind = 'touch';
      const r = area.getBoundingClientRect(); try { area.setPointerCapture(e.pointerId); } catch { /* ok */ }
      if (e.clientX - r.left < r.width * 0.5 && !this.stick) { this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }; this.show(); }
      else { this.jumps.add(e.pointerId); this.jumpEdge = true; jumpEl.classList.add('on'); }
    });
    area.addEventListener('pointermove', (e) => {
      const s = this.stick; if (s?.id !== e.pointerId) return; const R = 46; let dx = e.clientX - s.x0, dy = e.clientY - s.y0; const m = Math.hypot(dx, dy);
      if (m > R) { s.x0 += dx * (1 - R / m); s.y0 += dy * (1 - R / m); dx *= R / m; dy *= R / m; }   // a base segue o polegar
      s.x = dx / R; s.y = dy / R; this.show();
    });
    const up = (e) => { if (this.stick?.id === e.pointerId) { this.stick = null; this.show(); } this.jumps.delete(e.pointerId); if (!this.jumps.size) jumpEl.classList.remove('on'); };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) area.addEventListener(n, up);
    area.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  endAll() { this.stick = null; this.jumps.clear(); this.jumpEl.classList.remove('on'); this.show(); }
  show() {
    const s = this.stick, el = this.stickEl; el.classList.toggle('on', !!s);
    if (s) { const r = el.parentElement.getBoundingClientRect(); el.style.left = `${s.x0 - r.left}px`; el.style.top = `${s.y0 - r.top}px`; el.style.bottom = 'auto'; el.firstElementChild.style.transform = `translate(${s.x * 30}px,${s.y * 30}px)`; }
    else { el.style.left = el.style.top = el.style.bottom = ''; el.firstElementChild.style.transform = ''; }
  }
  read() {
    const k = (...c) => c.some((q) => this.keys.has(q)); let x = (k('ArrowRight', 'KeyD') ? 1 : 0) - (k('ArrowLeft', 'KeyA') ? 1 : 0), y = (k('ArrowDown', 'KeyS') ? 1 : 0) - (k('ArrowUp', 'KeyW') ? 1 : 0);
    let jump = this.jumps.size > 0 || k(...this.jumpKeys);
    if (this.stick) { const s = this.stick; if (Math.abs(s.x) > 0.25) x = s.x; if (Math.abs(s.y) > 0.45) y = s.y; }
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
    if (pad) {
      const b = (i) => pad.buttons[i]?.pressed, ax = pad.axes[0] || 0, ay = pad.axes[1] || 0; if (Math.abs(ax) > 0.25) x = ax; if (Math.abs(ay) > 0.45) y = ay;
      if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = -1; if (b(13)) y = 1; const j = b(0) || b(1); if (j && !this.padPrev) { this.jumpEdge = true; this.kind = 'pad'; } this.padPrev = j; jump ||= j;
      this.start = b(9) && !this.startPrev; this.startPrev = b(9);
    } else this.start = false;
    return { x, y, jump };
  }
  take() { const j = this.jumpEdge; this.jumpEdge = false; return j; }
}
