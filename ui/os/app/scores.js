// SPDX-License-Identifier: MIT
// STELLATE 88 core: SEARCH AND OPEN SCORES ON THE SERVER (tools/scores/store.mjs), by command, no drawing.
//   scores.find   search by text, composer, key, parts, instruments or tune (30 at a time)
//   scores.open   open one score's SPL as a song, keeping its credit in song.note
// All data from the server is treated strictly as data: never eval'd, and only song.put is allowed when reading SPL.
(function () {
'use strict';
const C = window.S88C, A = window.S88App, M = window.S88, Host = window.S88Host;
const Spl = window.S88Spl, SongSpl = window.S88SongSpl, Schema = window.S88Schema;
const msg = (/** @type {string} */ id, /** @type {Record<string, string | number>} */ a = {}) => /** @type {any} */ (window).S88L10n.t(id, a);
/** a request that gives up after a while: a server that has gone does not hold the page */
const ask = (/** @type {string} */ u, ms = 12000) => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms); return fetch(urlFor(u), { headers: { Accept: '*/*' }, cache: 'no-store', signal: stop.signal }).finally(() => clearTimeout(t)); };
let turn = 0; // (of two scores asked for, the later one is opened)
const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

/** null: not probed yet; true/false: server has /scores */
let has = /** @type {boolean | null} */ (null);
/** @type {any} */
let info = null;
/** @type {Promise<boolean> | null} */
let checking = null;
/** @type {Map<string, any>} */
const seen = new Map();

const baseHref = () => (typeof location !== 'undefined' && /^https?:$/.test(location.protocol || '')) ? location.href : '';
const urlFor = (/** @type {string} */ p) => { const b = baseHref(); return b ? new URL(p, b).href : p; };

/** Ask the server once whether it serves /scores. @returns {Promise<boolean>} */
function check() {
  if (has !== null) return Promise.resolve(has);
  if (checking) return checking;
  checking = (async () => {
    try {
      const r = await ask('/scores', 5000);
      if (!r.ok || !/json/i.test(r.headers.get('content-type') || '')) { has = false; Host.nextFrame?.(); return false; }
      const j = await r.json();
      if (j && j.scores === 'stellate-scores') { info = j; has = true; Host.nextFrame?.(); return true; }
      has = false; Host.nextFrame?.(); return false;
    } catch {
      Host.nextFrame?.(); return false; // (it did not answer: it is asked again)
    } finally {
      checking = null;
    }
  })();
  return checking;
}

const available = () => has === true;
/** it was asked, and it has none (until it is asked, nobody knows) */
const missing = () => has === false;

/** Format a plain credit string from a cached search item. @param {any} it */
function creditFrom(it) {
  if (!it) return 'PDMX.';
  const parts = [];
  const head = [it.title, it.composer].filter(Boolean).join(' — ');
  if (head) parts.push(head);
  if (it.composerRaw && it.composerRaw !== it.composer && it.composerRaw !== it.arranger)
    parts.push('Credited as ' + it.composerRaw);
  if (it.arranger) parts.push('Arranged by ' + it.arranger);
  if (it.encoder) parts.push('Score by ' + it.encoder);
  const lic = [it.licence, it.licenceUrl].filter(Boolean).join(' ');
  parts.push('PDMX' + (lic ? ' (' + lic + ')' : ''));
  return parts.join('. ') + '.';
}

/** Parse a plain song SPL script with a restricted song.put-only host (never runs any other command).
 * @param {string} src */
async function readSongSpl(src) {
  if (!SongSpl.alone(src)) throw new Error(msg('scores-bad-file'));
  /** @type {any} */ let data = null;
  const host = /** @type {any} */ ({
    song: () => M.song,
    has: (/** @type {string} */ id) => id === 'song.put',
    args: (/** @type {string} */ id, /** @type {any} */ given) => ({ args: given }),
    check: (/** @type {string} */ id, /** @type {any} */ a) => id === 'song.put' && a && typeof a.value === 'object' ? [] : [msg('scores-bad-file')],
    exec: (/** @type {string} */ id, /** @type {any} */ a) => { if (id !== 'song.put') return false; data = a.value; return true; },
    whyNot: () => msg('scores-bad-file'),
  });
  const res = await Spl.run(src, host);
  if (!res.ok || !data) throw new Error(res.error || msg('scores-bad-file'));
  return SongSpl.build(data);
}

/** Ask the server, and say nothing (the room of scores asks at every letter). @param {any} a @returns {Promise<any>} */
async function search(a) {
  const sp = new URLSearchParams();
  for (const k of ['q', 'composer', 'shelf', 'work', 'key', 'parts', 'with', 'tune', 'sort', 'cursor']) {
    if (a[k] != null && String(a[k]).trim()) sp.set(k, String(a[k]).trim());
  }
  if (a.from != null && Number(a.from) > 0) sp.set('from', String(Math.floor(Number(a.from))));
  if (a.group === false) sp.set('group', '0');
  else if (a.group === true) sp.set('group', '1');
  if (a.all) sp.set('all', '1');
  if (a.conflict) sp.set('conflict', '1');
  const r = await ask('/scores/find?' + sp);
  if (!r.ok) throw new Error(String(r.status));
  const out = await r.json();
  out.items = Array.isArray(out.items) ? out.items : [];
  for (const it of out.items) if (it && it.id) {
    if (seen.size > 4000) seen.clear();
    seen.set(it.id, it);
  }
  return out;
}

/** @type {Map<string, Promise<any[]>>} */
const shelves = new Map();
/** Everything on a shelf, asked for once and kept. Only what says it belongs there is given.
 * @param {string} name @returns {Promise<any[]>} */
function shelf(name) {
  const kept = shelves.get(name);
  if (kept) return kept;
  const got = (async () => {
    const first = await search({ shelf: name, group: false });
    const page = Math.max(1, first.items.length);
    const count = info?.shelves?.find((/** @type {any} */ s) => s.name === name)?.count || 0;
    const starts = [];
    for (let from = page; first.more && from < Math.max(count, page + 1); from += page) starts.push(from);
    const pages = [first];
    // Eight at a time: the server answers one question after another.
    for (let i = 0; i < starts.length; i += 8)
      pages.push(...await Promise.all(starts.slice(i, i + 8).map(from => search({ shelf: name, group: false, from }))));
    const each = new Map(pages.flatMap(p => p.items).filter(it => it.shelf === name).map(it => [it.id, it]));
    return [...each.values()];
  })();
  shelves.set(name, got);
  got.catch(() => shelves.delete(name));
  return got;
}

A.scores = {
  available,
  missing,
  search,
  shelf,
  check,
  summary: () => info,
  reset() { has = null; info = null; checking = null; seen.clear(); shelves.clear(); Host.nextFrame?.(); },
};

C.defs('files', [
  {
    id: 'scores.find',
    args: { q: 'str?', composer: 'str?', shelf: 'str?', work: 'str?', key: 'str?', parts: 'str?', with: 'str?', tune: 'str?', sort: 'str?', from: 'int?', cursor: 'str?', group: 'bool?', all: 'bool?', conflict: 'bool?' },
    label: () => msg('scores-find-label'),
    short: () => msg('scores-find-short'),
    icon: 'magnifier',
    writes: [],
    tip: () => msg('scores-find-tip'),
    when: () => available(),
    whyNot: () => msg('scores-none'),
    gen: () => ({ q: 'bach' }),
    run: async (c, a) => {
      let out; try { out = await search(a); } catch { Host.say(msg('scores-failed')); return false; }
      const items = out.items;
      if (items.length) {
        const names = items.slice(0, 5).map((/** @type {any} */ x) => x.title).join(', ') + (items.length > 5 || out.more ? '…' : '');
        Host.say(msg('scores-found', { count: items.length, names }));
      } else {
        Host.say(msg('scores-empty'));
      }
      return out;
    },
  },
  {
    id: 'scores.open',
    args: { id: 'str' },
    label: () => msg('scores-open-label'),
    short: () => msg('scores-open-short'),
    icon: 'open',
    tip: () => msg('scores-open-tip'),
    when: (c, a) => available() && (!a.id || ID_RE.test(String(a.id))),
    whyNot: (c, a) => !available() ? msg('scores-none') : msg('scores-need-id'),
    gen: () => null,
    run: async (c, a) => {
      const id = String(a.id || '').trim();
      if (!ID_RE.test(id)) { Host.say(msg('scores-need-id')); return false; }
      const mine = ++turn;
      const r = await ask('/scores/' + encodeURIComponent(id) + '.spl');
      if (!r.ok) { Host.say(r.status === 404 ? msg('scores-not-found') : msg('scores-failed')); return false; }
      const spl = await r.text();
      const song = await readSongSpl(spl);
      const rawNote = r.headers.get('x-stellate-score-note');
      let note = '';
      if (rawNote) { try { note = decodeURIComponent(rawNote); } catch { note = ''; } }
      if (!note) note = creditFrom(seen.get(id));
      if (mine !== turn) return false;
      song.note = note.slice(0, 2000);
      // (the credit begins with the title; the file itself knows only its number)
      const title = seen.get(id)?.title || note.split(' — ')[0];
      if (title) song.name = title.slice(0, 24);
      // (the notes tell a minor key that the signature alone cannot)
      const key = /^(\d{1,2}) (major|minor)$/.exec(r.headers.get('x-stellate-score-key') || '');
      if (key) { song.key = Number(key[1]); song.scale = key[2].toUpperCase(); }
      const bad = Schema.validate(song);
      if (bad.length) throw new Error(bad[0]);
      if (!A.setSong(song, null, { label: msg('scores-open-label'), quiet: true })) throw new Error(A.songNo);
      Host.say(msg('scores-opened', { name: song.name }));
      return { id, name: song.name, note: song.note, tracks: song.tracks.length };
    },
  },
]);
})();
