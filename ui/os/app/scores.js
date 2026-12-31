// SPDX-License-Identifier: MIT
// STELLATE 88 core: BROWSE AND OPEN SCORES ON THE SERVER (tools/scores/store.mjs).
//   scores.open   open one score's SPL as a song, keeping its credit in song.note
// All data from the server is treated strictly as data: never eval'd, and only song.put is allowed when reading SPL.
(function () {
'use strict';
const C = window.S88C, A = window.S88App, M = window.S88, Host = window.S88Host;
const Spl = window.S88Spl, SongSpl = window.S88SongSpl, Schema = window.S88Schema;
const msg = (/** @type {string} */ id, /** @type {Record<string, string | number>} */ a = {}) => window.S88L10n.t(id, a);
/** a request that gives up after a while: a server that has gone does not hold the page */
const ask = (/** @type {string} */ u, ms = 12000) => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms); return fetch(urlFor(u), { headers: { Accept: '*/*' }, cache: 'no-store', signal: stop.signal }).finally(() => clearTimeout(t)); };
let generation = 0;
let turn = 0; // (of two scores asked for, the later one is opened)
const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

/** null: not probed yet; true/false: server has /scores */
let has = /** @type {boolean | null} */ (null);
/** @type {ScoreSummary | null} */
let info = null;
/** @type {Promise<boolean> | null} */
let checking = null;
/** @type {Map<string, ScorePiece>} */
const seen = new Map();

const baseHref = () => (typeof location !== 'undefined' && /^https?:$/.test(location.protocol || '')) ? location.href : '';
const urlFor = (/** @type {string} */ p) => { const b = baseHref(); return b ? new URL(p, b).href : p; };

/** Ask the server once whether it serves /scores. @returns {Promise<boolean>} */
function check() {
  if (has !== null) return Promise.resolve(has);
  if (checking) return checking;
  const mine = generation;
  checking = (async () => {
    try {
      const r = await ask('/scores', 5000);
      const j = r.ok && /json/i.test(r.headers.get('content-type') || '') && await r.json();
      if (mine !== generation) return false;
      has = j?.scores === 'stellate-scores';
      if (has) info = j;
      return has;
    } catch {
      return false; // (it did not answer: it is asked again)
    } finally {
      if (mine === generation) { checking = null; Host.nextFrame?.(); }
    }
  })();
  return checking;
}

const available = () => has === true;
/** it was asked, and it has none (until it is asked, nobody knows) */
const missing = () => has === false;

/** @type {Record<string, string>} */
const CC_URLS = {
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 2.5': 'https://creativecommons.org/licenses/by-sa/2.5/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
};

/** Build a runtime song.note attribution string for built-in CC BY / CC BY-SA scores.
 * Returns '' for non-CC-BY entries without an explicit note.
 * @param {{ title?: string, composer?: string, credit?: string, edition?: string, source?: string, licence?: string, licenceUrl?: string, note?: string } | null | undefined} entry */
function creditForBuiltIn(entry) {
  if (!entry) return '';
  if (entry.note) return String(entry.note).slice(0, 2000);
  const licence = String(entry.licence || '').trim();
  if (!/^CC BY\b/i.test(licence)) return '';
  const parts = [];
  const head = [entry.title, entry.composer].filter(Boolean).join(' — ');
  if (head) parts.push(head);
  const by = entry.credit || entry.edition;
  if (by) parts.push(String(by).replace(/\.+$/, ''));
  if (entry.source) parts.push(entry.source);
  const ccKey = Object.keys(CC_URLS).find(k => licence.toUpperCase().startsWith(k));
  const licUrl = entry.licenceUrl || (ccKey ? CC_URLS[ccKey] : '');
  parts.push(licence + (licUrl ? ' ' + licUrl : ''));
  return parts.join('. ').slice(0, 2000) + (parts.length ? '.' : '');
}

/** Format a plain credit string from a cached piece. @param {ScorePiece | undefined} it */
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
  /** @type {unknown} */ let data = null;
  /** @type {SplHost} */
  const host = {
    song: () => M.song,
    has: (/** @type {string} */ id) => id === 'song.put',
    args: (_id, given) => ({ args: given }),
    check: (id, a) => id === 'song.put' && a && typeof a.value === 'object' ? [] : [msg('scores-bad-file')],
    exec: (id, a) => { if (id !== 'song.put') return false; data = a.value; return true; },
    whyNot: () => msg('scores-bad-file'),
  };
  const res = await Spl.run(src, host);
  if (!res.ok || !data) throw new Error(res.error || msg('scores-bad-file'));
  return SongSpl.build(data);
}

/** @type {Map<string, Promise<ScorePiece[]>>} */
const shelves = new Map();
/** The deployed server may group works even with group=0. Only more, not the
 * summary count, tells us when to stop. Publish credits and pieces together.
 * @param {string} name @returns {Promise<ScorePiece[]>} */
async function readShelf(name) {
  const mine = generation;
  /** @type {Map<string, ScorePiece>} */
  const pieces = new Map();
  for (;;) {
    const from = pieces.size;
    const query = new URLSearchParams({ shelf: name, group: '0', from: String(from) });
    const response = await ask('/scores/find?' + query);
    if (!response.ok) throw new Error(String(response.status));
    const page = await response.json();
    if (mine !== generation || !Array.isArray(page?.items) || typeof page.more !== 'boolean'
        || (page.from != null && page.from !== from) || !page.items.length)
      throw new Error(msg('scores-failed'));
    for (const it of page.items) {
      if (it?.shelf !== name || typeof it.id !== 'string' || !ID_RE.test(it.id) || pieces.has(it.id)
          || typeof it.title !== 'string' || !it.title.trim())
        throw new Error(msg('scores-failed'));
      pieces.set(it.id, it);
    }
    if (!page.more) break;
  }
  for (const [id, piece] of pieces) seen.set(id, piece);
  return [...pieces.values()];
}

/** @param {string} name @returns {Promise<ScorePiece[]>} */
function shelf(name) {
  const kept = shelves.get(name);
  if (kept) return kept;
  const got = readShelf(name);
  shelves.set(name, got);
  got.catch(() => { if (shelves.get(name) === got) shelves.delete(name); });
  return got;
}

/** Query /scores/find with deduplication (group=1 by default) and tag/attribute filters.
 * @param {Record<string, string | number | undefined>} [params]
 * @returns {Promise<{ items: ScorePiece[]; more: boolean; total?: number }>} */
async function find(params = {}) {
  const mine = generation;
  const query = new URLSearchParams();
  if (params.group == null) query.set('group', '1');
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') query.set(k, String(v));
  }
  const response = await ask('/scores/find?' + query);
  if (!response.ok) throw new Error(String(response.status));
  const page = await response.json();
  if (mine !== generation || !Array.isArray(page?.items)) throw new Error(msg('scores-failed'));
  for (const it of page.items) {
    if (it && typeof it.id === 'string' && ID_RE.test(it.id)) seen.set(it.id, it);
  }
  return { items: page.items, more: Boolean(page.more), ...(Number.isSafeInteger(page.total) && { total: page.total }) };
}

/** Fetch all arrangements/editions sharing a PDMX work ID.
 * @param {string} workId @returns {Promise<ScorePiece[]>} */
async function arrangements(workId) {
  if (!workId) return [];
  const items = [];
  for (;;) {
    const page = await find({ work: workId, group: '0', from: items.length });
    items.push(...page.items);
    if (!page.more || !page.items.length) break;
  }
  return items;
}

/** @typedef {{ id: string, shelf?: string, title?: string, subtitle?: string, composer?: string, length?: string, seconds: number, meter: string, instruments: string, tags: string, level: string, beginner?: boolean, credit?: string, edition?: string, source?: string, licence?: string, licenceUrl?: string, note?: string }} RepertoireEntry */
/** @type {Promise<ScorePiece[]> | null} */
let builtInPromise = null;
/** Parse "m:ss" length string into seconds. @param {string} s */
const parseSeconds = s => {
  const m = /^(\d+):(\d{2})$/.exec(String(s || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
};

/** Load and cache the built-in repertoire index (works offline). @returns {Promise<ScorePiece[]>} */
function builtIn() {
  if (builtInPromise) return builtInPromise;
  const load = (window.S88L?.fetchJSON ? window.S88L.fetchJSON('spl/scores/index.json') : fetch(urlFor('spl/scores/index.json')).then(r => r.ok ? r.json() : []))
    .then((/** @type {unknown} */ list) => Array.isArray(list) ? list.filter(e => !e.hidden).map((/** @type {RepertoireEntry} */ e) => ({
      ...e,
      shelf: e.shelf || 'Built-in repertoire',
      title: e.title || e.id,
      seconds: e.seconds || parseSeconds(e.length || ''),
      meter: e.meter || '',
      instruments: e.instruments || '',
      tags: e.tags || '',
      level: e.level || (e.beginner ? 'Beginner' : 'Standard'),
    })) : []);
  builtInPromise = load;
  load.catch(() => { if (builtInPromise === load) builtInPromise = null; });
  return load;
}

/** Open one built-in repertoire score cleanly (even when PDMX is offline or Browse is uninitialized).
 * @param {{ id: string, title?: string, composer?: string, credit?: string, edition?: string, source?: string, licence?: string, licenceUrl?: string, note?: string }} entry */
async function openBuiltIn(entry) {
  const id = String(entry?.id || '').trim();
  if (!ID_RE.test(id)) return false;
  const mine = ++turn;
  const repId = 'repertoire:' + id;
  if (A.shelves) {
    return C.exec('library.use', { id: repId });
  }
  const resp = await ask('spl/scores/' + encodeURIComponent(id) + '.spl');
  if (!resp.ok) throw new Error(msg('scores-failed'));
  const text = await resp.text();
  /** @type {S88SongsApi | undefined} */
  const songs = Reflect.get(window, 'S88Songs');
  if (songs?.run) {
    const res = await songs.run(text);
    if (!res?.ok || !res.song) throw new Error(res?.error || msg('scores-bad-file'));
    if (mine !== turn) return false;
    const credit = creditForBuiltIn(entry);
    if (credit && !res.song.note) res.song.note = credit;
    if (!A.setSong(res.song, null, { label: msg('scores-open-label'), quiet: true })) throw new Error(A.songNo);
    Host.say(msg('scores-opened', { name: res.song.name || id }));
    return { id, name: res.song.name, note: res.song.note, tracks: res.song.tracks.length };
  }
  return false;
}

/** @param {Song} song @param {string} [title] */
async function refresh(song, title) {
  await window.S88L.presetsReady('patches');
  window.S88Score.scoreSounds(song, window.S88L.presets.patches || [], title);
  window.S88Score.balanceEnsemble(song, { ringOut: true });
  return song;
}
const ScoresApi = {
  refresh,
  available,
  missing,
  shelf,
  find,
  arrangements,
  builtIn,
  openBuiltIn,
  check,
  creditForBuiltIn,
  summary: () => info,
  reset() { ++generation; ++turn; has = null; info = null; checking = null; builtInPromise = null; seen.clear(); shelves.clear(); Host.nextFrame?.(); },
};
A.scores = ScoresApi;
window.S88Scores = ScoresApi;

C.defs('files', [
  {
    id: 'scores.open',
    args: { id: 'str' },
    label: () => msg('scores-open-label'),
    short: () => msg('scores-open-short'),
    icon: 'open',
    tip: () => msg('scores-open-tip'),
    when: (_c, a) => available() && (!a.id || ID_RE.test(String(a.id))),
    whyNot: () => !available() ? msg('scores-none') : msg('scores-need-id'),
    gen: () => null,
    run: async (_c, a) => {
      const id = String(a.id || '').trim();
      if (!ID_RE.test(id)) { Host.say(msg('scores-need-id')); return false; }
      const mine = ++turn;
      const [{r, song}] = await Promise.all([
        ask('/scores/' + encodeURIComponent(id) + '.spl').then(async r =>
          ({r, song: r.ok ? await readSongSpl(await r.text()) : null})),
        window.S88L.presetsReady('patches'),
      ]);
      if (!song) { Host.say(r.status === 404 ? msg('scores-not-found') : msg('scores-failed')); return false; }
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
      if (key && key[2]) { song.key = Number(key[1]); song.scale = key[2].toUpperCase(); }
      await refresh(song, title);
      if (mine !== turn) return false;
      const bad = Schema.validate(song);
      if (bad.length) throw new Error(bad[0]);
      if (!A.setSong(song, null, { label: msg('scores-open-label'), quiet: true })) throw new Error(A.songNo);
      Host.say(msg('scores-opened', { name: song.name }));
      return { id, name: song.name, note: song.note, tracks: song.tracks.length };
    },
  },
]);
})();
