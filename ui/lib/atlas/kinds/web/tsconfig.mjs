// Reads tsconfig.json and jsconfig.json: extends, target, module, strictness, paths, and files. MIT
import { clean, count, isList, isNames, namesIn, parseJsonc, resolveRel, under } from '../shared/util.mjs';

/** @import { Fact, Fields, Match, Part, Read } from '../shared/util.mjs' */

/** Format a human title from tsconfig file name.
 * @param {string} name
 * @returns {string} */
function configTitle(name) {
  const m = /** @type {Match<1> | null} */ (/^([tj])sconfig(?:\.(.+))?\.json$/i.exec(name));
  if (!m) return name;
  const lang = m[1].toLowerCase() === 'j' ? 'JavaScript config' : 'TypeScript config';
  return m[2] ? `${lang} (${m[2]})` : lang;
}

/** @type {Read} */
export function read({ text, name, path }) {
  const got = parseJsonc(text);
  if (!isNames(got)) return null;
  /** @type {Fields<'compilerOptions' | 'extends' | 'include' | 'exclude' | 'files' | 'references'>} */
  const cfg = got;
  const known = ['compilerOptions', 'extends', 'include', 'exclude', 'files', 'references'];
  if (!known.some(k => cfg[k] !== undefined)) return null;

  /** @type {Fields<'target' | 'module' | 'strict' | 'noEmit' | 'outDir' | 'checkJs' | 'allowJs' | 'lib' | 'types' | 'paths'>} */
  const opts = namesIn(cfg.compilerOptions) || {};

  /** @type {Fact[]} */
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
  if (isList(opts.lib) && opts.lib.length) {
    optionRows.push(['Libraries', opts.lib.map(String).join(', ')]);
  }
  if (isList(opts.types)) {
    optionRows.push(['Types', opts.types.length ? opts.types.map(String).join(', ') : 'Explicit only']);
  }

  /** @type {Part[]} */
  const parts = [];
  if (optionRows.length) parts.push({ name: 'Compiler options', facts: optionRows });

  if (isNames(opts.paths)) {
    /** @type {Fact[]} */
    const pathRows = Object.entries(opts.paths)
      .flatMap(([k, v]) => (clean(k) && isList(v) && v.length ? [[clean(k), v.map(String).join(', ')]] : []));
    if (pathRows.length) parts.push({ name: 'Path aliases', facts: pathRows });
  }

  if (isList(cfg.include) && cfg.include.length) {
    const list = cfg.include.filter(x => typeof x === 'string').map(clean).filter(Boolean);
    if (list.length) parts.push({ name: 'Includes', list });
  }
  if (isList(cfg.exclude) && cfg.exclude.length) {
    const list = cfg.exclude.filter(x => typeof x === 'string').map(clean).filter(Boolean);
    if (list.length) parts.push({ name: 'Excludes', list });
  }
  if (isList(cfg.files) && cfg.files.length) {
    const list = cfg.files.filter(x => typeof x === 'string').map(clean).filter(Boolean);
    if (list.length) {
      facts.push(['Files', count(list.length, 'file')]);
      parts.push({ name: 'Files', list });
    }
  }
  if (isList(cfg.references) && cfg.references.length) {
    const refs = cfg.references
      .map(r => under(r, 'path'))
      .filter(p => typeof p === 'string').map(clean).filter(Boolean);
    if (refs.length) parts.push({ name: 'References', list: refs });
  }

  if (!facts.length && !parts.length) return null;
  return { name: configTitle(name), facts, parts };
}
