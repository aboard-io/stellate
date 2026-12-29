// Bundles TinyLittleOffice's document reader (its text format, which is Markdown and more, and its HTML) for the map's
// document view: node tools/atlas/make_tlo_doc.mjs PATH-TO-A-TINYLITTLEOFFICE-CHECKOUT
// Only what turns a text into a page is taken. TinyLittleOffice is MIT, Copyright (c) 2026 Paul Ford. MIT
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** What is used of rolldown, which is not among this repository's own packages: it is installed by who makes the bundle
 * @typedef {{ rolldown(o: { input: string, platform: string, treeshake: { moduleSideEffects: boolean },
 *   plugins: Array<{ name: string, resolveId(id: string, by?: string): string | { id: string, external: true } | null, load(id: string): string | null }> }):
 *   Promise<{ generate(o: { format: string, name: string, minify: boolean }): Promise<{ output: [{ code: string }] }> }> }} Rolldown */
/** @type {string} */
const rolldownPkg = 'rolldown';
/** @type {Rolldown} */
const { rolldown } = await import(rolldownPkg);

const from = process.argv[2];
if (!from) throw Error('which checkout? node tools/atlas/make_tlo_doc.mjs PATH');
const T = path.resolve(from), root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
/** @type {{ version: string }} */
const pkg = JSON.parse(fs.readFileSync(path.join(T, 'package.json'), 'utf8'));
const { version } = pkg;

/** What the reader's modules import and the reader never uses: other languages, zip files, one kind of chart
 * @type {Record<string, string>} */
const nothing = {
  '@fluent/bundle': `export class FluentBundle { addResource() { return []; } hasMessage() { return false; } getMessage() { return null; } formatPattern() { return ''; } }
    export class FluentResource {}`,
  fflate: `const none = () => new Uint8Array(); export class Inflate {}
    export { none as zipSync, none as strToU8, none as deflateSync, none as inflateSync, none as zlibSync, none as unzlibSync, none as strFromU8, none as unzipSync };`,
  'd3-sankey': 'const none = () => 0; export { none as sankey, none as sankeyLinkHorizontal, none as sankeyJustify, none as sankeyLeft };',
};
const ENTRY = '\0entry', STUB = '\0nothing:';
const bundle = await rolldown({
  input: 'entry',
  platform: 'browser',
  treeshake: { moduleSideEffects: false },
  plugins: [{
    name: 'only-the-reader',
    resolveId(id) {
      if (id === 'entry') return ENTRY;
      if (id in nothing) return STUB + id;
      return id.startsWith('.') || path.isAbsolute(id) ? null : { id, external: true };
    },
    load(id) {
      if (id === ENTRY) return `export { docToHtml } from '${T}/src/apps/write/view.ts'; export { parse } from '${T}/src/doc/index.ts';`;
      return id.startsWith(STUB) ? nothing[id.slice(STUB.length)] ?? null : null;
    },
  }],
});
const { output } = await bundle.generate({ format: 'iife', name: 'TLODoc', minify: false });
const code = output[0].code.replace(/^(\s*\/\/ ).*?\/(src\/\S+)$/gm, '$1$2'); // (where the checkout was is nobody's business)
if (/\brequire\(|^import /m.test(code)) throw Error('something outside is still wanted');
const out = path.join(root, 'ui/vendor/tlo/doc.js');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `/* TinyLittleOffice ${version}: its document reader. Made by tools/atlas/make_tlo_doc.mjs; do not edit.\n   MIT License, Copyright (c) 2026 Paul Ford. https://github.com/aboard-io/tinylittleoffice */\n${code}`);
fs.copyFileSync(path.join(T, 'LICENSE'), path.join(root, 'ui/vendor/tlo/LICENSE'));
console.log(path.relative(root, out), Math.round(fs.statSync(out).size / 1024) + ' KB');
