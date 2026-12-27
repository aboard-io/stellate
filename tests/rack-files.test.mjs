// EVERY RACK FILE (ui/spl/racks) as the Studio's rack page mounts it (ui/os/core/racks.js): its script run on a song of
// its own, the same patch as when the machine runs it; put on a track in one undoable step; and heard through the
// browser's engine (ui/s88engine.wasm) holding its own first note: neither silent nor clipped, within a voice's length.
// Then the edits the page makes: a knob turned under a held note, a module put in, moved and taken out.
//   run with node from the repository's root, this file its argument (SAY=1 prints each rack's figures)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const require = createRequire(import.meta.url);
const H = require('./headless.js').boot();
await H.ready;
const { S88App: A, S88C: C, S88Micro: MC, S88Racks: R, S88Doc: Doc } = window, M = H.M;
const root = new URL('../', import.meta.url), built = new URL(process.env.S88_ENGINE_DIR ? 'file://' + process.env.S88_ENGINE_DIR + '/' : 'ui/', root), SR = 48000;
const S88Engine = require(new URL('s88engine.js', built).pathname);
const wasm = readFileSync(new URL('s88engine.wasm', built));
let passed = 0;
const ok = (cond, what) => { assert(cond, what); ++passed; };
const lib = name => { for (const d of ['modular/', '']) { const p = new URL('ui/spl/libraries/' + d + name + '.spl', root); if (existsSync(p)) return readFileSync(p, 'utf8'); } return null; };
const file = id => readFileSync(new URL('ui/spl/racks/' + id + '.spl', root), 'utf8');
const plain = x => JSON.parse(JSON.stringify(x));

// an engine playing SONG: play(seconds), a call to it
const engine = async song => {
  const m = await S88Engine({ wasmBinary: wasm, print() {}, printErr() {} });
  m._s88_init(SR, 128);
  const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
  const play = secs => { const n = Math.round(secs * SR / 128), out = new Float32Array(n * 128);
    for (let b = 0; b < n; ++b) { m._s88_process(128); const p = m._s88_out_left() >> 2; out.set(m.HEAPF32.subarray(p, p + 128), b * 128); } return out; };
  call('setSong', JSON.stringify(window.S88Hosts.expand(song))); play(0.02);
  return { call, play };
};
const rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length), peak = x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

const init = async () => { await C.exec('song.init', {}, { confirmed: true }); H.frames(1); };
const files = readdirSync(new URL('ui/spl/racks/', root)).filter(f => f.endsWith('.spl')).map(f => f.slice(0, -4));
ok(files.length >= 32, files.length + ' rack files');
for (const id of process.env.ONLY ? [process.env.ONLY] : files) {
  await init();
  const b = await R.run(file(id), { lib });
  ok(b.ok, id + (b.ok ? '' : ' line ' + b.line + ': ' + b.error));
  const own = await A.splRun(file(id)); H.frames(1);
  ok(own.ok, id + ' on the machine: ' + own.error);
  ok(b.built.length === M.song.micro.length, id + ': as many designs');
  H.write(s => { for (const m of s.micro) window.S88RackCase.fix(m.graph); }); // (a case's places are written down when a rack is built whole)
  b.built.forEach((x, i) => assert.deepEqual(plain(x.graph), plain(M.song.micro[i].graph), id + ': the machine\'s own patch'));
  await init();
  for (const x of b.built) {
    const before = JSON.stringify(M.song);
    ok(Doc.dispatch(R.mountOps(M.song, x.t, x, { notes: true }), { label: 'RACK' }) !== false, id + ' mounts');
    ok(window.S88Schema.validate(M.song).length === 0, id + ': the song valid');
    const at = R.rackAt(M.song, x.t);
    ok(at && M.song.micro[at.design].name === x.name, id + ': on its track');
    const { cost, wave } = M.song.micro[at.design];
    ok(wave.code.length <= MC.MAXLIVE && cost <= 1300, id + ': ' + wave.code.length + ' instructions, ' + cost + ' cycles');
    const song = H.clone(M.song); song.tracks[1] = song.tracks[x.t];
    if (id === 'eurorack-sympathy') { // (an effect: it hangs on a track that plays something)
      song.tracks[1] = H.clone(song.tracks[1]); song.tracks[1].patch = M.patch({}); song.tracks[1].patch.ops[0] = M.op({ type: 'OSC', wave: 2, level: 60 });
      song.tracks[1].inserts = [window.S88Hosts.effectOf(M.song, at.design)];
    }
    const e = await engine(song); e.call('noteOn', 1, x.notes[0] ? x.notes[0].n : 45, 100);
    const h = e.play(3);
    if (process.env.SAY) console.log(id.padEnd(22), x.name.padEnd(20), String(wave.code.length).padStart(4), String(cost).padStart(4), 'rms', rms(h).toFixed(3), 'peak', peak(h).toFixed(3));
    ok(h.every(Number.isFinite) && rms(h) > 0.008 && peak(h) > 0.03 && peak(h) < 0.95, id + ': heard, unclipped: rms ' + rms(h).toFixed(4) + ', peak ' + peak(h).toFixed(3));
    Doc.undo(); ok(JSON.stringify(M.song) === before, id + ': one undo takes it off');
  }
}

// a knob turned under a held note: the voice runs on with the new number, and does not start again
{
  const b = await R.run(file('cabinet-15-bass'), { lib }); ok(b.ok, b.error);
  await init(); Doc.dispatch(R.mountOps(M.song, 1, b.built[0]), { label: 'RACK' });
  const at = R.rackAt(M.song, 1), g = H.clone(M.song.micro[at.design].graph), low = R.rackOf(g).modules.find(m => m.name === '904A LOW PASS');
  const knob = low.knobs.find(k => k.name === 'CUTOFF'); ok(knob, 'the ladder\'s frequency: ' + low.knobs.map(k => k.name));
  const dull = await engine(M.song); dull.call('noteOn', 1, 33, 100); dull.play(1); const before = dull.play(0.5);
  R.param(g, MC.NODES, { id: knob.node, name: knob.param, value: 5 });
  const ed = R.editOps(M.song, at, g, { gain: true }); ok(!ed.error, 'the edit compiles: ' + ed.error);
  Doc.dispatch(ed.ops, { label: 'KNOB' }); dull.call('setSong', JSON.stringify(M.song));
  const seam = dull.play(0.05), after = dull.play(0.5), bright = x => { let d = 0; for (let i = 1; i < x.length; ++i) d += (x[i] - x[i - 1]) ** 2; return Math.sqrt(d / x.length) / rms(x); };
  ok(rms(seam) > rms(before) * 0.5, 'no gap as it turns: ' + rms(seam) + ' after ' + rms(before));
  ok(bright(after) > bright(before) * 1.5, 'brighter under the same held note: ' + bright(before).toFixed(3) + ' to ' + bright(after).toFixed(3));
}

// a module of the catalogue put in the west cabinet, set down elsewhere, and taken out with its cables
{
  const west = (await R.run(file('west-suitcase'), { lib })).built[0].graph, count = g => R.rackOf(g).modules.length, n = count(west);
  const got = await R.addModule(west, { lib: 'west200-generators', fn: 'random208', title: 'WEST 208 RANDOM', args: [] }, 2, lib);
  ok(got.ok && count(got.graph) === n + 1 && count(west) === n, 'a module more, the old patch as it was: ' + got.error);
  const g = got.graph; ok(R.rackOf(g).modules.find(m => m.name === got.name).row === 2, 'on the third row');
  ok(R.moveModule(g, got.name, 0) && R.rackOf(g).modules.find(m => m.name === got.name).row == null, 'moved to the top row');
  ok(R.removeModule(g, got.name) && count(g) === n, 'and out');
}
console.log('rack files ok: ' + passed + ' checks passed');
