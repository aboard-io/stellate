import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AppKit,
  AnalysisKit,
  CompositionKit,
  NotationKit,
  PerformanceKit,
  PhysicsKit,
  PublishKit,
  SamplingKit,
} from 'stellate88/kits';

const notes = [
  { s: 0, n: 60, l: 2, v: 90 },
  { s: 4, n: 64, l: 3, v: 75 },
];
test('AppKit owns undo, persistence and teardown without sharing caller state', () => {
  /** @type {import("../kits/studio-kit/index.js").AppManifest} */
  const manifest = { id: 'demo', title: 'Demo', kits: ['app-kit'], entry: './main.mjs', shell: 'instrument' };
  /** @type {Map<string,string>} */
  const data = new Map();
  /** @type {NonNullable<import('../kits/app-kit/index.js').AppOptions<object>['storage']>} */
  const storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  /** @type {{notes:typeof notes}} */
  const initial = { notes: [] };
  const open = () => AppKit.createApp({ manifest, initial, storage });
  const app = open();
  let count = 0;
  app.onClose(() => count++);
  app.edit({ notes });
  app.undo();
  assert.deepEqual(app.state.notes, []);
  app.redo();
  app.dispose();
  app.dispose();
  assert.equal(count, 1);
  assert.throws(() => app.edit({ notes: [] }));
  const restored = open();
  assert.deepEqual(restored.state.notes, notes);
  restored.dispose();
  assert.throws(() => Reflect.apply(AppKit.createApp, undefined, [{ manifest: {}, initial: {} }]));
});
test('Composition and notation preserve rests, pitch and timing', () => {
  const piece = CompositionKit.arrange([
    { notes, steps: 8 },
    { notes, steps: 8, transpose: 5 },
  ]);
  assert.deepEqual(
    piece.notes.map((x) => x.n),
    [60, 64, 65, 69],
  );
  const page = NotationKit.scorePage(piece);
  assert.match(page.svg, /class="score-line"/);
  assert.match(page.svg, /-gClef/);
  assert.match(page.svg, /-noteheadBlack/);
  assert.throws(() => NotationKit.scorePage(piece, { font: 'missing' }), { code: 'UNKNOWN_VALUE' });
  assert.deepEqual(
    NotationKit.activeNotes(piece, 4).map((x) => x.n),
    [64],
  );
  assert.deepEqual(NotationKit.activeNotes(piece, 7), []);
  assert.throws(() => NotationKit.scorePage({ notes, steps: 0 }));
  assert.throws(() => CompositionKit.arrange([{ notes, steps: 4 }]));
  assert.equal(notes[1]?.n, 64);
});
test('Performance uses the practice timing windows and releases MIDI listeners', () => {
  const session = PerformanceKit.practice(notes, 60);
  assert.ok(session.press(60, 50).target);
  assert.equal(session.press(60, 55).reason, 'Already played');
  assert.equal(session.result().hits, 1);
  assert.throws(() => PerformanceKit.practice(notes, 0));
  const port = new EventTarget();
  /** @type {number[]} */
  const seen = [];
  const off = PerformanceKit.listenMidi(port, (event) => seen.push(event.velocity));
  const key = () => port.dispatchEvent(Object.assign(new Event('midimessage'), { data: [144, 60, 64] }));
  key();
  off();
  key();
  assert.deepEqual(seen, [64, 0]);
});
test('Sampling and analysis round trip a concert A through a bounded recorder', () => {
  const signal = Float32Array.from(
    { length: 24000 },
    (_, i) => Math.sin((2 * Math.PI * 440 * i) / 48000) * 0.5,
  );
  const recorder = SamplingKit.recorder(16000);
  assert.equal(recorder.write(signal), 16000);
  const take = recorder.finish();
  assert.throws(() => recorder.write(signal));
  assert.ok(Math.abs(AnalysisKit.pitch(take, 48000).hz - 440) < 1);
  assert.ok(AnalysisKit.spectrum(take, 48000).length);
  assert.throws(() => AnalysisKit.pitch(signal, 0));
  assert.throws(() => SamplingKit.slice(take, 1, 17000));
  const cut = SamplingKit.slice(take, 0, 8000);
  assert.equal(SamplingKit.playSample(cut, { root: 60, note: 72 }).length, 4000);
  assert.equal(SamplingKit.playSample(cut, { root: 60, note: 72, frames: 9000, loop: true }).length, 9000);
  assert.equal(AnalysisKit.pitch(new Float32Array(4096), 48000).hz, 0);
});
test('Physics locates a collision inside the step and preserves input', () => {
  const state = { height: 1, velocity: 0 };
  const a = PhysicsKit.drop(state, 0.5, { bounce: 0.5 });
  assert.equal(a.hits.length, 1);
  assert.ok(a.hits[0] && a.hits[0].time < 0.5);
  assert.ok(a.height > 0);
  const b = PhysicsKit.drop(PhysicsKit.drop(state, 0.25, { bounce: 0.5 }), 0.25, { bounce: 0.5 });
  assert.ok(Math.abs(a.height - b.height) < 1e-8);
  assert.throws(() => PhysicsKit.drop(state, -1));
  assert.equal(state.height, 1);
});
test('Publish creates studio links, PCM WAV, MIDI and a portable app document', async () => {
  const song = CompositionKit.song('Test', [{ name: 'Keys', notes, steps: 16 }], 100);
  const link = await PublishKit.studioLink(song, '/daw/');
  assert.match(link, /^\/daw\/#s=/);
  assert.equal((await PublishKit.readSong(link)).name, 'Test');
  const midi = PublishKit.midi(notes, 110);
  assert.equal(Buffer.from(midi.slice(0, 4)).toString(), 'MThd');
  /** @type {{read(bytes:Uint8Array,title:string):{parts:{notes:object[]}[]}}} */
  const midiFile = Reflect.get(globalThis, 'S88MidiFile');
  assert.equal(midiFile.read(midi, 'Test').parts[0]?.notes.length, 2);
  const wav = PublishKit.wave(new Float32Array(100), 48000);
  assert.equal(new DataView(wav.buffer).getUint32(24, true), 48000);
  const restored = PublishKit.unpack('test', PublishKit.pack('test', { notes })).notes;
  assert.ok(Array.isArray(restored));
  assert.equal(restored.length, 2);
  assert.throws(() => PublishKit.unpack('another', PublishKit.pack('test', {})));
});

test('Closing an app during device permission releases a late resource exactly once', async () => {
  /** @type {import("../kits/studio-kit/index.js").AppManifest} */
  const manifest = { id: 'demo', title: 'Demo', kits: ['app-kit'], entry: './main.mjs', shell: 'instrument' };
  const app = AppKit.createApp({ manifest, initial: {} });
  /** @type {number[]} */
  const released = [];
  const resource = app.acquire(
    async () => 42,
    (id) => released.push(id),
  );
  app.dispose();
  await assert.rejects(resource, { code: 'DISPOSED' });
  assert.deepEqual(released, [42]);
});

test('AppKit keeps each continuous InfoSlider gesture in a single undo step', () => {
  /** @type {import("../kits/studio-kit/index.js").AppManifest} */
  const manifest = { id: 'test', title: 'Test', kits: ['app-kit'], entry: './main.mjs', shell: 'instrument' };
  const session = AppKit.createApp({ manifest, initial: { gain: 10 } });
  session.edit({ gain: 15 }, 'drag1');
  session.edit({ gain: 25 }, 'drag1');
  session.edit({ gain: 30 }, 'drag2');
  session.undo();
  assert.equal(session.state.gain, 25);
  session.undo();
  assert.equal(session.state.gain, 10);
  session.dispose();
});

test('AppKit can be imported without a DOM and reports a browser-only shell', async () => {
  await assert.rejects(Reflect.apply(AppKit.mountShell, undefined, [null, {}]), { code: 'UNSUPPORTED_ENV' });
});

test('NotationKit uses distinct Score room outlines and keeps lyrics', async () => {
  const glyphs = new Set();
  for (const { id } of NotationKit.scoreFonts) {
    await NotationKit.prepareScoreFont(id);
    const { svg } = NotationKit.scorePage({ steps: 16, notes: [{ n: 64, s: 0, l: 4, w: 'Hello' }] }, { font: id });
    assert.match(svg, /Hello/);
    glyphs.add(svg.match(/id="[^"]+-gClef" d="([^"]+)"/)?.[1]);
  }
  assert.ok(!glyphs.has(undefined));
  assert.equal(glyphs.size, 5);
  await assert.rejects(NotationKit.prepareScoreFont('missing'), { code: 'UNKNOWN_VALUE' });
});
