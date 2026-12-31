// Focused SDK regressions. Run with node --test tests/kits-engine.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { verifySplSource } from '../tools/spl_verify.mjs';
import { song } from '../kits/composition-kit/index.mjs';
import { createEngine } from '../kits/command-kit/index.mjs';
import { analyzeBuffer, createBrowserHost } from '../kits/audio-kit/index.mjs';
import { createQuartetPart, readScoreSource } from '../kits/song-kit/index.mjs';
import { midiToName, nameToMidi, quantizeNotes } from '../kits/music-kit/index.mjs';
import { defineEffectLab } from '../kits/effect-kit/index.mjs';
import { MODELS } from '../tools/model_lab/catalog.mjs';
import { loadModelRegistry, createModelSpec, addPart, setPlay, addJoin, validateModelSpec, modelSpecToSpl } from '../kits/model-kit/index.mjs';
import { evaluateLane, createModPart, LFO_SHAPES } from '../kits/mod-kit/index.mjs';
import { compileSplStudioToAtlas, verifySplFile } from '../kits/spl-kit/index.mjs';
import { createRoomPart, seatAcoustics, validateStudioTemplate, loadStudioTemplate } from '../kits/room-kit/index.mjs';

test('MusicKit round trips every MIDI key through the workstation spelling rules', () => {
  for (let note = 0; note <= 127; note++) assert.equal(nameToMidi(midiToName(note)), note);
  assert.equal(nameToMidi('E♭4'), 63);
  assert.throws(() => nameToMidi('G#9'), RangeError);
  assert.throws(() => midiToName(NaN), RangeError);
  assert.throws(() => quantizeNotes([], 0), RangeError);
});

test('CompositionKit writes a song the engine accepts', async () => {
  const { engine } = await import('./table/harness.mjs');
  const part = { name: 'Piano', steps: 16, notes: [{ s: 0, n: 60, l: 4 }] };
  const s = song('Study', [{ ...part, level: 100 }]);
  assert.throws(() => song('Study', [{ ...part, level: 101 }]), /Level/);
  assert.equal(s.v, 5);
  assert.equal((await engine()).call('setSong', JSON.stringify(s)), true);
});

test('SongKit refuses edits to absent macros and restricts lookups to individual scores', async () => {
  const graph = createEngine({ parts: [createQuartetPart({ macros: [] })] });
  assert.equal(graph.run('quartet:setMacro', { index: 0, value: 1 }).ok, false);
  assert.equal(await readScoreSource('../library'), null);
});

test('AudioKit keeps frame duration and excludes damaged pairs from averages', () => {
  const result = analyzeBuffer(Float32Array.of(1, NaN), Float32Array.of(1, 0));
  assert.equal(result.frames, 2);
  assert.equal(result.hasNaN, true);
  assert.equal(result.dcOffset, 1);
  assert.equal(result.rms, 1);
  assert.equal(analyzeBuffer(Float32Array.of(Infinity), Float32Array.of(0)).peakDb, -Infinity);
});

test('AudioKit releases browser subscriptions exactly once and rejects backend errors', async () => {
  const listeners = new Set();
  const host = createBrowserHost({
    call() { throw new Error('Disconnected'); },
    addEventListener(_name, fn) { listeners.add(fn); },
    removeEventListener(_name, fn) { assert.ok(listeners.delete(fn)); },
  });
  const unsubscribe = host.subscribeStatus(() => {});
  assert.equal(listeners.size, 1);
  await assert.rejects(host.call('play'), /Disconnected/);
  host.dispose();
  unsubscribe();
  assert.equal(listeners.size, 0);
});

test('EffectKit validates defaults and undoes a mixed reset as one step', () => {
  assert.throws(() => defineEffectLab({ id: 'fx', choices: { type: { values: [] } } }), RangeError);
  assert.throws(() => defineEffectLab({ id: 'fx', params: { gain: { min: 2, def: 0 } } }), RangeError);
  const lab = defineEffectLab({
    id: 'fx',
    params: { gain: { step: 0.5 } },
    choices: { type: { values: ['a', 'b'] } },
  });
  const graph = createEngine({ parts: [lab.toCommandPart()] });
  assert.ok(graph.run('fx:set_gain', { value: 2.5 }).ok);
  assert.ok(graph.run('fx:choose_type', { value: 'b' }).ok);
  assert.ok(graph.run('fx:reset').ok);
  assert.deepEqual(graph.slices.fx, { gain: 0, type: 'a' });
  graph.history.undo();
  assert.deepEqual(graph.slices.fx, { gain: 2.5, type: 'b' });
});

test('ModKit resolves unsorted holds, ties and the full waveform range', () => {
  /** @type {readonly import('../kits/mod-kit/index.mjs').LanePoint[]} */
  const points = Object.freeze([
    { bar: 4, val: 4 }, { bar: 2, val: 0 }, { bar: 0, val: 2, to: 'HOLD' }, { bar: 2, val: 8 },
  ]);
  assert.deepEqual([-1, 1, 2, 3, 5].map(bar => evaluateLane(points, bar)), [2, 2, 8, 6, 4]);
  const graph = createEngine({ parts: [createModPart()] });
  assert.ok(graph.run('mod:setLfoShape', { index: 1, shape: LFO_SHAPES.length - 1 }).ok);
});

test('RoomKit respects microphone coordinates and allows undo to the initial dimensions', async () => {
  const template = await loadStudioTemplate('string-quartet');
  assert.equal(seatAcoustics({ micPair: [2, 2, 1] }, [2, 5, 1]).pan, 0);
  template.instruments[0].seat[0] = NaN;
  template.arrangement.sections[0].bars = 0;
  template.room.micPair[1] = Infinity;
  assert.equal(validateStudioTemplate(template).errors.length, 3);
  const graph = createEngine({ parts: [createRoomPart({ width: 20 })] });
  assert.ok(graph.run('room:setDimensions', { width: 8, depth: 6, height: 4 }).ok);
  graph.history.undo();
  assert.equal(graph.slices.room?.width, 20);
});

test('ModelKit ships the latest fit for every model in the calibration catalogue', async () => {
  const { registry } = await loadModelRegistry();
  assert.ok(registry.latest);
  assert.equal(registry.latest.modelCount, MODELS.length);
  assert.deepEqual(registry.latest, registry.runs.at(-1));
  /** @param {readonly { id: number; prog: number }[]} rows */
  const identities = rows => rows.map(({ id, prog }) => [id, prog]).sort(([a], [b]) => a - b);
  assert.deepEqual(identities(registry.models), identities(MODELS));
});

test('ModelKit output compiles with the published SPL command arguments', async () => {
  const model = createModelSpec('Wood bar');
  addPart(model, 'hit', 'mallet');
  addPart(model, 'body', 'bar');
  addJoin(model, { excite: 'hit', on: 'body' });
  setPlay(model, { exciters: ['hit'] });
  const result = await verifySplSource(modelSpecToSpl(model), { filePath: 'ui/spl/instruments/bar.spl' });
  assert.ok(result.ok);
  assert.deepEqual(result.diagnostics, []);
});

test('ModelKit named controls survive SPL export', async () => {
  const model = createModelSpec('Breath');
  addPart(model, 'tone', 'osc.blep');
  addPart(model, 'out', 'bus');
  addJoin(model, { excite: 'tone', on: 'out' });
  model.controls.push({ name: 'AIR', value: 1, moves: [{ part: 'tone', param: 'level', lo: 0, hi: 1 }] });
  setPlay(model, { exciters: ['tone'] });
  assert.ok(validateModelSpec(model).ok);
  const spl = modelSpecToSpl(model);
  assert.match(spl, /control.*AIR/);
  assert.ok((await verifySplSource(spl, { filePath: 'ui/spl/instruments/breath.spl' })).ok);
  assert.ok(model.controls[0]?.moves[0]);
  model.controls[0].moves[0].part = 'MISSING';
  assert.equal(validateModelSpec(model).ok, false);
});

test('ModelKit preserves numbered couplings and reports unknown ports and malformed moves', () => {
  const model = createModelSpec('Bar');
  addPart(model, 'hit', 'mallet');
  addPart(model, 'body', 'bar');
  setPlay(model, { exciters: ['hit'] });
  addJoin(model, { excite: 'hit', between: ['body.0', 'body.1'] });
  assert.ok(validateModelSpec(model).ok);
  assert.match(modelSpecToSpl(model), /between\(i, "hit", "body\.0", "body\.1"\)/);
  addJoin(model, { tie: ['body', 'missing'] });
  model.controls.push({ name: 'control', moves: [null] });
  model.parts.push(null);
  assert.equal(validateModelSpec(model).ok, false);
});

test('SPLKit accepts shared leaves, rejects cycles and forwards file read errors', async () => {
  const leaf = { kind: 'fader' };
  const root = { kind: 'split_h', items: [leaf, leaf] };
  assert.equal(compileSplStudioToAtlas(root).data.children.length, 2);
  root.items.push(root);
  assert.throws(() => compileSplStudioToAtlas(root), /cycle/);
  await assert.rejects(verifySplFile('no-such-studio.spl'), { code: 'ENOENT' });
});
