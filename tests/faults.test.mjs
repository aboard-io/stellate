// What is said of a fault (ui/faults.js), without a browser: what is left out of it, a stack as each browser writes it, every file
// of the program with a part it belongs to, and the lines of a joined file as those of ui/ (tools/targets/web-bundle.mjs).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { linesOf } from '../tools/targets/web-bundle.mjs';

const UI = path.join(import.meta.dirname, '../ui'), AT = 'https://music.example/app/';
const read = f => fs.readFileSync(path.join(UI, f), 'utf8');
/** the reporter in a page of its own @param {any} [song] */
function page(song, hash = '') {
  const said = [], kept = new Map(), w = { console: { error: t => said.push(t), warn: t => said.push(t) }, setTimeout, clearTimeout, URL, Date, Promise,
    performance: { now: () => 0, getEntriesByType: () => [], getEntriesByName: () => [] }, addEventListener() {}, navigator: { userAgent: 'Mozilla/5.0 (Macintosh) Version/27.0 Safari/605.1.15' },
    location: { hash, href: AT, pathname: '/app/' }, sessionStorage: { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k) },
    document: { currentScript: { src: AT + 'faults.js' }, documentElement: { dataset: { made: '109 a1b2c3d' } }, querySelector: () => null },
    fetch: async () => ({ ok: true, json: async () => JSON.parse(read('faults.json')) }), S88: song && { song } };
  w.globalThis = w; vm.runInNewContext(read('faults.js'), vm.createContext(w));
  const F = w.S88Faults;
  F.use({ song });
  return { F, said, w };
}

test('what is private is left out', () => {
  const { F } = page({ name: 'Letter to Ann', tracks: [{ name: 'Kick' }], words: { text: 'the long road home\nand back' } });
  for (const [from, to] of [
    ['undefined is not an object (evaluating \'data.len\')', 'undefined is not an object (evaluating \'data.len\')'],
    ['Cannot read properties of undefined (reading \'len\')', 'Cannot read properties of undefined (reading \'len\')'],
    ['Letter to Ann could not be opened', '… could not be opened'], ['no words for the long road home', 'no words for …'],
    ['GET https://music.example/app/cards/gm.json?key=9 gave 404', 'GET ui/cards/gm.json gave 404'], ['asked https://10.0.0.7:88/x?token=abc', 'asked (an address)'],
    ['no file /Users/someone/Songs/a.spl', 'no file (a path)'], ['from someone@example.com', 'from (an address)'],
    ['the key ghp_abcdefghij12345', 'the key (…)'], ['Unexpected token in "my own words"', 'Unexpected token in "…"'],
  ]) assert.equal(F.clean(from), to);
});

test('a stack as each browser writes it', () => {
  const { F } = page(), short = s => JSON.parse(JSON.stringify(F.frames(s))).map(f => [f.name, f.url.replace(AT, ''), f.line, f.col]);
  assert.deepEqual(short(`TypeError: x\n    at draw (${AT}a.js:3:4)\n    at async Object.run (${AT}b.js?v=1:5:6)\n    at ${AT}c.js:7:8\n    at Array.forEach (<anonymous>)`),
    [['draw', 'a.js', 3, 4], ['run', 'b.js?v=1', 5, 6], ['', 'c.js', 7, 8], ['forEach', '<anonymous>', 0, 0]]);
  assert.deepEqual(short(`draw@${AT}a.js:3:4\n@${AT}c.js:7:8\nforEach@[native code]\nglobal code@${AT}c.js:9:1`),
    [['draw', 'a.js', 3, 4], ['', 'c.js', 7, 8], ['forEach', '[native code]', 0, 0], ['global code', 'c.js', 9, 1]]);
});

test('one block, then a count, and nothing private in it', async () => {
  const { F, said } = page({ name: 'Letter to Ann' }, '#lab:stoats/in'), e = new TypeError('no Letter to Ann');
  e.stack = `draw@${AT}stoats-stage.js:143:58\nforEach@[native code]\ntick@${AT}stoats.js:241:9`;
  F.did('song.play'); F.error('', e); await F.ready();
  assert.match(said[0], /^STELLATE {2}fault in Stoats\nTypeError: no …\nat draw, ui\/stoats-stage\.js:143:58\nfrom forEach; tick, ui\/stoats\.js:241:9\nwhile: song\.play, 0\.1 s before; not playing {4}address #lab:stoats\/in {4}build 109 a1b2c3d {4}Safari 27$/);
  F.error('', e); assert.equal(said.length, 1);
  for (let i = 0; i < 40; ++i) { const x = new TypeError('no Letter to Ann'); x.stack = e.stack; F.error('', x); }
  assert.equal(said.length, 1); assert.match(F.list[0], /\nagain, 40 times$/);
});

test('an address says where, and neither a song nor a name of one\'s own', async () => {
  for (const [hash, is] of [['#t8.sound', '#t8.sound'], ['#s=N4IgZglgNgpg', '#s=…'], ['#mine:song/Letter to Ann', '#mine:song/…']]) {
    const { F, said } = page(null, hash); F.error('x', new Error('y')); await F.ready();
    assert(said[0].includes('address ' + is + '    '), said[0]);
  }
});

test('every script of ours belongs to a part that has a name', () => {
  const { parts, shared } = JSON.parse(read('faults.json')), all = [...parts.map(p => p[0]), ...shared].map(r => new RegExp(r)), none = [];
  for (const e of fs.readdirSync(UI, { withFileTypes: true })) if (e.isFile() && /\.m?js$/.test(e.name) && !/^s88|\.min\.js$/.test(e.name) && !all.some(r => r.test(e.name))) none.push(e.name);
  assert.deepEqual(none, [], 'say in ui/faults.json which part each is');
});

test('the lines of a joined file', () => {
  assert.deepEqual(linesOf("'use strict';\n/* a.js */\none\ntwo\n/* kit/b.js */\nthree\n$part.push((() => { // lib/c.mjs\nfour"),
    [[3, 'a.js', 1], [6, 'kit/b.js', 1], [8, 'lib/c.mjs', 1]]);
});
