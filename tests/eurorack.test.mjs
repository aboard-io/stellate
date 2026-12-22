// Pure Node unit tests for STELLATE RACK (ui/eurorack-dsp.js)
//   node tests/eurorack.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../ui/eurorack-dsp.js', import.meta.url), 'utf8');
const ctx = vm.createContext({ window: {}, globalThis: {} });
vm.runInContext(src, ctx);
const ER = ctx.window.S88EurorackDsp;
assert.ok(ER, 'S88EurorackDsp exported');

// 1. Default Berlin Trilogy rig contains Master + DFAM + Subharmonicon + Mother-32
const rig = ER.createRigFromPreset('berlin');
assert.deepEqual([...rig.modules.map(m => m.type)], ['master', 'dfam', 'subh', 'm32']);
assert.equal(rig.cables.length, 6);
assert.equal(rig.bpm, 124);

// 2. All 6 module specs have distinct flat colorways and typed jacks
const bgs = new Set(Object.values(ER.MODULE_SPECS).map(s => s.colorway.bg));
assert.equal(bgs.size, 6, 'all 6 modules should have distinct faceplate colors');
for (const spec of Object.values(ER.MODULE_SPECS)) {
  assert.ok(spec.jacks.length >= 9, spec.type + ' should have >= 9 jacks');
  for (const j of spec.jacks) {
    assert.ok(j.dir === 'in' || j.dir === 'out');
    assert.ok(['cv', 'trig', 'audio'].includes(j.sig));
  }
}

// 3. All 5 factory presets instantiate cleanly with valid cables
assert.equal(ER.PRESET_RIGS.length, 5);
for (const pr of ER.PRESET_RIGS) {
  const r = ER.createRigFromPreset(pr.id);
  assert.ok(r.modules.length >= 3, pr.id + ' has >= 3 modules');
  assert.equal(r.cables.length, pr.cables.length, pr.id + ' cables all valid');
}

// 4. Add, reorder, and remove ACID BOX & BOOM BOX (master pinned at index 0)
const m303 = ER.addModule(rig, 'acid303');
const m808 = ER.addModule(rig, 'tr808');
assert.equal(rig.modules.at(-2).type, 'acid303');
assert.equal(rig.modules.at(-1).type, 'tr808');
assert.ok(ER.moveModule(rig, m808.id, -1));
assert.equal(rig.modules.at(-2).type, 'tr808');
assert.equal(ER.moveModule(rig, rig.modules[0].id, 1), false, 'master cannot be moved');
assert.equal(ER.removeModule(rig, rig.modules[0].id), false, 'master cannot be removed');
assert.ok(ER.removeModule(rig, m303.id));
assert.ok(!rig.cables.some(c => c.fromMod === m303.id || c.toMod === m303.id), 'removing module clears its cables');

// 5. Cable validation: auto-normalizes IN->OUT, rejects OUT->OUT and IN->IN
const bad1 = ER.addCable(rig, 'df1', 'audio_out', 'sb1', 'audio_out');
assert.equal(bad1.ok, false);
const bad2 = ER.addCable(rig, 'df1', 'vco1_cv', 'sb1', 'vcf_in');
assert.equal(bad2.ok, false);
const rev = ER.addCable(rig, 'df1', 'pitch_in', 'sb1', 'seq1_out');
assert.equal(rev.ok, true, 'auto-normalizes IN->OUT');
assert.equal(rev.cable.fromMod, 'sb1');
assert.equal(rev.cable.toMod, 'df1');
assert.ok(ER.removeCable(rig, rev.cable.id));

// 6. Subharmonicon polyrhythm & Just Intonation math
const sb = rig.modules.find(m => m.type === 'subh');
const p0 = ER.stepPolyrhythm(sb, 0);
assert.deepEqual([...p0.fired], [true, true, true, true]);
assert.equal(p0.s1Trig, true);
assert.equal(p0.s2Trig, true);
const p3 = ER.stepPolyrhythm(sb, 3);
assert.equal(p3.fired[0], true); // ÷3
assert.equal(p3.fired[1], false); // ÷4
const base = 130.81;
const fifth = ER.quantizeSubFreq(base * 1.498, 2, base); // Just Maj snaps to exact 3/2
assert.ok(Math.abs(fifth / base - 1.5) < 1e-6, 'Just Maj fifth should be exact 3/2: ' + fifth / base);
const twelveEt = ER.quantizeSubFreq(442, 1, 440);
assert.ok(Math.abs(twelveEt - 440) < 1e-6, '12-ET snaps 442 to 440');

// 7. Cross-module CV / Clock / Trigger evaluation
const rInit = ER.createRigFromPreset('berlin');
const tick0 = ER.evaluateRackTick(rInit, 0);
const tick1 = ER.evaluateRackTick(rInit, 1);
assert.equal(tick0.signals['mst:div2_out'], 1);
assert.equal(tick1.signals['mst:div2_out'], 0);
assert.ok(tick0.triggers.some(t => t.type === 'dfam'), 'DFAM fires on even div/2 tick');
assert.ok(!tick1.triggers.some(t => t.type === 'dfam'), 'DFAM holds on odd tick when clocked by DIV /2');
assert.ok(tick0.triggers.some(t => t.type === 'subh'), 'POLY-SUB fires on tick 0');
assert.ok(tick0.triggers.some(t => t.type === 'm32'), 'MONO-32 fires on step 0');

// 8. Adaptive Hardware Controls Library (ui/hw-controls.js)
const hwSrc = fs.readFileSync(new URL('../ui/hw-controls.js', import.meta.url), 'utf8');
vm.runInContext(hwSrc, ctx);
const HW = ctx.window.S88HwControls;
assert.ok(HW, 'S88HwControls exported');
assert.equal(Object.keys(HW.SKINS).length, 6, 'all 6 modular device skins defined');
assert.equal(HW.knobAngleFor(0, 0, 100), -135);
assert.equal(HW.knobAngleFor(50, 0, 100), 0);
assert.equal(HW.knobAngleFor(100, 0, 100), 135);
assert.ok(HW.arcPathFor(27, 27, 23, -135, 45).includes('A23,23'));
for (const sk of Object.values(HW.SKINS)) {
  const kHtml = HW.renderKnobHtml({ skin: sk.id, size: 'md', label: 'CUT', min: 0, max: 100, value: 60, valueText: '60%' });
  assert.ok(kHtml.includes('hw-skin-' + sk.id) && kHtml.includes('hw-knob-rotor'), sk.id + ' knob SVG');
  const tHtml = HW.renderToggleHtml({ skin: sk.id, label: 'WAVE', on: true, offLabel: 'TRI', onLabel: 'SQR' });
  assert.ok(tHtml.includes('hw-tog-' + sk.toggleStyle), sk.id + ' toggle SVG');
  const jHtml = HW.renderJackHtml({ skin: sk.id, sig: 'audio', patched: true });
  assert.ok(jHtml.includes('polygon'), sk.id + ' hex-nut jack SVG');
  // Multi-option spinners: <=4 lights up active option LED, >4 shows changing label readout
  const spLed = HW.renderSpinnerHtml({ skin: sk.id, label: 'FILTER', options: ['LP', 'BP', 'HP'], index: 1 });
  assert.ok(spLed.includes('hw-spin-leds'), sk.id + ' <=4 options renders LED bank');
  assert.equal((spLed.match(/data-hw-opt-idx=/g) || []).length, 3, sk.id + ' renders all 3 LED options');
  assert.equal((spLed.match(/is-active/g) || []).length, 1, sk.id + ' lights exactly 1 option');
  const spRead = HW.renderSpinnerHtml({ skin: sk.id, label: 'QUANT', options: ['OFF', '12-ET', 'JUST MAJ', 'JUST MIN', '8-ET'], index: 2 });
  assert.ok(spRead.includes('hw-spin-readout'), sk.id + ' >4 options renders readout spinner');
  assert.ok(spRead.includes('>JUST MAJ<') && spRead.includes('>3/5<'), sk.id + ' readout shows active label + counter');
  assert.equal((spRead.match(/data-hw-opt-idx=/g) || []).length, 0, sk.id + ' readout does not render LED option bank');
}

// MONO-32's sequencer menu: length, speed, order, and the edits
{
  const plain = x => JSON.parse(JSON.stringify(x));
  const rig = ER.createRigFromPreset('berlin'), m = rig.modules.find(x => x.type === 'm32');
  rig.modules = [m]; rig.cables = [];
  const steps = k => Array.from({ length: k }, (_, t) => { ER.evaluateRackTick(rig, t); return m.step; });
  const first = plain(m.seq);
  assert.deepEqual(steps(18).slice(14), [14, 15, 0, 1], 'sixteen steps as before');
  assert.ok(ER.seqEdit(m, 'len', 5)); assert.deepEqual(steps(7), [0, 1, 2, 3, 4, 0, 1]);
  ER.seqEdit(m, 'len', 16); assert.deepEqual(plain(m.seq), first, 'shorter and longer again: nothing lost');
  ER.seqEdit(m, 'extend'); assert.equal(m.len, 32); assert.deepEqual(plain(m.seq.slice(16)), first);
  ER.seqEdit(m, 'extend'); assert.equal(ER.seqEdit(m, 'extend'), false, 'no further than 64');
  ER.seqEdit(m, 'len', 4); ER.seqEdit(m, 'dir', 'bounce'); assert.deepEqual(steps(8), [0, 1, 2, 3, 2, 1, 0, 1]);
  ER.seqEdit(m, 'dir', 'rev'); assert.deepEqual(steps(5), [3, 2, 1, 0, 3]);
  ER.seqEdit(m, 'dir', 'random'); assert.deepEqual(steps(20), steps(20)); assert.ok(steps(40).every(i => i >= 0 && i < 4));
  ER.seqEdit(m, 'dir', 'fwd'); ER.seqEdit(m, 'div', 2);
  m.seq.forEach((c, i) => { c.on = i === 0 || i === 3; c.n = 36 + i; });
  const fired = Array.from({ length: 8 }, (_, t) => ER.evaluateRackTick(rig, t).triggers.length);
  assert.deepEqual(fired, [1, 0, 0, 0, 0, 0, 1, 0], 'at eighths a step sounds once');
  m.selStep = 0; for (let i = 0; i < 9; i++) ER.seqEdit(m, 'hold', 1);
  assert.equal(ER.evaluateRackTick(rig, 0).triggers[0].ticks, 6, 'a held note lasts up to the next one');
  assert.deepEqual(plain(ER.seqNotes(m)), { len: 8, notes: [{ n: 36, s: 0, l: 6, v: 118 }, { n: 39, s: 6, l: 2, v: 118 }] });
  const clip = {}; ER.seqEdit(m, 'copy', 0, clip); ER.seqEdit(m, 'rotate', 1); assert.equal(m.seq[1].n, 36); ER.seqEdit(m, 'rotate', -1); assert.equal(m.seq[0].n, 36);
  ER.seqEdit(m, 'transpose', 12); assert.equal(m.seq[0].n, 48); assert.equal(ER.seqEdit(m, 'transpose', 60), false, 'out of range: the tune stays whole');
  ER.seqEdit(m, 'clear'); assert.ok(m.seq.slice(0, 4).every(c => !c.on)); assert.ok(m.seq[4], 'the cells past the length are kept');
  ER.seqEdit(m, 'paste', 0, clip); assert.equal(m.seq[0].n, 36); assert.ok(m.seq[0].on && m.seq[3].on);
  ER.seqEdit(m, 'insert'); assert.equal(m.len, 5); assert.equal(m.seq[1].n, 36); ER.seqEdit(m, 'delete'); assert.equal(m.len, 4); assert.equal(m.seq[0].n, 36);
  for (let i = 0; i < 9; i++) ER.seqEdit(m, 'delete'); assert.equal(m.len, 1);
}

console.log('EURORACK DSP TESTS PASSED');
