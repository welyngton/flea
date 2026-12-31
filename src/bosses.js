// Os chefes. Convenção: b.x é o centro, b.y0 é o chão da arena.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const G = 1500;

export function makeBoss(d) {
  const b = {
    type: d.type, gift: d.gift, x0: d.x0, x1: d.x1, y: d.y, y0: d.y, t: 0, st: 'wait', dir: -1,
    inv: 0, flash: 0, dead: false, gone: false, n: 0, vx: 0, vy: 0, x: d.x1 - 220,
  };
  b.hp = b.max = { flea: 4, worm: 4, beetle: 3, spider: 4, tick: 3 }[d.type];
  if (d.type === 'worm') { b.hx = b.x; b.hy = b.y0 + 80; b.up = 0; }
  if (d.type === 'spider') {
    b.x = (d.x0 + d.x1) / 2 + 200; b.y = d.y - 520;
    b.feet = [];
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1, k = i % 4;
      b.feet.push({ side, k, home: side * (90 + k * 62), x: b.x + side * (90 + k * 62), y: d.y, t: 1, sx: 0, tx: 0 });
    }
  }
  if (d.type === 'tick') {
    const w = d.x1 - d.x0;
    b.x = (d.x0 + d.x1) / 2 + 180;
    b.balls = [0.355, 0.645].map((k) => ({ x: d.x0 + w * k, y: d.y - 330, home: d.y - 330, vy: 0, go: false, t: 0 }));
    b.waves = []; b.minis = [];
  }
  return b;
}

const go = (b, st) => { b.st = st; b.t = 0; };
function hit(w, b, inp) {
  if (b.inv > 0) return false;
  b.hp--; b.inv = 1.1; b.flash = 0.25;
  w.bounce(520, inp);
  w.p.inv = Math.max(w.p.inv, 0.7);
  w.learn(`boss-${b.type}`); w.fight = 0;
  w.emit('bosshit', { x: w.p.x, y: w.p.y });
  if (b.hp <= 0) { b.dead = true; go(b, 'dead'); w.emit('bossdie', { x: b.x, y: b.y - 40, type: b.type }); }
  return true;
}
// Contato com uma caixa: por cima devolve 'top', senão 'side'.
function touch(p, x, y, w, h) {
  if (Math.abs(p.x - x) > w / 2 + 8 || p.y < y - h || p.y - 24 > y) return null;
  return p.vy > 30 && !p.on && p.y < y - h * 0.45 ? 'top' : 'side';
}

export function updateBoss(w, b, dt, inp) {
  b.t += dt; b.inv = Math.max(0, b.inv - dt); b.flash = Math.max(0, b.flash - dt);
  if (b.dead) return;
  AI[b.type](w, b, w.p, dt, inp);
}

const AI = {
  // Pulga gigante: agacha, salta, descansa. Pisar nas costas.
  flea(w, b, p, dt, inp) {
    if (b.st === 'wait' && b.t > 1.1) go(b, 'crouch');
    if (b.st === 'rest' && b.t > (b.hp < 3 ? 1 : 1.35)) go(b, 'crouch');
    if (b.st === 'wait' || b.st === 'rest') b.dir = p.x < b.x ? -1 : 1;
    if (b.st === 'crouch' && b.t > 0.6) {
      go(b, 'jump'); b.n++;
      const far = clamp(p.x - b.x, -360, 360), T = b.n % 3 === 0 ? 0.75 : 1.05;
      b.vx = far / T; b.vy = -0.5 * G * T; w.emit('bossjump', b);
    }
    if (b.st === 'jump') {
      b.vy += G * dt; b.x = clamp(b.x + b.vx * dt, b.x0 + 70, b.x1 - 70); b.y += b.vy * dt;
      if (b.y >= b.y0) { b.y = b.y0; b.vy = 0; go(b, 'rest'); w.emit('quake', { x: b.x, y: b.y0, v: 1 }); }
    }
    const t = touch(p, b.x, b.y, 104, 80);
    if (t === 'top') hit(w, b, inp) || w.bounce(430, inp);
    else if (t === 'side' && b.inv <= 0) w.hurt(b.x);
  },

  // Verme: rasteja sob a pele, ergue-se, dá o bote e fica com a cabeça presa.
  worm(w, b, p, dt, inp) {
    if (b.st === 'wait') { b.up = 0; if (b.t > 0.9) go(b, 'dig'); }
    if (b.st === 'dig') {
      b.up = Math.max(0, b.up - dt * 2.5);
      const side = p.x < (b.x0 + b.x1) / 2 ? 1 : -1;
      b.tx ??= clamp(p.x + side * 230, b.x0 + 130, b.x1 - 130);
      if (b.up === 0) b.x += clamp(b.tx - b.x, -300 * dt, 300 * dt);
      if (b.t > 0.6 && Math.abs(b.tx - b.x) < 4) { go(b, 'tremor'); b.tx = null; w.emit('rumble', b); }
    }
    if (b.st === 'tremor' && b.t > 0.75) { go(b, 'rise'); w.emit('quake', { x: b.x, y: b.y0, v: 0.8 }); }
    if (b.st === 'rise') {
      b.up = Math.min(1, b.up + dt * 2.2); b.dir = p.x < b.x ? -1 : 1;
      if (b.t > (b.hp < 3 ? 1.3 : 1.7)) { go(b, 'aim'); b.sx = clamp(p.x, b.x - 270, b.x + 270); if (Math.abs(b.sx - b.x) < 90) b.sx = b.x + b.dir * 90; w.emit('hiss', b); }
    }
    if (b.st === 'aim' && b.t > 0.5) go(b, 'strike');
    if (b.st === 'strike' && b.t > 0.24) { go(b, 'stuck'); w.emit('quake', { x: b.sx, y: b.y0, v: 1 }); }
    if (b.st === 'stuck' && b.t > 2.4) { go(b, 'dig'); b.tx = null; }
    // cabeça
    const ux = b.x + Math.sin(b.t * 2.4) * 26 + b.dir * 30 - (b.st === 'aim' ? b.dir * 60 * Math.min(1, b.t * 3) : 0);
    const uy = b.y0 - 185 * b.up + 60 * (1 - b.up);
    if (b.st === 'strike') { const k = b.t / 0.24; b.hx += (b.sx - b.hx) * k * 0.45; b.hy += (b.y0 - 24 - b.hy) * k * 0.45; }
    else if (b.st === 'stuck') { b.hx = b.sx; b.hy = b.y0 - 24; }
    else { b.hx += (ux - b.hx) * 0.16; b.hy += (uy - b.hy) * 0.16; }
    if (b.up < 0.3 && b.st !== 'strike') { if (b.up === 0) { b.hx = b.x; b.hy = b.y0 + 60; } return; }
    const t = touch(p, b.hx, b.hy + 30, 72, 60);
    if (t === 'top') { if (hit(w, b, inp) && !b.dead) { go(b, 'dig'); b.tx = null; } }
    else if (t && b.st === 'strike') w.hurt(b.hx);
  },

  // Besouro: couraça por cima. Faça-o bater na parede e pise na barriga.
  beetle(w, b, p, dt, inp) {
    if (b.st === 'wait') { b.dir = p.x < b.x ? -1 : 1; if (b.t > 1.2) go(b, 'paw'); }
    if (b.st === 'paw' && b.t > 0.95) { go(b, 'charge'); w.emit('rumble', b); }
    if (b.st === 'charge') {
      b.x += b.dir * Math.min(430, 120 + b.t * 700) * dt;
      if (b.x < b.x0 + 88 || b.x > b.x1 - 88) {
        b.x = clamp(b.x, b.x0 + 88, b.x1 - 88); go(b, 'flip'); b.vy = -380; w.emit('quake', { x: b.x + b.dir * 80, y: b.y0, v: 1.4 });
      }
    }
    if (b.st === 'flip') {
      b.vy += G * dt; b.y = Math.min(b.y0, b.y + b.vy * dt);
      b.x -= b.y < b.y0 ? b.dir * 110 * dt : 0;
      if (b.t > 3.6) { go(b, 'wait'); b.t = 0.3; }
    }
    const t = touch(p, b.x, b.y, 150, b.st === 'flip' ? 66 : 84);
    if (t === 'top') {
      if (b.st === 'flip' && b.t > 0.2) { if (hit(w, b, inp) && !b.dead) { go(b, 'wait'); } }
      else { w.bounce(500, inp); w.emit('clang', p); }
    } else if (t && b.st !== 'flip' && b.inv <= 0) w.hurt(b.x);
  },

  // Aranha: corpo lá no alto. Estilingue, ou despencar do pelo sobre ela.
  spider(w, b, p, dt, inp) {
    const top = b.y0 - 250, mid = (b.x0 + b.x1) / 2;
    if (b.st === 'wait') { b.y += (top - b.y) * dt * 2.4; if (b.t > 1.7) go(b, 'walk'); }
    if (b.st === 'walk') {
      b.y += (top + Math.sin(b.t * 3) * 10 - b.y) * dt * 5;
      const tx = clamp(p.x, b.x0 + 330, b.x1 - 330);
      b.x += clamp(tx - b.x, -95 * dt, 95 * dt);
      if (b.t > (b.hp < 3 ? 1.9 : 2.5)) {
        const f = b.feet.reduce((a, c) => (Math.abs(c.x - p.x) < Math.abs(a.x - p.x) ? c : a));
        b.stab = { f, x: clamp(p.x, b.x - 330, b.x + 330) }; go(b, 'raise'); w.emit('hiss', b);
      }
    }
    if (b.st === 'raise') {
      const { f, x } = b.stab;
      f.x += (x - f.x) * dt * 7; f.y += (b.y0 - 130 - f.y) * dt * 8;
      if (b.t < 0.45) b.stab.x += clamp(p.x - x, -120 * dt, 120 * dt);
      if (b.t > 0.85) go(b, 'stab');
    }
    if (b.st === 'stab') {
      const { f } = b.stab;
      f.y = Math.min(b.y0, f.y + 1500 * dt);
      if (Math.abs(p.x - f.x) < 17 && p.y > f.y - 90 && b.t < 0.18 && p.mode === 'free') w.hurt(f.x);
      if (f.y >= b.y0 && !b.stab.done) { b.stab.done = true; w.emit('quake', { x: f.x, y: b.y0, v: 0.7 }); }
      if (b.t > 0.7) { f.t = 1; go(b, 'walk'); }
    }
    if (b.st === 'reel') {
      b.y += ((b.t < 1.1 ? b.y0 - 120 : top) - b.y) * dt * 4;
      b.x += (mid - b.x) * dt * 0.6;
      if (b.t > 2.2) go(b, 'walk');
    }
    for (const f of b.feet) {
      if (b.stab?.f === f && (b.st === 'raise' || b.st === 'stab')) continue;
      const hx = b.x + f.home;
      if (f.t >= 1) { f.y = b.y0; if (Math.abs(hx - f.x) > 46 + f.k * 9) { f.sx = f.x; f.tx = hx + Math.sign(hx - f.x) * 34; f.t = 0; } }
      else { f.t = Math.min(1, f.t + dt * 4.5); f.x = f.sx + (f.tx - f.sx) * f.t; f.y = b.y0 - Math.sin(f.t * Math.PI) * 44; }
    }
    const d = Math.hypot(p.x - b.x, p.y - 12 - b.y);
    if (d < 62 && p.mode === 'free') {
      if (p.launched > 0 || (p.vy > 30 && p.y < b.y)) { if (hit(w, b, inp)) { if (!b.dead) go(b, 'reel'); p.vx = (p.x < b.x ? -1 : 1) * 160; } }
      else if (b.inv <= 0 && b.st !== 'reel') w.hurt(b.x);
    }
  },

  // Carrapato-mãe: casca impenetrável. Alavanca solta o novelo; depois, pisar.
  tick(w, b, p, dt, inp) {
    if (b.st === 'wait' && b.t > 1.3) go(b, 'walk');
    if (b.st === 'walk') {
      b.dir = p.x < b.x ? -1 : 1;
      if (Math.abs(p.x - b.x) > 40) b.x = clamp(b.x + b.dir * (b.hp < 2 ? 82 : 66) * dt, b.x0 + 330, b.x1 - 330);
      if (b.t > 3.6) go(b, 'rear');
    }
    if (b.st === 'rear' && b.t > 0.9) {
      go(b, 'slam'); w.emit('quake', { x: b.x, y: b.y0, v: 1.5 });
      b.waves.push({ x: b.x - 110, d: -1, t: 0 }, { x: b.x + 110, d: 1, t: 0 });
      if (b.hp < 3 && b.minis.filter((m) => m.alive).length < 2) b.minis.push({ x: b.x - b.dir * -100, y: b.y0, d: b.dir, alive: true, t: 0 });
    }
    if (b.st === 'slam' && b.t > 0.7) go(b, 'walk');
    if (b.st === 'crushed' && b.t > 4.4) go(b, 'walk');

    for (const q of b.balls) {
      if (!q.go) { q.y += clamp(q.home - q.y, -130 * dt, 130 * dt); continue; }
      if (q.t === 0) {
        q.vy += G * 1.2 * dt; q.y += q.vy * dt;
        const over = Math.abs(b.x - q.x) < 185, floor = over ? b.y0 - 190 : b.y0 - 46;
        if (q.y >= floor) {
          q.y = floor; q.t = 0.01; w.emit('quake', { x: q.x, y: b.y0, v: 1.5 });
          if (over && b.st !== 'crushed') { go(b, 'crushed'); w.emit('crush', b); }
        }
      } else {
        q.t += dt;
        if (b.st === 'crushed') q.y = Math.min(q.y + 260 * dt, b.y0 - 46);
        if (q.t > 0.9) { q.go = false; q.t = 0; q.vy = 0; }
      }
    }
    for (const v of b.waves) {
      v.t += dt; v.x += v.d * 250 * dt;
      if (Math.abs(p.x - v.x) < 15 && p.y > b.y0 - 22 && p.mode === 'free') w.hurt(v.x);
    }
    b.waves = b.waves.filter((v) => v.x > b.x0 && v.x < b.x1 && v.t < 2.6);
    for (const m of b.minis) {
      if (!m.alive) continue;
      m.t += dt; m.x += m.d * 46 * dt;
      if (m.x < b.x0 + 30 || m.x > b.x1 - 30) m.d *= -1;
      const t = touch(p, m.x, b.y0, 34, 22);
      if (t === 'top') { m.alive = false; w.bounce(430, inp); w.emit('squish', { x: m.x, y: b.y0 - 10 }); }
      else if (t && p.mode === 'free') w.hurt(m.x);
    }
    const soft = b.st === 'crushed', t = touch(p, b.x, b.y0, soft ? 250 : 236, soft ? 96 : 168);
    if (t === 'top') {
      if (soft && b.t > 0.35) { if (hit(w, b, inp) && !b.dead) { go(b, 'walk'); b.t = -0.6; } }
      else { w.bounce(480, inp); p.vx = (p.x < b.x ? -1 : 1) * 200; if (!soft) w.emit('clang', p); }
    } else if (t && !soft && b.inv <= 0) w.hurt(b.x);
  },
};
