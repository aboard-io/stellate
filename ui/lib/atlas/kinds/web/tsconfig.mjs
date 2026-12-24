// Reads tsconfig.json and jsconfig.json: extends, target, module, strictness, paths, and files. MIT
import { clean, count, parseJsonc, resolveRel } from '../shared/util.mjs';

/** Format a human title from tsconfig file name.
 * @param {string} name
 * @returns {string} */
function configTitle(name) {
  const m = /^([tj])sconfig(?:\.(.+))?\.json$/i.exec(name);
  if (!m) return name;
  const lang = m[1].toLowerCase() === 'j' ? 'JavaScript config' : 'TypeScript config';
  return m[2] ? `${lang} (${m[2]})` : lang;
}

/** @param {{ text: string, name: string, path: string }} file */
export function read({ text, name, path }) {
  const cfg = parseJsonc(text);
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return null;
  const known = ['compilerOptions', 'extends', 'include', 'exclude', 'files', 'references'];
  if (!known.some(k => cfg[k] !== undefined)) return null;

  const opts = cfg.compilerOptions && typeof cfg.compilerOptions === 'object'
    ? cfg.compilerOptions : {};

  /** @type {Array<[string, string, string?]>} */
  const facts = [];
  if (typeof cfg.extends === 'string' && clean(cfg.extends)) {
    const ext = clean(cfg.extends);
    const linked = resolveRel(path, ext.endsWith('.json') ? ext : ext + '.json');
    facts.push(linked ? ['Extends', ext, linked] : ['Extends', ext]);
  }
  if (typeof opts.target === 'string') facts.push(['Target', clean(opts.target)]);
  if (typeof opts.module === 'string') facts.push(['Module', clean(opts.module)]);
  if (typeof opts.strict === 'boolean') facts.push(['Strict', opts.strict ? 'Yes' : 'No']);
  if (opts.noEmit === true) facts.push(['Output', 'Check only (no output)']);
  else if (typeof opts.outDir === 'string') facts.push(['Output', clean(opts.outDir)]);
  if (opts.checkJs === true) facts.push(['Checks JS', 'Yes']);
  else if (opts.allowJs === true) facts.push(['Allows JS', 'Yes']);

  /** @type {Array<[string, string]>} */
  const optionRows = [];
  /** @type {Array<[string, string]>} */
  const labels = [
    ['moduleResolution', 'Module resolution'],
    ['jsx', 'JSX'],
    ['baseUrl', 'Base URL'],
    ['rootDir', 'Root folder'],
    ['declaration', 'Declarations'],
    ['sourceMap', 'Source maps'],
    ['isolatedModules', 'Isolated modules'],
    ['verbatimModuleSyntax', 'Verbatim modules'],
    ['skipLibCheck', 'Skip lib check'],
    ['noUncheckedIndexedAccess', 'Checked index access'],
    ['esModuleInterop', 'ES module interop']
  ];
  for (const [key, label] of labels) {
    const v = opts[key];
    if (typeof v === 'boolean') optionRows.push([label, v ? 'Yes' : 'No']);
    else if (typeof v === 'string' && clean(v)) optionRows.push([label, clean(v)]);
  }
  if (Array.isArray(opts.lib) && opts.lib.length) {
    optionRows.push(['Libraries', opts.lib.map(String).join(', ')]);
  }
  if (Array.isArray(opts.types)) {
    optionRows.push(['Types', opts.types.length ? opts.types.map(String).join(', ') : 'Explicit only']);
  }

  /** @type {any[]} */
  const parts = [];
  if (optionRows.length) parts.push({ name: 'Compiler options', facts: optionRows });

  if (opts.paths && typeof opts.paths === 'object' && !Array.isArray(opts.paths)) {
    /** @type {Array<[string, string]>} */
    const pathRows = Object.entries(opts.paths)
      .filter(([k, v]) => clean(k) && Array.isArray(v) && v.length)
      .map(([k, v]) => [clean(k), v.map(String).join(', ')]);
    if (pathRows.length) parts.push({ name: 'Path aliases', facts: pathRows });
  }

  if (Array.isArray(cfg.include) && cfg.include.length) {
    const list = cfg.include.filter(x => typeof x === 'string' && clean(x)).map(clean);
    if (list.length) parts.push({ name: 'Includes', list });
  }
  if (Array.isArray(cfg.exclude) && cfg.exclude.length) {
    const list = cfg.exclude.filter(x => typeof x === 'string' && clean(x)).map(clean);
    if (list.length) parts.push({ name: 'Excludes', list });
  }
  if (Array.isArray(cfg.files) && cfg.files.length) {
    const list = cfg.files.filter(x => typeof x === 'string' && clean(x)).map(clean);
    if (list.length) {
      facts.push(['Files', count(list.length, 'file')]);
      parts.push({ name: 'Files', list });
    }
  }
  if (Array.isArray(cfg.references) && cfg.references.length) {
    const refs = cfg.references
      .map(r => (r && typeof r.path === 'string' ? clean(r.path) : ''))
      .filter(Boolean);
    if (refs.length) parts.push({ name: 'References', list: refs });
  }

  if (!facts.length && !parts.length) return null;
  return { name: configTitle(name), facts, parts };
}
