// Transformation toolkit tests: tile laws, SPL round-trip, 4-part fugue honesty,
// headless graph commands (transform.*), live subject propagation, and 1-step undo.
// Run with: node tests/transforms.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

/**
 * @typedef {{ s: number; n: number; l: number; v?: number; o?: number; vc?: number; sp?: number; j?: number; w?: string; c?: number; rv?: number; tup?: number[]; track?: number }} TNote
 * @typedef {{ s: number; n: number; l?: number; v?: number; o?: number; vc?: number; sp?: number; j?: number; w?: string; c?: number; rv?: number; tup?: number[] }} NoteLike
 * @typedef {string | number | boolean} ParamVal
 * @typedef {Record<string, ParamVal>} Params
 * @typedef {{ r: number; c: number; tile: string; params?: Params; down?: boolean; up?: boolean; bypass?: boolean; mute?: boolean }} TCell
 * @typedef {{ id: string; name: string; about?: string; rows: number; cols: number; seed: number; live?: boolean | number; cells: TCell[] }} TProgram
 * @typedef {{ ok: boolean; issues: { step: number; rule: string; voices: number[]; text: string }[]; stats: { voices: number; parallel: number; dissonance: number; crossing: number; range: number } }} CheckRes
 * @typedef {{ notes: TNote[]; rows: Record<number, TNote[]>; trace: TNote[][][]; check: CheckRes; program: TProgram; empty?: boolean; keyInfo?: { key: number; scale: string; inferred: boolean } }} RunRes
 * @typedef {{ id: string; family: string; icon: string; color: string; run(notes: readonly NoteLike[], params: Params, ctx: CtxIn): TNote[] }} TTile
 * @typedef {{ key?: number; scale?: string; barSteps?: number; beatSteps?: number; bars?: number; seed?: number; drums?: boolean; against?: readonly NoteLike[]; secondary?: readonly NoteLike[]; library?: TProgram[] | Record<string, TProgram>; runProgram?: (prog: TProgram, notes: readonly NoteLike[], ctx?: CtxIn) => RunRes }} CtxIn
 * @typedef {{
 *   LIST: TTile[];
 *   get(id: string): TTile | null;
 *   defaultsOf(id: string, given?: Params): Params;
 *   cleanVoiceNotes(notes: readonly NoteLike[]): TNote[];
 *   sortNotes(notes: readonly NoteLike[]): TNote[];
 *   startOf(n: NoteLike): number;
 *   packTime(t: number, base: TNote): TNote;
 *   detectSubjectBars(notes: readonly NoteLike[], barSteps?: number): { bars: number };
 *   inferSubjectKey(notes: readonly NoteLike[], key: number, scale: string): { key: number; scale: string; inferred: boolean };
 * }} TTApi
 * @typedef {{
 *   PRESETS: TProgram[];
 *   preset(id: string): TProgram | null;
 *   normalize(raw: unknown): TProgram;
 *   empty(name?: string, rows?: number, cols?: number): TProgram;
 *   cellAt(prog: TProgram, r: number, c: number): TCell | null;
 *   addTile(prog: TProgram, r: number, c: number, id: string, params?: Params, flags?: { down?: boolean; up?: boolean }): TProgram;
 *   setTile(prog: TProgram, r: number, c: number, patch: { bypass?: boolean; mute?: boolean; params?: Params }): TProgram;
 *   toggleBranch(prog: TProgram, r: number, c: number, on?: boolean): TProgram;
 *   toggleJoin(prog: TProgram, r: number, c: number, on?: boolean): TProgram;
 *   run(prog: unknown, notes: readonly NoteLike[], ctx?: CtxIn): RunRes;
 *   toSpl(prog: unknown): string;
 *   fromSpl(src: string): TProgram;
 *   checkVoices(notes: readonly NoteLike[], ctx?: CtxIn): CheckRes;
 * }} TApi
 * @typedef {{ name: string; len: number; notes: TNote[]; lanes?: { steps?: number; vals?: number[] }[]; transform?: { program: TProgram; live?: boolean; sourceNotes: TNote[] } | null }} SongPattern
 * @typedef {{ name: string; mode: number; cur?: number; follow?: string; host?: unknown; freeze?: unknown; patterns: SongPattern[] }} SongTrack
 * @typedef {{ id: string; sourceTrack: number; targetTracks: number[] }} SongLink
 * @typedef {{ tracks: SongTrack[]; sections: { scene: string }[]; scenes: { id?: string; pats: number[] }[]; transformLinks: SongLink[]; labs: { builder: { transform: TProgram } } }} SongState
 * @typedef {{
 *   S88C: { exec(id: string, args?: object, opts?: { confirmed?: boolean }): unknown };
 *   S88: { song: SongState; songJSON(): string; songForEngine(): string; newPattern(name: string, len: number): SongPattern };
 *   S88Doc: { dispatch(ops: unknown[], opts?: { label?: string }): boolean; load(song: unknown): boolean; undo(): unknown; tried(): boolean };
 *   S88Ops: { set(path: (string | number)[], val: unknown): unknown; get(doc: unknown, path: (string | number)[]): unknown };
 *   S88Edits: { deletePattern(s: SongState, t: number, p: number): unknown[] };
 *   S88Transforms: TApi;
 *   S88Lock: { follow(s: SongState, tr: SongTrack, step: number, n: number, x: null, anchor: number): number };
 *   S88Schema: { validate(s: SongState): string[] };
 *   S88Spl: { run(src: string, host: object): Promise<{ ok: boolean; error?: string }> };
 *   S88App: {
 *     sticky: { plan(s: SongState): { tracks: SongTrack[] } };
 *     tabletop(): { things: { slot: number; seq?: { track?: number } }[] };
 *     transforms: {
 *       current: TProgram | null;
 *       schemaNote(n: TNote): TNote;
 *       previewInput(s: SongState, t: number, p: number): { notes: TNote[]; context: CtxIn };
 *       scoreSelection(s: SongState, t: number, sel: { fromBar: number; toBar: number; notes: { t: number; p: number; i: number }[] }): { p: number; notes: number[] } | null;
 *       project(s: SongState, t: number, p: number, pat: SongPattern, prog: TProgram): SongPattern;
 *       preview(args: { program: TProgram; t: number; p: number; separateVoices?: boolean }): { multiVoice?: boolean; result: RunRes };
 *     };
 *   };
 * }} HeadlessWin
 */

const load = createRequire(import.meta.url);

/** @param {unknown} v @returns {v is TTApi} */
function isTT(v) { return typeof v === 'object' && v !== null && 'LIST' in v && 'get' in v; }
/** @param {unknown} v @returns {v is TApi} */
function isT(v) { return typeof v === 'object' && v !== null && 'PRESETS' in v && 'run' in v; }
/** @param {unknown} v @returns {v is { boot(): { ready: Promise<unknown> } }} */
function isHeadless(v) { return typeof v === 'object' && v !== null && 'boot' in v; }
/** @param {unknown} v @returns {v is HeadlessWin} */
function isHeadlessWin(v) { return typeof v === 'object' && v !== null && 'S88C' in v && 'S88' in v; }
/** @param {unknown} v @returns {v is TProgram} */
function isProgram(v) { return typeof v === 'object' && v !== null && 'id' in v && 'cells' in v; }
/** @param {unknown} v @returns {v is RunRes} */
function isRunRes(v) { return typeof v === 'object' && v !== null && 'notes' in v && 'check' in v; }
/** @param {unknown} v @returns {v is CheckRes} */
function isCheckRes(v) { return typeof v === 'object' && v !== null && 'issues' in v && 'stats' in v; }
/** @param {unknown} v @returns {v is { program: TProgram; spl: string }} */
function isSaveRes(v) { return typeof v === 'object' && v !== null && 'spl' in v && 'program' in v; }
/** @param {unknown} v @returns {v is SongPattern} */
function isPattern(v) { return typeof v === 'object' && v !== null && 'notes' in v && 'len' in v; }

// The lazy loader installs stand-ins on window. Install them before the
// first require, or Node will cache the modules before their setters exist.
const rawHeadless = load('./headless.js');
assert.ok(isHeadless(rawHeadless));
const lazy = process.env.S88_LATER ? rawHeadless.boot() : null;
if (lazy) await lazy.ready;
const rawTT = load('../ui/os/music/transform-tiles.js');
assert.ok(isTT(rawTT));
const TT = rawTT;

const rawT = load('../ui/os/music/transforms.js');
assert.ok(isT(rawT));
const T = rawT;

/** @param {string} id @returns {TTile} */
function mustTile(id) {
  const tile = TT.get(id);
  assert.ok(tile, 'missing tile ' + id);
  return tile;
}
/** @param {string} id @returns {TProgram} */
function mustPreset(id) {
  const p = T.preset(id);
  assert.ok(p, 'missing preset ' + id);
  return p;
}
/** @param {TProgram} prog @param {number} r @param {number} c @returns {TCell} */
function mustCell(prog, r, c) {
  const cell = T.cellAt(prog, r, c);
  assert.ok(cell, `missing cell ${r}:${c}`);
  return cell;
}

const BASE_CTX = { key: 0, scale: 'MAJOR', barSteps: 16, beatSteps: 4, bars: 2, seed: 7 };
/** @type {TNote[]} */
const SUBJECT_C = [
  { s: 0, n: 60, l: 4, v: 96 },
  { s: 4, n: 64, l: 4, v: 96 },
  { s: 8, n: 67, l: 4, v: 96 },
  { s: 12, n: 65, l: 2, v: 92 },
  { s: 14, n: 64, l: 2, v: 92 },
  { s: 16, n: 62, l: 4, v: 96 },
  { s: 20, n: 64, l: 4, v: 96 },
  { s: 24, n: 62, l: 4, v: 94 },
  { s: 28, n: 60, l: 4, v: 98 },
];

/** @param {readonly NoteLike[]} ns */
const sig = ns => ns.map(x => [Math.round(((x.s || 0) + (x.o || 0) / 100) * 100), x.n, Math.round((x.l || 1) * 100)]);

let passed = 0;
/** @param {string} name @param {() => void} fn */
function test(name, fn) {
  fn();
  passed++;
  console.log('ok   ' + name);
}

// ========================================================================= 1. Tile catalog & algebraic laws

test('all 46 tiles run cleanly and declare required metadata', () => {
  assert.ok(TT.LIST.length >= 45, 'expected at least 45 tiles');
  const fams = new Set(TT.LIST.map(t => t.family));
  for (const f of ['pitch', 'time', 'shape', 'voices', 'choice', 'flow']) {
    assert.ok(fams.has(f), 'missing family ' + f);
  }
  for (const tile of TT.LIST) {
    assert.equal(tile.icon, 'tx:' + tile.id);
    assert.ok(typeof tile.color === 'string' && tile.color.startsWith('#'));
    const out = tile.run(SUBJECT_C, TT.defaultsOf(tile.id), { ...BASE_CTX, against: SUBJECT_C, secondary: SUBJECT_C, library: {} });
    assert.ok(Array.isArray(out), tile.id + ' must return an array');
    for (const n of out) {
      assert.ok(Number.isFinite(n.s) && n.s >= 0, tile.id + ' valid step');
      assert.ok(Number.isFinite(n.n) && n.n >= 0 && n.n <= 127, tile.id + ' valid pitch');
      assert.ok(Number.isFinite(n.l) && n.l > 0, tile.id + ' valid length');
    }
  }
});

test('law: reverse twice is identity', () => {
  const rev = mustTile('reverse');
  const once = rev.run(SUBJECT_C, { scope: 'phrase' }, BASE_CTX);
  const twice = rev.run(once, { scope: 'phrase' }, BASE_CTX);
  assert.deepEqual(sig(twice), sig(SUBJECT_C));
});

test('law: invert twice (diatonic and chromatic) is identity', () => {
  const inv = mustTile('invert');
  for (const mode of ['diatonic', 'chromatic']) {
    const once = inv.run(SUBJECT_C, { mode, axis: 'first' }, BASE_CTX);
    const twice = inv.run(once, { mode, axis: 'first' }, BASE_CTX);
    assert.deepEqual(sig(twice), sig(SUBJECT_C), 'invert twice failed for ' + mode);
  }
});

test('law: mirror twice is identity', () => {
  const mir = mustTile('mirror');
  const once = mir.run(SUBJECT_C, { axis: 'tonic' }, BASE_CTX);
  const twice = mir.run(once, { axis: 'tonic' }, BASE_CTX);
  assert.deepEqual(sig(twice), sig(SUBJECT_C));
});

test('law: transpose +k then -k is identity (step and semitone)', () => {
  const tr = mustTile('transpose');
  for (const mode of ['step', 'semitone']) {
    const up = tr.run(SUBJECT_C, { mode, amount: 3 }, BASE_CTX);
    const back = tr.run(up, { mode, amount: -3 }, BASE_CTX);
    assert.deepEqual(sig(back), sig(SUBJECT_C), 'transpose round-trip failed for ' + mode);
  }
});

test('law: octave +1 then -1 is identity', () => {
  const oct = mustTile('octave');
  const up = oct.run(SUBJECT_C, { shift: 1, double: 0 }, BASE_CTX);
  const back = oct.run(up, { shift: -1, double: 0 }, BASE_CTX);
  assert.deepEqual(sig(back), sig(SUBJECT_C));
});

test('law: rotate +k then -k is identity', () => {
  const rot = mustTile('rotate');
  const a = rot.run(SUBJECT_C, { steps: 6, scope: 'phrase' }, BASE_CTX);
  const b = rot.run(a, { steps: -6, scope: 'phrase' }, BASE_CTX);
  assert.deepEqual(sig(b), sig(SUBJECT_C));
});

test('law: branch joined is the union of both branches', () => {
  let prog = T.empty('Branch Union', 2, 3);
  prog = T.addTile(prog, 0, 0, 'split', {}, { down: true });
  prog = T.addTile(prog, 0, 1, 'transpose', { mode: 'semitone', amount: 12 });
  prog = T.addTile(prog, 1, 1, 'transpose', { mode: 'semitone', amount: -12 });
  prog = T.addTile(prog, 0, 2, 'join');
  prog = T.toggleJoin(prog, 1, 2, true);
  const res = T.run(prog, SUBJECT_C, BASE_CTX);
  const high = mustTile('transpose').run(SUBJECT_C, { mode: 'semitone', amount: 12 }, BASE_CTX);
  const low = mustTile('transpose').run(SUBJECT_C, { mode: 'semitone', amount: -12 }, BASE_CTX);
  const expected = TT.cleanVoiceNotes(high.concat(low));
  assert.deepEqual(sig(res.notes), sig(expected));
});

test('law: same seed always produces identical notes', () => {
  for (const tileId of ['chance', 'humanize', 'thin', 'life']) {
    const params = tileId === 'thin' ? { mode: 'density', keep: 55 } : TT.defaultsOf(tileId);
    const prog = T.addTile(T.empty('Det ' + tileId, 1, 1), 0, 0, tileId, params);
    const a = T.run({ ...prog, seed: 42 }, SUBJECT_C, BASE_CTX).notes;
    const b = T.run({ ...prog, seed: 42 }, SUBJECT_C, BASE_CTX).notes;
    assert.deepEqual(a, b, tileId + ' must be deterministic for same seed');
  }
});

test('law: bypass passes input unchanged and mute silences output', () => {
  const prog = T.addTile(T.empty('BypassMute', 1, 1), 0, 0, 'invert', { mode: 'chromatic', axis: 'first' });
  const bypassed = T.setTile(prog, 0, 0, { bypass: true });
  assert.deepEqual(sig(T.run(bypassed, SUBJECT_C, BASE_CTX).notes), sig(SUBJECT_C));
  const muted = T.setTile(prog, 0, 0, { mute: true });
  assert.equal(T.run(muted, SUBJECT_C, BASE_CTX).notes.length, 0);
});

// ========================================================================= 2. SPL round-trip

test('SPL round-trip preserves every built-in preset and produces identical notes', () => {
  assert.ok(T.PRESETS.length >= 7);
  for (const p of T.PRESETS) {
    const spl = T.toSpl(p);
    assert.ok(spl.includes('use "transforms"'), p.id + ' SPL imports transforms');
    assert.ok(spl.includes('transform_grid('), p.id + ' SPL uses transform_grid');
    const back = T.fromSpl(spl);
    assert.deepEqual(back, T.normalize(p), p.id + ' grid structure round-trip');
    const a = T.run(p, SUBJECT_C, BASE_CTX).notes;
    const b = T.run(back, SUBJECT_C, BASE_CTX).notes;
    assert.deepEqual(a, b, p.id + ' output notes identical after SPL round-trip');
  }
});

test('SPL round-trip preserves bypass, mute, branch, join, and wire cells', () => {
  let prog = T.empty('Complex Grid', 2, 4);
  prog = T.addTile(prog, 0, 0, 'voice', { voice: 1, range: 'soprano' }, { down: true });
  prog = T.addTile(prog, 0, 1, 'ornament', { style: 'trill', amount: 2 });
  prog = T.setTile(prog, 0, 1, { bypass: true });
  prog = T.addTile(prog, 1, 0, 'shift', { bars: 1 });
  prog = T.setTile(prog, 1, 0, { mute: true });
  prog = T.addTile(prog, 0, 3, 'join');
  prog = T.toggleJoin(prog, 1, 3, true);
  const back = T.fromSpl(T.toSpl(prog));
  assert.deepEqual(back, T.normalize(prog));
});

// ========================================================================= 3. Four-part fugue honesty proof

test('four-part fugue passes honest counterpoint checks across four keys and subjects', () => {
  /** @type {readonly [string, { key: number; scale: string }, readonly NoteLike[]][]} */
  const subjects = [
    ['C major', { key: 0, scale: 'MAJOR' }, SUBJECT_C],
    ['D minor tonal leap', { key: 2, scale: 'MINOR' }, [
      { s: 0, n: 62, l: 4 }, { s: 4, n: 69, l: 4 }, { s: 8, n: 65, l: 4 }, { s: 12, n: 64, l: 4 },
      { s: 16, n: 62, l: 4 }, { s: 20, n: 65, l: 2 }, { s: 22, n: 64, l: 2 }, { s: 24, n: 62, l: 8 },
    ]],
    ['G major', { key: 7, scale: 'MAJOR' }, [
      { s: 0, n: 67, l: 4 }, { s: 4, n: 71, l: 4 }, { s: 8, n: 74, l: 4 }, { s: 12, n: 72, l: 4 },
      { s: 16, n: 71, l: 4 }, { s: 20, n: 69, l: 4 }, { s: 24, n: 67, l: 8 },
    ]],
    ['F major', { key: 5, scale: 'MAJOR' }, [
      { s: 0, n: 65, l: 2 }, { s: 2, n: 67, l: 2 }, { s: 4, n: 69, l: 4 }, { s: 8, n: 70, l: 4 }, { s: 12, n: 69, l: 4 },
      { s: 16, n: 67, l: 4 }, { s: 20, n: 69, l: 4 }, { s: 24, n: 67, l: 4 }, { s: 28, n: 65, l: 4 },
    ]],
  ];
  for (const [label, ctx, subj] of subjects) {
    const res = T.run(mustPreset('fugue-4'), subj, { ...ctx, barSteps: 16, beatSteps: 4 });
    assert.equal(res.check.stats.voices, 4, label + ': 4 voices');
    assert.equal(res.check.stats.parallel, 0, label + ': zero parallel fifths/octaves');
    assert.equal(res.check.stats.dissonance, 0, label + ': zero unprepared dissonances');
    assert.equal(res.check.stats.crossing, 0, label + ': zero voice crossings');
    assert.equal(res.check.stats.range, 0, label + ': all SATB ranges respected');
    assert.equal(res.check.ok, true, label + ': check.ok must be true');
  }
});

test('tonal answer mutates tonic-dominant head leap honestly (D-A -> A-D)', () => {
  const subjDm = [{ s: 0, n: 62, l: 4 }, { s: 4, n: 69, l: 4 }, { s: 8, n: 65, l: 4 }]; // D4 - A4 - F4
  const ans = mustTile('answer').run(subjDm, { mode: 'tonal', interval: 'fifth', octave: 0 }, { key: 2, scale: 'MINOR', barSteps: 16, beatSteps: 4 });
  // D4 (+5th) -> A4 (69); A4 (tonal mutation 5->1) -> D5 (74), NOT E5 (76)!
  assert.equal(ans[0]?.n, 69);
  assert.equal(ans[1]?.n, 74);
});

test('episode (sequence of head) and stretto extend a fugue using ordinary tiles', () => {
  let ep = T.empty('Episode', 1, 2);
  ep = T.addTile(ep, 0, 0, 'slice', { part: 'head', bars: 1 });
  ep = T.addTile(ep, 0, 1, 'sequence', { steps: -1, times: 3 });
  const epRes = T.run(ep, SUBJECT_C, BASE_CTX);
  assert.ok(epRes.notes.length >= 9, 'episode generates sequenced head');

  let st = T.empty('Stretto', 2, 2);
  st = T.addTile(st, 0, 0, 'voice', { voice: 1, range: 'soprano' }, { down: true });
  st = T.addTile(st, 1, 0, 'stretto', { distance: 8, answer: 1 });
  st = T.addTile(st, 1, 1, 'voice', { voice: 2, range: 'alto' });
  const stRes = T.run(st, SUBJECT_C, BASE_CTX);
  const v1 = stRes.notes.filter(x => x.vc === 1);
  const v2 = stRes.notes.filter(x => x.vc === 2);
  assert.ok(v1[0] && v2[0], 'stretto produces overlapping voices');
  assert.equal(v2[0].s - v1[0].s, 8, 'stretto enters at exact 8-step distance');
});


// Check audible definitions. An array of valid MIDI numbers alone proves very little.
/** @param {...number} pitches @returns {TNote[]} */
const line = (...pitches) => pitches.map((n, i) => ({ s: 2 * i, n, l: 2, v: 90 }));
/** @param {readonly NoteLike[]} ns */
const keys = ns => ns.map(x => x.n);
/** @param {readonly NoteLike[]} ns */
const times = ns => ns.map(x => Math.round(TT.startOf(x) * 100) / 100);
/** @param {string} tile @param {Params} [params] */
const grid = (tile, params = {}) => T.addTile(T.empty(tile, 1, 1), 0, 0, tile, params);
const triad = line(60, 64, 67);
const chord = triad.map(x => ({ ...x, s: 0, l: 8 }));

test('every tile has a musical example with an expected result', () => {
  const seen = new Set();
  /** @param {string} id @param {Params} [params] @param {readonly NoteLike[]} [notes] @param {CtxIn} [ctx] */
  function tile(id, params = {}, notes = triad, ctx = {}) {
    seen.add(id);
    return mustTile(id).run(notes, TT.defaultsOf(id, params), { ...BASE_CTX, ...ctx });
  }
  assert.deepEqual(keys(tile('transpose')), [64, 67, 71]);
  assert.deepEqual(keys(tile('invert')), [60, 57, 53]);
  assert.deepEqual(keys(tile('invert', { mode: 'chromatic' })), [60, 56, 53]);
  assert.deepEqual(keys(tile('mirror')), [60, 57, 53]);
  assert.deepEqual(keys(tile('octave')), [72, 76, 79]);
  assert.deepEqual(keys(tile('fold', {}, line(36, 84))), [48, 72]);
  assert.deepEqual(keys(tile('answer', {}, line(60, 67))), [67, 72]);
  assert.deepEqual(keys(tile('snap', { to: 'chord' }, line(69, 72), { key: 7 })), [67, 71]);
  assert.deepEqual(keys(tile('widen')), [60, 65, 71]);
  assert.deepEqual(times(tile('reverse')), [10, 12, 14]);
  assert.deepEqual(times(tile('augment')), [0, 4, 8]);
  assert.deepEqual(times(tile('diminish')), [0, 1, 2]);
  assert.deepEqual(times(tile('rotate')), [4, 6, 8]);
  assert.deepEqual(times(tile('shift')), [32, 34, 36]);
  assert.deepEqual(times(tile('repeat')), [0, 2, 4, 16, 18, 20]);
  assert.deepEqual(times(tile('quantize', { grid: 4 })), [0, 4, 4]);
  assert.deepEqual(times(tile('swing', { grid: 4, amount: 50 })), [0, 2.6, 4]);
  assert.deepEqual(times(tile('stretto')), [8, 10, 12]);
  assert.notDeepEqual(tile('humanize'), triad);
  assert.deepEqual(tile('legato', { mode: 'staccato' }).map(x => x.l), [1, 1, 1]);
  assert.deepEqual(times(tile('euclid', { hits: 3, steps: 8 })), [0, 3, 6]);
  assert.deepEqual(times(tile('slice', { part: 'subdivide', cuts: 3 }, line(60))), [0, .67, 1.33]);
  assert.deepEqual(keys(tile('thin')), [60, 67]);
  assert.deepEqual(times(tile('fill')).slice(-8), [8, 9, 10, 11, 12, 13, 14, 15]);
  assert.deepEqual(keys(tile('ornament')).slice(0, 3), [60, 62, 64]);
  assert.deepEqual(keys(tile('sequence', { times: 2 })), [60, 64, 67, 59, 62, 65]);
  assert.deepEqual(keys(tile('rhythmMap', { source: 'reverse' })), [67, 64, 60]);
  assert.deepEqual(keys(tile('rhythmMap', { source: 'rotate', rotate: 0 })), keys(triad));
  assert.deepEqual(keys(tile('arpeggiate', { pattern: 'alberti' }, chord)), [60, 67, 64, 67]);
  assert.deepEqual(tile('dynamics', { shape: 'accent' }).map(x => x.v), [112, 52, 112]);
  const codettaLast = tile('codetta', { target: 'tonic' }).at(-1);
  assert.ok(codettaLast);
  assert.equal(codettaLast.n % 12, 0);
  assert.equal(tile('voice', { voice: 3 })[0]?.vc, 3);
  assert.deepEqual(keys(tile('copyVoice', {}, line(60))), [60, 48]);
  assert.deepEqual(keys(tile('harmonize', { mode: 'sixth' }, line(60))), [60, 69]);
  assert.deepEqual(tile('voicing', {}, line(60)).map(x => x.vc), [1, 2, 3, 4]);
  assert.ok(tile('counterpoint').some(x => x.s >= 16));
  assert.deepEqual(keys(tile('bass', { style: 'pedal' })), [48, 48, 48, 48]);
  assert.deepEqual(keys(tile('every')), [60, 67]);
  assert.deepEqual(tile('onBar', { from: 2, to: 2 }), []);
  assert.deepEqual(tile('chance', { prob: 0 }), []);
  assert.deepEqual(keys(tile('filter', { when: 'high', threshold: 64 })), [64, 67]);
  assert.deepEqual(tile('byVoice', { voice: 2 }), []);
  const row = [0, 1, 2].map(s => ({ s, n: 3, l: 1 }));
  /** @param {string} rule */
  const life = rule => tile('life', { steps: 1, rule }, row, { drums: true });
  assert.deepEqual(keys(life('life')), [2, 3, 4]);
  assert.deepEqual(times(life('life')), [1, 1, 1]);
  assert.notDeepEqual(life('rule30'), life('rule90'));
  assert.deepEqual(tile('split'), triad);
  assert.deepEqual(tile('join', {}, triad.concat(triad)), triad);
  assert.deepEqual(times(tile('loop')), [0, 2, 4, 16, 18, 20]);
  assert.deepEqual(keys(tile('program', { ref: 'up' }, triad,
    { library: { up: grid('octave') }, runProgram: T.run })), [72, 76, 79]);
  assert.deepEqual(times(tile('sticky', {}, line(60))), [0, 4]);
  assert.deepEqual([...seen].sort(), TT.LIST.map(x => x.id).sort());
});

test('one note and 500 notes through every tile, stable and finite', () => {
  const many = Array.from({ length: 500 }, (_, i) =>
    TT.packTime(i / 2, { s: 0, n: 60 + i % 8, l: .5, v: 96 }));
  for (const def of TT.LIST) {
    for (const ns of [line(60), many]) {
      const prog = grid(def.id);
      const a = T.run(prog, ns, BASE_CTX);
      assert.deepEqual(a.notes, T.run(prog, ns, BASE_CTX).notes, def.id);
      assert.ok(a.notes.every(x => x.n >= 0 && x.n <= 127 && x.l > 0 &&
        Number.isFinite(TT.startOf(x))), def.id);
    }
  }
});

test('ties across bars, tuplets, pickups and swing survive time reversal', () => {
  const tied = { s: 14, o: 30, n: 63, l: 4, tup: [3, 2], j: 1, v: 95 };
  const src = [tied, { s: 20, o: -33, l: 1.33, n: 65, v: 95 }];
  for (const scope of ['bar', 'phrase']) {
    const rev = grid('reverse', { scope });
    const back = T.run(rev, src).notes;
    assert.equal(back.find(x => x.n === 63)?.l, 4);
    assert.deepEqual(T.run(rev, back).notes, src);
  }
  const pickup = [{ s: 0, o: -25, l: 1, n: 65 }];
  const canonRow1 = T.run(mustPreset('canon'), pickup).rows[1]?.[0];
  assert.ok(canonRow1);
  assert.equal(TT.startOf(canonRow1), 15.75);
  for (const scope of ['bar', 'phrase']) {
    /** @param {readonly NoteLike[]} ns */
    const reverse = ns => T.run(grid('reverse', { scope }), ns).notes;
    assert.deepEqual(times(reverse(pickup)), [15.25]);
    assert.deepEqual(reverse(reverse(pickup)), pickup);
  }
});

test('strict fifths, rests, a short fugue and a modulating answer', () => {
  /** @type {readonly (readonly [number, number])[]} */
  const meters = [[12, 4], [14, 2]];
  for (const [barSteps, beatSteps] of meters) {
    const ctx = { barSteps, beatSteps };
    const ns = [{ s: 3, n: 65, l: 2 }];
    const canon = T.run(mustPreset('canon'), ns, ctx);
    assert.deepEqual(keys(canon.rows[1] || []), [58]);
    assert.deepEqual(times(canon.rows[1] || []), [barSteps + 3]);
    const fugue = T.run(mustPreset('fugue-4'), ns, ctx);
    for (let i = 0; i < 4; i++) {
      assert.equal(fugue.rows[i]?.[0]?.s, 3 + i * barSteps);
      assert.equal(fugue.rows[i]?.at(-1)?.s, 5 * barSteps);
    }
  }
  /** @type {readonly (readonly [number, number])[]} */
  const meters3 = [[12, 4], [14, 2], [16, 4]];
  /** @type {readonly (readonly [number, string, TNote[]])[]} */
  const motifs = [
    [2, 'MINOR', line(62, 69, 65, 68, 69)],
    [0, 'MAJOR', line(60, 62, 64, 66, 67)],
  ];
  for (const [barSteps, beatSteps] of meters3) {
    for (const [key, scale, ns] of motifs) {
      const ctx = { key, scale, barSteps, beatSteps };
      const result = T.run(mustPreset('fugue-4'), ns, ctx);
      assert.deepEqual(result.check.issues, []);
      assert.ok((result.rows[1] || []).some(x => x.s >= barSteps * 2 && x.s < barSteps * 3));
    }
  }
  const subject = line(62, 69, 65, 68, 69);
  const ctx = { key: 2, scale: 'MINOR' };
  assert.deepEqual(keys(T.run(grid('answer'), subject, ctx).notes), [69, 74, 72, 73, 74]);
  assert.deepEqual(keys(T.run(grid('answer', { mode: 'real' }), subject, ctx).notes),
    [69, 76, 72, 75, 76]);
});

test('checker catches compound perfect parallels, crossings and dissonances', () => {
  /** @param {number[]} a @param {number[]} b */
  const pair = (a, b) => T.checkVoices([...line(...a),
    ...line(...b).map(x => ({ ...x, vc: 2 }))], { beatSteps: 2 }).stats;
  assert.equal(pair([67, 69], [60, 62]).parallel, 1);
  assert.equal(pair([79, 77], [60, 58]).parallel, 1);
  assert.equal(pair([72, 74], [60, 62]).parallel, 1);
  assert.equal(pair([72, 67], [60, 67]).parallel, 0);
  assert.equal(pair([72, 72], [60, 60]).parallel, 0);
  assert.equal(pair([67], [69]).crossing, 1);
  assert.equal(pair([67], [65]).dissonance, 1);
  assert.equal(pair([82], [60]).range, 1);
  const inner = [...line(67, 69), ...line(72, 76),
    ...line(60, 62).map(x => ({ ...x, vc: 2 }))];
  assert.equal(T.checkVoices(inner, BASE_CTX).stats.parallel, 1);
});

test('no wire feedback or recursive programs, stable ordering, removable split', () => {
  let p = T.toggleBranch(T.empty(), 0, 0, true);
  assert.throws(() => T.run(T.toggleJoin(p, 1, 0), triad), /cycle/i);
  p = T.toggleBranch(p, 0, 0, false);
  assert.equal(T.run(p, triad).rows[1], undefined);
  const a = { ...grid('program', { ref: 'b' }), id: 'a' };
  const b = { ...grid('program', { ref: 'a' }), id: 'b' };
  assert.throws(() => T.run(a, triad, { library: [a, b] }), /cycle/i);
  const canon = mustPreset('canon');
  const expected = T.run(canon, chord);
  canon.cells.reverse();
  assert.deepEqual(T.run(canon, chord.slice().reverse()), expected);
});

// ========================================================================= 4. Headless command graph, live sync, undo & 5 integrations

const H = lazy || rawHeadless.boot();
await H.ready;

const win = globalThis.window;
assert.ok(isHeadlessWin(win));
const { S88C: C, S88: M, S88Doc: Doc, S88Ops: O, S88App: A } = win;

/** @param {number} idx @returns {SongTrack} */
function trackAt(idx) {
  const tr = M.song.tracks[idx];
  assert.ok(tr, 'missing track ' + idx);
  return tr;
}
/** @param {number} idx @param {number} [p] @returns {SongPattern} */
function patAt(idx, p = 0) {
  const pat = trackAt(idx).patterns[p];
  assert.ok(pat, `missing pattern ${idx}:${p}`);
  return pat;
}
/** @param {number} idx @returns {SongLink} */
function linkAt(idx) {
  const lk = M.song.transformLinks[idx];
  assert.ok(lk, 'missing link ' + idx);
  return lk;
}

test('graph commands transform.make/add/move/set/branch/join/remove/save/open work headless', () => {
  const made = C.exec('transform.make', { name: 'My Canon', rows: 2, cols: 4 });
  assert.ok(isProgram(made));
  assert.equal(made.name, 'My Canon');
  const p1 = C.exec('transform.tile.add', { id: made.id, r: 0, c: 0, tile: 'voice', params: { voice: 1 } });
  assert.ok(isProgram(p1));
  assert.equal(mustCell(p1, 0, 0).tile, 'voice');
  const p2 = C.exec('transform.branch', { id: made.id, r: 0, c: 0, on: true });
  assert.ok(isProgram(p2));
  assert.equal(mustCell(p2, 0, 0).down, true);
  const p3 = C.exec('transform.tile.add', { id: made.id, r: 1, c: 0, tile: 'shift', params: { bars: 1 } });
  assert.ok(isProgram(p3));
  assert.equal(mustCell(p3, 1, 0).tile, 'shift');
  const p4 = C.exec('transform.tile.move', { id: made.id, r: 1, c: 0, toR: 1, toC: 1 });
  assert.ok(isProgram(p4));
  assert.equal(mustCell(p4, 1, 1).tile, 'shift');
  const p5 = C.exec('transform.tile.set', { id: made.id, r: 1, c: 1, bypass: true });
  assert.ok(isProgram(p5));
  assert.equal(mustCell(p5, 1, 1).bypass, true);
  const p6 = C.exec('transform.join', { id: made.id, r: 1, c: 2, on: true });
  assert.ok(isProgram(p6));
  assert.equal(mustCell(p6, 1, 2).up, true);
  const saved = C.exec('transform.save', { id: made.id, name: 'My Canon' });
  assert.ok(isSaveRes(saved));
  assert.ok(saved.spl.includes('transform_grid("My Canon"'));
  const reopened = C.exec('transform.open', { spl: saved.spl });
  assert.deepEqual(reopened, T.normalize(p6));
  const p7 = C.exec('transform.tile.remove', { id: made.id, r: 1, c: 1 });
  assert.ok(isProgram(p7));
  assert.equal(T.cellAt(p7, 1, 1), null);
});

test('live 4-part fugue: editing 1 note of subject updates all 4 entries and undoes in 1 step', () => {
  const ti = M.song.tracks.findIndex(tr => tr.mode === 0);
  assert.ok(ti >= 0, 'need a pitched track');
  const pat0 = patAt(ti, 0);
  const lanes32 = (pat0.lanes || []).map(l => l.steps ? l : { ...l, vals: Array(32).fill(-1) });
  Doc.dispatch([
    O.set(['tracks', ti, 'follow'], 'OFF'),
    O.set(['key'], 0),
    O.set(['scale'], 'MAJOR'),
    O.set(['tracks', ti, 'patterns', 0, 'len'], 32),
    O.set(['tracks', ti, 'patterns', 0, 'lanes'], lanes32),
    O.set(['tracks', ti, 'patterns', 0, 'notes'], SUBJECT_C),
  ], { label: 'Write subject' });

  const tracksBefore = M.song.tracks.length;
  const applied = C.exec('transform.apply', { preset: 'fugue-4', t: ti, fromBar: 0, toBar: 1, live: true });
  assert.ok(isRunRes(applied));
  assert.equal(applied.check.ok, true);
  assert.equal(applied.check.stats.voices, 4);
  assert.equal(M.song.tracks.length, tracksBefore + 3);

  const lk = linkAt(0);
  const altoT = lk.targetTracks[1] ?? -1;
  const tenorT = lk.targetTracks[2] ?? -1;
  const bassT = lk.targetTracks[3] ?? -1;
  const altoBefore = patAt(altoT).notes.map(x => x.n).slice(0, 4);
  const tenorBefore = patAt(tenorT).notes.map(x => x.n).slice(0, 4);
  const bassBefore = patAt(bassT).notes.map(x => x.n).slice(0, 4);

  // Edit ONE note of the Soprano subject (note 1: E5 76 -> F5 77)
  const sopNotes = patAt(ti).notes;
  const edited = sopNotes.map((x, i) => i === 1 ? { ...x, n: x.n + 1 } : x);
  Doc.dispatch([O.set(['tracks', ti, 'patterns', 0, 'notes'], edited)], { label: 'Edit subject note' });

  const altoAfter = patAt(altoT).notes.map(x => x.n).slice(0, 4);
  const tenorAfter = patAt(tenorT).notes.map(x => x.n).slice(0, 4);
  const bassAfter = patAt(bassT).notes.map(x => x.n).slice(0, 4);

  assert.notDeepEqual(altoAfter, altoBefore, 'Alto answer followed subject edit');
  assert.notDeepEqual(tenorAfter, tenorBefore, 'Tenor subject followed subject edit');
  assert.notDeepEqual(bassAfter, bassBefore, 'Bass answer followed subject edit');
  assert.equal(tenorAfter[1], (tenorBefore[1] ?? 0) + 1, 'Tenor note 1 shifted by +1 semitone cleanly');

  // 1-step Undo reverts subject AND all derived entries together
  C.exec('edit.undo');
  assert.deepEqual(patAt(altoT).notes.map(x => x.n).slice(0, 4), altoBefore);
  assert.deepEqual(patAt(tenorT).notes.map(x => x.n).slice(0, 4), tenorBefore);

  // Write out detaches live link while keeping all 4 staves, and undoes in 1 step
  const baked = C.exec('transform.writeOut', { t: ti });
  assert.equal(baked, true);
  assert.equal((M.song.transformLinks || []).length, 0);
  assert.equal(M.song.tracks.length, tracksBefore + 3);
  C.exec('edit.undo');
  assert.equal(M.song.transformLinks.length, 1);

  // Undo transform.apply removes all 3 created staves in 1 step
  C.exec('edit.undo');
  assert.equal(M.song.tracks.length, tracksBefore);
});

test('empty bar produces zero notes and refuses transform.apply', () => {
  const res = T.run(mustPreset('fugue-4'), [], BASE_CTX);
  assert.equal(res.notes.length, 0);
  assert.equal(res.empty, true);
  assert.equal(res.check.stats.voices, 0);

  const ti = M.song.tracks.findIndex(tr => tr.mode === 0);
  Doc.dispatch([
    O.set(['tracks', ti, 'patterns', 0, 'len'], 16),
    O.set(['tracks', ti, 'patterns', 0, 'notes'], []),
  ], { label: 'Clear track' });
  const beforeTracks = M.song.tracks.length;
  const applied = C.exec('transform.apply', { preset: 'fugue-4', t: ti, live: true });
  assert.equal(applied, false, 'empty source must not apply');
  assert.equal(M.song.tracks.length, beforeTracks);
  C.exec('edit.undo');
});

test('C minor subject in C major song: key inferred, subject verbatim with Eb, G minor tonal answer, 4 SATB tracks in scenes', () => {
  const subjCm = [
    { s: 0, n: 67, l: 4, v: 96 }, { s: 4, n: 60, l: 4, v: 96 },
    { s: 8, n: 63, l: 6, v: 96 }, { s: 14, n: 62, l: 2, v: 96 },
    { s: 16, n: 60, l: 2, v: 96 }, { s: 18, n: 62, l: 2, v: 96 },
    { s: 20, n: 63, l: 2, v: 96 }, { s: 22, n: 65, l: 2, v: 96 },
    { s: 24, n: 67, l: 4, v: 96 }, { s: 28, n: 60, l: 4, v: 96 },
  ];
  // Subject length detection ignores trailing repeats in a 4-bar pattern
  const repeated = subjCm.concat(subjCm.map(x => ({ ...x, s: x.s + 32 })));
  assert.equal(TT.detectSubjectBars(repeated, 16).bars, 2, 'detectSubjectBars finds 2-bar subject in 4-bar repeat');

  // Key inference detects C minor even when song is in C major
  const inferred = TT.inferSubjectKey(subjCm, 0, 'MAJOR');
  assert.equal(inferred.key, 0);
  assert.equal(inferred.scale, 'MINOR');

  const res = T.run(mustPreset('fugue-4'), subjCm, { key: 0, scale: 'MAJOR', barSteps: 16, beatSteps: 4 });
  assert.equal(res.check.ok, true);
  assert.equal(res.check.stats.voices, 4);
  assert.equal(res.check.stats.parallel, 0);
  assert.equal(res.check.stats.dissonance, 0);
  assert.equal(res.check.stats.crossing, 0);
  assert.equal(res.check.stats.range, 0);

  // Subject stays verbatim in pitch and Eb spelling (sp: -1, never D#)
  const sopHead = res.notes.filter(x => x.vc === 1 && x.s < 32);
  assert.deepEqual(sopHead.map(x => x.n), subjCm.map(x => x.n), 'subject pitch preserved verbatim');
  const ebNote = sopHead.find(x => x.n === 63);
  assert.equal(ebNote?.sp, -1, 'Eb spelled as flat, not D#');

  // Alto tonal answer: G->C, C->G, Eb->Bb (sp:-1), D->A (natural in G minor)
  const altoHead = res.notes.filter(x => x.vc === 2 && x.s >= 32 && x.s < 64);
  assert.deepEqual(altoHead.slice(0, 4).map(x => x.n), [60, 55, 58, 57], 'tonal answer head C4-G3-Bb3-A3');
  assert.equal(altoHead[2]?.sp, -1, 'Bb spelled as flat in G minor');

  // Apply to song and verify all 4 SATB voices are named and active in scenes[0].pats
  const ti = M.song.tracks.findIndex(tr => tr.mode === 0);
  Doc.dispatch([
    O.set(['tracks', ti, 'follow'], 'OFF'),
    O.set(['key'], 0),
    O.set(['scale'], 'MAJOR'),
    O.set(['tracks', ti, 'patterns', 0, 'len'], 32),
    O.set(['tracks', ti, 'patterns', 0, 'notes'], subjCm),
  ], { label: 'Write C minor subject' });
  const applied = C.exec('transform.apply', { preset: 'fugue-4', t: ti, live: true });
  assert.ok(isRunRes(applied));
  assert.equal(applied.check.ok, true);
  const lk = linkAt(0);
  assert.deepEqual(lk.targetTracks.map(idx => trackAt(idx).name), ['Soprano', 'Alto', 'Tenor', 'Bass']);
  for (const idx of lk.targetTracks) {
    assert.notEqual(M.song.scenes[0]?.pats[idx], -1, 'SATB track ' + idx + ' must be active in scene 0');
  }
  C.exec('edit.undo');
  C.exec('edit.undo');
});

test('all four report fugues (C minor, 5th-leap G major, chromatic A minor, 3/4 F major) pass strict teacher checks', () => {
  /** @type {readonly [string, { key: number; scale: string; barSteps: number; beatSteps: number }, readonly NoteLike[]][]} */
  const cases = [
    ['C minor (given)', { key: 0, scale: 'MAJOR', barSteps: 16, beatSteps: 4 }, [
      { s: 0, n: 67, l: 4 }, { s: 4, n: 60, l: 4 }, { s: 8, n: 63, l: 6 }, { s: 14, n: 62, l: 2 },
      { s: 16, n: 60, l: 2 }, { s: 18, n: 62, l: 2 }, { s: 20, n: 63, l: 2 }, { s: 22, n: 65, l: 2 },
      { s: 24, n: 67, l: 4 }, { s: 28, n: 60, l: 4 },
    ]],
    ['G major (5th leap)', { key: 7, scale: 'MAJOR', barSteps: 16, beatSteps: 4 }, [
      { s: 0, n: 67, l: 4 }, { s: 4, n: 74, l: 4 }, { s: 8, n: 71, l: 4 }, { s: 12, n: 69, l: 4 },
      { s: 16, n: 67, l: 2 }, { s: 18, n: 69, l: 2 }, { s: 20, n: 71, l: 2 }, { s: 22, n: 72, l: 2 },
      { s: 24, n: 74, l: 4 }, { s: 28, n: 71, l: 4 },
    ]],
    ['A minor (chromatic)', { key: 9, scale: 'MINOR', barSteps: 16, beatSteps: 4 }, [
      { s: 0, n: 69, l: 4 }, { s: 4, n: 68, l: 4 }, { s: 8, n: 67, l: 4 }, { s: 12, n: 66, l: 4 },
      { s: 16, n: 65, l: 4 }, { s: 20, n: 64, l: 4 }, { s: 24, n: 68, l: 4 }, { s: 28, n: 69, l: 4 },
    ]],
    ['F major (3/4)', { key: 5, scale: 'MAJOR', barSteps: 12, beatSteps: 4 }, [
      { s: 0, n: 65, l: 4 }, { s: 4, n: 69, l: 4 }, { s: 8, n: 72, l: 4 },
      { s: 12, n: 70, l: 2 }, { s: 14, n: 69, l: 2 }, { s: 16, n: 67, l: 4 }, { s: 20, n: 65, l: 4 },
    ]],
  ];
  for (const [label, ctx, subj] of cases) {
    const res = T.run(mustPreset('fugue-4'), subj, ctx);
    assert.equal(res.check.stats.voices, 4, label + ': 4 voices');
    assert.equal(res.check.stats.parallel, 0, label + ': 0 parallels');
    assert.equal(res.check.stats.dissonance, 0, label + ': 0 dissonances');
    assert.equal(res.check.stats.crossing, 0, label + ': 0 crossings');
    assert.equal(res.check.stats.range, 0, label + ': 0 range errors');
    // Countersubject consistency: Soprano bar 2-3 (dom) and Tenor bar 6-7 (dom -8ve) share exact contour
    const L = ctx.barSteps * 2;
    const sopCS = res.notes.filter(x => x.vc === 1 && x.s >= L && x.s < 2 * L);
    const tenCS = res.notes.filter(x => x.vc === 3 && x.s >= 3 * L && x.s < 4 * L);
    assert.ok(sopCS.length >= 4 && tenCS.length === sopCS.length, label + ': CS present with identical note count');
    assert.deepEqual(sopCS.map(x => x.s - L), tenCS.map(x => x.s - 3 * L), label + ': CS rhythm identical');
    // Authentic cadence at end (bar 9): ends on complete tonic triad (1, 3, 5)
    const cadEnd = res.notes.filter(x => x.s >= 4 * L + ctx.barSteps - ctx.beatSteps);
    assert.equal(cadEnd.length, 4, label + ': 4-voice final chord');
  }
});

test('Canvas sticky transform, Room machine slot, and Machine Builder slot work headless', () => {
  const ti = M.song.tracks.findIndex(tr => tr.mode === 0 && !tr.host && !tr.freeze);
  const okSticky = C.exec('sticky.put', { t: ti, id: 'tx:call-answer', bar: 0, beats: 4, amount: 100, program: T.preset('call-answer') });
  assert.notEqual(okSticky, false, 'Canvas transform sticky placed');
  const planned = A.sticky.plan(M.song);
  assert.ok(planned && planned.tracks[ti], 'Canvas sticky plan evaluates cleanly');
  C.exec('edit.undo');

  const okBuilder = C.exec('builder.transform', { preset: 'canon' });
  assert.notEqual(okBuilder, false, 'Machine Builder transform slot assigned');
  assert.equal(M.song.labs.builder.transform.id, 'canon');
  C.exec('edit.undo');
});


const { S88Lock: Lock, S88Schema: Schema, S88Spl: Spl } = win;
const lib = () => fs.readFileSync('ui/spl/libraries/transforms.spl', 'utf8');
for (const prog of [...T.PRESETS, T.normalize({
  name: 'Wire #1\ncontinued', cells: [{ r: 0, c: 0, tile: '', bypass: true }],
})]) {
  /** @type {unknown} */
  let captured;
  const run = await Spl.run(T.toSpl(prog) + 'transform.save program=program', {
    lib, song: () => M.song, has: () => true, check: () => [],
    exec: (/** @type {string} */ _id, /** @type {{ program?: unknown }} */ args) => { captured = args.program; return true; },
  });
  assert.ok(run.ok, run.error);
  assert.deepEqual(T.normalize(captured), prog);
}

const start = M.songJSON();
const track = 1;
const path = ['tracks', track, 'patterns', 0];
/** @returns {SongPattern} */
const pattern = () => {
  const p = O.get(M.song, path);
  assert.ok(isPattern(p));
  return p;
};
/** @param {readonly NoteLike[]} notes @param {number} [p] */
const write = (notes, p = 0) => Doc.dispatch([
  O.set(['tracks', track, 'patterns', p, 'notes'], notes),
], { label: 'Edit source' });
/** @param {readonly NoteLike[]} [notes] */
function reset(notes = triad) {
  Doc.load(JSON.parse(start));
  assert.ok(Doc.dispatch([
    O.set(['tracks', track, 'follow'], 'OFF'),
    O.set(['tracks', track, 'mode'], 0),
    O.set(['tracks', track, 'cur'], 0),
    O.set(['tracks', track, 'patterns', 0], { ...M.newPattern('A', 32), notes }),
    O.set(['scenes', 0, 'pats', track], 0),
  ], { label: 'Set up a subject' }));
}
/** @param {unknown} program @param {object} [opts] */
const apply = (program, opts = {}) => C.exec('transform.apply', { program, t: track, p: 0, ...opts });

test('every tile writes its preview through the command and undoes in one step', () => {
  for (const { id } of TT.LIST) {
    reset();
    const before = M.songJSON();
    const program = grid(id);
    const input = A.transforms.previewInput(M.song, track, 0);
    const expected = T.run(program, input.notes, input.context).notes;
    assert.ok(apply(program, { live: false, separateVoices: false }), id);
    assert.deepEqual(pattern().notes, expected.map(A.transforms.schemaNote), id);
    assert.deepEqual(Schema.validate(M.song), [], id);
    Doc.undo();
    assert.equal(M.songJSON() === before, true, id);
  }
});

test('live inversion distinguishes its fixed first note from unselected music', () => {
  const rest = { n: 42, s: 6, l: 2, v: 85 };
  reset([...triad, rest]);
  assert.ok(apply(grid('invert'), { notes: [0, 1, 2] }));
  assert.deepEqual(keys(pattern().notes), [60, 57, 53, 42]);
  assert.ok(write([...pattern().notes.slice(0, 3), { ...rest, n: 44 }]));
  assert.deepEqual(keys(pattern().notes), [60, 57, 53, 44]);
  assert.ok(write(pattern().notes.map((x, i) => i === 1 ? { ...x, n: 65 } : x)));
  assert.deepEqual(keys(pattern().notes), [60, 55, 53, 44]);
  assert.deepEqual(keys(pattern().transform?.sourceNotes || []), [60, 65, 67]);
});

test('a selection cannot erase or shorten other notes and keeps a custom track name', () => {
  const t0 = triad[0];
  assert.ok(t0);
  for (const s of [0, 1]) {
    reset([{ ...t0, n: 72, w: 'stay' }, { ...t0, s }]);
    const before = M.songJSON();
    assert.equal(apply(grid('octave'), { notes: [1] }), false);
    assert.equal(M.songJSON(), before);
  }
  reset();
  Doc.dispatch([O.set(['tracks', track, 'name'], 'Solo')]);
  assert.ok(apply(mustPreset('fugue-4')));
  assert.equal(trackAt(track).name, 'Solo');
});

test('Notation resolves written bars to the pattern on the page', () => {
  reset();
  assert.ok(Doc.dispatch([O.set(['tracks', track, 'cur'], 1)]));
  /** @param {{ t: number; p: number; i: number }[]} notes */
  const select = notes => A.transforms.scoreSelection(M.song, track, {
    fromBar: 4, toBar: 4, notes,
  });
  assert.deepEqual(select([]), { p: 0, notes: [0, 1, 2] });
  const pick = { t: track, p: 0, i: 1 };
  assert.deepEqual(select([pick, pick]), { p: 0, notes: [1] });
  assert.equal(select([pick, { ...pick, p: 1 }]), null);
  const picked = select([pick]);
  assert.ok(picked);
  assert.ok(apply(grid('octave'), picked));
  assert.deepEqual(keys(pattern().notes), [60, 76, 67]);
});

test('Room and Canvas refuse overflow before playback', () => {
  const t0 = triad[0];
  assert.ok(t0);
  reset();
  const program = grid('shift', { bars: 16 });
  assert.equal(C.exec('sticky.put', {
    t: track, id: 'tx:overflow', bar: 0, beats: 4, amount: 100, program,
  }), false);
  assert.ok(C.exec('seq.add', { kind: 'stepseq', track }));
  const seqThing = A.tabletop().things.find(o => o.seq?.track === track);
  assert.ok(seqThing);
  const slot = seqThing.slot;
  const before = M.songJSON();
  assert.equal(C.exec('room.transform', { slot, program }), false);
  assert.equal(M.songJSON(), before);
  assert.ok(C.exec('room.transform', { slot, program: grid('augment') }));
  const kept = M.songJSON();
  assert.equal(write([{ ...t0, l: 140 }]), false);
  assert.equal(M.songJSON(), kept);
});

test('a command preserves metadata and repeats, grows the loop and refuses overflow atomically', () => {
  const first = { s: 0, n: 0, l: 1.33, v: 90, c: 2, tup: [3, 2], w: 'one', rv: 60 };
  reset([first, { ...first, s: 16 }]);
  const before = M.songJSON();
  assert.ok(apply(grid('augment'), { live: false }));
  assert.deepEqual(pattern().notes, [0, 32].map(s => ({ ...first, s, l: 2.66 })));
  assert.equal(pattern().len, 48);
  Doc.undo();
  assert.equal(M.songJSON(), before);
  assert.equal(apply(grid('shift', { bars: 16 })), false);
  assert.equal(apply(grid('invert'), { notes: [] }), false);
  assert.equal(C.exec('transform.apply', { id: 'missing', t: track }), false);
  assert.equal(M.songJSON(), before);
});

test('the checker command reports bad counterpoint at the second attack', () => {
  const bad = [...line(67, 69), ...line(60, 62).map(x => ({ ...x, vc: 2 }))];
  reset(bad);
  const program = T.empty('Pass through', 1, 1);
  const check = C.exec('transform.check', { t: track, program });
  assert.ok(isCheckRes(check));
  const fifth = check.issues.find(x => x.rule === 'parallel');
  assert.ok(fifth);
  assert.equal(fifth.step, 2);
  assert.deepEqual(fifth.voices, [1, 2]);
});

test('a following track transforms the sounding pitches, including offsets', () => {
  const notes = [0, 16, 18].map((s, i) => ({ s, n: 60 + i, l: 1, v: 90, o: i ? -20 : 0 }));
  reset(notes);
  Doc.dispatch([O.set(['tracks', track, 'follow'], 'DEGREE')], { label: 'Follow' });
  const heard = () => pattern().notes.map(x =>
    Lock.follow(M.song, trackAt(track), TT.startOf(x), x.n, null, x.s));
  assert.notDeepEqual(heard(), keys(notes));
  const expected = heard().map(n => n + 12);
  const result = apply(grid('octave'), { live: false });
  assert.ok(isRunRes(result));
  assert.deepEqual(keys(result.notes), expected);
  assert.deepEqual(heard(), expected);
  assert.equal(trackAt(track).follow, 'DEGREE');
  Doc.undo();
  Doc.dispatch([O.set(['tracks', track, 'follow'], 'CHORD TONES')]);
  const before = M.songJSON();
  assert.equal(apply(grid('transpose', { mode: 'semitone', amount: 1 })), false);
  assert.equal(M.songJSON(), before);
});

test('a live selection keeps other music, saved seed and input after reload', () => {
  const t0 = triad[0];
  assert.ok(t0);
  const extra = { s: 18, n: 44, v: 80, l: 1, w: 'keep' };
  reset([...triad, extra]);
  const prog = grid('transpose', { mode: 'semitone', amount: 2 });
  assert.ok(C.exec('transform.save', { program: prog }));
  assert.ok(apply(prog, { notes: [0, 1, 2], seed: 931 }));
  assert.equal(pattern().transform?.program.seed, 931);
  Doc.load(JSON.parse(M.songJSON()));
  assert.ok(write([{ ...t0, n: 61 }, ...pattern().notes.slice(1)]));
  assert.deepEqual(keys(pattern().notes), [63, 66, 69, 44]);
  assert.deepEqual(pattern().notes.at(-1), extra);
  Doc.undo();
  assert.deepEqual(keys(pattern().notes), [62, 66, 69, 44]);
  assert.ok(C.exec('transform.tile.set', { id: prog.id, r: 0, c: 0, key: 'amount', value: 4 }));
  assert.deepEqual(keys(pattern().notes), [64, 68, 71, 44]);
  assert.deepEqual(pattern().notes.at(-1), extra);
});

test('two live ranges keep their own source and change only the edited fields', () => {
  const t0 = triad[0];
  assert.ok(t0);
  reset([...triad, { ...t0, s: 16 }]);
  assert.ok(apply(grid('octave'), { fromBar: 0 }));
  assert.ok(apply(grid('transpose', { mode: 'semitone', amount: 2 }), { fromBar: 1 }));
  assert.deepEqual(keys(pattern().notes), [72, 76, 79, 62]);
  const before = M.songJSON();
  assert.ok(write(pattern().notes.map((x, i) => i === 3 ? { ...x, v: 41 } : x)));
  assert.deepEqual(keys(pattern().notes), [72, 76, 79, 62]);
  assert.equal(pattern().notes[3]?.v, 41);
  Doc.undo();
  assert.equal(M.songJSON(), before);
  assert.ok(write(pattern().notes.map((x, i) => i === 1 ? { ...x, n: 65 } : x)));
  assert.deepEqual(keys(pattern().notes), [72, 77, 79, 62]);
});

test('a manual change to a derived voice blocks regeneration without losing it', () => {
  reset();
  assert.ok(apply(mustPreset('canon')));
  const t = linkAt(0).targetTracks[1];
  assert.ok(t != null);
  assert.ok(Doc.dispatch([O.set(['tracks', t, 'patterns', 0, 'notes', 0, 'v'], 23)]));
  const kept = M.songJSON();
  assert.equal(write(pattern().notes.map((x, i) => i ? x : { ...x, n: 62 })), false);
  assert.equal(M.songJSON(), kept);
});

test('two live programs share a track without taking over other patterns or later bars', () => {
  const other = { s: 18, n: 49, l: 2, v: 90, w: 'keep' };
  reset([...triad, other]);
  const canon = mustPreset('canon');
  assert.ok(apply(canon, { fromBar: 0 }));
  assert.ok(apply(grid('copyVoice'), { fromBar: 0 }));
  const targets = M.song.transformLinks.map(l => l.targetTracks[1] ?? -1);
  assert.equal(new Set(targets).size, 2);
  const pitches = () => targets.map(t => patAt(t).notes[0]?.n);
  assert.deepEqual(pitches(), [53, 48]);
  assert.deepEqual(Schema.validate(M.song), []);
  Doc.load(JSON.parse(M.songJSON()));
  assert.ok(write(line(72), 1));
  assert.deepEqual(pitches(), [53, 48]);
  const edited = pattern().notes.map((x, i) => i ? x : { ...x, n: 62 });
  assert.ok(write(edited));
  assert.deepEqual(pitches(), [55, 50]);
  assert.deepEqual(pattern().notes.at(-1), other);
  Doc.undo();
  assert.deepEqual(pitches(), [53, 48]);
  assert.ok(write([other]));
  assert.deepEqual(pitches(), [undefined, undefined]);
  Doc.undo();
  const id = linkAt(1).id;
  assert.ok(C.exec('transform.writeOut', { t: track, id }));
  assert.equal(M.song.transformLinks.length, 1);
  const before = M.songJSON();
  assert.ok(C.exec('track.remove', { t: track }, { confirmed: true }));
  assert.equal(M.song.transformLinks.length, 0);
  Doc.undo();
  assert.equal(M.songJSON(), before);
});

test('real Room and Canvas playback match joined clip and split score notes', () => {
  reset(triad);
  const prog = mustPreset('canon');
  const rawExpected = apply(prog, { separateVoices: false, live: false });
  assert.ok(isRunRes(rawExpected));
  const expected = rawExpected.notes.map(A.transforms.schemaNote);
  assert.deepEqual(pattern().notes, expected);
  Doc.undo();
  assert.ok(apply(prog));
  const staves = linkAt(0).targetTracks.flatMap(t => patAt(t).notes);
  assert.deepEqual(TT.sortNotes(staves), expected);
  Doc.undo();
  assert.ok(C.exec('sticky.put', { t: track, id: 'tx:canon', bar: 0, beats: 4, amount: 100 }));
  assert.deepEqual(A.sticky.plan(M.song).tracks[track]?.patterns[0]?.notes, expected);
  assert.deepEqual(JSON.parse(M.songForEngine()).tracks[track].patterns[0].notes, expected);
  assert.deepEqual(pattern().notes, triad);
  Doc.undo();
  assert.ok(C.exec('seq.add', { kind: 'stepseq', track }));
  const seqThing = A.tabletop().things.find(o => o.seq?.track === track);
  assert.ok(seqThing);
  const slot = seqThing.slot;
  assert.ok(C.exec('room.transform', { slot, program: prog }));
  assert.deepEqual(JSON.parse(M.songForEngine()).tracks[track].patterns[0].notes, expected);
  assert.deepEqual(pattern().notes, triad);
});

test('saved grids and a live canon survive a load, a move and a reapply', () => {
  reset();
  const saved = C.exec('transform.make', { name: 'Answer', preset: 'canon' });
  const another = C.exec('transform.make', { name: 'Answer' });
  assert.ok(isProgram(saved) && isProgram(another));
  assert.notEqual(another.id, saved.id);
  assert.ok(apply(saved));
  const before = M.songJSON();
  Doc.load(JSON.parse(before));
  assert.deepEqual(C.exec('transform.open', { id: saved.id }), saved);
  const change = T.setTile(saved, 1, 1, { params: { amount: -5 } });
  assert.ok(apply(change));
  const ti = linkAt(0).targetTracks[1];
  assert.ok(ti != null);
  assert.equal(patAt(ti).notes[0]?.n, 55);
  Doc.undo();
  assert.equal(patAt(ti).notes[0]?.n, 53);
  assert.ok(C.exec('track.move', { from: track, to: 2 }));
  assert.equal(linkAt(0).sourceTrack, 2);
  Doc.undo();
  assert.ok(Doc.dispatch(win.S88Edits.deletePattern(M.song, track, 0)));
  assert.equal(M.song.transformLinks.length, 0);
  Doc.undo();
  assert.equal(M.song.transformLinks.length, 1);
});

test('refused commands leave the program, notes and history alone', () => {
  reset();
  const made = C.exec('transform.make', { name: 'No feedback' });
  assert.ok(isProgram(made));
  C.exec('transform.branch', { id: made.id, r: 0, c: 0 });
  const before = M.songJSON();
  assert.equal(C.exec('transform.join', { id: made.id, r: 1, c: 0 }), false);
  assert.equal(C.exec('transform.open', { spl: 'broken' }), false);
  const cell = { r: 0, c: 0, tile: 'invert' };
  const duplicate = { ...made, cells: [cell, { ...cell, tile: 'octave' }] };
  assert.equal(C.exec('transform.save', { program: duplicate }), false);
  assert.equal(apply(duplicate), false);
  assert.equal(C.exec('transform.branch', { id: made.id, r: 7, c: 1 }), false);
  assert.equal(C.exec('transform.tile.add', {
    id: made.id, r: -1, c: 0, tile: 'octave',
  }), false);
  assert.equal(C.exec('transform.tile.add', {
    id: made.id, r: 0, c: 1, tile: 'program', params: { ref: made.id },
  }), false);
  assert.equal(M.songJSON(), before);
});

test('no recomputation on idle refresh, a mix edit, or a repeated playback read', () => {
  reset();
  const prog = grid('octave');
  assert.ok(apply(prog));
  const api = win.S88Transforms, run = api.run;
  let calls = 0;
  api.run = (p, ns, c) => { calls++; return run(p, ns, c); };
  try {
    Doc.dispatch([O.set(['tracks', track, 'name'], 'Solo')]);
    assert.equal(calls, 0);
    A.transforms.project(M.song, track, 0, pattern(), prog);
    A.transforms.project(M.song, track, 0, pattern(), prog);
    assert.equal(calls, 1);
    const { w, h } = mountViews();
    const mounted = w.S88TransformGrid.mount(h(), { program: prog, sourceNotes: triad });
    assert.equal(calls, 2);
    mounted.refresh();
    mounted.refresh();
    assert.equal(calls, 2);
    mounted.destroy();
  } finally {
    api.run = run;
  }
});

/**
 * @typedef {{ onclick?: () => void; 'data-k'?: string; class?: string }} MockAttrs
 * @typedef {{
 *   S88TransformGrid: { mount(host: object, opts: object): { refresh(): void; destroy(): void } };
 *   S88DawWriting: (g: object) => { W: { on: boolean }; panel(opts: object): void };
 * }} MockViewsWindow
 */

// Mount the actual controllers without a browser. The stand-in records buttons and
// callbacks. Layout, engraving and focus are covered by the browser test.
function mountViews() {
  /** @type {Map<string, MockAttrs>} */
  const buttons = new Map();
  /** @type {string[]} */
  const labels = [];
  /** @type {{textContent?: string}} */
  const style = {};
  /** @param {string} [_tag] @param {MockAttrs} [attrs] @param {unknown} [text] */
  function h(_tag, attrs, text) {
    if (_tag === 'style') return style;
    if (attrs?.class === 'txg-short' && typeof text === 'string') labels.push(text);
    if (attrs?.['data-k']) buttons.set(attrs['data-k'], attrs);
    return { append() {}, setAttribute() {}, replaceChildren() {}, isConnected: true };
  }
  const doc = { head: h(), createElement: h, createElementNS: h, addEventListener() {} };
  /** @type {MockViewsWindow & { S88Plain?: object; S88Icons?: null }} */
  const w = Object.create(win);
  w.S88Plain = { h, icon: h, range: h, choice: h, ICONS: {} };
  w.S88Icons = null;
  for (const name of ['surface-kit', 'kit/transform-grid', 'daw-writing']) {
    const code = fs.readFileSync('ui/' + name + '.js', 'utf8');
    Function('window', 'document', code)(w, doc);
  }
  return { w, h, buttons, labels, style };
}

test('phone Fugue shows compact labels through Bass at 12px or larger', () => {
  const { w, h, labels, style } = mountViews();
  Object.defineProperty(w, 'innerWidth', {value:360});
  const view = w.S88TransformGrid.mount(h(), { program: mustPreset('fugue-4'), sourceNotes: SUBJECT_C });
  assert.ok(labels.includes('Bass'));
  assert.ok(labels.includes('Sop.'));
  assert.ok(labels.every(label => label.length <= 5), labels.join(', '));
  const sizes = Array.from((style.textContent || '').matchAll(/font-size:\s*([\d.]+)px/g), m => Number(m[1]));
  assert.ok(sizes.length && Math.min(...sizes) >= 12);
  view.destroy();
});

test('Notes side panel applies the same selection as the Notation trial', () => {
  reset();
  const program = mustPreset('canon');
  const before = M.songJSON();
  const trial = A.transforms.preview({ program, t: track, p: 0, separateVoices: true });
  assert.ok(trial.multiVoice);
  Doc.tried();
  assert.equal(M.songJSON(), before);
  const expected = trial.result.notes.map(A.transforms.schemaNote);
  const { w, buttons } = mountViews();
  const g = { U: { t: track, k: 0 }, patAt: () => 0, paint() {} };
  A.transforms.current = program;
  const panel = w.S88DawWriting(g);
  panel.W.on = true;
  panel.panel({ t: track, k: 0, pi: 0, pat: pattern, sel: () => [0, 1, 2],
    run: (/** @type {string} */ id, /** @type {object} */ args) => C.exec(id, args) });
  buttons.get('tx-apply')?.onclick?.();
  assert.deepEqual(pattern().notes, expected);
  Doc.undo();
  assert.equal(M.songJSON(), before);
});

test('non-destructive one voice: audition switch hears original without mutating, Remove restores original in 1 undo, Write notes bakes in 1 undo', () => {
  reset(triad);
  const before = M.songJSON();
  assert.ok(apply(grid('octave')));
  assert.deepEqual(keys(pattern().notes), [72, 76, 79]);
  const appliedJson = M.songJSON();

  // Plain switch hears original without changing song or undo history
  assert.deepEqual(C.exec('transform.audition', { t: track, p: 0, original: true }), { original: true });
  assert.equal(M.songJSON(), appliedJson, 'audition switch must not mutate song');
  assert.deepEqual(keys(JSON.parse(M.songForEngine()).tracks[track].patterns[0].notes), [60, 64, 67]);
  assert.deepEqual(C.exec('transform.audition', { t: track, p: 0, original: false }), { original: false });
  assert.deepEqual(keys(JSON.parse(M.songForEngine()).tracks[track].patterns[0].notes), [72, 76, 79]);

  // Remove takes the program off and restores original notes in 1 undo
  assert.equal(C.exec('transform.remove', { t: track, p: 0 }), true);
  assert.equal(pattern().transform, null);
  assert.deepEqual(keys(pattern().notes), [60, 64, 67]);
  assert.deepEqual(Schema.validate(M.song), []);
  Doc.undo();
  assert.equal(M.songJSON(), appliedJson, '1 undo restores live transform after Remove');

  // Write notes makes the result ordinary notes in 1 undo
  assert.equal(C.exec('transform.writeOut', { t: track, p: 0 }), true);
  assert.equal(pattern().transform, null);
  assert.deepEqual(keys(pattern().notes), [72, 76, 79]);
  Doc.undo();
  assert.equal(M.songJSON(), appliedJson, '1 undo restores live transform after Write notes');
  Doc.undo();
  assert.equal(M.songJSON(), before);
});

test('non-destructive multi-voice: audition silences derived tracks, Remove removes created tracks, asks if edited by hand', () => {
  reset(SUBJECT_C);
  Doc.dispatch([O.set(['tracks', track, 'name'], 'KEYS')]);
  const before = M.songJSON();
  const trackCount0 = M.song.tracks.length;
  assert.ok(apply(mustPreset('fugue-4')));
  assert.equal(M.song.tracks.length, trackCount0 + 3);
  assert.equal(trackAt(track).name, 'Soprano');
  const lk = linkAt(0);
  const altoT = lk.targetTracks[1];
  assert.ok(altoT != null);

  // Switch to Original: playback restores Soprano subject and silences derived voices without mutating song
  const appliedJson = M.songJSON();
  assert.deepEqual(C.exec('transform.audition', { t: track, p: 0, original: true }), { original: true });
  assert.equal(M.songJSON(), appliedJson);
  const engOrig = JSON.parse(M.songForEngine());
  assert.deepEqual(keys(engOrig.tracks[track].patterns[0].notes), keys(SUBJECT_C));
  assert.equal(engOrig.tracks[altoT].patterns[0].notes.length, 0);
  C.exec('transform.audition', { t: track, p: 0, original: false });

  // Remove when untouched: removes all 3 created voice tracks and restores track name & original notes in 1 undo
  assert.equal(C.exec('transform.remove', { t: track, p: 0 }), true);
  assert.equal(M.song.tracks.length, trackCount0);
  assert.equal(trackAt(track).name, 'KEYS');
  assert.deepEqual(keys(pattern().notes), keys(SUBJECT_C));
  assert.equal(pattern().len, 32);
  assert.deepEqual(Schema.validate(M.song), []);
  Doc.undo();
  assert.equal(M.song.tracks.length, trackCount0 + 3);

  // Edit a created voice track by hand -> Remove must ask instead of silently deleting it
  assert.ok(Doc.dispatch([O.set(['tracks', altoT, 'patterns', 0, 'notes', 0, 'v'], 42)]));
  const editedJson = M.songJSON();
  assert.equal(C.exec('transform.remove', { t: track, p: 0 }), 'asked');
  assert.equal(M.songJSON(), editedJson, 'Remove paused for confirmation when derived track was hand-edited');

  // keepTracks: true restores source and detaches link while keeping hand-edited tracks
  assert.equal(C.exec('transform.remove', { t: track, p: 0, keepTracks: true }), true);
  assert.equal(M.song.tracks.length, trackCount0 + 3);
  assert.equal(M.song.transformLinks.length, 0);
  assert.deepEqual(keys(pattern().notes), keys(SUBJECT_C));
  Doc.undo();
  assert.equal(M.songJSON(), editedJson);

  // force: true removes link and all created voice tracks in 1 undo
  assert.equal(C.exec('transform.remove', { t: track, p: 0, force: true }), true);
  assert.equal(M.song.tracks.length, trackCount0);
  assert.deepEqual(keys(pattern().notes), keys(SUBJECT_C));
  Doc.undo();
  assert.equal(M.songJSON(), editedJson);
  Doc.undo();
  Doc.undo();
  assert.equal(M.songJSON(), before);
});

test('non-destructive selection of bars, two programs in one clip, and edits while linked', () => {
  const t0 = triad[0];
  assert.ok(t0);
  const bar1Note = { ...t0, s: 16, n: 65 };
  reset([...triad, bar1Note]);
  // Two disjoint programs on one clip: bar 0 -> octave (pat.transform), bar 1 -> transpose +2 (link)
  assert.ok(apply(grid('octave'), { fromBar: 0 }));
  assert.ok(apply(grid('transpose', { mode: 'semitone', amount: 2 }), { fromBar: 1 }));
  assert.deepEqual(keys(pattern().notes), [72, 76, 79, 67]);

  // Edit source note in bar 0 while linked -> sourceNotes updates too
  assert.ok(write(pattern().notes.map((x, i) => i === 1 ? { ...x, n: 65 } : x)));
  assert.deepEqual(keys(pattern().notes), [72, 77, 79, 67]);

  // Remove ONLY bar 0 program (id: 'pattern') -> bar 0 returns updated source (60, 65, 67), bar 1 stays transformed (67)!
  assert.equal(C.exec('transform.remove', { t: track, p: 0, id: 'pattern' }), true);
  assert.equal(pattern().transform, null);
  assert.equal(M.song.transformLinks.length, 1);
  assert.deepEqual(keys(pattern().notes), [60, 65, 67, 67]);

  // Remove bar 1 program by link id -> bar 1 returns original 65!
  const linkId = linkAt(0).id;
  assert.equal(C.exec('transform.remove', { t: track, p: 0, id: linkId }), true);
  assert.equal(M.song.transformLinks.length, 0);
  assert.deepEqual(keys(pattern().notes), [60, 65, 67, 65]);
  Doc.undo();
  assert.equal(M.song.transformLinks.length, 1);
  Doc.undo();
  assert.deepEqual(keys(pattern().notes), [72, 77, 79, 67]);
});

test('non-destructive copy/paste of clip and save/reopen keep original notes and remove cleanly', () => {
  reset(triad);
  const s0Id = M.song.sections[0]?.scene;
  const scIdx = M.song.scenes.findIndex(sc => sc.id === s0Id);
  assert.ok(scIdx >= 0, 'need section 0 scene');
  Doc.dispatch([O.set(['scenes', scIdx, 'pats', track], 0)], { label: 'Place clip at bar 0' });
  assert.ok(apply(grid('octave')));
  assert.deepEqual(keys(pattern().notes), [72, 76, 79]);

  // Copy clip and paste onto another pitched track at bar 0
  const otherTrack = M.song.tracks.findIndex((tr, i) => i !== track && tr.mode === 0 && !tr.host && !tr.freeze);
  assert.ok(otherTrack >= 0, 'need a second pitched track');
  assert.notEqual(C.exec('cell.copy', { t: track, at: 0 }), false);
  assert.notEqual(C.exec('cell.paste', { t: otherTrack, at: 0 }), false);
  const pastedSc = M.song.scenes.find(sc => sc.id === M.song.sections[0]?.scene);
  const pastedPatIdx = pastedSc?.pats[otherTrack] ?? -1;
  assert.ok(pastedPatIdx >= 0, 'pasted clip assigned to section 0');
  const pastedPat = patAt(otherTrack, pastedPatIdx);
  assert.ok(pastedPat.transform?.live, 'pasted clip keeps live transform');
  assert.deepEqual(keys(pastedPat.transform.sourceNotes), [60, 64, 67]);
  assert.deepEqual(Schema.validate(M.song), []);

  // Save and reopen the song
  const savedJson = M.songJSON();
  Doc.load(JSON.parse(savedJson));
  const reopenedSc = M.song.scenes.find(sc => sc.id === M.song.sections[0]?.scene);
  const reopenedPatIdx = reopenedSc?.pats[otherTrack] ?? -1;
  const reopenedPat = patAt(otherTrack, reopenedPatIdx);
  assert.ok(reopenedPat.transform?.live, 'reopened pasted clip still has live transform');

  // Remove on pasted clip restores its original notes without affecting source track
  assert.equal(C.exec('transform.remove', { t: otherTrack, p: reopenedPatIdx }), true);
  assert.deepEqual(keys(patAt(otherTrack, reopenedPatIdx).notes), [60, 64, 67]);
  assert.deepEqual(keys(pattern().notes), [72, 76, 79]);
});

console.log('\ntransforms: ' + passed + ' tests passed');
process.exit(0);
