// A SONG AT 1 AND AT 1000 BEATS A MINUTE (src/stellate88/Tempo.h BPM_MIN and BPM_MAX, ui/model.js the same), in the engine as built: every step is
// played, once and at its place; what is timed by the beat stays in its own memory and in step; stopping and going to a bar
// do not wait for a bar of four minutes; and no tempo, however it moves, gives a sample that is no number.
//   node tests/tempo-ends.test.mjs [seconds to play at random tempos, 20]      (the engine: S88_ENGINE_DIR, or ui)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url), ui = new URL('../ui/', import.meta.url);
globalThis.window = globalThis; const M = require('../ui/model.js');
for (const f of ['os/core/zip', 'os/doc/gm-table', 'os/doc/note-score', 'os/doc/midi-file', 'os/doc/musicxml', 'export-core']) { try { require('../ui/' + f + '.js'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; } }
const X = globalThis.S88Export, dir = resolve(process.env.S88_ENGINE_DIR || new URL(ui).pathname), RATE = 48000, BLOCK = 128;
const wasm = readFileSync(dir + '/s88engine.wasm'), factory = require(dir + '/s88engine.js');
const open = () => X.openEngine(factory, { wasm: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) }, RATE);
const ok = t => console.log('ok   ' + t), sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
const click = { ops: [{ type: 'OSC', wave: 0, level: 100, env: { a: 0, d: 3, s: 0, r: 2 } }], filter: 0, level: 90 };
const steps = (n, more = {}) => Array.from({ length: n }, (_, s) => ({ s, n: 60 + s % 12, l: 1, v: 100, ...more }));
const song = (bpm, tracks = 1, more = {}, note = {}) => ({ v: 4, name: 'E', bpm, swing: 50, fx: [], mix: { limiter: 0, monoBass: 0 }, tracks: Array.from({ length: tracks }, (_, t) => ({ name: 'T' + t, mode: 0, midiPort: 1 + (t >> 4), midiOutCh: 1 + t % 16, level: 60, patch: click, patterns: [{ len: 16, notes: steps(16, note) }] })),
  scenes: [{ id: 's', name: 'A', pats: Array(tracks).fill(0) }], sections: [{ scene: 's', bars: 4 }], ...more });
/** an engine playing a song: run(seconds, see) goes on by so many, and gives the loudest sample and the biggest step between two; ons are the notes it sent */
async function player(s, bar = 0) {
  const e = await open(); assert.notEqual(e.call('setSong', JSON.stringify(s)), false); e.idle(); let at = 0;
  for (let i = 0; i < RATE; i += BLOCK) { e.process(BLOCK); e.midi(); if (i % 8192 === 0) e.idle(); } // (it glides to a new song's tempo)
  const p = { e, ons: [], bad: 0, run(secs, see) {
    let peak = 0, jump = 0, l = 0;
    for (const end = at + Math.round(secs * RATE); at < end; at += BLOCK) {
      const [L, R] = e.process(BLOCK); for (const b of [L, R]) for (const v of b) if (!Number.isFinite(v)) ++p.bad;
      for (const v of L) { const a = Math.abs(v); if (a > peak) peak = a; if (Math.abs(v - l) > jump) jump = Math.abs(v - l); l = v; }
      for (const m of e.midi()) if ((m.b[0] & 0xF0) === 0x90 && m.b[2]) p.ons.push({ t: (m.port - 1) * 16 + (m.b[0] & 15), at: at + m.frame, n: m.b[1] });
      if ((at / BLOCK) % 12 === 0) e.idle(); if (see) see(at / RATE, L, R);
    }
    return { peak, jump };
  } };
  e.call('transport', { mode: 'SONG', rec: false, metro: false }); e.call('locate', { bar }); e.call('play'); return p;
}
export { player, song, steps, click, open, M, RATE, BLOCK };
if (process.argv[1] && process.argv[1].endsWith('tempo-ends.test.mjs')) {
  // every step, once, within a sample or two of its place
  for (const [bpm, bars, tracks, r] of [[1000, 8, 1, 1], [1000, 8, 12, 4], [300, 4, 12, 4]]) {
    const p = await player(song(bpm, tracks, { sections: [{ scene: 's', bars }] }, { r })), want = tracks * 16 * bars * r, gap = 15 / bpm / r * RATE;
    p.run(240 / bpm * bars * 0.999); assert.equal(p.ons.length, want); assert.equal(p.bad, 0);
    for (let t = 0; t < tracks; ++t) { const l = p.ons.filter(x => x.t === t), off = Math.max(...l.map((x, i) => Math.abs(x.at - l[0].at - i * gap))); assert.ok(off <= 2, 'track ' + t + ' is ' + off + ' samples late'); }
    ok(bpm + ' BPM: ' + want + ' notes on ' + tracks + ' tracks, each once and at its place');
  }
  { // at 1 BPM a sixteenth is 15 seconds; going to a bar and stopping do not wait for the bar
    const p = await player(song(1)); p.run(31); assert.deepEqual(p.ons.map(x => Math.round(x.at / RATE)), [0, 15, 30]);
    p.e.call('locate', { bar: 2 }); const t = p.ons.length; p.run(0.5); assert.equal(p.ons.length, t + 1, 'the bar gone to begins at once');
    p.e.call('stop'); p.run(20); assert.equal(p.ons.length, t + 1, 'nothing after Stop'); ok('1 BPM: a step every 15 seconds, a bar gone to at once, and Stop stops');
  }
  // an echo too long for its store is halved until it fits, and is what M.heldTime says
  for (const [type, k, div, bpm, more] of [['ECHO', 0, 8, 70, []], ['CLOUD', 0, 5, 20, [50, 0, 0]], ['ECHO', 0, 5, 1, []]]) {
    const p4 = [div, 0, 100, 0]; more.forEach((v, i) => { p4[i + 1] = v; });
    const s = song(bpm); s.tracks[0].patterns[0].notes = [{ s: 0, n: 84, l: 1, v: 127 }]; s.tracks[0].inserts = [{ type, p: p4, on: 1, mix: 50 }];
    const p = await player(s), name = M.heldTime(type, M.ECHO_SYNC[div], bpm, p4), [, a, b] = /^(\d+)\/?(\d*)/.exec(name), want = 240 / bpm * a / (b || 1), loud = [];
    p.run(want * 1.5, (at, L) => { let m = 0; for (const v of L) m = Math.max(m, Math.abs(v)); loud.push([at, m]); });
    const start = loud.find(x => x[1] > 0.01)[0], echo = loud.find(x => x[0] > start + 0.3 && x[1] > 0.004);
    assert.ok(echo && Math.abs(echo[0] - start - want) < 0.02, type + ' at ' + bpm + ': ' + (echo && echo[0] - start) + ', not ' + want); ok(type + ' ' + M.ECHO_SYNC[div] + ' at ' + bpm + ' BPM is heard as ' + name + ', ' + want.toFixed(3) + ' s');
  }
  { // any tempo, at any moment, with effects in time on the track
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, s = song(120, 3, {}, { r: 2 }), secs = Number(process.argv[2]) || 20;
    [['ECHO', [5, 60, 60, 0]], ['CHOPPER', [2, 80, 50, 50]], ['MAIL ECHO', [5, 70, 50, 50]]].forEach(([type, p], t) => { s.tracks[t].inserts = [{ type, p, on: 1, mix: 60 }]; });
    const p = await player(s); const heap = () => p.e.M?.HEAPU8?.length || 0, was = heap(); let peak = 0;
    for (let at = 0; at < secs; at += 0.25) { p.e.call('setValues', [[['bpm'], M.bpmIn(1000 ** rnd())]]); peak = Math.max(peak, p.run(0.25).peak); }
    assert.equal(p.bad, 0); assert.ok(peak < 1.01); assert.equal(heap(), was); ok('tempos from 1 to 1000 at random for ' + secs + ' s: every sample a number, the loudest ' + peak.toFixed(2));
  }
}
