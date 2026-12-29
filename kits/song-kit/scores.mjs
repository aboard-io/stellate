// Stellate 88 SongKit — Classic Notation Score Catalog (Universal browser + Node ESM).
// Zero static node:* imports; loads ui/spl/scores/index.json via fetch() in browsers or lazy node:fs in Node.
import { isNode, readText, readJson, optionalAsset } from '../shared/assets.mjs';
import { KitError, KitTypeError } from '../shared/errors.mjs';
import { assertRecord } from '../shared/validate.mjs';

/**
 * @typedef {import('./scores.d.ts').ScoreEntry} ScoreEntry
 * @typedef {import('./scores.d.ts').ScoreFilter} ScoreFilter
 */

const NODE_FS = 'node:fs/promises';
const NODE_PATH = 'node:path';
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
 * List public-domain classical notation scores with full metadata from ui/spl/scores/index.json.
 * Returns a fresh array of score copies.
 * @param {ScoreFilter} [opts={}]
 * @returns {Promise<ScoreEntry[]>}
 */
export async function listScores(opts = {}) {
  const safeOpts = opts === undefined ? {} : assertRecord(opts, 'opts', 'Score filter');
  for (const key of ['dir', 'composer', 'family', 'match']) {
    if (safeOpts[key] !== undefined && typeof safeOpts[key] !== 'string') {
      throw new KitTypeError('INVALID_TYPE', `opts.${key}`, `opts.${key} must be a string.`);
    }
  }
  const dir = typeof safeOpts['dir'] === 'string' && safeOpts['dir'] ? safeOpts['dir'] : undefined;

  /** @type {ScoreEntry[]} */
  let items;
  if (dir) {
    if (!isNode) {
      throw new KitError('UNSUPPORTED_ENV', 'opts.dir', 'listScores({ dir }) is only supported in Node.');
    }
    const [fsMod, pathMod] = await Promise.all([
      /** @type {Promise<{ readdir(p: string, o: { withFileTypes: true }): Promise<Array<{ name: string; isFile(): boolean }>> }>} */ (import(NODE_FS)),
      /** @type {Promise<{ join(...p: string[]): string }>} */ (import(NODE_PATH)),
    ]);
    let entries;
    try {
      entries = await fsMod.readdir(dir, { withFileTypes: true });
    } catch (error) {
      const code = typeof error === 'object' && error !== null ? /** @type {{ code?: unknown }} */ (error).code : undefined;
      if (code === 'ENOENT') return [];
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
    items = list.map(rawEntry => {
      const entry = /** @type {ScoreEntry} */ (rawEntry);
      return {
        ...entry,
        file: `${entry.id}.spl`,
        path: `ui/spl/scores/${entry.id}.spl`,
      };
    });
  }

  const composerFilter = typeof safeOpts['composer'] === 'string' ? safeOpts['composer'].toLowerCase().trim() : '';
  const familyFilter = typeof safeOpts['family'] === 'string' ? safeOpts['family'].toLowerCase().trim() : '';
  const matchFilter = typeof safeOpts['match'] === 'string' ? safeOpts['match'].toLowerCase().trim() : '';
  return items.filter(it => {
    if (composerFilter && !String(it.composer || '').toLowerCase().includes(composerFilter)) return false;
    if (familyFilter && !String(it.family || '').toLowerCase().includes(familyFilter)) return false;
    if (matchFilter && !(String(it.id || '') + ' ' + String(it.title || '') + ' ' + String(it.composer || '')).toLowerCase().includes(matchFilter)) return false;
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
  const safeOpts = opts === undefined ? {} : assertRecord(opts, 'opts', 'Score options');
  if (safeOpts['dir'] !== undefined && typeof safeOpts['dir'] !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'opts.dir', 'opts.dir must be a string.');
  }
  const clean = id.replace(/\.spl$/, '');
  if (!clean || /[\\/]/.test(clean) || clean === '.' || clean === '..') return null;
  let source = new URL(`${encodeURIComponent(clean)}.spl`, SCORES_BASE_URL);
  const dir = typeof safeOpts['dir'] === 'string' && safeOpts['dir'] ? safeOpts['dir'] : undefined;
  if (dir) {
    if (!isNode) {
      throw new KitError('UNSUPPORTED_ENV', 'opts.dir', 'readScoreSource({ dir }) is only supported in Node.');
    }
    const [pathMod, urlMod] = await Promise.all([
      /** @type {Promise<{ join(...p: string[]): string }>} */ (import(NODE_PATH)),
      /** @type {Promise<{ pathToFileURL(p: string): URL }>} */ (import('node:url')),
    ]);
    source = urlMod.pathToFileURL(pathMod.join(dir, `${clean}.spl`));
  }
  return optionalAsset(source, readText, null);
}
