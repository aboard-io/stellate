// Stellate component audit, surface-map kinds, ui/room.css palette contrast, and library-index checks. MIT
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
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

// Run the Stellate song layout in ui/surface-map.js.
const patch = { name: 'Test', filter: 0, ops: [{ type: 'OSC' }] };
const tracks = [{ mode: 0, patch, inserts: [{ type: 'TEST' }] }, { mode: 3, kit: [patch] }, { mode: 4 },
  ...['AUDIO', 'MIDI'].map(freeKind => ({ mode: 0, free: true, freeKind, freeClips: [{}], patch }))];
const song = { tracks, sections: [{ bars: 4 }], progs: [{ id: 0, chords: [] }], fx: [{ type: 'OFF' }], mix: {} };
const icon = () => ({ id: 'test' });
const window = {
  S88L10n: { t: String }, S88: { song, MAX_INSERTS: 4, FILTERS: ['Low'], INSERT_TYPES: [] }, S88App: { maxTracks: () => 16 },
  S88Plain: {}, S88Controls: {}, S88Schema: {}, S88SynthIcons: { of: icon, ofPatch: icon, ofOp: icon },
};
const declared = new Set(), built = new Set();
{
  const file = 'ui/surface-map.js', source = read(file);
  vm.runInNewContext(source, { window, globalThis: window }, { filename: file });
  for (const [, kind] of source.matchAll(/\bkind\s*:\s*['"]([^'"]+)['"]/g)) declared.add(kind);
}
{
  const g = {
    G: { PF: { fields: { lfo: {} } }, FILT: [], COL: [] }, bars: () => 4,
    X: { top: () => [{ id: 'tempo', h: 32 }] }, Z: { shapeOf: () => true }, moves: { lanes: () => [] },
    chordName: String, nice: String, color: () => '#111111', secName: String, secStart: () => 0, secBars: q => q.bars,
    sceneAt: () => ({ prog: 0 }), patAt: () => 0, padsOf: () => ['Pad'], clipSpans: () => [{ from: 0, to: 4 }],
  };
  for (const item of window.S88SurfaceMap(g).build().items) built.add(item.kind);
}
for (const kind of new Set([...declared, ...built])) assert.ok(Object.hasOwn(T, kind), 'Missing surface kind ' + kind);
assert.deepEqual(built, declared);

// Verify Stellate's ui/room.css palette matches docs/ZUI-DESIGN.md contrast ratios.
const raw = read('ui/room.css'), design = read('docs/ZUI-DESIGN.md');
function light(token) {
  const hex = raw.match(new RegExp('--' + token + ': *(#[a-f0-9]{6})', 'i'))[1];
  const [r, g, b] = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
for (const [fg, backgrounds, min] of [['ink', ['surf', 'bg', 'rec', 'green', 'amber', 'cyan', 'orange'], 4.5],
  ['mut', ['surf', 'bg', 'rec'], 4.5], ['blue', ['surf', 'bg', 'rec'], 3], ['violet', ['surf'], 4.5], ['red', ['surf'], 3]]) {
  for (const bg of backgrounds) {
    const a = light(fg), b = light(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    assert.ok(ratio >= min, fg + '/' + bg);
    assert.ok(design.includes(ratio.toFixed(2)), 'Update contrast in design for ' + fg + '/' + bg);
  }
}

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
console.log(`atlas-on-stellate-traits: ${kinds.length} kinds, ${built.size} surface kinds, ${registered.size} kit kinds, ${rows.length} audited rows`);
