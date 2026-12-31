// SPDX-License-Identifier: MIT
// Targeted verification for Milestone 2 (M2):
//   1. Scores: PDMX work_best=1 deduplication, /scores/find tag/instrument/composer/level/key/meter filters,
//      built-in index enrichment, and offline + online ui/room-scores.js exploration.
//   2. Labs Main Mix: front-and-center .lab-main-mix strip in ui/kit/fx-labs.js + ui/kit/fx-face.css.
//   3. Final Mix -> Reverb -> Delay: serial finishing chain on S.mix.inserts / LabGrid with undoable S88C edits.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { openDb, ensureIndexes } from '../tools/scores/db.mjs';
import { openScores } from '../tools/scores/store.mjs';
import headless from './headless.js';

const require = createRequire(import.meta.url);

// Minimal DOM node helper for testing UI modules without browser.
class MiniNode {
  /** @param {string} tag @param {object | null} [attrs] @param {...unknown} kids */
  constructor(tag, attrs = null, ...kids) {
    this.tag = tag.toLowerCase();
    /** @type {{ [k: string]: string }} */
    this.attrs = {};
    /** @type {{ [k: string]: string }} */
    this.dataset = {};
    /** @type {(MiniNode | string)[]} */
    this.children = [];
    /** @type {MiniNode | null} */
    this.parentElement = null;
    /** @type {{ activeElement: unknown } | undefined} */
    this.ownerDocument = undefined;
    /** @type {((ev: unknown) => unknown) | undefined} */
    this.onclick = undefined;
    /** @type {((ev: unknown) => unknown) | undefined} */
    this.oninput = undefined;
    /** @type {string} */
    this.value = attrs && 'value' in attrs && Reflect.get(attrs, 'value') != null ? String(Reflect.get(attrs, 'value')) : '';
    /** @type {boolean} */
    this.hidden = Boolean(attrs && 'hidden' in attrs && Reflect.get(attrs, 'hidden'));
    this.innerHTML = '';
    this.isConnected = true;
    this.clientWidth = 1000;
    this.scrollTop = 0;
    /** @type {{ setProperty(k: string, v: unknown): void }} */
    this.style = { setProperty: (k, v) => { Reflect.set(this.style, k, v); } };
    /** @type {{ contains(c: string): boolean, toggle(c: string, on?: boolean): void, add(...cs: string[]): void, remove(...cs: string[]): void }} */
    this.classList = {
      contains: c => String(this.attrs.class || '').split(/\s+/).includes(c),
      toggle: (c, on) => {
        const rest = String(this.attrs.class || '').split(/\s+/).filter(x => x && x !== c);
        this.attrs.class = (on ? [...rest, c] : rest).join(' ');
      },
      add: (...cs) => cs.forEach(c => this.classList.toggle(c, true)),
      remove: (...cs) => cs.forEach(c => this.classList.toggle(c, false)),
    };
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') this.attrs.class = String(v);
        else if (k === 'style' && typeof v === 'object') Object.assign(this.style, v);
        else if (k.startsWith('on')) Reflect.set(this, k, v);
        else if (k === 'html') this.innerHTML = String(v);
        else this.setAttribute(k, v);
      }
    }
    this.append(...kids.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false));
  }
  get className() { return String(this.attrs.class || ''); }
  set className(v) { this.attrs.class = String(v); }
  /** @returns {MiniNode | string | null} */
  get firstChild() { return this.children[0] || null; }
  /** @returns {MiniNode | null} */
  get lastElementChild() { return [...this.children].reverse().find(c => c instanceof MiniNode) || null; }
  /** @returns {string} */
  get textContent() { return this.children.map(c => c instanceof MiniNode ? c.textContent : String(c)).join(''); }
  set textContent(v) { this.children = [String(v)]; }
  /** @param {string} k @param {unknown} v */
  setAttribute(k, v) {
    this.attrs[k] = String(v);
    if (k.startsWith('data-')) {
      this.dataset[k.slice(5).replace(/-(.)/g, (_, /** @type {string} */ c) => c.toUpperCase())] = String(v);
    }
  }
  /** @param {string} k */
  getAttribute(k) { return this.attrs[k]; }
  /** @param {string} k */
  hasAttribute(k) { return k in this.attrs; }
  /** @param {string} k */
  removeAttribute(k) { delete this.attrs[k]; }
  /** @param {string} k @param {boolean} on */
  toggleAttribute(k, on) { if (on) this.setAttribute(k, ''); else this.removeAttribute(k); }
  /** @param {string} k @param {unknown} fn */
  addEventListener(k, fn) { Reflect.set(this, 'on' + k, fn); }
  /** @param {...unknown} kids */
  append(...kids) {
    /** @param {MiniNode} n @param {{ activeElement: unknown } | undefined} doc */
    const setDoc = (n, doc) => {
      if (!doc) return;
      n.ownerDocument = doc;
      for (const c of n.children) if (c instanceof MiniNode) setDoc(c, doc);
    };
    for (const k of kids) {
      if (k instanceof MiniNode) { k.parentElement = this; setDoc(k, this.ownerDocument); this.children.push(k); }
      else if (k != null && k !== false) this.children.push(String(k));
    }
  }
  /** @param {...unknown} kids */
  prepend(...kids) {
    for (const k of kids.reverse()) {
      if (k instanceof MiniNode) { k.parentElement = this; this.children.unshift(k); }
      else if (k != null && k !== false) this.children.unshift(String(k));
    }
  }
  /** @param {...unknown} kids */
  replaceChildren(...kids) { this.children = []; this.append(...kids); }
  /** @param {MiniNode} n @returns {boolean} */
  contains(n) { return this === n || this.children.some(c => c instanceof MiniNode && c.contains(n)); }
  /** @param {string} sel @returns {MiniNode | null} */
  closest(sel) {
    /** @param {MiniNode} n @param {string} s */
    const match = (n, s) => s.startsWith('.') ? n.classList.contains(s.slice(1)) : n.tag === s;
    /** @type {MiniNode | null} */
    let cur = this;
    while (cur) { if (match(cur, sel)) return cur; cur = cur.parentElement; }
    return null;
  }
  /** @param {string} sel @returns {MiniNode[]} */
  querySelectorAll(sel) {
    const parts = sel.split(',').map(s => s.trim());
    /** @param {MiniNode} n */
    const matches = n => parts.some(s => {
      if (s === n.tag) return true;
      if (s.startsWith('.') && n.classList.contains(s.slice(1))) return true;
      const attr = /^\[data-k\$="([^"]+)"\]$/.exec(s);
      if (attr && String(n.dataset.k || '').endsWith(attr[1] ?? '')) return true;
      const eq = /^\[data-k="([^"]+)"\]$/.exec(s);
      if (eq && n.dataset.k === eq[1]) return true;
      return false;
    });
    /** @type {MiniNode[]} */
    const out = [];
    for (const c of this.children) {
      if (c instanceof MiniNode) {
        if (matches(c)) out.push(c);
        out.push(...c.querySelectorAll(sel));
      }
    }
    return out;
  }
  /** @param {string} sel */
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  focus() { if (this.ownerDocument) this.ownerDocument.activeElement = this; }
  click() { return this.onclick?.({ currentTarget: this, target: this, preventDefault() {}, stopPropagation() {} }); }
  /** @param {string} val */
  input(val) { this.value = val; return this.oninput?.({ currentTarget: this, target: this }); }
}

test('PDMX store deduplicates via work_best=1 and filters by composer, instrument, tag, level, key, meter, and q', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'm2-scores-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const dbFile = path.join(dir, 'scores.sqlite');
  const db = openDb(dbFile);
  const ins = db.prepare(`
    INSERT INTO scores (
      id, status, title, subtitle, composer, composer_fold, arranger, genres, tags,
      key_sig, metre, tempo, bars, parts, instruments, rating, views,
      shelf, work, work_versions, work_best, work_versions_pub, work_best_pub, level
    ) VALUES (?, 'ok', ?, '', ?, ?, ?, ?, ?, ?, ?, 120, 32, 2, ?, ?, 100, ?, ?, ?, ?, ?, ?, ?)
  `);
  ins.run('elise-1', 'Für Elise', 'Ludwig van Beethoven', 'ludwig van beethoven', '', 'Classical', 'romantic, piano', 'A minor', '3/8', 'Piano', 4.9, 'Keyboard', 'w:elise', 2, 1, 2, 1, 'Original');
  ins.run('elise-2', 'Für Elise', 'Ludwig van Beethoven', 'ludwig van beethoven', 'Easy Arranger', 'Classical', 'beginner, easy', 'A minor', '3/8', 'Piano', 4.1, 'Keyboard', 'w:elise', 2, 0, 2, 0, 'Beginner');
  ins.run('bach-1', 'Prelude in C', 'Johann Sebastian Bach', 'johann sebastian bach', '', 'Baroque', 'baroque, keyboard', 'C major', '4/4', 'Harpsichord', 4.8, 'Keyboard', 'w:bwv846', 1, 1, 1, 1, 'Standard');
  ins.run('trad-1', 'Greensleeves', 'Traditional', 'traditional', '', 'Folk', 'renaissance, folk', 'G minor', '3/4', 'Nylon guitar', 4.5, 'Guitar and lute', 'w:green', 1, 1, 1, 1, 'Easy');
  db.prepare("INSERT OR REPLACE INTO meta(key, value) VALUES ('works3', '1')").run();
  db.prepare("INSERT INTO scores(id,status,title,composer,shelf,work,living) VALUES('hidden','ok','Private','Unknown','Keyboard','w:private',1)").run();
  ensureIndexes(db);
  db.close();

  const store = openScores(dbFile, { publicOnly: true });
  t.after(() => store.close());

  /** @typedef {{ id: string, workVersions?: number }} ScoreHit */
  /** @typedef {{ items: ScoreHit[] }} ScorePage */
  /** @type {ScorePage} */
  const grouped = store.find({ shelf: 'Keyboard' });
  assert.deepEqual(grouped.items.map(x => x.id), ['elise-1', 'bach-1']);
  assert.equal(grouped.items[0]?.workVersions, 2);
  assert.deepEqual(store.find({ work: 'w:private' }).items, []);
  assert.deepEqual(store.find({ q: 'Private', group: 0 }).items, []);

  // Explicit work=w:elise fetches all arrangements for the picker
  /** @type {ScorePage} */
  const versions = store.find({ work: 'w:elise' });
  assert.deepEqual(versions.items.map(x => x.id), ['elise-1', 'elise-2']);

  // Filters across shelves
  /** @type {ScorePage} */
  const byInst = store.find({ instrument: 'Harpsichord' });
  assert.deepEqual(byInst.items.map(x => x.id), ['bach-1']);
  /** @param {ScorePage} page */
  const ids = page => page.items.map(x => x.id);
  assert.deepEqual(ids(store.find({ tag: 'renaissance' })), ['trad-1']);
  assert.deepEqual(ids(store.find({ key: 'G minor' })), ['trad-1']);
  assert.deepEqual(ids(store.find({ meter: '4/4' })), ['bach-1']);
  assert.deepEqual(ids(store.find({ composer: 'Bach' })), ['bach-1']);
  assert.deepEqual(ids(store.find({ level: 'Easy' })), ['trad-1']);
  assert.deepEqual(ids(store.find({ q: 'greensleeves' })), ['trad-1']);

  /** @type {{ counts: { works: number }, keys: { name: string }[], meters: { name: string }[], levels: { name: string }[] }} */
  const sum = store.summary();
  assert.equal(sum.counts.works, 3);
  assert.ok(sum.keys.some(k => k.name === 'A minor'));
  assert.ok(sum.meters.some(m => m.name === '3/4'));
  assert.ok(sum.levels.some(l => l.name === 'Easy'));
});

test('built-in scores index has normalized instruments/tags/level and room-scores works offline with deduplication & tag exploration', async t => {
  /** @type {{ id: string, composer: string, hidden?: boolean, licence: string, source: string, instruments?: string, level: string, tags?: string }[]} */
  const index = JSON.parse(fs.readFileSync(new URL('../ui/spl/scores/index.json', import.meta.url), 'utf8'));
  assert.equal(index.length, 478);
  for (const e of index) {
    if (!e.composer?.trim() || /^(?:unknown|anonymous|anon)\b/i.test(e.composer)) assert.equal(e.hidden, true, e.id);
    assert.ok(e.licence?.trim() && e.source?.trim(), e.id + ' missing score credits');
    assert.ok(typeof e.instruments === 'string' && e.instruments.length > 0, e.id + ' missing instruments');
    assert.ok(['Beginner', 'Easy', 'Standard'].includes(e.level), e.id + ' invalid level ' + e.level);
    assert.ok(typeof e.tags === 'string' && e.tags.length > 0, e.id + ' missing tags');
  }

  const root = new MiniNode('main');
  const doc = { activeElement: null };
  root.ownerDocument = doc;
  /** @type {{ scores?: (root: MiniNode, opts: object) => Promise<{ close(): void }> }} */
  const made = {};
  /** @type {string[]} */
  const opened = [];
  const sampleBuiltIn = index.filter(e => [
    'stille-nacht', 'stille-nacht-first',
    'joplin-entertainer', 'easy-entertainer',
    'bach-prelude-c', 'greensleeves', 'arbeau-belle-qui',
  ].includes(e.id));

  const window = {
    S88L10n: { t: (/** @type {string} */ s) => s },
    S88Plain: { h: (/** @type {string} */ tag, /** @type {object | null} */ attrs, /** @type {...unknown} */ ...kids) => new MiniNode(tag, attrs, ...kids), icon: () => null },
    S88Units: { number: String },
    S88App: {
      scores: {
        check: async () => false,
        summary: () => null,
        builtIn: async () => sampleBuiltIn,
        openBuiltIn: async (/** @type {{ id: string }} */ it) => { opened.push(it.id); return { id: it.id }; },
      },
    },
    S88C: { exec: async () => true },
    S88Rooms: { made, need() {}, stand() {} },
  };
  const script = fs.readFileSync(new URL('../ui/room-scores.js', import.meta.url), 'utf8');
  runInNewContext(script, {
    window, Intl, HTMLElement: MiniNode,
    ResizeObserver: class { observe() {} disconnect() {} },
  });
  if (!made.scores) throw Error('scores room missing');
  const session = await made.scores(root, { say: assert.fail });
  t.after(() => session.close());

  // Offline mode loads built-in composer folders directly with Traditional sorted last
  const firstColRows = (root.querySelector('section')?.lastElementChild?.children || []).filter(b => b instanceof MiniNode);
  const folderNames = firstColRows.map(b => (b.dataset.k || '').replace(/^f1/, ''));
  assert.equal(folderNames.at(-1), 'Traditional');
  assert.ok(folderNames.includes('Franz Xaver Gruber'));
  assert.ok(folderNames.includes('Scott Joplin'));

  // Scott Joplin's two Entertainer versions are deduplicated into 1 work row with 2 versions
  const joplinBtn = firstColRows.find(b => b.dataset.k === 'f1Scott Joplin');
  assert.ok(joplinBtn);
  await joplinBtn.click();
  const joplinWorks = (root.querySelectorAll('section')[1]?.lastElementChild?.children || []).filter(b => b instanceof MiniNode);
  assert.equal(joplinWorks.length, 1, 'The Entertainer + easy version collapsed into one work');
  assert.match(joplinWorks[0]?.textContent || '', /2 versions/);

  // Clicking the work opens its arrangement picker column
  await joplinWorks[0]?.click();
  const versionsCol = (root.querySelectorAll('section')[2]?.lastElementChild?.children || []).filter(b => b instanceof MiniNode);
  assert.deepEqual(versionsCol.map(b => b.dataset.k), ['sjoplin-entertainer', 'seasy-entertainer']);
  await versionsCol[1]?.click();
  assert.deepEqual(opened, ['easy-entertainer']);

  // Instrument tag chip filters composers & works
  const harpsichordChip = root.querySelector('[data-k="sc.tag.instrument.Harpsichord"]');
  assert.ok(harpsichordChip);
  await harpsichordChip.click();
  const filteredComposers = (root.querySelector('section')?.lastElementChild?.children || []).filter(b => b instanceof MiniNode).map(b => b.dataset.k);
  assert.deepEqual(filteredComposers, ['f1Johann Sebastian Bach']);

  // Clear filter and verify per-character typing in sc.search preserves the exact <input> element & focus
  const clearBtn = root.querySelector('[data-k="sc.clear"]');
  assert.ok(clearBtn);
  await clearBtn.click();
  const searchInput = root.querySelector('[data-k="sc.search"]');
  assert.ok(searchInput);
  searchInput.focus();
  assert.equal(doc.activeElement, searchInput);
  for (const typed of ['b', 'ba', 'bac']) {
    await searchInput.input(typed);
    assert.equal(root.querySelector('[data-k="sc.search"]'), searchInput, 'search input node identity preserved after typing ' + typed);
    assert.equal(doc.activeElement, searchInput, 'search input retains focus after typing ' + typed);
  }
  const searchComposers = (root.querySelector('section')?.lastElementChild?.children || []).filter(b => b instanceof MiniNode).map(b => b.dataset.k);
  assert.deepEqual(searchComposers, ['f1Johann Sebastian Bach']);
  const clearAfterType = root.querySelector('[data-k="sc.clear"]');
  assert.ok(clearAfterType);
  await clearAfterType.click();
  assert.equal(root.querySelector('[data-k="sc.search"]'), searchInput);
  assert.equal(searchInput.value, '');
});

test('Labs Main Mix strip is front-and-center in fx-labs.js and fx-face.css', () => {
  const css = fs.readFileSync(new URL('../ui/kit/fx-face.css', import.meta.url), 'utf8');
  assert.match(css, /\.lab-flow\s*>\s*\.lab-main-mix\s*\{[^}]*grid-column:\s*1\s*\/\s*-1;\s*grid-row:\s*1/);
  assert.match(css, /\.lab-flow\s*>\s*\.lab-column\s*\{\s*grid-row:\s*2/);
  const js = fs.readFileSync(new URL('../ui/kit/fx-labs.js', import.meta.url), 'utf8');
  assert.match(js, /output\.classList\.add\('lab-main-mix'\)/);
  assert.match(js, /flow\.replaceChildren\(\.\.\.before,column\(whole\),output\)/);
  assert.match(js, /flow\.replaceChildren\(column\(bank\),column\(machine\),output\)/);
});

test('Final Mix -> Reverb -> Delay serial chain works on S.mix.inserts with undoable commands', () => {
  const H = headless.boot();
  return H.ready.then(() => {
    /** @typedef {{ S88Plain: object, S88Controls: object, S88Icons: object, S88FxFace: object, S88Hold: object, S88Daw: { _plugs: { mix?: (g: object) => { id: string }[] }, plug(k: string, fn: (g: object) => { id: string }[]): void }, S88DawEffects: { ensureMasterChain(g: object): boolean, finishingChain(g: object): MiniNode }, S88: { initSong(n: number): HeadlessSong, song: { master: number, mix?: { inserts?: ({ type?: string } | null)[] } }, insert(o: object): object, gridOf(m: unknown): { inserts: { type: string, cell: number }[], joins: { from: number, to: number }[] }, gridError(g: unknown): string }, S88C: { exec(id: string, args?: object, opts?: object): unknown }, S88Doc: { load(s: HeadlessSong): void, undo(): void }, S88Schema: { validate(s: object): string[] } }} M2Win */
    /** @type {M2Win} */
    const W = Reflect.get(Object(globalThis), 'window');
    // Provide minimal DOM stubs so ui/daw-effects.js & ui/daw-mixing.js mount cleanly
    Reflect.set(globalThis, 'document', {
      head: { append() {} },
      getElementById: () => null,
      createElement: (/** @type {string} */ t) => new MiniNode(t),
      createElementNS: (/** @type {string} */ _, /** @type {string} */ t) => new MiniNode(t),
      querySelectorAll: () => [],
    });
    Reflect.set(globalThis, 'matchMedia', () => ({ matches: false }));
    const sliders = new Map();
    W.S88Plain = {
      h: (/** @type {string} */ tag, /** @type {object | null} */ attrs, /** @type {...unknown} */ ...kids) => new MiniNode(tag, attrs, ...kids),
      icon: (/** @type {string} */ name) => new MiniNode('i', { 'data-icon': name }),
      range: (/** @type {{ id: string, label: string, set(value: number): void }} */ o) => {
        sliders.set(o.id, o.set);
        return new MiniNode('div', { class: 'rg', 'data-k': o.id, 'aria-label': o.label });
      },
      menu() {},
      closeMenu() {},
    };
    W.S88Controls = { control: (/** @type {{ id: string }} */ o) => new MiniNode('div', { class: 'rg', 'data-k': o.id }) };
    W.S88Icons = { svg: () => '', effect: () => ({ icon: 'fx:VERBLAB' }) };
    W.S88FxFace = {
      sheetOf: () => ({ presets: [], params: [] }),
      small: () => new MiniNode('div'),
      open() {},
    };
    W.S88Hold = { rests() {}, over() {}, start() {} };
    W.S88Daw = {
      _plugs: {},
      plug(k, fn) { Reflect.set(this._plugs, k, fn); },
    };
    require('../ui/daw-effects.js');
    require('../ui/daw-mixing.js');

    const { S88: M, S88C: C, S88Doc: D, S88Schema: Schema } = W;
    D.load(M.initSong(2));
    const g = {
      U: { sent: new Set(), bus: null, t: 0, pad: 0 },
      nice: (/** @type {string} */ s) => s,
      color: () => '#3566bf',
      busColor: () => '#0f8193',
      busName: (/** @type {string} */ id) => id,
      say() {},
      paint() {},
      fxName: (/** @type {{ type?: string } | null | undefined} */ x) => x?.type || '',
      fxHost: (/** @type {{ slot: number }} */ at) => ({ id: 'master.' + at.slot }),
      enter() {},
      act: (/** @type {string} */ id, /** @type {object} */ args, /** @type {string} */ merge) => C.exec(id, args, merge ? { merge } : undefined) !== false,
    };

    assert.ok(W.S88DawEffects.ensureMasterChain(g), 'ensureMasterChain succeeds');
    const grid = M.gridOf(M.song.mix);
    assert.equal(M.gridError(grid), '');
    assert.deepEqual(Schema.validate(M.song), []);
    assert.equal(grid.inserts[0]?.type, 'VERBLAB');
    assert.equal(grid.inserts[0]?.cell, 0);
    assert.equal(grid.inserts[1]?.type, 'DELAYLAB');
    assert.equal(grid.inserts[1]?.cell, 1);
    assert.ok(grid.joins.some(j => j.from === -1 && j.to === 0));
    assert.ok(grid.joins.some(j => j.from === 0 && j.to === 1));

    const chainEl = W.S88DawEffects.finishingChain(g);
    assert.ok(chainEl.querySelector('[data-k="mxmaster.chain.verblab.on"]'));
    assert.ok(chainEl.querySelector('[data-k="mxmaster.chain.delaylab.on"]'));
    assert.ok(chainEl.querySelector('[data-k="mxmaster.chain.verblab.open"]'));
    assert.ok(chainEl.querySelector('[data-k="mxmaster.chain.delaylab.open"]'));
    assert.equal(chainEl.querySelector('[data-k="mx.chain.enable"]'), null, 'serial chain active so enable button hidden');

    const mixPlugs = W.S88Daw._plugs.mix?.(g) ?? [];
    assert.ok(mixPlugs.some(c => c.id === 'finalchain'));

    const before = M.song.master;
    sliders.get('mxchain.master')(61);
    assert.equal(M.song.master, 61);
    D.undo();
    assert.equal(M.song.master, before);

    // Undo restores empty master inserts
    D.undo();
    assert.equal((M.song.mix?.inserts || []).filter(x => x && x.type !== 'OFF').length, 0);

    // Pre-existing inserts at cell 0 (LIMITLAB) + cell 2 (FREQLAB) relocate without collision and stay joined
    const preGrid = {
      inserts: [
        M.insert({ type: 'LIMITLAB', cell: 0 }),
        M.insert({ type: 'FREQLAB', cell: 2 }),
      ],
      joins: [
        { from: -1, to: 0, kind: 'all', level: 100, split: 50 },
        { from: -1, to: 2, kind: 'all', level: 100, split: 50 },
      ],
    };
    assert.ok(C.exec('grid.load', { g: -1, data: JSON.stringify(preGrid) }));
    assert.ok(W.S88DawEffects.ensureMasterChain(g), 'ensureMasterChain succeeds with pre-existing colliding cells');
    /** @type {{ inserts: { type: string, cell: number }[], joins: { from: number, to: number, kind?: string }[] }} */
    const repaired = M.gridOf(M.song.mix);
    assert.equal(M.gridError(repaired), '');
    assert.deepEqual(Schema.validate(M.song), []);
    const cells = repaired.inserts.map(x => x.cell);
    assert.equal(new Set(cells).size, repaired.inserts.length, 'no cell collision when relocating');
    const freqAfter = repaired.inserts.find(x => x.type === 'FREQLAB');
    const limAfter = repaired.inserts.find(x => x.type === 'LIMITLAB');
    assert.equal(freqAfter?.cell, 2, 'non-colliding cell 2 preserved');
    assert.equal(repaired.inserts[0]?.type, 'LIMITLAB', 'existing effect keeps its slot');
    assert.equal(limAfter?.cell, 3, 'displaced cell 0 relocated to free cell 3 without colliding with 2');
    assert.ok(repaired.joins.some(j => j.from === 1 && j.to === 2 && j.kind !== 'none'), 'Delay (1) connects into pre-existing cell 2');
    assert.ok(repaired.joins.some(j => j.to === limAfter?.cell && j.kind !== 'none'), 'relocated LIMITLAB retains incoming join');
    D.undo();
    assert.deepEqual(M.gridOf(M.song.mix), preGrid);
    const full = { inserts: Array.from({length: 15}, (_, cell) => M.insert({ type: 'LIMITLAB', cell, on: 0 })), joins: [] };
    assert.ok(C.exec('grid.load', { g: -1, data: JSON.stringify(full) }));
    assert.equal(W.S88DawEffects.ensureMasterChain(g), false);
    assert.deepEqual(M.gridOf(M.song.mix), full);
  });
});
