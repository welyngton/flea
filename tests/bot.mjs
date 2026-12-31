// Um robô joga a fase inteira, da testa à ponta da cauda, usando só os
// controles do jogador. Se ele não chegar ao fim, a fase quebrou.
import { World, DT, leverTip } from '../src/world.js';

export function bot() {
  let jumpT = 0, prev = false, was = 0;
  return (w) => {
    const p = w.p, L = w.L, b = w.boss && !w.boss.dead ? w.boss : null;
    let x = 1, y = 0, jump = false;
    const tap = (d = 0.3) => { if (jumpT <= 0 && !prev) jumpT = d; };
    const lv = L.levers.find((l) => !l.done && l.gate != null && l.x > p.x - 700 && l.x < p.x + 700 && L.gates[l.gate].x < p.x + 520 && !L.gates[l.gate].go);
    if (p.mode === 'rope') {
      const r = p.ref; if (r.th > 0.38 && Math.cos(r.ph) > 0) tap();
    } else if (p.mode === 'pole') {
      y = -1; x = 1; if (p.s > p.ref.H - (w.ground(p.ref.x) == null ? 150 : 30)) tap(0.35);
    } else if (p.mode === 'sling') { x = 0; if (p.t > 0.7) tap(0.1); }
    else if (p.mode === 'lever' || p.mode === 'spring') x = 0;
    else if (b) [x, y] = fight(w, b, p, tap);
    else if (lv) {
      const tx = leverTip(lv).x, d = tx - p.x;
      x = Math.abs(d) < 12 ? 0 : Math.sign(d); if (p.on && Math.abs(d) < 34) tap(0.4);
    } else {
      const d = L.drafts.find((q) => p.x > q.x - 30 && p.x < q.x + q.w + 30);
      const near = (q) => q.x > p.x && q.x < p.x + 62;
      const g1 = w.ground(p.x + 26), g2 = w.ground(p.x + 48);
      const wall = g1 != null && p.y - g1 > 12 || g2 != null && p.y - g2 > 40;
      const pit = g1 == null;
      const plat = L.plats.some((q) => p.x + 22 > q.x && p.x + 22 < q.x + q.w && Math.abs(q.y - p.y) < 10);
      const foe = w.foes.some((e) => e.alive && near(e) && Math.abs(e.y - p.y) < 70);
      const sl = L.slings.find((s) => !s.track && near(s) && Math.abs(s.y - p.y) < 130);
      const over = !p.on && L.plats.find((q) => p.x > q.x + 8 && p.x < q.x + q.w - 4 && q.y > p.y - 4 && q.y - p.y < 230 && (w.ground(p.x) ?? 1e9) > q.y);
      if (over) x = p.x > over.x + over.w * 0.45 ? -0.4 : 0.4;
      if (over && p.vy > -200) return { x, y, jump: (prev = false), jumpP: false };
      if (p.on) { if ((pit && !plat) || wall || foe || sl || L.burrs.some(near)) tap(0.42); }
      else if (d && w.can.glide) { if (!prev || jumpT > 0) jumpT = Math.max(jumpT, 0.1); jump = true; }
      else if (p.air2 && p.vy > 60 && p.launched <= 0 && (w.ground(p.x) == null || wall)) tap(0.35);
      if (!p.on && !p.air2 && w.can.glide && p.vy > 0 && w.ground(p.x) == null) jump = true;
    }
    if (jumpT > 0) { jumpT -= DT; jump = true; }
    const jumpP = jump && !prev; prev = jump;
    return { x, y, jump, jumpP };
  };
}

function fight(w, b, p, tap) {
  const L = w.L, mid = (b.x0 + b.x1) / 2, d = b.x - p.x, away = p.x < b.x ? -1 : 1;
  const to = (tx, tol = 8) => (Math.abs(tx - p.x) < tol ? 0 : Math.sign(tx - p.x));
  if (b.type === 'flea') {
    if (b.st === 'rest' || b.st === 'crouch') { if (p.on && Math.abs(d) < 130) tap(0.45); return [to(b.x), 0]; }
    if (!p.on) return [to(b.x), 0];
    return [Math.abs(d) < 180 ? (p.x < mid - 300 ? 1 : p.x > mid + 300 ? -1 : away) : 0, 0];
  }
  if (b.type === 'worm') {
    if (b.st === 'stuck' && b.inv <= 0) { const h = b.hx - p.x; if (p.on && Math.abs(h) < 120) tap(0.45); return [to(b.hx), 0]; }
    if (b.st === 'aim' || b.st === 'strike') { const s = b.sx < p.x ? 1 : -1; if (p.on) tap(0.4); return [s, 0]; }
    return [0, 0];
  }
  if (b.type === 'beetle') {
    if (b.st === 'flip') { if (p.on && Math.abs(d) < 150) tap(0.45); return [to(b.x), 0]; }
    if (b.st === 'charge' && Math.abs(d) < 190) { if (p.on) tap(0.45); else if (p.vy > -80 && p.air2) tap(0.4); return [Math.sign(d) || 1, 0]; }
    return [to(mid + (b.x > mid ? -200 : 200), 30), 0];
  }
  if (b.type === 'spider') {
    const s = L.slings.filter((q) => q.track).sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x))[0];
    if (b.st === 'stab' || b.st === 'raise' && b.t > 0.5) { if (p.on) return [to(b.stab.x) * -1 || 1, 0]; }
    if (p.on && Math.abs(s.x - p.x) < 30 && b.st !== 'wait' && b.inv <= 0) tap(0.3);
    return [to(s.x), 0];
  }
  // carrapato
  if (b.st === 'crushed') { if (p.on && Math.abs(d) < 210) tap(0.45); else if (p.air2 && p.vy > -60 && Math.abs(d) < 160 && p.y > b.y0 - 100) tap(0.3); return [to(b.x), 0]; }
  if (b.waves.some((v) => Math.abs(v.x - p.x) < 70 && Math.sign(p.x - v.x) === v.d)) { if (p.on) tap(0.3); }
  if (b.minis.some((m) => m.alive && Math.abs(m.x - p.x) < 60) && p.on) tap(0.3);
  const l = L.levers.filter((q) => q.boss === 'tick')[p.x < b.x ? 0 : 1], ball = b.balls[l.ball], tx = leverTip(l).x;
  if (Math.abs(ball.x - b.x) < 140 && !l.done && Math.abs(tx - p.x) < 26 && p.on) tap(0.4);
  return [to(tx), 0];
}

export function play(limit = 3600, log = () => {}) {
  const w = new World(), think = bot();
  const st = { falls: {}, hurts: 0, fallN: 0, bosses: [], stuck: null };
  let best = 0, bestT = 0;
  while (w.t < limit && !w.won) {
    w.step(think(w));
    for (const e of w.events) {
      if (e.n === 'fall') { st.fallN++; const k = Math.round(e.x / 200) * 200; st.falls[k] = (st.falls[k] || 0) + 1; }
      if (e.n === 'hurt' || e.n === 'die') { st.hurts++; log(e.n, e.x | 0, w.t | 0); }
      if (e.n === 'boss' || e.n === 'bossdie') st.bosses.push(`${e.n}:${e.type}@${w.t | 0}s`);
    }
    w.events.length = 0;
    if (w.p.x > best + 5 || (w.boss && w.t - bestT < 240)) { if (w.p.x > best + 5) bestT = w.t; best = Math.max(best, w.p.x); }
    else if (w.t - bestT > 90) { st.stuck = { x: w.p.x | 0, y: w.p.y | 0, mode: w.p.mode, st: w.boss?.type, best: best | 0 }; break; }
  }
  return { w, st };
}

if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const { w, st } = play(3600, process.argv.includes('-v') ? console.log : undefined);
  console.log({ venceu: w.won, segundos: w.t | 0, mortes: w.deaths, danos: st.hurts, quedas: st.fallN, chefes: st.bosses, gotas: `${w.drops.size}/${w.L.drops.length}`, checkpoint: `${w.cp + 1}/${w.L.checks.length}` });
  if (Object.keys(st.falls).length) console.log('quedas por lugar', st.falls);
  if (!w.won) { console.error('PAROU EM', st.stuck); process.exit(1); }
}
