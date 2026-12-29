// Stellate 88 RoomKit — Consoles, microphones, library index, and Studio Template loader/validator/SPL generator.
// Zero static node:* imports; works natively in both browsers (fetch) and Node (lazy node:fs).
import { SOUND_KINDS, QUARTET_SLOT_KINDS } from '../song-kit/index.mjs';
import { ROOM_LIMITS, ROOM_MATERIALS, seatAcoustics } from './acoustics.mjs';

import { isNode, readJson, optionalAsset } from '../shared/assets.mjs';

const NODE_FS = 'node:fs/promises';
const NODE_PATH = 'node:path';
const NODE_URL = 'node:url';

const CONSOLES_URL = new URL('../../ui/presets/consoles.json', import.meta.url);
const MICS_URL = new URL('../../ui/presets/mics.json', import.meta.url);
const LIBRARY_URL = new URL('../../ui/presets/library.json', import.meta.url);
const TEMPLATES_DIR_URL = new URL('../../library/studio-templates/', import.meta.url);
const TEMPLATES_INDEX_URL = new URL('../../library/studio-templates/index.json', import.meta.url);

const VALID_ROLES = new Set(['AUTO', 'DRUMS', 'BASS', 'LEAD', 'VOICE', 'PAD', 'KEYS', 'OTHER']);

const isPoint = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
const hasText = value => typeof value === 'string' && value.trim().length > 0;

/** Read console presets in display order from the workstation library. */
export async function loadConsoles() {
  return readJson(CONSOLES_URL);
}

/** Read microphone profiles, including polar patterns and EQ. */
export async function loadMics() {
  return readJson(MICS_URL);
}

/** Load ui/presets/library.json and index all items by canonical id (e.g. `patches:violin-model`). */
export async function loadLibraryIndex() {
  const data = await readJson(LIBRARY_URL);
  const items = Array.isArray(data?.items) ? data.items : [];
  /** @type {Map<string, any>} */
  const byId = new Map();
  for (const item of items) {
    if (item && item.id) byId.set(item.id, item);
  }
  return { items, byId };
}

/**
 * Validate a Studio Template (3D room + console + seated instruments + arrangement form).
 * Pass `{ consoles, mics, libraryById }` in `ctx` (or call async `verifyStudioTemplate(tpl)`) to verify
 * every console, mic, instrument ref, preset name, and Quartet slot against live repo catalogs.
 */
export function validateStudioTemplate(tpl, ctx = {}) {
  const errors = [];
  if (!tpl || typeof tpl !== 'object') return { ok: false, errors: ['Template must be an object'] };
  for (const field of ['id', 'name', 'genre', 'console', 'room', 'instruments', 'arrangement']) {
    if (tpl[field] == null) errors.push(`Missing required field: ${field}`);
  }

  for (const field of ['id', 'name', 'genre', 'console']) {
    if (tpl[field] != null && !hasText(tpl[field])) errors.push(`${field} must be a non-empty string`);
  }
  for (const field of ['room', 'arrangement']) {
    if (tpl[field] != null && (typeof tpl[field] !== 'object' || Array.isArray(tpl[field]))) {
      errors.push(`${field} must be an object`);
    }
  }
  if (tpl.instruments != null && !Array.isArray(tpl.instruments)) errors.push('instruments must be an array');

  if (Array.isArray(ctx.consoles)) {
    const consoleNames = new Set(ctx.consoles.map(c => c.name));
    if (tpl.console && !consoleNames.has(tpl.console)) {
      errors.push(`Unknown console "${tpl.console}" (not in ui/presets/consoles.json)`);
    }
  }

  const micNames = Array.isArray(ctx.mics) ? new Set(ctx.mics.map(m => m.name)) : null;
  const lookupLib = ref => {
    if (!ctx.libraryById) return undefined;
    if (ctx.libraryById instanceof Map) return ctx.libraryById.get(ref);
    return Object.hasOwn(ctx.libraryById, ref) ? ctx.libraryById[ref] : undefined;
  };

  const r = tpl.room;
  if (r && typeof r === 'object') {
    for (const dimension of ['width', 'depth', 'height']) {
      const suffix = dimension[0].toUpperCase() + dimension.slice(1);
      const min = ROOM_LIMITS['min' + suffix];
      const max = ROOM_LIMITS['max' + suffix];
      if (!Number.isFinite(r[dimension]) || r[dimension] < min || r[dimension] > max) {
        errors.push(`room.${dimension} must be ${min}..${max} m`);
      }
    }
    if (!ROOM_MATERIALS[String(r.material || '').toUpperCase()]) {
      errors.push(`Unknown room.material "${r.material}" (expected one of ${Object.keys(ROOM_MATERIALS).join(', ')})`);
    }
    if (r.micPair != null) {
      if (!isPoint(r.micPair)) {
        errors.push('room.micPair must be [x, y, z] in metres');
      }
    }
  }

  if (Array.isArray(tpl.instruments)) {
    if (!tpl.instruments.length) errors.push('instruments must contain at least one seated instrument');
    const ids = new Set();
    for (const inst of tpl.instruments) {
      if (!hasText(inst?.id) || !hasText(inst.name) || !hasText(inst.kind)) {
        errors.push(`Instrument entry missing id, name, or kind: ${JSON.stringify(inst)}`);
        continue;
      }
      if (ids.has(inst.id)) errors.push(`Duplicate instrument id: ${inst.id}`);
      ids.add(inst.id);
      if (!hasText(inst.ref)) errors.push(`Instrument "${inst.id}" needs a library ref`);
      if (!SOUND_KINDS.includes(inst.kind)) {
        errors.push(`Instrument "${inst.id}" has invalid kind "${inst.kind}" (expected one of ${SOUND_KINDS.join(', ')})`);
      }
      if (inst.role != null && !VALID_ROLES.has(String(inst.role).toUpperCase())) {
        errors.push(`Instrument "${inst.id}" has invalid role "${inst.role}"`);
      }
      if (inst.mic && micNames && !micNames.has(inst.mic)) {
        errors.push(`Instrument "${inst.id}" uses unknown mic "${inst.mic}"`);
      }
      if (ctx.libraryById) {
        const entry = lookupLib(inst.ref);
        if (!entry) {
          errors.push(`Instrument "${inst.id}" ref "${inst.ref}" not found in ui/presets/library.json`);
        } else if (inst.preset && entry.name !== inst.preset) {
          errors.push(`Instrument "${inst.id}" preset "${inst.preset}" does not match library name "${entry.name}" for "${inst.ref}"`);
        }
      }
      if (inst.quartet != null) {
        const slots = inst.quartet?.slots;
        if (!Array.isArray(slots) || slots.length !== 4) {
          errors.push(`Instrument "${inst.id}" quartet.slots must have exactly 4 entries`);
        } else {
          for (const [si, slot] of slots.entries()) {
            if (!QUARTET_SLOT_KINDS.includes(slot?.kind)) {
              errors.push(`Instrument "${inst.id}" quartet slot ${si} has invalid kind "${slot?.kind}"`);
            }
            if (ctx.libraryById && !lookupLib(slot?.ref)) {
              errors.push(`Instrument "${inst.id}" quartet slot ${si} ref "${slot?.ref}" not found in ui/presets/library.json`);
            }
          }
        }
      }
      if (!isPoint(inst.seat)) {
        errors.push(`Instrument "${inst.id}" seat must be [x, y, z] in metres`);
      } else if (r) {
        const [x, y, z] = inst.seat;
        if (Math.abs(x) > r.width / 2 || y < 0 || y > r.depth || z < 0 || z > r.height) {
          errors.push(`Instrument "${inst.id}" seat [${x}, ${y}, ${z}] lies outside room bounds (${r.width}x${r.depth}x${r.height} m)`);
        }
      }
    }
  }

  const arr = tpl.arrangement;
  if (arr && typeof arr === 'object') {
    if (!Number.isFinite(arr.bpm) || !(arr.bpm >= 30 && arr.bpm <= 300)) errors.push('arrangement.bpm must be 30..300');
    if (![arr.meter?.num, arr.meter?.den].every(v => Number.isInteger(v) && v > 0)) {
      errors.push('arrangement.meter must be { num, den }');
    }
    if (!Array.isArray(arr.sections) || !arr.sections.length) {
      errors.push('arrangement.sections must contain at least one section');
    } else {
      for (const [i, section] of arr.sections.entries()) {
        if (!hasText(section?.name) || !Number.isInteger(section.bars) || section.bars <= 0) {
          errors.push(`Section ${i} requires a name and a positive whole number of bars`);
        }
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

/** Async convenience validator that loads live consoles, mics, and library.json automatically. */
export async function verifyStudioTemplate(tpl) {
  const [consoles, mics, lib] = await Promise.all([loadConsoles(), loadMics(), loadLibraryIndex()]);
  return validateStudioTemplate(tpl, { consoles, mics, libraryById: lib.byId });
}

/** Load all Studio Templates listed in library/studio-templates/index.json (browser + Node). */
export async function loadStudioTemplates(dir) {
  if (dir) {
    if (!isNode) throw new Error('loadStudioTemplates(dir) is only supported in Node');
    const [fs, path, url] = await Promise.all([import(NODE_FS), import(NODE_PATH), import(NODE_URL)]);
    let files;
    try {
      files = await fs.readdir(dir);
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
    return Promise.all(files.filter(f => f.endsWith('.json') && f !== 'index.json').sort()
      .map(file => readJson(url.pathToFileURL(path.join(dir, file)))));
  }
  const index = await readJson(TEMPLATES_INDEX_URL);
  const entries = Array.isArray(index) ? index : [];
  return Promise.all(entries.map(e => readJson(new URL(e.file || `${e.id}.json`, TEMPLATES_DIR_URL))));
}

/** Load a single Studio Template by id (returns null when missing). */
export async function loadStudioTemplate(id, dir) {
  const clean = String(id || '').replace(/\.json$/, '');
  if (!clean || /[\\/]/.test(clean)) return null;
  let source = new URL(`${encodeURIComponent(clean)}.json`, TEMPLATES_DIR_URL);
  if (dir) {
    if (!isNode) throw new Error('loadStudioTemplate(id, dir) is only supported in Node');
    const [path, url] = await Promise.all([import(NODE_PATH), import(NODE_URL)]);
    source = url.pathToFileURL(path.join(dir, `${clean}.json`));
  }
  return optionalAsset(source, readJson, null);
}

/**
 * Convert a Studio Template into executable, zero-warning Stellate SPL matching ui/spl/commands.json.
 * Sets song metadata, adds every track with its preset/rack/drone, role, mic, and seated pan,
 * applies the console, configures the 3D acoustic room, and lays out arrangement sections.
 */
export function templateToSpl(tpl) {
  const comment = text => String(text).replace(/[\r\n]+/g, ' ');
  const arr = tpl.arrangement || {};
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

  for (const [i, inst] of (tpl.instruments || []).entries()) {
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

  const sections = Array.isArray(arr.sections) ? arr.sections : [];
  if (sections.length) {
    lines.push(`section.bars section=0 bars=${sections[0].bars}`);
    for (let s = 1; s < sections.length; s++) {
      lines.push(`section.add bars=${sections[s].bars} name=${JSON.stringify(sections[s].name)}`);
    }
  }
  return lines.join('\n') + '\n';
}
