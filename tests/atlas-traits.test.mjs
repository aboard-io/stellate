// The map's own traits, design contrast ratios, and lock gesture traces (without a page). MIT
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as A from '../ui/lib/atlas/math.js';
import * as Lock from '../ui/lib/atlas/lock.js';
import T from '../ui/lib/atlas/traits.js';
/** @typedef {keyof typeof T} Kind */
const read = (/** @type {string} */ path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
/** @param {string} k @returns {k is Kind} */
const isKind = k => Object.hasOwn(T, k);
const kinds = Object.keys(T).filter(isKind);
/** @type {Set<string>} */ const marks = new Set();
for (const [kind, t] of Object.entries(T)) {
  assert.deepEqual(Object.keys(t).sort(), ['far', 'lock', 'near'], kind);
  for (const s of [t.far, t.near]) assert.ok(typeof s === 'string' && s.trim(), kind);
  assert.ok(!marks.has(t.far), kind + ' repeats a mark description');
  marks.add(t.far);
  const l = t.lock;
  if (l === null) continue;
  assert.ok(Object.keys(l).every(k => ['width', 'height', 'minWidth', 'scroll', 'zoom'].includes(k)), kind);
  const size = (/** @type {number} */ n) => Number.isFinite(n) && n > 0;
  assert.ok(size(l.width) && size(l.height), kind);
  if ('minWidth' in l) assert.ok(l.minWidth !== undefined && size(l.minWidth) && l.minWidth <= Math.min(l.width, 390), kind);
  assert.ok(['none', 'x', 'y', 'both'].includes(l.scroll), kind);
  assert.ok(['none', 'x', 'both'].includes(l.zoom), kind);
}
assert.equal(T.folder.lock, null);
assert.equal(T.symbol.lock, null);
assert.equal(T.asset.lock?.zoom, 'both');
assert.equal(T.component.lock?.zoom, 'none');
assert.equal(T.file.lock?.zoom, 'none');
console.log('traits:', kinds.length, 'kinds,', kinds.filter(k => T[k].lock).length, 'lockable');

// Verify the palette contrast ratios documented in docs/ZUI-DESIGN.md.
const design = read('docs/ZUI-DESIGN.md');
const palette = {
  surf: '#FFFFFF', bg: '#F4F3EE', rec: '#E8E6DE',
  ink: '#111111', mut: '#4A4A44', blue: '#1D5BFF',
  amber: '#FFB800', green: '#00A859', cyan: '#0099CC',
  orange: '#F06A00', violet: '#7B2CBF', red: '#E52521',
};
function light(/** @type {keyof typeof palette} */ token) {
  const hex = palette[token];
  assert.ok(design.toUpperCase().includes(hex), 'Token hex missing in docs/ZUI-DESIGN.md: ' + token);
  const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  assert(r !== undefined && g !== undefined && b !== undefined);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
for (const [fg, backgrounds, min] of /** @type {const} */ ([['ink', ['surf', 'bg', 'rec', 'green', 'amber', 'cyan', 'orange'], 4.5],
  ['mut', ['surf', 'bg', 'rec'], 4.5], ['blue', ['surf', 'bg', 'rec'], 3], ['violet', ['surf'], 4.5], ['red', ['surf'], 3]])) {
  console.log(fg, backgrounds.map(bg => {
    const a = light(fg), b = light(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    assert.ok(ratio >= min, fg + '/' + bg);
    assert.ok(design.includes(ratio.toFixed(2)), 'Update contrast in design for ' + fg + '/' + bg);
    return bg + ' ' + ratio.toFixed(2);
  }).join(', '));
}

// Stress the boundary with the actual lock machine. These are gesture traces, not user timing measurements.
// `component` has zoom:'none' (desk), `asset` has zoom:'both' (grid).
const create = () => Lock.create({ traits: id => isKind(id) ? T[id].lock : null });
/** @param {number} factor @param {number} cover @param {boolean} ended @param {Kind} facing @param {boolean} [edge] @returns {import('../ui/lib/atlas/index.js').LockEvent} */
const zoom = (factor, cover, ended, facing, edge) => ({ type: 'zoom', factor, cover, ended, facing, ...(edge === undefined ? {} : { edge }) });
function enter(/** @type {Kind} */ id) {
  const l = create();
  l.send({ type: 'press', id });
  l.send({ type: 'arrived' });
  assert.equal(l.state, 'locked');
  return l;
}
function exit(/** @type {Kind} */ id, /** @type {number} */ factor, edge = true) {
  const l = enter(id);
  l.send(zoom(factor, 1, false, id, edge));
  const goes = l.goes;
  l.send(zoom(factor, 1, true, id, edge));
  assert.equal(goes, l.state === 'leaving');
  return goes;
}
const pinch = (/** @type {number} */ start) => A.pinch({ x: 0, y: 0, z: 1 }, [0, 0], [start, 0], [0, 0], [1, 0]).z;
for (const id of /** @type {const} */ (['component', 'asset'])) {
  const first = (/** @type {(n: number) => number} */ scale) => [...Array(120).keys()].map(i => i + 1).find(n => exit(id, scale(n)));
  const fingers = first(pinch), wheel = first(n => A.wheelFactor(50) ** n), ticks = first(n => A.notch(-n));
  console.log(id, 'first exit: start gap', fingers, 'px, +50 Ctrl samples', wheel, 'or outward notch factors', ticks);
  assert.deepEqual([fingers, wheel, ticks], id === 'component' ? [41, 2, 3] : [54, 2, 4]);
  assert.equal(exit(id, enter(id).line()), false);
  const l = enter(id);
  for (let i = 0; i < 3; ++i) l.send(zoom(0.65, 1, true, id, true));
  assert.equal(l.state, 'locked');
  l.send({ type: 'close' });
  assert.equal(l.state, 'leaving');
}
assert.equal(exit('asset', 0.2, false), false);
const win = { w: 390, h: 800 }, strip = { x: 0, y: 380, w: 368, h: 40 };
const c = A.cover(strip, win), area = strip.w * strip.h / (win.w * win.h);
const look = create();
look.send(zoom(1.01, A.faced(strip, win), false, 'asset'));
console.log('phone strip: cover', (100 * c).toFixed(2), '%, area', (100 * area).toFixed(2), '%, state', look.state);
assert.equal(look.state, 'free'); // (a row is read, not entered)
const key = create();
key.send({ type: 'key', key: 'Enter' });
assert.equal(key.state, 'free');
console.log('Enter from free:', key.state);
key.send(zoom(1, 0.5, true, 'asset'));
key.send({ type: 'key', key: 'Enter' });
assert.equal(key.state, 'locking');
key.send({ type: 'arrived' });
key.send({ type: 'key', key: 'Escape' });
assert.equal(key.state, 'leaving');
const wheel = create();
wheel.send(zoom(A.notch(1), 0.62 * A.notch(1), true, 'asset'));
console.log('one inward notch from 62%:', 62 * A.notch(1), '%, state', wheel.state);
assert.equal(wheel.state, 'approach'); // (the notch after leaving is for looking)
wheel.send(zoom(A.notch(2), 0.62 * A.notch(2), true, 'asset'));
assert.equal(wheel.state, 'locking');

const reversed = enter('component');
reversed.send(zoom(A.wheelFactor(50) ** 2, 1, false, 'component'));
assert.ok(reversed.goes);
reversed.send(zoom(A.wheelFactor(50), 1, true, 'component'));
assert.equal(reversed.state, 'locked');
