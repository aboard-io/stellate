// Which scripts wait until something in them is used (ui/later.js): the index of them is up to date with the files, and what
// starts with the page stays few and small. node tests/later.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { setTimeout as later } from 'node:timers';
import { hash, plan, write } from '../tools/later.mjs';
import { slim } from '../tools/targets/slim.mjs';

// what may start with the page. A new file waits by itself if it only defines things; one that is here because it does more, or
// because every song uses it, takes room from what is here already (node tools/later.mjs --report says which start, and why)
// bytes: as the build ships them, without comments, so nobody saves room by leaving a comment out
const MOST = { files: 122, bytes: 1_586_509 };
const shipped = f => {
  const text = f.scan.text, short = slim(text, f.file.split('/').pop()), lines = s => s.split('\n').length;
  assert.ok(!/[^\x00-\xff]/.test(short), f.file + ' ships a wide character: the whole bundle would take twice the memory');
  return Buffer.byteLength(short) + lines(text) - lines(short); // (the build keeps each line where it was)
};

const p = await plan(), start = p.files.filter(f => f.why), bytes = start.reduce((a, f) => a + shipped(f), 0);
for (const file of ['kit/transform-grid.js', 'os/doc/clips.js', 'os/app/model-from.js']) {
  const panel = p.files.find(f => f.file === file);
  assert.ok(panel && !panel.why, file + ' must wait until the editor opens');
}
assert.equal(write(p) === fs.readFileSync(new URL('../ui/later-index.js', import.meta.url), 'utf8'), true, 'ui/later-index.js is out of date: node tools/later.mjs');
assert.equal(p.menus === fs.readFileSync(new URL('../ui/os/menus.json', import.meta.url), 'utf8'), true, 'ui/os/menus.json is out of date: node tools/later.mjs');
console.log('ok   the index of the scripts that wait is up to date');
{
  const size = text => shipped({ file: 'a.js', scan: { text } }), code = "var a = 'one';";
  assert.equal(size('// why it is so\n' + code), size('\n' + code), 'a comment costs nothing');
  assert.ok(size(code + "\nvar b = 'two';") > size(code) + 10, 'code does');
}
// A control can run without a song. The page lends it live settings on first use.
{
  /**
   * @param {vm.Context} page
   * @returns {page is vm.Context & {
   *   S88Hold: { start(e: {pointerId: number}): {mark: number}, cancel(): void },
   *   S88True: { sounds(t: number): boolean | null },
   *   S88Later: { open(o: {files: string[], run(file: string): void}): void, ran(file: string): boolean }
   * }}
   */
  function ready(page) {
    return !!(page.S88Hold && page.S88True && page.S88Later);
  }
  const w = vm.createContext({ performance, addEventListener() {} });
  w.window = w;
  const run = (/** @type {string} */ file) =>
    vm.runInContext(fs.readFileSync(new URL('../ui/' + file, import.meta.url), 'utf8'), w);
  w.S88Plain = {};
  run('kit/hold.js');
  run('kit/true-lamps.js');
  run('later-index.js');
  run('later.js');
  assert.ok(ready(w));
  w.S88Hold.start({ pointerId: 1 });
  w.S88Hold.cancel();
  assert.equal(w.S88True.sounds(0), null);
  w.S88Later.open({ files: ['surface-kit.js'], run });
  const model = { song: { key: 2 } };
  w.S88 = model;
  w.S88Doc = { mark: () => 5 };
  assert.equal(w.S88Later.ran('surface-kit.js'), false);
  assert.equal(w.S88Hold.start({ pointerId: 2 }).mark, 5);
  w.S88Hold.cancel();
  const plain = w.S88Plain;
  assert.ok(plain && typeof plain === 'object' && 'transformGrid' in plain);
  const grid = plain.transformGrid;
  assert.ok(grid && typeof grid === 'object' && 'key' in grid);
  assert.equal(grid.key, 2);
  model.song = { key: 4 };
  assert.equal(grid.key, 4);
  console.log('ok   controls work alone and follow a change of song on the page');
}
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
{ // a page is of one release: a text that is another is not run, unless somebody is only at work on it
  const mine = 'S88App.v.is = () => 1;', theirs = 'S88App.v.is = () => 2;', row = js => JSON.stringify({ file: 'v.js', lines: 1, hash: hash(js), names: { 'S88App.v.is': 'f' } });
  const page = (build, site, pack) => {
    let told = 0; const errors = [], w = vm.createContext({ S88App: { v: {} }, console: { info: m => errors.push(m) }, location: { href: 'http://x/', protocol: 'http:' }, S88LaterIndex: { shapes: [], order: [], files: [JSON.parse(row(mine))], pack } });
    w.document = { currentScript: { src: 'http://x/later.js' }, documentElement: { dataset: { build } }, head: { append: s => vm.runInContext(s.textContent, w) }, createElement: () => ({ remove() {} }) };
    w.XMLHttpRequest = class { open(_, at) { this.at = at.replace(/.*\//, ''); } send() { this.responseText = site[this.at] || ''; this.status = this.responseText ? 200 : 404; } };
    w.fetch = async at => { const t = site[at.replace(/.*\//, '')]; return { ok: !!t, status: t ? 200 : 404, text: async () => t, arrayBuffer: async () => Buffer.from(t) }; }; w.setTimeout = later; w.TextDecoder = TextDecoder;
    vm.runInContext(fs.readFileSync(new URL('../ui/later.js', import.meta.url), 'utf8'), w); w.S88Later.onNewer = () => { ++told; }; w.S88Later.open(); return { is: () => w.S88App.v.is(), L: w.S88Later, told: () => told, errors };
  };
  const A = '0123456789abcdef', B = 'fedcba9876543210', newer = e => e.newer === true && !!e.part;
  let p = page(A, { 'v.js': mine }); assert.equal(p.is(), 1); assert.equal(p.told(), 0);
  p = page(A, { 'v.js': theirs }); assert.throws(p.is, newer, 'a built page does not run it'); assert.equal(p.told(), 1); assert.equal(p.L.ran('v.js'), false); assert.throws(p.is, newer, 'nor the next time');
  p = page('dev', { 'v.js': theirs, 'later-index.js': row(theirs) + '\n' }); assert.throws(p.is, newer, 'nor one from ui/, where another release is now'); assert.equal(p.told(), 1);
  p = page('dev', { 'v.js': theirs, 'later-index.js': row(mine) + '\n' }); assert.equal(p.is(), 2, 'a file that was only edited runs'); assert.equal(p.told(), 0); assert.equal(p.errors.length, 1);
  // (in the build's one file the texts are without their comments, and each has a sum of its own)
  const pack = js => ({ file: 'parts.js', size: theirs.length, at: { 'v.js': [0, theirs.length, hash(js)] } });
  p = page(A, { 'parts.js': theirs }, pack(theirs)); await p.L.fetch(); assert.equal(p.is(), 2); p = page(A, { 'parts.js': theirs }, pack(mine)); await p.L.fetch(); assert.throws(p.is, newer);
  // whether the site is still of this release
  for (const [build, site, same] of [[A, { 'build.txt': A + '\nparts-1.js\n' }, true], [A, { 'build.txt': B + '\n' }, false], [A, {}, true], ['dev', { 'later-index.js': row(mine) + '\n' }, true], ['dev', { 'later-index.js': row(theirs) + '\n' }, false]]) {
    p = page(build, site); assert.equal(await p.L.same(), same, JSON.stringify(site)); if (same) await p.L.sure(); else await assert.rejects(p.L.sure(), newer);
  }
  p = page(A, {}); await p.L.joins(A); await assert.rejects(p.L.joins(B), newer, 'a room of another release does not open');
  console.log('ok   a page runs nothing of another release, and a file that is only edited runs');
}
{ // what the page's scripts ask for by name is in a script that the page has (a list of files that lost one in a merge says nothing: `S88Automation?.` is only undefined)
  const UI = new URL('../ui/', import.meta.url), makes = new Map(), has = new Set(p.files.map(f => f.file));
  // (in its lists, or in a script that brings it by its name when it is wanted)
  const names = [fs.readFileSync(new URL('index.html', UI), 'utf8'), ...p.files.map(f => fs.readFileSync(new URL(f.file, UI), 'utf8').replace(/\/\/.*$/gm, ''))].join('\n');
  for (const file of fs.readdirSync(UI, { recursive: true }).map(String).filter(f => /^(?!lib\/)[^.]*[^/]*\.js$/.test(f)))
    for (const [, name] of fs.readFileSync(new URL(file, UI), 'utf8').matchAll(/\b(?:window|root|W|self)\.(S88\w+) = /g)) makes.set(name, [...makes.get(name) || [], file]);
  const lost = new Map();
  for (const f of start) for (const [, name] of fs.readFileSync(new URL(f.file, UI), 'utf8').matchAll(/= (?:window|root|W)\.(S88\w+)\b(?!\s*=|\?|\s*[&|]{2})/g)) {
    const from = makes.get(name); if (from && !from.some(x => has.has(x) || new RegExp('[\'"/`]' + x.replace('.', '\\.') + '[?\'"`]').test(names))) lost.set(name, from.join(' or ') + ', for ' + f.file);
  }
  assert.deepEqual([...lost].map(l => l.join(': ')), [], 'the page asks for these and does not load them');
  console.log('ok   what the page asks for by name is in a script that it has');
}
assert.ok(start.length <= MOST.files && bytes <= MOST.bytes, `${start.length} scripts of ${bytes} shipped bytes start with the page, more than ${MOST.files} of ${MOST.bytes}: node tools/later.mjs --report`);
console.log(`ok   ${start.length} scripts, ${bytes} bytes as shipped, start with the page, and ${p.files.length - start.length} wait`);
process.exit(0);
