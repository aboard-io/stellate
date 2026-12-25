// STELLATE 88 system software: CHANGES, the chords of the harmony lessons (docs/THEORY-PLAN.md, part 4; the lessons are
// ui/spl/studios/theory-harmony/chords-*, their surface os/app/chords-room.js). A chord here is a word: a numeral counted from
// the major scale on the song's home note, whatever the mode ('bVI' is always four whole steps over home), small letters for a
// minor third, and a colour: I  iv  V7  ii7  Imaj7  ii7b5  vii°  bVII9  I5. This reads such a word, spells its notes with the
// right letters, leads each voice to its nearest note, plays the chords in a manner (held, broken, walking, a bossa), and writes
// what is played as the shelf's own text (S88World.voice), so that a lesson's chords go into a song like any example. The
// partials of one low note are here too. Pure: no song, no engine, no drawing. Defines window.S88Changes.
(function (root) {
'use strict';
const X = /** @type {S88ChangesApi} */ ({});
const mod = (/** @type {number} */ n, /** @type {number} */ k) => ((n % k) + k) % k;
const MAJOR = [0, 2, 4, 5, 7, 9, 11], LETTERS = 'CDEFGAB', SIGN = /** @type {Record<string, string>} */ ({ '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' });
/** a colour: semitones over the root, and which letter each is written with, counted from the root's
 * @type {Record<string, { t: number[], l: number[], q: string }>} */
const KIND = {
  MAJ: { t: [0, 4, 7], l: [0, 2, 4], q: '' }, MIN: { t: [0, 3, 7], l: [0, 2, 4], q: 'm' }, DIM: { t: [0, 3, 6], l: [0, 2, 4], q: '°' }, AUG: { t: [0, 4, 8], l: [0, 2, 4], q: '+' },
  7: { t: [0, 4, 7, 10], l: [0, 2, 4, 6], q: '7' }, MAJ7: { t: [0, 4, 7, 11], l: [0, 2, 4, 6], q: 'maj7' }, M7: { t: [0, 3, 7, 10], l: [0, 2, 4, 6], q: 'm7' }, M7B5: { t: [0, 3, 6, 10], l: [0, 2, 4, 6], q: 'm7♭5' }, DIM7: { t: [0, 3, 6, 9], l: [0, 2, 4, 6], q: '°7' },
  6: { t: [0, 4, 7, 9], l: [0, 2, 4, 5], q: '6' }, M6: { t: [0, 3, 7, 9], l: [0, 2, 4, 5], q: 'm6' }, 9: { t: [0, 4, 7, 10, 14], l: [0, 2, 4, 6, 1], q: '9' }, MIN9: { t: [0, 3, 7, 10, 14], l: [0, 2, 4, 6, 1], q: 'm9' }, SUS4: { t: [0, 5, 7], l: [0, 3, 4], q: 'sus4' }, 5: { t: [0, 7], l: [0, 4], q: '5' },
};
const UP = /** @type {Record<string, string>} */ ({ '': 'MAJ', 7: '7', maj7: 'MAJ7', 6: '6', 9: '9', sus4: 'SUS4', '+': 'AUG', 5: '5' }), DOWN = /** @type {Record<string, string>} */ ({ '': 'MIN', 7: 'M7', '7b5': 'M7B5', 6: 'M6', 9: 'MIN9', '°': 'DIM', '°7': 'DIM7' });
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
/** 'Bb' or 'F#' as a letter and a pitch class @param {string} name */
const note = name => { const i = LETTERS.indexOf(String(name || 'C')[0]), a = (String(name).match(/#|♯/g) || []).length - (String(name).slice(1).match(/b|♭/g) || []).length; return { letter: Math.max(0, i), pc: mod(MAJOR[Math.max(0, i)] + a, 12) }; };
/** a pitch class written with this letter @param {number} letter @param {number} pc */
const spell = (letter, pc) => { const l = mod(letter, 7), d = mod(pc - MAJOR[l] + 6, 12) - 6; return LETTERS[l] + (SIGN[d] ?? ''); };
X.note = note;
X.read = word => {
  const m = /^([b#]?)(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(.*)$/.exec(String(word || '')); if (!m) return null;
  const small = m[2] === m[2].toLowerCase(), kind = (small ? DOWN : UP)[m[3]]; if (!kind) return null; const d = ROMAN.indexOf(m[2].toUpperCase());
  return { word: String(word), degree: d, root: mod(MAJOR[d] + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0), 12), kind, small };
};
/** as it is printed: ♭VI, ii7♭5 @param {string} word */
X.show = word => String(word || '').replace(/b/g, '♭').replace(/#/g, '♯');
X.tones = (word, key) => { const c = X.read(word); if (!c) return []; const k = note(key), q = KIND[c.kind]; return q.t.map((t, i) => ({ pc: mod(k.pc + c.root + t, 12), over: t, name: spell(k.letter + c.degree + q.l[i], mod(k.pc + c.root + t, 12)) })); };
X.name = (word, key) => { const c = X.read(word), t = X.tones(word, key); return c && t.length ? t[0].name + KIND[c.kind].q : ''; };
/** the word for these keys, if they make one. The lowest first, as a root @param {number[]} notes @param {string} key */
X.wordOf = (notes, key) => {
  const l = [...notes].sort((a, b) => a - b), pcs = [...new Set(l.map(n => mod(n, 12)))]; if (!pcs.length) return '';
  const NUM = ['I', 'bII', 'II', 'bIII', 'III', 'IV', 'bV', 'V', 'bVI', 'VI', 'bVII', 'VII'], k = note(key).pc;
  for (const r of pcs) for (const [kind, q] of Object.entries(KIND)) { const want = new Set(q.t.map(t => mod(r + t, 12))); if (want.size !== pcs.length || pcs.some(p => !want.has(p))) continue;
    const small = Object.entries(DOWN).find(([, v]) => v === kind), big = Object.entries(UP).find(([, v]) => v === kind), n = NUM[mod(r - k, 12)]; return small ? n.replace(/[IV]+/, x => x.toLowerCase()) + small[0] : n + (big ? big[0] : ''); }
  return '';
};
/** each of these keys, named: by the chord they make, else by the home note's own scale @param {number[]} notes @param {string} key */
X.names = (notes, key) => { const w = X.wordOf(notes, key), t = X.tones(w, key), k = note(key), own = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6]; return notes.map(n => { const pc = mod(n, 12), hit = t.find(x => x.pc === pc); return hit ? hit.name : spell(k.letter + own[mod(pc - k.pc, 12)], pc); }); };

// ---- voices: each to its nearest note
/** a chord's upper notes, close together, as near as may be to the ones before @param {string} word @param {string} key @param {number[]} [prev] @param {number} [middle] */
X.voices = (word, key, prev, middle = 63) => {
  let pcs = X.tones(word, key).map(t => t.pc); if (!pcs.length) return []; if (pcs.length > 4) pcs = pcs.slice(1); // (five notes: the bass has the root)
  const all = []; for (let i = 0; i < pcs.length; ++i) for (let base = 48; base < 72; base += 12) { const o = [...pcs.slice(i), ...pcs.slice(0, i)], l = [base + o[0]]; for (const p of o.slice(1)) l.push(l[l.length - 1] + mod(p - l[l.length - 1], 12)); all.push(l); }
  const far = (/** @type {number[]} */ l) => { const mid = l.reduce((a, b) => a + b, 0) / l.length, home = Math.abs(mid - middle); return prev && prev.length ? prev.reduce((a, p) => a + Math.min(...l.map(n => Math.abs(n - p))), 0) + l.reduce((a, n) => a + Math.min(...prev.map(p => Math.abs(n - p))), 0) + home * 0.35 : home + (l[0] % 12 === pcs[0] ? 0 : 1.5); };
  return all.filter(l => l[0] >= 50 && l[l.length - 1] <= 81).sort((a, b) => far(a) - far(b))[0] || all[0];
};
/** a chord from its root up, the root as near as may be to the last lowest note @param {{ pc: number, over: number }[]} tones @param {number[]} [prev] */
X.shape = (tones, prev) => { const near = prev && prev.length ? prev[0] : 58, r = near + mod(tones[0].pc - near + 6, 12) - 6; return tones.map(t => r + t.over); };
/** the bass's root, in reach of a bass, near where it was @param {number} pc @param {number} [prev] */
X.low = (pc, prev) => { const l = [24, 36].map(b => b + pc).filter(n => n >= 28 && n <= 47); return prev == null ? l[0] ?? 36 + pc : l.sort((a, b) => Math.abs(a - prev) - Math.abs(b - prev))[0] ?? 36 + pc; };

// ---- a manner of playing: what the chords and the bass do in the length of one chord
const NAMES = ['c', 'c#', 'd', 'eb', 'e', 'f', 'f#', 'g', 'ab', 'a', 'bb', 'b'], word = (/** @type {number} */ n) => NAMES[mod(n, 12)] + (Math.floor(n / 12) - 1);
const say = (/** @type {number[]} */ l, /** @type {number} */ len, v = '') => (l.length ? l.length > 1 ? '[' + l.map(word).join(',') + ']' : word(l[0]) : '-') + '@' + len + (l.length ? v : '');
/** keys together for so many steps, as the shelf writes it */
X.text = say;
/** hits at these places of a stretch, each held to the next or to HOLD @param {number[]} l @param {number[]} at0 @param {number} len @param {number} hold */
const at = (l, at0, len, hold) => { const out = []; let s = 0; const hits = at0.filter(x => x < len).sort((a, b) => a - b); if (!hits.length) return say([], len); if (hits[0]) { out.push(say([], hits[0])); s = hits[0]; } hits.forEach((h, i) => { const end = hits[i + 1] ?? len, l1 = Math.min(end - s, hold); out.push(say(l, l1)); if (end - s > l1) out.push(say([], end - s - l1)); s = end; }); return out.join(' '); };
X.MANNERS = ['held', 'broken', 'song', 'walk', 'blues', 'vamp', 'bossa', 'still'];
/** what is played, a string of the shelf's text for each part.
 * shape: the same shape moved whole, its root nearest to the last one's, in place of voices that each go their nearest way.
 * @param {{ word: string, notes?: number[], len: number }[]} places @param {{ key: string, manner?: string, hits?: number[], shape?: boolean }} o */
X.play = (places, o) => {
  const chords = /** @type {string[]} */ ([]), bass = /** @type {string[]} */ ([]), voiced = /** @type {number[][]} */ ([]), key = note(o.key).pc, manner = o.manner || 'held'; let prev = /** @type {number[] | undefined} */ (undefined), low = /** @type {number | undefined} */ (undefined);
  const rootOf = (/** @type {{ word: string, notes?: number[] } | undefined} */ p) => { if (!p) return null; const t = X.tones(p.notes ? X.wordOf(p.notes, o.key) : p.word, o.key); return t.length ? t : p.notes && p.notes.length ? [{ pc: mod(Math.min(...p.notes), 12), over: 0, name: '' }] : null; };
  let from = 0;
  places.forEach((p, i) => {
    const t = rootOf(p), n = p.len; if (!t) { chords.push(say([], n)); bass.push(say([], n)); voiced.push([]); from += n; return; }
    const v = p.notes ? [...p.notes].sort((a, b) => a - b) : o.shape ? X.shape(t, prev) : X.voices(p.word, o.key, prev); prev = v; voiced.push(v); const r = low = X.low(manner === 'still' ? key : t[0].pc, manner === 'walk' || manner === 'blues' ? undefined : low);
    const fifth = t.find(x => x.over >= 6 && x.over <= 8), third = t.find(x => x.over === 3 || x.over === 4 || x.over === 5), f = fifth ? r + mod(fifth.pc - r, 12) : r, f0 = f > 45 ? f - 12 : f, m = third ? r + mod(third.pc - r, 12) : r;
    const next = rootOf(places[(i + 1) % places.length]), to = next ? X.low(next[0].pc) : r;
    if (manner === 'broken' && n >= 8) { const up = v.length > 3 ? [0, 1, 2, 3, 2, 1, 2, 1] : [0, 1, 2, 1, 2, 1, 2, 1]; const l = []; for (let k = 0; k < n / 2; ++k) l.push(say([v[Math.min(v.length - 1, up[k % 8])]], 2, k ? '?' : '')); chords.push(l.join(' ')); bass.push(say([r], n)); }
    else if (manner === 'song' && n === 16) { chords.push(at(v, [0, 6, 12], n, 6)); bass.push([say([r], 6), say([r], 2, '?'), say([f0], 8)].join(' ')); }
    else if ((manner === 'walk' || manner === 'blues') && n === 16) { chords.push(manner === 'walk' ? at(v, [0, 6], n, 4) : at(v, [4, 12], n, 3)); const near = to === r ? (f0 > r ? r + 9 : r - 3) : to > r ? to - 1 : to + 1; bass.push((to === r && i % 2 ? [r, f0, m, f0] : [r, m, f, near]).map(x => say([x], 4)).join(' ')); }
    else if (manner === 'vamp' && n === 16) { chords.push(at(v, i % 2 ? [6, 10] : [6, 14], n, 2)); bass.push([say([r], 4), say([], 2), say([r], 2, '?'), say([f0], 2), say([], 2), say([r + 10 > 47 ? r - 2 : r + 10], 2), say([r], 2, '?')].join(' ')); }
    else if (manner === 'bossa' && n === 16) { chords.push(at(v, (o.hits || [0, 6, 12, 20, 26]).map(h => h - from % 32).filter(h => h >= 0 && h < 16), n, 4)); bass.push(say([r], 8) + ' ' + say([f0 > r ? f0 - 12 >= 28 ? f0 - 12 : f0 : f0], 8)); }
    else { chords.push(say(v, n)); bass.push(say([r], n)); }
    from += n;
  });
  return { chords: chords.join(' | '), bass: bass.join(' | '), voiced };
};

// ---- the partials of one low note: whole numbers of times as fast, so many cents over it, and the piano key nearest
X.partial = (k, low = 36) => { const cents = 1200 * Math.log2(k), key = Math.round(cents / 100); return { k, cents, note: low + key, off: Math.round(cents - key * 100) }; };
/** the twelve keys tuned to the partials of the note they are counted from: 1, 9, 5, 11, 3, 13, 7 and 15 have a key each. The rest stay */
X.tuning = () => { const out = Array.from({ length: 12 }, (_, i) => i * 100); for (const k of [3, 5, 7, 9, 11, 13, 15]) { const p = X.partial(k), c = mod(p.cents, 1200); out[mod(p.note, 12)] = Math.round(c * 100) / 100; } return { name: 'Partials', scale: out.slice(1).concat(1200), keyed: 1 }; };

root.S88Changes = X;
if (typeof module !== 'undefined' && module.exports) module.exports = X;
})(typeof window !== 'undefined' ? window : globalThis);
