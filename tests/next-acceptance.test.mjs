// Factory library, Model Lab, and the arrangements shipped with the workstation.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { room } from './room/machine.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const m = await room();
const { C, Doc, M, T, w: W } = m;

/** @param {string} rel */
const readJson = rel => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
/** @param {string} rel */
const readText = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/** @param {string} dirRel @param {(rel: string) => boolean} [filterFn] */
function walkFiles(dirRel, filterFn = () => true) {
  /** @type {string[]} */
  const out = [];
  /** @param {string} abs */
  const walk = abs => {
    for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
      const full = path.join(abs, ent.name);
      if (ent.isDirectory()) walk(full);
      else {
        const rel = path.relative(ROOT, full);
        if (filterFn(rel)) out.push(rel);
      }
    }
  };
  walk(path.join(ROOT, dirRel));
  return out.sort();
}

// ---------------------------------------------------------------------------
// AC1: Old "models" shelf retired & Model Lab migration across catalog / blank
// ---------------------------------------------------------------------------
test('AC1: zero active references to retired "models" shelf/kind across catalog, UI, and Synth Book', async () => {
  const presetsIndex = readJson('ui/spl/presets/index.json');
  assert.equal(Object.hasOwn(presetsIndex, 'models'), false, 'ui/spl/presets/index.json must not list models');

  const treeSpl = readText('ui/spl/presets/tree.spl');
  assert.doesNotMatch(treeSpl, /kinds:\s*\[[^\]]*"models"/, 'tree.spl must not reference "models" kind');

  const library = readJson('ui/presets/library.json');
  /** @type {{kind: string, id: string}[]} */
  const libItems = Array.isArray(library.items) ? library.items : [];
  assert.equal(
    libItems.filter(it => it.kind === 'models' || String(it.id || '').startsWith('models:')).length,
    0,
    'ui/presets/library.json must have zero models items'
  );
  for (const shelf of library.tree || []) {
    assert.ok(!(shelf.kinds || []).includes('models'), `library.json shelf ${shelf.shelf} must not include models`);
  }

  const alikeText = readText('ui/presets/alike.json');
  assert.doesNotMatch(alikeText, /"models:/, 'ui/presets/alike.json must have zero models: references');

  const { default: soundKinds } = await import('../ui/sound-kinds.js');
  /** @type {typeof soundKinds.LISTS & {models?: unknown}} */
  const lists = soundKinds.LISTS;
  assert.equal(lists.models, undefined, 'S88SoundKinds.LISTS.models must be absent');
  assert.equal(soundKinds.KINDS[0]?.id, 'MODEL', 'MODEL must be the primary instrument kind');

  if (!W.S88LibraryFamilies) vm.runInThisContext(readText('ui/library-families.js'), { filename: 'ui/library-families.js' });
  assert.doesNotMatch(readText('ui/library-families.js'), /kind\s*===\s*['"]models['"]/, 'ui/library-families.js must not special-case models kind');

  const sbIndexText = readText('ui/synthbook/index.json');
  assert.doesNotMatch(sbIndexText, /"models:/, 'ui/synthbook/index.json must have zero models: references');
  for (const rel of [...walkFiles('ui/synthbook/records', f => f.endsWith('.json')), ...walkFiles('ui/synthbook/pages', f => f.endsWith('.json'))]) {
    assert.doesNotMatch(readText(rel), /"models:/, `${rel} must have zero models: references`);
  }
});

test('AC1: default "new" song (ui/daw-blank.js) uses Grand piano, model & Vibraphone, model', () => {
  if (!W.S88DawBlank) vm.runInThisContext(readText('ui/daw-blank.js'), { filename: 'ui/daw-blank.js' });
  const patches = readJson('ui/presets/patches.json');
  const kits = readJson('ui/presets/kits.json');
  /** @param {string} kind */
  W.S88L.loadPresets = kind => (kind === 'patches' ? patches : kind === 'kits' ? kits : []);

  const blankSong = W.S88DawBlank();
  assert.deepEqual(W.S88Schema.validate(blankSong), [], 'blank song validates cleanly');
  const keys = blankSong.tracks[2];
  const lead = blankSong.tracks[3];
  assert.equal(keys.name, 'KEYS');
  assert.equal(keys.patch?.name, 'Grand piano, model');
  assert.equal(keys.patch?.instrument?.id, 'concert-grand');
  assert.equal(keys.patch?.ops, undefined, 'Grand piano, model must not carry legacy ops');
  assert.equal(lead.name, 'LEAD');
  assert.equal(lead.patch?.name, 'Vibraphone, model');
  assert.equal(lead.patch?.instrument?.id, 'vibraphone');
  assert.equal(lead.patch?.ops, undefined, 'Vibraphone, model must not carry legacy ops');
});

// ---------------------------------------------------------------------------
// AC2: Model Lab whole-instrument image first in DOM & visual grid order
// ---------------------------------------------------------------------------
test('AC2: Model Lab places .ml-picture first in DOM and visual layout across edit, play, and spl modes', async () => {
  const css = readText('ui/kit/model-lab.css');
  assert.match(
    css,
    /\.model-lab\[data-view=edit\]\s*\.ml-picture\s*\{\s*grid-area:\s*1\s*\/\s*1\s*\/\s*-1\s*\/\s*2\b/,
    'model-lab.css must place .ml-picture in column 1 (grid-area: 1 / 1 / -1 / 2) in edit mode'
  );
  assert.match(
    css,
    /\.model-lab\s+\.ml-lesson\s*\{[^}]*grid-area:\s*1\s*\/\s*2\s*\/\s*-1\s*\/\s*3\b/s,
    'model-lab.css must place .ml-lesson in column 2 after .ml-picture'
  );

  /** @param {unknown} s */
  const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  /**
   * @typedef {string | number | ElementStub} Child
   * @typedef {{tag: string, attrs: Record<string, string | number | boolean | ((key: string) => void)>, children: Child[], _parent?: ElementStub,
   *   textContent?: string, dataset: Record<string, string>, classList: {toggle(): void},
   *   firstElementChild: ElementStub | null, parentElement: ElementStub | null,
   *   append(...kids: Child[]): void, replaceChildren(...kids: (Child | Child[] | null | false | undefined)[]): void,
   *   toString(): string, querySelector(): void, focus(): void, setAttribute(k: string, v: unknown): void,
   *   addEventListener(k: string, f: EventListener): void,
   *   getBoundingClientRect(): {top: number, width: number, height: number}}} ElementStub
   * @param {string} tag
   * @param {Record<string, string | number | boolean | ((key: string) => void)>} [attrs]
   * @param {...(Child | Child[] | null | false | undefined)} children
   * @returns {ElementStub}
   */
  function node(tag, attrs = {}, ...children) {
    /** @type {Record<string, EventListener>} */
    const events = {};
    return {
      tag, attrs, children: children.flat().filter(c => c !== null && c !== undefined && c !== false),
      dataset: {}, classList: { toggle() {} },
      get firstElementChild() { return this.children.find(c => typeof c === 'object' && 'tag' in c) || null; },
      get parentElement() { return this._parent || null; },
      append(...kids) { for (const k of kids) if (k && typeof k === 'object') k._parent = this; this.children.push(...kids); },
      replaceChildren(...kids) {
        const flat = kids.flat().filter(c => c !== null && c !== undefined && c !== false);
        for (const k of flat) if (k && typeof k === 'object') k._parent = this;
        this.children = flat;
      },
      querySelector() {}, focus() {},
      setAttribute(k, v) { this.attrs[k] = String(v); },
      addEventListener(k, f) { events[k] = f; },
      getBoundingClientRect() { return { top: 0, width: 420, height: 182 }; },
      toString() {
        const a = Object.entries(this.attrs).map(([k, v]) => ` ${k}="${escape(v)}"`).join('');
        const body = this.children.map(c => (typeof c === 'string' ? escape(c) : String(c))).join('');
        return `<${tag}${a}>${body}${escape(this.textContent || '')}</${tag}>`;
      },
    };
  }

  /** @type {{document: Document | {createElementNS(ns: string, tag: string): ElementStub}}} */
  const host = global;
  const prevDoc = host.document;
  const prevHold = W.S88Hold;
  const prevPlain = W.S88Plain;
  const prevML = W.S88MusicLabels;
  const prevCtrl = W.S88Controls;
  try {
    host.document = { createElementNS: (_, tag) => node(tag) };
    if (!W.S88InstrumentSpecs) await import('../ui/kit/instrument-specs.js');
    if (!W.S88ModelLab) await import('../ui/kit/model-lab.js');
    W.S88Hold = { start() { return {}; } };
    W.S88Plain = {
      h: node,
      /** @param {string} label @param {[string, string][]} items @param {string} _value @param {(key: string) => void} choose */
      choice: (label, items, _value, choose) => node('nav', { label, choose }, items.map(([key]) => node('button', { key }))),
      icon() {},
    };
    W.S88MusicLabels = { noteName: String };
    W.S88Controls = { HUES: {}, ICONS: {},
      /** @param {{value: number}} o */
      control(o) {
        let v = o.value;
        return Object.assign(node('slider', { class: 'rg' }), {
          /** @param {number} n */
          sees(n) { v = n; }, stands: () => v,
        });
      },
    };

    const specs = Object.values(W.S88InstrumentSpecs);
    assert.equal(specs.length, 170);
    /** @param {ElementStub} el @param {string} cls @returns {ElementStub[]} */
    const findClass = (el, cls) => (el?.attrs?.class === cls ? [el] : [])
      .concat(...(el?.children || []).map(ch => (typeof ch === 'object' ? findClass(ch, cls) : [])));
    const hammer = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(ROOT, 'ui/art/instruments/hammer.svg')).toString('base64');

    for (const spec of specs) {
      for (const mode of ['edit', 'play', 'spl']) {
        const values = W.S88InstrumentKit.createInstrument(spec).controls;
        const rootEl = W.S88ModelLab.face({
          spec, state: { section: 0, mode }, values, path: 'tracks.0.patch.instrument.controls',
          art: { hammer }, t: /** @param {string} k @param {{value: number}} [a] */ (k, a) => (a ? `${a.value}%` : k),
          /** @param {string} k @param {number} v */
          change(k, v) { values[k] = v; },
        });
        const [mlView] = findClass(rootEl, 'ml-view');
        const [picture] = findClass(rootEl, 'ml-picture');
        assert.ok(mlView && picture, `${spec.id} ${mode}: missing .ml-view or .ml-picture`);
        assert.equal(mlView.firstElementChild, picture, `${spec.id} ${mode}: view.firstElementChild must be .ml-picture`);
      }
    }
  } finally {
    host.document = prevDoc;
    W.S88Hold = prevHold;
    W.S88Plain = prevPlain;
    W.S88MusicLabels = prevML;
    W.S88Controls = prevCtrl;
  }
});

// ---------------------------------------------------------------------------
// AC3: Song metadata locked to English & credit normalization
// ---------------------------------------------------------------------------
test('AC3: all song/score metadata is English-only and Shogo Mori credit is normalized', () => {
  const NON_LATIN_RE = /[\u0400-\u04FF\u0500-\u052F\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u0900-\u097F\u0E00-\u0E7F\u1100-\u11FF\u3000-\u303F\u3040-\u309F\u30A0-\u30FF\u3130-\u318F\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/;
  /** @param {unknown} val @param {string} where */
  const assertEnglish = (val, where) => {
    if (typeof val !== 'string' || !val) return;
    const hit = val.match(NON_LATIN_RE);
    assert.ok(!hit, `${where}: non-Latin character ${JSON.stringify(hit?.[0])} in ${JSON.stringify(val)}`);
  };

  const songIndex = readJson('ui/songs/index.json');
  for (const e of songIndex) {
    for (const k of ['file', 'name', 'kind', 'about', 'needs']) assertEnglish(e[k], `ui/songs/index.json (${e.file}).${k}`);
  }
  for (const rel of walkFiles('ui/songs', f => f.endsWith('.json') && !f.endsWith('/index.json'))) {
    const s = readJson(rel);
    assertEnglish(s.name, `${rel}.name`);
    assertEnglish(s.note, `${rel}.note`);
    for (const [ti, tr] of (s.tracks || []).entries()) {
      assertEnglish(tr.name, `${rel}.tracks[${ti}].name`);
      assertEnglish(tr.sound, `${rel}.tracks[${ti}].sound`);
      assertEnglish(tr.patch?.name, `${rel}.tracks[${ti}].patch.name`);
    }
  }
  for (const rel of walkFiles('ui/spl/songs', f => f.endsWith('.spl'))) {
    for (const [i, line] of readText(rel).split('\n').entries()) {
      if (line.trimStart().startsWith('#') || /\b(?:name|note)\s*[:=]/.test(line)) assertEnglish(line, `${rel}:${i + 1}`);
    }
  }

  const scoreIndex = readJson('ui/spl/scores/index.json');
  for (const e of scoreIndex) {
    for (const k of ['title', 'composer', 'credit', 'set', 'family', 'note', 'about']) assertEnglish(e[k], `ui/spl/scores/index.json (${e.id}).${k}`);
  }
  for (const rel of walkFiles('ui/spl/scores', f => f.endsWith('.spl'))) {
    for (const [i, line] of readText(rel).split('\n').entries()) {
      if (line.trimStart().startsWith('#') || /^\s*(?:let\s+data\s*=|song\.name\b)/.test(line)) assertEnglish(line, `${rel}:${i + 1}`);
    }
  }

  const repText = readText('tools/repertoire.json');
  const creditsText = readText('docs/SCORE-CREDITS.md');
  assertEnglish(repText, 'tools/repertoire.json');
  assertEnglish(creditsText, 'docs/SCORE-CREDITS.md');

  const oldCredit = '\u68ee \u7ae0\u543e';
  for (const rel of ['docs/SCORE-CREDITS.md', 'ui/spl/scores/brahms-wiegenlied.spl', 'ui/spl/scores/index.json', 'tools/repertoire.json']) {
    const txt = readText(rel);
    assert.ok(txt.includes('Shogo Mori'), `${rel} must contain "Shogo Mori"`);
    assert.equal(txt.includes(oldCredit), false, `${rel} must not contain old non-English credit`);
  }
});

// ---------------------------------------------------------------------------
// AC4: Score tempo lanes smoothed while preserving intentional abrupt HOLDs
// ---------------------------------------------------------------------------
test('AC4: a repeated run must fit the cumulative clock on both passes', async () => {
  const { smoothTempoPoints, clockError } = await import('../tools/scores/smooth-tempo.mjs');
  const song = { bpm: 120, sections: [{ bars: 4 }] };
  /** @param {number} span */
  const lane = span => [0, 2].flatMap(bar => [120, 123, 126].map((bpm, i) =>
    ({ bar: bar + span * i, bpm, to: 'HOLD' })));
  /** @param {ReturnType<typeof lane>} points */
  const fit = points => smoothTempoPoints(points, clockError(M, song, points));
  const short = fit(lane(0.125));
  assert.equal(short.length, 4);
  if (!short[0] || !short[2]) throw Error('Missing repeated tempo points');
  assert.notEqual(short[0].to, 'HOLD');
  assert.equal(short[0].to, short[2].to);
  const long = lane(0.75);
  assert.deepEqual(fit(long), long);
});

test('AC4: all 120 ui/spl/scores/*.spl tempo arrays are smooth, preserve abrupt HOLDs, and validate', async () => {
  // Original approach, low point and release from the review, plus the repeat at 19.
  /** @type {Record<string, [number, number, number][]>} */
  const pauses = {
    'bach-wtc2-fugue-15': [[22.5, 22.875, 23.063]],
    'bach-wtc2-prelude-12': [[13.5, 13.75, 14], [27.5, 27.75, 28]],
    'bach-wtc2-prelude-20': [[15.75, 15.875, 16], [31.75, 31.875, 32]],
    'beach-years-at-the-spring': [[6.75, 7, 7.25], [18.75, 19, 19.25]],
    'chopin-nocturne-c-sharp-minor': [[57, 57.501, 57.751]],
    'chopin-prelude-4': [[16.125, 16.25, 16.375], [22, 22.125, 22.25]],
    'schumann-traumerei': [[24.875, 25, 25.063]],
  };
  let checked = 0;
  const tempoScores = walkFiles('ui/spl/scores', f => f.endsWith('.spl')).filter(rel => /\btempo:\s*\[/m.test(readText(rel)));
  assert.equal(tempoScores.length, 120, 'expected 120 scores with tempo arrays');

  let smoothCurveCount = 0;
  for (const rel of tempoScores) {
    const src = readText(rel);
    await C.exec('song.init', {}, { confirmed: true });
    m.H.frames(1);
    Doc.begin();
    let res;
    try { res = await W.S88Spl.run(src, W.S88App.splHost); } finally { Doc.end(); }
    assert.ok(res.ok, `${rel} line ${res.line}: ${res.error}`);
    assert.deepEqual(W.S88Schema.validate(M.song), [], `${rel}: schema validation failed`);

    /** @type {{bar: number, bpm: number, to: string}[]} */
    const pts = M.song.tempo || [];
    assert.ok(pts.length >= 1, `${rel}: empty tempo array`);
    if (pts.some(p => p.to === 'LINE' || p.to === 'EARLY' || p.to === 'LATE')) smoothCurveCount++;
    // The last point is always HOLD. Check the steps into and out of a real pause.
    if (rel.endsWith('/chopin-nocturne-op55-1.spl')) {
      assert.deepEqual([72, 72.125, 72.1875, 72.25].map(bar => M.tempoAt(M.song, bar * 16)),
        [60, 20, 20, 76]);
    }

    for (const [start, low, end] of pauses[path.basename(rel, '.spl')] || []) {
      const i = pts.findIndex(p => p.bar === start);
      assert.deepEqual(pts.slice(i, i + 3).map(p => p.bar), [start, low, end], rel);
      assert.deepEqual(pts.slice(i, i + 2).map(p => p.to), ['HOLD', 'HOLD'], rel);
      checked++;
    }
  }
  assert.equal(checked, 11);
  assert.ok(smoothCurveCount > 0, 'timing-safe runs should still become curves');
});

// ---------------------------------------------------------------------------
// AC6: Song & score orchestration fixes verified
// ---------------------------------------------------------------------------
/**
 * @typedef {{name: string, notes: {w?: string, n: number, s: number}[]}} Pattern
 * @typedef {{name: string, patch?: {name: string}, patterns: Pattern[], wordsFrom?: number}} Track
 * @param {string} file
 * @returns {{tracks: Track[]}}
 */
const readSong = file => readJson('ui/songs/' + file + '.json');

/** @param {{kind: string}} seat */
const seatKind = seat => seat.kind;

test('AC6: orchestration fixes (band-jazz, choir/hymn, bach-contrapunctus-1 String Quartet)', async () => {
  const jazz = readSong('band-jazz');
  const jazzMap = new Map(jazz.tracks.map(t => [t.name, t.patch?.name]));
  assert.equal(jazzMap.get('TENOR SAX'), 'Tenor sax, model');
  assert.equal(jazzMap.get('TRUMPET'), 'Trumpet, model');
  assert.equal(jazzMap.get('CONCERT GRAN'), 'Grand piano, model');
  assert.equal(jazzMap.get('UPRIGHT'), 'Upright bass, model');
  /** @type {string[]} */
  const jazzSeats = T.stands.seats(jazz).map(seatKind);
  assert.ok(
    jazzSeats.includes('tenor-sax') && jazzSeats.includes('trumpet') && jazzSeats.includes('piano') && jazzSeats.includes('upright-bass'),
    `band-jazz seats should include tenor-sax, trumpet, piano, upright-bass, got ${jazzSeats}`
  );
  assert.equal(
    jazzSeats.filter(k => k === 'speaker').length,
    1,
    `only DRUMS track (mode 3) should seat at speaker in band-jazz, got ${jazzSeats}`
  );

  /** @type {{file: string, about: string}[]} */
  const entries = readJson('ui/songs/index.json');
  const songIndex = new Map(entries.map(e => [e.file, e]));
  for (const name of ['choir', 'hymn']) {
    const s = readSong(name);
    const byName = new Map(s.tracks.map(t => [t.name, t.patch?.name]));
    assert.equal(byName.get('TENOR'), 'Tenor, sung', `${name} TENOR`);
    assert.equal(byName.get('BASS'), 'Bass, sung', `${name} BASS`);
    assert.equal(byName.get('ORGAN'), 'Pipe organ, model', `${name} ORGAN`);
    for (const part of ['TENOR', 'BASS']) {
      const lead = s.tracks.find(t => t.name === part)?.wordsFrom;
      if (lead == null) throw Error(part + ' missing wordsFrom');
      assert.equal(s.tracks[lead]?.name, 'SOPRANO');
      assert.ok(s.tracks[lead]?.patterns.some(p => p.notes.some(n => n.w)));
    }
    const entry = songIndex.get(`${name}.json`);
    if (!entry) throw Error(name + ' missing from song index');
    assert.doesNotMatch(entry.about, /\b(viola|cello)\b/i, `${name} ABOUT must be updated`);
  }

  await C.exec('song.init', {}, { confirmed: true });
  m.H.frames(1);
  Doc.begin();
  let res;
  try { res = await W.S88Spl.run(readText('ui/spl/scores/bach-contrapunctus-1.spl'), W.S88App.splHost); } finally { Doc.end(); }
  assert.ok(res.ok, res.error);
  const seats = T.stands.seats(M.song).map(seatKind);
  assert.deepEqual(seats, ['violin', 'violin', 'viola', 'cello'], 'Contrapunctus I must seat as a 4-voice String Quartet (0 pianos)');
});

test('the two harps and River Road’s bridge keep their original parts', () => {
  for (const id of ['first-light', 'low-water']) {
    const harp = readSong(id).tracks.find(t => t.name === 'HARP');
    assert.equal(harp?.patch?.name, 'Harp, model', id);
  }
  const backing = readSong('band-river-road').tracks.find(t => t.name === 'HER VOICES');
  const bridge = backing?.patterns.filter(p => p.name === 'BRIDGE 1');
  assert.deepEqual(bridge?.map(p => p.notes.filter(n => n.n === 68).map(n => n.s)),
    [[0, 12, 16], [0, 4, 12, 16]]);
});

test('R5: restricted third-party names only in the cited piano research', () => {
  const t1 = String.fromCharCode(65, 114, 116, 117, 114, 105, 97);
  const t2 = String.fromCharCode(77, 111, 100, 97, 114, 116, 116);
  const re = new RegExp(`\\b(${t1}|${t2})\\b`, 'i');
  const SKIP_EXT = new Set(['.wasm', '.png', '.webp', '.jpg', '.jpeg', '.bin', '.ogg', '.wav', '.mp3', '.woff', '.woff2', '.ico']);

  const hits = [];
  for (const dir of ['ui', 'src', 'tools', 'docs', 'tests', 'kits']) {
    if (!fs.existsSync(path.join(ROOT, dir))) continue;
    for (const rel of walkFiles(dir, f => !SKIP_EXT.has(path.extname(f).toLowerCase()))) {
      const txt = rel === 'docs/PIANO.md'
        ? readText(rel)
          .replace(/^### 1\.8 What .*?about Pianoteq[\s\S]*?(?=^## 2\.)/m, '')
          .replace(/^- .*?pianoteq_features.*\n  .*topic 12663.*$/m, '')
        : readText(rel);
      const hit = txt.match(re);
      if (hit) hits.push(`${rel} (${hit[0]})`);
    }
  }
  assert.deepEqual(hits, [], `restricted vendor terms found: ${hits.join(', ')}`);
});
