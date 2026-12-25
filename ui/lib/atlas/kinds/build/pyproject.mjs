// Reads Python pyproject.toml: project metadata, Python version, scripts, deps, and tools. MIT
import { parseToml } from '../shared/toml.mjs';
import { clean, clip, compactTable, count } from '../shared/util.mjs';

/** Split a PEP 508 requirement string into package name and constraint.
 * @param {string} req
 * @returns {[string, string]} */
function splitPep508(req) {
  const base = req.split(';')[0].trim();
  const m = /^([A-Za-z0-9_.-]+(?:\[[^\]]+\])?)\s*(.*)$/.exec(base);
  if (!m) return [clean(base), ''];
  return [clean(m[1]), clean(m[2])];
}

/** @param {{ text: string, name: string }} file */
export function read({ text, name }) {
  const doc = parseToml(text);
  if (!doc) return null;
  const proj = doc.project && typeof doc.project === 'object' ? doc.project : null;
  const buildSys = doc['build-system'] && typeof doc['build-system'] === 'object'
    ? doc['build-system'] : null;
  const tools = doc.tool && typeof doc.tool === 'object' ? doc.tool : null;
  const poetry = tools && tools.poetry && typeof tools.poetry === 'object' ? tools.poetry : null;
  if (!proj && !buildSys && !tools) return null;

  const title = proj && typeof proj.name === 'string' && clean(proj.name) ? clean(proj.name)
    : poetry && typeof poetry.name === 'string' && clean(poetry.name) ? clean(poetry.name) : name;
  const about = proj && typeof proj.description === 'string' ? clean(proj.description)
    : poetry && typeof poetry.description === 'string' ? clean(poetry.description) : '';

  /** @type {string[][]} */
  const depRows = [];
  if (proj && Array.isArray(proj.dependencies)) {
    for (const d of proj.dependencies) {
      if (typeof d === 'string' && clean(d)) depRows.push(splitPep508(d));
    }
  } else if (poetry && poetry.dependencies && typeof poetry.dependencies === 'object') {
    for (const [k, v] of Object.entries(poetry.dependencies)) {
      if (k === 'python') continue;
      const ver = typeof v === 'string' ? clean(v)
        : v && typeof v.version === 'string' ? clean(v.version) : '';
      depRows.push([clean(k), ver]);
    }
  }

  /** @type {Array<[string, string]>} */
  const facts = [];
  const ver = proj && typeof proj.version === 'string' ? clean(proj.version)
    : poetry && typeof poetry.version === 'string' ? clean(poetry.version) : '';
  if (ver) facts.push(['Version', ver]);
  const pyReq = proj && typeof proj['requires-python'] === 'string' ? clean(proj['requires-python'])
    : poetry && poetry.dependencies && typeof poetry.dependencies.python === 'string'
      ? clean(poetry.dependencies.python) : '';
  if (pyReq) facts.push(['Python', pyReq]);
  if (buildSys && typeof buildSys['build-backend'] === 'string') {
    facts.push(['Build backend', clean(buildSys['build-backend'])]);
  }
  const lic = proj && proj.license
    ? (typeof proj.license === 'string' ? clean(proj.license)
      : typeof proj.license.text === 'string' ? clean(proj.license.text) : '')
    : poetry && typeof poetry.license === 'string' ? clean(poetry.license) : '';
  if (lic) facts.push(['License', lic]);
  if (depRows.length) facts.push(['Dependencies', count(depRows.length, 'package')]);

  /** @type {any[]} */
  const parts = [];
  const scriptsObj = (proj && proj.scripts && typeof proj.scripts === 'object' ? proj.scripts : null)
    || (poetry && poetry.scripts && typeof poetry.scripts === 'object' ? poetry.scripts : null);
  if (scriptsObj) {
    /** @type {Array<[string, string]>} */
    const sRows = Object.entries(scriptsObj)
      .filter(([k, v]) => clean(k) && typeof v === 'string')
      .map(([k, v]) => [clean(k), clip(String(v), 64)]);
    if (sRows.length) parts.push({ name: 'Scripts', facts: sRows });
  }

  const depTbl = compactTable(['Package', 'Version'], depRows);
  if (depTbl) parts.push({ name: 'Dependencies', table: depTbl });

  if (proj && proj['optional-dependencies'] && typeof proj['optional-dependencies'] === 'object') {
    /** @type {Array<[number, string, string?]>} */
    const optTree = [];
    for (const [grp, list] of Object.entries(proj['optional-dependencies'])) {
      if (!Array.isArray(list) || !list.length) continue;
      optTree.push([0, clean(grp), count(list.length, 'package')]);
      for (const item of list) {
        if (typeof item !== 'string') continue;
        const [pkgName, constraint] = splitPep508(item);
        optTree.push([1, pkgName, constraint || undefined]);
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
