// The document view (ui/lib/atlas/doc-view.js) over TinyLittleOffice's reader, on the map's Markdown docs and fixture tables. MIT
import assert from 'node:assert/strict';
import fs from 'node:fs';

import path from 'node:path';
import vm from 'node:vm';
import { headingAt, toHtml } from '../ui/lib/atlas/doc-view.js';
import { cells } from '../ui/lib/atlas/strip.js';

const root = path.join(import.meta.dirname, '..');
/** @type {{ TLODoc?: Parameters<typeof toHtml>[0] }} */
const box = vm.createContext({ TextEncoder, TextDecoder, URL, Intl, console, atob, btoa });
vm.runInContext(fs.readFileSync(path.join(root, 'ui/vendor/tlo/doc.js'), 'utf8') + ';globalThis.TLODoc = TLODoc', box);
const reader = box.TLODoc;
assert(reader);
const ways = { link: (/** @type {string} */ h) => ({ href: '#in/' + h, id: 'f:' + h }), picture: (/** @type {string} */ s) => 'pic/' + s };
const html = (/** @type {string} */ t) => toHtml(reader, t, ways);

// ---- what TinyLittleOffice's reader has no word for
assert.match(html('a `b*c*d` e'), /<code>b\*c\*d<\/code>/);
assert.match(html('``a ` b``'), /<code>a ` b<\/code>/);
assert.match(html('see [the *map*](docs/A.md#x)'), /<a href="#in\/docs\/A\.md#x" data-id="f:docs\/A\.md#x">the <(i|em)>map<\/\1><\/a>/);
assert.match(html('[`x`](https://a.b/c)'), /<a href="https:\/\/a\.b\/c" target="_blank" rel="noopener noreferrer"><code>x<\/code><\/a>/);
assert.match(html('![a "b"](i.png)'), /<img src="pic\/i\.png" alt="a &quot;b&quot;"/);
assert.match(html('```js\nconst a = "<b>";\n\n# not a heading\n```\n\n# Yes'), /<pre class="code" data-lang="js" tabindex="0"><code>const a = &quot;&lt;b&gt;&quot;;\n\n# not a heading<\/code><\/pre>/);
assert.match(html('| a | b |\n|---|--:|\n| 1 | `2` |'), /<table>[\s\S]*<code>2<\/code>/);
assert.match(html('- a\n  ```\n  x\n    y\n  ```\n- b'), /<code>x\n  y<\/code>/);

assert.match(html('one\ntwo\n- three\n  four\n- five\n\nsix  \nseven'), /<p>one two<\/p>[\s\S]*three four[\s\S]*six\s*<br>\s*seven/);

// ---- nothing in a file can run
for (const bad of ['<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '[a](javascript:alert(1))', '![a](javascript:alert(1))', '`<script>`', '```"><script>\nx\n```', '[x](data:text/html,<script>)']) {
  const out = toHtml(reader, bad, { link: () => null, picture: () => null });
  assert.ok(!/<script|<img[^>]*onerror|href="(javascript|data):|src="javascript:/i.test(out), bad + ' gave ' + out);
}

// ---- which heading a line is under
const l = ['# a', 'x', '```', '# no', '```', '## b', 'y'];
assert.deepEqual([0, 1, 3, 4, 5, 6].map(i => headingAt(l, i)), [0, 0, 0, 0, 1, 1]);

// ---- every map document and fixture markdown file: read, with its words all there
/** @param {string[]} dirs @param {string[]} exts */
function walkExt(dirs, exts) {
  /** @type {string[]} */ const out = [];
  const walk = (/** @type {string} */ dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) walk(abs);
      else if (e.isFile() && exts.some(ext => e.name.endsWith(ext))) {
        out.push(path.relative(root, abs).split(path.sep).join('/'));
      }
    }
  };
  for (const d of dirs) walk(path.join(root, d));
  return out.sort();
}
const files = [
  ...fs.readdirSync(path.join(root, 'docs')).filter(f => /^ZUI.*\.md$/.test(f)).map(f => 'docs/' + f),
  ...walkExt(['tests/fixtures/atlas', 'tests/fixtures/kinds'], ['.md']),
].sort();
assert.ok(files.length >= 8, 'expected ZUI docs and fixture markdown files');
let all = 0, lost = 0, heads = 0, off = 0, worst = 0, slow = '';
for (const f of files) {
  const text = fs.readFileSync(path.join(root, f), 'utf8'), t = performance.now(), out = html(text), ms = performance.now() - t;
  if (ms > worst) { worst = ms; slow = f; }
  assert.ok(!/[\uE000\uE001]/.test(out), f + ' has something that was not put back');
  const plain = out.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const words = (/** @type {string} */ s) => new Set(s.match(/[A-Za-z]{4,}/g) || []), has = words(plain), want = words(text.replace(/\]\([^)]*\)/g, '] ').replace(/^```.*$/gm, ''));
  for (const w of want) { ++all; if (!has.has(w)) ++lost; }
  const n = headingAt(text.split('\n'), 1e9) + 1, m = (out.match(/<h[1-6][ >]/g) || []).length; heads += n; off += Math.abs(n - m);
}
assert.ok(lost / all < 0.002, `${lost} of ${all} words are lost`);
assert.ok(off / heads < 0.01, `${off} of ${heads} headings do not match`);

// ---- CSV / TSV
assert.deepEqual(cells('a,b\n"x, ""y""\nz",2\r\n,\n', ','), [['a', 'b'], ['x, "y"\nz', '2'], ['', '']]);
const tables = walkExt(['tests/fixtures/atlas', 'tests/fixtures/kinds'], ['.csv', '.tsv']);
assert.ok(tables.length >= 2, 'expected fixture CSV and TSV files');
for (const f of tables) {
  const rows = cells(fs.readFileSync(path.join(root, f), 'utf8'), f.endsWith('.tsv') ? '\t' : ',');
  assert.ok(rows.length > 1 && rows.every(r => r.length === rows[0]?.length), f + ' has uneven rows');
}
console.log(`atlas documents: ${files.length} read, ${lost} of ${all} words not found, ${off} of ${heads} headings apart, the slowest ${Math.round(worst)} ms (${slow})`);
