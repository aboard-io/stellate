// node tests/atlas-bands.test.mjs
import assert from 'node:assert/strict';
import * as A from '../ui/lib/atlas/math.js';
import * as Model from '../ui/lib/atlas/model.js';
import * as Scene from '../ui/lib/atlas/scene.js';
import * as Access from '../ui/lib/atlas/access.js';
import * as Columns from '../ui/lib/atlas/columns.js';
/** @typedef {import('../ui/lib/atlas/index.js').Rect} Rect */
/** @typedef {import('../ui/lib/atlas/index.js').Op} Op */
/** @typedef {import('../ui/lib/atlas/index.js').Chunk} Chunk */
/** @typedef {{ id: string, kids: Node[], more: number, note: string }} Node */
/** a chunk that is still written @typedef {{ -readonly [K in keyof Chunk]: Chunk[K] extends readonly (infer T)[] ? T[] : Chunk[K] }} Draft */
/** @typedef {Model.MapSource & { chunks: Map<string, Chunk> }} Made */

/** @template T @param {T} v @returns {NonNullable<T>} */
const there = v => { assert(v !== null && v !== undefined); return v; };
let seed = 88317;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
/** @template T @param {readonly T[]} list @returns {NonNullable<T>} */
const pick = list => there(list[Math.floor(random() * list.length)]);
const measure = (/** @type {string} */ t) => Array.from(t).length * 0.56;
const wait = () => new Promise(resolve => setImmediate(resolve));
const close = (/** @type {number} */ a, /** @type {number} */ b, tolerance = 1e-6) =>
  assert(Math.abs(a - b) < tolerance, `${a} vs ${b}`);
/** @param {Rect | null} a @param {Rect | null} b @param {number} [tolerance] */
function same(a, b, tolerance) {
  assert(a && b);
  for (const key of /** @type {const} */ (['x', 'y', 'w', 'h'])) close(a[key], b[key], tolerance);
}
const headingsOf = (/** @type {readonly Op[]} */ list) => list.filter(o => o.op === 'text').filter(o => o.role === 'heading');
const idOf = (/** @type {Op} */ o) => { assert('id' in o && o.id !== undefined); return o.id; };
const phone = { w: 390, h: 744 };
/** @type {(id: string, kids?: Node[], more?: number, note?: string) => Node} */
const node = (id, kids = [], more = 0, note = '') => ({ id, kids, more, note });

// Pack the same kind of tree with cuts at arbitrary depths. A cut has
// its own coordinates but its outer entry still owns the name and note.
/** @param {Node} tree @param {(n: Node) => boolean} cut @returns {Made} */
function source(tree, cut, aspect = 1) {
  /** @type {Map<string, Chunk>} */ const chunks = new Map();
  /** @type {Map<string, string[]>} */ const paths = new Map();
  /** @param {Node} root @param {number} aspect @param {string[]} path */
  function pack(root, aspect, path) {
    /** @type {Draft} */
    const c = { v: 1, id: root.id, rev: '1', aspect, ids: [], up: [], names: [], more: [],
      notes: [], size: [], rects: [], kind: [], kinds: ['folder'], colors: ['#808080'], color: [] };
    chunks.set(root.id, c);
    /** @param {Node} n @param {number} up @param {Rect} r */
    function add(n, up, r) {
      const i = c.ids.length, split = i && n.kids.length && cut(n);
      if (i) paths.set(n.id, [...path, root.id]);
      c.ids.push(n.id);
      c.up.push(up);
      c.names.push(n.id);
      c.more.push(n.more | (split ? 1 : 0));
      c.notes.push(n.note);
      c.size.push(0);
      c.kind.push(0);
      c.color.push(0);
      c.rects.push(r.x, r.y * aspect, r.w, r.h * aspect);
      if (split) return pack(n, r.w / r.h, [...path, root.id]);
      const boxes = A.strips(n.kids.map(() => 1 + random() * 6), A.ground(r));
      n.kids.forEach((kid, j) => add(kid, i, there(boxes[j])));
    }
    add(root, -1, { x: 0, y: 0, w: 1, h: 1 / aspect });
  }
  pack(tree, aspect, []);
  return { root: tree.id, chunks, chunk: async id => there(chunks.get(id)), path: async id => there(paths.get(id)), search: async () => [],
    content: async id => ({ id, rev: '1', type: 'text', lines: ['a line'], total: 1 }) };
}

/** @param {Made} src */
async function mount(src, win = phone, top = 0, still = true) {
  const m = Model.create({ source: src, measure, top, still: () => still,
    traits: n => n.more & 2 ? { width: 200, height: 200, scroll: 'none', zoom: 'none' } : null });
  let time = 0;
  const tick = () => m.tick(time += 16, win).list;
  for (let i = 0; i < 3; ++i) { tick(); await wait(); }
  return { m, tick };
}

const pair = () => [node('one'), node('two')];
const chain = () => node('root', [node('Eastern religions', [
  node('Indian religions', [node('Branches', pair())])])]);
const names = /** @type {const} */ (['Eastern religions', 'Indian religions', 'Branches']);
const title = names.join(' / ');
for (const cut of [false, true]) {
  const src = source(chain(), () => cut);
  const { m, tick } = await mount(src, { w: 900, h: 1000 });
  const first = m.scene.of(names[0]);
  for (let i = 0; i < 6; ++i) {
    await wait();
    tick();
    same(first, m.scene.of(names[0]));
  }
  const list = there(tick());
  const heads = headingsOf(list);
  assert.deepEqual(heads.map(o => o.text), [title]);
  assert.equal(list.filter(o => idOf(o).endsWith(' edge')).length, 1);
  const head = there(heads[0]); assert.equal(m.scene.at(head.x, head.y)?.id, 'Branches');
  const rows = Access.tree(m.space, m.scene, 'Branches');
  assert.deepEqual(rows.slice(1, 4).map(r => r.name), names);
  for (const id of names) {
    same(m.scene.of(names[0]), m.scene.of(id));
    assert.equal(Columns.read(m.space, id)?.current.id, id);
    m.find([id]);
    m.run('eye.go', { id, now: true });
    const l = there(tick());
    assert.equal(m.chosen, id);
    assert(l.some(o => 'id' in o && o.id === 'Branches chosen'));
    same(m.scene.of(id), A.place(m.view, there(m.placeOf(id))));
    m.run('eye.over', { id, x: 0.5, y: 0.5, wide: 246, now: true });
    const short = there(headingsOf(there(tick()))[0]);
    assert(short.text.startsWith('…') && short.text.endsWith('Branches'));
    close(there(m.scene.of(id)).w, 246);
  }
  m.close();
}

// A sibling, even one too small to see, or facts on the wrapper end a chain.
/** @type {[number, string, boolean?][]} */
const breaks = [[2, ''], [8, ''], [0, 'a fact'], [0, '', true]];
for (const [more, note, extra] of breaks) {
  const wrapper = node('outside', [node('inside', pair())], more, note);
  if (extra) wrapper.kids.push(node('sibling'));
  const { m, tick } = await mount(source(node('root', [wrapper]), () => true));
  await wait();
  const list = there(tick());
  assert(headingsOf(list).some(o => o.id === 'outside'));
  assert(there(m.scene.of('inside')).y > there(m.scene.of('outside')).y);
  m.close();
}

let anchors = 0, drawn = 0, headings = 0, worst = 0, hits = 0;
/** @param {readonly Op[]} list @param {{ w: number, h: number }} win @param {number} top */
function checkHeadings(list, win, top) {
  for (const [i, o] of list.entries()) {
    if (o.op !== 'text' || o.role !== 'heading') continue;
    ++headings;
    const left = o.x, right = left + measure(o.text) * o.size;
    const y = o.y - o.size * 0.92, end = o.y + o.size * 0.28;
    assert(left >= 0 && right <= win.w + 1e-6 && y >= top - 1e-6 && end <= win.h + 1e-6);
    for (const b of list.slice(i + 1)) {
      if (!idOf(b).endsWith(' head')) continue;
      assert('w' in b);
      assert(b.x >= right || b.x + b.w <= left || b.y >= end - 1e-6 || b.y + b.h <= y + 1e-6,
        `${o.id} under ${idOf(b)}`);
    }
  }
}

for (let tree = 0; tree < 20; ++tree) {
  /** @type {string[]} */ const leaves = [];
  let serial = 0;
  /** @param {number} depth @returns {Node} */
  function grow(depth) {
    const id = 'n' + serial++;
    if (depth === 0) { leaves.push(id); return node(id, [], 2); }
    const n = 1 + Math.floor(random() * 3);
    return node(id, Array.from({ length: n }, () => grow(depth - 1)));
  }
  const src = source(node('root', [grow(5), grow(3)]), () => random() < 0.4, 0.6 + random());
  const win = pick([phone, { w: 1280, h: 800 }]), top = pick([0, 52]);
  const { m, tick } = await mount(src, win, top);
  m.space.begin();
  for (const id of src.chunks.keys()) m.space.get(id, 0);
  m.space.end();
  await wait();
  const unit = pick([1, 1.5, 2]);
  m.run('type.size', { times: unit });
  for (let trial = 0; trial < 16; ++trial) {
    const id = pick(leaves), share = pick([0.72, 0.86, 1]);
    m.run('eye.go', { id, share, now: true });
    tick();
    // Large type may leave a narrow ancestor closed. Navigation still
    // knows the exact location, even for an offscreen lock target.
    const visible = m.scene.of(id);
    const leaf = visible || m.known(id);
    assert(leaf, id);
    close(leaf.x + leaf.w / 2, win.w / 2);
    close(leaf.y + leaf.h / 2, (win.h + top) / 2);
    close(Math.max(leaf.w / win.w, leaf.h / (win.h - top)), share);
    const u = 0.15 + 0.7 * random(), v = 0.3 + 0.5 * random();
    const x = leaf.x + u * leaf.w, y = leaf.y + v * leaf.h;
    const point = A.toWorld(m.view, x, y);
    const factor = 0.7 + 2 * random();
    m.run('eye.zoom', { factor, x, y });
    const list = there(tick()), after = there(m.known(id));
    if (visible && m.scene.of(id)) ++drawn;
    const slip = Math.hypot(after.x + u * after.w - x, after.y + v * after.h - y);
    worst = Math.max(slip, worst);
    assert(slip < 0.5);
    ++anchors;
    const screen = A.toScreen(m.view, point.x, point.y);
    close(screen.x, x);
    close(screen.y, y);
    const pinch = A.pinch(m.view, [x - 50, y], [x + 50, y], [x - 75, y + 5], [x + 95, y + 5]);
    const a = A.toScreen(pinch, point.x, point.y);
    close(a.x, x + 10);
    close(a.y, y + 5);
    checkHeadings(list, win, top);
    for (const s of m.scene.shown) {
      if (s.kind !== 'bundle') same(A.place(m.view, there(m.placeOf(s.id))), s);
      if (!s.depth || s.near || s.w < 8 || s.h < 8) continue;
      const x = s.x + s.w / 2, y = s.y + s.h / 2;
      if (m.scene.bar(x, y)) continue;
      assert.equal(m.scene.at(x, y)?.id, s.id);
      ++hits;
    }
    for (const b of m.scene.bars)
      assert.equal(m.scene.at(b.x + b.w / 2, b.y + b.h / 2)?.id, b.id);
    const fresh = Scene.create({ space: m.space, measure, top });
    assert.deepEqual(fresh.build(m.view, win, 16, { unit, chosen: id, still: true }).list, list);
    const spot = there(m.spot()), before = m.view;
    m.run('eye.home');
    tick();
    const [cx, cy, wide] = spot.eye;
    m.run('eye.over', { id: spot.id, x: there(cx), y: there(cy), wide: there(wide), now: true });
    tick();
    close((m.view.y - before.y) * before.z, 0, 0.5);
    close((m.view.x - before.x) * before.z, 0, 0.5);
    close(m.view.z / before.z, 1);
  }
  m.close();
}
assert(anchors >= 300 && drawn >= 250 && hits > 0 && headings > 100);

// Follow the actual top edge through the cap, including the exact scale
// at the kink. A split may be missing until after the box has opened.
for (const split of [false, true]) {
  const src = source(node('root', [node('Studio', pair())]), () => split);
  let arrive = (/** @type {Chunk} */ _) => {};
  if (split) {
    /** @type {Promise<Chunk>} */
    const pending = new Promise(resolve => { arrive = resolve; });
    src.chunk = async id => id === 'Studio' ? pending : there(src.chunks.get(id));
  }
  const { m } = await mount(src, phone);
  const sc = Scene.create({ space: m.space, measure });
  const view = (/** @type {number} */ z) => ({ x: 0.5 - phone.w / (2 * z), y: 0.08 - 10 / z, z });
  const draw = (/** @type {number} */ z) => sc.build(view(z), phone, 16, { still: true }).list;
  const studio = there(src.chunks.get('root')).rects.slice(4);
  const cap = 31.5 / (0.08 * there(studio[2]));
  draw(900);
  const before = sc.of('Studio');
  if (split) {
    assert(!sc.of('one'));
    arrive(there(src.chunks.get('Studio')));
    await wait();
  }
  const fresh = draw(900);
  same(before, sc.of('Studio'));
  for (const z of [150, 160, 260, cap - 5e-8, 405, 800, 1500, 8000, 50000]) {
    draw(z);
    const box = there(sc.of('Studio'));
    const kid = sc.of('one') || sc.of('two');
    draw(z + 1e-7);
    same(box, sc.of('Studio'), 0.001);
    if (!kid) continue;
    same(kid, sc.of(kid.id), 0.001);
    const first = Math.min(...sc.shown.filter(s => s.up === 'Studio').map(s => s.y));
    if (z >= 800) {
      assert(first - box.y <= 31.501);
      assert(sc.shown.some(s => s.up === 'Studio' && s.h > 0.8 * box.h));
    }
  }
  assert.deepEqual(draw(900), fresh);
  m.close();
}

// At all offsets, even when the last few pixels of a row are leaving,
// the held band either contains a whole heading or has none.
{
  const src = source(node('root', [node('vendor', [node('Third party', [
    node('module', pair()), node('package', [node('a'), node('b')])])])]), () => false);
  const { m } = await mount(src);
  const top = 48, scene = Scene.create({ space: m.space, measure, top });
  for (let i = 0; i < 500; ++i) {
    const z = 220 + random() * 3200;
    const v = { x: random() * (1 - phone.w / z), y: random() - 0.1, z };
    const { list } = scene.build(v, phone, 16, { unit: pick([1, 1.5, 2, 4]) });
    checkHeadings(list, phone, top);
  }
  m.close();
}

// Wheel animation and lock return use the same destination as a press.
{
  const src = source(node('root', [node('folder', [
    node('file', [], 2), node('other', [], 2)])]), () => true);
  const { m, tick } = await mount(src, phone, 0, false);
  m.run('eye.go', { id: 'file', now: true });
  for (let i = 0; i < 40; ++i) { tick(); await wait(); }
  const b = there(m.scene.of('file')), x = b.x + b.w / 2, y = b.y + b.h / 2;
  m.run('eye.notch', { n: 3, x, y });
  for (let i = 0; i < 12; ++i) {
    tick();
    const r = there(m.scene.of('file'));
    close(r.x + r.w / 2, x);
    close(r.y + r.h / 2, y);
  }
  const was = m.scene.of('file');
  m.run('choose.at', { x, y });
  for (let i = 0; i < 20; ++i) tick();
  assert.equal(m.lock.id, 'file');
  m.run('lock.close');
  for (let i = 0; i < 20; ++i) tick();
  same(m.scene.of('file'), was);
  m.close();
}
console.log({ anchors, drawn, worst, hits, headings });
console.log('bands, loading, chains, clipping, wheel and lock return passed');
