// Desenho: silhuetas pretas sobre névoa clara, em camadas de pelos.
import { rng, CELL } from './level.js';
import { polePt, ropePt, vaultTip, leverTip, clamp } from './world.js';

const TAU = Math.PI * 2;
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const lerp = (a, b, t) => a + (b - a) * t;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Um fio: base larga, ponta fina, curvado por um ponto de controle.
export function hair(c, x0, y0, cx, cy, x1, y1, w) {
  const dx = cx - x0, dy = cy - y0, m = Math.hypot(dx, dy) || 1, nx = (-dy / m) * w * 0.5, ny = (dx / m) * w * 0.5;
  c.moveTo(x0 - nx, y0 - ny);
  c.quadraticCurveTo(cx - nx * 0.75, cy - ny * 0.75, x1, y1);
  c.quadraticCurveTo(cx + nx * 0.75, cy + ny * 0.75, x0 + nx, y0 + ny);
}
// Fio contínuo que passa por vários pontos, afinando de w0 a w1.
export function strand(c, P, w0, w1) {
  const A = [], B = [], n = P.length - 1;
  for (let i = 0; i <= n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, w = lerp(w0, w1, (i / n) ** 1.3) / 2;
    A.push([P[i][0] - (dy / m) * w, P[i][1] + (dx / m) * w]); B.push([P[i][0] + (dy / m) * w, P[i][1] - (dx / m) * w]);
  }
  const Q = [...A, ...B.reverse()]; c.moveTo(Q[0][0], Q[0][1]);
  for (let i = 1; i < Q.length; i++) { const p = Q[i - 1], q = Q[i]; c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
  c.closePath();
}
const bend = (x0, y0, cx, cy, x1, y1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const k = i / n, q = 1 - k; return [q * q * x0 + 2 * q * k * cx + k * k * x1, q * q * y0 + 2 * q * k * cy + k * k * y1]; });
// Vermelhos possíveis para vidas, gotas e pontos de descanso (?cor=claro|escuro|brasa)
export const REDS = {
  claro: { core: '255,176,166', mist: '255,92,82', off: '150,110,108', a: 0.62 },
  escuro: { core: '122,6,12', mist: '78,0,8', off: '46,30,32', a: 0.8 },
  brasa: { core: '255,120,104', mist: '168,8,18', off: '74,8,14', a: 0.72 },
};
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, a, b, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
function limb(c, pts, w0, w1) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = 1; i < pts.length; i++) {
    c.lineWidth = lerp(w0, w1, (i - 1) / Math.max(1, pts.length - 2));
    c.beginPath(); c.moveTo(pts[i - 1][0], pts[i - 1][1]); c.lineTo(pts[i][0], pts[i][1]); c.stroke();
  }
}
function knee(ax, ay, bx, by, l1, l2, side) {
  const dx = bx - ax, dy = by - ay, d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 1);
  const a = Math.atan2(dy, dx), k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  return [ax + Math.cos(a + k * side) * l1, ay + Math.sin(a + k * side) * l1];
}

const TW = 1500, TH = 760;
// Camada de pelos em baixa resolução: ampliada, vira desfoque de lente.
function furTile(seed, style, depth) {
  const q = [0.12, 0.22, 0.42][depth], cv = canvas(Math.round(TW * q), Math.round(TH * q)), c = cv.getContext('2d'), R = rng(seed);
  c.scale(cv.width / TW, cv.height / TH);
  c.fillStyle = '#000';
  const S = [
    { n: 26, h: [0.25, 0.62], w: [5, 14], lean: 90, top: 5 },
    { n: 15, h: [0.7, 1.2], w: [22, 70], lean: 160, top: 9 },
    { n: 30, h: [0.7, 1.25], w: [9, 34], lean: 110, top: 14 },
    { n: 26, h: [0.5, 1.1], w: [7, 26], lean: 330, top: 9 },
    { n: 22, h: [0.4, 1.1], w: [5, 20], lean: 220, top: 3 },
  ][style], k = [0.75, 1, 1.25][depth];
  const strand = (x, y0, y1, w, l) => {
    for (const o of [-TW, 0, TW]) { c.beginPath(); hair(c, x + o, y0, x + o + l * 0.1, lerp(y0, y1, 0.55), x + o + l, y1, w); c.fill(); }
  };
  const n = Math.round(S.n / k);
  for (let i = 0; i < n; i++) {
    const x = ((i + R()) / n) * TW, h = lerp(S.h[0], S.h[1], R()) * TH;
    strand(x, TH + 10, TH - h, lerp(S.w[0], S.w[1], R() ** 1.6) * k, (R() - 0.35) * S.lean);
  }
  for (let i = 0; i < S.top / k; i++) strand(R() * TW, -20, lerp(0.2, 0.75, R()) * TH, lerp(S.w[0], S.w[1], R()) * k, (R() - 0.5) * S.lean);
  const f = Math.round(150 / k);                          // penugem rente à pele
  for (let i = 0; i < f; i++) strand((i / f) * TW, TH + 5, TH - (30 + R() * 70) * k, 5 * k, (R() - 0.4) * 50);
  return cv;
}
function glowSprite(r, g = 255, rgb = `${g},${g},${g}`) {
  const cv = canvas(r * 2, r * 2), c = cv.getContext('2d'), gr = c.createRadialGradient(r, r, 0, r, r, r);
  for (const [k, a] of [[0, 1], [0.3, 0.5], [0.65, 0.13], [1, 0]]) gr.addColorStop(k, `rgba(${rgb},${a})`);
  c.fillStyle = gr; c.fillRect(0, 0, r * 2, r * 2); return cv;
}

export class Renderer {
  constructor(cv) {
    this.cv = cv; this.c = cv.getContext('2d', { alpha: false });
    this.tiles = []; this.glow = glowSprite(128); this.setRed(new URLSearchParams(location.search).get('cor'));
    this.parts = []; this.shake = 0; this.flash = 0; this.fade = 1; this.zoom = 1; this.q = 1;
    this.cam = { x: 0, y: 0 }; this.ref = 0; this.t = 0;
    // raio de luz com bordas suaves: gaussiana que se abre para cima
    this.ray = canvas(192, 256); { const q = this.ray.getContext('2d'), d = q.createImageData(192, 256); for (let y = 0; y < 256; y++) { const u = 1 - y / 255, w = 6 + u * 30, f = Math.min(1, u * 12) * (0.75 + 0.25 * (1 - u)); for (let x = 0; x < 192; x++) { const i = (y * 192 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = 190 * f * Math.exp(-(((x - 96) / w) ** 2)); } } q.putImageData(d, 0, 0); }
    const g = canvas(160, 160), gc = g.getContext('2d'), d = gc.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 26; }
    gc.putImageData(d, 0, 0); this.grain = this.c.createPattern(g, 'repeat');
    this.fore = [0, 1, 2].map((i) => {
      const f = canvas(90, 200), c = f.getContext('2d'), R = rng(400 + i);
      for (let k = 0; k < 3; k++) { c.beginPath(); const x = 25 + R() * 40; hair(c, x, 215, x + 4, 110, x + (R() - 0.5) * 50, 20 + R() * 60, 16 + R() * 14); c.fill(); }
      let o = f;                                          // desfoque: encolhe e amplia em passos
      for (const [w, h] of [[45, 100], [24, 53], [48, 106], [26, 58], [52, 116], [104, 232], [208, 464]]) { const n = canvas(w, h), q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(o, 0, 0, w, h); o = n; }
      return o;
    });
  }
  setRed(n) { this.red = REDS[n] || REDS.escuro; this.mist = glowSprite(64, 0, this.red.mist); }
  // Brasa em névoa: um miolo pequeno dentro de fumaça vermelha que respira.
  ember(c, x, y, r, a = 1, seed = 0) {
    const t = this.t * 0.9 + seed; const R = this.red;
    for (let i = 0; i < 3; i++) { const q = r * (3 + i * 0.8 + Math.sin(t + i * 2) * 0.35), ox = Math.sin(t * 0.7 + i * 2.1) * r * 0.9, oy = Math.cos(t * 0.6 + i * 1.7) * r * 0.6 - i * r * 0.5; c.globalAlpha = a * R.a * (0.75 - i * 0.17); c.drawImage(this.mist, x + ox - q, y + oy - q, q * 2, q * 2); }
    c.globalAlpha = a; c.fillStyle = `rgb(${R.core})`; dot(c, x, y, r * 0.62); c.globalAlpha = 1;
  }
  tile(style, depth) { return (this.tiles[style * 3 + depth] ??= furTile(style * 31 + depth * 7 + 5, style, depth)); }

  // A área visível é quase constante em qualquer formato de tela; por isso o
  // Cteno tem o mesmo tamanho relativo em celular, dobrável, tablet ou PC.
  resize(w, h, dpr) {
    this.pw = w; this.ph = h; this.dpr = Math.min(dpr, 2) * this.q;
    this.cv.width = Math.round(w * this.dpr); this.cv.height = Math.round(h * this.dpr);
    let s = Math.sqrt((w * h) / (1000 * 560));
    s = Math.min(s, w / 470);
    s = Math.max(s, 0.5);
    this.s = s; this.baseW = w / s; this.baseH = h / s;
    const c = this.c, W = this.cv.width, H = this.cv.height;
    this.vig = c.createRadialGradient(W / 2, H * 0.46, Math.min(W, H) * 0.32, W / 2, H * 0.5, Math.hypot(W, H) * 0.56);
    this.vig.addColorStop(0, 'rgba(0,0,0,0)'); this.vig.addColorStop(0.6, 'rgba(0,0,0,.4)'); this.vig.addColorStop(1, 'rgba(0,0,0,.93)');
  }

  snap(w) { this.cam.x = Math.max(w.p.x + 60, (this.vw || this.baseW) / 2 + 24); this.cam.y = w.p.y - 60; this.ref = this.cam.y; this.look = 60; }

  update(w, dt) {
    this.t += dt; this.marks = w.mark;
    const p = w.p, b = w.boss;
    this.shake = Math.max(0, this.shake - dt * 2.4); this.flash = Math.max(0, this.flash - dt * 2); this.fade = Math.max(0, this.fade - dt * 1.4);
    const small = Math.min(this.baseW, this.baseH) < 520;
    const fin = clamp((p.x - (w.L.hair.x0 - 700)) / 1000, 0, 1), tz = !b ? 1 - fin * 0.22 : b.type === 'spider' || b.type === 'tick' ? 0.74 : 0.86;
    this.zoom += (Math.max(tz, small ? 0.78 : 0) - this.zoom) * dt * 1.6;
    this.vw = this.baseW / this.zoom; this.vh = this.baseH / this.zoom;
    const tl = p.face * Math.min(80, this.vw * 0.12) + clamp(p.vx * 0.16, -70, 70);
    this.look = lerp(this.look ?? 0, tl, 1 - Math.exp(-dt * 1.8));
    let tx = p.x + this.look, ty = p.y - this.vh * (this.vh > this.vw ? 0.1 : 0.2);
    if (b) {
      const half = this.vw / 2, w2 = b.x1 - b.x0 + 60;
      if (this.vw >= w2) tx = (b.x0 + b.x1) / 2; else tx = clamp((p.x * 2 + b.x) / 3, Math.max(b.x0 - 30 + half, p.x - half * 0.72), Math.min(b.x1 + 30 - half, p.x + half * 0.72));
      ty = Math.min(ty, b.y0 - this.vh * (this.vh > this.vw ? 0.14 : 0.27));
    } else {
      tx = Math.max(tx, this.vw / 2 + 24);
    }
    const fl = w.floorNear(p.x);                          // não mergulha nos vãos
    ty = Math.min(ty, fl + 60 - this.vh * 0.2);
    this.cam.x = lerp(this.cam.x, tx, 1 - Math.exp(-dt * 5));
    this.cam.y = lerp(this.cam.y, ty, 1 - Math.exp(-dt * (p.vy > 500 ? 8 : 4)));
    this.ref = lerp(this.ref, this.cam.y, 1 - Math.exp(-dt * 0.8));
    for (const q of this.parts) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.g * dt; q.vx *= 1 - dt * q.k; }
    this.parts = this.parts.filter((q) => q.t < q.l);
    // a dica entra e sai devagar; troca só depois de sumir
    this.tipA ??= 0; const same = w.tip && this.cue?.type === w.tip.type;
    if (w.tip && (same || this.tipA <= 0)) { this.cue = { ...w.tip }; this.tipA = Math.min(1, this.tipA + dt * 1.6); } else this.tipA = Math.max(0, this.tipA - dt * 2.2);
  }

  puff(x, y, n, o = {}) {
    if (this.parts.length > 260) return;
    for (let i = 0; i < n; i++) {
      const a = o.up ? -Math.PI * Math.random() : TAU * Math.random(), v = (o.v || 90) * (0.3 + Math.random());
      this.parts.push({ x: x + (Math.random() - 0.5) * (o.w || 8), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g ?? 200, k: 1.5, t: 0, l: (o.l || 0.6) * (0.6 + Math.random() * 0.8), r: (o.r || 2.4) * (0.5 + Math.random()), w: o.white, red: o.red });
    }
  }
  event(e, w) {
    const P = (n, o) => this.puff(e.x, e.y, n, o);
    ({
      land: () => P(5, { up: 1, v: 50 }), jump: () => P(4, { up: 1, v: 40 }), double: () => P(9, { v: 70, white: 1, g: 60 }),
      sling: () => { P(12, { v: 130, white: 1 }); this.shake = 0.15; }, spring: () => P(6, { up: 1 }), leap: () => P(4, { v: 50 }),
      squish: () => P(16, { v: 170, g: 500 }), hurt: () => { P(14, { v: 180, white: 1 }); this.shake = 0.5; },
      die: () => { P(26, { v: 200, white: 1, l: 1.2 }); this.shake = 0.7; }, fall: () => { this.fade = 0.9; }, respawn: () => { this.fade = 1; this.snap(w); },
      drop: () => P(7, { v: 60, red: 1, g: -40 }), check: () => P(24, { v: 90, red: 1, g: -70, l: 1.4 }), heal: () => P(10, { red: 1, g: -80 }),
      gate: () => { this.shake = 0.6; }, lever: () => P(8, { up: 1 }), boss: () => { this.shake = 0.8; }, rumble: () => { this.shake = 0.35; },
      quake: () => { P(18, { up: 1, v: 170, w: 90, r: 4, g: 400 }); this.shake = Math.max(this.shake, 0.45 * e.v); },
      clang: () => P(8, { white: 1, v: 150 }), crush: () => { this.shake = 0.9; }, bosshit: () => { P(26, { v: 260, g: 500, r: 4 }); this.flash = 0.35; this.shake = 0.6; },
      bossdie: () => { P(80, { v: 420, g: 260, r: 5, l: 1.8, w: 120 }); this.flash = 0.8; this.shake = 1; },
      gift: () => { P(40, { v: 150, white: 1, g: -50, l: 1.6 }); this.flash = 0.4; },
    })[e.n]?.();
  }

  light(c, x, y, r, a) { if (a <= 0.004) return; c.globalAlpha = Math.min(1, a); c.drawImage(this.glow, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }

  // ------------------------------------------------------------------
  draw(w, inputKind, title) {
    const c = this.c, W = this.cv.width, H = this.cv.height, k = this.s * this.dpr * this.zoom;
    const vw = this.vw, vh = this.vh, t = this.t;
    const sh = this.shake ** 2 * 16, sx = Math.sin(t * 71) * sh, sy = Math.cos(t * 83) * sh;
    const cx = this.cam.x + sx, cy = this.cam.y + sy, x0 = cx - vw / 2, y0 = cy - vh / 2;
    // zona atual, com transição suave
    const Z = w.L.zones; let i = Z.length - 1; while (i > 0 && cx < Z[i].x) i--;
    const a = Z[i], nx = Z[i + 1] || a, f = clamp((cx - (nx.x - 900)) / 900, 0, 1), m = (q) => lerp(a[q], nx[q], f);
    c.setTransform(k, 0, 0, k, 0, 0);
    this.sky(c, vw, vh, m('top'), m('bot'), m('glow'), m('gx'), x0);

    const yo = this.cam.y - this.ref;
    for (let d = 0; d < 3; d++) {
      const par = [0.1, 0.24, 0.45][d], al = [0.2, 0.3, 0.5][d];
      if (f < 1) this.strip(c, this.tile(a.style, d), x0 * par, yo * par, vw, vh, al * (1 - f));
      if (f > 0 && nx !== a) this.strip(c, this.tile(nx.style, d), x0 * par, yo * par, vw, vh, al * f);
      if (d < 2) this.fog(c, vw, vh, m('top'), m('bot'), d);
    }
    if (m('shade') > 0) { c.globalAlpha = m('shade'); c.fillStyle = '#000'; c.fillRect(0, 0, vw, vh); c.globalAlpha = 1; }
    this.shafts(c, vw, vh, m('glow') * m('top') / 255, m('gx'));
    this.motes(c, x0, y0, vw, vh, m('top'));

    c.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    const v = { x0: x0 - 60, x1: x0 + vw + 60, y0: y0 - 60, y1: y0 + vh + 60 };
    this.world(c, w, v, title ? null : inputKind);

    // tela
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = this.vig; c.fillRect(0, 0, W, H);
    if (!w.boss && this.cam.x < w.L.hair.x0 - 500) this.foreground(c, W, H, k, x0);
    c.save(); c.globalAlpha = 0.55; c.translate(-Math.random() * 160, -Math.random() * 160); c.fillStyle = this.grain; c.fillRect(0, 0, W + 160, H + 160); c.restore();
    if (this.flash > 0) { c.fillStyle = `rgba(255,255,255,${this.flash * 0.5})`; c.fillRect(0, 0, W, H); }
    const dk = Math.max(this.fade, w.p.mode === 'dead' ? clamp((w.p.t - 0.7) / 0.7, 0, 1) : 0);
    if (dk > 0) { c.fillStyle = `rgba(0,0,0,${dk})`; c.fillRect(0, 0, W, H); }
  }

  sky(c, vw, vh, top, bot, glow, gx) {
    const g = c.createLinearGradient(0, 0, 0, vh), q = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
    g.addColorStop(0, q(top * 0.62)); g.addColorStop(0.45, q(top * 0.78)); g.addColorStop(1, q(bot));
    c.fillStyle = g; c.fillRect(0, 0, vw, vh);
    const r = Math.max(vw, vh) * 0.75, b = 0.94 + 0.06 * Math.sin(this.t * 0.4);
    this.light(c, vw * gx, vh * 0.26, r, glow * b * (top / 255) * 1.05);
    this.light(c, vw * gx, vh * 0.2, r * 0.45, glow * 0.5 * b * (top / 255));
  }
  strip(c, tile, sx, sy, vw, vh, al) {
    const s = Math.max(1, (vh * 1.22) / TH), w = TW * s, h = TH * s;
    c.globalAlpha = al;
    const oy = vh - h + vh * 0.1 - clamp(sy, -vh * 0.09, vh * 0.09);
    for (let x = -(((sx % w) + w) % w); x < vw; x += w) c.drawImage(tile, x, oy, w + 1, h);
    c.globalAlpha = 1;
  }
  fog(c, vw, vh, top, bot, d) {
    const g = c.createLinearGradient(0, vh * 0.25, 0, vh), v = lerp(bot, top, 0.6) | 0;
    g.addColorStop(0, `rgba(${v},${v},${v},0)`); g.addColorStop(0.75, `rgba(${v},${v},${v},${[0.42, 0.3][d]})`); g.addColorStop(1, `rgba(${v},${v},${v},.1)`);
    c.fillStyle = g; c.fillRect(0, 0, vw, vh);
  }
  shafts(c, vw, vh, a, gx) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.translate(vw * gx, -vh * 0.2);
    for (let i = 0; i < 4; i++) {
      const an = (i - 1.6) * 0.24 + Math.sin(this.t * 0.11 + i * 2) * 0.05, w = vh * (0.05 + 0.05 * hash(i));
      c.save(); c.rotate(-an);
      c.globalAlpha = Math.max(0, a * (0.2 + 0.1 * Math.sin(this.t * 0.33 + i * 1.7)));
      c.drawImage(this.glow, -w * 1.6, -vh * 0.5, w * 3.2, vh * 2); c.restore();
    }
    c.restore();
  }
  motes(c, x0, y0, vw, vh, top) {
    c.fillStyle = `rgba(255,255,255,${0.2 + 0.3 * (top / 255)})`;
    for (let i = 0; i < 34; i++) {
      const p = 0.4 + hash(i) * 0.5, W = vw + 40, H = vh + 40;
      const x = ((hash(i + 50) * W + Math.sin(this.t * 0.4 + i) * 22 + this.t * 7 - x0 * p) % W + W) % W - 20;
      const y = ((hash(i + 90) * H + Math.cos(this.t * 0.3 + i * 2) * 18 - this.t * 5 - y0 * p) % H + H) % H - 20;
      dot(c, x, y, 0.6 + hash(i + 7) * 1.3);
    }
  }
  foreground(c, W, H, k, x0) {
    for (let i = 0; i < 4; i++) {
      const sp = 1500, wx = i * sp * 0.25 + hash(i) * 200, W2 = W / k + 700;
      const lap = Math.floor((x0 * 1.55 - wx) / W2), x = wx + (lap + 1) * W2 - x0 * 1.55 - 350, r = hash(i * 13 + lap);
      if (r < 0.45) continue;
      const h = Math.min(H, 620 * k) * (0.45 + r * 0.45), w = h * 0.45;
      // some ao cruzar o centro da tela, onde está o Cteno
      c.globalAlpha = 0.9 * clamp((Math.abs(x * k + w / 2 - W / 2) - w * 0.5) / (W * 0.16), 0, 1); c.drawImage(this.fore[i % 3], x * k, H - h * 0.86, w, h); c.globalAlpha = 1;
    }
  }

  // ------------------------------------------------------------------
  world(c, w, v, kind) {
    const L = w.L, t = this.t, vis = (x, m = 0) => x > v.x0 - m && x < v.x1 + m;
    // pelos de cenário, atrás do plano de jogo
    c.fillStyle = 'rgba(0,0,0,.62)';
    c.beginPath();
    for (let i = Math.floor((v.x0 - 200) / 46); i < (v.x1 + 200) / 46; i++) {
      const r = hash(i), x = i * 46 + r * 40, g = w.ground(x); if (g == null || x > L.hair.x0) continue;
      const big = hash(i + 0.5) > 0.82, h = big ? 260 + r * 420 : 34 + r * 84, l = (hash(i + 0.3) - 0.4) * h * 0.55, sw = Math.sin(t * 0.8 + i) * h * 0.025;
      hair(c, x, g + 8, x + l * 0.15, g - h * 0.6, x + l + sw, g - h, big ? 9 + r * 14 : 4 + r * 4);
    }
    c.fill();

    for (const d of L.drafts) if (vis(d.x + d.w / 2, d.w)) this.draft(c, d, v);
    // blocos (dobras de pele) e portões
    c.fillStyle = '#000';
    for (const b of L.blocks) if (b.x < v.x1 && b.x + b.w > v.x0) {
      const top = Math.min(b.y, v.y0), by = b.y + b.h, q = 90, low = (x) => { const d = Math.min(x - b.x, b.x + b.w - x); return d >= q ? by : by - q + Math.sqrt(Math.max(0, q * q - (q - d) ** 2)); };
      c.beginPath(); c.roundRect(b.x, top, b.w, by - top, [0, 0, q, q]);
      for (let i = Math.floor(Math.max(b.x, v.x0) / 11) + 1; i * 11 < Math.min(b.x + b.w, v.x1); i++) {
        const r = hash(i + 0.7), x = i * 11, y = low(x), h = 7 + r * 20 + (r > 0.93 ? 60 : 0), o = x < b.x + q ? -1 : x > b.x + b.w - q ? 1 : 0;
        hair(c, x, y - 3, x + 2 + o * 5, y + h * 0.6, x + (r - 0.5) * 16 + o * 14 + Math.sin(t + i) * 2, y + h, 5);
      }
      c.fill();
    }
    for (const g of L.gates) if (vis(g.x, 80)) this.knot(c, g.x, g.y + g.h, g.w, g.open, v);
    if (w.boss) for (const s of [w.boss.x0 - 46, w.boss.x1]) if (vis(s, 80)) this.knot(c, s, w.boss.y0, 46, 1 - clamp(w.t - (w.boss.wall ??= w.t), 0, 0.5) * 2, v);

    for (const q of L.poles) if (vis(q.x)) this.pole(c, w, q);
    for (const r of L.ropes) if (vis(r.ax, 320)) this.rope(c, w, r);
    for (const l of L.levers) if (vis(l.x, 120)) this.lever(c, l);
    for (const s of L.slings) if (vis(s.x, 100)) this.sling(c, w, s);
    for (const b of w.bosses) if (!b.gone && b.x1 > v.x0 && b.x0 < v.x1 && (b === w.boss || b.dead)) this[b.type](c, b, w);

    this.beam(c, L, v);
    this.terrain(c, w, v);
    c.fillStyle = '#000'; c.strokeStyle = '#000';
    for (const q of L.vaults) if (vis(q.x, 160)) this.vault(c, w, q);
    for (const s of L.springs) if (vis(s.x, 100)) this.spring(c, s);
    for (const b of L.burrs) if (vis(b.x)) this.burr(c, b);
    L.checks.forEach((q, i) => vis(q.x, 40) && this.check(c, q, i <= w.cp));
    L.drops.forEach((d, i) => {
      if (!vis(d.x) || w.drops.has(i)) return;
      this.ember(c, d.x, d.y + Math.sin(t * 2 + i) * 3, 3.1, 0.95, i);
    });
    for (const e of w.foes) if (e.alive && vis(e.x)) this.foe(c, e, w);
    this.cteno(c, w);
    for (const q of this.parts) { c.globalAlpha = 1 - q.t / q.l; c.fillStyle = q.red ? `rgb(${this.red.mist})` : q.w ? '#fff' : '#000'; dot(c, q.x, q.y, q.r); }
    c.globalAlpha = 1;
    // névoa rasteira
    for (let i = Math.floor((v.x0 - 200) / 260); i < (v.x1 + 200) / 260; i++) {
      const x = i * 260 + Math.sin(t * 0.2 + i) * 60, g = w.ground(x); if (g == null) continue;
      c.globalAlpha = 0.05 + 0.05 * hash(i); c.drawImage(this.glow, x - 210, g - 50, 420, 84);
    }
    c.globalAlpha = 1;
    if (kind && this.tipA > 0 && this.cue) this.hint(c, this.cue.x, this.cue.y, this.cue.type, this.tipA, kind);
    this.health(c, w);
  }

  // Contorno dos buracos: superelipse, sem quina nenhuma.
  hole(p) {
    if (p.path) return p.path;
    const cx = (p.x0 + p.x1) / 2, hw = (p.x1 - p.x0) / 2, out = [], n = 44;
    for (let j = 0; j <= n; j++) {
      const a = (j / n) * Math.PI, cs = Math.cos(a), top = cs > 0 ? p.y0 : p.y1, wob = Math.sin(j * 1.9 + p.x0) * 4 * Math.sin(a);
      out.push([cx - hw * Math.sign(cs) * Math.abs(cs) ** 0.86 + wob, top + (p.bot - top) * Math.abs(Math.sin(a)) ** 0.86]);
    }
    return (p.path = out);
  }
  terrain(c, w, v) {
    const L = w.L, ys = L.ys, B = v.y1 + 60, H = L.hair, last = Math.round(H.x0 / CELL);
    const i0 = clamp(Math.floor(v.x0 / CELL) - 1, 0, last); let i1 = clamp(Math.ceil(v.x1 / CELL) + 1, 0, last);
    const P = []; let i = i0;
    if (ys[i] == null) { const p = L.pits.find((q) => q.x0 < i * CELL && q.x1 > i * CELL); i = p ? Math.round(p.x0 / CELL) : i; }
    if (v.x0 < 0) P.push([v.x0 - 20, v.y0], [6, v.y0], [12, ys[0] - 120], [30, ys[0] - 20]);
    const walls = [];
    while (i <= i1) {
      if (ys[i] != null) { P.push([i * CELL, ys[i]]); i++; continue; }
      const p = L.pits.find((q) => q.x0 === (i - 1) * CELL); if (!p) break;
      const h = this.hole(p); walls.push(h); for (const q of h) P.push(q); i = Math.round(p.x1 / CELL);
    }
    if (i > last) for (let j = 0; j < 12; j++) { const a = (j / 11) * 1.5; P.push([H.x0 - 70 - Math.sin(a) * 380, H.y0 + 78 + a * 150 + (1 - Math.cos(a)) * 1000]); }
    if (P.length > 1) {
      c.fillStyle = '#000'; c.beginPath(); c.moveTo(P[0][0], B); c.lineTo(P[0][0], P[0][1]);
      for (let j = 1; j < P.length; j++) { const a = P[j - 1], b = P[j]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
      const e = P[P.length - 1]; c.lineTo(e[0], e[1]); c.lineTo(e[0], Math.max(B, e[1])); c.fill();
    }
    if (v.x1 > H.x0 - 260) {                               // o último pelo
      const T = []; for (let x = H.x0 - 240; x <= L.end - 2; x += 20) T.push([x, w.ground(x) ?? L.endY]);
      const n = T.length - 1, th = (k) => 74 * (1 - k) ** 1.15 + 1.5; c.beginPath(); c.moveTo(...T[0]); for (const q of T) c.lineTo(...q); c.lineTo(L.end + 16, L.endY - 3);
      for (let j = n; j >= 0; j--) c.lineTo(T[j][0] + 4, T[j][1] + th(j / n)); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1; c.beginPath(); T.slice(14).forEach((q, j) => c[j ? 'lineTo' : 'moveTo'](q[0], q[1] + 2)); c.stroke();
    }
    // penugem curta, deitada como pelagem, na superfície e por dentro dos buracos
    c.fillStyle = '#000'; c.beginPath();
    for (let k = Math.floor(v.x0 / 6); k * 6 < v.x1; k++) {
      const x = k * 6, g = w.ground(x); if (g == null || x > H.x0 + 40) continue;
      const lush = clamp((x - (H.x0 - 1500)) / 500, 0, 1), r = hash(k), h = (4 + r * 11 + (r > 0.95 ? 16 : 0)) * (1 + lush * (1.4 + r * 2.2)), sl = clamp(((w.ground(x + 8) ?? g) - g) / 8, -1.6, 1.6);
      const near = clamp(1 - Math.abs(x - w.p.x) / 26, 0, 1) * Math.sign(x - w.p.x || 1) * 5, lean = (hash(k + 0.2) - 0.35) * 12 + sl * h * 0.6 + lush * h * 0.35;
      hair(c, x, g + 5, x + lean * 0.3, g - h * 0.5, x + lean + Math.sin(this.t * 1.4 + k * 0.3) * 1.5 + near, g - h * (1 - Math.abs(sl) * 0.2), 3.2 + lush * 1.6);
    }
    for (const h of walls) for (let j = 1; j < h.length; j++) {
      const a = h[j - 1], b = h[j], m = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(m / 7)), nx = (b[1] - a[1]) / m, ny = -(b[0] - a[0]) / m;
      for (let q = 0; q < n; q++) {
        const f = q / n, x = lerp(a[0], b[0], f), y = lerp(a[1], b[1], f); if (y > v.y1 || x < v.x0 || x > v.x1) continue;
        const r = hash(j * 9 + q + a[0]), l = 6 + r * 15 + (r > 0.92 ? 14 : 0), dn = Math.abs(nx) * 0.75;
        hair(c, x - nx * 3, y - ny * 3, x + nx * l * 0.6, y + ny * l * 0.6, x + nx * l * 0.9, y + ny * l * 0.9 + dn * l, 3.4);
      }
    }
    c.fill();
  }
  // O raio que cai exatamente sobre a ponta do último pelo.
  beam(c, L, v) {
    if (v.x1 < L.end - 1500) return;
    const a = clamp((v.x1 - (L.end - 1500)) / 900, 0, 1) * (0.92 + 0.08 * Math.sin(this.t * 0.8));
    c.save(); c.translate(L.end + 10, L.endY - 4); c.rotate(0.16); c.globalCompositeOperation = 'lighter';
    c.globalAlpha = a * 0.85; c.drawImage(this.ray, -420, -1500, 840, 1560); c.globalAlpha = a * 0.6; c.drawImage(this.ray, -170, -1500, 340, 1560); c.globalAlpha = 1;
    c.restore(); this.light(c, L.end + 10, L.endY - 10, 150, 0.55 * a); this.light(c, L.end + 10, L.endY - 6, 46, 0.7 * a);
  }

  knot(c, x, y, w, open, v) {
    if (open >= 1) return;
    c.fillStyle = '#000'; c.beginPath();
    const lift = open * 420, y0 = Math.max(v.y0 - 40, y - 1500);
    for (let i = 0; i < 9; i++) {
      const bx = x + (i + 0.5) * w / 9, s = i % 2 ? 1 : -1;
      hair(c, bx - s * 8, y0 - lift, bx + s * 34, (y0 + y) / 2 - lift, bx + s * 4, y + 6 - lift, 17);
      for (let j = 0; j < 4; j++) { const yy = y - 30 - j * 62 - i * 7 - lift; hair(c, x + w / 2 - s * 24, yy, x + w / 2, yy - 30, x + w / 2 + s * 40, yy + 12 * s, 9); }
    }
    c.fill();
  }
  tip(c, x, y, on = 1) { this.light(c, x, y, 20, 0.42 * on * (0.85 + 0.15 * Math.sin(this.t * 2.4 + x))); }
  shine(c, pts) { c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = 1; c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.stroke(); }

  rope(c, w, r) {
    const d = hash(r.ax) > 0.5 ? 1 : -1, P = [];
for (let i = 12; i > 0; i--) { const u = i * 56, q = ropePt(r, -u); P.push([q.x + d * (u / 665) ** 2 * 130, r.ay - u]); }
    const wob = Math.cos(r.ph) * r.amp * 5; for (let i = 0; i <= 14; i++) { const k = i / 14, q = ropePt(r, r.L * k); P.push([q.x - wob * Math.sin(k * Math.PI), q.y]); }
    const e = P[P.length - 1], f = P[P.length - 2]; P.push([e[0] + (e[0] - f[0]) * 0.9, e[1] + (e[1] - f[1]) * 0.9]);
    c.fillStyle = '#000'; c.beginPath(); strand(c, P, 24, 2.2); c.fill();
    this.shine(c, P.slice(14).map((q) => [q[0] + 1.5, q[1]])); this.tip(c, e[0], e[1]);
  }
  pole(c, w, q) {
    const pts = [[q.x, q.by + 240]]; for (let i = 0; i <= 12; i++) { const p = polePt(q, (q.H * i) / 12); pts.push([p.x, p.y]); }
    const e = pts[pts.length - 1]; pts.push([e[0] + (q.lean + (q.sway || 0)) * 0.12, e[1] - 26]);
    c.fillStyle = '#000'; c.beginPath(); strand(c, pts, 21, 2.4); c.fill(); this.shine(c, pts.slice(5).map((p) => [p[0] + 1.6, p[1]])); this.tip(c, e[0], e[1] - 10);
  }
  // Pelo-alavanca: um pelo comum, forte, que verga sob o peso e chicoteia.
  vault(c, w, q) {
    const t = vaultTip(q), wh = q.snap > 0 ? Math.sin(q.snap * 26) * 34 * q.snap ** 2 : Math.sin(this.t * 1.1 + q.x) * 2.5, x = t.x + wh, held = w.p.ref === q;
    const pit = w.L.pits.find((p) => q.x > p.x0 && q.x < p.x1), y0 = (w.ground(q.x) ?? (pit ? pit.bot : q.y + 300)) + 14;
    const H = y0 - q.y, P = bend(q.x - 10, y0, q.x - 9 * q.dir + q.k * 30 * q.dir, y0 - H * 0.68, x, t.y, 14), e = P[14], f = P[13];
    P.push([e[0] + (e[0] - f[0]) * 0.8, e[1] + (e[1] - f[1]) * 0.8]);
    c.fillStyle = '#000'; c.beginPath(); strand(c, P, clamp(H * 0.09, 15, 27), 2.6); c.fill(); this.shine(c, P.slice(5).map((p) => [p[0] + 1.6, p[1]])); this.tip(c, x, t.y, 1.25);
    if (held && w.p.t > (w.known.has('vault') ? 3 : 0.3)) {
      const X = w.p.x, Y = w.p.y, vx = (q.tx - X) / q.T, vy = (q.ty - Y - 750 * q.T * q.T) / q.T; c.fillStyle = '#fff';
      for (let i = 1; i < 12; i++) { const u = i * 0.055 + ((this.t * 0.11) % 0.055); c.globalAlpha = 0.6 * (1 - i / 13); dot(c, X + vx * u, Y - 14 + vy * u + 750 * u * u, 2.3 - i * 0.1); } c.globalAlpha = 1;
    }
  }
  lever(c, l) {
    const t = leverTip(l), k = Math.sin(l.th) * l.dir, P = bend(l.x, l.y + 14, l.x - k * 14, l.y - l.H * 0.62, t.x, t.y, 12);
    c.fillStyle = '#000'; c.beginPath(); strand(c, P, 19, 4); c.fill(); this.shine(c, P.slice(3).map((p) => [p[0] + 1.6, p[1]]));
    if (!l.done) { const p = 0.5 + 0.5 * Math.sin(this.t * 3); this.light(c, t.x, t.y, 40, 0.5 + 0.3 * p); }
  }
  sling(c, w, s) {
    const g = w.ground(s.x) ?? s.y + 80, tw = Math.sin(this.t * 60) * 9 * (s.twang || 0), a = 34, held = w.p.ref === s;
    c.fillStyle = '#000'; c.beginPath();
    for (const d of [-1, 1]) hair(c, s.x + d * 24, g + 10, s.x + d * (a + 16), s.y + 20, s.x + d * a - (s.px || 0) * 0.1, s.y - 12, 13);
    c.fill();
    const px = s.x + (s.px || 0), py = s.y + (s.py || 0) + tw;
    c.strokeStyle = '#000'; c.lineWidth = 4.4; c.lineCap = 'round';
    const line = () => { c.beginPath(); c.moveTo(s.x - a, s.y - 8); c.quadraticCurveTo((s.x - a + px) / 2, (s.y + py) / 2 + 2, px, py); c.quadraticCurveTo((s.x + a + px) / 2, (s.y + py) / 2 + 2, s.x + a, s.y - 8); c.stroke(); };
    line(); c.strokeStyle = `rgba(255,255,255,${held ? 0.75 : 0.4})`; c.lineWidth = 1; line();
    this.tip(c, s.x - a, s.y - 10); this.tip(c, s.x + a, s.y - 10);
    if (held && w.p.t > (w.known.has('sling') ? 3 : 0.25)) {
      const v = w.slingAim(s); c.fillStyle = '#fff';
      for (let i = 1; i < 13; i++) { const q = i * 0.055 + (this.t * 0.11 % 0.055); c.globalAlpha = 0.85 * (1 - i / 14); dot(c, s.x + v.vx * q, s.y + v.vy * q + 750 * q * q, 2.7 - i * 0.12); }
      c.globalAlpha = 1;
    }
  }
  spring(c, s) {
    const d = s.dir, b = (s.bend || 0) * 12, wob = !s.bend ? Math.sin(this.t * 2) : 0;
    c.fillStyle = '#000'; c.beginPath(); hair(c, s.x - d * 62, s.y + 22, s.x - d * 30, s.y - 14 + b, s.x + d * 34, s.y + b + wob, 17);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(s.x - d * 36, s.y + 2 + b * 0.5); c.quadraticCurveTo(s.x - d * 6, s.y - 5 + b, s.x + d * 28, s.y - 1 + b + wob); c.stroke();
    this.tip(c, s.x + d * 34, s.y + b + wob);
  }
  draft(c, d, v) {
    c.strokeStyle = '#fff'; c.lineCap = 'round';
    for (let i = 0; i < d.w / 26; i++) {
      const r = hash(i + d.x), H = d.y0 - d.y1, k = (this.t * (0.16 + r * 0.16) + r * 7) % 1, y = d.y0 - k * H, x = d.x + r * d.w + Math.sin(k * 9 + i) * 12;
      if (y > v.y1 + 60) continue;
      c.globalAlpha = 0.42 * Math.sin(k * Math.PI); c.lineWidth = 1 + r; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 6, y + 24, x - 2, y + 40 + r * 40); c.stroke();
    }
    c.globalAlpha = 1;
  }
  burr(c, b) {
    c.fillStyle = '#000'; dot(c, b.x, b.y, 10); c.beginPath();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.2; hair(c, b.x + Math.cos(a) * 6, b.y + Math.sin(a) * 6, b.x + Math.cos(a) * 14, b.y + Math.sin(a) * 14, b.x + Math.cos(a + 0.15) * 21, b.y + Math.sin(a + 0.15) * 21, 6); }
    c.fill(); c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1; c.beginPath(); c.arc(b.x, b.y, 7, 3.6, 5.4); c.stroke();
  }
  // Ponto de descanso: um ovo translúcido que acende.
  check(c, q, on) {
    const y = q.y - 34, p = 0.85 + 0.15 * Math.sin(this.t * 2);
    c.fillStyle = '#000'; c.beginPath(); hair(c, q.x - 12, q.y + 6, q.x - 16, q.y - 24, q.x - 2, q.y - 52, 9); hair(c, q.x + 12, q.y + 6, q.x + 17, q.y - 20, q.x + 4, q.y - 46, 8); c.fill();
    if (on) { c.globalAlpha = 0.5 * p; c.drawImage(this.mist, q.x - 80, y - 74, 160, 148); this.ember(c, q.x, y, 11, p, q.x); }
    else { c.globalAlpha = 0.55; c.drawImage(this.mist, q.x - 18, y - 20, 36, 40); c.globalAlpha = 0.8; c.fillStyle = `rgb(${this.red.off})`; oval(c, q.x, y, 4.5, 6.5, 0.12); c.globalAlpha = 1; }
  }

  eye(c, x, y, r = 1.6) { this.light(c, x, y, r * 4.5, 0.6); c.fillStyle = '#fff'; dot(c, x, y, r); }
  foe(c, e) {
    const t = e.t, d = e.dir; c.fillStyle = '#000'; c.strokeStyle = '#000';
    c.save(); c.translate(e.x, e.y);
    if (e.type === 'louse') {
      c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -20); c.lineTo(0, -(e.y - e.y0) - 260); c.stroke();
      oval(c, 0, -13, 10, 13); dot(c, 0, 1, 6);
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) limb(c, [[s * 7, -16 + i * 6], [s * 16, -22 + i * 7 + Math.sin(t * 4 + i) * 2], [s * 14, -8 + i * 6]], 2.4, 1.4);
      this.eye(c, -2.6, 2, 1.3); this.eye(c, 2.6, 2, 1.3);
    } else if (e.type === 'larva') {
      for (let i = 6; i >= 0; i--) { const q = Math.max(0, Math.sin(t * 3 - i * 0.7)) * 7; dot(c, d * (18 - i * 6.4), -7 - q, 7.6 - i * 0.55); }
      this.eye(c, d * 21, -9, 1.3);
    } else if (e.type === 'mosq') {
      const f = Math.sin(t * 60), aim = e.st === 'aim' ? 0.35 : e.st === 'dart' ? 0.5 : 0.12, sh = e.st === 'aim' ? Math.sin(t * 55) * 1.2 : 0;
      c.translate(sh, -11); c.scale(d, 1); c.rotate(aim);
      c.fillStyle = 'rgba(0,0,0,.3)'; for (const s of [-1, 1]) oval(c, -9, -9 + f * s * 4, 13, 3.4, 0.5 + f * s * 0.35); c.fillStyle = '#000';
      c.beginPath(); hair(c, 0, 0, -10, 1, -21, 8, 7); hair(c, 9, 0, 17, 3, 25, 7, 2.2); c.fill(); oval(c, 1, -1, 6, 5, 0.3); dot(c, 8, 0, 3.8);
      for (let i = 0; i < 3; i++) limb(c, [[-1 + i * 2, 2], [-9 + i * 8, -5 + i], [-15 + i * 9 + Math.sin(t * 3 + i) * 1.5, 15 + i]], 1.3, 0.9);
      limb(c, [[9, -2], [14, -8], [19, -9]], 1, 0.7); this.eye(c, 9.4, -0.8, 1.4);
    } else {
      const S = { mite: [13, 9, 11], hopper: [10, 11, 13], beetle: [20, 13, 15], tick: [16, 11, 12] }[e.type], w = t * (e.sp ? 9 : 0);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
        const x = (i - 1.5) * S[0] * 0.5, q = Math.sin(w + i * 1.7 + s) * 3;
        limb(c, [[x, -S[1] * 0.8], [x + s * S[0] * 0.55 + q * 0.4, -S[1] * 1.15], [x + s * S[0] * 0.8 + q, 0]], 2.4, 1.4);
      }
      if (e.type === 'hopper') { this.hopLeg(c, d, e.vy); oval(c, 0, -13, 9, 11, d * 0.35); dot(c, d * 7, -20, 5.5); }
      else if (e.type === 'beetle') { oval(c, 0, -11, 19, 12.5); dot(c, d * 18, -8, 6.5); limb(c, [[d * 20, -10], [d * 28, -18], [d * 32, -14]], 2.4, 1.2); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1; c.beginPath(); c.arc(0, -10, 14, 3.7, 5.2); c.stroke(); }
      else if (e.type === 'tick') { oval(c, 0, -12, 15, 11); dot(c, d * 14, -7, 4); }
      else { oval(c, 0, -10, 12, 9); c.beginPath(); for (let i = 0; i < 7; i++) hair(c, -8 + i * 2.7, -15, -9 + i * 3, -22, -12 + i * 4, -27, 1.8); c.fill(); }
      this.eye(c, d * S[2], e.type === 'hopper' ? -21 : -10, 1.5);
    }
    c.restore();
  }
  hopLeg(c, d, vy) { const e = vy < 0 ? 9 : 0; limb(c, [[-d * 2, -8], [-d * 14, -20 + e], [-d * 9, -7 + e], [-d * 13, e * 0.8]], 4, 2); }

  // O herói: corpo miúdo, pente de cerdas na nuca (o ctenídio) e olhos acesos.
  cteno(c, w) {
    const p = w.p; if (w.won) return;
    if (p.inv > 0 && p.mode !== 'dead' && Math.sin(this.t * 32) > 0.45) return;
    const air = !p.on, f = p.face, run = p.run * 0.085, mv = p.on && Math.abs(p.vx) > 20, hang = p.mode === 'rope' || p.mode === 'pole' || p.mode === 'lever' || p.mode === 'sling';
    this.light(c, p.x, p.y - 14, 48, 0.2);
    c.save(); c.translate(p.x, p.y); if (p.ang) { c.translate(0, -18); c.rotate(p.ang); c.translate(0, 18); }
    if (p.mode === 'dead') c.rotate(clamp(p.t * 3, 0, 1.5) * -f);
    if (p.launched > 0.5 && p.mode === 'free') { c.translate(0, -13); c.rotate(Math.atan2(p.vy, Math.abs(p.vx)) * f * 0.7); c.translate(0, 13); }
    const sq = p.squash, st = air && !hang ? clamp(Math.abs(p.vy) / 4200, 0, 0.14) : 0;
    c.scale(f * (1 + sq - st), 1 - sq + st);
    c.strokeStyle = c.fillStyle = '#000';
    const bob = mv ? Math.abs(Math.sin(run)) * 1.6 : Math.sin(this.t * 2.2) * 0.4;
    // pernas traseiras, longas
    for (const s of [0, 1]) {
      const o = s * Math.PI; let fx, fy;
      if (hang) { fx = -5 + s * 6 + Math.sin(this.t * 3 + s) * 1.5; fy = 1 + s * 1.5; }
      else if (air) { fx = p.vy < 0 ? -10 - s * 3 : -3 + s * 8; fy = p.vy < 0 ? 2 : -2 + s * 2; }
      else if (mv) { fx = Math.sin(run + o) * 8; fy = -Math.max(0, Math.cos(run + o)) * 5; }
      else { fx = -4 + s * 8; fy = 0; }
      const k = knee(-1.5, -8 - bob, fx, fy, 7.5, 7, 1);
      limb(c, [[-1.5, -8 - bob], k, [fx, fy - 0.6], [fx + 3, fy - 0.6]], 3, 1.7);
    }
    oval(c, -0.6, -11 - bob, 4.8, 6, -0.25);
    // braços
    if (hang) { limb(c, [[1, -13], [4, -19], [2, -26]], 2.1, 1.6); limb(c, [[0, -13], [-2, -20], [1, -28]], 2.1, 1.6); }
    else { const q = p.glide ? 1 : 0, sw = mv ? Math.sin(run) * 4 : 0; limb(c, [[1, -13 - bob], [4 + sw * 0.4, -10 - q * 9], [6 + sw, -7 - q * 14]], 2, 1.4); limb(c, [[-1, -13 - bob], [-3 - sw * 0.4, -10 - q * 9], [-3 - sw - q * 3, -7 - q * 14]], 2, 1.4); }
    // cabeça + pente
    const hy = -19.5 - bob; oval(c, 1.6, hy, 6.1, 5.6, 0.1);
    const lift = clamp(-p.vy / 90, -4, 5) * (air && !hang ? 1 : 0), blow = -clamp(Math.abs(p.vx) / 70, 0, 4);
    c.beginPath();
    const n = p.glide ? 9 : 6;
    for (let i = 0; i < n; i++) { const a = -0.9 - (i / (n - 1)) * 2.1, l = (p.glide ? 15 : 6) + (i % 2) * 1.5; hair(c, 1.6 + Math.cos(a) * 4, hy + Math.sin(a) * 4, 1.6 + Math.cos(a) * 8, hy + Math.sin(a) * 8 - lift * -0.3, 1.6 + Math.cos(a) * (5 + l) + blow, hy + Math.sin(a) * (5 + l) - lift * -0.5, 2.7); }
    c.fill();
    if (p.mode !== 'dead') {
      const bl = this.t % 3.7 < 0.13 ? 0.15 : 1; this.light(c, 4.4, hy, 8, 0.55);
      c.fillStyle = '#fff'; oval(c, 2.4, hy - 0.2, 1.1, 1.6 * bl); oval(c, 6, hy - 0.2, 1, 1.5 * bl);
    }
    c.restore();
  }
  health(c, w) {
    const p = w.p; this.hpShow = p.hp < w.maxHp || w.boss ? 1 : Math.max(0, (this.hpShow || 0) - 0.02);
    if (this.hpShow <= 0 || p.mode === 'dead') return;
    const n = w.maxHp, g = 9; c.globalAlpha = this.hpShow * 0.9;
    for (let i = 0; i < n; i++) { const x = p.x + (i - (n - 1) / 2) * g, y = p.y - 46; if (i < p.hp) this.ember(c, x, y, 3.3, this.hpShow, i * 2); else { c.globalAlpha = this.hpShow * 0.7; c.fillStyle = `rgb(${this.red.off})`; dot(c, x, y, 1.5); } }
    c.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- chefes
  bossFx(c, b, fn) {
    c.save();
    if (b.dead) { c.globalAlpha = clamp(1.4 - b.t, 0, 1); c.translate(b.x, b.y0); c.scale(1 + b.t * 0.1, Math.max(0.05, 1 - b.t * 0.6)); c.translate(-b.x, -b.y0); }
    const col = b.flash > 0 ? '#fff' : '#000'; c.fillStyle = c.strokeStyle = col; fn(col); c.restore();
  }
  bigEye(c, x, y, r, b) {
    if (b.dead) return; this.light(c, x, y, r * 6, 0.55); c.fillStyle = b.flash > 0 ? '#000' : '#fff'; dot(c, x, y, r);
  }
  flea(c, b) {
    this.bossFx(c, b, () => {
      const d = b.dir, cr = b.st === 'crouch' ? Math.min(1, b.t * 3) * 16 : 0, j = b.st === 'jump', y = b.y + cr, x = b.x;
      const T = (px, py) => [x + px * d, y + py];
      const fy = b.y;
      for (const s of [0, 1]) limb(c, [T(-14, -40), [x - d * (62 + s * 12), y - (j ? 40 : 92) + s * 14], [x - d * (38 + s * 14), y - (j ? 4 : 34)], [x - d * (j ? 76 : 58 + s * 12), j ? b.y + 34 : fy], [x - d * (j ? 88 : 38 + s * 12), j ? b.y + 40 : fy]], 15, 5);
      for (let i = 0; i < 4; i++) limb(c, [T(14 + i * 8, -26), T(30 + i * 9, -20 + (i % 2) * 8), [x + d * (24 + i * 13), j ? y + 8 : fy]], 7, 3);
      c.save(); c.translate(x, y - 48); c.rotate(-d * 0.3); oval(c, -d * 8, 0, 47, 36); c.restore();
      oval(c, x + d * 36, y - 52, 22, 21);
      c.beginPath(); for (let i = 0; i < 9; i++) { hair(c, x + d * (22 - i * 5), y - 70 - i, x + d * (20 - i * 7), y - 90, x + d * (8 - i * 11), y - 98 + i * 3, 6); } c.fill();
      limb(c, [T(50, -42), T(62, -28), T(58, -12)], 6, 3);
      c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(x - d * (30 - i * 13), y - 52 + i * 2, 11, 30, -d * 0.35, d > 0 ? 3.6 : -2, d > 0 ? 5.2 : -0.4); c.stroke(); }
      this.bigEye(c, x + d * 43, y - 58, 4, b);
    });
  }
  worm(c, b) {
    if (b.st === 'tremor' || (b.st === 'dig' && b.up === 0)) {
      c.fillStyle = '#000'; for (let i = 0; i < 9; i++) { const k = hash(i + Math.floor(this.t * 14)); dot(c, b.x + (i - 4) * 9, b.y0 - k * (b.st === 'tremor' ? 30 : 13), 2 + k * 4); }
      c.beginPath(); c.ellipse(b.x, b.y0 + 4, 56, b.st === 'tremor' ? 20 : 12, 0, 0, TAU); c.fill();
      if (!b.dead) return;
    }
    if (b.up <= 0 && !b.dead) return;
    this.bossFx(c, b, () => {
      const bx = b.x, by = b.y0 + 30, hx = b.hx, hy = b.hy, mx = bx + (hx - bx) * 0.2 + Math.sin(b.t * 2.4 + 1) * 14, my = Math.min(hy, b.y0 - 60) - 70 * b.up, N = 26;
      const P = []; for (let i = 0; i <= N; i++) { const k = i / N, q = 1 - k; P.push([q * q * bx + 2 * q * k * mx + k * k * hx, q * q * by + 2 * q * k * my + k * k * hy]); }
      for (let i = 0; i <= N; i++) dot(c, P[i][0], P[i][1], 31 - i * 0.28 + Math.sin(i * 1.6 - b.t * 6) * 2.6);
      c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 1.5;
      for (let i = 3; i < N; i += 2) { const a = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]); c.beginPath(); c.arc(P[i][0], P[i][1], 26, a + 0.9, a + 2.2); c.stroke(); }
      const a = Math.atan2(P[N][1] - P[N - 1][1], P[N][0] - P[N - 1][0]);
      c.fillStyle = b.flash > 0 ? '#fff' : '#000'; oval(c, hx, hy, 36, 29, a);
      c.beginPath(); for (let i = -3; i <= 3; i++) hair(c, hx + Math.cos(a + i * 0.24) * 28, hy + Math.sin(a + i * 0.24) * 24, hx + Math.cos(a + i * 0.28) * 40, hy + Math.sin(a + i * 0.28) * 36, hx + Math.cos(a + i * 0.1) * 54, hy + Math.sin(a + i * 0.1) * 50, 8); c.fill();
      this.bigEye(c, hx + Math.cos(a - 1.1) * 17, hy + Math.sin(a - 1.1) * 15, 3.6, b); this.bigEye(c, hx + Math.cos(a + 1.1) * 17, hy + Math.sin(a + 1.1) * 15, 3.6, b);
      if (b.st === 'stuck') this.mark(c, hx, hy - 58);
    });
  }
  mark(c, x, y) { if (!this.marks) return; const o = Math.sin(this.t * 7) * 5; c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - 9, y - 8 + o); c.lineTo(x, y + o); c.lineTo(x + 9, y - 8 + o); c.stroke(); }
  beetle(c, b) {
    this.bossFx(c, b, () => {
      const fl = b.st === 'flip' || (b.dead), d = b.dir, x = b.x, sh = b.st === 'paw' ? Math.sin(b.t * 40) * 3 : 0, w = b.st === 'charge' ? b.t * 26 : b.st === 'paw' ? b.t * 14 : 0;
      c.save(); c.translate(x + sh, b.y);
      if (fl) { c.translate(0, -84); c.scale(1, -1); c.rotate(Math.sin(b.t * 5) * 0.05); }
      c.scale(d, 1);
      for (let i = 0; i < 3; i++) for (const s of [0, 1]) { const q = fl ? Math.sin(b.t * 13 + i * 2 + s * 3) * 13 : Math.sin(w + i * 2 + s * 3) * 11, bx = -34 + i * 32; limb(c, [[bx, -26], [bx + (i - 1) * 16 + q * 0.4 + s * 5, -44 + s * 6], [bx + (i - 1) * 26 + q + s * 9, 0]], 9, 4); }
      c.beginPath(); c.moveTo(-78, -20); c.bezierCurveTo(-82, -100, 40, -112, 52, -30); c.quadraticCurveTo(46, -12, -50, -12); c.fill();
      oval(c, 56, -34, 25, 23);
      limb(c, [[68, -44], [98, -56], [112, -88], [100, -102]], 13, 4); limb(c, [[72, -30], [100, -26], [116, -44]], 9, 4);
      limb(c, [[60, -52], [72, -80], [66, -96]], 3.5, 2);
      c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-68, -46); c.bezierCurveTo(-58, -90, 10, -98, 38, -62); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(44, -44); c.quadraticCurveTo(-10, -58, -76, -34); c.stroke();
      if (fl && !b.dead) { c.fillStyle = '#ddd'; c.globalAlpha = 0.75; for (let i = 0; i < 5; i++) oval(c, -48 + i * 21, -15, 9, 5); c.globalAlpha = 1; }
      this.bigEye(c, 66, -40, 4, b); c.restore();
      if (fl && !b.dead) this.mark(c, x, b.y - 118);
    });
  }
  spider(c, b) {
    this.bossFx(c, b, () => {
      const x = b.x, y = b.y;
      c.strokeStyle = '#000'; c.lineWidth = 2; if (b.st === 'wait') { c.beginPath(); c.moveTo(x, y - 900); c.lineTo(x, y); c.stroke(); }
      c.strokeStyle = c.fillStyle;
      for (const f of b.feet) {
        const hx = x + f.side * (18 + f.k * 5), hy = y + 6, up = Math.min(y - 70 - f.k * 16, f.y - 170), kx = lerp(hx, f.x, 0.5) + f.side * 34, a = [lerp(hx, kx, 0.55), lerp(hy, up, 0.7)];
        limb(c, [[hx, hy], a, [kx, up], [lerp(kx, f.x, 0.5) + f.side * 16, lerp(up, f.y, 0.5)], [f.x, f.y]], 13, 4.5);
        dot(c, kx, up, 8); dot(c, lerp(kx, f.x, 0.5) + f.side * 16, lerp(up, f.y, 0.5), 5);
        c.beginPath(); for (let i = 0; i < 5; i++) { const k = 0.2 + i * 0.15, px = lerp(kx, f.x, k) + f.side * 10, py = lerp(up, f.y, k); hair(c, px, py, px + f.side * 9, py - 3, px + f.side * 15, py + 6, 2.6); } c.fill();
      }
      const pu = 1 + Math.sin(this.t * 2) * 0.03; oval(c, x - b.dir * 20, y - 18, 58 * pu, 47 * pu); oval(c, x + b.dir * 26, y + 8, 31, 26);
      c.beginPath(); for (let i = 0; i < 16; i++) { const a = -3.3 + i * 0.23; hair(c, x + 16 + Math.cos(a) * 46, y - 18 + Math.sin(a) * 40, x + 16 + Math.cos(a) * 62, y - 18 + Math.sin(a) * 54, x + 16 + Math.cos(a + 0.1) * 74, y - 14 + Math.sin(a + 0.1) * 64, 5); } c.fill();
      limb(c, [[x - 36, y + 24], [x - 42, y + 42], [x - 34, y + 52]], 7, 3); limb(c, [[x - 18, y + 28], [x - 20, y + 46], [x - 26, y + 54]], 7, 3);
      for (const [ex, ey, r] of [[-40, 2, 3.6], [-28, 0, 4], [-46, 11, 2.2], [-20, 9, 2.4], [-33, 12, 2.4]]) this.bigEye(c, x + ex, y + ey, r, b);
      if (b.st !== 'wait' && b.inv <= 0 && !b.dead) this.mark(c, x + 12, y - 86);
    });
  }
  tick(c, b, w) {
    for (const q of b.balls) {
      c.strokeStyle = '#000'; c.lineWidth = 6; c.beginPath(); c.moveTo(q.x + 40, b.y0 - 900); c.quadraticCurveTo(q.x - 8, (b.y0 - 900 + q.y) / 2, q.x, q.y - 30); c.stroke();
      c.fillStyle = '#000'; dot(c, q.x, q.y, 42); c.beginPath();
      for (let i = 0; i < 22; i++) { const a = i * 1.1, r = 34 + hash(i) * 12; hair(c, q.x + Math.cos(a) * 26, q.y + Math.sin(a) * 26, q.x + Math.cos(a + 0.4) * r * 1.1, q.y + Math.sin(a + 0.4) * r * 1.1, q.x + Math.cos(a + 0.9) * (r + 12), q.y + Math.sin(a + 0.9) * (r + 12), 7); }
      c.fill(); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1.2; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(q.x, q.y, 14 + i * 7, i * 1.4, i * 1.4 + 1.9); c.stroke(); }
    }
    this.bossFx(c, b, () => {
      const cr = b.st === 'crushed' ? Math.min(1, b.t * 6) : 0, re = b.st === 'rear' ? Math.min(1, b.t * 1.8) : b.st === 'slam' ? Math.max(0, 1 - b.t * 12) : 0;
      const d = b.dir, x = b.x, y = b.y0, W = 122 + cr * 24, H = 84 * (1 - cr * 0.45), cy = y - 78 * (1 - cr * 0.42) - re * 34 + Math.sin(this.t * 2) * 2;
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
        const mv = b.st === 'walk' ? Math.sin(b.t * 5 + i * 1.9 + s) * 13 : 0, lx = x + s * (30 + i * 22), ly = cy + 40, fx = x + s * (78 + i * 34) + mv, rl = re && s === d && i > 1 ? re * 80 : 0;
        limb(c, [[lx, ly], [lerp(lx, fx, 0.55) + s * 12, ly - 34 - i * 5 - rl], [fx + s * 6, ly + 6 - rl], [fx, y - rl * 1.2]], 15, 6);
      }
      oval(c, x, cy, W, H, -d * re * 0.16); oval(c, x + d * (W - 8), cy + 26 - re * 14, 27, 20, d * 0.4);
      limb(c, [[x + d * (W + 10), cy + 30 - re * 14], [x + d * (W + 34), cy + 44 - re * 20]], 11, 7);
      c.strokeStyle = 'rgba(255,255,255,.26)'; c.lineWidth = 2;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(x, cy, W * (0.86 - i * 0.18), H * (0.86 - i * 0.16), 0, 3.5 + i * 0.1, 5.9 - i * 0.1); c.stroke(); }
      c.beginPath(); c.ellipse(x + d * W * 0.5, cy - H * 0.15, W * 0.3, H * 0.5, d * 0.5, 0, TAU); c.stroke();
      this.bigEye(c, x + d * (W + 4), cy + 18 - re * 14, 4.4, b); this.bigEye(c, x + d * (W - 12), cy + 14 - re * 14, 3.4, b);
      if (cr && !b.dead) this.mark(c, x, cy - H - 26);
    });
    c.fillStyle = '#000';
    for (const v of b.waves) { c.beginPath(); for (let i = -3; i <= 3; i++) hair(c, v.x + i * 6, b.y0 + 4, v.x + i * 6 + v.d * 4, b.y0 - 16, v.x + i * 6 + v.d * 14, b.y0 - 34 + Math.abs(i) * 8, 9); c.fill(); this.light(c, v.x, b.y0 - 12, 34, 0.5); }
    for (const m of b.minis) if (m.alive) this.foe(c, { type: 'tick', x: m.x, y: b.y0, dir: m.d, t: m.t, sp: 40 }, w);
  }

  // ------------------------------------------------- pictogramas de controle
  hint(c, x, y, type, a, kind) {
    if (a <= 0) return;
    const t = this.t, tp = (t % 1.6) / 1.6, press = tp > 0.3 && tp < 0.62;
    c.save(); c.translate(x, y); c.globalAlpha = a * 0.92; c.lineCap = c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = c.fillStyle = '#fff';
    this.light(c, 0, 0, 90, a * 0.2); c.globalAlpha = a * 0.92;
    const arrow = (px, py, r, s = 7) => { c.save(); c.translate(px, py); c.rotate(r); c.beginPath(); c.moveTo(-s * 0.5, -s); c.lineTo(s * 0.5, 0); c.lineTo(-s * 0.5, s); c.stroke(); c.restore(); };
    const jumpKey = (px, py, on) => {
      if (kind === 'key') { c.beginPath(); c.roundRect(px - 24, py - 9 + (on ? 3 : 0), 48, 18, 5); on ? c.fill() : c.stroke(); c.beginPath(); c.strokeStyle = on ? '#000' : '#fff'; c.moveTo(px - 9, py - 1 + (on ? 3 : 0)); c.lineTo(px - 9, py + 3 + (on ? 3 : 0)); c.lineTo(px + 9, py + 3 + (on ? 3 : 0)); c.lineTo(px + 9, py - 1 + (on ? 3 : 0)); c.stroke(); c.strokeStyle = '#fff'; }
      else { c.beginPath(); c.arc(px, py, on ? 12 : 15, 0, TAU); on ? c.fill() : c.stroke(); if (!on) arrow(px, py + 1, -Math.PI / 2, 5); }
    };
    const stick = (px, py, dx, dy) => {
      if (kind === 'key') { c.beginPath(); c.roundRect(px - 13, py - 13, 26, 26, 5); c.stroke(); arrow(px, py, Math.atan2(dy, dx)); }
      else { c.globalAlpha = a * 0.5; c.beginPath(); c.arc(px, py, 19, 0, TAU); c.stroke(); c.globalAlpha = a * 0.92; const o = 9 * Math.sin(tp * Math.PI); c.beginPath(); c.arc(px + dx * o, py + dy * o, 8, 0, TAU); c.fill(); }
    };
    if (type === 'move') { if (kind === 'key') { stick(-18, 0, -1, 0); stick(18, 0, 1, 0); } else { const s = Math.sin(t * 2); stick(0, 0, s > 0 ? 1 : -1, 0); arrow(-34, 0, Math.PI, 5); arrow(34, 0, 0, 5); } }
    if (type === 'jump') jumpKey(0, 0, press);
    if (type === 'hang') { jumpKey(-30, 6, press); arrow(8, 2, 0, 5); c.beginPath(); c.moveTo(38, -26); c.quadraticCurveTo(34, 0, 38 + Math.sin(t * 2) * 9, 20); c.stroke(); dot(c, 38 + Math.sin(t * 2) * 6, 10, 4.5); }
    if (type === 'climb') { stick(-22, 0, 0, -1); c.beginPath(); c.moveTo(20, 26); c.quadraticCurveTo(20, -4, 26, -28); c.stroke(); dot(c, 21, 18 - tp * 34, 4.5); }
    if (type === 'spring') { c.beginPath(); c.moveTo(-24, 20); c.quadraticCurveTo(-4, 4 + (press ? 10 : 0), 22, 12 + (press ? 6 : 0)); c.stroke(); dot(c, 10, press ? 6 : 4 - 40 * Math.sin(((tp + 0.38) % 1) * Math.PI), 4.5); }
    if (type === 'double') { const on = (tp > 0.15 && tp < 0.3) || (tp > 0.45 && tp < 0.6); jumpKey(-26, 6, on); arrow(20, 12, -Math.PI / 2); arrow(20, -4, -Math.PI / 2); }
    if (type === 'glide') { jumpKey(-26, 6, tp > 0.2 && tp < 0.95); c.beginPath(); c.arc(22, -4, 14, Math.PI, 0); c.stroke(); c.beginPath(); c.moveTo(8, -4); c.lineTo(22, 14 + 0); c.lineTo(36, -4); c.stroke(); dot(c, 22, 17, 3.6); }
    if (type === 'lever') { const q = -0.4 + 1.7 * Math.min(1, tp * 1.7), px = Math.sin(q) * 34, py = 18 - Math.cos(q) * 34; c.beginPath(); c.moveTo(0, 18); c.quadraticCurveTo(-4, 0, px, py); c.stroke(); dot(c, px, py + 5, 4.5); }
    if (type === 'vault') { const h = tp < 0.55 ? Math.sin((tp / 0.55) * 1.57) : 0, px = -22 - h * 20, py = -18 + h * 20; c.beginPath(); c.moveTo(-26, 26); c.quadraticCurveTo(-24, 0, px, py); c.stroke(); if (tp < 0.55) dot(c, px, py + 5, 4.5); else { const k = (tp - 0.55) / 0.45; dot(c, -22 + k * 62, -18 - k * 50 + k * k * 44, 4.5); } jumpKey(36, 16, tp > 0.5 && tp < 0.75); }
    if (type === 'sling') { const q = tp < 0.55 ? Math.sin((tp / 0.55) * 1.57) * 18 : 0; c.beginPath(); c.moveTo(-42, -10); c.lineTo(-26 - q, q); c.lineTo(-10, -10); c.stroke(); if (tp < 0.55) dot(c, -26 - q, q, 4.5); else { const k = (tp - 0.55) / 0.45; dot(c, -26 + k * 56, -k * 40 + k * k * 24, 4.5); } jumpKey(32, 10, tp > 0.5 && tp < 0.75); }
    c.restore();
  }
}
