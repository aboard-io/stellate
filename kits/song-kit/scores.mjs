// Stellate 88 SongKit — Classic Notation Score Catalog (Universal browser + Node ESM).
// Zero static node:* imports; loads ui/spl/scores/index.json via fetch() in browsers or lazy node:fs in Node.
const IS_NODE = typeof process !== 'undefined' && !!process.versions?.node;
const NODE_FS = 'node:fs';
const NODE_PATH = 'node:path';
const SCORES_BASE_URL = new URL('../../ui/spl/scores/', import.meta.url);
const SCORES_INDEX_URL = new URL('../../ui/spl/scores/index.json', import.meta.url);

async function readText(url) {
  if (IS_NODE) {
    const fs = await import(NODE_FS);
    return fs.readFileSync(url, 'utf8');
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
  return res.text();
}

async function readJson(url) {
  return JSON.parse(await readText(url));
}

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
    if (!IS_NODE) throw new Error('listScores({ dir }) is only supported in Node');
    const [fs, path] = await Promise.all([import(NODE_FS), import(NODE_PATH)]);
    if (!fs.existsSync(opts.dir)) return [];
    items = fs
      .readdirSync(opts.dir)
      .filter(f => f.endsWith('.spl'))
      .sort()
      .map(file => {
        const id = file.replace(/\.spl$/, '');
        const parts = id.split('-');
        return {
          id,
          file,
          path: `ui/spl/scores/${file}`,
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
  const groups = {};
  for (const item of await listScores(opts)) {
    const key = item.composer || 'traditional';
    (groups[key] ||= []).push(item);
  }
  return groups;
}

/** Read one score's SPL source text by id (returns null when missing). */
export async function readScoreSource(id, opts = {}) {
  const clean = String(id || '').replace(/\.spl$/, '').replace(/^\/+/, '');
  if (!clean || clean.includes('..')) return null;
  if (opts.dir) {
    if (!IS_NODE) throw new Error('readScoreSource({ dir }) is only supported in Node');
    const [fs, path] = await Promise.all([import(NODE_FS), import(NODE_PATH)]);
    const full = path.join(opts.dir, `${clean}.spl`);
    return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null;
  }
  try {
    return await readText(new URL(`${clean}.spl`, SCORES_BASE_URL));
  } catch {
    return null;
  }
}
