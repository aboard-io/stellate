import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  AppKit,
  AnalysisKit,
  AudioKit,
  CompositionKit,
  NotationKit,
  PerformanceKit,
  PhysicsKit,
  PublishKit,
  SamplingKit,
} from 'stellate88/kits';
import * as factory from '../apps/instrument-factory/main.mjs';

test('Instrument Factory: every excitation, body and output is playable', async (t) => {
  const host = await AudioKit.createNodeHeadlessHost();
  t.after(() => host.dispose());
  for (const exciter of factory.choices.exciter)
    for (const body of factory.choices.body)
      for (const output of factory.choices.output) {
        const state = { ...factory.initial, exciter, body, output };
        const project = factory.project(state);
        const ops = project.tracks[0]?.patch?.ops;
        assert.ok(Array.isArray(ops) && ops[0]?.inst);
        const check = host.callSync('builtCheck', ops[0].inst);
        assert.ok(check && typeof check === 'object');
        assert.ok(!('error' in check && check.error), JSON.stringify(check));
        host.callSync('setSong', JSON.stringify(project));
        await host.start();
        const { metrics } = host.renderBlocks(190);
        assert.ok(
          !metrics.hasNaN && metrics.rms > 0.001 && metrics.peak <= 1,
          [exciter, body, output].join('/'),
        );
        await host.stop();
      }
});

test('Standalone examples can pass a whole project to the next player', async () => {
  for (const id of [
    'instrument-factory',
    'trading-fours',
    'foley-department',
    'tiny-opera',
    'playable-records',
  ]) {
    const base = new URL('../apps/' + id + '/', import.meta.url);
/** @type {import("../apps/contracts.js").Manifest} */
    const manifest = JSON.parse(await readFile(new URL('app.json', base), 'utf8'));
    /** @type {import("../apps/contracts.js").Example} */
    const { initial, project } = await import(new URL(manifest.entry, base).href);
    const session = AppKit.createApp({ manifest, initial });
    const song = project(session.state);
    const after = await PublishKit.readSong(await PublishKit.studioLink(song));
    assert.ok(Array.isArray(after.tracks));
    /** @type {typeof song.tracks} */
    const tracks = after.tracks;
    for (const t of tracks)
      for (const p of t.patterns) p.notes = p.notes.map((n) => ({ p: 100, c: 0, r: 1, o: 0, ...n }));
    // The link codec omits unused modulation slots and implicit note defaults.
    /** @param {Pick<typeof song,"tracks">} piece */
    const musicalParts = ({ tracks }) =>
      tracks.map(({ name, level, patterns, patch }) => {
        assert.ok(patch);
        return { name, level, patterns, ops: patch.ops };
      });
    assert.deepEqual(musicalParts({tracks}), musicalParts(song));
    const original = session.save();
    session.edit({ ...initial, bpm: 144 });
    session.load(original);
    assert.deepEqual(session.state, initial);
    session.dispose();
  }
});

test('One note grows into a score with an editable variation and a rest', async () => {
  const single = NotationKit.editNote({ steps: 16, notes: [] }, 60, 0, 4);
  const pair = NotationKit.editNote(single, 67, 8, 4);
  assert.deepEqual(NotationKit.editNote(pair, 67, 8), single);
  assert.throws(() => NotationKit.editNote(pair, 60, 15, 2));
  const intro = CompositionKit.arrange([single, pair, { steps: 16, notes: [] }, { ...pair, transpose: 7 }]);
  const style = await CompositionKit.genre('House');
  assert.ok(style);
  const song = CompositionKit.song('Drop', [{ name: 'Lead', ...intro }], style.bpm);
  assert.equal(song.sections[0]?.bars, 4);
  assert.equal(NotationKit.activeNotes(intro, 34).length, 0);
  assert.equal(NotationKit.activeNotes(intro, 48)[0]?.n, 67);
  assert.equal(await CompositionKit.genre('missing genre'), null);
  assert.throws(() => CompositionKit.song('Bad', []));
});

test('Listening room: a moving player changes microphone distance without changing bounce time', () => {
  /** @type {import("../kits/room-kit/index.js").HallAcousticsInput} */
  const hall = { width: 12, depth: 18, height: 8, material: 'WOOD', mic: [0, 2, 3], near: 6 };
  /** @param {number} x */
  const hear = (x) => PhysicsKit.impacts({ height: 1, velocity: 0 }, 2, hall, [x, 6, 1.2]).hits;
  const a = hear(0),
    b = hear(4);
  assert.ok(a[0] && a[1] && b[0]);
  assert.ok(b[0].r > a[0].r);
  assert.equal(a[0].time, b[0].time);
  assert.ok(a[0].decay > 0 && a[1].velocity < a[0].velocity);
});

test('Sound detective: find, map and retune a recorded note for a pocket orchestra', () => {
  const input = Float32Array.from(
    { length: 48000 },
    (_, i) => Math.sin((2 * Math.PI * 440 * i) / 48000) * 0.5,
  );
  const [note] = AnalysisKit.detectNotes(input, 48000);
  assert.ok(note);
  assert.equal(note.key, 69);
  const zone = { low: 50, high: 90, root: note.key, input };
  const map = [
    { ...zone, root: 60 },
    { ...zone, loud: 70 },
    { ...zone, soft: 71 },
  ];
  assert.equal(SamplingKit.zoneFor(map, 72, 100), map[2]);
  assert.equal(SamplingKit.zoneFor(map, 42), null);
  assert.throws(() => SamplingKit.zoneFor([{ ...zone, high: 0 }], 60));
  const higher = SamplingKit.playSample(zone.input, { root: zone.root, note: 81 });
  assert.ok(Math.abs(AnalysisKit.pitch(higher, 48000).hz - 880) < 2);
});

test('Baton: follow a tapped tempo and grade a slightly early entrance', () => {
  const bpm = PerformanceKit.tapTempo([0, 500, 1000, 1800]);
  assert.equal(bpm, 120);
  assert.throws(() => PerformanceKit.tapTempo([0, 0]));
  assert.throws(() => PerformanceKit.tapTempo(Array(3)));
  const band = PerformanceKit.practice([{ s: 4, n: 65, l: 4 }], bpm);
  assert.equal(Math.round(band.press(65, 465).delta ?? NaN), -35);
});

test('Shared state: failed import keeps the current project and a no-op preserves undo', () => {
  /** @type {import("../kits/studio-kit/index.js").AppManifest} */
  const manifest = { id: 'solo', title: 'Solo', entry: './main.mjs', kits: ['app-kit'], shell: 'instrument' };
  /** @type {Error[]} */
  const errors = [];
  /** @type {number[]} */
  const released = [];
  const app = AppKit.createApp({
    manifest,
    initial: { key: 60 },
    accept: (v) => !!v && typeof v === 'object' && 'key' in v && Number.isInteger(v.key),
    storage: {
      getItem: () => '{',
      setItem: () => {
        throw Error('Quota');
      },
    },
    onError: (e) => errors.push(e),
  });
  app.edit({ key: 62 });
  assert.equal(app.edit({ key: 62 }), false);
  assert.throws(() => app.load(PublishKit.pack('solo', { other: 1 })));
  assert.equal(app.state.key, 62);
  assert.equal(errors.length, 2);
  app.undo();
  assert.equal(app.state.key, 60);
  for (const x of [new Date(), NaN, Array(2), Infinity, undefined])
    assert.throws(() => PublishKit.pack('solo', { x }));
  app.onClose(() => released.push(1));
  app.onClose(() => released.push(2));
  app.dispose();
  assert.deepEqual(released, [2, 1]);
});
