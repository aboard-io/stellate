// The documents (ui/docs, ui/doc-cells.js): a file read into prose and cells, what each cell runs after, what a value is
// shown as, and every shipped document in order. That their cells run is tests/browser/docs.mjs. node tests/doc-cells.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { index, libraries } from '../tools/docs_index.mjs';

const { S88DocCells: C, S88Spl } = window, parse = S88Spl.parse, F = '```';
const test = (name, f) => { f(); console.log('ok  ', name); };
const doc = (...cells) => C.read('# T\n\n' + cells.map(c => (Array.isArray(c) ? F + c[0] + '\n' + c[1] : F + 'spl\n' + c) + '\n' + F).join('\n\n'));
const acts = new Map([['beat', 'acts'], ['peek', 'reads']]);
const plan = (...cells) => C.plan(doc(...cells).cells, parse, () => acts);
const needs = (...cells) => plan(...cells).map(p => p.needs);

test('a document is a title, a shelf, headings with addresses, prose and cells', () => {
  const d = C.read('# The title\n\n<!-- Sounds 3 -->\n\nFirst *words* of [another](acid.md#the-room) and `a < b`.\n\n## A part\n\n## A part\n\n' + F + 'spl staff\nsay 1\n' + F + '\n\n' + F + 'repl new\n= c4\n' + F + '\n\n' + F + '\nplain <b>\n' + F + '\n\n- one\n- two\n', 'here');
  assert.deepEqual([d.title, d.group, d.order], ['The title', 'Sounds', 3]);
  assert.deepEqual(d.heads.map(h => h.id), ['a-part', 'a-part-2']);
  assert.deepEqual(d.cells.map(c => [c.lang, c.view, c.fresh, c.id, c.src]), [['spl', 'staff', false, 'cell-1', 'say 1'], ['repl', '', true, 'cell-2', '= c4']]);
  const html = d.blocks.filter(b => b.kind === 'html').map(b => b.html).join('');
  assert.match(html, /<em>words<\/em> of <a href="#\/docs\/acid\/the-room">another<\/a> and <code>a &lt; b<\/code>/); assert.match(html, /<pre>plain &lt;b&gt;<\/pre>/); assert.match(html, /<ul><li>one<\/li><li>two<\/li><\/ul>/);
});
test('no script gets in by a link or by text', () => {
  assert.doesNotMatch(C.inline('[x](javascript:alert(1)) <img src=x onerror=y>'), /<a|<img/);
});
test('a cell edited in the file is another cell, and two the same are told apart', () => {
  const [a, b, c] = doc('say 1', 'say 1', 'say 2').cells.map(x => x.key); assert.notEqual(a, b); assert.notEqual(a, c); assert.equal(doc('say 1').cells[0].key, a);
});
test('a name comes from the nearest cell above that makes it', () => {
  assert.deepEqual(needs('let a = 1', 'let a = 2', 'let b = 5', 'say a'), [[], [], [], [1]]);
  assert.deepEqual(needs('def f(x)\n  return x + k\nend', 'let k = 1\nsay f(2)'), [[], [0]]);
  assert.deepEqual(needs('let a = 1', 'def f(a)\n  return a\nend\nf(3)', 'let a = 4\nsay a'), [[], [], []]); // (its own name is not another's)
});
test('what is needed is needed all the way up', () => {
  assert.deepEqual(needs('let a = 1', 'let b = a', 'let c = 9', 'say b'), [[], [0], [], [0, 1]]);
});
test('a cell that touches the song goes on from the last that changed it, unless it starts one', () => {
  assert.deepEqual(needs('song.init', 'song.bpm value=90', 'say 1 + 1', 'say song.bpm', 'song.init\nsong.bpm value=3', 'song.bpm value=4'), [[], [0], [], [0, 1], [], [4]]);
});
test('a library function that runs commands counts, and only once its library is used', () => {
  const p = plan('song.init', 'use "songs"\nbeat("x")', 'peek()', 'say 2');
  assert.deepEqual(p.map(x => x.needs), [[], [0], [0, 1], []]); assert.deepEqual(p.map(x => x.changes), [true, true, false, false]); assert.deepEqual(p[3].libs, ['songs']);
});
test('an effect block is a change of the song, and a REPL cell goes on from the song', () => {
  assert.deepEqual(needs('song.init', 'effect "E"\n  knob A = 5\n  if A > 1\n    left = 0\n  end\nend', 'design.use', ['repl', '= c4'], ['repl new', '= c4']), [[], [0], [0, 1], [0, 1, 2], []]);
});
test('a cell with a mistake in it keeps its place in the plan', () => {
  assert.deepEqual(needs('let a = 1', 'say a +', 'say a'), [[], [0], [0]]);
});
test('what runs again when a control moves', () => { assert.deepEqual(C.after(plan('let a = 1', 'song.init', 'song.bpm value=a', 'say 3'), 0), [2]); });
test('the last line, when it is a value, is what is shown', () => {
  const run = s => C.facts({ lang: 'spl', src: s }, parse).run;
  assert.equal(run('let a = [1]\na'), 'let a = [1]\nlet it_ = a'); assert.equal(run('1 + 2'), 'let it_ = 1 + 2'); assert.equal(run('say 1'), 'say 1');
});
test('a value is shown as what it is', () => {
  assert.deepEqual([[{ s: 0, n: 60 }], [{ s: 0, n: 3 }], [true, false, false, true], Array(20).fill(0.5), { kind: 'knob', key: 'a' }, 'x', []].map(C.shape), ['notes', 'hits', 'steps', 'wave', 'control', 'value', 'value']);
});
test('the shelf is up to date, and every document has a title, a place, cells and links that lead somewhere', () => {
  const list = index(), at = f => JSON.parse(readFileSync(new URL('../ui/docs/' + f, import.meta.url), 'utf8')), names = new Map(list.map(d => [d.name, d]));
  assert.deepEqual(at('index.json'), list, 'node tools/docs_index.mjs'); assert.deepEqual(at('libraries.json'), libraries(), 'node tools/docs_index.mjs');
  for (const d of list) {
    assert.ok(d.title && d.group && d.order && d.cells, d.name); const text = readFileSync(new URL('../ui/docs/' + d.name + '.md', import.meta.url), 'utf8'), r = C.read(text, d.name);
    for (const c of r.cells) assert.deepEqual(c.odd, [], d.name + ' cell ' + (c.i + 1));
    for (const m of text.matchAll(/\]\(([\w-]+)\.md(?:#([\w-]+))?\)/g)) assert.ok(names.has(m[1]) && (!m[2] || names.get(m[1]).heads.some(h => h.id === m[2])), d.name + ': ' + m[0]);
  }
});
