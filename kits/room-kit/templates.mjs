// Stellate 88 RoomKit — Consoles, microphones, library index, and Studio Template loader/validator/SPL generator.
// Zero static node:* imports; works natively in both browsers (fetch) and Node (lazy node:fs).
import { SOUND_KINDS, QUARTET_SLOT_KINDS } from '../song-kit/index.mjs';
import { ROOM_LIMITS, ROOM_MATERIALS, seatAcoustics } from './acoustics.mjs';
import { isNode, readJson, optionalAsset } from '../shared/assets.mjs';
import { KitError, KitTypeError } from '../shared/errors.mjs';
import { assertRecord } from '../shared/validate.mjs';

/**
 * @typedef {import('./templates.d.ts').ConsolePreset} ConsolePreset
 * @typedef {import('./templates.d.ts').MicPreset} MicPreset
 * @typedef {import('./templates.d.ts').LibraryItem} LibraryItem
 * @typedef {import('./templates.d.ts').LibraryIndex} LibraryIndex
 * @typedef {import('./templates.d.ts').StudioTemplate} StudioTemplate
 * @typedef {import('./templates.d.ts').StudioTemplateContext} StudioTemplateContext
 * @typedef {import('./templates.d.ts').StudioValidationResult} StudioValidationResult
 */

const NODE_FS = 'node:fs/promises';
const NODE_PATH = 'node:path';
const NODE_URL = 'node:url';

const CONSOLES_URL = new URL('../../ui/presets/consoles.json', import.meta.url);
const MICS_URL = new URL('../../ui/presets/mics.json', import.meta.url);
const LIBRARY_URL = new URL('../../ui/presets/library.json', import.meta.url);
const TEMPLATES_DIR_URL = new URL('../../library/studio-templates/', import.meta.url);
const TEMPLATES_INDEX_URL = new URL('../../library/studio-templates/index.json', import.meta.url);

const VALID_ROLES = new Set(['AUTO', 'DRUMS', 'BASS', 'LEAD', 'VOICE', 'PAD', 'KEYS', 'OTHER']);

/** @param {unknown} value @returns {value is [number, number, number]} */
const isPoint = value => Array.isArray(value) && value.length === 3 && value.every(v => typeof v === 'number' && Number.isFinite(v));
/** @param {unknown} value @returns {value is string} */
const hasText = value => typeof value === 'string' && value.trim().length > 0;

/**
 * Read console presets in display order from the workstation library. Returns fresh copies.
 * @returns {Promise<ConsolePreset[]>}
 */
export async function loadConsoles() {
  const data = await readJson(CONSOLES_URL);
  return /** @type {ConsolePreset[]} */ (Array.isArray(data) ? data : []);
}

/**
 * Read microphone profiles, including polar patterns and EQ. Returns fresh copies.
 * @returns {Promise<MicPreset[]>}
 */
export async function loadMics() {
  const data = await readJson(MICS_URL);
  return /** @type {MicPreset[]} */ (Array.isArray(data) ? data : []);
}

/**
 * Load ui/presets/library.json and index all items by canonical id (e.g. `patches:violin-model`).
 * Returns a fresh array and Map.
 * @returns {Promise<LibraryIndex>}
 */
export async function loadLibraryIndex() {
  const data = await readJson(LIBRARY_URL);
  const rawItems = data && typeof data === 'object' && !Array.isArray(data)
    ? /** @type {{ items?: unknown }} */ (data).items
    : undefined;
  const items = /** @type {LibraryItem[]} */ (Array.isArray(rawItems) ? rawItems : []);
  /** @type {Map<string, LibraryItem>} */
  const byId = new Map();
  for (const item of items) {
    if (item && typeof item.id === 'string' && item.id) byId.set(item.id, item);
  }
  return { items, byId };
}

/**
 * Validate a Studio Template (3D room + console + seated instruments + arrangement form).
 * Pass `{ consoles, mics, libraryById }` in `ctx` (or call async `verifyStudioTemplate(tpl)`) to verify
 * every console, mic, instrument ref, preset name, and Quartet slot against live repo catalogs.
 * @param {unknown} tpl
 * @param {StudioTemplateContext} [ctx={}]
 * @returns {StudioValidationResult}
 */
export function validateStudioTemplate(tpl, ctx = {}) {
  /** @type {string[]} */
  const errors = [];
  if (!tpl || typeof tpl !== 'object' || Array.isArray(tpl)) {
    return { ok: false, errors: ['Template must be an object'] };
  }
  const t = /** @type {Record<string, unknown>} */ (tpl);
  for (const field of ['id', 'name', 'genre', 'console', 'room', 'instruments', 'arrangement']) {
    if (t[field] == null) errors.push(`Missing required field: ${field}`);
  }

  for (const field of ['id', 'name', 'genre', 'console']) {
    if (t[field] != null && !hasText(t[field])) errors.push(`${field} must be a non-empty string`);
  }
  for (const field of ['room', 'arrangement']) {
    if (t[field] != null && (typeof t[field] !== 'object' || Array.isArray(t[field]))) {
      errors.push(`${field} must be an object`);
    }
  }
  if (t['instruments'] != null && !Array.isArray(t['instruments'])) errors.push('instruments must be an array');

  const safeCtx = ctx && typeof ctx === 'object' ? ctx : {};
  if (Array.isArray(safeCtx.consoles)) {
    const consoleNames = new Set(safeCtx.consoles.map(c => c.name));
    if (typeof t['console'] === 'string' && t['console'] && !consoleNames.has(t['console'])) {
      errors.push(`Unknown console "${t['console']}" (not in ui/presets/consoles.json)`);
    }
  }

  const micNames = Array.isArray(safeCtx.mics) ? new Set(safeCtx.mics.map(m => m.name)) : null;
  /** @param {string} ref */
  const lookupLib = ref => {
    const lib = safeCtx.libraryById;
    if (!lib) return undefined;
    if (lib instanceof Map) return lib.get(ref);
    const map = /** @type {Readonly<Record<string, LibraryItem>>} */ (lib);
    return Object.hasOwn(map, ref) ? map[ref] : undefined;
  };

  const r = t['room'] && typeof t['room'] === 'object' && !Array.isArray(t['room'])
    ? /** @type {Record<string, unknown>} */ (t['room'])
    : null;
  if (r) {
    /** @type {readonly [string, number, number][]} */
    const dims = [
      ['width', ROOM_LIMITS.minWidth, ROOM_LIMITS.maxWidth],
      ['depth', ROOM_LIMITS.minDepth, ROOM_LIMITS.maxDepth],
      ['height', ROOM_LIMITS.minHeight, ROOM_LIMITS.maxHeight],
    ];
    for (const [dimension, min, max] of dims) {
      const val = r[dimension];
      if (typeof val !== 'number' || !Number.isFinite(val) || val < min || val > max) {
        errors.push(`room.${dimension} must be ${min}..${max} m`);
      }
    }
    const matKey = typeof r['material'] === 'string' ? r['material'].toUpperCase() : '';
    if (!Object.hasOwn(ROOM_MATERIALS, matKey)) {
      errors.push(`Unknown room.material "${String(r['material'])}" (expected one of ${Object.keys(ROOM_MATERIALS).join(', ')})`);
    }
    if (r['micPair'] != null && !isPoint(r['micPair'])) {
      errors.push('room.micPair must be [x, y, z] in metres');
    }
  }

  if (Array.isArray(t['instruments'])) {
    if (!t['instruments'].length) errors.push('instruments must contain at least one seated instrument');
    const ids = new Set();
    for (const rawInst of t['instruments']) {
      const inst = rawInst && typeof rawInst === 'object' && !Array.isArray(rawInst)
        ? /** @type {Record<string, unknown>} */ (rawInst)
        : null;
      if (!inst || !hasText(inst['id']) || !hasText(inst['name']) || !hasText(inst['kind'])) {
        errors.push(`Instrument entry missing id, name, or kind: ${JSON.stringify(rawInst)}`);
        continue;
      }
      const id = inst['id'];
      const kind = inst['kind'];
      if (ids.has(id)) errors.push(`Duplicate instrument id: ${id}`);
      ids.add(id);
      if (!hasText(inst['ref'])) errors.push(`Instrument "${id}" needs a library ref`);
      if (!/** @type {readonly string[]} */ (SOUND_KINDS).includes(kind)) {
        errors.push(`Instrument "${id}" has invalid kind "${kind}" (expected one of ${SOUND_KINDS.join(', ')})`);
      }
      if (inst['role'] != null && !VALID_ROLES.has(String(inst['role']).toUpperCase())) {
        errors.push(`Instrument "${id}" has invalid role "${String(inst['role'])}"`);
      }
      if (typeof inst['mic'] === 'string' && inst['mic'] && micNames && !micNames.has(inst['mic'])) {
        errors.push(`Instrument "${id}" uses unknown mic "${inst['mic']}"`);
      }
      if (safeCtx.libraryById && hasText(inst['ref'])) {
        const entry = lookupLib(inst['ref']);
        if (!entry) {
          errors.push(`Instrument "${id}" ref "${inst['ref']}" not found in ui/presets/library.json`);
        } else if (typeof inst['preset'] === 'string' && inst['preset'] && entry.name !== inst['preset']) {
          errors.push(`Instrument "${id}" preset "${inst['preset']}" does not match library name "${entry.name}" for "${inst['ref']}"`);
        }
      }
      if (inst['quartet'] != null) {
        const qObj = typeof inst['quartet'] === 'object' && !Array.isArray(inst['quartet'])
          ? /** @type {Record<string, unknown>} */ (inst['quartet'])
          : null;
        const slots = qObj?.['slots'];
        if (!Array.isArray(slots) || slots.length !== 4) {
          errors.push(`Instrument "${id}" quartet.slots must have exactly 4 entries`);
        } else {
          for (const [si, rawSlot] of slots.entries()) {
            const slot = rawSlot && typeof rawSlot === 'object' ? /** @type {Record<string, unknown>} */ (rawSlot) : null;
            const skind = slot?.['kind'];
            const sref = slot?.['ref'];
            if (typeof skind !== 'string' || !/** @type {readonly string[]} */ (QUARTET_SLOT_KINDS).includes(skind)) {
              errors.push(`Instrument "${id}" quartet slot ${si} has invalid kind "${String(skind)}"`);
            }
            if (safeCtx.libraryById && (typeof sref !== 'string' || !lookupLib(sref))) {
              errors.push(`Instrument "${id}" quartet slot ${si} ref "${String(sref)}" not found in ui/presets/library.json`);
            }
          }
        }
      }
      if (!isPoint(inst['seat'])) {
        errors.push(`Instrument "${id}" seat must be [x, y, z] in metres`);
      } else if (r && typeof r['width'] === 'number' && typeof r['depth'] === 'number' && typeof r['height'] === 'number') {
        const [x, y, z] = inst['seat'];
        if (Math.abs(x) > r['width'] / 2 || y < 0 || y > r['depth'] || z < 0 || z > r['height']) {
          errors.push(`Instrument "${id}" seat [${x}, ${y}, ${z}] lies outside room bounds (${r['width']}x${r['depth']}x${r['height']} m)`);
        }
      }
    }
  }

  const arr = t['arrangement'] && typeof t['arrangement'] === 'object' && !Array.isArray(t['arrangement'])
    ? /** @type {Record<string, unknown>} */ (t['arrangement'])
    : null;
  if (arr) {
    const bpm = arr['bpm'];
    if (typeof bpm !== 'number' || !Number.isFinite(bpm) || !(bpm >= 30 && bpm <= 300)) {
      errors.push('arrangement.bpm must be 30..300');
    }
    const meter = arr['meter'] && typeof arr['meter'] === 'object' ? /** @type {Record<string, unknown>} */ (arr['meter']) : null;
    if (![meter?.['num'], meter?.['den']].every(v => typeof v === 'number' && Number.isInteger(v) && v > 0)) {
      errors.push('arrangement.meter must be { num, den }');
    }
    const sections = arr['sections'];
    if (!Array.isArray(sections) || !sections.length) {
      errors.push('arrangement.sections must contain at least one section');
    } else {
      for (const [i, rawSec] of sections.entries()) {
        const sec = rawSec && typeof rawSec === 'object' ? /** @type {Record<string, unknown>} */ (rawSec) : null;
        if (!sec || !hasText(sec['name']) || typeof sec['bars'] !== 'number' || !Number.isInteger(sec['bars']) || sec['bars'] <= 0) {
          errors.push(`Section ${i} requires a name and a positive whole number of bars`);
        }
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

/**
 * Async convenience validator that loads live consoles, mics, and library.json automatically.
 * @param {unknown} tpl
 * @returns {Promise<StudioValidationResult>}
 */
export async function verifyStudioTemplate(tpl) {
  const [consoles, mics, lib] = await Promise.all([loadConsoles(), loadMics(), loadLibraryIndex()]);
  return validateStudioTemplate(tpl, { consoles, mics, libraryById: lib.byId });
}

/**
 * Load all Studio Templates listed in library/studio-templates/index.json (browser + Node).
 * Returns fresh parsed copies.
 * @param {string} [dir]
 * @returns {Promise<StudioTemplate[]>}
 */
export async function loadStudioTemplates(dir) {
  if (dir !== undefined && typeof dir !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'dir', 'Directory path must be a string.');
  }
  if (dir) {
    if (!isNode) {
      throw new KitError('UNSUPPORTED_ENV', 'dir', 'loadStudioTemplates(dir) is only supported in Node.');
    }
    const [fsMod, pathMod, urlMod] = await Promise.all([
      /** @type {Promise<{ readdir(p: string): Promise<string[]> }>} */ (import(NODE_FS)),
      /** @type {Promise<{ join(...p: string[]): string }>} */ (import(NODE_PATH)),
      /** @type {Promise<{ pathToFileURL(p: string): URL }>} */ (import(NODE_URL)),
    ]);
    let files;
    try {
      files = await fsMod.readdir(dir);
    } catch (error) {
      const code = typeof error === 'object' && error !== null ? /** @type {{ code?: unknown }} */ (error).code : undefined;
      if (code === 'ENOENT') return [];
      throw error;
    }
    const loaded = await Promise.all(
      files.filter(f => f.endsWith('.json') && f !== 'index.json').sort()
        .map(file => readJson(urlMod.pathToFileURL(pathMod.join(dir, file))))
    );
    return /** @type {StudioTemplate[]} */ (loaded);
  }
  const index = await readJson(TEMPLATES_INDEX_URL);
  const entries = Array.isArray(index) ? index : [];
  const loaded = await Promise.all(
    entries.map(raw => {
      const e = /** @type {{ file?: string; id?: string }} */ (raw);
      return readJson(new URL(e.file || `${e.id}.json`, TEMPLATES_DIR_URL));
    })
  );
  return /** @type {StudioTemplate[]} */ (loaded);
}

/**
 * Load a single Studio Template by id (returns null when missing).
 * @param {string} id
 * @param {string} [dir]
 * @returns {Promise<StudioTemplate | null>}
 */
export async function loadStudioTemplate(id, dir) {
  if (typeof id !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'id', 'Template id must be a string.');
  }
  if (dir !== undefined && typeof dir !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'dir', 'Directory path must be a string.');
  }
  const clean = id.replace(/\.json$/, '');
  if (!clean || /[\\/]/.test(clean) || clean === '.' || clean === '..') return null;
  let source = new URL(`${encodeURIComponent(clean)}.json`, TEMPLATES_DIR_URL);
  if (dir) {
    if (!isNode) {
      throw new KitError('UNSUPPORTED_ENV', 'dir', 'loadStudioTemplate(id, dir) is only supported in Node.');
    }
    const [pathMod, urlMod] = await Promise.all([
      /** @type {Promise<{ join(...p: string[]): string }>} */ (import(NODE_PATH)),
      /** @type {Promise<{ pathToFileURL(p: string): URL }>} */ (import(NODE_URL)),
    ]);
    source = urlMod.pathToFileURL(pathMod.join(dir, `${clean}.json`));
  }
  const data = await optionalAsset(source, readJson, null);
  return /** @type {StudioTemplate | null} */ (data);
}

/**
 * Convert a Studio Template into executable, zero-warning Stellate SPL matching ui/spl/commands.json.
 * Sets song metadata, adds every track with its preset/rack/drone, role, mic, and seated pan,
 * applies the console, configures the 3D acoustic room, and lays out arrangement sections.
 * @param {StudioTemplate} tpl
 * @returns {string}
 */
export function templateToSpl(tpl) {
  assertRecord(tpl, 'tpl', 'Studio template');
  const check = validateStudioTemplate(tpl);
  if (!check.ok) {
    throw new KitTypeError('INVALID_FORMAT', 'tpl', `Invalid studio template: ${check.errors[0] || 'unknown error'}.`);
  }
  /** @param {unknown} text */
  const comment = text => String(text).replace(/[\r\n]+/g, ' ');
  const arr = tpl.arrangement;
  const lines = [
    `# @title ${comment(tpl.name)}`,
    `# @about ${comment(tpl.about || `Studio template for ${tpl.genre}`)}`,
    'song.init',
    `song.name value=${JSON.stringify(tpl.name)}`,
    `song.bpm value=${arr.bpm || 120}`,
    `song.key value=${arr.key ?? 0}`,
    `song.scale value=${JSON.stringify(arr.scale || 'MINOR')}`,
    `song.meter beats=${arr.meter?.num || 4} unit=${arr.meter?.den || 4}`,
  ];

  for (const [i, inst] of tpl.instruments.entries()) {
    const presetName = inst.preset || inst.name;
    const ref = String(inst.ref || '');
    const ac = seatAcoustics(tpl.room, inst.seat);
    if (ref.startsWith('kits:')) {
      lines.push(`track.addPreset kind="kit" name=${JSON.stringify(presetName)} as=${JSON.stringify(inst.name)}`);
    } else if (ref.startsWith('racks:')) {
      lines.push(`track.add name=${JSON.stringify(inst.name)}`);
      lines.push(`track.studio track=${i} id="rack" preset=${JSON.stringify(presetName)} name=${JSON.stringify(inst.name)}`);
    } else if (ref.startsWith('drones:')) {
      lines.push(`track.add name=${JSON.stringify(inst.name)}`);
      lines.push(`track.studio track=${i} id="drone" preset=${JSON.stringify(presetName)} name=${JSON.stringify(inst.name)}`);
    } else {
      lines.push(`track.addPreset kind="patch" name=${JSON.stringify(presetName)} as=${JSON.stringify(inst.name)}`);
      if (inst.kind === 'QUARTET' && inst.quartet?.slots?.length === 4) {
        const slotSummary = inst.quartet.slots.map(s => `${s.kind}:${s.ref}`).join(', ');
        lines.push(`# @quartet ${comment(inst.name)} [${comment(slotSummary)}]`);
      }
    }
    lines.push(`track.role track=${i} value=${JSON.stringify(inst.role || 'AUTO')}`);
    if (inst.mic) lines.push(`track.mic track=${i} value=${JSON.stringify(inst.mic)}`);
    lines.push(`track.pan track=${i} value=${ac.pan}`);
  }

  lines.push(`mix.console value=${JSON.stringify(tpl.console)}`);
  lines.push('room.use');
  lines.push(
    `room.size width=${Math.round(tpl.room.width * 100)} by=${Math.round(tpl.room.depth * 100)} height=${Math.round(tpl.room.height * 100)} walls=${JSON.stringify(tpl.room.material)} mix=${Math.round(tpl.room.dryRoom ?? 35)}`
  );

  const sections = arr.sections;
  const firstSec = sections[0];
  if (firstSec) {
    lines.push(`section.bars section=0 bars=${firstSec.bars}`);
    for (let s = 1; s < sections.length; s++) {
      const sec = sections[s];
      if (sec) lines.push(`section.add bars=${sec.bars} name=${JSON.stringify(sec.name)}`);
    }
  }
  return lines.join('\n') + '\n';
}
