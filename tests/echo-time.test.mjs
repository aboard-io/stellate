// AN ECHO KEEPS THE SONG'S TIME (src/stellate88/Tempo.h TempoStand, Process.cpp writtenTempo), in the engine as built. A steady
// tone is held through every effect that is timed by the beat, in Greensleeves, whose player breathes at each phrase's end; its
// pitch and its place say where the echo is read. Then with a tempo that is really written, moved by hand, or measured from an
// outside clock; with Stop in the middle of a breath; and with effects added as it plays.
//   node tests/echo-time.test.mjs      (the engine: S88_ENGINE_DIR, or ui)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url), at = f => new URL('../' + f, import.meta.url), RATE = 48000, BLOCK = 128;
const H = require('./headless.js').boot(); await H.ready;
const { S88: M, S88App: A, S88C: C, S88Spl: Spl, S88Doc: Doc } = globalThis.window;
await C.exec('song.init', {}, { confirmed: true }); H.frames(1); Doc.begin();
try { assert.ok((await Spl.run(readFileSync(at('ui/spl/scores/greensleeves.spl'), 'utf8'), A.splHost)).ok); } finally { Doc.end(); }
const GREEN = JSON.stringify(M.song), KEY = 84, HZ = 440 * 2 ** ((KEY - 69) / 12), ok = t => console.log('ok   ' + t);
assert.ok(M.song.play.amount > 0, 'its player breathes');

const base = resolve(process.env.S88_ENGINE_DIR || 'ui', 's88engine'), wasmBinary = readFileSync(base + '.wasm');
async function engine() {
  const m = await require(base + '.js')({ wasmBinary, print() {}, printErr() {} }); m._s88_init(RATE, BLOCK); let n = 0;
  const text = s => { const k = m.lengthBytesUTF8(s) + 1, p = m._malloc(k); m.stringToUTF8(s, p, k); return p; };
  return { m, call(name, ...args) { const a = text(name), b = text(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); },
    run(secs, out = [], each) { for (let i = 0; i < secs * RATE; i += BLOCK) { each?.(); m._s88_process(BLOCK); const l = m._s88_out_left() >> 2; for (let k = 0; k < BLOCK; ++k) out.push(m.HEAPF32[l + k]); if (n++ % 16 === 0) m._s88_status(0); } return out; } };
}
const tone = { ops: [{ type: 'OSC', wave: 0, level: 100, env: { a: 0, d: 0, s: 100, r: 10 } }], filter: 0, algo: 11, slop: 0, width: 0 };
// Delaylab's first colour and its time-change switch.
const colours = ['Plain', 'Filter', 'Tape', 'Bucket', 'Bounce', 'Shuffle', 'Diffuser'];
function effect(name, more = {}) {
  if (name !== 'Glide' && !colours.includes(name)) return M.insert({ type: name, ...more });
  const x = M.insert({ type: 'DELAYLAB', mix: 100 });
  x.p[0] = 100 * 4 / 6; // one beat
  // Isolate the tap for pitch tests. Shuffle modulates the feedback in
  // time with the player, so its tail is deliberately different.
  if (name === 'Shuffle') x.p[1] = 0;
  x.p[3] = 0;
  if (name === 'Glide') x.p[4] = 100;
  else x.p[5] = colours.indexOf(name) * 100 / 6;
  return { ...x, ...more };
}
/** Greensleeves, its lute unheard, and a track that holds the tone */
function song(inserts, { breathes = true, tempo, lute = [], bus, sends = [] } = {}) {
  const s = JSON.parse(GREEN); s.buses = bus ? [{ name: 'Delay', level: 80, inserts: [bus] }] : []; s.mix = { limiter: 0, monoBass: 0 }; s.tracks[0].level = 0; s.tracks[0].inserts = lute; s.tracks[0].sends = [];
  if (!breathes) delete s.play; if (tempo) s.tempo = tempo;
  s.tracks.push({ name: 'TONE', mode: 0, level: 60, patch: tone, sends, patterns: [{ len: 16, notes: [] }], inserts }); for (const c of s.scenes) c.pats[1] = 0;
  return s;
}
async function start(s, warm = 3.5) {
  const e = await engine(); e.call('setSong', JSON.stringify(s)); e.run(0.3); e.call('transport', { mode: 'SONG', rec: false, metro: false });
  e.call('noteOn', 1, KEY, 100); e.call('locate', { bar: 0 }); e.run(warm); e.call('play'); return e;
}
/** the tone's cents from itself, every 5 ms */
function cents(x) {
  const out = [], hop = 240, n = 1200; let was = null;
  for (let a = 0; a + n <= x.length; a += hop) {
    let re = 0, im = 0; for (let i = 0; i < n; ++i) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), p = 2 * Math.PI * HZ * (a + i) / RATE; re += x[a + i] * w * Math.cos(p); im -= x[a + i] * w * Math.sin(p); }
    const p = Math.atan2(im, re); if (was != null) { let d = p - was; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); out.push(1200 * Math.log2(1 + d / (2 * Math.PI) / (hop / RATE) / HZ)); } was = p;
  }
  return out;
}
const most = l => l.reduce((a, x) => Math.max(a, Math.abs(x)), 0), apart = (a, b) => { let d = 0; for (let i = 0; i < a.length; ++i) d = Math.max(d, Math.abs(a[i] - b[i])); return d; };
/** the seconds in which the tone is more than 10 cents out */
const bent = l => l.filter(x => Math.abs(x) > 10).length * 0.005;

// ---- a player breathes; an echo does not
for (const name of [...colours, 'Glide']) {
  const [steady, breathing] = await Promise.all([false, true].map(async breathes => (await start(song([effect(name)], { breathes }))).run(9)));
  assert.ok(most(steady) > 0.02, name + ' is heard'); const d = apart(steady, breathing); assert.ok(d < 1e-4, name + ' moves with the player: ' + d);
  // Play clears the tap bank. Measure pitch once the first repeats have arrived.
  if (name === 'Plain' || name === 'Bounce')
    assert.ok(most(cents(breathing.slice(2 * RATE))) < 1, name + ' steady pitch');
}
ok('Greensleeves breathes at 60 sixteenths; every echo is where it is in a steady song, to the sample');
{ const send = type => async breathes => (await start(song([], { breathes, sends: [100], bus: effect(type) }))).run(9);
  for (const type of ['Filter', 'Plain', 'Glide']) { const [a, b] = await Promise.all([send(type)(false), send(type)(true)]); assert.ok(most(a) > 0.02); assert.ok(apart(a, b) < 1e-4, type + ' on a bus'); }
  ok('the echoes on a bus too'); }
{ // Stop as the player is at the end of a breath: what rings on does not glide home with the clock
  // a664391b7 keeps live keys across Stop. Test the ringing key itself as well as a fresh strike.
  for (const held of [true, false]) {
    const e = await start(song([effect('Plain')]), 0.2);
    e.run(7.45); e.call('stop');
    if (!held) { e.call('noteOff', 1, KEY); e.run(0.1); e.call('noteOn', 1, KEY, 100); }
    const tail = e.run(3).slice(Math.round(.6 * RATE));
    assert.ok(most(tail) > .01, 'audible after Stop');
    const drift = most(cents(tail));
    assert.ok(drift < 5, 'after Stop ' + drift);
    ok('Stop in the middle of a breath: ' + (held ? 'held key' : 'fresh strike') + ', ' + drift.toFixed(1) + ' cents at most');
  }
}

// ---- a tempo that is written, or turned: the echo goes to the new time, and keeps its pitch
const LANES = { step: [[{ bar: 0, bpm: 120 }, { bar: 2, bpm: 90 }], 1], line: [[{ bar: 0, bpm: 120, to: 'LINE' }, { bar: 4, bpm: 150, to: 'LINE' }], 9], dial: [null, 13] };
for (const name of colours) for (const [how, [tempo, fades]] of Object.entries(LANES)) {
  const e = await start(song([effect(name)], { breathes: false, tempo })), x = e.run(2); if (!tempo) e.call('setValues', [[['bpm'], 90]]); e.run(7, x);
  const s = bent(cents(x.slice(1.5 * RATE))); assert.ok(s <= fades * 0.03, name + ', ' + how + ': bent for ' + s + ' s'); assert.ok(most(x) > 0.02);
}
ok('a step, a ramp and a turn of the dial: the pitch holds but for the moment two heads cross');
{ const e = await start(song([effect('Glide')], { breathes: false, tempo: LANES.step[0] })), x = cents(e.run(6)), y = x.slice(800, 890); assert.ok(most(y) > 100, 'its motor runs down'); ok('Delaylab in Tape mode: its motor runs to the new time'); }
{ // where the echo comes, after each
  const p = effect('Plain').p; p[1] = 0; p[3] = 0; const div = 1;
  const click = { ...tone, ops: [{ ...tone.ops[0], env: { a: 0, d: 2, s: 0, r: 2 } }] };
  for (const [how, tempo, to] of [['breathing', null, 120], ['written', LANES.step[0], 90], ['a ramp', LANES.line[0], 150], ['turned', null, 90]]) {
    const starts = []; for (const mix of [0, 100]) { const s = song([effect('Plain', { p, mix })], { breathes: how === 'breathing', tempo }); s.tracks[1].patch = click;
      const e = await start(s, 0.2); if (how === 'turned') e.call('setValues', [[['bpm'], 90]]); const from = how === 'breathing' ? 7.3 : 8.3; e.run(from); e.call('noteOn', 1, KEY, 127); const x = e.run(1.2), top = most(x); assert.ok(top > 0.01); starts.push(x.findIndex(v => Math.abs(v) > top * 0.1)); }
    const secs = (starts[1] - starts[0]) / RATE, want = 60 / to * div; assert.ok(Math.abs(secs - want) < 0.0015, how + ': ' + secs + ' s, not ' + want); }
  ok('the echo comes when the written tempo says, in a breath and after every change'); }
{ // a clock from outside is never quite still: the echo does not follow its trembling
  const e = await start(song([effect('Bounce')], { breathes: false })); let k = 0, pos = 0; e.call('stop');
  const beat = () => { const bpm = 120 * (1 + 0.0008 * Math.sin(k * 1.7)); e.m._s88_host_clock(1, 1, bpm, pos); pos += BLOCK / RATE * 120 / 15; ++k; };
  e.run(0.1, [], beat); e.call('noteOn', 1, KEY, 100); e.run(3, [], beat); const x = cents(e.run(4, [], beat)); assert.ok(most(x) < 1, 'it trembles ' + most(x)); ok('an outside clock that trembles leaves it still'); }

// ---- an effect added as the song plays leaves the others as they were
{ const first = effect('Plain'), add = async (inserts, more) => { const e = await start(song([first])), x = e.run(3); if (inserts) e.call('setSong', JSON.stringify(song(inserts, more))); return e.run(4, x); };
  const alone = await add(null);
  for (const name of ['Filter', 'Glide', 'Diffuser', 'VERBLAB', 'MODLAB', 'CHOPPER', 'FILTERLAB', 'LIMITLAB']) {
    assert.equal(apart(alone, await add([first], { lute: [effect(name)] })), 0, name + ' on the other track'); assert.equal(apart(alone, await add([first, effect(name, { mix: 0 })])), 0, name + ' after it'); }
  assert.equal(apart(alone, await add([first], { bus: effect('Plain') })), 0, 'a bus');
  ok('an effect added in mid-play, on another track, after it or on a bus: not one sample of the delay differs'); }
process.exit(0);
