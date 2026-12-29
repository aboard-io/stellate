// Stellate 88 SongKit — Classic Notation Score Catalog (Universal browser + Node ESM).
// Zero static node:* imports; loads ui/spl/scores/index.json via fetch() in browsers or lazy node:fs in Node.
import { isNode, readText, readJson, optionalAsset } from '../shared/assets.mjs';

const NODE_FS = 'node:fs/promises';
const NODE_PATH = 'node:path';
const SCORES_BASE_URL = new URL('../../ui/spl/scores/', import.meta.url);
const SCORES_INDEX_URL = new URL('../../ui/spl/scores/index.json', import.meta.url);

const titleize = slug =>
  String(slug)
    .replace(/\.spl$/, '')
    .split('-')
    .filter(Boolean)
    .map(w => w[0].toUpperCase() + w.slice(1))
    .join(' ');

/**
 * List public-domain classical notation scores with full metadata from ui/spl/scores/index.json.
 * @param {{ dir?: string, composer?: string, family?: string, match?: string }} [opts]
 */
export async function listScores(opts = {}) {
  let items;
  if (opts.dir) {
    if (!isNode) throw new Error('listScores({ dir }) is only supported in Node');
    const [fs, path] = await Promise.all([import(NODE_FS), import(NODE_PATH)]);
    let entries;
    try {
      entries = await fs.readdir(opts.dir, { withFileTypes: true });
    } catch (error) {
      if (error.code === 'ENOENT') return [];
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
          path: path.join(opts.dir, file),
          composer: parts.length > 1 ? parts[0] : 'traditional',
          title: titleize(id),
        };
      });
  } else {
    const raw = await readJson(SCORES_INDEX_URL);
    items = (Array.isArray(raw) ? raw : []).map(entry => ({
      ...entry,
      file: `${entry.id}.spl`,
      path: `ui/spl/scores/${entry.id}.spl`,
    }));
  }

  const composerFilter = (opts.composer || '').toLowerCase().trim();
  const familyFilter = (opts.family || '').toLowerCase().trim();
  const matchFilter = (opts.match || '').toLowerCase().trim();
  return items.filter(it => {
    if (composerFilter && !String(it.composer || '').toLowerCase().includes(composerFilter)) return false;
    if (familyFilter && !String(it.family || '').toLowerCase().includes(familyFilter)) return false;
    if (matchFilter && !(String(it.id || '') + ' ' + String(it.title || '') + ' ' + String(it.composer || '')).toLowerCase().includes(matchFilter)) return false;
    return true;
  });
}

/** Group scores by composer for Library/Sight browsing. */
export async function groupScoresByComposer(opts = {}) {
  /** @type {Record<string, any[]>} */
  const groups = Object.create(null);
  for (const item of await listScores(opts)) {
    const key = item.composer || 'traditional';
    (groups[key] ||= []).push(item);
  }
  return groups;
}

/** Read one score's SPL source text by id (returns null when missing). */
export async function readScoreSource(id, opts = {}) {
  const clean = String(id || '').replace(/\.spl$/, '');
  if (!clean || /[\\/]/.test(clean)) return null;
  let source = new URL(`${encodeURIComponent(clean)}.spl`, SCORES_BASE_URL);
  if (opts.dir) {
    if (!isNode) throw new Error('readScoreSource({ dir }) is only supported in Node');
    const [path, url] = await Promise.all([import(NODE_PATH), import('node:url')]);
    source = url.pathToFileURL(path.join(opts.dir, `${clean}.spl`));
  }
  return optionalAsset(source, readText);
}
