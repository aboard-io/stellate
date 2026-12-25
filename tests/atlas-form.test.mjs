// THE FORM OF WHAT IS SHOWN, judged on every change (docs/ZUI-DESIGN.md, "The form of data"). Real files are gone into at many sizes, on a desk and on a
// phone and with large type, and the list of what is drawn is read as a designer would read it. Each rule is one that a picture once broke.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { buildIndex } from '../tools/atlas/index.mjs';
const need = createRequire(import.meta.url), A = need('../ui/lib/atlas/math.js'), Space = need('../ui/lib/atlas/space.js');
const Scene = need('../ui/lib/atlas/scene.js'), Reading = need('../ui/lib/atlas/reading.js');
const root = new URL('..', import.meta.url).pathname, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-form-'));
/** @type {Map<string, { n: number, eg: string }>} */ const bad = new Map();
const no = (/** @type {string} */ rule, /** @type {string} */ eg) => { const q = bad.get(rule); if (q) ++q.n; else bad.set(rule, { n: 1, eg }); };
let views = 0, read = 0;
try {
  const fixtureRoot = path.join(root, 'tests/fixtures/atlas');
  const files = ['data/index.json', 'data/modules.json', 'package.json'];
  for (const f of files) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.copyFileSync(path.join(fixtureRoot, f), path.join(dir, f)); }
  const x = buildIndex(dir);
  const source = { root: 'system', chunk: async (/** @type {string} */ id) => x.chunk(id), content: (/** @type {string} */ id, from = 0) => x.readContent(id, from) };
  const places = ['f:package.json', 'j:package.json#/scripts', 'j:data/index.json#/[0]', 'j:data/index.json#/[0]/0', 'j:data/index.json#/[0]/0/heads', 'f:data/modules.json', 'j:data/modules.json#/modules', 'j:data/modules.json#/modules/web'];
  for (const [win, unit] of /** @type {Array<[{ w: number, h: number }, number]>} */ ([[{ w: 1300, h: 800 }, 1], [{ w: 390, h: 700 }, 1], [{ w: 1300, h: 800 }, 2]])) {
    const space = Space.create(source, { most: 300 }), scene = Scene.create({ space, measure: (/** @type {string} */ t) => t.length * 0.56, unit });
    const build = async (/** @type {any} */ v) => { let o; for (let i = 0; i < 14; ++i) { o = scene.build(v, win, 16, { still: true }); await new Promise(r => setTimeout(r, 1)); } return o; };
    for (const id of places) {
      // (where it is in the world: the boxes of the chunks on the way to it, one in another)
      let box = { x: 0, y: 0, w: 1, h: 0 };
      const way = x.path(id);
      const chain = [...way.slice(1), id];
      way.forEach((/** @type {string} */ c, /** @type {number} */ i) => { const q = x.chunk(c), k = q.ids.indexOf(chain[i]); if (!i) box = { x: 0, y: 0, w: 1, h: 1 / q.aspect }; if (k > 0) { const r = q.rects.slice(4 * k, 4 * k + 4); box = { x: box.x + r[0] * box.w, y: box.y + r[1] * box.h, w: r[2] * box.w, h: r[3] * box.h }; } });
      // (scrolled up until only the last of it is in sight, by many amounts: nothing is cut through by a heading that is held)
      for (const share of [0.6, 1.6]) for (const left of [12, 30, 46, 60, 80, 120, 200]) {
        const v = A.hold(box, win, { share });
        ++views; halves((await build({ z: v.z, x: v.x, y: box.y + box.h - left / v.z })).list, scene, `${id} with ${left} left at ${share} of ${win.w}, type ${unit}`);
      }
      for (const share of [0.3, 0.6, 0.95, 1.6, 3]) { ++views; judge((await build(A.hold(box, win, { share }))).list, scene, win, unit, `${id} at ${share} of ${win.w}, type ${unit}`); }
    }
    space.close();
  }
  /** @param {any[]} list @param {any} scene @param {string} where */
  function halves(list, scene, where) {
    list.forEach((o, i) => {
      if (o.op !== 'text' || !['face', 'heading', 'note'].includes(o.role)) return;
      const up = o.y - 0.7 * o.size, low = o.y, over = list.slice(i + 1).find(b => b.op === 'rect' && b.a > 0.9 && b.id !== o.id && b.id.endsWith(' head') && o.x >= b.x && o.x < b.x + b.w && b.y < low - 1 && b.y + b.h > up + 1 && (b.y > up + 1 || b.y + b.h < low - 1));
      if (over) no('no half a line under a held heading', `${where} ${o.id} \u201c${o.text}\u201d under ${over.id}`);
    });
  }
  /** @param {any[]} list @param {any} scene @param {{ w: number, h: number }} win @param {number} U @param {string} where */
  function judge(list, scene, win, U, where) {
    const by = new Map(), signs = new Map();
    for (const o of list) if (o.op === 'text' && o.id) { let l = by.get(o.id); if (!l) by.set(o.id, l = []); l.push(o); if (o.role === 'sign') signs.set(o.id, o); }
    const kids = new Map();
    for (const s of scene.shown) if (s.up && s.kind !== 'bundle') { let l = kids.get(s.up); if (!l) kids.set(s.up, l = []); l.push(s); }
    for (const s of scene.shown) {
      if (!s.id.startsWith('j:')) continue;
      const t = by.get(s.id) || [], lines = t.filter((/** @type {any} */ o) => o.role === 'line'), head = t.find((/** @type {any} */ o) => o.role === 'heading');
      if (s.kind === 'value') no('a single value has no box of its own', where + ' ' + s.id);
      read += lines.length;
      if (lines.some((/** @type {any} */ o) => o.size < 10.9 * U)) no('data is never smaller than can be read', where + ' ' + s.id);
      if (new Set(lines.map((/** @type {any} */ o) => o.size)).size > 1) no('one thing has one size of letter', where + ' ' + s.id);
      if (lines.some((/** @type {any} */ o) => o.size > 14.1 * U)) no('a size of letter says nothing, so none is large', where + ' ' + s.id);
      // (0.6 is how wide a letter of the text face is)
      for (const o of lines) if (o.x + o.text.length * 0.6 * o.size > s.x + s.w + 1 || o.y > s.y + s.h + 1) no('words stay in their box', `${where} ${s.id} ${o.text}`);
      if (t.some((/** @type {any} */ o) => o.role === 'note' && /^[\d,.]+$/.test(o.text))) no('a number has its word', where + ' ' + s.id);
      if (head && lines.length === 1 && head.text.includes(lines[0].text) && lines[0].text.length > 2) no('nothing is said twice', `${where} ${s.id} ${head.text}`);
      if (list.some(o => o.op === 'rect' && o.id === s.id + ' line') ) no('no grey bars where there is data to read', where + ' ' + s.id);
    }
    for (const [up, l] of kids) {
      if (!up.startsWith('j:') && !up.startsWith('f:') || !l[0].id.startsWith('j:')) continue;
      // in the file's order: as words are on a page, by rows and then from the left
      for (let i = 1; i < l.length; ++i) { const a = l[i - 1], b = l[i]; if (b.y < a.y - 1 || Math.abs(b.y - a.y) < 1 && b.x < a.x) no('the file keeps its order', `${where} ${a.id} then ${b.id}`); }
      const closed = l.filter((/** @type {any} */ s) => !s.near && by.has(s.id)), n = closed.filter((/** @type {any} */ s) => signs.has(s.id)).length;
      if (n && n < closed.length * 0.7) no('a sign is on all of a group or on none', `${where} ${up}: ${n} of ${closed.length}`);
    }
  }
} finally { fs.rmSync(dir, { recursive: true, force: true }); }

// ---- and the setting itself: whatever the data and the room, it stays in it, and what is left out is counted
let s = 11; const R = (/** @type {number} */ n) => (s = s * 48271 % 2147483647) % n, word = () => 'x'.repeat(1 + R(30)).replace(/xxxxx/g, 'abc d');
for (let i = 0; i < 30000; ++i) {
  const n = 1 + R(30), across = 4 + R(120), down = 1 + R(40), c = 1 + R(8);
  const form = [{ record: Array.from({ length: n }, () => [word(), word(), '']) }, { list: Array.from({ length: n }, word) }, { list: Array.from({ length: n }, () => String(R(1e5))), right: true },
    { table: { names: Array.from({ length: c }, word), right: Array.from({ length: c }, () => R(2) === 1), rows: Array.from({ length: n }, () => Array.from({ length: c }, word)) } }][i % 4];
  const l = Reading.lay(form, across, down), say = JSON.stringify([form, across, down, l.lines]).slice(0, 600);
  if (l.lines.length > Math.max(2, down)) no('no more lines than there is room for', say);
  if (l.lines.some((/** @type {string} */ t) => t.length > across)) no('no line longer than there is room for', say);
  if (l.more && !l.lines[l.lines.length - 1].match(/\d|\u2026/)) no('what is left out is said', say);
}
for (const [rule, q] of bad) console.log(`FAIL ${rule}: ${q.n} times, such as ${q.eg}`);
assert.equal(bad.size, 0, `${bad.size} rules broken`);
assert(read > 2000, 'nothing was read: ' + read);
console.log(`atlas form: ${views} views, ${read} pieces of text, every rule kept`);
