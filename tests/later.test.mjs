// Which scripts wait until something in them is used (ui/later.js): the index of them is up to date with the files, and what
// starts with the page stays few and small. node tests/later.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { plan, write } from '../tools/later.mjs';

// what may start with the page. A new file waits by itself if it only defines things; one that is here because it does more, or
// because every song uses it, takes room from what is here already (node tools/later.mjs --report says which start, and why)
const MOST = { files: 122, bytes: 2_950_000 };

const p = await plan(), start = p.files.filter(f => f.why), bytes = start.reduce((a, f) => a + f.scan.size, 0);
assert.equal(write(p) === fs.readFileSync(new URL('../ui/later-index.js', import.meta.url), 'utf8'), true, 'ui/later-index.js is out of date: node tools/later.mjs');
console.log('ok   the index of the scripts that wait is up to date');
// a page with one file that waits: what stands in for its things is told from them by nothing
{
  const src = `let loud = 1, n = 0;
    Object.defineProperty(S88App.v, 'level', { get: () => loud, set: v => { loud = v * 2; } }); Object.defineProperty(S88App.v, 'count', { get: () => ++n });
    S88App.v.Dot = function (x) { this.x = x; }; S88App.v.add = Object.assign((a, b) => a + b, { zero: 0 });`;
  const page = () => {
    const w = vm.createContext({ S88App: { v: {} }, S88LaterIndex: { shapes: [], order: [], files: [{ file: 'v.js', lines: 1, names: { 'S88App.v.level': 'p', 'S88App.v.count': 'p', 'S88App.v.Dot': 'f', 'S88App.v.add': 'f' } }] } });
    vm.runInContext(fs.readFileSync(new URL('../ui/later.js', import.meta.url), 'utf8'), w); w.S88Later.open({ run: () => { vm.runInContext(src, w); } }); return w.S88App.v;
  };
  let v = page(); assert.equal(v.level, 1, 'a value behind a getter is the value'); v.level = 4; assert.equal(v.level, 8);
  v = page(); v.level = 3; assert.equal(v.level, 6, 'a value set before the file has run goes through its setter');
  v = page(); assert.deepEqual([v.count, v.count], [1, 2], 'a getter is asked each time');
  v = page(); const { Dot } = v, dot = new Dot(5); assert.equal(dot.x, 5, 'new on a stand-in'); assert.ok(dot instanceof Dot); assert.deepEqual(Object.keys(Dot), []);
  v = page(); const { add } = v; assert.equal(typeof add, 'function'); assert.deepEqual(Object.keys(add), ['zero']); assert.equal('prototype' in add, false); assert.equal(add(1, 2), 3); assert.equal(add.zero, 0);
  console.log('ok   what stands in for a file: getters, setters, new, a function with names on it');
}
{ // and the index says what each is
  const kinds = Object.assign({}, ...write(p).split('\n').filter(l => l.startsWith('{"file":')).map(l => JSON.parse(l.replace(/,$| \] };$/, '')).names));
  for (const [n, k] of Object.entries({ 'S88App.vid.state': 'p', 'S88App.vid.why': 'p', 'S88App.vid.wasmBinary': 'p', 'S88App.vid.SCRIPT_MS': 'p', 'S88App.vid.load': 'f', S88DawNoteSpace: 'f' })) assert.equal(kinds[n], k, n);
  console.log('ok   the index knows a getter from a function, and a function with names on it from an object');
}
assert.ok(start.length <= MOST.files && bytes <= MOST.bytes, `${start.length} scripts of ${bytes} bytes start with the page, more than ${MOST.files} of ${MOST.bytes}: node tools/later.mjs --report`);
console.log(`ok   ${start.length} scripts, ${Math.round(bytes / 1024)} KB, start with the page, and ${p.files.length - start.length} wait`);
process.exit(0);
