// A TAKE SOUNDS AS IT WAS PLAYED (Engine::writtenKey, src/stellate88/Live.cpp): node tests/record-follow.test.mjs
// Chords played over a song's chords, with Record on, to a track that follows them. Then Record is off and the part goes round again,
// and what the engine sends to MIDI out is the keys that were down.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { M } from './table/harness.mjs';
const base = resolve(process.env.S88_ENGINE_DIR || join(dirname(fileURLToPath(import.meta.url)), '../ui'), 's88engine'), Engine = createRequire(import.meta.url)(base + '.js'), wasmBinary = readFileSync(base + '.wasm');
const ch = (deg, q) => ({ deg, q, inv: 0, beats: 4 }), PROG = [ch('I', 'MAJ'), ch('V', 'MAJ'), ch('vi', 'MIN'), ch('IV', 'MAJ')], SR = 48000;
const PLAYED = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], sorted = l => l.map(c => [...c].sort((a, b) => a - b));
/** four bars at 240 to the minute, a bar a second: a take, and the same part played back. early: seconds each chord comes before its bar */
async function take({ follow, bars = PLAYED, early = -0.02, home = PROG[0], div = 1, mode = 0, mangles = [] }) {
  const s = M.initSong(1), p = M.newPattern('A', 64); Object.assign(p, { notes: [], mangles, len: [32, 64, 128][div] });
  const tr = M.newTrack(0, { name: 'T', mode, div, patterns: [p] }); Object.assign(tr, { midiPort: 1, midiOutCh: 1 }, follow && { follow });
  Object.assign(s, { bpm: 240, key: 0, scale: 'MAJOR', swing: 50, tracks: [tr], sections: [{ scene: s.scenes[0].id, bars: 4 }], progs: [{ id: 'p1', name: 'C', chords: PROG, home }] }); Object.assign(s.scenes[0], { pats: [0], prog: 'p1' });
  const m = await Engine({ wasmBinary, print() {}, printErr() {} }); m._s88_init(SR, 512);
  const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; }, call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
  let now = 0; const on = [];
  const to = t => { for (; now < t * SR; now += 128) { m._s88_process(128); const n = m._s88_midi_out(), at = m._s88_midi_out_data() >> 2; for (let i = 0; i < n; ++i) { const f = m.HEAP32[at + i * 3], b = m.HEAP32[at + i * 3 + 2]; if ((b >> 20 & 15) === 9 && (b & 127)) on.push([(now + f) / SR, b >> 8 & 127]); } if (now % 6144 === 0) m._s88_status(0); } };
  assert.equal(call('setSong', JSON.stringify(s)), true); call('transport', { mode: 'PATTERN', rec: true, quant: 100, metro: false }); call('play');
  bars.forEach((c, b) => { to(Math.max(0.01, b - early)); c.forEach(n => call('liveNoteOn', 0, n, 100)); to(b + 0.7); c.forEach(n => call('liveNoteOff', 0, n)); });
  to(3.8); call('transport', { rec: false }); on.length = 0; to(7.9);
  const notes = JSON.parse(JSON.stringify(call('getSong'))), doc = typeof notes === 'string' ? JSON.parse(notes) : notes;
  return { written: doc.tracks[0].patterns[0].notes.map(n => n.n), sounds: sorted(bars.map((_, b) => on.filter(([t]) => Math.floor(t - 4 + 0.02) === b).map(x => x[1]))) };
}
const same = async (what, o, want = o.bars || PLAYED) => { const r = await take(o); assert.deepEqual(r.sounds, sorted(want), `${what}: wrote ${r.written}`); console.log('ok   ' + what); return r; };
await Promise.all([
  same('in the scale', { follow: 'DEGREE' }), same('by semitones', { follow: 'SEMITONE' }), same('chord notes', { follow: 'CHORD TONES' }),
  same('as written', { follow: 'OFF' }).then(r => assert.deepEqual(r.written.toSorted(), PLAYED.flat().toSorted(), 'and its notes are the keys')),
  same('a little ahead of each bar', { early: 0.025 }), same('another home chord', { home: PROG[2] }), same('steps twice as long', { div: 0 }), same('steps half as long', { div: 2 }),
  same('a tune between the chords and outside the key', { bars: [[74], [76], [71], [78]] }),
  // (C sharp over A minor: in the scale no key is moved to it. It is a semitone away and no more)
  take({ bars: [[74], [76], [73], [78]] }).then(r => assert(Math.abs(r.sounds[2][0] - 73) <= 1, 'no farther than a semitone: ' + r.sounds)), same('drums', { mode: M.MODES ? M.MODES.indexOf('DRUMS') : 1, bars: [[36], [38], [42], [36]] }),
]);
console.log('a take over the chords sounds as it was played');
