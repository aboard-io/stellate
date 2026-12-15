// The BRASS kind's description for THE FIT (docs/FIT.md), one instrument at a time: tools/fit/instruments/trumpet.mjs
// and the others call this with the model, its recordings and its rails. What is fitted is Brass.cpp's FitTables.h
// BRASS rows (each a line over the instrument's keys, or a constant); how a recorded note is played is the gesture:
// the breath (BREATH) a dynamic, the tongue, the breath's attack from the recording's own (times one fitted factor).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from '../fit.mjs';

// The recordings' two forms (the source's README, and checked here: docs/FIT.md 5.1). dynamics/ is the original take,
// its gain fixed through the session. notes/ is the same take cut, normalised, trimmed to the tone and denoised: its
// steady harmonics and bands match dynamics/ (within 0.1 dB below 150 Hz, the noise between harmonics within 2 dB, on
// the notes compared), but its level and its attack (the breath before the tone trimmed off) do not. So from notes/
// only the steady spectrum is measured.
export const MASKS = { notes: { A: 0, T: 0, N: 0, L: 0 } };

const NAMES = ['trumpet', 'flugelhorn', 'trombone', 'horn', 'tuba'];
const RANGE = [[52, 84], [52, 82], [40, 77], [35, 77], [26, 65]]; // (Brass.cpp HORNS lo, hi)
const MID = [65, 65, 53, 60, 41]; // (a note in the middle of each: the brass test's trumpet note, the others likewise)
const BPOT = [0.7, 0.4, 0.8, 0.5, 0.25]; // (Brass.cpp HORNS bpot: the shipped steepening is bpot times 1.5)

/** The operator's fields of a preset, as the fitter's renderer takes them. */
export function presetOp(name) {
  const p = JSON.parse(readFileSync(join(root, 'ui/presets/patches.json'), 'utf8')).find(x => x.name === name);
  if (!p) throw new Error('no preset ' + name);
  const o = p.patch.ops[0];
  return { pos: o.pos, posY: o.posY, posZ: o.posZ, damp: o.damp, snap: o.snap, cons: o.cons, breath: o.breath, a: o.env.a, d: o.env.d, s: o.env.s, r: o.env.r };
}

/**
 * model: 0..4; preset: its MODEL preset; match: the recordings' file names; rails: per param overrides
 * (pm: the mouth pressure's scale, its kPa in the comment; steep: Pyle's B).
 */
// fixed: values left as shipped, not fitted (the trumpet's tongue: its recordings are barely tongued, the fit set
// TONGUE near 0, and then the tongue's hold and accent are free to drift, and drifted until a tongued attack was no
// faster than a breathed one)
export function brass({ model, preset, match, rails = {}, maxNotes = 44, fixed = [] }) {
  const op = presetOp(preset);
  return {
    name: NAMES[model], kind: 'brass', table: 'BRASS', modelNames: NAMES, models: [model],
    range: { [model]: RANGE[model] }, op: { [model]: op },
    ref: '/Users/ford/dev/stellate-ref/winds-iowa',
    tuneRange: { [model]: [RANGE[model][0], RANGE[model][1] + 7] }, // (BrassTune.h's tables run seven over the top: retuned there too)
    recordings: [{ match, model }], masks: MASKS,
    params: [
      // the player and the lips: searched
      { name: 'PM', line: true, rail: rails.pm ?? [0.6, 1.5] },        // the mouth pressure fully blown (Fletcher and Tarnopolsky 1999: 4 to 13 kPa for the trumpet's high notes, to 25 kPa for a professional; Bouhuys 1964: 0.3 to 21 kPa over the winds)
      // the steepening against the shipped (bpot times 1.5), its rail Pyle's B, 0 to 1 (trumpets 0.5 to 0.8, trombones 0.6 to
      // 0.82, euphoniums 0.37 to 0.47: Pyle 2010, Campbell, Chick and Myers 2014) over the shipped. The shipped trombone's
      // 1.2 is over 1: outside its own rail, which only the fit is held to
      { name: 'STEEP', line: true, rail: (rails.steep ?? [0.2, 1.0]).map(b => +(b / (1.5 * BPOT[model])).toFixed(3)) },
      { name: 'LENV', rail: [0, 1] },                                    // the valves' or slide's tubing in the steepening's length (0 none, 1 all of it: it is cylinder)
      { name: 'POP', rail: [0.7, 1.4] },                                 // the mouthpiece's popping frequency, within 30 % of the table's
      { name: 'LIPQ', rail: [0.5, 2] },                                  // the lips' Q
      { name: 'WIDTH', rail: [0.5, 2] },                                 // the slit's width (the flow's scale)
      { name: 'AREAP', rail: [1, 2] },                                   // the lips' open area against their opening, a power: 1 a rigid slit; the lips open wider as they open higher (Bromage, Campbell and Gilbert 2010: the area is not proportional to the height)
      { name: 'HOLD', rail: [0.2, 3] },                                  // the tongue's hold at a struck note
      { name: 'ACCENT', rail: [0, 3] },                                  // the tongue's accent of breath
      // linear: solved first, each alone, then held
      { name: 'HP', rail: rails.hp ?? [0.5, 2], log: true, linear: { dyn: ['pp', 'mf'], weights: { H: 1, B: 1 } } }, // the radiation's corner (Beauchamp 2010: about 200 / d Hz, d the bell's diameter)
      { name: 'BEAM', rail: rails.beam ?? [1, 6.3], linear: { dyn: ['pp', 'mf'], weights: { H: 1, B: 1 } } },     // on-axis beaming (Patynen and Lokki 2010: the trombone's front 16 to 18 dB over its side at 1.25 to 1.6 kHz)
      { name: 'AIR', rail: [0, 6], linear: { weights: { N: 1 } } },     // the air in the flow: the noise between the harmonics
    ].filter(p => !fixed.includes(p.name)),
    play: [
      { name: 'play.breath.ff', rail: [60, 127], x0: 127 },
      { name: 'play.breath.mf', rail: [30, 127], x0: 90 },
      { name: 'play.breath.pp', rail: [10, 110], x0: 50 },
      { name: 'play.tongue', rail: [0, 100], x0: op.cons },
      { name: 'play.attackx', rail: [0.2, 3], x0: 1 },
    ],
    gesture: n => ({ breath: 'play.breath.' + n.dyn, tongue: 'play.tongue', attack: Math.max(3, n.attackMs ?? op.a), vel: 100 }),
    // (no recording shows the threshold: a note in the middle must still speak at BREATH 20, as tests/brass-model.test.mjs
    // asks of the trumpet; -52 dB here is about -58 dB there), and the range's ends, past the recordings, must play
    // their own notes at the preset's breath (the tuning test plays to two over the top)
    musts: [
      { model, key: Math.round((RANGE[model][0] + RANGE[model][1]) / 2), breath: 20, minLevel: -52 },
      { model, key: RANGE[model][0], breath: op.pos, minLevel: -40 },
      { model, key: RANGE[model][1], breath: op.pos, minLevel: -40 },
      { model, key: RANGE[model][1] + 2, breath: op.pos, minLevel: -40 },
      // (and the low notes played soft, at the soft breath the fit finds: the first accepted trombone lost its 42 pp)
      // (with a slow breath, as the recorded soft notes start: 150 ms)
      { model, key: RANGE[model][0] + 2, breath: 'play.breath.pp', attack: 150, minLevel: -70 },
      { model, key: RANGE[model][0] + 5, breath: 'play.breath.pp', attack: 150, minLevel: -70 },
      // (and the lowest note blown full: a first tuba fit gave up its 26 ff, a breath and no tone)
      { model, key: RANGE[model][0], breath: 'play.breath.ff', attack: 60, minLevel: -40 },
      // (brighter blown harder, as tests/brass-model.test.mjs asks: BREATH 127 over BREATH 60, its centroid 1.2 times
      // at least. Beauchamp 2010: ff over pp by 10 to 30 dB above the cutoff)
      { model, key: MID[model], breath: 60, minLevel: -60 },
      { model, key: MID[model], breath: 127, minLevel: -40, brighterThan: 7, ratio: 1.2 },
    ],
    heldOut: n => n.key % 5 === 2,
    maxNotes,
    weights: { H: 1, T: 0.3, A: 1, N: 0.3, B: 0.5, C: 1, L: 0.2 },
    cpu: { nsPerSample: 130, slack: 1.15 },
    tests: [['node', 'tests/brass-model.test.mjs']],
  };
}
