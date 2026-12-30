// Song format boundary and compatibility tests (SDK clean-up: piece 9).
// Verifies canonical v5 songs, active interchange formats (.spl, .mid, .musicxml, .mxl),
// supported v2/v3/v4 migration paths, and clean boundary refusal of retired ancient
// (v0/v1, legacy LEGATO mode 2, v1 OSC waves 8..10) and unsupported future song formats.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

/**
 * @typedef {{ type: string; wave?: number; table?: string; mangles?: object[] }} OpLike
 * @typedef {{ name?: string; ops?: OpLike[]; glideMode?: number }} PatchLike
 * @typedef {{ name?: string; len?: number; notes?: { s: number; n: number; l?: number; v?: number }[]; mangles?: object[]; lanes?: object[] }} PatLike
 * @typedef {{ name?: string; mode?: number; patch?: PatchLike | null; kit?: PatchLike[] | null; patterns?: PatLike[]; sends?: number[]; inserts?: object[]; sounds?: { name?: string; patch?: PatchLike | null; kit?: PatchLike[] | null }[] }} TrackLike
 * @typedef {{ v?: unknown; name?: string; bpm?: number; tracks: TrackLike[]; scenes?: { id: string; pats: number[]; name?: string }[]; sections?: { scene: string; bars: number }[]; buses?: { name?: string; inserts?: { type?: string }[] }[]; fx?: object[]; groups?: object[] }} SongLike
 * @typedef {{ ready: Promise<unknown> }} HeadlessHandle
 * @typedef {{
 *   S88: { migrateSong(s: SongLike): SongLike; loadSong(s: SongLike): boolean; song: SongLike; initSong(n?: number): SongLike; newId(): string; insert(o: { type: string }): object; patch(o?: object): PatchLike; op(o?: object): OpLike; bpmIn(b: number): number };
 *   S88C: { exec(id: string, args: object): unknown };
 *   S88D: object;
 *   S88Schema: {
 *     MIN_VERSION: number; VERSION: number;
 *     inputError(s: unknown): string;
 *     validate(s: unknown): string[];
 *     migrateRaw(input: unknown): SongLike;
 *     migrate(input: unknown): SongLike;
 *     fillInPlace(s: SongLike): SongLike;
 *     toV2(s: SongLike): SongLike;
 *   };
 *   S88Doc: {
 *     load(s: unknown, o?: { undoable?: boolean; label?: string }): boolean;
 *     own(): SongLike;
 *     errors: { at?: string; errors?: string[] }[];
 *     history: object[];
 *     future: object[];
 *     onRefused?: ((why: string) => void) | null;
 *   };
 *   S88SongSpl: { write(s: SongLike): string; build(data: unknown): SongLike };
 *   S88Spl: { run(code: string, host: object, state?: object): Promise<{ ok: boolean; error?: string }> };
 *   S88Score: {
 *     fromSong(s: SongLike): object;
 *     toSong(score: object, lib?: { patches?: object[]; kits?: object[] }): { song: SongLike };
 *   };
 *   S88MidiFile: { write(sc: object): Uint8Array; read(bytes: Uint8Array): object };
 *   S88MusicXml: {
 *     write(sc: object): { text: string };
 *     writeMxlSync(sc: object): Uint8Array;
 *     open(bytes: Uint8Array, name?: string): Promise<object>;
 *   };
 *   S88L: { presetsReady(kind: string): Promise<unknown>; loadPresets(kind: string): object[] };
 * }} FormatWindow
 */

/** @param {unknown} v @returns {asserts v is HeadlessHandle} */
function assertHeadless(v) {
  assert.ok(typeof v === 'object' && v !== null && 'ready' in v);
}

/** @param {unknown} w @returns {asserts w is FormatWindow} */
function assertFormatWindow(w) {
  assert.ok(
    typeof w === 'object' && w !== null
      && 'S88' in w && 'S88D' in w && 'S88Schema' in w && 'S88Doc' in w
      && 'S88SongSpl' in w && 'S88Spl' in w && 'S88Score' in w
      && 'S88MidiFile' in w && 'S88MusicXml' in w && 'S88L' in w
  );
}

/** @param {unknown} v @returns {v is object} */
function isObj(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const require = createRequire(import.meta.url);
/** @type {unknown} */
const headless = require('./headless.js');
assert.ok(isObj(headless) && 'boot' in headless);
/** @type {unknown} */
const bootFn = Reflect.get(headless, 'boot');
if (typeof bootFn !== 'function') assert.fail('headless.boot must be a function');
/** @type {unknown} */
const H = bootFn();
assertHeadless(H);
await H.ready;

for (const file of ['os/doc/zip.js', 'os/doc/score-marks.js', 'os/doc/midi-file.js', 'os/doc/musicxml.js', 'os/doc/note-score.js']) {
  require('../ui/' + file);
}

/** @type {unknown} */
const rawWin = globalThis.window;
assertFormatWindow(rawWin);
const {
  S88: M, S88D: D, S88Schema: S, S88Doc: Doc,
  S88SongSpl: SongSpl, S88Spl: Spl, S88Score: Score,
  S88MidiFile: Midi, S88MusicXml: MusicXml, S88L: L,
} = rawWin;

await L.presetsReady('patches');
await L.presetsReady('kits');

const songsDir = new URL('../ui/songs/', import.meta.url);
const shippedFiles = readdirSync(songsDir).filter(f => f.endsWith('.json') && f !== 'index.json').sort();

/** @param {Partial<SongLike>} [overrides] @returns {SongLike} */
function minimalSong(overrides = {}) {
  return Object.assign({
    v: S.VERSION,
    name: 'TEST',
    bpm: 120,
    tracks: [{ name: 'LEAD', mode: 0, patterns: [{ name: 'A', len: 16, notes: [{ s: 0, n: 60, l: 4, v: 100 }] }] }],
    scenes: [{ id: 's1', name: 'A', pats: [0] }],
    sections: [{ scene: 's1', bars: 1 }],
  }, overrides);
}

test('schema exposes canonical version bounds and removes dead v1/v2 normalizer', () => {
  assert.equal(S.MIN_VERSION, 2);
  assert.equal(S.VERSION, 5);
  assert.equal('normalize' in D, false, 'dead S88D.normalize v1/v2 normalizer is removed');
});

test('all shipped v5 songs validate, migrate purely and idempotently, and round-trip JSON', () => {
  assert.ok(shippedFiles.length >= 20, `expected full shipped library, found ${shippedFiles.length}`);
  for (const file of shippedFiles) {
    const rawText = readFileSync(new URL(file, songsDir), 'utf8');
    /** @type {unknown} */
    const raw = JSON.parse(rawText);
    assert.ok(isObj(raw), file);
    assert.equal(Reflect.get(raw, 'v'), S.VERSION, file + ' uses canonical v5');
    assert.equal(S.inputError(raw), '', file + ' passes inputError');
    assert.deepEqual(S.migrateRaw(raw), raw, file + ' migrateRaw is identity');

    const snapshot = JSON.stringify(raw);
    const migrated = S.migrate(raw);
    assert.equal(JSON.stringify(raw), snapshot, file + ' migrate is pure');
    assert.deepEqual(S.validate(migrated), [], file + ' validates cleanly');
    assert.equal(JSON.stringify(S.migrate(migrated)), JSON.stringify(migrated), file + ' migrate is idempotent');
    assert.equal(JSON.stringify(S.migrate(rawText)), JSON.stringify(migrated), file + ' JSON string round-trip matches');
  }

  const riverText = readFileSync(new URL('river.json', songsDir), 'utf8');
  assert.equal(Doc.load(riverText), true, 'Doc.load accepts canonical v5 JSON string');
  assert.equal(M.song.v, S.VERSION);
  assert.deepEqual(S.validate(Doc.own()), []);
});

test('current interchange formats (.spl, .mid, .musicxml, .mxl) remain intact', async () => {
  const base = S.migrate(JSON.parse(readFileSync(new URL('river.json', songsDir), 'utf8')));

  // .spl write -> run -> build round-trip
  const splText = SongSpl.write(base);
  /** @type {unknown} */
  let captured = null;
  const runResult = await Spl.run(splText, {
    song: () => base,
    here: () => ({}),
    has: () => true,
    check: () => [],
    whyNot: () => '',
    lib: () => null,
    exec: (/** @type {string} */ _id, /** @type {{ value?: unknown }} */ args) => { captured = args.value; return true; },
  }, { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 });
  assert.equal(runResult.ok, true, runResult.error);
  const fromSpl = SongSpl.build(captured);
  assert.equal(fromSpl.v, S.VERSION);
  assert.equal(fromSpl.name, base.name);
  assert.equal(fromSpl.tracks.length, base.tracks.length);
  assert.deepEqual(S.validate(fromSpl), []);
  /** @param {SongLike} s */
  const notes = s => s.tracks.map(tr => tr.patterns?.map(p => p.notes?.map(n => ({ a: 0, g: 0, ...n }))));
  assert.deepEqual(notes(fromSpl), notes(base));
  /** @param {SongLike} s */
  const scoreNotes = s => s.tracks.flatMap(t => (t.patterns || []).flatMap(p => (p.notes || []).map(n => [n.s, n.n, n.l])));

  // Legacy v4 factory .spl with fx returns still builds cleanly to v5 buses
  const legacySpl = SongSpl.build({
    name: 'FACTORY',
    bpm: 112,
    fx: [{ type: 'VERBLAB', ret: 50, p: [50, 50, 50, 50] }],
    tracks: [{ name: 'KEYS', mode: 'POLY', sends: [40], patterns: [{ name: 'A', len: 16, notes: [[0, 'C4', 4, 100]] }] }],
  });
  assert.equal(legacySpl.v, S.VERSION);
  assert.ok(Array.isArray(legacySpl.buses) && legacySpl.buses.length === 1);
  assert.deepEqual(S.validate(legacySpl), []);

  // .mid round-trip
  const simple = S.migrate(minimalSong({ name: 'SCORE ROUND' }));
  const lib = { patches: L.loadPresets('patches') || [], kits: L.loadPresets('kits') || [] };
  const sc = Score.fromSong(simple);
  const midBytes = Midi.write(sc);
  assert.ok(midBytes instanceof Uint8Array && midBytes.length > 0);
  const midParsed = Midi.read(midBytes);
  const fromMid = Score.toSong(midParsed, lib).song;
  assert.equal(fromMid.v, S.VERSION);
  assert.deepEqual(S.validate(fromMid), []);
  assert.deepEqual(scoreNotes(fromMid), scoreNotes(simple));

  // .musicxml round-trip
  const xmlText = MusicXml.write(sc).text;
  assert.ok(xmlText.includes('<score-partwise'));
  const xmlParsed = await MusicXml.open(new TextEncoder().encode(xmlText), 'round.musicxml');
  const fromXml = Score.toSong(xmlParsed, lib).song;
  assert.equal(fromXml.v, S.VERSION);
  assert.deepEqual(S.validate(fromXml), []);
  assert.deepEqual(scoreNotes(fromXml), scoreNotes(simple));

  // .mxl compressed MusicXML round-trip
  const mxlBytes = MusicXml.writeMxlSync(sc);
  assert.ok(mxlBytes instanceof Uint8Array && mxlBytes[0] === 0x50 && mxlBytes[1] === 0x4b);
  const mxlParsed = await MusicXml.open(mxlBytes, 'round.mxl');
  const fromMxl = Score.toSong(mxlParsed, lib).song;
  assert.equal(fromMxl.v, S.VERSION);
  assert.deepEqual(S.validate(fromMxl), []);
  assert.deepEqual(scoreNotes(fromMxl), scoreNotes(simple));
});

test('supported v2, v3, and v4 migrations remain pure, valid, and idempotent', () => {
  // v4 (fx/groups -> buses)
  const v4 = minimalSong({
    v: 4,
    fx: [{ type: 'VERBLAB', ret: 60, p: [50, 50, 50, 50] }],
    tracks: [{ name: 'PAD', mode: 0, sends: [35], patterns: [{ name: 'A', len: 16, notes: [{ s: 0, n: 60, l: 4, v: 90 }] }] }],
  });
  const v4Before = JSON.stringify(v4);
  const m4 = S.migrate(v4);
  assert.equal(JSON.stringify(v4), v4Before, 'v4 input untouched');
  assert.equal(m4.v, 5);
  assert.equal(m4.fx, undefined);
  assert.ok(Array.isArray(m4.buses) && m4.buses.length === 1);
  assert.deepEqual(S.validate(m4), []);
  assert.equal(JSON.stringify(S.migrate(m4)), JSON.stringify(m4));

  // v3 (MANGLE operator -> operator chain on left neighbor)
  const arp = { type: 'ARP', on: 1, p: { mode: 0, rate: 1, oct: 1, gate: 60 } };
  const v3 = minimalSong({
    v: 3,
    tracks: [{
      name: 'SYNTH',
      mode: 0,
      patch: { ops: [{ type: 'FM' }, { type: 'MANGLE', mangles: [arp] }, { type: 'OFF' }, { type: 'OFF' }] },
      patterns: [{ name: 'A', len: 16, notes: [{ s: 0, n: 60, l: 4, v: 100 }] }],
    }],
  });
  const m3raw = S.migrateRaw(v3);
  assert.equal(m3raw.v, 5);
  assert.deepEqual((m3raw.tracks[0]?.patch?.ops || []).map(o => o.type), ['FM', 'OFF', 'OFF', 'OFF']);
  assert.deepEqual(m3raw.tracks[0]?.patch?.ops?.[0]?.mangles, [arp]);
  const m3 = S.migrate(v3);
  assert.equal(m3.v, 5);
  const ops3 = m3.tracks[0]?.patch?.ops || [];
  assert.deepEqual(ops3.map(o => o.type), ['FM', 'OFF', 'OFF', 'OFF']);
  assert.deepEqual(ops3[0]?.mangles, [arp]);
  assert.deepEqual(S.validate(m3), []);

  // v2 projection round-trip
  const v2 = S.toV2(m4);
  assert.equal(v2.v, 2);
  const m2 = S.migrate(v2);
  assert.equal(m2.v, 5);
  assert.deepEqual(S.validate(m2), []);
  assert.equal(JSON.stringify(S.migrate(m2)), JSON.stringify(m2));
});

test('retired ancient versions (v0, v1, negative) and future versions fail cleanly at the boundary', () => {
  for (const v of [0, 1, -1]) {
    const old = minimalSong({ v });
    assert.match(S.inputError(old), /no longer supported/i, `v=${v} inputError`);
    assert.throws(() => S.migrateRaw(old), /no longer supported/i, `v=${v} migrateRaw`);
    assert.throws(() => S.migrate(old), /no longer supported/i, `v=${v} migrate`);
    assert.ok(S.validate(old).length > 0, `v=${v} validate reports error`);
    assert.throws(() => SongSpl.build({ v, name: 'OLD', bpm: 120, tracks: [{ name: 'T', patterns: [{}] }] }), /no longer supported/i, `v=${v} SongSpl.build`);
  }

  for (const v of [6, 99]) {
    const future = minimalSong({ v });
    assert.match(S.inputError(future), /newer than supported/i, `v=${v} inputError`);
    assert.throws(() => S.migrateRaw(future), /newer than supported/i, `v=${v} migrateRaw`);
    assert.throws(() => S.migrate(future), /newer than supported/i, `v=${v} migrate`);
    assert.ok(S.validate(future).length > 0, `v=${v} validate reports error`);
    assert.throws(() => SongSpl.build({ v, name: 'FUTURE', bpm: 120, tracks: [{ name: 'T', patterns: [{}] }] }), /newer than supported/i, `v=${v} SongSpl.build`);
  }

  for (const v of ['5', 1.5, null, Number.NaN, true]) {
    const bad = minimalSong({ v });
    assert.match(S.inputError(bad), /version must be an integer/i, `v=${String(v)} inputError`);
    assert.throws(() => S.migrateRaw(bad), /version must be an integer/i, `v=${String(v)} migrateRaw`);
    assert.throws(() => S.migrate(bad), /version must be an integer/i, `v=${String(v)} migrate`);
  }
});

test('retired v1 LEGATO mode 2 and v1 OSC table waves 8..10 are no longer compat-rewritten', () => {
  const legato = minimalSong({
    tracks: [{ name: 'OLD LEGATO', mode: 2, patterns: [{ name: 'A', len: 16, notes: [] }] }],
  });
  assert.match(S.inputError(legato), /mode 2.*no longer supported/i);
  assert.throws(() => S.migrateRaw(legato), /mode 2.*no longer supported/i);
  assert.throws(() => S.migrate(legato), /mode 2.*no longer supported/i);

  for (const wave of [8, 9, 10]) {
    const patch = { ops: [{ type: 'OSC', wave }] };
    for (const tr of [{ patch }, { kit: [patch] }, { sounds: [{ patch }] }, { sounds: [{ kit: [patch] }] }]) {
      const song = minimalSong({ tracks: [tr] });
      assert.throws(() => S.migrate(song), /OSC wave/);
      assert.throws(() => M.migrateSong(song), /OSC wave/);
      assert.equal(M.loadSong(song), false);
      assert.ok(S.validate(song).length);
      assert.equal(patch.ops[0]?.wave, wave);
    }
  }
  const good = minimalSong();
  const lead = good.tracks[0];
  assert.ok(lead);
  lead.patch = { ops: [{ type: 'OSC', wave: 7 }] };
  assert.ok(Doc.load(good));
  for (const value of [8, 9, 10]) {
    assert.equal(rawWin.S88C.exec('op.value', { k: 0, key: 'wave', value }), false);
    assert.equal(M.song.tracks[0]?.patch?.ops?.[0]?.wave, 7);
  }
});

test('present malformed note lists never become empty patterns or SUBs', () => {
  const before = M.song;
  for (const notes of [null, false, 0, 'C4', { s: 0, n: 60 }]) {
    for (const pattern of [{ notes }, { subs: [{ vars: [{ notes }] }] }]) {
      const value = { tracks: [{ patterns: [pattern] }] };
      assert.throws(() => SongSpl.build(value), /notes must be a list/);
      assert.equal(rawWin.S88C.exec('song.put', { value }), false);
      assert.equal(M.song, before);
    }
  }
  assert.deepEqual(SongSpl.build({ tracks: [{ patterns: [{}] }] }).tracks[0]?.patterns?.[0]?.notes, []);
});

test('malformed inputs fail cleanly with preserved cause and Doc.load leaves state untouched', () => {
  for (const bad of [null, undefined, 42, false, []]) {
    assert.match(S.inputError(bad), /must be an object/i);
    assert.throws(() => S.migrateRaw(bad), /must be an object/i);
    assert.throws(() => S.migrate(bad), /must be an object/i);
  }

  for (const badJson of ['', '{not json']) {
    let caught = null;
    try { S.migrateRaw(badJson); } catch (e) { caught = e; }
    assert.ok(caught instanceof Error, `bad JSON throws Error for ${JSON.stringify(badJson)}`);
    assert.match(caught.message, /Invalid song JSON/i);
    assert.ok(caught.cause instanceof SyntaxError, 'JSON parse failure preserves SyntaxError cause');
  }

  assert.match(S.inputError({ v: 5, name: 'NO TRACKS' }), /tracks list/i);
  assert.throws(() => S.migrateRaw({ v: 5, name: 'NO TRACKS' }), /tracks list/i);
  assert.match(S.inputError({ v: 5, name: 'EMPTY', tracks: [] }), /at least one track/i);
  assert.throws(() => S.migrateRaw({ v: 5, name: 'EMPTY', tracks: [] }), /at least one track/i);

  // Establish a clean document in Doc, then verify every refused load is completely atomic
  const valid = S.migrate(minimalSong({ name: 'GOOD' }));
  assert.equal(Doc.load(valid), true);
  assert.ok(Doc.load(minimalSong({ name: 'SECOND' }), { undoable: true }));
  assert.ok(Doc.load(minimalSong({ name: 'THIRD' }), { undoable: true }));
  rawWin.S88C.exec('edit.undo', {});
  assert.ok(Doc.history.length && Doc.future.length);
  const steps = [...Doc.history, ...Doc.future];
  const beforeSong = JSON.stringify(M.song);
  const beforeOwn = JSON.stringify(Doc.own());
  const beforeHistory = Doc.history.length;
  const beforeFuture = Doc.future.length;
  const prevOnRefused = Doc.onRefused;
  /** @type {string[]} */
  const refused = [];
  Doc.onRefused = why => refused.push(why);
  try {
    const cases = [
      minimalSong({ v: 1 }),
      minimalSong({ v: 0 }),
      minimalSong({ v: 99 }),
      minimalSong({ tracks: [{ name: 'L', mode: 2, patterns: [{ name: 'A', len: 16, notes: [] }] }] }),
      '{broken json',
      { v: 5, tracks: [] },
    ];
    const errCount0 = Doc.errors.length;
    for (const bad of cases) {
      assert.equal(Doc.load(bad), false, 'Doc.load refuses invalid song');
    }
    assert.equal(Doc.errors.length, errCount0 + cases.length, 'every refusal logged');
    assert.equal(refused.length, cases.length, 'onRefused invoked for every refusal');
    assert.equal(JSON.stringify(M.song), beforeSong, 'M.song unchanged');
    assert.equal(JSON.stringify(Doc.own()), beforeOwn, 'Doc.own() unchanged');
    assert.equal(Doc.history.length, beforeHistory, 'history unchanged');
    assert.equal(Doc.future.length, beforeFuture, 'future unchanged');
    assert.deepEqual([...Doc.history, ...Doc.future], steps);
    Doc.errors.length = errCount0;
  } finally {
    Doc.onRefused = prevOnRefused ?? null;
  }
});
