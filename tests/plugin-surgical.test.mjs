// Load the actual Mac page without a browser. Only DOM storage and events are needed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import vm from 'node:vm';

class Element extends EventTarget {
  children = [];
  dataset = {};
  style = { setProperty() {} };
  classList = { add() {}, toggle() {} };
  get firstChild() { return this.children[0]; }
  get lastChild() { return this.children.at(-1); }
  append(...items) { this.children.push(...items); }
  prepend(...items) { this.children.unshift(...items); }
  replaceChildren(...items) { this.children = items; }
  setAttribute(k, v) {
    this[k] = String(v);
    if (k.startsWith('data-')) this.dataset[k.slice(5)] = String(v);
  }
  removeAttribute(k) { delete this[k]; }
  remove() {}
  toggleAttribute() {}
  querySelector(s) { return s === 'svg' ? null : new Element(); }
  click() { this.dispatchEvent(new Event('click')); }
  *all() {
    yield this;
    for (const c of this.children) if (c instanceof Element) yield* c.all();
  }
}
const dir = mkdtempSync('.eq-page-');
try {
  for (const step of ['bake', 'page'])
    execFileSync(process.execPath, ['plugins/' + step + '.mjs', dir, 'surgical-eq']);
  const read = f => readFileSync(dir + '/surgical-eq/' + f, 'utf8');
  const face = new Element(), document = Object.assign(new Element(), {
    documentElement: new Element(), body: new Element(),
    getElementById: id => id === 'face' ? face : new Element(),
    createElement: () => new Element(), createElementNS: () => new Element()
  });
  let load;
  const env = { document, performance, console, URLSearchParams, innerWidth: 1200, innerHeight: 800, navigator: { language: 'en' },
    ResizeObserver: class { observe() {} }, MutationObserver: class { observe() {} },
    fetch: async f => ({ text: () => read(f) }),
    addEventListener(name, fn) { if (name === 'load') load = fn; },
    requestAnimationFrame() {}, setTimeout() {}, setInterval() {}, clearTimeout() {}
  };
  env.window = env;
  vm.runInNewContext(read('page/page.js'), env, { filename: 'page.js' });
  await load();
  assert(env.S88Ready);
  const page = env.S88Page, { params, sheet } = page.about;
  const find = test => [...face.all()].find(test);
  const tabs = find(e => e.class === 'eq-tabs');
  const main = find(e => e.class === 'ff-main');
  const picture = main.children.findIndex(e => e.class === 'ff-pic');
  assert.equal(main.children[picture + 1].class, 'eq-display');
  const zoom = params.findIndex(q => q.key === 'ZOOM');
  page.p[zoom] = undefined;
  env.S88Face.moved(zoom);
  assert.equal(find(e => e.dataset.k === 'eq.p.91').selectedIndex, 2);
  const turns = [], turn = page.turn;
  page.turn = (i, v) => { turns.push([i, v]); turn(i, v); };
  for (const [i, q] of params.entries()) {
    const key = q.sets[0].path.at(-1);
    if (typeof key === 'number') {
      assert.equal(sheet.params[key].id, q.key);
      if (/^Band /.test(q.group)) tabs.children[Number(q.group.slice(5)) - 1].click();
    }
    const id = 'eq.' + (typeof key === 'number' ? 'p.' + key : key);
    page.p.fill(1);
    if (q.key?.startsWith('SLOPE')) page.p[params.findIndex(p => p.key === q.key.replace('SLOPE', 'SHAPE'))] = .5;
    page.p[i] = 0;
    env.S88Face.moved(i);
    const control = suffix => find(e => e.dataset.k === id + suffix);
    const el = control('');
    if (!el) {
      assert.equal(control(':0')['aria-checked'], 'true', id);
      control(':100').click();
    } else if (el.role === 'slider') {
      assert.equal(el['aria-valuenow'], '0', id);
      el.dispatchEvent(Object.assign(new Event('keydown'), { key: 'End' }));
    } else if (q.names?.length > 2) {
      assert.equal(el.selectedIndex, 0, id);
      el.selectedIndex = q.names.length - 1;
      el.value = '100';
      el.dispatchEvent(new Event('change'));
    } else {
      assert.equal(el['aria-pressed'], 'false', id);
      el.click();
    }
    assert.deepEqual(turns.splice(0), [[i, 1]], id + ' should turn ' + q.name);
  }
  assert.equal(params.length, 102);
  for (const q of params.filter(q => q.key?.startsWith('BYPASS')))
    assert.deepEqual([...q.names], ['Off', 'On']);
  console.log('ok   All 102 Surgical EQ page controls read and turn their own host parameter');
} finally { rmSync(dir, { recursive: true }); }
