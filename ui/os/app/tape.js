(() => {
'use strict';
// STELLATE 88: THE TAPE STUDIO, a lesson room (ui/spl/studios/tape.spl, the room surface "tape").
// A short phrase, made from the sample library (a kick, a snare, a
// hat and a kalimba, one bar at 120), lies on a strip of tape that goes round from the first second. What the tape
// studios of the 1950s did to a recording is done to it by hand, and heard at once: SPEED (varispeed: half is an
// octave down and twice as long), REVERSE, a cut and the middle taken out, a piece spliced in another place, a loop
// (a short piece, its ends joined), a second loop of another length beside it (Eno's drift), the tape echo (the gap
// between the record head and the playback head is the delay, FEEDBACK how often it comes round), WEAR (saturation,
// wow and flutter, hiss) and SOUND ON SOUND (a pass at another speed recorded over the first).
// The tape is the browser's sound (Web Audio), beside the engine: its transport is not used. Without an audio context
// (a test, a port without one) the tape keeps time all the same, silent. No drawing here.
const A = window.S88App, C = window.S88C, U = window.S88State.U, M = window.S88;
const RATE = 32000, SECS = 2, PEAKS = 720, SPEED_MIN = 0.25, SPEED_MAX = 2.5, FB_MAX = 1.05, GAP_MIN = 0.05, GAP_MAX = 0.9;
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));

// ---- the phrase: one bar from the samples (or, with no library, from plain tones), the same every time
/** @param {string[]} groups @param {number} pitch the sample nearest this pitch */
const sampleOf = (groups, pitch) => {
  const all = /** @type {any[]} */ (M.samples || []);
  for (const g of groups) { const zs = all.filter(s => s && s.group === g && (s.len || s.data?.length)); if (!zs.length) continue;
    return zs.reduce((a, b) => Math.abs((b.root || 60) - pitch) < Math.abs((a.root || 60) - pitch) ? b : a); }
  return null;
};
/** a sound laid into OUT at AT seconds, PITCH (its root plays as recorded), GAIN, at most LEN seconds
 * @param {Float32Array} out @param {any} s @param {number} at @param {number} pitch @param {number} gain @param {number} len */
const lay = (out, s, at, pitch, gain, len) => {
  const step = (s.rate || 32000) / RATE * Math.pow(2, (pitch - (s.root || 60)) / 12), d = /** @type {Float32Array} */ (s.data);
  const i0 = Math.round(at * RATE), n = Math.min(out.length - i0, Math.round(len * RATE), Math.floor((d.length - 1) / step)), fade = Math.min(n, RATE * 0.02);
  for (let i = 0; i < n; ++i) { const p = i * step, j = Math.floor(p), f = p - j, v = d[j] + (d[j + 1] - d[j]) * f; out[i0 + i] += v * gain * (i > n - fade ? (n - i) / fade : 1); }
};
/** a plain tone, a hit or a pluck, where there is no library @param {Float32Array} out @param {number} at @param {string} kind @param {number} pitch */
const tone = (out, at, kind, pitch) => {
  const i0 = Math.round(at * RATE), len = kind === 'hat' ? 0.05 : kind === 'kick' ? 0.25 : kind === 'snare' ? 0.15 : 0.35, n = Math.min(out.length - i0, Math.round(len * RATE));
  let x = 12345 + i0;
  for (let i = 0; i < n; ++i) { const t = i / RATE, e = Math.exp(-t / (len / 4)); x = (x * 1103515245 + 12345) & 0x7fffffff; const noise = x / 0x3fffffff - 1;
    out[i0 + i] += kind === 'kick' ? Math.sin(2 * Math.PI * (50 + 120 * Math.exp(-t * 30)) * t) * e * 0.9 : kind === 'snare' ? noise * e * 0.5 : kind === 'hat' ? noise * e * 0.25
      : Math.sin(2 * Math.PI * 440 * Math.pow(2, (pitch - 69) / 12) * t) * e * 0.4; }
};
const phrase = async () => {
  const out = new Float32Array(RATE * SECS);
  const [kick, snare, hat, keys] = await Promise.all([sampleOf(['STD KICK', 'KICK', 'ROOM KICK'], 36), sampleOf(['STD SNARE', 'ROOM SNARE'], 38), sampleOf(['STD HAT', 'ROOM HAT'], 42),
    sampleOf(['KALIMBA', 'MARIMBA', 'HARP', 'CELESTA', 'GRAND PIANO'], 72)].map(async s => { const data = s && await M.sampleData(s).catch(() => null); return data ? { rate: s.rate, root: s.root, data } : null; }));
  const hit = (/** @type {any} */ s, /** @type {string} */ kind, /** @type {number} */ at, /** @type {number} */ g, /** @type {number} */ p) => { if (s) lay(out, s, at, s.root || p, g, 0.45); else tone(out, at, kind, p); };
  for (const at of [0, 0.75, 1.0]) hit(kick, 'kick', at, 0.9, 36);
  for (const at of [0.5, 1.5]) hit(snare, 'snare', at, 0.7, 38);
  for (let k = 0; k < 8; ++k) hit(hat, 'hat', k * 0.25 + 0.125, k % 2 ? 0.3 : 0.22, 42);
  // the tune: up, a turn, and down home (A minor, a kalimba's register)
  [[0, 69], [0.25, 72], [0.5, 76], [0.75, 74], [1.0, 72], [1.375, 69], [1.5, 67], [1.75, 69]].forEach(([at, p]) => { if (keys) lay(out, keys, at, p, 0.55, 0.4); else tone(out, at, 'keys', p); });
  return norm(out);
};
/** to a peak of 0.8 @param {Float32Array} a */
const norm = a => { let m = 0; for (let i = 0; i < a.length; ++i) m = Math.max(m, Math.abs(a[i])); if (m > 0) for (let i = 0; i < a.length; ++i) a[i] *= 0.8 / m; return a; };
/** @param {Float32Array} d @param {number} n */
const peaksOf = (d, n) => { const out = new Float32Array(n), per = d.length / n;
  for (let i = 0; i < n; ++i) { let m = 0; const a = Math.floor(i * per), b = Math.min(d.length, Math.floor((i + 1) * per)); for (let j = a; j < b; j += 2) { const v = Math.abs(d[j]); if (v > m) m = v; } out[i] = m; }
  return out; };

// ---- the tape: two strips (A, the one you work on; B, a second loop beside it), the transport and the machine's knobs
/** @typedef {{ on: boolean, data: Float32Array, cuts: number[], loop: number[] | null, pos0: number, t0: number, peaks: Float32Array, over: Float32Array | null, layers: number,
 *   src: AudioBufferSourceNode | null, buf: AudioBuffer | null, rbuf: AudioBuffer | null }} Strip */
/** @param {Float32Array} data @returns {Strip} */
const strip = data => ({ on: true, data, cuts: [], loop: null, pos0: 0, t0: 0, peaks: peaksOf(data, PEAKS), over: null, layers: 1, src: null, buf: null, rbuf: null });
/** @type {Float32Array} */
let original = new Float32Array(RATE * SECS);
const T = {
  strips: [strip(original), Object.assign(strip(original), { on: false })], speed: 1, rev: false, fb: 0, gap: 0.3, wear: 0, playing: false, stopped: false, tool: '',
  clock: /** @type {(() => number) | null} */ (null), made: false,
  /** what has been done, counted (a step's checks count from where it began) */
  n: { outs: 0, moves: 0, loopsA: 0, loopsB: 0, gaps: 0, sos: 0, reels: 0 }, base: { outs: 0, moves: 0, loopsA: 0, loopsB: 0, gaps: 0, sos: 0, reels: 0 },
  gap0: 0.3, bAt: -1, held: /** @type {Record<string, number>} */ ({}), little: false, pending: false,
};
// ---- time: the audio's clock where there is one, else the page's (a test's own)
const ctx = () => { const c = window.S88Web && window.S88Web.context ? window.S88Web.context() : null; return c && c.state === 'running' ? c : null; };
const now = () => T.clock ? T.clock() : (ctx() ? /** @type {AudioContext} */ (ctx()).currentTime : performance.now() / 1000);
/** the tape's rate past the head: its speed, and its way (backwards: negative) */
const rate = () => T.speed * (T.rev ? -1 : 1);
/** where a strip goes round: its loop, or the whole of it @param {Strip} s */
const span = s => s.loop ? s.loop : [0, s.data.length];
/** where a strip's head is, in samples @param {Strip} s */
const pos = s => { const [a, b] = span(s), L = Math.max(1, b - a); if (!T.playing) return clamp(s.pos0, a, b - 1);
  const p = s.pos0 + (now() - s.t0) * RATE * rate(); return a + (((p - a) % L) + L) % L; };
/** each strip's place kept as it is now (before the speed, the way or the loop changes) */
const anchor = () => { for (const s of T.strips) { s.pos0 = pos(s); s.t0 = now(); } };

// ---- the sound: a source a strip (forwards or backwards, looped where the strip goes round), its speed and its wow,
// into the machine: saturation, the echo (the playback head read back to the record head), hiss
/** @type {{ c: AudioContext, input: GainNode, sat: WaveShaperNode, delay: DelayNode, fbG: GainNode, fbLP: BiquadFilterNode, fbSat: WaveShaperNode, wet: GainNode, hiss: GainNode, noise: AudioBufferSourceNode, wow: OscillatorNode, wowG: GainNode, flut: OscillatorNode, flutG: GainNode, master: GainNode } | null} */
let N = null;
/** a soft clip, harder as DRIVE goes up @param {number} drive */
const curve = drive => { const n = 1024, c = new Float32Array(n), k = 1 + drive * 8; for (let i = 0; i < n; ++i) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); } return c; };
const machine = () => {
  const c = ctx(); if (!c) return null;
  if (N && N.c === c) return N;
  const input = c.createGain(), sat = c.createWaveShaper(), delay = c.createDelay(4), fbG = c.createGain(), fbLP = c.createBiquadFilter(), fbSat = c.createWaveShaper(), wet = c.createGain(), hiss = c.createGain(), master = c.createGain();
  const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; ++i) nd[i] = Math.random() * 2 - 1;
  const noise = c.createBufferSource(); noise.buffer = nb; noise.loop = true;
  const wow = c.createOscillator(), wowG = c.createGain(), flut = c.createOscillator(), flutG = c.createGain(); wow.frequency.value = 0.55; flut.frequency.value = 7.5;
  fbLP.type = 'lowpass'; fbLP.frequency.value = 3200; fbSat.curve = curve(0.3);
  input.connect(sat); sat.connect(master); sat.connect(delay); delay.connect(fbLP); fbLP.connect(fbSat); fbSat.connect(fbG); fbG.connect(delay); delay.connect(wet); wet.connect(master);
  noise.connect(hiss); hiss.connect(master); master.connect(c.destination); master.gain.value = 0.7;
  wow.connect(wowG); flut.connect(flutG); noise.start(); wow.start(); flut.start();
  N = { c, input, sat, delay, fbG, fbLP, fbSat, wet, hiss, noise, wow, wowG, flut, flutG, master };
  knobs(); return N;
};
/** the machine's knobs, as the numbers say */
const knobs = () => {
  if (!N) return; const t = N.c.currentTime;
  N.delay.delayTime.setTargetAtTime(clamp(T.gap / Math.max(0.1, T.speed), 0.01, 3.9), t, 0.05); // (the tape slower, the gap takes longer to cross)
  N.fbG.gain.setTargetAtTime(T.fb, t, 0.02); N.wet.gain.value = T.fb > 0 ? 0.8 : 0;
  N.sat.curve = curve(T.wear * 1.6); N.hiss.gain.setTargetAtTime(T.wear * T.wear * 0.05, t, 0.05);
  N.wowG.gain.setTargetAtTime(T.wear * 45, t, 0.05); N.flutG.gain.setTargetAtTime(T.wear * 14, t, 0.05); // (cents: the slow drift and the quick shake)
};
/** @param {Float32Array} d @param {boolean} back */
const bufOf = (d, back) => { const c = /** @type {AudioContext} */ (ctx()), b = c.createBuffer(1, d.length, RATE), ch = b.getChannelData(0);
  if (back) for (let i = 0; i < d.length; ++i) ch[i] = d[d.length - 1 - i]; else ch.set(d); return b; };
/** a strip's source started where its head is @param {Strip} s */
const startSound = s => {
  const n = machine(); if (!n || !s.on || (s === T.strips[1] && !s.loop)) return;
  if (!s.buf) { s.buf = bufOf(s.data, false); s.rbuf = bufOf(s.data, true); }
  const L = s.data.length, [a, b] = span(s), p = pos(s), src = n.c.createBufferSource();
  src.buffer = T.rev ? s.rbuf : s.buf; src.loop = true;
  src.loopStart = (T.rev ? L - b : a) / RATE; src.loopEnd = (T.rev ? L - a : b) / RATE;
  src.playbackRate.value = T.speed; n.wowG.connect(src.detune); n.flutG.connect(src.detune);
  src.connect(n.input); src.start(0, clamp((T.rev ? L - p : p) / RATE, src.loopStart, src.loopEnd - 0.0005)); s.src = src;
};
/** @param {Strip} s */
const stopSound = s => { if (!s.src) return; try { s.src.stop(); } catch (e) { /* already */ } s.src.disconnect(); s.src = null; };
/** the sound started again from where the heads are (after a change of the way, the loop or the tape) */
const again = () => { anchor(); for (const s of T.strips) { stopSound(s); if (T.playing) startSound(s); } };
/** a strip's sound made anew from its data (an edit) @param {Strip} s */
const edited = s => { s.peaks = peaksOf(s.data, PEAKS); s.buf = null; s.rbuf = null; };

// ---- the acts
const play = () => { if (T.playing) return; for (const s of T.strips) s.t0 = now(); T.playing = true; try { if (M.start) M.start(); } catch (e) { /* no engine */ } for (const s of T.strips) startSound(s); };
const stop = () => { if (!T.playing) return; anchor(); T.playing = false; for (const s of T.strips) stopSound(s); };
/** the reels set going by hand */
const start = () => { T.stopped = false; U.room.paused = 0; play(); };
/** @param {number} v */
const setSpeed = v => { anchor(); T.speed = Math.round(clamp(v, SPEED_MIN, SPEED_MAX) * 100) / 100; for (const s of T.strips) if (s.src) s.src.playbackRate.setTargetAtTime(T.speed, s.src.context.currentTime, 0.03); knobs(); };
/** @param {boolean} on */
const setRev = on => { if (T.rev === !!on) return; anchor(); T.rev = !!on; again(); };
/** the pieces of a strip: from cut to cut @param {Strip} s @returns {number[][]} */
const pieces = s => { const at = [0, ...s.cuts, s.data.length]; return at.slice(1).map((b, i) => [at[i], b]); };
/** a cut at F (0..1 of the strip); on a cut already there, that cut taken away @param {number} k @param {number} f */
const cut = (k, f) => {
  const s = T.strips[k], at = Math.round(clamp(f, 0, 1) * s.data.length), near = s.cuts.findIndex(c => Math.abs(c - at) < s.data.length * 0.012);
  if (near >= 0) s.cuts.splice(near, 1); else if (at > RATE * 0.04 && at < s.data.length - RATE * 0.04) { s.cuts.push(at); s.cuts.sort((a, b) => a - b); }
};
/** a strip remade from pieces in a new order (the cuts where they now meet: the splices) @param {Strip} s @param {number[][]} ps */
const rejoin = (s, ps) => {
  const len = ps.reduce((n, [a, b]) => n + b - a, 0), d = new Float32Array(len), cuts = []; let o = 0;
  for (const [a, b] of ps) { d.set(s.data.subarray(a, b), o); o += b - a; if (o < len) cuts.push(o); }
  // (each join an angled splice: a few milliseconds faded across, so the cut does not click)
  const x = Math.round(RATE * 0.004); for (const c of cuts) for (let i = -x; i < x; ++i) if (c + i >= 0 && c + i < len) d[c + i] *= 0.6 + 0.4 * Math.abs(i) / x;
  s.data = d; s.cuts = cuts; s.loop = null; s.over = null; s.pos0 = clamp(s.pos0, 0, len - 1); edited(s);
};
/** a piece taken off the tape (the pieces either side close up) @param {number} k @param {number} i */
const takeOut = (k, i) => { const s = T.strips[k], ps = pieces(s); if (ps.length < 2 || !ps[i]) return false; ps.splice(i, 1); rejoin(s, ps); T.n.outs++; again(); return true; };
/** a piece moved to another place among them @param {number} k @param {number} i @param {number} to */
const move = (k, i, to) => { const s = T.strips[k], ps = pieces(s); if (!ps[i] || to === i || to < 0 || to >= ps.length) return false; const [p] = ps.splice(i, 1); ps.splice(to, 0, p); rejoin(s, ps); T.n.moves++; again(); return true; };
/** a strip goes round between F0 and F1 (0..1 of it); the whole of it, 0 to 1 @param {number} k @param {number} f0 @param {number} f1 */
const loop = (k, f0, f1) => {
  const s = T.strips[k], L = s.data.length, a = Math.round(clamp(Math.min(f0, f1), 0, 1) * L), b = Math.round(clamp(Math.max(f0, f1), 0, 1) * L);
  if (b - a < RATE * 0.06) return false;
  anchor(); s.loop = a <= 0 && b >= L ? null : [a, b]; s.pos0 = T.rev ? b - 1 : a; s.t0 = now();
  if (k === 1) { s.on = true; T.n.loopsB++; T.bAt = now(); } else T.n.loopsA++;
  stopSound(s); if (T.playing) startSound(s); return true;
};
/** SOUND ON SOUND: one pass of the tape as it plays now (its speed, its way) recorded over what is there, from its loop's start */
const record = () => {
  const s = T.strips[0], [a, b] = span(s), L = b - a, pass = new Float32Array(L);
  const d = s.data = s.data.slice(); // (the phrase as it came is kept, for NEW TAPE)
  for (let i = 0; i < L; ++i) { const p = ((i * T.speed) % L + L) % L, j = Math.floor(p), f = p - j, i0 = T.rev ? L - 1 - j : j, i1 = T.rev ? Math.max(0, L - 2 - j) : Math.min(L - 1, j + 1);
    pass[i] = d[a + i0] + (d[a + i1] - d[a + i0]) * f; }
  for (let i = 0; i < L; ++i) d[a + i] = d[a + i] * 0.8 + pass[i] * 0.6;
  let m = 0; for (let i = a; i < b; ++i) m = Math.max(m, Math.abs(d[i])); if (m > 0.95) for (let i = a; i < b; ++i) d[i] *= 0.95 / m;
  s.over = new Float32Array(PEAKS).fill(0); { const pk = peaksOf(pass, Math.max(1, Math.round(PEAKS * L / d.length))), o = Math.round(PEAKS * a / d.length); pk.forEach((v, i) => { if (s.over && o + i < PEAKS) s.over[o + i] = v * 0.6; }); }
  s.layers++; edited(s);
  if (Math.abs(T.speed - 1) > 0.04 || T.rev) T.n.sos++;
  again();
};
/** the tape as it came: the phrase whole, no cuts, no loop, nothing recorded over it */
const fresh = () => { anchor(); for (const [k, s] of T.strips.entries()) { stopSound(s); Object.assign(s, strip(original), { on: k === 0 }); } again(); };

// ---- what the screen and the lesson read
/** seconds of a strip's loop (or the whole of it), as the tape plays it: at its speed @param {number} k */
const loopSecs = k => { const [a, b] = span(T.strips[k]); return (b - a) / RATE / Math.max(0.01, T.speed); };
/** the two loops' drift: when they start together again (seconds), and where each is in its round (0..1) */
const drift = () => {
  const la = loopSecs(0), lb = loopSecs(1);
  let meet = 0; for (let k = 1; k < 400; ++k) { const t = k * la, r = t % lb; if (r < 0.03 || lb - r < 0.03) { meet = t; break; } }
  return { la, lb, meet, since: T.bAt >= 0 ? now() - T.bAt : 0 };
};
A.tape = {
  RATE, SPEED_MIN, SPEED_MAX, FB_MAX, GAP_MIN, GAP_MAX,
  /** a strip as the screen draws it @param {number} k */
  strip: k => { const s = T.strips[k]; return { on: s.on, len: s.data.length, secs: s.data.length / RATE, cuts: s.cuts.slice(), loop: s.loop ? s.loop.slice() : null, pos: pos(s), peaks: s.peaks, over: s.over, layers: s.layers, pieces: pieces(s) }; },
  state: () => ({ speed: T.speed, rev: T.rev, fb: T.fb, gap: T.gap, wear: T.wear, playing: T.playing, tool: T.tool, made: T.made }),
  drift, loopSecs,
  /** a clock of the test's own (null: the audio's) @param {(() => number) | null} f */
  useClock: f => { anchor(); T.clock = f; for (const s of T.strips) s.t0 = now(); },
  stop: () => { T.stopped = true; stop(); },
  /** the tape as a test or a port makes it: the phrase, now (the library may have come since) */
  make: async () => { original = await phrase(); T.strips = [strip(original), Object.assign(strip(original), { on: false })]; T.made = true; },
};
/** @param {CommandArgs} a */
const kOf = a => a.strip === 1 ? 1 : 0;
const isOpen = () => !!(A.room && A.room() && /** @type {any} */ (A.room()).surface === 'tape');
const notOpen = () => 'Open the TAPE studio first';
C.defs('studios', [ // (the TAPE studio's: its own tape, beside the song; no undo step, as the DJ decks)
  { id: 'tape.play', args: {}, label: () => T.playing ? 'STOP' : 'PLAY', icon: () => T.playing ? 'stop' : 'play', on: () => T.playing, tip: 'Run the tape round, or stop the reels',
    when: isOpen, whyNot: notOpen, gen: () => ({}), run: () => {
      if (!T.playing) return start();
      if (A.roomStop()) return;
      U.room.paused = 1;
      A.tape.stop();
    } },
  { id: 'tape.speed', args: { value: 'num' }, label: 'SPEED', noIcon: 'a bar', tip: 'How fast the tape runs: half is an octave down, double an octave up',
    when: isOpen, whyNot: notOpen, gen: (c, r) => ({ value: 0.25 + r() * 2 }), run: (c, a) => { setSpeed(+a.value); } },
  { id: 'tape.reverse', args: { on: 'bool?' }, label: 'REVERSE', icon: 'clipReverse', on: () => T.rev, tip: 'Run the tape the other way, every sound from its tail to its start',
    when: isOpen, whyNot: notOpen, gen: () => ({}), run: (c, a) => { setRev(a.on == null ? !T.rev : !!a.on); } },
  { id: 'tape.reel', args: { dir: 'int' }, label: 'TURN THE REEL', noIcon: 'a drag', tip: 'Turn a reel by hand: the other way round plays the tape backwards',
    when: (c, a) => isOpen() && (a.dir === 1 || a.dir === -1), whyNot: notOpen, gen: (c, r) => ({ dir: r() < 0.5 ? -1 : 1 }), run: (c, a) => { T.n.reels++; setRev(a.dir < 0); start(); } },
  { id: 'tape.cut', args: { strip: 'int?', at: 'num' }, label: 'CUT', icon: 'noteCut', tip: 'Put a blade through the tape here, or take a cut away',
    when: isOpen, whyNot: notOpen, gen: (c, r) => ({ at: 0.1 + r() * 0.8 }), run: (c, a) => { cut(kOf(a), +a.at); } },
  { id: 'tape.out', args: { strip: 'int?', i: 'int' }, label: 'TAKE OUT', icon: 'noteCut', tip: 'Lift this piece off the tape. The pieces either side join up',
    when: (c, a) => isOpen() && pieces(T.strips[kOf(a)]).length > 1, whyNot: () => 'Cut the tape first, twice', gen: (c, r) => ({ i: Math.floor(r() * pieces(T.strips[0]).length) }),
    run: (c, a) => { takeOut(kOf(a), a.i | 0); } },
  { id: 'tape.move', args: { strip: 'int?', i: 'int', to: 'int' }, label: 'SPLICE', icon: 'hand', tip: 'Splice this piece in at another place along the tape',
    when: (c, a) => isOpen() && pieces(T.strips[kOf(a)]).length > 1, whyNot: () => 'Cut the tape into pieces first', gen: (c, r) => { const n = pieces(T.strips[0]).length; return n > 1 ? { i: 0, to: n - 1 } : null; },
    run: (c, a) => { move(kOf(a), a.i | 0, a.to | 0); } },
  { id: 'tape.loop', args: { strip: 'int?', from: 'num', to: 'num' }, label: 'LOOP', icon: 'loop', tip: 'Join the ends of this stretch of tape so it goes round',
    when: isOpen, whyNot: notOpen, gen: (c, r) => ({ from: r() * 0.5, to: 0.5 + r() * 0.5 }), run: (c, a) => { loop(kOf(a), +a.from, +a.to); } },
  { id: 'tape.gap', args: { value: 'num' }, label: 'THE GAP', noIcon: 'a drag', tip: 'Seconds of tape between the record head and the playback head: the echo\'s delay',
    when: isOpen, whyNot: notOpen, gen: (c, r) => ({ value: GAP_MIN + r() * 0.8 }), run: (c, a) => { T.gap = Math.round(clamp(+a.value, GAP_MIN, GAP_MAX) * 1000) / 1000; T.n.gaps++; knobs(); } },
  { id: 'tape.feedback', args: { value: 'num' }, label: 'FEEDBACK', noIcon: 'a bar', tip: 'How much of the playback goes back to the record head, round and round',
    when: isOpen, whyNot: notOpen, gen: (c, r) => ({ value: r() }), run: (c, a) => { T.fb = Math.round(clamp(+a.value, 0, FB_MAX) * 100) / 100; knobs(); } },
  { id: 'tape.wear', args: { value: 'num' }, label: 'WEAR', noIcon: 'a bar', tip: 'Old tape on a tired machine: saturation, wow and flutter, and hiss',
    when: isOpen, whyNot: notOpen, gen: (c, r) => ({ value: r() }), run: (c, a) => { T.wear = Math.round(clamp(+a.value, 0, 1) * 100) / 100; knobs(); } },
  { id: 'tape.record', args: {}, label: 'RECORD', icon: 'rec', tip: 'One pass of the tape as it plays now, recorded over what is there',
    when: isOpen, whyNot: notOpen, gen: () => ({}), run: () => { record(); } },
  { id: 'tape.tool', args: { tool: 'str' }, label: (c, a) => String(a.tool || 'cut').toUpperCase(), noIcon: 'its name', on: (c, a) => T.tool === a.tool,
    tip: (c, a) => a.tool === 'move' ? 'A drag on the tape moves a piece' : a.tool === 'loop' ? 'A drag along the tape makes a loop of it' : 'A click on the tape cuts it',
    when: (c, a) => isOpen() && ['cut', 'move', 'loop'].includes(a.tool), whyNot: () => 'CUT, MOVE or LOOP', gen: (c, r) => ({ tool: ['cut', 'move', 'loop'][Math.floor(r() * 3)] }), run: (c, a) => { T.tool = String(a.tool); } },
  { id: 'tape.fresh', args: {}, label: 'NEW TAPE', icon: 'newdoc', tip: 'The phrase back as it was recorded: no cuts, no loops, nothing over it',
    when: isOpen, whyNot: notOpen, gen: () => ({}), run: () => { fresh(); } },
]);

// ======================================================================= the lesson: the room surface "tape"
// A step says how the tape stands as it starts (`set`: fresh, speed, reverse, feedback, gap, wear, tool, cuts (at
// least so many), loop ("none", or "short": one if there is none), second (the lower strip shown, or not)), the
// controls it lights (`controls`), and what done is (`check: {tape: [...]}`), each counted from where the step began:
//   ["speed", lo, hi]   the speed between LO and HI, held a moment     ["reverse"]       running backwards, held a moment
//   ["out", n]          N pieces taken out                             ["moved", n]      N pieces spliced elsewhere
//   ["loop", lo, hi]    strip A going round a loop LO to HI seconds    ["drift", secs]   a second loop, of another length, heard SECS
//   ["gap"]             the record head moved                         ["feedback", v]   FEEDBACK at V or over, held a moment
//   ["wear"]            a little WEAR, held, then a lot                ["sos", n]        N passes recorded at another speed or way
const rstep = () => /** @type {any} */ (A.roomStep && A.roomStep());
const HOLD = 1.2; // (seconds a setting is held before it counts: long enough to hear it)
/** @param {string} key @param {boolean} so */
const held = (key, so) => { if (!so) { delete T.held[key]; return false; } if (T.held[key] == null) T.held[key] = now(); return now() - T.held[key] >= HOLD; };
/** @param {keyof typeof T.n} k */
const since = k => T.n[k] - T.base[k];
/** @param {any[]} c @returns {boolean} */
const cond = c => {
  const a = T.strips[0], b = T.strips[1];
  switch (c[0]) {
    case 'speed': return held('speed', T.speed >= +c[1] && T.speed <= +c[2]);
    case 'reverse': return held('reverse', T.rev && T.playing);
    case 'out': return since('outs') >= +c[1];
    case 'moved': return since('moves') >= +c[1];
    case 'loop': { const s = a.loop ? (a.loop[1] - a.loop[0]) / RATE : 0; return since('loopsA') > 0 && s >= +c[1] && s <= +c[2]; }
    case 'drift': { if (!b.on || !b.loop || since('loopsB') < 1) return false; const la = loopSecs(0), lb = loopSecs(1); return Math.abs(la - lb) / la > 0.06 && T.playing && drift().since >= +c[1]; }
    case 'gap': return since('gaps') > 0 && Math.abs(T.gap - T.gap0) >= 0.05;
    case 'feedback': return held('feedback', T.fb >= +c[1]);
    case 'wear': if (held('little', T.wear >= 0.15 && T.wear <= 0.45)) T.little = true; return T.little && held('lot', T.wear >= 0.8);
    case 'sos': return since('sos') >= +c[1];
  }
  return false;
};
/** what to do next, in words, for the first thing not yet so @param {any[]} c */
const hintOf = c => {
  const a = T.strips[0];
  switch (c[0]) {
    case 'speed': return T.speed >= +c[1] && T.speed <= +c[2] ? 'HOLD IT THERE AND LISTEN' : T.speed > +c[2] ? 'SLOWER: SPEED DOWN' : 'FASTER: SPEED UP';
    case 'reverse': return T.rev ? 'LISTEN: IT RUNS BACKWARDS' : 'PRESS REVERSE, OR DRAG A REEL THE OTHER WAY';
    case 'out': return a.cuts.length < 2 ? 'CLICK THE TAPE TO CUT IT: ' + a.cuts.length + ' OF 2 CUTS' : 'DRAG A PIECE BETWEEN THE CUTS OFF THE TAPE';
    case 'moved': return a.cuts.length < 1 ? 'CUT THE TAPE FIRST' : 'DRAG A PIECE ALONG THE TAPE TO A NEW PLACE';
    case 'loop': { const s = a.loop ? (a.loop[1] - a.loop[0]) / RATE : 0; return !a.loop ? 'DRAG ALONG THE TAPE TO PICK A SHORT PIECE' : s > +c[2] ? 'SHORTER: UNDER ' + c[2] + ' SECOND' + (+c[2] === 1 ? '' : 'S') : s < +c[1] ? 'A LITTLE LONGER' : 'LISTEN TO IT GO ROUND'; }
    case 'drift': { const b = T.strips[1]; if (!b.loop || since('loopsB') < 1) return 'DRAG ALONG THE LOWER TAPE FOR A SECOND LOOP';
      const la = loopSecs(0), lb = loopSecs(1); return Math.abs(la - lb) / la <= 0.06 ? 'THE SAME LENGTH: MAKE IT LONGER OR SHORTER' : 'LISTEN: ' + Math.floor(drift().since) + ' OF ' + c[1] + ' SECONDS'; }
    case 'gap': return 'DRAG THE REC HEAD ALONG THE TAPE';
    case 'feedback': return T.fb >= +c[1] ? 'HOLD IT THERE: LISTEN TO IT SWELL' : 'FEEDBACK UP, PAST ' + Math.round(+c[1] * 100) + '%';
    case 'wear': return !T.little ? (T.wear > 0.45 ? 'LESS: A LITTLE WEAR FIRST' : 'A LITTLE WEAR: A QUARTER OF THE WAY') : 'NOW A LOT: WEAR NEARLY ALL THE WAY';
    case 'sos': return Math.abs(T.speed - 1) <= 0.04 && !T.rev ? 'CHANGE THE SPEED OR THE WAY FIRST, THEN RECORD' : 'NOW PRESS RECORD';
  }
  return '';
};
/** one setting of a step's start @param {any} o */
const setOut0 = o => {
  if (!o) return;
  if (o.fresh) fresh();
  if (o.speed != null) setSpeed(+o.speed);
  if (o.reverse != null) setRev(!!o.reverse);
  if (o.feedback != null) T.fb = clamp(+o.feedback, 0, FB_MAX);
  if (o.gap != null) T.gap = clamp(+o.gap, GAP_MIN, GAP_MAX);
  if (o.wear != null) T.wear = clamp(+o.wear, 0, 1);
  if (o.tool != null) T.tool = String(o.tool);
  const a = T.strips[0], b = T.strips[1];
  if (o.cuts != null) { while (a.cuts.length < +o.cuts) { const ps = pieces(a), big = ps.reduce((x, y) => y[1] - y[0] > x[1] - x[0] ? y : x); a.cuts.push(Math.round((big[0] + big[1]) / 2)); a.cuts.sort((x, y) => x - y); } }
  if (o.loop === 'none' && a.loop) { anchor(); a.loop = null; }
  if (o.loop === 'short' && !a.loop) { anchor(); a.loop = [0, Math.round(RATE * 0.75)]; a.pos0 = 0; }
  if (o.second === true) { anchor(); stopSound(b); Object.assign(b, strip(original)); b.on = true; b.loop = null; }
  if (o.second === false) { stopSound(b); b.on = false; b.loop = null; }
  knobs(); again();
};
const setOut = () => { const st = rstep(); T.pending = false; setOut0(st && st.set); rebase(); };
const rebase = () => { T.base = Object.assign({}, T.n); T.gap0 = T.gap; T.held = {}; T.little = false; if (T.strips[1].loop) T.bAt = now(); };
/** the room as the screen draws it: the step's controls, and what to do next */
A.roomTape = () => {
  if (T.pending) setOut();
  if (U.room.paused && T.playing) stop();
  if (T.playing && ctx() && T.strips.some(s => s.on && !s.src && (s === T.strips[0] || s.loop))) for (const s of T.strips) if (!s.src) startSound(s); // (the sound came on after the tape began: it joins it)
  const st = rstep(), conds = /** @type {any[][]} */ ((st && st.check && st.check.tape) || []), first = conds.find(c => !cond(c));
  return { controls: /** @type {string[]} */ ((st && st.controls) || []), ok: !first, hint: !conds.length ? '' : first ? hintOf(first) : '✓ THAT IS IT' };
};

// ---- SHOW ME: the step done once, slowly, by the room
const wait = (/** @type {number} */ ms) => A.roomWait(ms);
const say = (/** @type {string} */ t) => { U.room.said = t; };
const glide = async (/** @type {(v: number) => void} */ set, /** @type {number} */ from, /** @type {number} */ to, n = 16, ms = 90) => { for (let i = 1; i <= n; ++i) { set(from + (to - from) * i / n); await wait(ms); } };
const shows = /** @type {Record<string, () => Promise<void>>} */ ({
  hear: async () => { say('The phrase goes round on its loop of tape. Watch it pass the playback head.'); await wait(4000); },
  half: async () => { say('SPEED down to half. Listen: an octave lower, twice as long.'); await glide(setSpeed, T.speed, 0.5); await wait(3500); },
  double: async () => { say('SPEED up to double. An octave higher, over in half the time.'); await glide(setSpeed, T.speed, 2); await wait(3000); },
  reverse: async () => { say('The reel turned the other way: the tape plays backwards.'); setRev(true); await wait(4000); },
  cut: async () => { say('Two cuts with the blade, then the piece between them lifted out.'); cut(0, 0.25); await wait(700); cut(0, 0.5); await wait(900); takeOut(0, 1); await wait(3000); },
  splice: async () => { say('The first piece spliced in at the end.'); const n = pieces(T.strips[0]).length; move(0, 0, n - 1); await wait(3500); },
  loop: async () => { say('A short stretch picked out, its ends joined: a loop.'); loop(0, 0.5, 0.875); await wait(4000); },
  drift: async () => { say('A second loop, a little longer, beside the first. Listen to them slide apart.'); loop(1, 0, 0.42); await wait(6000); },
  echo: async () => { say('The REC head moved away from PLAY: a longer delay. Then FEEDBACK up.'); await glide(v => { T.gap = v; knobs(); }, T.gap, 0.5, 10); await glide(v => { T.fb = v; knobs(); }, T.fb, 0.9, 14, 140); await wait(3000); },
  wear: async () => { say('A little WEAR first: warmer, a slight waver.'); await glide(v => { T.wear = v; knobs(); }, T.wear, 0.3, 10); await wait(2500); say('Then a lot: the pitch swims and the hiss comes up.'); await glide(v => { T.wear = v; knobs(); }, T.wear, 0.95, 10); await wait(3000); },
  sos: async () => { say('SPEED to half, then RECORD: an octave down laid under the phrase.'); await glide(setSpeed, T.speed, 0.5, 10); record(); await wait(1200); await glide(setSpeed, T.speed, 1, 10); await wait(3000); },
  piece: async () => { say('Cut, loop, a slower speed, an echo and some wear: a piece of tape music.'); cut(0, 0.5); loop(0, 0, 0.5); await glide(setSpeed, T.speed, 0.75, 8); T.fb = 0.6; T.wear = 0.35; knobs(); await wait(5000); },
});

A.roomKinds.tape = {
  async open() {
    if (A.playing()) C.exec('transport.stop');
    if (!T.made) await A.tape.make();
    stop(); fresh(); Object.assign(T, { speed: 1, rev: false, fb: 0, gap: 0.3, wear: 0, tool: '', stopped: false });
    T.pending = true; U.room.track = 0;
  },
  step() { T.pending = true; setOut(); },
  begin() { rebase(); },
  keep() {
    anchor();
    const back = A.roomKeep(T), at = now();
    return () => {
      T.strips.forEach(stopSound);
      back();
      // (the tape lay still meanwhile: its heads and what is being held go on from there)
      const gone = now() - at;
      for (const s of T.strips) Object.assign(s, { src: null, t0: now() });
      for (const k of Object.keys(T.held)) T.held[k] += gone;
      if (T.bAt >= 0) T.bAt += gone;
      knobs();
      if (T.playing) T.strips.forEach(startSound);
    };
  },
  stop() { A.tape.stop(); },
  close() { stop(); },
  loop() { if (!T.stopped && !T.playing) play(); },
  playing() { return T.playing; },
  met(c) { return c.tape ? !T.pending && /** @type {any[][]} */ (c.tape).every(cond) : undefined; },
  score(c) {
    const l = /** @type {any[][]} */ (c.tape); if (!l) return undefined;
    if (l.length > 1) return A.roomCount(l.filter(cond).length, l.length, 'DONE');
    const q = l[0];
    if (q[0] === 'speed') { const t = (/** @type {number} */ v) => Math.log(v / SPEED_MIN) / Math.log(SPEED_MAX / SPEED_MIN); return A.roomMeter('SPEED ' + T.speed.toFixed(2) + ' · WANT ' + ((+q[1] + +q[2]) / 2).toFixed(1), t(T.speed), t(+q[1]), t(+q[2]), cond(q)); }
    if (q[0] === 'feedback') return A.roomMeter('FEEDBACK ' + Math.round(T.fb * 100) + '% · OVER ' + Math.round(+q[1] * 100) + '%', T.fb / FB_MAX, +q[1] / FB_MAX, 1, cond(q));
    if (q[0] === 'wear') return A.roomCount((T.little ? 1 : 0) + (cond(q) ? 1 : 0), 2, 'DONE');
    if (q[0] === 'drift') { const b = T.strips[1]; return A.roomCount(b.loop && since('loopsB') > 0 ? Math.floor(drift().since) : 0, +q[1], 'SECONDS DRIFTING'); }
    return null; // (so or not: the line under the tape says what next)
  },
  async act(x) {
    if (x.do !== 'tapeshow') return false;
    if (!T.playing) play();
    const f = shows[String(x.what)]; if (f) await f();
    return true;
  },
};
})();
