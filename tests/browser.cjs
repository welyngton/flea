// Joga a partida inteira no Chromium, com o desenho ligado, e confere o final.
// Uso: npm start (em outro terminal) e depois: node tests/browser.cjs
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:8080/';
(async () => {
  const b = await chromium.launch(); let bad = 0;
  const check = (n, ok, x = '') => { console.log(ok ? 'ok   ' : 'FALHA', n, x); if (!ok) bad++; };
  const run = async (name, opt) => {
    const c = await b.newContext(opt), p = await c.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.goto(URL); await p.click('#new');
    const r = await p.evaluate(async () => {
      const g = __cteno, { bot } = await import(new URL('tests/bot.mjs', document.baseURI)), think = bot(), w = g.w; let i = 0;
      g.setMode('teste');
      while (!w.won && w.t < 1500) { w.step(think(w)); for (const e of w.events) g.R.event(e, w); w.events.length = 0; if (++i % 45 === 0) { g.R.update(w, 0.1); g.R.draw(w, 'touch'); } if (i % 1800 === 0) await new Promise((k) => setTimeout(k)); }
      return { won: w.won, t: w.t | 0, hp: w.maxHp };
    });
    check(`${name}: fase completa com desenho`, r.won && r.hp === 10, JSON.stringify(r));
    const o = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight);
    check(`${name}: sem rolagem`, o); check(`${name}: sem erros`, !errs.length, errs.join('|')); await c.close();
  };
  const touch = async () => {
    const c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), p = await c.newPage(), cdp = await c.newCDPSession(p);
    await p.goto(URL); await p.tap('#new'); const T = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
    const x0 = await p.evaluate(() => __cteno.w.p.x);
    await T('touchStart', [120, 300, 0]); await T('touchMove', [170, 300, 0]); await p.waitForTimeout(900);
    const x1 = await p.evaluate(() => __cteno.w.p.x); check('toque: direcional anda', x1 > x0 + 60, `${x0 | 0}→${x1 | 0}`);
    await T('touchStart', [170, 300, 0], [700, 300, 1]); const j = await p.waitForFunction(() => __cteno.w.p.vy < -100, 0, { timeout: 2000 }).then(() => true, () => false); check('toque: salta andando (dois dedos)', j);
    await T('touchEnd'); await p.waitForTimeout(700); check('toque: solta e para', await p.evaluate(() => { const q = __cteno.I.read(); return q.x === 0 && !q.jump; }));
    await p.tap('#pause'); check('pausa', await p.isVisible('#resume')); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200); await p.tap('#resume');
    // salva e continua do checkpoint
    await p.evaluate(() => { const w = __cteno.w, k = w.L.checks[6]; w.p.x = k.x; w.p.y = k.y - 2; }); await p.waitForTimeout(500); await p.reload(); check('continua do checkpoint', await p.isVisible('#continue') && await p.evaluate(() => __cteno.w.cp === 6)); await c.close();
  };
  const ending = async () => {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await p.goto(URL); await p.click('#new');
    await p.evaluate(() => { const w = __cteno.w; w.p.x = w.L.end - 80; w.p.y = w.L.endY; }); await p.keyboard.down('ArrowRight');
    await p.waitForFunction(() => __cteno.mode === 'ending', 0, { timeout: 15000 }); await p.keyboard.up('ArrowRight'); await p.evaluate(() => { __cteno.end.t = 39.5; });
    await p.waitForFunction(() => __cteno.mode === 'fim', 0, { timeout: 15000 }); await p.click('#again'); check('final → fim → título', await p.isVisible('#new'));
  };
  await Promise.all([run('pc', { viewport: { width: 1280, height: 720 } }), run('celular', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), touch(), ending()]);
  await b.close(); process.exit(bad ? 1 : 0);
})();
