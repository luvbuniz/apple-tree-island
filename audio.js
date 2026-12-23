// Everything you hear: songs that take turns, animal voices, little sounds, and reading aloud.
let ac, master, musicBus, sfxBus, voiceBus, verb;
export let on = true;
const mtof = m => 440 * 2 ** ((m - 69) / 12);
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const note = s => { const m = /^([A-G])(#|b)?(\d)$/.exec(s); return N[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };

export function graph(ctx) { // also used to test the sound without playing it
  ac = ctx;
  master = ac.createGain(); master.gain.value = 0.9;
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6;
  master.connect(lim); lim.connect(ac.destination);
  musicBus = ac.createGain(); musicBus.gain.value = 0.5; musicBus.connect(master);
  sfxBus = ac.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
  voiceBus = ac.createGain(); voiceBus.gain.value = 1.15; voiceBus.connect(master);
  const len = ac.sampleRate * 1.8, b = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
  verb = ac.createConvolver(); verb.buffer = b;
  const wet = ac.createGain(); wet.gain.value = 0.28; verb.connect(wet); wet.connect(musicBus);
}
export function start() {
  if (!ac) { graph(new (window.AudioContext || window.webkitAudioContext)()); setInterval(pump, 90); }
  if (ac.state !== 'running') ac.resume();
}
export function pause(v) { if (ac) v ? ac.suspend() : ac.resume(); }
export function setOn(v) {
  on = v;
  if (ac) master.gain.setTargetAtTime(v ? 0.9 : 0, ac.currentTime, 0.05);
  if (!v) hush();
}
const env = (t, a, peak, d, dest) => {
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0004, t + a + d);
  g.connect(dest); return g;
};
const osc = (type, f, t, dur, dest) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o; };
let noiseBuf;
const noise = (t, dur, dest) => {
  if (!noiseBuf || noiseBuf.sampleRate !== ac.sampleRate) { noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.connect(dest); s.start(t); s.stop(t + dur); return s;
};
const filt = (type, f, q, dest) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(dest); return x; };

// ── Instruments ─────────────────────────────────────────────
const plays = {
  kalimba(m, t, d, v) { const f = mtof(m), g = env(t, 0.004, v, 1.1, musicBus); g.connect(verb); osc('sine', f, t, 1.2, g); osc('sine', f * 2.98, t, 0.12, env(t, 0.002, v * 0.22, 0.1, musicBus)); },
  koto(m, t, d, v) { const f = mtof(m), g = env(t, 0.003, v * 0.62, 1.3, musicBus); g.connect(verb); const lp = filt('lowpass', f * 7, 0.5, g); lp.frequency.setValueAtTime(f * 7, t); lp.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.5); const o = osc('triangle', f, t, 1.4, lp); o.frequency.setValueAtTime(f * 1.018, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); const h = ac.createGain(); h.gain.value = 0.22; h.connect(lp); osc('sawtooth', f * 1.002, t, 1.4, h); },
  marimba(m, t, d, v) { const f = mtof(m), g = env(t, 0.003, v, 0.5, musicBus); g.connect(verb); osc('sine', f, t, 0.6, g); osc('sine', f * 3.9, t, 0.09, env(t, 0.002, v * 0.28, 0.07, musicBus)); },
  flute(m, t, d, v) { const f = mtof(m), g = ac.createGain(), L = Math.max(0.25, d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.55, t + 0.09); g.gain.setValueAtTime(v * 0.5, t + L * 0.8); g.gain.linearRampToValueAtTime(0, t + L + 0.16); g.connect(musicBus); g.connect(verb); const o = osc('sine', f, t, L + 0.2, g); const vb = ac.createGain(); vb.gain.value = f * 0.006; osc('sine', 5, t, L + 0.2, vb); vb.connect(o.frequency); const h = ac.createGain(); h.gain.value = 0.12; h.connect(g); osc('triangle', f * 2, t, L + 0.2, h); },
  box(m, t, d, v) { const f = mtof(m + 12), g = env(t, 0.003, v * 0.55, 1.7, musicBus); g.connect(verb); osc('sine', f, t, 1.8, g); osc('sine', f * 2, t, 0.7, env(t, 0.002, v * 0.12, 0.6, musicBus)); },
};
function pad(ms, t, d, v) { for (const m of ms) { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.35); g.gain.setValueAtTime(v, t + d * 0.75); g.gain.linearRampToValueAtTime(0, t + d + 0.3); const lp = filt('lowpass', 900, 0.3, g); g.connect(musicBus); g.connect(verb); osc('triangle', mtof(m), t, d + 0.35, lp); osc('sine', mtof(m) * 1.003, t, d + 0.35, lp); } }
function bass(m, t, d) { osc('sine', mtof(m), t, d + 0.2, env(t, 0.02, 0.26, d, musicBus)); }
const drum = {
  k(t) { const o = osc('sine', 110, t, 0.2, env(t, 0.004, 0.3, 0.17, musicBus)); o.frequency.exponentialRampToValueAtTime(46, t + 0.12); },
  s(t) { noise(t, 0.12, filt('bandpass', 1900, 0.8, env(t, 0.003, 0.09, 0.1, musicBus))); },
  h(t) { noise(t, 0.05, filt('highpass', 7000, 0.6, env(t, 0.002, 0.03, 0.04, musicBus))); },
  w(t) { osc('sine', 880, t, 0.07, env(t, 0.002, 0.1, 0.05, musicBus)); },
};

// ── Songs ───────────────────────────────────────────────────
// Tunes are "note:beats". Pentatonic scales keep them gentle; chords and drums change per song.
const CH = { G: ['G2', 'B3 D4 G4'], Em: ['E2', 'G3 B3 E4'], C: ['C3', 'G3 C4 E4'], D: ['D3', 'F#3 A3 D4'], Am: ['A2', 'A3 C4 E4'], F: ['F2', 'A3 C4 F4'], Dm: ['D3', 'A3 D4 F4'], Bb: ['Bb2', 'F3 Bb3 D4'], Gm: ['G2', 'G3 Bb3 D4'], Bm: ['B2', 'F#3 B3 D4'], A: ['A2', 'A3 C#4 E4'], C7: ['C3', 'G3 Bb3 E4'] };
export const SONGS = {
  morning: { bpm: 80, beats: 4, lead: 'kalimba', alt: 'flute', drums: 'k.h.s.h.k.hks.h.', chords: 'G Em C D G Em C G C G Em D C G Am D',
    tune: 'D5:1 B4:.5 D5:.5 E5:1 D5:1 B4:1 G4:.5 A4:.5 B4:2 E5:1 D5:.5 B4:.5 A4:1 G4:1 A4:3 -:1 D5:1 B4:.5 D5:.5 G5:1 E5:1 D5:1 B4:.5 A4:.5 B4:2 E5:.5 D5:.5 B4:1 A4:.5 B4:.5 A4:1 G4:3 -:1 E5:1.5 G5:.5 E5:1 D5:1 B4:1 D5:1 B4:2 G4:.5 A4:.5 B4:1 D5:1 B4:1 A4:3 -:1 E5:1.5 G5:.5 A5:1 G5:1 D5:1 B4:1 D5:2 E5:.5 D5:.5 C5:.5 A4:.5 A4:1 C5:1 A4:3 -:1' },
  garden: { bpm: 104, beats: 3, lead: 'koto', alt: 'kalimba', drums: 'k...h.h.h...', chords: 'F Dm Bb C F Dm Gm C Bb F Gm Dm Bb F C F',
    tune: 'C5:2 A4:1 D5:1 C5:1 A4:1 F5:2 D5:1 C5:3 A4:1 C5:1 F5:1 D5:2 A4:1 G4:1 A4:1 Bb4:1 G4:3 D5:2 F5:1 C5:2 A4:1 Bb4:1 A4:1 G4:1 A4:3 D5:1 F5:1 D5:1 C5:1 A4:1 F4:1 G4:1 A4:1 G4:1 F4:3' },
  lanterns: { bpm: 72, beats: 4, lead: 'koto', alt: 'flute', drums: 'k..hs..h.kk.s..h', chords: 'Em D C Bm Em D Am Em C D Em Em C D Bm Em',
    tune: 'E5:1.5 G5:.5 E5:1 D5:1 D5:.5 B4:.5 A4:1 A4:2 G4:.5 A4:.5 B4:.5 D5:.5 E5:2 D5:1 B4:3 E5:1.5 G5:.5 A5:1 G5:1 A5:.5 G5:.5 E5:.5 D5:.5 D5:2 E5:.5 D5:.5 A4:1 G4:.5 A4:.5 B4:1 E4:3 -:1 G5:1 E5:1 G5:1 A5:1 A5:1 F#5:.5 E5:.5 D5:2 E5:.5 G5:.5 E5:.5 D5:.5 B4:1 D5:1 E5:3 -:1 G5:.5 E5:.5 D5:1 E5:1 G5:1 A4:1 B4:1 D5:2 B4:.5 D5:.5 F#5:.5 E5:.5 D5:1 B4:1 E5:3 -:1' },
  workshop: { bpm: 112, beats: 4, lead: 'marimba', alt: 'kalimba', drums: 'k.w.s.w.k.wks.w.', chords: 'C Am F G C Am F C F C Dm G F C G C',
    tune: 'G4:.5 C5:.5 E5:.5 C5:.5 D5:1 C5:1 A4:.5 C5:.5 E5:.5 C5:.5 A4:2 A4:.5 C5:.5 F5:.5 C5:.5 A4:1 C5:1 D5:1.5 E5:.5 D5:2 G4:.5 C5:.5 E5:.5 G5:.5 E5:1 C5:1 A4:.5 C5:.5 E5:.5 A5:.5 E5:2 F5:.5 E5:.5 D5:.5 C5:.5 A4:1 C5:1 C5:3 -:1 A5:1 F5:.5 A5:.5 G5:2 G5:1 E5:.5 G5:.5 E5:2 D5:.5 E5:.5 F5:.5 D5:.5 A4:1 D5:1 G5:3 -:1 A5:1 F5:.5 A5:.5 G5:1 F5:1 E5:.5 G5:.5 E5:.5 C5:.5 G4:2 D5:.5 E5:.5 D5:.5 B4:.5 G4:1 B4:1 C5:3 -:1' },
  clouds: { bpm: 66, beats: 4, lead: 'flute', alt: 'box', drums: 'k...h...s...h...', chords: 'D Bm G A D Bm Em A G D Em Bm G D A D',
    tune: 'A4:2 D5:1 E5:1 F#5:3 D5:1 B4:2 D5:1 B4:1 A4:4 A4:2 D5:1 E5:1 F#5:2 A5:1 F#5:1 E5:2 G5:1 E5:1 E5:4 G5:2 F#5:1 E5:1 F#5:2 D5:2 E5:1 G5:1 E5:1 B4:1 D5:4 B4:1 D5:1 G5:1 E5:1 F#5:1 D5:1 A4:2 A4:1 B4:1 C#5:1 E5:1 D5:4' },
  sleepy: { bpm: 76, beats: 3, lead: 'box', alt: 'box', drums: '', soft: 1, chords: 'C G Am F C G F C F C G Am F C G C',
    tune: 'E5:2 G4:1 D5:2 G4:1 C5:1 D5:1 E5:1 C5:3 E5:2 G5:1 D5:2 B4:1 A4:1 C5:1 A4:1 G4:3 A4:1 C5:1 F5:1 E5:2 C5:1 D5:1 B4:1 G4:1 A4:3 A4:1 C5:1 A4:1 G4:2 E4:1 G4:1 B4:1 D5:1 C5:3' },
};
export const DAYLIST = ['morning', 'garden', 'lanterns', 'workshop', 'clouds'];
let queue = [], cur = null, nextT = 0, order = (Math.random() * 5) | 0, mood = 'day';
function compile(s, lead) { // → events in beats
  const ev = []; let b = 0;
  for (const tok of s.tune.split(' ')) { const [n, d] = tok.split(':'); if (n !== '-') ev.push([b, 'lead', note(n), +d, lead]); b += +d; }
  s.chords.split(' ').forEach((c, i) => {
    const [r, tri] = CH[c], t = i * s.beats, ms = tri.split(' ').map(note);
    ev.push([t, 'pad', ms, s.beats]); ev.push([t, 'bass', note(r), s.beats * 0.5]);
    if (!s.soft) { ev.push([t + s.beats * 0.5 + (s.beats === 3 ? 0.5 : 0), 'bass', note(r) + 12, s.beats * 0.3]); ev.push([t + 1, 'pick', ms[1] + 12, 0.5]); ev.push([t + s.beats - 1, 'pick', ms[2], 0.5]); }
    for (let k = 0; k < s.drums.length; k++) if (s.drums[k] !== '.') ev.push([t + k / 4, 'drum', s.drums[k]]);
  });
  const len = s.chords.split(' ').length * s.beats;
  if (Math.abs(b - len) > 0.01) console.warn('tune length', s, b, len);
  return { ev: ev.sort((a, c) => a[0] - c[0]), len };
}
export function playEvent(e, t, spb, soft) {
  const v = 0.2;
  if (e[1] === 'lead') plays[e[4]](e[2], t, e[3] * spb, v * (0.88 + Math.random() * 0.18));
  if (e[1] === 'pad') pad(e[2], t, e[3] * spb, soft ? 0.024 : 0.03);
  if (e[1] === 'bass') bass(e[2], t, e[3] * spb);
  if (e[1] === 'pick') plays.kalimba(e[2], t, 0.4, 0.055);
  if (e[1] === 'drum') drum[e[2]](t);
}
export function songEvents(name, pass) { const s = SONGS[name]; const c = compile(s, pass % 2 ? s.alt : s.lead); return { ...c, spb: 60 / s.bpm, soft: s.soft }; }
let pass = 0, name = null;
function pump() {
  if (!ac || ac.state !== 'running') return;
  const now = ac.currentTime;
  if (nextT < now - 1) nextT = now + 0.1;
  while (nextT < now + 0.35 || queue.length) {
    if (!queue.length) {
      if (mood === 'night') { name = 'sleepy'; pass = 0; }
      else if (name && name !== 'sleepy' && pass === 0) pass = 1;      // each song: once per instrument…
      else { name = DAYLIST[order++ % DAYLIST.length]; pass = 0; }      // …then the next song
      cur = songEvents(name, pass); cur.t0 = nextT; queue = cur.ev.slice();
      nextT += cur.len * cur.spb + (pass ? 1.6 : 0);
    }
    const t = cur.t0 + queue[0][0] * cur.spb;
    if (t > now + 0.35) break;
    const e = queue.shift();
    if (t > now - 0.05) playEvent(e, Math.max(t, now), cur.spb, cur.soft);
  }
}
export const nowPlaying = () => name;
export function setMood(m) { // fade out, then start the right kind of song
  if (mood === m) return; mood = m;
  if (!ac) return;
  const t = ac.currentTime;
  musicBus.gain.cancelScheduledValues(t); musicBus.gain.setTargetAtTime(0, t, 0.35);
  setTimeout(() => { queue = []; name = m === 'night' ? null : 'sleepy'; nextT = ac.currentTime + 0.1; musicBus.gain.setTargetAtTime(0.5, ac.currentTime, 0.3); }, 1300);
}

// ── Animal voices ───────────────────────────────────────────
/** A vowel-ish call: pitch path + two mouth shapes that open and close. */
function call(path, dur, vol, { type = 'sawtooth', f1 = [500, 900, 500], f2 = [1400, 1900, 1200], rough = 0, delay = 0 } = {}) {
  const t = ac.currentTime + delay, g = ac.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.18); g.gain.setValueAtTime(vol, t + dur * 0.55); g.gain.linearRampToValueAtTime(0, t + dur); g.connect(sfxBus);
  const o = ac.createOscillator(); o.type = type;
  const curve = (p, arr) => arr.forEach((v, i) => { const k = t + dur * i / (arr.length - 1); i ? p.linearRampToValueAtTime(v, k) : p.setValueAtTime(v, k); });
  curve(o.frequency, path);
  for (const [f, q, a] of [[f1, 4, 1], [f2, 7, 0.6]]) { const x = ac.createGain(); x.gain.value = a; x.connect(g); const b = filt('bandpass', f[0], q, x); curve(b.frequency, f); o.connect(b); }
  if (rough) { const m = ac.createGain(); m.gain.value = path[0] * rough; osc('sine', 38, t, dur, m); m.connect(o.frequency); }
  o.start(t); o.stop(t + dur + 0.02);
}
export function voice(type) {
  if (!ac) return;
  const j = 0.94 + Math.random() * 0.12, p = a => a.map(x => x * j);
  if (type === 'cat') call(p([560, 760, 700, 430]), 0.62, 0.5, { f1: [450, 950, 1000, 500], f2: [2100, 1900, 1500, 1000] });
  if (type === 'dog') for (const d of [0, 0.24]) call(p([330, 420, 210]), 0.15, 0.62, { f1: [600, 1000, 450], f2: [1300, 1700, 900], rough: 0.06, delay: d });
  if (type === 'bunny') for (const d of [0, 0.13, 0.26]) call(p([1150, 1500, 1200]), 0.08, 0.3, { type: 'triangle', f1: [1200, 1500, 1200], f2: [2400, 2800, 2300], delay: d });
  if (type === 'penguin') for (const d of [0, 0.22, 0.44]) call(p([430, 520, 400]), 0.17, 0.42, { f1: [700, 1000, 650], f2: [1500, 1800, 1300], rough: 0.09, delay: d });
  if (type === 'panda') call(p([520, 610, 560, 600, 480]), 0.7, 0.42, { f1: [600, 850, 700, 850, 550], f2: [1500, 1700, 1500, 1700, 1300], rough: 0.05 });
  if (type === 'fox') for (const [d, k] of [[0, 1], [0.2, 1.12], [0.42, 1.25]]) call(p([700 * k, 980 * k, 620 * k]), 0.14, 0.42, { f1: [800, 1200, 700], f2: [1900, 2400, 1700], delay: d });
}
let purrG = null;
/** A soft rumbling purr that lasts while she strokes. */
export function purr(level) {
  if (!ac) return;
  if (!purrG) {
    purrG = ac.createGain(); purrG.gain.value = 0; purrG.connect(sfxBus);
    const am = ac.createGain(); am.gain.value = 0.5; am.connect(purrG);
    const lfo = ac.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = 24; const la = ac.createGain(); la.gain.value = 0.5; lfo.connect(la); la.connect(am.gain); lfo.start();
    const br = ac.createOscillator(); br.frequency.value = 0.75; const ba = ac.createGain(); ba.gain.value = 60; br.connect(ba); br.start();
    const s = ac.createBufferSource(); noise(ac.currentTime, 0.01, am); s.buffer = noiseBuf; s.loop = true; s.start();
    const f = filt('bandpass', 260, 0.9, am); ba.connect(f.frequency); s.connect(f);
    const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = 74; const oa = ac.createGain(); oa.gain.value = 0.35; o.connect(oa); oa.connect(am); o.start();
  }
  purrG.gain.setTargetAtTime(level * 0.95, ac.currentTime, 0.18);
}

// ── Little sounds (all in tune with the songs) ───────────────
const P = [67, 69, 71, 74, 76, 79, 81, 83, 86, 88];
const tone = (m, d = 0.35, v = 0.2, type = 'sine', delay = 0) => { if (ac) osc(type, mtof(m), ac.currentTime + delay, d, env(ac.currentTime + delay, 0.005, v, d, sfxBus)); };
export const sfx = {
  tap: () => tone(79, 0.12, 0.12), pick: i => { tone(P[2 + (i % 7)], 0.3, 0.22); tone(P[4 + (i % 6)], 0.3, 0.12, 'sine', 0.07); },
  oops: () => { tone(67, 0.15, 0.12); tone(64, 0.22, 0.12, 'sine', 0.12); },
  yay: () => [0, 2, 4, 5, 7].forEach((k, i) => tone(P[k], 0.5, 0.18, 'triangle', i * 0.09)),
  brick: () => { if (!ac) return; for (let i = 0; i < 4; i++) { const t = ac.currentTime + i * 0.055; noise(t, 0.05, filt('bandpass', 900 + i * 220, 2, env(t, 0.002, 0.3, 0.05, sfxBus))); osc('sine', 190 + i * 34, t, 0.09, env(t, 0.002, 0.25, 0.08, sfxBus)); } },
  creak: () => { if (ac) call([170, 240, 200, 300], 0.6, 0.16, { type: 'square', f1: [900, 1300, 1000, 1500], f2: [2100, 2500, 2200, 2700], rough: 0.05 }); },
  munch: () => { if (!ac) return; for (let i = 0; i < 4; i++) { const t = ac.currentTime + i * 0.19; noise(t, 0.08, filt('lowpass', 1300 - i * 90, 1.5, env(t, 0.004, 0.32, 0.07, sfxBus))); } },
  splash: () => { if (!ac) return; const t = ac.currentTime; const f = filt('bandpass', 1500, 0.8, env(t, 0.01, 0.2, 0.28, sfxBus)); f.frequency.exponentialRampToValueAtTime(500, t + 0.28); noise(t, 0.35, f); tone(86, 0.08, 0.08, 'sine', 0.05); },
  step: () => { if (!ac) return; const t = ac.currentTime; noise(t, 0.04, filt('lowpass', 650, 0.8, env(t, 0.002, 0.07, 0.035, sfxBus))); },
  bell: i => { tone(P[i], 1.2, 0.26); tone(P[i] + 12, 0.7, 0.08); },
  twinkle: () => [83, 88, 91, 95].forEach((m, i) => tone(m, 0.6, 0.09, 'sine', i * 0.08)),
};

// ── Reading aloud ───────────────────────────────────────────
let best = null;
function chooseVoice() {
  const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
  best = vs.find(v => /samantha|ava|allison|google us english|aria|jenny/i.test(v.name) && /US/i.test(v.lang)) || vs.find(v => /en.US/i.test(v.lang)) || vs[0] || null;
}
try { chooseVoice(); speechSynthesis.addEventListener('voiceschanged', chooseVoice); } catch {}
const PITCH = { foxley: 1.3, luna: 1.42, milo: 1.15, otto: 0.98 };
// Recorded voices: every line was spoken once by a warm open voice and packed into voices.bin. Nothing is sent anywhere.
let book = null, bin = null, asked = false, now = [], turnNo = 0, busyTill = 0, waiting = false; const ready = new Map();
export function loadVoices() { if (asked) return; asked = true; Promise.all([fetch('./voices.json').then(r => r.json()), fetch('./voices.bin').then(r => r.arrayBuffer())]).then(([a, b]) => { book = a; bin = b; }).catch(() => { asked = false; }); }
const clip = (who, t) => book && (book[who + '|' + t] || Object.entries(book).find(([k]) => k.endsWith('|' + t))?.[1]);
const decode = async c => { const k = c[0]; if (ready.has(k)) return ready.get(k); const b = await new Promise((y, n) => { const p = ac.decodeAudioData(bin.slice(c[0], c[0] + c[1]), y, n); p?.catch?.(n); }); if (ready.size > 24) ready.delete(ready.keys().next().value); ready.set(k, b); return b; };
const duck = v => { if (ac) musicBus.gain.setTargetAtTime(v, ac.currentTime, 0.2); };
export function hush() { turnNo++; waiting = false; busyTill = 0; for (const s of now) try { s.stop(); } catch {} now = []; try { speechSynthesis.cancel(); } catch {} duck(0.5); }
/** Say a line, or a few lines one after another. The tablet's own voice is only a spare. */
export async function speak(who, text) {
  hush(); if (!on) return; const me = turnNo, list = [].concat(text), cs = ac && bin ? list.map(t => clip(who, t)) : [];
  if (cs.length && cs.every(Boolean)) {
    waiting = true; try { const bs = await Promise.all(cs.map(decode)); if (me !== turnNo) return; let t = ac.currentTime + 0.03; for (const b of bs) { const s = ac.createBufferSource(); s.buffer = b; s.connect(voiceBus); s.start(t); now.push(s); t += b.duration + 0.02; } busyTill = t; waiting = false; duck(0.2); setTimeout(() => { if (me === turnNo) duck(0.5); }, (t - ac.currentTime) * 1000); return; } catch { waiting = false; if (me !== turnNo) return; }
  }
  try {
    const u = new SpeechSynthesisUtterance(list.join(' ').replace(/[^\w\s.,!?'’-]/g, ''));
    if (best) u.voice = best; u.lang = 'en-US'; u.rate = 0.96; u.pitch = PITCH[who] || 1.1; u.onstart = () => duck(0.24); u.onend = u.onerror = () => duck(0.5); speechSynthesis.speak(u);
  } catch {}
}
export const talking = () => { if (waiting || (ac && ac.currentTime < busyTill)) return true; try { return speechSynthesis.speaking; } catch { return false; } };
