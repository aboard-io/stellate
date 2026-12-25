// Stellate component audit and library-index checks. MIT
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const need = createRequire(import.meta.url);
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const T = need('../tools/atlas/adapters/traits.js');
const kinds = Object.keys(T), marks = new Set();

for (const [kind, t] of Object.entries(T)) {
  assert.deepEqual(Object.keys(t).sort(), ['far', 'lock', 'near'], kind);
  for (const s of [t.far, t.near]) assert.ok(typeof s === 'string' && s.trim(), kind);
  assert.ok(!marks.has(t.far), kind + ' repeats a mark description');
  marks.add(t.far);
  const l = t.lock;
  if (l === null) continue;
  assert.ok(Object.keys(l).every(k => ['width', 'height', 'minWidth', 'scroll', 'zoom'].includes(k)), kind);
  const size = n => Number.isFinite(n) && n > 0;
  assert.ok(size(l.width) && size(l.height), kind);
  if ('minWidth' in l) assert.ok(size(l.minWidth) && l.minWidth <= Math.min(l.width, 390), kind);
  assert.ok(['none', 'x', 'y', 'both'].includes(l.scroll), kind);
  assert.ok(['none', 'x', 'both'].includes(l.zoom), kind);
}
assert.equal(T.folder.lock, null);
assert.equal(T.track.lock, null);
assert.equal(T.region.lock.zoom, 'both');
assert.equal(T.clip.lock.zoom, 'x');
assert.equal(T.mixing.lock.zoom, 'none');

// Component audit (docs/ZUI-COMPONENTS.md) against ui/daw*, ui/kit*, and ui/library-index.json.
const audit = read('docs/ZUI-COMPONENTS.md');
const files = dir => fs.readdirSync(new URL('../ui/' + dir, import.meta.url)).map(name => dir + name);
const sources = [...files('').filter(f => /^(daw|room|surface|rack-|studio-|.*-studio).*\.js$/.test(f)),
  ...files('kit/').filter(f => /\.(js|css)$/.test(f)), ...files('kit/classics/').filter(f => f.endsWith('.js'))];
const registered = new Set();
for (const file of sources) {
  if (file.startsWith('kit/') && file.endsWith('.js')) {
    for (const [, kind] of read('ui/' + file).matchAll(/^(?:K\.)?define\('([^']+)'/gm)) registered.add(kind);
  }
}
for (const kind of registered) assert.ok(Object.hasOwn(T, kind), 'Missing kit kind ' + kind);
for (const kind of kinds) assert.ok(audit.includes('`' + kind + '`'), 'Missing audit kind ' + kind);
const rows = audit.split('\n').filter(line => /^\| .* \| (?:Pass|F[123])\b/.test(line));
for (const line of rows) {
  assert.equal(line.split('|').length, 7, line);
  assert.match(line.split('|')[1], /\.(?:js|css|md):\d+/, line);
}

const catalogue = JSON.parse(read('ui/library-index.json'));
for (const shelf of ['studios', 'racks']) {
  const ids = new Set();
  for (const { id, kind } of catalogue[shelf]) {
    assert.ok(T[kind]?.lock && audit.includes('`' + kind + '`'), shelf + '/' + id);
    ids.add(id);
  }
  assert.ok(ids.size > 0);
}
console.log(`atlas-on-stellate-traits: ${kinds.length} kinds, ${registered.size} kit kinds, ${rows.length} audited rows`);
