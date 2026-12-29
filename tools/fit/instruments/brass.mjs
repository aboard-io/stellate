// The BRASS kind's description for THE FIT (docs/FIT.md), one instrument at a time: tools/fit/instruments/trumpet.mjs
// and the others call this with the model, its recordings and its rails. What is fitted is Brass.cpp's FitTables.h
// BRASS rows (each a line over the instrument's keys, or a constant); how a recorded note is played is the gesture:
// the breath (BREATH) a dynamic, the tongue, the breath's attack from the recording's own (times one fitted factor).
import { readFileSync } from 'node:fs';
import { referenceRoot } from '../../reference-root.mjs';
import { join } from 'node:path';
import { root } from '../fit.mjs';
import { resonator } from '../../instruments/resonator.mjs';
import presetLibrary from '../../../ui/library.js';
const { named } = presetLibrary;

// (The recordings' two forms, docs/FIT.md 5.1: dynamics/ the original take, notes/ the same cut, normalised, trimmed
// and denoised. The fitter now finds a levelled folder by rule (fit.mjs levelledSources) and masks it: no description
// says so. MASKS is kept for a description that must say it of its own recordings, as a room.)
export const MASKS = { notes: { A: 0, T: 0, N: 0, L: 0, R: 0 } };

const NAMES = ['trumpet', 'flugelhorn', 'trombone', 'horn', 'tuba'];
const RANGE = [[52, 84], [52, 82], [40, 77], [35, 77], [26, 65]]; // (Brass.cpp HORNS lo, hi)
const MID = [65, 65, 53, 60, 41]; // (a note in the middle of each: the brass test's trumpet note, the others likewise)
const BPOT = [0.7, 0.4, 0.8, 0.5, 0.25]; // (Brass.cpp HORNS bpot: the shipped steepening is bpot times 1.5)

/** The operator's fields of a preset, as the fitter's renderer takes them. */
export function presetOp(name) {
  const p = named(JSON.parse(readFileSync(join(root, 'ui/presets/patches.json'), 'utf8')), name);
  if (!p) throw new Error('no preset ' + name);
  const o = resonator(p.patch).ops[0];
  return { pos: o.pos, posY: o.posY, posZ: o.posZ, damp: o.damp, snap: o.snap, cons: o.cons, breath: o.breath, a: o.env.a, d: o.env.d, s: o.env.s, r: o.env.r };
}

/**
 * model: 0..4; preset: its MODEL preset; match: the recordings' file names; rails: per param overrides
 * (pm: the mouth pressure's scale, its kPa in the comment; steep: Pyle's B). What a person once wrote here by hand is
 * found by the fitter now (docs/FIT.md 6): the held-out notes, the loss's weights, the notes the model must still play,
 * the recordings that were levelled, and the values the recordings cannot see (the trumpet's tongue).
 */
export function brass({ model, preset, match, rails = {}, maxNotes = 44 }) {
  const op = presetOp(preset);
  return {
    name: NAMES[model], kind: 'brass', table: 'BRASS', modelNames: NAMES, models: [model],
    range: { [model]: RANGE[model] }, op: { [model]: op },
    ref: join(referenceRoot, 'winds-iowa'),
    tuneRange: { [model]: [RANGE[model][0], RANGE[model][1] + 7] }, // (BrassTune.h's tables run seven over the top: retuned there too)
    recordings: [{ match, model }],
    params: [
      // the player and the lips: searched
      { name: 'PM', line: true, rail: rails.pm ?? [0.6, 1.5], src: 'Fletcher and Tarnopolsky 1999; Bouhuys 1964' },        // the mouth pressure fully blown (4 to 13 kPa for the trumpet's high notes, to 25 kPa for a professional; 0.3 to 21 kPa over the winds)
      // the steepening against the shipped (bpot times 1.5), its rail Pyle's B, 0 to 1 (trumpets 0.5 to 0.8, trombones 0.6 to
      // 0.82, euphoniums 0.37 to 0.47: Pyle 2010, Campbell, Chick and Myers 2014) over the shipped
      { name: 'STEEP', line: true, rail: (rails.steep ?? [0.2, 1.0]).map(b => +(b / (1.5 * BPOT[model])).toFixed(3)), src: 'Pyle 2010; Campbell, Chick and Myers 2014' },
      { name: 'LENV', rail: [0, 1], src: 'the bounds of the quantity: none to all of the added tubing' },
      { name: 'POP', rail: [0.7, 1.4] },                                 // the mouthpiece's popping frequency, within 30 % of the table's
      { name: 'LIPQ', rail: [0.5, 2] },                                  // the lips' Q
      { name: 'WIDTH', rail: [0.5, 2], src: 'Boutin, Smith and Wolfe 2020: effective lip width 13 mm, 0.56 of the cup' },   // the slit's width (the flow's scale)
      { name: 'AREAP', rail: [1, 2], src: 'Bromage, Campbell and Gilbert 2010: open area against height a power' },
      // the lips held shut against a share of the mouth's push, more blown harder, so they close for part of each cycle
      // (Bromage, Campbell and Gilbert 2010 filmed them closing for much of the cycle loud, not at all soft); a line:
      // the low slots' lips are bigger and close more
      { name: 'CLOSE', line: true, rail: [0, 0.9], src: 'Bromage, Campbell and Gilbert 2010 (closure loud, none soft); 0.9: past it the lips choke (set)' },
      // the player lipping the note back as it goes sharp (Boutin, Smith and Wolfe 2020: lipped over about 10 % either side)
      { name: 'LIPHOLD', rail: [0, 3], src: 'Boutin, Smith and Wolfe 2020 (the reach); the gain set by judgement' },
      { name: 'HOLD', rail: [0.2, 3] },                                  // the tongue's hold at a struck note
      { name: 'ACCENT', rail: [0, 3] },                                  // the tongue's accent of breath
      // the radiation by key: its corner a line over the keys (Beauchamp 2010: about 200 / d Hz, d the bell's diameter)
      { name: 'HP', line: true, rail: rails.hp ?? [0.5, 2], log: true, src: 'Beauchamp 2010' },
      // the slope under the corner: 0 the bell's reflection's complement (12 dB an octave), 1 a piston's (6: Fletcher and Rossing), -1 18
      { name: 'RADS', rail: [-1, 1], src: 'Fletcher and Rossing 1998 (a piston, 6 dB an octave); Benade 1976' },
      // linear: solved first, each alone, then held
      { name: 'BEAM', rail: rails.beam ?? [1, 6.3], linear: { dyn: ['pp', 'mf'], weights: { H: 1, B: 1 } }, src: 'Patynen and Lokki 2010' },     // on-axis beaming (the trombone's front 16 to 18 dB over its side at 1.25 to 1.6 kHz)
      { name: 'AIR', rail: [0, 6], linear: { dyn: ['ff'], weights: { N: 1 } }, src: 'Chafe 1995 (noise in step with the flow)' },     // the turbulence in the flow, in step with it: the loud notes' noise
      { name: 'LEAK', rail: [0, 4], linear: { dyn: ['pp', 'mf'], weights: { N: 1 } } },     // the breath leaking past the lips, its own noise: the soft notes' (set by judgement: a level, no source)
    ],
    play: [
      { name: 'play.breath.ff', rail: [60, 127], x0: 127 },
      { name: 'play.breath.mf', rail: [30, 127], x0: 90 },
      { name: 'play.breath.pp', rail: [10, 110], x0: 50 },
      // the player's two gestures, each by dynamic: the tongue (its release) and the breath's rise (a factor on the
      // recording's own attack): soft attacks may be slow and loud ones fast
      ...['pp', 'mf', 'ff'].map(d => ({ name: 'play.tongue.' + d, rail: [0, 100], x0: op.cons })),
      ...['pp', 'mf', 'ff'].map(d => ({ name: 'play.attackx.' + d, rail: [0.2, 3], x0: 1 })),
    ],
    gesture: n => ({ breath: 'play.breath.' + n.dyn, tongue: 'play.tongue.' + n.dyn, attackx: 'play.attackx.' + n.dyn, attack: Math.max(3, n.attackMs ?? op.a), vel: 100 }),
    maxNotes,
    cpu: { nsPerSample: 130, slack: 1.15 },
    tests: [['node', 'tests/brass-model.test.mjs']],
  };
}
