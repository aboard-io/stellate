// Each checkpoint opens a fresh page from just the bytes committed so far.
// --all runs the exhaustive sweep. S88_ENGINE_DIR selects the engine build.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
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
/** @typedef {ReturnType<typeof song> & {v?:number}} Song */
/** @typedef {{
 * put(s: Song): Promise<unknown>, get(install?: (s: Song) => boolean): Promise<Song | null>, separate: boolean,
 * soon(get: () => Song): void, flush(): void, startAutosave(get: () => Song): void,
 * getOriginals(): Promise<string[]>, getSnapshots(): Promise<{song: Song}[]>, putSnapshot(s: Song): boolean,
 * }} Page */
/** @param {unknown} x @returns {x is Page} */
function isPage(x) {
  return !!x && typeof x === 'object' && 'put' in x && 'get' in x;
}
/** @param {Stores} d */
function tab(d, events = new Map(), win = {}, timeOrigin = 1800000000000) {
  const page = runInNewContext(source + ';window.S88KeptSong', {
    ...d,
    window: { S88Schema: { readSong: Object }, requestIdleCallback: queueMicrotask, ...win },
    setTimeout(/** @type {() => void} */ fn, /** @type {number} */ ms) { events.set(ms, fn); return ms; },
    clearTimeout(/** @type {number} */ ms) { events.delete(ms); },
    setInterval(/** @type {() => void} */ fn) { events.set('interval', fn); },
    document: { visibilityState: 'hidden', addEventListener: events.set.bind(events) },
    addEventListener: events.set.bind(events),
    performance: { timeOrigin, now: () => 1 }
  });
  assert.ok(isPage(page));
  return page;
}
/** @param {Stores} d */
function copy(d) {
  const reopened = stores();
  for (const [k, v] of d.local) reopened.local.set(k, v);
  for (const [k, v] of d.disk) reopened.disk.set(k, v);
  return reopened;
}
let checks = 0;
/** @param {Stores} d @param {string} expected */
async function crash(d, expected, big = false) {
  const actual = await tab(copy(d)).get();
  assert.ok(actual);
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
  const loaded = await first.get();
  assert.ok(loaded);
  let current = loaded;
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
// A commits after B starts, or B opens and commits before A opens.
const plans = process.argv.includes('--all') ? schedules : ['Aa1B2b34dc', 'ABb34a12cd'];
for (const plan of plans) assert.ok(schedules.includes(plan));
for (const separate of both) for (const firstBig of both) for (const secondBig of both)
for (const failFirst of both) for (const failSecond of both)
for (const plan of plans) {
  // Both orders across tabs. On a single page, split the orders by size.
  if (!separate && plans !== schedules && plan !== plans[Number(firstBig)]) continue;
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
console.log(plans.length, 'schedules,', checks, 'crash and reopen checks');

const turn = () => new Promise(resolve => setImmediate(resolve));
/** @param {Stores} d */
function complete(d, abort = false) {
  const open = d.opens.shift();
  assert.ok(open);
  open();
  const read = d.reads.shift(), commit = d.commits.shift();
  assert.ok(read && commit);
  read();
  commit(abort);
  const event = d.events.shift();
  assert.ok(event);
  event();
}

// With no shared counter, a page's own late save stays behind its newer
// one, also when another page has saved in between.
{
  const d = stores(true);
  d.stats.full = true;
  const a = tab(d), b = tab(d);
  const saves = [a.put(song('a1', true)), b.put(song('b1', true)), a.put(song('a2', true))];
  const [a1, b1, a2] = d.opens.splice(0, 3);
  assert.ok(a1 && b1 && a2);
  d.opens.push(a2, b1, a1);
  for (let i = 0; i < 3; ++i) complete(d);
  await Promise.all(saves);
  await crash(d, 'b1', true);
}
// The single timer covers enumeration, open and commit. Late work must
// neither change the original nor stop the next edit being kept.
for (const stage of ['list', 'open', 'transaction', 'abort']) {
  const d = stores(true), events = new Map();
  const original = { rev: '1800000000001000-a', text: JSON.stringify(song('master', true)) };
  d.disk.set(key, original);
  if (stage === 'list') {
    Object.assign(d.indexedDB, { databases: () => new Promise(() => {}) });
    d.local.set(key, JSON.stringify(song('older')));
  }
  const page = tab(d, events);
  const reading = page.get();
  if (stage === 'transaction') d.opens.shift()?.();
  if (stage === 'abort') complete(d, true);
  else {
    assert.deepEqual([...events.keys()], [4000]);
    events.get(4000)();
  }
  const got = await reading;
  assert.equal(page.separate, true);
  assert.equal(got?.name, stage === 'list' ? 'older' : undefined);
  if (stage === 'open') {
    d.opens.shift()?.();
    assert.equal(d.stats.closed, 1);
    assert.equal(d.reads.length, 0);
  }
  if (stage === 'transaction') {
    assert.equal(d.stats.aborted, 1);
    assert.equal(d.stats.closed, 1);
  }
  let current = got || song('blank');
  page.startAutosave(() => current);
  events.get('pagehide')();
  assert.equal(d.stats.writes, 0);
  current = song('beside');
  events.get('pagehide')();
  await turn();
  await crash(d, 'master', true);
  const versions = await tab(copy(d)).getSnapshots();
  assert.equal(versions[0]?.song.name, 'beside');
  assert.equal(d.disk.get(key), original);
  if (stage === 'open') {
    d.stats.full = true;
    const saving = page.put(song('beside again', true));
    complete(d);
    assert.equal(await saving, true);
    const recovered = await tab(copy(d)).getSnapshots();
    assert.equal(recovered.length, 1);
    assert.equal(recovered[0]?.song.name, 'beside again');
    await crash(d, 'master', true);
  }
}
{
  const d = stores(true), events = new Map(), page = tab(d, events);
  const edit = song('retry', true);
  const stalled = page.put(edit);
  d.opens.shift()?.();
  d.reads.shift()?.();
  events.get(4000)();
  assert.equal(await stalled, null);
  d.commits.shift()?.(false);
  d.events.shift()?.();
  assert.equal(d.disk.has(key), false);
  const retry = page.put(edit);
  complete(d);
  assert.equal(await retry, true);
  await crash(d, 'retry', true);
}

// A stalled snapshot transaction leaves the earlier list intact.
{
  const d = stores(true), events = new Map(), page = tab(d, events);
  const old = [{ song: JSON.stringify(song('recoverable')), ts: 1 }];
  d.disk.set('s88_daw_snaps', old);
  const edit = song('snapshot');
  assert.ok(page.putSnapshot(edit));
  await turn();
  d.opens.shift()?.();
  events.get(4000)();
  await turn();
  assert.equal(d.disk.get('s88_daw_snaps'), old);
  assert.ok(page.putSnapshot(edit));
  await turn();
  d.reads.shift()?.();
  d.commits.shift()?.(false);
  d.events.shift()?.();
  complete(d);
  const snaps = await tab(copy(d)).getSnapshots();
  assert.equal(snaps[0]?.song.name, 'snapshot');
  assert.equal(snaps[1]?.song.name, 'recoverable');
}

// A blank, demo or restored document can change identity during playback.
for (const name of ['blank', 'river', 'restored']) {
  const d = stores(), events = new Map(), page = tab(d, events);
  if (name === 'restored') d.local.set(key, JSON.stringify(song(name)));
  let current = await page.get() || song(name);
  page.startAutosave(() => current);
  await tab(d).put(song('other'));
  const before = copy(d);
  current = structuredClone(current);
  page.soon(() => current);
  page.flush();
  for (const ev of ['interval', 'visibilitychange', 'pagehide', 'beforeunload']) events.get(ev)();
  await turn();
  assert.deepEqual(d.local, before.local);
  assert.deepEqual(d.disk, before.disk);
  current = song('script');
  page.soon(() => current);
  page.flush();
  await crash(d, 'script');
}

// The read committed before the move. Its completion event arrives after.
{
  const d = stores(true);
  d.local.set(key + ':1800000000001000-a', JSON.stringify(song('small')));
  const reading = tab(d).get();
  d.opens.shift()?.();
  d.reads.shift()?.();
  d.commits.shift()?.(false);
  const late = d.events.shift();
  assert.ok(late);
  const writing = tab(d).put(song('grown', true));
  complete(d);
  await writing;
  assert.equal([...d.local.keys()].some(k => k.startsWith(key + ':')), false);
  late();
  await turn();
  complete(d);
  assert.equal((await reading)?.name, 'grown');
}

// All three pages started before any edit, with clocks running backwards.
for (const full of both) {
  const d = stores();
  d.local.set(key + '_clock', '2000000000000000');
  d.local.set(key + ':2000000000000000-a', JSON.stringify(song('initial')));
  const a = tab(d, new Map(), {}, 2100000000000);
  const b = tab(d), c = tab(d, new Map(), {}, 1700000000000);
  d.stats.full = true;
  await a.put(song('first'));
  await a.put(song('second'));
  assert.equal(await b.put(song('third')), true);
  await crash(d, 'third');
  d.stats.full = full;
  assert.equal(await c.put(song('fourth')), true);
  await crash(d, 'fourth');
}

{
  const d = stores();
  await tab(d).put(song('before', true));
  const storage = d.localStorage;
  const disabled = { ...d, localStorage: {
    ...storage,
    getItem() { throw Error('disabled'); },
    setItem() { throw Error('disabled'); }
  } };
  assert.equal(await tab(disabled).put(song('after')), true);
  await crash(d, 'after');
}

// A late open on the same page cannot take back a committed edit.
{
  const d = stores(true), page = tab(d);
  d.stats.full = true;
  const earlier = page.put(song('earlier')), last = page.put(song('last'));
  d.opens.reverse();
  complete(d);
  complete(d);
  assert.equal(await last, true);
  assert.equal(await earlier, false);
  await crash(d, 'last');
}

// An unreadable store belongs to this visit alone. Even an old FORM2
// marker in either store must not hold up the next two visits.
for (const marked of both) {
  const d = stores(true), events = new Map(), first = tab(d, events);
  d.disk.set(key, { rev: '1800000000001000-a', text: JSON.stringify(song('master')) });
  if (marked) {
    d.disk.set(key + '_apart', true);
    d.local.set(key + '_apart', '1');
  }
  const reading = first.get();
  events.get(4000)();
  assert.equal(await reading, null);
  await first.put(song('beside'));
  d.opens.shift()?.();
  const reopened = copy(d), second = tab(reopened);
  assert.equal((await second.get())?.name, 'master');
  assert.equal(second.separate, false);
  await second.put(song('normal'));
  await crash(reopened, 'normal');
  assert.equal((await tab(reopened).getSnapshots())[0]?.song.name, 'beside');
}

// A rejected format stops the search. Only a broken write permits
// opening the previous song. Exercise the real reader and installer errors.
const loadModule = createRequire(import.meta.url);
const M = loadModule('../ui/model.js');
assert.ok(M && typeof M === 'object' && 'songInputError' in M && typeof M.songInputError === 'function');
const S88Schema = loadModule('../ui/os/doc/schema.js');
const future = ' { "v":6, "name":"Été 🎹", "tracks":[{}] }\r\n';
const archive = key + '_originals';
/** @param {Stores} d */
function visit(d) {
  const model = {
    /** @type {string | undefined} */
    refusedSong: undefined,
    refuseSong(/** @type {string} */ value) { this.refusedSong = value; },
    acceptSong() { this.refusedSong = undefined; }
  };
  return { page: tab(d, new Map(), { S88Schema, S88: model }), model };
}
const daw = readFileSync(new URL('../ui/daw.js', import.meta.url), 'utf8');
const startup = daw.slice(daw.indexOf('  const store = window.S88KeptSong'), daw.indexOf('  G = window.S88DawSettings'));
const files = ['os/app/song-files.js', 'daw-files.js'].map(f => readFileSync(new URL('../ui/' + f, import.meta.url), 'utf8')).join(';\n');
/** the song's menu hands it over, by the command song.original @param {Page} page @param {string} raw */
async function exportOriginal(page, raw) {
  let saved;
  /** @type {Map<string, { run(c: object, a: object): Promise<unknown> }>} */
  const commands = new Map();
  const win = {
    S88: {}, S88KeptSong: page, S88L10n: { t: String }, S88App: { capture: { fresh: () => false } }, S88Host: { say() {} },
    S88C: { defs(_scope = '', list = []) { for (const c of list) commands.set(c.id, c); }, exec: (id = '', a = {}) => commands.get(id)?.run({}, a) },
    S88L: { downloadsCapability() {}, exportFile(_name = '', bytes = new Uint8Array()) { saved = bytes; return { ok: true }; } },
  };
  const originals = runInNewContext(files + ';window.S88DawFiles.originals', {
    window: win, innerWidth: 1600, TextEncoder, addEventListener() {}
  });
  await originals({ say() {} }, {});
  assert.deepEqual(saved, new TextEncoder().encode(raw));
}
for (const local of both) for (const full of both) for (const reason of ['schema','tempo','version','broken','false','throw']) {
  const d = stores();
  const raw = reason === 'broken' ? '{partial' : reason === 'version' ? future : JSON.stringify({
    v: 5, bpm: reason === 'tempo' ? 5000 : 120, tracks:[{}], note:reason === 'schema' ? 'x'.repeat(2001) : ''
  }, null, 2);
  if (reason === 'schema') assert.equal(M.songInputError(JSON.parse(raw)), '');
  if (reason === 'version') d.local.set(key, JSON.stringify({...song('old'),v:5}));
  if (local) d.local.set(key + ':1800000000001000-a', raw);
  else d.disk.set(key, { rev:'1800000000001000-a', text:raw });
  d.stats.full = full;
  const { page, model } = visit(d);
  let installs = 0;
  /** @type {Song} */
  let current = song('initial');
  const blank = { ...song('blank'), v:5 };
  await runInNewContext('(async () => {' + startup + '})()', {
    window: { S88KeptSong: page, S88Daw: {}, S88Drawers: { ready() {} } },
    M:model, URLSearchParams, location:{search:''}, blank:()=>blank,
    C: { exec(_id = '', {song: s, giveUp} = {song:blank, giveUp:false}) {
      if (s === blank) { current = s; if (giveUp) model.acceptSong(); return true; }
      installs++;
      if (reason === 'throw') throw Error('installation failed');
      return false;
    } }
  });
  assert.equal(installs, Number(['false','throw'].includes(reason)));
  assert.equal(current, blank);
  assert.equal(model.refusedSong, undefined);
  assert.equal(page.separate, false);
  page.startAutosave(() => current);
  current = { ...song('edited'), v:5 };
  await page.put(current);
  const later = visit(copy(d)).page;
  assert.equal((await later.get())?.name, 'edited');
  assert.deepEqual(Array.from(await later.getOriginals()), [raw]);
  await exportOriginal(later, raw);
}

// A transaction abort cannot authorize cleanup. Check both the verified
// local fallback and a page with nowhere to put the original.
for (const local of both) for (const full of both) {
  const d = stores(true), { page, model } = visit(d);
  d.stats.full = full;
  if (local) d.local.set(key, future);
  else d.disk.set(key, future);
  const reading = page.get();
  complete(d);
  await turn();
  complete(d, true);
  assert.equal(await reading, null);
  assert.equal(page.separate, full);
  assert.equal(d.local.has(key), local && full);
  assert.equal(d.disk.get(key), local ? undefined : future);
  assert.equal(d.disk.has(archive), false);
  model.acceptSong();
  const saving = page.put({...song('new'),v:5});
  complete(d);
  await saving;
  const reopened = copy(d), next = visit(reopened);
  if (full) {
    assert.equal((await next.page.getSnapshots())[0]?.song.name, 'new');
    assert.equal(await next.page.get(), null);
    assert.equal(next.page.separate, false);
    next.model.acceptSong();
    await next.page.put({...song('retry'),v:5});
    assert.equal((await visit(reopened).page.get())?.name, 'retry');
  } else {
    assert.equal((await next.page.get())?.name, 'new');
    assert.equal([...d.local.values()].filter(x => x === future).length, 1);
    reopened.local.set(key + ':9999999999999999-a', future);
    assert.equal(await visit(reopened).page.get(), null);
    assert.equal(reopened.disk.has(archive), false);
  }
  assert.deepEqual(Array.from(await next.page.getOriginals()).filter(x => x === future), [future]);
}

// A successful request with no readable copy cannot retire the source.
{
  const d = stores(), { page } = visit(d);
  d.stats.ignorePut = archive;
  d.stats.full = true;
  d.disk.set(key, future);
  assert.equal(await page.get(), null);
  assert.ok(page.separate);
  assert.equal(d.disk.get(key), future);
  assert.ok(!d.disk.has(archive));
}

// Local storage that pretends to succeed must not authorize a move.
{
  const d = stores(true), { page } = visit(d);
  d.local.set(key, future);
  d.localStorage.setItem = () => {};
  const reading = page.get();
  complete(d);
  await turn();
  complete(d, true);
  await reading;
  assert.ok(page.separate);
  assert.equal(d.local.get(key), future);
  assert.ok(!d.disk.has(archive));
}

// Do not delete a different revision that won the race to disk.
{
  const d = stores(true), { page } = visit(d);
  const valid = JSON.stringify({...song('valid'),v:5});
  d.disk.set(key, valid);
  const reading = page.get(() => false);
  complete(d);
  await turn();
  const replacement = {rev:'1800000000001000-b', text:JSON.stringify({...song('other'),v:5})};
  d.disk.set(key, replacement);
  complete(d);
  await reading;
  assert.equal(d.disk.get(key), replacement);
  assert.deepEqual(structuredClone(d.disk.get(archive)), [valid]);
}

// A crash can leave an older unreadable copy under the current one.
// No save should get stuck behind it, including when both are refused.
for (const valid of both) {
  const d = stores();
  d.local.set(key, future);
  const raw = valid ? JSON.stringify({...song('current'), v:5}) : '{partial';
  d.disk.set(key, { rev:'1800000000001000-a', text:raw });
  const { page, model } = visit(d);
  assert.equal((await page.get())?.name, valid ? 'current' : undefined);
  model.acceptSong();
  await page.put({...song('next'), v:5});
  assert.equal((await visit(d).page.get())?.name,'next');
  assert.deepEqual(new Set(await page.getOriginals()), new Set(valid ? [future] : [future,raw]));
}

// A deadline after commit cannot cause a second copy in local storage.
{
  const d = stores(true), events = new Map(), page = tab(d, events, { S88Schema });
  d.disk.set(key, future);
  const reading = page.get();
  complete(d);
  await turn();
  d.opens.shift()?.();
  d.reads.shift()?.();
  d.commits.shift()?.(false);
  events.get(4000)();
  await reading;
  d.events.shift()?.();
  assert.deepEqual(structuredClone(d.disk.get(archive)), [future]);
  assert.ok(![...d.local.values()].includes(future));
}

// An old tab has already begun saving when an unfamiliar copy appears.
for (const big of both) {
  const d = stores(true), stale = visit(d).page;
  const saving = stale.put({...song('stale', big),v:5});
  d.disk.set(key, { rev:'', text:future });
  complete(d);
  await saving;
  assert.ok(stale.separate);
  assert.deepEqual(d.disk.get(key), { rev:'', text:future });
  const next = visit(copy(d));
  await next.page.get();
  assert.equal(next.page.separate, false);
  assert.deepEqual(Array.from(await next.page.getOriginals()), [future]);
}

// Both pages read the same bytes. Interleave their moves, including a
// completion delivered after the other page has already committed.
let moves = 0;
for (const local of both) for (const plan of plans) {
  const d = stores(true);
  const disk = { rev:'1800000000001000-a', text:future };
  if (local) d.local.set(key,future);
  else d.disk.set(key,disk);
  const a = visit(d), b = visit(d);
  const jobs = [a.page.get(), b.page.get()];
  // Hold both read completions. A and B start their moves when delivered.
  for (let i = 0; i < 2; i++) {
    d.opens.shift()?.();
    d.reads.shift()?.();
    d.commits.shift()?.(false);
  }
  const starts = d.events.splice(0);
  /** @type {Map<string, (() => void) | undefined>} */
  const opens = new Map();
  /** @type {Map<string, () => void>} */
  const callbacks = new Map();
  for (const step of plan) {
    if (step === 'A' || step === 'B') {
      starts[step === 'A' ? 0 : 1]?.();
      await turn();
      opens.set(step.toLowerCase(), d.opens.shift());
    } else if (step === 'a' || step === 'b') {
      const open = opens.get(step);
      assert.ok(open);
      open();
    } else if ('13'.includes(step)) {
      const read = d.reads.shift();
      assert.ok(read);
      read();
    } else if ('24'.includes(step)) {
      const commit = d.commits.shift();
      assert.ok(commit);
      commit(false);
      const fire = d.events.shift();
      assert.ok(fire);
      callbacks.set(step === '2' ? 'c' : 'd', fire);
    } else if ('cd'.includes(step)) {
      const fire = callbacks.get(step);
      assert.ok(fire);
      fire();
      await turn();
    }
    const stopped = copy(d);
    if (stopped.disk.has(archive)) assert.deepEqual(structuredClone(stopped.disk.get(archive)), [future]);
    else assert.equal(local ? stopped.local.get(key) : stopped.disk.get(key), local ? future : disk);
    const resumed = visit(stopped);
    await resumed.page.get();
    assert.equal(resumed.page.separate, false);
    resumed.model.acceptSong();
    await resumed.page.put({...song('after crash'),v:5});
    assert.equal((await visit(stopped).page.get())?.name, 'after crash');
    assert.deepEqual(Array.from(await visit(stopped).page.getOriginals()), [future]);
    moves++;
  }
  await Promise.all(jobs);
  assert.deepEqual(structuredClone(d.disk.get(archive)), [future]);
  assert.ok(!d.disk.has(key) && !d.local.has(key));
}
console.log(moves, 'move checkpoints');
console.log('Deadlines, recovery, untouched pages, store moves, clocks, import and refusal passed');

// Exercise the real worklet while the staging buffer and a large document
// are both live. The card itself fits, but publishing it would fail.
{
  const ui = new URL('../ui/', import.meta.url);
  const base = resolve(process.env.S88_ENGINE_DIR || ui.pathname, 's88engine');
  const factory = createRequire(import.meta.url)(base + '.js');
  assert.ok(typeof factory === 'function');
  const m = await factory({ wasmBinary: readFileSync(base + '.wasm') });
  m._s88_init(48000, 128);
  m._s88_heap_top(64 * 1024 ** 2);
  const s = JSON.parse(readFileSync(new URL('songs/init.json', ui), 'utf8'));
  const ops = s.tracks[2].patch.ops;
  Object.assign(ops[0], { type: 'SAMPLE', sample: 'ANN LADIES AND GENTLEMEN', level: 100 });
  for (const op of ops.slice(1)) op.type = 'OFF';
  for (const t of s.tracks) t.patterns = Array.from({ length: 16 }, (_, i) => ({
    name: 'P' + i, len: 64,
    notes: Array.from({ length: 64 }, (_, k) => ({ s: k, n: 60, v: 100, l: 1 }))
  }));
  /** @param {string} text */
  function str(text) {
    const n = m.lengthBytesUTF8(text) + 1, p = m._malloc(n);
    m.stringToUTF8(text, p, n);
    return p;
  }
  const cmd = str('setSong'), args = str(JSON.stringify([JSON.stringify(s)]));
  assert.ok(JSON.parse(m.UTF8ToString(m._s88_call(cmd, args))));
  m._free(cmd);
  m._free(args);
  m._s88_process(128);
  const bin = readFileSync(new URL('cards/archive.bin', ui));
  const json = readFileSync(new URL('cards/archive.json', ui), 'utf8');
  const held = [], block = 64 * 1024;
  for (let p = m._malloc(block); p; p = m._malloc(block)) held.push(p);
  const release = Math.ceil((5500 * 1024 + bin.length) / block);
  assert.ok(held.length >= release);
  for (let i = 0; i < release; ++i) m._free(held.pop());
  let reply = '';
  runInNewContext(readFileSync(new URL('worklet.js', ui), 'utf8'), {
    AudioWorkletProcessor: class {},
    /** @param {string} _name @param {{prototype: object}} Processor */
    registerProcessor(_name, Processor) {
      const worker = Object.create(Processor.prototype);
      worker.m = m;
      worker.port = { postMessage(/** @type {{type:string, json:string}} */ msg) {
        if (msg.type === 'result') reply = msg.json;
      } };
      worker.handle({ type: 'card', name: 'ARCHIVE', json, bytes: Uint8Array.from(bin).buffer });
    }
  });
  for (const p of held) m._free(p);
  const result = JSON.parse(reply);
  assert.equal(result.in, false);
  // The packaged engine predates the memory diagnostic. Verify it on
  // the source build, without replacing the release binaries.
  if (process.env.S88_ENGINE_DIR) {
    assert.equal(result.error, 'memory');
    const status = JSON.parse(m.UTF8ToString(m._s88_status(0)));
    assert.ok(status.left.some((/** @type {{what:string}} */ x) => x.what === 'ARCHIVE'));
  }
  console.log('Capped worklet refused ARCHIVE', result.error || '(packaged engine)');
}
// What is said before there is a page waits for it, and does not stop the opening.
{
  const home = readFileSync(new URL('../ui/home.js', import.meta.url), 'utf8');
  const line = home.match(/^  say: .*$/m)?.[0];
  assert.ok(line);
  /** @type {string[]} */
  const heard = [];
  const page = { say(text = '') { heard.push(text); } };
  /** @type {{ page?: typeof page }} */
  const at = {};
  let open = () => {};
  const opened = new Promise(done => { open = () => done(undefined); });
  runInNewContext('({' + line + '}).say("kept apart")', { g: () => at.page, window: { S88Loading: { opened } } });
  assert.deepEqual(heard, []);
  at.page = page;
  open();
  await turn();
  assert.deepEqual(heard, ['kept apart']);
}
