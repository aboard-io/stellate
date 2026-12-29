// Property and adversarial-input tests for all 17 Stellate 88 SDK kits.
// Exercises odd values: NaN, -0, Infinity, -Infinity, huge numbers (1e308, MAX_SAFE_INTEGER + 1),
// sparse arrays, __proto__ pollution payloads, frozen inputs, cyclic graphs, wrong brands,
// post-dispose calls, and immutability of returned objects and constants.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AtlasKit,
  AudioKit,
  CommandKit,
  ControlKit,
  DocKit,
  EffectKit,
  InstrumentKit,
  LocaleKit,
  ModKit,
  ModelKit,
  MusicKit,
  RoomKit,
  SPLKit,
  SongKit,
  StudioKit,
  VerifyKit,
  VideoKit,
  isKitError,
} from '../kits/index.mjs';

/**
 * Assert `fn` throws a typed KitError with expected code, non-empty path, and plain sentence message.
 * @param {() => unknown} fn
 * @param {string} [expectedCode]
 */
function assertKitThrows(fn, expectedCode) {
  assert.throws(fn, err => {
    assert.ok(isKitError(err), `Expected typed KitError, got ${String(err)}`);
    assert.equal(typeof err.code, 'string');
    assert.equal(typeof err.path, 'string');
    assert.ok(err.message.length > 0 && /[.!?]$/.test(err.message) || err.message.length > 5, `Expected plain sentence: ${err.message}`);
    if (expectedCode) assert.equal(err.code, expectedCode, `Expected code ${expectedCode}, got ${err.code} (${err.message})`);
    return true;
  });
}

/** @param {() => Promise<unknown>} fn @param {string} [expectedCode] */
async function assertKitRejects(fn, expectedCode) {
  await assert.rejects(fn, err => {
    assert.ok(isKitError(err), `Expected typed KitError, got ${String(err)}`);
    if (expectedCode) assert.equal(err.code, expectedCode);
    return true;
  });
}

const BAD_NUMBERS = [NaN, Infinity, -Infinity, 1e308, -1e308];
const PROTO_OBJ = /** @type {Record<string, unknown>} */ (JSON.parse('{"__proto__":{"polluted":true}}'));

test('1. Exported constants across all kits are deeply frozen (cannot break internals)', () => {
  const constants = [
    LocaleKit.NOTE_NAMING_MODES,
    LocaleKit.LTR_MUSICAL_RULES,
    LocaleKit.LTR_MUSICAL_RULES.keepLtr,
    SongKit.SOUND_KINDS,
    SongKit.QUARTET_SLOT_KINDS,
    AudioKit.CPP_TARGETS,
    AudioKit.CPP_TARGETS[0],
    InstrumentKit.INSTRUMENT_FAMILIES,
    ModelKit.BUILT_LIMITS,
    ModelKit.RESONATORS,
    ModelKit.EXCITERS,
    ModelKit.RADIATORS,
    EffectKit.EFFECT_LIMITS,
    EffectKit.SOUND_PATH_STAGES,
    EffectKit.EFFECT_LABS,
    EffectKit.EFFECT_LABS[0],
    EffectKit.EFFECT_LABS[0]?.front,
    ModKit.LFO_SHAPES,
    ModKit.MOD_SOURCES,
    VideoKit.VIDEO_SPEC,
    VideoKit.VIDEO_SPEC.presets,
    VideoKit.VIDEO_SPEC.presets.classic,
    VideoKit.VIDEO_MODES,
    VideoKit.VIDEO_MODES[0],
    AtlasKit.MUSIC_SHELLS,
    ControlKit.HUES,
    RoomKit.ROOM_MATERIALS,
    RoomKit.ROOM_MATERIALS.WOOD,
    RoomKit.ROOM_MATERIALS.WOOD.colour,
    RoomKit.ROOM_LIMITS,
    StudioKit.STUDIO_KINDS,
    StudioKit.STUDIO_KINDS[0],
  ];
  for (const item of constants) {
    assert.ok(Object.isFrozen(item), `Expected constant to be frozen: ${JSON.stringify(item)}`);
  }
});

test('2. MusicKit rejects NaN, Infinity, huge numbers, sparse arrays, __proto__, and normalizes -0', () => {
  for (const bad of BAD_NUMBERS) {
    assertKitThrows(() => MusicKit.midiToName(bad), 'OUT_OF_RANGE');
    assertKitThrows(() => MusicKit.nameToMidi(bad), 'OUT_OF_RANGE');
    assertKitThrows(() => MusicKit.transposeNotes([{ s: 0, n: 60, l: 1 }], bad), 'OUT_OF_RANGE');
    assertKitThrows(() => MusicKit.quantizeNotes([{ s: 0, n: 60, l: 1 }], bad), 'OUT_OF_RANGE');
  }
  assertKitThrows(() => MusicKit.quantizeNotes([{ s: 0, n: 60, l: 1 }], 0), 'OUT_OF_RANGE');
  assertKitThrows(() => MusicKit.quantizeNotes([{ s: 0, n: 60, l: 1 }], -0), 'OUT_OF_RANGE');
  assertKitThrows(() => MusicKit.quantizeNotes([{ s: 0, n: 60, l: 1 }], -1), 'OUT_OF_RANGE');

  // Sparse array
  const sparse = new Array(2);
  sparse[1] = { s: 0, n: 60, l: 1 };
  assertKitThrows(() => MusicKit.transposeNotes(sparse, 2), 'INVALID_TYPE');
  assertKitThrows(() => MusicKit.quantizeNotes(sparse, 1), 'INVALID_TYPE');

  // __proto__ payload
  const badNote = /** @type {{ s: number; n: number; l: number }} */ (Object.assign(JSON.parse('{"__proto__":{"x":1}}'), { s: 0, n: 60, l: 1 }));
  assertKitThrows(() => MusicKit.transposeNotes([badNote], 1), 'UNKNOWN_FIELD');

  // Frozen input & defensive copy (mutating output does not mutate input)
  const frozenNote = Object.freeze({ s: -0, n: 60, l: 4 });
  const frozenList = Object.freeze([frozenNote]);
  const shifted = MusicKit.transposeNotes(frozenList, -0);
  assert.equal(Object.is(shifted[0]?.n, -0), false);
  if (shifted[0]) /** @type {{ n: number }} */ (shifted[0]).n = 99;
  assert.equal(frozenNote.n, 60);

  const quantized = MusicKit.quantizeNotes(frozenList, 1);
  assert.equal(Object.is(quantized[0]?.s, -0), false);
});

test('3. LocaleKit rejects NaN, Infinity, unknown mode, non-boolean withOctave', () => {
  for (const bad of [NaN, Infinity, -Infinity]) {
    assertKitThrows(() => LocaleKit.formatPitchName(bad), 'OUT_OF_RANGE');
  }
  assertKitThrows(() => LocaleKit.formatPitchName(60, /** @type {'letter'} */ ('bogus')), 'UNKNOWN_VALUE');
  assertKitThrows(() => LocaleKit.formatPitchName(60, 'letter', /** @type {boolean} */ (/** @type {unknown} */ ('yes'))), 'INVALID_TYPE');
  assert.equal(LocaleKit.formatPitchName(-0), 'C-1');
});

test('4. SongKit rejects odd values, sparse arrays, __proto__, and copies inputs/outputs', () => {
  for (const bad of [NaN, Infinity, -Infinity]) {
    assertKitThrows(() => SongKit.blendWeights(bad, 0.5), 'OUT_OF_RANGE');
    assertKitThrows(() => SongKit.blendWeights(0.5, bad), 'OUT_OF_RANGE');
    assertKitThrows(() => SongKit.createQuartet({ blend: { x: bad } }), 'OUT_OF_RANGE');
  }
  assert.equal(Object.is(SongKit.blendWeights(-0, -0)[1], -0), false);

  const sparseSlots = new Array(4);
  sparseSlots[0] = { kind: 'MODEL' };
  assertKitThrows(() => SongKit.createQuartet({ slots: sparseSlots }), 'INVALID_TYPE');
  assertKitThrows(() => SongKit.createQuartet(/** @type {import('../kits/song-kit/quartet.d.ts').QuartetInput} */ (PROTO_OBJ)), 'UNKNOWN_FIELD');

  // Frozen input succeeds and output is a fresh copy
  const frozenInput = Object.freeze({ name: 'Frozen', blend: Object.freeze({ x: 0.25, y: 0.75 }) });
  const q = SongKit.createQuartet(frozenInput);
  q.blend.x = 0;
  assert.equal(frozenInput.blend.x, 0.25);
});

test('5. AudioKit and VideoKit reject wrong brands/types, NaN, huge counts, and post-dispose calls', async () => {
  assertKitThrows(() => AudioKit.analyzeBuffer(/** @type {Float32Array} */ (/** @type {unknown} */ ([0, 1])), new Float32Array(2)), 'INVALID_TYPE');
  assertKitThrows(() => AudioKit.createAudioEngine(/** @type {import('../kits/audio-kit/hosts.d.ts').AudioHost} */ (/** @type {unknown} */ ({}))), 'INVALID_TYPE');
  assertKitThrows(() => AudioKit.createMockHost({}, { sampleRate: NaN }), 'OUT_OF_RANGE');
  assertKitThrows(() => AudioKit.createMockHost({}, { blockSize: Number.MAX_SAFE_INTEGER + 1 }), 'OUT_OF_RANGE');

  const host = AudioKit.createMockHost();
  const engine = AudioKit.createAudioEngine(host);
  await engine.start();
  // Mutating returned log copy cannot corrupt internal host log
  const snap = host.log;
  /** @type {Array<unknown>} */ (/** @type {unknown} */ (snap)).push({ cmd: 'hack', args: [] });
  assert.equal(host.log.length, 1);

  engine.dispose();
  engine.dispose(); // idempotent
  await assertKitRejects(() => engine.start(), 'DISPOSED');
  assertKitThrows(() => engine.renderBlocks(1), 'DISPOSED');

  const video = VideoKit.createVideoEngine({ call: (cmd, ...args) => [cmd, ...args] });
  for (const bad of [NaN, Infinity, -Infinity, 0, -1, -0, Number.MAX_SAFE_INTEGER + 1]) {
    assertKitThrows(() => video.setSize(bad, 200), 'OUT_OF_RANGE');
  }
  for (const bad of [NaN, Infinity, -Infinity]) {
    assertKitThrows(() => video.renderFrame(bad), 'OUT_OF_RANGE');
  }
  video.dispose();
  video.dispose(); // idempotent
  assertKitThrows(() => video.renderFrame(0), 'DISPOSED');
});

test('6. InstrumentKit, EffectKit, ModKit, RoomKit, SPLKit, ModelKit, ControlKit, StudioKit, DocKit, VerifyKit reject odd values cleanly', async () => {
  // InstrumentKit: __proto__, sparse controls, NaN, MAX_SAFE_INTEGER + 1
  const baseSpec = { family: /** @type {const} */ ('model'), id: 'test-bell', controls: [{ key: 'tone', min: 0, max: 100, def: 50 }] };
  assertKitThrows(() => InstrumentKit.createInstrument(/** @type {typeof baseSpec} */ (/** @type {unknown} */ (PROTO_OBJ))), 'UNKNOWN_FIELD');
  assertKitThrows(() => InstrumentKit.createInstrument(baseSpec, { tone: Number.MAX_SAFE_INTEGER + 1 }), 'INVALID_TYPE');
  assertKitThrows(() => InstrumentKit.createInstrument(baseSpec, { tone: NaN }), 'INVALID_TYPE');
  const sparseControls = new Array(1);
  assertKitThrows(() => InstrumentKit.createInstrument({ ...baseSpec, controls: sparseControls }), 'INVALID_TYPE');

  // EffectKit: frozen initialState & defensive copies
  const lab = EffectKit.defineEffectLab({ id: 'prop-fx', params: { drive: { min: 0, max: 5, def: 1 } } });
  assert.ok(Object.isFrozen(lab.initialState));
  assertKitThrows(() => EffectKit.defineEffectLab({ id: 'bad', params: { x: { min: NaN, max: 1 } } }), 'OUT_OF_RANGE');
  assertKitThrows(() => EffectKit.defineEffectLab(/** @type {import('../kits/effect-kit/index.d.ts').EffectLabSpec} */ (/** @type {unknown} */ (PROTO_OBJ))), 'UNKNOWN_FIELD');

  // ModKit: sparse arrays, NaN, -0, unknown segment mode
  assertKitThrows(() => ModKit.evaluateLfo({ shape: NaN }, 0.5), 'OUT_OF_RANGE');
  assertKitThrows(() => ModKit.evaluateLfo({ shape: 0 }, Infinity), 'OUT_OF_RANGE');
  assertKitThrows(() => ModKit.evaluateLane(new Array(2), 1), 'INVALID_TYPE');
  assertKitThrows(() => ModKit.evaluateLane([{ bar: 0, val: 1, to: /** @type {'HOLD'} */ ('CURVE') }], 0), 'UNKNOWN_VALUE');
  assert.equal(Object.is(ModKit.evaluateLfo({ shape: 0 }, -0), -0), false);

  // RoomKit: NaN, negative distance, sparse seat, frozen input
  assertKitThrows(() => RoomKit.estimateRt60({ width: NaN }), 'OUT_OF_RANGE');
  assertKitThrows(() => RoomKit.micProximity(1, -0.5), 'OUT_OF_RANGE');
  assertKitThrows(() => RoomKit.micProximity(1, 1, 0), 'OUT_OF_RANGE');
  assertKitThrows(() => RoomKit.seatAcoustics({ width: 8 }, /** @type {[number, number]} */ (/** @type {unknown} */ (new Array(2)))), 'INVALID_TYPE');
  const frozenEq = Object.freeze({ low: Object.freeze([2, 100]) });
  const mergedEq = RoomKit.applyMicEq(frozenEq, { lean: 1 });
  assert.throws(() => RoomKit.applyMicEq({ low: [NaN] }, {}),
    { code: 'OUT_OF_RANGE', path: 'baseEq.low[0]' });
  assert.ok(Array.isArray(mergedEq.low) && mergedEq.low !== frozenEq.low);

  // SPLKit: cyclic studio tree throws KitTypeError('CYCLE')
  /** @type {{ kind: string; items: unknown[] }} */
  const cyclic = { kind: 'split_h', items: [] };
  cyclic.items.push(cyclic);
  assertKitThrows(() => SPLKit.compileSplStudioToAtlas(/** @type {import('../kits/spl-kit/index.d.ts').StudioSpec} */ (cyclic)), 'CYCLE');

  // ModelKit: cyclic/malformed specs validated without throwing; addPart validates inputs
  assert.equal(ModelKit.validateModelSpec(null).ok, false);
  assert.equal(ModelKit.validateModelSpec([]).ok, false);
  const m = ModelKit.createModelSpec('Safe');
  assertKitThrows(() => ModelKit.addPart(m, '', 'mallet'), 'INVALID_FORMAT');
  assertKitThrows(() => ModelKit.addControl(m, 'A', 'tip', NaN, []), 'OUT_OF_RANGE');

  // StudioKit: validateAppManifest never throws on odd inputs
  for (const odd of [null, undefined, 42, [], PROTO_OBJ]) {
    assert.equal(StudioKit.validateAppManifest(odd).ok, false);
  }

  // DocKit & CommandKit & ControlKit & VerifyKit
  assertKitThrows(() => DocKit.parsePlayableDoc(/** @type {string} */ (/** @type {unknown} */ (42))), 'INVALID_TYPE');
  assertKitThrows(() => CommandKit.definePart(/** @type {import('../kits/command-kit/index.d.ts').Part} */ (/** @type {unknown} */ ({ name: '   ' }))), 'INVALID_FORMAT');
  assertKitThrows(() => ControlKit.bindControl(/** @type {import('../kits/command-kit/index.d.ts').Engine} */ (/** @type {unknown} */ ({})), 'a:b'), 'INVALID_TYPE');
  const mockHost = AudioKit.createMockHost();
  await assertKitRejects(() => VerifyKit.verifyAudio(mockHost, undefined, { blocks: NaN }), 'OUT_OF_RANGE');
  await assertKitRejects(() => VerifyKit.verifyAudio(mockHost, undefined, { minPeak: -1 }), 'OUT_OF_RANGE');
  mockHost.dispose();

  // Verify no prototype pollution occurred anywhere in this test suite
  assert.equal(/** @type {{ polluted?: unknown }} */ ({}).polluted, undefined);
});

test('audio refuses invalid events before dispatch and retains backend causes', async () => {
  const cause = new Error('device offline');
  const host = AudioKit.createMockHost({ play: async () => { throw cause; } });
  const engine = AudioKit.createAudioEngine(host);
  await assert.rejects(engine.noteOn(-1, 60), { code: 'OUT_OF_RANGE', path: 'track' });
  await assert.rejects(engine.noteOff(0, 128), { code: 'OUT_OF_RANGE', path: 'note' });
  await assert.rejects(engine.noteOn(0, 60, 1.5), { code: 'OUT_OF_RANGE', path: 'vel' });
  assert.throws(() => engine.sendMidi(144, 256), { code: 'OUT_OF_RANGE', path: 'd1' });
  assert.throws(() => host.renderBlocks(1_000_000, 16384),
    { code: 'OUT_OF_RANGE', path: 'count' });
  const song = {};
  Object.assign(song, { loop: song });
  await assert.rejects(engine.setSong(song), { code: 'CYCLE', path: 'song.loop' });
  assert.equal(host.log.length, 0);
  await assert.rejects(engine.call('play'), { code: 'IO_ERROR', path: 'handlers.play', cause });
  engine.dispose();
  const closed = { code: 'DISPOSED', path: 'host' };
  assert.throws(() => host.sendMidi(144), closed);
  assert.throws(() => host.subscribeStatus(() => {}), closed);
  assert.throws(() => host.subscribeTaps(() => {}), closed);
  const browser = AudioKit.createBrowserHost({ call: async () => { throw cause; } });
  await assert.rejects(browser.start(), { code: 'IO_ERROR', path: 'backend.start', cause });
  browser.dispose();
  assert.throws(() => browser.subscribeTaps(() => {}), closed);
});

test('bad interpreter replies name the failed operation', async () => {
  const cause = Error('no interpreter');
  const spl = { session: () => ({
    async run() { throw cause; },
    sess: () => ({ vars: new Map() }),
  }) };
  await assert.rejects(InstrumentKit.readInstrumentSpec('let x = 1', spl),
    { code: 'IO_ERROR', path: 'spl.session.run', cause });
});
