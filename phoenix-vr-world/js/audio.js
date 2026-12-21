/* Phoenix's World VR: soft music box, river sound and chimes, all made live in the browser. */
let AC, master, music, riverGain, on = true, timer, step = 0;
export const sound = {
  get on() { return on; },
  start() { if (AC) { AC.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; AC = new C(); master = AC.createGain(); master.gain.value = on ? .8 : 0; const cmp = AC.createDynamicsCompressor(); master.connect(cmp).connect(AC.destination); music = AC.createGain(); music.gain.value = .30; const d = AC.createDelay(1), fb = AC.createGain(), wet = AC.createGain(); d.delayTime.value = .37; fb.gain.value = .34; wet.gain.value = .4; music.connect(master); music.connect(d); d.connect(fb).connect(d); d.connect(wet).connect(master);
    const b = AC.createBuffer(1, AC.sampleRate * 4, AC.sampleRate), a = b.getChannelData(0); let l = 0; for (let i = 0; i < a.length; i++) { l = l * .97 + (Math.random() * 2 - 1) * .03; a[i] = l * 5 * Math.min(1, i / 4000, (a.length - i) / 4000); } const s = AC.createBufferSource(), f = AC.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .5; riverGain = AC.createGain(); riverGain.gain.value = 0; s.connect(f).connect(riverGain).connect(master); s.start(); timer = setInterval(tick, 420); },
  toggle() { on = !on; if (master) master.gain.setTargetAtTime(on ? .8 : 0, AC.currentTime, .15); return on; },
  river(v) { if (riverGain) riverGain.gain.setTargetAtTime(v, AC.currentTime, .5); },
  tone, note(i, v = .22) { bell(SC[((i % 7) + 7) % 7] * (i > 6 ? 2 : 1), v); },
  pop() { tone(520, .12, 'sine', .22, 1100); }, tap() { tone(660, .10, 'sine', .14, 880); }, oops() { tone(330, .28, 'sine', .12, 250); },
  good() { [0, 2, 4].forEach((n, i) => setTimeout(() => bell(SC[n] * 2, .16), i * 90)); },
  win() { [0, 2, 4, 5, 7].forEach((n, i) => setTimeout(() => bell(n > 6 ? SC[0] * 4 : SC[n] * 2, .2), i * 130)); },
  hop() { tone(392, .7, 'sine', .10, 784); }, suspend(h) { if (AC) h ? AC.suspend() : AC.resume(); }
};
const SC = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];
function tone(f, d = .3, type = 'sine', v = .2, f2) { if (!AC || !on) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d + .05); }
function bell(f, v = .2, out) { if (!AC || !on) return; const t = AC.currentTime; [[1, 1, 1.6], [2.01, .35, 1], [3.98, .12, .5]].forEach(([m, a, d]) => { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v * a, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out || master); o.start(t); o.stop(t + d + .05); }); }
/* original little tune: gentle, wandering, never the same twice */
const CH = [[0, 2, 4], [4, 6, 1], [5, 0, 2], [3, 5, 0]]; let last = 4;
function tick() { if (!on || AC.state !== 'running') return; const c = CH[Math.floor(step / 8) % 4], b = step % 8; if (b === 0) bell(SC[c[0]] / 2, .30, music); if (b === 4) bell(SC[c[1]] / 2, .18, music); if (b % 2 === 0 ? Math.random() < .85 : Math.random() < .28) { last = b % 4 === 0 ? c[Math.floor(Math.random() * 3)] : Math.max(0, Math.min(6, last + Math.floor(Math.random() * 5) - 2)); bell(SC[last] * (Math.random() < .3 ? 4 : 2), .13, music); } step++; }
