// node tests/atlas-drawing.test.mjs
// WHAT A FRAME OF THE MAP COSTS, counted with no browser (tests/atlas/recorder.mjs): nothing at rest and for a hand that only goes
// over it, and so much and no more for a pan, a zoom and what moves over a map that stands still. In a tree of 20,000 places.
// BUDGET=print only prints the numbers.
import assert from 'node:assert/strict';
import { recorder } from './atlas/recorder.mjs';
import * as Atlas from '../ui/lib/atlas/atlas.js';
import * as GL from '../ui/lib/atlas/gl.js';
import * as A from '../ui/lib/atlas/math.js';
/** @typedef {import('../ui/lib/atlas/index.js').Op} Op */
/** @typedef {import('../ui/lib/atlas/index.js').Rect} Rect */
/** @typedef {ReturnType<typeof page.take> & { frames: number }} Counts */

/** @template T @param {T} v @returns {NonNullable<T>} */
const there = v => { assert(v !== null && v !== undefined); return v; };
const print = process.env['BUDGET'] === 'print', page = recorder({ w: 1440, h: 900, dpr: 2 });
/** 40 shelves of 20 boxes of 25 things: 20,000, and each box has what a plug-in draws on it: a line of 200 points, bars, a name and a picture */
const FOLDERS = [40, 20, 25], WORDS = 'filter envelope chorus session voice pattern bridge mixer tape reverb cube matrix'.split(' ');
/** @type {Map<string, number>} */
const aspects = new Map();
/** @type {import('../ui/lib/atlas/index.js').Source & { face: (id: string) => ReturnType<typeof drawn> | undefined }} */
const source = { root: 'r', async chunk(id) {
  const depth = id.split('.').length - 1, n = there(FOLDERS[depth]), aspect = aspects.get(id) || 1.6, across = Math.ceil(Math.sqrt(n * 1.6)), down = Math.ceil(n / across);
  const l = [...Array(n).keys()], ids = [id, ...l.map(i => id + '.' + i)], last = depth === 2;
  const rects = [0, 0, 1, 1, ...l.flatMap(i => [(i % across + .04) / across, .04 + .95 * (Math.floor(i / across) + .04) / down, .92 / across, .95 * .92 / down])];
  l.forEach(i => aspects.set(there(ids[i + 1]), .92 / across * aspect / (.95 * .92 / down)));
  return { v: 1, id, rev: '1', aspect, ids, rects, up: ids.map((_, i) => i ? 0 : -1), names: ids.map((_, i) => i ? WORDS[(i * 7 + depth) % 12] + ' ' + i : 'All'),
    kind: ids.map(() => 0), kinds: [last ? 'thing' : 'folder'], color: ids.map((_, i) => i % 3), colors: ['#5b8def', '#e07a5f', '#4f9d7e'],
    more: ids.map((_, i) => last && i ? 0 : 1), size: ids.map(() => 25), notes: ids.map(() => '') };
}, async content(id) { return { id, rev: '1', type: 'text', lines: [], total: 0 }; }, async search() { return []; },
async path(id) { return id.split('.').map((_, i, l) => l.slice(0, i).join('.')).filter(Boolean); },
face(id) { return id.split('.').length === 3 ? drawn(id) : undefined; } };
/** what is drawn on a box: made once, as a plug-in's pictures are, and put where the box is */
/** @type {Map<string, Op[]>} */
const made = new Map();
function drawn(/** @type {string} */ id) {
  let marks = made.get(id);
  const n = Number(id.split('.').at(-1));
  if (!marks) made.set(id, marks = [{ op: 'rect', x: 0, y: 0, w: 200, h: 100, r: 4, color: '#eceeee', a: 1 },
    ...[...Array(12).keys()].map(i => ({ op: /** @type {const} */ ('rect'), x: 4 + i * 16, y: 60, w: 12, h: 8 + i, r: 1, color: '#8a9095', a: 1 })),
    { op: 'line', points: [...Array(400).keys()].map(i => i % 2 ? 50 + 20 * Math.sin(i / 9) : i / 2), width: 1.4, color: '#1c1e21', a: 1 },
    { op: 'text', x: 6, y: 16, size: 12, weight: 500, color: '#1c1e21', a: 1, text: there(WORDS[n % 12]), most: 60, role: 'line' },
    { op: 'image', src: `kit/a${n % 6}-24x24.png`, x: 170, y: 6, w: 22, h: 22, a: 1 },
    { op: 'image', src: `kit/b${n % 9}-320x200.png`, x: 60, y: 4, w: 104, h: 65, a: 1 }]);
  const say = marks;
  /** @type {((at: Rect & { a: number }) => Op[]) & { closed?: boolean }} */
  const face = ({ x, y, w, h, a }) => { const unit = Math.min(w / 200, h / 100); return unit > 0 ? [{ op: 'drawing', marks: say, x, y, w: 200, h: 100, unit, a, id: id + ' drawing' }] : []; };
  face.closed = true;
  return face;
}
let playing = false, at = 0;
/** @returns {Op[]} */
const lively = () => playing ? [{ op: 'rect', x: 200 + ++at, y: 0, w: 2, h: 900, r: 0, color: '#d23b1e', a: 1, id: 'now' }] : [];
const map = Atlas.create(page.el, { source, over: lively });
await page.step(60);
/** @type {Record<string, Record<string, number>>} */
const seen = {};
const each = (/** @type {Counts} */ q, /** @type {number} */ n) => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, Math.round(v / n * 100) / 100]));
/** what one frame of something takes, after some that the caches had to themselves @param {string} name @param {number} n @param {(i: number) => void} [hand] */
async function frames(name, n, hand) {
  await page.step(12, hand);
  const { frames: was } = map.stats;
  page.take();
  await page.step(n, hand && (i => hand(12 + i)));
  seen[name] = each({ ...page.take(), frames: map.stats.frames - was }, n);
  await page.step(60);
}
const wheel = (/** @type {(i: number) => object} */ q) => (/** @type {number} */ i) => page.hand('wheel', q(i));
await frames('rest', 60);
await frames('hover', 60, i => page.hand('pointermove', { pointerId: 1, clientX: 300 + 5 * i }));
const across = wheel(() => ({ deltaX: 40, deltaY: 0 }));
await page.step(60, across);
await frames('pan at the edge', 30, across);
const near = async (/** @type {number} */ share) => { const l = map.scene.shown.filter(s => s.depth === 1), s = there(l[Math.floor(l.length / 2) + 3]); map.look(A.hold(map.model.worldOf(s), { w: 1440, h: 900 }, { share })); await page.step(60); };
await near(.6);
await frames('pan', 30, wheel(i => ({ deltaX: i % 20 < 10 ? 40 : -40, deltaY: 1 })));
await frames('zoom', 30, wheel(i => ({ ctrlKey: true, deltaY: i % 30 < 15 ? -2 : 2 })));
playing = true;
await frames('what moves over it', 60, () => (map.lively || map.wake)());
playing = false;
map.home();
await page.step(60);
await frames('zoom, all 20,000 in sight', 30, wheel(i => ({ ctrlKey: true, deltaY: i % 30 < 15 ? -2 : 2 })));
// Cover the map at rest and in flight: it arrives, then nothing is drawn. Even a short visit away calls for a fresh frame.
for (const moving of [false, true]) {
  if (moving) map.fly({ ...map.view, z: map.view.z * 2 });
  assert.equal(map.model.moving, moving);
  if (moving) { map.rest(true); await page.step(200); assert.equal(map.model.moving, false); }
  const was = map.stats.frames;
  page.take();
  map.rest(true);
  await page.step(5, () => map.lively());
  assert.equal(map.stats.frames, was);
  assert.equal(page.take().draws, 0);
  map.rest(false);
  await page.step(1);
  assert.equal(map.stats.frames, was + 1);
  assert.ok(page.take().draws > 0);
}
map.close();
await page.step(1);
page.take();

// ---- what is not seen is not drawn, and what is seen is (gl.js by itself)
const cv = document.createElement('canvas'), gl = GL.create(cv, { woke() {}, measured() {} }), GROUND = '#f4f3ee';
/** @type {(x: number, y: number, w: number, h: number, color?: string, q?: { a?: number, line?: number }) => Op} */
const rect = (x, y, w, h, color = GROUND, q = {}) => ({ op: 'rect', x, y, w, h, r: 6, color, a: 1, ...q });
const marks = (/** @type {Op[]} */ list, /** @type {number | undefined} */ same = undefined) => { gl.draw(list, 1440, 900, GROUND, same); return page.take(); };
const paper = rect(20, 20, 1400, 860), dot = rect(700, 400, 9, 9, '#d23b1e');
/** how many of them are drawn. The ground has the color of the paper, so that is not drawn either */
/** @type {Record<string, [number, Op[]]>} */
const under = {
  'a box on its own color': [0, [paper, rect(40, 40, 900, 700)]],
  'one over something': [3, [rect(20, 20, 1400, 860, '#ffffff'), dot, rect(40, 40, 900, 700, '#ffffff')]],
  'one on its own color, after something': [3, [paper, dot, rect(40, 40, 900, 700), dot]],
  'one beside something': [1, [paper, dot, rect(40, 40, 600, 700)]],
  'one that can be seen through': [1, [paper, rect(40, 40, 900, 700, GROUND, { a: .5 })]],
  'one of another color, and one of its own on that': [1, [rect(20, 20, 1400, 860, '#ffffff'), rect(40, 40, 900, 700, '#ffffff')]],
  'one that comes out of its own color': [2, [rect(20, 20, 700, 860, '#ffffff'), rect(40, 40, 900, 700, '#ffffff')]],
  'a frame': [1, [paper, rect(40, 40, 900, 700, GROUND, { line: 2 })]],
  'a line across': [3, [{ op: 'line', points: [0, 0, 1440, 900], width: 1, color: '#d23b1e', a: 1 }, rect(400, 200, 600, 500), dot]],
};
const drawnOf = Object.entries(under).map(([k, [n, list]]) => [k, n, marks(list).marks]);
const long = [paper, ...[...Array(50).keys()].map(i => rect(30 + 20 * i, 40, 9, 9, '#5b8def'))];
marks([...long, dot]);
const first = marks([...long, dot], 51), again = marks([...long, dot], 51), other = marks([...long, dot]), after = marks([...long, dot], 51);
gl.close();
page.close();
if (print) { console.table(seen); process.exit(0); }

for (const [k, want, got] of drawnOf) assert.equal(got, want, `${k}: ${got} marks`);
assert.equal(first.marks, 51, 'the marks that stay are drawn once');
assert.deepEqual([again.marks, again.blits], [1, 1], 'then only what moves over them is');
assert.equal(other.marks, 51, 'and all of them when they are others');
assert.equal(after.marks, 51, 'and what stayed before that is not taken for what stays now');

/** No more than this for one frame. They are a little over what it takes now (BUDGET=print): when one is passed, find out why first */
/** @type {Record<string, Record<string, number>>} */
const BUDGET = {
  'rest': { frames: 0, calls: 0, asked: 0, layouts: 0 },
  'hover': { frames: 0, calls: 0 },
  'pan at the edge': { frames: 0, calls: 0, layouts: 0 },
  'pan': { frames: 1, calls: 400, marks: 18000, filled: 3.9, read: .3, pictures: .2, measured: .5, layouts: 0 },
  'zoom': { frames: 1, calls: 340, marks: 15000, filled: 3.8, read: .8, pictures: .2, measured: .5, layouts: 0 },
  // (filled: the window cleared, as Metal needs, and the kept picture laid on it)
  'what moves over it': { frames: 1, calls: 20, marks: 300, filled: 2.2, read: 0, pictures: 0, measured: 0, layouts: 0 },
  'zoom, all 20,000 in sight': { frames: 1, calls: 20, marks: 2300, filled: 2.2, read: .2, pictures: .2, measured: .5, layouts: 0 },
};
for (const [name, most] of Object.entries(BUDGET)) for (const [k, v] of Object.entries(most)) {
  const got = there(seen[name]?.[k]);
  assert(got <= v, `${name}: ${k} is ${got} for a frame, and may be ${v}`);
}
console.log('atlas-drawing: ok');
process.exit(0);
