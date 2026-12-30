// Reads Rust Cargo.toml files: crate metadata, workspace members, dependencies, features, binaries. MIT
import { parseToml } from '../shared/toml.mjs';
import { clean, clip, compactTable, count, isList, isNames, namesIn, under } from '../shared/util.mjs';

/** @import { Data, Fact, Fields, Part, Read } from '../shared/util.mjs' */

/** Format one Cargo dependency table into clean rows.
 * @param {Data | undefined} deps
 * @returns {string[][]} */
function depRows(deps) {
  if (!isNames(deps)) return [];
  /** @type {string[][]} */
  const rows = [];
  for (const [depName, held] of Object.entries(deps)) {
    if (typeof held === 'string') {
      rows.push([clean(depName), clean(held), '']);
      continue;
    }
    /** @type {Fields<'version' | 'workspace' | 'path' | 'git' | 'features' | 'optional'> | null} */
    const spec = namesIn(held);
    if (!spec) continue;
    const ver = typeof spec.version === 'string' ? clean(spec.version)
      : spec.workspace === true ? 'workspace'
      : typeof spec.path === 'string' ? 'path ' + clean(spec.path)
      : typeof spec.git === 'string' ? 'git' : '';
    /** @type {string[]} */
    const notes = [];
    if (isList(spec.features) && spec.features.length) {
      notes.push('features: ' + spec.features.map(String).join(', '));
    }
    if (spec.optional === true) notes.push('optional');
    if (spec['default-features'] === false) notes.push('no default features');
    rows.push([clean(depName), ver, clip(notes.join('; '), 56)]);
  }
  return rows;
}

/** @type {Read} */
export function read({ text, name }) {
  /** @type {Fields<'package' | 'workspace' | 'dependencies' | 'features' | 'bin'> | null} */
  const doc = parseToml(text);
  if (!doc) return null;
  /** @type {Fields<'name' | 'description' | 'version' | 'edition' | 'license'> | null} */
  const pkg = namesIn(doc.package);
  /** @type {Fields<'members'> | null} */
  const ws = namesIn(doc.workspace);
  if (!pkg && !ws) return null;

  const title = pkg && typeof pkg.name === 'string' && clean(pkg.name)
    ? clean(pkg.name) : (ws ? 'Cargo workspace' : name);
  const about = pkg && typeof pkg.description === 'string' ? clean(pkg.description) : '';

  const deps = depRows(doc.dependencies);
  const devDeps = depRows(doc['dev-dependencies']);
  const buildDeps = depRows(doc['build-dependencies']);
  const members = ws && isList(ws.members) ? ws.members.map(String).map(clean).filter(Boolean) : [];

  /** @type {Fact[]} */
  const facts = [];
  if (pkg) {
    if (typeof pkg.version === 'string') facts.push(['Version', clean(pkg.version)]);
    if (typeof pkg.edition === 'string' || typeof pkg.edition === 'number') {
      facts.push(['Edition', String(pkg.edition)]);
    }
    if (typeof pkg['rust-version'] === 'string') facts.push(['Rust', clean(pkg['rust-version']) + '+']);
    if (typeof pkg.license === 'string') facts.push(['License', clean(pkg.license)]);
  }
  if (members.length) facts.push(['Members', count(members.length, 'crate')]);
  if (deps.length) facts.push(['Dependencies', count(deps.length, 'crate')]);
  if (devDeps.length) facts.push(['Dev dependencies', count(devDeps.length, 'crate')]);

  /** @type {Part[]} */
  const parts = [];
  if (members.length) parts.push({ name: 'Workspace members', list: members });
  const depTbl = compactTable(['Crate', 'Version', 'Notes'], deps);
  if (depTbl) parts.push({ name: 'Dependencies', table: depTbl });
  const devTbl = compactTable(['Crate', 'Version', 'Notes'], devDeps);
  if (devTbl) parts.push({ name: 'Dev dependencies', table: devTbl });
  const bldTbl = compactTable(['Crate', 'Version', 'Notes'], buildDeps);
  if (bldTbl) parts.push({ name: 'Build dependencies', table: bldTbl });

  if (isNames(doc.features)) {
    /** @type {Array<[string, string]>} */
    const featRows = Object.entries(doc.features)
      .filter(([k]) => clean(k))
      .map(([k, v]) => [
        clean(k),
        isList(v) && v.length ? clip(v.map(String).join(', '), 64) : 'flag'
      ]);
    if (featRows.length) parts.push({ name: 'Features', facts: featRows });
  }

  if (isList(doc.bin) && doc.bin.length) {
    const binRows = doc.bin.flatMap(b => {
      const called = under(b, 'name');
      return typeof called === 'string' ? [[clean(called), clean(String(under(b, 'path') || ''))]] : [];
    });
    const binTbl = compactTable(['Binary', 'Path'], binRows);
    if (binTbl) parts.push({ name: 'Binaries', table: binTbl });
  }

  if (!facts.length && !parts.length && !about) return null;
  return { name: title, ...(about ? { about } : {}), facts, parts };
}
