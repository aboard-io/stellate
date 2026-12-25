import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import S88L10n from '../ui/lib/l10n/index.js';

const ROOT = path.resolve(import.meta.dirname, '..');

function loadDsp() {
  const ctx = { S88L10n, console, Math, Date, Array, Object, String, Number, Boolean, Map, Set, JSON, Float32Array };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui', 'west-distributor-dsp.js'), 'utf8'), ctx, { filename: 'west-distributor-dsp.js' });
  return ctx.S88WestDistributorDsp;
}

test('createState initializes 4 channels, 12 mixer inputs, 20 leads, and all 5 presets apply cleanly', () => {
  const D = loadDsp();
  const st = D.createState('sf1966');
  assert.equal(D.CHANNELS.length, 4);
  assert.equal(D.OUTPUTS.length, 5);
  assert.equal(st.mixer.length, 4);
  assert.equal(st.mixer.flat().length, 12);
  assert.equal(st.vsKnobs.flat().length, 20);
  assert.equal(st.leads.length, 20);
  assert.equal(st.power, false);

  for (const id of ['sf1966', 'tides', 'bongos', 'uncertain', 'manual']) {
    D.applyPreset(st, id);
    assert.equal(st.preset, id);
    assert.equal(st.rates.length, 4);
  }
  assert.deepEqual(Array.from(st.rates), [0, 0, 0, 0]);
});

test('computeCompassWeights peaks accurately on A, B, C, D, and E', () => {
  const D = loadDsp();
  const all = [1, 1, 1, 1, 1];
  const peaks = [
    [-0.78, -0.78, 0], // A top-left
    [ 0.78, -0.78, 1], // B top-right
    [ 0.78,  0.78, 2], // C bottom-right
    [-0.78,  0.78, 3], // D bottom-left
    [ 0.00,  0.00, 4], // E center
  ];
  for (const [x, y, idx] of peaks) {
    const w = D.computeCompassWeights(x, y, all);
    assert.ok(w[idx] > 0.98, `expected peak at ${idx}, got ${w[idx]}`);
  }
  // Zeroing knob E silences center output
  assert.equal(D.computeCompassWeights(0, 0, [1, 1, 1, 1, 0])[4], 0);
});

test('stepControlTick settles when powered off and animates orbits, LPGs, lead voltages, colors & VU when powered on', () => {
  const D = loadDsp();
  const st = D.createState('sf1966');
  const rt = D.createRuntime();

  D.stepControlTick(st, rt, 0.05);
  assert.equal(rt.leadVolt.reduce((a, b) => a + b, 0), 0);

  st.power = true;
  const startAngle = rt.angle[0];
  let sawFlash = false;
  for (let i = 0; i < 80; i++) {
    D.stepControlTick(st, rt, 0.03, () => 0.42);
    if (rt.pulseFlash[0] > 0.5 || rt.pulseFlash[2] > 0.5) sawFlash = true;
  }
  assert.notEqual(rt.angle[0], startAngle);
  assert.ok(sawFlash, 'expected quadrant crossing LPG strike flash');
  assert.ok(rt.vu > 0.05, `expected live VU > 0.05, got ${rt.vu}`);
  assert.ok(rt.outLevel.some(v => v > 0.05));
  assert.ok(rt.outColor.some(c => /^#[0-9a-f]{6}$/i.test(c) && c !== '#4A463E'));
});

test('repatchLead, toggleMatrixPin, resetLeads, makeWavefolderCurve and buildWestSplScript work cleanly', () => {
  const D = loadDsp();
  const st = D.createState('sf1966');
  D.repatchLead(st, 0, 0, 'mix', 2, 1);
  const ld = st.leads.find(x => x.fromCh === 0 && x.fromOut === 0);
  assert.equal(ld.toKind, 'mix');
  assert.equal(ld.toCh, 2);
  assert.equal(ld.toIdx, 1);

  const b1 = D.toggleMatrixPin(st, 1, 2);
  assert.ok(b1 > 0.5);
  D.resetLeads(st);
  const restored = st.leads.find(x => x.fromCh === 0 && x.fromOut === 0);
  assert.equal(restored.toKind, 'dist');
  assert.equal(restored.toCh, 0);
  assert.equal(restored.toIdx, 0);

  const curve = D.makeWavefolderCurve(0.8, 256);
  assert.equal(curve.length, 256);
  assert.ok(curve.every(v => Number.isFinite(v) && Math.abs(v) <= 1));

  const spl = D.buildWestSplScript(st);
  assert.match(spl, /use "west200"/);
  assert.match(spl, /complex259/);
  assert.match(spl, /gates292/);
  assert.match(spl, /uncertainty266/);
  assert.match(spl, /mixer207/);
});
