// THE SONG AS IT WAS LEFT: kept in this browser a moment after each change, and opened again with the page (ui/daw.js). A song too
// large for the page's small store goes in its large one.
// Defines window.S88KeptSong:
//   put(song)                       keep it, now. Nothing is done when that song, or its text, is what is kept already
//   soon(getSong, busy)             keep it a moment after the last change, when the page is at rest and BUSY() is not so
//   flush()                         keep now what SOON has yet to keep
//   textOf(song)                    its text, the same as JSON.stringify gives. Only the parts that are new since the last time are read
//   async get(install?)             the checked song, or null if reading or installing it failed
//   async getOriginals()            exact texts refused here or kept for later export
//   putSnapshot(song, meta)         append a rolling crash-recovery snapshot (up to 8, deduplicated)
//   async getSnapshots()            list saved snapshots, newest first
//   clearSnapshots()                remove saved snapshots
//   startAutosave(getSong, ms, getMeta)  periodic crash-proof autosave + beforeunload/pagehide flush; returns stop()
//   stopAutosave()                  stop active autosave timer/listeners
(function () {
'use strict';
const KEY = 's88_daw_song', SNAP_KEY = 's88_daw_snaps', MAX_SNAPS = 8;
/** @type {{get(k:string):string|null, set(k:string,v:string):boolean, drop(k:string):void}} */
const small = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  drop(k) { try { localStorage.removeItem(k); } catch { /* no store */ } }
};
// null means empty. Failure at any stage leaves the contents unknown.
const FAILED = Symbol();
const DB = 'stellate_song', STORE = 'song';
/**
 * @template T
 * @param {string} name
 * @param {string} store
 * @param {IDBTransactionMode} mode
 * @param {(q: IDBObjectStore) => {result: T, done?: () => void}} request it, and what to do once it is on the disk
 * @param {() => void} [expired]
 * @returns {Promise<T | null | typeof FAILED>}
 */
function large(name, store, mode, request, make = false, expired) {
  return new Promise(resolve => {
    /** @type {IDBTransaction | undefined} */
    let tx;
    let finished = false;
    /** @param {T | null | typeof FAILED} result */
    function finish(result) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (result === FAILED) {
        try { tx?.abort(); } catch { /* already finished */ }
      }
      resolve(result);
    }
    const fail = () => finish(FAILED);
    const timer = setTimeout(() => { expired?.(); fail(); }, 4000);
    async function open() {
      if (!make && indexedDB.databases) {
        const list = await indexedDB.databases();
        if (!list.some(d => d.name === name)) return finish(null);
      }
      if (finished) return;
      const r = indexedDB.open(name, 1);
      r.onerror = fail;
      r.onupgradeneeded = () => {
        if (finished) r.transaction?.abort();
        else r.result.createObjectStore(store);
      };
      r.onsuccess = () => {
        const db = r.result;
        try {
          if (finished) return;
          tx = db.transaction(store, mode, { durability: 'strict' });
          tx.onerror = tx.onabort = fail;
          const q = request(tx.objectStore(store));
          tx.oncomplete = () => {
            if ('done' in q) q.done?.();
            finish(q.result ?? null);
          };
        } catch { fail(); }
        finally { db.close(); } // closes after outstanding transactions
      };
    }
    open().catch(fail);
  });
}
/** @param {unknown} raw */
function song(raw) {
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return window.S88Schema.readSong(parsed);
  } catch { return null; }
}
// ---- the text of a song. A part that has not changed is the same object as before (ui/os/doc/ops.js), and so is its text: after one
// change one track is read, however long the song is
/** @type {WeakMap<object, { text: string, hash: string }>} */ const parts = new WeakMap();
const partOf = v => {
  let p = parts.get(v);
  if (!p) { const text = JSON.stringify(v); parts.set(v, p = { text, hash: hashStr(text) }); }
  return p;
};
const isObject = v => v !== null && typeof v === 'object';
/** the things in a song whose texts are kept: the items of its lists, and its other objects */
const partsOf = s => Object.values(s).flatMap(v => Array.isArray(v) ? v.filter(isObject) : isObject(v) ? [v] : []);
/** of the last song: its text, and a number for it */ let last = { song: null, text: '', hash: '' };
function read(s) {
  if (last.song === s) return last;
  const fields = [], marks = [];
  const part = v => {
    if (!isObject(v)) { const text = JSON.stringify(v); marks.push(text); return text; }
    const p = partOf(v); marks.push(p.hash); return p.text;
  };
  for (const [k, v] of Object.entries(s)) {
    if (v === undefined) continue;
    marks.push(k);
    fields.push(JSON.stringify(k) + ':' + (Array.isArray(v) ? '[' + v.map(x => part(x) ?? 'null').join() + ']' : part(v)));
  }
  return last = { song: s, text: '{' + fields.join() + '}', hash: hashStr(marks.join()) };
}
const textOf = s => read(s).text;
const hashStr = s => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; ++i) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
// A local entry is immutable. Removing an old entry after a commit can
// never remove another tab's save, even if it writes during cleanup.
const PREFIX = KEY + ':', CLOCK = KEY + '_clock';
const page = Math.random().toString(36).slice(2);
let tick = 0, serial = 0;
/** @param {string} rev */
function observe(rev) {
  tick = Math.max(tick, parseInt(rev, 10) || 0);
}
function revision() {
  for (const { rev } of localCopies()) observe(rev);
  // Without a writable counter, serialize in the large store between
  // this tick and the next. A later small save still outranks it.
  let shared = false;
  try {
    tick = Math.max(tick, Number(localStorage.getItem(CLOCK)) || 0);
    localStorage.setItem(CLOCK, String(tick + 1));
    ++tick;
    shared = true;
  } catch { /* full or disabled */ }
  const base = String(tick).padStart(16, '0') + (shared ? '-' : '~');
  const rev = base + page + '-' + String(++serial).padStart(10, '0');
  return { base, rev, shared };
}
/** @param {string} prefix */
function keys(prefix) {
  const found = [];
  try {
    for (let i = 0; i < localStorage.length; ++i) {
      const key = localStorage.key(i);
      if (key?.startsWith(prefix)) found.push(key);
    }
  } catch { /* Storage is unavailable. */ }
  return found;
}
function localCopies() {
  const entries = keys(PREFIX).map(key => ({ key, rev: key.slice(PREFIX.length) }));
  if (small.get(KEY) != null) entries.push({ key: KEY, rev: '' });
  return entries;
}
/** @param {string} rev */
function discardOlder(rev) {
  for (const entry of localCopies()) if (entry.rev < rev) {
    const text = small.get(entry.key);
    if (text != null && replaceable(text)) small.drop(entry.key);
  }
}
// Originals are independent of the rolling snapshots. Only fetch their
// contents for a refusal or when someone asks to save one.
const ORIGINALS = KEY + '_originals', LOCAL_ORIGINAL = ORIGINALS + ':';
let onDisk = false;
/** @type {string | undefined} */
let refusedHere;
function localOriginals() {
  return keys(LOCAL_ORIGINAL).flatMap(k => small.get(k) ?? []);
}
/** @returns {Promise<string[]>} */
async function getOriginals() {
  const list = await large(DB, STORE, 'readonly', q => q.get(ORIGINALS));
  const all = new Set(localOriginals());
  if (Array.isArray(list)) for (const text of list) all.add(text);
  if (refusedHere !== undefined) all.add(refusedHere);
  return [...all];
}
/** @param {string} text */
function localOriginal(text) {
  if (text.length > 1000000) return false;
  if (localOriginals().includes(text)) return true;
  const key = LOCAL_ORIGINAL + page + '-' + ++serial;
  return small.set(key, text) && small.get(key) === text;
}
// Compare again in the write transaction. A different tab may already
// have moved this copy or replaced it with a newer song.
/** @param {string | null} key @param {string} rev @param {string} text */
async function moveOriginal(key, rev, text) {
  if (separate) return;
  let wrote = false, timedOut = false;
  const saved = await large(DB, STORE, 'readwrite', q => {
    const current = q.get(KEY), originals = q.get(ORIGINALS);
    const answer = { result: false };
    function verified() {
      const prior = current.result;
      if (key === null && (prior?.rev || '') === rev && (prior?.text ?? prior) === text) q.delete(KEY);
      answer.result = true;
    }
    originals.onsuccess = () => {
      const list = originals.result ?? [];
      if (!Array.isArray(list)) return;
      if (list.includes(text) || localOriginals().includes(text)) return verified();
      q.put([text, ...list], ORIGINALS);
      wrote = true;
      const check = q.get(ORIGINALS);
      check.onsuccess = () => {
        if (Array.isArray(check.result) && check.result[0] === text) verified();
        else q.transaction.abort();
      };
    };
    return answer;
  }, true, () => { timedOut = true; });
  // A timeout can fall between commit and delivery. In that case leave
  // cleanup to the next visit instead of making a second copy.
  if (saved === true) onDisk = true;
  else if ((wrote && timedOut) || !localOriginal(text)) {
    separate = true;
    return;
  }
  // Local revisions are immutable. A crash before this point leaves
  // the source intact and the next visit deduplicates the copy.
  if (key !== null && small.get(key) === text) small.drop(key);
}
// A tab that missed the refusal must check the actual disk record in
// save() and every local copy before removing it. A verified local
// fallback can still have its source on disk after an aborted move.
/** @type {string | undefined} */ let knownText;
/** @param {unknown} text */
function replaceable(text) {
  if (text != null && text !== knownText && !song(text) &&
      !(typeof text === 'string' && localOriginals().includes(text))) separate = true;
  return !separate;
}
// IndexedDB serializes readwrite transactions across connections. Check
// the revision inside that transaction, even if the opens finish backwards.
let committed = 0; // this page's newest save that is in: an earlier one that comes late is not
/** @param {ReturnType<typeof revision>} stamp @param {string | null} text */
function save({ base, rev, shared }, text) {
  const mine = Number(rev.slice(-10));
  return large(DB, STORE, 'readwrite', q => {
    const read = q.get(KEY), answer = { result: false, done() { if (answer.result) committed = Math.max(committed, mine); } };
    read.onsuccess = () => {
      const prior = read.result?.rev || '';
      observe(prior);
      if (!replaceable(read.result?.text ?? read.result)) return;
      if (mine < committed) return;
      if (localCopies().some(x => x.rev > rev)) return;
      // An unwritable counter may lag a committed disk save. Only a
      // shared ticket or this page's own serial proves we arrived late.
      if (prior >= rev) {
        const clock = Number(small.get(CLOCK)) || 0;
        if (prior.startsWith(base + page + '-')) return;
        if ((shared || !prior.startsWith(base)) && parseInt(prior, 10) <= clock) return;
      }
      if (text === null) {
        if (read.result != null) q.delete(KEY);
      } else q.put({ rev, text }, KEY);
      answer.result = true;
    };
    return answer;
  }, text !== null);
}
// A page that could not read the original keeps its own copy under
// Previous versions. It never participates in main-song cleanup.
const BESIDE = 's88_daw_recovery';
let separate = false;
/** @param {string} text */
async function beside(text) {
  const entry = { page, serial: ++serial, ts: Date.now(), song: text };
  if (small.set(BESIDE + ':' + page, JSON.stringify(entry))) return true;
  return updateList(BESIDE, list => {
    if (list.some(x => x.page === page && (x.serial || 0) > entry.serial)) return list;
    return [entry, ...list.filter(x => x.page !== page)];
  });
}
/** @param {string} text */
async function keep(text) {
  if (separate || localCopies().some(x => !replaceable(small.get(x.key)))) return beside(text);
  const stamp = revision(), { rev } = stamp;
  if (stamp.shared && text.length <= 1000000 && small.set(PREFIX + rev, text)) {
    knownText = text;
    const done = await save(stamp, null);
    if (separate) {
      small.drop(PREFIX + rev);
      return beside(text);
    }
    if (done !== FAILED) discardOlder(rev);
    return done !== false;
  }
  const done = await save(stamp, text);
  if (separate) return beside(text);
  if (done === true) { knownText = text; discardOlder(rev); }
  return done;
}
// An unchanged page must not reissue a pending or superseded save.
// A failed write can still be retried.
/** @type {{song: Song | null, text: string}} */
let latest = { song: null, text: '' };
/** @param {Song} s */
async function put(s) {
  if (window.S88?.refusedSong !== undefined || s === latest.song) return;
  const text = textOf(s);
  if (text === latest.text) { latest.song = s; return; }
  const attempt = { song: s, text };
  latest = attempt;
  const done = await keep(text);
  if (done === FAILED || done == null) {
    if (latest === attempt) {
      latest = { song: null, text: '' };
      seen = null;
      window.S88Host?.say(window.S88L10n.t('files-keep-failed'));
    }
    return null;
  }
  return done;
}
// ---- keeping it while the page is in use: a moment after the last change, when the page has nothing else to do, and in pieces
const WAIT = 600, PIECE = 8;
/** @typedef {{ get: () => Song, busy: (() => boolean) | undefined }} Job */
/** @type {Job | null} */
let due = null;
let timer = 0;
/** @param {() => void} f */
const idle = f => typeof window.requestIdleCallback === 'function'
  ? window.requestIdleCallback(f, { timeout: 1000 }) : setTimeout(f, 0);
/** the parts of S that are new are read, for no longer than a piece at a time. True: all are */
function readSome(s) {
  const from = performance.now();
  for (const v of partsOf(s)) if (!parts.has(v)) { if (performance.now() - from > PIECE / 2) return false; partOf(v); }
  return true;
}
function rested() {
  timer = 0;
  if (!due) return;
  const mine = due;
  if (mine.busy?.()) return wait(mine);
  idle(() => {
    if (due !== mine || timer) return;
    const s = mine.get();
    if (s && s !== latest.song && !readSome(s)) return rested();
    flush();
  });
}
/** @param {Job} job */
const wait = job => { clearTimeout(timer); due = job; timer = setTimeout(rested, WAIT); };
/** @param {() => Song} get @param {() => boolean} [busy] */
const soon = (get, busy) => wait({ get, busy });
function flush() {
  clearTimeout(timer); timer = 0;
  const job = due, s = job?.get(); due = null;
  if (s) put(s);
}
/** @param {(song: Song) => boolean} [install] */
async function get(install) {
  const before = localCopies();
  try { localStorage.getItem(KEY); } catch { separate = true; }
  const read = () => large(DB, STORE, 'readonly', q => {
    const count = q.count(ORIGINALS);
    count.onsuccess = () => { onDisk = count.result > 0; };
    return q.get(KEY);
  });
  let big = await read();
  // Another page can move a small song to disk after our read committed.
  if (big !== FAILED && before.some(x => small.get(x.key) == null)) big = await read();
  if (big === FAILED) separate = true;
  /** @type {{ key: string | null, rev: string, text: string | null }[]} */
  const copies = localCopies().map(({ key, rev }) => ({ key, rev, text: small.get(key) }));
  // Before revisions, a local song took precedence over the large store.
  if (big !== FAILED && big != null) copies.push({ key: null, rev: big.rev || '', text: big.text ?? big });
  copies.sort((a, b) => a.rev === b.rev ? 0 : a.rev < b.rev ? 1 : -1);
  let refused = null, opened = null, decided = false;
  for (const { key, rev, text } of copies) {
    if (text == null) continue;
    observe(rev);
    // Cleanup also checks older copies. Move unreadable leftovers now
    // so they cannot strand edits to a newer, playable song.
    if (decided) {
      if (!song(text)) await moveOriginal(key, rev, text);
      continue;
    }
    // Only a broken write warrants trying an older copy. A newer
    // format may not even have the tracks we expect.
    let s;
    try { s = typeof text === 'string' ? JSON.parse(text) : text; }
    catch { await moveOriginal(key, rev, text); refused ??= text; continue; }
    decided = true;
    const checked = song(s);
    try {
      if (checked && (!install || install(checked))) {
        knownText = text;
        opened = checked;
        continue;
      }
    } catch (e) { window.S88Faults?.warn('the song kept here did not open', e); }
    await moveOriginal(key, rev, text);
    refused = text;
  }
  if (opened) return opened;
  if (refused != null) {
    refusedHere = refused;
    window.S88?.refuseSong(refused);
  }
  return null;
}
let lastSnapHash = '';
/** @typedef {{song: string, ts: number, page?: string, serial?: number, hash?: string,
 * name?: string, undoLabel?: string, undoCount?: number}} Entry */
/** @param {string} key @param {(list: Entry[]) => Entry[]} change */
function updateList(key, change) {
  return large(DB, STORE, 'readwrite', q => {
    const read = q.get(key);
    read.onsuccess = () => q.put(change(Array.isArray(read.result) ? read.result : []), key);
    return { result: true };
  }, true);
}
let snapping = Promise.resolve();
/** @typedef {{undoCount?: number, undoLabel?: string, force?: boolean}} Metadata */
/** @param {Song} s @param {Metadata} [meta] */
function putSnapshot(s, meta = {}) {
  if (window.S88?.refusedSong !== undefined) return false;
  try {
    if (!s || !Array.isArray(s.tracks) || !s.tracks.length) return false;
    const { text: raw, hash: h } = read(s);
    if (h === lastSnapHash && !meta.force) return false;
    lastSnapHash = h;
    const entry = {
      ts: Date.now(),
      hash: h,
      name: String(s.name || 'UNTITLED').slice(0, 24),
      undoLabel: meta.undoLabel ? String(meta.undoLabel).slice(0, 40) : '',
      undoCount: typeof meta.undoCount === 'number' ? meta.undoCount : 0,
      song: raw,
    };
    snapping = snapping.then(async () => {
      const done = await updateList(SNAP_KEY, list =>
        [entry, ...list.filter(x => x && x.hash !== h)].slice(0, MAX_SNAPS));
      if (done !== true && lastSnapHash === h) lastSnapHash = '';
    });
    return true;
  } catch { return false; }
}
async function getSnapshots() {
  await snapping;
  const result = await large(DB, STORE, 'readonly', q => {
    const snaps = q.get(SNAP_KEY), copies = q.get(BESIDE);
    return { get result() { return [snaps.result, copies.result]; } };
  });
  const [snaps, copies] = Array.isArray(result) ? result : [];
  const saved = new Map();
  for (const x of Array.isArray(copies) ? copies : []) saved.set(x.page, x);
  for (const k of keys(BESIDE + ':')) {
    try {
      const x = JSON.parse(small.get(k) || '');
      if (!(saved.get(x.page)?.serial > x.serial)) saved.set(x.page, x);
    } catch { /* unreadable copy */ }
  }
  const list = [...saved.values(), ...(Array.isArray(snaps) ? snaps : [])];
  return list.map(x => ({ ...x, song: song(x.song) })).filter(x => x.song)
    .map(x => ({ ...x, name: x.name || x.song.name || 'UNTITLED' }))
    .sort((a, b) => b.ts - a.ts);
}
async function clearSnapshots() {
  lastSnapHash = '';
  await snapping;
  return large(DB, STORE, 'readwrite', q => q.delete(SNAP_KEY));
}
/** @type {Song | null} */
let seen = null;
/** @type {(() => void) | null} */
let stopFn = null;
function stopAutosave() { if (stopFn) { stopFn(); stopFn = null; } }
/** @param {() => Song} getSong @param {number} [intervalMs] @param {() => Metadata} [getMeta] */
function startAutosave(getSong, intervalMs = 30000, getMeta) {
  stopAutosave();
  // Compare the installed document, including defaults, by value.
  // Playing an automation lane can give us a new object at rest.
  seen = getSong();
  latest = { song: seen, text: seen ? textOf(seen) : '' };
  let baseline = latest.text;
  const flush = () => {
    try {
      const s = getSong();
      if (!s || s === seen || !Array.isArray(s.tracks) || !s.tracks.length) return;
      seen = s;
      const text = textOf(s);
      put(s);
      if (text !== baseline && !separate) putSnapshot(s, getMeta?.() || {});
      baseline = text;
    } catch { /* never throw on unload */ }
  };
  const ms = Math.max(5000, Number(intervalMs) || 30000);
  // (in pieces, when the page is at rest)
  const calmly = () => idle(() => {
    const s = getSong();
    if (s && s !== seen && !readSome(s)) calmly();
    else flush();
  });
  const timer = setInterval(calmly, ms);
  const onUnload = () => flush();
  const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
  addEventListener('beforeunload', onUnload);
  addEventListener('pagehide', onUnload);
  document.addEventListener('visibilitychange', onHide);
  stopFn = () => {
    clearInterval(timer);
    removeEventListener('beforeunload', onUnload);
    removeEventListener('pagehide', onUnload);
    document.removeEventListener('visibilitychange', onHide);
  };
  return stopAutosave;
}
window.S88KeptSong = {
  put, soon, flush, textOf, get, putSnapshot, getSnapshots, clearSnapshots,
  getOriginals, get refused() { return refusedHere !== undefined; },
  get hasOriginals() { return refusedHere !== undefined || onDisk || keys(LOCAL_ORIGINAL).length > 0; },
  startAutosave, stopAutosave, get separate() { return separate; }
};
})();
