// A tuning as a line of text: read, written, and told of. Everything that takes a typed tuning uses it (tuning.write, the tuning
// room, the lines' menu, the REPL), and everything that asks what pitch a key has (pitchOf). No engine, no screen. S88TuningLine.
//   19 equal   19edo   13 of 3/1   88 cents   5 5 3 5 5 5 3 of 31   9 4 9 9 4 9 9 commas
//   1/1 9/8 5/4 4/3 3/2 5/3 15/8 2/1   204. 386.3 702 1200   0 2 3.5 5 7 9 10.5 (half steps)   8:9:10:11:12:14:16
//   harmonics 8-16   subharmonics 8-16   fifths 696.6 x12   fifths 3/2 x17 5 down   1/4 comma meantone x19
//   hexany 1 3 5 7   2 of 1 3 5 7 9   diamond 1 3 5 7   genus 3 5 7   hz 268 308 357 401 465 538
//   a name in the library, the text of a Scala file (.scl) or of its keyboard map (.kbm)
// and after any of them, or alone over the tuning there is:
//   A=415   C 256   key 69 = 432   on D   on D3   on the key   repeats at 3/1   stretched to 1203   white keys
//   keys 0 . 1 . 2 3 . 4 . 5 . 6 (which note each key plays, . for none)   only keys 36-96   MY NAME: 9/8 ...
(function (root) {
'use strict';
/** @typedef {{ name: string, scale: number[], keyed?: number, root?: number, map?: number[], size?: number, octave?: number, first?: number, last?: number, ref?: number, hz?: number }} Tuning */
const MOST = 256, LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, mod = (a, n) => ((a % n) + n) % n, round = c => Math.round(c * 1e5) / 1e5;
const cents = r => 1200 * Math.log2(r), noteOf = hz => 69 + 12 * Math.log2(hz / 440), hzOf = n => 440 * 2 ** ((n - 69) / 12);

// ======================================================================= the pitch of a key
/** the pitch a key of the keyboard has in a tuning, in semitones (60 is C4, 69 is 440 Hz), or null for a key that plays nothing. As Scala.cpp has it */
function keyPitch(tuning, songKey, n) {
  const sc = tuning && tuning.scale; if (!sc || !sc.length) return n;
  if (n < (tuning.first ?? 0) || n > (tuning.last ?? 127)) return null;
  const at = tuning.keyed ? 60 + (songKey || 0) : tuning.root ?? 60, map = tuning.map || [], size = tuning.size || map.length, turn = tuning.octave || sc.length;
  const of = q => {
    let d = q - at;
    if (size) { const i = mod(d, size), m = map.length ? map[i] ?? -1 : i; if (m < 0) return null; d = Math.floor(d / size) * turn + m; }
    const deg = mod(d, sc.length); return Math.floor(d / sc.length) * sc[sc.length - 1] + (deg ? sc[deg - 1] : 0);
  };
  const c = of(n), ref = tuning.ref >= 0 && tuning.hz > 0 ? of(tuning.ref) : null;
  return c == null ? null : ref == null ? at + c / 100 : noteOf(tuning.hz) + (c - ref) / 100;
}
const whole = t => t && (t.first != null || t.last != null) ? { ...t, first: 0, last: 127 } : t;
const ownRef = t => !!t && t.ref >= 0 && t.hz > 0;
/** the key that sounds nearest a note, before any reference moves it. Keys left out by `only keys` count: the tuning goes on past its edge, so an A of 415 is where it is however few keys there are. Keys that play nothing do not */
function keyNear(tuning, songKey, note) {
  let best = -1, off = Infinity; const all = whole(tuning);
  for (let k = 0; k < 128; ++k) { const p = keyPitch(all, songKey, k); if (p != null && Math.abs(p - note) < off) { best = k; off = Math.abs(p - note); } }
  return best;
}
/** how far the song's reference moves every key, in semitones. The last few are kept: it is asked for every note drawn */
const kept = [];
function shift(song, track) {
  const ref = song.ref; if (!ref || !(ref.hz > 0) || (track && ownRef(track.tuning))) return 0;
  const tuning = (track && track.tuning) || song.tuning || null, key = song.key || 0;
  if (!tuning) return noteOf(ref.hz) - ref.n;
  const was = kept.find(x => x.tuning === tuning && x.key === key && x.n === ref.n && x.hz === ref.hz); if (was) return was.by;
  const k = keyNear(tuning, key, ref.n), by = k < 0 ? 0 : noteOf(ref.hz) - keyPitch(whole(tuning), key, k);
  kept.unshift({ tuning, key, n: ref.n, hz: ref.hz, by }); kept.length = Math.min(kept.length, 8); return by;
}
/** the pitch a key sounds at on a track of the song: its tuning or the song's, at the song's reference. Null: it plays nothing. Drums keep their own pitches */
function pitchOf(song, track, n) {
  if (track && track.mode === 3) return n;
  const p = keyPitch((track && track.tuning) || song.tuning, song.key || 0, n); return p == null ? null : p + shift(song, track);
}
/** how far every key of a track is moved from where its tuning alone puts it, in semitones: by the song's reference, or by the tuning's own */
function moved(song, track) {
  const t = (track && track.tuning) || song.tuning; if (!ownRef(t)) return shift(song, track);
  const all = whole(t), key = song.key || 0, k = keyNear(all, key, 60); return k < 0 ? 0 : keyPitch(all, key, k) + shift(song, track) - keyPitch({ ...all, ref: -1 }, key, k);
}
/** the same, where the reference's note keeps its place (A is 69 whatever its pitch): what a sheet of notes is drawn by */
function placeOf(song, track, n) { const p = pitchOf(song, track, n), ref = song.ref; return p == null || !ref || !(ref.hz > 0) || (track && track.mode === 3) ? p : p - (noteOf(ref.hz) - ref.n); }
/** the note a song is tuned from and its pitch: { n, hz, own }. own: it was chosen; else it is A at 440, or where a tuning's first note stands */
function reference(song, track) {
  const t = (track && track.tuning) || song.tuning;
  if (track && ownRef(track.tuning)) return { n: Math.round(keyPitch(track.tuning, song.key || 0, track.tuning.ref)), hz: track.tuning.hz, own: true };
  if (song.ref && song.ref.hz > 0) return { n: song.ref.n, hz: song.ref.hz, own: true };
  if (ownRef(t)) { const n = Math.round(noteOf(t.hz)); return { n, hz: t.hz, own: true }; }
  if (!t) return { n: 69, hz: 440, own: false };
  const n = t.keyed ? 60 + (song.key || 0) : t.root ?? 60; return { n, hz: hzOf(n), own: false };
}

// ======================================================================= numbers
const REPEATS = { octave: 1200, octaves: 1200, tritave: cents(3), twelfth: cents(3), fifth: cents(3 / 2), fourth: cents(4 / 3) };
/** one step of a list: 5/4, 5:4, 386.3, 204c, 7\12, 2^(7/12), or a whole number, whose meaning the list decides ({ whole }). Null: it is none of them */
function number(w) {
  let m = /^(\d+(?:\.\d+)?)[/:](\d+(?:\.\d+)?)$/.exec(w); if (m) return +m[1] > 0 && +m[2] > 0 ? { c: cents(+m[1] / +m[2]), ratio: true } : null;
  if ((m = /^(\d+)\\(\d+)$/.exec(w))) return +m[2] ? { c: 1200 * +m[1] / +m[2] } : null;
  if ((m = /^(\d+(?:\.\d+)?)\^\(?(\d+)\/(\d+)\)?$/.exec(w))) return +m[1] > 0 && +m[3] ? { c: cents(+m[1]) * +m[2] / +m[3] } : null;
  if ((m = /^(\d+(?:\.\d*)?|\.\d+)(?:c|\u00a2|cents)$/i.exec(w))) return { c: +m[1] };
  if (/^(\d+\.\d*|\.\d+)$/.test(w)) return { c: +w, point: true };
  return /^\d+$/.test(w) ? { whole: +w } : null;
}
/** a size on its own, where a tuning repeats or a step is said: 3/1, 1901.955, 3, octave */
const size = w => { const x = String(w || '').trim().toLowerCase(); if (REPEATS[x]) return REPEATS[x]; const n = number(x); return !n ? NaN : n.whole != null ? (n.whole <= 32 ? cents(n.whole) : n.whole) : n.c; };

// ======================================================================= reading
class Wrong extends Error { constructor(say, word, at) { super(say); this.word = word || ''; this.at = at ?? -1; } }
const no = (say, word, at) => { throw new Wrong(say, word, at); };
const NAMES = () => { try { return api.library() || []; } catch (e) { return []; } }, plain = s => String(s || '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9\u0080-\uffff/]+/g, ' ').trim();
const exact = x => { const w = plain(x), all = w ? NAMES() : []; return all.find(b => plain(b.name) === w) || all.find(b => (b.also || []).some(a => plain(a) === w)) || null; };
/** the tuning of the library that is called this: whole, or the only one that begins or ends with it */
function named(x) {
  const w = plain(x); if (!w) return null; const all = NAMES();
  const own = exact(x); if (own) return own;
  if (w.length < 4) return null;
  const part = all.filter(b => [b.name, ...(b.also || [])].some(a => (' ' + plain(a) + ' ').includes(' ' + w + ' ') || plain(a).startsWith(w)));
  return part.length === 1 ? part[0] : null;
}
/** what a name that nobody has might have been */
function likely(x) {
  const w = plain(x).split(' ').filter(s => s.length > 2), near = (a, b) => { const p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; ++i) { let d = p[0]; p[0] = i; for (let j = 1; j <= b.length; ++j) { const o = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = o; } } return p[b.length]; };
  return NAMES().map(b => ({ b, v: Math.min(...w.flatMap(s => plain(b.name).split(' ').map(q => q.startsWith(s) || s.startsWith(q) && q.length > 3 ? 0 : near(s, q) / Math.max(s.length, q.length)))) })).filter(o => o.v < 0.4).sort((a, b) => a.v - b.v).slice(0, 3).map(o => o.b.name);
}
/** the pitches of an octave from any steps: in order, none twice, and the last where they repeat */
function closed(list, repeat) {
  const turn = repeat || 1200, sc = [...new Set(list.map(round))].filter(c => c > 0.001).sort((a, b) => a - b); if (!sc.length) return repeat ? [round(repeat)] : no(S88L10n.t('ui-tuning-line-a-tuning-needs-two-notes-add-error'));
  if (repeat) { if (sc.at(-1) > turn + 0.01) no(S88L10n.t('ui-tuning-line-a-step-goes-past-the-repeat-error')); if (sc.at(-1) < turn - 0.01) sc.push(round(turn)); return sc; }
  // (a list may leave the octave out. One measured on an instrument has its own, a little short of pure)
  const least = sc.reduce((m, c, i) => Math.min(m, c - (i ? sc[i - 1] : 0)), Infinity); if (sc.at(-1) < 1200 - Math.max(0.01, Math.min(60, 0.4 * least))) sc.push(1200);
  return sc;
}
const folded = (list, turn) => list.map(c => { const f = mod(c, turn); return f < 0.001 || turn - f < 0.001 ? 0 : f; });
const equal = (n, turn) => Array.from({ length: n }, (_, i) => round(turn * (i + 1) / n));
const frac = c => { const r = ratioOf(c); return r ? r[0] + '/' + r[1] : String(Math.round(c * 10) / 10); };
const count = (n, w) => { if (!(n >= 1 && n <= MOST) || n % 1) no(S88L10n.t('ui-tuning-line-step-count-out-of-range-enter-error', { MOST: String(MOST) }), w); return n; };

const booked = b => ({ scale: b.t ? b.t.scale.slice() : equal(12, 1200), name: b.t ? b.t.name : b.name, book: b, twelve: !b.t });
/** the scale in the middle of a line: { scale, name, first? } */
function body(text, repeat) {
  const x = text.trim(), at = text.indexOf(x), turn = repeat || 1200; let m;
  if ((m = /^(?:(?:(\d+)\s*-?\s*)?(?:tone\s+)?(?:equal(?:\s+(?:temperament|steps?|divisions?))?|e\.?d\.?o|t\.?e\.?t|et|ed2)|(?:edo|equal|tet)\s*-?\s*(\d+))$/i.exec(x))) {
    const n = count(+(m[1] || m[2] || 12), m[1] || m[2]); return { scale: equal(n, turn), name: n + ' EQUAL' + (repeat ? ' OF ' + frac(turn) : ''), twelve: n === 12 && !repeat };
  }
  const own = !repeat && exact(x); if (own) return booked(own); // (a name in full, before what its words would say)
  // five steps, three steps ... of an equal division; or its notes, counted from 0
  if ((m = /^(\d+(?:[\s,]+\d+)+)[\s,]+(?:(?:of|in|out of)\s+(\d+)(?:\s*-?\s*(?:equal|edo|tet))?|(?:holdrian\s+)?(commas?|komas?))$/i.exec(x))) {
    const l = m[1].split(/[\s,]+/).map(Number), n = m[3] ? 53 : count(+m[2], m[2]);
    if (l[0] === 0) return { scale: closed(l.map(v => turn * v / n), repeat), name: l.filter(v => v % n).length + 1 + ' OF ' + n + ' EQUAL' };
    // (products taken so many at a time read the same way: 2 of 1 3 5 7. Those have one number before the word)
    let sum = 0; const sc = l.map(v => turn * (sum += v) / n); if (sum > n && sum % n) no(S88L10n.t('ui-tuning-line-the-steps-add-up-to-sum-error', { sum: String(sum), n: String(n) }), m[1], at);
    return { scale: closed(sc, sum > n ? turn * sum / n : repeat), name: (sum < n ? l.length + 1 : l.length) + ' OF ' + n + (m[3] ? ' COMMAS' : ' EQUAL') };
  }
  if ((m = /^(?:(hexany|dekany|pentadekany|eikosany)|(\d)\s+(?:of|from))\s+(\d+(?:[\s,.:*]+\d+){2,})$/i.exec(x))) {
    const f = m[3].split(/[\s,.:*]+/).map(Number), k = m[2] ? +m[2] : { hexany: 2, dekany: 2, pentadekany: 2, eikosany: 3 }[m[1].toLowerCase()], out = [];
    if (k >= f.length || !k || f.some(v => !v)) no(S88L10n.t('ui-tuning-line-use-positive-numbers-and-choose-fewer-error'), x, at);
    const take = (i, left, p) => { if (!left) return void out.push(p); for (let j = i; j <= f.length - left; ++j) take(j + 1, left - 1, p * f[j]); }; take(0, k, 1); if (out.length > MOST) no(S88L10n.t('ui-tuning-line-that-makes-too-many-notes-use-error'), x, at);
    return { scale: closed(folded(out.map(v => cents(v / out[0])), turn), turn), name: k + ' OF ' + f.join(' ') };
  }
  if ((m = /^(diamond|genus|euler(?:\s+genus)?)\s+(\d+(?:[\s,.:*]+\d+)*)$/i.exec(x))) {
    const f = m[2].split(/[\s,.:*]+/).map(Number), d = /^d/i.test(m[1]); if (f.some(v => !v) || f.length > 12) no(S88L10n.t('ui-tuning-line-use-a-short-list-of-positive-error'), x, at);
    const out = d ? f.flatMap(a => f.map(b => a / b)) : f.reduce((l, v) => l.concat(l.map(p => p * v)), [1]); if (out.length > 4 * MOST) no(S88L10n.t('ui-tuning-line-that-makes-too-many-notes-use-error'), x, at);
    return { scale: count(closed(folded(out.map(cents), turn), turn).length) && closed(folded(out.map(cents), turn), turn), name: (d ? 'DIAMOND ' : 'GENUS ') + f.join(' ') };
  }
  if ((m = /^(\d+)\s*(?:(?:equal\s+)?(?:steps?|divisions?|parts?|notes?)\s+)?(?:equal\s+)?(?:of|to|in|ed)\s*(?:a|an|the)?\s*(\S+)$/i.exec(x))) {
    const n = count(+m[1], m[1]), to = size(m[2]); if (!(to > 0 && to <= 12000)) no(S88L10n.t('ui-tuning-line-value-can-t-be-divided-into-error', { value: String(m[2]) }), m[2], at + x.lastIndexOf(m[2]));
    return { scale: equal(n, to), name: Math.abs(to - 1200) < 0.01 ? n + ' EQUAL' : n + ' OF ' + frac(to), twelve: n === 12 && Math.abs(to - 1200) < 0.01 };
  }
  if ((m = /^(?:(?:equal\s+)?steps?\s+of\s+|every\s+)?(\d+(?:\.\d+)?)\s*(?:cents?|c|\u00a2)(?:\s+(?:steps?|each|apart|equal))?$/i.exec(x))) { if (!(+m[1] >= 1 && +m[1] <= 12000)) no(S88L10n.t('ui-tuning-line-step-size-out-of-range-enter-error'), m[1], at); return { scale: [round(+m[1])], name: +(+m[1]).toFixed(3) + ' CENTS' }; }
  if ((m = /^(sub|under)?(?:harmonics?|overtones?|tones?)\s*(?:series\s*)?(\d+)\s*(?:-|to|\.\.+|:)\s*(\d+)$/i.exec(x))) {
    const a = Math.min(+m[2], +m[3]), b = Math.max(+m[2], +m[3]); if (!a || a === b) no(S88L10n.t('ui-tuning-line-the-range-needs-different-start-and-error'), x, at); count(b - a, m[3]);
    return { scale: closed(Array.from({ length: b - a }, (_, i) => cents(m[1] ? b / (b - 1 - i) : (a + 1 + i) / a)), repeat), name: (m[1] ? 'SUBHARMONICS ' : 'HARMONICS ') + a + '-' + b };
  }
  if ((m = /^\d+(?::\d+){2,}$/.exec(x))) { const l = x.split(':').map(Number); if (l.some((v, i) => !v || i && v <= l[i - 1])) no(S88L10n.t('ui-tuning-line-use-positive-numbers-in-rising-order-error'), x, at); return { scale: closed(l.slice(1).map(v => cents(v / l[0])), repeat), name: ('CHORD ' + l.join(' ')).slice(0, 24) }; }
  // a chain: one interval over and over, each brought back inside the octave
  if ((m = /^(?:(?:(?:a\s+)?chain\s+of\s+)?(fifths?|fourths?)|generators?|gen|chain(?:\s+of)?)?\s*(\S+?)?\s*(?:cents)?\s*(?:[x\u00d7*]|times)\s*(\d+)(?:\s*,?\s*(\d+)\s*down)?$/i.exec(x)) && (m[1] || m[2])) {
    const g = m[2] ? size(m[2]) : /^fo/i.test(m[1]) ? cents(4 / 3) : cents(3 / 2); if (!(g > 0)) no(S88L10n.t('ui-tuning-line-value-is-not-a-valid-interval-error', { value: String(m[2]) }), m[2], at + x.indexOf(m[2]));
    return chain(g, count(+m[3], m[3]), m[4] == null ? null : +m[4], turn, (m[1] ? m[1].toUpperCase().replace(/S?$/, 'S') : 'CHAIN OF') + ' ' + frac(g));
  }
  if ((m = /^(?:(\d+)\/(\d+)|(quarter|third|fifth|sixth|half))[\s-]*(syntonic|pythagorean|ditonic)?[\s-]*commas?(?:[\s-]*mean[\s-]?tone)?(?:\s*(?:[x\u00d7*]\s*)?(\d+)(?:\s*notes?)?)?(?:\s*,?\s*(\d+)\s*down)?$/i.exec(x))) {
    const part = m[3] ? 1 / { half: 2, third: 3, quarter: 4, fifth: 5, sixth: 6 }[m[3].toLowerCase()] : +m[1] / +m[2], comma = /^(p|d)/i.test(m[4] || '') ? 12 * cents(1.5) - 8400 : cents(81 / 80); if (!(part >= 0 && part <= 2)) no(S88L10n.t('ui-tuning-line-that-fraction-is-out-of-range-error'), m[1] + '/' + m[2], at);
    return chain(cents(1.5) - part * comma, count(+(m[5] || 12), m[5]), m[6] == null ? null : +m[6], turn, (m[3] ? { half: '1/2', third: '1/3', quarter: '1/4', fifth: '1/5', sixth: '1/6' }[m[3].toLowerCase()] : m[1] + '/' + m[2]) + ' COMMA MEANTONE', 12);
  }
  // pitches in hertz, as an instrument is measured: the first is its first note
  if ((m = /^(?:hz\s+)?(\d+(?:\.\d+)?(?:[\s,;]+\d+(?:\.\d+)?)+)(\s*hz)?$/i.exec(x)) && (/^hz/i.test(x) || m[2])) {
    const l = m[1].split(/[\s,;]+/).map(Number); if (l.some(v => !(v > 0))) no(S88L10n.t('ui-tuning-line-pitch-is-too-low-enter-a-error'), x, at); const low = Math.min(...l);
    return { scale: closed(l.map(v => cents(v / low)), repeat), name: l.length + ' MEASURED', first: low };
  }
  const book = named(x); if (book) return booked(book);
  // a list of steps
  const words = []; for (const w of text.matchAll(/[^\s,;]+/g)) words.push({ w: w[0], at: w.index, v: number(w[0]) });
  if (!words.length) no(S88L10n.t('ui-tuning-line-type-a-tuning-such-as-19-error'));
  const bad = words.findIndex(o => !o.v);
  if (bad >= 0) {
    if (!words.some(o => o.v)) { const l = likely(x); no(S88L10n.t('ui-tuning-line-unknown-tuning-value-value2-error', { value: String(x.slice(0, 40)), value2: String(l.length ? ' Did you mean ' + l.map(nice).join(l.length > 2 ? ', ' : ' or ') + '?' : ' Type a tuning name like meantone.') }), x, at); }
    no(S88L10n.t('ui-tuning-line-value-is-not-a-tuning-step-error', { value: String(words[bad].w.slice(0, 16)) }), words[bad].w, words[bad].at);
  }
  if (words.length === 1) { const v = words[0].v; if (v.whole != null) no(S88L10n.t('ui-tuning-line-a-number-alone-doesn-t-specify-error', { whole: String(v.whole) }), words[0].w, words[0].at); }
  // whole numbers: from 0 they are half steps, unless they go past three octaves of them, and then cents. Beside ratios a small one is a ratio (2 is 2/1), a large one cents
  const nums = words.map(o => o.v.whole ?? (o.v.point ? o.v.c : null)), half = nums[0] === 0 && nums.every(v => v != null && v <= 36) && words[0].v.whole === 0;
  const list = words.map(o => half ? 100 * (o.v.whole ?? o.v.c) : o.v.whole == null ? o.v.c : o.v.whole && o.v.whole <= 8 && nums[0] !== 0 ? cents(o.v.whole) : o.v.whole), far = list.findIndex(c => c > 12000);
  if (far >= 0) no(S88L10n.t('ui-tuning-line-w-exceeds-ten-octaves-enter-a-error', { w: String(words[far].w) }), words[far].w, words[far].at);
  if (list.length > MOST) no(S88L10n.t('ui-tuning-line-step-count-out-of-range-enter-error', { MOST: String(MOST) }), words[MOST].w, words[MOST].at);
  return { scale: closed(list, repeat), name: '' };
}
/** a generator taken so many times, some of them down from the first note */
function chain(g, n, down, turn, name, plainAt) {
  const d = Math.min(n - 1, down ?? (n < 6 ? 0 : Math.floor(n / 4))), sc = closed(folded(Array.from({ length: n }, (_, i) => (i - d) * g), turn), turn);
  return { scale: sc, name: (name + (n === plainAt ? '' : ' X' + n)).slice(0, 24) };
}
const nice = n => n.length < 4 ? n : n.charAt(0) + n.slice(1).toLowerCase();

const pc = (letter, sign) => LETTER[letter.toUpperCase()] + (/[#\u266f]/.test(sign || '') ? 1 : /[b\u266d]/.test(sign || '') ? -1 : 0);
/** a note and its pitch: with no octave said, the octave that lies nearest it */
function fixed(letter, sign, octave, hz, word, at) {
  if (!(hz >= 8 && hz <= 12600)) no(S88L10n.t('ui-tuning-line-pitch-out-of-range-enter-8-error'), word, at);
  const p = pc(letter, sign), n = octave == null ? Math.round((noteOf(hz) - p) / 12) * 12 + p : 12 * (+octave + 1) + p;
  if (!(n >= 0 && n <= 127)) no(S88L10n.t('ui-tuning-line-that-note-is-outside-the-keyboard-error'), word, at);
  if (Math.abs(noteOf(hz) - n) > 12) no(S88L10n.t('ui-tuning-line-value-is-near-value2-hz-hz-error', { value: String(noteName(n)), value2: String(Math.round(hzOf(n))), hz: String(hz), value22: String(noteName(Math.round(noteOf(hz)))) }), word, at);
  return { n, hz: Math.round(hz * 1000) / 1000 };
}
const noteName = n => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][mod(n, 12)] + (Math.floor(n / 12) - 1);

/** the lines of a file that are not remarks */
const lines = text => text.split(/\r\n|\r|\n/).filter(l => l[0] !== '!');
function scl(text) {
  const l = lines(text), name = (l[0] || '').trim(), n = parseInt(l[1], 10); if (!(n >= 1 && n <= MOST)) no(S88L10n.t('ui-tuning-line-invalid-note-count-on-the-second-error', { MOST: String(MOST) }), l[1]);
  const got = l.slice(2).filter(s => s.trim()).slice(0, n); if (got.length < n) no(S88L10n.t('ui-tuning-line-the-file-lists-n-notes-but-error', { n: String(n), length: String(got.length) }));
  const scale = got.map(s => { const w = s.trim().split(/\s+/)[0], v = number(w); if (!v) no(S88L10n.t('ui-tuning-line-value-is-not-a-tuning-step-error', { value: String(w.slice(0, 16)) }), w, text.indexOf(w)); const c = v.whole != null ? (v.whole ? cents(v.whole) : -1) : v.c; if (!(c >= 0 && c <= 100000)) no(S88L10n.t('ui-tuning-line-w-is-out-of-range-use-error', { w: String(w) }), w, text.indexOf(w)); return round(c); });
  if (!(scale.at(-1) > 0)) no(S88L10n.t('ui-tuning-line-the-tuning-repeats-on-the-last-error'));
  return { scale, name: name.toUpperCase().slice(0, 24) };
}
function kbm(text) {
  const l = lines(text).map(s => s.trim().split(/\s+/)[0]).filter(s => s !== ''), [size, first, last, middle, ref, hz, octave] = l.slice(0, 7).map(Number);
  if (!(size >= 0 && size <= MOST) || !(first >= 0 && last <= 127 && first <= last) || !(middle >= 0 && middle <= 127) || !(ref >= 0 && ref <= 127) || !(hz > 0) || !(octave >= 0)) no(S88L10n.t('ui-tuning-line-invalid-keyboard-map-check-the-key-error'));
  const map = l.slice(7, 7 + size).map(w => /^x$/i.test(w) ? -1 : +w); while (map.length < size) map.push(-1);
  return { root: middle, ref, hz, ...(size ? { map, size, ...(octave ? { octave } : {}) } : {}), ...(first ? { first } : {}), ...(last < 127 ? { last } : {}) };
}
const isScl = t => { const l = lines(t); return l.length > 2 && /^\s*\d+\s*(?:$|[^\d\s.,/])?/.test(l[1]) && /^\s*\d+\s*$/.test(l[1]) && !/^\s*\d+\s*$/.test(l[0]); };
const isKbm = t => { const l = lines(t).filter(s => s.trim()); return l.length >= 7 && l.slice(0, 7).every(s => /^\s*\d+(\.\d+)?(\s|$)/.test(s)); };

/** A line of text as a tuning. now: the tuning there is, that a few words alone change; key: the song's.
 *  Gives { t, ref, name, says }: t null is twelve equal; ref the song's reference, when the line says one. Or { error, word, at } */
function readOne(text, { key = 0, now = null } = {}) {
  try {
    const raw = String(text ?? ''); if (/\n/.test(raw.trim())) { // a file's text
      if (isKbm(raw)) { const t = tidy({ ...(now || { name: '12 EQUAL', scale: equal(12, 1200) }), keyed: 0, map: undefined, size: undefined, octave: undefined, first: undefined, last: undefined, ...kbm(raw) }); return { t, name: t.name, map: true }; }
      if (isScl(raw)) { const s = scl(raw); const t = tidy({ name: s.name.replace(/[:=]/g, ' ') || 'OWN', scale: s.scale, ...(s.scale.length === 12 ? { keyed: 1 } : { root: 60 }) }); return { t, name: t.name }; }
    }
    let x = raw.replace(/[\u2013\u2014\u2212]/g, '-').replace(/\s/g, ' '), ref = null, own = {}, named_ = '', repeat = 0, wide = 0, first = 0, any = false;
    const take = (re, fn) => { x = x.replace(re, (...m) => { const at = m.find((v, i) => i && typeof v === 'number'); fn(m, at); any = true; return ' '.repeat(m[0].length); }); };
    const words = /^\s*(harmonics?|subharmonics?|hz|fifths?|generator|chain|keys|repeats?|hexany|diamond|genus)\s*$/i, title = /^\s*([^:=]{1,40}):\s+(?=\S)/.exec(x);
    if (title && /[a-z]/i.test(title[1]) && !words.test(title[1])) { named_ = title[1].trim().slice(0, 24); x = ' '.repeat(title[0].length) + x.slice(title[0].length); }
    take(/\bkeys?\s+(\d{1,3})\s*(?:=|at|is)\s*(\d+(?:\.\d+)?)\s*(?:hz)?/i, (m, at) => { if (+m[1] > 127 || !(+m[2] > 0 && +m[2] <= 20000)) no(S88L10n.t('ui-tuning-line-invalid-key-or-pitch-enter-a-error'), m[0], at); own.ref = +m[1]; own.hz = +m[2]; });
    take(/(?<![\w/.])(?:ref(?:erence)?\s+)?([A-G])([#b\u266f\u266d]?)(-?\d{1,2})?\s*(?:=|\bat\b|\bis\b)\s*(\d+(?:\.\d+)?)\s*(?:hz\b)?/i, (m, at) => { ref = fixed(m[1], m[2], m[3], +m[4], m[0].trim(), at); });
    if (!ref) take(/(?<![\w/.])([A-G])([#b\u266f\u266d]?)(-?\d)?\s+(\d{2,5}(?:\.\d+)?)(?:\s*hz\b)?(?=\s*$|\s*,|\s+(?!(?:equal|edo|tet|et|ed\d|of|cents?|commas?|komas?|steps?|notes?|x|times)\b)[a-z]|\s+\d)/i, (m, at) => { ref = fixed(m[1], m[2], m[3], +m[4], m[0].trim(), at); });
    if (!ref) take(/(?<![\w/.])([A-G])(\d{3}(?:\.\d+)?)(?:\s*hz)?(?![\w/.])/i, (m, at) => { ref = fixed(m[1], '', null, +m[2], m[0].trim(), at); });
    if (!ref && /^\s*\d+(\.\d+)?\s*hz\s*$/i.test(x)) take(/(\d+(?:\.\d+)?)\s*hz/i, (m, at) => { ref = fixed('A', '', 4, +m[1], m[0].trim(), at); });
    take(/\bonly\s+keys\s+(\d+)\s*-\s*(\d+)/i, (m, at) => { if (+m[1] > +m[2] || +m[2] > 127) no(S88L10n.t('ui-tuning-line-invalid-key-range-enter-keys-from-error'), m[0], at); if (+m[1]) own.first = +m[1]; if (+m[2] < 127) own.last = +m[2]; });
    take(/\b(?:on|in)\s+(?:the\s+)?(?:song'?s?\s+)?key\b/i, () => { own.keyed = 1; });
    take(/\b(?:on|from)\s+([A-G])([#b\u266f\u266d]?)(-?\d{1,2})?(?![\w/.=])/i, (m, at) => { const n = m[3] == null ? 60 + mod(pc(m[1], m[2]), 12) : 12 * (+m[3] + 1) + pc(m[1], m[2]); if (!(n >= 0 && n <= 127)) no(S88L10n.t('ui-tuning-line-that-note-is-outside-the-keyboard-error'), m[0], at); own.root = n; });
    take(/\b(?:on|from)\s+key\s+(\d{1,3})\b/i, (m, at) => { if (+m[1] > 127) no(S88L10n.t('ui-tuning-line-key-out-of-range-enter-a-error'), m[0], at); own.root = +m[1]; });
    take(/\b(?:repeats?|repeating|period)(?:\s+(?:at|every|of|on))?\s+(?:the\s+)?(\S+?)(?:\s*cents)?(?=[\s,;]|$)/i, (m, at) => { repeat = size(m[1]); if (!(repeat > 0 && repeat <= 12000)) no(S88L10n.t('ui-tuning-line-value-is-not-a-valid-repeat-error', { value: String(m[1]) }), m[1], at); });
    take(/\b(?:stretch(?:ed)?|octaves?)(?:\s+(?:to|of|at|by))?\s*=?\s*(\d+(?:\.\d+)?)(?:\s*cents?)?(?=[\s,;]|$)/i, (m, at) => { wide = +m[1] < 600 ? 1200 + +m[1] : +m[1]; if (!(wide >= 600 && wide <= 2400)) no(S88L10n.t('ui-tuning-line-octave-size-out-of-range-enter-error'), m[1], at); });
    take(/\bwhite\s+keys(?:\s+only)?\b/i, () => { own.map = [0, -1, 1, -1, 2, 3, -1, 4, -1, 5, -1, 6]; own.white = true; });
    take(/\bkeys\s+((?:\d+|x|\.|-)(?:[\s,]+(?:\d+|x|\.|-))+)\s*(?:turning\s+(\d+))?\s*$/i, m => { own.map = m[1].split(/[\s,]+/).map(w => /^\d+$/.test(w) ? +w : -1); if (m[2]) own.octave = +m[2]; });

    if (!x.trim()) {
      if (!any) no(S88L10n.t('ui-tuning-line-type-a-tuning-such-as-19-error'));
      const t = Object.keys(own).length || repeat || wide || named_ ? finish(now ? { ...now, name: named_ || now.name, scale: now.scale.slice() } : { name: named_ || '12 EQUAL', scale: equal(12, 1200) }, own, repeat, wide) : now;
      return { t, ref, name: t ? t.name : 'EQUAL', only: true };
    }
    x = x.replace(/^[\s,;]+|[\s,;]+$/g, m => ' '.repeat(m.length));
    const b = body(x, repeat); if (b.first) { first = b.first; const n = Math.max(0, Math.min(127, Math.round(noteOf(first)))); if (own.root == null && !own.keyed) own.root = n; if (!ref && own.ref == null) ref = { n: own.root ?? n, hz: Math.round(first * 1000) / 1000 }; if (ref && Math.abs(ref.n - noteOf(ref.hz)) > 12) ref = null; }
    if (b.twelve && !wide && !Object.keys(own).some(k => k !== 'root' && k !== 'keyed')) return { t: null, ref, name: 'EQUAL' };
    const base = b.book && b.book.t ? { ...b.book.t, name: b.name } : { name: b.name || 'OWN', scale: b.scale };
    if (b.book && repeat) base.scale = closed(base.scale.slice(0, -1), repeat);
    const t = finish(base, own, 0, wide), same = !b.book && b.name === '' && NAMES().find(q => q.t && alike(q.t.scale, t.scale) && !q.t.map); if (same) t.name = same.t.name; if (named_) t.name = named_; else if (b.book && repeat) t.name = b.name.slice(0, 19) + ' OWN';
    return { t, ref, name: t.name };
  } catch (e) { if (e instanceof Wrong) return { error: e.message, word: e.word, at: e.at }; throw e; }
  function finish(t, own, repeat, wide) {
    if (repeat) t.scale = closed(t.scale.slice(0, -1).filter(c => c < repeat - 0.01), repeat);
    if (wide) { const n = evenly(t), turn = t.scale.at(-1) * wide / 1200; t.scale = n ? equal(n, turn) : t.scale.map(c => round(c * wide / 1200)); t.name = t.name.slice(0, 14) + ' STRETCHED'; }
    if (own.white && t.scale.length !== 7) no(S88L10n.t('ui-tuning-line-white-keys-need-seven-notes-this-error', { length: String(t.scale.length) }), 'white keys', text.toLowerCase().indexOf('white'));
    const { white, ...o } = own; void white;
    if (o.map) { delete t.map; delete t.size; delete t.octave; o.size = o.map.length; if (o.map.some(d => d > 255)) no(S88L10n.t('ui-tuning-line-step-out-of-range-enter-a-error')); }
    if (o.root != null) o.keyed = 0; else if (!o.keyed && t.keyed == null && t.root == null) { if (t.scale.length === 12 && !o.map) o.keyed = 1; else o.root = 60; }
    return tidy({ ...t, ...o });
  }
}
/** the same, for a name as people write it out: with a remark or its notes in brackets, two names, whose it is or where it is from. What is
 *  left out holds no number, and what is left is a name of its own, so that nothing is taken for the usual equal or just */
function read(text, o) {
  const got = readOne(text, o), all = String(text ?? ''); if (!got.error || /\n/.test(all) || !/^\s*(?:\d+[- ][a-z]|[a-z]{3})/i.test(all)) return got;
  const plain = w => w.replace(/\b(?:12|twelve)[- ](?:tone|note)\b|\b(?:tuning|temperament|intonation|chromatic)\b|\b5-limit\b/gi, ' ').replace(/\bpartials\b/i, 'harmonics').replace(/\b(\d+)[- ]?ED(?:T|3)\b/i, '$1 of 3/1').trim();
  const bare = all.replace(/\([^)]*\)/g, ' ').trim(), short = plain(bare), tries = [bare, ...bare.split(/\s\/\s/), short, ...[...all.matchAll(/\(([^)]*)\)/g)].map(m => plain(m[1]))];
  for (let w = short, m; (m = /^([^\s\d]+)\s+(?=\S)/.exec(w));) { w = w.slice(m[0].length); if (!/^(?:equal|just|major|minor|keys?)$/i.test(w)) tries.push(w); }
  for (const w of tries) if (w.trim() && w !== all) { const r = readOne(w, o); if (!r.error && !r.only) return r; }
  return got;
}
const alike = (a, b) => a.length === b.length && a.every((c, i) => Math.abs(c - b[i]) < 0.02);
/** a tuning with nothing said that need not be */
function tidy(t) {
  const o = { name: String(t.name || 'OWN').slice(0, 24), scale: t.scale };
  if (t.keyed) o.keyed = 1; else o.root = t.root ?? 60;
  if (t.map && t.map.length) { o.map = t.map; o.size = t.size || t.map.length; if (t.octave && t.octave !== t.scale.length) o.octave = t.octave; }
  if (t.first) o.first = t.first; if (t.last != null && t.last < 127) o.last = t.last; if (ownRef(t)) { o.ref = t.ref; o.hz = t.hz; }
  return o;
}

// ======================================================================= writing, and what a tuning is
/** @type {[number, number, number][]} */ let RATIOS;
/** the simplest ratio that is this many cents, to the thousandth that a person types, or null */
function ratioOf(c, off = 0.0015) {
  if (!RATIOS) { RATIOS = []; for (let d = 1; d <= 256; ++d) for (let n = d; n <= 8 * d && n <= 512; ++n) { let a = n, b = d; while (b) [a, b] = [b, a % b]; if (a === 1) RATIOS.push([n, d, cents(n / d)]); } RATIOS.sort((a, b) => a[2] - b[2] || a[0] - b[0]); }
  let lo = 0, hi = RATIOS.length; while (lo < hi) { const m = (lo + hi) >> 1; if (RATIOS[m][2] < c - off) lo = m + 1; else hi = m; }
  let best = null; for (; lo < RATIOS.length && RATIOS[lo][2] <= c + off; ++lo) if (!best || RATIOS[lo][0] * RATIOS[lo][1] < best[0] * best[1]) best = RATIOS[lo];
  return best ? [best[0], best[1]] : null;
}
/** how many equal steps a tuning is made of, or 0 */
const evenly = t => { const sc = t && t.scale; if (!sc) return 12; const s = sc.at(-1) / sc.length; return sc.every((c, i) => Math.abs(c - s * (i + 1)) < 0.02) ? sc.length : 0; };
/** a tuning as a line that reads back as it is */
function write(t) {
  if (!t || !t.scale || !t.scale.length) return '12 equal';
  const book = NAMES().find(b => b.t && (b.t.name === t.name || b.name === t.name) && alike(b.t.scale, t.scale)), n = evenly(t), turn = t.scale.at(-1), out = []; let own = '';
  if (book) out.push(book.name.toLowerCase());
  else if (n) { const r = ratioOf(turn); own = Math.abs(turn - 1200) < 0.001 ? n + ' EQUAL' : n === 1 ? turn + ' CENTS' : n + ' OF ' + frac(turn); out.push(Math.abs(turn - 1200) < 0.001 ? n + ' equal' : n === 1 ? turn + ' cents' : n + ' of ' + (r && Math.abs(cents(r[0] / r[1]) - turn) < 2e-5 ? r.join('/') : turn + 'c')); }
  else { own = 'OWN'; out.push(t.scale.map(c => { const r = ratioOf(c, 2e-5); return r && round(cents(r[0] / r[1])) === c ? r.join('/') : Number.isInteger(c) ? c + '.' : String(c); }).join(' ')); if (turn < 1199.99) { const l = out[0].split(' '), last = l.pop(); out[0] = l.join(' ') + ' repeats at ' + last.replace(/\.$/, '') + (last.includes('/') ? '' : 'c'); } }
  const base = book ? book.t : { keyed: t.scale.length === 12 && !(t.map && t.map.length) ? 1 : 0, root: 60 }, at = x => x.keyed ? 'key' : x.root ?? 60;
  if (at(t) !== at(base)) out.push(t.keyed ? 'on the key' : 'on ' + noteName(t.root ?? 60));
  if (t.map && t.map.length && !(book && JSON.stringify(book.t.map) === JSON.stringify(t.map))) out.push('keys ' + t.map.map(d => d < 0 ? '.' : d).join(' ') + (t.octave && t.octave !== t.scale.length ? ' turning ' + t.octave : ''));
  if (t.first || (t.last != null && t.last < 127)) out.splice(1, 0, 'only keys ' + (t.first || 0) + '-' + (t.last ?? 127));
  if (ownRef(t)) out.splice(1, 0, 'key ' + t.ref + ' = ' + t.hz);
  return (own && t.name && t.name !== own ? t.name.replace(/[:=]/g, ' ') + ': ' : '') + out.join(' ');
}
/** what can be told of a tuning: its notes, where it repeats, whether they are even, and which keys an octave takes (0: it has no octave) */
function facts(t) {
  const sc = t && t.scale && t.scale.length ? t.scale : equal(12, 1200), n = sc.length, turn = sc.at(-1), even = !!evenly(t && t.scale ? t : null), steps = sc.map((c, i) => c - (i ? sc[i - 1] : 0));
  const times = Math.round(turn / 1200), whole = times >= 1 && Math.abs(turn - 1200 * times) < 35;
  const keys = t && t.map && t.map.length ? t.size || t.map.length : n, oct = whole && keys % times === 0 ? keys / times : n === 1 && Math.abs(1200 / turn - Math.round(1200 / turn)) * turn < 0.5 ? Math.round(1200 / turn) : 0;
  return { n, turn, even, step: turn / n, least: Math.min(...steps), most: Math.max(...steps), whole, keys, octave: oct, ratios: sc.every(c => ratioOf(c)), repeat: ratioOf(turn) };
}

const api = { read, write, facts, named, likely, ratioOf, keyPitch, keyNear, shift, moved, pitchOf, placeOf, reference, noteOf, hzOf, noteName, equal,
  /** the tunings that have names: [{ name, t, tip, also? }], t null for twelve equal (ui/os/core/defs.js has the list) */
  library: () => /** @type {any[]} */ (/** @type {any} */ (root).S88D?.TUNINGS || []) };
root.S88TuningLine = /** @type {any} */ (api);
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
