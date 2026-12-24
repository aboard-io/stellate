// THE SONG AS IT WAS LEFT: kept in this browser a moment after each change, and opened again with the page (ui/daw.js). A song too
// large for the page's small store goes in its large one. The last song of the page this one replaced is brought over, once.
// Defines window.S88KeptSong:
//   put(song)                       keep it
//   async get()                     the song that was open last, or null
//   async bring()                   the old page's last song, the first time only, or null: { song, video, done() }, done once it is safe here
//   putSnapshot(song, meta)         append a rolling crash-recovery snapshot (up to 8, deduplicated)
//   async getSnapshots()            list saved snapshots, newest first
//   clearSnapshots()                remove saved snapshots
//   startAutosave(getSong, ms, getMeta)  periodic crash-proof autosave + beforeunload/pagehide flush; returns stop()
//   stopAutosave()                  stop active autosave timer/listeners
(function () {
'use strict';
const KEY = 's88_daw_song', SNAP_KEY = 's88_daw_snaps', OLD = 's88.home.song.v1', OLD_VIDEO = 's88.home.video.v1', DONE = 's88_old_song_brought', MAX_SNAPS = 8;
const small = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } }, drop: k => { try { localStorage.removeItem(k); } catch { /* (no store) */ } } };
/** the large store, by its name: run a request in it. null where there is none. Asked only for a database that is there already, unless make */
const large = async (name, store, mode, f, make) => {
  try {
    if (!make && indexedDB.databases && !(await indexedDB.databases()).some(d => d.name === name)) return null;
    const db = await new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore(store); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); setTimeout(() => no(new Error('The store did not open')), 4000); });
    try { return await new Promise((ok, no) => { const tx = db.transaction(store, mode), q = f(tx.objectStore(store)); tx.oncomplete = () => ok(q.result ?? null); tx.onerror = tx.onabort = () => no(tx.error); }); } finally { db.close(); }
  } catch { return null; }
};
const song = raw => { try { const s = typeof raw === 'string' ? JSON.parse(raw) : raw; return s && Array.isArray(s.tracks) && s.tracks.length ? window.S88Schema.migrate(s) : null; } catch { return null; } };
const hashStr = s => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; ++i) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
function put(s) { const raw = JSON.stringify(s); if (small.set(KEY, raw)) return; small.drop(KEY); return large('stellate_song', 'song', 'readwrite', q => q.put(raw, KEY), true); }
const get = async () => song(small.get(KEY) || await large('stellate_song', 'song', 'readonly', q => q.get(KEY)));
let lastSnapHash = '';
async function readRawSnaps() {
  const txt = small.get(SNAP_KEY) || await large('stellate_song', 'song', 'readonly', q => q.get(SNAP_KEY));
  if (!txt) return [];
  try { const arr = JSON.parse(txt); return Array.isArray(arr) ? arr : []; } catch { return []; }
}
function writeRawSnaps(list) {
  const raw = JSON.stringify(list.slice(0, MAX_SNAPS));
  if (small.set(SNAP_KEY, raw)) return;
  small.drop(SNAP_KEY);
  return large('stellate_song', 'song', 'readwrite', q => q.put(raw, SNAP_KEY), true);
}
function putSnapshot(s, meta = {}) {
  try {
    if (!s || !Array.isArray(s.tracks) || !s.tracks.length) return false;
    const raw = JSON.stringify(s);
    const h = hashStr(raw);
    if (h === lastSnapHash && !meta.force) return false;
    lastSnapHash = h;
    let cur = [];
    try { const prev = small.get(SNAP_KEY); cur = prev ? JSON.parse(prev) : []; } catch { cur = []; }
    if (!Array.isArray(cur)) cur = [];
    const entry = {
      ts: Date.now(),
      hash: h,
      name: String(s.name || 'UNTITLED').slice(0, 24),
      undoLabel: meta.undoLabel ? String(meta.undoLabel).slice(0, 40) : '',
      undoCount: typeof meta.undoCount === 'number' ? meta.undoCount : 0,
      song: raw,
    };
    const next = [entry].concat(cur.filter(x => x && x.hash !== h)).slice(0, MAX_SNAPS);
    writeRawSnaps(next);
    return true;
  } catch { return false; }
}
async function getSnapshots() {
  const list = await readRawSnaps();
  return list
    .map(x => ({ ts: x.ts || 0, name: x.name || 'UNTITLED', undoLabel: x.undoLabel || '', undoCount: x.undoCount || 0, hash: x.hash || '', song: song(x.song) }))
    .filter(x => !!x.song);
}
function clearSnapshots() { lastSnapHash = ''; small.drop(SNAP_KEY); return large('stellate_song', 'song', 'readwrite', q => q.delete(SNAP_KEY), false); }
let stopFn = null;
function stopAutosave() { if (stopFn) { stopFn(); stopFn = null; } }
function startAutosave(getSong, intervalMs = 30000, getMeta) {
  stopAutosave();
  const flush = (force = false) => {
    try {
      const s = typeof getSong === 'function' ? getSong() : null;
      if (!s || !Array.isArray(s.tracks) || !s.tracks.length) return;
      put(s);
      const meta = typeof getMeta === 'function' ? (getMeta() || {}) : {};
      putSnapshot(s, { ...meta, force });
    } catch { /* (never throw on unload) */ }
  };
  const ms = Math.max(5000, Number(intervalMs) || 30000);
  const timer = setInterval(() => flush(false), ms);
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
async function bring() {
  if (small.get(DONE)) return null;
  const s = song(small.get(OLD) || await large('stellate88_home_v1', 'drafts', 'readonly', q => q.get('current_song'))); const done = () => small.set(DONE, '1'); if (!s) { done(); return null; }
  let video = null; try { video = JSON.parse(small.get(OLD_VIDEO)); } catch { /* (none) */ } return { song: s, video, done };
}
window.S88KeptSong = { put, get, bring, putSnapshot, getSnapshots, clearSnapshots, startAutosave, stopAutosave };
})();
