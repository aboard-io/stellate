// HANDWRITING (ui/spl/sketches/handwriting.spl) in the engine that plays, on boards written with the song's own commands:
// the chalk is heard where the page draws it, a dotted line keeps to its sixteenths, the squeal is held down, the same
// writing sounds the same twice, nothing written is silence, and a wiped board costs nothing.
//   node tests/handwriting.test.mjs      (the engine: ui/s88engine.wasm as built)
//   WAV=folder node tests/handwriting.test.mjs   keeps each preset as it sounds
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url), RATE = 48000, BPM = 120;
const ok = text => console.log('ok   ' + text);
const db = x => 20 * Math.log10(Math.max(1e-9, x));
const peak = (x, a = 0, b = x.length) => { let v = 0; for (let i = a; i < b; i++) v = Math.max(v, Math.abs(x[i])); return v; };
const rms = (x, a = 0, b = x.length) => { let v = 0; for (let i = a; i < b; i++) v += x[i] * x[i]; return Math.sqrt(v / (b - a)); };

const H = require('./headless').boot();
await H.ready;
const { S88C: C, S88App: A, S88: M } = window, { hand } = A;

await import('../ui/export-core.js');
const base = resolve(process.env.S88_ENGINE_DIR || 'ui', 's88engine'), wasm = readFileSync(base + '.wasm');
const bytes = wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength);
const openAt = rate => globalThis.S88Export.openEngine(require(base + '.js'), { wasm: bytes.slice(0) }, rate);

/** the board alone, as the song has it, for SECS */
function play(eng, song, secs, { stopped = false, rate = RATE, each } = {}) {
  const t = hand.boards(song)[0], only = { ...song, bpm: BPM, swing: 50, master: 100, tracks: [{ ...song.tracks[t], level: 100, sends: [0, 0, 0] }],
    scenes: [{ id: 's1', name: 'A', pats: [0] }], sections: [{ scene: 's1', bars: 64 }], groups: [], fx: [{ type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }],
    mix: { limiter: 0, consoleOn: 0, gain: 0, monoBass: 0, comp: 0, tape: 0, dither: 0 }, machine: { dac: 'CLEAN' }, automation: [], prog: [], midiKnobs: {} };
  eng.call('stop');
  eng.call('setSong', JSON.stringify(only));
  eng.call('transport', { mode: 'SONG', rec: false, metro: false });
  eng.call('locate', { bar: 0 });
  for (let i = 0; i < 400; i++) eng.process(128);
  if (!stopped) eng.call('play');
  const n = Math.ceil(secs * rate / 128) * 128, out = [new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i += 128) {
    each?.(i / rate);
    eng.process(128).forEach((x, k) => out[k].set(x, i));
    if (i % 1280 === 0) eng.status?.();
  }
  return out;
}
function fresh(preset, set = {}) {
  H.reset();
  assert.notEqual(C.exec('hand.use', { preset, fresh: true }), false);
  const t = hand.boards(M.song)[0];
  for (const [key, value] of Object.entries(set)) assert.notEqual(C.exec('hand.set', { t, key, value }), false, key);
  return M.song;
}
const board = () => hand.board(M.song, hand.boards(M.song)[0]);
const eng = await openAt(RATE);

// ---- every preset: loud enough to use, never over, and the same twice
for (const preset of hand.PRESETS) {
  // (an engine that has just been given a song glides its knobs there. Two new ones do it alike, as an export does)
  const song = fresh(preset), a = play(await openAt(RATE), song, 2), b = play(await openAt(RATE), song, 2);
  const loud = db(peak(a[0]));
  assert(loud > -16 && loud < 0, `${preset} peaks at ${loud.toFixed(1)} dB`);
  let far = 0;
  a[0].forEach((v, i) => { far = Math.max(far, Math.abs(v - b[0][i])); });
  assert(far < 1e-4, `${preset} the second time is ${far} away`);
  if (process.env.WAV) wav(preset, a);
  ok(`${preset}: peak ${loud.toFixed(1)} dB, rms ${db(rms(a[0])).toFixed(1)} dB, twice the same within ${db(far).toFixed(0)} dB`);
}

// ---- the chalk is heard where it is drawn: quiet between the dots, a rise at each landing
{
  const song = fresh('dotted', { angle: 80, squeal: 0, ruler: 0 }), [x] = play(eng, song, 4), b = board();
  const { on, hits } = hand.marks(b.prog.tables[0], b.set, b.set.beats), beats = b.set.beats * RATE * 60 / BPM;
  // (when play begins, in samples: the first landing is the first sound)
  const zero = Math.round(x.findIndex(v => Math.abs(v) > 1e-3) - hits[0].at * beats), level = [], rest = [];
  hits.forEach((h, k) => {
    const i = Math.round(zero + h.at * beats);
    level.push(peak(x, i, i + 960));
    if (k) rest.push(peak(x, i - 480, i - 48));
  });
  assert(level.every((v, i) => !i || v > 2.5 * rest[i - 1]), 'a landing that is drawn is not heard');
  const ons = [];
  for (let i = 480, quiet = 1e9; i < beats * .97; i += 48) {
    const now = peak(x, zero + i, zero + i + 48), was = rms(x, zero + i - 480, zero + i);
    if (now > 5 * was && now > .02 && quiet > 20) { ons.push(i / beats * 16); quiet = 0; }
    quiet++;
  }
  const off = ons.map(s => Math.abs(s - Math.round(s)) * 125);
  assert(ons.length >= hits.length - 2, `${ons.length} of ${hits.length} landings found in the sound`);
  assert(Math.max(...off) < 6, `a dot is ${Math.max(...off).toFixed(1)} ms from its sixteenth`);
  ok(`dotted: ${hits.length} landings drawn, ${ons.length} heard, at most ${Math.max(...off).toFixed(1)} ms from the sixteenth, ${on.length} dots`);
}

// ---- the squeal: held down at the start, and at its most still no louder than the scrape and a little
{
  const power = (x, from) => { // the strongest partial over 1 kHz, by a plain DFT of 2048
    let best = 0;
    for (let f = 60; f < 340; f++) {
      let re = 0, im = 0;
      for (let i = 0; i < 2048; i++) {
        const w = .5 - .5 * Math.cos(2 * Math.PI * i / 2048), a = 2 * Math.PI * f * i / 2048;
        re += x[from + i] * w * Math.cos(a); im -= x[from + i] * w * Math.sin(a);
      }
      best = Math.max(best, Math.hypot(re, im) / 512);
    }
    return best;
  };
  // (one slow line, 24 cm in a second: where chalk sings)
  const slow = [Array.from({ length: 41 }, (_, i) => [200 + i * 10, 400, 70, i * 25]).flat()], out = {};
  for (const squeal of [0, 45, 100]) {
    fresh('chalk', { squeal, taps: 0 });
    C.exec('hand.wipe');
    C.exec('hand.write', { strokes: slow, beats: 2 });
    out[squeal] = db(power(play(eng, M.song, 1)[0], Math.round(.5 * RATE)));
  }
  const most = Math.max(...[0, 2].map(tool => db(peak(play(eng, fresh('bird', { squeal: 100, tool, weight: 200, level: 0 }), 2)[0]))));
  assert(out[100] > out[45] + 6, 'the squeal is not heard');
  assert(out[45] < -22, `the squeal starts at ${out[45].toFixed(1)} dB`);
  assert(most < 0, `the loudest squeal peaks at ${most.toFixed(1)} dB`);
  ok(`squeal: loudest partial ${out[0].toFixed(0)}, ${out[45].toFixed(0)}, ${out[100].toFixed(0)} dB at 0, 45 and 100; all of it at once peaks at ${most.toFixed(1)} dB`);
}

// ---- rests, a stopped song, and a wiped board
{
  const song = fresh('chalk'), quiet = play(eng, song, 1, { stopped: true });
  assert.equal(peak(quiet[0], RATE / 2), 0, 'it sounds while the song is stopped');
  const { t, slot } = board(), p = hand.at('onward');
  const goes = play(eng, song, 2, { stopped: true, each: s => { if (!s) eng.call('setValues', [[['tracks', 0, 'inserts', slot, 'p', p], 100]]); } });
  assert(peak(goes[0]) > .05, 'the room cannot make it go on');
  C.exec('hand.wipe', { t });
  assert.equal(board().x.on, 0);
  assert.equal(peak(play(eng, M.song, 1)[0]), 0);
  ok('stopped it is silent, the room can make it go on, and wiped it is off');
}

// ---- a song just opened hushes what sounds by itself, until it plays, a note is struck or a hand is on the board
{
  const song = { ...fresh('chalk'), master: 100 }, t = hand.boards(song)[0], { slot } = board();
  const heard = async (/** @type {boolean} */ on) => {
    const eng = await openAt(RATE);
    eng.call('setSong', JSON.stringify(song), 1);
    for (let i = 0; i < 50; i++) eng.process(128);
    if (on) eng.call('handOn', t);
    eng.call('setValues', [[['tracks', t, 'inserts', slot, 'p', hand.at('onward')], 100]]);
    let top = 0;
    for (let i = 0; i < 750; i++) top = Math.max(top, peak(eng.process(128)[0]));
    return top;
  };
  assert.equal(await heard(false), 0, 'opening a song starts it');
  assert(await heard(true) > .02, 'a hand on a song that has not played yet is silent');
  ok('a song just opened is silent until a hand is on its board');
}

// ---- a hand at the board: heard at once, and only while it presses
{
  const song = fresh('chalk'), { slot } = board();
  const set = (key, v) => eng.call('setValues', [[['tracks', 0, 'inserts', slot, 'p', hand.at(key)], v]]);
  let step = 0;
  const [x] = play(eng, song, 1.5, { stopped: true, each: s => {
    if (step === 0) { set('live', 100); step = 1; }
    if (step === 1 && s >= .5) { set('pen', 70); set('pace', 20); step = 2; }
    if (step === 2 && s >= 1) { set('pen', 0); step = 3; }
  } });
  const from = x.findIndex(v => Math.abs(v) > 3e-3) / RATE;
  assert(from >= .5 && from < .53, `the hand is heard ${((from - .5) * 1000).toFixed(0)} ms after it presses`);
  assert(rms(x, .7 * RATE, .95 * RATE) > .005);
  assert(peak(x, 1.3 * RATE) < 1e-3, 'it goes on after the hand has left');
  ok(`a hand is heard ${((from - .5) * 1000).toFixed(1)} ms after it presses, and stops when it is lifted`);
}

// ---- other rates: as loud, within a decibel and a half
{
  const song = fresh('tops'), here = db(rms(play(eng, song, 4)[0]));
  for (const rate of [44100, 96000]) {
    const other = await openAt(rate), there = db(rms(play(other, song, 4, { rate })[0]));
    assert(Math.abs(there - here) < 1.5, `${rate} Hz is ${(there - here).toFixed(1)} dB away`);
    ok(`${rate} Hz: ${(there - here).toFixed(2)} dB from 48 kHz`);
  }
}

function wav(name, [l, r]) {
  const b = Buffer.alloc(44 + l.length * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + l.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 4, 28);
  b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(l.length * 4, 40);
  l.forEach((v, i) => { b.writeInt16LE(Math.max(-1, Math.min(1, v)) * 32767 | 0, 44 + i * 4); b.writeInt16LE(Math.max(-1, Math.min(1, r[i])) * 32767 | 0, 46 + i * 4); });
  writeFileSync(join(process.env.WAV, 'handwriting-' + name + '.wav'), b);
}
process.exit(0);
