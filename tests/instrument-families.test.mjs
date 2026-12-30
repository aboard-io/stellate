import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { FluentBundle, FluentResource } from '@fluent/bundle';
import { InstrumentKit } from '../kits/index.mjs';
import {
  MAIN_CONTROL_SLOTS,
  SIX_INSTRUMENT_FAMILIES,
  createInstrument,
  extractFamilyControls,
  formatControlValue,
  instrumentToSpl,
  projectFamilyControls,
  readInstrumentSpec,
  readInstrumentState,
  validateMainControlLayout,
} from '../kits/instrument-kit/index.mjs';
import { language } from '../tools/spl_tests.mjs';
import { C, Doc, M, O, init } from './hosts-kit.mjs';
import patchesBank from '../ui/presets/patches.json' with { type: 'json' };

/**
 * @typedef {import('../kits/instrument-kit/index.d.ts').SixInstrumentFamily} SixInstrumentFamily
 * @typedef {import('../kits/instrument-kit/index.d.ts').FamilyInstrumentEntry} FamilyInstrumentEntry
 * @typedef {import('../kits/instrument-kit/index.d.ts').MainControlBinding} MainControlBinding
 * @typedef {import('../kits/instrument-kit/index.d.ts').PatchControlValues} PatchControlValues
 * @typedef {import('../kits/instrument-kit/index.d.ts').InstrumentSpec} InstrumentSpec
 * @typedef {{ validate(song: unknown): string[]; checkOp(doc: unknown, op: unknown): string[]; patch: { fields: { n9Mat?: object; n9Input?: object; algo?: object } } }} SongSchema
 */

/**
 * @param {unknown} value
 * @returns {value is SongSchema}
 */
function isSongSchema(value) {
  if (!value || typeof value !== 'object') return false;
  const validate = Reflect.get(value, 'validate');
  const patch = Reflect.get(value, 'patch');
  return typeof validate === 'function' && !!patch && typeof patch === 'object' && !!Reflect.get(patch, 'fields');
}
const rawSchema = Reflect.get(window, 'S88Schema');
if (!isSongSchema(rawSchema)) throw new Error('Expected window.S88Schema from headless boot');
const schema = rawSchema;

const { S88Spl } = language();
/** @param {string} rel */
const read = rel => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

/** @type {Record<SixInstrumentFamily, { family: SixInstrumentFamily; id: SixInstrumentFamily; path: string; preview: number; bindings: MainControlBinding[] }>} */
const manifest = JSON.parse(read('kits/instrument-kit/families.json'));

/** @type {{ S88InstrumentKit?: typeof import('../kits/instrument-kit/index.mjs'); S88InstrumentSpecs?: Record<string, InstrumentSpec & { readonly source: string }>; S88InstrumentFamilies?: Record<SixInstrumentFamily, FamilyInstrumentEntry> }} */
const browserWindow = {};
runInNewContext(read('ui/kit/instrument-specs.js'), { window: browserWindow });
if (!browserWindow.S88InstrumentKit || !browserWindow.S88InstrumentSpecs || !browserWindow.S88InstrumentFamilies) {
  throw new Error('Expected S88InstrumentKit, S88InstrumentSpecs, and S88InstrumentFamilies from ui/kit/instrument-specs.js');
}
const browserKit = browserWindow.S88InstrumentKit;
const bundledSpecs = browserWindow.S88InstrumentSpecs;
const bundledFamilies = browserWindow.S88InstrumentFamilies;

/** @type {{ S88Plain: Record<string, never>; S88Controls?: { ICONS: Record<string, string>; HUES: Record<string, string> } }} */
const controlsCtx = { S88Plain: {} };
runInNewContext(read('ui/kit/controls.js'), controlsCtx, { filename: 'ui/kit/controls.js' });
if (!controlsCtx.S88Controls) throw new Error('Expected S88Controls from ui/kit/controls.js');
const { ICONS, HUES } = controlsCtx.S88Controls;

/** @type {{ S88Words?: { en?: string[] } }} */
const l10nRoot = {};
runInNewContext(read('ui/lib/l10n/catalog-en.js'), { globalThis: l10nRoot });

/** @param {unknown} err @param {string} code @param {string} [path] */
function isTaggedError(err, code, path) {
  if (!(err instanceof Error)) return false;
  const rec = new Map(Object.entries(err));
  if (rec.get('code') !== code) return false;
  return path === undefined || rec.get('path') === path;
}

test('all six families are declared in SPL, registered in InstrumentKit, and bundled for the workstation', async () => {
  assert.deepEqual([...SIX_INSTRUMENT_FAMILIES], ['rack', 'analog', 'cubic', 'fm', 'sampler', 'drums']);
  assert.equal(InstrumentKit.SIX_INSTRUMENT_FAMILIES, SIX_INSTRUMENT_FAMILIES);
  assert.equal(InstrumentKit.MAIN_CONTROL_SLOTS, MAIN_CONTROL_SLOTS);
  assert.deepEqual(Object.keys(manifest), [...SIX_INSTRUMENT_FAMILIES]);
  assert.deepEqual(Object.keys(bundledFamilies), [...SIX_INSTRUMENT_FAMILIES]);
  assert.deepEqual([...browserKit.SIX_INSTRUMENT_FAMILIES], [...SIX_INSTRUMENT_FAMILIES]);
  assert.deepEqual(JSON.parse(JSON.stringify(browserKit.MAIN_CONTROL_SLOTS)), JSON.parse(JSON.stringify(MAIN_CONTROL_SLOTS)));

  /** @type {{ instruments: Array<{ id: string }> }} */
  const scriptsIndex = JSON.parse(read('ui/spl/scripts.json'));
  const indexedInstruments = new Set(scriptsIndex.instruments.map(item => item.id));

  for (const familyId of SIX_INSTRUMENT_FAMILIES) {
    const entry = manifest[familyId];
    const bundled = bundledFamilies[familyId];
    assert.equal(entry.family, familyId);
    assert.equal(entry.id, familyId);
    assert.equal(entry.path, `ui/spl/instruments/families/${familyId}.spl`);
    assert.ok(indexedInstruments.has(familyId), `${familyId} should appear in ui/spl/scripts.json`);

    const source = read(entry.path);
    const spec = await readInstrumentSpec(source, S88Spl);
    assert.deepEqual(JSON.parse(JSON.stringify(bundled.spec)), JSON.parse(JSON.stringify(spec)));
    assert.deepEqual(JSON.parse(JSON.stringify(bundled.bindings)), JSON.parse(JSON.stringify(entry.bindings)));
    assert.equal(bundled.preview, entry.preview);
    assert.equal(spec.family, familyId);
    assert.equal(spec.id, familyId);
    assert.equal(spec.source, source);
    assert.deepEqual(await readInstrumentState(source, spec, S88Spl), createInstrument(spec));
  }
});

test('every family places eight main controls in the same standardized positions with valid units, icons, hues and English copy', () => {
  const ftl = read('ui/locales/en/family-lab.ftl');
  const bundle = new FluentBundle('en');
  assert.deepEqual(bundle.addResource(new FluentResource(ftl)), []);

  const catalogBundle = new FluentBundle('en');
  const enSources = l10nRoot.S88Words?.en ?? [];
  assert.ok(enSources.length > 0);
  for (const src of enSources) {
    assert.deepEqual(catalogBundle.addResource(new FluentResource(src)), []);
  }

  assert.deepEqual(
    MAIN_CONTROL_SLOTS.map(s => [s.index, s.group, s.role]),
    [
      [0, 0, 'tone'],
      [1, 0, 'edge'],
      [2, 1, 'voice_a'],
      [3, 1, 'voice_b'],
      [4, 2, 'attack'],
      [5, 2, 'decay'],
      [6, 3, 'level'],
      [7, 3, 'tune'],
    ],
  );

  for (const familyId of SIX_INSTRUMENT_FAMILIES) {
    const { spec, bindings } = bundledFamilies[familyId];
    const report = validateMainControlLayout(spec, bindings);
    assert.equal(report.ok, true, `${familyId}: ${JSON.stringify(report.issues)}`);
    assert.equal(report.issues.length, 0);
    if (!spec.groups || !spec.title) throw new Error(`${familyId}: missing groups or title`);
    assert.equal(spec.groups.length, 4);
    assert.equal(spec.controls.length, 8);
    assert.equal(bindings.length, 8);

    const levelCtrl = spec.controls[6];
    const levelBind = bindings[6];
    const tuneCtrl = spec.controls[7];
    const tuneBind = bindings[7];
    if (!levelCtrl || !levelBind || !tuneCtrl || !tuneBind) {
      throw new Error(`${familyId}: missing standardized level or tune slots`);
    }

    // Every family puts Level in slot 6 (dB) and Tune in slot 7 (-50..50 cents)
    assert.equal(levelCtrl.key, 'level');
    assert.equal(levelBind.role, 'level');
    assert.equal(levelBind.unit, 'dB');
    assert.equal(tuneCtrl.key, 'tune');
    assert.equal(tuneBind.role, 'tune');
    assert.equal(tuneBind.unit, 'cents');
    assert.equal(tuneCtrl.min, -50);
    assert.equal(tuneCtrl.max, 50);
    assert.equal(tuneCtrl.def, 0);

    for (let i = 0; i < 8; i++) {
      const slot = MAIN_CONTROL_SLOTS[i];
      const ctrl = spec.controls[i];
      const bind = bindings[i];
      if (!slot || !ctrl || !bind) throw new Error(`${familyId}: missing slot ${i}`);
      assert.equal(bind.index, slot.index);
      assert.equal(bind.role, slot.role);
      assert.equal(bind.key, ctrl.key);
      assert.equal(bind.min, ctrl.min);
      assert.equal(bind.max, ctrl.max);
      assert.equal(bind.def, ctrl.def);
      assert.ok(ctrl.icon && Object.hasOwn(ICONS, ctrl.icon), `${familyId}.${ctrl.key}: unknown icon ${String(ctrl.icon)}`);
      assert.ok(ctrl.hue && Object.hasOwn(HUES, ctrl.hue), `${familyId}.${ctrl.key}: unknown hue ${String(ctrl.hue)}`);

      for (const sampleVal of [bind.min, bind.def, bind.max]) {
        const text = formatControlValue(bind, sampleVal);
        assert.equal(typeof text, 'string');
        assert.ok(text.length > 0);
        if (bind.unit === 'Hz') assert.match(text, /\b(?:Hz|kHz)$/);
        else if (bind.unit === 'ms') assert.match(text, /\b(?:ms|s)$/);
        else if (bind.unit === 'dB') assert.match(text, /dB$/);
        else if (bind.unit === 'cents') assert.match(text, /cents$/);
        else if (bind.unit === '%') assert.match(text, /%$/);
      }
    }

    const msgIds = [
      spec.title,
      ...spec.groups.flatMap(g => [g.label, g.about]),
      ...spec.controls.flatMap(c => [c.label ?? '', c.low ?? '', c.high ?? '']),
    ];
    for (const id of msgIds) {
      assert.ok(id && bundle.getMessage(id)?.value, `${familyId}: missing ${id} in family-lab.ftl`);
      assert.ok(id && catalogBundle.getMessage(id)?.value, `${familyId}: missing ${id} in catalog-en.js`);
    }
  }
});

test('projectFamilyControls and extractFamilyControls round-trip cleanly across all ranges without mutating inputs', async () => {
  for (const familyId of SIX_INSTRUMENT_FAMILIES) {
    const { spec, bindings } = bundledFamilies[familyId];
    for (const pick of ['min', 'def', 'mid', 'max']) {
      /** @type {Record<string, number>} */
      const overrides = {};
      for (const c of spec.controls) {
        overrides[c.key] = pick === 'min' ? c.min
          : pick === 'max' ? c.max
          : pick === 'def' ? c.def
          : Math.trunc((c.min + c.max) / 2);
      }
      const state = createInstrument(spec, overrides);
      const frozenState = Object.freeze({ ...state, controls: Object.freeze({ ...state.controls }) });
      const frozenBindings = Object.freeze(bindings.map(b => Object.freeze({ ...b })));

      const projected = projectFamilyControls(frozenState, frozenBindings);
      const restored = extractFamilyControls(spec, frozenBindings, projected);
      assert.deepEqual(restored, state, `${familyId} (${pick}) projection round-trip failed`);

      const compactSpl = instrumentToSpl(state);
      const fullSpl = instrumentToSpl(state, spec);
      assert.deepEqual(await readInstrumentState(compactSpl, spec, S88Spl), state);
      assert.deepEqual(await readInstrumentState(fullSpl, spec, S88Spl), state);
    }
  }

  // Exact 1-to-1 bijection across every integer step for envelope ms and signed rack tune
  const analog = bundledFamilies.analog;
  for (let v = 0; v <= 100; v++) {
    const state = createInstrument(analog.spec, { attack: v, decay: v });
    const projected = projectFamilyControls(state, analog.bindings);
    const extracted = extractFamilyControls(analog.spec, analog.bindings, projected);
    assert.equal(extracted.controls['attack'], v, `attack ${v} failed bijection`);
    assert.equal(extracted.controls['decay'], v, `decay ${v} failed bijection`);
  }

  const rack = bundledFamilies.rack;
  for (let cents = -50; cents <= 50; cents++) {
    const state = createInstrument(rack.spec, { tune: cents });
    const projected = projectFamilyControls(state, rack.bindings);
    assert.equal(projected.rack?.[7], cents + 50);
    const extracted = extractFamilyControls(rack.spec, rack.bindings, projected);
    assert.equal(extracted.controls['tune'], cents, `rack tune ${cents} failed bijection`);
  }
});

test('layout validation and control helpers reject malformed inputs with typed errors or structured issues', () => {
  const analog = bundledFamilies.analog;
  const firstBinding = analog.bindings[0];
  if (!firstBinding) throw new Error('Expected binding at slot 0');

  // Invalid call boundaries throw typed Kit errors
  assert.throws(
    () => Reflect.apply(validateMainControlLayout, undefined, [null]),
    err => err instanceof TypeError && isTaggedError(err, 'INVALID_TYPE', 'spec'),
  );
  assert.throws(
    () => Reflect.apply(validateMainControlLayout, undefined, [analog.spec, 'bad']),
    err => err instanceof TypeError && isTaggedError(err, 'INVALID_TYPE', 'bindings'),
  );
  assert.throws(() => formatControlValue(firstBinding, 128), err => err instanceof RangeError && isTaggedError(err, 'OUT_OF_RANGE', 'value'));
  assert.throws(() => formatControlValue(firstBinding, 12.5), err => err instanceof TypeError && isTaggedError(err, 'INVALID_TYPE', 'value'));
  assert.throws(
    () => projectFamilyControls({ family: 'analog', id: 'analog', controls: { cutoff: 78 } }, analog.bindings),
    err => err instanceof TypeError && isTaggedError(err, 'MISSING_FIELD'),
  );
  assert.throws(
    () => extractFamilyControls(analog.spec, analog.bindings, { cut: Number.NaN }),
    err => err instanceof TypeError && isTaggedError(err, 'INVALID_TYPE', 'patch.cut'),
  );

  // Structural spec/binding layout mistakes are collected cleanly without throwing
  const swappedControls = [...analog.spec.controls];
  const slot6 = swappedControls[6];
  const slot7 = swappedControls[7];
  if (!slot6 || !slot7 || !analog.spec.groups) throw new Error('Expected slots 6, 7 and groups');
  swappedControls[6] = slot7;
  swappedControls[7] = slot6;
  const badReport = validateMainControlLayout(
    { ...analog.spec, controls: swappedControls, groups: analog.spec.groups.slice(0, 3) },
    analog.bindings,
  );
  assert.equal(badReport.ok, false);
  assert.ok(badReport.issues.some(i => i.path === 'spec.groups'));
  assert.ok(badReport.issues.some(i => i.path === 'spec.controls[6]' && i.code === 'INVALID_SLOT'));
  assert.ok(badReport.issues.some(i => i.path === 'spec.controls[7]' && i.code === 'INVALID_SLOT'));
  assert.ok(badReport.issues.some(i => i.path === 'bindings[6].key' && i.code === 'MISMATCH'));
});

test('all six families apply cleanly onto live Stellate 88 song tracks via the command graph and pass schema validation', async () => {
  await init(6);

  /** @type {ReadonlyArray<{ family: SixInstrumentFamily; track: number; mode: number; opType: string; edits: Record<string, number> }>} */
  const familySetup = [
    { family: 'rack', track: 0, mode: 0, opType: 'OSC', edits: { cutoff: 84, resonance: 35, shape: 62, motion: 44, attack: 14, decay: 58, level: 88, tune: -12 } },
    { family: 'analog', track: 1, mode: 0, opType: 'OSC', edits: { cutoff: 95, resonance: 42, sub: 55, detune: 28, attack: 12, decay: 64, level: 85, tune: 7 } },
    { family: 'cubic', track: 2, mode: 0, opType: 'TABLE', edits: { cutoff: 108, resonance: 22, x: 92, y: 31, z: 110, decay: 70, level: 92, tune: -5 } },
    { family: 'fm', track: 3, mode: 0, opType: 'FM6', edits: { bright: 88, feedback: 46, metal: 38, motion: 34, attack: 16, time: 77, level: 84, tune: 15 } },
    { family: 'sampler', track: 4, mode: 0, opType: 'SAMPLE', edits: { cutoff: 114, resonance: 18, start: 25, age: 30, attack: 10, release: 54, level: 94, tune: -18 } },
    { family: 'drums', track: 5, mode: 3, opType: 'DRUM', edits: { tone: 82, snap: 72, drive: 48, accent: 66, attack: 4, decay: 36, level: 96, tune: 20 } },
  ];

  /**
   * Merge projected six-family values onto a fresh copy of a Stellate 88 patch.
   * @param {PatchControlValues} patch
   * @param {PatchControlValues} projected
   * @returns {PatchControlValues}
   */
  const applyProjected = (patch, projected) => {
    const next = structuredClone(patch);
    if (projected.cut !== undefined) next.cut = projected.cut;
    if (projected.res !== undefined) next.res = projected.res;
    if (projected.drive !== undefined) next.drive = projected.drive;
    if (projected.accent !== undefined) next.accent = projected.accent;
    if (projected.age !== undefined) next.age = projected.age;
    if (projected.level !== undefined) next.level = projected.level;
    if (projected.rack) next.rack = projected.rack.slice();
    const srcOp = projected.ops?.[0];
    if (srcOp) {
      if (!Array.isArray(next.ops) || !next.ops[0]) next.ops = [M.op()];
      const dstOp = next.ops[0];
      if (dstOp) {
        if (srcOp.pos !== undefined) dstOp.pos = srcOp.pos;
        if (srcOp.posY !== undefined) dstOp.posY = srcOp.posY;
        if (srcOp.posZ !== undefined) dstOp.posZ = srcOp.posZ;
        if (srcOp.fb !== undefined) dstOp.fb = srcOp.fb;
        if (srcOp.sub !== undefined) dstOp.sub = srcOp.sub;
        if (srcOp.detune !== undefined) dstOp.detune = srcOp.detune;
        if (srcOp.start !== undefined) dstOp.start = srcOp.start;
        if (srcOp.snap !== undefined) dstOp.snap = srcOp.snap;
        if (srcOp.fine !== undefined) dstOp.fine = srcOp.fine;
        if (srcOp.env) {
          dstOp.env = { ...(dstOp.env || { a: 2, d: 400, s: 80, r: 300 }), ...srcOp.env };
        }
      }
    }
    const srcLfo = projected.lfo?.[0];
    if (srcLfo) {
      if (!Array.isArray(next.lfo) || !next.lfo[0]) next.lfo = [M.lfo()];
      const dstLfo = next.lfo[0];
      if (dstLfo) next.lfo[0] = { ...dstLfo, ...srcLfo };
    }
    return next;
  };

  const beforeTrack5Mode = M.song.tracks[5].mode;
  for (const row of familySetup) {
    const { spec, bindings } = bundledFamilies[row.family];
    const state = createInstrument(spec, row.edits);
    const spl = instrumentToSpl(state, spec);
    const reloaded = await readInstrumentState(spl, spec, S88Spl);
    const projected = projectFamilyControls(reloaded, bindings);

    if (row.mode === 3) {
      const drumTrack = M.newTrack(row.track, { name: 'DRUMS', mode: 3 });
      const kit = drumTrack.kit ? drumTrack.kit.slice() : [M.patch({ ops: [M.op({ type: 'DRUM' })] })];
      kit[0] = applyProjected(kit[0], projected);
      Doc.dispatch([
        O.set(['tracks', row.track, 'mode'], 3),
        O.set(['tracks', row.track, 'kit'], kit),
      ], { label: `FAMILY ${row.family.toUpperCase()}` });
      const livePad = M.song.tracks[row.track].kit[0];
      assert.deepEqual(extractFamilyControls(spec, bindings, livePad), state, 'drums live pad readback');
    } else {
      const basePatch = M.patch();
      basePatch.ops[0].type = row.opType;
      const updated = applyProjected(basePatch, projected);
      Doc.dispatch([
        O.set(['tracks', row.track, 'mode'], 0),
        O.set(['tracks', row.track, 'patch'], updated),
      ], { label: `FAMILY ${row.family.toUpperCase()}` });
      const livePatch = M.song.tracks[row.track].patch;
      assert.deepEqual(extractFamilyControls(spec, bindings, livePatch), state, `${row.family} live patch readback`);
    }
  }

  const errors = schema.validate(M.song);
  assert.deepEqual(errors, [], 'projected six-family song must pass S88Schema.validate');

  assert.equal(C.exec('edit.undo'), true);
  assert.equal(M.song.tracks[5].mode, beforeTrack5Mode);
  assert.equal(C.exec('edit.redo'), true);
  assert.equal(M.song.tracks[5].mode, 3);
});

test('existing Model Lab instruments, Granular, and five modeled instruments remain intact while Neural 9 and four-op FM authoring are retired', () => {
  // 1. All 77 Model Lab specs intact
  /** @type {string[]} */
  const approved = JSON.parse(read('kits/instrument-kit/instruments.json'));
  assert.equal(approved.length, 77);
  assert.deepEqual(Object.keys(bundledSpecs), approved);

  // 2. Five new modeled instruments remain registered and intact
  /** @type {Record<string, { family: string }>} */
  const voices = JSON.parse(read('tools/model-lab-voices.json'));
  for (const id of ['cornett', 'shehnai', 'blown-bottle', 'whistle', 'melodic-tom']) {
    assert.ok(approved.includes(id), `${id} missing from instruments.json`);
    assert.ok(Object.hasOwn(voices, id), `${id} missing from model-lab-voices.json`);
    assert.ok(Object.hasOwn(bundledSpecs, id), `${id} missing from S88InstrumentSpecs`);
  }

  // 3. Granular stays intact
  assert.ok(M.OPTYPES.includes('SPECTRA'));
  assert.ok(M.KINDS.SPECTRA.models.includes('GRAINS'));
  for (const name of ['Grain piano', 'Grain choir', 'Bell dust']) {
    const preset = patchesBank.find(p => p.name === name);
    assert.ok(preset, `Granular preset "${name}" must stay intact`);
    assert.equal(preset.patch.ops?.[0]?.type, 'SPECTRA');
  }

  // 4. Neural 9 authoring is retired (read-only legacy playback compat remains)
  assert.equal(existsSync(new URL('../ui/spl/instruments/neural-morph.spl', import.meta.url)), false);
  assert.equal(existsSync(new URL('../ui/spl/instruments/hybrids/neural-reed-synth.spl', import.meta.url)), false);
  assert.equal(existsSync(new URL('../ui/spl/instruments/hybrids/glass-choir-pluck.spl', import.meta.url)), false);
  assert.match(read('ui/spl/presets/programs/programs.spl'), /let presets = \[\]/);
  assert.match(read('ui/spl/presets/recipes/recipes.spl'), /let presets = \[\]/);
  assert.match(read('ui/room-neuron.js'), /neuron-retired-title/);
  /** @type {{ S88SoundKinds?: { IDS: string[] } }} */
  const kindsWin = {};
  runInNewContext(read('ui/sound-kinds.js'), { window: kindsWin, globalThis: kindsWin, require: (/** @type {string} */ id) => id === './lib/l10n/index.js' ? { t: (/** @type {string} */ k) => k } : {} });
  assert.ok(kindsWin.S88SoundKinds && !kindsWin.S88SoundKinds.IDS.includes('NEURON'));
  for (const cmd of ['neuron.route', 'neuron.clear', 'sound.join', 'sound.feed', 'op.model']) {
    assert.equal(C.when(cmd, { k: 0, src: 0, dst: 1, from: 0, to: 1, mode: 1, amt: 50 }), false, `${cmd} should be retired`);
  }
  assert.ok(Object.hasOwn(schema.patch.fields, 'n9Mat'));
  assert.ok(Object.hasOwn(schema.patch.fields, 'n9Input'));
  assert.ok(schema.checkOp({ tracks: [{ patch: { n9Mat: [] } }] }, { op: 'set', path: ['tracks', 0, 'patch', 'n9Mat'], value: [[0, 1, 1, 50]] }).length > 0);
  assert.deepEqual(schema.checkOp({ tracks: [{ patch: { n9Mat: [[0, 1, 1, 50]] } }] }, { op: 'set', path: ['tracks', 0, 'patch', 'n9Mat'], value: [] }), []);

  // 5. Four-operator FM authoring is retired (Digital bass migrated onto FM6; read-only compat remains)
  assert.equal(C.when('sound.algo', { value: 0 }), false);
  assert.equal(C.when('op.kind', { k: 0, type: 'FM4' }), false);
  assert.ok(schema.checkOp({ tracks: [{ patch: { ops: [{ type: 'OSC' }] } }] }, { op: 'set', path: ['tracks', 0, 'patch', 'ops', 0, 'type'], value: 'FM4' }).length > 0);
  assert.ok(M.OPTYPES.includes('FM4'), 'legacy FM4 read-only compat remains in OPTYPES');
  assert.ok(Object.hasOwn(schema.patch.fields, 'algo'), 'legacy algo read-only compat remains in schema');
  assert.equal(patchesBank.some(p => p.patch.ops?.some(o => o.type === 'FM4')), false, 'no factory patch should author FM4');
  const migratedBass = patchesBank.find(p => p.name === 'Digital bass, 6-op');
  assert.ok(migratedBass, 'migrated Digital bass, 6-op preset must exist');
  assert.equal(migratedBass.patch.ops?.[0]?.type, 'FM6');
});

test('Digital bass converts the old serial stack to FM6 units', () => {
  const bass = patchesBank.find(p => p.name === 'Digital bass, 6-op');
  assert.ok(bass);
  const p = bass.patch, slot = p.ops?.[0];
  assert.deepEqual([p.algo, p.filter, p.level, p.gain, bass.level], [11, 0, 90, 3.59, 3.59]);
  assert.deepEqual(p.ops?.map(o => o.type), ['FM6', 'OFF', 'OFF', 'OFF']);
  assert.ok(slot && 'fm' in slot && 'posY' in slot);
  assert.deepEqual([slot.level, slot.pos, slot.posY], [100, 64, 64]);
  const fm = slot.fm;
  assert.ok(fm && fm.length === 155);
  assert.deepEqual(fm.slice(126, 145), [99, 99, 99, 99, 50, 50, 50, 50, 0, 5, 1, 35, 0, 0, 0, 1, 0, 3, 24]);
  for (const at of [84, 105]) {
    assert.deepEqual(fm.slice(at + 4, at + 8), [0, 0, 0, 0]);
    assert.equal(fm[at + 16], 0);
  }

  // The dB mode maps 0..99 back to the old integer rate and level steps.
  // Check every byte against the original controls, including both shaped modulators.
  assert.ok('fmDb' in slot && 'fmWave' in slot);
  assert.equal(slot.fmDb, 1);
  assert.deepEqual(slot.fmWave, [0, 0, 0, 4, 0, 2]);
  const scaled = (/** @type {number} */ v, top = 31) => Math.round(v * 99 / top);
  for (const [op, level, vel, ratio, d1r, d1l, d2r] of /** @type {const} */ ([
    [3, 99, 2, .5, 10, 10, 4], [4, 75, 5, .5, 14, 6, 6],
    [5, 60, 0, 1, 12, 8, 5], [6, 55, 0, 1, 12, 8, 5],
  ])) {
    const at = (6 - op) * 21;
    assert.deepEqual(fm.slice(at, at + 21), [
      99, scaled(d1r), scaled(d2r), scaled(9, 15), 99, scaled(d1l, 15), 0, 0,
      39, 0, 0, 0, 0, 0, 0, vel, level, 0, Math.floor(ratio), 0, 7,
    ], `FM6 operator ${op}`);
  }
});

test('FM6 song settings validate and survive local bank edits', async () => {
  await init(1);
  const bass = patchesBank.find(p => p.name === 'Digital bass, 6-op');
  assert.ok(bass);
  const path = ['tracks', 0, 'patch'];
  Doc.dispatch([O.set(['tracks', 0, 'mode'], 0), O.set(path, structuredClone(bass.patch))], { label: 'FM6' });
  assert.deepEqual(schema.validate(M.song), []);
  for (const value of [[9, 0, 0, 0, 0, 0], [1, 2], [0, 0, 0, 0, 0, -1]]) {
    assert.ok(schema.checkOp(M.song, { op: 'set', path: path.concat('ops', 0, 'fmWave'), value }).length);
  }
  assert.equal(C.exec('fm.slotStore', { i: 0 }), true);
  const op = path.concat('ops', 0);
  Doc.dispatch([O.set(op.concat('fmWave'), [8, 7, 6, 5, 4, 3]), O.set(op.concat('fmDb'), 0)], { label: 'WAVE' });
  assert.deepEqual(O.get(M.song, op.concat('fmWave')), [8, 7, 6, 5, 4, 3]);
  assert.equal(C.exec('fm.slotSend', { i: 0, t: 0 }), true);
  assert.deepEqual(O.get(M.song, op.concat('fmWave')), [0, 0, 0, 4, 0, 2]);
  assert.equal(O.get(M.song, op.concat('fmDb')), 1);
  assert.deepEqual(schema.validate(M.song), []);
});
