// ONE PLAIN SCRIPT FROM THE MODULES, for where a browser takes no modules: a page opened as a file, or one that must be a
// single file. It gives the names of bridge.js.
//   node tools/atlas/plain.mjs                     writes .plain/atlas.js, which demo.html uses when opened as a file
//   node tools/atlas/plain.mjs <from.js> <to.js>
// It knows the few forms of import and export that the parts use, and says so when it meets another. MIT
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..'), LIB = path.join(ROOT, 'ui/lib/atlas');
export const BRIDGE = path.join(LIB, 'bridge.js');

/** @param {string} from a module @param {string} [to] where the script will be. Without it, it is written into a page of ui/
 * @returns {string} */
export function plain(from, to = path.join(LIB, 'plain.js')) {
  /** the parts so far, each after those that it needs @type {Map<string, string>} */ const parts = new Map();
  const names = (/** @type {string} */ list) => list.split(',').map(s => s.trim()).filter(Boolean).map(s => {
    const [a = '', b] = s.split(' as ');
    return /** @type {const} */ ([a, b]);
  });
  /** @param {string} file @param {string[]} way */
  const add = (file, way) => {
    if (way.includes(file)) throw Error('a circle: ' + [...way, file].map(f => path.basename(f)).join(' > '));
    if (parts.has(file)) return;
    /** @type {string[]} */ const gives = [];
    const need = (/** @type {string} */ rel) => {
      const f = path.resolve(path.dirname(file), rel);
      add(f, [...way, file]);
      return `$part[${[...parts.keys()].indexOf(f)}]`;
    };
    const url = `new URL('${path.relative(path.dirname(to), file).split(path.sep).join('/')}', here).href`;
    const give = (/** @type {string} */ name, /** @type {string} */ of) => { gives.push(`get ${name}() { return ${of}; }`); };
    const code = fs.readFileSync(file, 'utf8')
      .replace(/^import \* as (\w+) from '([^']+)';$/gm, (_, /** @type {string} */ name, /** @type {string} */ rel) => `const ${name} = ${need(rel)};`)
      .replace(/^import \{([^}]+)\} from '([^']+)';$/gm, (_, /** @type {string} */ list, /** @type {string} */ rel) =>
        `const { ${names(list).map(([a, b]) => b ? `${a}: ${b}` : a).join(', ')} } = ${need(rel)};`)
      .replace(/^export \* as (\w+) from '([^']+)';$/gm, (_, /** @type {string} */ name, /** @type {string} */ rel) => { give(name, need(rel)); return ''; })
      .replace(/^export \{([^}]+)\} from '([^']+)';$/gm, (_, /** @type {string} */ list, /** @type {string} */ rel) => {
        const of = need(rel);
        for (const [a, b] of names(list)) give(b || a, `${of}.${a}`);
        return '';
      })
      .replace(/^ *export \{([^}]+)\};$/gm, (_, /** @type {string} */ list) => { for (const [a, b] of names(list)) give(b || a, a); return ''; })
      .replace(/^export ((?:async )?function\*? |const |class )(\w+)/gm, (_, /** @type {string} */ kind, /** @type {string} */ name) => { give(name, name); return kind + name; })
      .replace(/^export default /m, () => { give('default', 'whole'); return 'const whole = '; })
      .replaceAll('import.meta.url', () => url);
    const odd = /^ *(import|export)\b.*/m.exec(code) || /\bimport\.meta\b.*/.exec(code);
    if (odd) throw Error(`${path.basename(file)}: this form is not known here: ${odd[0]}`);
    parts.set(file, `$part.push((() => {\n${code.trimEnd()}\nreturn { ${gives.join(', ')} };\n})());`);
  };
  add(path.resolve(from), []);
  return `// Made by tools/atlas/plain.mjs from ${path.basename(from)}. Change that, and not this. MIT
(() => {
'use strict';
const base = document.baseURI.startsWith('about:') ? 'http://localhost/' : document.baseURI; // (such a page has nothing beside it)
const script = document.currentScript, here = script && script.src || new URL('lib/atlas/plain.js', base).href;
const $part = []; // (a name that no part has for itself)
${[...parts.values()].join('\n')}
})();
`;
}

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  const [from = BRIDGE, to = path.join(ROOT, '.plain/atlas.js')] = process.argv.slice(2);
  fs.mkdirSync(path.dirname(path.resolve(to)), { recursive: true });
  fs.writeFileSync(to, plain(from, path.resolve(to)));
  console.log(path.relative('.', to));
}
