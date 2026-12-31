// Stellate 88 SongKit — Classic Notation Score Catalog (Universal browser + Node ESM).
// Zero static node:* imports; loads ui/spl/scores/index.json via fetch() in browsers or lazy node:fs in Node.
import { isNode, readText, readJson, optionalAsset } from '../shared/assets.mjs';
import { KitError, KitTypeError } from '../shared/errors.mjs';
import { errorCode, readFields, readOptionalFields } from '../shared/validate.mjs';

/**
 * @typedef {import('./scores.d.ts').ScoreEntry} ScoreEntry
 * @typedef {import('./scores.d.ts').ScoreFilter} ScoreFilter
 */

const SCORES_BASE_URL = new URL('../../ui/spl/scores/', import.meta.url);
const SCORES_INDEX_URL = new URL('../../ui/spl/scores/index.json', import.meta.url);

/**
 * @param {string} slug
 * @returns {string}
 */
const titleize = slug =>
  slug
    .replace(/\.spl$/, '')
    .split('-')
    .filter(Boolean)
    .map(w => (w[0] ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');

/**
 * Validate and build a ScoreEntry from parsed index JSON.
 * @param {unknown} raw
 * @param {string} path
 * @returns {ScoreEntry}
 */
function parseScoreEntry(raw, path) {
  const f = readFields(raw, path, 'Score entry');
  const id = typeof f.get('id') === 'string' ? String(f.get('id')) : '';
  const composer = typeof f.get('composer') === 'string' ? String(f.get('composer')) : 'traditional';
  const title = typeof f.get('title') === 'string' ? String(f.get('title')) : titleize(id);
  const family = f.get('family');
  const year = f.get('year');
  const bpm = f.get('bpm');
  const key = f.get('key');
  const scale = f.get('scale');
  const meter = f.get('meter');
  const bars = f.get('bars');
  const tracks = f.get('tracks');
  const length = f.get('length');
  const about = f.get('about');
  const licence = f.get('licence');
  const credit = f.get('credit');
  const source = f.get('source');
  const instruments = f.get('instruments');
  const level = f.get('level');
  const tags = f.get('tags');
  return {
    id,
    file: `${id}.spl`,
    path: `ui/spl/scores/${id}.spl`,
    composer,
    title,
    ...(typeof year === 'string' ? { year } : {}),
    ...(typeof family === 'string' ? { family } : {}),
    ...(typeof bpm === 'number' ? { bpm } : {}),
    ...(typeof key === 'string' ? { key } : {}),
    ...(typeof scale === 'string' ? { scale } : {}),
    ...(typeof meter === 'string' ? { meter } : {}),
    ...(typeof bars === 'number' ? { bars } : {}),
    ...(typeof tracks === 'number' ? { tracks } : {}),
    ...(typeof length === 'string' ? { length } : {}),
    ...(typeof about === 'string' ? { about } : {}),
    ...(typeof licence === 'string' ? { licence } : {}),
    ...(typeof credit === 'string' ? { credit } : {}),
    ...(typeof source === 'string' ? { source } : {}),
    ...(typeof instruments === 'string' ? { instruments } : {}),
    ...(typeof level === 'string' ? { level } : {}),
    ...(typeof tags === 'string' ? { tags } : {}),
  };
}

/**
 * List public-domain classical notation scores with full metadata from ui/spl/scores/index.json.
 * Returns a fresh array of score copies.
 * @param {ScoreFilter} [opts={}]
 * @returns {Promise<ScoreEntry[]>}
 */
export async function listScores(opts = {}) {
  const safeOpts = readOptionalFields(opts, 'opts', 'Score filter');
  for (const key of ['dir', 'composer', 'family', 'instrument', 'level', 'tag', 'match']) {
    const val = safeOpts.get(key);
    if (val !== undefined && typeof val !== 'string') {
      throw new KitTypeError('INVALID_TYPE', `opts.${key}`, `opts.${key} must be a string.`);
    }
  }
  const rawDir = safeOpts.get('dir');
  const dir = typeof rawDir === 'string' && rawDir ? rawDir : undefined;

  /** @type {ScoreEntry[]} */
  let items;
  if (dir) {
    if (!isNode) {
      throw new KitError('UNSUPPORTED_ENV', 'opts.dir', 'listScores({ dir }) is only supported in Node.');
    }
    const [fsMod, pathMod] = await Promise.all([
      import('node:fs/promises'),
      import('node:path'),
    ]);
    let entries;
    try {
      entries = await fsMod.readdir(dir, { withFileTypes: true });
    } catch (error) {
      if (errorCode(error) === 'ENOENT') return [];
      throw error;
    }
    items = entries
      .filter(entry => entry.isFile() && entry.name.endsWith('.spl'))
      .map(entry => entry.name)
      .sort()
      .map(file => {
        const id = file.replace(/\.spl$/, '');
        const parts = id.split('-');
        return {
          id,
          file,
          path: pathMod.join(dir, file),
          composer: parts.length > 1 && parts[0] ? parts[0] : 'traditional',
          title: titleize(id),
        };
      });
  } else {
    const raw = await readJson(SCORES_INDEX_URL);
    const list = Array.isArray(raw) ? raw : [];
    items = list.map((rawEntry, i) => parseScoreEntry(rawEntry, `scores[${i}]`));
  }

  const rawComposer = safeOpts.get('composer');
  const rawFamily = safeOpts.get('family');
  const rawInstrument = safeOpts.get('instrument');
  const rawLevel = safeOpts.get('level');
  const rawTag = safeOpts.get('tag');
  const rawMatch = safeOpts.get('match');
  const composerFilter = typeof rawComposer === 'string' ? rawComposer.toLowerCase().trim() : '';
  const familyFilter = typeof rawFamily === 'string' ? rawFamily.toLowerCase().trim() : '';
  const instrumentFilter = typeof rawInstrument === 'string' ? rawInstrument.toLowerCase().trim() : '';
  const levelFilter = typeof rawLevel === 'string' ? rawLevel.toLowerCase().trim() : '';
  const tagFilter = typeof rawTag === 'string' ? rawTag.toLowerCase().trim() : '';
  const matchFilter = typeof rawMatch === 'string' ? rawMatch.toLowerCase().trim() : '';
  return items.filter(it => {
    if (composerFilter && !String(it.composer || '').toLowerCase().includes(composerFilter)) return false;
    if (familyFilter && !String(it.family || '').toLowerCase().includes(familyFilter)) return false;
    if (instrumentFilter && !String(it.instruments || '').toLowerCase().includes(instrumentFilter)) return false;
    if (levelFilter && !String(it.level || '').toLowerCase().includes(levelFilter)) return false;
    if (tagFilter && !String(it.tags || '').toLowerCase().includes(tagFilter)) return false;
    if (matchFilter && !(String(it.id || '') + ' ' + String(it.title || '') + ' ' + String(it.composer || '') + ' ' + String(it.instruments || '') + ' ' + String(it.tags || '')).toLowerCase().includes(matchFilter)) return false;
    return true;
  });
}

/**
 * Group scores by composer for Library/Sight browsing. Returns a fresh null-prototype map.
 * @param {ScoreFilter} [opts={}]
 * @returns {Promise<Record<string, ScoreEntry[]>>}
 */
export async function groupScoresByComposer(opts = {}) {
  /** @type {Record<string, ScoreEntry[]>} */
  const groups = Object.create(null);
  for (const item of await listScores(opts)) {
    const key = item.composer || 'traditional';
    const bucket = groups[key];
    if (bucket) bucket.push(item);
    else groups[key] = [item];
  }
  return groups;
}

/**
 * Read one score's SPL source text by id (returns null when missing).
 * @param {string} id
 * @param {{ readonly dir?: string }} [opts={}]
 * @returns {Promise<string | null>}
 */
export async function readScoreSource(id, opts = {}) {
  if (typeof id !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'id', 'Score id must be a string.');
  }
  const safeOpts = readOptionalFields(opts, 'opts', 'Score options');
  const rawDir = safeOpts.get('dir');
  if (rawDir !== undefined && typeof rawDir !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'opts.dir', 'opts.dir must be a string.');
  }
  const clean = id.replace(/\.spl$/, '');
  if (!clean || /[\\/]/.test(clean) || clean === '.' || clean === '..') return null;
  let source = new URL(`${encodeURIComponent(clean)}.spl`, SCORES_BASE_URL);
  const dir = typeof rawDir === 'string' && rawDir ? rawDir : undefined;
  if (dir) {
    if (!isNode) {
      throw new KitError('UNSUPPORTED_ENV', 'opts.dir', 'readScoreSource({ dir }) is only supported in Node.');
    }
    const [pathMod, urlMod] = await Promise.all([
      import('node:path'),
      import('node:url'),
    ]);
    source = urlMod.pathToFileURL(pathMod.join(dir, `${clean}.spl`));
  }
  return optionalAsset(source, readText, null);
}
