// EVERY KIND OF FILE THAT IS TOLD (docs/ZUI-KINDS.md): each reads real files, gives what can be set, stays in its box at every size, and is not
// put out by a broken file. node tests/atlas-kinds.test.mjs [NAMESPACE or NAMESPACE/KIND]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createKinds } from '../tools/atlas/kinds.mjs';
const Sheet = createRequire(import.meta.url)('../ui/lib/atlas/sheet.js');
const root = fileURLToPath(new URL('..', import.meta.url)), only = process.argv[2] || '', here = path.join(root, 'ui/lib/atlas/kinds');
/** @type {string[]} */ const said = [];
const kinds = createKinds({ tell: w => said.push(w) }), list = kinds.list.filter(k => !only || k.id === only || k.id.startsWith(only + '/'));
assert.deepEqual(said, [], 'every kinds.json can be read');
assert(list.length, 'there are kinds');
const fixtures = path.join(root, 'tests/fixtures/kinds');
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).trim().split('\n');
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
let read = 0, views = 0;
/** a sheet stays in its box, and no two of its texts are on one another @param {any} s @param {string} what */
function set(s, what) {
  for (const [w, h] of [[88, 40], [240, 160], [390, 1200], [720, 480], [1500, 1000]]) {
    const l = Sheet.lay(s, w, h, wide);
    ++views;
    const texts = [];
    for (const m of l.marks) {
      assert(m.x >= -0.5 && m.x + m.w <= w + 1.5 && m.y >= -0.5 && (m.op === 'text' ? m.y : m.y + m.h) <= h + 1, `${what} at ${w} x ${h}: out of its box, ${JSON.stringify(m)}`);
      if (m.op === 'text') texts.push(m);
    }
    texts.sort((a, b) => a.y - b.y);
    texts.forEach((a, i) => {
      for (let k = i + 1; k < texts.length && texts[k].y - a.y < Math.min(a.size, texts[k].size) * 0.8; ++k) {
        const b = texts[k];
        assert(b.x >= a.x + a.w - 1.5 || a.x >= b.x + b.w - 1.5, `${what} at ${w} x ${h}: "${a.text}" is on "${b.text}"`);
      }
    });
  }
}
const slow = /** @type {string[]} */ ([]);
for (const k of list) {
  const file = path.join(here, k.id + '.mjs'), src = fs.readFileSync(file, 'utf8'), mod = await import(file), l = of.get(k.id) || [];
  assert(!/\b(eval|Function)\s*\(|node:(fs|child_process|net|http)|\bfetch\s*\(|\bdocument\b\s*\./.test(src), k.id + ' only reads what it is given');
  assert(l.length, k.id + ': there is no file to try it on. Put one at tests/fixtures/kinds/' + k.id + '.EXT');
  let got = 0;
  for (const f of l) {
    const text = textOf(f), name = path.basename(f), t0 = performance.now(), s = await mod.read({ text, name, path: f });
    if (performance.now() - t0 > 250) slow.push(k.id + ' on ' + f);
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
  const text = textOf(l[0]);
  let seed = 7;
  const rnd = (/** @type {number} */ n) => (seed = (seed * 48271) % 2147483647) % n;
  const broken = ['', ' ', '\n\n', '{', '[]', 'null', '\u0000\u0001', text.slice(1), '{'.repeat(3000), '['.repeat(3000)];
  for (let i = 0; i < 40; ++i) broken.push(text.slice(0, rnd(text.length + 1)), (at => text.slice(0, at) + '{}[]"\'<>:,=\n0'[rnd(13)] + text.slice(at + 1 + rnd(5)))(rnd(text.length + 1)));
  for (const t of broken) {
    const t0 = performance.now();
    let s = null;
    try { s = await mod.read({ text: t, name: path.basename(l[0]), path: l[0] }); } catch (e) { assert.fail(`${k.id} throws on ${JSON.stringify(t.slice(0, 60))}: ${e instanceof Error ? e.stack : e}`); }
    assert(performance.now() - t0 < 1000, k.id + ' takes too long on a broken file');
    if (s && Sheet.wrong(s) !== 'nothing is in it') { assert.equal(Sheet.wrong(s), '', `${k.id} on ${JSON.stringify(t.slice(0, 60))}`); set(Sheet.short(s), k.id + ' on a broken file'); }
  }
}
assert.deepEqual(slow, [], 'none is slow');
if (!only) {
  // what is told of a sheet that cannot be set, and which kind is asked first
  assert.equal(Sheet.wrong({ name: 'A', parts: [] }), 'nothing is in it');
  assert.equal(Sheet.wrong({ name: 'A', parts: [{ name: 'B', list: ['c'], text: 'd' }] }), 'B has more than one form');
  assert.equal(Sheet.wrong({ name: 'A', parts: [{ name: 'B', bars: [['c', 2, 'd']] }] }), 'B: its bars cannot be read');
  assert.equal(kinds.of('ui/spl/genres/a.spl', 'let genre = {}')[0].id, 'stellate/genre');
  assert(!kinds.of('ui/spl/songs/a.spl', 'let genre = {}').some(k => k.id === 'stellate/genre'));
  const s = await kinds.read({ path: 'ui/spl/genres/a.spl', text: 'let genre = {name: "A TUNE", from: "NOBODY", tempo: 90}' }, () => false);
  assert.deepEqual([s.kind, s.facts], ['Genre', [['From', 'Nobody'], ['Tempo', '90 bpm']]], 'what is not there is no link');
}
console.log(`${list.length} kinds, ${read} files read, set ${views} times: all in their boxes`);
