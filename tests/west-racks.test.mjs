// THE WEST 200 RACKS and the WEST 200 studio: the cabinet (ui/spl/libraries/modular/west200-cabinet.spl, twenty
// panels by one word) patched as a voice that plays itself (ui/spl/racks/west-cabinet.spl), four classic patches on it
// (-bell, -bongos, -drift, -vocoder), the suitcase instrument whole (west-suitcase.spl), and the studio that teaches
// the cabinet (ui/spl/studios/west-200.spl). Each rack is run from an empty machine as its file says, compiled into a
// voice design that runs LIVE and heard through the browser's engine (ui/s88engine.wasm) holding a note. A LIVE voice
// is made as loud as its print, so a level is compared only within one sound.
//   run with node from the repository's root, this file its argument
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const H = require('./headless.js').boot();
await H.ready;
const { S88App: A, S88C: C, S88Micro: MC } = window, M = H.M;
const root = new URL('../', import.meta.url), SR = 48000;
const S88Engine = require(new URL('ui/s88engine.js', root).pathname);
const wasm = readFileSync(new URL('ui/s88engine.wasm', root));
let passed = 0;
const ok = (cond, what) => { if (process.env.SAY) console.log(what); assert(cond, what); ++passed; };

// the engine holding NOTE on track 1 for SECS (let go at OFF seconds), the left channel
const hear = async (song, { note = 45, secs = 1, off = -1 } = {}) => {
  const m = await S88Engine({ wasmBinary: wasm, print() {}, printErr() {} });
  m._s88_init(SR, 128);
  const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
  call('setSong', JSON.stringify(song, (k, v) => (k === 'juice' ? 0 : v))); // (the modules by themselves; tests/juice.test.mjs has the rest)
  for (let b = 0; b < 8; ++b) m._s88_process(128);
  call('noteOn', 1, note, 100);
  const blocks = Math.round(secs * SR / 128), offAt = off < 0 ? -1 : Math.round(off * SR / 128), out = new Float32Array(blocks * 128);
  for (let b = 0; b < blocks; ++b) {
    if (b === offAt) call('noteOff', 1, note);
    m._s88_process(128); const p = m._s88_out_left() >> 2; out.set(m.HEAPF32.subarray(p, p + 128), b * 128);
  }
  ok(out.every(Number.isFinite), 'finite');
  return out;
};
const at = s => Math.round(s * SR);
const rms = (x, a, b) => { let s = 0; for (let i = at(a); i < at(b); ++i) s += x[i] * x[i]; return Math.sqrt(s / (at(b) - at(a))); };
// the pitch between A and B seconds: rising zero crossings a second, each placed between its samples
const ups = (x, a, b) => {
  let first = -1, last = -1, n = 0;
  for (let i = at(a) + 1; i < at(b); ++i) if (x[i - 1] <= 0 && x[i] > 0) { const t = i - 1 + x[i - 1] / (x[i - 1] - x[i]); if (first < 0) first = t; else ++n; last = t; }
  return n > 0 ? n * SR / (last - first) : 0;
};
// the size of the part of x at HZ (a Goertzel over a Hann window) between A and B seconds, the most of it within 1%
const goertzel = (x, hz, a, b) => {
  const i0 = at(a), n = at(b) - i0, w = 2 * Math.cos(2 * Math.PI * hz / SR); let s1 = 0, s2 = 0;
  for (let i = 0; i < n; ++i) { const s = x[i0 + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)) + w * s1 - s2; s2 = s1; s1 = s; }
  return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - w * s1 * s2)) * 4 / n;
};
const level = (x, hz, a, b) => { let m = 0; for (let k = -10; k <= 10; ++k) m = Math.max(m, goertzel(x, hz * (1 + k * 0.001), a, b)); return m; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
// the loudness from A to B seconds, a WIN window every 10 ms; the lag (in 10 ms, LO to HI) it is most like itself at
const loudness = (x, a, b, win = 0.04) => { const e = []; for (let s = a; s + win <= b; s += 0.01) e.push(rms(x, s, s + win)); return e; };
const repeats = (env, lo, hi) => {
  const mean = env.reduce((p, q) => p + q, 0) / env.length; let best = -Infinity, lag = 0;
  for (let l = lo; l <= hi; ++l) { let c = 0; for (let i = 0; i + l < env.length; ++i) c += (env[i] - mean) * (env[i + l] - mean); if (c > best) { best = c; lag = l; } }
  return lag * 0.01;
};
// the zero crossings a second every STEP seconds from A to B, a window of WIN each
const track = (x, a, b, step, win) => { const t = []; for (let s = a; s + win <= b + 1e-9; s += step) t.push(ups(x, s, s + win)); return t; };

// a rack file run from an empty machine: its design, its rack, and the song with its track (2) moved to 1 to be heard
const rack = async file => {
  await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
  const r = await A.splRun(readFileSync(new URL('ui/spl/racks/' + file + '.spl', root), 'utf8')); H.frames(1);
  ok(r.ok, file + '.spl ' + (r.ok ? 'runs' : 'line ' + r.line + ': ' + r.error));
  const d = M.song.micro.at(-1), R = A.rackOf(d.graph, 'VOICE'), t = M.song.tracks[2];
  ok(!d.error && d.wave.code.length <= MC.MAXLIVE && t.patch.ops[0].live === 1, file + ' LIVE: ' + d.wave.code.length + ' instructions, ' + d.cost + ' cycles of ' + MC.CAPACITY + ', ' + d.wave.init.length + ' values');
  ok(window.S88Schema.validate(M.song).length === 0, file + ': the song valid');
  const song = H.clone(M.song); song.tracks[1] = song.tracks[2];
  return { d, R, t, song, say: A.rackSay(d.graph, 'VOICE'), names: R.modules.map(m => m.name) };
};
const inserts = b => b.t.inserts.map(i => i.type).join(' ');

// ---- WEST CABINET: twenty panels, the lead struck five times a second, the bass under it on stages 1 and 3
{
  const b = await rack('west-cabinet');
  ok(b.d.name === 'WEST CABINET' && ['259 COMPLEX 1', '259 COMPLEX 2', '258 DUAL OSC 2', '281 FUNCTIONS 2', '292 GATES 2', '246 SEQUENCER', '296 SPECTRAL', '207 MIXER'].every(n => b.names.includes(n)) && b.names.length - 3 >= 20, 'WEST CABINET: ' + (b.names.length - 3) + ' modules besides KEYS, PANEL and OUT');
  ok(inserts(b) === 'BBD SPRING', 'WEST CABINET: the 277\'s repeats and the 207\'s springs on its track');
  const x = await hear(b.song, { secs: 3.2 });
  const strike = repeats(loudness(x, 0.05, 3.2, 0.01), 12, 30), round = repeats(loudness(x, 0.05, 3.2), 60, 140);
  ok(rms(x, 0.2, 3.2) > 1e-3 && near(strike, 0.2, 0.011), 'WEST CABINET heard, struck every 0.2 s (' + strike.toFixed(2) + ')');
  ok(near(round, 1, 0.02), 'WEST CABINET goes round its five stages every second (' + round.toFixed(2) + ')');
  ok(level(x, 55, 0.2, 3.2) > 5 * level(x, 46, 0.2, 3.2), 'WEST CABINET: the bass an octave under the key (' + level(x, 55, 0.2, 3.2).toFixed(4) + ' at 55 Hz)');
}

// ---- BELL: the partials shifted 37 Hz off the harmonics, struck every 1.2 s
{
  const b = await rack('west-cabinet-bell');
  ok(inserts(b) === 'SPRING', 'BELL: the springs, the repeats taken off');
  const x = await hear(b.song, { secs: 4 });
  const up = level(x, 147, 0.2, 4), key = level(x, 110, 0.2, 4), lag = repeats(loudness(x, 0.05, 4), 100, 140);
  ok(up > 10 * key, 'BELL: the key\'s 110 Hz moved to 147 (' + up.toFixed(4) + ' against ' + key.toFixed(4) + ')');
  ok(near(lag, 1.2, 0.02), 'BELL: struck every 1.2 s (' + lag.toFixed(2) + ')');
}

// ---- BONGOS: the low drum every 0.18 s at its own pitch, the high one every 0.12 s tuned by the 246
{
  const b = await rack('west-cabinet-bongos');
  ok(b.say.includes('281 FUNCTIONS 1 PEAK 1 INTO 246 SEQUENCER PULSE IN') && b.say.includes('246 SEQUENCER ROW A INTO 258 DUAL OSC 1 PITCH A'), 'BONGOS: the 246 tunes the high drum');
  const x = await hear(b.song, { secs: 3 });
  const all = repeats(loudness(x, 0.05, 3, 0.01), 15, 50);
  const low = []; for (let s = 0.05; s + 0.03 <= 3; s += 0.01) low.push(goertzel(x, 275, s, s + 0.03));
  ok(near(all, 0.36, 0.011), 'BONGOS: two against three, the whole every 0.36 s (' + all.toFixed(2) + ')');
  ok(near(repeats(low, 10, 25), 0.18, 0.011), 'BONGOS: the low drum at 275 Hz every 0.18 s (' + repeats(low, 10, 25).toFixed(2) + ')');
  const hi = [0, 0.25, 0.417].map(o => level(x, 440 * 2 ** o, 0.2, 3));
  const between = level(x, 440 * 2 ** 0.125, 0.2, 3);
  ok(hi.every(v => v > 1.8 * between), 'BONGOS: the high drum heard at three of its tunings (' + hi.map(v => v.toFixed(4)).join(' ') + '), not between them (' + between.toFixed(4) + ')');
}

// ---- DRIFT: the pitch swept wide and never twice the same
{
  const b = await rack('west-cabinet-drift');
  const x = await hear(b.song, { secs: 7 });
  const p = track(x, 0.2, 6.6, 0.1, 0.1).filter(v => v > 0);
  ok(Math.max(...p) > 4 * Math.min(...p), 'DRIFT: swept over two octaves (' + Math.min(...p).toFixed(0) + ' to ' + Math.max(...p).toFixed(0) + ' crossings a second)');
  const one = track(x, 0.2, 3.4, 0.1, 0.1), two = track(x, 3.4, 6.6, 0.1, 0.1);
  const apart = one.reduce((s, v, i) => s + (v > 0 && two[i] > 0 ? Math.abs(Math.log2(v / two[i])) : 0), 0) / one.length;
  ok(apart > 0.1, 'DRIFT: the second sweep not the first again (' + apart.toFixed(2) + ' octaves apart on average)');
  ok(rms(x, 0.2, 7) > 1e-3, 'DRIFT heard');
}

// ---- VOCODER: the drone's pitch, the struck voice's rhythm
{
  const b = await rack('west-cabinet-vocoder');
  ok(b.names.includes('296 SPECTRAL 2') && Array.from({ length: 16 }, (_, k) => '296 SPECTRAL ENV ' + (k + 1) + ' INTO 296 SPECTRAL 2 CV ' + (k + 1)).every(c => b.say.includes(c)), 'VOCODER: a second 296, each of its sixteen bands opened by the first\'s follower');
  const x = await hear(b.song, { secs: 4 });
  const lag = repeats(loudness(x, 0.2, 4), 15, 40);
  ok(near(lag, 0.25, 0.02), 'VOCODER: the drone takes the voice\'s strikes, every 0.25 s (' + lag.toFixed(2) + ')');
  ok(level(x, 165, 0.2, 4) > 3 * level(x, 110 * 2 ** (1 / 3), 0.2, 4), 'VOCODER: the drone\'s pitch, not the voice\'s (' + level(x, 165, 0.2, 4).toFixed(4) + ' at 165 Hz, ' + level(x, 110 * 2 ** (1 / 3), 0.2, 4).toFixed(4) + ' at 139)');
}

// ---- WEST SUITCASE: struck by the key, its colour moved under the note by the pulser
{
  const b = await rack('west-suitcase');
  ok(b.d.name === 'WEST SUITCASE' && b.names.length - 3 >= 8 && inserts(b) === 'SPRING', 'WEST SUITCASE: eight panels, the springs on its track');
  ok(b.say.includes('218 TOUCH KEYS PULSE INTO 208 ENVELOPE PULSE IN 1'), 'WEST SUITCASE: the touch fires the envelope');
  const x = await hear(b.song, { note: 57, secs: 2.5, off: 1.2 });
  ok(rms(x, 0.05, 0.3) > 10 * rms(x, 2.2, 2.5), 'WEST SUITCASE: struck, and quiet once let go (' + rms(x, 0.05, 0.3).toFixed(4) + ' to ' + rms(x, 2.2, 2.5).toFixed(4) + ')');
  const zc = track(x, 0.05, 1, 0.0625, 0.0625);
  ok(Math.max(...zc) > 1.5 * Math.min(...zc), 'WEST SUITCASE: the colour moves under the note (' + Math.min(...zc).toFixed(0) + ' to ' + Math.max(...zc).toFixed(0) + ' crossings a second)');
}

// ---- MODULAR offers them all
ok(['west-cabinet', 'west-cabinet-bell', 'west-cabinet-bongos', 'west-cabinet-drift', 'west-cabinet-vocoder', 'west-suitcase'].every(id => A.modularRacks().some(q => q.id === id)), 'MODULAR offers the cabinet, its four patches and the suitcase');

// ---- the WEST 200 studio: silent as it opens, the oscillator heard, the gate shut, then struck, then playing itself
{
  const start = H.clone(M.song);
  await C.exec('room.open', { name: 'west-200' }); H.frames(1);
  const U = window.S88State.U, spec = A.room(), R = () => A.rackOf(A.roomRack(), 'VOICE');
  const jack = (name, dir) => { for (const m of R().modules) if (name.startsWith(m.name + ' ')) { const j = m.jacks.find(x => x.dir === dir && x.name === name.slice(m.name.length + 1)); if (j) return j; } throw Error('no jack ' + name); };
  const doStep = k => { for (const x of spec.lesson[k].show) {
    if (x.do === 'patch') { const a = jack(x.from, 'out'), b = jack(x.to, 'in'); C.exec('design.wire', { from: a.node, out: a.port, to: b.node, in: b.port }); }
    if (x.do === 'unpatch') { const b = jack(x.to, 'in'); C.exec('design.unwire', { to: b.node, in: b.port }); }
    if (x.do === 'knob') { const q = A.roomKnob(x.module, x.knob); C.exec('design.param', { id: q.node, name: q.param, value: x.value }); } } A.roomTick(); };
  const now = () => { H.frames(1); const s = H.clone(M.song); s.tracks[1] = s.tracks[2]; return s; };
  ok(rms(await hear(now(), { secs: 1.5 }), 0.1, 1.5) < 0.001, 'WEST 200 studio: silent as it opens');
  doStep(0);
  ok(rms(await hear(now(), { secs: 1.5 }), 0.1, 1.5) > 0.01, 'WEST 200 studio: the complex oscillator heard at the mixer (step 1)');
  for (let k = 1; k < 4; ++k) doStep(k);
  ok(U.room.step === 4 && rms(await hear(now(), { secs: 1.5 }), 0.1, 1.5) < 0.001, 'WEST 200 studio: silent with the gate shut (step 4)');
  doStep(4); doStep(5);
  const x6 = await hear(now(), { secs: 2.2 });
  ok(U.room.step === 6 && rms(x6, 0.2, 2.2) > 0.004 && near(repeats(loudness(x6, 0.05, 2.2, 0.01), 12, 30), 0.2, 0.011), 'WEST 200 studio: struck five times a second once the function cycles (step 6)');
  for (let k = 6; k < spec.lesson.length - 1; ++k) doStep(k);
  const d = M.song.micro[U.room.prog], xe = await hear(now(), { secs: 3 });
  ok(U.room.step === spec.lesson.length - 1 && !d.error && d.wave.code.length <= MC.MAXLIVE, 'WEST 200 studio: every step done, the patch LIVE in ' + d.wave.code.length + ' instructions');
  ok(rms(xe, 0.2, 3) > 0.01 && level(xe, 55, 0.2, 3) > 5 * level(xe, 46, 0.2, 3), 'WEST 200 studio: heard at the end, the bass under it');
  C.exec('room.leave'); A.roomDropTakes('west-200'); A.setSong(JSON.stringify(start));
}

console.log('west racks: ' + passed + ' checks passed');
process.exit(0);
