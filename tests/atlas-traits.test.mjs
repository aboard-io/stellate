// The inventory and the design decisions one can check without a page.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const need = createRequire(import.meta.url), read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const T = need('../ui/lib/atlas/traits.js'), A = need('../ui/lib/atlas/math.js'), Lock = need('../ui/lib/atlas/lock.js');
const browser = {};
vm.runInNewContext(read('ui/lib/atlas/traits.js'), browser);
assert.deepEqual(JSON.parse(JSON.stringify(browser.S88AtlasTraits)), T);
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

// Run both layouts. The helpers supply song data only. Constructing the map must not need a DOM.
const patch = { name: 'Test', filter: 0, ops: [{ type: 'OSC' }] };
const tracks = [{ mode: 0, patch, inserts: [{ type: 'TEST' }] }, { mode: 3, kit: [patch] }, { mode: 4 },
  ...['AUDIO', 'MIDI'].map(freeKind => ({ mode: 0, free: true, freeKind, freeClips: [{}], patch }))];
const song = { tracks, sections: [{ bars: 4 }], progs: [{ id: 0, chords: [] }], fx: [{ type: 'OFF' }], mix: {} };
const icon = () => ({ id: 'test' });
const window = { S88: { song, MAX_INSERTS: 4, FILTERS: ['Low'], INSERT_TYPES: [] }, S88App: { maxTracks: () => 16 },
  S88Plain: {}, S88Controls: {}, S88Schema: {}, S88SynthIcons: { of: icon, ofPatch: icon, ofOp: icon } };
const declared = new Set(), built = new Set();
for (const file of ['lib/surface/layout', 'surface-folders', 'surface-land', 'surface-map']) {
  const source = read('ui/' + file + '.js');
  vm.runInNewContext(source, { window, globalThis: window }, { filename: file });
  // Catch literal kinds in conditional paths the sample song never takes as well.
  if (['surface-map', 'surface-land'].includes(file))
    for (const [, kind] of source.matchAll(/\bkind\s*:\s*['"]([^'"]+)['"]/g)) declared.add(kind);
}
for (const mapped of [false, true]) for (const tall of [false, true]) {
  const g = { mapped, tall, G: { PF: { fields: { lfo: {} } }, FILT: [], COL: [] }, bars: () => 4,
    X: { top: () => [{ id: 'tempo', h: 32 }] }, Z: { shapeOf: () => true }, moves: { lanes: () => [] },
    chordName: String, nice: String, color: () => '#111111', secName: String, secStart: () => 0, secBars: q => q.bars,
    sceneAt: () => ({ prog: 0 }), patAt: () => 0, padsOf: () => ['Pad'], clipSpans: () => [{ from: 0, to: 4 }],
    browse: { shelves: [{ id: 'effects', name: 'Effects', families: [{ name: 'Space', items: [{ id: 'test', name: 'Test' }] }] }] },
    book: { parts: [{ id: 'start', chapters: ['one'] }] }, chapter: () => ({ cols: 1, title: 'One' }) };
  for (const item of window.S88SurfaceMap(g).build().items) built.add(item.kind);
}
for (const kind of new Set([...declared, ...built])) assert.ok(Object.hasOwn(T, kind), 'Missing surface kind ' + kind);
assert.deepEqual(built, declared);
console.log('traits:', kinds.length, 'kinds,', kinds.filter(k => T[k].lock).length, 'lockable,', built.size, 'surface kinds built');

// Use the palette in the page, so a palette change can invalidate the design.
const raw = read('ui/raw.css'), design = read('docs/ZUI-DESIGN.md');
function light(token) {
  const hex = raw.match(new RegExp('--' + token + ': *(#[a-f0-9]{6})', 'i'))[1];
  const [r, g, b] = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
for (const [fg, backgrounds, min] of [['ink', ['surf', 'bg', 'rec', 'green', 'amber', 'cyan', 'orange'], 4.5],
  ['mut', ['surf', 'bg', 'rec'], 4.5], ['blue', ['surf', 'bg', 'rec'], 3], ['violet', ['surf'], 4.5], ['red', ['surf'], 3]]) {
  console.log(fg, backgrounds.map(bg => {
    const a = light(fg), b = light(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    assert.ok(ratio >= min, fg + '/' + bg);
    assert.ok(design.includes(ratio.toFixed(2)), 'Update contrast in design for ' + fg + '/' + bg);
    return bg + ' ' + ratio.toFixed(2);
  }).join(', '));
}

// Stress the boundary with the actual lock machine. These are gesture traces, not user timing measurements.
const create = () => Lock.create({ traits: id => T[id].lock });
const zoom = (factor, cover, ended, facing, edge) => ({ type: 'zoom', factor, cover, ended, facing, edge });
function enter(id) {
  const l = create();
  l.send({ type: 'press', id });
  l.send({ type: 'arrived' });
  assert.equal(l.state, 'locked');
  return l;
}
function exit(id, factor, edge = true) {
  const l = enter(id);
  l.send(zoom(factor, 1, false, id, edge));
  const goes = l.goes;
  l.send(zoom(factor, 1, true, id, edge));
  assert.equal(goes, l.state === 'leaving');
  return goes;
}
const pinch = start => A.pinch({ x: 0, y: 0, z: 1 }, [0, 0], [start, 0], [0, 0], [1, 0]).z;
for (const id of ['mixing', 'region']) {
  const first = scale => Array.from({ length: 120 }, (_, i) => i + 1).find(n => exit(id, scale(n)));
  const fingers = first(pinch), wheel = first(n => A.wheelFactor(50) ** n), ticks = first(n => A.notch(-n));
  console.log(id, 'first exit: start gap', fingers, 'px, +50 Ctrl samples', wheel, 'or outward notch factors', ticks);
  assert.deepEqual([fingers, wheel, ticks], id === 'mixing' ? [41, 2, 3] : [54, 2, 4]);
  assert.equal(exit(id, enter(id).line()), false);
  const l = enter(id);
  for (let i = 0; i < 3; ++i) l.send(zoom(0.65, 1, true, id, true));
  assert.equal(l.state, 'locked');
  l.send({ type: 'close' });
  assert.equal(l.state, 'leaving');
}
assert.equal(exit('region', 0.2, false), false);
const win = { w: 390, h: 800 }, strip = { x: 0, y: 380, w: 368, h: 40 };
const c = A.cover(strip, win), area = strip.w * strip.h / (win.w * win.h);
const look = create();
look.send(zoom(1.01, A.faced(strip, win), false, 'region'));
console.log('phone strip: cover', (100 * c).toFixed(2), '%, area', (100 * area).toFixed(2), '%, state', look.state);
assert.equal(look.state, 'free'); // (a row is read, not entered)
const key = create();
key.send({ type: 'key', key: 'Enter' });
assert.equal(key.state, 'free');
console.log('Enter from free:', key.state);
key.send(zoom(1, 0.5, true, 'region'));
key.send({ type: 'key', key: 'Enter' });
assert.equal(key.state, 'locking');
key.send({ type: 'arrived' });
key.send({ type: 'key', key: 'Escape' });
assert.equal(key.state, 'leaving');
const wheel = create();
wheel.send(zoom(A.notch(1), 0.62 * A.notch(1), true, 'region'));
console.log('one inward notch from 62%:', 62 * A.notch(1), '%, state', wheel.state);
assert.equal(wheel.state, 'approach'); // (the notch after leaving is for looking)
wheel.send(zoom(A.notch(2), 0.62 * A.notch(2), true, 'region'));
assert.equal(wheel.state, 'locking');

const reversed = enter('mixing');
reversed.send(zoom(A.wheelFactor(50) ** 2, 1, false, 'mixing'));
assert.ok(reversed.goes);
reversed.send(zoom(A.wheelFactor(50), 1, true, 'mixing'));
assert.equal(reversed.state, 'locked');

// Check that the audit names the source of each component, including the kit's registered children.
const audit = read('docs/ZUI-COMPONENTS.md');
const files = dir => fs.readdirSync(new URL('../ui/' + dir, import.meta.url)).map(name => dir + name);
const sources = [...files('').filter(f => /^(daw|room|surface|rack-|studio-|.*-studio).*\.js$/.test(f)),
  ...files('kit/').filter(f => /\.(js|css)$/.test(f)), ...files('kit/classics/').filter(f => f.endsWith('.js'))];
const registered = new Set();
for (const file of sources) {
  assert.ok(audit.includes(file + ':'), 'Missing audit reference ' + file);
  if (file.startsWith('kit/') && file.endsWith('.js'))
    for (const [, kind] of read('ui/' + file).matchAll(/^(?:K\.)?define\('([^']+)'/gm)) registered.add(kind);
}
for (const kind of registered) assert.ok(Object.hasOwn(T, kind), 'Missing kit kind ' + kind);
for (const kind of kinds) assert.ok(audit.includes('`' + kind + '`'), 'Missing audit kind ' + kind);
const rows = audit.split('\n').filter(line => /^\| .* \| (?:Pass|F[123])\b/.test(line));
for (const line of rows) {
  assert.equal(line.split('|').length, 7, line);
  assert.match(line.split('|')[1], /\.(?:js|css|md):\d+/, line);
}
console.log('audit:', sources.length, 'source files referenced,', registered.size, 'registered kit kinds,', rows.length, 'graded rows');

// Catalogue entries share renderers. A new renderer kind needs its own row and traits.
const catalogue = JSON.parse(read('ui/library-index.json'));
for (const shelf of ['studios', 'racks']) {
  const ids = new Set();
  for (const { id, kind } of catalogue[shelf]) {
    assert.ok(T[kind]?.lock && audit.includes('`' + kind + '`'), shelf + '/' + id);
    ids.add(id);
  }
  assert.ok(ids.size > 0);
  console.log(shelf, ids.size, 'distinct catalogue ids with an audited renderer kind');
}
const lines = new Map();
let references = 0;
for (const row of rows) {
  let path;
  for (const [, file, first, last] of row.split('|')[1].matchAll(/([\w./-]+\.(?:js|css|md))?:(\d+)(?:–(\d+))?/g)) {
    if (file) path = file.startsWith('docs/') ? file : 'ui/' + file;
    if (!lines.has(path)) lines.set(path, read(path).split('\n'));
    const source = lines.get(path);
    assert.ok(source[first - 1]?.trim() && (!last || (+last >= +first && source[last - 1]?.trim())), path + ':' + first);
    ++references;
  }
}
console.log(references, 'source locations checked for nonempty lines');
