import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import S88L10n from '../ui/lib/l10n/index.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const DSP_SRC = fs.readFileSync(path.join(ROOT, 'ui', 'mono3-dsp.js'), 'utf8');

/**
 * @typedef {{power:boolean, riff:boolean, preset:string, osc:[Osc,Osc,Osc], cutoff:number, emphasis:number, volume:number, tune:number, pitchWheel:number, osc3Ctrl:boolean, kbd1:boolean, kbd2:boolean, mix:{osc1On:boolean,osc1:number}}} State
 * @typedef {{range:number,freq:number}} Osc
 * @typedef {{vu:number,pendingNoteOn:number|null,scope:Float32Array,oscLevels:number[],extLevel:number,noiseLevel:number,modLevel:number}} Runtime
 * @typedef {{PRESETS:object,RANGES:string[],WAVES:string[],createState:(id:string)=>State,applyPreset:(s:State,id:string)=>boolean,oscFreqHz:(s:State,i:number,n:number)=>number,kbdTrackRatio:(s:State)=>number,filterResponseCurve:(...args:number[])=>number[],createRuntime:()=>Runtime,stepTick:(s:State,rt:Runtime,dt:number)=>void,readings:(s:State,rt:Runtime,on:boolean,vu:number,wave:Float32Array|null)=>void}} Synth
 */
/** @param {unknown} dsp @returns {dsp is Synth} */
function isSynth(dsp) {
  return !!dsp && typeof dsp === 'object' && ['createState', 'applyPreset', 'oscFreqHz', 'kbdTrackRatio', 'filterResponseCurve', 'createRuntime', 'stepTick', 'readings'].every(key => typeof Reflect.get(dsp, key) === 'function');
}
function loadDsp() {
  const ctx = { S88L10n, Math, Number, Float32Array, Array, Object, JSON, console };
  Object.assign(ctx, { window: ctx, globalThis: ctx });
  vm.runInNewContext(DSP_SRC, ctx, { filename: 'mono3-dsp.js' });
  assert('S88Mono3Dsp' in ctx);
  const dsp = ctx.S88Mono3Dsp;
  assert(isSynth(dsp));
  return dsp;
}

test('createState initializes mono synth parameters and all 6 presets apply cleanly', () => {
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
  assert.ok(Number(hiC[20]) > Number(lowC[20]), 'higher cutoff passes more upper harmonics');

  const flat = dsp.filterResponseCurve(0.5, 0.0, 0, 0, 40);
  const res = dsp.filterResponseCurve(0.5, 0.9, 0, 0, 40);
  assert.ok(Math.max(...res) > Math.max(...flat), 'high emphasis adds resonant ladder peak');
});

test('stepTick plays the riff and the held keys, and nothing while the power is off', () => {
  const dsp = loadDsp(), s = dsp.createState('funk'), rt = dsp.createRuntime();
  s.riff = true;
  for (let i = 0; i < 30; i++) { dsp.stepTick(s, rt, 0.02); assert.equal(rt.pendingNoteOn, null); }
  s.power = true; let notes = 0;
  for (let i = 0; i < 40; i++) { dsp.stepTick(s, rt, 0.02); if (rt.pendingNoteOn != null) notes++; }
  assert.ok(notes > 0, 'the demo riff plays');
  assert.equal(rt.vu, 0, 'and moves no needle by itself');
});

test('readings: its lights are what it is heard to do, at the height of its own knobs', () => {
  const dsp = loadDsp(), s = dsp.createState('funk'), rt = dsp.createRuntime(), wave = Float32Array.from({ length: 2048 }, (_, i) => 0.4 * Math.sin(i / 2048 * 2 * Math.PI * 16 + 1));
  dsp.readings(s, rt, true, 0.5, wave);
  assert.equal(rt.vu, 0.5); assert.equal(rt.oscLevels[0], s.mix.osc1On ? s.mix.osc1 : 0);
  assert.ok(Math.abs(Number(rt.scope[0])) < 0.03, 'drawn from where it climbs through nothing'); assert.ok(Math.max(...rt.scope) > 0.35);
  dsp.readings(s, rt, true, 0.5, null); assert.ok(rt.scope.every(v => v === 0), 'what is not known is not drawn');
  dsp.readings(s, rt, false, 0, wave); assert.ok([...rt.oscLevels, rt.extLevel, rt.noiseLevel, rt.modLevel, ...rt.scope].every(v => v === 0), 'dark when it does not sound');
});
