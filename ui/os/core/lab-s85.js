// STELLATE 88 core: THE STELLATE 85 AS A LAB (lab-store.js), which is how it stands in a rack (rack-lab.js; docs/RACKS.md, Whole
// instruments). What a piece is and how it sounds are ui/stellate-85-voices.js. The studio's own page keeps its piece in song.s85, and a
// track that has it as its instrument in host.state: host-studios.js. In a rack its four parts are tracks of the engine's own
// (rack-tracks.js), which play the piece where the song is.
//   the state   { part: which part the keys play, plays: 'SONG' the piece from its first place to its last, round and round, or
//               'PATTERNS' a pattern of it for each of the track's, piece }
//   its acts    chip, fm, speech, drums { value: a sound by its name or its digits, digit: 1 to 8, or one of them to that }
//               notes { pattern, part, value: a list }, piece { value }: anything else of it
(function (root) {
'use strict';
const D = root.S88S85, Store = root.S88LabStore; if (!D || !Store) return;
const PARTS = D.TRACKS.map(T => T.name), same = Store.same;
/** @param {unknown} o @param {string} k @returns {unknown} */
const prop = (o, k) => (o && typeof o === 'object' && k in o ? Reflect.get(o, k) : undefined);
/** what the keys play, and which of the four each is @type {Record<string, number[]>} */
const KEYS = { ...Object.fromEntries(PARTS.map((n, t) => [n, [t]])), ALL: [0, 1, 2] };
const PLAYS = ['SONG', 'PATTERNS'];
/** @param {unknown} x @returns {S85LabState} */
const read = x => {
  const part = prop(x, 'part'), plays = prop(x, 'plays');
  return {
    part: typeof part === 'string' && Object.hasOwn(KEYS, part) ? part : 'CHIP',
    plays: typeof plays === 'string' && PLAYS.includes(plays) ? plays : 'SONG',
    piece: D.clean(prop(x, 'piece')),
  };
};
/** @type {Record<string, LabSettingDef>} */
const SET = {
  part: { path: ['part'], name: 'KEYS PLAY', names: Object.keys(KEYS) }, plays: { path: ['plays'], name: 'PLAYS', names: PLAYS },
  ...Object.fromEntries(D.TRACKS.flatMap((T, t) => [
    [T.id + '.level', { path: ['piece', 'tracks', t, 'level'], name: T.name + ' VOLUME', lo: 0, hi: 15, step: 1, int: 1, def: 12, show: String }],
    [T.id + '.mute', { path: ['piece', 'tracks', t, 'mute'], name: T.name + ' MUTE', lo: 0, hi: 1, step: 1, int: 1, def: 0, show: (/** @type {number} */ v) => (v ? 'MUTED' : 'HEARD') }]])),
};
/** @typedef {{ value?: unknown, digit?: number, pattern?: number, part?: string }} S85ActArgs */
/** @param {number} t @returns {(s: S85LabState, a: S85ActArgs) => string | undefined} */
const sound = t => (s, a) => {
  const x = s.piece.tracks[t]; if (!x) return undefined;
  const v = String(a.value ?? '').toUpperCase().replace(/[ -]/g, '');
  if (a.digit != null) { const k = Math.round(+a.digit) - 1, n = typeof a.value === 'number' ? Math.round(a.value) : v.length === 1 ? D.HEX.indexOf(v) : -1; if (!(k >= 0 && k < 8)) return 'A sound has eight digits, 1 to 8'; if (!(n >= 0 && n < 16)) return a.value + ' is not a digit from 0 to F'; x.code = D.withDigit(x.code, k, n); return undefined; }
  const hit = (D.SOUNDS[t] || []).find(q => q.name === String(a.value).toUpperCase().trim()); if (!hit && !D.isCode(v)) return PARTS[t] + ' has no sound called ' + a.value; x.code = hit ? hit.code : v; return undefined;
};
/** what differs between two pieces, as acts: one part's notes in one pattern, or the whole of it (its sounds and volumes have their own)
 * @param {S85LabState} was @param {S85LabState} is @returns {[string, object][]} */
const rest = (was, is) => {
  const a = was.piece, b = is.piece;
  /** @type {[string, object][]} */
  const out = [];
  const pats = a.pats.length === b.pats.length && a.pats.every((p, i) => p.len === b.pats[i]?.len);
  /** @type {[string, object][]} */
  const more = [];
  if (pats) b.pats.forEach((p, i) => p.notes.forEach((n, t) => { if (!same(n, a.pats[i]?.notes[t])) more.push(['notes', { pattern: i + 1, part: PARTS[t], value: Store.clone(n) }]); }));
  if (!pats || more.length > 2 || !same(a.chain, b.chain) || a.name !== b.name || a.bpm !== b.bpm) return [['piece', { value: Store.clone(b) }]];
  out.push(...more);
  D.TRACKS.forEach((T, t) => { const bt = b.tracks[t]; if (bt && a.tracks[t]?.code !== bt.code) out.push([T.id, { value: bt.code }]); });
  return out;
};
Store.define({
  id: 's85', title: 'STELLATE 85', fresh: () => read(null), read, keys: () => Object.keys(SET), setting: (_s, k) => (Object.hasOwn(SET, k) ? SET[k] ?? null : null), rest,
  acts: {
    ...Object.fromEntries(D.TRACKS.map((T, t) => [T.id, sound(t)])),
    notes: (s, /** @type {S85ActArgs} */ a) => { const p = s.piece.pats[Math.round(+(a.pattern ?? 0)) - 1], t = PARTS.indexOf(String(a.part).toUpperCase()); if (!p) return 'The piece has ' + s.piece.pats.length + ' patterns'; if (t < 0) return 'Its parts are ' + PARTS.join(', '); if (!Array.isArray(a.value)) return 'VALUE is a list of notes'; p.notes[t] = D.fit(t, a.value, p.len); return undefined; },
    piece: (s, /** @type {S85ActArgs} */ a) => { if (!a.value || typeof a.value !== 'object' || !Array.isArray(prop(a.value, 'pats'))) return 'VALUE is a piece: docs/STELLATE-85.md'; s.piece = D.clean(a.value); return undefined; },
  },
});

/** @type {WeakMap<object, Track[]>} */ const made = new WeakMap();
/** the four parts of STATE as tracks for the engine, before they are any track's of the song: one long pattern each, the whole piece,
 * which goes by the song's own place; or its patterns. Kept with the state: they are the same objects until it changes @param {S85LabState} state @returns {Track[]} */
const tracks = state => {
  const p = state.piece; let l = made.get(state); if (l) return l; l = D.tracks(p, root.S88Edits, 0);
  if (state.plays === 'SONG') {
    const starts = D.starts(p), len = p.chain.reduce((s, i) => s + (p.pats[i]?.len ?? 0), 0);
    l.forEach(tr => { const p0 = tr.patterns[0]; if (!p0) return; const q = { ...p0, name: 'PIECE', len, clock: 'FREE' }; q.notes = p.chain.flatMap((i, k) => (tr.patterns[i]?.notes || []).map(n => ({ ...n, s: n.s + (starts[k] ?? 0) }))); tr.patterns = [q]; });
  }
  made.set(state, l); return l;
};
/** how loud part T is: its volume, and what evens its sound with the others, which a track of the song has in its strip and a lent one has not @param {S85LabState} state @param {number} t */
const loud = (state, t) => { const x = state.piece.tracks[t], p = tracks(state)[t]?.patch; return !x || x.mute ? 0 : D.volumeOf(x.level) / 100 * Math.pow(10, (t < 3 && p?.gain || 0) / 20); };
root.S88Lab85 = { read, tracks, loud, keys: s => KEYS[s.part], PARTS };
})(typeof window !== 'undefined' ? window : globalThis);
