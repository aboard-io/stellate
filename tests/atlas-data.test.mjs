// Atlas JSON detection on map fixtures and generated records. MIT
import assert from 'node:assert/strict';
import fs, { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as data from '../ui/lib/atlas/data-view.js';
import { lookNamed } from '../ui/lib/atlas/src/look/compile.js';
import { variables } from '../ui/lib/atlas/src/look/css.js';

const { shape, heights, average, lines, codeLike } = data;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** @param {string} dir @param {string[]} [out] */
function walkJson(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) walkJson(abs, out);
    else if (e.isFile() && e.name.endsWith('.json')) out.push(path.relative(root, abs).split(path.sep).join('/'));
  }
  return out;
}
const files = [
  'package.json',
  ...walkJson(path.join(root, 'tests/fixtures/atlas')),
  ...walkJson(path.join(root, 'tests/fixtures/kinds')),
  ...walkJson(path.join(root, 'ui/lib/atlas/kinds')),
].filter(f => fs.existsSync(path.join(root, f))).sort();
const counts = { table: 0, tree: 0, value: 0 };
/** @type {Map<string, { n: number, file: string, reason: string }>} */ const groups = new Map();
for (const file of files) {
  const text = readFileSync(path.join(root, file), 'utf8');
  /** @type {unknown} */ let value;
  try {
    value = JSON.parse(text);
  } catch {
    if (/(^|\/)tsconfig[^/]*$/.test(file)) value = JSON.parse(text.replace(/^\s*\/\/.*$/gm, ''));
    else {
      assert.equal(file, 'tests/fixtures/atlas/data/broken.json');
      value = text;
    }
  }
  const result = shape(value);
  counts[result.kind]++;
  const label = [file.split('/').slice(0, -1).join('/'), result.kind, result.path.join('/'),
    result.columns.length > 12 ? 'wide' : ''].join(' ');
  const g = groups.get(label) || { n: 0, file, reason: result.reason };
  g.n++;
  groups.set(label, g);
  if (result.kind !== 'table') continue;
  /** @type {unknown} */ let target = value;
  for (const k of result.path) {
    assert(target && typeof target === 'object', file);
    target = Reflect.get(target, k);
  }
  assert(target && typeof target === 'object', file);
  const rows = Object.values(target);
  assert.equal(rows.length, result.count, file);
  const keys = new Set(rows.flatMap(Object.keys));
  assert.deepEqual(new Set(result.columns.map(c => c.key)), keys, file);
}
assert(files.length >= 10 && counts.table > 0 && counts.tree > 0 && counts.value > 0, 'fixtures cover table, tree, and invalid-JSON fallback');
console.log(files.length, 'fixture JSON files', counts);
if (process.env['DETAIL']) {
  for (const [k, g] of groups) console.log(g.n, k, g.file, g.reason);
}

assert.equal(shape(null).kind, 'value');
for (const v of [[], {}, [1, 2], [[1], [1, 2]], [[{}], [{}]], [{ a: 1 }, { b: 1 }],
  [{ id: 0, age: 1 }, { id: 1, hue: 1 }], { a: [{ x: 1 }, { x: 2 }], b: [[1], [2]] }]) {
  assert.equal(shape(v).kind, 'tree', JSON.stringify(v));
}
const matrix = shape([[1, true, 'yes'], [2, false, 'no']]);
assert.equal(matrix.kind, 'table');
assert.deepEqual(matrix.columns.map(c => c.type), ['number', 'yes/no', 'text']);
const row = { detail: {}, list: [], id: 1,
  note: 'a'.repeat(80), name: 'X', hex: '#eee', ok: true };
const result = shape({ version: 1, items: { a: row, b: { ...row, ok: 1, extra: true } } });
assert.deepEqual(result.path, ['items']);
assert(result.keyed);
assert.match(result.reason, /2 objects/);
assert.deepEqual(result.columns.map(c => c.key),
  ['name', 'id', 'hex', 'ok', 'extra', 'detail', 'list', 'note']);
assert.deepEqual(result.columns.map(c => c.type),
  ['text', 'number', 'color', 'mixed', 'yes/no', 'object', 'list', 'text']);
assert.equal(result.columns[4]?.share, 0.5);

let seed = 121;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (let i = 0; i < 200; i++) {
  const rows = [...Array(5 + Math.floor(80 * random())).keys()].map(j => {
    const r = { name: String(j), amount: random(), active: j % 2 === 0 };
    for (const k of ['__proto__', 'constructor', 'a/b', '', '~']) {
      if (random() < 0.25) Object.defineProperty(r, k, { value: j, enumerable: true });
    }
    return Object.freeze(r);
  });
  const expected = new Set(rows.flatMap(Object.keys));
  for (const collection of [Object.freeze(rows), { ...rows }]) {
    const s = shape(collection);
    assert.equal(s.kind, 'table');
    assert.equal(s.columns[0]?.key, 'name');
    assert.deepEqual(new Set(s.columns.map(c => c.key)), expected);
    for (const c of s.columns) {
      assert.equal(c.share, rows.filter(r => Object.hasOwn(r, c.key)).length / rows.length);
      assert.equal(c.numeric, c.type === 'number');
    }
  }
}
/** @type {{ id: number, name: string, last?: number }[]} */
const many = [...Array(100000).keys()].map(i => ({ id: i, name: 'item' + i }));
const final = many.at(-1);
assert(final);
final.last = 0;
assert.equal(shape(many).columns.find(c => c.key === 'last')?.share, 0.00001);

// Keep the time for detection distinct from the browser's mount and layout cost.
const parsed = [...Array(100000).keys()].map(i => ({
  name: 'Sound ' + i, gain: i / 100, live: !!(i % 2), layers: [i, i + 1]
}));
const start = performance.now();
assert.equal(shape(parsed).count, 100000);
console.log('100k records, shape alone', (performance.now() - start).toFixed(1), 'ms');

// Large views sample a bounded number of records. Character counts reflect
// both the pane width and the current type, before the first element is made.
const layout = { narrow: true, width: 390, font: 14 };
let reads = 0;
const estimate = (/** @type {number} */ i, /** @type {number} */ chars, /** @type {number} */ line) => {
  reads++;
  assert(i >= 0 && i < 100000);
  return line * lines('x'.repeat(110), chars);
};
const small = average(100000, layout, estimate);
assert(reads > 0 && reads <= 16);
assert(average(100000, { ...layout, font: 20 }, estimate) > small);
assert(average(100000, { ...layout, width: 600 }, estimate) < small);
assert.equal(heights(0, 44).at(0), -1);
const index = heights(100000, small);
const anchor = 88400;
const within = 12;
const before = index.offset(anchor);
index.measure(0, 44);
index.measure(1, 1001.5);
index.measure(1, 380.5);
index.measure(anchor + 1, 800);
const corrected = index.offset(anchor) + within;
assert.equal(corrected, before + 44 + 380.5 - 2 * small + within);
assert.equal(index.at(corrected), anchor);
assert.equal(index.at(index.offset(100000)), 99999);

// Compare repeated edits, including fractional pixels, with a plain list.
const actual = heights(301, 44);
const sizes = Array.from({ length: 301 }, () => 44);
for (let step = 0; step < 600; step++) {
  const i = Math.floor(random() * sizes.length);
  const size = sizes[i] = 44 + Math.floor(random() * 4000) / 4;
  actual.measure(i, size);
  const j = Math.floor(random() * sizes.length);
  const start = sizes.slice(0, j).reduce((a, b) => a + b, 0);
  assert.equal(actual.offset(j), start);
  assert.equal(actual.at(start), j);
  assert.equal(actual.at(start + (sizes[j] ?? 0) - .25), j);
}
for (const text of ['https://example.test/a', 'a/b.csv', 'x'.repeat(90), 'x => x + 1']) {
  assert(codeLike(text));
}
assert(!codeLike('A sentence with a few words in it.'));
assert(!codeLike('Hello. Here is a second sentence.'));
assert(codeLike('const x = 123'));

// Check every text and ground token pair, even those absent from a particular screenshot.
const css = readFileSync(new URL('../ui/lib/atlas/data-view.css', import.meta.url), 'utf8');
function luminance(/** @type {string} */ hex) {
  const full = hex.length === 3 ? hex.replace(/./g, '$&$&') : hex;
  const [r, g, b] = (full.match(/../g) || []).map(pair => {
    const c = parseInt(pair, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  assert(r !== undefined && g !== undefined && b !== undefined, hex);
  return 0.05 + 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
for (const ground of ['paper', 'white', 'black']) {
  /** @type {Record<string, string>} */ const all = variables(lookNamed(ground));
  /** @type {Map<string, number>} */ const palette = new Map();
  for (const [, key = '', name = ''] of css.replace(/}.*/s, '').matchAll(/--dv-(\w+): var\((--za-color-[\w-]+)\);/g)) {
    const color = all[name];
    assert(color, name);
    palette.set(key, luminance(color.slice(1)));
  }
  let min = Infinity;
  for (const ink of ['ink', 'text', 'num', 'muted']) {
    for (const fill of ['bg', 'head', 'selected']) {
      const one = palette.get(ink), two = palette.get(fill);
      assert(one && two, `${ink} on ${fill}`);
      const ratio = one / two;
      min = Math.min(min, Math.max(ratio, 1 / ratio));
    }
  }
  assert(min >= 7);
  console.log(ground, 'minimum palette contrast', min.toFixed(2));
}
