// EVERY BUILT-IN KIND OF FILE (docs/ZUI-KINDS.md): each reads fixture files, gives what can be set, stays in its box at every size, and is not
// put out by a broken file. node tests/atlas-kinds.test.mjs [NAMESPACE or NAMESPACE/KIND]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createKinds } from '../tools/atlas/kinds.mjs';
import { yardstick } from './atlas/yardstick.mjs';

/** @typedef {import('../ui/lib/atlas/sheet.js').Sheet} Said */
/** @type {typeof import('../ui/lib/atlas/sheet.js')} */ const Sheet = createRequire(import.meta.url)('../ui/lib/atlas/sheet.js');
const root = fileURLToPath(new URL('..', import.meta.url)), only = process.argv[2] || '', here = path.join(root, 'ui/lib/atlas/kinds');
/** @type {string[]} */ const said = [];
const kinds = createKinds({ tell: w => said.push(w) });
const BUILTIN = new Set(['build', 'data', 'text', 'web']);
const list = kinds.list.filter(k => only ? (k.id === only || k.id.startsWith(only + '/')) : BUILTIN.has(k.id.split('/')[0] ?? ''));
assert.deepEqual(said, [], 'every kinds.json can be read');
assert(list.length, 'there are kinds');

/** @param {string[]} entries */
function walkFiles(entries) {
  /** @type {string[]} */ const out = [];
  const walk = (/** @type {string} */ p) => {
    if (!fs.existsSync(p)) return;
    const st = fs.statSync(p);
    if (st.isFile()) { out.push(path.relative(root, p).split(path.sep).join('/')); return; }
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      const abs = path.join(p, e.name);
      if (e.isDirectory()) walk(abs);
      else if (e.isFile()) out.push(path.relative(root, abs).split(path.sep).join('/'));
    }
  };
  for (const d of entries) walk(path.join(root, d));
  for (const top of ['package.json', 'LICENSE']) if (fs.existsSync(path.join(root, top))) out.push(top);
  return out.sort();
}
const files = walkFiles(['tests/fixtures/kinds', 'tests/fixtures/atlas', 'ui/atlas.html', 'ui/atlas-page.css']);
/** @type {Map<string, string[]>} */ const of = new Map(list.map(k => [k.id, []]));
const textOf = (/** @type {string} */ f) => fs.readFileSync(path.join(root, f), 'utf8');
for (const f of files) {
  const m = /^tests\/fixtures\/kinds\/([^/]+)\/([^/.]+)[/.]/.exec(f);
  if (m && of.has(m[1] + '/' + m[2])) { of.get(m[1] + '/' + m[2])?.push(f); continue; }
  if (m || !fs.existsSync(path.join(root, f)) || fs.statSync(path.join(root, f)).size > 2e6) continue;
  const first = /\.(wasm|png|webp|mid|wav|bin|ttf|npz|woff2|als|mp3|mp4)$/.test(f) ? null : kinds.of(f, textOf(f))[0];
  if (first && of.has(first.id)) of.get(first.id)?.push(f);
}
const wide = (/** @type {string} */ t) => t.length * 0.52;
const ys = yardstick(), fileLimit = ys.limit(250), brokenLimit = ys.limit(1000);
let read = 0, views = 0;
/** a sheet stays in its box, and no two of its texts are on one another @param {Said} s @param {string} what */
function set(s, what) {
  for (const [w, h] of /** @type {[number, number][]} */ ([[88, 40], [240, 160], [390, 1200], [720, 480], [1500, 1000]])) {
    const l = Sheet.lay(s, w, h, wide);
    ++views;
    /** @type {typeof l.marks} */ const texts = [];
    for (const m of l.marks) {
      assert(m.x >= -0.5 && m.x + m.w <= w + 1.5 && m.y >= -0.5 && (m.op === 'text' ? m.y : m.y + m.h) <= h + 1, `${what} at ${w} x ${h}: out of its box, ${JSON.stringify(m)}`);
      if (m.op === 'text') texts.push(m);
    }
    texts.sort((a, b) => a.y - b.y);
    texts.forEach((a, i) => {
      for (let k = i + 1, b = texts[k]; b && b.y - a.y < Math.min(a.size, b.size) * 0.8; b = texts[++k]) {
        assert(b.x >= a.x + a.w - 1.5 || a.x >= b.x + b.w - 1.5, `${what} at ${w} x ${h}: "${a.text}" is on "${b.text}"`);
      }
    });
  }
}
const slow = /** @type {string[]} */ ([]);
for (const k of list) {
  const file = path.join(here, k.id + '.mjs'), src = fs.readFileSync(file, 'utf8'), mod = /** @type {{ read(file: { text: string, name: string, path: string }): Said | null | Promise<Said | null> }} */ (await import(file)), l = of.get(k.id) || [];
  assert(!/\b(eval|Function)\s*\(|node:(fs|child_process|net|http)|\bfetch\s*\(|\bdocument\b\s*\./.test(src), k.id + ' only reads what it is given');
  assert(l.length, k.id + ': there is no file to try it on. Put one at tests/fixtures/kinds/' + k.id + '.EXT');
  let got = 0;
  for (const f of l) {
    const text = textOf(f), name = path.basename(f), t0 = performance.now(), s = await mod.read({ text, name, path: f });
    if (performance.now() - t0 > fileLimit) slow.push(k.id + ' on ' + f);
    if (!s) continue;
    ++got;
    assert.equal(Sheet.wrong(s), '', `${k.id} on ${f}`);
    const all = Sheet.words(s).join('\n');
    assert(!/\[object |\bundefined\b|\bNaN\b/.test(all) || /\[object |\bundefined\b|\bNaN\b/.test(text), `${k.id} on ${f}: ${all.match(/.*(\[object |undefined|NaN).*/)?.[0]}`);
    set(Sheet.short(s), `${k.id} on ${f}`);
    ++read;
  }
  assert(got >= Math.ceil(l.length / 2), `${k.id}: it tells only ${got} of the ${l.length} files it says it is for`);
  // (cut off anywhere, with letters changed, empty: it says nothing, or something that can be set. It never throws and never hangs)
  const [first = ''] = l, text = textOf(first);
  let seed = 7;
  const rnd = (/** @type {number} */ n) => (seed = (seed * 48271) % 2147483647) % n;
  const broken = ['', ' ', '\n\n', '{', '[]', 'null', '\u0000\u0001', text.slice(1), '{'.repeat(3000), '['.repeat(3000)];
  for (let i = 0; i < 40; ++i) broken.push(text.slice(0, rnd(text.length + 1)), (at => text.slice(0, at) + '{}[]"\'<>:,=\n0'[rnd(13)] + text.slice(at + 1 + rnd(5)))(rnd(text.length + 1)));
  for (const t of broken) {
    const t0 = performance.now();
    /** @type {Said | null} */ let s = null;
    try { s = await mod.read({ text: t, name: path.basename(first), path: first }); } catch (e) { assert.fail(`${k.id} throws on ${JSON.stringify(t.slice(0, 60))}: ${e instanceof Error ? e.stack : e}`); }
    assert(performance.now() - t0 < brokenLimit, k.id + ' takes too long on a broken file');
    if (s && Sheet.wrong(s) !== 'nothing is in it') { assert.equal(Sheet.wrong(s), '', `${k.id} on ${JSON.stringify(t.slice(0, 60))}`); set(Sheet.short(s), k.id + ' on a broken file'); }
  }
}
assert.deepEqual(slow, [], 'none is slow');
if (!only) {
  // what is told of a sheet that cannot be set, which kind is asked first, and link filtering
  assert.equal(Sheet.wrong({ name: 'A', parts: [] }), 'nothing is in it');
  assert.equal(Sheet.wrong({ name: 'A', parts: [{ name: 'B', list: ['c'], text: 'd' }] }), 'B has more than one form');
  assert.equal(Sheet.wrong({ name: 'A', parts: [{ name: 'B', bars: [['c', 2, 'd']] }] }), 'B: its bars cannot be read');
  assert.equal(kinds.of('.github/workflows/ci.yml', 'name: CI\non: push\njobs:\n  test:\n    runs-on: ubuntu-latest\n')[0]?.id, 'build/github-workflow');
  assert.equal(kinds.of('config/app.yml', 'name: App\nport: 8080\n')[0]?.id, 'data/yaml');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-kind-link-'));
  try {
    fs.mkdirSync(path.join(tmp, 'demo'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'demo/kinds.json'), JSON.stringify({
      kinds: [{ id: 'note', name: 'Note', ends: ['note'], has: 'title:' }]
    }));
    fs.writeFileSync(path.join(tmp, 'demo/note.mjs'), `export function read() {
      return { name: 'A', facts: [['Ref', 'Target', 'missing/file.txt'], ['Count', '2']], parts: [{ name: 'Body', list: ['one'] }] };
    }\n`);
    const custom = createKinds({ dirs: [tmp] });
    const stripped = /** @type {Said | null} */ (await custom.read({ path: 'a.note', text: 'title: A' }, () => false));
    assert(stripped);
    assert.deepEqual([stripped.kind, stripped.facts], ['Note', [['Ref', 'Target'], ['Count', '2']]], 'what is not there is no link');
    const kept = /** @type {Said | null} */ (await custom.read({ path: 'b.note', text: 'title: B' }, p => p === 'missing/file.txt'));
    assert.deepEqual(kept?.facts?.[0], ['Ref', 'Target', 'missing/file.txt'], 'what is there stays a link');
    // a program's own kinds are found where its adapter says, in a copy of the tools that has an adapter
    const copy = path.join(tmp, 'copy'), own = path.join(tmp, 'own');
    fs.cpSync(path.join(root, 'tools/atlas'), path.join(copy, 'tools/atlas'), { recursive: true });
    fs.rmSync(path.join(copy, 'tools/atlas/adapters'), { recursive: true, force: true });
    fs.cpSync(path.join(root, 'ui/lib/atlas'), path.join(copy, 'ui/lib/atlas'), { recursive: true });
    fs.cpSync(path.join(root, 'ui/lib/command-graph'), path.join(copy, 'ui/lib/command-graph'), { recursive: true });
    fs.cpSync(path.join(root, 'ui/lib/surface'), path.join(copy, 'ui/lib/surface'), { recursive: true });
    fs.cpSync(path.join(tmp, 'demo'), path.join(own, 'demo'), { recursive: true });
    fs.writeFileSync(path.join(copy, 'package.json'), '{"type":"module"}');
    fs.mkdirSync(path.join(copy, 'tools/atlas/adapters'), { recursive: true });
    fs.writeFileSync(path.join(copy, 'tools/atlas/adapters/a.mjs'), `export default { kinds: [${JSON.stringify(own)}] };`);
    const told = /** @type {typeof import('../tools/atlas/kinds.mjs')} */ (await import(pathToFileURL(path.join(copy, 'tools/atlas/kinds.mjs')).href));
    const ids = told.createKinds().list.map(k => k.id);
    assert.ok(ids.includes('demo/note') && ids.includes('data/yaml'), 'the kinds of an adapter are added to the library\'s own');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
console.log(`${list.length} kinds, ${read} files read, set ${views} times (yardstick ${ys.scale.toFixed(2)}x): all in their boxes`);
