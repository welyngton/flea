// Epílogo: a câmera se afasta do salto final até revelar onde estávamos.
import { hair } from './render.js';
import { rng } from './level.js';
import { clamp } from './world.js';
const TAU = Math.PI * 2;
const ease = (k) => { k = clamp(k, 0, 1); return k * k * k * (k * (k * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;

// Unidades de palco: a cena inteira cabe em ~900x900, com a cartola em (0,120).
const TIP = [150, -205];
const TAIL = [[56, 60], [150, 20], [205, -110], TIP];      // Bézier da cauda
const bez = (k) => { const q = 1 - k, [a, b, c, d] = TAIL; return [0, 1].map((i) => q ** 3 * a[i] + 3 * q * q * k * b[i] + 3 * q * k * k * c[i] + k ** 3 * d[i]); };

export class Ending {
  constructor(r) {
    this.r = r; this.t = 0; this.done = false;
    const R = rng(9); this.furs = [];
    for (let i = 0; i < 1500; i++) {                       // mais fios perto da ponta
      const k = 1 - R() ** 2.4 * 0.96, [x, y] = bez(k), [x2, y2] = bez(Math.min(1, k + 0.01)), [x1, y1] = bez(Math.max(0, k - 0.01));
      const a = Math.atan2(y2 - y1, x2 - x1), s = R() < 0.5 ? -1 : 1, w = (17 - 13 * k ** 4) * (0.2 + 0.8 * R());
      const o = a + s * (0.35 + R() * 0.6), l = 5 + R() * 9;
      this.furs.push({ x: x + Math.cos(a + (s * Math.PI) / 2) * w, y: y + Math.sin(a + (s * Math.PI) / 2) * w, a: o, l, w: 0.5 + R() * 0.9, b: (R() - 0.5) * 0.7 });
    }
  }
  update(dt) { this.t += dt; if (this.t > 27) this.done = true; }

  // A pulga: um ponto que salta da cauda, passa diante do gato e pousa no laço.
  dotPos() {
    const t = this.t;
    if (t < 15.5) { const k = clamp(t / 15.5, 0, 1); return [TIP[0] + 9 + k * 6 + Math.sin(t * 0.5) * 0.6, TIP[1] - 5 - Math.sin(k * 2.2) * 16]; }
    const hop = (a, b, h, k) => { k = clamp(k, 0, 1); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k) - h * 4 * k * (1 - k)]; };
    const A = [TIP[0] + 15, TIP[1] - 17.9], B = [26, -62], C = [0, -196];
    if (t < 17.2) return hop(A, B, 46, (t - 15.5) / 1.7);
    if (t < 18.4) return B;
    if (t < 19.6) return hop(B, C, 60, (t - 18.4) / 1.2);
    return C;
  }

  draw() {
    const { r, t } = this, c = r.c, W = r.cv.width, H = r.cv.height, base = Math.min(W / 520, H / 720);
    const z = Math.exp(lerp(Math.log(46), 0, ease((t - 1.2) / 13.5))), k = base * z;
    const [fx, fy] = this.dotPos(), m = ease((t - 6) / 9);
    const cx = lerp(fx - 1.5, 0, m), cy = lerp(fy + 1.5, H > W ? -90 : -22, m);
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    c.setTransform(k, 0, 0, k, W / 2 - cx * k, H / 2 - cy * k);
    this.stage(c, W / k, H / k, cx, cy, z);
    this.magician(c, t); this.table(c); this.cat(c, t, z); this.hat(c);
    this.gloves(c); this.crowd(c, W / k);
    // Cteno
    const R = Math.max(1.5, 0.11 * z) / z * 1.0;
    if (z > 7) this.flea(c, fx, fy, t); else { r.light(c, fx, fy, 9, 0.9); c.fillStyle = '#fff'; c.beginPath(); c.arc(fx, fy, R, 0, TAU); c.fill(); }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = r.vig; c.globalAlpha = 0.75; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
    c.save(); c.globalAlpha = 0.5; c.translate(-Math.random() * 160, -Math.random() * 160); c.fillStyle = r.grain; c.fillRect(0, 0, W + 160, H + 160); c.restore();
    const wh = clamp(1 - t / 2.2, 0, 1); if (wh) { c.fillStyle = `rgba(255,255,255,${wh})`; c.fillRect(0, 0, W, H); }
    const bk = clamp((t - 24) / 2.4, 0, 1); if (bk) { c.fillStyle = `rgba(0,0,0,${bk})`; c.fillRect(0, 0, W, H); }
  }

  flea(c, x, y, t) {
    c.save(); c.translate(x, y); c.rotate(Math.sin(t * 0.9) * 0.5 - 0.3); c.scale(0.022, 0.022);
    c.fillStyle = c.strokeStyle = '#000'; c.lineCap = 'round';
    c.lineWidth = 3; for (const s of [0, 1]) { c.beginPath(); c.moveTo(-2, 4); c.lineTo(-9, 1 + s * 5); c.lineTo(-13 - s * 2, 9 + s * 4); c.stroke(); }
    c.lineWidth = 2; c.beginPath(); c.moveTo(1, 0); c.lineTo(7, -4); c.lineTo(11, -9); c.moveTo(0, 0); c.lineTo(8, 2); c.stroke();
    c.beginPath(); c.ellipse(-1, 1, 5, 6, -0.3, 0, TAU); c.fill(); c.beginPath(); c.arc(2, -8, 6, 0, TAU); c.fill();
    c.beginPath(); for (let i = 0; i < 6; i++) { const a = -0.9 - i * 0.42; hair(c, 2 + Math.cos(a) * 4, -8 + Math.sin(a) * 4, 2 + Math.cos(a) * 8, -8 + Math.sin(a) * 8, 1 + Math.cos(a) * 13, -8 + Math.sin(a) * 13, 2.8); } c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(3.6, -8, 1.2, 1.7, 0, 0, TAU); c.ellipse(6.6, -8, 1.1, 1.6, 0, 0, TAU); c.fill(); c.restore();
  }

  stage(c, vw, vh, cx, cy, z) {
    const X = cx - vw / 2, Y = cy - vh / 2, g = c.createRadialGradient(20, -150, 20, 10, -110, 560);
    g.addColorStop(0, '#f7f7f7'); g.addColorStop(0.35, '#c9c9c9'); g.addColorStop(0.68, '#5e5e5e'); g.addColorStop(1, '#111');
    c.fillStyle = g; c.fillRect(X, Y, vw, vh);
    if (z > 24) return;
    c.save(); c.globalAlpha = clamp((24 - z) / 14, 0, 1);
    const f = c.createLinearGradient(0, -760, 0, 300); f.addColorStop(0, 'rgba(255,255,255,.55)'); f.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = f; c.beginPath(); c.moveTo(-40, -900); c.lineTo(40, -900); c.lineTo(360, 420); c.lineTo(-360, 420); c.fill();
    for (const s of [-1, 1]) for (let i = 0; i < 14; i++) {  // cortinas
      const x = s * (390 + i * 62), q = c.createLinearGradient(x - 34, 0, x + 34, 0); q.addColorStop(0, '#060606'); q.addColorStop(0.5, i ? '#1c1c1c' : '#343434'); q.addColorStop(1, '#030303');
      c.fillStyle = q; c.beginPath(); c.moveTo(x - 36, -1400); c.lineTo(x + 36, -1400); c.quadraticCurveTo(x + 40 + s * 12, 0, x + 34, 1400); c.lineTo(x - 34, 1400); c.quadraticCurveTo(x - 40 + s * 12, 0, x - 36, -1400); c.fill();
    }
    c.fillStyle = '#0a0a0a'; c.fillRect(-1600, 392, 3200, 1400);
    c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.ellipse(0, 408, 270, 20, 0, 0, TAU); c.fill();
    c.restore();
  }

  magician(c, t) {
    const up = ease((t - 17.3) / 0.5) * (1 - ease((t - 22) / 0.8)), look = clamp((t - 16) / 1.5, 0, 1);
    const dk = '#0d0d0d', suit = c.createLinearGradient(-170, 0, 170, 0);
    suit.addColorStop(0, '#2c2c2c'); suit.addColorStop(0.35, '#6a6a6a'); suit.addColorStop(0.7, '#565656'); suit.addColorStop(1, '#242424');
    c.fillStyle = suit; c.beginPath();                      // fraque
    c.moveTo(-34, -206); c.bezierCurveTo(-90, -188, -146, -186, -150, -120); c.lineTo(-122, 40); c.lineTo(-128, 420); c.lineTo(128, 420); c.lineTo(122, 40); c.lineTo(150, -120); c.bezierCurveTo(146, -186, 90, -188, 34, -206); c.fill();
    c.fillStyle = '#e9e9e9'; c.beginPath(); c.moveTo(-30, -208); c.lineTo(30, -208); c.lineTo(16, 60); c.lineTo(-16, 60); c.fill();
    c.fillStyle = '#383838'; c.beginPath(); c.moveTo(-34, -206); c.lineTo(-62, -120); c.lineTo(-12, 70); c.closePath(); c.moveTo(34, -206); c.lineTo(62, -120); c.lineTo(12, 70); c.closePath(); c.fill();
    c.save(); c.translate(0, -268); c.rotate(0.05 * look);
    c.fillStyle = '#d6d6d6'; c.fillRect(-17, 30, 34, 40);
    c.beginPath(); c.ellipse(0, 0, 40, 52, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(-41, 2, 7, 12, 0, 0, TAU); c.ellipse(41, 2, 7, 12, 0, 0, TAU); c.fill();
    const sh = c.createLinearGradient(-42, 0, 42, 0); sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(0.45, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.4)'); c.fillStyle = sh; c.beginPath(); c.ellipse(0, 0, 40, 52, 0, 0, TAU); c.fill();
    c.fillStyle = dk; c.beginPath(); c.moveTo(-42, -4); c.bezierCurveTo(-50, -72, 50, -74, 42, -4); c.bezierCurveTo(36, -34, 14, -40, 0, -30); c.bezierCurveTo(-14, -40, -36, -34, -42, -4); c.fill();
    c.beginPath(); c.moveTo(0, 20); c.bezierCurveTo(14, 12, 24, 22, 40, 10); c.bezierCurveTo(34, 30, 14, 32, 0, 25); c.bezierCurveTo(-14, 32, -34, 30, -40, 10); c.bezierCurveTo(-24, 22, -14, 12, 0, 20); c.fill();
    c.beginPath(); c.moveTo(-5, 40); c.lineTo(5, 40); c.lineTo(0, 58); c.fill();
    for (const s of [-1, 1]) {
      c.strokeStyle = dk; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(s * 8, -14 - up * 7); c.quadraticCurveTo(s * 17, -21 - up * 9, s * 26, -13 - up * 6); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(s * 16, -3, 7, 4 + up * 3, 0, 0, TAU); c.fill(); c.fillStyle = dk; c.beginPath(); c.arc(s * 16 + lerp(0, t < 18.4 ? 2 : 0, look), -1 + look * 2, 3, 0, TAU); c.fill();
    }
    c.restore();
    c.fillStyle = dk; c.beginPath(); c.moveTo(0, -196); c.lineTo(-30, -210); c.lineTo(-30, -180); c.closePath(); c.moveTo(0, -196); c.lineTo(30, -210); c.lineTo(30, -180); c.closePath(); c.fill(); c.beginPath(); c.arc(0, -196, 6, 0, TAU); c.fill();
    // braços até a cartola
    for (const s of [-1, 1]) {
      const g = c.createLinearGradient(s * 90, 0, s * 210, 0); g.addColorStop(0, '#4c4c4c'); g.addColorStop(1, '#262626');
      c.fillStyle = g; c.beginPath(); c.moveTo(s * 112, -172); c.bezierCurveTo(s * 160, -166, s * 176, -110, s * 186, -20); c.bezierCurveTo(s * 196, 60, s * 196, 90, s * 128, 176); c.lineTo(s * 100, 140); c.bezierCurveTo(s * 142, 90, s * 144, 60, s * 134, 20); c.lineTo(s * 116, -90); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(s * 116, -92); c.lineTo(s * 134, 20); c.stroke();
      c.fillStyle = '#f2f2f2'; c.save(); c.translate(s * 114, 158); c.rotate(s * 0.75); c.fillRect(-20, -5, 40, 10); c.restore();
    }
  }

  table(c) {
    const g = c.createLinearGradient(0, 270, 0, 430); g.addColorStop(0, '#8d8d8d'); g.addColorStop(1, '#2a2a2a');
    c.fillStyle = g; c.beginPath(); c.moveTo(-228, 272); c.lineTo(228, 272); c.lineTo(240, 430); c.lineTo(-240, 430); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; for (let i = -7; i <= 7; i++) { c.beginPath(); c.moveTo(i * 30, 284); c.quadraticCurveTo(i * 31 + 6, 350, i * 32, 430); c.stroke(); }
    c.fillStyle = '#b5b5b5'; c.beginPath(); c.ellipse(0, 272, 230, 15, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(8, 276, 112, 10, 0, 0, TAU); c.fill();
  }

  cat(c, t, z) {
    c.save(); c.fillStyle = c.strokeStyle = '#000';
    const X = [], n = 40; for (let i = 0; i <= n; i++) X.push(bez(i / n));
    c.lineCap = 'round'; for (let i = 1; i <= n; i++) { c.lineWidth = 2 * (17 - 13 * (i / n) ** 4); c.beginPath(); c.moveTo(...X[i - 1]); c.lineTo(...X[i]); c.stroke(); }
    c.beginPath(); for (const f of this.furs) hair(c, f.x, f.y, f.x + Math.cos(f.a) * f.l * 0.6, f.y + Math.sin(f.a) * f.l * 0.6, f.x + Math.cos(f.a + f.b) * f.l, f.y + Math.sin(f.a + f.b) * f.l, f.w); c.fill();
    if (z < 26) {
      const hx = 0, hy = -4, tilt = ease((t - 16.4) / 0.6) * 0.12 - ease((t - 18.5) / 0.5) * 0.12, flick = t > 17.2 && t < 18.3 ? Math.abs(Math.sin(t * 17)) : 0;
      c.beginPath(); c.moveTo(-72, 120); c.bezierCurveTo(-72, 0, 72, 0, 72, 120); c.fill();
      c.translate(hx, hy); c.rotate(tilt);
      c.beginPath(); c.ellipse(0, 0, 62, 51, 0, 0, TAU); c.fill();
      for (const s of [-1, 1]) { const f = s > 0 ? flick * 9 : 0; c.beginPath(); c.moveTo(s * 58, -16); c.quadraticCurveTo(s * 60 + f, -60, s * (50 + f), -82 + f); c.quadraticCurveTo(s * 26, -66, s * 12, -46); c.fill(); c.fillStyle = '#3a3a3a'; c.beginPath(); c.moveTo(s * 49, -34); c.lineTo(s * (47 + f * 0.8), -66 + f); c.lineTo(s * 27, -48); c.fill(); c.fillStyle = '#000'; }
      c.beginPath(); for (let i = 0; i < 90; i++) { const a = (i / 90) * TAU, l = 7 + ((i * 7) % 5); hair(c, Math.cos(a) * 59, Math.sin(a) * 48, Math.cos(a) * 64, Math.sin(a) * 53, Math.cos(a + 0.09) * (61 + l), Math.sin(a + 0.09) * (50 + l), 4); } c.fill();
      // olhos: abrem quando a pulga já é só um ponto
      const op = ease((t - 12.6) / 1.1) * (Math.abs(t - 17) < 0.11 || Math.abs(t - 20.4) < 0.12 || Math.abs(t - 20.9) < 0.12 ? 0.08 : 1);
      const [dx, dy] = this.dotPos(), an = Math.atan2(dy - hy, dx - hx);
      for (const s of [-1, 1]) {
        if (op > 0.02) {
          this.r.light(c, s * 25, -4, 40, 0.45 * op); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(s * 25, -4, 15, 13 * op, s * 0.14, 0, TAU); c.fill();
          c.fillStyle = '#000'; c.beginPath(); c.ellipse(s * 25 + Math.cos(an) * 6, -4 + Math.sin(an) * 4 * op, 4.6, 10 * op, 0, 0, TAU); c.fill();
        }
        c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.1; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(s * 16, 21 + i * 4); c.quadraticCurveTo(s * 52, 14 + i * 9, s * 92, 20 + i * 15); c.stroke(); }
      }
      c.fillStyle = '#8a8a8a'; c.beginPath(); c.moveTo(-6, 12); c.lineTo(6, 12); c.lineTo(0, 19); c.fill();
      c.strokeStyle = '#8a8a8a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-11, 26); c.quadraticCurveTo(-5, 31, 0, 20); c.quadraticCurveTo(5, 31, 11, 26); c.stroke();
    }
    c.restore();
  }

  hat(c) {
    const g = c.createLinearGradient(-100, 0, 100, 0); g.addColorStop(0, '#050505'); g.addColorStop(0.3, '#3b3b3b'); g.addColorStop(0.5, '#161616'); g.addColorStop(1, '#020202');
    c.fillStyle = g; c.beginPath(); c.moveTo(-84, 96); c.bezierCurveTo(-74, 170, -80, 230, -92, 268); c.quadraticCurveTo(0, 296, 92, 268); c.bezierCurveTo(80, 230, 74, 170, 84, 96); c.fill();
    c.fillStyle = '#565656'; c.beginPath(); c.moveTo(-83, 108); c.quadraticCurveTo(0, 134, 83, 108); c.lineTo(78, 142); c.quadraticCurveTo(0, 168, -78, 142); c.fill();
    c.fillStyle = '#0c0c0c'; c.beginPath(); c.moveTo(-128, 82); c.bezierCurveTo(-110, 124, 110, 124, 128, 82); c.bezierCurveTo(104, 100, -104, 100, -128, 82); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-128, 82); c.bezierCurveTo(-104, 101, 104, 101, 128, 82); c.stroke();
    c.fillStyle = '#000'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 34, 94, 17, 13, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.2; for (const o of [-5, 5]) { c.beginPath(); c.moveTo(s * 34 + o, 97); c.lineTo(s * 34 + o, 105); c.stroke(); } }
  }
  gloves(c) {
    for (const s of [-1, 1]) {
      c.fillStyle = '#f2f2f2'; c.beginPath(); c.ellipse(s * 100, 160, 21, 26, s * 0.5, 0, TAU); c.fill(); c.lineCap = 'round'; c.strokeStyle = '#f2f2f2'; c.lineWidth = 12;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(s * 98, 146 + i * 11); c.lineTo(s * (60 - i * 1), 152 + i * 12); c.stroke(); }
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.4; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(s * 92, 152 + i * 11.4); c.lineTo(s * 58, 158 + i * 12); c.stroke(); }
    }
  }
  crowd(c, vw) {
    const base = (this.r.cv.height / Math.min(this.r.cv.width / 520, this.r.cv.height / 720)) / 2 + (this.r.cv.height > this.r.cv.width ? -90 : -22);
    c.fillStyle = '#000'; const n = Math.ceil(vw / 74 / 2) + 1; if (n > 60) return;
    for (let i = -n; i <= n; i++) { const h = ((i * 37) % 11 + 11) % 11, y = base - 34 + h * 2.4; c.beginPath(); c.arc(i * 74 + h, y, 25, 0, TAU); c.fill(); c.beginPath(); c.ellipse(i * 74 + h, y + 62, 48, 42, 0, 0, TAU); c.fill(); }
    c.fillRect(-vw, base + 46, vw * 2, 900);
  }
}
