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
 * getSnapshots(): Promise<{song: Song}[]>, putSnapshot(s: Song): boolean,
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

// A rejected format is different from a truncated write.
for (const local of both) {
  const d = stores(), raw = JSON.stringify({ ...song('future'), v: 6 });
  const newer = '1800000000001000-a';
  d.local.set(key, JSON.stringify(song('old')));
  if (local) d.local.set(key + ':' + newer, raw);
  else d.disk.set(key, { rev: newer, text: raw });
  const model = {
    /** @type {string | undefined} */
    refusedSong: undefined,
    songInputError: (/** @type {{v:number}} */ s) => s.v > 5,
    refuseSong(/** @type {string} */ text) { this.refusedSong = text; }
  };
  const page = tab(d, new Map(), { S88: model, S88Schema: {
    readSong(s = {v:5}) { if (model.songInputError(s)) throw Error('future'); return s; }
  } });
  assert.equal(await page.get(), null);
  assert.equal(model.refusedSong, raw);
  await page.put(song('edit'));
  assert.equal(d.stats.writes, 0);
}
// Use the real reader. Refusal lasts past accepting a different song, including
// in another tab, and even when a valid document fails during installation.
{
  const loadModule = createRequire(import.meta.url);
  const M = loadModule('../ui/model.js');
  assert.ok(M && typeof M === 'object' && 'songInputError' in M && typeof M.songInputError === 'function');
  const S88Schema = loadModule('../ui/os/doc/schema.js');
  for (const local of both) for (const two of both) for (const full of both) for (const reason of ['schema','tempo','version','broken','false','throw']) {
    const d = stores();
    const raw = reason === 'broken' ? '{partial' : JSON.stringify({
      v: reason === 'version' ? 4 : 5, bpm: reason === 'tempo' ? 5000 : 120, tracks:[{}], note:reason === 'schema' ? 'x'.repeat(2001) : ''
    }, null, 2);
    if (reason === 'schema') assert.equal(M.songInputError(JSON.parse(raw)), '');
    const disk = { rev:'1234-a', text:raw };
    if (local) d.local.set(key,raw);
    else d.disk.set(key,disk);
    d.stats.full = full;
    const stale = tab(d,new Map(),{S88Schema});
    const pages = [];
    for (let n=0; n<(two ? 2 : 1); n++) {
      /** @type {{refusedSong: string | undefined, refuseSong(value:string):void}} */
      const model = {
        refusedSong: undefined,
        refuseSong(value) { this.refusedSong = value; }
      };
      const page = tab(d,new Map(),{S88Schema,S88:model});
      let installs = 0;
      assert.equal(await page.get(() => {
        installs++;
        if (reason === 'throw') throw Error('installation failed');
        return false;
      }),null,reason);
      assert.equal(installs,Number(['false','throw'].includes(reason)));
      assert.equal(page.separate,true);
      assert.equal(model.refusedSong,raw);
      model.refusedSong = undefined;
      pages.push(page);
    }
    for (const [i,page] of pages.entries()) {
      d.stats.full = full || !!i;
      await page.put({...song('edit '+i,!!i), v:5});
    }
    d.stats.full = full;
    const pending = stale.put({ ...song('stale',two), v:5 });
    assert.equal([...d.local.keys()].some(k=>k.startsWith(key+':')),false);
    await pending;
    assert.equal(stale.separate,true);
    assert.equal(d.local.get(key),local ? raw : undefined);
    assert.equal(d.disk.get(key),local ? undefined : disk);
    assert.equal((await tab(d).getSnapshots()).length,pages.length+1);
  }
}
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
