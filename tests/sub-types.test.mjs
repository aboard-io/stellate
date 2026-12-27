// The types of SUB (ui/os/doc/sub-types.js; docs/machine/song.md 19): one to another and back with nothing lost, and LIFE
// (19.2): its first picture, its settings, its box resized, its way through the SPL of a song, and what the engine plays.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { H, engine, rms, SR } from './hosts-kit.mjs';
await H.ready;
const w = window, { S88: M, S88Edits: E, S88Doc: Doc, S88C: C, S88Schema: S, S88Ops: O, S88SubTypes: TY, S88SubLife: L, S88Automata: A } = w;
const T = M.song.tracks.findIndex(t => t.mode === 1), pat = () => M.song.tracks[T].patterns[0], sub = () => pat().subs[0], plain = x => JSON.parse(JSON.stringify(x));
const TUNE = [[0, 60], [4, 64], [8, 67], [12, 72]], where = l => l.map(n => [n.s, n.n]);
const fresh = (notes = TUNE) => { Doc.dispatch([O.set(['key'], 0), O.set(['scale'], 'MAJOR'), O.set(['tracks', T, 'patterns', 0, 'subs'], undefined), O.set(['tracks', T, 'patterns', 0, 'len'], 16), O.set(['tracks', T, 'patterns', 0, 'lanes'], []), O.set(['tracks', T, 'patterns', 0, 'notes'], notes.map(([s, n]) => M.note({ s, n })))]); C.exec('track.select', { t: T }); assert.equal(C.exec('sub.add', { s: 0, len: 16, lo: 60, hi: 72 }), true); };
const ok = (id, args) => { assert.equal(C.exec(id, args), true, id + ' ' + JSON.stringify(args)); assert.deepEqual([...S.validate(M.song)], []); };
const no = (id, args) => { const was = JSON.stringify(M.song); assert.notEqual(C.exec(id, args), true); assert.equal(JSON.stringify(M.song), was); };
const picture = g => L.notesOf(M.song, false, sub(), g).sort((a, b) => a.s - b.s || a.n - b.n);

test('each type to each other and back: the notes and the variants are there again', () => {
  fresh(); ok('sub.duplicateVar', { k: 0 }); const notes = where(pat().notes), vars = plain(sub().vars);
  for (const a of TY.ids) for (const b of TY.ids) { ok('sub.type', { k: 0, type: a }) ; ok('sub.type', { k: 0, type: b }); ok('sub.type', { k: 0, type: 'NOTES' }); assert.deepEqual(where(pat().notes).sort(), notes.sort(), a + ' ' + b); assert.deepEqual(plain(sub().vars), vars); }
  assert.equal(sub().type, undefined); no('sub.type', { k: 0, type: 'SOUP' }); no('sub.type', { k: 3, type: 'LIFE' });
});
test('a line makes it LINKS; NOTES takes the lines away and the notes play again', () => {
  fresh(); ok('sub.line', { k: 0, from: [0, 60], to: [4, 64] }); assert.equal(sub().type, 'LINKS'); assert.equal(pat().notes[1].p, 0);
  ok('sub.type', { k: 0, type: 'NOTES' }); assert(pat().notes.every(n => !n.lines && !n.id && n.p === 100)); Doc.undo(); assert.equal(E.subLines(pat(), 0).length, 1);
});
test('LIFE begins with the notes that were there, and keeps to the scale', () => {
  fresh(); ok('sub.type', { k: 0, type: 'LIFE' }); assert.equal(pat().notes.length, 0); assert.deepEqual(where(picture(0)), TUNE);
  const pcs = new Set([0, 2, 4, 5, 7, 9, 11]); for (let g = 0; g < 30; ++g) assert(picture(g).every(n => pcs.has(n.n % 12) && n.n >= 60 && n.n <= 72 && n.s + n.l <= 16));
  const scale = [['MAJOR', [0, 2, 4, 7, 9]], ['DORIAN', [0, 3, 5, 7, 10]]]; for (const [s, want] of scale) assert.deepEqual([...L.grid({ key: 0, scale: s }, false, { s: 0, len: 16, lo: 60, hi: 71, life: { rule: 'W30', keys: 'FIVE' } }).keys].map(k => k - 60), want, s);
  assert.notDeepEqual(where(picture(1)), where(picture(0))); no('sub.addVar', { k: 0 }); no('sub.show', { k: 0, v: 0 });
  fresh([]); ok('sub.type', { k: 0, type: 'LIFE' }); assert(picture(0).length > 0, 'an empty box begins with a shape');
});
test('its settings: a rule by name or typed, a shape, a seed; nonsense changes nothing', () => {
  fresh(); ok('sub.life', { k: 0, rule: 'conway', shape: 'glider' }); assert.equal(sub().life.rule, 'B3/S23'); assert.equal(sub().life.cells.length, 5);
  ok('sub.life', { k: 0, rule: 'b36s23' }); assert.equal(sub().life.rule, 'B36/S23'); assert.equal(sub().life.cells.length, 5);
  ok('sub.life', { k: 0, seed: 9 }); assert.equal(sub().life.cells, undefined); assert.equal(sub().life.seed, 9);
  ok('sub.life', { k: 0, most: 1, every: 2 }); for (let g = 0; g < 9; ++g) { const s = picture(g).map(n => n.s); assert.equal(new Set(s).size, s.length); }
  assert.deepEqual(where(TY.of(sub()).notes(M.song, false, sub(), 5)), where(L.notesOf(M.song, false, sub(), 2)), 'two times round a picture');
  no('sub.life', { k: 0, rule: 'B9/S' }); no('sub.life', { k: 0, shape: 'teapot' }); no('sub.life', { k: 0, end: 'NEVER' });
});
test('a resized box keeps each cell at its step and key; one that is kept is that picture\'s notes', () => {
  fresh(); ok('sub.type', { k: 0, type: 'LIFE' }); ok('sub.resize', { k: 0, s: 2, len: 12, lo: 62, hi: 72 }); assert.deepEqual(where(picture(0)), [[4, 64], [8, 67], [12, 72]]);
  const g3 = where(picture(3)); ok('sub.dissolve', { k: 0, g: 3 }); assert.equal(pat().subs, undefined); assert.deepEqual(where(pat().notes).sort(), g3.sort());
});
test('into the SPL of the song and back', async () => {
  fresh(); ok('sub.life', { k: 0, rule: "BRIAN'S BRAIN", seed: 5, fill: 25, most: 3, end: 'NEW', wrap: 0 });
  const X = w.S88SongSpl; let data; const r = await w.S88Spl.run(X.write(M.song), { song: () => M.song, here: () => ({}), has: () => true, check: () => [], whyNot: () => '', lib: () => null, exec: (c, q) => { data = q.value; return true; } }, { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 }); assert.ok(r.ok, r.error);
  assert.deepEqual(plain(X.build(data).tracks[T].patterns[0].subs), plain(pat().subs));
});
test('the browser\'s engine plays each picture in turn, and the same ones after a stop', async () => {
  fresh([]); Doc.dispatch([O.set(['bpm'], 120)]); ok('sub.life', { k: 0, rule: 'B2/S/C3', seed: 5, fill: 12, most: 1, join: 0, step: 4 });
  const s = JSON.parse(M.songForEngine(M.song)); s.tracks.forEach((t, i) => { t.level = i === T ? 100 : 0; if (i === T) { t.human = 0; t.sends = [0, 0, 0]; t.patch = M.patch({ algo: 11, ops: [{ type: 'OSC', wave: 0, level: 100, env: { a: 1, d: 60, s: 0, r: 10 } }] }); } });
  const e = await engine(s), PASSES = 6, heard = () => { e.call('transport', { mode: 'PATTERN' }); e.call('play'); const x = e.play(PASSES * 2), v = Array.from({ length: PASSES * 4 }, (_, b) => rms(x.slice(Math.round((b * .5 + .01) * SR), Math.round((b * .5 + .08) * SR)))), top = Math.max(...v); e.call('stop'); e.play(2); return v.map(y => (y > top / 4 ? 'x' : '.')).join(''); };
  const want = Array.from({ length: PASSES }, (_, g) => { const on = new Set(picture(g).map(n => n.s / 4)); return [0, 1, 2, 3].map(b => (on.has(b) ? 'x' : '.')).join(''); }).join('');
  assert(want.includes('x') && want.includes('.'), want); assert.equal(heard(), want); assert.equal(heard(), want);
});
test('a song goes on where it was: the passes in the sections before', () => {
  const s = plain(M.song), sc = s.scenes[0]; sc.pats[T] = 0; s.tracks[T].div = 1; s.tracks[T].patterns[0].len = 16; s.scenes = [sc, { ...plain(sc), id: 'other', pats: sc.pats.map(() => -1) }];
  s.sections = [{ scene: sc.id, bars: 3 }, { scene: 'other', bars: 2 }, { scene: sc.id, bars: 1, repeat: 2 }, { scene: sc.id, bars: 1 }];
  assert.deepEqual([0, 1, 2, 3].map(i => E.playsBefore(s, T, i)), [0, 0, 3, 5]);
});
test('an export: the MIDI as played and as written has the picture of each time round, and the WAV is the same twice', async () => {
  fresh([]); ok('sub.life', { k: 0, rule: 'B2/S/C3', seed: 5, fill: 12 }); await import('../ui/export-core.js'); const X = globalThis.S88Export;
  const base = resolve(process.env.S88_ENGINE_DIR || new URL('../ui/', import.meta.url).pathname, 's88engine'), factory = createRequire(import.meta.url)(base + '.js');
  const s = JSON.parse(M.songForEngine(M.song)), sc = s.scenes[0]; s.tracks = s.tracks.slice(0, T + 1); Object.assign(s.tracks[T], { human: 0, div: 1, mangles: [], follow: 'OFF', clock: 'RESET' }); s.scenes = [{ ...sc, pats: s.tracks.map((_, i) => (i === T ? 0 : -1)) }]; s.sections = [{ scene: sc.id, bars: 3 }, { scene: sc.id, bars: 2 }]; s.bpm = 120; s.swing = 50;
  const STEPS = 80, times = Float64Array.from({ length: STEPS + 1 }, (_, i) => i / 8), wasm = readFileSync(base + '.wasm'), want = []; s.sections.forEach((_, k) => TY.grown(s, T, s.tracks[T].patterns[0], k).forEach((l, i) => l.forEach(n => want.push([(k * 3 + i) * 16 + n.s, n.n].join(':')))));
  const bytes = async f => Buffer.from(await new Blob(f.parts).arrayBuffer()), out = async midi => { const e = await X.openEngine(factory, { program: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.length) }, 48000); return X.render(e, { song: s, rate: 48000, format: '16', times, from: 0, to: STEPS, tail: 0, midi, mix: true, grown: [...s.tracks.keys()].map(t => (t === T ? s.sections.map((_, k) => TY.grown(s, T, s.tracks[T].patterns[0], k)) : null)) }); };
  const on = b => { const l = []; let at = 14; while (at < b.length) { const end = at + 8 + b.readUInt32BE(at + 4); at += 8; let tick = 0; while (at < end) { let d = 0, c; do { c = b[at++]; d = d * 128 + (c & 127); } while (c & 128); tick += d; const st = b[at++]; if (st === 0xFF) { at++; at += 1 + b[at]; } else { const n = b[at++], v = st >> 5 === 6 ? 1 : b[at++]; if (st >> 4 === 9 && v) l.push([Math.round(tick / (b.readUInt16BE(12) / 4)), n].join(':')); } } } return l.sort(); };
  const a = await out('played'), b = await out('written'), midi = r => (r.midi.parts ? bytes(r.midi) : Buffer.from(r.midi.data || r.midi)); assert(want.length > 20);
  assert.deepEqual(on(await midi(b)), want.sort(), 'as written'); assert.deepEqual(on(await midi(a)), want, 'as played'); assert((await bytes(a.files[0])).equals(await bytes(b.files[0])), 'the same sound');
});
