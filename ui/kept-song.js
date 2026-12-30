// THE SONG AS IT WAS LEFT: kept in this browser a moment after each change, and opened again with the page (ui/daw.js). A song too
// large for the page's small store goes in its large one. The last song of the page this one replaced is brought over, once.
// Defines window.S88KeptSong:
//   put(song)                       keep it, now. Nothing is done when that song, or its text, is what is kept already
//   soon(getSong, busy)             keep it a moment after the last change, when the page is at rest and BUSY() is not so
//   flush()                         keep now what SOON has yet to keep
//   textOf(song)                    its text, the same as JSON.stringify gives. Only the parts that are new since the last time are read
//   async get()                     the song that was open last as it was kept (Doc.load brings it to today's form), or null
//   async bring()                   the old page's last song, the first time only, or null: { song, video, done() }, done once it is safe here
//   putSnapshot(song, meta)         append a rolling crash-recovery snapshot (up to 8, deduplicated)
//   async getSnapshots()            list saved snapshots, newest first
//   clearSnapshots()                remove saved snapshots
//   startAutosave(getSong, ms, getMeta)  periodic crash-proof autosave + beforeunload/pagehide flush; returns stop()
//   stopAutosave()                  stop active autosave timer/listeners
(function () {
'use strict';
const KEY = 's88_daw_song', SNAP_KEY = 's88_daw_snaps', OLD = 's88.home.song.v1', OLD_VIDEO = 's88.home.video.v1', DONE = 's88_old_song_brought', MAX_SNAPS = 8;
/** @type {{get(k:string):string|null, set(k:string,v:string):boolean, drop(k:string):void}} */
const small = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } }, drop: k => { try { localStorage.removeItem(k); } catch { /* (no store) */ } } };
/** the large store, by its name: run a request in it. null where there is none. Asked only for a database that is there already, unless make */
const large = async (name, store, mode, f, make) => {
  try {
    if (!make && indexedDB.databases && !(await indexedDB.databases()).some(d => d.name === name)) return null;
    const db = await new Promise((ok, no) => {
      const r = indexedDB.open(name, 1);
      let expired = false;
      const timer = setTimeout(() => {
        expired = true;
        no(new Error('The store did not open'));
      }, 4000);
      r.onupgradeneeded = () => r.result.createObjectStore(store);
      r.onsuccess = () => {
        clearTimeout(timer);
        if (expired) r.result.close();
        else ok(r.result);
      };
      r.onerror = () => { clearTimeout(timer); no(r.error); };
    });
    try {
      return await new Promise((ok, no) => {
        const tx = db.transaction(store, mode, { durability: 'strict' });
        const q = f(tx.objectStore(store));
        tx.oncomplete = () => ok(q.result ?? null);
        tx.onerror = tx.onabort = () => no(tx.error);
      });
    } finally { db.close(); }
  } catch { return null; }
};
/** a kept song, read, and brought to today's form unless what opens it does that */
const song = (raw, today = true) => { try { const s = typeof raw === 'string' ? JSON.parse(raw) : raw; return s && Array.isArray(s.tracks) && s.tracks.length ? today ? window.S88Schema.migrate(s) : s : null; } catch { return null; } };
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
let tick = 0;
function revision() {
  const now = Math.floor((performance.timeOrigin + performance.now()) * 1000);
  tick = Math.max(tick + 1, now || Date.now() * 1000);
  try {
    tick = Math.max(tick, Number(localStorage.getItem(CLOCK)) + 1);
    localStorage.setItem(CLOCK, String(tick));
  } catch { /* Full or disabled. The large store can still work. */ }
  return String(tick).padStart(16, '0') + '-' + Math.random().toString(36).slice(2);
}
function localCopies() {
  const entries = [{ key: KEY, rev: '' }];
  try {
    for (let i = 0; i < localStorage.length; ++i) {
      const key = localStorage.key(i);
      if (key?.startsWith(PREFIX)) entries.push({ key, rev: key.slice(PREFIX.length) });
    }
  } catch { /* Storage is unavailable. */ }
  return entries;
}
/** @param {string} rev */
function discardOlder(rev) {
  for (const entry of localCopies()) if (entry.rev < rev) small.drop(entry.key);
}
// IndexedDB serializes readwrite transactions across connections. Check
// the revision inside that transaction, even if the opens finish backwards.
/** @param {string} rev @param {string | null} text */
function save(rev, text) {
  return large('stellate_song', 'song', 'readwrite', q => {
    const read = q.get(KEY), answer = { result: false };
    read.onsuccess = () => {
      if (read.result?.rev >= rev || localCopies().some(x => x.rev > rev)) return;
      if (text === null) {
        if (read.result != null) q.delete(KEY);
      } else q.put({ rev, text }, KEY);
      answer.result = true;
    };
    return answer;
  }, text !== null);
}
// An unchanged page must not reissue a pending or superseded save
// when it closes. A failed write can still be retried.
let latest = { song: null, text: '' };
function put(s) {
  if (window.S88?.refusedSong !== undefined) return;
  if (s === latest.song) return;
  const text = textOf(s);
  if (text === latest.text) { latest.song = s; return; }
  const rev = revision();
  const attempt = { song: s, text };
  latest = attempt;
  if (text.length <= 1000000 && small.set(PREFIX + rev, text)) {
    discardOlder(rev);
    return save(rev, null).then(() => true);
  }
  return save(rev, text).then(done => {
    if (done) {
      discardOlder(rev);
    } else if (done == null && latest === attempt) {
      latest = { song: null, text: '' };
      if (seen === attempt.song) seen = null;
    }
    return done;
  });
}
// ---- keeping it while the page is in use: a moment after the last change, when the page has nothing else to do, and in pieces
const WAIT = 600, PIECE = 8;
/** what is to be kept, and by whom @type {{ get: () => any, busy?: () => boolean, then?: (song: any) => void } | null} */ let due = null;
let timer = 0;
const idle = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1000 }) : setTimeout(f, 0);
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
const wait = job => { clearTimeout(timer); due = job; timer = setTimeout(rested, WAIT); };
const soon = (get, busy) => wait({ get, busy });
function flush() {
  clearTimeout(timer); timer = 0;
  const job = due, s = job?.get(); due = null;
  if (s) put(s);
}
let restored = false;
const get = async () => {
  const big = await large('stellate_song', 'song', 'readonly', q => q.get(KEY));
  const copies = localCopies().map(({ key, rev }) => ({ rev, text: small.get(key) }));
  // Before revisions, a local song took precedence over the large store.
  if (big != null) copies.push(big.rev ? big : { rev: '', text: big });
  copies.sort((a, b) => a.rev === b.rev ? 0 : a.rev < b.rev ? 1 : -1);
  let refused = null;
  for (const { rev, text } of copies) {
    if (text == null) continue;
    tick = Math.max(tick, parseInt(rev, 10) || 0);
    const s = song(text, false);
    if (s && !window.S88?.songInputError(s)) {
      // Resume cleanup if the previous page stopped just after commit.
      if (rev && refused == null) {
        discardOlder(rev);
        if (big != null && rev > (big.rev || '')) await save(rev, null);
      }
      restored = true;
      return s;
    }
    refused ??= text;
  }
  if (refused != null) window.S88?.refuseSong(refused);
  return null;
};
let lastSnapHash = '';
// (in the large store: eight whole songs would fill the small one. One write after another, so none loses another's)
let snapping = Promise.resolve();
async function readRawSnaps() { await snapping; const l = await large('stellate_song', 'song', 'readonly', q => q.get(SNAP_KEY)); return Array.isArray(l) ? l : []; }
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
    snapping = snapping.then(async () => { const cur = await large('stellate_song', 'song', 'readonly', q => q.get(SNAP_KEY)), next = [entry].concat((Array.isArray(cur) ? cur : []).filter(x => x && x.hash !== h)).slice(0, MAX_SNAPS); await large('stellate_song', 'song', 'readwrite', q => q.put(next, SNAP_KEY), true); }).catch(() => {});
    return true;
  } catch { return false; }
}
async function getSnapshots() {
  const list = await readRawSnaps();
  return list
    .map(x => ({ ts: x.ts || 0, name: x.name || 'UNTITLED', undoLabel: x.undoLabel || '', undoCount: x.undoCount || 0, hash: x.hash || '', song: song(x.song) }))
    .filter(x => !!x.song);
}
async function clearSnapshots() { lastSnapHash = ''; seen = null; await snapping; return large('stellate_song', 'song', 'readwrite', q => q.delete(SNAP_KEY), false); }
/** the song that the autosave has seen to */ let seen = null;
let stopFn = null;
function stopAutosave() { if (stopFn) { stopFn(); stopFn = null; } }
function startAutosave(getSong, intervalMs = 30000, getMeta) {
  stopAutosave();
  // The page has already migrated and installed the recovered song.
  // Closing it untouched must leave a newer tab's work alone.
  if (restored) {
    seen = getSong();
    restored = false;
  }
  const flush = (force = false) => {
    try {
      const s = typeof getSong === 'function' ? getSong() : null;
      if (!s || !Array.isArray(s.tracks) || !s.tracks.length) return;
      if (s === seen && !force) return;
      seen = s;
      put(s);
      const meta = typeof getMeta === 'function' ? (getMeta() || {}) : {};
      putSnapshot(s, { ...meta, force });
    } catch { /* (never throw on unload) */ }
  };
  const ms = Math.max(5000, Number(intervalMs) || 30000);
  // (in pieces, when the page is at rest)
  const calmly = () => idle(() => { const s = getSong(); if (s && s !== seen && !readSome(s)) calmly(); else flush(false); });
  const timer = setInterval(calmly, ms);
  const onUnload = () => flush(false);
  const onHide = () => { if (document.visibilityState === 'hidden') flush(false); };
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
async function bring(hasCurrent = false) {
  if (small.get(DONE)) return null;
  const raw = small.get(OLD) ?? await large('stellate88_home_v1', 'drafts', 'readonly', q => q.get('current_song'));
  const s = song(raw), done = () => small.set(DONE, '1');
  if (!s) { if (raw == null) done(); else if (!hasCurrent) window.S88?.refuseSong(raw); return null; }
  let video = null; try { video = JSON.parse(small.get(OLD_VIDEO)); } catch { /* (none) */ } return { song: s, video, done };
}
window.S88KeptSong = { put, soon, flush, textOf, get, bring, putSnapshot, getSnapshots, clearSnapshots, startAutosave, stopAutosave };
})();
