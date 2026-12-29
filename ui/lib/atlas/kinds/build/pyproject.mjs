// Reads Python pyproject.toml: project metadata, Python version, scripts, deps, and tools. MIT
import { parseToml } from '../shared/toml.mjs';
import { before, branch, clean, clip, compactTable, count, isList, namesIn, under } from '../shared/util.mjs';

/** @import { Branch, Fact, Fields, Match, Part, Read } from '../shared/util.mjs' */

/** Split a PEP 508 requirement string into package name and constraint.
 * @param {string} req
 * @returns {[string, string]} */
function splitPep508(req) {
  const base = before(req, ';').trim();
  const m = /** @type {Match<1 | 2> | null} */ (/^([A-Za-z0-9_.-]+(?:\[[^\]]+\])?)\s*(.*)$/.exec(base));
  if (!m) return [clean(base), ''];
  return [clean(m[1]), clean(m[2])];
}

/** @type {Read} */
export function read({ text, name }) {
  /** @typedef {Fields<'name' | 'description' | 'version' | 'license' | 'dependencies' | 'scripts'>} Project */
  /** @type {Fields<'project' | 'tool'> | null} */
  const doc = parseToml(text);
  if (!doc) return null;
  /** @type {Project | null} */
  const proj = namesIn(doc.project);
  const buildSys = namesIn(doc['build-system']);
  /** @type {Fields<'poetry'> | null} */
  const tools = namesIn(doc.tool);
  /** @type {Project | null} */
  const poetry = namesIn(tools?.poetry);
  const poetryDeps = namesIn(poetry?.dependencies);
  if (!proj && !buildSys && !tools) return null;

  const title = proj && typeof proj.name === 'string' && clean(proj.name) ? clean(proj.name)
    : poetry && typeof poetry.name === 'string' && clean(poetry.name) ? clean(poetry.name) : name;
  const about = proj && typeof proj.description === 'string' ? clean(proj.description)
    : poetry && typeof poetry.description === 'string' ? clean(poetry.description) : '';

  /** @type {string[][]} */
  const depRows = [];
  if (proj && isList(proj.dependencies)) {
    for (const d of proj.dependencies) {
      if (typeof d === 'string' && clean(d)) depRows.push(splitPep508(d));
    }
  } else if (poetryDeps) {
    for (const [k, v] of Object.entries(poetryDeps)) {
      if (k === 'python') continue;
      const wanted = typeof v === 'string' ? v : under(v, 'version');
      depRows.push([clean(k), typeof wanted === 'string' ? clean(wanted) : '']);
    }
  }

  /** @type {Fact[]} */
  const facts = [];
  const ver = proj && typeof proj.version === 'string' ? clean(proj.version)
    : poetry && typeof poetry.version === 'string' ? clean(poetry.version) : '';
  if (ver) facts.push(['Version', ver]);
  const python = poetryDeps?.['python'];
  const pyReq = proj && typeof proj['requires-python'] === 'string' ? clean(proj['requires-python'])
    : typeof python === 'string' ? clean(python) : '';
  if (pyReq) facts.push(['Python', pyReq]);
  if (buildSys && typeof buildSys['build-backend'] === 'string') {
    facts.push(['Build backend', clean(buildSys['build-backend'])]);
  }
  const licText = under(proj?.license, 'text');
  const lic = proj && proj.license
    ? (typeof proj.license === 'string' ? clean(proj.license)
      : typeof licText === 'string' ? clean(licText) : '')
    : poetry && typeof poetry.license === 'string' ? clean(poetry.license) : '';
  if (lic) facts.push(['License', lic]);
  if (depRows.length) facts.push(['Dependencies', count(depRows.length, 'package')]);

  /** @type {Part[]} */
  const parts = [];
  const scriptsObj = namesIn(proj?.scripts) || namesIn(poetry?.scripts);
  if (scriptsObj) {
    /** @type {Array<[string, string]>} */
    const sRows = Object.entries(scriptsObj)
      .filter(([k, v]) => clean(k) && typeof v === 'string')
      .map(([k, v]) => [clean(k), clip(String(v), 64)]);
    if (sRows.length) parts.push({ name: 'Scripts', facts: sRows });
  }

  const depTbl = compactTable(['Package', 'Version'], depRows);
  if (depTbl) parts.push({ name: 'Dependencies', table: depTbl });

  const optional = namesIn(proj?.['optional-dependencies']);
  if (optional) {
    /** @type {Branch[]} */
    const optTree = [];
    for (const [grp, list] of Object.entries(optional)) {
      if (!isList(list) || !list.length) continue;
      optTree.push([0, clean(grp), count(list.length, 'package')]);
      for (const item of list) {
        if (typeof item !== 'string') continue;
        const [pkgName, constraint] = splitPep508(item);
        optTree.push(branch(1, pkgName, constraint));
      }
    }
    if (optTree.length) parts.push({ name: 'Optional dependencies', tree: optTree });
  }

  if (tools) {
    const toolNames = Object.keys(tools).map(clean).filter(Boolean);
    if (toolNames.length) parts.push({ name: 'Configured tools', list: toolNames });
  }

  if (!facts.length && !parts.length && !about) return null;
  return { name: title, ...(about ? { about } : {}), facts, parts };
}
