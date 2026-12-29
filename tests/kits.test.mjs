// Comprehensive Node + Real Browser ESM test suite for Stellate 88's 17-Kit SDK.
// Verifies imports, zero globalThis.S88 side effects, command-graph proofs,
// Studio Templates + real library.json refs + zero-warning SPL, DocKit barrel resolution,
// real 48 kHz WASM rendering (+ sample banks), and live headless Chromium zero-build ESM loading.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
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
  VideoKit,
  AtlasKit,
  ControlKit,
  RoomKit,
  StudioKit,
  DocKit,
  VerifyKit,
} = SDK;

// 1. Umbrella & all 17 Kits import cleanly in Node without touching globalThis.S88
test('1. all 17 kits import cleanly in Node without globalThis.S88', async () => {
  assert.equal(globalThis.S88, undefined, 'importing kits must not create globalThis.S88');
  assert.equal(SDK.KIT_IDS.length, 17);
  const manifest = await SDK.loadManifest();
  assert.equal(manifest.kits.length, 17);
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
    info: id => ({
      family: 'transport',
      label: id === 'transport.play' ? 'Play' : 'Stop',
      tip: id === 'transport.play' ? 'Start playback' : 'Stop playback',
      args: [],
    }),
    can: id => (id === 'transport.play' ? !mockState.playing : mockState.playing),
    whyNot: id => (id === 'transport.stop' ? 'Nothing is playing' : 'Already playing'),
    ctx: () => ({ playing: mockState.playing }),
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

// 5. SongKit (Quartet replaces Neuron, STUDIO matches live ui/sound-kinds.js, async score catalog)
test('5. SongKit SOUND_KINDS, Quartet blending/explore, and async score catalog', async () => {
  assert.ok(SongKit.SOUND_KINDS.includes('MODEL'));
  assert.ok(SongKit.SOUND_KINDS.includes('QUARTET'));
  assert.ok(SongKit.SOUND_KINDS.includes('STUDIO'));
  assert.ok(!SongKit.SOUND_KINDS.includes('NEURON'));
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
  assert.equal(scores.length, 478);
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

// 11. VideoKit
test('11. VideoKit exports 10 VIDEO_MODES and createVideoEngine facade', async () => {
  assert.equal(VideoKit.VIDEO_MODES.length, 10);
  const calls = [];
  const ve = VideoKit.createVideoEngine({
    call: async (cmd, ...args) => {
      calls.push([cmd, ...args]);
      return true;
    },
  });
  await ve.setMode('plasma');
  await ve.setSize(320, 200);
  await ve.renderFrame(1.5);
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[0], ['setMode', 'plasma']);
  assert.deepEqual(calls[1], ['setSize', 320, 200]);
  assert.deepEqual(calls[2], ['renderFrame', 1.5]);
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
    assert.ok(audioRes.deltaRms > 0, `expected non-zero deltaRms after mutation, got ${audioRes.deltaRms}`);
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

// 18. Real headless Chromium zero-build browser ESM verification
test('18. real headless Chromium imports /kits/index.mjs with zero errors and working fetch/DOM bindings', async t => {
  const { chromium } = await import('playwright-core');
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
  const executablePath = process.env.CHROMIUM || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => fs.existsSync(p));
  const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ['--no-sandbox'] });
  /** @type {string[]} */
  const pageErrors = [];
  /** @type {string[]} */
  const consoleErrors = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', err => pageErrors.push(String(err)));
    page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
    await page.goto(`http://127.0.0.1:${port}/__kits_browser_test.html`);
    await page.waitForFunction(() => window.__KIT_RES, undefined, { timeout: 15000 });
    const res = await page.evaluate(() => window.__KIT_RES);
    assert.equal(res.ok, true, res.error || 'browser ESM check failed');
    assert.equal(res.s88Global, true, 'browser must not create globalThis.S88');
    assert.equal(res.kitIds, 17);
    assert.equal(res.manifestKits, 17);
    assert.equal(res.consoles, 28);
    assert.equal(res.mics, 6);
    assert.equal(res.templates, 6);
    assert.equal(res.scores, 478);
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
