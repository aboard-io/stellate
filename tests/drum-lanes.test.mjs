// A LINE ON ONE DRUM OF A KIT (ui/song-automation.js): where each setting goes, a drum that was never mixed, two lines on one
// drum, and the same in a file (ui/export-page.js): the drum fades and the others do not.   node tests/drum-lanes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { root, M, clone, init } from './hosts-kit.mjs';
const require = createRequire(import.meta.url), ui = f => new URL('ui/' + f, root), text = f => readFileSync(ui(f), 'utf8');
const buf = f => { const b = readFileSync(ui(f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
window.S88L10n ??= require(ui('lib/l10n/index.js').pathname);
for (const f of ['song-automation.js', 'export-core.js', 'export-page.js']) new Function('window', 'globalThis', text(f))(window, window);
const AU = window.S88Automation, X = window.S88Export, factory = require(ui('s88engine.js').pathname);
const roms = { wasm: buf('s88engine.wasm'), tables: { json: text('tables.json'), buf: buf('tables.wav') } };
const line = (pad, param, ...points) => ({ id: 'a' + pad + param, on: 1, target: { track: 0, pad, param, ...AU.pads[param] }, points: points.map(([bar, val]) => ({ bar, val, curve: 'LINE' })) });

/** four bars at 120 of one kit: pad 0 on every beat, and pad 1 between them */
const song = async () => {
  await init(1);
  const s = clone(M.song), tr = s.tracks[0], kit = clone(M.song.tracks[0].kit?.length ? M.song.tracks[0].kit : M.kits?.[0]?.kit || M.newTrack(0, { mode: 3 }).kit);
  Object.assign(tr, { mode: 3, kit, patterns: [{ name: 'A', len: 16, notes: [0, 4, 8, 12].flatMap(q => [{ s: q, n: 0, l: 1, v: 110 }, { s: q + 2, n: 1, l: 1, v: 110 }]) }] });
  // (short, so that one is over when the other begins)
  for (const pad of kit) Object.assign(pad.ops[0].env, { a: 0, d: 60, s: 0, r: 20 });
  s.bpm = 120;
  s.sections = [{ ...s.sections[0], bars: 4, repeat: 1 }];
  s.mix = Object.assign(M.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, limiter: 0, dither: 0 });
  return s;
};

test('each setting goes to its place in the drum', async () => {
  const s = await song(), at = (param, x) => AU.goes(s, line(1, param)).writes(x);
  assert.deepEqual(at('cutoff', 40), [[['tracks', 0, 'kit', 1, 'cut'], 40]]);
  assert.deepEqual(at('pitch', 48), [[['tracks', 0, 'kit', 1, 'note'], 48]]);
  assert.ok(at('decay', 50).every(([path, v]) => path.at(-1) === 'd' && v > 0));
  assert.equal(AU.goes(s, line(1, 'sendB')), null, 'a bus that the song does not have');
  s.buses = [M.newBus(0), M.newBus(1)];
  const [[path, strip]] = at('sendB', 30);
  assert.deepEqual(path, ['tracks', 0, 'kit', 1, 'strip']);
  assert.deepEqual(strip.sends, [0, 30]);
  s.tracks[0].kit[1].strip = { ...M.PAD_STRIP_DEFAULTS(), pan: 20 };
  assert.deepEqual(at('level', 60), [[['tracks', 0, 'kit', 1, 'strip', 'level'], 60]]);
  assert.equal(AU.goes(s, line(40, 'level')), null, 'a drum the kit does not have');
  s.tracks[0].mode = 0;
  assert.equal(AU.goes(s, line(1, 'level')), null, 'a track that is no kit any more');
});

test('in a file: one drum fades out with its line, and the other stays', async () => {
  const s = await song(), tools = { ...AU, eval: (l, bar) => AU.eval ? AU.eval(l, bar) : l.points[0].val + (l.points[1].val - l.points[0].val) * bar / 4, params: AU.params, engineParam: () => -1 };
  const render = async q => {
    const job = window.S88ExportPage.plan(q, { mix: true, tail: 0, format: '32f' }, tools);
    assert.ok(!job.error, job.error);
    const e = await X.openEngine(factory, roms, 48000), file = (await X.render(e, job)).files[0], bytes = Buffer.concat(await Promise.all([file.parts || file.blob || file.bytes].flat().map(async b => Buffer.from(b.arrayBuffer ? await b.arrayBuffer() : b))));
    const from = bytes.indexOf('data') + 8, x = new Float32Array((bytes.length - from) >> 3);
    for (let i = 0; i < x.length; ++i) x[i] = bytes.readFloatLE(from + i * 8);
    return x;
  };
  const rms = (x, a) => Math.sqrt(x.subarray(Math.round(a * 48000), Math.round((a + 0.2) * 48000)).reduce((m, v) => m + v * v, 0) / 9600);
  const flat = await render(s), moved = await render({ ...s, automation: [line(0, 'level', [0, 1], [4, 0]), line(0, 'pan', [0, 0.5], [4, 0.5])] });
  const left = (from, n) => rms(moved, from + n) / rms(flat, from + n);
  assert.ok(left(0, 0) > 0.85, 'it begins as loud as it was: ' + left(0, 0));
  assert.ok(left(7.5, 0) < 0.25, 'and is nearly gone in the last bar: ' + left(7.5, 0));
  assert.ok(Math.abs(left(7.5, 0.25) - 1) < 0.15, 'the other drum is as loud as ever: ' + left(7.5, 0.25));
  assert.equal(s.tracks[0].kit[0].strip, undefined, 'the song itself is not changed');
});
