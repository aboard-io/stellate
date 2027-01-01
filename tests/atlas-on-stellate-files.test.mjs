// Stellate-specific file sweeps: every tracked JSON (data-view), Markdown/CSV/TSV (doc-view),
// form layout on real Stellate JSON, formatter across all tracked Stellate source files,
// media pictures on real Stellate audio/MIDI/fonts, and Stellate kind readers on real SPL files. MIT
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import { buildIndex } from '../tools/atlas/index.mjs';
import { format, dataOf, rest } from '../tools/atlas/format.mjs';
import { parts } from '../tools/atlas/parse.mjs';
import { createKinds } from '../tools/atlas/kinds.mjs';
import { picture } from '../tools/atlas/media.mjs';
import { yardstick } from './atlas/yardstick.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ys = yardstick();

const dataView = require('../ui/lib/atlas/data-view.js');
const { toHtml, headingAt } = require('../ui/lib/atlas/doc-view.js');
const { cells } = require('../ui/lib/atlas/strip.js');
const A = require('../ui/lib/atlas/math.js');
const Space = require('../ui/lib/atlas/space.js');
const Scene = require('../ui/lib/atlas/scene.js');
const Sheet = require('../ui/lib/atlas/sheet.js');

const tracked = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], {
  cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26,
}).split('\0').filter(f => f && fs.existsSync(path.join(ROOT, f)));

// 1. JSON shape detection across every Stellate JSON file
{
  const jsonFiles = tracked.filter(f => f.endsWith('.json'));
  const counts = { table: 0, tree: 0, value: 0 };
  for (const file of jsonFiles) {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    let value;
    try { value = JSON.parse(text); } catch {
      if (/(^|\/)tsconfig[^/]*$/.test(file)) value = JSON.parse(text.replace(/^\s*\/\/.*$/gm, ''));
      else {
        assert.ok(file === 'tests/fuzz/regressions/json/nan-inf-overflow.json' || file === 'tests/fixtures/atlas/data/broken.json', file);
        value = text;
      }
    }
    const result = dataView.shape(value);
    counts[result.kind]++;
    if (result.kind !== 'table') continue;
    const rows = Object.values(result.path.reduce((v, k) => v[k], value));
    assert.equal(rows.length, result.count, file);
    assert.deepEqual(new Set(result.columns.map(c => c.key)), new Set(rows.flatMap(Object.keys)), file);
  }
  console.log(`stellate json: ${jsonFiles.length} files`, counts);
}

// 2. Markdown & CSV/TSV sweep across every Stellate doc and table
{
  const box = vm.createContext({ TextEncoder, TextDecoder, URL, Intl, console, atob, btoa });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui/vendor/tlo/doc.js'), 'utf8') + ';globalThis.TLODoc = TLODoc', box);
  const reader = box.TLODoc;
  const ways = { link: (/** @type {string} */ h) => ({ href: '#in/' + h, id: 'f:' + h }), picture: (/** @type {string} */ s) => 'pic/' + s };
  const mdFiles = tracked.filter(f => f.endsWith('.md'));
  let all = 0, lost = 0, heads = 0, off = 0;
  for (const f of mdFiles) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const out = toHtml(reader, text, ways);
    assert.ok(!/[\uE000\uE001]/.test(out), f + ' leftover placeholder');
    const plain = out.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    const words = (/** @type {string} */ s) => new Set(s.match(/[A-Za-z]{4,}/g) || []);
    const has = words(plain), want = words(text.replace(/\]\([^)]*\)/g, '] ').replace(/^```.*$/gm, ''));
    for (const w of want) { ++all; if (!has.has(w)) ++lost; }
    const n = headingAt(text.split('\n'), 1e9) + 1, m = (out.match(/<h[1-6][ >]/g) || []).length;
    heads += n; off += Math.abs(n - m);
  }
  assert.ok(lost / all < 0.002, `${lost} of ${all} words lost`);
  assert.ok(off / heads < 0.01, `${off} of ${heads} headings mismatched`);
  const tables = tracked.filter(f => f.endsWith('.tsv') || f.endsWith('.csv'));
  for (const f of tables) {
    // a table may begin with lines that say what it is
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^(?:# .*\n)+/, '');
    const rows = cells(text, f.endsWith('.tsv') ? '\t' : ',');
    assert.ok(rows.length > 1 && rows.every(r => r.length === rows[0]?.length), f + ' has uneven rows');
  }
  console.log(`stellate docs: ${mdFiles.length} md, ${tables.length} csv/tsv`);
}

// 3. Form layout on real Stellate JSON files (ui/docs/index.json, products/products.json, package.json)
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-stellate-form-'));
  let read = 0;
  const bad = new Map();
  const no = (/** @type {string} */ rule, /** @type {string} */ eg) => { const q = bad.get(rule); if (q) ++q.n; else bad.set(rule, { n: 1, eg }); };
  try {
    for (const f of ['ui/docs/index.json', 'products/products.json', 'package.json']) {
      fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
      fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
    }
    const x = buildIndex(dir);
    const source = { root: 'system', chunk: async (/** @type {string} */ id) => x.chunk(id), content: (/** @type {string} */ id, from = 0) => x.readContent(id, from) };
    const places = ['f:package.json', 'j:package.json#/scripts', 'j:ui/docs/index.json#/[0]', 'j:ui/docs/index.json#/[0]/0', 'j:ui/docs/index.json#/[0]/0/heads', 'f:products/products.json', 'j:products/products.json#/products', 'j:products/products.json#/products/studio'];
    /** @type {Array<[{ w: number, h: number }, number]>} */
    const views = [[{ w: 1300, h: 800 }, 1], [{ w: 390, h: 700 }, 1]];
    for (const [win, unit] of views) {
      const space = Space.create(source, { most: 300 }), scene = Scene.create({ space, measure: t => t.length * 0.56, unit });
      const build = async (/** @type {Parameters<typeof scene.build>[0]} */ v) => { let o; for (let i = 0; i < 14; ++i) { o = scene.build(v, win, 16, { still: true }); await new Promise(r => setTimeout(r, 1)); } return o; };
      for (const id of places) {
        let box = { x: 0, y: 0, w: 1, h: 0 };
        const way = x.path(id);
        assert.ok(way);
        const chain = [...way.slice(1), id];
        way.forEach((c, i) => { const q = x.chunk(c); assert.ok(q); const k = q.ids.indexOf(chain[i] ?? ''); if (!i) box = { x: 0, y: 0, w: 1, h: 1 / q.aspect }; if (k > 0) { const r = q.rects.slice(4 * k, 4 * k + 4); box = { x: box.x + (r[0] ?? 0) * box.w, y: box.y + (r[1] ?? 0) * box.h, w: (r[2] ?? 0) * box.w, h: (r[3] ?? 0) * box.h }; } });
        for (const share of [0.6, 1.6]) {
          const built = await build(A.hold(box, win, { share }));
          assert.ok(built);
          const list = built.list;
          for (const s of scene.shown) {
            if (!s.id.startsWith('j:')) continue;
            const lines = list.filter(o => o.op === 'text' && o.id === s.id && o.role === 'line');
            read += lines.length;
            if (lines.some(o => o.op === 'text' && o.size < 10.9 * unit)) no('too small', id + ' ' + s.id);
          }
        }
      }
      space.close();
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert.equal(bad.size, 0, [...bad.keys()].join(', '));
  assert(read > 500, 'read real Stellate JSON lines: ' + read);
  console.log(`stellate form: ${read} text lines checked`);
}

// 4. Formatter across ALL tracked Stellate JS/TS/CSS/JSON files
try {
  const CHECK_EXTS = new Set(['js', 'mjs', 'ts', 'css', 'json']);
  const KNOWN_INVALID = new Set(['tests/fuzz/regressions/json/nan-inf-overflow.json', 'tests/fixtures/atlas/data/broken.json', 'wasm/memory.js']); // (the last has Emscripten's #if in it)
  const timings = [];
  let checked = 0, first = true;
  for (const rel of tracked) {
    const m = /\.([^./]+)$/.exec(rel);
    const ext = m?.[1]?.toLowerCase() ?? '';
    if (!CHECK_EXTS.has(ext) || rel.startsWith('ui/vendor/') || rel.startsWith('third_party/')) continue;
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    if (text.split('\n').some(l => l.length > 200 * 1024)) continue;
    if (KNOWN_INVALID.has(rel)) { assert.ok(!format(text, ext)?.ok, rel); continue; }
    ++checked;
    const t0 = performance.now();
    const r = format(text, ext);
    const ms = performance.now() - t0;
    if (!first) timings.push({ rel, ms, size: text.length });
    first = false;
    assert.ok(r && r.ok && r.lines.length > 0 && r.from.length === r.lines.length, rel);
    if (rel === 'ui/surface.js' || rel === 'ui/daw-notes.js') {
      assert.equal(r.regions?.length, parts(text, ext)?.length, rel);
    }
    if (ext === 'js' || ext === 'mjs' || ext === 'ts') {
      const d = dataOf(text, ext);
      if (d !== null) JSON.stringify(d);
    }
  }
  timings.sort((a, b) => b.ms - a.ms);
  const slowLim = ys.limit(300), medLim = ys.limit(30);
  const med = timings[Math.floor(timings.length / 2)];
  const top = timings[0];
  assert.ok(top && med);
  // (a bundle of ours is 850 KB: past 300 KB, a millisecond for each)
  for (const t of timings) assert.ok(t.ms < Math.max(slowLim, ys.limit(t.size / 1000)), `${t.rel} took ${t.ms.toFixed(1)} ms for ${Math.round(t.size / 1000)} KB`);
  assert.ok(med.ms < medLim, `median took ${med.ms.toFixed(2)} ms (>= ${medLim.toFixed(1)} ms)`);
  console.log(`stellate format: ${checked} files (median ${med.ms.toFixed(2)} ms, max ${top.ms.toFixed(1)} ms, yardstick ${ys.scale.toFixed(2)}x)`);
} finally {
  rest();
}

// 5. Media pictures on real Stellate wav/mid/mp3/ttf/woff2 files
{
  const mediaFiles = tracked.filter(f => /\.(wav|mid|mp3|ttf|woff2)$/.test(f));
  let made = 0;
  for (const f of mediaFiles) {
    const q = await picture(path.join(ROOT, f), f.split('.').pop() || '');
    assert.ok(q && !/NaN|Infinity|undefined/.test(q.svg.replace(/base64,[^)]*/, '')), f);
    assert.ok(q.svg.length < 3e6, f);
    ++made;
  }
  console.log(`stellate media: ${made} files pictured`);
}

// 6. All stellate/* kind readers against real Stellate files
{
  /** @type {string[]} */
  const said = [];
  const kinds = createKinds({ tell: w => said.push(w) });
  assert.deepEqual(said, []);
  const stellateKinds = kinds.list.filter(k => k.id.startsWith('stellate/'));
  assert.ok(stellateKinds.length > 0, 'stellate kinds loaded');
  /** @type {Map<string, string[]>} */
  const of = new Map(stellateKinds.map(k => [k.id, []]));
  const textOf = (/** @type {string} */ f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const f of tracked) {
    const m = /^tests\/fixtures\/kinds\/(stellate)\/([^/.]+)[/.]/.exec(f);
    if (m && of.has('stellate/' + m[2])) { of.get('stellate/' + m[2])?.push(f); continue; }
    if (m || fs.statSync(path.join(ROOT, f)).size > 2e6) continue;
    if (/\.(wasm|png|webp|mid|wav|bin|ttf|npz|woff2|als|mp3|mp4)$/.test(f)) continue;
    const first = kinds.of(f, textOf(f))[0];
    if (first && of.has(first.id)) of.get(first.id)?.push(f);
  }
  const fileLim = ys.limit(250);
  let read = 0;
  for (const k of stellateKinds) {
    const mod = await import(path.join(ROOT, 'ui/library-kinds', k.id + '.mjs'));
    const l = of.get(k.id) || [];
    assert.ok(l.length > 0, k.id + ': no Stellate files matched');
    let got = 0;
    for (const f of l) {
      const t0 = performance.now(), s = await mod.read({ text: textOf(f), name: path.basename(f), path: f });
      assert.ok(performance.now() - t0 < fileLim, k.id + ' slow on ' + f);
      if (!s) continue;
      ++got; ++read;
      assert.equal(Sheet.wrong(s), '', `${k.id} on ${f}`);
    }
    assert.ok(got >= Math.ceil(l.length / 2), `${k.id}: only ${got}/${l.length}`);
  }
  assert.equal(kinds.of('ui/spl/genres/a.spl', 'let genre = {}')[0]?.id, 'stellate/genre');
  assert.ok(!kinds.of('ui/spl/songs/a.spl', 'let genre = {}').some(k => k.id === 'stellate/genre'));
  const s = await kinds.read({ path: 'ui/spl/genres/a.spl', text: 'let genre = {name: "A TUNE", from: "NOBODY", tempo: 90}' }, () => false);
  assert.ok(s);
  assert.deepEqual([s.kind, s.facts], ['Genre', [['From', 'Nobody'], ['Tempo', '90 bpm']]]);
  console.log(`stellate kinds: ${stellateKinds.length} kinds, ${read} files read`);
}
