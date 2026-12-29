// Reads Python requirements.txt files: packages, pinned versions, extras, markers, and includes. MIT
import { clean, clip, compactTable, count } from '../shared/util.mjs';

/** @import { Fact, Match, Part, Read } from '../shared/util.mjs' */

/** @type {Read} */
export function read({ text, name }) {
  const lines = text.split(/\r?\n/);
  /** @type {string[][]} */
  const pkgs = [];
  /** @type {string[]} */
  const includes = [];
  /** @type {string[]} */
  const editables = [];
  let pinned = 0;

  for (let i = 0; i < lines.length; i += 1) {
    let raw = /** @type {string} */ (lines[i]);
    for (let next = lines[i + 1]; next !== undefined && raw.trimEnd().endsWith('\\'); next = lines[i + 1]) {
      i += 1;
      raw = raw.trimEnd().slice(0, -1) + ' ' + next.trimStart();
    }
    const hash = raw.indexOf('#');
    const line = clean(hash >= 0 ? raw.slice(0, hash) : raw);
    if (!line) continue;

    const inc = /** @type {Match<1> | null} */ (/^(?:-r|--requirement|-c|--constraint)\s+(.+)$/.exec(line));
    if (inc) {
      includes.push(clean(inc[1]));
      continue;
    }
    const edit = /** @type {Match<1> | null} */ (/^(?:-e|--editable)\s+(.+)$/.exec(line));
    if (edit) {
      editables.push(clean(edit[1]));
      continue;
    }
    if (line.startsWith('-')) continue;

    // Strip --hash=... options
    const noHash = clean(line.replace(/--hash=\S+/g, ''));
    const [reqPart = '', markerPart] = noHash.split(';');
    const marker = markerPart ? clip(clean(markerPart), 44) : '';
    const m = /** @type {Match<1> | null} */ (/^([A-Za-z0-9_.-]+)(?:\[([^\]]+)\])?\s*([=<>!~@].*)?$/.exec(clean(reqPart)));
    if (!m) continue;
    const pkgName = m[1];
    const extras = m[2] ? clean(m[2]) : '';
    const spec = m[3] ? clean(m[3]) : '';
    if (spec.startsWith('==') && !spec.includes('*')) pinned += 1;
    pkgs.push([pkgName, spec, extras, marker]);
  }

  if (!pkgs.length && !includes.length && !editables.length) return null;

  /** @type {Fact[]} */
  const facts = [];
  if (pkgs.length) facts.push(['Packages', count(pkgs.length, 'package')]);
  if (pinned > 0) facts.push(['Pinned', count(pinned, 'package')]);
  if (includes.length) facts.push(['Includes', count(includes.length, 'file')]);
  if (editables.length) facts.push(['Editable', count(editables.length, 'package')]);

  /** @type {Part[]} */
  const parts = [];
  const tbl = compactTable(['Package', 'Version', 'Extras', 'Condition'], pkgs);
  if (tbl) parts.push({ name: 'Packages', table: tbl });
  if (editables.length) parts.push({ name: 'Editable', list: editables });
  if (includes.length) parts.push({ name: 'Includes', list: includes });

  return { name, facts, parts };
}
