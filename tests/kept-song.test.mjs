// Each checkpoint opens a fresh page from just the bytes committed so far.
// All clocks agree, including across tabs and a reopen.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { stores } from './song-stores.mjs';

const source = readFileSync(new URL('../ui/kept-song.js', import.meta.url), 'utf8');
const key = 's88_daw_song';
const padding = 'x'.repeat(1000001);
const song = (name = '', big = false) => ({
  name, tracks: [{}], pad: big ? padding : ''
});
/** @typedef {ReturnType<typeof stores>} Stores */
/** @typedef {{put(s: ReturnType<typeof song>): Promise<unknown>, get(): Promise<ReturnType<typeof song>>, startAutosave(get: () => ReturnType<typeof song>): void}} Page */
/** @param {unknown} x @returns {x is Page} */
function isPage(x) {
  return !!x && typeof x === 'object' && 'put' in x && 'get' in x;
}
/** @param {Stores} d */
function tab(d, events = new Map()) {
  const page = runInNewContext(source + ';window.S88KeptSong', {
    ...d, window: {}, setTimeout() {}, clearTimeout() {}, setInterval() {},
    document: { addEventListener() {} }, addEventListener: events.set.bind(events),
    performance: { timeOrigin: 1800000000000, now: () => 1 }
  });
  assert.ok(isPage(page));
  return page;
}
let checks = 0;
/** @param {Stores} d @param {string} expected */
async function crash(d, expected, big = false) {
  const reopened = stores();
  for (const [k, v] of d.local) reopened.local.set(k, v);
  for (const [k, v] of d.disk) reopened.disk.set(k, v);
  const actual = await tab(reopened).get();
  assert.equal(actual.name, expected);
  assert.equal(actual.pad, big ? padding : '');
  assert.deepEqual(structuredClone({ ...actual, pad: '' }), song(expected));
  ++checks;
}
{
  const d = stores();
  d.local.set(key, JSON.stringify(song('original')));
  /** @type {Map<string, () => void>} */
  const events = new Map();
  const first = tab(d, events);
  let current = await first.get();
  first.startAutosave(() => current);
  await tab(d).put(song('edited elsewhere'));
  const hide = events.get('pagehide');
  assert.ok(hide);
  hide();
  await crash(d, 'edited elsewhere');
  current = song('one last change');
  hide();
  await crash(d, 'one last change');
}
const both = [false, true];
// Each save starts, opens a transaction, reads, commits and gets its
// callback. A starts first. Only the open-through-commit intervals on
// the same object store are mutually exclusive.
/** @type {string[]} */
const schedules = [];
function interleave(a = 0, b = 0, path = '') {
  if (a === 5 && b === 5) schedules.push(path);
  if (a < 5 && !(a === 1 && (b === 2 || b === 3)))
    interleave(a + 1, b, path + 'Aa12c'[a]);
  if (a && b < 5 && !(b === 1 && (a === 2 || a === 3)))
    interleave(a, b + 1, path + 'Bb34d'[b]);
}
interleave();
assert.ok(schedules.includes('ABb34a12cd'));
for (const separate of both) for (const firstBig of both) for (const secondBig of both)
for (const failFirst of both) for (const failSecond of both)
for (const plan of schedules) {
  const d = stores(true);
  d.local.set(key, JSON.stringify(song('old')));
  const a = tab(d), b = separate ? tab(d) : a;
  const saved = [true, false, false];
  const check = () => saved[2] ? crash(d, 'two', secondBig)
    : saved[1] ? crash(d, 'one', firstBig) : crash(d, 'old');
  const jobs = [];
  /** @type {Map<number, () => void>} */
  const events = new Map();
  let active = 0, read = false, opened = 0;
  async function stage() {
    assert.ok(active);
    if (!read) {
      const next = d.reads.shift();
      assert.ok(next);
      next();
      read = true;
    } else {
      const commit = d.commits.shift();
      assert.ok(commit);
      const abort = active === 1 ? failFirst : failSecond;
      commit(abort);
      if (!abort) saved[active] = true;
      const fire = d.events.shift();
      assert.ok(fire);
      events.set(active, fire);
      active = 0;
      read = false;
    }
    await check();
  }
  for (const step of plan) {
    if (step === 'A' || step === 'B') {
      const first = step === 'A', big = first ? firstBig : secondBig;
      jobs.push((first ? a : b).put(song(first ? 'one' : 'two', big)));
      saved[first ? 1 : 2] = !big;
    } else if ('1234'.includes(step)) {
      await stage();
      continue;
    } else {
      if (step === 'a' || step === 'b') {
        active = step === 'a' ? 1 : 2;
        const open = d.opens.splice(opened++ ? 0 : active - 1, 1)[0];
        assert.ok(open);
        open();
      } else {
        const fire = events.get(step === 'c' ? 1 : 2);
        assert.ok(fire);
        fire();
      }
    }
    await check();
  }
  await Promise.all(jobs);
  await check();
}
{
  const d = stores(), a = tab(d);
  d.disk.set(key, JSON.stringify(song('legacy')));
  await crash(d, 'legacy');
  d.local.set(key, JSON.stringify(song('local')));
  await crash(d, 'local');
  await a.put(song('big', true));
  await crash(d, 'big', true);
  await tab(d).put(song('tiny'));
  assert.equal(d.disk.has(key), false);
  await crash(d, 'tiny');
  d.stats.full = true;
  await tab(d).put(song('fallback'));
  await crash(d, 'fallback');
}
{
  const d = stores();
  d.local.set(key, JSON.stringify(song('survivor')));
  d.disk.set(key, { rev: '1234', text: '{incomplete' });
  await crash(d, 'survivor');
}
{
  // Stop even within the synchronous part of a small save, including
  // between the revision counter, payload write and removal of old keys.
  const d = stores();
  d.local.set(key, JSON.stringify(song('old')));
  const { setItem, removeItem } = d.localStorage;
  /** @type {Promise<void>[]} */
  const checks = [];
  d.localStorage.setItem = (k, v) => {
    setItem(k, v);
    checks.push(crash(d, k.startsWith(key + ':') ? 'small' : 'old'));
  };
  d.localStorage.removeItem = k => {
    const removed = removeItem(k);
    checks.push(crash(d, 'small'));
    return removed;
  };
  await tab(d).put(song('small'));
  assert.equal(checks.length, 3);
  await Promise.all(checks);
}
console.log(schedules.length, 'schedules,', checks, 'crash and reopen checks');
