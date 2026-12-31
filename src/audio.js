// Som todo sintetizado: vento, um ronronar distante e efeitos curtos.
export class Sound {
  constructor() { this.on = true; try { this.on = localStorage.getItem('cteno.mute') !== '1'; } catch { /* sem armazenamento */ } }
  start() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const a = (this.ac = new AC()); this.out = a.createGain(); this.out.gain.value = this.on ? 0.8 : 0;
    const comp = a.createDynamicsCompressor(); this.out.connect(comp); comp.connect(a.destination);
    const n = a.sampleRate * 2, b = (this.nb = a.createBuffer(1, n, a.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // eco amplo
    this.rev = a.createConvolver(); const rl = a.sampleRate * 2.6, rb = a.createBuffer(2, rl, a.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const q = rb.getChannelData(ch); for (let i = 0; i < rl; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / rl) ** 3; }
    this.rev.buffer = rb; const rg = a.createGain(); rg.gain.value = 0.35; this.rev.connect(rg); rg.connect(this.out);
    const loop = (f, q, g) => { const s = a.createBufferSource(); s.buffer = b; s.loop = true; const fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = f; fl.Q.value = q; const v = a.createGain(); v.gain.value = g; s.connect(fl); fl.connect(v); v.connect(this.out); s.start(); return { fl, v }; };
    this.wind = loop(320, 2, 0.07);
    this.purr = loop(95, 3, 0); const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 23; lg.gain.value = 0; lfo.connect(lg); lg.connect(this.purr.v.gain); lfo.start(); this.purrL = lg;
    this.next = a.currentTime + 1.5; this.step = 0; this.mood = 0;
  }
  mute(v) { this.on = !v; if (this.out) this.out.gain.setTargetAtTime(this.on ? 0.8 : 0, this.ac.currentTime, 0.05); try { localStorage.setItem('cteno.mute', v ? '1' : '0'); } catch { /* ok */ } }
  pause(p) { if (this.ac) p ? this.ac.suspend() : this.ac.resume(); }

  tone(f0, f1, len, vol, type = 'sine', wet = 0.3, at = 0, atk = 0.005) {
    const a = this.ac; if (!a) return; const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(this.out); if (wet) { const w = a.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.rev); } o.start(t); o.stop(t + len + 0.05);
  }
  noise(f, len, vol, type = 'lowpass', f1 = f) {
    const a = this.ac; if (!a) return; const t = a.currentTime, s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
    s.buffer = this.nb; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(fl); fl.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + len);
  }
  event(e) {
    if (!this.ac) return; const T = this.tone.bind(this), N = this.noise.bind(this);
    ({
      jump: () => { T(210, 430, 0.11, 0.09); N(900, 0.05, 0.04); }, double: () => { T(330, 720, 0.14, 0.09); N(2400, 0.12, 0.05, 'highpass'); }, land: () => N(260, 0.09, 0.16),
      leap: () => { T(180, 390, 0.13, 0.09); N(1500, 0.08, 0.05, 'bandpass'); }, grab: () => { T(150, 110, 0.12, 0.13, 'triangle'); N(700, 0.05, 0.08); },
      sling: () => { T(95, 260, 0.5, 0.22, 'triangle', 0.6); T(190, 520, 0.3, 0.1, 'sawtooth', 0.4); N(700, 0.4, 0.14, 'bandpass', 2600); }, spring: () => { T(120, 420, 0.24, 0.2, 'triangle', 0.4); },
      squish: () => { N(520, 0.14, 0.3, 'lowpass', 90); T(170, 60, 0.13, 0.2); }, hurt: () => { T(300, 80, 0.26, 0.2, 'sawtooth'); N(900, 0.15, 0.2); }, die: () => { T(220, 40, 1.1, 0.3, 'triangle', 0.8); N(400, 0.5, 0.2, 'lowpass', 60); },
      fall: () => T(260, 60, 0.4, 0.12), drop: () => { const f = [659, 784, 880, 988, 1175][Math.floor(Math.random() * 5)]; T(f, f, 0.5, 0.05, 'sine', 0.7); }, heal: () => T(523, 1046, 0.4, 0.07, 'sine', 0.8),
      check: () => [392, 587, 784].forEach((f, i) => T(f, f, 1.8, 0.09, 'sine', 0.9, i * 0.14)), gate: () => { N(160, 1.3, 0.4); T(60, 38, 1.2, 0.3, 'triangle'); }, lever: () => { T(420, 90, 0.25, 0.16, 'triangle', 0.6); N(300, 0.2, 0.25); },
      boss: () => { T(52, 40, 2.4, 0.4, 'sawtooth', 0.7, 0, 0.3); N(120, 1.6, 0.35); }, rumble: () => N(110, 0.9, 0.5), quake: () => { N(150, 0.4, 0.6 * e.v, 'lowpass', 50); T(75, 32, 0.35, 0.4); },
      hiss: () => N(3200, 0.5, 0.07, 'bandpass', 1500), bossjump: () => N(500, 0.25, 0.14, 'bandpass', 1500), clang: () => { T(880, 820, 0.35, 0.09, 'square', 0.7); T(1320, 1290, 0.25, 0.05, 'square', 0.6); },
      whine: () => T(620, 980, 0.7, 0.03, 'sawtooth', 0.2, 0, 0.2),
      crush: () => { N(300, 0.6, 0.7, 'lowpass', 50); T(130, 30, 0.7, 0.4, 'triangle'); }, bosshit: () => { N(800, 0.3, 0.5, 'lowpass', 80); T(140, 45, 0.4, 0.4, 'sawtooth', 0.6); },
      bossdie: () => { N(500, 1.6, 0.6, 'lowpass', 40); T(110, 24, 1.9, 0.4, 'sawtooth', 0.9); }, gift: () => [294, 440, 587, 880].forEach((f, i) => T(f, f, 2.4, 0.09, 'sine', 1, i * 0.2)),
    })[e.n]?.();
  }
  // Notas esparsas; graves e tensas com chefe, mais abertas perto da luz.
  update(w, light) {
    const a = this.ac; if (!a || a.state !== 'running') return; const t = a.currentTime;
    const boss = !!w?.boss, prog = w ? w.p.x / w.L.end : light ?? 0;
    this.wind.fl.frequency.setTargetAtTime(260 + 160 * Math.sin(t * 0.21) + (w && w.L.drafts.some((d) => w.p.x > d.x - 100 && w.p.x < d.x + d.w + 100) ? 700 : 0), t, 0.6);
    const pv = Math.max(0, Math.sin(t * 1.15)) * (0.1 + 0.16 * prog); this.purr.v.gain.setTargetAtTime(pv, t, 0.12); this.purrL.gain.setTargetAtTime(pv * 0.9, t, 0.12);
    if (t < this.next) return;
    if (boss) { const s = [55, 55, 65.4, 55, 51.9, 55, 73.4, 51.9][this.step % 8]; this.tone(s, s, 0.7, 0.24, 'triangle', 0.4); if (this.step % 2 === 0) this.noise(130, 0.2, 0.3); this.next = t + 0.42; }
    else { const S = prog > 0.88 ? [293.7, 370, 440, 554, 659] : [220, 261.6, 293.7, 329.6, 440]; const f = S[Math.floor(Math.random() * 5)] * (Math.random() < 0.3 ? 0.5 : 1); this.tone(f, f, 3.6, 0.055, 'sine', 1, 0, 0.05); if (this.step % 3 === 0) this.tone(f / 4, f / 4, 6, 0.09, 'triangle', 0.5, 0, 1.5); this.next = t + 1.3 + Math.random() * 2.6; }
    this.step++;
  }
}
