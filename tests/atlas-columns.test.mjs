// node tests/atlas-columns.test.mjs
import assert from 'node:assert/strict';
import Space from '../ui/lib/atlas/space.js';
import Columns from '../ui/lib/atlas/columns.js';
import '../ui/lib/atlas/text-view.js';
import View from '../ui/lib/atlas/columns-view.js';
import '../ui/lib/atlas/model.js';
import '../ui/lib/atlas/atlas.js';
import Access from '../ui/lib/atlas/access.js';

const { read, move, visible, count } = Columns;
function chunk(up) {
  const ids = up.map((_, i) => 'point & ' + i);
  return {
    id: ids[0], rev: 'one', ids, up, names: ids.map((_, i) => 'Place ' + i),
    kinds: ['place'], kind: up.map(() => 0), size: up.map(() => 3),
    more: up.map(() => 0), notes: up.map(() => 'Nearby')
  };
}
async function load(space, id) {
  space.begin();
  space.get(id, 0);
  space.end();
  await new Promise(resolve => setImmediate(resolve));
}
async function fixture(c) {
  const space = Space.create({ root: c.id, chunk: async () => c });
  assert.equal(read(space, c.id), null);
  await load(space, c.id);
  return space;
}

let seed = 5943;
const random = n => (seed = seed * 16807 % 2147483647) % n;
const keys = ['Home', 'End', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp',
  '[', ']', 'find', 'Escape', 'Enter', 'unknown'];
for (let trial = 0; trial < 60; ++trial) {
  const up = Array.from({ length: 1 + random(200) }, (_, i) => i ? random(i) : -1);
  const c = chunk(up), space = await fixture(c);
  const kids = up.map(() => []);
  up.forEach((parent, i) => { if (i) kids[parent].push(i); });
  let id = c.id;
  for (let step = 0; step < 200; ++step) {
    if (random(6) === 0) id = c.ids[random(up.length)];
    const s = read(space, id, !!random(2));
    assert.equal(s.current.id, id);
    const path = [];
    for (let i = c.ids.indexOf(id); i >= 0; i = up[i]) path.unshift(c.ids[i]);
    assert.deepEqual(s.path.map(n => n.id), path);
    const wide = visible(s, 1280, 1);
    assert(wide.length <= 4);
    if (s.columns.length) {
      assert(wide.includes(s.columns[s.active]));
      assert.deepEqual(visible(s, 320, 4), [s.columns[s.active]]);
    }
    for (const [j, col] of s.columns.entries()) {
      const siblings = kids[c.ids.indexOf(col.parent.id)];
      assert(!j || siblings.length > 1);
      assert.equal(col.length, siblings.length);
      assert.equal(col.at(-1), null);
      assert.equal(col.at(col.length), null);
      for (const [k, start] of siblings.entries()) {
        let i = start;
        const names = [c.names[i]];
        while (kids[i].length === 1) {
          i = kids[i][0];
          names.push(c.names[i]);
        }
        const row = col.at(k);
        assert.equal(row.node.id, c.ids[i]);
        assert.deepEqual(row.names, names);
        assert.equal(col.index === k, path.includes(c.ids[start]));
      }
    }
    const key = keys[random(keys.length)], next = move(s, key, 'pla');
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
const book = {
  root: 'book',
  chunk: async id => bookChunks.get(id) || null,
  content: async id => ({ type: 'text', lines: [id], total: 1 }),
  path: async id => {
    if (id === 'book') return ['book'];
    if (id === part) return ['book', part];
    if (id === region || id === second) return ['book', part, id];
    return ['book'];
  },
};
const music = Space.create(book);
await load(music, book.root);
assert.equal(read(music, part).pending.id, part);
await load(music, part);
const chorus = read(music, part);
assert.equal(chorus.columns.length, 2);
assert.equal(move(chorus, 'ArrowRight').id, region);
assert.equal(move(read(music, part, true), 'find', 'DR').name, 'Drums');
assert.equal(move(read(music, part, true), 'ArrowLeft').id, part);
await load(music, region);
const selected = read(music, region);
assert.equal(selected.current.name, 'Piano');
assert.equal(selected.columns[1].at(0).name, 'Piano / C4');
assert.equal(move(selected, 'ArrowRight').name, 'C4');
assert.equal(count(selected.current, 'notes'), '1 note');
assert.equal(count(chorus.current), '2 parts');
music.close();

// Enough of a page to exercise the mounted view. No clocks, network or observers left running.
class Element extends EventTarget {
  constructor(ownerDocument, tag) {
    super();
    this.localName = tag;
    this.classList = { add() {}, remove() {}, toggle() {} };
    this.ownerDocument = ownerDocument;
    this.children = [];
    this.dataset = {};
    this.style = { setProperty() {}, getPropertyValue() {}, removeProperty() {} };
    this.tabIndex = -1;
    this.attributes = {};
    this.scrollTop = 0;
    this.offsetHeight = 48;
    this.clientHeight = 240;
    this.clientWidth = 1200;
    this.text = '';
  }
  get isConnected() { return !!this.parent; }
  get firstChild() { return this.children[0]; }
  get nextSibling() { return this.parent.children[this.parent.children.indexOf(this) + 1]; }
  get textContent() { return this.text + this.children.map(e => e.textContent).join(''); }
  set textContent(s) { this.text = s; this.replaceChildren(); }
  removeAttribute(k) { delete this.attributes[k]; }
  querySelector(selector) {
    return this.all().find(e => e.localName === selector || '.' + e.className === selector);
  }
  get lastChild() { return this.children.at(-1); }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return this.attributes[k]; }
  append(...nodes) { for (const node of nodes) this.insertBefore(node, null); }
  insertBefore(node, before) {
    node.remove();
    node.parent = this;
    this.children.splice(before ? this.children.indexOf(before) : this.children.length, 0, node);
  }
  replaceChildren(...nodes) {
    for (const child of [...this.children]) child.remove();
    this.append(...nodes);
  }
  remove() {
    if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = null;
  }
  focus() { this.ownerDocument.activeElement = this; }
  contains(e) { return e === this || this.children.some(c => c.contains(e)); }
  all() { return [this, ...this.children.flatMap(c => c.all())]; }
}
globalThis.MutationObserver = globalThis.ResizeObserver = class {
  observe() {}
  disconnect() {}
};
const doc = { createElement(tag) { return new Element(this, tag); } };
const host = new Element(doc);
const storage = new Map();
globalThis.localStorage = {
  setItem: (k, v) => storage.set(k, String(v)), getItem: k => storage.get(k)
};
const c = chunk([-1, ...Array(10000).fill(0)]);
c.names[7] = 'Lake';
c.names[9] = 'Land';
c.more[9] = 2;
const map = { space: await fixture(c), model: { set: { type: 1 } } };
let choice = c.id, opened, mounted = 0;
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
const view = View.mount(host, map, options);
view.update(choice);
view.focus();
const byClass = name => host.all().find(e => e.className === 'browser-' + name);
const lists = byClass('lists'), preview = byClass('preview'), grip = byClass('grip');
const event = key => ({ key, timeStamp: 500, preventDefault() {} });
function press(key) {
  lists.onkeydown(event(key));
  const stops = lists.all().filter(e => e.tabIndex === 0);
  assert.deepEqual(stops, [doc.activeElement]);
  assert.equal(stops[0].getAttribute('aria-setsize'), '10000');
  assert(lists.all().length < 50);
}
press('End');
assert.equal(choice, c.ids.at(-1));
assert.equal(doc.activeElement.getAttribute('aria-posinset'), '10000');
const box = lists.firstChild;
box.onscroll();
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
grip.onkeydown(event('ArrowUp'));
assert.equal(grip.getAttribute('aria-valuenow'), '55');
view.close();
const again = View.mount(host, map, options);
assert.equal(byClass('grip').getAttribute('aria-valuenow'), '55');
again.close();
map.space.close();
assert.equal(host.children.length, 0);
// Drive the real page adapter and model with a clock we can stop. A restored
// selection must survive late chunk delivery, a change on the map and Back.
const frames = new Map(), events = new EventTarget();
let frame = 0;
globalThis.requestAnimationFrame = f => { frames.set(++frame, f); return frame; };
globalThis.cancelAnimationFrame = id => frames.delete(id);
globalThis.document = doc;
globalThis.matchMedia = () => ({ matches: true });
globalThis.addEventListener = (...args) => events.addEventListener(...args);
globalThis.removeEventListener = (...args) => events.removeEventListener(...args);
globalThis.S88AtlasGL = { create: () => ({ measure: t => t.length * .6, draw() {}, close() {} }) };
const address = id => '#at/' + encodeURIComponent(id) + '&view=browser';
globalThis.location = { hash: address(region) };
const stack = [];
globalThis.history = {
  replaceState(a, b, url) { location.hash = url; },
  pushState(a, b, url) { stack.push(location.hash); location.hash = url; },
  back() {
    location.hash = stack.pop();
    setImmediate(() => events.dispatchEvent(new Event('popstate')));
  }
};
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
const atlas = S88Atlas.create(host, {
  source: book, address: true,
  traits: n => n.more & 2 ? { width: 960, height: 680, scroll: 'both', zoom: 'none' } : null
});
const access = Access.mount(host, atlas);
await advance();
assert.equal(access.mode, 'browser');
assert.equal(atlas.chosen, region);
assert.equal(location.hash, address(region));
assert.match(byClass('path').textContent, /Piano/);
byClass('lists').onkeydown(event('ArrowDown'));
await advance();
const drums = atlas.chosen;
assert.match(byClass('path').textContent, /Drums/);
assert.equal(location.hash, address(drums));
atlas.run('eye.go', { id: region, now: true });
await advance();
assert.match(byClass('path').textContent, /Piano/);
assert.equal(location.hash, address(region));
byClass('lists').onkeydown(event('Enter'));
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
