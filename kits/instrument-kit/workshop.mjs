import { readJson } from '../shared/assets.mjs';
import {
  assertDenseArray,
  assertObject, ownProp,
  assertNonEmptyString,
  assertSafeInteger as int,
  deepFreeze,
} from '../shared/validate.mjs';
import { KitTypeError } from '../shared/errors.mjs';

/** @typedef {import('./index.d.ts').VoiceLayer} VoiceLayer */
/** @typedef {import('../shared/validate.js').JsonObject} JsonObject */

// Values here have already passed through the JSON parser.
/** @param {unknown} value @returns {value is JsonObject} */
function isJsonObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

// Classify the approved instrument IDs, keeping engine family names unchanged.
const models = {
  Strings:
    'concert-grand electric-grand upright-piano honky-tonk-piano tine-piano clav-keys harpsichord nylon-guitar steel-guitar electric-guitar muted-guitar guitar-harmonics overdriven-guitar distortion-guitar banjo sitar shamisen koto dulcimer upright-bass finger-bass picked-bass fretless-bass slap-bass popped-bass violin cello',
  Winds:
    'accordion bandoneon harmonica harmonium trumpet flugelhorn muted-trumpet trombone french-horn tuba brass-section cornett flute piccolo recorder pan-pipes shakuhachi ocarina blown-bottle whistle clarinet oboe english-horn bagpipe shehnai bassoon soprano-sax alto-sax tenor-sax baritone-sax',
  Membranes: 'taiko melodic-tom kettle-drum',
  Idiophones:
    'marimba vibraphone xylophone glockenspiel steel-pan agogo woodblock crotales tubular-bells celesta kalimba',
  Mechanical: 'music-box',
  Organ: 'drawbar-organ percussion-organ rock-organ pipe-organ',
};
const groups = new Map(
  Object.entries(models).flatMap(([group, ids]) =>
    ids.split(' ').map((id) => /** @type {const} */ ([id, group])),
  ),
);
const extras = {
  Strings: ['Struck string, built', 'Plucked string, built', 'Prepared piano, built', 'Fitted cello'],
  Winds: ['Reed pipe, built', 'Reed flute, built', 'Lip-blown pipe, built', 'Flute and strings, built'],
  Membranes: [
    'Tabla, model',
    'Surdo, model',
    'Dhol, model',
    'Kendang, model',
    'Timpani, built',
    'Drum under ice',
  ],
  Idiophones: [
    'Bowed bar, built',
    'Bowed plate, built',
    'Saron, model',
    'Gong ageng, model',
    'Sleigh bells, model',
  ],
  Mechanical: [
    'Gear train',
    'Gears in a growing bell',
    'Steam engine',
    'Stamping press',
    'Rising motor',
    'Scraped rail',
  ],
  Environmental: [
    'Wind harp, built',
    'Lake ice',
    'Seashore, model',
    'Small bird',
    'Insect swarm',
    'Two birds on one string',
    'Rolling boulder',
    'GM rain',
  ],
  Synth: [
    'String machine',
    'Poly brass',
    'Fat saw bass',
    'Ladder bass',
    'Reese bass',
    'Acid bass',
    'Ring-mod bell',
  ],
  Organ: ['Tonewheel organ, model', 'Pipe organ flutes', 'Pipe organ full', 'Combo organ, synth', 'FM organ'],
  FM: ['FM bell', 'FM pluck', 'Tine piano, FM', 'Glass ping pad', 'Slow FM drone', 'Metal hit'],
  Voice: [
    'Soprano, sung',
    'Tenor, sung',
    'Baritone, sung',
    'Chorus, sung',
    'Vocoder voice',
    'Chant in a piano',
    'Choir in a bell',
  ],
};
/** @type {Record<string,[string,string]>} */
const tapes = {
  'Choir on reels': ['Choir, sampled', 'Video tape'],
  'Worn piano': ['Felt piano, sampled', 'Copied video tape'],
  'Guitar loop': ['Nylon guitar, sampled', 'Skipping tape echo'],
  'Saturated strings': ['String machine', 'Tape drive'],
};
const effects = [
  'Off',
  'Short spring',
  'Slow rotary',
  'Tape drive',
  'Video tape',
  'Copied video tape',
  'Skipping tape echo',
  'Bouncing-ball echo',
  'Shuffled echo',
];
const resonators = /** @type {const} */ ([
  'Native',
  'String',
  'Tube',
  'Bar',
  'Skin',
  'Plate',
  'Bell',
  'Room',
]);

/** @param {Map<string,JsonObject>} bank @param {string} name */
function lookup(bank, name) {
  const value = bank.get(name);
  if (!value) throw new KitTypeError('UNKNOWN_VALUE', 'name', 'Unknown workshop preset ' + name);
  return structuredClone(value);
}

/** @param {URL} url @param {'patch'|'insert'} key */
async function readBank(url, key) {
  /** @type {Map<string,JsonObject>} */
  const bank = new Map();
  for (const row of assertDenseArray(await readJson(url), key, 'Preset bank')) {
    assertObject(row, key, 'Preset');
    const data = ownProp(row, key);
    assertObject(data, key, 'Preset data');
    if (isJsonObject(data))
      bank.set(assertNonEmptyString(ownProp(row, 'name'), 'name', 'Preset name'), data);
  }
  return bank;
}

/** @type {typeof import('./index.d.ts').loadWorkshop} */
export const loadWorkshop = async function () {
  const [patches, inserts] = await Promise.all([
    readBank(new URL('../../ui/presets/patches.json', import.meta.url), 'patch'),
    readBank(new URL('../../ui/presets/inserts.json', import.meta.url), 'insert'),
  ]);
  /** @type {Record<string,string[]>} */
  const families = Object.fromEntries(Object.entries(extras).map(([name, list]) => [name, [...list]]));
  families['Sampler'] = [];
  families['Tape'] = Object.keys(tapes);
  for (const [name, patch] of patches) {
    const id = ownProp(patch['instrument'], 'id');
    const group = typeof id === "string" && groups.get(id);
    if (group) families[group]?.push(name);
    const ops = patch['ops'];
    if (Array.isArray(ops) && ops[0]?.type === 'SAMPLE' && ops.every((op) => ['OFF', 'SAMPLE'].includes(op.type)))
      families['Sampler'].push(name);
  }
  /** @param {string} name */
  function insert(name) {
    return { ...lookup(inserts, name), on: 1 };
  }
  return {
    families: deepFreeze(families),
    effects: Object.freeze(effects),
    resonators: Object.freeze(resonators),
    layer(name) {
      assertNonEmptyString(name, 'name', 'Voice');
      const tape = Object.hasOwn(tapes, name) ? tapes[name] : undefined;
      return { name, patch: lookup(patches, tape?.[0] ?? name), inserts: tape ? [insert(tape[1])] : [] };
    },
    combine(a, b, options = {}) {
      assertObject(options, 'options', 'Workshop options');
      const { resonator = 'Native', effect = 'Off' } = options;
      const blend = int(options.blend ?? 50, 0, 100, 'blend', 'Balance');
      const ring = int(options.ring ?? 57, 0, 100, 'ring', 'Ring');
      const material = int(options.material ?? 45, 0, 100, 'material', 'Material');
      const coupling = int(options.coupling ?? 48, 0, 100, 'coupling', 'Body mix');
      const size = int(options.size ?? 50, 0, 100, 'size', 'Body size');
      const mix = int(options.mix ?? 40, 0, 100, 'mix', 'Effect mix');
      const index = resonators.indexOf(resonator);
      if (index < 0 || !effects.includes(effect))
        throw new KitTypeError('UNKNOWN_VALUE', 'options', 'Unknown resonator or effect.');
      return (b === undefined ? [a] : [a, b]).flatMap((voice, i) => {
        assertObject(voice, 'voice', 'Layer');
        assertNonEmptyString(voice.name, 'name', 'Layer name');
        assertObject(voice.patch, 'patch', 'Patch');
        assertDenseArray(voice.inserts, 'inserts', 'Inserts');
        const level = b === undefined ? 90 : Math.round(0.9 * (i ? blend : 100 - blend));
        if (!level) return [];
        const copy = structuredClone(voice);
        // A USER network runs after the voice. Drive UnitsBody's force input
        // with the actual signal, preserving the source's filters and FM graph.
        if (index > 0 && coupling > 0) {
          const net = {
            v: 2,
            name: 'Factory ' + resonator,
            slots: [
              {
                unit: 'body',
                level: 0.65,
                set: {
                  shape: index - 1,
                  material: material / 100,
                  size: 2 ** ((size - 50) / 25),
                  decay: 0.06 * 100 ** (ring / 100),
                },
              },
            ],
            cables: [['in.audio', 'body.push', 1]],
          };
          copy.inserts.push({
            type: 'USER',
            net: JSON.stringify(net),
            on: 1,
            mix: coupling,
            steps: 65535,
            p: [],
          });
        }
        if (effect !== 'Off' && mix > 0) copy.inserts.push({ ...insert(effect), mix });
        return [{ ...copy, level }];
      });
    },
  };
};
