// STELLATE 88 system software: a phrase as a line of text (docs/STELLATE88.md 54, THE CONSOLE as composition), in the
// manner of the live-coding pattern languages: a bar is divided evenly among what is written in it, so a person types
// the shape of the music rather than its lengths, a screen reader reads it as words, and the same line comes back
// from the notes.
//   c d e g                  four notes, a beat each (a bar is 16 steps)
//   c4 e g [a b]             [ ] shares one place: two eighths
//   [c,e,g] ~ [d,f,a]@2      , sounds together; ~ (or .) a rest; @2 takes two places (_ after a note: one more)
//   c*4 e!2 g(3,8)           *4 four times in its place; !2 twice, a place each; (3,8) three hits spread over eight
//   c <e g> a b              < > one a bar, in turn (a line written into more bars than it has)
//   0 2 4 7                  numbers: steps of the song's scale from its key (negative below)
//   c d e g | a g f e        | a bar line: the next bar
// A letter's octave (c4 is middle C) carries on until another is given, from 4; # and b sharpen and flatten (eb, f#,
// bb).
// INTERVALS (o.mode 'interval'): the same line, each note from the one before: +2 -3 semitones, ^2 v1 steps of the
// scale, = the same again; a letter where it starts (or to jump): c4 +2 +2 +1 | -5 ^2 [=,+4,+7]@2 (a chord's notes each
// from the note before it, the next from its first).
// THE TRACKER (readTracker, writeTracker, rows): a step a word, as the trackers write them: C-4 C#4 a note (it sounds
// until the next, or an off), ... held or empty, === an off, C-4,E-4 notes together; a | between bars, checked.
// What does not fall on a step (a third of a bar) is rounded to the step and said. Here too what a phrase is
// moved by: semitones, steps of the scale, upside down, backwards, a third above. Pure: no song, no engine. Defines
// window.S88Phrase.
(function (root) {
'use strict';
const BAR = 16;
const LETTER = /** @type {Record<string, number>} */ ({ c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 });
const SHARP = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'], FLAT = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b'];
const FLAT_KEYS = new Set([5, 10, 3, 8, 1, 6]); // (F Bb Eb Ab Db Gb: written with flats)
const SCALES = /** @type {Record<string, number[]>} */ ({ MAJOR: [0, 2, 4, 5, 7, 9, 11], MINOR: [0, 2, 3, 5, 7, 8, 10], DORIAN: [0, 2, 3, 5, 7, 9, 10], PHRYGIAN: [0, 1, 3, 5, 7, 8, 10],
  LYDIAN: [0, 2, 4, 6, 7, 9, 11], MIXOLYDIAN: [0, 2, 4, 5, 7, 9, 10], LOCRIAN: [0, 1, 3, 5, 6, 8, 10], 'HARMONIC MINOR': [0, 2, 3, 5, 7, 8, 11], 'MELODIC MINOR': [0, 2, 3, 5, 7, 9, 11] });
/** @typedef {{ s: number, n: number, l: number }} PNote */

/** a note's name, as the key writes it: c4, f#3, bb5 (a scale with a minor third: as its relative major does, so C
 * minor has eb, ab and bb) @param {number} n @param {number} [key] @param {string | number[]} [scale] */
const name = (n, key = 0, scale) => { const sc = Array.isArray(scale) ? scale : SCALES[String(scale || '').toUpperCase()], home = sc && sc.includes(3) && !sc.includes(4) ? key + 3 : key;
  return (FLAT_KEYS.has(((home % 12) + 12) % 12) ? FLAT : SHARP)[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1); };
/** the pitch classes of a key's scale, low to high from C (a scale by its name, or its seven intervals) @param {number} key @param {string | number[]} [scale] */
const scaleOf = (key, scale) => (Array.isArray(scale) && scale.length === 7 ? scale : SCALES[String(scale || 'MAJOR').toUpperCase()] || SCALES.MAJOR).map(i => (key + i) % 12).sort((a, b) => a - b);
/** a note moved by steps of the scale (a note off the scale: from the one below, the difference kept) @param {number} n @param {number} by @param {number} key @param {string} [scale] */
const stepBy = (n, by, key, scale) => {
  const pcs = scaleOf(key, scale); let base = n; while (!pcs.includes(((base % 12) + 12) % 12)) --base;
  let idx = pcs.indexOf(((base % 12) + 12) % 12) + by, oct = Math.floor(base / 12); oct += Math.floor(idx / 7); idx = ((idx % 7) + 7) % 7;
  return oct * 12 + pcs[idx] + (n - base);
};

// ============================================================ reading
// a place in a sequence: what it holds, its weight (how many places it takes), how often it repeats in its place, and
// its hits when spread (k of n, turned by r)
/** @typedef {{ k: 'note', n: number } | { k: 'rest' } | { k: 'seq', items: Item[] } | { k: 'stack', seqs: Item[][] } | { k: 'alt', items: Item[] }} Node */
/** @typedef {{ node: Node, w: number, times: number, eu: number[] | null }} Item */
/** @param {string} src @param {{ oct?: number, key?: number, scale?: string, mode?: string, ref?: number, end?: { oct?: number, ref?: number } }} o @returns {Item[]} */
const parseBar = (src, o) => {
  let i = 0, oct = o.oct != null ? o.oct : 4; const key = o.key || 0, iv = o.mode === 'interval';
  let ref = o.ref != null ? o.ref : (oct + 1) * 12 + key; // (intervals: the note before)
  const ok = (/** @type {number} */ n) => { if (n < 0 || n > 127) err('OFF THE KEYBOARD'); return n; };
  /** @returns {never} */
  const err = (/** @type {string} */ m) => { const e = /** @type {any} */ (new Error(m)); e.at = i; throw e; };
  const ws = () => { while (i < src.length && /\s/.test(src[i])) ++i; };
  const num = () => { const m = /^-?\d+(\.\d+)?/.exec(src.slice(i)); if (!m) return err('A NUMBER WANTED'); i += m[0].length; return +m[0]; };
  /** one place: a note, a number, a rest, [ ], < > @returns {Node} */
  const atom = () => {
    const ch = src[i];
    if (ch === '[') { ++i; const r0 = ref, seqs = [seq(']')], r1 = ref; while (src[i] === ',') { ++i; ref = r0; seqs.push(seq(']')); } ref = seqs.length > 1 ? r1 : ref; if (src[i] !== ']') err('A [ WITH NO ]'); ++i; return seqs.length > 1 ? { k: 'stack', seqs } : { k: 'seq', items: seqs[0] }; }
    if (ch === '<') { ++i; const items = seq('>'); if (src[i] !== '>') err('A < WITH NO >'); ++i; return { k: 'alt', items }; }
    if (ch === '~' || ch === '.') { ++i; return { k: 'rest' }; }
    const m = /^([a-gA-G])(#|b)?(-?\d)?/.exec(src.slice(i)); // (eb is E flat, bb B flat, b alone B)
    if (m) { i += m[0].length; if (m[3] != null) oct = +m[3]; const n = ok((oct + 1) * 12 + LETTER[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)); ref = n; return { k: 'note', n }; }
    if (iv) {
      if (ch === '=') { ++i; return { k: 'note', n: ref }; }
      if (ch === '+' || ch === '-') { ++i; const d = Math.round(num()); ref = ok(ref + (ch === '-' ? -d : d)); return { k: 'note', n: ref }; }
      if (ch === '^' || ch === 'v') { ++i; const d = Math.round(num()); ref = ok(stepBy(ref, ch === 'v' ? -d : d, key, o.scale)); return { k: 'note', n: ref }; }
      return err(ch ? 'AN INTERVAL WANTED (+2 -3 ^2 v1 =): ' + src.slice(i).split(/[\s\]>,|]/)[0] : 'A NOTE WANTED');
    }
    if (/[-\d]/.test(ch || '')) { const d = Math.round(num()); const n = stepBy((oct + 1) * 12 + key, d, key, o.scale); if (n < 0 || n > 127) err('OFF THE KEYBOARD'); return { k: 'note', n }; }
    return err(ch ? 'NOT A NOTE: ' + src.slice(i).split(/[\s\]>,|]/)[0] : 'A NOTE WANTED');
  };
  /** a sequence of places, up to `end` (or a , or the end) @param {string} end @returns {Item[]} */
  const seq = end => {
    /** @type {Item[]} */ const items = [];
    for (;;) {
      ws(); if (i >= src.length || src[i] === end || src[i] === ',') return items;
      if (src[i] === ']' || src[i] === '>') err('A ' + src[i] + ' WITH NOTHING OPENED');
      if (src[i] === '_') { ++i; if (!items.length) err('_ WITH NOTHING BEFORE IT'); items[items.length - 1].w++; continue; }
      if (src[i] === '!' && !/\d/.test(src[i + 1] || '')) { ++i; if (!items.length) err('! WITH NOTHING BEFORE IT'); items.push(Object.assign({}, items[items.length - 1])); continue; }
      /** @type {Item} */ const it = { node: atom(), w: 1, times: 1, eu: null }; let copies = 1;
      for (let more = true; more;) {
        const gap = /^\s+(?=[*@])/.exec(src.slice(i)); if (gap) i += gap[0].length; // (c2 * 16 as c2*16)
        if (src[i] === '*') { ++i; ws(); it.times = Math.max(1, Math.min(64, Math.round(num()))); }
        else if (src[i] === '@') { ++i; ws(); it.w = Math.max(0.01, num()); }
        else if (src[i] === '(') { ++i; ws(); const k = Math.round(num()); ws(); if (src[i] !== ',') err('(HITS, PLACES)'); ++i; ws(); const n = Math.round(num()); ws(); let r = 0;
          if (src[i] === ',') { ++i; ws(); r = Math.round(num()); ws(); } if (src[i] !== ')') err('A ( WITH NO )'); ++i;
          if (n < 1 || n > 64 || k < 0 || k > n) err('(HITS, PLACES): HITS FROM 0 TO PLACES'); it.eu = [k, n, r]; }
        else if (src[i] === '!' && /\d/.test(src[i + 1] || '')) { ++i; copies = Math.max(1, Math.min(64, Math.round(num()))); }
        else more = false;
      }
      for (let j = 0; j < copies; ++j) items.push(j ? Object.assign({}, it) : it);
    }
  };
  const items = seq(''); ws(); if (i < src.length) err('NOT EXPECTED: ' + src[i]);
  if (o.end) { o.end.oct = oct; o.end.ref = ref; } // (where the bar leaves off: the next goes on from it)
  return items;
};
/** the hits of k spread over n, turned by r @param {number} k @param {number} n @param {number} r */
const spread = (k, n, r) => { const h = []; for (let j = 0; j < n; ++j) h.push((((j + r) % n + n) % n * k) % n < k); return h; };
/** @typedef {{ t: number, d: number, n: number }} Ev */
/** the notes a sequence plays in [t0, t0 + d) of the bar (0..1); c: how many times round (the one < > picks)
 * @param {Item[]} items @param {number} t0 @param {number} d @param {number} c @param {Ev[]} out */
const render = (items, t0, d, c, out) => {
  const W = items.reduce((a, x) => a + x.w, 0); let t = t0;
  for (const it of items) { const pd = d * it.w / W; place(it, t, pd, c, out); t += pd; }
};
/** @param {Item} it @param {number} t0 @param {number} d @param {number} c @param {Ev[]} out */
const place = (it, t0, d, c, out) => {
  const one = (/** @type {number} */ t, /** @type {number} */ dd, /** @type {number} */ k) => node(it.node, t, dd, c * it.times + k, out);
  if (it.eu) { const [k, n, r] = it.eu; spread(k, n, r).forEach((h, j) => { if (h) one(t0 + d * j / n, d / n, j); }); return; }
  for (let k = 0; k < it.times; ++k) one(t0 + d * k / it.times, d / it.times, k);
};
/** @param {Node} nd @param {number} t0 @param {number} d @param {number} c @param {Ev[]} out */
const node = (nd, t0, d, c, out) => {
  if (nd.k === 'note') out.push({ t: t0, d, n: nd.n });
  else if (nd.k === 'seq') render(nd.items, t0, d, c, out);
  else if (nd.k === 'stack') for (const s of nd.seqs) render(s, t0, d, c, out);
  else if (nd.k === 'alt' && nd.items.length) place(nd.items[c % nd.items.length], t0, d, Math.floor(c / nd.items.length), out);
};
/** the bars of a line, split at the | outside brackets @param {string} text */
const bars = text => { const out = []; let depth = 0, cur = ''; for (const ch of String(text)) { if (ch === '[' || ch === '<') ++depth; if (ch === ']' || ch === '>') --depth; if (ch === '|' && depth <= 0) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };

/** read a line into notes {s, n, l} from step 0, a bar 16 steps; o.bars: how many bars to fill (the line's bars in
 * turn, < > moving on each time round); or where it fails, and why.
 * o.unit: each place is so many steps (2: an eighth) and the line runs on over the bars; a | goes on to the next bar line.
 * Outside brackets *4 is then four places, not one shared by four, and (3,8) eight
 * @param {string} text @param {{ oct?: number, key?: number, scale?: string, bars?: number, mode?: string, unit?: number }} [o]
 * @returns {{ ok: boolean, notes: PNote[], steps: number, error?: string, at?: number, bar?: number, warn: string[] }} */
const read = (text, o = {}) => {
  const bs = bars(text), want = Math.max(1, Math.min(256, o.bars || bs.length)); const notes = /** @type {PNote[]} */ ([]), warn = /** @type {string[]} */ ([]);
  /** @type {Item[][]} */ const parsed = [];
  // (a bar goes on from the one before: its octave, and in intervals the note it ended on)
  /** @type {{ oct?: number, ref?: number }} */ const end = {};
  for (let b = 0; b < bs.length; ++b) { try { parsed.push(parseBar(bs[b], Object.assign({}, o, { end }, end.oct != null ? { oct: end.oct } : {}, end.ref != null && o.mode === 'interval' ? { ref: end.ref } : {}))); }
    catch (e) { const x = /** @type {any} */ (e); return { ok: false, notes, steps: 0, error: x.message, at: x.at, bar: b + 1, warn }; } }
  let off = false;
  if (o.unit) {
    let at = 0;
    for (let b = 0; b < parsed.length; ++b) {
      if (b) at = Math.ceil(at / BAR) * BAR;
      const its = parsed[b].map(x => Object.assign({}, x, { w: x.w * (x.eu ? x.eu[1] : x.times) })), span = its.reduce((a, x) => a + x.w, 0) * o.unit;
      /** @type {Ev[]} */ const ev = []; if (span) render(its, at, span, 0, ev);
      for (const e of ev) { const s = Math.round(e.t), s1 = Math.round(e.t + e.d); if (Math.abs(e.t - s) > 1e-6 || Math.abs(e.t + e.d - s1) > 1e-6) off = true; notes.push({ s, n: e.n, l: Math.max(1, s1 - s) }); }
      at += span;
    }
    if (off) warn.push('ROUNDED TO THE STEP: A BAR HAS 16');
    notes.sort((a, b) => a.s - b.s || a.n - b.n);
    return { ok: true, notes, steps: Math.ceil(at), warn };
  }
  for (let b = 0; b < want; ++b) {
    /** @type {Ev[]} */ const ev = []; render(parsed[b % parsed.length], 0, 1, Math.floor(b / parsed.length), ev);
    for (const e of ev) { const s0 = e.t * BAR, s1 = (e.t + e.d) * BAR, s = Math.round(s0), l = Math.max(1, Math.round(s1) - s);
      if (Math.abs(s0 - s) > 1e-6 || Math.abs(s1 - Math.round(s1)) > 1e-6) off = true; if (s < BAR) notes.push({ s: b * BAR + s, n: e.n, l: Math.min(l, BAR - s) }); }
  }
  if (off) warn.push('ROUNDED TO THE STEP: A BAR HAS 16');
  notes.sort((a, b) => a.s - b.s || a.n - b.n);
  return { ok: true, notes, steps: want * BAR, warn };
};

// ============================================================ writing
/** write notes (from step `from`, `steps` long) as a line: each bar in the fewest equal places its notes fall on, a
 * note taking more than one place @n, a chord [c,e,g], a rest ~; an octave only where it changes
 * (o.mode 'interval': each note from the one before; with o.scale, in steps of it where both notes are on it)
 * o.unit: written to be read with the same unit: places of that length, or the bar in one [ ] where they cannot say it
 * @param {PNote[]} notes @param {{ key?: number, from?: number, steps?: number, mode?: string, scale?: string, unit?: number }} [o] */
const write = (notes, o = {}) => {
  const key = o.key || 0, from = o.from || 0, ns = notes.filter(x => x.s >= from && (o.steps == null || x.s < from + o.steps));
  const end = o.steps != null ? from + o.steps : Math.max(from + 1, ns.reduce((e, x) => Math.max(e, x.s + x.l), from));
  const nbars = Math.max(1, Math.ceil((end - from) / BAR)); let oct = 4; /** @type {string[]} */ const out = [];
  const abs = (/** @type {number} */ n) => { const m = /** @type {RegExpExecArray} */ (/^([a-g][#b]?)(-?\d+)$/.exec(name(n, key, o.scale))), o2 = +m[2]; const t = m[1] + (o2 !== oct ? o2 : ''); oct = o2; return t; };
  let ref = -1; const pcs = o.scale ? scaleOf(key, o.scale) : null, on = (/** @type {number} */ n) => !!pcs && pcs.includes(((n % 12) + 12) % 12);
  const rel = (/** @type {number} */ n, /** @type {number} */ from0) => { if (from0 < 0) { oct = 99; return abs(n); } const d = n - from0; if (!d) return '=';
    if (on(n) && on(from0)) { const deg = (/** @type {number} */ x) => Math.floor(x / 12) * 7 + /** @type {number[]} */ (pcs).indexOf(((x % 12) + 12) % 12), k = deg(n) - deg(from0); return (k > 0 ? '^' : 'v') + Math.abs(k); }
    return (d > 0 ? '+' : '-') + Math.abs(d); };
  const iv = o.mode === 'interval';
  const nm = (/** @type {number} */ n) => { if (!iv) return abs(n); const t = rel(n, ref); ref = n; return t; };
  const chord = (/** @type {number[]} */ ns2) => { if (!iv) return '[' + ns2.map(abs).join(',') + ']'; const r0 = ref, ts = ns2.map(n => rel(n, r0)); ref = ns2[0]; return '[' + ts.join(',') + ']'; };
  for (let b = 0; b < nbars; ++b) {
    const b0 = from + b * BAR, inBar = ns.filter(x => x.s >= b0 && x.s < b0 + BAR).map(x => ({ s: x.s - b0, n: x.n, l: Math.min(x.l, BAR - (x.s - b0)) }));
    const starts = [...new Set(inBar.map(x => x.s))].sort((a, c) => a - c);
    // each start's length: to its longest note, cut at the next start
    const lens = starts.map((s, j) => Math.min(Math.max(...inBar.filter(x => x.s === s).map(x => x.l)), (j + 1 < starts.length ? starts[j + 1] : BAR) - s));
    // The bar as places, written the way that reads best: the bar shared by 1, 2, 4, 8 or 16 places, a place that
    // holds something finer a group in [ ] (shared again, the same way). Each way that works is weighed (its length,
    // and an @ counts for more: "c [d e] f [e d]" rather than "c@2 d e f@2 e d"); sixteen notes stay sixteen words.
    /** @typedef {{ k: 'n', j: number, m: number } | { k: 'r', m: number } | { k: 'g', items: Tok[] }} Tok */
    /** [a, a + len) shared by k places, or null where that cannot say it @param {number} a @param {number} len @param {number} k @returns {Tok[] | null} */
    const places = (a, len, k) => {
      if (len % k) return null; const u = len / k;
      /** @type {Tok[]} */ const ts = [];
      for (let p = 0; p < k;) {
        const s0 = a + p * u, j = starts.indexOf(s0), inside = starts.some(x => x > s0 && x < s0 + u);
        if (j >= 0 && !inside && lens[j] % u === 0 && s0 + lens[j] <= a + len) { const m = lens[j] / u; ts.push({ k: 'n', j, m }); p += m; continue; }
        if (j < 0 && !inside) { const last = ts[ts.length - 1]; if (last && last.k === 'r') last.m++; else ts.push({ k: 'r', m: 1 }); ++p; continue; }
        const g = u > 1 ? group(s0, u) : null; if (!g) return null; ts.push({ k: 'g', items: g }); ++p;
      }
      return ts;
    };
    /** the best way to share [a, a + len) among 2 to 16 places @param {number} a @param {number} len @returns {Tok[] | null} */
    function group(a, len) { /** @type {Tok[] | null} */ let b = null; for (const k of [2, 4, 8, 16]) { if (k > len) break; const r = places(a, len, k); if (r && (!b || cost(r) < cost(b))) b = r; } return b; }
    /** how hard a way is to read: a word, a chord, an @ (a rest's less), a group (one inside another more) @param {Tok[]} ts @param {number} [depth] @returns {number} */
    function cost(ts, depth = 0) { return ts.reduce((c, t) => c + 1 + (t.k === 'g' ? 3 + 2 * depth + cost(t.items, depth + 1) : 2 + (t.k === 'n' && inBar.filter(x => x.s === starts[t.j]).length > 1 ? 4 : 0) + (t.m > 1 ? (t.k === 'r' ? 2 : 5) : 0)), 0); }
    /** @type {Tok[]} */ let best = []; let bestCost = Infinity;
    for (const k of [1, 2, 4, 8, 16]) { const r = places(0, BAR, k); if (r && cost(r) < bestCost) { best = r; bestCost = cost(r); } } // (16 always works: a start a step)
    const unitPlaces = o.unit ? places(0, BAR, BAR / o.unit) : null; if (unitPlaces) best = unitPlaces;
    /** @param {Tok[]} ts @returns {string} */
    const say = ts => ts.map(t => {
      if (t.k === 'g') return '[' + say(t.items) + ']';
      if (t.k === 'r') return '~' + (t.m > 1 ? '@' + t.m : '');
      const grp = inBar.filter(x => x.s === starts[t.j]).sort((a, c) => a.n - c.n);
      return (grp.length > 1 ? chord(grp.map(x => x.n)) : nm(grp[0].n)) + (t.m > 1 ? '@' + t.m : '');
    }).join(' ');
    const text = say(best), over = o.unit && !unitPlaces ? BAR / o.unit : 0;
    out.push(over ? '[' + text + ']' + (over > 1 ? '@' + over : '') : text);
  }
  return out.join(' | ');
};

// ============================================================ the tracker
const TNAME = ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'], TFLAT = ['C-', 'Db', 'D-', 'Eb', 'E-', 'F-', 'Gb', 'G-', 'Ab', 'A-', 'Bb', 'B-'];
/** a note as a tracker writes it: C-4, C#4 @param {number} n @param {number} [key] */
const tname = (n, key = 0) => (FLAT_KEYS.has(((key % 12) + 12) % 12) ? TFLAT : TNAME)[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
/** read a step a word: notes sound until the next note or an off
 * @param {string} text @returns {{ ok: boolean, notes: PNote[], steps: number, error?: string, at?: number, warn: string[] }} */
const readTracker = text => {
  const toks = String(text).replace(/\|/g, ' | ').trim().split(/\s+/).filter(Boolean); /** @type {PNote[]} */ const notes = []; /** @type {string[]} */ const warn = [];
  /** @type {PNote[]} */ let sounding = []; let s = 0, barAt = 0, bar = 1;
  const stop = () => { for (const x of sounding) x.l = Math.max(1, s - x.s); sounding = []; };
  for (let i = 0; i < toks.length; ++i) {
    const t = toks[i];
    if (t === '|') { if (s - barAt !== BAR) warn.push('BAR ' + bar + ' HAS ' + (s - barAt) + ' STEPS, NOT ' + BAR); barAt = s; ++bar; continue; }
    if (/^(\.+|-+)$/.test(t)) { ++s; continue; }
    if (/^(=+|\^+|off|~)$/i.test(t)) { stop(); ++s; continue; }
    /** @type {number[]} */ const ns = [];
    for (const u of t.split(',')) { const m = /^([a-gA-G])([-#b])?(-?\d)$/.exec(u); if (!m) return { ok: false, notes, steps: s, error: 'NOT A ROW: ' + t + ' (C-4, C#4, ..., ===)', at: i + 1, warn };
      const n = (+m[3] + 1) * 12 + LETTER[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); if (n < 0 || n > 127) return { ok: false, notes, steps: s, error: 'OFF THE KEYBOARD: ' + t, at: i + 1, warn }; ns.push(n); }
    stop(); for (const n of ns) { const x = { s, n, l: 1 }; notes.push(x); sounding.push(x); } ++s;
  }
  stop();
  return { ok: true, notes, steps: s, warn };
};
/** a step a word: a note where one starts, === where the notes stop short of the next, ... otherwise; | between bars
 * @param {PNote[]} notes @param {{ key?: number, from?: number, steps?: number }} [o] */
const trackerCells = (notes, o = {}) => {
  const from = o.from || 0, ns = notes.filter(x => x.s >= from && (o.steps == null || x.s < from + o.steps));
  const end = o.steps != null ? from + o.steps : Math.max(from + 1, ns.reduce((e, x) => Math.max(e, x.s + x.l), from));
  /** @type {string[]} */ const cells = []; let until = -1;
  for (let s = from; s < end; ++s) {
    const at = ns.filter(x => x.s === s).sort((a, b) => a.n - b.n);
    if (at.length) { cells.push(at.map(x => tname(x.n, o.key)).join(',')); until = s + Math.max(...at.map(x => x.l)); }
    else if (until === s) { cells.push('==='); until = -1; }
    else cells.push('...');
  }
  return cells;
};
/** @param {PNote[]} notes @param {{ key?: number, from?: number, steps?: number }} [o] */
const writeTracker = (notes, o = {}) => trackerCells(notes, o).map((c, i) => (i && i % BAR === 0 ? '| ' : '') + c).join(' ');
/** the rows, numbered, for reading one at a time: "00 C-4" @param {PNote[]} notes @param {{ key?: number, from?: number, steps?: number }} [o] */
const rows = (notes, o = {}) => trackerCells(notes, o).map((c, i) => String((o.from || 0) + i).padStart(2, '0') + ' ' + c);

// ============================================================ a fugue from a figure
// The figure is the subject. The voices enter one after another, each a subject or its answer (a fifth up, in the
// scale), alternately an octave lower; a voice that has entered goes on with the countersubject (the subject upside
// down, a third lower) and then free (the countersubject backwards). An episode: the subject's head sequenced down a
// step, imitated a third below, over the dominant held. A stretto: the entries again, half a subject apart. The close:
// a pedal on the tonic and the tonic chord. Then the strong beats made consonant: a note a second, a tritone or a
// seventh from the voices under it moves a step of the scale. What it gives is notes, a voice each, for the screen to
// write and a person to hear, read (show) and change. o.upto: the fugue as far as a stage and no further (FUGUE_STAGES,
// from 1: the subject alone, the answer after it, the countersubject and the rest of the exposition, the episode, the
// stretto, the close), its notes the whole fugue's own, so it is heard as it is built (a lesson's steps).
const FUGUE_STAGES = ['SUBJECT', 'ANSWER', 'COUNTERSUBJECT', 'EPISODE', 'STRETTO', 'CLOSE'];
/** @param {PNote[]} subj @param {{ voices?: number, key?: number, scale?: string, upto?: number }} [o]
 * @returns {{ voices: PNote[][], len: number, plan: string[], stage: number, ends: number[] }} (ends: the step each stage ends at) */
const fugue = (subj, o = {}) => {
  const V = Math.max(2, Math.min(4, o.voices || 3)), key = o.key || 0, sc = o.scale || 'MAJOR';
  const s0 = Math.min(...subj.map(x => x.s)), S = subj.map(x => ({ s: x.s - s0, n: x.n, l: Math.max(1, Math.round(x.l)) })).sort((a, b) => a.s - b.s || b.n - a.n);
  const L = Math.max(4, Math.ceil(Math.max(...S.map(x => x.s + x.l)) / 4) * 4);
  const at = (/** @type {PNote[]} */ ns, /** @type {number} */ t) => ns.map(x => ({ s: x.s + t, n: x.n, l: x.l }));
  const dia = (/** @type {PNote[]} */ ns, /** @type {number} */ by) => ns.map(x => ({ s: x.s, n: stepBy(x.n, by, key, sc), l: x.l }));
  const oct = (/** @type {PNote[]} */ ns, /** @type {number} */ k) => ns.map(x => ({ s: x.s, n: x.n + 12 * k, l: x.l }));
  const inv = P.invert(S, key, sc).map((/** @type {PNote} */ x) => ({ s: x.s, n: x.n, l: x.l }));
  const CS = dia(inv, -2), FREE = P.retro(CS, 0, L).map((/** @type {PNote} */ x) => ({ s: x.s, n: x.n, l: x.l }));
  /** a voice's entry: the subject or the answer, in its register */ const entry = (/** @type {number} */ v) => oct(v % 2 ? dia(S, 4) : S, -Math.floor(v / 2));
  /** @type {PNote[][]} */ const vs = Array.from({ length: V }, () => []);
  const plan = [], upto = Math.max(1, Math.min(6, Math.round(o.upto || 6)));
  /** the stage a note came with */ const G = new Map(), tag = (/** @type {PNote[]} */ ns, /** @type {number} */ g) => { for (const x of ns) G.set(x, g); return ns; };
  // the exposition
  for (let v = 0; v < V; ++v) {
    vs[v].push(...tag(at(entry(v), v * L), v < 2 ? v + 1 : 3));
    for (let k = v + 1; k < V; ++k) vs[v].push(...tag(at(oct(k === v + 1 ? CS : FREE, -Math.floor(v / 2)), k * L), 3));
  }
  plan.push('EXPOSITION: ' + V + ' ENTRIES, A SUBJECT A BAR' + (L === 16 ? '' : ' (' + L + ' STEPS)') + ', THE ANSWER A FIFTH UP');
  // the episode
  const E0 = V * L, head = S.filter(x => x.s < L / 2), H = Math.max(2, L / 2);
  for (let k = 0; k < 2; ++k) { vs[0].push(...tag(at(dia(head, -k), E0 + k * H), 4)); vs[1].push(...tag(at(dia(head, -2 - k), E0 + L / 4 + k * H).filter(x => x.s < E0 + L), 4)); }
  const tonic = S[0].n - (((S[0].n - key) % 12) + 12) % 12, low = tonic - 12 * Math.ceil(V / 2);
  vs[V - 1].push(...tag([{ s: E0, n: low + 7, l: L }], 4));
  plan.push('EPISODE: THE HEAD SEQUENCED DOWN, IMITATED A THIRD BELOW, OVER THE DOMINANT');
  // the stretto
  const T0 = E0 + L;
  const C0 = Math.ceil((T0 + (V - 1) * (L / 2) + L) / 16) * 16, chord = V === 3 ? [0, 2, 0] : [0, 4, 2, 0]; // (the close on a downbeat, the third in it)
  for (let v = 0; v < V; ++v) { const t = T0 + v * (L / 2); vs[v].push(...tag(at(entry(v), t), 5)); for (let u = t + L, k = 0; u < C0; u += L, ++k) vs[v].push(...tag(at(oct(k % 2 ? FREE : CS, -Math.floor(v / 2)), u).filter(x => x.s < C0), 5)); }
  plan.push('STRETTO: THE ENTRIES HALF A SUBJECT APART');
  // the close
  for (let v = 0; v < V; ++v) {
    const last = vs[v].length ? vs[v][vs[v].length - 1].n : tonic; let n = v === V - 1 ? low : stepBy(tonic, chord[v], key, sc);
    if (v !== V - 1) while (n - last > 6) n -= 12; if (v !== V - 1) while (last - n > 6) n += 12;
    vs[v].push(...tag([{ s: C0, n, l: 16 }], 6));
  }
  plan.push('CLOSE: THE TONIC CHORD, THE BASS ON THE TONIC');
  const ends = [L, 2 * L, V * L, E0 + L, C0, C0 + 16], len = Math.min(256, Math.ceil(ends[upto - 1] / 16) * 16);
  // the strong beats made consonant, each voice against those below it
  const sounding = (/** @type {PNote[]} */ ns, /** @type {number} */ t) => ns.find(x => x.s <= t && x.s + x.l > t);
  for (let v = 0; v < V - 1; ++v) for (const x of vs[v]) {
    if (x.s % 4) continue;
    for (let tries = 0; tries < 3; ++tries) {
      const bad = vs.slice(v + 1).some(w => { const y = sounding(w, x.s); return !!y && [1, 2, 6, 10, 11].includes(((x.n - y.n) % 12 + 12) % 12); });
      if (!bad) break; x.n = stepBy(x.n, tries === 1 ? -2 : 1, key, sc);
    }
  }
  const out = vs.map(ns => ns.filter(x => G.get(x) <= upto && x.s < len && x.n >= 0 && x.n <= 127).map(x => ({ s: x.s, n: x.n, l: Math.max(1, Math.min(x.l, len - x.s)) })).sort((a, b) => a.s - b.s));
  // a voice is one line: a note cut where the next begins
  for (const ns of out) for (let i = 0; i + 1 < ns.length; ++i) if (ns[i + 1].s > ns[i].s && ns[i].s + ns[i].l > ns[i + 1].s) ns[i].l = ns[i + 1].s - ns[i].s;
  return { voices: out, len, plan: plan.slice(0, Math.max(1, upto - 2)), stage: upto, ends };
};

const P = {
  BAR, FUGUE_STAGES, read, write, readTracker, writeTracker, rows, tname, name, scaleOf, stepBy, SCALES,
  /** semitones */ transpose: (/** @type {PNote[]} */ ns, /** @type {number} */ by) => ns.map(x => Object.assign({}, x, { n: x.n + by })),
  /** steps of the key's scale */ diatonic: (/** @type {PNote[]} */ ns, /** @type {number} */ by, /** @type {number} */ key, /** @type {string} */ scale) => ns.map(x => Object.assign({}, x, { n: stepBy(x.n, by, key, scale) })),
  /** upside down about the first note, in the key */ invert: (/** @type {PNote[]} */ ns, /** @type {number} */ key, /** @type {string} */ scale) => {
    if (!ns.length) return []; const first = ns.slice().sort((a, b) => a.s - b.s)[0].n, pcs = scaleOf(key, scale);
    const deg = (/** @type {number} */ n) => { let b = n; while (!pcs.includes(((b % 12) + 12) % 12)) --b; return Math.floor(b / 12) * 7 + pcs.indexOf(((b % 12) + 12) % 12); };
    const d0 = deg(first); return ns.map(x => Object.assign({}, x, { n: stepBy(first, d0 - deg(x.n), key, scale) })); },
  /** backwards, in the same span */ retro: (/** @type {PNote[]} */ ns, /** @type {number} */ from, /** @type {number} */ steps) => ns.map(x => Object.assign({}, x, { s: from + steps - (x.s - from) - x.l })).filter(x => x.s >= from),
  /** a voice `by` steps of the scale above each note, added */ harmonize: (/** @type {PNote[]} */ ns, /** @type {number} */ by, /** @type {number} */ key, /** @type {string} */ scale) =>
    ns.concat(ns.map(x => Object.assign({}, x, { n: stepBy(x.n, by, key, scale) }))),
  fugue: (/** @type {PNote[]} */ ns, /** @type {any} */ o) => fugue(ns, o),
};
root.S88Phrase = /** @type {any} */ (P); // (its contract: types/core.d.ts S88PhraseApi)
})(typeof window !== 'undefined' ? window : globalThis);
