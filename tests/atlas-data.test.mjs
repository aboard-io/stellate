// Atlas JSON detection on the repository and generated records. MIT
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import data from '../ui/lib/atlas/data-view.js';

const { shape } = data;
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z', '*.json'])
  .toString().split('\0').filter(Boolean);
const counts = { table: 0, tree: 0, value: 0 };
const groups = new Map();
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    if (file.startsWith('tsconfig')) value = JSON.parse(text.replace(/^\s*\/\/.*$/gm, ''));
    else {
      assert.equal(file, 'tests/fuzz/regressions/json/nan-inf-overflow.json');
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
  const rows = Object.values(result.path.reduce((v, k) => v[k], value));
  assert.equal(rows.length, result.count, file);
  assert.deepEqual(new Set(result.columns.map(c => c.key)), new Set(rows.flatMap(Object.keys)), file);
}
console.log(files.length, 'repository files', counts);
if (process.env.DETAIL) {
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
const row = { detail: {}, list: [], id: 1, note: 'a'.repeat(80), name: 'X', hex: '#eee', ok: true };
const result = shape({ version: 1, items: { a: row, b: { ...row, ok: 1, extra: true } } });
assert.deepEqual(result.path, ['items']);
assert(result.keyed);
assert.match(result.reason, /2 objects/);
assert.deepEqual(result.columns.map(c => c.key),
  ['name', 'id', 'hex', 'ok', 'extra', 'detail', 'list', 'note']);
assert.deepEqual(result.columns.map(c => c.type),
  ['text', 'number', 'color', 'mixed', 'yes/no', 'object', 'list', 'text']);
assert.equal(result.columns[4].share, 0.5);

let seed = 121;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (let i = 0; i < 200; i++) {
  const rows = Array.from({ length: 5 + Math.floor(80 * random()) }, (_, j) => {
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
    assert.equal(s.columns[0].key, 'name');
    assert.deepEqual(new Set(s.columns.map(c => c.key)), expected);
    for (const c of s.columns) {
      assert.equal(c.share, rows.filter(r => Object.hasOwn(r, c.key)).length / rows.length);
      assert.equal(c.numeric, c.type === 'number');
    }
  }
}
const many = Array.from({ length: 100000 }, (_, i) => ({ id: i, name: 'item' + i }));
many.at(-1).last = 0;
assert.equal(shape(many).columns.find(c => c.key === 'last').share, 0.00001);

// Keep the time for detection distinct from the browser's mount and layout cost.
const parsed = Array.from({ length: 100000 }, (_, i) => ({
  name: 'Sound ' + i, gain: i / 100, live: !!(i % 2), layers: [i, i + 1]
}));
const start = performance.now();
assert.equal(shape(parsed).count, 100000);
console.log('100k records, shape alone', (performance.now() - start).toFixed(1), 'ms');

// Check every text and ground token pair, even those absent from a particular screenshot.
const css = readFileSync(new URL('../ui/lib/atlas/data-view.css', import.meta.url), 'utf8');
function luminance(hex) {
  const full = hex.length === 3 ? hex.replace(/./g, '$&$&') : hex;
  const [r, g, b] = full.match(/../g).map(pair => {
    const c = parseInt(pair, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.05 + 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
for (const ground of ['paper', 'white', 'black']) {
  const overrides = css.split(`.dv[data-ground="${ground}"]`)[1]?.split('}')[0] || '';
  const palette = new Map();
  for (const [, key, hex] of (css.split('}')[0] + overrides).matchAll(/--dv-(\w+): #([a-f0-9]+);/g)) {
    palette.set(key, luminance(hex));
  }
  let min = Infinity;
  for (const ink of ['ink', 'text', 'num', 'muted']) {
    for (const fill of ['bg', 'head', 'selected']) {
      const ratio = palette.get(ink) / palette.get(fill);
      min = Math.min(min, Math.max(ratio, 1 / ratio));
    }
  }
  assert(min >= 4.5);
  console.log(ground, 'minimum palette contrast', min.toFixed(2));
}
