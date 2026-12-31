// A MODEL FROM A RECORDING (ui/fit-*.js, wasm/build_fit.sh) without a page: a guitar whose settings are known plays five
// notes, those notes are the recording, and
//   1. the notes are found in it: where they begin, their pitch, and what is said of the ones that cannot be used;
//   2. the search finds the guitar again from the library's nylon guitar, and the note held back agrees;
//   3. the browser's fitter and the native one (tools/fit) give the same answer from the same seed, for each kind;
//   4. the preset kept is an ordinary one: the shipped engine plays it as the fitter did.
//   node tests/model-fit.test.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { render, writeWav } from '../tools/wind_measure.mjs';
import { catalog, maxBandDiff, measureBands, named, port, record, recordEngine, renderEngineNote } from './model-recording.mjs';
import { modelVoices } from '../tools/model-zones.mjs';
import { native, buildNative } from '../tools/fit/fit.mjs';

const require = createRequire(import.meta.url), ui = new URL('../ui/', import.meta.url).pathname;
const N = require('../ui/fit-notes.js'), J = require('../ui/fit-job.js'), Search = require('../ui/fit-search.js');
const R = J.RATE;
const ok = (/** @type {string} */ words) => console.log('ok ' + words);

// Every family preset can be probed. Only offer the recording worker voices
// it knows how to synthesize. The picker uses this same catalogue.
{
  const voices = structuredClone(await modelVoices());
  const model = require('../ui/model.js');
  assert(model && typeof model === 'object' && 'op' in model && typeof model.op === 'function');
/** @type {{ patch: { instrument: { id: string; controls: Record<string, number> }; ops: { type: string; wave: number }[]; filter?: unknown }; name: string }[]} */
  const family = JSON.parse(readFileSync(ui + 'presets/patches.json','utf8')).filter((/** @type {{ patch: { instrument?: unknown } }} */ p) => p.patch.instrument);
  assert.deepEqual(family.map(p => p.patch.instrument.id).sort(), Object.keys(voices).sort());
  const unsupported = [];
  for (const {name, patch} of family) {
    const before = structuredClone(patch);
    const {id} = patch.instrument;
    const probe = J.resonator(patch), [op] = probe.ops;
    const {type, wave, bindings, limits} = voices[id];
    assert.equal(probe.instrument, undefined);
    assert.equal(probe.ops.length, voices[id].second ? 2 + (voices[id].extra?.length || 0) : 1);
    assert.deepEqual([op.type, op.wave], [type, wave], name);
    // Move all eight controls off their defaults, including values of zero.
    const edited = structuredClone(patch);
    for (const [key, [min, max]] of Object.entries(limits))
      edited.instrument.controls[key] = patch.instrument.controls[key] === min ? max : min;
    const raw = J.resonator(edited);
    for (const [key, field] of Object.entries(bindings)) {
      const [scope, k] = field.split('.');
      const actual = scope === 'patch' ? raw[k] : scope === 'rack' ? raw.rack[k]
        : scope === 'second' ? raw.ops[1][k] : raw.ops[0][field];
      assert.equal(actual, edited.instrument.controls[key], id + '.' + key);
    }
    const entry = catalog.find((/** @type {{full: string}} */ m) => m.full === name);
    if (!J.fits(op)) {
      assert.equal(entry, undefined, name);
      unsupported.push(id);
      continue;
    }
    assert.ok(entry, 'catalog missing ' + name);
    // Both catalog and probe use resonator. Check these voices independently
    // against the lab definition, including the full network and rack.
    if (['NET', 'BUILT'].includes(op.type)) {
      const { instrument, ...sound } = patch;
      assert.deepEqual(instrument.controls, voices[id].defaults, name);
      /** @type {{type: string, wave: number}} */
      const voice = { ...model.op({}), ...voices[id].voice };
      /** @type {{ops: (typeof voice)[], player: number}} */
      const expected = { ...sound, ops: [voice], player: 0 };
      assert.deepEqual({ ...probe, player: 0 }, expected, name);
      assert.deepEqual(entry.patch, expected, name);
    } else if (probe.ops.length === 1 && !patch.filter && name.endsWith(', model'))
      assert.deepEqual(entry.patch, { ...probe, player: 0 }, name);
    const j = J.job(entry, [{ key: 60, level: -18, start: 0, end: 0.9 }], []);
    assert.ok(j.dims.length >= 2 && j.notes.length === 1 && Number.isFinite(j.notes[0].model), 'valid job for ' + id);
    op.pos = -1;
    assert.deepEqual(patch, before, name);
  }
  // The two upright presets use wave 2, outside the grand fitter.
  assert.equal(unsupported.length, 71);
  assert.equal(unsupported.filter(id=>voices[id].type==='PIANO' && voices[id].wave===2).length,2);
  assert.equal(family.length, 170);
  assert.equal(new Set(family.map(p => p.name)).size, family.length);
  assert.ok(catalog.length >= family.length - unsupported.length);
  ok(`All ${family.length} family voices expose a resonator. ${family.length - unsupported.length} reach the fitter.`);
}

// 1. the notes
const KEYS = [45, 50, 55, 59, 64], nylon = named('Nylon guitar'), truth = { pos: 104, posY: 34, damp: 66, snap: 30 };
const { x, at } = await record(nylon, KEYS, truth);
let notes = N.find(x, R);
assert.deepEqual(notes.map(n => n.key), KEYS);
notes.forEach((n, i) => { assert.equal(n.why, ''); assert.ok(Math.abs(n.start - at[i]) < 0.03, `${n.start} against ${at[i]}`); assert.equal(n.sustained, false); assert.ok(Math.abs(n.cents) < 12); });
const hiss = new Float32Array(R * 3); let s = 7; for (let i = R; i < 2 * R; ++i) { s = Math.imul(s, 1664525) + 1013904223 | 0; hiss[i] = s / 2 ** 33; }
assert.deepEqual(N.find(hiss, R).map(n => n.why), ['unpitched']);
const loud = x.slice(0, Math.round((at[1] - 0.2) * R)), top = loud.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
assert.equal(N.find(loud.map(v => Math.max(-1, Math.min(1, v * 6 / top))), R)[0].why, 'clipped');
assert.equal(N.find(new Float32Array(R), R).length, 0);
const full = new Float32Array(R * 2); for (let i = R / 2; i < full.length; ++i) full[i] = 0.9999 * Math.sin(2 * Math.PI * 55 * i / R);
assert.equal(N.find(full, R)[0].why, '', 'as loud as it can be is not clipped');
const room = new Float32Array(R * 2); for (let i = 0; i < room.length; ++i) { s = Math.imul(s, 1664525) + 1013904223 | 0; room[i] = (s / 2 ** 31) * 1e-4; }
assert.equal(N.find(room, R).length, 0, 'quiet room floor is silent, not a fake note');
const cutShort = loud.slice(0, Math.round((at[0] + 0.45) * R));
assert.equal(N.judge(cutShort, R, { start: at[0], end: at[0] + 2 }).sustained, false, 'empty tail slice does not mark note sustained');
const sr22 = 22050, s22 = new Float32Array(sr22 * 3);
for (let i = sr22; i < sr22 * 2; ++i) s22[i] = 0.25 * Math.sin(2 * Math.PI * 440 * i / sr22);
const n22 = N.find(s22, sr22);
assert.equal(n22.length, 1);
assert.equal(n22[0].key, 69);
assert.ok(Math.abs(n22[0].start - 1) < 0.03);
const kept = N.held(notes);
assert.equal(kept.length, 1);
assert.ok(notes[kept[0]].key > 45 && notes[kept[0]].key < 64);
assert.deepEqual(N.held(notes.slice(0, 2)), []);
// A strong second harmonic on a sustained reed is not a beating drumhead.
/** @type {[string, number[]][]} */
const pitches = [['Shehnai', [84, 85, 86]], ['Melodic tom', [45, 50, 55, 60]]];
for (const [name, keys] of pitches) {
  const rec = await recordEngine(named(name).patch, keys, { dur: 1, gap: 2 });
  assert.deepEqual(N.find(rec.x, R).filter(n => !n.why).map(n => n.key), keys, name);
}
ok('five notes are found where they begin, at their pitch; hiss and clipping are named, one note is kept back');

// which instrument it is: the models themselves (rendered by the shipped engine), and wrong-instrument confidence guard
{
  const p = port(), names = catalog.map(m => m.name);
  /** @typedef {{name:string,p:number,error:number}} Pick */
  /** @param {Float32Array} samples @param {ReturnType<typeof N.find>} notes @returns {Promise<Pick[]>} */
  const guess = async (samples, notes) => p.ask('guess', { samples, rate: R, notes, names });
  /** @param {Pick[]} said */
  const ranked = said => {
    assert.ok(said.every((q, i) => q.p === 0 || (i === 0 && q.p === J.SURE)));
    assert.ok(said.every((q, i) => !i || q.error >= (said[i-1]?.error ?? Infinity)));
    const first = said[0];
    assert.ok(first);
    return first;
  };
  assert.equal(ranked(await guess(x, notes)).name, 'Nylon guitar');
  const allPatches = JSON.parse(readFileSync(ui + 'presets/patches.json', 'utf8'));
  const patchOf = (/** @type {string} */ name) => {
    const f = allPatches.find(q => q.name === name + ', model');
    const out = f.patch.instrument ? J.resonator(f.patch) : structuredClone(f.patch);
    out.player = 0;
    return out;
  };
  /** @type {[string, number[]][]} */
  const examples = [
    ['Cello', [43, 50, 57]], ['Alto sax', [55, 62, 69]], ['Trumpet', [60, 67, 74]], ['Marimba', [48, 58, 67]],
    ['Grand piano', [40, 55, 70]], ['Flute', [64, 72, 80]], ['Pipe organ', [48, 60, 72]], ['Taiko', [41, 45, 48, 52]],
    ['Cornett', [60, 64, 67, 72]], ['Shehnai', [60, 65, 70, 74]], ['Blown bottle', [60, 65, 70, 75]],
    ['Whistle', [72, 76, 80, 84]], ['Melodic tom', [45, 50, 55, 60]]
  ];
  for (const [name, keys] of examples) {
    const rec = await recordEngine(named(name).patch, keys, { dur: 1.1, gap: 1.6 });
    const said = await guess(rec.x, N.find(rec.x, R).filter(n => !n.why));
    const top = ranked(said);
    assert.ok(said.slice(0, 4).some(q => q.name === name), name + ': ' + said.slice(0, 4).map(q => q.name));
    if (['Trumpet', 'Taiko', 'Cornett', 'Shehnai', 'Blown bottle', 'Whistle', 'Melodic tom'].includes(name))
      assert.equal(top.name, name, name + ' first guess (got ' + top.name + ')');
  }
  const high = await recordEngine(named('Cornett').patch, [79, 83, 86], { dur: 1.1, gap: 1.6, vels: [76, 76, 76] });
  const first = ranked(await guess(high.x, N.find(high.x, R).filter(n => !n.why)));
  assert.ok(first.name === 'Cornett' || first.p < J.SURE, 'high cornett was confidently misidentified');
  // Voices without recorded references in fit-references.js (including Fretless bass against Finger bass) must never trigger automatic selection.
  for (const [name, keys] of [['Fretless bass', [36, 41, 45]], ['Fretless bass', [36, 40, 43, 47]], ['Slap bass', [36, 41, 45]], ['Muted guitar', [50, 55, 60, 64]]]) {
    const rec = await recordEngine(patchOf(name), keys, { dur: 1.1, gap: 1.6 });
    const said = await guess(rec.x, N.find(rec.x, R).filter(n => !n.why));
    const top = ranked(said);
    assert.ok(top.p < J.SURE, `${name} triggered automatic selection: ${top.name} ${(top.p * 100).toFixed(1)}%`);
  }
  const single = await p.ask('guess', { samples: x, rate: R, notes: [notes[0], notes[0], notes[0]], names: ['Nylon guitar'] });
  assert.equal(single[0].p, 0);
  assert.deepEqual((await p.ask('guess', { samples: x, rate: R, notes, names: ['Harp', 'Oboe'] })).map(q => q.name), ['Harp', 'Oboe']);
}
ok('the guess knows the models, by measured distance, with a separate confidence threshold');

// 2. the search
const recordings = notes.map(n => J.cut(x, n)), s1 = Search(1, port), heard = [];
const got = await s1.fit(nylon, notes, kept, recordings, { evals: 900, better: b => heard.push(b.away.fit) });
const dim = J.dims(nylon.op).map(d => d.param), found = Object.fromEntries(dim.map((d, i) => [d.replace('op.', ''), got.best.values[i]]));
console.log('   found', Object.entries(truth).map(([k, v]) => `${k} ${v}: ${found[k].toFixed(0)}`).join(', '), ' held back', got.start.away.held.toFixed(2), 'to', got.best.away.held.toFixed(2), 'dB');
assert.ok(got.best.away.held < got.start.away.held * 0.45, 'the note held back is far closer');
assert.ok(got.best.away.fit < 1.6, 'and the others are nearly the recording: ' + got.best.away.fit);
assert.ok(Math.abs(found.damp - truth.damp) < 8 && Math.abs(found.snap - truth.snap) < 20 && Math.abs(found.pos - truth.pos) < 30);
assert.ok(heard.length > 1 && heard.at(-1) <= heard[0]);
const stop = new AbortController(), part = await s1.fit(nylon, notes, kept, recordings, { evals: 5000, stop: stop.signal, progress: () => stop.abort() });
assert.ok(part.best.away.fit < part.start.away.fit && part.evals < 100, 'Stop keeps the best so far');
// Extreme pitches: high note (>Nyquist/4) and short low A0 note both measure cleanly.
{
  const p = port(), hiNote = new Float32Array(Math.round(0.6 * R)), loNote = new Float32Array(Math.round(0.55 * R));
  for (let i = 0; i < hiNote.length; ++i) hiNote[i] = 0.2 * Math.sin(2 * Math.PI * 6271.9 * i / R);
  for (let i = 0; i < loNote.length; ++i) loNote[i] = 0.2 * Math.sin(2 * Math.PI * 27.5 * i / R);
  const piano = named('Grand piano'), ns = [{ key: 115, level: -20, sustained: false, start: 0, end: 0.6 }, { key: 21, level: -20, sustained: false, start: 0, end: 0.55 }];
  assert.deepEqual((await p.ask('open', { job: J.job(piano, ns, []), recordings: [hiNote, loNote] })).usable, [true, true]);
}
// Held-out guard: when the library preset is better on the held-out note, it wins over an overfitted search result.
{
  const clean = await record(nylon, KEYS, {}), cn = N.find(clean.x, R), ck = N.held(cn);
  const crecs = cn.map((n, i) => {
    const seg = J.cut(clean.x, n);
    if (ck.includes(i)) return seg;
    let z = 13 + i;
    return seg.map(v => { z = Math.imul(z, 1664525) + 1013904223 | 0; return v * 0.5 + (z / 2 ** 31) * 0.04; });
  });
  const guarded = await s1.fit(nylon, cn, ck, crecs, { evals: 120, stale: 1 });
  assert.ok(guarded.best.away.held <= guarded.start.away.held, 'never worse than library start on held-out note');
  assert.equal(guarded.best.values, null, 'library preset wins when better on held-out note');
}
// Hidden tab hold wakes immediately when aborted.
{
  const ac = new AbortController();
  const p = s1.fit(nylon, notes, kept, recordings, { evals: 500, stop: ac.signal, hold: () => new Promise(() => {}) });
  setTimeout(() => ac.abort(), 50);
  const res = await p;
  assert.ok(res && res.evals === 0, 'aborting while hidden wakes promptly');
}
ok('the search finds a known guitar again, guards held-out notes, and stops when told');

// 2b. Shipped-engine parity (<= 0.5 dB) and truly unseen-note recovery (<= 1.5 dB per active third-octave band, <= 5 cents)
// for all five newly qualified models, plus lazy drum module loading and wrong-instrument refusal
{
  let drumLoads = 0;
  const gp = port({ onDrums: () => { ++drumLoads; } }), names = catalog.map(m => m.name);
  globalThis.window = globalThis;
  require('../ui/model.js');
  /** @typedef {{pos:number, posY?:number, posZ?:number, damp?:number, cons?:number, breath?:number, fine?:number, env?:Record<string,number>, tone?:Record<string,number>}} Setting */
  /** @param {ReturnType<typeof named>} model @param {Setting} set */
  const patchWith = (model, set) => {
    const base = structuredClone(model.patch), { env, tone, ...rest } = set;
    Object.assign(base.ops[0], rest);
    if (env) base.ops[0].env = { ...base.ops[0].env, ...env };
    if (tone) Object.assign(base, tone);
    return globalThis.S88.patch(base);
  };
  /** @param {ReturnType<typeof named>} model @param {number[]} keys @param {Setting} set */
  const synth = async (model, keys, set, { vels = null, dur = 1.1, gap = 1.6 } = {}) =>
    (await recordEngine(patchWith(model, set), keys, { vels, dur, gap })).x;

  // Verify non-drum jobs never load s88fit-drums.wasm, and Melodic tom loads it on demand.
  const cor = named('Cornett');
  const bright = await synth(cor, [60, 64, 67, 72], { pos: 105, posY: 69, posZ: 18, damp: 46, cons: 62, env: { a: 28 } });
  const guesses = await gp.ask('guess', { samples: bright, rate: R, notes: N.find(bright, R).filter(n => !n.why), names });
  const choices = J.choices(guesses, catalog);
  assert.deepEqual(choices.slice(0, 2).map(q => q.model.name).sort(), ['Cornett', 'Trumpet']);
  assert.ok(choices[0].p < J.SURE, 'ask which brass instrument instead of starting a fit');

  // Exactly 45 dB down counts, on either side, even when the peaks differ.
  assert.equal(maxBandDiff([-3, -49], [-5, -65]).maxDb, 2);
  assert.equal(maxBandDiff([-3, -48], [-5, -65]).maxDb, 17);
  assert.equal(maxBandDiff([-5, -65], [-3, -48]).maxDb, 17);
  await gp.ask('open', { job: J.job(cor, [{ key: 64, level: -10, start: 0, end: 1.1 }], []), recordings: [new Float32Array(R)] });
  assert.equal(drumLoads, 0, 'non-drum job must not load s88fit-drums.wasm');
  let mainLoads = 0;
  const drumsOnly = port({ onFit: () => { ++mainLoads; } });
  await drumsOnly.ask('open', { job: J.job(named('Melodic tom'), [{ key: 50, level: -10, start: 0, end: 1 }]), recordings: [new Float32Array(R)] });
  assert.equal(mainLoads, 0, 'drum job must not load s88fit.wasm');
  drumsOnly.close();

  // Strict shipped-engine parity (<= 0.5 dB) and unseen-note recovery (<= 1.5 dB per band, <= 5 cents) on all 5 new models.
  // The two unseen keys never enter the recording, guess, or search.
  /** @type {[string, number[], number[], Setting, number][]} */
  const NEW_CASES = [
    ['Cornett', [60, 64, 67, 72], [62, 69], { pos: 68, posY: 58, posZ: 62, damp: 64, cons: 28, env: { a: 60 } }, 1.1],
    ['Shehnai', [60, 65, 70, 74], [62, 68], { pos: 114, posY: 58, damp: 32, posZ: 24, cons: 60, breath: 14 }, 1.1],
    ['Blown bottle', [60, 65, 70, 75], [63, 72], { pos: 82, posY: 56, damp: 38, cons: 24, breath: 62 }, 1.1],
    ['Whistle', [72, 76, 80, 84], [74, 82], { pos: 114, posY: 72, damp: 66, cons: 52, breath: 12 }, 1.1],
    ['Melodic tom', [45, 50, 55, 60], [48, 53], { pos: 102, posZ: 34, fine: -35, env: { a: 0, d: 1800, s: 0, r: 900 } }, 1.2],
  ];
  for (const [name, trainKeys, unseenKeys, set, dur] of NEW_CASES) {
    const model = named(name), drum = name === 'Melodic tom', truthPatch = patchWith(model, set);
    const rx = await synth(model, trainKeys, set, { dur, gap: dur + 0.5 });
    const rn = N.find(rx, R).filter(n => !n.why), rk = N.held(rn), rr = rn.map(n => J.cut(rx, n));
    assert.equal(rn.length, 4, `${name}: expected 4 usable notes`);
    assert.equal((await gp.ask('guess', { samples: rx, rate: R, notes: rn, names }))[0].name, name, `${name} guessed first`);
    const gotNew = await s1.fit(model, rn, rk, rr, { evals: 3000 });
    const fittedPatch = globalThis.S88.patch(J.preset(model, gotNew.best.values));
    // Parity check with tilt=76 and peak=53 plus recovery check on completely unseen notes in fresh shipped engine instances.
    const parityTone = { filter: 11, cut: 68, res: 0, fshape: 76, fenv: 0, keytrack: 0, filter2: 10, cut2: 84, res2: 14, fshape2: 53, fenv2: 0 };
    const parityPatch = patchWith(model, { ...set, tone: parityTone });
    for (const k of unseenKeys) {
      const yEngP = (await renderEngineNote(parityPatch, k, { vel: 96, dur: dur + 0.01, tail: 0 })).subarray(64, 64 + Math.round(dur * R));
      const pJob = J.job({ ...model, op: truthPatch.ops[0], patch: truthPatch }, [{ key: k, level: -10, start: 0, end: dur }], []);
      pJob.notes[0].gesture.vel = 96;
      const pVals = Float64Array.from(pJob.dims, d => d.param === 'tone.tilt' ? 76 : d.param === 'tone.peak' ? 53 : d.x0);
      await gp.ask('open', { job: pJob, recordings: [new Float32Array(R)] });
      const yFitP = (await gp.ask('hear', { values: pVals, note: 0 })).audio;
      const par = maxBandDiff(measureBands(yEngP, k, drum).band, measureBands(yFitP, k, drum).band, false);
      assert.ok(par.maxDb <= 0.5, `${name} k=${k} parity ${par.maxDb.toFixed(3)} dB (b${par.band}) > 0.5 dB`);

      const yTruth = await renderEngineNote(truthPatch, k, { vel: 96, dur, tail: 0.32 });
      const yFit = await renderEngineNote(fittedPatch, k, { vel: 96, dur, tail: 0.32 });
      const mt = measureBands(yTruth, k, drum), mf = measureBands(yFit, k, drum);
      const rec = maxBandDiff(mt.band, mf.band), dc = Math.abs(mf.cents - mt.cents);
      assert.ok(rec.maxDb <= 1.5, `${name} k=${k} unseen band diff ${rec.maxDb.toFixed(2)} dB (b${rec.band}) > 1.5 dB`);
      assert.ok(dc <= 5.0, `${name} k=${k} unseen pitch diff ${dc.toFixed(2)} c > 5 c`);
    }
  }
  assert.equal(drumLoads, 1, 'Melodic tom lazy-loaded s88fit-drums.wasm exactly once');

  // Wrong instrument: Marimba forced into Cornett, and Cornett forced into Melodic tom stay far (>= 9 dB)
  const tom = named('Melodic tom');
  const cx = await synth(cor, [60, 64, 67, 72], { pos: 64, posY: 56, posZ: 50, damp: 20, cons: 18 }, { dur: 1.2, gap: 1.7 });
  const cn = N.find(cx, R).filter(n => !n.why), ck = N.held(cn), cr = cn.map(n => J.cut(cx, n));
  const mx = await synth(named('Marimba'), [48, 55, 62], {});
  const mn = N.find(mx, R).filter(n => !n.why), mk = N.held(mn);
  const mGuess = await gp.ask('guess', { samples: mx, rate: R, notes: mn, names });
  assert.ok((mGuess.find(q => q.name === 'Cornett')?.p || 0) < 0.05, 'Marimba is not guessed as Cornett');
  const badCor = await s1.fit(cor, mn, mk, mn.map(n => J.cut(mx, n)), { evals: 350 });
  assert.ok((badCor.best.away.held ?? badCor.best.away.fit) >= 9, 'Marimba forced into Cornett stays far');

  const cGuess = await gp.ask('guess', { samples: cx, rate: R, notes: cn, names });
  assert.ok((cGuess.find(q => q.name === 'Melodic tom')?.p || 0) < 0.05, 'Cornett is not guessed as Melodic tom');
  const badTom = await s1.fit(tom, cn, ck, cr, { evals: 350 });
  assert.ok((badTom.best.away.held ?? badTom.best.away.fit) >= 9, 'Cornett forced into Melodic tom stays far');
  gp.close();
}
ok('all 5 new models pass shipped-engine parity (<= 0.5 dB) and unseen-note recovery (<= 1.5 dB, <= 5 c), lazy drum module works, and wrong instruments stay far');

// 3. the browser's and the native fitter
if (!process.env.FIT_NO_BUILD) buildNative();
const tmp = mkdtempSync(join(tmpdir(), 's88model-'));
try {
  /** @type {[string, number[], object][]} */
  const parityCases = [
    ['Nylon guitar', KEYS, truth], ['Oboe', [62, 67, 72], { pos: 96, damp: 44 }], ['Marimba', [48, 55, 60], { pos: 90, damp: 60 }],
    ['Cello', [48, 55, 62], { posY: 60 }], ['Grand piano', [48, 60, 67], { pos: 92 }], ['Trumpet', [60, 65, 70], { damp: 74 }],
    ['Cornett', [60, 64, 67], { pos: 70, posZ: 40, damp: 30 }], ['Melodic tom', [45, 50, 55], { pos: 96, posZ: 25, fine: -15 }]
  ];
  for (const [name, keys, set] of parityCases) {
    const model = named(name), rec = await record(model, keys, set), list = rec.at.map((start, i) => ({ key: keys[i], level: -20, sustained: false, start, end: start + 2 }));
    const mine = list.map(n => J.cut(rec.x, n)), web = await s1.fit(model, list, [], mine, { evals: 100, stale: 1 });
    const job = J.job(model, list, [], { evals: 100, stale: 1 });
    mine.forEach((a, i) => writeFileSync(join(tmp, i + '.wav'), writeWav(R, a)));
    job.notes.forEach((n, i) => { n.ref = { file: join(tmp, i + '.wav'), start: 0, end: 9 }; });
    const there = native('fit', job, [], tmp);
    assert.equal(there.evals, web.evals, name);
    const best = web.best.values ?? job.dims.map(d => d.x0); // (nothing better: where it began)
    const off = Math.max(...there.vals.map((v, i) => Math.abs(v.value - best[i]) / Math.max(1, Math.abs(v.value))));
    assert.ok(off <= 1e-5, `${name}: the two differ by ${off}`); // (the native tool prints six figures)
  }
  // Native CLI cache consistency (drum flag + glide) and score-wav symmetry on Melodic tom
  {
    const tom = named('Melodic tom'), y = await renderEngineNote(tom.patch, 50, { vel: 96, dur: 1.2, tail: 0.1 });
    const wav = join(tmp, 'tom50.wav');
    writeFileSync(wav, writeWav(R, y));
    const cJob = { ...J.job(tom, [{ key: 50, level: -10, start: 0, end: 1.2 }], []), cache: join(tmp, 'cache') };
    cJob.notes[0].ref = { file: wav, start: 0, end: 1.2 };
    cJob.notes[0].modelFile = wav;
    const cold = native('eval-features', cJob, [], tmp);
    const warm = native('eval-features', cJob, [], tmp);
    assert.ok(Math.abs(cold.score.fit - warm.score.fit) < 1e-9, `drum cache mismatch: cold=${cold.score.fit} warm=${warm.score.fit}`);
    assert.ok(Math.abs(cold.score.notes[0].C - warm.score.notes[0].C) < 1e-9, 'drum cache preserves pitch/glide');
    const nonDrum = { ...cJob, drum: 0 };
    const nd = native('eval-features', nonDrum, [], tmp);
    const warm2 = native('eval-features', cJob, [], tmp);
    assert.ok(Math.abs(cold.score.fit - warm2.score.fit) < 1e-9, 'drum and non-drum cache keys do not collide');
    assert.notEqual(cold.features[0].ref.cents, nd.features[0].ref.cents, 'drum flag selects drum features');
    const sw = native('score-wav', cJob, [], tmp);
    assert.ok(sw.fit < 1e-9, `score-wav on identical tom WAVs should be 0, got ${sw.fit}`);
    // A 220 ms body window is 42240 samples at 192 kHz, larger than a 32768-point FFT.
    const high = native('features', { ...cJob, sr: 192000, notes: [{ ...cJob.notes[0], ref: undefined }] }, [], tmp);
    assert.ok(high[0].model.ok && Math.abs(high[0].model.cents) < 50);
  }
} finally { rmSync(tmp, { recursive: true }); }
ok('the browser and the native fitter agree to the six figures printed, and native drum cache + score-wav are exact');

// 4. the preset, played by the engine as it ships
globalThis.window = globalThis;
require('../ui/model.js');
for (const [name, key, values] of [['Nylon guitar', 55, got.best.values], ['Oboe', 67], ['Marimba', 55], ['Violin', 69], ['Trumpet', 65], ['Grand piano', 60], ['Cornett', 64], ['Melodic tom', 50]]) {
  const model = named(name), dims = J.dims(model.op), v = values ?? dims.map(d => d.param === 'tone.tilt' ? 84 : d.param === 'tone.peak' ? 44 : d.x0);
  const patch = globalThis.S88.patch(J.preset(model, v, { name: 'Mine', from: 'A recording of 5 notes' }));
  assert.equal(patch.from, 'A recording of 5 notes');
  const { data } = await render({ patch, key, vel: 96, dur: 2.2, tail: 0, sr: R }), note = [{ key, level: -20, sustained: false, start: 0, end: 2.2 }], p = port();
  const job = J.job(model, note, []);
  await p.ask('open', { job, recordings: [data] });
  const parts = await p.ask('score', { pairs: [0, 0], values: Float64Array.from(v), cheap: false }), d = J.distance(parts, job.weights);
  console.log(`   ${name}: the engine and the fitter differ by ${d.toFixed(2)} dB`);
  assert.ok(d < (name === 'Violin' ? 2.2 : 1.5), name + ' ' + d); // (a bow's hand drifts from its own dice: no two strokes are the same)
}
ok('the preset is an ordinary one: the shipped engine plays what the fitter played');

// 5. audio layer: sample-rate resampling, long-file cap, and mic teardown on close during addModule
{
  let resampled = 0, stoppedTracks = 0, released = 0, resumeCalls = 0, resolveMod;
  const saved = { OAC: globalThis.OfflineAudioContext, AC: globalThis.AudioContext, nav: globalThis.navigator, S88Rooms: globalThis.S88Rooms, S88App: globalThis.S88App, S88Web: globalThis.S88Web };
  try {
    globalThis.S88FitJob = J;
    globalThis.S88Rooms = {};
    globalThis.S88App = { modelFrom: { notes: [], usable: () => [] } };
    globalThis.S88Web = { compare: () => ({ reference: { gain: { value: 0 } }, release: () => ++released }) };
    globalThis.OfflineAudioContext = class {
      constructor(/** @type {number} */ _ch, /** @type {number} */ len, /** @type {number} */ sr) { this.len = len; this.sr = sr; }
      async decodeAudioData() { return { sampleRate: 44100, length: 44100 * 200, numberOfChannels: 1, getChannelData: () => new Float32Array(44100 * 200) }; }
      createBuffer(/** @type {number} */ _ch, /** @type {number} */ len, /** @type {number} */ sr) { return { len, sr, copyToChannel() {} }; }
      createBufferSource() { return { connect() {}, start() {} }; }
      async startRendering() { ++resampled; return { getChannelData: () => new Float32Array(this.len) }; }
    };
    globalThis.AudioContext = class {
      constructor() { this.sampleRate = 44100; this.audioWorklet = { addModule: () => new Promise(ok => { resolveMod = ok; }) }; }
      resume() { ++resumeCalls; }
      close() {}
    };
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => ++stoppedTracks }] }) } } });
    require('../ui/room-model-audio.js');
    const audio = globalThis.S88Rooms.modelAudio(() => {});
    const x = await audio.read({ arrayBuffer: async () => new ArrayBuffer(8) });
    assert.equal(resampled, 1, 'non-48kHz decoded audio is resampled to 48kHz');
    assert.ok(x.length <= 180 * R + 2, 'long decoded file is capped near 3 minutes before resampling');
    const rec = audio.record(() => {});
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(resumeCalls, 1, 'AudioContext resumed on record');
    audio.close();
    resolveMod();
    await rec;
    assert.equal(stoppedTracks, 1, 'closing during addModule stops mic tracks');
  } finally {
    globalThis.OfflineAudioContext = saved.OAC;
    globalThis.AudioContext = saved.AC;
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: saved.nav });
    globalThis.S88Rooms = saved.S88Rooms;
    globalThis.S88App = saved.S88App;
    globalThis.S88Web = saved.S88Web;
  }
  ok('audio read resamples and caps long files; mic stops cleanly on teardown');
}
s1.close();
