// WHETHER A CHANGE OF THE SCENE CHANGED WHAT IT GIVES: the lists of marks, what is under a point and what is asked for, from
// the code of a commit and from the code as it is, over the same spaces and the same flights. Every number must be the same.
//   node tests/atlas/same-scene.mjs <commit> [<a clone to look at>] [--inks]
// With --inks the colors of words, edges and a text's bars may differ, and how strong a note is: grounds and places may not,
// but for a ground that neither black nor white can be read on, which must have become the nearest that they can. What is on
// its way, warm or measured may pass such a ground, so its color is not compared.
// Without a clone it looks at the made-up spaces and at this repository. MIT
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { asOf } from './as-of.mjs';
import { createAtlas } from '../../tools/atlas/server.mjs';
import { buildIndex } from '../../tools/atlas/index.mjs';
import { ratio, readable } from '../../ui/lib/atlas/src/look/color.js';

const ROOT = path.resolve(import.meta.dirname, '../..'), INKS = process.argv.includes('--inks');
const [commit, clone = ROOT] = process.argv.slice(2).filter(a => a !== '--inks');
if (!commit) throw Error('which commit?');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-same-'));
asOf(ROOT, commit, dir);
/** @typedef {typeof import('../../ui/lib/atlas/math.js')} Maths */
/** @typedef {typeof import('../../ui/lib/atlas/space.js')} Spaces */
/** @typedef {typeof import('../../ui/lib/atlas/scene.js')} Scenes */
/** @typedef {ReturnType<Scenes['create']>} Scene */
/** @typedef {import('../../ui/lib/atlas/index.js').Op} Op */
/** @typedef {import('../../ui/lib/atlas/index.js').Source} Source */
/** @typedef {import('../../ui/lib/atlas/index.js').Rect} Rect */
/** @typedef {{ w: number, h: number }} Size */
/** what a list is asked with @typedef {NonNullable<Parameters<Scene['build']>[3]>} Asks */
const load = async (/** @type {string} */ root) => {
  /** @type {Maths} */ const A = await import(pathToFileURL(path.join(root, 'ui/lib/atlas/math.js')).href);
  /** @type {Spaces} */ const Space = await import(pathToFileURL(path.join(root, 'ui/lib/atlas/space.js')).href);
  /** @type {Scenes} */ const Scene = await import(pathToFileURL(path.join(root, 'ui/lib/atlas/scene.js')).href);
  return { A, Space, Scene };
};
const before = await load(dir), after = await load(ROOT);

/** @param {string} c */
const ground = c => Math.max(ratio(c, '#ffffff'), ratio(c, '#000000')) >= 7 ? c
  : readable(c, [ratio(c, '#000000') > 4.6 ? '#000000' : '#ffffff'], 7);
/** (a mix of moved colors is rounded once more) @param {string} _ @param {string[]} c */
const near = (_, ...c) => c.slice(0, 3).map(v => Math.round(parseInt(v, 16) / 8)).join();
/** a list without what --inks lets differ @param {readonly Op[]} list @param {(id: string) => boolean} going */
const still = (list, going) => !INKS ? list : list.map(q => q.op === 'text' || 'id' in q && /( edge| line)$/.test(q.id || '')
  ? { ...q, color: '', a: 'role' in q && q.role === 'note' ? 1 : 'a' in q ? q.a : undefined }
  : q.op === 'image' ? { ...q, src: q.src.replace(/#[0-9a-f]{6}/g, '') }
  : q.op === 'rect' ? { ...q, color: going(q.id || '') ? '' : ground(q.color).replace(/#(..)(..)(..)/, near) } : q);

let seed = 7;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
/** @template T @param {readonly T[]} l */
const pick = l => l[Math.floor(random() * l.length)];
const later = () => new Promise(done => setImmediate(done));
const measure = (/** @type {string} */ t, /** @type {number} */ w) => {
  let s = 0;
  for (const c of t) s += w === 0 ? 0.6 : 0.3 + (c.charCodeAt(0) % 11) / 20 + w / 10000;
  return s;
};

// ---- the spaces
const WORDS = 'filter envelope chorus session voice pattern bridge mixer tape reverb cube matrix score lesson engine'.split(' ');
/** @param {number} n */
const word = n => String(WORDS[n % 15]);
const hash = (/** @type {string} */ s) => {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
};
/** the space of demo.html, with more in it: things of a set place, pictures, notes, signs, and texts of every sort */
/** @param {Maths} A @returns {Source} */
function demo(A, odd = false) {
  /** @type {Map<string, number>} */ const aspects = new Map();
  return {
    root: 'r',
    chunk: async (/** @type {string} */ id) => {
      const deep = id.split('.').length, n = odd && hash(id) % 7 === 0 ? 1 : 12 + hash(id) % (odd ? 60 : 14);
      const ws = Array.from({ length: n }, (/** @type {undefined} */ _, i) => 1 + hash(id + i) % 900), asp = aspects.get(id) || 1.6;
      const fixed = odd && hash(id) % 5 === 0;
      const ids = [id], up = [-1], rects = [0, 0, 1, 1], names = [id === 'r' ? 'Everything' : word(hash(id))];
      const more = [1], size = [ws.reduce((a, b) => a + b)], notes = [''], kind = [0];
      A.strips(ws, A.ground({ x: 0, y: 0, w: 1, h: 1 / asp })).forEach((q, i) => {
        const p = fixed ? { x: 0.02 + 0.96 * i / n, y: (0.2 + 0.7 * (hash(id + i) % 10) / 10) / asp, w: 0.9 / n, h: 0.06 / asp }
          : A.inset(q, 0.004), kid = id + '.' + i, h = hash(kid);
        ids.push(kid);
        aspects.set(kid, p.w / p.h);
        up.push(0);
        rects.push(p.x, p.y * asp, p.w, p.h * asp);
        names.push(odd && h % 11 === 0 ? 'A long name of ' + word(h) + ' and of severalWordsInOne'
          : word(hash(id + i)) + (deep > 3 ? '-' + i + '.js' : ' ' + i));
        more.push((deep > 3 ? 2 : 1) | (fixed ? 4 : 0) | (odd && h % 6 === 0 ? 8 : 0));
        size.push(Number(ws[i]) * (odd ? h % 3 * 700 : 1));
        notes.push(odd ? String(['', 'KB', 'a short note', 'the first words of a longer one, that is cut somewhere'][h % 4]) : '');
        kind.push(odd ? h % 7 : deep > 3 ? 1 : 0);
      });
      return { v: 1, id, rev: '1', aspect: asp, ids, up, rects, names, kind,
        kinds: odd ? ['folder', 'code', 'doc', 'function', 'record', 'data', 'text'] : ['folder', 'file'],
        color: ids.map((_, i) => (hash(id) + i) % 6),
        colors: ['#5b8def', '#e07a5f', '#4f9d7e', '#d9a441', '#8f6fb5', '#5aa2ab'], more, size, notes,
        ...(odd ? { like: ids.map(k => hash(k) % 4), likes: ['', 'sun', 'moon', 'star'] } : {}),
        layers: { age: ids.map((_, i) => i / n) } };
    },
    content: async (/** @type {string} */ id, from = 0) => {
      const h = hash(id), total = 1 + h % (odd ? 3000 : 400), sort = odd ? h % 5 : 0;
      const lines = Array.from({ length: Math.min(2000, total - from) }, (/** @type {undefined} */ _, i) => (i + from) % 9 === 8 ? ''
        : '  '.repeat(i % 4) + 'const ' + word(hash(id + i)) + ' = ' + hash(id + i) + ';');
      return { id, rev: '1', type: sort === 1 ? 'image' : 'text', from, total, lines, classes: ['keyword', 'none'],
        ...(sort === 1 ? { url: 'x.png' } : {}),
        ...(sort === 2 ? { form: { record: lines.slice(0, 40).map((l, i) => ['key ' + i, l.trim(), 'string']) } } : {}),
        ...(sort === 3 ? { form: { list: lines.slice(0, 90) } } : {}),
        spans: lines.flatMap((l, i) => l ? [[i + from, l.indexOf('const'), l.indexOf('const') + 5, i % 2]] : []) };
    },
    search: async () => [],
    path: async (/** @type {string} */ id) => id.split('.').slice(0, -1).map((_, i, l) => l.slice(0, i + 1).join('.')),
    ...(odd ? {
      picture: (/** @type {string} */ id) => 'pic:' + id,
      more: (/** @type {number} */ n) => n + ' others',
      inside: (/** @type {string} */ id) => hash(id) % 3 ? undefined : WORDS.slice(0, hash(id) % 9),
      face: (/** @type {string} */ id, /** @type {Rect} */ box) => hash(id) % 13 || box.w < 60 ? undefined
        : (/** @type {Parameters<ReturnType<NonNullable<Source['face']>> & object>[0]} */ b) => {
          /** @type {Op[]} */
          const ops = [{ op: 'rect', x: b.x, y: b.y, w: b.w, h: b.h, r: 0, color: b.ink, a: b.a },
            ...b.wrap('some words on a face', b.w, b.h).map((text, i) =>
              ({ op: /** @type {const} */ ('text'), x: b.x, y: b.y + i, size: 11, weight: 500, color: b.ink, a: b.a, text, role: /** @type {const} */ ('face'),
                most: b.measure(text, 500) }))];
          return ops;
        },
    } : {}),
  };
}
const index = await buildIndex(clone), own = createAtlas({ index, watch: false, watchWorktrees: false,
  memory: true, persist: false });
/** a file is read once for both, so that it comes to both between the same two frames @type {Map<string, ReturnType<typeof index.readContent>>} */
const read = new Map();
/** @returns {Source} */
const repo = (root = index.rootId) => ({
  root, chunk: async (/** @type {string} */ id) => {
    const ch = index.chunk(id);
    if (!ch) throw Error('no chunk ' + id);
    return ch;
  }, search: async () => [], path: async () => [],
  content: async (/** @type {string} */ id, from = 0) => {
    const key = id + ' ' + from;
    if (!read.has(key)) read.set(key, index.readContent(id, from));
    const c = await read.get(key);
    if (!c) throw Error('nothing in ' + id);
    /** @type {import('../../ui/lib/atlas/index.js').Content} */
    const copy = structuredClone(c);
    return copy;
  },
  picture: (/** @type {string} */ id) => /\.(svg|png|wav)$/.test(id) ? 'pic:' + id : '',
});

// ---- the flights: both go the same way, and each step is compared
let lists = 0, marks = 0;
/** @type {[before: number, after: number]} */ const spent = [0, 0];
/** @param {string} name @param {(A: Maths) => Source} source @param {{ trips?: number, win?: Size, scene?: { unit?: number, top?: number, ground?: string } }} [o] */
async function fly(name, source, o = {}) {
  const /** @type {Map<string, number>} */ heat = new Map(), win = o.win || { w: 1440, h: 900 };
  /** @param {string} l @param {string} [ink] */
  const icon = (l, ink) => l === 'star' ? '' : l + ink;
  /** @type {[string[], string[]]} */ const asked = [[], []];
  const make = (/** @type {typeof after} */ lib, /** @type {0 | 1} */ i) => {
    const s = source(lib.A), space = lib.Space.create({ ...s, chunk: (/** @type {string} */ id) => {
      asked[i].push(id);
      return s.chunk(id);
    } }, { most: 60 });
    const how = { space, measure, heat, icon, code: { keyword: '#7c3aed' }, ...o.scene };
    return { space, scene: lib.Scene.create(how) };
  };
  const two = /** @type {const} */ ([make(before, 0), make(after, 1)]);
  const { A } = after, home = A.hold({ x: 0, y: 0, w: 1, h: 1 / 1.6 }, win, { share: 0.95 });
  let v = home, /** @type {Asks} */ q = {};
  const frame = async (/** @type {Asks} */ more = {}) => {
    const dt = 5 + Math.floor(random() * 40), one = (/** @type {0 | 1} */ i) => {
      const { scene } = two[i], t = performance.now(), r = scene.build(v, win, dt, { ...q, ...more });
      spent[i] += performance.now() - t;
      return { ...r, shown: scene.shown, bars: scene.bars, facing: scene.facing(win) };
    }, got = /** @type {const} */ ([one(0), one(1)]);
    // (a mark with no id is one of a source's own, drawn in the ink that it was given)
    const going = (id = '') => !id || !!q.layer || heat.size > 0 || / more \d+$/.test(id)
      || two[0].scene.open(id.replace(/ head$/, '')) % 1 > 0;
    const [old, now] = got.map(g => ({ ...g, list: still(g.list, going) }));
    assert.deepEqual(now, old, name);
    assert.deepEqual(asked[1], asked[0], name + ': other chunks are asked for');
    for (let i = 0; i < 5; ++i) {
      const x = random() * win.w, y = random() * win.h;
      assert.deepEqual(two[1].scene.at(x, y), two[0].scene.at(x, y));
      assert.deepEqual(two[1].scene.bar(x, y), two[0].scene.bar(x, y));
    }
    ++lists;
    marks += got[0].list.length;
    for (let i = 0; i < 3; ++i) await later();
    return got[0];
  };
  for (let i = 0; i < 8; ++i) await frame();
  for (let trip = 0; trip < (o.trips || 40); ++trip) {
    const shown = two[0].scene.shown, near = shown.filter(s => s.depth && s.w > 20);
    const some = () => new Set(Array.from({ length: 5 }, () => pick(shown)?.id).filter(/** @returns {id is string} */ id => typeof id === 'string'));
    heat.clear();
    if (trip % 3 === 0) for (const id of some()) heat.set(id, random());
    const ids = some(), under = Object.fromEntries([...some()].map(id => [id, 1 + Math.floor(random() * 9)]));
    /** @type {Asks[]} */
    const asks = [{}, {}, {}, { layer: 'age' }, { found: ids, under }, { found: ids, under, calm: 'sparse' },
      { found: ids, under, calm: 'lit' }, { found: ids, like: 'sun' }, { like: 'sun' }, { like: 'moon', under },
      { hide: pick(shown)?.id }, { still: true }];
    q = pick(asks) || {};
    q = { ...q, chosen: pick([null, pick(shown)?.id]) ?? null, ground: pick(['paper', 'paper', 'white', 'black', undefined]),
      unit: (o.scene?.unit || 1) * (pick([1, 1, 1, 1.5, 2, 4]) ?? 1) };
    if (trip % 7 === 3) q.from = new Map(shown.map(s => [s.id, { x: s.y, y: s.x, w: s.h, h: s.w }]));
    const s = trip % 6 === 5 || !near.length ? null : pick(near) ?? null, share = pick([0.5, 0.8, 1, 2.5]) ?? 1;
    const to = s ? A.hold({ x: v.x + s.x / v.z, y: v.y + s.y / v.z, w: s.w / v.z, h: s.h / v.z }, win, { share }) : home;
    const way = A.flight(v, to, win), steps = 4 + Math.floor(random() * 12);
    for (let i = 1; i <= steps; ++i) {
      v = way.at(i / steps);
      await frame({ ...(q.from ? { turn: i / steps } : {}), ...(i < steps ? { end: to } : {}) });
    }
    for (let i = 0; i < 6; ++i) await frame();
  }
  for (const { space } of two) space.close();
  console.log(name + ': the same');
}
try {
  const phone = { w: 390, h: 744 }, cells = { w: 120 * 0.09 * 11, h: 40 * 2 };
  await fly('demo', A => demo(A));
  await fly('demo on a phone', A => demo(A), { win: phone, scene: { top: 44 } });
  await fly('odd', A => demo(A, true), { trips: 150, scene: { top: 36 } });
  await fly('odd on a phone', A => demo(A, true), { trips: 100, win: phone });
  await fly('odd in a terminal', A => demo(A, true), { win: cells, scene: { unit: 1 / 8, ground: '#000000' } });
  await fly('a repository', () => repo(), { trips: 100, scene: { top: 36 } });
  await fly('a repository, turned', () => repo('system~kind'), { trips: 40 });
  await fly('a repository on a phone', () => repo('system~tall'), { trips: 60, win: phone, scene: { top: 44 } });
  console.log(`${lists.toLocaleString('en')} lists with ${marks.toLocaleString('en')} marks, and no difference. `
    + `A list took ${(spent[0] / lists).toFixed(3)} ms before and takes ${(spent[1] / lists).toFixed(3)} ms`);
} finally {
  own.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
