// Stellate 88 EffectKit — Layer 1 (MIT)
// Captures the Effect Labs architecture (docs/EFFECT-LABS.md, docs/EFFECT-LABS-FACES.json),
// declarative effect/lab state -> native CommandKit parts, and DSP curve visualizers.
// Zero static node:* imports; works natively in both browsers and Node.
import { definePart } from '../command-kit/index.mjs';
import { FxMeasure, FxPictures } from '../../ui/lib/audio-visuals/index.mjs';

const IS_NODE = typeof process !== 'undefined' && !!process.versions?.node;
const NODE_FS = 'node:fs';
const FACES_URL = new URL('../../docs/EFFECT-LABS-FACES.json', import.meta.url);

async function readJson(url) {
  if (IS_NODE) {
    const fs = await import(NODE_FS);
    return JSON.parse(fs.readFileSync(url, 'utf8'));
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
  return res.json();
}

export { FxMeasure, FxPictures };

export const EFFECT_LIMITS = Object.freeze({
  maxKnobs: 16,
  maxDelayLines: 8,
  maxDelaySec: 25.6,
  supportsDrawingTables: true,
});

/** Canonical ordered signal path shared across all Effect Labs (docs/EFFECT-LABS.md). */
export const SOUND_PATH_STAGES = Object.freeze([
  'dry-fork', 'input', 'pre-tilt', 'pre-split-parts', 'split',
  'band-parts', 'sum', 'undo-tilt', 'post-sum-parts', 'even',
  'output', 'ceiling', 'mix', 'monitor-taps',
]);

/** All 10 Effect Labs on origin/next (9 core labs + Looplab). */
export const EFFECT_LABS = Object.freeze([
  { id: 'fuzzlab', name: 'Fuzzlab', front: ['Drive', 'Tone', 'Bite', 'Touch', 'Mix'], about: 'Saturation, tape/valve bends, Speaker/Wear/Punch/Glue.' },
  { id: 'filterlab', name: 'Filterlab', front: ['Cutoff', 'Resonance', 'Drive', 'Follow', 'Mix'], about: 'Dual linked filters in series or parallel with envelope follow.' },
  { id: 'limitlab', name: 'Limitlab', front: ['Threshold', 'Ratio', 'Attack', 'Release', 'Mix'], about: 'Dynamics, compressor, and true-peak look-ahead limiter.' },
  { id: 'freqlab', name: 'Freqlab', front: ['Shift', 'Amount', 'Width', 'Range', 'Mix'], about: 'Dynamic multi-band EQ with per-band sidechain detection.' },
  { id: 'delaylab', name: 'Delaylab', front: ['Time', 'Feedback', 'Tone', 'Duck', 'Mix'], about: 'Multi-tap tempo-synced echo and ducked feedback delays.' },
  { id: 'verblab', name: 'Verblab', front: ['Decay', 'Size', 'Pre-delay', 'Tone', 'Mix'], about: 'Shared reverb tail, geometry, pre-delay, and high/low decay.' },
  { id: 'modlab', name: 'Modlab', front: ['Rate', 'Depth', 'Width', 'Phase', 'Mix'], about: 'Chorus, flanger, phaser, and frequency shifting.' },
  { id: 'pitchlab', name: 'Pitchlab', front: ['Pitch', 'Strength', 'Speed', 'Formant', 'Mix'], about: 'Pitch shifting, formant control, and note-level tuning.' },
  { id: 'beatlab', name: 'Beatlab', front: ['Grid', 'Length', 'Chance', 'Fade', 'Mix'], about: 'Beat repeat, seeded stutter, and 7-lane step sequencing.' },
  { id: 'looplab', name: 'Looplab', front: ['Length', 'Feedback', 'Decay', 'Level', 'Mix'], about: 'Multi-loop performance recorder and generation-loss lab.' },
]);

/** Load docs/EFFECT-LABS-FACES.json face specifications universally (browser + Node). */
export async function loadEffectLabFaces() {
  try {
    return await readJson(FACES_URL);
  } catch {
    return {};
  }
}

/**
 * Define a declarative Effect Lab or processor whose settings and custom actions compile directly
 * into a native CommandKit (`command-graph`) Part with full undo and exhaustive `explore()` support.
 */
export function defineEffectLab(spec) {
  if (!spec || typeof spec.id !== 'string' || !spec.id.trim()) {
    throw new TypeError('defineEffectLab requires a non-empty string id');
  }
  const id = spec.id.trim();
  const params = spec.params || {};
  const choices = spec.choices || {};
  const acts = spec.acts || {};

  /** @type {Record<string, any>} */
  const initialState = {};
  for (const [k, p] of Object.entries(params)) initialState[k] = p.def ?? p.min ?? 0;
  for (const [k, c] of Object.entries(choices)) initialState[k] = c.def ?? c.values[0];
  if (spec.initial && typeof spec.initial === 'object') Object.assign(initialState, spec.initial);

  const paramKeys = Object.keys(params);
  const choiceKeys = Object.keys(choices);

  const toCommandPart = () => {
    /** @type {Record<string, any>} */
    const commands = {
      reset: {
        doc: `Reset ${spec.title || id} to default settings`,
        input: { type: 'object', properties: {} },
        can: c => Object.keys(initialState).some(k => c.state[k] !== initialState[k]) || 'Already at defaults',
        does: c => {
          const back = [];
          for (const k of paramKeys) {
            if (c.state[k] !== initialState[k]) back.push([`set_${k}`, { value: c.state[k] }]);
          }
          for (const k of choiceKeys) {
            if (c.state[k] !== initialState[k]) back.push([`choose_${k}`, { value: c.state[k] }]);
          }
          return { set: { ...initialState }, back };
        },
      },
    };

    if (paramKeys.length) {
      for (const k of paramKeys) {
        const p = params[k];
        const min = Number(p.min ?? 0);
        const max = Number(p.max ?? 100);
        const cmdName = `set_${k}`;
        commands[cmdName] = {
          doc: p.tip || `Set ${p.label || k}`,
          label: p.label || k,
          input: {
            type: 'object',
            properties: {
              value: {
                type: Number.isInteger(min) && Number.isInteger(max) && (!p.step || Number.isInteger(p.step)) ? 'integer' : 'number',
                minimum: min,
                maximum: max,
              },
            },
            required: ['value'],
          },
          can: (c, a) => c.state[k] !== a.value || `${p.label || k} is already ${a.value}`,
          does: (c, a) => ({
            set: { [k]: a.value },
            back: [[cmdName, { value: c.state[k] }]],
          }),
        };
      }
    }

    if (choiceKeys.length) {
      for (const k of choiceKeys) {
        const ch = choices[k];
        const cmdName = `choose_${k}`;
        commands[cmdName] = {
          doc: ch.tip || `Choose ${ch.label || k}`,
          label: ch.label || k,
          input: {
            type: 'object',
            properties: { value: { enum: [...ch.values] } },
            required: ['value'],
          },
          can: (c, a) => c.state[k] !== a.value || `${ch.label || k} is already ${a.value}`,
          does: (c, a) => ({
            set: { [k]: a.value },
            back: [[cmdName, { value: c.state[k] }]],
          }),
        };
      }
    }

    for (const [actName, actDef] of Object.entries(acts)) {
      commands[actName] = actDef;
    }

    return definePart({ name: id, state: { ...initialState }, commands });
  };

  return {
    id,
    title: spec.title || id,
    params,
    choices,
    initialState,
    toCommandPart,
  };
}
