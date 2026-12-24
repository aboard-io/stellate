// Bundles TinyLittleOffice's editor of rich text (<to-text>) for the notes of the map:
//   node tools/atlas/make_tlo_text.mjs PATH-TO-A-TINYLITTLEOFFICE-CHECKOUT PATH-TO-A-NODE_MODULES-WITH-LIT
// A note is kept as text, in TinyLittleOffice's format, which is Markdown and a little more. Only the editor is taken: no
// other languages, no pickers of pictures. TinyLittleOffice is MIT, Copyright (c) 2026 Paul Ford; Lit is BSD-3-Clause,
// Copyright (c) 2017 Google LLC. MIT
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const [, , from, modules] = process.argv;
if (!from || !modules) throw Error('node tools/atlas/make_tlo_text.mjs CHECKOUT NODE_MODULES');
const T = path.resolve(from), M = path.resolve(modules);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const versionOf = dir => JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version;

// The words the editor says, in English: a message is one line, with places for what is told it
const words = Object.fromEntries([...fs.readFileSync(path.join(T, 'src/i18n/en.ftl'), 'utf8')
  .matchAll(/^([a-z][\w-]*) = (.+)$/gm)].filter(m => /^(common|bar|editor|text|link|complete|icons|write)-/.test(m[1]))
  .map(m => [m[1], m[2]]));

/** What the editor's modules import and a note never uses, or uses in one language @type {Record<string, string>} */
const instead = {
  '/kit/core/i18n.ts': `const W = WORDS;
    export const t = (id, vars = {}) => (W[id] ?? id).replace(/\\{ ?\\$(\\w+) ?\\}/g, (_, k) => vars[k] ?? '');
    export const language = () => 'en';
    export const onLanguage = () => () => {};`,
  '/kit/draw/icons-full.ts': 'export {};',
  '/kit/draw/emoji.ts': 'export {};',
  '/kit/ui/icons-picker.ts': 'export {};',
  fflate: `const none = () => new Uint8Array(); export class Inflate {}
    export { none as zipSync, none as strToU8, none as deflateSync, none as inflateSync, none as zlibSync, none as unzlibSync, none as strFromU8, none as unzipSync };`,
  'd3-sankey': 'const none = () => 0; export { none as sankey, none as sankeyLinkHorizontal, none as sankeyJustify, none as sankeyLeft };',
};
const ENTRY = '\0entry', STUB = '\0instead:';
const used = new Set();
const bundle = await rolldown({
  input: 'entry',
  platform: 'browser',
  shimMissingExports: true,
  treeshake: true,
  onLog() {},
  resolve: { alias: Object.fromEntries(['lit', 'lit-html', 'lit-element', '@lit/reactive-element', 'lucide'].map(n => [n, path.join(M, n)])) },
  plugins: [{
    name: 'only-the-editor',
    resolveId(id, by) {
      if (id === 'entry') return ENTRY;
      if (id in instead) return STUB + id;
      if (id.startsWith('.') && by) {
        const at = path.join(path.dirname(by), id).slice(path.join(T, 'src').length);
        if (at in instead) return STUB + at;
      }
      return null;
    },
    load(id) {
      if (id === ENTRY) {
        return `export { ToText } from '${T}/src/kit/text/text.ts';
          export { History } from '${T}/src/kit/text/history.ts';
          export { applyAll, parse, write } from '${T}/src/doc/index.ts';`;
      }
      if (!id.startsWith(STUB)) return null;
      return instead[id.slice(STUB.length)].replace('WORDS', () => 'globalThis.__words__');
    },
  }],
});
const { output } = await bundle.generate({ format: 'iife', name: 'TLOText', minify: true, codeSplitting: false });
let code = output[0].code;
for (const id of Object.keys(words)) if (code.includes(id)) used.add(id);
code = code.replace('globalThis.__words__', () => JSON.stringify(Object.fromEntries([...used].map(id => [id, words[id]]))));
if (/\brequire\(|^import /m.test(code)) throw Error('something outside is still wanted');
if (code.includes(T) || code.includes(M)) throw Error('it says where the checkout was');
const dir = path.join(root, 'ui/vendor/tlo');
fs.writeFileSync(path.join(dir, 'text.js'), `/* TinyLittleOffice ${versionOf(T)}: its editor of rich text, with Lit ${versionOf(path.join(M, 'lit'))}. Made by tools/atlas/make_tlo_text.mjs; do not edit.
   TinyLittleOffice: MIT License, Copyright (c) 2026 Paul Ford (LICENSE). Lit: BSD-3-Clause, Copyright (c) 2017 Google LLC (LICENSE-LIT). */\n${code}`);
fs.copyFileSync(path.join(M, 'lit/LICENSE'), path.join(dir, 'LICENSE-LIT'));
// its look: only the editor's own rules, out of their layers, so that a page need not know of them
fs.writeFileSync(path.join(dir, 'text.css'), '/* TinyLittleOffice: the look of its editor. Made by tools/atlas/make_tlo_text.mjs; do not edit. MIT, Copyright (c) 2026 Paul Ford */\n'
  + fs.readFileSync(path.join(T, 'src/styles/text.css'), 'utf8').replace(/^@layer kit \{\n([\s\S]*)^\}\s*$/m, '$1'));
console.log('ui/vendor/tlo/text.js', Math.round(code.length / 1024) + ' KB,', used.size, 'messages');
