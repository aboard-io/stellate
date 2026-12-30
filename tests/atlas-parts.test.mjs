// What is in a JSON file, as things of the map: every value reached once, no chunk too large, its text what was asked for, and an edit seen (tools/atlas/json.mjs).
import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { buildIndex, scanSymbols, MAX_CHUNK_BYTES, MAX_CHUNK_NODES } from '../tools/atlas/index.mjs';
/** @typedef {import('../types/data.js').Json} Json */
/** @typedef {import('../tools/atlas/json.mjs').Told & { children: Node[], id?: string, name?: string, kind?: string }} Node */
/** @template T @param {T} v @returns {NonNullable<T>} */
const there = v => { assert(v !== null && v !== undefined); return v; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-parts-')), put = (/** @type {string} */ f, /** @type {unknown} */ v) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), typeof v === 'string' ? v : JSON.stringify(v)); }; let checks = 0;
try {
  let /** @type {Json} */ deep = { end: 1 }; for (let i = 0; i < 60; ++i) deep = { ['k' + i]: deep, 'a/b~c': i };
  put('ui/a.json', { tempo: 120, name: 'x', empty: {}, none: [], nil: null, long: [...Array(5000).keys()].map(i => ({ name: 'n' + i, v: [1, 2, { z: i }] })), wave: [...Array(900).keys()].map(i => i / 9), 'a#b': { c: '\u00e9\n<b>' } }); put('ui/deep.json', deep); put('ui/bad.json', '{ "a": '); put('ui/none.json', {}); put('ui/list.json', [1, 'two', { id: 'three' }]); put('ui/x.css', 'a { b: c }\n\n.d { e: f }\n');
  const x = buildIndex(dir), more = (/** @type {string} */ id) => { for (const c of x.chunks.values()) { const i = c.ids.indexOf(id); if (i > 0) return there(c.more[i]); } return -1; };
  assert.equal(more('f:ui/bad.json') & 1, 0); assert.equal(more('f:ui/none.json') & 1, 0); assert.equal(x.chunk('f:ui/bad.json'), null);
  for (const f of ['ui/a.json', 'ui/deep.json', 'ui/list.json']) { assert.equal(more('f:' + f), 3, f); /** @type {Set<string>} */ const seen = new Set(); const walk = (/** @type {string} */ id) => { const c = x.chunk(id); assert(c, id); assert(c.ids.length <= MAX_CHUNK_NODES && there(x.chunkBuf(id)).raw.length <= MAX_CHUNK_BYTES, id); c.ids.forEach((/** @type {string} */ k, /** @type {number} */ i) => { ++checks; if (!i) return; assert(!seen.has(k), 'twice: ' + k); seen.add(k); assert(c.names[i], 'no name: ' + k); if (there(c.more[i]) & 1) walk(k); }); }; walk('f:' + f); console.log(f, seen.size, 'things'); if (f === 'ui/a.json') assert(seen.size > 5000); }
  const read = async (/** @type {string} */ id) => { const c = await x.readContent(id); assert(c && c.type !== 'none' && c.lines); return c.lines.join('\n'); }; assert.equal(await read('j:ui/a.json#/tempo'), 'tempo  120\nname   x', 'single values are read together, a line each'); assert.equal(await read('j:ui/a.json#/a#b'), 'c  \u00e9\n   <b>'); assert.equal(await read('j:ui/list.json#/2'), 'id  three'); assert.deepEqual(JSON.parse(await read('j:ui/list.json#/2~written')), { id: 'three' }); assert.equal(await x.readContent('j:ui/../../etc/passwd#/a'), null); assert.equal(x.chunk('j:../x.json#/a'), null);
  const way = there(x.path('j:ui/list.json#/2')); assert.equal(way[0], 'system'); assert(way.includes('f:ui/list.json') && way.every((/** @type {string} */ k) => x.chunk(k)));
  const was = there(x.chunk('f:ui/list.json')).rev; put('ui/list.json', [1, 2, 3, 4]); const e = there(x.updateFile('ui/list.json')); assert(e.changedIds.includes('f:ui/list.json')); assert.notEqual(there(x.chunk('f:ui/list.json')).rev, was); put('ui/list.json', '['); x.updateFile('ui/list.json'); assert.equal(more('f:ui/list.json') & 1, 0); assert.equal(x.chunk('f:ui/list.json'), null);
  assert.deepEqual(scanSymbols('a { b: c }\n\n.d { e: f }\n', 'x.css').map(s => s.name), ['a', '.d']);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(`atlas parts: ${checks} things checked`);

// ---- where a value is in its file, so that the file can be opened there
const { locate } = await import('../tools/atlas/json.mjs'), txt = JSON.stringify({ a: { b: [1, { c: 'x\\"}' }, 3], d: 'e' }, z: [[], {}], 'q/r': null }, null, 2), rows = txt.split('\n');
for (const [way, first, last] of /** @type {Array<[string[], string, string]>} */ ([[['a'], '"a": {', '},'], [['a', 'b', '1'], '{', '},'], [['a', 'b', '1', 'c'], '"c":', '"c":'], [['a', 'b', '2'], '3', '3'], [['a', 'd'], '"d"', '"d"'], [['z', '1'], '{}', '{}'], [['q/r'], '"q/r"', '"q/r"']])) { const at = locate(txt, way); assert(at, way.join('/')); assert(rows[at[0]]?.trim().startsWith(first) && rows[at[1] - 1]?.trim().startsWith(last), way.join('/') + ' ' + at); } assert.equal(locate(txt, ['no']), null); assert.equal(locate('{"a":1,"a":{"b":2}}', ['a', 'b'])?.[0], 0);

// ---- what a media file looks like (tools/atlas/media.mjs)
const { wavPeaks, midiNotes, mp3Peaks, picture } = await import('../tools/atlas/media.mjs'); const wav = (/** @type {number} */ ch, /** @type {number} */ bits, /** @type {number[]} */ v) => { const B = bits / 8, b = Buffer.alloc(44 + v.length * B); b.write('RIFF', 0); b.writeUInt32LE(36 + v.length * B, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(ch, 22); b.writeUInt32LE(1000, 24); b.writeUInt16LE(bits, 34); b.write('data', 36); b.writeUInt32LE(v.length * B, 40); v.forEach((q, i) => { if (bits === 8) b[44 + i] = Math.round(q * 127 + 128); else b.writeIntLE(Math.round(q * (2 ** (bits - 1) - 1)), 44 + i * B, B); }); return b; };
for (const bits of [8, 16, 24, 32]) { const q = wavPeaks(wav(2, bits, [...Array(4000).keys()].map(i => i < 2000 ? 0 : i % 2 ? -0.5 : 0.75)), 10); assert(q); assert.equal(q.seconds, 2); assert.equal(q.hi.length, 10); assert(Math.abs(there(q.hi[0])) < 0.01 && Math.abs(there(q.hi[9]) - 0.75) < 0.01 && Math.abs(there(q.lo[9]) + 0.5) < 0.01, 'bits ' + bits); }
assert.equal(wavPeaks(wav(1, 16, [])), null); assert.equal(wavPeaks(Buffer.from('RIFF')), null);
const song = Buffer.from([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, 77, 84, 114, 107, 0, 0, 0, 25, 0, 255, 81, 3, 7, 161, 32, 0, 0x90, 60, 100, 96, 60, 0, 0, 64, 90, 0x81, 0x40, 0x80, 64, 0, 0, 255, 47, 0]), notes = midiNotes(song); assert(notes); assert.deepEqual(notes.map(q => [q.k, +q.a.toFixed(3), +q.b.toFixed(3)]), [[60, 0, 0.5], [64, 0.5, 1.5]]);
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 4000; ++i) { const b = Buffer.from(i % 2 ? song : wav(1 + i % 3, 16, [0.1, 0.2, 0.3, 0.4])).subarray(0, i % 7 ? undefined : Math.floor(rnd() * 48)); for (let k = 0; k < 4 && b.length; ++k) b[Math.floor(rnd() * b.length)] = Math.floor(rnd() * 256); wavPeaks(b); midiNotes(b); mp3Peaks(b); } // (whatever is in a file, it neither throws nor hangs)
const root = new URL('..', import.meta.url).pathname, mediaDir = path.join(root, 'tests/fixtures/atlas/assets'); let made = 0; const t0 = performance.now(); for (const f of fs.readdirSync(mediaDir).filter(x => /\.(wav|mid|mp3|ttf|woff2)$/.test(x)).sort()) { const q = await picture(path.join(mediaDir, f), f.split('.').pop() || ''); assert(q && !/NaN|Infinity|undefined/.test(q.svg.replace(/base64,[^)]*/, '')), f); assert(q.svg.length < 3e6, f + ' ' + q.svg.length); ++made; } assert(made >= 2, 'expected fixture media files'); console.log(`media: ${made} fixture files pictured in ${Math.round(performance.now() - t0)} ms`);

// ---- the form of what is in a file (docs/ZUI-DESIGN.md): a box is for what has something in it
{
  const { recordFace, listFace, tableOf, grow } = await import('../tools/atlas/json.mjs');
  assert.deepEqual(recordFace([['id', 'a'], ['about', 'x '.repeat(40).trim()], ['n', 1]]).lines.map((/** @type {string} */ l) => l.slice(0, 8)), ['id     a', 'about  x', '       x', 'n      1']);
  assert.deepEqual(tableOf([{ id: 'a', n: 1 }, { id: 'bb', n: 20 }])?.lines, ['id   n', 'a    1', 'bb  20'], 'numbers are at the right');
  assert.equal(tableOf([{ a: 1 }, { b: 2 }, { c: 3 }]), null, 'unlike things are not a table');
  assert.equal(tableOf([{ a: { b: 1 } }, { a: { b: 2 } }]), null, 'nor what has something in it');
  assert.equal(listFace([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).lines.length, 1, 'numbers go on beside each other');
  // whatever the data: every value is read somewhere, no single value has a box beside another, and all is in the file's order
  let s = 3; const R = (/** @type {number} */ n) => (s = s * 48271 % 2147483647) % n;
  /** @type {(d: number) => Json} */
  const any = d => { const k = R(d ? 6 : 3); return k === 0 ? 'w' + R(1e6) : k === 1 ? R(1e6) : k === 2 ? ([true, null, ''][R(3)] ?? null) : k === 3 ? Array.from({ length: R(90) }, () => any(d - 1)) : Object.fromEntries([...Array(R(9)).keys()].map(i => ['k' + i, any(d - 1)])); };
  for (let t = 0; t < 400; ++t) {
    const v = { a: any(4), b: any(4) };
    /** @type {Node} */ const top = { children: [] };
    grow(JSON.stringify(v), top, 'f', (up, o) => { const n = { ...o, children: [] }; up.children.push(n); return n; });
    /** @type {string[]} */ const read = [];
    /** @type {Set<string | undefined>} */ const ids = new Set();
    const walk = (/** @type {Node} */ n) => { if (n.face) read.push(...n.face.lines); n.children.forEach((c, i) => {
      assert(!ids.has(c.id), 'twice ' + c.id); ids.add(c.id); assert(c.name, 'no name');
      assert(c.children.length || c.face, 'a box with nothing in it: ' + c.id);
      if (i) assert(!(c.kind === 'record' && n.children[i - 1]?.kind === 'record'), 'two lists of values side by side'); walk(c); }); };
    walk(top); const all = read.join('\n'), words = JSON.stringify(v).match(/w\d+/g) || []; let at = 0;
    if (!/k\d+ .*k\d+/.test(all)) for (const w of words) { const n = all.indexOf(w, at); assert(n >= 0, 'lost or out of order: ' + w); at = n; }
    const have = new Set(all.match(/w\d+/g) || []);
    for (const w of words) assert(have.has(w), 'lost: ' + w);
  }
}
