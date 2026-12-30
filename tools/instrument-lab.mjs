// Compile the approved instrument declarations and ship the same SDK functions
// to the workstation's classic script loader. Run with --check in CI.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { FluentBundle, FluentResource } from '@fluent/bundle';
import ts from 'typescript-api';
import {
  SIX_INSTRUMENT_FAMILIES,
  createInstrument,
  extractFamilyControls,
  instrumentToSpl,
  projectFamilyControls,
  readInstrumentSpec,
  readInstrumentState,
  validateMainControlLayout,
} from '../kits/instrument-kit/index.mjs';
import { language } from './spl_tests.mjs';
import { modelVoices } from './model-zones.mjs';

/** @param {string} name */
const path = name => new URL('../' + name, import.meta.url);
/** @param {string} name */
const read = name => readFileSync(path(name), 'utf8');
const output = 'ui/kit/instrument-specs.js';
const ids = JSON.parse(read('kits/instrument-kit/instruments.json'));
if (!Array.isArray(ids) || ids.length === 0 || new Set(ids).size !== ids.length) {
  throw new Error('List each approved instrument ID exactly once');
}

// Only approved models reach the workstation. Match the actual sound bindings
// in order so a display pair cannot quietly switch to another parameter.
const voices = await modelVoices();
assert.deepEqual(ids.toSorted(), Object.keys(voices).sort(), 'Instrument allowlist and model voices disagree');

function checkBindings(id, spec) {
  const voice = voices[id];
  assert.equal(spec.id, id, id + ': wrong instrument ID');
  assert.equal(spec.family, voice.family, id + ': wrong family');
  assert.equal(spec.preview, voice.preview, id + ': wrong preview key');
  assert.equal(spec.controls.length, 8, id + ': expected eight controls');
  const keys = spec.controls.map(c => c.key);
  assert.deepEqual(keys, Object.keys(voice.bindings), id + ': control order differs from voice bindings');
  assert.deepEqual(Object.fromEntries(spec.controls.map(c => [c.key, [c.min, c.max]])), voice.limits, id + ': control limits differ');
  assert.deepEqual(Object.fromEntries(spec.controls.map(c => [c.key, c.def])), voice.defaults, id + ': control defaults differ');
}

// Use the workstation's icon and colour catalogue without bringing up a DOM.
const context = { S88Plain: {} };
runInNewContext(read('ui/kit/controls.js'), context, { filename: 'ui/kit/controls.js' });
const { ICONS, HUES } = context.S88Controls;
const { S88Spl } = language();
const specs = {};
for (const id of ids) {
  if (typeof id !== 'string' || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id)) throw new Error('Invalid instrument ID: ' + id);
  const source = read('ui/spl/instruments/' + id + '.spl');
  const spec = await readInstrumentSpec(source, S88Spl);
  checkBindings(id, spec);
  for (const control of spec.controls) {
    if (!Object.hasOwn(ICONS, control.icon)) throw new Error(id + ' uses an unknown icon: ' + control.icon);
    if (!Object.hasOwn(HUES, control.hue)) throw new Error(id + ' uses an unknown hue: ' + control.hue);
    for (const field of ['label', 'low', 'high']) {
      if (typeof control[field] !== 'string' || !control[field]) throw new Error(id + '.' + control.key + ' needs ' + field);
    }
  }
  specs[id] = spec;
}

// Validate and bundle the six standardized instrument families (Rack, Analog, Cubic, FM, Sampler, Drums).
const familyManifest = JSON.parse(read('kits/instrument-kit/families.json'));
assert.deepEqual(
  Object.keys(familyManifest),
  [...SIX_INSTRUMENT_FAMILIES],
  'kits/instrument-kit/families.json must list the six standardized families in canonical order',
);
const familyBundle = new FluentBundle('en');
assert.deepEqual(
  familyBundle.addResource(new FluentResource(read('ui/locales/en/family-lab.ftl'))),
  [],
  'ui/locales/en/family-lab.ftl must parse cleanly',
);
/** @type {Record<string, import('../kits/instrument-kit/index.d.ts').FamilyInstrumentEntry>} */
const families = {};
for (const familyId of SIX_INSTRUMENT_FAMILIES) {
  const entry = familyManifest[familyId];
  assert.equal(entry.family, familyId, familyId + ': wrong manifest family');
  assert.equal(entry.id, familyId, familyId + ': wrong manifest id');
  assert.equal(entry.path, 'ui/spl/instruments/families/' + familyId + '.spl', familyId + ': unexpected SPL path');
  const source = read(entry.path);
  const spec = await readInstrumentSpec(source, S88Spl);
  assert.equal(spec.family, familyId, familyId + ': SPL family mismatch');
  assert.equal(spec.id, familyId, familyId + ': SPL id mismatch');
  assert.equal(spec.preview, entry.preview, familyId + ': preview key mismatch');
  const report = validateMainControlLayout(spec, entry.bindings);
  if (!report.ok) {
    throw new Error(familyId + ': invalid main control layout: ' + report.issues.map(i => `${i.path}: ${i.message}`).join('; '));
  }
  for (const control of spec.controls) {
    if (!control.icon || !Object.hasOwn(ICONS, control.icon)) throw new Error(familyId + ' uses an unknown icon: ' + String(control.icon));
    if (!control.hue || !Object.hasOwn(HUES, control.hue)) throw new Error(familyId + ' uses an unknown hue: ' + String(control.hue));
  }
  if (!spec.title || !spec.groups) throw new Error(familyId + ': missing title or groups');
  /** @type {string[]} */
  const msgIds = [
    spec.title,
    ...spec.groups.flatMap(g => [g.label, g.about]),
    ...spec.controls.flatMap(c => [c.label ?? '', c.low ?? '', c.high ?? '']),
  ];
  for (const msgId of msgIds) {
    assert.ok(msgId && familyBundle.getMessage(msgId)?.value, familyId + ': missing Fluent message ' + msgId);
  }
  const defaults = createInstrument(spec);
  assert.deepEqual(await readInstrumentState(source, spec, S88Spl), defaults, familyId + ': SPL initial state mismatch');
  const roundTripSpl = instrumentToSpl(defaults, spec);
  assert.deepEqual(await readInstrumentState(roundTripSpl, spec, S88Spl), defaults, familyId + ': SPL round-trip mismatch');
  const projected = projectFamilyControls(defaults, entry.bindings);
  assert.deepEqual(extractFamilyControls(spec, entry.bindings, projected), defaults, familyId + ': binding projection round-trip mismatch');
  families[familyId] = {
    family: familyId,
    id: familyId,
    path: entry.path,
    preview: entry.preview,
    spec,
    bindings: entry.bindings,
  };
}

const sdk = ts.transpileModule(read('kits/instrument-kit/index.mjs'), {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
    newLine: ts.NewLineKind.LineFeed, removeComments: false,
  },
}).outputText
  .replace(/import\(['"]\.\/index\.d\.ts['"]\)/g, "import('../../kits/instrument-kit/index.js')")
  .replace(/^export /gm, '');
const code = [
  '// Generated by node tools/instrument-lab.mjs. Edit the SPL declaration or InstrumentKit.',
  'window.S88InstrumentKit = (function () {',
  "'use strict';",
  sdk.trimEnd(),
  'return { INSTRUMENT_FAMILIES, SIX_INSTRUMENT_FAMILIES, MAIN_CONTROL_SLOTS, createInstrument, readInstrumentSpec, readInstrumentState, instrumentToSpl, validateMainControlLayout, formatControlValue, projectFamilyControls, extractFamilyControls };',
  '})();',
  'window.S88DrumZones = ' + JSON.stringify(voices['gm-kit'].voice.inst.zones.map(
    ({ lo, inst, rackPair }) => [lo, inst.instrument, rackPair]), null, 2) + ';',
  'window.S88InstrumentSpecs = ' + JSON.stringify(specs, null, 2) + ';',
  'window.S88InstrumentFamilies = ' + JSON.stringify(families, null, 2) + ';', '',
].join('\n');

if (process.argv.includes('--check')) {
  if (read(output) !== code) throw new Error(output + ' is stale. Run node tools/instrument-lab.mjs');
} else {
  writeFileSync(path(output), code);
}
