// Fase única: da testa à ponta da cauda. Tudo é montado com um cursor que
// anda para a direita; y cresce para baixo e "y" é a altura atual do chão.
export const CELL = 20;
export const GRAV = 1500;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildLevel() {
  const ys = [];
  const L = {
    ys, vaults: [], pits: [], blocks: [], ropes: [], poles: [], springs: [], slings: [],
    levers: [], gates: [], checks: [], drops: [], foes: [], bosses: [],
    drafts: [], burrs: [], zones: [], hints: [],
  };
  const R = rng(77);
  let y = 0;
  const X = () => ys.length * CELL;

  // ---------- terreno ----------
  const flat = (n) => { for (let i = 0; i < n / CELL; i++) ys.push(y + (R() - 0.5) * 3); };
  const slope = (n, dy) => {
    const c = Math.round(n / CELL), y0 = y;
    for (let i = 1; i <= c; i++) ys.push(y0 + dy * (0.5 - 0.5 * Math.cos((Math.PI * i) / c)));
    y = y0 + dy;
  };
  const bump = (n, h) => {
    const c = Math.round(n / CELL);
    for (let i = 1; i <= c; i++) ys.push(y - h * Math.sin((Math.PI * i) / c) ** 2);
  };
  const step = (dy) => { y += dy; };
  const gap = (n) => { for (let i = 0; i < n / CELL; i++) ys.push(null); };

  // ---------- peças ----------
  const drop = (x, yy) => L.drops.push({ x, y: yy });
  const arc = (x0, y0, x1, y1, h, n) => {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      drop(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - h * 4 * t * (1 - t));
    }
  };
  const foe = (type, dx, dy = 0, o = {}) => L.foes.push({ type, x: X() + dx, y: y + dy, range: 90, ...o });
  const burr = (dx) => L.burrs.push({ x: X() + dx, y: y - 9, r: 14 });
  const check = (dx = 40) => L.checks.push({ x: X() + dx, y });
  const hint = (type, dx, dy) => L.hints.push({ type, x: X() + dx, y: y + dy });
  const rope = (x, ay, len, A = 0.5) => L.ropes.push({ ax: x, ay, L: len, A, ph: R() * 6.28 });
  const pole = (x, by, H, lean = 0) => L.poles.push({ x, by, H, lean });

  // Abismo com pelos pendurados (herança direta de Pitfall).
  const swings = (n, { sp = 290, rise = 0, A = 0.5, len = 250 } = {}) => {
    const x0 = X(), y0 = y;
    for (let i = 0; i < n; i++) {
      const ry = y0 + rise * (i + 0.5);
      rope(x0 + 155 + i * sp, ry - 78 - len, len, A);
      drop(x0 + 155 + i * sp, ry - 70);
    }
    gap(320 + (n - 1) * sp);
    y = y0 + rise * n;
  };
  // Pelo-alavanca: o peso verga o fio para trás e o salto arremessa longe.
  // Encadeados, cada um lança até a ponta do próximo; o último, até o chão.
  const vaults = (n, { sp = 340, rise = 0, last = sp, T = 0.6 + sp / 960 } = {}) => {
    flat(160);
    const x0 = X() - 70, y0 = y, end = x0 + (n - 1) * sp + last;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * sp, fim = i === n - 1;
      const v = { x, y: y0 + rise * i - 112, dir: 1, tx: fim ? end : x + sp, ty: fim ? y0 + rise * n - 4 : y0 + rise * (i + 1) - 98, T: fim ? 0.6 + last / 960 : T };
      L.vaults.push(v);
      arc(x + 50, v.y - 40, v.tx - 40, v.ty - 60, 120, 3);
    }
    gap(Math.round((end - 100 - X()) / CELL) * CELL);
    y = y0 + rise * n;
    flat(240);
  };
  // Bosque de pelos eretos para escalar e saltar de um para o outro.
  const trunks = (n, { sp = 170, rise = 0, H = 490 } = {}) => {
    const x0 = X(), y0 = y;
    for (let i = 0; i < n; i++) {
      const py = y0 + rise * i;
      pole(x0 + 120 + i * sp, py + 240, H, (R() - 0.5) * 40);
      drop(x0 + 120 + i * sp + sp / 2, py - 150);
    }
    gap(240 + (n - 1) * sp);
    y = y0 + rise * n;
  };
  // Pelo-mola: dobra com o peso e arremessa para o degrau de cima.
  const springUp = (h) => {
    flat(180);
    L.springs.push({ x: X() - 60, y: y - 12, v: Math.sqrt(2 * GRAV * (h + 95)), dir: 1 });
    arc(X() - 40, y - 90, X() + 40, y - h - 60, 40, 4);
    step(-h);
    flat(260);
  };
  // Penhasco com um pelo ereto encostado para escalar.
  const climb = (h) => {
    flat(140);
    pole(X() - 40, y + 10, h + 90, -10);
    for (let i = 1; i <= 3; i++) drop(X() - 75, y - (h * i) / 3.4);
    step(-h);
    flat(140);
  };
  // Alavanca que abre um portão de nós.
  const leverGate = (after = 340) => {
    const id = L.gates.length;
    flat(160);
    L.levers.push({ x: X(), y, H: 98, dir: 1, gate: id });
    flat(after);
    L.gates.push({ x: X(), y: y - 640, w: 46, h: 640, id });
    flat(160);
  };
  // Estilingue: atravessa um vão grande até (w, dy).
  const slingGap = (w, dy = 0, T = 1.25) => {
    flat(120);
    const sx = X() - 50, sy = y - 78, tx = X() + w + 130, ty = y + dy - 20;
    const vx = (tx - sx) / T, vy = (ty - sy - 0.5 * GRAV * T * T) / T;
    L.slings.push({ x: sx, y: sy, vx, vy });
    for (let i = 1; i < 6; i++) {
      const t = (T * i) / 6.4;
      drop(sx + vx * t, sy + vy * t + 0.5 * GRAV * t * t);
    }
    gap(w);
    step(dy);
    flat(260);
  };
  // Correntes de ar: plana segurando o salto.
  const drafts = (w, rise = 0) => {
    const x0 = X();
    L.drafts.push({ x: x0 + 20, w: w - 40, y1: y + rise - 190, y0: y + 420 });
    arc(x0 + 60, y - 110, x0 + w - 60, y + rise - 130, 30, Math.round(w / 110));
    gap(w);
    step(rise);
    flat(160);
  };
  const boss = (type, w) => {
    flat(120); check(-60); flat(240);
    const b = { type, x0: X(), y };
    flat(w);
    b.x1 = X();
    L.bosses.push(b);
    flat(280);
    return b;
  };
  const zone = (o) => L.zones.push({ x: X(), ...o });
  const loft = (dx, h, n = 3) => { for (let i = 0; i < n; i++) drop(X() + dx + 25 + i * 30, y - Math.min(h, 125) - 14); };

  // =====================================================================
  // I. TESTA: pelo curto e ralo, luz baixa. Aprende a andar, saltar, pendurar.
  zone({ top: 196, bot: 92, glow: 0.95, gx: 0.3, style: 0, shade: 0 });
  hint('move', 330, -130);
  L.start = { x: 160, y: 0 };
  check(120);
  flat(620); bump(260, 30); flat(160);
  hint('jump', 60, -140);
  flat(100); step(-50); flat(220); step(-60); arc(X() + 20, y - 40, X() + 180, y - 40, 20, 3); flat(260);
  slope(260, 90); foe('larva', 200); flat(360);
  gap(80); flat(260); gap(100); flat(200);
  hint('hang', 120, -170);
  flat(120); swings(1); flat(220); check(); flat(200);
  foe('mite', 180); flat(360); loft(-200, 105);
  bump(320, 60); flat(120);
  swings(2); foe('mosq', 200, -130); flat(260);
  foe('mite', 160); foe('mite', 330); flat(420);
  hint('spring', 60, -150);
  springUp(200); flat(160); loft(-80, 110); foe('hopper', 200); flat(320); check(); flat(80);
  hint('vault', 110, -210);
  vaults(1); vaults(2); flat(60);
  hint('climb', 70, -170);
  climb(230); foe('larva', 160); flat(300);
  slope(420, 200); flat(140); burr(80); flat(220);
  swings(3, { A: 0.55 }); flat(160); foe('hopper', 120); flat(260);
  slope(300, 80);
  boss('flea', 940).gift = 'double';

  // =====================================================================
  // II. ORELHA: subida vertical, dobras escuras de cartilagem e cera.
  zone({ top: 128, bot: 40, glow: 0.7, gx: 0.72, style: 1, shade: 0.25 });
  hint('double', 40, -170);
  flat(160); step(-190); flat(220); step(-180); arc(X() + 20, y - 50, X() + 160, y - 50, 24, 3); flat(300);
  check(); flat(80); climb(260); foe('louse', 120, -190, { amp: 100 }); flat(280);
  springUp(280); flat(120);
  L.blocks.push({ x: X(), y: y - 900, w: 900, h: 690 });
  foe('mite', 200); foe('louse', 420, -200, { amp: 120 }); foe('mite', 650); burr(520); flat(900);
  check(); flat(80);
  hint('lever', 160, -190);
  leverGate(); flat(120);
  trunks(3); foe('mosq', 120, -140); flat(260); foe('hopper', 40); flat(200);
  springUp(260); swings(2, { rise: -50 }); flat(220); check(); flat(60);
  climb(280); flat(100); vaults(3, { rise: -40 }); loft(-160, 150, 4);
  L.blocks.push({ x: X() + 60, y: y - 1000, w: 1100, h: 780 });
  foe('larva', 260); foe('larva', 560); foe('louse', 760, -200, { amp: 130 }); flat(1200);
  leverGate(420); check(); flat(100);
  slope(600, 260); foe('mite', 100); flat(300); slope(500, 240); flat(120);
  swings(3, { rise: 40 }); foe('mosq', 90, -150); flat(200);
  trunks(4, { rise: 30 }); flat(240); foe('hopper', 60); foe('mite', 240); flat(420);
  slope(400, 160); burr(100); flat(260);
  boss('worm', 1040);

  // =====================================================================
  // III. NUCA E DORSO: floresta densa. Vãos longos, moscas, estilingues.
  zone({ top: 176, bot: 70, glow: 0.9, gx: 0.45, style: 2, shade: 0.05 });
  flat(200); bump(400, 70); foe('hopper', 100); flat(260);
  hint('sling', 60, -210);
  slingGap(560); flat(140); check(); flat(200);
  swings(4, { A: 0.6 }); flat(260); foe('mosq', 120, -90); foe('mite', 260); flat(400);
  slope(300, -120); vaults(3, { sp: 380 }); loft(-140, 200, 4);
  trunks(5, { rise: -25 }); flat(220); check(); flat(80);
  foe('beetle', 260); foe('mosq', 360, -150); foe('beetle', 460); flat(640);
  slingGap(760, -140, 1.4); flat(160);
  bump(500, 90); vaults(1, { last: 760 }); foe('hopper', 60); foe('hopper', 260); flat(420);
  leverGate(); swings(3, { rise: -40 }); flat(220); check(); flat(80);
  slope(520, 220); foe('mosq', 160, -100); foe('mosq', 340, -120); flat(480);
  vaults(4, { sp: 400 }); burr(80); burr(116); flat(300);
  springUp(290); flat(60); slingGap(700, 120); flat(140); check(); flat(80);
  trunks(3, { sp: 185 }); flat(320); swings(2, { A: 0.62, len: 290 }); flat(240);
  foe('beetle', 80); foe('mite', 280); flat(460); slope(420, 160);
  boss('beetle', 1080).gift = 'glide';

  // =====================================================================
  // IV. FLANCO: o mundo respira. Correntes de ar e penumbra.
  zone({ top: 150, bot: 52, glow: 0.8, gx: 0.6, style: 3, shade: 0.12 });
  hint('glide', 160, -190);
  flat(260); drafts(620); foe('mite', 100); flat(300); check(); flat(60);
  slope(420, -160); vaults(2, { sp: 360, rise: -70 }); foe('mosq', 80, -110); flat(300);
  swings(3, { rise: -30, A: 0.6 }); flat(240); foe('tick', 80); foe('tick', 260); flat(420);
  slingGap(820, -60, 1.45); check(); flat(140);
  L.blocks.push({ x: X() + 40, y: y - 1000, w: 1200, h: 770 });
  foe('louse', 240, -210, { amp: 130 }); burr(400); foe('louse', 560, -210, { amp: 130 }); burr(720);
  foe('tick', 900); foe('louse', 1060, -210, { amp: 120 }); flat(1300);
  leverGate(380); vaults(1, { last: 860 }); check(); flat(60);
  trunks(5, { sp: 180, rise: -40 }); foe('mosq', 100, -150); foe('mosq', 330, -120); flat(240); loft(-120, 190, 4);
  slope(700, 380); foe('hopper', 60); foe('mosq', 220, -110); foe('hopper', 340); flat(520);
  vaults(3, { sp: 420 }); springUp(300); trunks(3); flat(160); check(); flat(80);
  swings(4, { sp: 300, A: 0.62, len: 280 }); flat(260); foe('tick', 60); foe('beetle', 260); flat(420);
  slope(520, 240); flat(120);
  boss('spider', 1240);

  // =====================================================================
  // V. ANCAS: ninho de carrapatos, quase noite.
  zone({ top: 128, bot: 34, glow: 0.8, gx: 0.4, style: 2, shade: 0.18 });
  flat(180); foe('mosq', 60, -140); foe('tick', 240); foe('mosq', 330, -170); flat(400); check(); flat(60);
  slingGap(700, -200, 1.45); foe('tick', 60); flat(260); climb(300); swings(3, { A: 0.62 }); flat(240);
  leverGate(420); foe('beetle', 60); foe('tick', 260); burr(400); flat(560); check(); flat(60);
  vaults(2, { sp: 380, rise: -50, last: 620 }); trunks(4, { sp: 185 }); flat(220); foe('hopper', 40); foe('mosq', 160, -110); flat(360);
  slope(460, 260); vaults(4, { sp: 420 }); check(); flat(60);
  L.blocks.push({ x: X() + 60, y: y - 1000, w: 1000, h: 770 });
  foe('tick', 220); foe('louse', 420, -210, { amp: 130 }); foe('tick', 560); foe('louse', 800, -210, { amp: 130 }); flat(1120);
  springUp(280); slingGap(860, 60, 1.45); vaults(1, { last: 820 }); swings(3, { rise: 30, A: 0.62, len: 280 }); flat(260);
  foe('tick', 40); foe('tick', 200); flat(360); slope(500, 220); flat(100);
  const tb = boss('tick', 1320);
  L.levers.push({ x: tb.x0 + 190, y: tb.y, H: 98, dir: 1, boss: 'tick', ball: 0 });
  L.levers.push({ x: tb.x1 - 190, y: tb.y, H: 98, dir: -1, boss: 'tick', ball: 1 });
  const sb = L.bosses.find((b) => b.type === 'spider');
  L.slings.push({ x: sb.x0 + 300, y: sb.y - 82, vx: 300, vy: -700, track: 'spider' });
  L.slings.push({ x: sb.x1 - 300, y: sb.y - 82, vx: -300, vy: -700, track: 'spider' });
  rope(sb.x0 + 620, sb.y - 470, 290, 0.55);

  // =====================================================================
  // VI. CAUDA: sobe em direção à luz.
  zone({ top: 170, bot: 84, glow: 1, gx: 0.6, style: 4, shade: 0 });
  flat(200); check(); flat(60); slope(500, -240); swings(3, { rise: -70, A: 0.6 }); flat(180);
  drafts(620, -260); climb(300); trunks(4, { rise: -60 }); flat(200); check(); flat(60);
  zone({ top: 226, bot: 150, glow: 1, gx: 0.6, style: 4, shade: 0 });
  slingGap(800, -240, 1.5); vaults(3, { rise: -70 }); climb(300); springUp(300);
  swings(2, { rise: -60 }); flat(200); check(); flat(60);
  // Rampa peluda que afina até virar um único pelo, cuja ponta toca o raio.
  zone({ top: 150, bot: 46, glow: 0.55, gx: 0.72, style: 4, shade: 0.12 });
  slope(420, -90);
  for (let i = 1, y0 = y; i <= 70; i++) ys.push((y = y0 - 560 * (i / 70) ** 1.25));
  L.hair = { x0: X() - CELL, y0: y };
  for (let i = 1, y0 = y; i <= 34; i++) ys.push((y = y0 - 330 * Math.sin((i / 34) * 1.45)));
  L.end = X() - CELL; L.endY = y;
  gap(1600);
  L.width = X();

  // Quinas arredondadas: a pele se curva antes de cada buraco e degrau.
  const n0 = ys.length, src = ys.slice(), soft = [38, 18, 7, 2], lift = [-13, -4];
  for (let i = 0; i < n0 - 1; i++) {
    const a = src[i], b = src[i + 1];
    if (a != null && b == null) {
      if (i * CELL >= L.end) break;
      let j = i + 1; while (src[j] == null) j++;
      soft.forEach((d, k) => { if (ys[i - k] != null) ys[i - k] += d; if (ys[j + k] != null) ys[j + k] += d; });
      const w = (j - i) * CELL;
      L.pits.push({ x0: i * CELL, x1: j * CELL, y0: ys[i], y1: ys[j], bot: Math.max(ys[i], ys[j]) + Math.min(420, Math.max(170, w * 1.1)) });
    } else if (a != null && b != null && Math.abs(a - b) > 30) {
      const up = a < b ? -1 : 1, hi = a < b ? i : i + 1, lo = a < b ? i + 1 : i;
      soft.forEach((d, k) => { if (ys[hi + up * k] != null) ys[hi + up * k] += d * 0.8; });
      lift.forEach((d, k) => { if (ys[lo - up * k] != null) ys[lo - up * k] += d; });
    }
  }
  return L;
}
