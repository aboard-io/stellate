// Stellate 88 RoomKit — Consoles, microphones, library index, and Studio Template loader/validator/SPL generator.
// Zero static node:* imports; works natively in both browsers (fetch) and Node (lazy node:fs).
import { SOUND_KINDS } from '../song-kit/index.mjs';
import { ROOM_LIMITS, ROOM_MATERIALS, seatAcoustics } from './acoustics.mjs';
import { isNode, readJson, optionalAsset } from '../shared/assets.mjs';
import { KitError, KitTypeError } from '../shared/errors.mjs';
import { assertObject, errorCode, isRecord, ownProp, readFields } from '../shared/validate.mjs';

/**
 * @typedef {import('./acoustics.d.ts').MicEq} MicEq
 * @typedef {import('./acoustics.d.ts').RoomMaterialName} RoomMaterialName
 * @typedef {import('./templates.d.ts').ConsoleHallPreset} ConsoleHallPreset
 * @typedef {import('./templates.d.ts').ConsolePreset} ConsolePreset
 * @typedef {import('./templates.d.ts').MicPreset} MicPreset
 * @typedef {import('./templates.d.ts').LibraryItem} LibraryItem
 * @typedef {import('./templates.d.ts').LibraryIndex} LibraryIndex
 * @typedef {import('./templates.d.ts').StudioTemplate} StudioTemplate
 * @typedef {import('./templates.d.ts').StudioTemplateInstrument} StudioTemplateInstrument
 * @typedef {import('./templates.d.ts').StudioTemplateQuartetSlot} StudioTemplateQuartetSlot
 * @typedef {import('./templates.d.ts').StudioTemplateContext} StudioTemplateContext
 * @typedef {import('./templates.d.ts').StudioValidationResult} StudioValidationResult
 */

const CONSOLES_URL = new URL('../../ui/presets/consoles.json', import.meta.url);
const MICS_URL = new URL('../../ui/presets/mics.json', import.meta.url);
const LIBRARY_URL = new URL('../../ui/presets/library.json', import.meta.url);
const TEMPLATES_DIR_URL = new URL('../../library/studio-templates/', import.meta.url);
const TEMPLATES_INDEX_URL = new URL('../../library/studio-templates/index.json', import.meta.url);

const VALID_ROLES = new Set(['AUTO', 'DRUMS', 'BASS', 'LEAD', 'VOICE', 'PAD', 'KEYS', 'OTHER']);

/** @param {unknown} value @returns {value is [number, number, number]} */
function isPoint(value) {
  return Array.isArray(value) && value.length === 3
    && typeof value[0] === 'number' && Number.isFinite(value[0])
    && typeof value[1] === 'number' && Number.isFinite(value[1])
    && typeof value[2] === 'number' && Number.isFinite(value[2]);
}

/** @param {unknown} value @returns {value is string} */
const hasText = value => typeof value === 'string' && value.trim().length > 0;

/** @param {unknown} value @returns {value is RoomMaterialName} */
function isRoomMaterial(value) {
  return value === 'CURTAIN' || value === 'WOOD' || value === 'PLASTER'
    || value === 'STONE' || value === 'FELT' || value === 'GLASS';
}

/** @param {unknown} value @returns {value is StudioTemplateInstrument['kind']} */
function isSoundKind(value) {
  return value === 'MODEL' || value === 'QUARTET' || value === 'CUBE'
    || value === 'SAMPLE' || value === 'AUDIO' || value === 'STUDIO' || value === 'VOICE';
}

/** @param {unknown} value @returns {value is StudioTemplateQuartetSlot['kind']} */
function isQuartetSlotKind(value) {
  return value === 'MODEL' || value === 'CUBE' || value === 'SAMPLE' || value === 'STUDIO' || value === 'VOICE';
}

/**
 * @param {unknown} raw
 * @param {string} path
 * @returns {ConsoleHallPreset}
 */
function parseConsoleHall(raw, path) {
  const f = readFields(raw, path, 'Console hall');
  const mic = f.get('mic');
  const trim = f.get('trim');
  return {
    space: typeof f.get('space') === 'string' ? String(f.get('space')) : '',
    seconds: typeof f.get('seconds') === 'number' ? Number(f.get('seconds')) : 1,
    volume: typeof f.get('volume') === 'number' ? Number(f.get('volume')) : 1000,
    mic: isPoint(mic) ? [mic[0], mic[1], mic[2]] : [0, 0, 3],
    near: typeof f.get('near') === 'number' ? Number(f.get('near')) : 6,
    heard: typeof f.get('heard') === 'string' ? String(f.get('heard')) : '',
    ...(typeof trim === 'number' ? { trim } : {}),
  };
}

/**
 * @param {unknown} raw
 * @param {string} path
 * @returns {ConsolePreset}
 */
function parseConsolePreset(raw, path) {
  const f = readFields(raw, path, 'Console preset');
  const about = f.get('about');
  const era = f.get('era');
  const hall = f.get('hall');
  return {
    name: typeof f.get('name') === 'string' ? String(f.get('name')) : '',
    ...(typeof about === 'string' ? { about } : {}),
    ...(typeof era === 'string' ? { era } : {}),
    ...(isRecord(hall) ? { hall: parseConsoleHall(hall, `${path}.hall`) } : {}),
  };
}

/**
 * @param {unknown} raw
 * @param {string} path
 * @returns {MicEq}
 */
function parseMicEq(raw, path) {
  /** @type {MicEq} */
  const eq = {};
  if (!isRecord(raw)) return eq;
  const f = readFields(raw, path, 'Mic EQ');
  const cut = f.get('cut');
  if (typeof cut === 'number') eq.cut = cut;
  for (const band of /** @type {const} */ (['low', 'mid', 'high'])) {
    const vals = f.get(band);
    if (Array.isArray(vals)) {
      eq[band] = vals.filter(v => typeof v === 'number');
    }
  }
  return eq;
}

/**
 * @param {unknown} raw
 * @param {string} path
 * @returns {MicPreset}
 */
function parseMicPreset(raw, path) {
  const f = readFields(raw, path, 'Mic preset');
  const about = f.get('about');
  return {
    name: typeof f.get('name') === 'string' ? String(f.get('name')) : '',
    lean: typeof f.get('lean') === 'number' ? Number(f.get('lean')) : 0,
    eq: parseMicEq(f.get('eq'), `${path}.eq`),
    ...(typeof about === 'string' ? { about } : {}),
  };
}

/**
 * @param {unknown} raw
 * @param {string} path
 * @returns {LibraryItem}
 */
function parseLibraryItem(raw, path) {
  const f = readFields(raw, path, 'Library item');
  const kind = f.get('kind');
  const folder = f.get('folder');
  const tags = f.get('tags');
  return {
    id: typeof f.get('id') === 'string' ? String(f.get('id')) : '',
    name: typeof f.get('name') === 'string' ? String(f.get('name')) : '',
    ...(typeof kind === 'string' ? { kind } : {}),
    ...(typeof folder === 'string' ? { folder } : {}),
    ...(Array.isArray(tags) ? { tags: tags.map(String) } : {}),
  };
}

/**
 * @param {unknown} raw
 * @param {string} path
 * @returns {StudioTemplateQuartetSlot}
 */
function parseTemplateSlot(raw, path) {
  const f = readFields(raw, path, 'Quartet slot');
  const rawKind = f.get('kind');
  if (!isQuartetSlotKind(rawKind)) {
    throw new KitTypeError('UNKNOWN_VALUE', `${path}.kind`, `Invalid quartet slot kind "${String(rawKind)}".`);
  }
  const gain = f.get('gain');
  const transpose = f.get('transpose');
  const pan = f.get('pan');
  const mute = f.get('mute');
  return {
    kind: rawKind,
    ref: typeof f.get('ref') === 'string' ? String(f.get('ref')) : '',
    ...(typeof gain === 'number' ? { gain } : {}),
    ...(typeof transpose === 'number' ? { transpose } : {}),
    ...(typeof pan === 'number' ? { pan } : {}),
    ...(typeof mute === 'boolean' ? { mute } : {}),
  };
}

/**
 * @param {unknown} raw
 * @param {string} path
 * @returns {StudioTemplate}
 */
function parseStudioTemplate(raw, path) {
  const f = readFields(raw, path, 'Studio template');
  const roomF = readFields(f.get('room'), `${path}.room`, 'Template room');
  const matRaw = typeof roomF.get('material') === 'string' ? String(roomF.get('material')).toUpperCase() : '';
  const material = isRoomMaterial(matRaw) ? matRaw : 'WOOD';
  const dryRoom = roomF.get('dryRoom');
  const micPair = roomF.get('micPair');

  const rawInsts = f.get('instruments');
  /** @type {StudioTemplateInstrument[]} */
  const instruments = Array.isArray(rawInsts)
    ? rawInsts.map((entry, i) => {
        const ip = `${path}.instruments[${i}]`;
        const instF = readFields(entry, ip, `Instrument ${i}`);
        const rawKind = instF.get('kind');
        const kind = isSoundKind(rawKind) ? rawKind : 'MODEL';
        const seatRaw = instF.get('seat');
        /** @type {[number, number, number]} */
        const seat = isPoint(seatRaw) ? [seatRaw[0], seatRaw[1], seatRaw[2]] : [0, 0, 0];
        const preset = instF.get('preset');
        const role = instF.get('role');
        const qRaw = instF.get('quartet');
        /** @type {StudioTemplateInstrument['quartet']} */
        let quartet;
        if (isRecord(qRaw)) {
          const qF = readFields(qRaw, `${ip}.quartet`, 'Quartet');
          const slotsRaw = qF.get('slots');
          if (Array.isArray(slotsRaw) && slotsRaw.length === 4) {
            const blendRaw = qF.get('blend');
            const blendX = ownProp(blendRaw, 'x');
            const blendY = ownProp(blendRaw, 'y');
            /** @type {readonly [StudioTemplateQuartetSlot, StudioTemplateQuartetSlot, StudioTemplateQuartetSlot, StudioTemplateQuartetSlot]} */
            const slots = [
              parseTemplateSlot(slotsRaw[0], `${ip}.quartet.slots[0]`),
              parseTemplateSlot(slotsRaw[1], `${ip}.quartet.slots[1]`),
              parseTemplateSlot(slotsRaw[2], `${ip}.quartet.slots[2]`),
              parseTemplateSlot(slotsRaw[3], `${ip}.quartet.slots[3]`),
            ];
            quartet = {
              ...(typeof blendX === 'number' && typeof blendY === 'number' ? { blend: { x: blendX, y: blendY } } : {}),
              slots,
            };
          }
        }
        return {
          id: typeof instF.get('id') === 'string' ? String(instF.get('id')) : '',
          name: typeof instF.get('name') === 'string' ? String(instF.get('name')) : '',
          kind,
          ref: typeof instF.get('ref') === 'string' ? String(instF.get('ref')) : '',
          ...(typeof preset === 'string' ? { preset } : {}),
          mic: typeof instF.get('mic') === 'string' ? String(instF.get('mic')) : '',
          seat,
          ...(typeof role === 'string' ? { role } : {}),
          ...(quartet !== undefined ? { quartet } : {}),
        };
      })
    : [];

  const arrF = readFields(f.get('arrangement'), `${path}.arrangement`, 'Template arrangement');
  const meterRaw = arrF.get('meter');
  const meterNum = ownProp(meterRaw, 'num');
  const meterDen = ownProp(meterRaw, 'den');
  const rawSections = arrF.get('sections');
  const sections = Array.isArray(rawSections)
    ? rawSections.map((sec, i) => {
        const sf = readFields(sec, `${path}.arrangement.sections[${i}]`, `Section ${i}`);
        return {
          name: typeof sf.get('name') === 'string' ? String(sf.get('name')) : '',
          bars: typeof sf.get('bars') === 'number' ? Number(sf.get('bars')) : 4,
        };
      })
    : [];
  const about = f.get('about');
  const effects = f.get('effects');
  return {
    id: typeof f.get('id') === 'string' ? String(f.get('id')) : '',
    name: typeof f.get('name') === 'string' ? String(f.get('name')) : '',
    genre: typeof f.get('genre') === 'string' ? String(f.get('genre')) : '',
    ...(typeof about === 'string' ? { about } : {}),
    console: typeof f.get('console') === 'string' ? String(f.get('console')) : '',
    room: {
      width: typeof roomF.get('width') === 'number' ? Number(roomF.get('width')) : 8,
      depth: typeof roomF.get('depth') === 'number' ? Number(roomF.get('depth')) : 6,
      height: typeof roomF.get('height') === 'number' ? Number(roomF.get('height')) : 3,
      material,
      rt60: typeof roomF.get('rt60') === 'number' ? Number(roomF.get('rt60')) : 0.6,
      ...(typeof dryRoom === 'number' ? { dryRoom } : {}),
      ...(isPoint(micPair) ? { micPair: [micPair[0], micPair[1], micPair[2]] } : {}),
    },
    instruments,
    arrangement: {
      bpm: typeof arrF.get('bpm') === 'number' ? Number(arrF.get('bpm')) : 120,
      key: typeof arrF.get('key') === 'number' ? Number(arrF.get('key')) : 0,
      scale: typeof arrF.get('scale') === 'string' ? String(arrF.get('scale')) : 'MINOR',
      meter: {
        num: typeof meterNum === 'number' ? meterNum : 4,
        den: typeof meterDen === 'number' ? meterDen : 4,
      },
      sections,
    },
    ...(Array.isArray(effects) ? { effects: effects.map(String) } : {}),
  };
}

/**
 * Read console presets in display order from the workstation library. Returns fresh copies.
 * @returns {Promise<ConsolePreset[]>}
 */
export async function loadConsoles() {
  const data = await readJson(CONSOLES_URL);
  return Array.isArray(data) ? data.map((item, i) => parseConsolePreset(item, `consoles[${i}]`)) : [];
}

/**
 * Read microphone profiles, including polar patterns and EQ. Returns fresh copies.
 * @returns {Promise<MicPreset[]>}
 */
export async function loadMics() {
  const data = await readJson(MICS_URL);
  return Array.isArray(data) ? data.map((item, i) => parseMicPreset(item, `mics[${i}]`)) : [];
}

/**
 * Load ui/presets/library.json and index all items by canonical id (e.g. `patches:violin-model`).
 * Returns a fresh array and Map.
 * @returns {Promise<LibraryIndex>}
 */
export async function loadLibraryIndex() {
  const data = await readJson(LIBRARY_URL);
  const rawItems = ownProp(data, 'items');
  const items = Array.isArray(rawItems) ? rawItems.map((item, i) => parseLibraryItem(item, `library.items[${i}]`)) : [];
  /** @type {Map<string, LibraryItem>} */
  const byId = new Map();
  for (const item of items) {
    if (item.id) byId.set(item.id, item);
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
  if (!isRecord(tpl)) {
    return { ok: false, errors: ['Template must be an object'] };
  }
  for (const field of ['id', 'name', 'genre', 'console', 'room', 'instruments', 'arrangement']) {
    if (ownProp(tpl, field) == null) errors.push(`Missing required field: ${field}`);
  }

  for (const field of ['id', 'name', 'genre', 'console']) {
    const val = ownProp(tpl, field);
    if (val != null && !hasText(val)) errors.push(`${field} must be a non-empty string`);
  }
  for (const field of ['room', 'arrangement']) {
    const val = ownProp(tpl, field);
    if (val != null && !isRecord(val)) {
      errors.push(`${field} must be an object`);
    }
  }
  const rawInstruments = ownProp(tpl, 'instruments');
  if (rawInstruments != null && !Array.isArray(rawInstruments)) errors.push('instruments must be an array');

  const safeCtx = ctx && typeof ctx === 'object' ? ctx : {};
  if (Array.isArray(safeCtx.consoles)) {
    const consoleNames = new Set(safeCtx.consoles.map(c => c.name));
    const consoleVal = ownProp(tpl, 'console');
    if (typeof consoleVal === 'string' && consoleVal && !consoleNames.has(consoleVal)) {
      errors.push(`Unknown console "${consoleVal}" (not in ui/presets/consoles.json)`);
    }
  }

  /**
   * @param {ReadonlyMap<string, LibraryItem> | Readonly<Record<string, LibraryItem>>} lib
   * @returns {lib is ReadonlyMap<string, LibraryItem>}
   */
  const isLibMap = lib => lib instanceof Map;
  const micNames = Array.isArray(safeCtx.mics) ? new Set(safeCtx.mics.map(m => m.name)) : null;
  /** @param {string} ref @returns {LibraryItem | undefined} */
  const lookupLib = ref => {
    const lib = safeCtx.libraryById;
    if (!lib) return undefined;
    if (isLibMap(lib)) return lib.get(ref);
    return Object.hasOwn(lib, ref) ? lib[ref] : undefined;
  };

  const rawRoom = ownProp(tpl, 'room');
  const hasRoom = isRecord(rawRoom);
  if (hasRoom) {
    /** @type {readonly [string, number, number][]} */
    const dims = [
      ['width', ROOM_LIMITS.minWidth, ROOM_LIMITS.maxWidth],
      ['depth', ROOM_LIMITS.minDepth, ROOM_LIMITS.maxDepth],
      ['height', ROOM_LIMITS.minHeight, ROOM_LIMITS.maxHeight],
    ];
    for (const [dimension, min, max] of dims) {
      const val = ownProp(rawRoom, dimension);
      if (typeof val !== 'number' || !Number.isFinite(val) || val < min || val > max) {
        errors.push(`room.${dimension} must be ${min}..${max} m`);
      }
    }
    const rawMat = ownProp(rawRoom, 'material');
    const matKey = typeof rawMat === 'string' ? rawMat.toUpperCase() : '';
    if (!isRoomMaterial(matKey)) {
      errors.push(`Unknown room.material "${String(rawMat)}" (expected one of ${Object.keys(ROOM_MATERIALS).join(', ')})`);
    }
    const rawMicPair = ownProp(rawRoom, 'micPair');
    if (rawMicPair != null && !isPoint(rawMicPair)) {
      errors.push('room.micPair must be [x, y, z] in metres');
    }
  }

  if (Array.isArray(rawInstruments)) {
    if (!rawInstruments.length) errors.push('instruments must contain at least one seated instrument');
    const ids = new Set();
    const roomW = hasRoom ? ownProp(rawRoom, 'width') : undefined;
    const roomD = hasRoom ? ownProp(rawRoom, 'depth') : undefined;
    const roomH = hasRoom ? ownProp(rawRoom, 'height') : undefined;
    for (const rawInst of rawInstruments) {
      const id = ownProp(rawInst, 'id');
      const name = ownProp(rawInst, 'name');
      const kind = ownProp(rawInst, 'kind');
      if (!isRecord(rawInst) || !hasText(id) || !hasText(name) || !hasText(kind)) {
        errors.push(`Instrument entry missing id, name, or kind: ${JSON.stringify(rawInst)}`);
        continue;
      }
      if (ids.has(id)) errors.push(`Duplicate instrument id: ${id}`);
      ids.add(id);
      const ref = ownProp(rawInst, 'ref');
      if (!hasText(ref)) errors.push(`Instrument "${id}" needs a library ref`);
      if (!isSoundKind(kind)) {
        errors.push(`Instrument "${id}" has invalid kind "${kind}" (expected one of ${SOUND_KINDS.join(', ')})`);
      }
      const role = ownProp(rawInst, 'role');
      if (role != null && !VALID_ROLES.has(String(role).toUpperCase())) {
        errors.push(`Instrument "${id}" has invalid role "${String(role)}"`);
      }
      const mic = ownProp(rawInst, 'mic');
      if (typeof mic === 'string' && mic && micNames && !micNames.has(mic)) {
        errors.push(`Instrument "${id}" uses unknown mic "${mic}"`);
      }
      const preset = ownProp(rawInst, 'preset');
      if (safeCtx.libraryById && hasText(ref)) {
        const entry = lookupLib(ref);
        if (!entry) {
          errors.push(`Instrument "${id}" ref "${ref}" not found in ui/presets/library.json`);
        } else if (typeof preset === 'string' && preset && entry.name !== preset) {
          errors.push(`Instrument "${id}" preset "${preset}" does not match library name "${entry.name}" for "${ref}"`);
        }
      }
      const qObj = ownProp(rawInst, 'quartet');
      if (qObj != null) {
        const slots = isRecord(qObj) ? ownProp(qObj, 'slots') : undefined;
        if (!Array.isArray(slots) || slots.length !== 4) {
          errors.push(`Instrument "${id}" quartet.slots must have exactly 4 entries`);
        } else {
          for (const [si, rawSlot] of slots.entries()) {
            const skind = ownProp(rawSlot, 'kind');
            const sref = ownProp(rawSlot, 'ref');
            if (!isQuartetSlotKind(skind)) {
              errors.push(`Instrument "${id}" quartet slot ${si} has invalid kind "${String(skind)}"`);
            }
            if (safeCtx.libraryById && (typeof sref !== 'string' || !lookupLib(sref))) {
              errors.push(`Instrument "${id}" quartet slot ${si} ref "${String(sref)}" not found in ui/presets/library.json`);
            }
          }
        }
      }
      const seat = ownProp(rawInst, 'seat');
      if (!isPoint(seat)) {
        errors.push(`Instrument "${id}" seat must be [x, y, z] in metres`);
      } else if (typeof roomW === 'number' && typeof roomD === 'number' && typeof roomH === 'number') {
        const [x, y, z] = seat;
        if (Math.abs(x) > roomW / 2 || y < 0 || y > roomD || z < 0 || z > roomH) {
          errors.push(`Instrument "${id}" seat [${x}, ${y}, ${z}] lies outside room bounds (${roomW}x${roomD}x${roomH} m)`);
        }
      }
    }
  }

  const rawArr = ownProp(tpl, 'arrangement');
  if (isRecord(rawArr)) {
    const bpm = ownProp(rawArr, 'bpm');
    if (typeof bpm !== 'number' || !Number.isFinite(bpm) || !(bpm >= 30 && bpm <= 300)) {
      errors.push('arrangement.bpm must be 30..300');
    }
    const meter = ownProp(rawArr, 'meter');
    const num = ownProp(meter, 'num');
    const den = ownProp(meter, 'den');
    if (![num, den].every(v => typeof v === 'number' && Number.isInteger(v) && v > 0)) {
      errors.push('arrangement.meter must be { num, den }');
    }
    const sections = ownProp(rawArr, 'sections');
    if (!Array.isArray(sections) || !sections.length) {
      errors.push('arrangement.sections must contain at least one section');
    } else {
      for (const [i, rawSec] of sections.entries()) {
        const secName = ownProp(rawSec, 'name');
        const secBars = ownProp(rawSec, 'bars');
        if (!isRecord(rawSec) || !hasText(secName) || typeof secBars !== 'number' || !Number.isInteger(secBars) || secBars <= 0) {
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
      import('node:fs/promises'),
      import('node:path'),
      import('node:url'),
    ]);
    let files;
    try {
      files = await fsMod.readdir(dir);
    } catch (error) {
      if (errorCode(error) === 'ENOENT') return [];
      throw error;
    }
    const loaded = await Promise.all(
      files.filter(f => f.endsWith('.json') && f !== 'index.json').sort()
        .map(file => readJson(urlMod.pathToFileURL(pathMod.join(dir, file))).then(data => parseStudioTemplate(data, file)))
    );
    return loaded;
  }
  const index = await readJson(TEMPLATES_INDEX_URL);
  const entries = Array.isArray(index) ? index : [];
  const loaded = await Promise.all(
    entries.map((raw, i) => {
      const file = ownProp(raw, 'file');
      const id = ownProp(raw, 'id');
      const target = typeof file === 'string' && file ? file : `${String(id ?? '')}.json`;
      return readJson(new URL(target, TEMPLATES_DIR_URL)).then(data => parseStudioTemplate(data, `templates[${i}]`));
    })
  );
  return loaded;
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
      import('node:path'),
      import('node:url'),
    ]);
    source = urlMod.pathToFileURL(pathMod.join(dir, `${clean}.json`));
  }
  const data = await optionalAsset(source, readJson, null);
  return data === null ? null : parseStudioTemplate(data, clean);
}

/**
 * Convert a Studio Template into executable, zero-warning Stellate SPL matching ui/spl/commands.json.
 * Sets song metadata, adds every track with its preset/rack/drone, role, mic, and seated pan,
 * applies the console, configures the 3D acoustic room, and lays out arrangement sections.
 * @param {StudioTemplate} tpl
 * @returns {string}
 */
export function templateToSpl(tpl) {
  assertObject(tpl, 'tpl', 'Studio template');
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
