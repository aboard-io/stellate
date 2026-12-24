// Reads package.json: identity, scripts, dependencies, exports, and engines. MIT
import { clean, count, parseJson, resolveRel } from '../shared/util.mjs';

/** Format an author field (string or { name }) cleanly.
 * @param {any} a
 * @returns {string} */
function authorOf(a) {
  if (typeof a === 'string') {
    const trimmed = clean(a.replace(/<[^>]*>/g, '').replace(/\([^)]*\)/g, ''));
    return trimmed || clean(a);
  }
  if (a && typeof a === 'object' && typeof a.name === 'string') return clean(a.name);
  return '';
}

/** Extract a concise target string from a package.json exports entry.
 * @param {any} v
 * @returns {string} */
function exportTarget(v) {
  if (typeof v === 'string') return v;
  if (!v || typeof v !== 'object') return '';
  for (const k of ['import', 'default', 'require', 'browser', 'node', 'types']) {
    if (typeof v[k] === 'string') return v[k];
  }
  const first = Object.values(v).find(x => typeof x === 'string');
  return typeof first === 'string' ? first : '';
}

/** Build a dependency table part if non-empty.
 * @param {string} title
 * @param {any} obj
 * @returns {any} */
function depPart(title, obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const rows = Object.entries(obj)
    .filter(([, v]) => typeof v === 'string')
    .map(([k, v]) => [clean(k), clean(String(v))]);
  if (!rows.length) return null;
  return { name: title, table: { names: ['Package', 'Version'], rows } };
}

/** @param {{ text: string, name: string, path: string }} file */
export function read({ text, name, path }) {
  const pkg = parseJson(text);
  if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) return null;
  const keys = ['name', 'version', 'scripts', 'dependencies', 'devDependencies', 'exports', 'workspaces'];
  if (!keys.some(k => pkg[k] !== undefined)) return null;

  const title = typeof pkg.name === 'string' && clean(pkg.name) ? clean(pkg.name) : name;
  const about = typeof pkg.description === 'string' ? clean(pkg.description) : '';
  /** @type {Array<[string, string, string?]>} */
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
  if (pkg.engines && typeof pkg.engines.node === 'string') {
    facts.push(['Node', clean(pkg.engines.node)]);
  }
  const author = authorOf(pkg.author);
  if (author) facts.push(['Author', author]);

  /** @type {any[]} */
  const parts = [];
  if (pkg.scripts && typeof pkg.scripts === 'object' && !Array.isArray(pkg.scripts)) {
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

  if (pkg.exports && typeof pkg.exports === 'object' && !Array.isArray(pkg.exports)) {
    /** @type {Array<[string, string, string?]>} */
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
    /** @type {Array<[string, string, string?]>} */
    const bins = [];
    if (typeof pkg.bin === 'string') {
      const linked = resolveRel(path, pkg.bin);
      bins.push(linked ? [title, clean(pkg.bin), linked] : [title, clean(pkg.bin)]);
    } else if (typeof pkg.bin === 'object' && !Array.isArray(pkg.bin)) {
      for (const [k, v] of Object.entries(pkg.bin)) {
        if (typeof v !== 'string' || !clean(k)) continue;
        const linked = resolveRel(path, v);
        bins.push(linked ? [clean(k), clean(v), linked] : [clean(k), clean(v)]);
      }
    }
    if (bins.length) parts.push({ name: 'Commands', facts: bins });
  }

  const ws = Array.isArray(pkg.workspaces) ? pkg.workspaces
    : (pkg.workspaces && Array.isArray(pkg.workspaces.packages) ? pkg.workspaces.packages : []);
  const wsList = ws.filter(x => typeof x === 'string' && clean(x)).map(clean);
  if (wsList.length) parts.push({ name: 'Workspaces', list: wsList });

  if (!facts.length && !parts.length && !about) return null;
  if (!facts.length && parts.length) {
    facts.push(['Sections', count(parts.length, 'section')]);
  }
  return { name: title, ...(about ? { about } : {}), facts, parts };
}
