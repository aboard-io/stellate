// Comprehensive Node + Real Browser ESM test suite for Stellate 88's 26-Kit SDK.
// Verifies imports, zero globalThis.S88 side effects, command-graph proofs,
// Studio Templates + real library.json refs + zero-warning SPL, DocKit barrel resolution,
// real 48 kHz WASM rendering (+ sample banks), and live headless Chromium zero-build ESM loading.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyze as analyzeSpl } from '../tools/spl/analyzer.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RIVER_JSON = fs.readFileSync(path.join(ROOT, 'ui/songs/river.json'), 'utf8');
const DOCUMENTS_MD = fs.readFileSync(path.join(ROOT, 'ui/docs/documents.md'), 'utf8');

const SDK = await import('../kits/index.mjs');
const {
  LocaleKit,
  CommandKit,
  MusicKit,
  SongKit,
  AudioKit,
  SPLKit,
  ModelKit,
  EffectKit,
  ModKit,
  AtlasKit,
  ControlKit,
  RoomKit,
  StudioKit,
  DocKit,
  VerifyKit,
} = SDK;

// 1. Umbrella & all 26 kits import cleanly in Node without touching globalThis.S88
test('1. all 26 kits import cleanly in Node without globalThis.S88', async () => {
  assert.equal(globalThis.S88, undefined, 'importing kits must not create globalThis.S88');
  assert.equal(SDK.KIT_IDS.length, 26);
  const manifest = await SDK.loadManifest();
  assert.equal(manifest.kits.length, 26);
  for (const id of SDK.KIT_IDS) {
    const mod = await import(`../kits/${id}/index.mjs`);
    assert.ok(Object.keys(mod).length > 0, `${id} has exports`);
  }
  assert.equal(globalThis.S88, undefined, 'globalThis.S88 remains undefined after all imports');
});

// 2. LocaleKit
test('2. LocaleKit exports t, locales map, Units, formatPitchName, and LTR_MUSICAL_RULES', () => {
  assert.equal(typeof LocaleKit.t, 'function');
  assert.equal(LocaleKit.t('yard-tempo'), 'Speed');
  assert.equal(Array.isArray(LocaleKit.locales), false, 'locales must be a keyed Record, not an Array');
  assert.equal(typeof LocaleKit.locales, 'object');
  const localeKeys = Object.keys(LocaleKit.locales);
  assert.equal(localeKeys.length, 11);
  for (const code of ['en', 'ar', 'ur', 'zh-Hans']) {
    assert.ok(localeKeys.includes(code), `missing locale ${code}`);
  }
  assert.ok(LocaleKit.Units && typeof LocaleKit.Units === 'object');
  assert.equal(LocaleKit.formatPitchName(60, 'letter'), 'C4');
  assert.equal(LocaleKit.formatPitchName(60, 'solfege'), 'Do4');
  assert.equal(LocaleKit.formatPitchName(70, 'german'), 'B4');
  assert.equal(LocaleKit.formatPitchName(71, 'german'), 'H4');
  assert.equal(LocaleKit.LTR_MUSICAL_RULES.direction, 'ltr');
  assert.ok(LocaleKit.LTR_MUSICAL_RULES.keepLtr.includes('piano-roll'));
  assert.ok(LocaleKit.LTR_MUSICAL_RULES.keepLtr.includes('staff'));
});

// 3. CommandKit (native engine + explore + createHelp + rehearse + S88C adapter)
test('3. CommandKit native engine, explore, help, rehearse, and S88C adapter', async () => {
  const part = CommandKit.definePart({
    name: 'lamp',
    state: { on: false, brightness: 1 },
    commands: {
      toggle: {
        doc: 'Toggle lamp power',
        label: 'Toggle lamp',
        input: { type: 'object', properties: {} },
        can: () => true,
        does: c => ({ set: { on: !c.state.on }, back: [['toggle', {}]] }),
      },
      setBrightness: {
        doc: 'Set brightness level (1..3)',
        label: 'Brightness',
        input: { type: 'object', properties: { value: { type: 'integer', minimum: 1, maximum: 3 } }, required: ['value'] },
        can: (c, a) => {
          if (!c.state.on) return 'Turn the lamp on first';
          return c.state.brightness !== a.value || `Brightness is already ${a.value}`;
        },
        needs: () => [['toggle', {}]],
        does: (c, a) => ({ set: { brightness: a.value }, back: [['setBrightness', { value: c.state.brightness }]] }),
      },
    },
  });

  const graph = CommandKit.explore([part]);
  assert.equal(graph.whole, true);
  assert.equal(graph.broken, null);
  assert.equal(graph.states.length, 6);

  const engine = CommandKit.createEngine({ parts: [part] });
  const help = CommandKit.createHelp(engine);
  assert.deepEqual(help.way('lamp:setBrightness', { value: 2 }), [['lamp:toggle', {}]]);
  const res = engine.run('lamp:setBrightness', { value: 2 });
  assert.equal(res.ok, false);
  assert.equal(res.why, 'Turn the lamp on first');
  assert.equal(engine.run('lamp:toggle', {}).ok, true);
  assert.equal(engine.run('lamp:setBrightness', { value: 2 }).ok, true);
  assert.equal(engine.slices.lamp.brightness, 2);
  engine.run('undo', {});
  assert.equal(engine.slices.lamp.brightness, 1);

  const rehearsal = await CommandKit.rehearse({
    stage: () => {
      const g = CommandKit.createEngine({ parts: [part] });
      return { graph: g, help: CommandKit.createHelp(g), world: () => g.slices };
    },
    tasks: [{ name: 'dim-lamp', ask: 'Turn lamp on and set brightness to 3', done: w => w.lamp.on && w.lamp.brightness === 3 }],
    players: [{
      name: 'scripted',
      play: (_t, s) => {
        s.graph.run('lamp:toggle', {});
        s.graph.run('lamp:setBrightness', { value: 3 });
      },
    }],
  });
  assert.equal(rehearsal.takes[0].done, true);

  // S88C adapter
  const mockState = { playing: false };
  const mockS88C = {
    watchers: [],
    all: () => [
      { id: 'transport.play', label: 'Play', tip: 'Start playback', keys: ['Space'], words: ['start'] },
      { id: 'transport.stop', label: 'Stop', tip: 'Stop playback', needs: () => ['transport.play', {}] },
    ],
    /** @param {string} id */
    info: id => ({
      family: 'transport',
      label: id === 'transport.play' ? 'Play' : 'Stop',
      tip: id === 'transport.play' ? 'Start playback' : 'Stop playback',
      args: [],
    }),
    /** @param {string} id */
    can: id => (id === 'transport.play' ? !mockState.playing : mockState.playing),
    /** @param {string} id */
    whyNot: id => (id === 'transport.stop' ? 'Nothing is playing' : 'Already playing'),
    ctx: () => ({ playing: mockState.playing }),
    /** @param {string} id */
    needsOf: id => (id === 'transport.stop' ? [['transport.play', {}]] : []),
  };
  const adapted = CommandKit.createS88CommandAdapter(mockS88C);
  const adaptedHelp = CommandKit.createHelp(adapted);
  assert.equal(adaptedHelp.find('play')[0]?.id, 'transport.play');
  assert.deepEqual(adaptedHelp.way('transport.stop', {}), [['transport.play', {}]]);
  const nextHints = adaptedHelp.next();
  assert.ok(Array.isArray(nextHints));
  const sheetText = CommandKit.sheet(adapted);
  assert.match(sheetText, /transport\.play/);
  assert.match(sheetText, /transport\.stop/);
  adapted.close();

  const own = CommandKit.createS88CommandAdapter({ ctx: () => ({ bar: 3 }), can: () => false, whyNot: () => 'Nothing is selected', all: () => [{ id: 'note.copy', label: 'Copy',
    examples: [{ say: 'copy the first bar', args: { bar: 0 } }, { say: 'copy the last', args: { bar: 7 } }],
    next: (/** @type {unknown} */ c) => [{ command: 'note.paste', args: { bar: Number(Reflect.get(Object(c), 'bar')) }, why: 'Put it where you are' }] }, { id: 'note.paste' }] });
  const copy = own.registry.commands.get('note.copy')?.command;
  assert.deepEqual(copy?.examples?.map(e => e.say), ['copy the first bar', 'copy the last']);
  assert.deepEqual(copy?.next?.(own.context('note'), {}), [{ command: 'note.paste', args: { bar: 3 }, why: 'Put it where you are' }]);
  assert.equal(own.can('note.copy'), 'Nothing is selected');
  own.close();
});

// 4. MusicKit
test('4. MusicKit exposes Chords, Counterpoint, Rhythm, Abc, and pitch helpers', () => {
  assert.deepEqual(MusicKit.Chords.intervals('MAJ7'), [0, 4, 7, 11]);
  assert.equal(typeof MusicKit.Counterpoint.check, 'function');
  const euc = MusicKit.Rhythm.euclid(16, 5);
  assert.equal(euc.length, 5);
  assert.equal(typeof MusicKit.Abc.patternToAbc, 'function');
  assert.equal(MusicKit.midiToName(60), 'C4');
  assert.equal(MusicKit.nameToMidi('C4'), 60);
});

// 5. SongKit (Quartet, STUDIO matches live ui/sound-kinds.js, async score catalog)
test('5. SongKit SOUND_KINDS, Quartet blending/explore, and async score catalog', async () => {
  assert.ok(SongKit.SOUND_KINDS.includes('MODEL'));
  assert.ok(SongKit.SOUND_KINDS.includes('QUARTET'));
  assert.ok(SongKit.SOUND_KINDS.includes('STUDIO'));
  assert.ok(!SongKit.SOUND_KINDS.includes('RACK'));

  const q = SongKit.createQuartet({ name: 'Warm Strings', blend: { x: 0.25, y: 0.75 } });
  assert.equal(q.slots.length, 4);
  const w = SongKit.blendWeights(0.25, 0.75);
  const sum = w.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-12, `blendWeights sum should be 1, got ${sum}`);
  const mix = SongKit.evaluateQuartetMix(q);
  assert.equal(mix.length, 4);

  const blendProof = CommandKit.explore([SongKit.createQuartetPart()], {
    only: id => id === 'quartet:setBlend',
  });
  assert.equal(blendProof.whole, true);
  assert.equal(blendProof.broken, null);

  const bounded = CommandKit.explore([SongKit.createQuartetPart()], { most: 120 });
  assert.equal(bounded.broken, null);

  const scores = await SongKit.listScores();
  assert.equal(scores.length, 296);
  assert.ok(scores[0].title && scores[0].composer && scores[0].bpm > 0);
  const src = await SongKit.readScoreSource(scores[0].id);
  assert.ok(src && src.length > 20);
  const grouped = await SongKit.groupScoresByComposer();
  assert.ok(Object.keys(grouped).length > 10);
});

// 6. AudioKit (real 48 kHz WASM rendering + loadBanks)
test('6. AudioKit boots real 48 kHz WASM engine with loadBanks and renders river.json cleanly', async () => {
  const host = await AudioKit.createNodeHeadlessHost({ sampleRate: 48000, blockSize: 128, loadBanks: true });
  const engine = AudioKit.createAudioEngine(host);
  try {
    assert.equal(engine.sampleRate, 48000);
    assert.deepEqual(host.banksLoaded, ['samples', 'tables']);
    const samples = await host.call('getSamples');
    assert.ok(Array.isArray(samples) && samples.length > 0, 'loadBanks should expose sample bank entries');
    assert.equal(await engine.setSong(RIVER_JSON), true);
    await engine.call('transport', { mode: 'PATTERN' });
    await engine.start();
    const out = engine.renderBlocks(64);
    assert.equal(out.metrics.hasNaN, false);
    assert.equal(out.metrics.clipped, false);
    assert.ok(out.metrics.peak > 0.05, `expected peak > 0.05, got ${out.metrics.peak}`);
    assert.ok(out.metrics.rms > 0.005, `expected rms > 0.005, got ${out.metrics.rms}`);
    const st = host.status(0);
    assert.equal(st.transport.playing, true);
  } finally {
    engine.dispose();
  }
});

// 7. ModelKit
test('7. ModelKit validates BUILT specs, generates SPL, and async loads registry', async () => {
  const spec = ModelKit.createModelSpec('Glass Marimba');
  ModelKit.addPart(spec, 'hit', 'mallet', { hardness: 0.7 });
  ModelKit.addPart(spec, 'bar', 'bar', { decay: 0.8 });
  ModelKit.addJoin(spec, { excite: 'hit', on: 'bar' });
  ModelKit.addControl(spec, 'BRIGHT', 'Mallet hardness', 0.5, [{ part: 'hit', param: 'hardness', lo: 0.1, hi: 1, curve: 'exp' }]);
  ModelKit.setPlay(spec, { exciters: ['hit'] });
  assert.equal(ModelKit.validateModelSpec(spec).ok, true);

  const spl = ModelKit.modelSpecToSpl(spec);
  assert.match(spl, /use "instrument"/);
  assert.match(spl, /Glass Marimba/);

  // >7 controls fails
  const tooMany = structuredClone(spec);
  for (let i = 0; i < 8; i++) ModelKit.addControl(tooMany, `C${i}`, 'Extra', 0.5, []);
  const tooManyRes = ModelKit.validateModelSpec(tooMany);
  assert.equal(tooManyRes.ok, false);
  assert.ok(tooManyRes.errors.some(e => /Too many controls/i.test(e)));

  // exp curve with lo <= 0 fails
  const badExp = structuredClone(spec);
  badExp.controls[0].moves[0].lo = 0;
  const badExpRes = ModelKit.validateModelSpec(badExp);
  assert.equal(badExpRes.ok, false);
  assert.ok(badExpRes.errors.some(e => /exp curve/i.test(e)));

  const loaded = await ModelKit.loadModelRegistry();
  assert.ok(loaded.registry && typeof loaded.registry === 'object');
  assert.ok(Array.isArray(loaded.instruments) && loaded.instruments.length > 0);
  assert.ok(Array.isArray(loaded.parts) && loaded.parts.length > 0);
});

// 8. EffectKit
test('8. EffectKit catalogs 10 labs, async loads faces, and proves defineEffectLab part', async () => {
  assert.equal(EffectKit.EFFECT_LABS.length, 10);
  const faces = await EffectKit.loadEffectLabFaces();
  const faceCount = Array.isArray(faces) ? faces.length : Object.keys(faces || {}).length;
  assert.ok(faceCount > 0, 'faces.json should be non-empty');

  const lab = EffectKit.defineEffectLab({
    id: 'mini-fuzz',
    title: 'Mini Fuzz',
    params: { drive: { label: 'Drive', min: 0, max: 3, def: 1 } },
    choices: { mode: { label: 'Mode', values: ['tape', 'valve'], def: 'tape' } },
  });
  const proof = CommandKit.explore([lab.toCommandPart()]);
  assert.equal(proof.whole, true);
  assert.equal(proof.broken, null);
  assert.deepEqual(proof.never, []);
});

// 9. ModKit
test('9. ModKit evaluates LFOs/lanes and passes bounded explore() on createModPart', () => {
  assert.equal(ModKit.evaluateLfo({ shape: 0, uni: false }, 0.25), 1);
  assert.ok(Math.abs(ModKit.evaluateLfo({ shape: 0, uni: true }, 0.75)) < 1e-12);
  /** @type {readonly import('../kits/mod-kit/index.mjs').LanePoint[]} */
  const lanePts = [
    { bar: 0, val: 0, to: 'LINEAR' },
    { bar: 4, val: 100, to: 'HOLD' },
    { bar: 8, val: 20, to: 'LINEAR' },
  ];
  assert.equal(ModKit.evaluateLane(lanePts, 2), 50);
  assert.equal(ModKit.evaluateLane(lanePts, 6), 100);
  assert.equal(ModKit.evaluateLane(lanePts, 8), 20);

  const bounded = CommandKit.explore([ModKit.createModPart()], { most: 120 });
  assert.equal(bounded.broken, null);
});

// 10. SPLKit
test('10. SPLKit createSplHost, compileSplStudioToAtlas, and async loadSplSpec', async () => {
  const part = CommandKit.definePart({
    name: 'track',
    state: { level: 80, muted: false },
    commands: {
      level: {
        doc: 'Set track level',
        input: { type: 'object', properties: { value: { type: 'integer', minimum: 0, maximum: 100 } }, required: ['value'] },
        can: (c, a) => (c.state.muted ? 'Track is muted' : c.state.level !== a.value || 'Unchanged'),
        does: (c, a) => ({ set: { level: a.value }, back: [['level', { value: c.state.level }]] }),
      },
      mute: {
        doc: 'Set mute state',
        input: { type: 'object', properties: { value: { type: 'boolean' } }, required: ['value'] },
        does: (c, a) => ({ set: { muted: a.value }, back: [['mute', { value: c.state.muted }]] }),
      },
    },
  });
  const engine = CommandKit.createEngine({ parts: [part] });
  const host = SPLKit.createSplHost({ graph: engine });
  assert.equal(host.has('track.level'), true);
  assert.equal(host.exec('track.level', { value: 50 }).ok, true);
  assert.equal(engine.slices.track.level, 50);
  assert.equal(host.exec('track.mute', { value: true }).ok, true);
  assert.equal(host.check('track.level', { value: 20 }), false);
  assert.equal(host.whyNot('track.level', { value: 20 }), 'Track is muted');

  const compiled = SPLKit.compileSplStudioToAtlas({
    id: 'demo-studio',
    title: 'Demo Studio',
    tree: {
      kind: 'split_h',
      items: [
        { kind: 'panel', title: 'Mixer', body: { kind: 'fader', title: 'Main' } },
        { kind: 'tabs', items: [{ label: 'FX', body: { kind: 'knob', title: 'Drive' } }] },
      ],
    },
  });
  const validShell = AtlasKit.defineShell(compiled.shell);
  assert.equal(validShell.name, 'demo-studio-shell');
  assert.deepEqual(compiled.leafKinds.sort(), ['fader', 'knob']);
  assert.equal(compiled.data.children.length, 2);

  const spec = await SPLKit.loadSplSpec();
  assert.ok(spec === null || typeof spec === 'object');
});

// 12. AtlasKit
test('12. AtlasKit exports valid MUSIC_SHELLS, definePlugin, and theme check()', async () => {
  assert.equal(AtlasKit.MUSIC_SHELLS.daw.name, 'stellate-daw');
  assert.equal(AtlasKit.MUSIC_SHELLS.instrument.name, 'stellate-instrument');
  assert.equal(AtlasKit.MUSIC_SHELLS.pocket.name, 'stellate-pocket');
  const plugin = AtlasKit.definePlugin({
    name: 'test/echo',
    api: 1,
    version: '1',
    about: 'Test plugin',
    kinds: { echo: { name: 'Echo', say: x => String(x.name || 'Echo') } },
  });
  assert.equal(plugin.name, 'test/echo');
  const { themeOf } = await import('../ui/lib/atlas/src/look/theme.js');
  const paper = themeOf('paper');
  const cleanTheme = { ...paper, color: { ...paper.color, live: '#fe9a62' } };
  const report = await AtlasKit.check(cleanTheme);
  assert.equal(report.ok, true, AtlasKit.tell(report));
});

// 13. ControlKit (bindControl with minimal mock DOM)
test('13. ControlKit bindControl syncs value, dispatches, shows refusal tooltip, and tracks undo', () => {
  const part = CommandKit.definePart({
    name: 'gain',
    state: { value: 50, locked: false },
    commands: {
      set: {
        doc: 'Gain control',
        label: 'Gain',
        input: { type: 'object', properties: { value: { type: 'integer', minimum: 0, maximum: 100 } }, required: ['value'] },
        can: (c, a) => (c.state.locked ? 'Locked by engineer' : c.state.value !== a.value || 'Already set'),
        does: (c, a) => ({ set: { value: a.value }, back: [['set', { value: c.state.value }]] }),
      },
      lock: {
        doc: 'Toggle lock',
        input: { type: 'object', properties: { on: { type: 'boolean' } }, required: ['on'] },
        does: (c, a) => ({ set: { locked: a.on }, back: [['lock', { on: c.state.locked }]] }),
      },
    },
  });
  const engine = CommandKit.createEngine({ parts: [part] });
  const attrs = new Map();
  const listeners = new Map();
  const el = {
    value: '',
    setAttribute: (k, v) => attrs.set(k, v),
    getAttribute: k => attrs.get(k),
    addEventListener: (ev, fn) => listeners.set(ev, fn),
    removeEventListener: ev => listeners.delete(ev),
  };

  const bound = ControlKit.bindControl(engine, 'gain:set', {
    el,
    get: s => s.gain.value,
  });
  assert.equal(bound.kind, 'knob');
  assert.equal(el.value, 50);
  assert.equal(attrs.get('aria-valuemin'), '0');
  assert.equal(attrs.get('aria-valuemax'), '100');

  // Dispatch on change
  listeners.get('change')({ target: { value: '75' } });
  assert.equal(engine.slices.gain.value, 75);
  assert.equal(el.value, 75);

  // Refusal tooltip when can() fails
  engine.run('gain:lock', { on: true });
  assert.equal(attrs.get('aria-disabled'), 'true');
  assert.equal(attrs.get('title'), 'Locked by engineer');

  // Undo lock and value reactively updates bound element
  engine.run('undo', {});
  assert.equal(attrs.get('aria-disabled'), 'false');
  engine.run('undo', {});
  assert.equal(engine.slices.gain.value, 50);
  assert.equal(el.value, 50);
  bound.destroy();
  assert.equal(listeners.size, 0);
});

// 14. RoomKit (real library.json refs, Quartet slots, zero-warning executable SPL)
test('14. RoomKit acoustics, consoles/mics/library, 6 verified studio templates, zero-warning SPL, and explore()', async () => {
  /** @type {import('../kits/room-kit/index.mjs').HallAcousticsInput} */
  const hall = { width: 12, depth: 18, height: 8, material: 'WOOD', mic: [0, 2, 3], near: 6 };
  const ac = RoomKit.seatAcoustics(hall, [2, 6, 1.2]);
  assert.ok(ac.r > 0 && Number.isFinite(ac.wet) && ac.pan >= -100 && ac.pan <= 100);
  assert.ok(RoomKit.micProximity(1, 0.15) > 0);
  const eq = RoomKit.applyMicEq({ low: [1, 120] }, { lean: 1, eq: { high: [-2, 8000] } }, 0.2);
  assert.ok(Array.isArray(eq.low) && Array.isArray(eq.high));

  const [consoles, mics, lib, templates] = await Promise.all([
    RoomKit.loadConsoles(),
    RoomKit.loadMics(),
    RoomKit.loadLibraryIndex(),
    RoomKit.loadStudioTemplates(),
  ]);
  assert.equal(consoles.length, 28);
  assert.equal(mics.length, 6);
  assert.ok(lib.byId.size > 1500);
  assert.equal(templates.length, 6);

  for (const tpl of templates) {
    const v = await RoomKit.verifyStudioTemplate(tpl);
    assert.equal(v.ok, true, `${tpl.id} invalid: ${v.errors.join('; ')}`);
    const spl = RoomKit.templateToSpl(tpl);
    assert.match(spl, /^song\.init$/m);
    assert.match(spl, /^mix\.console value=/m);
    assert.match(spl, /^room\.size width=/m);
    assert.match(spl, /^section\.bars section=0 bars=/m);
    const analysis = analyzeSpl(spl, { rootDir: ROOT, filePath: `${tpl.id}.spl` });
    assert.deepEqual(analysis.diagnostics, [], `${tpl.id} SPL diagnostics: ${JSON.stringify(analysis.diagnostics)}`);
  }

  const roomProof = CommandKit.explore([RoomKit.createRoomPart()], {
    only: id => id === 'room:setMaterial' || id === 'room:setDryRoom',
  });
  assert.equal(roomProof.whole, true);
  assert.equal(roomProof.broken, null);

  const bounded = CommandKit.explore([RoomKit.createRoomPart()], { most: 120 });
  assert.equal(bounded.broken, null);
});

// 15. StudioKit
test('15. StudioKit STUDIO_KINDS, createStudioPlugin, and validateAppManifest', () => {
  assert.equal(StudioKit.STUDIO_KINDS.length, 14);
  const ids = StudioKit.STUDIO_KINDS.map(k => k.id);
  assert.ok(ids.includes('quartet'));
  assert.ok(ids.includes('room_3d'));

  const plugin = StudioKit.createStudioPlugin({ kinds: ['quartet', 'room_3d'] });
  assert.deepEqual(Object.keys(plugin.kinds).sort(), ['quartet', 'room_3d']);

  assert.equal(StudioKit.validateAppManifest({
    id: 'my-synth',
    title: 'My Synth',
    kits: ['command-kit', 'audio-kit'],
    shell: 'instrument',
    entry: './surface.js',
  }).ok, true);
  assert.equal(StudioKit.validateAppManifest({ id: 'BAD ID', shell: 'nope' }).ok, false);
});

// 16. DocKit (universal barrel-resolving generateKitSummary)
test('16. DocKit contextual help, playable Markdown parsing, and barrel-resolving generateKitSummary', async () => {
  const parsed = DocKit.parsePlayableDoc(DOCUMENTS_MD, { id: 'documents' });
  assert.ok(parsed.headings.length > 0);
  assert.ok(parsed.cells.length > 0, 'ui/docs/documents.md should contain fenced spl cells');

  const part = CommandKit.definePart({
    name: 'doc',
    state: { open: false },
    commands: {
      open: { doc: 'Open a document', label: 'Open document', input: { type: 'object', properties: {} }, can: c => !c.state.open || 'Already open', does: () => ({ set: { open: true }, back: [['close', {}]] }) },
      close: { doc: 'Close the active document', label: 'Close document', input: { type: 'object', properties: {} }, can: c => c.state.open || 'No document open', needs: () => [['open', {}]], does: () => ({ set: { open: false }, back: [['open', {}]] }) },
    },
  });
  const engine = CommandKit.createEngine({ parts: [part] });
  const ctxHelp = DocKit.createContextualHelp({ graph: engine, docs: [parsed] });
  const info = ctxHelp.helpFor('doc:close');
  assert.equal(info.enabled, false);
  assert.equal(info.why, 'No document open');
  assert.deepEqual(info.way, [['doc:open', {}]]);
  assert.ok(Array.isArray(info.next));

  const searchRes = ctxHelp.search('document');
  assert.ok(searchRes.commands.length > 0);
  assert.ok(searchRes.chapters.length > 0);

  const summary = await DocKit.generateKitSummary('room-kit');
  assert.equal(summary.name, '@stellate/room-kit');
  assert.ok(summary.skillLines > 0);
  assert.ok(summary.exports.includes('seatAcoustics'), 'should resolve acoustics.d.ts barrel');
  assert.ok(summary.exports.includes('templateToSpl'), 'should resolve templates.d.ts barrel');
  assert.ok(summary.exports.includes('createRoomPart'), 'should resolve part.d.ts barrel');
});

// 17. VerifyKit (commands + theme + real 48 kHz WASM audio with deltaRms + verifyApp)
test('17. VerifyKit verifies commands, theme, real 48 kHz WASM audio with deltaRms, and verifyApp', async () => {
  const lab = EffectKit.defineEffectLab({
    id: 'gate-lab',
    params: { drive: { label: 'Drive', min: 0, max: 3, def: 1 } },
    choices: { mode: { label: 'Mode', values: ['tape', 'valve'], def: 'tape' } },
  });
  const cmdPart = lab.toCommandPart();

  const cmdRes = VerifyKit.verifyCommandParts(cmdPart);
  assert.equal(cmdRes.ok, true, JSON.stringify(cmdRes));
  assert.equal(typeof cmdRes.states, 'number');
  assert.equal(cmdRes.whole, true);
  assert.equal(cmdRes.clashes.twice.length, 0);
  assert.equal(cmdRes.vouch.ok, true);
  assert.deepEqual(cmdRes.sweep, { defects: [], unreached: [] });
  assert.equal(cmdRes.deadEnds, 0);

  // a lock that is opened by the key, or picked in two turns. The key is the shortest way in, and the other way must be found too
  const lock = CommandKit.definePart({ name: 'lock', state: { turns: 0, inside: false }, commands: {
    key: { doc: 'Turn the key', does: () => ({ set: { turns: 2 } }) },
    pick: { doc: 'Pick the lock', can: (/** @type {{state:{turns:number}}} */ c) => c.state.turns < 2 || 'It is open',
      does: (/** @type {{state:{turns:number}}} */ c) => ({ set: { turns: c.state.turns + 1 } }) },
    enter: { doc: 'Go in', can: (/** @type {{state:{turns:number}}} */ c) => c.state.turns === 2 || 'It is locked', does: () => ({ set: { inside: true } }) },
  } });
  const rule = { node: (/** @type {object} */ s) => (Reflect.get(Reflect.get(s, 'lock'), 'inside') ? 'inside' : 'outside'),
    trace: [{ id: 'the key first', kind: /** @type {const} */ ('before'), step: 'inside', by: 'lock:key' }] };
  assert.deepEqual(CommandKit.explore([lock], rule).broken?.way.map(s => s.command), ['lock:pick', 'lock:pick', 'lock:enter']);
  const ordered = VerifyKit.verifyCommandParts(lock, { explore: rule });
  assert.equal(ordered.ok, false);
  assert.match(String(ordered.broken?.why), /the key first/);

  const { themeOf } = await import('../ui/lib/atlas/src/look/theme.js');
  const paper = themeOf('paper');
  const cleanTheme = { ...paper, color: { ...paper.color, live: '#fe9a62' } };
  const themeRes = await VerifyKit.verifyTheme(cleanTheme);
  assert.equal(themeRes.ok, true, themeRes.text);

  const host = await AudioKit.createNodeHeadlessHost({ sampleRate: 48000, blockSize: 128 });
  try {
    const audioRes = await VerifyKit.verifyAudio(
      host,
      async eng => {
        await eng.setSong(RIVER_JSON);
        await eng.call('transport', { mode: 'PATTERN' });
        await eng.start();
      },
      {
        blocks: 64,
        minPeak: 0.05,
        requireChange: true,
        mutateFn: async eng => {
          await eng.call('ramp', 't1_level', 0, 'JUMP');
        },
      },
    );
    assert.equal(audioRes.ok, true, JSON.stringify(audioRes.issues));
    assert.ok(audioRes.deltaRms !== null && audioRes.deltaRms > 0, `expected non-zero deltaRms after mutation, got ${audioRes.deltaRms}`);
  } finally {
    host.dispose();
  }

  const host2 = await AudioKit.createNodeHeadlessHost({ sampleRate: 48000, blockSize: 128 });
  try {
    const appRes = await VerifyKit.verifyApp({
      manifest: { id: 'gate-test' },
      parts: cmdPart,
      theme: cleanTheme,
      audioHost: host2,
      audioSetup: async eng => {
        await eng.setSong(RIVER_JSON);
        await eng.call('transport', { mode: 'PATTERN' });
        await eng.start();
      },
      audioOpts: { blocks: 64, minPeak: 0.05 },
    });
    assert.equal(appRes.ok, true, JSON.stringify(appRes));
    assert.equal(appRes.id, 'gate-test');
  } finally {
    host2.dispose();
  }
});

/**
 * Load Playwright Chromium, preferring whichever installed package has its browser binary present.
 * @returns {Promise<{ chromium: { launch(opts?: { executablePath?: string; args?: string[] }): Promise<{ newPage(opts?: { viewport?: { width: number; height: number } }): Promise<{ on(event: string, fn: (...args: unknown[]) => void): void; goto(url: string): Promise<unknown>; waitForFunction(fn: () => unknown, arg?: unknown, opts?: { timeout?: number }): Promise<unknown>; evaluate<R>(fn: () => R): Promise<R> }>; close(): Promise<void> }> }; executablePath: string | undefined }>}
 */
async function loadChromium() {
  const req = createRequire(import.meta.url);
  for (const pkg of ['playwright', 'playwright-core']) {
    try {
      /** @type {unknown} */
      const mod = req(pkg);
      const chromium = typeof mod === 'object' && mod !== null ? Reflect.get(mod, 'chromium') : undefined;
      if (
        typeof chromium === 'object'
        && chromium !== null
        && typeof Reflect.get(chromium, 'launch') === 'function'
        && typeof Reflect.get(chromium, 'executablePath') === 'function'
      ) {
        const execPath = Reflect.get(chromium, 'executablePath').call(chromium);
        if (typeof execPath === 'string' && fs.existsSync(execPath)) {
          return { chromium, executablePath: undefined };
        }
      }
    } catch { /* try next package */ }
  }
  const { chromium } = await import('playwright-core');
  const executablePath = process.env.CHROMIUM || [
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find(p => fs.existsSync(p));
  return { chromium, executablePath };
}

// 18. Real headless Chromium zero-build browser ESM verification
test('18. real headless Chromium imports /kits/index.mjs with zero errors and working fetch/DOM bindings', async t => {
  const { chromium, executablePath } = await loadChromium();
  /** @type {Record<string, string>} */
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.ts': 'text/plain; charset=utf-8',
    '.spl': 'text/plain; charset=utf-8',
  };
  const srv = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    if (pathname === '/__kits_browser_test.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return res.end(`<!doctype html><head><link rel="icon" href="data:,"></head><body><script type="module">
        try {
          const SDK = await import('/kits/index.mjs');
          const manifest = await SDK.loadManifest();
          const [consoles, mics, templates, scores, faces, modelReg, roomSummary] = await Promise.all([
            SDK.RoomKit.loadConsoles(),
            SDK.RoomKit.loadMics(),
            SDK.RoomKit.loadStudioTemplates(),
            SDK.SongKit.listScores(),
            SDK.EffectKit.loadEffectLabFaces(),
            SDK.ModelKit.loadModelRegistry(),
            SDK.DocKit.generateKitSummary('room-kit'),
          ]);

          const part = SDK.CommandKit.definePart({
            name: 'gain',
            state: { value: 40, locked: false },
            commands: {
              set: {
                doc: 'Gain',
                label: 'Gain',
                input: { type: 'object', properties: { value: { type: 'integer', minimum: 0, maximum: 100 } }, required: ['value'] },
                can: (c, a) => (c.state.locked ? 'Locked' : c.state.value !== a.value || 'Unchanged'),
                does: (c, a) => ({ set: { value: a.value }, back: [['set', { value: c.state.value }]] }),
              },
              lock: {
                doc: 'Lock',
                input: { type: 'object', properties: { on: { type: 'boolean' } }, required: ['on'] },
                does: (c, a) => ({ set: { locked: a.on }, back: [['lock', { on: c.state.locked }]] }),
              },
            },
          });
          const engine = SDK.CommandKit.createEngine({ parts: [part] });
          const bound = SDK.ControlKit.bindControl(engine, 'gain:set', { get: s => s.gain.value });
          document.body.appendChild(bound.el);
          bound.el.value = '80';
          bound.el.dispatchEvent(new Event('change'));
          const afterChange = engine.slices.gain.value;
          engine.run('gain:lock', { on: true });
          const lockedAttr = bound.el.getAttribute('aria-disabled');
          const lockedTitle = bound.el.getAttribute('title');
          engine.run('undo', {});
          const unlockedAttr = bound.el.getAttribute('aria-disabled');
          engine.run('undo', {});
          const afterUndo = engine.slices.gain.value;
          bound.destroy();

          window.__KIT_RES = {
            ok: true,
            s88Global: globalThis.S88 === undefined,
            kitIds: SDK.KIT_IDS.length,
            manifestKits: manifest.kits.length,
            consoles: consoles.length,
            mics: mics.length,
            templates: templates.length,
            scores: scores.length,
            hasFaces: (Array.isArray(faces) ? faces.length : Object.keys(faces || {}).length) > 0,
            hasModelRegistry: !!modelReg?.registry,
            roomExports: roomSummary.exports,
            translatedTempo: SDK.LocaleKit.t('yard-tempo'),
            solfege: SDK.LocaleKit.formatPitchName(60, 'solfege'),
            tag: bound.el.tagName,
            afterChange,
            lockedAttr,
            lockedTitle,
            unlockedAttr,
            afterUndo,
          };
        } catch (e) {
          window.__KIT_RES = { ok: false, error: String(e && e.stack || e) };
        }
      </script></body>`);
      return;
    }
    const target = path.resolve(ROOT, '.' + pathname);
    if (!target.startsWith(ROOT + path.sep) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      res.writeHead(404);
      return res.end('Not found');
    }
    res.writeHead(200, { 'content-type': mime[path.extname(target)] || 'application/octet-stream' });
    fs.createReadStream(target).pipe(res);
  });

  t.after(() => new Promise(resolve => {
    srv.close(() => resolve(undefined));
    srv.closeAllConnections();
  }));
  await new Promise((resolve, reject) => {
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => resolve(undefined));
  });
  const address = srv.address();
  assert.ok(address && typeof address !== 'string');
  const { port } = address;
  const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ['--no-sandbox', '--disable-audio-output'] });
  /** @type {string[]} */
  const pageErrors = [];
  /** @type {string[]} */
  const consoleErrors = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', err => pageErrors.push(String(err)));
    page.on('console', msg => {
      if (typeof msg === 'object' && msg !== null && typeof Reflect.get(msg, 'type') === 'function' && Reflect.get(msg, 'type').call(msg) === 'error') {
        const textFn = Reflect.get(msg, 'text');
        consoleErrors.push(typeof textFn === 'function' ? String(textFn.call(msg)) : String(msg));
      }
    });
    await page.goto(`http://127.0.0.1:${port}/__kits_browser_test.html`);
    await page.waitForFunction(() => window.__KIT_RES, undefined, { timeout: 15000 });
    const res = await page.evaluate(() => window.__KIT_RES);
    assert.equal(res.ok, true, res.error || 'browser ESM check failed');
    assert.equal(res.s88Global, true, 'browser must not create globalThis.S88');
    assert.equal(res.kitIds, 26);
    assert.equal(res.manifestKits, 26);
    assert.equal(res.consoles, 28);
    assert.equal(res.mics, 6);
    assert.equal(res.templates, 6);
    assert.equal(res.scores, 296);
    assert.equal(res.hasFaces, true);
    assert.equal(res.hasModelRegistry, true);
    assert.ok(res.roomExports.includes('seatAcoustics'));
    assert.ok(res.roomExports.includes('templateToSpl'));
    assert.equal(res.translatedTempo, 'Speed');
    assert.equal(res.solfege, 'Do4');
    assert.equal(res.tag, 'INPUT');
    assert.equal(res.afterChange, 80);
    assert.equal(res.lockedAttr, 'true');
    assert.equal(res.lockedTitle, 'Locked');
    assert.equal(res.unlockedAttr, 'false');
    assert.equal(res.afterUndo, 40);
    assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
    assert.deepEqual(consoleErrors, [], `console errors: ${consoleErrors.join('; ')}`);
  } finally {
    await browser.close();
  }
});

// 19. Real headless Chromium proof for ControlKit.loadPlain(), AudioKit web-worklet, and AtlasKit WebGL/canvas
test('19. real headless Chromium proves ControlKit.loadPlain(), AudioKit web-worklet, and AtlasKit WebGL/canvas', async t => {
  const { chromium, executablePath } = await loadChromium();
  /** @type {Record<string, string>} */
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.wasm': 'application/wasm',
  };
  const srv = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url || '/', 'http://127.0.0.1').pathname);
    const headers = {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cache-Control': 'no-cache',
    };
    if (pathname === '/__kits_runtime_proof.html') {
      res.writeHead(200, { ...headers, 'content-type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><head><link rel="icon" href="data:,"><style>html,body{margin:0;padding:0}#atlas-box{width:960px;height:540px;position:relative}</style></head><body><div id="plain-box"></div><div id="atlas-box"></div><script type="module">
        try {
          const SDK = await import('/kits/index.mjs');

          // A. ControlKit.loadPlain() — icons, accessible knob/slider/choice widgets, live interaction
          const plain = await SDK.ControlKit.loadPlain();
          const plainBox = document.getElementById('plain-box');
          const iconEl = plain.icon('play', 16);
          const iconCount = Object.keys(plain.ICONS).length;
          const drawnIconSvg = plain.Icons.svg('fx:DELAYLAB', 16);
          let driveVal = 25;
          const knobEl = plain.knob({ label: 'Drive', min: 0, max: 100, step: 5, value: driveVal, set: v => { driveVal = v; } });
          let mixVal = 50;
          const sliderEl = plain.slider({ label: 'Mix', min: 0, max: 100, step: 1, value: mixVal, set: v => { mixVal = v; } });
          let modeVal = 'tape';
          const choiceEl = plain.choice('Mode', [['tape', 'Tape'], ['valve', 'Valve']], modeVal, v => { modeVal = v; });
          plainBox.append(iconEl, knobEl, sliderEl, choiceEl);
          const knobAriaBefore = knobEl.getAttribute('aria-valuenow');
          knobEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
          const knobAriaAfter = knobEl.getAttribute('aria-valuenow');
          const buttons = [...choiceEl.querySelectorAll('button')];
          const valveBtn = buttons.find(b => b.textContent?.includes('Valve'));
          valveBtn?.click();

          // B. AudioKit + real ui/worklet.js + ui/s88engine.wasm via OfflineAudioContext
          const ac = new OfflineAudioContext(2, 128 * 32, 48000);
          await ac.audioWorklet.addModule('/ui/s88engine.js');
          await ac.audioWorklet.addModule('/ui/clockin.js');
          await ac.audioWorklet.addModule('/ui/status.js');
          await ac.audioWorklet.addModule('/ui/worklet.js');
          const program = await WebAssembly.compileStreaming(fetch('/ui/s88engine.wasm'));
          const node = new AudioWorkletNode(ac, 's88', {
            numberOfInputs: 0,
            numberOfOutputs: 1,
            outputChannelCount: [2],
            processorOptions: { program, memory: 64 },
          });
          let nextId = 1;
          const pending = new Map();
          const statusListeners = new Set();
          const ready = new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('AudioWorklet ready timeout')), 10000);
            node.onprocessorerror = e => { clearTimeout(timer); reject(new Error('AudioWorklet processorerror: ' + e)); };
            node.port.onmessage = ({ data }) => {
              if (data.type === 'ready') { clearTimeout(timer); resolve(undefined); }
              else if (data.type === 'need') {
                // Offline audio time cannot advance until start() resolves.
                const pieces = data.list.map(async ([id, file]) => {
                  if (!file.startsWith('cards/')) return [id, null];
                  try {
                    const response = await fetch('/ui/' + file, {signal: AbortSignal.timeout(2000)});
                    return [id, response.ok ? await response.arrayBuffer() : null];
                  } catch { return [id, null]; }
                });
                Promise.all(pieces).then(list => node.port.postMessage({type:'pieces', list}));
              } else if (data.type === 'result') {
                const done = pending.get(data.id);
                pending.delete(data.id);
                if (done) done(JSON.parse(data.json));
              } else if (data.type === 'status') {
                for (const fn of statusListeners) fn(data.text);
              }
            };
          });
          await ready;
          const backend = {
            call(cmd, ...args) {
              return new Promise(done => {
                const id = nextId++;
                pending.set(id, done);
                node.port.postMessage({ type: 'call', id, cmd, args });
              });
            },
            midi(status, d1, d2) {
              node.port.postMessage({ type: 'midi', status, d1, d2 });
            },
            addEventListener(name, fn) { if (name === 's88status') statusListeners.add(fn); },
            removeEventListener(name, fn) { if (name === 's88status') statusListeners.delete(fn); },
          };
          const host = SDK.AudioKit.createBrowserHost(backend, { kind: 'web-worklet', sampleRate: 48000, blockSize: 128 });
          const audio = SDK.AudioKit.createAudioEngine(host);
          const unsub = host.subscribeStatus(() => {});
          const riverJson = await fetch('/ui/songs/river.json').then(r => r.text());
          await audio.call('setSong', riverJson);
          await audio.start();
          node.connect(ac.destination);
          const rendered = await ac.startRendering();
          const metrics = SDK.AudioKit.analyzeBuffer(rendered.getChannelData(0), rendered.getChannelData(1));
          unsub();
          node.port.postMessage({ type: 'dispose' });
          node.disconnect();
          node.port.close();
          audio.dispose();
          let disposedCode = '';
          try { await audio.call('stop'); } catch (err) { disposedCode = SDK.isKitError(err) ? err.code : ''; }

          // C. Canvas / WebGL kit — AtlasKit.createAtlas() + ControlKit.drawEffectPicture()
          const atlasBox = document.getElementById('atlas-box');
          const studioPlugin = SDK.StudioKit.createStudioPlugin({ kinds: ['quartet', 'effect_lab'] });
          const atlas = SDK.AtlasKit.createAtlas(atlasBox, {
            data: SDK.AtlasKit.fromTree({
              id: 'studio',
              name: 'Studio',
              children: [
                { id: 'osc', name: 'Oscillator', kind: 'quartet', data: { to: ['flt'] } },
                { id: 'flt', name: 'Filter', kind: 'effect_lab' },
              ],
            }),
            shell: SDK.AtlasKit.MUSIC_SHELLS.daw,
            use: [SDK.AtlasKit.flowPlugin, studioPlugin],
          });
          await atlas.ready;
          for (let f = 0; f < 30 && atlas.shown().length < 2; f++) {
            await new Promise(r => requestAnimationFrame(r));
          }
          const atlasCanvas = atlasBox.querySelector('canvas');
          const shownIds = atlas.shown().map(s => s.id);
          const shownCount = shownIds.length;
          const svgOut = atlas.toSVG();
          let atlasDistinctColors = 0;
          if (atlasCanvas && atlasCanvas.width > 0 && atlasCanvas.height > 0) {
            const probe = document.createElement('canvas');
            probe.width = Math.min(240, atlasCanvas.width);
            probe.height = Math.min(135, atlasCanvas.height);
            const pctx = probe.getContext('2d');
            pctx.drawImage(atlasCanvas, 0, 0, probe.width, probe.height);
            const px = pctx.getImageData(0, 0, probe.width, probe.height).data;
            const seen = new Set();
            for (let i = 0; i < px.length; i += 16) {
              seen.add((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
              if (seen.size > 32) break;
            }
            atlasDistinctColors = seen.size;
          }
          const atlasCanvasSize = atlasCanvas ? [atlasCanvas.width, atlasCanvas.height] : [0, 0];
          const atlasRenderer = atlasCanvas ? (atlasCanvas.getContext('webgl2') ? 'webgl2' : '2d') : 'none';
          atlas.destroy();

          const fxPic = SDK.ControlKit.drawEffectPicture(
            { kind: 'response', hz: [80, 400, 2000, 8000], curves: [[0, 1.5, -3, -12]] },
            240,
            120,
          );

          window.__KIT_RUNTIME_RES = {
            ok: true,
            plain: {
              iconCount,
              hasSvgChild: Boolean(iconEl.querySelector('svg')),
              drawnIconPrefix: drawnIconSvg.slice(0, 4),
              knobAriaBefore,
              knobAriaAfter,
              driveVal,
              sliderAria: sliderEl.getAttribute('aria-valuenow'),
              modeVal,
            },
            worklet: {
              kind: host.kind,
              frames: metrics.frames,
              peak: metrics.peak,
              hasNaN: metrics.hasNaN,
              clipped: metrics.clipped,
              disposedCode,
            },
            canvas: {
              atlasCanvasSize,
              atlasRenderer,
              shownIds,
              shownCount,
              atlasDistinctColors,
              svgPrefix: svgOut.slice(0, 4),
              fxHasPath: fxPic.html.includes('<path'),
            },
          };
        } catch (e) {
          window.__KIT_RUNTIME_RES = { ok: false, error: String(e && e.stack || e) };
        }
      </script></body>`);
      return;
    }
    const target = process.env.S88_ENGINE_DIR && /^\/ui\/s88engine\.(js|wasm)$/.test(pathname)
      ? path.resolve(ROOT, process.env.S88_ENGINE_DIR, path.basename(pathname))
      : path.resolve(ROOT, '.' + pathname);
    if (!target.startsWith(ROOT + path.sep) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { ...headers, 'content-type': mime[path.extname(target)] || 'application/octet-stream' });
    fs.createReadStream(target).pipe(res);
  });

  t.after(() => new Promise(resolve => {
    srv.close(() => resolve(undefined));
    srv.closeAllConnections();
  }));
  await new Promise((resolve, reject) => {
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => resolve(undefined));
  });
  const address = srv.address();
  assert.ok(address && typeof address !== 'string');
  const { port } = address;
  const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ['--no-sandbox', '--disable-audio-output'] });
  /** @type {string[]} */
  const pageErrors = [];
  /** @type {string[]} */
  const consoleErrors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('pageerror', err => pageErrors.push(String(err)));
    page.on('console', msg => {
      if (typeof msg === 'object' && msg !== null && typeof Reflect.get(msg, 'type') === 'function' && Reflect.get(msg, 'type').call(msg) === 'error') {
        const textFn = Reflect.get(msg, 'text');
        consoleErrors.push(typeof textFn === 'function' ? String(textFn.call(msg)) : String(msg));
      }
    });
    await page.goto(`http://127.0.0.1:${port}/__kits_runtime_proof.html`);
    await page.waitForFunction(() => Boolean(Reflect.get(window, '__KIT_RUNTIME_RES')), undefined, { timeout: 25000 });
    /** @type {unknown} */
    const raw = await page.evaluate(() => Reflect.get(window, '__KIT_RUNTIME_RES'));
    assert.ok(raw && typeof raw === 'object');
    assert.equal(Reflect.get(raw, 'ok'), true, String(Reflect.get(raw, 'error') || 'runtime proof failed'));
    const plain = Reflect.get(raw, 'plain');
    assert.ok(plain && typeof plain === 'object');
    assert.ok(Number(Reflect.get(plain, 'iconCount')) >= 30);
    assert.equal(Reflect.get(plain, 'hasSvgChild'), true);
    assert.equal(Reflect.get(plain, 'drawnIconPrefix'), '<svg');
    assert.equal(Reflect.get(plain, 'knobAriaBefore'), '25');
    assert.equal(Reflect.get(plain, 'knobAriaAfter'), '30');
    assert.equal(Reflect.get(plain, 'driveVal'), 30);
    assert.equal(Reflect.get(plain, 'sliderAria'), '50');
    assert.equal(Reflect.get(plain, 'modeVal'), 'valve');

    const worklet = Reflect.get(raw, 'worklet');
    assert.ok(worklet && typeof worklet === 'object');
    assert.equal(Reflect.get(worklet, 'kind'), 'web-worklet');
    assert.equal(Reflect.get(worklet, 'frames'), 4096);
    assert.equal(Reflect.get(worklet, 'hasNaN'), false);
    assert.equal(Reflect.get(worklet, 'clipped'), false);
    assert.ok(Number(Reflect.get(worklet, 'peak')) > 0.01, `expected audible worklet peak, got ${String(Reflect.get(worklet, 'peak'))}`);
    assert.equal(Reflect.get(worklet, 'disposedCode'), 'DISPOSED');

    const canvas = Reflect.get(raw, 'canvas');
    assert.ok(canvas && typeof canvas === 'object');
    const size = Reflect.get(canvas, 'atlasCanvasSize');
    assert.ok(Array.isArray(size) && Number(size[0]) > 0 && Number(size[1]) > 0);
    assert.ok(Number(Reflect.get(canvas, 'shownCount')) >= 1, `expected shown items, got ${JSON.stringify(Reflect.get(canvas, 'shownIds'))}`);
    assert.ok(Number(Reflect.get(canvas, 'atlasDistinctColors')) > 1, 'Atlas canvas should render multiple distinct colors');
    assert.equal(Reflect.get(canvas, 'svgPrefix'), '<svg');
    assert.equal(Reflect.get(canvas, 'fxHasPath'), true);
    t.diagnostic(JSON.stringify({ plain, worklet, canvas }));

    assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join('; ')}`);
    assert.deepEqual(consoleErrors, [], `console errors: ${consoleErrors.join('; ')}`);
  } finally {
    await browser.close();
  }
});
