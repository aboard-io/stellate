// Stellate 88 EffectKit — Layer 1 (MIT)
// Captures the Effect Labs architecture (docs/EFFECT-LABS.md, kits/effect-kit/faces.json),
// declarative effect/lab state -> native CommandKit parts, and DSP curve visualizers.
// Zero static node:* imports; works natively in both browsers and Node.
import { definePart } from '../command-kit/index.mjs';
import { FxMeasure, FxPictures } from '../../ui/lib/audio-visuals/index.mjs';

import { readJson, optionalAsset } from '../shared/assets.mjs';

const FACES_URL = new URL('./faces.json', import.meta.url);

export { FxMeasure, FxPictures };

export const EFFECT_LIMITS = Object.freeze({
  maxKnobs: 16,
  maxDelayLines: 8,
  maxDelaySec: 25.6,
  supportsDrawingTables: true,
});

// @handbook lab-signal
// Follow the processed signal from Input to Mix. A split sends frequency ranges to
// separate parts. The bands join before the output stage. Moving a bend after
// the sum changes which frequencies reach it together.
//
// Mix blends the processed signal with the dry branch. At zero, listen for the
// original note. At full Mix, a closed gate should give you silence. Compare
// the two endpoints before checking any intermediate setting.
// @endhandbook
/** Ordered signal stages. Skip stages the selected lab does not use. */
export const SOUND_PATH_STAGES = Object.freeze([
  'dry-fork', 'input', 'pre-tilt', 'pre-split-parts', 'split',
  'band-parts', 'sum', 'undo-tilt', 'post-sum-parts', 'even',
  'output', 'ceiling', 'mix', 'monitor-taps',
]);

/** Front-panel names in signal-control order, including Looplab. */
export const EFFECT_LABS = Object.freeze([
  { id: 'fuzzlab', name: 'Fuzzlab', front: ['Drive', 'Tone', 'Bite', 'Touch', 'Mix'], about: 'Saturation, tape/valve bends, Speaker/Wear/Punch/Glue.' },
  { id: 'filterlab', name: 'Filterlab', front: ['Cutoff', 'Resonance', 'Drive', 'Follow', 'Mix'], about: 'Dual linked filters in series or parallel with envelope follow.' },
  { id: 'limitlab', name: 'Limitlab', front: ['Threshold', 'Ratio', 'Attack', 'Release', 'Mix'], about: 'Dynamics, compressor, and true-peak look-ahead limiter.' },
  { id: 'freqlab', name: 'Freqlab', front: ['Shift', 'Amount', 'Width', 'Range', 'Mix'], about: 'Dynamic multi-band EQ with per-band sidechain detection.' },
  { id: 'delaylab', name: 'Delaylab', front: ['Time', 'Feedback', 'Tone', 'Duck', 'Mix'], about: 'Layer clean, reversed and granular taps on one delay line.' },
  { id: 'verblab', name: 'Verblab', front: ['Decay', 'Size', 'Pre-delay', 'Tone', 'Mix'], about: 'Shared reverb tail, geometry, pre-delay, and high/low decay.' },
  { id: 'modlab', name: 'Modlab', front: ['Rate', 'Depth', 'Width', 'Phase', 'Mix'], about: 'Chorus, flanger, phaser, and frequency shifting.' },
  { id: 'pitchlab', name: 'Pitchlab', front: ['Pitch', 'Strength', 'Speed', 'Formant', 'Mix'], about: 'Pitch shifting, formant control, and note-level tuning.' },
  { id: 'beatlab', name: 'Beatlab', front: ['Grid', 'Length', 'Chance', 'Fade', 'Mix'], about: 'Beat repeat, seeded stutter, and 7-lane step sequencing.' },
  { id: 'looplab', name: 'Looplab', front: ['Length', 'Feedback', 'Decay', 'Level', 'Mix'], about: 'Multi-loop performance recorder and generation-loss lab.' },
]);

/** Load front-panel layouts. Returns an empty object if the optional catalogue is unavailable. */
export async function loadEffectLabFaces() {
  return optionalAsset(FACES_URL, readJson, {});
}

function numericInput(key, param) {
  const minimum = param.min ?? 0;
  const maximum = param.max ?? 100;
  const step = param.step ?? 1;
  if (![minimum, maximum, step].every(Number.isFinite) || maximum < minimum || step <= 0) {
    throw new RangeError(`Invalid range or step for ${key}`);
  }
  const type = [minimum, maximum, step].every(Number.isInteger) ? 'integer' : 'number';
  return { type, minimum, maximum };
}

function checkValue(key, input, value) {
  if (input.enum) {
    if (!input.enum.includes(value)) throw new RangeError(`Unknown choice for ${key}: ${value}`);
  } else if (!Number.isFinite(value) || value < input.minimum || value > input.maximum ||
             (input.type === 'integer' && !Number.isInteger(value))) {
    throw new RangeError(`Default for ${key} must be a ${input.type} in ${input.minimum}..${input.maximum}`);
  }
}

/** Declare a processor. Invalid defaults and ambiguous control names fail before the first edit. */
export function defineEffectLab(spec) {
  if (!spec || typeof spec.id !== 'string' || !spec.id.trim()) {
    throw new TypeError('defineEffectLab requires a non-empty string id');
  }
  const id = spec.id.trim();
  const { title = id, params = {}, choices = {}, acts = {} } = spec;
  const controls = [];
  const defaults = new Map();
  for (const [key, param] of Object.entries(params)) {
    const input = numericInput(key, param);
    defaults.set(key, param.def ?? input.minimum);
    controls.push({ key, command: `set_${key}`, input, label: param.label || key, doc: param.tip || `Set ${param.label || key}` });
  }
  for (const [key, choice] of Object.entries(choices)) {
    if (defaults.has(key)) throw new TypeError(`Duplicate control: ${key}`);
    if (!Array.isArray(choice.values) || !choice.values.length) {
      throw new RangeError(`Provide at least one choice for ${key}`);
    }
    defaults.set(key, choice.def ?? choice.values[0]);
    const input = { enum: [...choice.values] };
    controls.push({ key, command: `choose_${key}`, input, label: choice.label || key, doc: choice.tip || `Choose ${choice.label || key}` });
  }
  const initialState = { ...Object.fromEntries(defaults), ...spec.initial };
  for (const { key, command, input } of controls) {
    if (Object.hasOwn(acts, command)) throw new TypeError(`Duplicate command: ${command}`);
    checkValue(key, input, initialState[key]);
  }
  if (Object.hasOwn(acts, 'reset')) throw new TypeError('Duplicate command: reset');

  function toCommandPart() {
    // The same descriptor drives input validation and reset's inverse commands.
    const commands = { ...acts };
    for (const { key, command, input, label, doc } of controls) {
      commands[command] = {
        doc,
        label,
        input: { type: 'object', properties: { value: input }, required: ['value'] },
        can: (c, a) => c.state[key] !== a.value || `${label} is already ${a.value}`,
        does: (c, a) => ({
          set: { [key]: a.value },
          back: [[command, { value: c.state[key] }]],
        }),
      };
    }
    commands.reset = {
      doc: `Reset ${title} controls to their defaults`,
      input: { type: 'object', properties: {} },
      can: c => controls.some(({ key }) => c.state[key] !== initialState[key]) || 'Already at defaults',
      does: c => {
        const changed = controls.filter(({ key }) => c.state[key] !== initialState[key]);
        return {
          set: Object.fromEntries(changed.map(({ key }) => [key, initialState[key]])),
          back: changed.map(({ key, command }) => [command, { value: c.state[key] }]),
        };
      },
    };
    return definePart({ name: id, state: { ...initialState }, commands });
  }
  return { id, title, params, choices, initialState, toCommandPart };
}
