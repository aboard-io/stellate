// Values renamed in the fiction (ui/os/doc/schema.js S.RENAMED; the old names listed in tools/real_names.js): an older
// song that saved one loads under the new name, and a song loads the same twice.
//   node tests/renamed.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../ui/model.js');
const S = require('../ui/os/doc/schema.js');
let n = 0; const T = (name, f) => { f(); n++; console.log('ok  ' + name); };
const song = o => Object.assign({ v: 4, name: 'OLD', bpm: 120, tracks: [{ name: 'T', mode: 0, patterns: [{ name: 'A', len: 16, notes: [] }] }] }, o);

T('a SOLID shaded GOURAUD loads as SMOOTH; FLAT and WIRE stay', () => {
  const shape = shade => ({ kind: 'CUBE', shade, keys: [{ t: 0 }] });
  const old = song({ video: { motion: [{ shapes: [shape('GOURAUD'), shape('FLAT'), shape('WIRE')] }] } });
  const m = S.migrate(old);
  assert.deepStrictEqual(m.video.motion[0].shapes.map(x => x.shade), ['SMOOTH', 'FLAT', 'WIRE']);
  assert.deepStrictEqual(S.validate(m), []);
  assert.strictEqual(old.video.motion[0].shapes[0].shade, 'GOURAUD', 'the input untouched');
  assert.deepStrictEqual(S.migrate(m).video.motion[0].shapes.map(x => x.shade), ['SMOOTH', 'FLAT', 'WIRE']);
});

T('a song from before channel 1 was the top: its channels turned round, its cues and sends with them, once; a new one left alone', () => {
  const ch = (gen, text = '') => ({ gen, text, fader: 255 });
  const old = song({ tracks: [{ name: 'T', mode: 0, vid: 4, patterns: [{ name: 'A', len: 16, notes: [] }] }, { name: 'U', mode: 0, vid: 0, patterns: [{ name: 'A', len: 16, notes: [] }] }],
    video: { channels: [ch('GRID'), ch('LASER'), ch('STARS'), ch('WORDS', 'HI')], cues: [{ bar: 0, ch: 3, do: 'CUT IN' }, { bar: 4, ch: 1, do: 'WIPE IN' }] } });
  const m = S.migrate(old);
  assert.deepStrictEqual(m.video.channels.map(c => c.gen), ['WORDS', 'STARS', 'LASER', 'GRID'], 'the words, on top before as channel 4, now channel 1');
  assert.deepStrictEqual(m.video.cues.map(c => c.ch), [0, 2]); assert.deepStrictEqual(m.tracks.map(t => t.vid), [1, 0]); assert.strictEqual(m.video.v, 2);
  assert.deepStrictEqual(S.validate(m), []); assert.strictEqual(old.video.channels[0].gen, 'GRID', 'the input untouched');
  assert.deepStrictEqual(S.migrate(m).video.channels.map(c => c.gen), ['WORDS', 'STARS', 'LASER', 'GRID'], 'twice: the same');
  const now = song({ video: { v: 2, channels: [ch('WORDS'), ch('PLASMA'), ch('BARS'), ch('BARS')] } });
  assert.deepStrictEqual(S.migrate(now).video.channels.map(c => c.gen), ['WORDS', 'PLASMA', 'BARS', 'BARS'], 'a song of now as it is');
});

T('a factory sound saved under its old name loads under the new one: a track\'s, a track sound\'s, a kit\'s pads; every new name is a preset', () => {
  const p = name => window.S88.patch({ name });
  const old = song({ tracks: [
    { name: 'BASS', mode: 0, patch: p('MOOG BASS'), sounds: [{ name: 'B', patch: p('JUNO PAD') }], patterns: [{ name: 'A', len: 16, notes: [] }] },
    { name: 'DRUMS', mode: 3, kit: [p('LINN KICK'), p('CR SNARE'), p('808 KICK')], patterns: [{ name: 'A', len: 16, notes: [] }] },
    { name: 'MINE', mode: 0, patch: p('MY MOOG BASS'), patterns: [{ name: 'A', len: 16, notes: [] }] }] });
  const m = S.migrate(old);
  assert.deepStrictEqual([m.tracks[0].patch.name, m.tracks[0].sounds[0].patch.name], ['LADDER BASS', 'CHORUS PAD']);
  assert.deepStrictEqual(m.tracks[1].kit.map(x => x.name), ['12-BIT KICK', 'BOX SNARE', 'BOOM KICK']);
  assert.strictEqual(m.tracks[2].patch.name, 'MY MOOG BASS', 'a name of the user\'s own is left alone');
  assert.deepStrictEqual(S.validate(m), []);
  const names = new Set();
  for (const f of ['patches', 'kits']) for (const x of require('../ui/presets/' + f + '.json')) { names.add(x.name); names.add(x.name.toUpperCase()); for (const w of x.was || []) names.add(w); for (const q of x.kit || []) names.add(q.name); }
  const lib = require('node:fs').readFileSync(new URL('../ui/os/core/lib.js', import.meta.url), 'utf8'); // (the core's own sounds)
  for (const [, name] of require('node:fs').readFileSync(new URL('../ui/spl/libraries/universal-gm.spl', import.meta.url), 'utf8').matchAll(/name: "([^"]*)"/g)) names.add(name.slice(0, 24));
  for (const x of JSON.parse(require('node:fs').readFileSync(new URL('../ui/presets/library.json', import.meta.url), 'utf8')).items) if (x.kind === 'programs') for (const w of x.was) names.add(w.slice(0, 24)); // (the Universal's and NEURAL9's banks, a name as long as a patch keeps)
  const has = x => names.has(x) || lib.includes("name: '" + x + "'");
  for (const [was, now] of Object.entries(S.RENAMED.patch)) { assert(has(now), now + ' is a preset (was ' + was + ')'); assert(!has(was), was + ' is gone'); }
});

T('an operator\'s kind, an effect\'s program, a sample and a set under their old names load under the new ones; every new one is the machine\'s', () => {
  const R = S.RENAMED, M = window.S88;
  const kinds = Object.keys(R.type).filter(k => !M.FX_TYPES.includes(R.type[k]) && !M.INSERT_TYPES.some(x => x.name === R.type[k]));
  const fxs = Object.keys(R.type).filter(k => !kinds.includes(k));
  const op = type => ({ type, wave: 0, sample: Object.keys(R.sample)[0] || 'GRAND PIANO', table: Object.keys(R.table)[0] || 'SAW' });
  const old = song({ fx: fxs.map(type => ({ type, p: [50, 50, 50, 50], ret: 70 })), tracks: [
    { name: 'T', mode: 0, patch: window.S88.patch({ name: 'MINE', ops: kinds.map(op) }), inserts: fxs.filter(t => M.INSERT_TYPES.some(x => x.name === t)).map(type => ({ type })),
      patterns: [{ name: 'A', len: 16, notes: [] }] }] });
  const m = S.migrate(old);
  assert.deepStrictEqual(m.tracks[0].patch.ops.slice(0, kinds.length).map(o => o.type), kinds.map(k => R.type[k]));
  for (const o of m.tracks[0].patch.ops.slice(0, kinds.length)) { if (Object.keys(R.sample).length) assert.strictEqual(o.sample, Object.values(R.sample)[0]); if (Object.keys(R.table).length) assert.strictEqual(o.table, Object.values(R.table)[0]); }
  assert.deepStrictEqual(m.fx.slice(0, fxs.length).map(x => x.type), fxs.map(k => R.type[k]));
  assert.deepStrictEqual(m.tracks[0].inserts.map(x => x.type), fxs.filter(t => M.INSERT_TYPES.some(x => x.name === t)).map(k => R.type[k]));
  assert.deepStrictEqual(S.validate(m), []);
  assert.deepStrictEqual(S.migrate(m).tracks[0].patch.ops.map(o => o.type), m.tracks[0].patch.ops.map(o => o.type), 'the same twice');
  for (const [was, now] of Object.entries(R.type)) { assert(M.OPTYPES.includes(now) || M.FX_TYPES.includes(now) || M.INSERT_TYPES.some(x => x.name === now), now + ' is the machine\'s (was ' + was + ')'); assert(!M.OPTYPES.includes(was) && !M.FX_TYPES.includes(was) && !M.INSERT_TYPES.some(x => x.name === was), was + ' is gone'); }
  const fs = require('node:fs'), groups = new Set(JSON.parse(fs.readFileSync(new URL('../ui/samples.json', import.meta.url), 'utf8')).map(x => x.group)), sets = new Set(JSON.parse(fs.readFileSync(new URL('../ui/tables.json', import.meta.url), 'utf8')).map(x => x.name));
  for (const [was, now] of Object.entries(R.sample)) { assert(groups.has(now), now + ' is a sample (was ' + was + ')'); assert(!groups.has(was), was + ' is gone'); }
  for (const [was, now] of Object.entries(R.table)) { assert(sets.has(now), now + ' is a set (was ' + was + ')'); assert(!sets.has(was), was + ' is gone'); }
});

T('the TRANSITION\'s mode AUTO REMIX (when it was the REMIX) loads as AUTO; its other modes and its key stay', () => {
  const M = window.S88, m = S.migrate(song({ remix: { mode: 'AUTO REMIX', length: '2 BARS', quant: 'BEAT' } }));
  assert.strictEqual(m.remix.mode, 'AUTO');
  assert(M.REMIX_MODES.includes('AUTO') && !M.REMIX_MODES.includes('AUTO REMIX'));
  assert.deepStrictEqual([m.remix.length, m.remix.quant], ['2 BARS', 'BEAT'], 'the rest as it was');
  assert.strictEqual(S.migrate(song({ remix: { mode: 'SPLICER' } })).remix.mode, 'SPLICER');
  assert.strictEqual(S.migrate(song({ remix: { mode: 13 } })).remix.mode, 13, 'an index (host automation) as it was');
  assert.deepStrictEqual(S.validate(m), []);
});

T('the default engine (2026-12-16): a singer saved without ENGINE loads as CUBE, as it was saved; a new singer is SUNG', () => {
  const M = globalThis.S88;
  const voice = o => Object.assign({ type: 'VOICE', voiceType: 1, choir: 1 }, o);
  const old = song({ tracks: [{ name: 'T', mode: 0, patch: { name: 'P', ops: [voice({}), voice({ engine: 5 }), voice({ engine: 0 }), { type: 'OSC' }] }, patterns: [{ name: 'A', len: 16, notes: [] }] }] });
  const m = S.migrate(old);
  assert.deepStrictEqual(m.tracks[0].patch.ops.slice(0, 3).map(o => o.engine), [3, 5, 0], 'missing is CUBE; SUNG and KLATT as saved');
  assert.strictEqual(old.tracks[0].patch.ops[0].engine, undefined, 'the input untouched');
  assert.deepStrictEqual(S.migrate(m).tracks[0].patch.ops.slice(0, 3).map(o => o.engine), [3, 5, 0], 'and the same loaded again');
  assert.deepStrictEqual(S.validate(m), []);
  assert.strictEqual(M.op({}).engine, 5, 'a new operator: SUNG');
  assert.strictEqual(M.op({ type: 'VOICE' }).engine, 5, 'a new singer: SUNG');
});

T('a sound from the Universal banks saved under a real name loads under its new one', () => {
  const m = S.migrate(song({ tracks: [{ name: 'T', mode: 0, patch: { name: 'Moog Sub Bass' }, patterns: [{ name: 'A', len: 16, notes: [] }] }] }));
  assert.strictEqual(m.tracks[0].patch.name, 'Ladder Sub Bass');
  assert.deepStrictEqual(S.validate(m), []);
});

console.log(n + ' ok');
