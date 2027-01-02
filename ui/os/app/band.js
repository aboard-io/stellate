// STELLATE 88 core: COMPOSE, the Stellate band (docs/STELLATE88.md 8) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const L = window.S88L;
const U = window.S88State.U;
const C = window.S88C;
const Doc = window.S88Doc;
const A = window.S88App;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const clamp = Host.clamp;
// the composer, or the stub without it (L.band)
const bandApi = () => /** @type {BandOrStub} */ (L.band());
const ROLES = ['DRUMS', 'BASS', 'KEYS', 'LEAD'];
const FAM_COL = ['t0', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 'sel', 'link', 'glide', 'ok', 'warn', 'wellHi', 'lcdText', 'accent'];
const AMOUNTS = [25, 50, 75, 100];
/** @type {Map<string, GenreRow>} */
const recCache = new Map();
// who plays in a genre, as words: its instruments (the cast's sounds), for the person deciding
/** @param {GenreRow | null | undefined} rec */
function bandOf(rec) {
  if (!rec) return [];
  const band = bandApi();
  try { const c = band.castOf && !band.stub ? band.castOf(rec.name) : null; if (c && c.sounds) return c.sounds.map(s => /** @type {string} */ (String(s).split(':').pop())); } catch (e) { /* the record's own */ }
  if (Array.isArray(rec.sounds)) return rec.sounds.map(s => /** @type {string} */ (String(s).split(':').pop()));
  if (rec.band && typeof rec.band === 'object') return Object.values(rec.band).map(String);
  return [];
}
// its tempo, key and scale, as words
/** @param {GenreRow | null | undefined} rec */
function aboutOf(rec) {
  if (!rec) return '';
  const band = bandApi(); let scale = '';
  try { scale = rec.mode?.startsWith('=') && band.scaleLabel?.(rec.mode) || (band.scaleOfGenre && !band.stub ? band.scaleOfGenre(rec.name) || '' : ''); } catch (e) { scale = ''; }
  return (rec.bpm || '?') + ' BPM · ' + (M.NOTE_NAMES[rec.key || 0] || '') + ' ' + (rec.scale || scale || rec.mode || '') + (rec.swing ? ' · SWUNG' : '');
}
function select(/** @type {string} */ name) {
  U.band.genre = name;
}
const amount = () => AMOUNTS.includes(U.band.amount) ? U.band.amount : 50;
// NEW SONG's members (drums, bass, keys, lead: on or off), length (LOOP: the peak alone; SHORT: 32 bars at most; FULL)
// and lyric (empty: the style's words), as B.build's options (section 28.8)
const LENGTHS = ['LOOP', 'SHORT', 'FULL'];
const bandMembers = () => (Array.isArray(U.band.members) && U.band.members.length === 4 ? U.band.members : (U.band.members = [1, 1, 1, 1]));
const bandLength = () => LENGTHS.includes(U.band.length) ? U.band.length : 'FULL';
const buildOpts = () => { const L = bandLength(); return { members: bandMembers().map((on, m) => on ? m : -1), whole: L !== 'LOOP', bars: L === 'SHORT' ? 32 : undefined, lyric: String(U.band.lyric || '').trim() || undefined }; };
// the steps COMPOSE makes (its UNDO takes back only these)
const NEW_RX = /^NEW .+ SONG$/, MIX_RX = /^MIX IN .+%$/;
const lastStep = () => { const h = Doc.history[Doc.history.length - 1]; return h && (NEW_RX.test(h.label) || MIX_RX.test(h.label)) ? h.label : null; };
// the LIST: a table, NAME YEAR PLACE FAMILY BPM MODE; a header sorts by its column (again: the other way). By FAMILY (the
// first look) the genres fall under their families, each followed by the ones derived from it; sorted by year, into
// decades (or centuries, before 1900) under headers. A genre without a year sorts last. A click picks a genre; a
// double-click makes its song and plays it on ARRANGE.
/** @type {GenreCol[]} */
const COLS = [['NAME', 'name', 0.34], ['YEAR', 'year', 0.12], ['PLACE', 'place', 0.2], ['FAMILY', 'family', 0.14], ['BPM', 'bpm', 0.08], ['MODE', 'mode', 0.12]];
const yearOf = (/** @type {GenreRow} */ g) => { const y = Array.isArray(g.year) ? g.year[0] : g.year; return typeof y === 'number' && isFinite(y) ? y : null; };
const yr = (/** @type {number} */ y) => y < 0 ? (-y) + ' BC' : String(y);
const yearText = (/** @type {GenreRow} */ g) => { const y = yearOf(g); return Array.isArray(g.year) ? yr(g.year[0]) + ' to ' + yr(g.year[1]) : y != null ? yr(y) : '·'; };
const era = (/** @type {number | null} */ y) => y == null ? 'NO YEAR' : y < 0 ? (Math.ceil(-y / 100) * 100) + 's BC' : y < 1900 ? (Math.floor(y / 100) * 100) + 's' : (Math.floor(y / 10) * 10) + 's';
// the search: the genres whose name, place, family or mode has what was typed (all of them, nothing typed); both views
/** @param {GenreRow[]} list */
function shownOf(list) {
  const q = String(U.band.q || '').toUpperCase().trim();
  return q ? list.filter(g => [g.name, g.place, g.family, g.mode, g.subj, g.scale, g.melody, g.tag, g.practice, g.tuning?.name, g.meter && bandApi().pulse?.(g.meter).name, ...(g.tags || []), ...(g.sounds || [])].some(v => v != null && String(v).toUpperCase().includes(q))) : list;
}
// ======================================================================= what a change did, in plain words
const names = (/** @type {string[]} */ a) => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const lower = (/** @type {Track | null | undefined} */ t) => String((t && t.name) || 'a track').toLowerCase();
/** @param {Song} before @param {Song} after */
function changed(before, after) {
  const out = /** @type {string[]} */ ([]), bt = before.tracks || [], at = after.tracks || [];
  const some = (/** @type {string[]} */ a, /** @type {string} */ one, /** @type {string} */ many) => a.length <= 2 ? names(a) + ' ' + (a.length > 1 ? many : one) : a.length + ' ' + many;
  if (before.bpm !== after.bpm) out.push('tempo ' + before.bpm + ' to ' + after.bpm);
  if (before.scale !== after.scale) out.push('into ' + after.scale);
  const sounds = /** @type {string[]} */ ([]), parts = /** @type {string[]} */ ([]);
  at.forEach((t, i) => {
    const b = bt[i]; if (!b) return;
    if (JSON.stringify([t.patch, t.kit]) !== JSON.stringify([b.patch, b.kit])) sounds.push(lower(t));
    else if (JSON.stringify((t.patterns || []).map(p => p.notes)) !== JSON.stringify((b.patterns || []).map(p => p.notes))) parts.push(lower(t));
  });
  if (at.length > bt.length) out.push(some(at.slice(bt.length).map(lower), 'added', 'added'));
  if (sounds.length) out.push(some(sounds, 'sound', 'sounds'));
  if (parts.length) out.push(some(parts, 'part', 'parts'));
  if (JSON.stringify(before.buses) !== JSON.stringify(after.buses)) out.push('effects');
  return out.length ? out : ['little changed'];
}
// a line of at most 80 characters: the head, then as many of the parts as fit
const line = (/** @type {string} */ head, /** @type {string[]} */ parts) => { const p = parts.slice(); let s = head + p.join(', ') + '.'; while (s.length > 80 && p.length > 1) { p.pop(); s = head + p.join(', ') + '.'; } return s.length > 80 ? s.slice(0, 79) + '…' : s; };
const tell = (/** @type {string} */ s) => { Host.say(s); };
// ======================================================================= the songs
// SMART MIX on a song the band just made, before the screen takes it (so a song made is one undo step): the engine's
// smartMix (src/stellate88/SmartMix.h) with the genre's lean (B.smartMixOpts: its profile, EQ, dynamics, loudness and
// space), its ops applied here. Without an engine (node, a stub): the song as it is.
/** @type {BandParts['smartMixBuilt']} (wants: is that voice to have room made for it? made: a new song, which takes its genre's room,
 * era, microphones and stage; any other keeps its own) */
async function smartMixBuilt(song, genre, { wants = () => true, made = false } = {}) {
  if (!M.smartMix || !M.call) return song;
  try {
    // (smartProfile reads a genre's name too)
    const band = bandApi(), profile = band.smartProfile ? band.smartProfile(/** @type {BandGenreRef} */ (/** @type {unknown} */ (genre))) : band.mixProfile ? band.mixProfile(genre) : null;
    const glue = band.userGlue?.(genre), userMix = band.userMix?.(genre), before = song;
    const opts = band.smartMixOpts ? band.smartMixOpts(genre) : { profile: profile ? (band.smartProfile ? profile : { roleDb: profile.roleDb }) : undefined };
    const r = await M.call('smartMix', Object.assign({ song: JSON.stringify(song) }, opts));
    if (r && Array.isArray(r.ops) && r.ops.length) song = window.S88Ops.applyAll(song, r.ops);
    // a sung lead: the band makes room for its words
    const roles = (r?.report?.tracks || []).reduce((/** @type {string[]} */ a, /** @type {{ t: number, role: string }} */ q) => { a[q.t] = q.role; return a; }, []);
    const room = wants(A.leadVoice(/** @type {any} */ (song))) ? A.voiceRoomOps(/** @type {any} */ (song), roles) : [];
    if (room.length) song = window.S88Ops.applyAll(song, room);
    // the genre's era and microphones, then its console, which plans with them: still one step (docs/CONSOLES.md)
    const gi = window.S88GenreIntel, gr = made && band.genre ? band.genre(genre) : null;
    if (gr) gi.finish(song, gr);
    if (A.consoleFor) { await L.presetsReady('consoles'); const desk = A.consoleFor(genre); if (desk || gr) song = await A.throughConsole(song, desk?.name || ''); }
    // and the rest of what it says: the stage, the room's recording, a region's tuning, the transform
    if (gr) gi.apply(song, gr, { transforms: window.S88Transforms });
    // (what its maker set by hand is over the console and all it brings)
    if (glue !== undefined && song.mix) song.mix.glue = glue;
    userMix?.(before, song);
    const aim = ears() && await A.consoleAim?.(song);
    if (ears() && (aim || newSinger(song) >= 0)) {
      // (its loudness and its balance are its console's: the ears only see that it gets them)
      unheard.set(mark(song), Object.assign({}, opts, aim));
      if (unheard.size > 8) unheard.delete(unheard.keys().next().value || ''); // (made, and never opened)
    }
  } catch (e) { /* the song as the band made it */ }
  return song;
}
// ======================================================================= a new song's levels, by ear
// A singer's words have to be followed, and the notes cannot say whether they are, nor quite how loud any part will be: SMART MIX
// plays the song to itself, and sets the faders by what it hears (SmartListen.h). That takes ten seconds or more, so the song opens and plays at once, and
// the listening goes on behind it, in a worker. What it finds is put in between two phrases, no louder than the song was, and
// what it should be louder (a decibel or two: ui/consoles.js puts it near its loudness) comes up after, half a decibel a second.
const ears = () => /** @type {any} */ (M).smartListen;
/** the track of the lead, if one of the new singers has it; -1: not @param {SongData | Song} song */
const newSinger = song => {
  const t = A.leadVoice(/** @type {any} */ (song)), op = M.layers(song.tracks[t]?.patch).find((/** @type {any} */ o) => o && o.type === 'VOICE');
  return op && /** @type {any} */ (op).engine === M.SINGER_DEFAULTS.engine ? t : -1;
};
/** songs the band has made that nobody has listened to, and how SMART MIX is to @type {Map<string, { target: number }>} */
const unheard = new Map();
const mark = (/** @type {SongData | Song} */ s) => JSON.stringify([s.band?.genre, s.band?.seed, s.tracks.map(t => [t.name, t.level])]);
/** is the lead in a phrase, or about to be? (three sixteenths on: a change takes that long to reach the ear) */
const inPhrase = () => {
  const t = newSinger(M.song), st = /** @type {Partial<EngineStatus>} */ (M.status || {}), at = (st.playStep || [])[t];
  const pat = M.song.tracks[t]?.patterns[Math.max(0, (st.cur || [])[t] | 0)];
  if (!pat || at == null || at < 0) return false;
  const len = Math.max(1, pat.len);
  return pat.notes.some(n => [-len, 0, len].some(k => n.s + k < at + 3 && n.s + k + (n.l || 1) > at - 1));
};
/** @type {AbortController | null} */
let listening = null;
/** the song just opened, listened to; what a hand has moved since stays where the hand put it @param {{ target: number }} opts */
async function listenBehind(opts) {
  listening?.abort();
  const mine = listening = new AbortController(), song = JSON.parse(JSON.stringify(M.song)), step = Doc.history[Doc.history.length - 1];
  const names = (/** @type {Song} */ s) => JSON.stringify(s.tracks.map(t => t.name)), get = window.S88Ops.get;
  try {
    const heard = await ears()(Object.assign({ song: JSON.stringify(song) }, opts, { eq: 0, inserts: 0, first: 12, most: 40, enough: 12 }), mine.signal);
    while (!mine.signal.aborted && A.playing() && inPhrase()) await new Promise(ok => setTimeout(ok, 40));
    if (mine.signal.aborted || !heard?.ops || names(song) !== names(M.song)) return;
    const ops = heard.ops.filter((/** @type {Op} */ o) => o.op === 'set' && JSON.stringify(get(M.song, o.path)) === JSON.stringify(get(song, o.path)));
    const before = heard.report?.heard?.before, louder = clamp(opts.target - before || 0, 0, 24);
    const trim = ops.find((/** @type {Op} */ o) => o.path.join() === 'mix,gain'), full = trim?.value;
    if (trim) trim.value = A.playing() ? Math.max(-24, full - louder) : full;
    if (!Doc.settle(ops, step)) return;
    tell('SMART MIX has heard the song and set its levels.');
    for (let gain = trim?.value; trim && gain < full;) {
      await new Promise(ok => setTimeout(ok, 1000));
      if (mine.signal.aborted || M.song.mix?.gain !== gain) return; // (a hand has the fader now)
      gain = A.playing() ? Math.min(full, gain + 0.5) : full;
      Doc.settle([window.S88Ops.set(['mix', 'gain'], gain)], step);
    }
  } catch (e) { if (!mine.signal.aborted) (window.S88Faults || console).warn('SMART MIX could not listen, so the levels are by the notes', e); }
}
Doc.listeners.push((why, ops) => {
  if (why !== 'load' && !ops?.some(o => !o.path.length)) return;
  listening?.abort(); // (another song: what it was hearing is gone)
  const key = mark(M.song), opts = unheard.get(key);
  if (!opts || !unheard.delete(key)) return;
  A.settling = listenBehind(opts);
});
// one at a time (ANOTHER pressed quickly: each song in its turn)
/** @type {Promise<unknown>} */
let queue = Promise.resolve();
/** @type {<T>(f: () => T | PromiseLike<T>) => Promise<T>} */
const serial = f => (queue = queue.then(f, f));
// MIX IN: this song pushed toward the genre by the amount; heard at once (playing: from the next bar, where it is)
function mixIn(/** @type {string} */ name) {
  return serial(async () => {
    const band = bandApi(), amt = amount();
    if (!band.moreLike) { tell('MIX IN is not available'); return; }
    try {
      const before = M.song;
      let out = band.moreLike(JSON.parse(JSON.stringify(Doc.own())), { genre: name, amount: amt, seed: U.band.seed });
      out = await smartMixBuilt(out, name, { wants: lead => A.hasVoiceRoom(before, lead) }); // (a song without that room did not ask for it)
      if (!A.replaceSong(A.freeRefs(/** @type {any} */ (out)), 'MIX IN ' + name + ' ' + amt + '%')) throw Error(A.songNo);
      if (A.chart().state === 'STOPPED') A.transport('PLAY'); else if (M.flush) M.flush();
      tell(line('Pushed ' + amt + '% toward ' + name + ': ', changed(before, M.song)));
    } catch (e) { tell("Couldn't: " + /** @type {Error} */ (e).message); }
  });
}
// UNDO: the last NEW SONG or MIX IN taken back (playing: at the next bar, as it came)
function undo() {
  const st = lastStep(); if (!st) return;
  A.undo();
  const restored = M.song.band;
  if (NEW_RX.test(st) && restored?.genre === U.band.genre && restored?.seed >= 1 && restored.seed <= 9999) {
    U.band.seed = restored.seed;
  }
  if (M.flush) M.flush();
  tell('Undone: ' + st + '.');
}
const pickArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const gl = bandApi().genres(); return gl.length ? { name: gl[rnd(r, gl.length)].name } : null; };
C.defs('band', [
  { id: 'band.seed', args: { value: 'int' }, label: 'THE SEED', noIcon: 'a number', tip: 'The same seed makes the same song', gen: (c, r) => ({ value: 1 + rnd(r, 9999) }), run: (c, a) => { U.band.seed = clamp(a.value | 0, 1, 9999); } },
  { id: 'band.member', whyNot: 'The band has four players', args: { m: 'int' }, label: (c, a) => (bandMembers()[a.m] ? 'LEAVE OUT THE ' : 'BRING IN THE ') + (ROLES[a.m] || ''), short: (c, a) => ROLES[a.m] || '', noIcon: 'a toggle', on: (c, a) => !!bandMembers()[a.m], when: (c, a) => a.m >= 0 && a.m < 4,
    tip: 'Who plays in the song NEW SONG makes (one at least)', gen: (c, r) => ({ m: rnd(r, 4) }),
    run: (c, a) => { const ms = bandMembers().slice(); ms[a.m] = ms[a.m] ? 0 : 1; if (ms.some(Boolean)) U.band.members = ms; else Host.say('One member at least'); } },
  { id: 'band.length', whyNot: () => 'The lengths are ' + LENGTHS.join(', '), args: { value: 'str' }, label: (c, a) => 'LENGTH: ' + (a.value ?? 'WHOLE'), noIcon: 'a choice', on: (c, a) => bandLength() === a.value, when: (c, a) => LENGTHS.includes(a.value),
    tip: 'How long the new song runs: the peak alone, 32 bars at most, or the whole form', gen: (c, r) => ({ value: LENGTHS[rnd(r, 3)] }), run: (c, a) => { U.band.length = a.value; } },
  { id: 'band.lyric', args: { value: 'str' }, label: 'THE LYRIC', noIcon: 'text', tip: 'What the singer sings, a syllable a note (empty: the style\'s words)', gen: (c, r) => ({ value: ['', 'here we go again', 'sing a song of night'][rnd(r, 3)] }),
    run: (c, a) => { U.band.lyric = String(a.value || '').slice(0, 240); } },
  { id: 'band.mixAmount', whyNot: () => 'The amounts are ' + AMOUNTS.join(', '), args: { value: 'int' }, label: (c, a) => 'MIX IN ' + (a.value ?? 100) + '%', noIcon: 'a choice', on: (c, a) => amount() === a.value, when: (c, a) => AMOUNTS.includes(a.value),
    tip: (c, a) => 'How far MIX IN pushes this song toward the genre: ' + (a.value ?? 100) + '%' + (a.value === 100 ? ', the genre playing it' : ''), gen: (c, r) => ({ value: AMOUNTS[rnd(r, AMOUNTS.length)] }), run: (c, a) => { U.band.amount = a.value; } },
]);
// what the page's drawing reads
// a song made: COMPOSE steps aside for ARRANGE
A.toArrange = () => Host.go('arrange');
A.bandParts = { bandApi, rnd, clamp, ROLES, FAM_COL, AMOUNTS, recCache, bandOf, aboutOf, select, amount, LENGTHS, bandMembers, bandLength, buildOpts, lastStep, COLS, yearOf, yearText, era, shownOf, names, line, tell, smartMixBuilt, serial, mixIn, undo, pickArgs };
})();
