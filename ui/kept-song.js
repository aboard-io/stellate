// THE SONG AS IT WAS LEFT: kept in this browser a moment after each change, and opened again with the page (ui/daw.js). A song too
// large for the page's small store goes in its large one. The last song of the page this one replaced is brought over, once.
// Defines window.S88KeptSong:
//   put(song)          keep it
//   async get()        the song that was open last, or null
//   async bring()      the old page's last song, the first time only, or null: { song, video, done() }, done once it is safe here
(function () {
'use strict';
const KEY = 's88_daw_song', OLD = 's88.home.song.v1', OLD_VIDEO = 's88.home.video.v1', DONE = 's88_old_song_brought';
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
function put(s) { const raw = JSON.stringify(s); if (small.set(KEY, raw)) return; small.drop(KEY); return large('stellate_song', 'song', 'readwrite', q => q.put(raw, KEY), true); }
const get = async () => song(small.get(KEY) || await large('stellate_song', 'song', 'readonly', q => q.get(KEY)));
async function bring() {
  if (small.get(DONE)) return null;
  const s = song(small.get(OLD) || await large('stellate88_home_v1', 'drafts', 'readonly', q => q.get('current_song'))); const done = () => small.set(DONE, '1'); if (!s) { done(); return null; }
  let video = null; try { video = JSON.parse(small.get(OLD_VIDEO)); } catch { /* (none) */ } return { song: s, video, done };
}
window.S88KeptSong = { put, get, bring };
})();
