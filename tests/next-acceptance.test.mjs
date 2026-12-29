// Factory library, Model Lab, and the arrangements shipped with the workstation.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { room } from './room/machine.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');
const m = await room();
const { C, Doc, M, T, w: W } = m;

const readJson = rel => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const readText = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function walkFiles(dirRel, filterFn = () => true) {
  const out = [];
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
test('AC1: zero active references to retired "models" shelf/kind across catalog, UI, and Synth Book', () => {
  const presetsIndex = readJson('ui/spl/presets/index.json');
  assert.equal(Object.hasOwn(presetsIndex, 'models'), false, 'ui/spl/presets/index.json must not list models');

  const treeSpl = readText('ui/spl/presets/tree.spl');
  assert.doesNotMatch(treeSpl, /kinds:\s*\[[^\]]*"models"/, 'tree.spl must not reference "models" kind');

  const library = readJson('ui/presets/library.json');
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

  const soundKinds = require('../ui/sound-kinds.js');
  assert.equal(soundKinds.LISTS.models, undefined, 'S88SoundKinds.LISTS.models must be absent');
  assert.equal(soundKinds.KINDS[0].id, 'MODEL', 'MODEL must be the primary instrument kind');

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

  const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  function node(tag, attrs = {}, ...children) {
    const events = {};
    return {
      tag, attrs, children: children.flat().filter(c => c !== null && c !== undefined && c !== false),
      dataset: {}, classList: { toggle() {} },
      get firstElementChild() { return this.children.find(c => c && typeof c === 'object' && 'tag' in c) || null; },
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

  const prevDoc = global.document;
  const prevHold = W.S88Hold;
  const prevPlain = W.S88Plain;
  const prevML = W.S88MusicLabels;
  const prevCtrl = W.S88Controls;
  try {
    global.document = { createElementNS: (_, tag) => node(tag) };
    if (!W.S88InstrumentSpecs) await import('../ui/kit/instrument-specs.js');
    if (!W.S88ModelLab) await import('../ui/kit/model-lab.js');
    W.S88Hold = { start() { return {}; } };
    W.S88Plain = {
      h: node,
      choice: (label, items, value, choose) => node('nav', { label, choose }, items.map(([key]) => node('button', { key }))),
      icon() {},
    };
    W.S88MusicLabels = { noteName: String };
    W.S88Controls = { HUES: {}, ICONS: {}, control(o) {
      let v = o.value;
      return Object.assign(node('slider', { class: 'rg' }), { sees(n) { v = n; }, stands: () => v });
    } };

    const specs = Object.values(W.S88InstrumentSpecs);
    assert.equal(specs.length, 77);
    const findClass = (el, cls) => (el?.attrs?.class === cls ? [el] : [])
      .concat(...(el?.children || []).map(ch => (typeof ch === 'object' ? findClass(ch, cls) : [])));
    const hammer = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(ROOT, 'ui/art/instruments/hammer.svg'), 'base64');

    for (const spec of specs) {
      for (const mode of ['edit', 'play', 'spl']) {
        const values = W.S88InstrumentKit.createInstrument(spec).controls;
        const rootEl = W.S88ModelLab.face({
          spec, state: { section: 0, mode }, values, path: 'tracks.0.patch.instrument.controls',
          art: { hammer }, t: (k, a) => (a ? `${a.value}%` : k), change(k, v) { values[k] = v; },
        });
        const [mlView] = findClass(rootEl, 'ml-view');
        const [picture] = findClass(rootEl, 'ml-picture');
        assert.ok(mlView && picture, `${spec.id} ${mode}: missing .ml-view or .ml-picture`);
        assert.equal(mlView.firstElementChild, picture, `${spec.id} ${mode}: view.firstElementChild must be .ml-picture`);
      }
    }
  } finally {
    global.document = prevDoc;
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
test('AC4: all 120 ui/spl/scores/*.spl tempo arrays are smooth, preserve abrupt HOLDs, and validate', async () => {
  const stepDir = (a, b) => {
    if (a.to !== 'HOLD') return 0;
    const dt = b.bar - a.bar;
    if (dt < 0.05 || dt > 1.5 || b.bpm === a.bpm) return 0;
    if (Math.abs(b.bpm - a.bpm) / Math.max(1e-9, a.bpm) > 0.25) return 0;
    return b.bpm > a.bpm ? 1 : -1;
  };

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

    const pts = M.song.tempo || [];
    assert.ok(pts.length >= 1, `${rel}: empty tempo array`);
    if (pts.some(p => p.to === 'LINE' || p.to === 'EARLY' || p.to === 'LATE')) smoothCurveCount++;
    // The last point is always HOLD. Check the steps into and out of a real pause.
    if (rel.endsWith('/chopin-nocturne-op55-1.spl')) {
      assert.deepEqual([72, 72.125, 72.1875, 72.25].map(bar => M.tempoAt(M.song, bar * 16)),
        [60, 20, 20, 76]);
    }

    // Detect dense monotonic >=3-point HOLD staircase runs
    for (let i = 0; i + 2 < pts.length; i++) {
      const d1 = stepDir(pts[i], pts[i + 1]);
      if (!d1) continue;
      let j = i + 1;
      while (j + 1 < pts.length && stepDir(pts[j], pts[j + 1]) === d1) j++;
      if (j - i + 1 >= 3) {
        const dt0 = pts[i + 1].bar - pts[i].bar, dt1 = pts[i + 2].bar - pts[i + 1].bar;
        const dtLast = pts[j].bar - pts[j - 1].bar, dtPrev = pts[j - 1].bar - pts[j - 2].bar;
        const startEdge = dt0 >= 0.75 && dt0 > 2.5 * dt1 ? i + 1 : i;
        const endEdge = dtLast >= 0.75 && dtLast > 2.5 * dtPrev ? j - 1 : j;
        assert.ok(
          endEdge - startEdge + 1 < 3,
          `${rel}: unsmoothed >=3-pt HOLD staircase run at bars ${pts[startEdge].bar}..${pts[endEdge].bar}`
        );
      }
    }
  }
  assert.ok(smoothCurveCount >= 70, `expected smoothed LINE/EARLY/LATE curves across scores, found ${smoothCurveCount}`);
});

// ---------------------------------------------------------------------------
// AC6: Song & score orchestration fixes verified
// ---------------------------------------------------------------------------
test('AC6: orchestration fixes (band-jazz, choir/hymn, bach-contrapunctus-1 String Quartet)', async () => {
  const jazz = readJson('ui/songs/band-jazz.json');
  const jazzMap = new Map(jazz.tracks.map(t => [t.name, t.patch?.name]));
  assert.equal(jazzMap.get('TENOR SAX'), 'Tenor sax, model');
  assert.equal(jazzMap.get('TRUMPET'), 'Trumpet, model');
  assert.equal(jazzMap.get('CONCERT GRAN'), 'Grand piano, model');
  assert.equal(jazzMap.get('UPRIGHT'), 'Upright bass, model');
  const jazzSeats = T.stands.seats(jazz).map(s => s.kind);
  assert.ok(
    jazzSeats.includes('tenor-sax') && jazzSeats.includes('trumpet') && jazzSeats.includes('piano') && jazzSeats.includes('upright-bass'),
    `band-jazz seats should include tenor-sax, trumpet, piano, upright-bass, got ${jazzSeats}`
  );
  assert.equal(
    jazzSeats.filter(k => k === 'speaker').length,
    1,
    `only DRUMS track (mode 3) should seat at speaker in band-jazz, got ${jazzSeats}`
  );

  const songIndex = new Map(readJson('ui/songs/index.json').map(e => [e.file, e]));
  for (const name of ['choir', 'hymn']) {
    const s = readJson(`ui/songs/${name}.json`);
    const byName = new Map(s.tracks.map(t => [t.name, t.patch?.name]));
    assert.equal(byName.get('TENOR'), 'Tenor, sung', `${name} TENOR`);
    assert.equal(byName.get('BASS'), 'Bass, sung', `${name} BASS`);
    assert.equal(byName.get('ORGAN'), 'Pipe organ, model', `${name} ORGAN`);
    for (const part of ['TENOR', 'BASS']) {
      const lead = s.tracks.find(t => t.name === part).wordsFrom;
      assert.equal(s.tracks[lead]?.name, 'SOPRANO');
      assert.ok(s.tracks[lead].patterns.some(p => p.notes.some(n => n.w)));
    }
    assert.doesNotMatch(songIndex.get(`${name}.json`).about, /\b(viola|cello)\b/i, `${name} ABOUT must be updated`);
  }

  await C.exec('song.init', {}, { confirmed: true });
  m.H.frames(1);
  Doc.begin();
  let res;
  try { res = await W.S88Spl.run(readText('ui/spl/scores/bach-contrapunctus-1.spl'), W.S88App.splHost); } finally { Doc.end(); }
  assert.ok(res.ok, res.error);
  const seats = T.stands.seats(M.song).map(s => s.kind);
  assert.deepEqual(seats, ['violin', 'violin', 'viola', 'cello'], 'Contrapunctus I must seat as a 4-voice String Quartet (0 pianos)');
});

test('the two harps and River Road’s bridge keep their original parts', () => {
  for (const id of ['first-light', 'low-water']) {
    const harp = readJson(`ui/songs/${id}.json`).tracks.find(t => t.name === 'HARP');
    assert.equal(harp.patch.name, 'Harp, model', id);
  }
  const backing = readJson('ui/songs/band-river-road.json').tracks.find(t => t.name === 'HER VOICES');
  const bridge = backing.patterns.filter(p => p.name === 'BRIDGE 1');
  assert.deepEqual(bridge.map(p => p.notes.filter(n => n.n === 68).map(n => n.s)),
    [[0, 12, 16], [0, 4, 12, 16]]);
});

// ---------------------------------------------------------------------------
// R5 Compliance: Zero occurrences of restricted vendor names across repo
// ---------------------------------------------------------------------------
test('R5: zero occurrences of restricted third-party names across ui, src, tools, docs, tests, kits', () => {
  const t1 = String.fromCharCode(65, 114, 116, 117, 114, 105, 97);
  const t2 = String.fromCharCode(77, 111, 100, 97, 114, 116, 116);
  const re = new RegExp(`\\b(${t1}|${t2})\\b`, 'i');
  const SKIP_EXT = new Set(['.wasm', '.png', '.webp', '.jpg', '.jpeg', '.bin', '.ogg', '.wav', '.mp3', '.woff', '.woff2', '.ico']);

  const hits = [];
  for (const dir of ['ui', 'src', 'tools', 'docs', 'tests', 'kits']) {
    if (!fs.existsSync(path.join(ROOT, dir))) continue;
    for (const rel of walkFiles(dir, f => !SKIP_EXT.has(path.extname(f).toLowerCase()))) {
      const txt = readText(rel);
      const hit = txt.match(re);
      if (hit) hits.push(`${rel} (${hit[0]})`);
    }
  }
  assert.deepEqual(hits, [], `restricted vendor terms found: ${hits.join(', ')}`);
});
