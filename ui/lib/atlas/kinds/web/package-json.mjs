// Reads package.json: identity, scripts, dependencies, exports, and engines. MIT
import { clean, count, isList, isNames, namesIn, parseJson, resolveRel, under } from '../shared/util.mjs';

/** @import { Data, Fact, Fields, Part, Read } from '../shared/util.mjs' */

/** Format an author field (string or { name }) cleanly.
 * @param {Data | undefined} a
 * @returns {string} */
function authorOf(a) {
  if (typeof a === 'string') {
    const trimmed = clean(a.replace(/<[^>]*>/g, '').replace(/\([^)]*\)/g, ''));
    return trimmed || clean(a);
  }
  const called = under(a, 'name');
  return typeof called === 'string' ? clean(called) : '';
}

/** Extract a concise target string from a package.json exports entry.
 * @param {Data} v
 * @returns {string} */
function exportTarget(v) {
  if (typeof v === 'string') return v;
  const ways = namesIn(v);
  if (!ways) return '';
  for (const k of ['import', 'default', 'require', 'browser', 'node', 'types']) {
    const way = ways[k];
    if (typeof way === 'string') return way;
  }
  return Object.values(ways).find(x => typeof x === 'string') || '';
}

/** Build a dependency table part if non-empty.
 * @param {string} title
 * @param {Data | undefined} obj
 * @returns {Part | null} */
function depPart(title, obj) {
  if (!isNames(obj)) return null;
  const rows = Object.entries(obj)
    .filter(([, v]) => typeof v === 'string')
    .map(([k, v]) => [clean(k), clean(String(v))]);
  if (!rows.length) return null;
  return { name: title, table: { names: ['Package', 'Version'], rows } };
}

/** @type {Read} */
export function read({ text, name, path }) {
  const got = parseJson(text);
  if (!isNames(got)) return null;
  /** @type {Fields<'name' | 'description' | 'version' | 'license' | 'private' | 'type' | 'main' | 'module' | 'exports'
   *   | 'engines' | 'author' | 'scripts' | 'dependencies' | 'devDependencies' | 'peerDependencies'
   *   | 'optionalDependencies' | 'bin' | 'workspaces'>} */
  const pkg = got;
  const keys = ['name', 'version', 'scripts', 'dependencies', 'devDependencies', 'exports', 'workspaces'];
  if (!keys.some(k => pkg[k] !== undefined)) return null;

  const title = typeof pkg.name === 'string' && clean(pkg.name) ? clean(pkg.name) : name;
  const about = typeof pkg.description === 'string' ? clean(pkg.description) : '';
  /** @type {Fact[]} */
  const facts = [];
  if (typeof pkg.version === 'string' && clean(pkg.version)) facts.push(['Version', clean(pkg.version)]);
  if (typeof pkg.license === 'string' && clean(pkg.license)) facts.push(['License', clean(pkg.license)]);
  if (pkg.private === true) facts.push(['Private', 'Yes']);
  if (typeof pkg.type === 'string' && clean(pkg.type)) facts.push(['Modules', clean(pkg.type)]);
  const entry = typeof pkg.main === 'string' ? clean(pkg.main)
    : typeof pkg.module === 'string' ? clean(pkg.module)
    : typeof pkg.exports === 'string' ? clean(pkg.exports) : '';
  if (entry) {
    const linked = resolveRel(path, entry);
    facts.push(linked ? ['Entry', entry, linked] : ['Entry', entry]);
  }
  const node = under(pkg.engines, 'node');
  if (typeof node === 'string') facts.push(['Node', clean(node)]);
  const author = authorOf(pkg.author);
  if (author) facts.push(['Author', author]);

  /** @type {Part[]} */
  const parts = [];
  if (isNames(pkg.scripts)) {
    const scripts = Object.entries(pkg.scripts)
      .filter(([k, v]) => clean(k) && typeof v === 'string' && clean(v))
      .map(([k, v]) => [clean(k), clean(String(v))]);
    if (scripts.length) {
      parts.push({ name: 'Scripts', table: { names: ['Script', 'Command'], rows: scripts } });
    }
  }
  const deps = depPart('Dependencies', pkg.dependencies);
  if (deps) parts.push(deps);
  const devDeps = depPart('Dev dependencies', pkg.devDependencies);
  if (devDeps) parts.push(devDeps);
  const peerDeps = depPart('Peer dependencies', pkg.peerDependencies);
  if (peerDeps) parts.push(peerDeps);
  const optDeps = depPart('Optional dependencies', pkg.optionalDependencies);
  if (optDeps) parts.push(optDeps);

  if (isNames(pkg.exports)) {
    /** @type {Fact[]} */
    const ex = [];
    for (const [k, v] of Object.entries(pkg.exports)) {
      const target = exportTarget(v);
      if (!clean(k) || !target) continue;
      const linked = resolveRel(path, target);
      ex.push(linked ? [clean(k), target, linked] : [clean(k), target]);
    }
    if (ex.length) parts.push({ name: 'Exports', facts: ex });
  }

  if (pkg.bin) {
    /** @type {Fact[]} */
    const bins = [];
    if (typeof pkg.bin === 'string') {
      const linked = resolveRel(path, pkg.bin);
      bins.push(linked ? [title, clean(pkg.bin), linked] : [title, clean(pkg.bin)]);
    } else if (isNames(pkg.bin)) {
      for (const [k, v] of Object.entries(pkg.bin)) {
        if (typeof v !== 'string' || !clean(k)) continue;
        const linked = resolveRel(path, v);
        bins.push(linked ? [clean(k), clean(v), linked] : [clean(k), clean(v)]);
      }
    }
    if (bins.length) parts.push({ name: 'Commands', facts: bins });
  }

  const listed = under(pkg.workspaces, 'packages');
  const ws = isList(pkg.workspaces) ? pkg.workspaces
    : (isList(listed) ? listed : []);
  const wsList = ws.filter(x => typeof x === 'string').map(clean).filter(Boolean);
  if (wsList.length) parts.push({ name: 'Workspaces', list: wsList });

  if (!facts.length && !parts.length && !about) return null;
  if (!facts.length && parts.length) {
    facts.push(['Sections', count(parts.length, 'section')]);
  }
  return { name: title, ...(about ? { about } : {}), facts, parts };
}
