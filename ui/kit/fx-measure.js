// What an effect does to sound, measured: a test signal is played through the effect in STELLATE's own engine, a song of
// one track run faster than it is heard, and what comes out is read. The numbers are the engine's, for every insert and
// send at the settings given; nothing here says how an effect ought to sound.
//   S88FxMeasure.measure(engine, job) -> the picture's data (S88FxPictures draws it)
//   S88FxMeasure.kindOf(unit)         -> which picture a unit has at these settings
// engine: { call(cmd, ...args), process(n) -> [left, right] }. As a Worker (ui/kit/fx-pictures.js starts it) it loads an
// engine of its own, so the one that plays is never asked. tools/make_fx_pictures.mjs runs it for the pictures at the
// settings an effect starts with (ui/kit/fx-start.json).
//
//   taps      a click in: level left and right in time, beats       decay   a click in: its fall in dB, all of it and its highs
//   response  a flat noise in: gain in dB by frequency; for one that moves, sixteen curves through its round
//   transfer  a sine in: out against in; and the wave itself        level   steady tones in: dB out against dB in; and hits
//   cycle     a steady tone in: gain left and right in time         drift   a steady tone in: its pitch in cents, its level
//   pitch     440 Hz in: the tones that come out, in semitones      hits    a bar of hits in: before and after
//   field     a centred noise in: width and side, an octave a step
//   harmonics one low note in: every harmonic of it that comes out   notes   a voice that sings a phrase: the notes it comes out on
// AUTO-TALENT is not here: it follows the track's notes, not its sound (fx-pictures.js draws its map of notes).
(function (root) {
'use strict';
const SR = 44100, BLOCK = 128, LATE = 59; // (LATE: samples the engine takes from a clip's start to its output)
const ECHO_BEATS = [0.25, 1 / 3, 0.5, 0.75, 2 / 3, 1, 1.5, 2, 4], RATE_BEATS = [16, 8, 4, 2, 1, 0.5, 0.25, 0.125];
const TAU = 2 * Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const db = v => 20 * Math.log10(Math.max(1e-6, v));

// ---- which picture
const KIND = {};
for (const [kind, names] of Object.entries({
  taps: 'DELAYLAB|ECHO|PING-PONG|TAPE ECHO|FIR ECHO|PING-PONG II|MAIL ECHO|CLOUD|WEATHER',
  decay: 'VERBLAB|HALL|PLATE|ROOM|GATED|SHIMMER|REVERSE|SPRING|CONVOLVER|HALL 16|TANK|SHOEBOX',
  response: 'FREQLAB|FILTERLAB|SURGICAL EQ|FILTER|MULTIMODE|WAH|FORMANT|EXCITER|RESONATOR|VOCODER|LO-FI|FLANGER|PHASER',
  transfer: 'FUZZLAB|DRIVE|FUZZ|CRUSHER|TAPE|DIODE CLIP|AMP',
  level: 'LIMITLAB|COMPRESSOR|LIMITER|NOISE GATE|MULTIBAND|DE-ESSER',
  cycle: 'TREMOLO|AUTOPAN|ROTARY|TRANCE GATE|SPONSOR DUCK',
  drift: 'VHS|VINYL', pitch: 'PITCH FIX|HARMONIZER|FREQ SHIFT|RING MOD',
  field: 'MODLAB|WIDER|DOUBLER|SPACE|ENSEMBLE', hits: 'CHOPPER|TRANSIENT|GRANULAR|LAUGH TRACK|ADVANCE NOTICE|USER',
})) for (const n of names.split('|')) KIND[n] = kind;

/** the picture a unit has. unit: {type, p, mode, sync, div, send, picture (an SPL effect's own line)} */
function kindOf(u) {
  const t = u.type;
  if (u.view && FACES.includes(u.view)) return u.view; // (the main picture of a face: ui/kit/fx-face.js)
  if (t === 'USER') return u.picture && KINDS.includes(u.picture) ? u.picture : 'hits';
  if (t === 'BBD') return u.mode === 3 ? 'taps' : 'field';
  if (t === 'TREMOLO' && Math.round(u.p[0]) === 2) return 'drift'; // (VIBRATO: the pitch moves, not the level)
  return KIND[t] || 'hits';
}
const FACES = ['dip', 'loudness', 'transfer', 'harmonics', 'notes'];
const KINDS = ['taps', 'decay', 'response', 'transfer', 'level', 'cycle', 'drift', 'pitch', 'field', 'hits'];
/** how many beats one round of its movement takes when it keeps the song's time, else 0 */
function round(u) {
  if (u.turn && !u.view) return u.turn; // (a picture of the dip, as an older card draws it)
  const p = u.p, r = k => RATE_BEATS[clamp(Math.round(p[k]), 0, 7)];
  if (/^(ENSEMBLE|FLANGER|PHASER)$/.test(u.type)) return u.sync ? RATE_BEATS[clamp(Math.round(u.div == null ? 2 : u.div), 0, 7)] : 0;
  switch (u.type) {
    case 'FILTER': return p[2] > 0 ? r(3) : 0;
    case 'AUTOPAN': return r(0);
    case 'TREMOLO': return p[3] >= 1 ? RATE_BEATS[clamp(Math.round(p[3]) - 1, 0, 7)] : 0;
    case 'TRANCE GATE': return 4 * [1, 2, 0.5][clamp(Math.round(p[0]), 0, 2)];
    case 'SPONSOR DUCK': return 4 * [1, 2, 4, 8][clamp(Math.round(p[0]), 0, 3)];
    default: return 0;
  }
}

// ---- the test sounds: 16-bit stereo, both sides alike
const flatNoise = (() => { // (4096 samples round and round, every frequency as loud: any 4096 of it has a flat spectrum)
  let x = null;
  return () => {
    if (x) return x;
    const n = 4096, re = new Float64Array(n), im = new Float64Array(n); let s = 12345;
    for (let k = 1; k < n / 2; ++k) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; const a = TAU * s / 4294967296; re[k] = Math.cos(a); im[k] = Math.sin(a); re[n - k] = re[k]; im[n - k] = -im[k]; }
    fft(re, im); let e = 0; for (let i = 0; i < n; ++i) e += re[i] * re[i];
    const g = 0.12 / Math.sqrt(e / n); x = Float32Array.from(re, v => v * g); return x;
  };
})();
const sine = (hz, a) => i => a * Math.sin(TAU * hz * i / SR);
const LEVELS = Array.from({ length: 22 }, (_, i) => -63 + 3 * i), STEP = Math.round(SR * 0.075); // (dB, and how long each)
/** a bar of hits: a loud one, a soft one, a middling one, a loud one with a long tail */
function hit(bpm) {
  const beat = 60 / bpm, plan = [[0, 0.9, 0.07], [1, 0.3, 0.05], [2, 0.6, 0.06], [2.5, 0.25, 0.04], [3, 0.9, 0.16]];
  return i => { const t = i / SR; let v = 0; for (const [b, a, d] of plan) { const u = t - b * beat; if (u >= 0 && u < 6 * d) v += a * Math.min(1, u * 800) * Math.exp(-u / d) * (0.6 * Math.sin(TAU * 220 * u) + 0.4 * Math.sin(TAU * 1330 * u)); } return v; };
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; ++i) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, wr = new Float64Array(h), wi = new Float64Array(h);
    for (let j = 0; j < h; ++j) { wr[j] = Math.cos(-TAU * j / len); wi[j] = Math.sin(-TAU * j / len); }
    for (let i = 0; i < n; i += len) for (let j = 0; j < h; ++j) {
      const u = i + j, v = u + h, a = re[v] * wr[j] - im[v] * wi[j], b = re[v] * wi[j] + im[v] * wr[j];
      re[v] = re[u] - a; im[v] = im[u] - b; re[u] += a; im[u] += b;
    }
  }
}

// ---- playing it
const base64 = bytes => { if (typeof Buffer !== 'undefined') return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length).toString('base64'); let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768)); return btoa(s); };
/** an engine with the tests' bookkeeping: play(unit, bpm, key, signal's name, f, seconds, from) -> {L, R}, at the level that went in */
function bench(e) {
  if (e.bench) return e.bench;
  const takes = new Map();
  const MIX = { gain: 0, monoBass: 0, comp: 0, glue: 0, consoleDrive: 0, consoleOn: 0, tape: 0, limiter: 0, bits: 16, dither: 0 };
  let gain = 0;
  const take = (name, f, n) => {
    const had = takes.get(name); if (had && had.n >= n) return had.id;
    const x = new Float32Array(n * 2); for (let i = 0; i < n; ++i) x[2 * i] = x[2 * i + 1] = clamp(f(i), -1, 1);
    if (takes.size > 24) { takes.clear(); e.call('audioGc', []); }
    const id = e.call('audioPut', 0, { name: 'TEST', rate: SR }, base64(new Uint8Array(x.buffer))); takes.set(name, { id, n }); return id;
  };
  const song = (u, bpm, job, id, n) => {
    const ins = u ? { type: u.type, p: u.p, mode: u.mode || 0, mix: u.mix == null ? 100 : u.mix, gain: u.gain || 0, sync: u.sync, div: u.div, steps: u.steps == null ? 0xffff : u.steps, on: 1, key: job.beat ? 1 : -1, keyPad: -1, fir: u.fir, rows: u.rows, ir: u.ir, prog: u.micro ? 0 : -1 } : null;
    return { v: 5, buses: [], bpm, key: job.key || 0, scale: job.scale || 'MAJOR', master: 20, mix: MIX, micro: u && u.micro ? [u.micro] : [],
      scenes: [{ id: 'A', name: 'A', pats: [0] }], sections: [{ scene: 0, bars: 64, repeat: 1 }], 
      ...(job.beat && { scenes: [{ id: 'A', name: 'A', pats: [0, 0] }] }),
      tracks: [{ mode: 4, level: 100, pan: 0, inserts: ins ? [ins] : [], clips: id > 0 ? [{ media: id, at: 0, len: n, lock: 0 }] : [] },
        ...(job.beat ? [{ mode: 4, level: 0, pan: 0, inserts: [], clips: id > 0 ? [{ media: job.beat, at: 0, len: n, lock: 0 }] : [] }] : [])] };
  };
  const run = n => { for (let i = 0; i < n; ++i) e.process(BLOCK); };
  const raw = (u, bpm, job, id, n) => {
    e.call('stop'); e.call('setSong', JSON.stringify(song(null, bpm, job, 0, 0))); e.call('allOff'); run(4); // (nothing of the last one is left ringing)
    e.call('setSong', JSON.stringify(song(u, bpm, job, id, n))); run(24); e.call('transport', { mode: 'SONG' });
    if (u && u.view === 'dip') { e.call('play'); run(40); e.call('stop'); run(400); } // (a new insert fades in over its first sound: that is over before it is measured)
    e.call('play');
    const N = n + LATE, L = new Float32Array(N + BLOCK), R = new Float32Array(N + BLOCK);
    for (let i = 0; i < N; i += BLOCK) { const o = e.process(BLOCK); L.set(o[0], i); R.set(o[1], i); }
    e.call('stop');
    return { L: L.subarray(LATE, LATE + n), R: R.subarray(LATE, LATE + n) };
  };
  const play = (u, bpm, job, name, f, secs) => {
    const n = Math.ceil(secs * SR / BLOCK) * BLOCK;
    if (!gain) { const y = raw(null, 120, {}, take('unit', i => (i === 500 ? 0.5 : 0), 1024), 1024); gain = Math.abs(y.L[500]) * 2 || 0.26; }
    const y = raw(u, bpm, job, take(name, f, n), n), g = 1 / gain;
    for (let i = 0; i < n; ++i) { y.L[i] *= g; y.R[i] *= g; }
    return y;
  };
  return (e.bench = { play, take });
}

const rms = (x, a, b) => { let s = 0; a = Math.max(0, a); b = Math.min(x.length, b); for (let i = a; i < b; ++i) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
const round3 = a => Array.from(a, v => Math.round(v * 1000) / 1000);
/** the most and least in each of n columns: how a wave looks */
function outline(x, n, from = 0, to = x.length) { const lo = [], hi = []; for (let c = 0; c < n; ++c) { let a = 0, b = 0; for (let i = Math.floor(from + (to - from) * c / n); i < from + (to - from) * (c + 1) / n; ++i) { if (x[i] < a) a = x[i]; if (x[i] > b) b = x[i]; } lo.push(a); hi.push(b); } return { lo: round3(lo), hi: round3(hi) }; }

const MEASURE = {
  /** a level that never changes, in; u.turn is how many beats one round is. What it is multiplied by, from just before a
   *  note to just after the next. An effect that waits for a hit gets one on every note (u.hears), too quiet to be heard */
  dip(play, u, job, R, take) {
    const note = u.turn * 60 / job.bpm, wide = 1.2, from = -0.14, n = 360, secs = (u.odd ? 4 : 3) * note + 0.2, hz = 40;
    const x = i => 0.5 * Math.sin(TAU * hz * i / SR + 1), N = Math.ceil(secs * SR / BLOCK) * BLOCK;
    const beat = u.hears ? take('beat' + note.toFixed(5), i => { const t = i / SR % note; return 0.9 * Math.exp(-t / 0.02) * Math.cos(TAU * 60 * t); }, N) : 0;
    const dry = play('low', x, secs, { ...u, p: u.p.map((v, k) => (k === u.depth ? 0 : v)) }, null, beat), wet = play('low', x, secs, u, null, beat);
    const late = Math.max(0, dry.L.findIndex(v => Math.abs(v) > 0.02)); // (an effect that looks ahead makes the sound wait, and the song waits with it)
    const start = late + (u.odd ? 2 : 1) * note * SR, g = []; // (the second round, or the third: the first has nothing before it)
    for (let c = 0; c < n; ++c) { const a = Math.round(start + (from + wide * c / (n - 1)) * note * SR); let xx = 0, xy = 0; for (let i = a - 9; i <= a + 9; ++i) { const d = dry.L[i] || 0, w = wet.L[i] || 0; xx += d * d; xy += d * w; } g.push(xx > 1e-5 ? clamp(xy / xx, 0, 1.2) : null); }
    for (let c = 1; c < n; ++c) if (g[c] == null) g[c] = g[c - 1]; // (the tone passes through nothing twice a turn: as just before)
    return { from, wide, gain: round3(g.map(v => v ?? 1)) };
  },
  /** a bar of hits over a quiet tone: how loud before and after, and what it was multiplied by, all in dB */
  loudness(play, u, job) {
    const n = 240, f = hit(job.bpm), secs = 240 / job.bpm, x = i => f(i) * 0.9 + 0.004 * Math.sin(TAU * 700 * i / SR), y = play('loud' + job.bpm, x, secs);
    const before = [], after = [], gain = [], N = y.L.length;
    for (let c = 0; c < n; ++c) { let p = 0, q = 0, xx = 0, xy = 0; for (let i = Math.floor(N * c / n); i < N * (c + 1) / n; ++i) { const a = x(i), b = y.L[i]; p = Math.max(p, Math.abs(a)); q = Math.max(q, Math.abs(b)); xx += a * a; xy += a * b; } before.push(db(p)); after.push(db(q)); gain.push(db(Math.max(1e-6, xy / Math.max(1e-12, xx)))); }
    const curve = MEASURE.level(play, u, job), up = curve.y[0] - curve.x[0]; // (what it adds when it turns nothing down)
    return { x: curve.x, y: curve.y, before: round3(before), after: round3(after), gr: round3(gain.map(v => Math.min(0, v - up))), up: Math.round(up * 10) / 10, secs };
  },
  /** one low note at half the full level: how loud each of its harmonics comes out, in dB (as S88Effect.probe has it) */
  harmonics(play) {
    const N = 4096, TURNS = 10, A = 0.5, y = play('low10', i => A * Math.sin(TAU * TURNS * i / N), 0.4), at = y.L.length - N, re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; ++i) re[i] = (y.L[at + i] + y.R[at + i]) / 2;
    fft(re, im);
    const count = Math.floor(19845 * N / SR / TURNS);
    return { base: TURNS * SR / N, came: db(A), db: round3(Array.from({ length: count }, (_, i) => Math.max(-120, 20 * Math.log10(Math.hypot(re[(i + 1) * TURNS], im[(i + 1) * TURNS]) * 2 / N + 1e-9)))) };
  },
  /** a voice that sings u.phrase (a note number every 5 ms, 0 for none): the notes that come out, every 10 ms, set back by
   *  how late the effect is */
  notes(play, u) {
    const F = 0.005, sung = u.phrase, secs = sung.length * F + 0.1, N = Math.ceil(secs * SR), x = new Float32Array(N); let ph = 0, loud = 0;
    const note = t => { const q = t / F, i = Math.floor(q), a = sung[i] || 0, b = sung[i + 1] || a; return a ? a + (q - i) * (b - a) : 0; };
    for (let i = 0; i < N; ++i) {
      const n = note(i / SR), hz = n ? 440 * Math.pow(2, (n - 69) / 12) : 0; ph += hz / SR; ph -= Math.floor(ph);
      loud += ((n ? 1 : 0) - loud) * 0.004;
      let v = 0; for (let k = 1; k <= 14 && hz; ++k) v += Math.sin(TAU * k * ph) / k / (1 + (k * hz / 1800) ** 2); // (a voice's many harmonics, softer as they rise)
      x[i] = 0.3 * v * loud;
    }
    const y = play('sung' + sung.filter((_, i) => i % 20 === 0).map(v => v.toFixed(2)).join(), i => x[i] || 0, secs);
    const first = q => { let i = 0; while (i < N && Math.abs(q[i]) < 0.03) ++i; return i; }, late = Math.max(0, first(y.L) - first(x));
    const step = 0.01, W = 900, given = [];
    for (let t = 0; t < sung.length * F; t += step) {
      const n = note(t), at = Math.round(t * SR) + late - (W >> 1); if (!n || !note(t - 0.012) || !note(t + 0.012) || at < 0 || at + 2 * W > y.L.length) { given.push(0); continue; }
      const mid = SR / (440 * Math.pow(2, (n - 69) / 12)), a = Math.floor(mid / 1.13), b = Math.ceil(mid * 1.13), c = [];
      for (let q = a - 1; q <= b + 1; ++q) { let xy = 0, xx = 0, yy = 0; const o = at - (q >> 1); for (let i = 0; i < W; ++i) { const v = y.L[o + i] || 0, w = y.L[o + i + q] || 0; xy += v * w; xx += v * v; yy += w * w; } c.push(xy / Math.sqrt(xx * yy + 1e-12)); }
      let m = 1; for (let i = 1; i < c.length - 1; ++i) if (c[i] > c[m]) m = i;
      const per = a - 1 + m + (c[m - 1] - c[m + 1]) / (2 * (c[m - 1] - 2 * c[m] + c[m + 1]) || 1);
      given.push(c[m] > 0.5 ? 69 + 12 * Math.log2(SR / per / 440) : 0);
    }
    return { step, given: round3(given), late: Math.round(late / SR * 1000) };
  },
  taps(play, u, job) { // (after the click a hiss nobody hears: a slot with silence in and out for half a second is put to sleep, its echoes with it)
    const spb = 60 / job.bpm, first = u.type === 'FIR ECHO' ? 0 : ECHO_BEATS[clamp(Math.round(u.sync === 0 ? 5 : /PING-PONG II/.test(u.type) ? u.p[1] : u.p[0]), 0, 8)] || 1;
    const beats = Math.min(16, Math.max(first >= 4 ? 16 : first >= 1.5 ? 8 : 4, 4)), secs = Math.min(8, beats * spb), n = 240;
    const y = play('tick', i => (i === 0 ? 0.5 : i & 1 ? 4e-6 : -4e-6), secs); let shown = secs, end = 0;
    for (let i = 0; i < y.L.length; ++i) if (Math.abs(y.L[i]) > 0.002 || Math.abs(y.R[i]) > 0.002) end = i / SR;
    while (shown > spb * 0.51 && end < shown * 0.45) shown /= 2; // (quick echoes over soon: seen closer)
    const hop = shown * SR / n;
    const col = x => Array.from({ length: n }, (_, c) => { let s = 0; for (let i = Math.floor(c * hop); i < (c + 1) * hop; ++i) s += x[i] * x[i]; return Math.sqrt(s) / 0.5; });
    const left = col(y.L), right = col(y.R), taps = [];
    const all = left.map((v, i) => Math.max(v, right[i]));
    for (let c = 0; c < n; ++c) if (all[c] > 0.02 && all[c] >= (all[c - 1] || 0) && all[c] > (all[c + 1] || 0) && all[c] > 1.5 * Math.min(all[c - 3] || 0, all[c + 3] || 0)) taps.push(c);
    return { beats: shown / spb, left: round3(left), right: round3(right), taps };
  },
  decay(play, u) {
    const n = 200, most = 6, y = play('click', i => (i === 0 ? 0.5 : 0), most), N = y.L.length, W = 512, M = Math.floor(N / W);
    const all = new Float64Array(M), top = new Float64Array(M); let zl = 0, zr = 0; const k = 1 - Math.exp(-TAU * 3000 / SR);
    for (let j = 0; j < M; ++j) for (let i = j * W; i < (j + 1) * W; ++i) { zl += k * (y.L[i] - zl); zr += k * (y.R[i] - zr); const a = y.L[i] - zl, b = y.R[i] - zr; all[j] += y.L[i] ** 2 + y.R[i] ** 2; top[j] += a * a + b * b; }
    const low = u.type==='VERBLAB' ? new Float64Array(M) : null;
    if(low) {
      const k=1-Math.exp(-TAU*300/SR);
      let l=0,r=0;
      for(let i=0;i<M*W;i++) {
        l+=k*(y.L[i]-l); r+=k*(y.R[i]-r);
        low[Math.floor(i/W)]+=l*l+r*r;
      }
    }
    // (a mix that keeps the dry click: read from after it)
    const wet = (u.mix != null && u.mix >= 100) ? 0 : 1; let peak = 0; for (let j = wet; j < M; ++j) peak = Math.max(peak, all[j]);
    if (!(peak > 0)) return { secs: 1, all: [], top: [], t60: 0 };
    let last = 0; for (let j = 0; j < M; ++j) if (all[j] > peak * 1e-6) last = j;
    const t60 = (last + 1) * W / SR, secs = [0.25, 0.5, 1, 2, 3, 4, 6].find(s => s >= t60) || most;
    const col = e => Array.from({ length: n }, (_, c) => { const a = Math.floor(c * secs * SR / W / n), b = Math.max(a + 1, Math.floor((c + 1) * secs * SR / W / n)); let m = 0; for (let j = a; j < b && j < M; ++j) if (j >= wet) m = Math.max(m, e[j]); return Math.max(-60, 10 * Math.log10(Math.max(1e-12, m / peak))); });
    let start = wet; while (start < M && all[start] < peak * 1e-3) ++start;
    return { secs, all: round3(col(all)), ...(low && {low:round3(col(low))}), top: round3(col(top)), t60: Math.round(t60 * 100) / 100, pre: Math.round(start * W / SR * 1000), endless: t60 >= most - 0.05 };
  },
  response(play, u, job, R) {
    const free = { FLANGER: [0, 40], PHASER: [0, 30], BBD: [2, 60], FORMANT: [3, null] }[u.type], beats = R, F = 4096; let bpm = job.bpm;
    const moving = beats > 0 || (free && !(u.type === 'FORMANT' && !(u.p[3] > 0)));
    const v = Object.assign({}, u, { p: u.p.slice() });
    if (u.type === 'FREQLAB') {
      // Probe the wet sections. Mono noise cannot excite a Side detector.
      v.mix=100;
      v.p[108]=50; v.p[109]=v.p[208]=0;
      for(let i=10;i<89;i+=10) v.p[i]=0;
      for(let i=112;i<208;i+=3) v.p[i]=0;
    }
    if (u.type === 'FILTERLAB') {
      // Solo the filter path. Probe both channels since the test noise
      // is mono and would leave a Side-only filter with no input.
      v.p[42] = 50;
      v.p[43] = v.p[44] = v.p[142] = 0;
      for (let k = 46; k < 142; k += 3) {
        const dest = Math.round(v.p[k+1]);
        if (dest === 42 || dest === 99) v.p[k] = 0; // Output or Mix
      }
      v.mix = 100;
    }
    if (!beats && free && free[1] != null) v.p[free[0]] = free[1]; // (a free rate: a quick round shows the same ground as a slow one)
    if (beats && beats * 60 / bpm > 3) bpm = Math.min(300, beats * 20); // (what keeps the song's time is the same shape at any tempo)
    const x = flatNoise(), secs = beats ? Math.min(12, beats * 60 / bpm) : moving ? 1.6 : 0.5, T = moving ? 16 : 1;
    const y = play('flat', i => x[i % F], secs + F / SR, v, bpm), n = 96;
    const hz = Array.from({ length: n }, (_, i) => 20 * Math.pow(1000, i / (n - 1)));
    const inn = spectrum(i => x[i % F], 0), curves = [];
    for (let t = 0; t < T; ++t) {
      const at = T > 1 ? Math.round(t / T * secs * SR) : y.L.length - F;
      const a = spectrum(i => (y.L[at + i] || 0), 0), b = spectrum(i => (y.R[at + i] || 0), 0);
      if (u.type === 'FILTERLAB' || u.type === 'FREQLAB') {
        const gain = k => 10 * Math.log10(Math.max(1e-9, (a[k] + b[k]) / (2 * inn[k])));
        curves.push(round3(hz.map(f => {
          const bin = f * F / SR, k = Math.floor(bin);
          const t = Math.log(bin / k) / Math.log((k + 1) / k);
          return clamp(gain(k) * (1 - t) + gain(k + 1) * t, -60, 36);
        })));
        continue;
      }
      curves.push(hz.map((f, i) => { const lo = i ? Math.sqrt(hz[i - 1] * f) : f, hi = i < n - 1 ? Math.sqrt(hz[i + 1] * f) : f, k0 = Math.max(1, Math.floor(lo * F / SR + 0.5)), k1 = Math.max(k0, Math.floor(hi * F / SR - 0.5)); let p = 0; for (let k = k0; k <= k1; ++k) p = Math.max(p, (a[k] + b[k]) / 2 / inn[k]); return Math.round(clamp(10 * Math.log10(Math.max(1e-9, p)), -60, 36) * 10) / 10; }));
    }
    return { hz: hz.map(Math.round), curves, beats: beats || 0 };
    function spectrum(f) { const re = new Float64Array(F), im = new Float64Array(F), o = new Float64Array(F / 2 + 1); for (let i = 0; i < F; ++i) re[i] = f(i); fft(re, im); for (let k = 0; k <= F / 2; ++k) o[k] = re[k] * re[k] + im[k] * im[k]; return o; }
  },
  transfer(play, u) {
    const hz = 105, f = sine(hz, 0.98), y = play('sine105', f, 0.5), per = SR / hz, from = Math.round(SR * 0.25), to = from + Math.round(per * 20);
    let lag = 0, best = 0; for (let k = 0; k < per; ++k) { let s = 0; for (let i = from; i < from + 1600; ++i) s += y.L[i + k] * f(i); if (s > best * 1.0001) { best = s; lag = k; } }
    const m = 64, sum = new Float64Array(m + 1), cnt = new Float64Array(m + 1);
    for (let i = from; i < to; ++i) { const b = Math.round((f(i) / 0.98 + 1) * m / 2); sum[b] += y.L[i + lag]; ++cnt[b]; }
    const n = 120, w = Math.round(per * 2), at = Math.round(per * 25);
    const out = { x: Array.from({ length: m + 1 }, (_, i) => -1 + 2 * i / m), y: round3(sum.map((s, i) => (cnt[i] ? s / cnt[i] : 0))), before: round3(Array.from({ length: n }, (_, i) => f(at + Math.round(i * w / n)))), after: round3(Array.from({ length: n }, (_, i) => y.L[at + lag + Math.round(i * w / n)] || 0)) };
    if (u.type === 'TAPE' && u.p[1] > 0) out.cents = MEASURE.drift(play, u).cents;
    return out;
  },
  level(play, u, job) {
    const v = Object.assign({}, u, { p: u.p.slice() }); // (the settled curve: how fast it gets there shows on the hits)
    if (/COMPRESSOR|NOISE GATE/.test(u.type)) v.p[2] = 0;
    if (u.type === 'MULTIBAND') v.p[2] = 100;
    const hz = u.type === 'DE-ESSER' ? 9000 : 1000, y = play('steps' + hz, i => Math.pow(10, LEVELS[Math.min(LEVELS.length - 1, Math.floor(i / STEP))] / 20) * Math.sin(TAU * hz * i / SR), LEVELS.length * STEP / SR, v);
    const out = LEVELS.map((_, j) => Math.round(clamp(db(Math.SQRT2 * rms(y.L, (j + 0.6) * STEP | 0, (j + 0.98) * STEP | 0)), -96, 24) * 10) / 10);
    return Object.assign({ x: LEVELS.slice(), y: out }, MEASURE.hits(play, u, job));
  },
  hits(play, u, job) {
    const bars = u.type === 'LAUGH TRACK' ? 4 : 1, bar = 240 / job.bpm, n = 200, f = hit(job.bpm), one = Math.round(bar * SR);
    const y = play('hits' + job.bpm + 'x' + bars, i => f(i % one), bar * bars), x = new Float32Array(y.L.length); for (let i = 0; i < x.length; ++i) x[i] = f(i % one);
    const s = new Float32Array(x.length); for (let i = 0; i < s.length; ++i) s[i] = Math.abs(y.L[i]) > Math.abs(y.R[i]) ? y.L[i] : y.R[i];
    return { bars, before: outline(x, n), after: outline(s, n) };
  },
  cycle(play, u, job, R) {
    const spb = 60 / job.bpm, secs = R ? Math.min(16, Math.max(R, R < 1 ? 1 : 0) * spb) : u.type === 'ENSEMBLE' ? 3 : 2, n = 192;
    const y = play('tone440', sine(440, 0.5), secs), g = x => { const o = []; for (let c = 0; c < n; ++c) { const a = c * y.L.length / n; o.push(rms(x, Math.floor(a), Math.floor(Math.max(a + SR / 220, a + y.L.length / n))) * Math.SQRT2 / 0.5); } return o; };
    return { beats: R ? secs / spb : 0, secs, left: round3(g(y.L)), right: round3(g(y.R)) };
  },
  drift(play, u) { // (the tone turned back to nothing: what is left turns as fast as it is out of tune)
    const hz = 1000, secs = 2.4, y = play('tone1000', sine(hz, 0.5), secs), n = 160, hop = Math.floor(y.L.length / n), cents = [], level = []; let was = null, re = 0, im = 0; const k = 1 - Math.exp(-TAU * 60 / SR);
    let i = 0; for (let c = 0; c < n; ++c) { for (; i < (c + 1) * hop; ++i) { const v = (y.L[i] + y.R[i]) / 2, w = TAU * hz * i / SR; re += k * (v * Math.cos(w) - re); im += k * (v * Math.sin(w) - im); }
      const a = Math.atan2(-re, im); const mag = 4 * Math.hypot(re, im); let d = was == null ? 0 : a - was; d -= TAU * Math.round(d / TAU); was = a; level.push(mag); cents.push(mag < 0.05 ? 0 : clamp(-1200 * Math.log2(Math.max(0.5, 1 + d * SR / hop / TAU / hz)), -200, 200)); }
    cents[0] = cents[1] = cents[2]; return { secs, cents: round3(cents.map(v => -v)), level: round3(level) };
  },
  pitch(play) {
    const F = 32768, y = play('tone440', sine(440, 0.5), 1.1), at = y.L.length - F;
    const mag = x => { const re = new Float64Array(F), im = new Float64Array(F); for (let i = 0; i < F; ++i) re[i] = x[at + i] * (0.5 - 0.5 * Math.cos(TAU * i / F)); fft(re, im); return Float64Array.from({ length: F / 2 }, (_, k) => 4 * Math.hypot(re[k], im[k]) / F / 0.5); };
    const l = mag(y.L), r = mag(y.R), m = l.map((v, i) => Math.max(v, r[i])); let top = 0; for (const v of m) top = Math.max(top, v);
    const voices = []; for (let k = 40; k < F / 2 - 4; ++k) { if (m[k] < top * 0.03 || m[k] < 0.01) continue; let is = true; for (let j = 1; j <= 8 && is; ++j) if (m[k - j] > m[k] || m[k + j] >= m[k]) is = false; if (!is) continue;
      const a = Math.log(m[k - 1] + 1e-12), b = Math.log(m[k]), c = Math.log(m[k + 1] + 1e-12), f = (k + (a - c) / (2 * (a - 2 * b + c) || 1)) * SR / F;
      voices.push({ semi: Math.round(1200 * Math.log2(f / 440)) / 100, hz: Math.round(f * 10) / 10, level: Math.round(m[k] * 1000) / 1000, pan: Math.round((r[k] - l[k]) / (r[k] + l[k] + 1e-9) * 100) / 100 }); }
    const one = []; // (a shifter's two windows beat, so its one voice comes out as a close pair: read as the pitch between)
    for (const v of voices) { const q = one[one.length - 1]; if (q && v.semi - q.semi < 0.95) { const a = q.level, b = v.level, w = a * a + b * b; q.semi = Math.round((q.semi * a * a + v.semi * b * b) / w * 100) / 100; q.hz = Math.round((q.hz * a * a + v.hz * b * b) / w * 10) / 10; q.pan = (q.pan * a + v.pan * b) / (a + b); q.level = Math.round(Math.sqrt(w) * 1000) / 1000; } else one.push(v); }
    return { voices: one.sort((a, b) => b.level - a.level).slice(0, 8) };
  },
  field(play) {
    // (six seconds: a chorus sways from side to side, and part of a sway looks like a lean that is not there)
    const F = 4096, SECS = 6, x = flatNoise(), y = play('flat', i => x[i % F], SECS);
    const windows = Math.floor((SECS - 0.3) * SR / F), bands = Array.from({ length: 10 }, () => ({ ll: 0, rr: 0, lr: 0 }));
    for (let t = 0; t < windows; ++t) { const at = y.L.length - F * (1 + t), re = new Float64Array(F), im = new Float64Array(F); for (let i = 0; i < F; ++i) { re[i] = y.L[at + i]; im[i] = y.R[at + i]; } fft(re, im);
      for (let k = 2; k < F / 2; ++k) { const f = k * SR / F, b = Math.floor(Math.log2(f / 20)); if (b < 0 || b > 9) continue; const j = F - k, lr = (re[k] + re[j]) / 2, li = (im[k] - im[j]) / 2, rr = (im[k] + im[j]) / 2, ri = (re[j] - re[k]) / 2, B = bands[b]; B.ll += lr * lr + li * li; B.rr += rr * rr + ri * ri; B.lr += lr * rr + li * ri; } }
    return { hz: bands.map((_, b) => Math.round(28 * Math.pow(2, b))), width: round3(bands.map(b => clamp((1 - b.lr / Math.sqrt(b.ll * b.rr + 1e-18)) / 2, 0, 1))), pan: round3(bands.map(b => { const l = Math.sqrt(b.ll), r = Math.sqrt(b.rr); return (r - l) / (r + l + 1e-9); })) };
  },
};

/** whether an SPL effect remembers how loud things were (a compressor): a quiet tone is quieter just after a loud one */
function remembers(play) {
  const n = Math.round(SR * 0.03), f = a => i => (i < n ? a : 0.01) * Math.sin(TAU * i / 16), at = a => { const y = play('after' + a, f(a), 0.06); return rms(y.L, n + 90, n + 500); };
  const alone = at(0.01); return alone > 1e-6 && at(1) < alone * 0.7;
}
/** job: { type, p, mode, mix, send, sync, div, steps, fir, micro, picture, bpm, key, scale } -> { kind, ... } */
function measure(e, job) {
  const b = bench(e), u = Object.assign({}, job, { p: (job.p || []).map(Number) }), j = { bpm: clamp(+job.bpm || 120, 1, 1000), key: job.key, scale: job.scale };
  // A synced send stores the division separately. A format 5 insert reads P1.
  if (u.send && u.sync && u.div != null && /^(DELAYLAB|ECHO|PING-PONG|TAPE ECHO)$/.test(u.type)) u.p[0] = u.div;
  const play = (name, f, secs, v, bpm, beat) => b.play(v || u, bpm || j.bpm, beat ? { ...j, beat } : j, name, f, secs);
  let kind = kindOf(u); if (kind === 'transfer' && u.type === 'USER' && remembers(play)) kind = 'level';
  return Object.assign({ kind }, MEASURE[kind](play, u, j, round(u), b.take));
}
root.S88FxMeasure = { measure, kindOf, round, KINDS, ECHO_BEATS, RATE_BEATS };
if (typeof module !== 'undefined') module.exports = root.S88FxMeasure;

// ---- as a Worker: {id, job} in, {id, data, ms} out
if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
  try { root.importScripts('../faults.js'); } catch { /* it works without it */ }
  let engine = null;
  const start = async () => {
    root.importScripts('../s88engine.js');
    const wasm = await fetch('../s88engine.wasm').then(r => { if (!r.ok) throw new Error('No engine: ' + r.status); return r.arrayBuffer(); });
    const m = await root.S88Engine({ wasmBinary: wasm, print() {}, printErr() {} });
    m._s88_init(SR, BLOCK);
    const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
    return { call(cmd, ...args) { const a = str(cmd), b = str(JSON.stringify(args)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } },
      process(n) { m._s88_process(n); const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2; return [m.HEAPF32.subarray(l, l + n), m.HEAPF32.subarray(r, r + n)]; } };
  };
  root.onmessage = async ev => {
    const { id, job } = ev.data;
    try { const e = await (engine = engine || start()), t = performance.now(), data = measure(e, job); root.postMessage({ id, data, ms: performance.now() - t }); }
    catch (err) { root.S88Faults?.error('', err); root.postMessage({ id, error: String((err && err.message) || err) }); }
  };
}
})(typeof window !== 'undefined' ? window : globalThis);
