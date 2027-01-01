// WHERE COMMENTS ARE KEPT (docs/FEEDBACK.md): with the server that gave the page, if it has a keeper (tools/feedback/store.mjs), and
// until then, or for ever, in this browser. Nothing is sent anywhere else. What waits here goes over by itself, in its order,
// the next time a keeper is there. Defines window.S88FeedbackKeep.
(function (root) {
'use strict';
const Notes = root.S88FeedbackNotes, WAITING = 's88.feedback.waiting', SONGS = 's88.feedback.songs', DRAFTS = 's88.feedback.drafts';
const read = (key, or) => { try { return JSON.parse(localStorage.getItem(key)) ?? or; } catch { return or; } };
const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; } };

/** what the keeper has, as it last said */ let kept = [];
/** whether there is a keeper. null: nobody has asked yet */ let keeper = null;
/** what waits, where the browser keeps nothing at all */ let loose = null;
let sum = null;
const told = new Set(), changed = () => { sum = null; for (const f of told) f(); };

const waiting = () => loose || read(WAITING, []);
const wait = list => { loose = write(WAITING, list) ? null : list; };
/** songs are kept once each, by what is in them: ten comments about one song are not ten songs */
function sumOf(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; ++i) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
function keepSong(spl) {
  const name = sumOf(spl), all = read(SONGS, {});
  if (all[name]) return name;
  // (where the browser has no room for more, the words matter most, so the oldest songs go)
  const names = Object.keys(all);
  while (!write(SONGS, { ...all, [name]: spl })) {
    if (!names.length) return '';
    delete all[names.shift()];
  }
  return name;
}
/** only the songs that something still waits with */
function tidy() {
  const list = waiting(), gone = new Set(Notes.add(list).filter(n => n.state === 'deleted').map(n => n.id));
  const left = list.filter(e => !gone.has(e.id)), used = new Set(left.map(e => e.song?.here)), all = read(SONGS, {});
  if (left.length < list.length) wait(left);
  const some = Object.fromEntries(Object.entries(all).filter(([k]) => used.has(k)));
  if (Object.keys(some).length < Object.keys(all).length) write(SONGS, some);
}

const local = () => /^https?:$/.test(location.protocol) && !root.__S88_APP__;
const ask = (method, event) => fetch(new URL('/feedback', location.href), {
  method, cache: 'no-store', credentials: 'same-origin',
  ...(event ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(event) } : { headers: { Accept: 'application/json' } }),
});
/** does the server say that it keeps comments? It says so with whatever it gives, so a server that keeps none is not asked for them */
const keeps = async () => keeper || !!(await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' })).headers.get('x-stellate-feedback');
async function fetched() {
  const r = await ask('GET');
  if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) return false;
  const all = await r.json();
  if (all.keeper !== 'stellate-feedback') return false;
  kept = all.notes;
  return true;
}
/** one event to the keeper. True when it need not wait any more */
async function over(e) {
  const { song, ...more } = e, spl = song?.here && read(SONGS, {})[song.here];
  const whole = song ? { ...more, song: { id: song.id, name: song.name, ...(spl ? { spl } : {}) } } : more;
  const r = await ask(e.do === 'add' ? 'POST' : 'PATCH', whole);
  if (r.status === 413 && spl) return (await ask('POST', { ...more, song: { id: song.id, name: song.name } })).ok;
  // (what it was about was never there, or is no longer: there is nothing to change)
  return r.ok || r.status === 404 && e.do !== 'add';
}
let running = null;
/** asks the keeper, if there is one, and gives it what waits */
function load() {
  return running ||= (async () => {
    try {
      const was = JSON.stringify([kept, keeper]);
      keeper = local() && await keeps() && await fetched();
      let went = 0;
      if (keeper) {
        for (const e of waiting()) {
          if (!await over(e)) continue;
          ++went;
          wait(waiting().filter(q => q.e !== e.e));
        }
        if (went) await fetched();
      }
      tidy();
      if (went || JSON.stringify([kept, keeper]) !== was) changed();
    } catch { keeper = false; changed(); /* (the server has gone away: it waits) */ } finally { running = null; }
    return keeper;
  })();
}
/** something done here: it counts at once, and goes to the keeper when it can */
async function send(event) {
  const { song, ...e } = event;
  if (song) {
    const here = song.spl && song.spl.length <= Notes.MOST.song ? keepSong(song.spl) : '';
    e.song = { id: song.id, name: song.name, ...(here ? { here } : {}) };
  }
  wait([...waiting(), e]);
  changed();
  if (keeper === false && !local()) return;
  // (one that was on its way when this was written may have gone without it)
  if (running) await running;
  await load();
}
/** the song that was open when a comment was written, or null */
async function song(note) {
  if (note.song?.here) return read(SONGS, {})[note.song.here] || null;
  if (!note.song?.file) return null;
  const r = await fetch(new URL('/feedback?song=' + encodeURIComponent(note.song.file), location.href), { cache: 'no-store' });
  return r.ok ? r.text() : null;
}

// ---- what has been typed and not sent, by what it is about: { key: { text, thing, screen, page, time } }
const drafts = {
  all: () => Object.values(read(DRAFTS, {})),
  get: key => read(DRAFTS, {})[key] || null,
  put(key, draft) {
    const all = read(DRAFTS, {});
    if (draft?.text.trim()) all[key] = { ...draft, key }; else delete all[key];
    write(DRAFTS, all);
    changed();
  },
};

root.S88FeedbackKeep = {
  load, send, song, drafts,
  /** every comment, the newest first */
  get notes() { return sum ||= Notes.add(waiting(), kept).sort((a, b) => a.time < b.time ? 1 : -1); },
  get keeper() { return keeper; },
  onChange(f) { told.add(f); return () => told.delete(f); },
};
addEventListener('storage', e => { if ([WAITING, DRAFTS].includes(e.key)) changed(); });
})(window);
