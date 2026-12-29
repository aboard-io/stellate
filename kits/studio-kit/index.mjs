// Stellate 88 StudioKit — Layer 3 (MIT)
// Canonical catalog of mountable Atlas music views (incl. Quartet & 3D Room),
// Atlas plugin builder, and 5-file App Contract manifest validator.
import { definePlugin, MUSIC_SHELLS } from '../atlas-kit/index.mjs';
import { KitTypeError } from '../shared/errors.mjs';
import { assertDenseArray, assertNonEmptyString, assertRecord, deepFreeze } from '../shared/validate.mjs';

/**
 * @typedef {import('../../types/plugin.js').Plugin} Plugin
 * @typedef {import('../../types/plugin.js').Kind} Kind
 * @typedef {import('./index.d.ts').StudioKindDescriptor} StudioKindDescriptor
 * @typedef {import('./index.d.ts').StudioPluginOptions} StudioPluginOptions
 * @typedef {import('./index.d.ts').ManifestValidationResult} ManifestValidationResult
 */

/** @type {readonly StudioKindDescriptor[]} */
export const STUDIO_KINDS = deepFreeze([
  { id: 'arrangement', name: 'Arrangement', about: 'Multi-track sections, clips, and tempo timeline.' },
  { id: 'piano_roll', name: 'Piano Roll', about: 'Interactive pitched note editor with velocity and expression.' },
  { id: 'drum_grid', name: 'Drum Grid', about: 'Step sequencer and pad grid for drum kits and machines.' },
  { id: 'score', name: 'Score', about: 'Engraved multi-staff notation with Score Player marks and ABC.' },
  { id: 'mixer', name: 'Mixer', about: 'Channel strips, EQ, sends, buses, VCA groups, and master meter.' },
  { id: 'quartet', name: 'Quartet', about: '4-instrument meta-instrument blender pad and slot editor (replaces Neuron).' },
  { id: 'modular_rack', name: 'Modular Rack', about: 'Patchable modular synth rack with cables and classic cabinets.' },
  { id: 'model_workshop', name: 'Model Workshop', about: 'BUILT physical model graph editor (exciters, resonators, radiators).' },
  { id: 'chords', name: 'Chords & Fifths', about: 'Circle of Fifths, progression lane, and voice-leading matrix.' },
  { id: 'automation', name: 'Automation', about: 'ModKit LFOs, envelopes, and arrangement-spanning curves.' },
  { id: 'room_3d', name: '3D Room', about: 'RoomKit acoustic space, seating, microphones, and Studio Templates.' },
  { id: 'effect_lab', name: 'Effect Lab', about: 'EffectKit signal chain and interactive curve editor for the 10 Labs.' },
  { id: 'library_browser', name: 'Library', about: 'Unified Atlas browser for presets, scores, samples, and templates.' },
  { id: 'proto_canvas', name: 'Proto Canvas', about: 'Normalized 0..1 interactive shapes, XY orbs, and physics surface.' },
]);

const VALID_SHELLS = Object.keys(MUSIC_SHELLS);
/** @param {unknown} value @returns {value is string} */
const nonblank = value => typeof value === 'string' && value.trim().length > 0;

/**
 * Build a Zoom Atlas plugin registering selected studio music kinds and view mounts.
 * @param {StudioPluginOptions} [opts={}]
 * @returns {import('./index.d.ts').StudioPlugin}
 */
export function createStudioPlugin(opts = {}) {
  const safeOpts = opts === undefined ? {} : assertRecord(opts, 'opts', 'Studio plugin options');
  const name = /** @type {Plugin['name']} */ (
    safeOpts['name'] !== undefined ? assertNonEmptyString(safeOpts['name'], 'opts.name', 'Plugin name') : 'stellate/studio'
  );
  const version = safeOpts['version'] !== undefined ? assertNonEmptyString(safeOpts['version'], 'opts.version', 'Plugin version') : '1';
  const about = safeOpts['about'] !== undefined ? assertNonEmptyString(safeOpts['about'], 'opts.about', 'Plugin description') : 'Stellate music views';
  const viewsRaw = safeOpts['views'] !== undefined ? assertRecord(safeOpts['views'], 'opts.views', 'Plugin views') : {};
  /** @type {readonly string[] | undefined} */
  let kindIds;
  if (safeOpts['kinds'] !== undefined) {
    const list = assertDenseArray(safeOpts['kinds'], 'opts.kinds', 'Studio kinds');
    kindIds = list.map((k, i) => assertNonEmptyString(k, `opts.kinds[${i}]`, 'Kind id'));
  }

  const chosen = kindIds && kindIds.length
    ? STUDIO_KINDS.filter(k => kindIds.includes(k.id))
    : STUDIO_KINDS;
  /** @type {Record<string, Kind>} */
  const pluginKinds = {};
  for (const k of chosen) {
    const viewOpen = Object.hasOwn(viewsRaw, k.id) ? viewsRaw[k.id] : undefined;
    if (viewOpen !== undefined && typeof viewOpen !== 'function') {
      throw new KitTypeError('INVALID_TYPE', `opts.views.${k.id}`, `View mount for "${k.id}" must be a function.`);
    }
    /** @type {Kind} */
    const kindDef = {
      name: k.name,
      say: item => `${item.name || k.name} — ${k.about}`,
    };
    if (typeof viewOpen === 'function') {
      kindDef.open = /** @type {NonNullable<Kind['open']>} */ (/** @type {unknown} */ (viewOpen));
    }
    pluginKinds[k.id] = kindDef;
  }
  return /** @type {import('./index.d.ts').StudioPlugin} */ (definePlugin({ name, api: 1, version, about, kinds: pluginKinds }));
}

/**
 * Validate a 5-file Prompt-to-App Contract manifest (`app.json`).
 * Never throws on malformed input; returns `{ ok, errors }`.
 * @param {unknown} manifest
 * @returns {ManifestValidationResult}
 */
export function validateAppManifest(manifest) {
  /** @type {string[]} */
  const errors = [];
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return { ok: false, errors: ['App manifest must be an object'] };
  }
  const m = /** @type {Record<string, unknown>} */ (manifest);
  if (!nonblank(m['id']) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(m['id'])) {
    errors.push('manifest.id must be lowercase kebab-case (a-z, 0-9, -)');
  }
  if (!nonblank(m['title'])) {
    errors.push('manifest.title must be a non-empty string');
  }
  const kits = m['kits'];
  if (!Array.isArray(kits) || !kits.length) {
    errors.push('manifest.kits must list at least one Kit ID');
  } else if (!kits.every(id => nonblank(id) && /^[a-z0-9]+(?:-[a-z0-9]+)*-kit$/.test(id))) {
    errors.push('manifest.kits must contain kit IDs such as music-kit');
  }
  if (typeof m['shell'] !== 'string' || !VALID_SHELLS.includes(m['shell'])) {
    errors.push(`manifest.shell must be one of: ${VALID_SHELLS.join(', ')}`);
  }
  if (!nonblank(m['entry'])) {
    errors.push('manifest.entry must specify the app entry module path');
  }
  return { ok: errors.length === 0, errors };
}
