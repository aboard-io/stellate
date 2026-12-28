// STELLATE 88 core: THE STELLATE 85 AS A LAB (lab-store.js), which is how it stands in a rack (rack-lab.js; docs/RACKS.md, Whole
// instruments). What a piece is and how it sounds are ui/stellate-85-voices.js. The studio's own page keeps its piece in song.s85, and a
// track that has it as its instrument in host.state: host-studios.js. In a rack its four parts are tracks of the engine's own
// (rack-tracks.js), which play the piece where the song is.
//   the state   { part: which part the keys play, plays: 'SONG' the piece from its first place to its last, round and round, or
//               'PATTERNS' a pattern of it for each of the track's, piece }
//   its acts    chip, fm, speech, drums { value: a sound by its name or its digits, digit: 1 to 8, or one of them to that }
//               notes { pattern, part, value: a list }, piece { value }: anything else of it
(function (/** @type {any} */ root) {
'use strict';
const D = root.S88S85, Store = root.S88LabStore; if (!D || !Store) return;
const PARTS = D.TRACKS.map((/** @type {any} */ T) => T.name), same = Store.same;
/** what the keys play, and which of the four each is @type {Record<string, number[]>} */
const KEYS = { ...Object.fromEntries(PARTS.map((/** @type {string} */ n, /** @type {number} */ t) => [n, [t]])), ALL: [0, 1, 2] };
const PLAYS = ['SONG', 'PATTERNS'], read = (/** @type {any} */ x) => { const o = x && typeof x === 'object' ? x : {}; return { part: KEYS[o.part] ? o.part : 'CHIP', plays: PLAYS.includes(o.plays) ? o.plays : 'SONG', piece: D.clean(o.piece) }; };
/** @type {Record<string, any>} */
const SET = {
  part: { path: ['part'], name: 'KEYS PLAY', names: Object.keys(KEYS) }, plays: { path: ['plays'], name: 'PLAYS', names: PLAYS },
  ...Object.fromEntries(D.TRACKS.flatMap((/** @type {any} */ T, /** @type {number} */ t) => [
    [T.id + '.level', { path: ['piece', 'tracks', t, 'level'], name: T.name + ' VOLUME', lo: 0, hi: 15, step: 1, int: 1, def: 12, show: String }],
    [T.id + '.mute', { path: ['piece', 'tracks', t, 'mute'], name: T.name + ' MUTE', lo: 0, hi: 1, step: 1, int: 1, def: 0, show: (/** @type {number} */ v) => (v ? 'MUTED' : 'HEARD') }]])),
};
const sound = (/** @type {number} */ t) => (/** @type {any} */ s, /** @type {any} */ a) => {
  const x = s.piece.tracks[t], v = String(a.value ?? '').toUpperCase().replace(/[ -]/g, '');
  if (a.digit != null) { const k = Math.round(+a.digit) - 1, n = typeof a.value === 'number' ? Math.round(a.value) : v.length === 1 ? D.HEX.indexOf(v) : -1; if (!(k >= 0 && k < 8)) return 'A sound has eight digits, 1 to 8'; if (!(n >= 0 && n < 16)) return a.value + ' is not a digit from 0 to F'; x.code = D.withDigit(x.code, k, n); return undefined; }
  const hit = D.SOUNDS[t].find((/** @type {any} */ q) => q.name === String(a.value).toUpperCase().trim()); if (!hit && !D.isCode(v)) return PARTS[t] + ' has no sound called ' + a.value; x.code = hit ? hit.code : v; return undefined;
};
/** what differs between two pieces, as acts: one part's notes in one pattern, or the whole of it (its sounds and volumes have their own) */
const rest = (/** @type {any} */ was, /** @type {any} */ is) => {
  const a = was.piece, b = is.piece, out = /** @type {[string, any][]} */ ([]), pats = a.pats.length === b.pats.length && a.pats.every((/** @type {any} */ p, /** @type {number} */ i) => p.len === b.pats[i].len);
  const more = pats ? b.pats.flatMap((/** @type {any} */ p, /** @type {number} */ i) => p.notes.map((/** @type {any} */ n, /** @type {number} */ t) => (same(n, a.pats[i].notes[t]) ? null : ['notes', { pattern: i + 1, part: PARTS[t], value: Store.clone(n) }])).filter(Boolean)) : [];
  if (!pats || more.length > 2 || !same(a.chain, b.chain) || a.name !== b.name || a.bpm !== b.bpm) return [['piece', { value: Store.clone(b) }]];
  out.push(...more); D.TRACKS.forEach((/** @type {any} */ T, /** @type {number} */ t) => { if (a.tracks[t].code !== b.tracks[t].code) out.push([T.id, { value: b.tracks[t].code }]); }); return out;
};
Store.define({
  id: 's85', title: S88L10n.t('ui-lab-s85-stellate-85-title'), fresh: () => read(null), read, keys: () => Object.keys(SET), setting: (/** @type {any} */ _s, /** @type {string} */ k) => (Object.hasOwn(SET, k) ? SET[k] : null), rest,
  acts: {
    ...Object.fromEntries(D.TRACKS.map((/** @type {any} */ T, /** @type {number} */ t) => [T.id, sound(t)])),
    notes: (/** @type {any} */ s, /** @type {any} */ a) => { const p = s.piece.pats[Math.round(+a.pattern) - 1], t = PARTS.indexOf(String(a.part).toUpperCase()); if (!p) return S88L10n.t('ui-lab-s85-the-piece-has-length-patterns-notice', { length: String(s.piece.pats.length) }); if (t < 0) return S88L10n.t('ui-lab-s85-its-parts-are-value-notice', { value: String(PARTS.join(', ')) }); if (!Array.isArray(a.value)) return 'VALUE is a list of notes'; p.notes[t] = D.fit(t, a.value, p.len); return undefined; },
    piece: (/** @type {any} */ s, /** @type {any} */ a) => { if (!a.value || typeof a.value !== 'object' || !Array.isArray(a.value.pats)) return 'VALUE is a piece: docs/STELLATE-85.md'; s.piece = D.clean(a.value); return undefined; },
  },
});

/** @type {WeakMap<object, any>} */ const made = new WeakMap();
/** the four parts of STATE as tracks for the engine, before they are any track's of the song: one long pattern each, the whole piece,
 * which goes by the song's own place; or its patterns. Kept with the state: they are the same objects until it changes @param {any} state @returns {any[]} */
const tracks = state => {
  const p = state.piece; let l = made.get(state); if (l) return l; l = D.tracks(p, root.S88Edits, 0);
  if (state.plays === 'SONG') {
    const starts = D.starts(p), len = p.chain.reduce((/** @type {number} */ s, /** @type {number} */ i) => s + p.pats[i].len, 0);
    l.forEach((/** @type {any} */ tr) => { const q = { ...tr.patterns[0], name: 'PIECE', len, clock: 'FREE' }; q.notes = p.chain.flatMap((/** @type {number} */ i, /** @type {number} */ k) => tr.patterns[i].notes.map((/** @type {any} */ n) => ({ ...n, s: n.s + starts[k] }))); tr.patterns = [q]; });
  }
  made.set(state, l); return l;
};
/** how loud part T is: its volume, and what evens its sound with the others, which a track of the song has in its strip and a lent one has not @param {any} state @param {number} t */
const loud = (state, t) => { const x = state.piece.tracks[t], p = tracks(state)[t].patch; return x.mute ? 0 : D.volumeOf(x.level) / 100 * Math.pow(10, (t < 3 && p.gain || 0) / 20); };
root.S88Lab85 = { read, tracks, loud, keys: (/** @type {any} */ s) => KEYS[s.part], PARTS };
})(typeof window !== 'undefined' ? window : globalThis);
