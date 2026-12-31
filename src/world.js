// Simulação do jogo em passo fixo (1/60 s), sem nada de tela: o mesmo código
// roda no navegador e nos testes em Node.
import { buildLevel, CELL, GRAV } from './level.js';
import { makeBoss, updateBoss } from './bosses.js';

export const DT = 1 / 60;
const HW = 8, HH = 24;          // meia largura e altura do Cteno
const RUN = 215, JUMP = 625, DJUMP = 560;
const ROPE_G = 1300;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const toward = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));

const FOE = {
  mite: { w: 26, h: 18, sp: 42 }, larva: { w: 46, h: 14, sp: 18 },
  hopper: { w: 24, h: 24, sp: 0 }, louse: { w: 24, h: 26, sp: 0 },
  mosq: { w: 26, h: 22, sp: 0 }, beetle: { w: 40, h: 24, sp: 62 },
  tick: { w: 34, h: 22, sp: 26 },
};

export class World {
  constructor(save, known = []) {
    this.known = new Set(known); this.best = 0; this.still = 0; this.tip = null; this.fight = 0; this.moved = 0;
    this.L = buildLevel();
    this.t = 0;
    this.events = [];
    this.drops = new Set(save?.drops || []);
    this.cp = clamp(save?.cp | 0, 0, this.L.checks.length - 1);
    this.deaths = save?.deaths | 0;
    this.won = false;
    this.L.gates.forEach((g) => { g.open = 0; g.go = false; });
    this.respawn(true);
  }

  save() { return { cp: this.cp, drops: [...this.drops], deaths: this.deaths }; }
  emit(n, d = {}) { this.events.push({ ...d, n }); }

  // ---------- terreno ----------
  ground(x) {
    const ys = this.L.ys, i = Math.floor(x / CELL);
    if (i < 0 || i >= ys.length - 1) return null;
    const a = ys[i], b = ys[i + 1];
    if (a == null || b == null) return null;
    return a + (b - a) * (x / CELL - i);
  }
  // Altura da borda mais próxima, para saber quando uma queda acabou.
  floorNear(x) {
    const ys = this.L.ys;
    let l = clamp(Math.floor(x / CELL), 0, ys.length - 1), r = l;
    while (l > 0 && ys[l] == null) l--;
    while (r < ys.length - 1 && ys[r] == null) r++;
    return Math.max(ys[l] ?? -1e9, ys[r] ?? -1e9);
  }
  *solids() {
    yield* this.L.blocks;
    for (const g of this.L.gates) if (g.open < 0.7) yield g;
    const b = this.boss;
    if (b && !b.dead) {
      yield { x: b.x0 - 46, y: b.y - 1500, w: 46, h: 1500 };
      yield { x: b.x1, y: b.y - 1500, w: 46, h: 1500 };
    }
  }

  // ---------- (re)nascimento ----------
  respawn(first) {
    const L = this.L, c = L.checks[this.cp];
    this.can = { double: false, glide: false };
    this.maxHp = 5;
    this.bosses = L.bosses.map((d) => {
      const b = makeBoss(d);
      if (d.x1 < c.x) { b.dead = b.gone = true; this.maxHp++; if (d.gift) this.can[d.gift] = true; }
      return b;
    });
    this.boss = null; this.fight = 0;
    this.foes = L.foes.map((f) => ({
      ...f, ...FOE[f.type], x0: f.x, y0: f.y, dir: -1, t: (f.x % 97) / 30, vx: 0, vy: 0, alive: true,
    }));
    for (const r of L.ropes) { r.amp = r.A; r.cool = 0; r.th = r.A * Math.sin(r.ph); }
    for (const p of L.poles) { p.cool = 0; p.sway = 0; }
    for (const s of L.springs) s.bend = 0;
    for (const v of L.vaults) { v.k = 0; v.cool = 0; v.snap = 0; }
    for (const s of L.slings) { s.cool = 0; s.px = s.py = 0; }
    for (const l of L.levers) {
      l.cool = 0;
      const open = l.gate != null && (L.gates[l.gate].go || l.x < c.x - 900);
      l.done = open; l.th = open ? 1.42 : -0.3;
      if (open) { L.gates[l.gate].go = true; L.gates[l.gate].open = 1; }
    }
    const p0 = first && this.cp === 0 ? L.start : c;
    this.p = {
      x: p0.x, y: this.ground(p0.x), vx: 0, vy: 0, face: 1, mode: 'free', on: true,
      hp: this.maxHp, inv: first ? 0 : 1, coyote: 0, buf: 0, air2: false, launched: 0,
      glide: false, t: 0, ref: null, s: 0, guided: 0, ang: 0, run: 0, squash: 0,
    };
    this.safe = { x: this.p.x, y: this.p.y };
    this.emit(first ? 'start' : 'respawn', { x: this.p.x, y: this.p.y });
  }

  hurt(fromX, dmg = 1) {
    const p = this.p;
    if (p.inv > 0 || p.mode === 'dead' || this.won) return;
    p.hp -= dmg;
    this.release();
    p.vx = (p.x < fromX ? -1 : 1) * 260; p.vy = -330; p.on = false;
    p.inv = 1.8; p.launched = 0; p.guided = 0;
    if (p.hp <= 0) { p.mode = 'dead'; p.t = 0; this.deaths++; this.emit('die', { x: p.x, y: p.y }); }
    else this.emit('hurt', { x: p.x, y: p.y });
  }
  release() {
    const p = this.p;
    if (p.ref) p.ref.cool = 0.5;
    if (p.mode !== 'dead') p.mode = 'free';
    p.ref = null; p.air2 = this.can.double; p.ang = 0; p.glide = false;
  }
  bounce(v, inp) { const p = this.p; p.vy = -(inp?.jump ? v * 1.3 : v); p.on = false; p.air2 = this.can.double; p.launched = 0; p.guided = 0; p.squash = 0.2; }

  // ---------- passo ----------
  step(inp) {
    this.t += DT;
    const p = this.p, L = this.L;
    p.t += DT;
    p.inv = Math.max(0, p.inv - DT);
    p.squash = toward(p.squash, 0, DT * 1.6);
    this.stepThings();
    if (p.mode === 'dead') {
      p.vy += GRAV * DT; this.move(p.vx * DT, p.vy * DT); if (p.on) p.vx *= 0.85;
      if (p.t > 1.5) this.respawn();
      return;
    }
    if (inp.jumpP) p.buf = 0.14; else p.buf = Math.max(0, p.buf - DT);
    if (Math.abs(inp.x) > 0.25 && p.mode !== 'sling') p.face = Math.sign(inp.x);
    const px = p.x;
    this[p.mode](inp);
    if (p.on && (this.moved += Math.abs(p.x - px)) > 160) this.learn('move');
    if (p.mode === 'free') this.tryGrab(inp);
    this.contacts(inp);
    this.stepFoes(inp);
    this.stepBoss(inp);
    this.progress();
    this.guide();
  }

  free(inp) {
    const p = this.p;
    let f = Math.abs(inp.x) > 0.25 ? clamp(inp.x * 1.25, -1, 1) : 0;
    if (p.on) {
      p.vx = toward(p.vx, f * RUN, (f ? 1500 : 1900) * DT);
      p.coyote = 0.11; p.launched = 0; p.guided = 0; p.air2 = this.can.double; p.glide = false;
    } else {
      p.coyote -= DT;
      if (p.guided > 0) p.guided -= DT;                   // voo da alavanca: trajetória certa
      else if (p.launched > 0) { p.launched -= DT; if (f) p.vx = toward(p.vx, f * Math.max(RUN, Math.abs(p.vx)), 330 * DT); }
      else p.vx = toward(p.vx, f * RUN, (f ? 1250 : 420) * DT);
    }
    if (p.buf > 0) {
      if (p.coyote > 0) { p.vy = -JUMP; p.on = false; p.coyote = 0; p.buf = 0; p.cut = true; this.learn('jump'); this.emit('jump', { x: p.x, y: p.y }); }
      else if (p.air2 && p.t > 0.12) {
        p.vy = -DJUMP; p.air2 = false; p.buf = 0; p.cut = true; p.launched = 0; p.guided = 0;
        this.learn('double'); this.emit('double', { x: p.x, y: p.y });
      }
    }
    if (!inp.jump && p.cut && p.vy < -260) p.vy = -260;   // salto curto ao soltar
    if (p.vy > -200) p.cut = false;

    let g = p.vy > 0 && p.guided <= 0 ? GRAV * 1.12 : GRAV;
    const d = this.L.drafts.find((q) => p.x > q.x && p.x < q.x + q.w && p.y < q.y0 && p.y > q.y1 - 60);
    p.glide = !p.on && this.can.glide && inp.jump && (p.vy > 0 || !!d);
    if (d && !p.on) {
      if (p.glide) { this.learn('glide'); p.vy = toward(p.vy, p.y > d.y1 ? -270 : 20, 2300 * DT); g = 0; }
      else g *= 0.6;
    }
    p.vy = Math.min(p.vy + g * DT, p.glide ? 105 : 760);
    this.move(p.vx * DT, p.vy * DT);
    if (p.on) p.run += Math.abs(p.vx) * DT;
  }

  move(dx, dy) {
    const p = this.p, wasOn = p.on, y0 = p.y;
    // horizontal
    let nx = clamp(p.x + dx, 20, this.L.width - 20);
    const probe = nx + Math.sign(dx) * HW, gy = this.ground(probe);
    const tol = wasOn ? Math.abs(dx) * 1.7 + 4 : 5;
    if (dx && gy != null && p.y - gy > tol) { nx = p.x; p.vx = 0; }
    for (const b of this.solids()) {
      if (nx + HW > b.x && nx - HW < b.x + b.w && p.y > b.y + 2 && p.y - HH < b.y + b.h) {
        const l = p.x < b.x + b.w / 2;
        nx = l ? b.x - HW - 0.01 : b.x + b.w + HW + 0.01; p.vx = 0;
      }
    }
    p.x = nx;
    // vertical
    const oy = p.y;
    p.y += dy; p.on = false;
    const g = this.ground(p.x);
    if (g != null && (p.y >= g || (wasOn && dy >= 0 && g - p.y < 12))) {
      p.y = g; p.on = true;
    }
    for (const b of this.solids()) {
      if (p.x + HW > b.x && p.x - HW < b.x + b.w && p.y > b.y && p.y - HH < b.y + b.h) {
        if (dy < 0) { p.y = b.y + b.h + HH; p.vy = Math.max(0, p.vy); }
        else if (oy <= b.y + 4) { p.y = b.y; p.on = true; }
      }
    }
    if (p.on) {
      if (!wasOn && p.vy > 120) { this.emit('land', { x: p.x, y: p.y, v: p.vy }); p.squash = clamp(p.vy / 2600, 0.08, 0.28); }
      p.vy = 0;
      const a = this.ground(p.x - 45), b = this.ground(p.x + 45);
      if (a != null && b != null && p.mode !== 'dead' && Math.abs(a - b) < 60) this.safe = { x: p.x, y: p.y };
    }
    // caiu no escuro entre os pelos: volta ao último chão firme, sem punição
    const pit = this.L.pits.find((q) => p.x > q.x0 && p.x < q.x1);
    if (p.y > (pit ? pit.bot - 40 : this.floorNear(p.x) + 330)) {
      if (p.mode === 'dead') return;
      this.emit('fall', { x: p.x, y: p.y });
      p.x = this.safe.x; p.y = this.safe.y; p.vx = p.vy = 0; p.on = true; p.inv = 1.2; p.launched = p.guided = 0; p.mode = 'free';
    }
    return y0;
  }

  // ---------- agarrar ----------
  tryGrab(inp) {
    const p = this.p, L = this.L;
    const hx = p.x, hy = p.y - 16;
    if (!(p.on && inp.y > -0.6) && inp.y < 0.7) {
      for (const r of L.ropes) {
        const h = hy - r.ay;
        if (r.cool > 0 || Math.abs(r.ax - hx) > r.L || h < 30 || h > r.L + 14) continue;
        const ss = Math.min(r.L, h / Math.max(0.6, 1 - (1 - Math.cos(r.th)) * Math.min(1, h / r.L))), { x, y } = ropePt(r, ss);
        if (Math.hypot(x - hx, y - hy) < 25) {
          p.mode = 'rope'; p.ref = r; p.s = Math.min(ss, r.L - 6); p.on = false; p.t = 0; p.buf = 0;
          this.learn('hang'); this.emit('grab', { x, y }); return;
        }
      }
      for (const q of L.poles) {
        if (q.cool > 0 || Math.abs(q.x - hx) > 80) continue;
        const s = q.by - hy;
        if (s < 14 || s > q.H + 6) continue;
        if (Math.abs(polePt(q, s).x - hx) < 13) {
          p.mode = 'pole'; p.ref = q; p.s = Math.min(s, q.H - 4); p.on = false; p.t = 0; p.buf = 0; p.vx = p.vy = 0;
          this.emit('grab', { x: hx, y: hy }); return;
        }
      }
    }
    if (p.on) return;
    for (const l of L.levers) {
      if (l.done || l.cool > 0) continue;
      const t = leverTip(l);
      if (Math.hypot(t.x - hx, t.y - hy) < 28) {
        p.mode = 'lever'; p.ref = l; p.t = 0; p.vx = p.vy = 0; this.emit('grab', t); return;
      }
    }
    for (const v of L.vaults) {
      if (v.cool > 0 || Math.hypot(v.x - hx, v.y - hy) > (p.guided > -0.3 && p.launched > 0 ? 44 : 32)) continue;
      p.mode = 'vault'; p.ref = v; p.t = 0; p.vx = p.vy = 0; p.buf = 0; p.guided = 0; this.emit('grab', v); return;
    }
    for (const s of L.slings) {
      if (s.cool > 0) continue;
      if (Math.hypot(s.x - hx, s.y - hy) < 34) {
        p.mode = 'sling'; p.ref = s; p.t = 0; p.vx = p.vy = 0; p.buf = 0; p.ang = 0; p.free = false; s.rot = 0;
        this.emit('grab', s); return;
      }
    }
  }

  rope(inp) {
    const p = this.p, r = p.ref, w = ropeW(r), om = r.amp * w * Math.cos(r.ph);
    const push = Math.abs(inp.x) > 0.25 && Math.sign(inp.x) === Math.sign(om);
    r.amp = toward(r.amp, push ? 0.88 : 0.5, (push ? 0.42 : 0.2) * DT);
    p.s = clamp(p.s + (Math.abs(inp.y) > 0.4 ? inp.y : 0) * 120 * DT, 40, r.L - 4);
    const q = ropePt(r, p.s); p.x = q.x; p.y = q.y + 16; p.ang = -r.th * 1.25;
    if (p.buf > 0) {
      const v = om * p.s;
      this.release();
      if (inp.y > 0.7) { p.vx = 0; p.vy = 40; }
      else {
        p.vx = clamp(Math.cos(r.th) * v * 1.05 + inp.x * 120, -430, 430);
        p.vy = clamp(-Math.sin(r.th) * v - 490, -700, -330);
      }
      p.launched = 0.9; p.buf = 0; p.t = 0;
      this.emit('leap', { x: p.x, y: p.y });
    }
  }

  pole(inp) {
    const p = this.p, q = p.ref;
    p.s = clamp(p.s - (Math.abs(inp.y) > 0.35 ? inp.y : 0) * 175 * DT, 22, q.H - 2);
    if (p.s > 200) this.learn('climb');
    q.sway = toward(q.sway, p.face * 16 * (p.s / q.H), 40 * DT);
    const t = polePt(q, p.s);
    p.x = t.x - p.face * 5; p.y = t.y + 16;
    const g = this.ground(p.x);
    if (inp.y > 0.4 && g != null && p.y >= g - 2) { p.y = g; this.release(); p.on = true; return; }
    if (p.buf > 0) {
      const f = Math.abs(inp.x) > 0.25 ? Math.sign(inp.x) : p.face;
      this.release();
      p.face = f; p.vx = f * 245; p.vy = inp.y > 0.7 ? 0 : -545; p.launched = 0.35; p.buf = 0; p.t = 0;
      this.emit('leap', { x: p.x, y: p.y });
    }
  }

  // A ponta do pelo cede com o peso: é a alavanca.
  lever() {
    const p = this.p, l = p.ref;
    l.th = Math.min(1.42, l.th + (0.7 + p.t * 4.2) * DT);
    const t = leverTip(l);
    p.x = t.x; p.y = Math.min(t.y + 14, l.y); p.face = l.dir;
    if (l.th >= 1.42) {
      l.done = true; this.release(); p.vy = -240; p.vx = l.dir * -40;
      if (l.gate != null) { const g = this.L.gates[l.gate]; g.go = true; this.emit('gate', { x: g.x, y: l.y }); }
      if (l.ball != null) { l.back = 3.4; const b = this.boss; if (b?.balls) b.balls[l.ball].go = true; }
      this.learn('lever'); this.emit('lever', { x: l.x, y: l.y });
    }
  }

  // Pelo-alavanca: verga para trás com o peso; o salto solta a mola.
  vault(inp) {
    const p = this.p, v = p.ref, k = clamp(p.t / 0.45, 0, 1);
    v.k = 1 - (1 - k) ** 3;
    const q = vaultTip(v);
    p.x = q.x; p.y = q.y + 14; p.face = v.dir;
    if (p.buf > 0 && k > 0.6) {
      this.release(); v.cool = 0.9; v.snap = 1; p.buf = 0; p.cut = false; p.t = 0;
      p.vx = (v.tx - p.x) / v.T; p.vy = (v.ty - p.y - 0.5 * GRAV * v.T * v.T) / v.T;
      this.learn('vault'); p.guided = v.T - 0.02; p.launched = v.T + 0.3;
      this.emit('sling', { x: p.x, y: p.y });
    } else if (p.buf > 0) p.buf = 0.14;
    else if (inp.y > 0.8 && p.t > 0.7) { this.release(); v.cool = 0.9; }
  }

  slingAim(s) {
    let { vx, vy } = s;
    if (s.track) {
      const b = this.boss;
      if (b && !b.dead) {
        const dx = b.x - s.x, dy = b.y - s.y, T = clamp(Math.hypot(dx, dy) / 720, 0.34, 0.75);
        vx = dx / T; vy = (dy - 0.5 * GRAV * T * T) / T;
      }
    }
    const a = s.rot || 0, c = Math.cos(a), n = Math.sin(a);
    return { vx: vx * c - vy * n, vy: vx * n + vy * c };
  }
  sling(inp) {
    const p = this.p, s = p.ref;
    // só aceita ajuste de mira depois de soltar o direcional uma vez
    if (Math.hypot(inp.x, inp.y) < 0.3) p.free = true;
    let v = this.slingAim(s);
    if (p.free && Math.hypot(inp.x, inp.y) > 0.3) {
      const cr = v.vx * inp.y - v.vy * inp.x;
      s.rot = clamp((s.rot || 0) + Math.sign(cr) * 0.7 * DT, -0.6, 0.6);
    }
    v = this.slingAim(s);
    const m = Math.hypot(v.vx, v.vy), k = clamp(p.t / 0.45, 0, 1), e = 62 * (1 - (1 - k) ** 3);
    s.px = (-v.vx / m) * e; s.py = Math.min((-v.vy / m) * e, 58);
    p.x = s.x + s.px; p.y = s.y + s.py + 14; p.face = Math.sign(v.vx);
    if (p.buf > 0 && k > 0.55) {
      p.x = s.x; p.y = s.y + 14;
      this.release(); s.cool = 1; s.twang = 1; s.px = s.py = 0;
      this.learn('sling'); p.vx = v.vx; p.vy = v.vy; p.launched = 1.6; p.buf = 0; p.cut = false; p.t = 0;
      this.emit('sling', { x: p.x, y: p.y });
    } else if (k <= 0.55 && p.buf > 0) p.buf = 0.14;
    if (inp.y > 0.8 && p.t > 0.6 && p.free) { p.drop = (p.drop || 0) + DT; if (p.drop > 0.5) { this.release(); s.cool = 1; s.px = s.py = 0; p.drop = 0; } } else p.drop = 0;
  }

  spring() {
    const p = this.p, s = p.ref;
    s.bend = Math.min(1, p.t / 0.16);
    p.x = s.x; p.y = s.y + s.bend * 9;
    if (p.t > 0.17) {
      this.release(); s.cool = 0.4;
      p.vy = -s.v; p.vx = 60 * s.dir; p.launched = 0; p.cut = false; p.t = 0;
      this.learn('spring'); this.emit('spring', { x: p.x, y: p.y });
    }
  }

  // ---------- mundo ----------
  stepThings() {
    const L = this.L;
    for (const r of L.ropes) {
      r.cool = Math.max(0, r.cool - DT);
      // gentileza: o próximo pelo se apressa em voltar para quem já está no ar
      // e se demora do lado dele, à espera
      const q = this.p, ahead = (r.ax - q.x) * Math.sign(q.vx), wait = q.mode === 'free' && !q.on && ahead > 0 && ahead < 340;
      r.ph += ropeW(r) * DT * (!wait ? 1 : r.th * Math.sign(q.vx) > -0.1 ? 2.1 : 0.55);
      if (this.p.ref !== r) r.amp = toward(r.amp, r.A, 0.15 * DT);
      r.th = r.amp * Math.sin(r.ph);
    }
    for (const q of L.poles) { q.cool = Math.max(0, q.cool - DT); if (this.p.ref !== q) q.sway = toward(q.sway, 0, 50 * DT); }
    for (const s of L.springs) { s.cool = Math.max(0, (s.cool || 0) - DT); if (this.p.ref !== s) s.bend = toward(s.bend, 0, 6 * DT); }
    for (const v of L.vaults) { v.cool = Math.max(0, v.cool - DT); v.snap = Math.max(0, v.snap - DT * 1.3); if (this.p.ref !== v) v.k = toward(v.k, 0, 9 * DT); }
    for (const s of L.slings) { s.cool = Math.max(0, s.cool - DT); s.twang = Math.max(0, (s.twang || 0) - DT); }
    for (const l of L.levers) {
      l.cool = Math.max(0, l.cool - DT);
      if (l.back > 0 && (l.back -= DT) <= 0) l.done = false;
      if (!l.done && this.p.ref !== l) l.th = toward(l.th, -0.3, 1.5 * DT);
    }
    for (const g of L.gates) if (g.go) g.open = Math.min(1, g.open + DT * 0.8);
  }

  contacts(inp) {
    const p = this.p, L = this.L;
    if (p.mode === 'free' && p.vy >= 0 && inp.y < 0.7) for (const s of L.springs) {
      if (!(s.cool > 0) && Math.abs(p.x - s.x) < 26 && p.y > s.y - 6 && p.y < s.y + 22) {
        p.mode = 'spring'; p.ref = s; p.t = 0; p.vx = 0; p.on = false;
      }
    }
    for (const b of L.burrs) if (Math.hypot(p.x - b.x, p.y - 10 - b.y) < b.r + 7) this.hurt(b.x);
    L.drops.forEach((d, i) => {
      if (Math.abs(d.x - p.x) < 26 && Math.abs(d.y - (p.y - 12)) < 28 && !this.drops.has(i)) {
        this.drops.add(i); this.emit('drop', d);
        if (this.drops.size % 8 === 0 && p.hp < this.maxHp) { p.hp++; this.emit('heal', p); }
      }
    });
  }

  progress() {
    const p = this.p, L = this.L;
    for (let i = this.cp + 1; i < L.checks.length; i++) {
      const c = L.checks[i];
      if (Math.abs(p.x - c.x) < 40 && Math.abs(p.y - c.y) < 160) {
        this.cp = i; p.hp = this.maxHp; this.emit('check', c);
      }
    }
    if (p.x > L.end - 6 && !p.on && p.y < L.endY + 60 && !this.won) { this.won = true; this.emit('end', p); }
  }

  learn(k) { if (!this.known.has(k)) { this.known.add(k); this.emit('learn'); } }

  // Dicas: cada uma só até o gesto ser feito pela primeira vez. Depois disso,
  // só quando o jogador passa um bom tempo sem avançar.
  guide() {
    const p = this.p, L = this.L;
    this.tip = null;
    if (p.x > this.best + 30) { this.best = p.x; this.still = 0; } else this.still += DT;
    if (this.boss && !this.boss.dead) { this.fight += DT; this.still = 0; return; }
    this.fight = 0;
    if (this.gift && !this.known.has(this.gift) && (this.giftT += DT) < 9) { this.tip = { type: this.gift, x: p.x, y: p.y - 96 }; return; }
    const h = L.hints.find((q) => !this.known.has(q.type) && Math.abs(q.x - p.x) < 300 && Math.abs(q.y - p.y) < 420);
    if (h) { this.tip = h; return; }
    if (this.still < 9 || p.x > L.hair.x0) return;
    const near = (a, type, X = (q) => q.x, Y = (q) => q.y) => a.filter((q) => X(q) > p.x - 160 && X(q) < p.x + 460 && Math.abs(Y(q) - p.y) < 520).map((q) => ({ type, d: Math.abs(X(q) - p.x), x: clamp(X(q), p.x - 120, p.x + 150) }));
    const c = [
      ...near(L.levers.filter((l) => !l.done && l.gate != null), 'lever'), ...near(L.vaults, 'vault'), ...near(L.slings.filter((s) => !s.track), 'sling'),
      ...near(L.springs, 'spring'), ...near(L.poles, 'climb', undefined, (q) => q.by - q.H / 2), ...near(L.ropes, 'hang', (q) => q.ax, (q) => q.ay + q.L),
      ...(this.can.glide ? near(L.drafts, 'glide', (q) => q.x + 40, () => p.y) : []),
    ].sort((a, b) => a.d - b.d)[0];
    this.tip = { type: c ? c.type : this.can.double ? 'double' : 'jump', x: c ? c.x : p.x, y: p.y - 120 };
  }
  // Seta sobre o ponto fraco do chefe: demora a aparecer.
  get mark() { return this.fight > (this.known.has(`boss-${this.boss?.type}`) ? 18 : 6); }

  stepFoes(inp) {
    const p = this.p;
    for (const e of this.foes) {
      if (!e.alive || Math.abs(e.x - p.x) > 900) continue;
      e.t += DT;
      if (e.type === 'louse') e.y = e.y0 + e.amp * (0.5 + 0.5 * Math.sin(e.t * 1.3)) + 20;
      else if (e.type === 'mosq') this.mosquito(e, p);
      else if (e.type === 'hopper') {
        const g = this.ground(e.x);
        if (e.vy === 0 && e.t > 1.5) { e.vy = -430; e.dir = e.x > e.x0 ? -1 : 1; e.vx = e.dir * 90; e.t = 0; }
        if (e.vy !== 0) {
          e.vy += GRAV * DT; e.y += e.vy * DT;
          if (this.ground(e.x + e.vx * DT + e.dir * 12) != null) e.x += e.vx * DT;
          if (g != null && e.y >= g && e.vy > 0) { e.y = g; e.vy = 0; }
        } else if (g != null) e.y = g;
      } else {
        const nx = e.x + e.dir * e.sp * DT, g = this.ground(nx + e.dir * 14);
        const y = this.ground(nx);
        if (g == null || y == null || Math.abs(g - y) > 22 || Math.abs(nx - e.x0) > e.range) e.dir *= -1;
        else { e.x = nx; e.y = y; }
      }
      if (Math.abs(e.x - p.x) < e.w / 2 + HW && p.y > e.y - e.h && p.y - HH < e.y) {
        if (p.vy > 40 && !p.on && p.y - p.vy * DT < e.y - e.h * 0.35 || p.launched > 0.5 && p.mode === 'free') {
          e.alive = false; this.emit('squish', { x: e.x, y: e.y - e.h / 2 }); this.bounce(430, inp);
        } else if (p.mode !== 'lever' && p.mode !== 'sling' && p.mode !== 'vault') this.hurt(e.x);
      }
    }
  }

  // Mosquito: paira, zumbe avisando e dá uma estocada; depois volta.
  mosquito(e, p) {
    e.st ??= 'hover';
    const hx = e.x0 + Math.sin(e.t * 0.8) * 60, hy = e.y0 + Math.sin(e.t * 2.1) * 16, d = Math.hypot(p.x - e.x, p.y - 12 - e.y);
    e.q = (e.q || 0) + DT;
    if (e.st === 'hover') {
      e.x += (hx - e.x) * DT * 1.8; e.y += (hy - e.y) * DT * 1.8;
      e.dir = p.x < e.x ? -1 : 1;
      if (e.q > 2 && d < 270 && p.inv <= 0 && p.mode === 'free') { e.st = 'aim'; e.q = 0; this.emit('whine', e); }
    } else if (e.st === 'aim') {
      e.x -= e.dir * 22 * DT; e.y -= 16 * DT;
      if (e.q > 0.75) { const m = Math.max(1, d); e.vx = ((p.x - e.x) / m) * 310; e.vy = ((p.y - 8 - e.y) / m) * 310; e.st = 'dart'; e.q = 0; }
    } else {
      e.x += e.vx * DT; e.y += e.vy * DT;
      const g = this.ground(e.x); if (g != null && e.y > g - 4) { e.y = g - 4; e.vy = 0; }
      if (e.q > 0.7) { e.st = 'hover'; e.q = -0.8; }
    }
  }

  stepBoss(inp) {
    const p = this.p;
    if (!this.boss) {
      const b = this.bosses.find((q) => !q.dead && p.x > q.x0 + 150 && p.x < q.x1 - 60 && p.y > q.y - 400);
      if (b) { this.boss = b; this.emit('boss', b); }
    }
    for (const b of this.bosses) if (b === this.boss || (b.dead && !b.gone)) updateBoss(this, b, DT, inp);
    const b = this.boss;
    if (b?.dead && b.t > 1.6) {
      b.gone = true; this.boss = null; this.maxHp++; p.hp = this.maxHp;
      if (b.gift) { this.can[b.gift] = true; p.air2 = this.can.double; }
      this.gift = b.gift; this.giftT = 0; this.emit('gift', { gift: b.gift, x: p.x, y: p.y });
    }
  }
}

export const ropeW = (r) => Math.sqrt(ROPE_G / r.L);
// O pelo pendente é um fio só: reto na raiz e curvando rumo à ponta.
export function ropePt(r, s) {
  const k = Math.max(0, s / r.L), u = Math.max(0, (s + 320) / (r.L + 320));
  return { x: r.ax + Math.sin(r.th) * r.L * u ** 2.3, y: r.ay + s * (1 - (1 - Math.cos(r.th)) * k) };
}
export const vaultTip = (v) => ({ x: v.x - v.dir * 84 * v.k, y: v.y + 60 * v.k });
export function polePt(q, s) {
  const k = (s / q.H) ** 2;
  return { x: q.x + (q.lean + (q.sway || 0)) * k, y: q.by - s };
}
export function leverTip(l) {
  return { x: l.x + Math.sin(l.th) * l.H * l.dir, y: l.y - Math.max(6, Math.cos(l.th) * l.H) };
}
