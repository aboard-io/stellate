import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import S88L10n from '../ui/lib/l10n/index.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const DSP_SRC = fs.readFileSync(path.join(ROOT, 'ui', 'model-d-dsp.js'), 'utf8');

function loadDsp() {
  const ctx = { S88L10n, Math, Number, Float32Array, Array, Object, JSON, console };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(DSP_SRC, ctx, { filename: 'model-d-dsp.js' });
  return ctx.S88ModelDDsp;
}

test('createState initializes Model D parameters and all 6 presets apply cleanly', () => {
  const dsp = loadDsp();
  const s = dsp.createState('lucky');
  assert.equal(s.power, false);
  assert.equal(s.osc.length, 3);
  assert.equal(dsp.RANGES.length, 6);
  assert.equal(dsp.WAVES.length, 6);

  const presetIds = Object.keys(dsp.PRESETS);
  assert.equal(presetIds.length, 6);
  for (const id of presetIds) {
    assert.equal(dsp.applyPreset(s, id), true);
    assert.equal(s.preset, id);
    assert.ok(s.cutoff >= 0 && s.cutoff <= 1);
    assert.ok(s.emphasis >= 0 && s.emphasis <= 1);
    assert.ok(s.volume >= 0 && s.volume <= 1);
  }
  assert.equal(dsp.applyPreset(s, 'nonexistent'), false);
});

test('oscFreqHz respects ranges, detune, pitch wheel bend, and Osc 3 LO LFO mode', () => {
  const dsp = loadDsp();
  const s = dsp.createState('lucky');
  s.tune = 0.5;
  s.pitchWheel = 0.5;
  s.osc[0].range = 3; // 8'
  const f8 = dsp.oscFreqHz(s, 0, 69);
  assert.ok(Math.abs(f8 - 440) < 0.01, `expected 440Hz, got ${f8}`);

  s.osc[0].range = 2; // 16'
  assert.ok(Math.abs(dsp.oscFreqHz(s, 0, 69) - 220) < 0.01);

  s.osc[0].range = 4; // 4'
  assert.ok(Math.abs(dsp.oscFreqHz(s, 0, 69) - 880) < 0.01);

  s.pitchWheel = 1.0; // +7 semitones (perfect fifth)
  const bent = dsp.oscFreqHz(s, 0, 69);
  assert.ok(bent > 880 * 1.48 && bent < 880 * 1.52);

  // Osc 3 unhooked from keyboard in LO range runs sub-audio LFO regardless of MIDI note
  s.osc3Ctrl = false;
  s.osc[2].range = 0;
  s.osc[2].freq = 0.5;
  const lfoLow = dsp.oscFreqHz(s, 2, 36);
  const lfoHigh = dsp.oscFreqHz(s, 2, 84);
  assert.equal(lfoLow, lfoHigh);
  assert.ok(lfoLow > 0.2 && lfoLow < 20, `expected LFO Hz, got ${lfoLow}`);
});

test('kbdTrackRatio and filterResponseCurve reflect tracking, cutoff & emphasis', () => {
  const dsp = loadDsp();
  const s = dsp.createState('funk');
  s.kbd1 = false; s.kbd2 = false;
  assert.equal(dsp.kbdTrackRatio(s), 0);
  s.kbd1 = true; s.kbd2 = false;
  assert.ok(Math.abs(dsp.kbdTrackRatio(s) - 1 / 3) < 1e-6);
  s.kbd1 = false; s.kbd2 = true;
  assert.ok(Math.abs(dsp.kbdTrackRatio(s) - 2 / 3) < 1e-6);
  s.kbd1 = true; s.kbd2 = true;
  assert.ok(Math.abs(dsp.kbdTrackRatio(s) - 1.0) < 1e-6);

  const lowC = dsp.filterResponseCurve(0.2, 0.0, 0, 0, 32);
  const hiC = dsp.filterResponseCurve(0.8, 0.0, 0, 0, 32);
  assert.ok(hiC[20] > lowC[20], 'higher cutoff passes more upper harmonics');

  const flat = dsp.filterResponseCurve(0.5, 0.0, 0, 0, 40);
  const res = dsp.filterResponseCurve(0.5, 0.9, 0, 0, 40);
  assert.ok(Math.max(...res) > Math.max(...flat), 'high emphasis adds resonant ladder peak');
});

test('stepTick settles when powered off and animates riff, envelopes & VU when powered on', () => {
  const dsp = loadDsp();
  const s = dsp.createState('funk');
  const rt = dsp.createRuntime();
  rt.vu = 0.8;
  rt.ampEnv = 0.7;
  s.power = false;
  for (let i = 0; i < 30; i++) dsp.stepTick(s, rt, 0.02);
  assert.ok(rt.vu < 0.02, 'VU should decay when powered off');
  assert.ok(rt.ampEnv < 0.02, 'ampEnv should decay when powered off');

  s.power = true;
  s.riff = true;
  let sawNote = false;
  for (let i = 0; i < 40; i++) {
    dsp.stepTick(s, rt, 0.02);
    if (rt.pendingNoteOn != null) sawNote = true;
  }
  assert.equal(sawNote, true, 'demo riff should trigger notes when powered on');
  assert.ok(rt.oscLevels[0] > 0.1, 'osc1 level should glow');
  assert.ok(rt.extLevel > 0.05, 'red ext overload loop should light up');
  assert.ok(rt.vu > 0.05, 'VU meter should deflect');
});
