// Stellate 88 EffectKit — Layer 1 (MIT)
// Captures the Effect Labs architecture (docs/EFFECT-LABS.md, kits/effect-kit/faces.json),
// declarative effect/lab state -> native CommandKit parts, and DSP curve visualizers.
// Zero static node:* imports; works natively in both browsers and Node.
import { definePart } from '../command-kit/index.mjs';
import { FxMeasure, FxPictures } from '../../ui/lib/audio-visuals/index.mjs';
import { readJson, optionalAsset } from '../shared/assets.mjs';
import { KitRangeError, KitTypeError } from '../shared/errors.mjs';
import { assertDenseArray, assertNonEmptyString, assertRecord, deepFreeze } from '../shared/validate.mjs';

/**
 * @typedef {import('../command-kit/index.js').Command} Command
 * @typedef {import('../command-kit/index.js').Json} Json
 * @typedef {import('./index.d.ts').EffectLabSummary} EffectLabSummary
 * @typedef {import('./index.d.ts').EffectLabParamSpec} EffectLabParamSpec
 * @typedef {import('./index.d.ts').EffectLabChoiceSpec} EffectLabChoiceSpec
 * @typedef {import('./index.d.ts').EffectLabFace} EffectLabFace
 * @typedef {import('./index.d.ts').EffectLabSpec} EffectLabSpec
 * @typedef {import('./index.d.ts').EffectLabDefinition} EffectLabDefinition
 */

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
/** Ordered signal stages (frozen). Skip stages the selected lab does not use. */
export const SOUND_PATH_STAGES = Object.freeze([
  'dry-fork', 'input', 'pre-tilt', 'pre-split-parts', 'split',
  'band-parts', 'sum', 'undo-tilt', 'post-sum-parts', 'even',
  'output', 'ceiling', 'mix', 'monitor-taps',
]);

/**
 * Front-panel names in signal-control order, including Looplab (deeply frozen).
 * @type {readonly EffectLabSummary[]}
 */
export const EFFECT_LABS = deepFreeze([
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

/**
 * Load front-panel layouts. Returns an empty object if the optional catalogue is unavailable.
 * @returns {Promise<Record<string, never> | readonly EffectLabFace[]>}
 */
export async function loadEffectLabFaces() {
  const data = await optionalAsset(FACES_URL, readJson, /** @type {Record<string, never>} */ ({}));
  return /** @type {Record<string, never> | readonly EffectLabFace[]} */ (data);
}

/**
 * @param {string} key
 * @param {EffectLabParamSpec} param
 * @returns {{ type: 'integer' | 'number'; minimum: number; maximum: number }}
 */
function numericInput(key, param) {
  assertRecord(param, `spec.params.${key}`, `Parameter ${key}`);
  const minimum = param.min ?? 0;
  const maximum = param.max ?? 100;
  const step = param.step ?? 1;
  if (typeof minimum !== 'number' || typeof maximum !== 'number' || typeof step !== 'number'
    || ![minimum, maximum, step].every(Number.isFinite) || maximum < minimum || step <= 0) {
    throw new KitRangeError('OUT_OF_RANGE', `spec.params.${key}`, `Invalid range or step for ${key}.`);
  }
  const type = [minimum, maximum, step].every(Number.isInteger) ? 'integer' : 'number';
  return { type, minimum, maximum };
}

/**
 * @param {string} key
 * @param {{ type?: 'integer' | 'number'; minimum?: number; maximum?: number; enum?: readonly (string | number)[] }} input
 * @param {unknown} value
 */
function checkValue(key, input, value) {
  if (input.enum) {
    if ((typeof value !== 'string' && typeof value !== 'number') || !input.enum.includes(value)) {
      throw new KitRangeError('UNKNOWN_VALUE', `initial.${key}`, `Unknown choice for ${key}: ${String(value)}.`);
    }
  } else if (typeof value !== 'number' || !Number.isFinite(value)
    || (input.minimum !== undefined && value < input.minimum)
    || (input.maximum !== undefined && value > input.maximum)
    || (input.type === 'integer' && !Number.isInteger(value))) {
    throw new KitRangeError('OUT_OF_RANGE', `initial.${key}`, `Default for ${key} must be a ${input.type} in ${input.minimum}..${input.maximum}.`);
  }
}

/**
 * Declare a processor. Invalid defaults and ambiguous control names fail before the first edit.
 * Returns a fresh definition whose internal defaults cannot be mutated via the returned object.
 * @param {EffectLabSpec} spec
 * @returns {EffectLabDefinition}
 */
export function defineEffectLab(spec) {
  const safeSpec = assertRecord(spec, 'spec', 'Effect lab specification');
  const id = assertNonEmptyString(safeSpec['id'], 'spec.id', 'Effect lab id').trim();
  const title = safeSpec['title'] !== undefined ? assertNonEmptyString(safeSpec['title'], 'spec.title', 'Effect lab title') : id;
  const paramsRaw = safeSpec['params'] !== undefined ? assertRecord(safeSpec['params'], 'spec.params', 'Effect params') : {};
  const choicesRaw = safeSpec['choices'] !== undefined ? assertRecord(safeSpec['choices'], 'spec.choices', 'Effect choices') : {};
  const actsRaw = safeSpec['acts'] !== undefined ? assertRecord(safeSpec['acts'], 'spec.acts', 'Effect acts') : {};
  const initialRaw = safeSpec['initial'] !== undefined ? assertRecord(safeSpec['initial'], 'spec.initial', 'Initial state') : {};

  /** @type {Record<string, EffectLabParamSpec>} */
  const params = {};
  /** @type {Record<string, EffectLabChoiceSpec>} */
  const choices = {};
  /** @type {Record<string, Command>} */
  const acts = /** @type {Record<string, Command>} */ ({ ...actsRaw });

  /** @type {Array<{ key: string; command: string; input: { type?: 'integer' | 'number'; minimum?: number; maximum?: number; enum?: (string | number)[] }; label: string; doc: string }>} */
  const controls = [];
  /** @type {Map<string, Json>} */
  const defaults = new Map();
  for (const [key, rawParam] of Object.entries(paramsRaw)) {
    const param = /** @type {EffectLabParamSpec} */ (rawParam);
    const input = numericInput(key, param);
    params[key] = { ...param };
    defaults.set(key, param.def ?? input.minimum);
    controls.push({ key, command: `set_${key}`, input, label: param.label || key, doc: param.tip || `Set ${param.label || key}` });
  }
  for (const [key, rawChoice] of Object.entries(choicesRaw)) {
    if (defaults.has(key)) throw new KitTypeError('DUPLICATE_VALUE', `spec.choices.${key}`, `Duplicate control: ${key}.`);
    const choiceRec = assertRecord(rawChoice, `spec.choices.${key}`, `Choice ${key}`);
    const vals = assertDenseArray(choiceRec['values'], `spec.choices.${key}.values`, `Choice values for ${key}`);
    if (!vals.length) {
      throw new KitRangeError('OUT_OF_RANGE', `spec.choices.${key}.values`, `Provide at least one choice for ${key}.`);
    }
    const cleanVals = vals.map((v, i) => {
      if (typeof v !== 'string' && (typeof v !== 'number' || !Number.isFinite(v))) {
        throw new KitTypeError('INVALID_TYPE', `spec.choices.${key}.values[${i}]`, 'Choice value must be a string or finite number.');
      }
      return v;
    });
    const labelStr = typeof choiceRec['label'] === 'string' && choiceRec['label'] ? choiceRec['label'] : key;
    const tipStr = typeof choiceRec['tip'] === 'string' && choiceRec['tip'] ? choiceRec['tip'] : `Choose ${labelStr}`;
    const defVal = choiceRec['def'];
    /** @type {EffectLabChoiceSpec} */
    const copiedChoice = {
      ...(typeof choiceRec['label'] === 'string' ? { label: choiceRec['label'] } : {}),
      ...(typeof choiceRec['tip'] === 'string' ? { tip: choiceRec['tip'] } : {}),
      ...(typeof defVal === 'string' || typeof defVal === 'number' ? { def: defVal } : {}),
      values: [...cleanVals],
    };
    choices[key] = copiedChoice;
    defaults.set(key, /** @type {Json} */ (defVal !== undefined ? defVal : (cleanVals[0] ?? '')));
    controls.push({ key, command: `choose_${key}`, input: { enum: [...cleanVals] }, label: labelStr, doc: tipStr });
  }
  /** @type {Record<string, Json>} */
  const initialState = /** @type {Record<string, Json>} */ ({ ...Object.fromEntries(defaults), ...initialRaw });
  for (const { key, command, input } of controls) {
    if (Object.hasOwn(acts, command)) throw new KitTypeError('DUPLICATE_VALUE', `spec.acts.${command}`, `Duplicate command: ${command}.`);
    checkValue(key, input, initialState[key]);
  }
  if (Object.hasOwn(acts, 'reset')) throw new KitTypeError('DUPLICATE_VALUE', 'spec.acts.reset', 'Duplicate command: reset.');

  const frozenDefaults = Object.freeze({ ...initialState });

  function toCommandPart() {
    /** @type {Record<string, Command>} */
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
    commands['reset'] = {
      doc: `Reset ${title} controls to their defaults`,
      input: { type: 'object', properties: {} },
      can: c => controls.some(({ key }) => c.state[key] !== frozenDefaults[key]) || 'Already at defaults',
      does: c => {
        const changed = controls.filter(({ key }) => c.state[key] !== frozenDefaults[key]);
        return {
          set: Object.fromEntries(changed.map(({ key }) => [key, frozenDefaults[key]])),
          back: changed.map(({ key, command }) => [command, { value: c.state[key] }]),
        };
      },
    };
    return definePart({ name: id, state: { ...frozenDefaults }, commands });
  }
  return {
    id,
    title,
    params: deepFreeze(params),
    choices: deepFreeze(choices),
    initialState: frozenDefaults,
    toCommandPart,
  };
}
