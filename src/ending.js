// Epílogo: a câmera se afasta do último pelo até revelar onde estávamos.
import { hair, strand } from './render.js';
import { rng } from './level.js';
import { clamp } from './world.js';
const TAU = Math.PI * 2;
const ease = (k) => { k = clamp(k, 0, 1); return k * k * k * (k * (k * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;

// Coordenadas em pixels da ilustração (1536x2048).
const IW = 1536, IH = 2048;
const TAIL = [[918, 1105], [950, 1030], [985, 960], [1002, 890], [998, 832], [972, 798], [940, 793], [915, 806], [903, 830]];
const CAT_EYES = [[644, 1178], [735, 1178]], MAGE_EYES = [[692, 532], [821, 529]];
const ROOT = [968, 797], TIP = [979, 764];                 // o pelo de onde Cteno saltou
const END = 40;

export class Ending {
  constructor(r) {
    this.r = r; this.t = 0; this.done = false;
    this.img = Ending.art;
    // curva suave da cauda e seus fios
    const P = this.curve = []; for (let i = 0; i < TAIL.length - 1; i++) for (let j = 0; j < 10; j++) {
      const a = TAIL[Math.max(0, i - 1)], b = TAIL[i], c = TAIL[i + 1], d = TAIL[Math.min(TAIL.length - 1, i + 2)], k = j / 10;
      P.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * k + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * k * k + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * k ** 3)));
    }
    const R = rng(12); this.furs = [];
    for (let i = 0; i < 2600; i++) {
      const f = R() ** 0.75 * (P.length - 2), n = Math.floor(f), a = P[n], b = P[n + 1], an = Math.atan2(b[1] - a[1], b[0] - a[0]), s = R() < 0.5 ? -1 : 1, w = this.rad(f / P.length) * (0.55 + 0.5 * R());
      const x = lerp(a[0], b[0], f - n) + Math.cos(an + s * 1.57) * w, y = lerp(a[1], b[1], f - n) + Math.sin(an + s * 1.57) * w, o = an + s * (0.25 + R() * 0.65), l = 7 + R() * 14;
      this.furs.push([x, y, o, l, 0.7 + R() * 1.1, (R() - 0.5) * 0.7]);
    }
  }
  rad(k) { return 27 - 12 * k ** 2; }
  update(dt) { this.t += dt; if (this.t > END) this.done = true; }

  // Cteno: paira no salto, pousa na aba, some no escuro atrás do ombro.
  pos() {
    const t = this.t, hop = (a, b, h, k) => [lerp(a[0], b[0], clamp(k, 0, 1)), lerp(a[1], b[1], clamp(k, 0, 1)) - h * 4 * clamp(k, 0, 1) * (1 - clamp(k, 0, 1))];
    const A = [TIP[0] + 5.5, TIP[1] - 5], B = [1010, 700], C = [838, 1196], D = [1130, 700];
    if (t < 21) { const k = ease(t / 21); return [lerp(A[0], B[0], k), lerp(A[1], B[1], k)]; }
    if (t < 23.4) return hop(B, C, 60, (t - 21) / 2.4);
    if (t < 26.4) return C;
    return hop(C, D, 130, (t - 26.4) / 1.8);
  }

  draw() {
    const { r, t } = this, c = r.c, W = r.cv.width, H = r.cv.height, full = Math.min(W / 1160, H / 1420), min = Math.min(W, H);
    const k = Math.exp(lerp(Math.log(min / 22), Math.log(full), ease((t - 1.5) / 17))) * (1 + 0.07 * ease((t - 17) / 23));
    const V = min / k, m = ease((V - 60) / 900), [fx, fy] = this.pos();
    const cx = lerp(TIP[0] + 2, IW / 2, m), cy = lerp(TIP[1] + 2, W > H ? 905 : 960, m), real = ease((V - 150) / 330);
    const world = () => c.setTransform(k, 0, 0, k, W / 2 - cx * k, H / 2 - cy * k);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = '#030303'; c.fillRect(0, 0, W, H);

    if (real < 1) this.near(c, world, W, H, cx, cy, k, V);
    if (real > 0 && this.img?.ready) { world(); c.globalAlpha = real; c.imageSmoothingQuality = 'high'; c.drawImage(this.img.cv, 0, 0, IW, IH); c.globalCompositeOperation = 'lighter'; c.globalAlpha = real * 0.28; c.drawImage(this.img.cv, 0, 0, IW, IH); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    this.smoke(c, W, H, real);
    world();
    if (real > 0.6) this.alive(c, (real - 0.6) / 0.4);
    if (V < 260) this.flea(c, fx, fy, V);
    if (V > 120) { const a = clamp((V - 120) / 160, 0, 1) * (t > 28.1 ? clamp(1 - (t - 28.1) / 0.5, 0, 1) : 1); r.ember(c, fx, fy, 4.4 * clamp(V / 900, 0.3, 1), a, 3); }

    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = r.vig; c.globalAlpha = lerp(0.85, 0.4, real); c.fillRect(0, 0, W, H);
    c.save(); c.globalAlpha = 0.55; c.translate(-Math.random() * 160, -Math.random() * 160); c.fillStyle = r.grain; c.fillRect(0, 0, W + 160, H + 160); c.restore(); c.globalAlpha = 1;
    const bk = Math.max(clamp(1 - t / 1.1, 0, 1) * 0.6, ease((t - 35.5) / 4)); if (bk) { c.fillStyle = `rgba(0,0,0,${bk})`; c.fillRect(0, 0, W, H); }
  }

  // De perto: névoa, o raio e a floresta de pelos na ponta da cauda.
  near(c, world, W, H, cx, cy, k, V) {
    const { r, t } = this, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6f6f6f'); g.addColorStop(0.5, '#8d8d8d'); g.addColorStop(1, '#2a2a2a');
    c.globalAlpha = lerp(1, 0.35, clamp((V - 40) / 260, 0, 1)); c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
    world(); c.save(); c.translate(TIP[0], TIP[1]); c.rotate(0.05); const h = H / k * 1.4, w = Math.max(6, V * 0.09);
    c.globalAlpha = 0.8; c.drawImage(r.ray, -w * 4.5, -h, w * 9, h + w * 0.6); c.globalAlpha = 0.6; c.drawImage(r.ray, -w * 1.8, -h, w * 3.6, h + w * 0.6); c.globalAlpha = 1;
    c.restore(); r.light(c, TIP[0], TIP[1], V * 0.3, 0.55);
    c.fillStyle = '#000'; c.beginPath(); const P = this.curve, A = [], B = [];
    P.forEach((p, i) => { const q = P[Math.min(P.length - 1, i + 1)], o = P[Math.max(0, i - 1)], a = Math.atan2(q[1] - o[1], q[0] - o[0]), w0 = this.rad(i / P.length); A.push([p[0] + Math.sin(a) * w0, p[1] - Math.cos(a) * w0]); B.push([p[0] - Math.sin(a) * w0, p[1] + Math.cos(a) * w0]); });
    c.moveTo(...A[0]); A.forEach((p) => c.lineTo(...p)); B.reverse().forEach((p) => c.lineTo(...p)); c.fill();
    const e = P[P.length - 1]; c.beginPath(); c.arc(e[0], e[1], this.rad(1), 0, TAU); c.fill();
    c.beginPath(); for (const [x, y, a, l, wd, b] of this.furs) { if (Math.abs(x - cx) > W / k * 0.7 + 30 || Math.abs(y - cy) > H / k * 0.7 + 30) continue; const s = Math.sin(t * 0.9 + x) * 0.03; hair(c, x, y, x + Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.55, x + Math.cos(a + b + s) * l, y + Math.sin(a + b + s) * l, wd); } c.fill();
    const sn = Math.sin(t * 5) * Math.exp(-t * 0.9) * 1.6;   // o pelo ainda treme do salto
    c.beginPath(); strand(c, [[ROOT[0] - 3, ROOT[1] + 14], [ROOT[0] - 1, ROOT[1]], [ROOT[0] + 1.5, ROOT[1] - 14], [ROOT[0] + 5 + sn * 0.3, ROOT[1] - 25], [TIP[0], TIP[1] + sn]], 3, 0.16); c.fill();
  }

  smoke(c, W, H, real) {
    const { r, t } = this, m = Math.max(W, H), veil = Math.sin(clamp(real, 0, 1) * Math.PI) * 0.5;
    c.setTransform(1, 0, 0, 1, 0, 0); c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const s = m * (0.3 + 0.12 * Math.sin(i * 2.3)), x = W * (0.5 + 0.62 * Math.sin(i * 2.4 + t * 0.05)), y = H * (0.62 + 0.42 * Math.cos(i * 1.7 + t * 0.04)) - ((t * 6 + i * 40) % 90);
      c.globalAlpha = 0.045 + 0.02 * Math.sin(t * 0.5 + i) + veil * 0.25; c.drawImage(r.glow, x - s * 1.5, y - s * 0.6, s * 3, s * 1.2);
    }
    c.restore();
  }

  alive(c, a) {
    const { r, t } = this;
    // olhos do gato: brilham, piscam e acompanham
    const shut = [19.6, 24.2, 24.6, 30.5].some((q) => Math.abs(t - q) < 0.09);
    for (const [x, y] of CAT_EYES) {
      if (shut) { c.fillStyle = 'rgba(4,4,4,.96)'; c.beginPath(); c.ellipse(x, y, 20, 12, 0, 0, TAU); c.fill(); }
      else r.light(c, x, y, 46, a * (0.2 + 0.08 * Math.sin(t * 1.6)));
    }
    // o olhar do mago se acende quando Cteno pousa perto dele
    const e = ease((t - 28) / 1.6) * (1 - 0.4 * ease((t - 33) / 3)); if (e > 0) for (const [x, y] of MAGE_EYES) { c.globalAlpha = e * 0.7; c.drawImage(r.mist, x - 36, y - 30, 72, 60); r.light(c, x, y, 11, e * 0.75); }
    // selo que gira devagar na névoa
    c.save(); c.globalCompositeOperation = 'lighter'; c.translate(768, 480); c.lineWidth = 1.6;
    const q = a * (0.1 + 0.16 * e);
    for (const [R, n, d] of [[520, 9, 0.05], [452, 6, -0.07]]) {
      c.save(); c.rotate(t * d); c.strokeStyle = `rgba(230,230,230,${q})`; c.beginPath(); for (let i = 0; i < n; i++) { const o = (i / n) * TAU; c.moveTo(Math.cos(o) * R, Math.sin(o) * R); c.arc(0, 0, R, o, o + (TAU / n) * 0.72); } c.stroke(); c.restore();
    }
    c.restore();
  }

  flea(c, x, y, V) {
    const t = this.t, s = 0.024; c.save(); c.globalAlpha = clamp((260 - V) / 100, 0, 1); c.translate(x, y); c.rotate(Math.sin(t * 0.8) * 0.45 - 0.35); c.scale(s, s);
    c.fillStyle = c.strokeStyle = '#000'; c.lineCap = 'round';
    c.lineWidth = 3; for (const q of [0, 1]) { c.beginPath(); c.moveTo(-2, 4); c.lineTo(-9, 1 + q * 5); c.lineTo(-13 - q * 2, 9 + q * 4); c.stroke(); }
    c.lineWidth = 2; c.beginPath(); c.moveTo(1, 0); c.lineTo(7, -4); c.lineTo(11, -9); c.moveTo(0, 0); c.lineTo(8, 2); c.stroke();
    c.beginPath(); c.ellipse(-1, 1, 5, 6, -0.3, 0, TAU); c.fill(); c.beginPath(); c.arc(2, -8, 6, 0, TAU); c.fill();
    c.beginPath(); for (let i = 0; i < 6; i++) { const a = -0.9 - i * 0.42; hair(c, 2 + Math.cos(a) * 4, -8 + Math.sin(a) * 4, 2 + Math.cos(a) * 8, -8 + Math.sin(a) * 8, 1 + Math.cos(a) * 13, -8 + Math.sin(a) * 13, 2.8); } c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(3.6, -8, 1.2, 1.7, 0, 0, TAU); c.ellipse(6.6, -8, 1.1, 1.6, 0, 0, TAU); c.fill(); c.restore();
  }

  // Carrega a ilustração e dissolve as bordas no preto.
  static load() {
    const a = (Ending.art = { ready: false }), im = new Image();
    im.onload = () => {
      const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const c = cv.getContext('2d'); c.drawImage(im, 0, 0);
      c.globalCompositeOperation = 'destination-in';
      for (const [x, y] of [[im.width, 0], [0, im.height]]) { const g = c.createLinearGradient(0, 0, x, y); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.13, '#000'); g.addColorStop(0.87, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, im.width, im.height); }
      a.cv = cv; a.ready = true;
    };
    im.src = new URL('../art/magico.jpg', import.meta.url).href;
  }
}
