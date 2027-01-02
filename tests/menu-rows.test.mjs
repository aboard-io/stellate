// EVERY MENU, READ WITH NO PAGE (docs/HIG.md 19): what ui/os/app/menus.js holds, for a song with everything in it. No menu has more than eight
// rows, but a list of values; every row is a command there is; no name is there twice, and no menu holds one row. And the menus of the
// pages that are still written by hand may only get fewer (tools/menus_by_hand.json; --write after moving some).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { boot } from './headless.js';
const H = boot(); await H.ready;
createRequire(import.meta.url)('../ui/mod-table.js');
/** @param {unknown} w @returns {w is MenuTestPage} */
const isPage = w => typeof w === 'object' && w !== null && 'S88Menus' in w;
/** @type {unknown} */
const W = globalThis.window;
assert(isPage(W));
const { S88C: C, S88: M, S88Menus: N, S88App: A } = W;
Object.assign(W, { S88KeptSong: { hasOriginals: true, getSnapshots: async () => [{ ts: 1e12, name: 'ONE', song: {} }, { ts: 2e12, name: 'ONE', song: {} }, { ts: 3e12, name: 'TWO', song: {} }, { ts: 4e12, name: 'TWO', song: {} }] } });
const ok = (/** @type {string} */ s) => console.log('ok   ' + s);
const MOST = 8;
await A.worldReady?.();
C.exec('prog.write', { text: 'C Am F G' });
if (M.song.tracks.length < 3) C.exec('track.add', { mode: 0 });
C.exec('bus.add', {});

/** every menu there is, with the fullest thing each can be for */
const mod = { t: 0, pad: -1, id: 'CUTOFF' }, page = (/** @type {string} */ id) => ({ id, name: id });
/** @type {[string, object][]} */
const SEEN = [
  ['song', { small: true, keymap: 'stellate', keysChanged: true }], ['song', {}], ['view', { view: 'classic' }], ['meter', {}], ['key', {}],
  ['time', { meter: true, key: true, metro: true, start: true, fresh: true }], ['time', {}],
  ['chord', { p: 0, i: 1, k: 0, editor: true }], ['section', { k: 0 }],   ['track.midi', { t: 0 }], ['track.stand', { t: 0 }], ['track.mic', { t: 0 }],
  ['clip', { t: 0, k: 0, from: 0, to: 4, cut: 2, drawn: true, name: 'A' }], ['clip', { t: 0, i: 0, from: 0, to: 4, cut: 2, name: 'A' }], ['clips', { list: [[0, 0], [1, 0]], from: 0, to: 4 }],
  ['rows', { over: [{ id: 'bus0', name: 'A', free: [['bus_level', 'Level'], ['bus_pan', 'Pan']] }, { id: 'master', name: 'Mix', free: [['master', 'Level'], ['x', 'X']] }], snaps: [[1, 'snap-bar'], [0, 'snap-off']], snap: 1 }], ['snap', { snaps: [[1, 'snap-bar'], [0, 'snap-off']], snap: 1 }],
  ['control', { place: 'tracks.0.patch.cut', route: mod, typed: true, back: true, lay: true, line: { on: false }, cc: 3 }], ['control', { place: 'x', cc: -1, typed: true, back: true }],
  ['ensemble', { id: 'mode', picks: [{ value: 'off', label: 'Off' }, { value: 'auto', label: 'Auto' }], now: 'auto' }],
  ['effect.sounds', { where: { t: 0, slot: 0 }, type: 'DELAYLAB', sounds: [{ name: 'Echo', p: [], on: true }, { name: 'Hall', p: [], on: false }] }],
];
M.song.tracks.forEach((_, t) => SEEN.push(['track', { t, rooms: [page('room:face'), page('room:model')] }]));
assert.deepEqual(N.names().filter(n => !SEEN.some(([name]) => name === n)), [], 'a menu that is not looked at here');
/** @type {string[]} */ const bad = []; let rows = 0, most = 0;
/** @param {MenuTestLine[]} list @param {string} path @param {boolean} choice @param {number} deep */
async function look(list, path, choice, deep) {
  const own = list.filter(r => r !== '-'), names = own.map(r => r.name), twice = names.find((n, i) => names.indexOf(n) !== i);
  // (two that share a row are one)
  const tall = own.filter(r => r.pair !== 2).length;
  if (!choice) most = Math.max(most, tall);
  if (!choice && tall > MOST) bad.push(path + ': ' + tall + ' rows');
  if (deep > 3) bad.push(path + ': more than four menus deep');
  if (twice && !choice) bad.push(path + ': "' + twice + '" twice');
  if (deep && !choice && own.length < 2) bad.push(path + ' opens on one row');
  if (list[0] === '-' || list.at(-1) === '-') bad.push(path + ' begins or ends with a line');
  for (const r of own) {
    const at = path + ' > ' + r.name; rows++;
    if (/^[a-z]+(-[a-z0-9]+)+$/.test(r.name)) bad.push(at + ' has no words');
    if (r.rows) await look(await r.rows(), at, r.choice, deep + 1);
    else if (r.run) { const c = C.get(r.run); if (!c) bad.push(at + ': there is no command ' + r.run); else { const not = Object.keys(r.args || {}).filter(k => !(k in c.args) && !(k === 'value' && (c.value || c.prompt))); if (not.length) bad.push(at + ': ' + r.run + ' takes no ' + not); } }
    else if (!r.part) bad.push(at + ' does nothing');
  }
}
for (const [name, at] of SEEN) await look(N.of(name, at), name, name === 'snap' || /^track\./.test(name), 0);
assert.deepEqual(bad, []);
ok(rows + ' rows in ' + N.names().length + ' menus: ' + most + ' at most in one, each a command');

{ // a script reads the same menus
  /** @param {object} args @returns {Promise<{ menus?: string[], rows?: MenuTestTold[] }>} */
  const told = async args => { const got = await C.exec('view.menu', args); assert(typeof got === 'object' && got !== null); return got; };
  assert.deepEqual((await told({ name: 'nothing' })).menus, N.names());
  const first = (await told({ name: 'section', at: { k: 0 } })).rows?.find(r => r.name === 'Move')?.rows?.[0];
  assert.equal(first?.command, 'section.move'); assert.ok(first?.off, 'the first part cannot go earlier');
  ok('view.menu says what is in a menu');
}
{ // and does a row
  const length = N.of('section', { k: 0 }).find(r => r !== '-' && r.name === 'Length'), list = length !== '-' && length?.rows ? await length.rows() : [], two = list.find(r => r !== '-' && r.k === 'bars2');
  assert.ok(two && two !== '-'); N.run(two); assert.equal(M.song.sections[0]?.bars, 2);
  ok('a row does its command');
}
{ // the menus of the pages that are still made by hand
  const file = new URL('../tools/menus_by_hand.json', import.meta.url), ui = new URL('../ui/', import.meta.url).pathname;
  /** @type {Record<string, number>} */ const found = {};
  for (const f of fs.readdirSync(ui, { recursive: true }).map(String)) if (/\.js$/.test(f) && !/^(lib|docs|locales|spl|songs|loops|tutorials|os)\//.test(f) && !/^(later-index|menu-rows)\.js$|^kit\/plain\.js$/.test(f)) {
    const n = (fs.readFileSync(ui + f, 'utf8').match(/(?<![\w.])(?:(?:\w+\.)?(?:P|S88Plain)\.)?menu\((?!at, items)/g) || []).length; if (n) found[f] = n; }
  if (process.argv.includes('--write')) fs.writeFileSync(file, JSON.stringify(found, null, 1) + '\n');
  /** @type {Record<string, number>} */ const allowed = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(Object.entries(found).filter(([f, n]) => n > (allowed[f] || 0)).map(([f, n]) => f + ': ' + n + ', ' + (allowed[f] || 0) + ' allowed'), [], 'a menu written by hand: give its rows in ui/os/app/menus.js and open it with S88MenuRows.open');
  assert.deepEqual(Object.entries(allowed).filter(([f, n]) => (found[f] || 0) < n).map(([f]) => f), [], 'fewer than tools/menus_by_hand.json allows: node tests/menu-rows.test.mjs --write');
  ok('menus still written by hand: ' + Object.values(found).reduce((a, b) => a + b, 0) + ' in ' + Object.keys(found).length + ' files, and no more');
}
process.exit(0);
