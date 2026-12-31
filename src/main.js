import { World, DT } from './world.js';
import { Renderer } from './render.js';
import { Ending } from './ending.js';
import { Sound } from './audio.js';
import { Input } from './input.js';

const $ = (s) => document.querySelector(s), KEY = 'cteno.save';
const app = $('#app'), game = $('#game');
const R = new Renderer(game), S = new Sound(), I = new Input($('#pad'), $('#stick'), $('#jump'));
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const store = (v) => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch { /* modo privado */ } };

const tips = () => { try { return JSON.parse(localStorage.getItem('cteno.tips')) || []; } catch { return []; } };

let mode = 'title', paused = false, w = null, end = null, acc = 0, last = 0, titleT = 0;

function size() {
  const r = game.getBoundingClientRect(); if (r.width < 2) return;
  R.resize(r.width, r.height, devicePixelRatio || 1);
  if (paused && mode === 'play') { R.update(w, 0); R.draw(w, I.kind); }
}
new ResizeObserver(size).observe(game); addEventListener('orientationchange', size); size();

function setMode(m) { mode = m; app.dataset.mode = m; I.endAll(); I.take(); }
function title() {
  const sv = load(); w = new World(sv?.cp ? sv : null, tips()); end = null; R.parts = []; R.snap(w); R.fade = 1;
  $('#continue').hidden = !sv?.cp; $('#new').querySelector('span').textContent = sv?.cp ? 'recomeçar' : 'começar'; setMode('title'); titleT = 0;
}
function begin(cont) {
  S.start(); if (!cont) { store(null); w = new World(null, tips()); }
  w.events.length = 0; R.snap(w); R.fade = 1; R.parts = []; acc = 0; setPause(false); setMode('play'); document.activeElement?.blur();
}
function setPause(p) { paused = p; app.classList.toggle('paused', p); I.keys.clear(); I.endAll(); S.pause(p); if (p) $('#resume').focus(); else document.activeElement?.blur(); }

$('#continue').onclick = () => begin(true); $('#new').onclick = () => begin(false);
$('#pause').onclick = () => setPause(true); $('#resume').onclick = () => setPause(false);
$('#quit').onclick = () => { store(w.save()); setPause(false); title(); };
const mute = (v) => { S.mute(v); app.classList.toggle('muted', v); $('#mute').setAttribute('aria-pressed', v); };
$('#mute').onclick = () => mute(S.on); mute(!S.on);
const root = document.documentElement, fs = $('#full'); fs.hidden = !(root.requestFullscreen || root.webkitRequestFullscreen);
fs.onclick = () => { const d = document; (d.fullscreenElement || d.webkitFullscreenElement) ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : Promise.resolve((root.requestFullscreen || root.webkitRequestFullscreen).call(root)).catch(() => {}); };
$('#again').onclick = () => { store(null); title(); };
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyM') mute(S.on); if (e.code === 'KeyF') fs.click();
  if ((e.code === 'Escape' || e.code === 'KeyP') && mode === 'play') setPause(!paused);
  if (mode === 'title' && !e.target.closest('button') && ['Enter', 'Space'].includes(e.code)) { e.preventDefault(); begin(!$('#continue').hidden); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play') { store(w.save()); if (!paused) setPause(true); } else S.pause(true); } else if (!paused) S.pause(false); });
addEventListener('pagehide', () => mode === 'play' && store(w.save()));

function events() {
  for (const e of w.events) {
    R.event(e, w); S.event(e);
    if (e.n === 'learn') { try { localStorage.setItem('cteno.tips', JSON.stringify([...w.known])); } catch { /* modo privado */ } }
    if (e.n === 'check' || e.n === 'gift') store(w.save());
    if (e.n === 'hurt' || e.n === 'die') navigator.vibrate?.(40); if (e.n === 'bosshit' || e.n === 'sling') navigator.vibrate?.(18);
    if (e.n === 'end') { end = new Ending(R); setMode('ending'); store(null); $('#tally').textContent = `${w.drops.size} / ${w.L.drops.length}`; }
  }
  w.events.length = 0;
}

// Se o aparelho não der conta, baixa a resolução interna em vez de engasgar.
let slow = 0;
function quality(ms) { slow = slow * 0.96 + (ms > 24 ? 1 : 0) * 0.04; if (slow > 0.6 && R.q > 0.55) { R.q *= 0.8; slow = 0; size(); } }

function frame(now) {
  requestAnimationFrame(frame);
  const ms = now - last, dt = Math.min(0.1, ms / 1000 || 0); last = now;
  const q = I.read();
  if (I.start && mode === 'play') setPause(!paused);
  if (mode === 'title') {
    titleT += dt; if (I.kind === 'pad' && I.take()) begin(!$('#continue').hidden); else I.take();
    w.t += dt; w.stepThings(); R.update(w, dt); R.draw(w, I.kind, true); S.update(null, 0);
  } else if (mode === 'play') {
    if (paused) return;
    quality(ms); acc = Math.min(acc + dt, 0.1);
    while (acc >= DT && mode === 'play') { acc -= DT; w.step({ ...q, jumpP: I.take() }); events(); }
    R.update(w, dt); if (mode === 'play') R.draw(w, I.kind); S.update(w);
  } else if (mode === 'ending' || mode === 'fim') {
    if (mode === 'ending') { end.update(dt); if (end.done) { setMode('fim'); $('#again').focus({ preventScroll: true }); } }
    end.draw(); S.update(null, 1);
  }
}
Ending.load(); title(); requestAnimationFrame(frame);
// acesso para os testes automatizados
globalThis.__cteno = { get w() { return w; }, R, I, get mode() { return mode; }, get end() { return end; }, begin, setMode, World };
