// SPDX-License-Identifier: MIT
// STELLATE 88 core: THE SCORES, those that come with Stellate (ui/spl/scores) and those of a server (tools/scores/store.mjs), as one
// collection: a composer, the kind of music, the piece.
//   scores.list   what there is in it, by composer, kind and words
//   scores.open   open one as a song, keeping its credit in song.note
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
      if ((name !== 'all' && it?.shelf !== name) || typeof it.id !== 'string' || !ID_RE.test(it.id) || pieces.has(it.id)
          || typeof it.title !== 'string' || !it.title.trim())
        throw new Error(msg('scores-failed'));
      pieces.set(it.id, it);
    }
    if (!page.more) break;
  }
  for (const [id, piece] of pieces) seen.set(id, piece);
  return [...pieces.values()];
}

/** What the server has on one shelf, or on all. @param {string} [name] @returns {Promise<ScorePiece[]>} */
function shelf(name = 'all') {
  const kept = shelves.get(name);
  if (kept) return kept;
  const got = readShelf(name);
  shelves.set(name, got);
  got.catch(() => { if (shelves.get(name) === got) shelves.delete(name); });
  return got;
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
      shelf: kindOfFamily(e),
      builtIn: true,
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

/** a score that comes with Stellate, as a song ready to open @param {ScorePiece} piece @returns {Promise<Song>} */
async function ownSong(piece) {
  const [text] = await Promise.all([ask('spl/scores/' + encodeURIComponent(piece.id) + '.spl').then(r => {
    if (!r.ok) throw new Error(msg('scores-not-found'));
    return r.text();
  }), window.S88L.presetsReady('patches')]);
  const song = await readSongSpl(text), credit = creditForBuiltIn(piece);
  if (credit && !song.note) song.note = credit;
  return refresh(song);
}

// ---- the collection: a composer, the kind of music, the piece
/** what a kind of piece of our own is filed under, as the server's shelves are called @type {Record<string, string>} */
const FAMILIES = {
  'RENAISSANCE SONG': 'Early music', 'CHOIR': 'Songs and voices', 'HYMN': 'Hymns', 'SONG': 'Songs and voices', 'JAPANESE TRADITIONAL': 'Songs and voices',
  'HARPSICHORD': 'Keyboard', 'PIANO CLASSICAL': 'Keyboard', 'PIANO ROMANTIC': 'Keyboard', 'IMPRESSIONIST': 'Keyboard', 'RAGTIME': 'Keyboard',
  'CHARACTER PIECE': 'Keyboard', 'ORGAN': 'Keyboard', 'STRING QUARTET': 'Chamber', 'CHAMBER': 'Chamber', 'LUTE AND GUITAR': 'Guitar and lute',
  'RENAISSANCE DANCE': 'Dance tunes', 'BAROQUE DANCE': 'Dance tunes', 'ROMANTIC DANCE': 'Dance tunes', 'FIDDLE DANCE': 'Dance tunes',
  'MARCH': 'Orchestra and band', 'BRASS': 'Orchestra and band',
};
/** @param {{ family?: string, beginner?: string | boolean }} e */
const kindOfFamily = e => e.beginner === 'Christmas carols' ? 'Carols' : e.beginner === 'Folk songs' || e.beginner === 'Nursery rhymes' ? e.beginner
  : FAMILIES[String(e.family || '').toUpperCase()] || OTHER;
const OTHER = 'Other works';
/** the forms that a title names, the first that fits @type {[RegExp, string][]} */
const FORMS = [
  [/\bBWV\s*0?(84[6-9]|85\d|86\d)\b/i, 'The Well-Tempered Clavier, Book I'], [/\bBWV\s*0?(8[78]\d|89[0-3])\b/i, 'The Well-Tempered Clavier, Book II'],
  [/\bBWV\s*0?988\b|goldberg/i, 'Goldberg Variations'], [/\bBWV\s*0?(77[2-9]|78\d|79\d|80[01])\b/i, 'Inventions and sinfonias'],
  [/without words|ohne worte/i, 'Songs Without Words'], [/\bnocturne/i, 'Nocturnes'], [/\bmazurka|\bmazurek/i, 'Mazurkas'], [/\bwaltz|\bvalse|\bwalzer/i, 'Waltzes'],
  [/\bpolonaise/i, 'Polonaises'], [/\bballade/i, 'Ballades'], [/\bscherz/i, 'Scherzos'], [/\bbagatelle/i, 'Bagatelles and other piano pieces'],
  [/\betude|\bstudy\b|\bstudies\b|\bcaprice|\bexercise/i, 'Studies'], [/\bsymphon/i, 'Symphonies'], [/\bconcert[oi]\b/i, 'Concertos'],
  [/\bquartet/i, 'Quartets'], [/\bsonatina/i, 'Sonatinas'], [/\bsonata/i, 'Sonatas'], [/\bsuite\b|\bpartita/i, 'Suites and partitas'],
  [/\bcantata/i, 'Cantatas'], [/\bprelud|\bpraelud|\bpraeambul/i, 'Preludes'], [/\bfug(ue|a)\b/i, 'Fugues'], [/\bchorale?\b/i, 'Chorales'],
  [/\b(minuet|menuet|menuetto|gavotte|gigue|bourree|sarabande|polka|hornpipe|reel|jig|dances?)\b/i, 'Dance tunes'],
];
/** sets of our own that are called as the form is @type {Record<string, string>} */
const SAME = { 'Piano sonatas': 'Sonatas', [OTHER]: '' };
/** one composer under two names @type {Record<string, string>} */
const ALSO = { 'Franz Gruber': 'Franz Xaver Gruber', 'Henry Smart': 'Henry Thomas Smart', 'Fanny Mendelssohn': 'Fanny Hensel' };
const order = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const plain = (/** @type {string} */ s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const label = (/** @type {string} */ s) => s.trim().replace(/\s+/g, ' ');
/** who wrote it, '' where nobody knows @param {{ composer?: string }} p */
const composerOf = p => { const c = label(p.composer || ''); return /^(anonymous|traditional|unknown)\b/i.test(c) ? '' : ALSO[c] || c; };
/** a composer as a list has them, by surname @param {string} name */
const bySurname = name => {
  if (/^Josquin\b/.test(name)) return name;
  if (/Saint-Georges$/.test(name)) return 'Saint-Georges, Joseph Bologne';
  const [, first, last] = /^(.+?) ((?:(?:van|von|de|di|da|del|Le|De) )*\S+(?: (?:I|II|III))?)$/.exec(name) || [];
  const [, of, rest] = /^((?:(?:van|von|de|di|da|del|De) )+)(.+)$/.exec(last || '') || [];
  return !last ? name : of ? rest + ', ' + first + ' ' + of.trim() : last + ', ' + first;
};
/** a title without what tells one arrangement from another @param {string} title */
const coreTitle = title => plain(label(title)).toLowerCase().replace(/,\s*(easy|first version|simplified|simple arrangement)\b.*$/, '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();

/** in groups (Map.groupBy is not on every phone) @template T @param {T[]} list @param {(x: T) => string} by @returns {Map<string, T[]>} */
function grouped(list, by) {
  /** @type {Map<string, T[]>} */ const out = new Map();
  for (const x of list) { const k = by(x), g = out.get(k); if (g) g.push(x); else out.set(k, [x]); }
  return out;
}
/** One row for each work, which has its arrangements in `versions`: the server says which work a score is of, and ours go by title.
 * @param {ScorePiece[]} pieces @returns {ScorePiece[]} */
function works(pieces) {
  const groups = grouped(pieces, p => p.work ? 'w:' + p.work : p.builtIn ? 'b:' + composerOf(p).toLowerCase() + '|' + coreTitle(p.title) : 'i:' + p.id);
  return [...groups.values()].map(list => {
    list.sort((a, b) => (b.workBest ? 1 : 0) - (a.workBest ? 1 : 0) || (a.edition ? 1 : 0) - (b.edition ? 1 : 0)
      || (/\beasy\b/i.test(a.title) ? 1 : 0) - (/\beasy\b/i.test(b.title) ? 1 : 0) || order.compare(a.title, b.title));
    const [first] = list;
    if (!first) throw new Error('a group of no scores');
    return list.length > 1 ? { ...first, versions: list, workVersions: list.length } : first;
  });
}
/** pieces of one title are one set, in the order of their numbers @param {ScorePiece[]} pieces @returns {(ScoreFolder | ScorePiece)[]} */
function sets(pieces) {
  const numbers = (/** @type {ScorePiece} */ a, /** @type {ScorePiece} */ b) => order.compare(a.catalogue || '', b.catalogue || '')
    || (a.movement || 0) - (b.movement || 0) || order.compare(a.subtitle || '', b.subtitle || '');
  /** @type {(ScoreFolder | ScorePiece)[]} */
  const filed = [];
  for (const list of grouped(pieces, p => label(p.title).normalize().toLowerCase()).values())
    filed.push(...(list.length === 1 ? list : [{ name: label(list[0]?.title || ''), count: list.length, set: true, items: list.sort(numbers) }]));
  return filed.sort((a, b) => placeIn(a) - placeIn(b) || order.compare(nameOf(a), nameOf(b)));
}
/** a piece's number in Bach's catalogue, and its place in the set it is of: a prelude is before its fugue @param {ScoreFolder | ScorePiece} x */
const placeIn = x => { const p = 'items' in x ? x.items[0] : x; if (!p || 'items' in p) return 1e9; const n = /\bBWV\s*(\d+)/i.exec(p.title + ' ' + (p.catalogue || '') + ' ' + (p.subtitle || '')); return (n ? Number(n[1]) * 1000 : p.no && p.set ? 0 : 1e9) + (p.set ? p.no || 0 : 999); };
const nameOf = (/** @type {ScoreFolder | ScorePiece} */ x) => 'name' in x ? x.name : x.title;
const formOf = (/** @type {ScorePiece} */ p) => { const says = plain(p.title + ' ' + (p.subtitle || '') + ' ' + (p.catalogue || '')); return FORMS.find(([re]) => re.test(says))?.[1] || ''; };
/** A composer's pieces by kind: the set a piece is of, or the form in its title where there are two or more of it, or what plays it.
 * One kind alone needs no folder, and nor do a few pieces. @param {ScorePiece[]} pieces @returns {(ScoreFolder | ScorePiece)[]} */
function kinds(pieces) {
  const own = pieces.map(p => (p.set ? SAME[p.set] ?? p.set : '') || formOf(p)), many = new Map();
  for (const k of own) many.set(k, (many.get(k) || 0) + 1);
  const shelfOf = (/** @type {ScorePiece} */ p) => !p.shelf || p.shelf === 'Unsorted' || p.shelf === "Beginner's pieces" ? OTHER : p.shelf;
  const groups = grouped(pieces.map((p, i) => ({ p, kind: [own[i]].find(k => k && (many.get(k) || 0) > 1) || shelfOf(p) })), x => x.kind);
  if (groups.size < 2 || (pieces.length < 7 && !pieces.some(p => p.set && SAME[p.set] !== ''))) return sets(pieces);
  return [...groups].sort(([a], [b]) => Number(a === OTHER) - Number(b === OTHER) || order.compare(a, b))
    .map(([name, list]) => ({ name, count: list.length, items: sets(list.map(x => x.p)) }));
}
/** The collection as folders: each composer by surname, with the traditional pieces last. @param {ScorePiece[]} pieces works, as works() gives them @returns {ScoreFolder[]} */
function tree(pieces) {
  return [...grouped(pieces, composerOf)].map(([who, list]) => ({ name: who ? bySurname(who) : msg('scores-traditional'), count: list.length, items: kinds(list), known: !!who }))
    .sort((a, b) => Number(b.known) - Number(a.known) || order.compare(a.name, b.name)).map(({ known: _, ...folder }) => folder);
}
/** whether a piece, or one of its arrangements, is what is looked for @param {ScorePiece} piece @param {ScoreFilter} f */
function matches(piece, f) {
  const has = (/** @type {unknown[]} */ l, /** @type {string} */ w) => plain(l.filter(Boolean).join(' ')).toLowerCase().includes(w);
  const q = plain(f.q || '').toLowerCase().split(/\s+/).filter(Boolean), low = (/** @type {string | undefined} */ s) => plain(s || '').toLowerCase();
  return (piece.versions || [piece]).some(p => (!f.instrument || has([p.instruments], low(f.instrument)))
    && (!f.level || low(p.level) === low(f.level)) && (!f.meter || p.meter === f.meter)
    && (!f.tag || has([p.tags, p.genres, p.family, p.beginner, p.set], low(f.tag)))
    && q.every(w => has([p.title, p.subtitle, p.composer, p.catalogue, p.instruments, p.key, p.meter, p.tags, p.genres, p.family, p.set, p.shelf, p.about], w)));
}
/** every work: ours, and the server's where there is one. Without it, ours @returns {Promise<ScorePiece[]>} */
async function all() {
  const own = await builtIn();
  return works(await check() ? [...own, ...await shelf()] : own);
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
  shelf,
  builtIn,
  all,
  works,
  tree,
  matches,
  ownSong,
  check,
  creditForBuiltIn,
  /** how many there are, where OWN come with Stellate @param {number} own */
  count: own => own + (info?.counts.works ?? info?.counts.available ?? 0),
  reset() { ++generation; ++turn; has = null; info = null; checking = null; builtInPromise = null; seen.clear(); shelves.clear(); Host.nextFrame?.(); },
};
A.scores = ScoresApi;
window.S88Scores = ScoresApi;

/** a score's song opens, and it is said @param {string} id @param {Song} song */
function put(id, song) {
  const bad = Schema.validate(song);
  if (bad.length) throw new Error(bad[0]);
  if (!A.setSong(song, null, { label: msg('scores-open-label'), quiet: true })) throw new Error(A.songNo);
  Host.say(msg('scores-opened', { name: song.name }));
  return { id, name: song.name, note: song.note, tracks: song.tracks.length };
}
const PAGE = 100;
C.defs('files', [
  {
    id: 'scores.list', outside: 'it waits for the library',
    args: { composer: 'str?', kind: 'str?', text: 'str?', from: 'int?' },
    label: () => msg('scores-list-label'),
    icon: 'studyNotes',
    writes: [],
    tip: () => msg('scores-list-tip'),
    gen: () => ({ composer: 'Chopin' }),
    run: async (_c, a) => {
      const text = String(a.text || ''), found = (await all()).filter(p => !text || matches(p, { q: text }));
      const like = (/** @type {string} */ name, /** @type {string} */ want) => plain(name).toLowerCase().includes(plain(want).toLowerCase());
      /** @type {ScorePiece[]} */
      let pieces = [];
      let folders = tree(found);
      /** @type {(items: (ScoreFolder | ScorePiece)[]) => ScorePiece[]} */
      const inside = items => items.flatMap((/** @type {ScoreFolder | ScorePiece} */ x) => 'items' in x ? inside(x.items) : [x]);
      if (a.composer || a.kind) {
        const items = folders.filter(f => !a.composer || like(f.name, String(a.composer))).flatMap(f => f.items);
        folders = items.flatMap(x => 'items' in x && !x.set ? [x] : []);
        if (a.kind) { pieces = inside(folders.filter(f => like(f.name, String(a.kind))).flatMap(f => f.items)); folders = []; }
        else if (!folders.length || text) pieces = inside(items);
      } else if (text) pieces = found;
      const from = Math.max(0, a.from || 0), shown = pieces.slice(from, from + PAGE);
      Host.say(pieces.length ? msg('scores-works', { count: pieces.length }) : folders.length ? folders.slice(0, 8).map(f => f.name).join('; ') + (folders.length > 8 ? '…' : '') : msg('app-nothing-found'));
      return { n: pieces.length, folders: folders.map(f => ({ name: f.name, count: f.count })), more: from + PAGE < pieces.length,
        scores: shown.map(p => ({ id: p.id, title: p.title, subtitle: p.subtitle || '', composer: p.composer || '', key: p.key || '', meter: p.meter || '', instruments: p.instruments || '', versions: (p.versions || []).map(v => v.id) })) };
    },
  },
  {
    id: 'scores.open',
    args: { id: 'str' },
    label: () => msg('scores-open-label'),
    short: () => msg('scores-open-short'),
    icon: 'open',
    tip: () => msg('scores-open-tip'),
    when: (_c, a) => !a.id || ID_RE.test(String(a.id)),
    whyNot: () => msg('scores-need-id'),
    gen: () => null,
    run: async (_c, a) => {
      const id = String(a.id || '').trim();
      if (!ID_RE.test(id)) { Host.say(msg('scores-need-id')); return false; }
      const mine = ++turn, own = (await builtIn()).find(p => p.id === id);
      if (own) {
        const song = await ownSong(own);
        if (mine !== turn) return false;
        return put(id, song);
      }
      if (!await check()) { Host.say(msg('scores-not-found')); return false; }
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
      return put(id, song);
    },
  },
]);
})();
