import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const STUDIOS_DIR = path.join(ROOT, 'ui', 'spl', 'studios');
const LIBS_DIR = path.join(ROOT, 'ui', 'spl', 'libraries');

function loadStudioRuntime() {
  const ctx = {
    console,
    Math,
    Date,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Map,
    Set,
    RegExp,
    JSON,
    Float32Array,
    Uint8Array,
    Promise,
    require: createRequire(path.join(ROOT, 'ui', 'studio-runner.js')),
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui', 'os', 'core', 'spl.js'), 'utf8'), ctx, { filename: 'spl.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui', 'studio-runner.js'), 'utf8'), ctx, { filename: 'studio-runner.js' });
  return ctx;
}

const diskLibLoader = async name => {
  const clean = String(name || '').replace(/[^a-zA-Z0-9_/-]/g, '');
  const p = path.join(LIBS_DIR, clean + '.spl');
  if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
  return '';
};

test('every SPL studio file parses into a valid interactive studio spec', async () => {
  const ctx = loadStudioRuntime();
  const runner = ctx.S88StudioRunner;
  const files = fs.readdirSync(STUDIOS_DIR).filter(f => f.endsWith('.spl')).sort();
  assert.ok(files.length >= 30, 'expected >= 30 studio files, got ' + files.length);

  const byId = new Map();
  const errors = [];
  for (const f of files) {
    const id = f.replace(/\.spl$/, '');
    const src = fs.readFileSync(path.join(STUDIOS_DIR, f), 'utf8');
    const spec = await runner.parseStudioSource(id, src, diskLibLoader, ctx.S88Spl);
    byId.set(id, spec);
    assert.ok(spec.title && spec.title.length > 0, id + ' missing title');
    assert.ok(spec.kind && spec.kind !== 'unknown', id + ' missing kind');
    if (spec.error) errors.push(`${id} (${spec.kind}): ${spec.error}`);
  }

  // Representative payload assertions across every studio family
  const acid = byId.get('acid');
  assert.equal(acid.kind, 'loop');
  assert.ok(acid.data.parts.length >= 3, 'acid has 3 parts');
  assert.ok(acid.data.pads.length >= 8, 'acid has 8 pads');
  assert.ok(acid.data.sliders.length >= 4, 'acid has 4 sliders');
  assert.ok(acid.data.start.length >= 2, 'acid has starter patterns');

  const dub = byId.get('dub-cartridge');
  assert.equal(dub.kind, 'sdk');
  assert.ok(dub.data.layout && dub.data.layout.kind, 'dub-cartridge has layout');
  assert.ok(Array.isArray(dub.data.lesson) && dub.data.lesson.length >= 3, 'dub-cartridge has 3 lesson steps');

  const horns = byId.get('horns');
  assert.equal(horns.kind, 'rack');
  assert.ok(Array.isArray(horns.data.knobs) && horns.data.knobs.length >= 4, 'horns has knobs');
  assert.ok(Array.isArray(horns.data.lesson) && horns.data.lesson.length >= 4, 'horns has lesson steps');

  const echo = byId.get('tool-echo-chamber');
  assert.equal(echo.kind, 'dsp');
  assert.equal(echo.data.knobs.length, 4, 'echo chamber has 4 knobs');
  assert.ok(echo.data.nodes.length >= 8, 'echo chamber has DSP nodes');
  assert.ok(echo.data.wires.length >= 8, 'echo chamber has DSP wires');

  const dj = byId.get('dj');
  assert.equal(dj.kind, 'dj');
  assert.equal(dj.data.lesson.length, 8, 'dj has 8 lesson steps');

  const dnb = byId.get('drum-and-bass');
  assert.equal(dnb.kind, 'dnb');
  assert.equal(dnb.data.slices.length, 8, 'drum-and-bass has 8 slices');

  const tape = byId.get('tape');
  assert.equal(tape.kind, 'tape');
  assert.equal(tape.data.lesson.length, 12, 'tape has 12 lesson steps');

  const melody = byId.get('melody');
  assert.equal(melody.kind, 'melody');
  assert.equal(melody.data.lesson.length, 13, 'melody has 13 lesson steps');

  const mix = byId.get('mix');
  assert.equal(mix.kind, 'mix');
  assert.equal(mix.data.lesson.length, 6, 'mix has 6 lesson steps');

  const grain = byId.get('grain-study');
  assert.equal(grain.kind, 'study');

  console.log(`Parsed ${files.length} studios cleanly. Non-fatal parse notes: ${errors.length}`);
  if (errors.length) console.log(errors.join('\n'));
  assert.equal(errors.length, 0, 'Expected zero SPL parse/eval errors across all studios:\n' + errors.join('\n'));
});

const H = createRequire(import.meta.url)('./headless.js').boot();
await H.ready;
const { S88App: A, S88: M, S88Doc: doc, S88L: L } = window;
const recordedSong = () => ({
  v: 5,
  tracks: [{ mode: 4, clips: [{ media: 1 }], comps: [{ id: 'c1', parts: [{lane:0,q:0}], lanes: [{ media: 2 }] }],
    freeze: { media: 3 }, kindWas: { AUDIO: { clips: [{ media: 4 }] } } }],
  cubes: [{ media: 5 }], loops: [{ k: 0, media: 6, firstMedia: 7, latestMedia: 8 }],
  tapeTable: { tape: { media: 9, worn: 10 } }
});
const ids = Array.from({ length: 10 }, (_, i) => i + 1);
function songs() {
  const ctx = loadStudioRuntime(), heap = new Set(), history = [];
  const hidden = {
    S88L: L, S88App: {}, S88State: { U: { arrange: {} } },
    S88Doc: { begin() {}, end() {}, clearHistory() { history.length = 0; } },
    S88: {
      song: { tracks: [] }, flush() {}, refreshTakes() {}, audioGc() { heap.clear(); },
      audioOut: list => list.filter(id => heap.has(id)).map(id => ({ id, pack: 1 }))
    },
    S88C: { exec(cmd, a) {
      history.push(hidden.S88.song);
      hidden.S88.song = a.song || { tracks: [] };
    } },
    S88Spl: { run(src) {
      hidden.S88.song = recordedSong();
      ids.forEach(id => heap.add(id));
      return { ok: src !== 'fail' };
    } }
  };
  let imports = 0;
  Object.assign(ctx, {
    S88Kernel: { open: () => ({ ready: Promise.resolve(hidden), close() {} }) },
    S88SongSpl: { alone: () => false }, S88L: L,
    S88: { audioIn() { ++imports; return { 1: 101 }; } }, setTimeout() {}
  });
  vm.runInContext(fs.readFileSync('ui/song-runner.js', 'utf8'), ctx);
  return { ...ctx.S88Songs, heap, history, imports: () => imports };
}

test('a preview or dropped script leaves the main engine alone', async () => {
  const runner = songs(), r = await runner.run('film');
  assert.equal(runner.imports(), 0);
  assert.deepEqual(r.media.map(m => m.id), ids);
  assert.deepEqual(L.mediaOf(r.song), ids);
});

test('a failed script and a cell leave no hidden takes or undo steps', async () => {
  const runner = songs();
  await runner.run('fail');
  await runner.cell('film');
  assert.deepEqual([runner.heap.size, runner.history.length], [0, 0]);
});

test('all recording references move together', () => {
  const song = recordedSong(), map = Object.fromEntries(ids.map(i => [i, i + 20]));
  L.remapMedia(song, map);
  assert.deepEqual(L.mediaOf(song), ids.map(i => i + 20));
  assert.equal(song.tracks[0].comps[0].lanes[0].media, 22);
});

test('import waits for ids and rolls back partial and superseded takes, keeping undo and redo', async () => {
  const original = { audioIn: M.audioIn, audioGc: M.audioGc, refreshTakes: M.refreshTakes };
  const kept = new Set([31, 32, 33]), was = window.S88Takes;
  const r = { song: recordedSong(), media: ids.map(id => ({ id, name: 'take ' + id })) };
  let ready = false, current = true, outcome = 'partial';
  window.S88Takes = { async ready() { await Promise.resolve(); ready = true; } };
  doc.history.push({ inv: [{ value: { media: 31 } }] });
  doc.future.push({ ops: [{ value: { media: 32 } },
    { op: 'set', path: ['tracks', 0, 'clips', 0, 'media'], value: 33 }] });
  M.audioGc = list => { for (const id of kept) if (!list.includes(id)) kept.delete(id); };
  M.refreshTakes = () => {};
  M.audioIn = async () => {
    assert(ready);
    kept.add(101);
    if (outcome === 'throw') throw Error('failed');
    if (outcome === 'partial') return { 1: 101 };
    if (outcome === 'late') current = false;
    return Object.fromEntries(ids.map(i => [i, i + 100]));
  };
  try {
    const accept = () => A.openRecorded(r, () => current, () => assert.fail('opened'));
    await assert.rejects(accept(), /take 2/);
    assert.deepEqual([...kept], [31, 32, 33]);
    outcome = 'throw';
    await assert.rejects(accept(), /failed/);
    assert.deepEqual([...kept], [31, 32, 33]);
    outcome = 'late';
    assert.equal(await accept(), false);
    assert.deepEqual([...kept], [31, 32, 33]);
    current = true;
    assert.equal(await A.openRecorded(r, () => true, song => {
      assert.deepEqual(L.mediaOf(song), ids.map(i => i + 100));
      return true;
    }), true);
    assert(kept.has(101));
  } finally {
    doc.history.pop(); doc.future.pop();
    window.S88Takes = was;
    Object.assign(M, original);
  }
});

test('the engine keeps both songs through undo, redo and a refused open', async () => {
  const original = M.song;
  const take = { id: 1, kind: 'AUDIO', name: 'test', rate: 48000,
    pcm: [Buffer.alloc(800).toString('base64')] };
  const song = JSON.parse(JSON.stringify(original));
  Object.assign(song.tracks[0], { mode: 4, clips: [{ at: 0, media: 1 }] });
  const r = { song, media: [take] }, current = () => true, first = () => M.song.tracks[0].clips[0].media;
  const live = () => H.eng('audioList').map(t => t.id);
  try {
    const open = () => A.openRecorded(r, current, s => A.setSong(s));
    assert(await open());
    const one = first();
    assert(await open());
    const two = first();
    assert.notEqual(one, two);
    doc.undo();
    assert.equal(first(), one);
    assert.equal(await A.openRecorded(r, current, () => false), false);
    assert.deepEqual(live(), [one, two]);
    doc.redo();
    assert.equal(first(), two);
    await A.audioGc();
    assert.deepEqual(live(), [one, two]);
  } finally {
    doc.load(original);
    await A.audioGc();
    await M.refreshTakes();
  }
});

test('a dependent cell gets its own recording back after the hidden engine was cleared', async () => {
  const original = M.song, ctx = loadStudioRuntime();
  const media = [{ id: 87, kind: 'AUDIO', name: 'cell', rate: 48000,
    pcm: [Buffer.alloc(800).toString('base64')] }];
  const song = JSON.parse(JSON.stringify(original));
  Object.assign(song.tracks[0], { mode: 4, clips: [{ at: 0, media: 87 }] });
  Object.assign(ctx, { S88Kernel: { open: () => ({ ready: Promise.resolve(window) }) },
    S88: M, setTimeout() {} });
  vm.runInContext(fs.readFileSync('ui/song-runner.js', 'utf8'), ctx);
  try {
    const r = await ctx.S88Songs.cell('say 1', { song, media });
    assert(r.ok, r.error);
    assert.deepEqual(r.media.map(t => t.id), [87]);
    assert.deepEqual(H.eng('audioList'), []);
    assert.equal(doc.history.length, 0);
  } finally { doc.load(original); }
});
