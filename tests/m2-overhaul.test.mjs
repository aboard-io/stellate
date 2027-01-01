// SPDX-License-Identifier: MIT
// Targeted verification for Milestone 2 (M2):
//   1. Scores: PDMX work_best=1 deduplication, /scores/find tag/instrument/composer/level/key/meter filters,
//      built-in index enrichment, and offline + online ui/room-scores.js exploration.
//   2. Labs Main Mix: front-and-center .lab-main-mix strip in ui/kit/fx-labs.js + ui/kit/fx-face.css.
//   3. Final Mix -> Reverb -> Delay: serial finishing chain on S.mix.inserts / LabGrid with undoable S88C edits.
import assert from 'node:assert/strict';
import S88L10n from '../ui/lib/l10n/index.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { openDb, ensureIndexes } from '../tools/scores/db.mjs';
import { openScores } from '../tools/scores/store.mjs';
import { bootKernel, makeStageFactory, mountButton } from '../tools/compose/rehearse-common.mjs';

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
  assert.equal(index.length, 296);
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
  const joplinEntry = index.find(e => e.id === 'joplin-entertainer');
  assert.ok(joplinEntry);
  const sampleBuiltIn = [
    ...index.filter(e => [
      'stille-nacht', 'stille-nacht-first',
      'joplin-entertainer',
      'bach-prelude-c', 'greensleeves', 'arbeau-belle-qui',
    ].includes(e.id)),
    // Synthetic second arrangement to verify work deduplication after CC BY-SA easy-entertainer removal.
    { ...joplinEntry, id: 'easy-entertainer', level: 'Beginner' },
  ];

  const window = {
    S88L10n,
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
  assert.match(js, /\[column\(output,patterns\),column\(input\)/); // (Delay Lab's output is a regular column, the first)
  assert.match(js, /\[column\(input,first\),column\(middle,\.\.\.wires\),column\(whole\),output\]/);
  assert.match(js, /flow\.replaceChildren\(column\(bank\),column\(machine\),output\)/);
});

test('Final Mix -> Reverb -> Delay serial chain works on S.mix.inserts with undoable commands', () => {
  return bootKernel().then(() => {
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

    const setup = W.S88DawEffects.finishingChain(g).querySelector('[data-k="mx.chain.enable"]');
    assert.ok(setup);
    assert.match(setup.textContent, /Add Reverb/);
    setup.click();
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

    assert.deepEqual([...sliders.keys()], ['mxchain.master'], 'effect mix stays on the effect');
    const before = M.song.master;
    sliders.get('mxchain.master')(61);
    assert.equal(M.song.master, 61);
    D.undo();
    assert.equal(M.song.master, before);

    // Undo restores empty master inserts
    D.undo();
    assert.equal((M.song.mix?.inserts || []).filter(x => x && x.type !== 'OFF').length, 0);

    // A custom split stays in place, including the two original input levels.
    const preGrid = {
      inserts: [
        M.insert({ type: 'LIMITLAB', cell: 0 }),
        M.insert({ type: 'FREQLAB', cell: 2 }),
      ],
      joins: [
        { from: -1, to: 0, kind: 'all', level: 100, split: 50 },
        { from: -1, to: 2, kind: 'lows', level: 61, split: 27 },
      ],
    };
    assert.ok(C.exec('grid.load', { g: -1, data: JSON.stringify(preGrid) }));
    // Draw the real master strip, with the other strips already cached.
    const box = Object.assign(new MiniNode('div'), {clientHeight:230});
    let opened = '';
    Object.assign(W, {
      S88DawTracks:{toUp:Number, toLevel:Number, dbText:String}, S88DawStage:()=>({}),
      S88DawMixing:()=>({goesTo:()=>'', sentTo:()=>[]}),
    });
    Object.assign(W.S88Plain, {
      fader:()=>new MiniNode('div'),
      fill:(/** @type {MiniNode} */ el, /** @type {MiniNode[]} */ kids)=>el.replaceChildren(...kids),
    });
    Object.assign(g, {tint:String, set:()=>()=>{}, TR:{
      isKit:()=>false, midiInto:()=>-1, headFrom:()=>[], moved:()=>false, restOf:()=>[],
      meter:()=>new MiniNode('div'), openBus:(/** @type {string} */ name)=>{ opened=name; },
      kept:(/** @type {unknown} */ _cache, /** @type {string} */ id, /** @type {unknown} */ _from, /** @type {()=>MiniNode} */ make)=>id==='master'?make():null,
    }});
    require('../ui/daw-mixer.js');
    const mixer = Reflect.get(W,'S88DawMixer')(g);
    mixer.draw(box);
    const output = box.querySelector('[data-k="mxmaster.chain"]');
    assert.ok(output);
    output.click();
    assert.equal(opened,'master');
    assert.deepEqual(M.gridOf(M.song.mix),preGrid);
    assert.ok(W.S88DawEffects.ensureMasterChain(g), 'ensureMasterChain succeeds with pre-existing colliding cells');
    /** @type {{ inserts: { type: string, cell: number }[], joins: { from: number, to: number, kind?: string }[] }} */
    const repaired = M.gridOf(M.song.mix);
    assert.equal(M.gridError(repaired), '');
    assert.deepEqual(Schema.validate(M.song), []);
    const cells = repaired.inserts.map(x => x.cell);
    assert.equal(new Set(cells).size, repaired.inserts.length, 'the new pair uses free cells');
    assert.deepEqual(repaired.inserts.slice(0,2),preGrid.inserts);
    assert.deepEqual(repaired.joins.slice(0,2),preGrid.joins);
    const [verb,delay]=repaired.inserts.slice(2);
    assert.ok(verb && delay && repaired.joins.some(j=>j.from===verb.cell && j.to===delay.cell));
    assert.equal(W.S88DawEffects.ensureMasterChain(g),true);
    D.undo();
    assert.deepEqual(M.gridOf(M.song.mix), preGrid);
    const full = { inserts: Array.from({length: 15}, (_, cell) => M.insert({ type: 'LIMITLAB', cell, on: 0 })), joins: [] };
    assert.ok(C.exec('grid.load', { g: -1, data: JSON.stringify(full) }));
    assert.equal(W.S88DawEffects.ensureMasterChain(g), false);
    assert.deepEqual(M.gridOf(M.song.mix), full);
  });
});

test('a rehearsal hand can decline a real replacement and then accept it', async t => {
  const stage = await makeStageFactory({ sheetFilter: /^song\.init$/ })();
  t.after(() => stage.close());
  await stage.run('song.bpm', { value: 139 });
  const before = JSON.stringify(stage.world().song), steps = stage.world().Doc.history.length;
  let answer = false, asked = 0, heard = 0;
  t.after(stage.world().C.heard(q => { if (q.command === 'song.init') ++heard; }));
  mountButton(stage, 'empty', { x: 0, y: 0 }, () => ['song.init'], q => {
    assert.ok(q.title && q.text);
    ++asked;
    return answer;
  });
  stage.hand.press('empty');
  assert.equal(asked, 1);
  assert.equal(heard, 0);
  assert.equal(JSON.stringify(stage.world().song), before);
  assert.equal(stage.world().Doc.history.length, steps);
  answer = true;
  stage.hand.press('empty');
  assert.equal(asked, 2);
  assert.equal(heard, 1);
  assert.notEqual(JSON.stringify(stage.world().song), before);
});

test('a visual edit and redo keep the exact unapplied SPL one undo away', async t => {
  const stage = await makeStageFactory({ sheetFilter: /^sdk\.builder/ })();
  t.after(() => stage.close());
  const splKit = await import('../kits/spl-kit/builder.mjs');
  const root = new MiniNode('main');
  const make = (/** @type {string} */ tag) => new MiniNode(tag);
  const window = { addEventListener() {}, removeEventListener() {} };
  const builder = runInNewContext(fs.readFileSync('ui/kit/spl-builder.js','utf8') +
    '\nS88SplBuilder.mount(root, { splKit, initialMode:"split" })', {
    root, window, splKit, HTMLElement: MiniNode, HTMLInputElement: MiniNode, HTMLTextAreaElement: MiniNode,
    HTMLSelectElement: MiniNode, document: { createElement: make, createElementNS: (/** @type {string} */ _ns, /** @type {string} */ tag) => make(tag), createTextNode: String },
  });
  /** @param {unknown} instance @returns {asserts instance is import('../ui/types/spl-builder.js').S88SplBuilderInstance} */
  function checkBuilder(instance) {
    assert.ok(instance && typeof instance === 'object' && 'getSpl' in instance && 'setBlueprint' in instance && 'getBlueprint' in instance);
  }
  checkBuilder(builder);
  const draft = 'use "app"\n  // still writing\nreturn app_def(';
  root.querySelector('.s88-ab-code-area')?.input(draft);
  assert.equal(builder.getSpl(), draft);
  const before = builder.getBlueprint();
  const edits = {
    visual: () => builder.setBlueprint({ ...before, meta: { ...before.meta, title: 'Lamp' } }),
    undo: () => root.querySelectorAll('button').find(b => b.textContent === 'spl-builder-undo')?.click(),
    redo: () => root.querySelectorAll('button').find(b => b.textContent === 'spl-builder-redo')?.click(),
  };
  for (const [name, down] of Object.entries(edits)) stage.mount(name, { box: () => ({x:0,y:0,w:50,h:50}), down });
  stage.hand.press('visual');
  const edited = builder.getSpl();
  assert.notEqual(edited, draft);
  stage.hand.press('undo');
  assert.deepEqual(builder.getBlueprint(), before);
  assert.equal(root.querySelector('.s88-ab-code-area')?.value, draft);
  stage.hand.press('redo');
  assert.equal(builder.getSpl(), edited);
  stage.hand.press('undo');
  assert.equal(builder.getSpl(), draft);
});

test('Map zoom never enters an editor, a single press or Enter does', async () => {
  // Dispatch capture and target within one event, as the page does.
  const capture = new Map();
  const pressed = runInNewContext(fs.readFileSync('ui/surface-places.js','utf8') +
    '\nwindow.S88SurfacePlaces.mapPress()', {window: { S88L10n: { t: String }, addEventListener: capture.set.bind(capture) }});
  assert.ok(typeof pressed === 'function');
  const events = new EventTarget();
  for (const name of ['pointerup','pointerdown','keydown']) {
    events.addEventListener(name, e => {
      capture.get(name)(e);
      if (name === 'keydown') m.run('choose.enter');
      else if (name === 'pointerup' && pressed()) m.run('choose.at',{x:300,y:300});
      else if (name === 'pointerup') m.run('lock.gesture',{factor:2,ended:true});
    });
  }
  const { create } = await import('../ui/lib/atlas/model.js');
  const m = create({
    source: { root:'map', content:async id => ({id,rev:'1',type:'text',from:0,total:0,lines:[],spans:[],classes:[]}), path:async () => ['map'], search:async () => [],
      chunk:async () => ({v:1,id:'map',rev:'1',aspect:1,ids:['map','mix'],up:[-1,0],rects:[0,0,1,1,0,0,1,1],
        names:['Map','Mix'],kind:[0,1],kinds:['folder','editor'],color:[0,0],colors:['#aba'],more:[1,2],size:[1,1],notes:['','']}) },
    measure: s => s.length, traits: () => pressed() ? {width:300,height:300,scroll:'y',zoom:'none'} : null,
  });
  let time = 0;
  const tick = async () => { m.tick(time += 1000, {w:600,h:600}); await new Promise(r=>setImmediate(r)); };
  for(let i=0;i<8;i++) await tick();
  m.run('eye.go',{id:'mix',now:true});
  for(let i=0;i<8;i++) await tick();
  assert.equal(m.chosen,'mix');
  assert.equal(m.see.facing()?.id,'mix');
  const pointer = (/** @type {string} */ type, /** @type {number} */ id) =>
    events.dispatchEvent(Object.assign(new Event(type), {pointerId:id, isPrimary:id===1, button:0}));
  pointer('pointerdown',1);
  pointer('pointerdown',2);
  m.run('eye.closer');
  await tick();
  m.run('lock.gesture',{factor:2, ended:false});
  await tick();
  pointer('pointerup',1);
  pointer('pointerup',2);
  await tick();
  assert.equal(m.lock.state,'free');
  events.dispatchEvent(Object.assign(new Event('keydown'),{key:'Enter'}));
  assert.equal(m.lock.by,'press');
  assert.equal(m.lock.id,'mix');
  assert.equal(pressed(),false);
  m.tell('map:lost');
  assert.equal(m.lock.id,null);
  pointer('pointerdown',1);
  pointer('pointerup',1);
  assert.equal(m.lock.id,'mix');
  assert.equal(pressed(),false);
  m.close();
});

test('filtered score search counts the whole shelf and reaches work 301', async t => {
  const stage = await makeStageFactory({sheetFilter:/^scores\./})();
  t.after(() => stage.close());
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'scores-pages-'));
  const file = path.join(dir,'scores.sqlite'), db = openDb(file);
  db.exec(`INSERT INTO meta(key,value) VALUES('works3','1');
    WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<301)
    INSERT INTO scores(id,status,title,composer,shelf,catalogue,work,work_best,work_best_pub)
    SELECT 's'||i,'ok','Piece '||i,'A','Hymns','needle','w'||i,1,1 FROM n;`);
  db.close();
  const store = openScores(file,{publicOnly:true});
  const scores = Reflect.get(stage.world().A,'scores');
  const fetch = globalThis.fetch;
  t.after(() => { globalThis.fetch=fetch; scores.reset(); store.close(); fs.rmSync(dir,{recursive:true,force:true}); });
  /** @type {number[]} */
  const offsets = [];
  globalThis.fetch = async url => {
    const params = Object.fromEntries(new URL(String(url),'http://localhost').searchParams);
    offsets.push(Number(params.from));
    return Response.json(store.find(params));
  };
  const root = new MiniNode('main');
  const made = { scores: async (/** @type {MiniNode} */ _root, /** @type {object} */ _g) => ({ close() {} }) };
  const window = {
    S88Rooms:{made, need(){},stand(){}}, S88L10n, S88Units:{number:String},
    S88Plain:{h:(/** @type {string} */ tag, /** @type {object|null} */ attrs, /** @type {...unknown} */ ...kids)=>new MiniNode(tag,attrs,...kids),icon:()=>null},
    S88App:{scores:{...scores, check:async()=>true, summary:()=>({shelves:[{name:'Hymns',count:301}]}),builtIn:async()=>[],shelf:async()=>[]}},
    S88C:stage.world().C,
  };
  runInNewContext(fs.readFileSync('ui/room-scores.js','utf8'),{
    window, HTMLElement:MiniNode, ResizeObserver:class { observe(){} disconnect(){} },
  });
  const session = await made.scores(root,{say:assert.fail});
  t.after(()=>session.close());
  await root.querySelector('[data-k="f0Hymns"]')?.click();
  await root.querySelector('.sc-search')?.input('needle');
  assert.equal(root.querySelector('.sc-count')?.textContent,'30 of 301 works');
  let page;
  stage.mount('next',{box:()=>({x:0,y:0,w:80,h:45}),down:()=>{page=root.querySelector('[data-k="sc.more"]')?.click();}});
  for(let i=0;i<10;i++) { stage.hand.press('next'); await page; }
  assert.deepEqual(offsets,Array.from({length:11},(_,i)=>i*30));
  assert.equal(root.querySelector('.sc-count')?.textContent,'301 of 301 works');
  assert.ok(root.querySelector('[data-k="ss301"]'));
  assert.equal(root.querySelector('[data-k="sc.more"]'),null);
  await root.querySelector('.sc-search')?.input('needle');
  assert.equal(offsets.at(-1),0);
  await root.querySelector('[data-k="sc.clear"]')?.click();
  assert.equal(root.querySelector('[data-k="sc.more"]'),null);
});

test('the writing room pages 44px columns and keeps absolute step addresses', async t => {
  const stage = await makeStageFactory({sheetFilter:/^design\.genre/})();
  t.after(()=>stage.close());
  const { win } = stage.world(), root = new MiniNode('main');
  const made = { compose: async (/** @type {MiniNode} */ _root, /** @type {object} */ _g, /** @type {string} */ _id) => ({close(){},paint(){}}) };
  const window = {
    ...win, S88Audition:{page:{end(){}}}, S88Rooms:{made,need(){},title:String},
    S88Plain:{h:(/** @type {string} */ tag, /** @type {object|null} */ attrs, /** @type {...unknown} */ ...kids)=>new MiniNode(tag,attrs,...kids),
      icon:()=>null,choice:()=>null},
  };
  let resize = (/** @type {number} */ _width)=>{};
  runInNewContext(fs.readFileSync('ui/room-compose.js','utf8'),{
    window, clearTimeout, setTimeout, matchMedia:()=>({matches:true}),
    document:{createElementNS:(/** @type {string} */ _ns, /** @type {string} */ tag)=>new MiniNode(tag)},
    ResizeObserver:class {
      constructor(/** @type {(entries:{contentRect:{width:number}}[])=>void} */ cb) { resize = width=>cb([{contentRect:{width}}]); }
      observe(){} disconnect(){}
    },
  });
  const session = await made.compose(root,{browse:{ready(){}},nice:String,secName:String,U:{t:0,k:0},paint:()=>session.paint()},'?idea=1');
  t.after(()=>session.close());
  session.paint();
  resize(230);
  const grid = () => root.querySelector('.w-grid');
  assert.equal(grid()?.querySelectorAll('.w-cell').length,13*4);
  stage.mount('next',{box:()=>({x:0,y:0,w:44,h:44}),down:()=>{root.querySelector('[data-k="steps-next"]')?.click();}});
  for(let i=1;i<=3;i++){
    stage.hand.press('next');
    assert.ok(grid()?.querySelector('[data-k="cell0.'+4*i+'"]'));
  }
  assert.ok(grid()?.querySelector('[data-k="cell0.15"]'));
  resize(800);
  assert.equal(grid()?.querySelectorAll('.w-cell').length,13*16);
  assert.equal(root.querySelector('[data-k="steps-next"]'),null);
  const css = (/** @type {string} */ file)=>fs.readFileSync(file,'utf8');
  assert.match(css('ui/room-compose.css'),/repeat\(var\(--n\), minmax\(44px/);
  assert.doesNotMatch(css('ui/room-compose.css')+css('site/home.css'),/overflow-x:\s*auto/);
  assert.doesNotMatch(css('ui/kit/model-lab.css'),/font-size:\s*(?:\d|1[01])px/);
  assert.match(css('ui/surface.css'),/\.near \.rg\.thin,[^{]+\{\s*min-width: 44px; min-height: 44px/);
});

test('Map cards reserve a touch row for each send and expose a working bus mute', async t => {
  const stage = await makeStageFactory({sheetFilter:/^bus\./})();
  t.after(()=>stage.close());
  const { win, C } = stage.world();
  await stage.run('bus.add');
  await stage.run('bus.add');
  const root = new MiniNode('main'), stub = () => new MiniNode('div');
  const window = {
    ...win, addEventListener(){}, matchMedia:()=>({matches:true}), S88DawTracks:{},
    S88L10n:{t:String}, S88Plain:{icon:stub,slider:stub,
      h:(/** @type {string} */ tag, /** @type {object|null} */ attrs, /** @type {...unknown} */ ...kids)=>new MiniNode(tag,attrs,...kids)},
  };
  const near = runInNewContext(fs.readFileSync('ui/surface-near.js','utf8')+'\nwindow.S88SurfaceNear(g)', {
    window, document:{activeElement:null}, performance:{now:()=>0},
    g:{act:C.exec,nice:String,busName:String,color:String,busColor:String,
      TR:{mute:stub,solo:stub,meter:stub,place:stub,volume:stub,midiInto:()=>-1},
      ways:()=>({sentTo:()=>[0],goesTo:()=>'Master'})},
  });
  assert.ok(near && typeof near === 'object' && 'put' in near && typeof near.put === 'function');
  const boxes = new Map([
    ['t0.strip',{x:10,y:40,w:200,h:3*44+6}],
    ['bus0',{x:250,y:40,w:200,h:117}],
  ]);
  near.put(root,{w:500,h:400,of:boxes.get.bind(boxes)},0);
  assert.equal(root.querySelector('.strip')?.querySelectorAll('.near-row').length,3);
  assert.equal(root.querySelector('[data-k="near.sendmenu0"]'),null);
  const muted = () => !!stage.world().song.buses?.[0]?.mute;
  const before = muted();
  stage.mount('mute',{box:()=>({x:250,y:60,w:44,h:44}),down:()=>{root.querySelector('[data-k="near.bus0.mute"]')?.click();}});
  stage.hand.press('mute');
  assert.equal(muted(),!before);
  stage.world().Doc.undo();
  assert.equal(muted(),before);
});
