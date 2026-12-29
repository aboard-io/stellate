// node tests/atlas-columns.test.mjs
import assert from 'node:assert/strict';
import * as Space from '../ui/lib/atlas/space.js';
import * as Columns from '../ui/lib/atlas/columns.js';
import * as View from '../ui/lib/atlas/columns-view.js';
import * as Atlas from '../ui/lib/atlas/atlas.js';
import * as Access from '../ui/lib/atlas/access.js';
/** @typedef {import('../ui/lib/atlas/index.js').Chunk} Chunk */
/** @typedef {import('../ui/lib/atlas/index.js').Source} Source */

const { move, visible, count } = Columns;
/** @template T @param {T} v @returns {NonNullable<T>} */
const there = v => { assert(v !== null && v !== undefined); return v; };
/** what is read where something is @param {Parameters<typeof Columns.read>} a */
const read = (...a) => there(Columns.read(...a));
/** @param {number[]} up @returns {Chunk & { names: string[], more: number[] }} */
function chunk(up) {
  const ids = up.map((_, i) => 'point & ' + i);
  return {
    v: 1, aspect: 1, rects: [], colors: [], color: [], id: there(ids[0]), rev: 'one', ids, up, names: ids.map((_, i) => 'Place ' + i),
    kinds: ['place'], kind: up.map(() => 0), size: up.map(() => 3),
    more: up.map(() => 0), notes: up.map(() => 'Nearby')
  };
}
/** @param {Space.Space} space @param {string} id */
async function load(space, id) {
  space.begin();
  space.get(id, 0);
  space.end();
  await new Promise(resolve => setImmediate(resolve));
}
/** @param {Chunk} c */
async function fixture(c) {
  const none = async () => { throw Error('Only its parts are read here'); };
  const space = Space.create({ root: c.id, chunk: async () => c, content: none, search: none, path: none });
  assert.equal(Columns.read(space, c.id), null);
  await load(space, c.id);
  return space;
}

let seed = 5943;
const random = (/** @type {number} */ n) => (seed = seed * 16807 % 2147483647) % n;
const keys = ['Home', 'End', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp',
  '[', ']', 'find', 'Escape', 'Enter', 'unknown'];
for (let trial = 0; trial < 60; ++trial) {
  const up = [...Array(1 + random(200)).keys()].map(i => i ? random(i) : -1);
  const c = chunk(up), space = await fixture(c);
  /** @type {number[][]} */
  const kids = up.map(() => []);
  up.forEach((parent, i) => { if (i) there(kids[parent]).push(i); });
  let id = c.id;
  for (let step = 0; step < 200; ++step) {
    if (random(6) === 0) id = there(c.ids[random(up.length)]);
    const s = read(space, id, !!random(2));
    assert.equal(s.current.id, id);
    /** @type {string[]} */ const path = [];
    for (let i = c.ids.indexOf(id); i >= 0; i = there(up[i])) path.unshift(there(c.ids[i]));
    assert.deepEqual(s.path.map(n => n.id), path);
    const wide = visible(s, 1280, 1);
    assert(wide.length <= 4);
    if (s.columns.length) {
      assert(wide.includes(there(s.columns[s.active])));
      assert.deepEqual(visible(s, 320, 4), [s.columns[s.active]]);
    }
    for (const [j, col] of s.columns.entries()) {
      const siblings = there(kids[c.ids.indexOf(col.parent.id)]);
      assert(!j || siblings.length > 1);
      assert.equal(col.length, siblings.length);
      assert.equal(col.at(-1), null);
      assert.equal(col.at(col.length), null);
      for (const [k, start] of siblings.entries()) {
        let i = start;
        const names = [c.names[i]];
        while (kids[i]?.length === 1) {
          i = there(kids[i]?.[0]);
          names.push(c.names[i]);
        }
        const row = there(col.at(k));
        assert.equal(row.node.id, c.ids[i]);
        assert.deepEqual(row.names, names);
        assert.equal(col.index === k, path.includes(there(c.ids[start])));
      }
    }
    const key = keys[random(keys.length)], next = move(s, there(key), 'pla');
    if (next) {
      assert(c.ids.includes(next.id));
      id = next.id;
    }
  }
  space.close();
}

// Multi-chunk generic source (folder -> section -> item -> leaf) exercising pending chunks,
// typeahead, single-child path collapse, and address restoration with a standalone source.
const part = 'book/p0', region = part + '/t0', second = part + '/t1';
/** @type {Map<string, Chunk>} */
const bookChunks = new Map([
  ['book', {
    v: 1, id: 'book', rev: 'r0', aspect: 1.6,
    ids: ['book', part], up: [-1, 0], names: ['Book', 'Chapter'],
    kinds: ['folder', 'part'], kind: [0, 1], colors: ['#c9cfd0'], color: [0, 0],
    size: [2, 2], more: [0, 1], rects: [0, 0, 1, 1, 0, 0, 1, 1], notes: ['', '2 parts'],
  }],
  [part, {
    v: 1, id: part, rev: 'r1', aspect: 1.6,
    ids: [part, region, second], up: [-1, 0, 0], names: ['Chapter', 'Piano', 'Drums'],
    kinds: ['part', 'item'], kind: [0, 1, 1], colors: ['#c9cfd0'], color: [0, 0, 0],
    size: [2, 1, 1], more: [0, 3, 3], rects: [0, 0, 1, 1, 0, 0, 0.5, 1, 0.5, 0, 0.5, 1], notes: ['2 parts', '1 note', '1 note'],
  }],
  [region, {
    v: 1, id: region, rev: 'r2', aspect: 1.6,
    ids: [region, region + '/n0'], up: [-1, 0], names: ['Piano', 'C4'],
    kinds: ['item', 'leaf'], kind: [0, 1], colors: ['#c9cfd0'], color: [0, 0],
    size: [1, 1], more: [0, 0], rects: [0, 0, 1, 1, 0, 0, 1, 1], notes: ['1 note', ''],
  }],
  [second, {
    v: 1, id: second, rev: 'r3', aspect: 1.6,
    ids: [second, second + '/n0'], up: [-1, 0], names: ['Drums', 'Kick'],
    kinds: ['item', 'leaf'], kind: [0, 1], colors: ['#c9cfd0'], color: [0, 0],
    size: [1, 1], more: [0, 0], rects: [0, 0, 1, 1, 0, 0, 1, 1], notes: ['1 note', ''],
  }],
]);
/** @type {Source & { path: (id: string) => Promise<string[]> }} */
const book = {
  root: 'book',
  chunk: async id => there(bookChunks.get(id)),
  search: async () => [],
  content: async id => ({ id, rev: '', type: 'text', lines: [id], total: 1 }),
  path: async id => {
    if (id === 'book') return ['book'];
    if (id === part) return ['book', part];
    if (id === region || id === second) return ['book', part, id];
    return ['book'];
  },
};
const music = Space.create(book);
await load(music, book.root);
assert.equal(read(music, part).pending?.id, part);
await load(music, part);
const chorus = read(music, part);
assert.equal(chorus.columns.length, 2);
assert.equal(move(chorus, 'ArrowRight')?.id, region);
assert.equal(move(read(music, part, true), 'find', 'DR')?.name, 'Drums');
assert.equal(move(read(music, part, true), 'ArrowLeft')?.id, part);
await load(music, region);
const selected = read(music, region);
assert.equal(selected.current.name, 'Piano');
assert.equal(selected.columns[1]?.at(0)?.name, 'Piano / C4');
assert.equal(move(selected, 'ArrowRight')?.name, 'C4');
assert.equal(count(selected.current, 'notes'), '1 note');
assert.equal(count(chorus.current), '2 parts');
music.close();

// Enough of a page to exercise the mounted view. No clocks, network or observers left running.
/** @typedef {{ createElement(tag: string): Element, activeElement?: Element }} Doc */
/** @typedef {{ key: string, timeStamp: number, preventDefault(): void }} Press */
class Element extends EventTarget {
  /** @type {((e: Press) => void) | undefined} */ onkeydown;
  /** @type {(() => void) | undefined} */ onscroll;
  /** @type {string | undefined} */ className;
  /** @type {Element | null | undefined} */ parent;
  /** @type {Element[]} */ children = [];
  /** @type {Record<string, string>} */ attributes = {};
  classList = { add() {}, remove() {}, toggle() {} };
  dataset = {};
  style = { setProperty() {}, getPropertyValue() {}, removeProperty() {} };
  tabIndex = -1;
  scrollTop = 0;
  offsetHeight = 48;
  clientHeight = 240;
  clientWidth = 1200;
  text = '';
  /** @type {string | undefined} */ localName;
  /** @type {Doc} */ ownerDocument;
  /** @param {Doc} ownerDocument @param {string} [tag] */
  constructor(ownerDocument, tag) {
    super();
    this.localName = tag;
    this.ownerDocument = ownerDocument;
  }
  get isConnected() { return !!this.parent; }
  get firstChild() { return this.children[0]; }
  get nextSibling() { const { children } = there(this.parent); return children[children.indexOf(this) + 1]; }
  /** @returns {string} */
  get textContent() { return this.text + this.children.map(e => e.textContent).join(''); }
  set textContent(s) { this.text = s; this.replaceChildren(); }
  /** @param {string} k */
  removeAttribute(k) { delete this.attributes[k]; }
  /** @param {string} selector */
  querySelector(selector) {
    return this.all().find(e => e.localName === selector || '.' + e.className === selector);
  }
  get lastChild() { return this.children.at(-1); }
  /** @param {string} k @param {unknown} v */
  setAttribute(k, v) { this.attributes[k] = String(v); }
  /** @param {string} k */
  getAttribute(k) { return this.attributes[k]; }
  /** @param {Element[]} nodes */
  append(...nodes) { for (const node of nodes) this.insertBefore(node, null); }
  /** @param {Element} node @param {Element | null} before */
  insertBefore(node, before) {
    node.remove();
    node.parent = this;
    this.children.splice(before ? this.children.indexOf(before) : this.children.length, 0, node);
  }
  /** @param {Element[]} nodes */
  replaceChildren(...nodes) {
    for (const child of [...this.children]) child.remove();
    this.append(...nodes);
  }
  remove() {
    if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = null;
  }
  focus() { this.ownerDocument.activeElement = this; }
  /** @param {Element} e @returns {boolean} */
  contains(e) { return e === this || this.children.some(c => c.contains(e)); }
  /** @returns {Element[]} */
  all() { return [this, ...this.children.flatMap(c => c.all())]; }
}
const Watcher = class {
  observe() {}
  disconnect() {}
};
/** @type {Doc} */
const doc = { createElement(tag) { return new Element(this, tag); } };
const host = new Element(doc);
/** @param {unknown} v @returns {asserts v is HTMLElement} */
function asHtml(v) { assert(v instanceof Element); }
/** @type {unknown} */
const box0 = host;
asHtml(box0);
/** @type {Map<string, string>} */
const storage = new Map();
/** what a page has, as far as it is needed here @param {object} q */
const has = q => Object.assign(globalThis, q);
has({ MutationObserver: Watcher, ResizeObserver: Watcher, localStorage: {
  setItem: (/** @type {string} */ k, /** @type {unknown} */ v) => storage.set(k, String(v)), getItem: (/** @type {string} */ k) => storage.get(k)
} });
const c = chunk([-1, ...Array(10000).fill(0)]);
c.names[7] = 'Lake';
c.names[9] = 'Land';
c.more[9] = 2;
const map = { space: await fixture(c), model: { set: { type: 1, ground: '' } } };
let choice = c.id, opened = '', mounted = 0;
/** @type {View.Options<typeof map>} */
const options = {
  choose(id) { choice = id; },
  open(n) { opened = n.id; },
  preview(n, box) {
    if (!(n.more & 2)) return null;
    ++mounted;
    box.textContent = 'Reading ' + n.name;
    return { close() { --mounted; } };
  }
};
const view = View.mount(box0, map, options);
view.update(choice);
view.focus();
const byClass = (/** @type {string} */ name) => there(host.all().find(e => e.className === 'browser-' + name));
const lists = byClass('lists'), preview = byClass('preview'), grip = byClass('grip');
const event = (/** @type {string} */ key) => ({ key, timeStamp: 500, preventDefault() {} });
const keydown = (/** @type {Element} */ e, /** @type {string} */ key) => there(e.onkeydown).call(e, event(key));
/** @param {string} key */
function press(key) {
  keydown(lists, key);
  const stops = lists.all().filter(e => e.tabIndex === 0);
  assert.deepEqual(stops, [doc.activeElement]);
  assert.equal(stops[0]?.getAttribute('aria-setsize'), '10000');
  assert(lists.all().length < 50);
}
press('End');
assert.equal(choice, c.ids.at(-1));
assert.equal(doc.activeElement?.getAttribute('aria-posinset'), '10000');
const box = there(lists.firstChild);
there(box.onscroll).call(box);
assert(box.scrollTop > 430000);
press('Home');
assert.equal(choice, c.ids[1]);
assert.equal(box.scrollTop, 0);
press('l');
assert.equal(choice, c.ids[7]);
press('a');
press('n');
assert.equal(choice, c.ids[9]);
assert.equal(mounted, 1);
assert.equal(preview.textContent, 'Reading Land');
view.update(choice);
press('Enter');
assert.equal(opened, choice);
press('ArrowDown');
assert.equal(mounted, 0);
assert(preview.textContent.includes('Nearby'));
keydown(grip, 'ArrowUp');
assert.equal(grip.getAttribute('aria-valuenow'), '55');
view.close();
const again = View.mount(box0, map, options);
assert.equal(byClass('grip').getAttribute('aria-valuenow'), '55');
again.close();
map.space.close();
assert.equal(host.children.length, 0);
// Drive the real page adapter and model with a clock we can stop. A restored
// selection must survive late chunk delivery, a change on the map and Back.
/** @type {Map<number, (now: number) => void>} */
const frames = new Map(), events = new EventTarget();
let frame = 0;
globalThis.requestAnimationFrame = (/** @type {(now: number) => void} */ f) => { frames.set(++frame, f); return frame; };
globalThis.cancelAnimationFrame = (/** @type {number} */ id) => frames.delete(id);
const address = (/** @type {string} */ id) => '#at/' + encodeURIComponent(id) + '&view=browser';
/** @type {string[]} */
const stack = [];
has({
  document: doc, matchMedia: () => ({ matches: true }), location: { hash: address(region) },
  addEventListener: (/** @type {Parameters<EventTarget['addEventListener']>} */ ...args) => events.addEventListener(...args),
  removeEventListener: (/** @type {Parameters<EventTarget['removeEventListener']>} */ ...args) => events.removeEventListener(...args),
  history: {
    replaceState(/** @type {unknown} */ _a, /** @type {string} */ _b, /** @type {string} */ url) { location.hash = url; },
    pushState(/** @type {unknown} */ _a, /** @type {string} */ _b, /** @type {string} */ url) { stack.push(location.hash); location.hash = url; },
    back() {
      location.hash = there(stack.pop());
      setImmediate(() => events.dispatchEvent(new Event('popstate')));
    }
  }
});
let now = performance.now();
async function advance() {
  for (let i = 0; i < 24; ++i) {
    const work = [...frames.values()];
    frames.clear();
    now += 20;
    for (const run of work) run(now);
    await new Promise(resolve => setImmediate(resolve));
  }
}
/** @type {import('../ui/lib/atlas/src/draw/ops.js').Stats} */
const stats = { kind: 'canvas', calls: 0, rects: 0, glyphs: 0, bytes: { marks: 0, letters: 0, paints: 0 }, memory: { letters: 0, colored: 0, pictures: 0, marks: 0, sheet: 0 }, lost: 0, fonts: 0 };
const atlas = Atlas.create(box0, {
  draw: () => ({ stats, measure: t => t.length * .6, draw() {}, look() {}, close() {} }),
  source: book, address: true,
  traits: n => n.more & 2 ? { width: 960, height: 680, scroll: 'both', zoom: 'none' } : null
});
const access = Access.mount(box0, atlas);
await advance();
assert.equal(access.mode, 'browser');
assert.equal(atlas.chosen, region);
assert.equal(location.hash, address(region));
assert.match(byClass('path').textContent, /Piano/);
keydown(byClass('lists'), 'ArrowDown');
await advance();
const drums = atlas.chosen;
assert.match(byClass('path').textContent, /Drums/);
assert.equal(location.hash, address(drums));
atlas.run('eye.go', { id: region, now: true });
await advance();
assert.match(byClass('path').textContent, /Piano/);
assert.equal(location.hash, address(region));
keydown(byClass('lists'), 'Enter');
await advance();
assert.equal(access.mode, 'map');
assert.equal(atlas.lock.state, 'locked');
atlas.run('lock.close');
await advance();
assert.equal(atlas.lock.state, 'free');
assert.equal(access.mode, 'browser');
assert.equal(location.hash, address(region));
access.show('map');
await advance();
assert(!location.hash.includes('view='));
location.hash = address(drums);
events.dispatchEvent(new Event('popstate'));
await advance();
assert.equal(access.mode, 'browser');
assert.equal(atlas.chosen, drums);
access.close();
atlas.close();
await advance();
assert.equal(frames.size, 0);
console.log('Browser passed 12,000 random steps, 10,000 rows, nested chunks and addresses');
