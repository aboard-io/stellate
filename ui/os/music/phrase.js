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
//   0242 0.7_                three digits or more: a step each, as [0 2 4 2] (. a rest, _ the one before held)
//   3# 6b                    a step sharpened or flattened
//   t*3%8                    a word with a t in it is arithmetic, worked out for each sixteenth (os/music/formula.js)
//   c d e g | a g f e        | a bar line: the next bar
//   gabc f#gab               letters written together: a note each
// A letter's octave (c4 is middle C) carries on until another is given, from 4 (after a chord, its first note's); # and b sharpen and flatten (eb, f#,
// bb). Numbers count from the key in the octave the line begins in, whatever letters stand before them.
// A b after a letter: in a word of its own (eb, bb4) a flat. Where more is written together (gabc, [ab]) the key decides: a
// flat where the key has that flat, else the note b. (In a song in one line the key decides always: o.line.)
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
const BAR = 16, SIXTEEN = 16; // (steps in a bar of 4/4. o.bar: another metre's, 12 in 3/4)
const LETTER = /** @type {Record<string, number>} */ ({ c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 });
const SHARP = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'], FLAT = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b'];
const FLAT_KEYS = new Set([5, 10, 3, 8, 1, 6]); // (F Bb Eb Ab Db Gb: written with flats)
const SCALES = /** @type {Record<string, number[]>} */ ({ MAJOR: [0, 2, 4, 5, 7, 9, 11], MINOR: [0, 2, 3, 5, 7, 8, 10], DORIAN: [0, 2, 3, 5, 7, 9, 10], PHRYGIAN: [0, 1, 3, 5, 7, 8, 10],
  LYDIAN: [0, 2, 4, 6, 7, 9, 11], MIXOLYDIAN: [0, 2, 4, 5, 7, 9, 10], LOCRIAN: [0, 1, 3, 5, 6, 8, 10], 'HARMONIC MINOR': [0, 2, 3, 5, 7, 8, 11], 'MELODIC MINOR': [0, 2, 3, 5, 7, 9, 11] });
/** @typedef {{ s: number, n: number, l: number }} PNote */
/** a scale's keys over the key, as many as it has: given as they are, written out as a song keeps them ("0 1 4 5 7 8 11"), or by
 * its name, here or in the song's list (M.scaleSteps). null: none of these @param {string | number[] | null} [scale] @returns {number[] | null} */
const stepsOf = scale => {
  if (Array.isArray(scale)) return scale.length > 1 ? scale : null;
  const t = String(scale || '').trim().toUpperCase(); if (!t) return null;
  if (/^0(\s+\d+)+$/.test(t)) { const l = [...new Set(t.split(/\s+/).map(Number))].filter(v => v < 12); return l.length > 1 ? l : null; }
  return (Object.hasOwn(SCALES, t) ? SCALES[t] : /** @type {any} */ (root).S88?.scaleSteps?.(t)) || null;
};

/** a note's name, as the key writes it: c4, f#3, bb5 (a scale with a minor third: as its relative major does, so C
 * minor has eb, ab and bb) @param {number} n @param {number} [key] @param {string | number[]} [scale] */
const name = (n, key = 0, scale) => spelling(key, scale)[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
/** @type {Map<string, string[]>} */ const spelt = new Map();
/** the twelve notes' names in a key: a scale of seven has each letter once, the others go with its signs. (e#, b#, cb and fb are
 * written f, c, b and e) @param {number} key @param {string | number[]} [scale] @returns {string[]} */
const spelling = (key, scale) => {
  const id = key + ' ' + scale, had = spelt.get(id); if (had) return had;
  const sc = stepsOf(scale), k = ((key % 12) + 12) % 12, home = sc && sc.includes(3) && !sc.includes(4) ? k + 3 : k, flat = FLAT_KEYS.has(home % 12); let out = (flat ? FLAT : SHARP).slice();
  if (sc && sc.length === 7) {
    /** each step's sign, from a letter @param {string} tonic */
    const signs = tonic => sc.map((v, i) => { const l = 'cdefgab'['cdefgab'.indexOf(tonic[0]) + i - 7 * +('cdefgab'.indexOf(tonic[0]) + i > 6)]; return { l, pc: (k + v) % 12, by: (k + v - LETTER[l] + 18) % 12 - 6 }; });
    const ways = [flat ? FLAT[k] : SHARP[k], flat ? SHARP[k] : FLAT[k]].map(signs).filter(w => w.every(x => Math.abs(x.by) < 2)).map(w => ({ w, n: w.reduce((a, x) => a + Math.abs(x.by), 0) })).sort((a, b) => a.n - b.n);
    if (ways.length) { const w = ways[0].w, sum = w.reduce((a, x) => a + x.by, 0); if (sum) out = (sum < 0 ? FLAT : SHARP).slice(); for (const x of w) if (x.by && SHARP[x.pc].length > 1) out[x.pc] = x.l + (x.by > 0 ? '#' : 'b'); }
  }
  spelt.set(id, out); return out;
};
/** a note said by its name and octave, as a number: c4 is 60, null: no such name @param {any} text */
const pitch = text => { const m = /^\s*([a-g])(#|♯|b|♭)?(-?\d)\s*$/i.exec(String(text)); if (!m) return null; const n = (+m[3] + 1) * 12 + LETTER[m[1].toLowerCase()] + (!m[2] ? 0 : /[#♯]/.test(m[2]) ? 1 : -1); return n < 0 || n > 127 ? null : n; };
/** the pitch classes of a key's scale, low to high from C (the scale as stepsOf reads it; major where it is none) @param {number} key @param {string | number[]} [scale] */
const scaleOf = (key, scale) => (stepsOf(scale) || SCALES.MAJOR).map(i => (key + i) % 12).sort((a, b) => a - b);
/** a note moved by steps of the scale (a note off the scale: from the one below, the difference kept) @param {number} n @param {number} by @param {number} key @param {string | number[]} [scale] */
const stepBy = (n, by, key, scale) => {
  const pcs = scaleOf(key, scale); let base = n; while (!pcs.includes(((base % 12) + 12) % 12)) --base;
  let idx = pcs.indexOf(((base % 12) + 12) % 12) + by, oct = Math.floor(base / 12); oct += Math.floor(idx / pcs.length); idx = ((idx % pcs.length) + pcs.length) % pcs.length;
  return oct * 12 + pcs[idx] + (n - base);
};

// ============================================================ reading
// a place in a sequence: what it holds, its weight (how many places it takes), how often it repeats in its place, and
// its hits when spread (k of n, turned by r)
/** @typedef {{ k: 'note', n: number, f?: number, o?: boolean } | { k: 'fn', f: (t: number, n: number) => number, at: (v: number) => number, src: string } | { k: 'rest' } | { k: 'tie' } | { k: 'seq', items: Item[] } | { k: 'stack', seqs: Item[][] } | { k: 'alt', items: Item[] }} Node */
/** @typedef {{ node: Node, w: number, times: number, eu: number[] | null }} Item */
/** o.line: a song in one line, where a b after a letter goes by the key in a word of its own too
 * o.after: something sounds up to where this bar begins, so a _ may come first; o.lead: it may come first anyway, and is silent
 * o.home: the octave numbers count from; o.mark: a note that was named says so (f), and whether its octave stood with it (o)
 * @param {string} src @param {{ line?: boolean, after?: boolean, lead?: boolean, home?: number, mark?: boolean, oct?: number, key?: number, scale?: string | number[], mode?: string, ref?: number, end?: { oct?: number, ref?: number, on?: boolean } }} o @returns {Item[]} */
const parseBar = (src, o) => {
  let i = 0, oct = o.oct != null ? o.oct : 4; const key = o.key || 0, iv = o.mode === 'interval';
  let ref = o.ref != null ? o.ref : (oct + 1) * 12 + key; // (intervals: the note before)
  let on = !!o.after, deep = 0, first = /** @type {number | null} */ (null); // (does something sound just before here; the octave of a chord's first note)
  const ok = (/** @type {number} */ n) => { if (n < 0 || n > 127) err('OFF THE KEYBOARD'); return n; };
  /** @returns {never} */
  const err = (/** @type {string} */ m) => { const e = /** @type {any} */ (new Error(m)); e.at = i; throw e; };
  const ws = () => { while (i < src.length && /\s/.test(src[i])) ++i; };
  const num = () => { const m = /^-?\d+(\.\d+)?/.exec(src.slice(i)); if (!m) return err('A NUMBER WANTED'); i += m[0].length; return +m[0]; };
  const home = o.home != null ? o.home : oct, base = () => (home + 1) * 12 + key;
  /** is the b after the letter at i its flat? */
  const flat = () => {
    const near = /[a-gA-G#♯♭\d_.~-]/; let a = i, z = i; while (a && near.test(src[a - 1])) --a; while (z < src.length && near.test(src[z])) ++z;
    if (!o.line && /^[a-g]b(-?\d)?$/i.test(src.slice(a, z)) && !(src[a - 1] === '[' && src[z] === ']')) return true;
    const pc = (LETTER[src[i].toLowerCase()] + 11) % 12; return scaleOf(key, o.scale).includes(pc) && spelling(key, o.scale)[pc] === src[i].toLowerCase() + 'b';
  };
  /** one place: a note, a number, a rest, [ ], < > @returns {Node} */
  const atom = () => {
    const ch = src[i], F = /** @type {any} */ (root).S88Formula;
    if (!iv && F && F.starts(src, i)) { const from = i, b = base(); let r; try { r = F.read(src, i); } catch (e) { i = /** @type {any} */ (e).at; return err(/** @type {Error} */ (e).message); }
      i = r.end; return { k: 'fn', f: r.f, at: v => stepBy(b, Math.floor(v), key, o.scale), src: src.slice(from, i) }; }
    const run = iv ? null : /^\d[\d._]{2,}/.exec(src.slice(i));
    if (run) { /** @type {Item[]} */ const items = [];
      for (const c of run[0]) { if (c === '_') { items[items.length - 1].w++; continue; } items.push({ node: /** @type {Node} */ (c === '.' ? { k: 'rest' } : { k: 'note', n: ok(stepBy(base(), +c, key, o.scale)) }), w: 1, times: 1, eu: null }); }
      on = items[items.length - 1].node.k !== 'rest'; i += run[0].length; return { k: 'seq', items }; }
    if (ch === '[') { ++i; ++deep; const r0 = ref, on0 = on, was = first; first = null; const seqs = [seq(']')], r1 = ref, lead = first; let any = on; while (src[i] === ',') { ++i; ref = r0; on = on0; seqs.push(seq(']')); any = any || on; } on = any; if (seqs.length > 1) { ref = r1; if (lead != null) oct = lead; } first = was ?? lead ?? first; if (src[i] !== ']') err('A [ WITH NO ]'); ++i; --deep; return seqs.length > 1 ? { k: 'stack', seqs } : { k: 'seq', items: seqs[0] }; }
    if (ch === '<') { ++i; const items = seq('>'); on = items.some(x => x.node.k !== 'rest'); if (src[i] !== '>') err('A < WITH NO >'); ++i; return { k: 'alt', items }; }
    if (ch === '~' || ch === '.') { ++i; return { k: 'rest' }; }
    const m = /^([a-gA-G])(#|♯|♭|b)?(-?\d)?/.exec(src.slice(i)); // (eb is E flat, bb B flat, b alone B)
    if (m && m[2] === 'b' && !flat()) { m[0] = m[1]; m[2] = m[3] = ''; }
    if (m) { if (m[3] && /\d/.test(src[i + m[0].length] || '')) err('THE NUMBER AFTER A NAME IS ITS OCTAVE, ONE DIGIT'); if (m[3]) oct = +m[3]; first ??= oct; const n = (oct + 1) * 12 + LETTER[m[1].toLowerCase()] + (!m[2] ? 0 : /[#♯]/.test(m[2]) ? 1 : -1); ok(n); i += m[0].length; ref = n; return o.mark ? { k: 'note', n, f: 1, o: !!m[3] } : { k: 'note', n }; }
    if (iv) {
      if (ch === '=') { ++i; return { k: 'note', n: ref }; }
      if (ch === '+' || ch === '-') { ++i; const d = Math.round(num()); ref = ok(ref + (ch === '-' ? -d : d)); return { k: 'note', n: ref }; }
      if (ch === '^' || ch === 'v') { ++i; const d = Math.round(num()); ref = ok(stepBy(ref, ch === 'v' ? -d : d, key, o.scale)); return { k: 'note', n: ref }; }
      return err(ch ? 'AN INTERVAL WANTED (+2 -3 ^2 v1 =): ' + src.slice(i).split(/[\s\]>,|]/)[0] : 'A NOTE WANTED');
    }
    if (/[-\d]/.test(ch || '')) { const d = Math.round(num()), bend = /^[#b](?![\w#])/.exec(src.slice(i)); if (bend) ++i; const n = stepBy(base(), d, key, o.scale) + (bend ? (bend[0] === '#' ? 1 : -1) : 0); if (n < 0 || n > 127) err('OFF THE KEYBOARD'); return { k: 'note', n }; }
    return err(ch ? 'NOT A NOTE: ' + src.slice(i).split(/[\s\]>,|]/)[0] : 'A NOTE WANTED');
  };
  /** a sequence of places, up to `end` (or a , or the end) @param {string} end @returns {Item[]} */
  const seq = end => {
    /** @type {Item[]} */ const items = [];
    for (;;) {
      ws(); if (i >= src.length || src[i] === end || src[i] === ',') return items;
      if (src[i] === ']' || src[i] === '>') err('A ' + src[i] + ' WITH NOTHING OPENED');
      if (src[i] === '_') { ++i; if (items.length) { items[items.length - 1].w++; continue; } if (!on && !(o.lead && !deep)) err('_ WITH NOTHING BEFORE IT'); items.push({ node: { k: 'tie' }, w: 1, times: 1, eu: null }); continue; }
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
      if (it.node.k === 'rest') on = false; else if (it.node.k === 'note' || it.node.k === 'fn') on = true;
      for (let j = 0; j < copies; ++j) items.push(j ? Object.assign({}, it) : it);
    }
  };
  const items = seq(''); ws(); if (i < src.length) err('NOT EXPECTED: ' + src[i]);
  if (o.end) { o.end.oct = oct; o.end.ref = ref; o.end.on = on; } // (where the bar leaves off: the next goes on from it)
  return items;
};
/** the hits of k spread over n, turned by r @param {number} k @param {number} n @param {number} r */
const spread = (k, n, r) => { const h = []; for (let j = 0; j < n; ++j) h.push((((j + r) % n + n) % n * k) % n < k); return h; };
/** @typedef {{ t: number, d: number, n: number, f?: number, tie?: boolean }} Ev (tie: what sounds up to t goes on for d) */
const ends = (/** @type {Ev[]} */ l, /** @type {number} */ t) => l.filter(e => Math.abs(e.t + e.d - t) < 1e-6);
/** what ends at t goes on for d; with nothing there it waits for what stands before all this @param {Ev[]} out @param {Ev[]} l @param {number} t @param {number} d */
const hold = (out, l, t, d) => { if (l.length) for (const e of l) e.d = Math.max(e.d, t + d - e.t); else out.push({ t, d, n: -1, tie: true }); };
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
/** where a formula is: how many steps from the start the line's 0 is, and how many steps its 1 is long */
let from = 0, long = 1;
/** @param {Node} nd @param {number} t0 @param {number} d @param {number} c @param {Ev[]} out */
const node = (nd, t0, d, c, out) => {
  if (nd.k === 'fn') { for (let s = Math.ceil(t0 * long - 1e-6); s < (t0 + d) * long - 1e-6; ++s) { const n = valueAt(nd, from + s, from + s); if (n >= 0) out.push({ t: s / long, d: 1 / long, n }); } return; }
  if (nd.k === 'note') out.push(nd.f ? { t: t0, d, n: nd.n, f: 1 } : { t: t0, d, n: nd.n });
  else if (nd.k === 'seq') render(nd.items, t0, d, c, out);
  else if (nd.k === 'tie') hold(out, ends(out, t0), t0, d);
  // (a _ at the start of one voice holds what stands before the chord, and never another voice of it)
  else if (nd.k === 'stack') { const old = ends(out, t0); for (const s of nd.seqs) { const l = /** @type {Ev[]} */ ([]); render(s, t0, d, c, l); for (const e of l) if (e.tie) hold(out, Math.abs(e.t - t0) < 1e-6 ? old : [], e.t, e.d); else out.push(e); } }
  else if (nd.k === 'alt' && nd.items.length) place(nd.items[c % nd.items.length], t0, d, Math.floor(c / nd.items.length), out);
};
/** the note a formula gives at step t, stroke n; -1 a rest @param {Extract<Node, { k: 'fn' }>} nd @param {number} t @param {number} n */
const valueAt = (nd, t, n) => {
  const v = nd.f(t, n); if (!Number.isFinite(v)) return -1;
  const key = nd.at(Math.max(-99, Math.min(99, v))); if (key < 0 || key > 127) throw new Error(nd.src + ' IS ' + Math.floor(v) + ' AT STEP ' + t + ', OFF THE KEYBOARD. TRY (' + nd.src + ')%8');
  return key;
};
/** the bars of a line, split at the | outside brackets @param {string} text */
const bars = text => {
  const out = [], open = /** @type {string[]} */ ([]), s = String(text); let cur = '';
  for (let i = 0; i < s.length; ++i) { const ch = s[i], top = open[open.length - 1];
    if (ch === '[' || ch === '(' || (ch === '<' && top !== '(' && !/[\w)]/.test(s[i - 1] || ''))) open.push(ch); // (a < after a number is a formula's)
    else if ((ch === ']' && top === '[') || (ch === ')' && top === '(') || (ch === '>' && top === '<')) open.pop();
    if (ch === '|' && !open.length) { out.push(cur); cur = ''; } else cur += ch; }
  out.push(cur); return out;
};

/** read a line into notes {s, n, l} from step 0, a bar 16 steps; o.bars: how many bars to fill (the line's bars in
 * turn, < > moving on each time round); or where it fails, and why.
 * o.unit: each place is so many steps (2: an eighth) and the line runs on over the bars; a | goes on to the next bar line.
 * Outside brackets *4 is then four places, not one shared by four, and (3,8) eight
 * @param {string} text @param {{ oct?: number, key?: number, scale?: string | number[], bars?: number, mode?: string, unit?: number, bar?: number }} [o]
 * @returns {{ ok: boolean, notes: PNote[], steps: number, error?: string, at?: number, bar?: number, warn: string[] }} */
const read = (text, o = {}) => { try { return readLine(text, o); } catch (e) { return { ok: false, notes: [], steps: 0, error: /** @type {Error} */ (e).message, warn: [] }; } };
/** @type {typeof read} */
const readLine = (text, o = {}) => {
  const BAR = o.bar || SIXTEEN;
  const bs = bars(text), want = Math.max(1, Math.min(256, o.bars || bs.length)); const notes = /** @type {PNote[]} */ ([]), warn = /** @type {string[]} */ ([]);
  /** @type {Item[][]} */ const parsed = [];
  // (a bar goes on from the one before: its octave, and in intervals the note it ended on)
  /** @type {{ oct?: number, ref?: number, on?: boolean }} */ const end = {};
  /** a _ that begins a bar holds what sounds up to there @param {number} at @param {Ev[]} ev @param {number} k steps to a place's 1 */
  const over = (at, ev, k) => { const e = ev.find(x => x.tie && Math.abs(x.t * k + (k === 1 ? 0 : at) - at) < 1e-6); if (e) for (const x of notes) if (x.s + x.l === at) x.l += Math.max(1, Math.round(e.d * k)); };
  for (let b = 0; b < bs.length; ++b) { try { parsed.push(parseBar(bs[b], Object.assign({ home: o.oct ?? 4 }, o, { end, after: !!end.on }, end.oct != null ? { oct: end.oct } : {}, end.ref != null && o.mode === 'interval' ? { ref: end.ref } : {}))); }
    catch (e) { const x = /** @type {any} */ (e); return { ok: false, notes, steps: 0, error: x.message, at: x.at, bar: b + 1, warn }; } }
  let off = false;
  if (o.unit) {
    let at = 0;
    for (let b = 0; b < parsed.length; ++b) {
      if (b) at = Math.ceil(at / BAR) * BAR;
      const its = parsed[b].map(x => Object.assign({}, x, { w: x.w * (x.eu ? x.eu[1] : x.times) })), span = its.reduce((a, x) => a + x.w, 0) * o.unit;
      const ev = /** @type {Ev[]} */ ([]); from = 0; long = 1; if (span) render(its, at, span, 0, ev); over(at, ev, 1);
      for (const e of ev) if (!e.tie) { const s = Math.round(e.t), s1 = Math.round(e.t + e.d); if (Math.abs(e.t - s) > 1e-6 || Math.abs(e.t + e.d - s1) > 1e-6) off = true; notes.push({ s, n: e.n, l: Math.max(1, s1 - s) }); }
      at += span;
    }
    if (off) warn.push('ROUNDED TO THE STEP: A BAR HAS ' + BAR);
    notes.sort((a, b) => a.s - b.s || a.n - b.n);
    return { ok: true, notes, steps: Math.ceil(at), warn };
  }
  for (let b = 0; b < want; ++b) {
    /** @type {Ev[]} */ const ev = []; from = b * BAR; long = BAR; render(parsed[b % parsed.length], 0, 1, Math.floor(b / parsed.length), ev); over(b * BAR, ev, BAR);
    for (const e of ev) if (!e.tie) { const s0 = e.t * BAR, s1 = (e.t + e.d) * BAR, s = Math.round(s0), l = Math.max(1, Math.round(s1) - s);
      if (Math.abs(s0 - s) > 1e-6 || Math.abs(s1 - Math.round(s1)) > 1e-6) off = true; if (s < BAR) notes.push({ s: b * BAR + s, n: e.n, l: Math.min(l, BAR - s) }); }
  }
  if (off) warn.push('ROUNDED TO THE STEP: A BAR HAS ' + BAR);
  notes.sort((a, b) => a.s - b.s || a.n - b.n);
  return { ok: true, notes, steps: want * BAR, warn };
};

// ============================================================ writing
/** write notes (from step `from`, `steps` long) as a line: each bar in the fewest equal places its notes fall on, a
 * note taking more than one place @n, a chord [c,e,g], a rest ~; an octave only where it changes
 * (o.mode 'interval': each note from the one before; with o.scale, in steps of it where both notes are on it)
 * o.unit: written to be read with the same unit: places of that length, or the bar in one [ ] where they cannot say it
 * o.oct: the octave a reader begins in, where that is not 4; null: the first note says its own whatever it is
 * @param {PNote[]} notes @param {{ key?: number, from?: number, steps?: number, mode?: string, scale?: string | number[], unit?: number, bar?: number, oct?: number | null }} [o] */
const write = (notes, o = {}) => {
  const BAR = o.bar || SIXTEEN, WAYS = BAR === SIXTEEN ? [1, 2, 4, 8, 16] : BAR % 3 ? [1, 2, 4, 5, 7, 8, 10, 14, 16, BAR] : [3, 1, 2, 4, 6, 12, 24, BAR];
  const key = o.key || 0, from = o.from || 0, ns = notes.filter(x => x.s >= from && (o.steps == null || x.s < from + o.steps));
  const end = o.steps != null ? from + o.steps : Math.max(from + 1, ns.reduce((e, x) => Math.max(e, x.s + x.l), from));
  const nbars = Math.max(1, Math.ceil((end - from) / BAR)); let oct = o.oct === undefined ? 4 : o.oct ?? 99; /** @type {string[]} */ const out = [];
  const abs = (/** @type {number} */ n) => { const m = /** @type {RegExpExecArray} */ (/^([a-g][#b]?)(-?\d+)$/.exec(name(n, key, o.scale))), o2 = +m[2]; const t = m[1] + (o2 !== oct ? o2 : ''); oct = o2; return t; };
  let ref = -1; const pcs = o.scale ? scaleOf(key, o.scale) : null, on = (/** @type {number} */ n) => !!pcs && pcs.includes(((n % 12) + 12) % 12);
  const rel = (/** @type {number} */ n, /** @type {number} */ from0) => { if (from0 < 0) { oct = 99; return abs(n); } const d = n - from0; if (!d) return '=';
    if (on(n) && on(from0)) { const deg = (/** @type {number} */ x) => Math.floor(x / 12) * /** @type {number[]} */ (pcs).length + /** @type {number[]} */ (pcs).indexOf(((x % 12) + 12) % 12), k = deg(n) - deg(from0); return (k > 0 ? '^' : 'v') + Math.abs(k); }
    return (d > 0 ? '+' : '-') + Math.abs(d); };
  const iv = o.mode === 'interval';
  const nm = (/** @type {number} */ n) => { if (!iv) return abs(n); const t = rel(n, ref); ref = n; return t; };
  const chord = (/** @type {number[]} */ ns2) => { if (!iv) { const a = abs(ns2[0]), o1 = oct, t = '[' + [a, ...ns2.slice(1).map(abs)].join(',') + ']'; oct = o1; return t; } const r0 = ref, ts = ns2.map(n => rel(n, r0)); ref = ns2[0]; return '[' + ts.join(',') + ']'; };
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
    function group(a, len) { /** @type {Tok[] | null} */ let b = null; for (const k of BAR % 3 ? [2, 4, 8, 16] : [2, 3, 4, 6, 12]) { if (k > len) break; const r = places(a, len, k); if (r && (!b || cost(r) < cost(b))) b = r; } return b; }
    /** how hard a way is to read: a word, a chord, an @ (a rest's less), a group (one inside another more) @param {Tok[]} ts @param {number} [depth] @returns {number} */
    function cost(ts, depth = 0) { return ts.reduce((c, t) => c + 1 + (t.k === 'g' ? 3 + 2 * depth + cost(t.items, depth + 1) : 2 + (t.k === 'n' && inBar.filter(x => x.s === starts[t.j]).length > 1 ? 4 : 0) + (t.m > 1 ? (t.k === 'r' ? 2 : 5) : 0)), 0); }
    /** @type {Tok[]} */ let best = []; let bestCost = Infinity;
    for (const k of WAYS) { const r = places(0, BAR, k); if (r && cost(r) < bestCost) { best = r; bestCost = cost(r); } } // (16 always works: a start a step)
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
/** @param {PNote[]} subj @param {{ voices?: number, key?: number, scale?: string | number[], upto?: number }} [o]
 * @returns {{ voices: PNote[][], len: number, plan: string[], stage: number, ends: number[] }} (ends: the step each stage ends at) */
const fugue = (subj, o = {}) => {
  const V = Math.max(2, Math.min(4, o.voices || 3)), key = o.key || 0, sc = o.scale || 'MAJOR';
  const s0 = Math.min(...subj.map(x => x.s)), S = subj.map(x => ({ s: x.s - s0, n: x.n, l: Math.max(1, Math.round(x.l)) })).sort((a, b) => a.s - b.s || b.n - a.n);
  const L = Math.max(4, Math.ceil(Math.max(...S.map(x => x.s + x.l)) / 4) * 4);
  const at = (/** @type {PNote[]} */ ns, /** @type {number} */ t) => ns.map(x => ({ s: x.s + t, n: x.n, l: x.l }));
  const dia = (/** @type {PNote[]} */ ns, /** @type {number} */ by) => ns.map(x => ({ s: x.s, n: stepBy(x.n, by, key, sc), l: x.l }));
  const oct = (/** @type {PNote[]} */ ns, /** @type {number} */ k) => ns.map(x => ({ s: x.s, n: x.n + 12 * k, l: x.l }));
  // (a third and a fifth, in steps of the scale: 2 and 4 where it has seven notes, else those that come nearest)
  const steps = stepsOf(sc) || SCALES.MAJOR, near = (/** @type {number} */ semi) => steps.reduce((b, v, i) => (Math.abs(v - semi) < Math.abs(steps[b] - semi) ? i : b), 0);
  const [THIRD, FIFTH] = steps.length === 7 ? [2, 4] : [near(4), near(7)];
  const inv = P.invert(S, key, sc).map((/** @type {PNote} */ x) => ({ s: x.s, n: x.n, l: x.l }));
  const CS = dia(inv, -THIRD), FREE = P.retro(CS, 0, L).map((/** @type {PNote} */ x) => ({ s: x.s, n: x.n, l: x.l }));
  /** a voice's entry: the subject or the answer, in its register */ const entry = (/** @type {number} */ v) => oct(v % 2 ? dia(S, FIFTH) : S, -Math.floor(v / 2));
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
  for (let k = 0; k < 2; ++k) { vs[0].push(...tag(at(dia(head, -k), E0 + k * H), 4)); vs[1].push(...tag(at(dia(head, -THIRD - k), E0 + L / 4 + k * H).filter(x => x.s < E0 + L), 4)); }
  const tonic = S[0].n - (((S[0].n - key) % 12) + 12) % 12, low = tonic - 12 * Math.ceil(V / 2);
  vs[V - 1].push(...tag([{ s: E0, n: low + 7, l: L }], 4));
  plan.push('EPISODE: THE HEAD SEQUENCED DOWN, IMITATED A THIRD BELOW, OVER THE DOMINANT');
  // the stretto
  const T0 = E0 + L;
  const C0 = Math.ceil((T0 + (V - 1) * (L / 2) + L) / 16) * 16, chord = V === 3 ? [0, THIRD, 0] : [0, FIFTH, THIRD, 0]; // (the close on a downbeat, the third in it)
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

// ============================================================ shapes: a cloud, a ramp, a cascade
// A CLOUD: notes thrown at random inside bounds that move (a tendency mask): the pitch range, how many a bar, how loud
// and how long each go from their first value to their last over the phrase, through any between. A RAMP: the notes that
// are there, one thing of each filled in between a first and a last value. A CASCADE: a note sets off the next, moved,
// later and softer by a rule, so many times and never more. Scales here may be of any size (the pentatonics too).
/** how a way from 0 to 1 bends: 0 straight, above 0 slow at first, below 0 fast at first @param {number} f @param {number} [k] */
const bend = (f, k = 0) => k ? (Math.exp(k * f) - 1) / (Math.exp(k) - 1) : f;
/** where values passed through one after another are, t (0..1) of the way @param {number[]} vals @param {number} t @param {number} [k] */
const along = (vals, t, k) => { if (vals.length < 2) return vals[0]; const x = Math.max(0, Math.min(1, t)) * (vals.length - 1), i = Math.min(Math.floor(x), vals.length - 2);
  return vals[i] + (vals[i + 1] - vals[i]) * bend(x - i, k); };
/** a random source of its own for each thing drawn, so that changing one leaves the others as they fell @param {number} seed @param {number} which */
const dice = (seed, which) => { let a = (Math.imul(seed + 1, 0x9E3779B1) ^ Math.imul(which + 1, 0x85EBCA77)) >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** every note of the keyboard in a scale, low to high (null: every note) @param {number} key @param {string | number[] | null} [scale] */
const ladder = (key, scale) => { const iv = scale === null ? null : stepsOf(scale) || SCALES.MAJOR;
  return Array.from({ length: 128 }, (_, n) => n).filter(n => !iv || iv.includes((((n - key) % 12) + 12) % 12)); };
/** the nearest rung (its place), the lower of two as near @param {number[]} rungs @param {number} n */
const rung = (rungs, n) => { let b = 0; for (let i = 1; i < rungs.length; ++i) if (Math.abs(rungs[i] - n) < Math.abs(rungs[b] - n)) b = i; return b; };
/** a note moved by rungs, what it was off its rung kept; -1 off the keyboard @param {number[]} rungs @param {number} n @param {number} by */
const climb = (rungs, n, by) => { let i = rungs.length - 1; while (i > 0 && rungs[i] > n) --i; const to = rungs[i + by], m = to == null ? -1 : to + n - rungs[i]; return m > 127 ? -1 : m; };
/** @typedef {{ s: number, n: number, l: number, v: number }} VNote */

/** a cloud over `steps`, one note a place at most (`grid` steps each), the same for the same seed. hits: notes a bar;
 * pitch, vel and hold: ranges [low, high] passed through in turn; weight: where in the pitch range notes gather, LOW,
 * MID, HIGH or EVEN, and in what turn; scale null: every semitone
 * @param {{ steps: number, bar?: number, grid?: number, seed?: number, hits: number[], pitch: number[][], vel: number[][], hold: number[][], weight?: string[], key?: number, scale?: string | number[] | null }} o
 * @returns {VNote[]} */
const cloud = o => {
  const grid = Math.max(1, Math.round(o.grid || 1)), slots = Math.ceil(o.steps / grid), seed = o.seed || 0, bar = o.bar || BAR;
  const when = dice(seed, 0), what = dice(seed, 1), loud = dice(seed, 2), long = dice(seed, 3);
  const t = (/** @type {number} */ i) => slots > 1 ? i / (slots - 1) : 0;
  const range = (/** @type {number[][]} */ ps, /** @type {number} */ x) => [along(ps.map(p => Math.min(p[0], p[1])), x), along(ps.map(p => Math.max(p[0], p[1])), x)];
  // the hits: the phrase cut into as many shares of the density as there are notes, a note somewhere in each
  const want = Array.from({ length: slots }, (_, i) => Math.max(0, Math.min(1, along(o.hits, t(i)) * grid / bar))), all = want.reduce((a, x) => a + x, 0);
  const count = all > 0 ? Math.max(1, Math.round(all)) : 0, taken = /** @type {boolean[]} */ (Array(slots).fill(false));
  for (let j = 0; j < count; ++j) {
    const x = (j + when()) * all / count; let i = 0, sum = want[0];
    while (i < slots - 1 && sum <= x) sum += want[++i];
    const free = (/** @type {number} */ k) => k >= 0 && k < slots && !taken[k] && want[k] > 0;
    let d = 0; while (d < slots && !free(i + d) && !free(i - d)) ++d;
    if (d < slots) taken[free(i + d) ? i + d : i - d] = true;
  }
  const rungs = ladder(o.key || 0, o.scale), weight = o.weight && o.weight.length ? o.weight : ['EVEN'];
  /** @type {VNote[]} */ const out = [];
  for (let i = 0; i < slots; ++i) {
    if (!taken[i]) continue;
    const s = i * grid, [lo, hi] = range(o.pitch, t(i)).map(Math.round), a = what(), b = what(), c = what();
    const w = weight.length < 2 ? weight[0] : (() => { const x = t(i) * (weight.length - 1), k = Math.min(Math.floor(x), weight.length - 2); return weight[c < x - k ? k + 1 : k]; })();
    const u = w === 'LOW' ? Math.min(a, b) : w === 'HIGH' ? Math.max(a, b) : w === 'MID' ? (a + b) / 2 : a;
    const inside = rungs.filter(n => n >= lo && n <= hi), n = inside.length ? inside[Math.floor(u * inside.length)] : rungs[rung(rungs, (lo + hi) / 2)];
    const [v0, v1] = range(o.vel, t(i)), [l0, l1] = range(o.hold, t(i)), l = l0 + (l1 - l0) * long();
    out.push({ s, n, l: Math.min(o.steps - s, l < 1 ? Math.max(0.05, Math.round(l * 100) / 100) : Math.round(l)), v: Math.max(1, Math.min(127, Math.round(v0 + (v1 - v0) * loud()))) });
  }
  return out;
};
/** the notes with one thing of each filled in from the first to the last, by where they start: vel, hold (in steps) or
 * pitch (on the scale; a chord's lowest note is on the line and the rest go with it by steps of the scale)
 * @template {PNote} T @param {T[]} ns @param {'vel' | 'hold' | 'pitch'} what @param {number[]} vals @param {{ curve?: number, key?: number, scale?: string | number[] | null }} [o] @returns {T[]} */
const ramp = (ns, what, vals, o = {}) => {
  if (!ns.length || !vals.length) return ns.slice();
  const at = ns.map(x => x.s), a = Math.min(...at), b = Math.max(...at), val = (/** @type {number} */ s) => along(vals, b > a ? (s - a) / (b - a) : 0, o.curve);
  if (what === 'vel') return ns.map(x => Object.assign({}, x, { v: Math.max(1, Math.min(127, Math.round(val(x.s)))) }));
  if (what === 'hold') return ns.map(x => Object.assign({}, x, { l: Math.max(0.05, Math.round(val(x.s) * 100) / 100) }));
  const rungs = ladder(o.key || 0, o.scale), seen = new Set(), low = /** @type {Record<number, number>} */ ({});
  for (const x of ns) low[x.s] = Math.min(low[x.s] == null ? 127 : low[x.s], x.n);
  return ns.map(x => { const to = rung(rungs, val(x.s)), n = climb(rungs, rungs[to], rung(rungs, x.n) - rung(rungs, low[x.s])); return Object.assign({}, x, { n }); })
    .filter(x => { const id = x.s + ':' + x.n; if (x.n < 0 || seen.has(id)) return false; seen.add(id); return true; });
};
const CASCADE_MAX = 32, NOTES_MAX = 1024;
/** each note (or those on the steps `on`) and up to `count` more set off by it, each from the one before: `step` steps
 * of the scale and `up` semitones on, `every` steps later, `fade` % softer; a list is gone through in turn, over and over.
 * It always ends: at the count (32 at most), the end of the phrase, the keyboard's, silence, or 1024 notes in all
 * @template {VNote} T @param {T[]} ns @param {{ count: number, end: number, step?: number[], up?: number[], every?: number[], fade?: number, on?: Set<number> | null, key?: number, scale?: string | number[] | null }} o
 * @returns {{ notes: T[], added: number, past: number, full: boolean }} (past: how many fell after the end) */
const cascade = (ns, o) => {
  const rungs = ladder(o.key || 0, o.scale), count = Math.max(0, Math.min(CASCADE_MAX, Math.round(o.count))), out = ns.slice(), seen = new Set(ns.map(x => x.s + ':' + x.n));
  const turn = (/** @type {number[] | undefined} */ l, /** @type {number} */ k, /** @type {number} */ none) => l && l.length ? l[k % l.length] : none;
  let past = 0, full = false;
  for (const x of ns) {
    if (o.on && !o.on.has(x.s)) continue;
    let s = x.s, n = x.n, v = x.v;
    for (let k = 0; k < count && !full; ++k) {
      s += Math.max(1, Math.round(turn(o.every, k, 2)));
      if (s >= o.end) { past += count - k; break; }
      n = climb(rungs, n, Math.round(turn(o.step, k, 0))); if (n < 0) break;
      n += Math.round(turn(o.up, k, 0)); v = v * (100 - (o.fade || 0)) / 100;
      if (n < 0 || n > 127 || v < 1) break;
      const id = s + ':' + n; if (seen.has(id)) continue;
      if (out.length >= NOTES_MAX) { full = true; break; }
      seen.add(id);
      const y = /** @type {any} */ (Object.assign({}, x, { s, n, v: Math.min(127, Math.round(v)), l: Math.min(x.l, o.end - s) })); delete y.w; delete y.ph; delete y.cl; // (a word is sung once)
      out.push(y);
    }
  }
  return { notes: out.sort((a, b) => a.s - b.s || a.n - b.n), added: out.length - ns.length, past, full };
};

const P = {
  /** a bar that parseBar read, as notes from its own start (tie: how long the one before goes on into it): t0 the step it begins at in the line, c how often the line has gone round
   * @param {Item[]} items @param {number} t0 @param {number} bar @param {number} c @returns {PNote[]} */
  play: (items, t0, bar, c) => { const ev = /** @type {Ev[]} */ ([]); from = t0; long = bar; render(items, 0, 1, c, ev);
    return ev.filter(e => !e.tie || e.t < 1e-6).map(e => { const s = Math.round(e.t * bar); return { s, n: e.n, l: Math.min(bar - s, Math.max(1, Math.round((e.t + e.d) * bar) - s)), ...(e.f ? { f: 1 } : {}), ...(e.tie ? { tie: true } : {}) }; }).filter(x => x.s < bar).sort((a, b) => a.s - b.s || a.n - b.n); },
  BAR, parseBar, valueAt, spread, bars, FUGUE_STAGES, CASCADE_MAX, cloud, ramp, cascade, read, write, readTracker, writeTracker, rows, tname, name, pitch, scaleOf, stepBy, SCALES,
  /** semitones */ transpose: (/** @type {PNote[]} */ ns, /** @type {number} */ by) => ns.map(x => Object.assign({}, x, { n: x.n + by })),
  /** steps of the key's scale */ diatonic: (/** @type {PNote[]} */ ns, /** @type {number} */ by, /** @type {number} */ key, /** @type {string | number[]} */ scale) => ns.map(x => Object.assign({}, x, { n: stepBy(x.n, by, key, scale) })),
  /** upside down about the first note, in the key */ invert: (/** @type {PNote[]} */ ns, /** @type {number} */ key, /** @type {string | number[]} */ scale) => {
    if (!ns.length) return []; const first = ns.slice().sort((a, b) => a.s - b.s)[0].n, pcs = scaleOf(key, scale);
    const deg = (/** @type {number} */ n) => { let b = n; while (!pcs.includes(((b % 12) + 12) % 12)) --b; return Math.floor(b / 12) * pcs.length + pcs.indexOf(((b % 12) + 12) % 12); };
    const d0 = deg(first); return ns.map(x => Object.assign({}, x, { n: stepBy(first, d0 - deg(x.n), key, scale) })); },
  /** backwards, in the same span */ retro: (/** @type {PNote[]} */ ns, /** @type {number} */ from, /** @type {number} */ steps) => ns.map(x => Object.assign({}, x, { s: from + steps - (x.s - from) - x.l })).filter(x => x.s >= from),
  /** a voice `by` steps of the scale above each note, added */ harmonize: (/** @type {PNote[]} */ ns, /** @type {number} */ by, /** @type {number} */ key, /** @type {string | number[]} */ scale) =>
    ns.concat(ns.map(x => Object.assign({}, x, { n: stepBy(x.n, by, key, scale) }))),
  fugue: (/** @type {PNote[]} */ ns, /** @type {any} */ o) => fugue(ns, o),
};
root.S88Phrase = /** @type {any} */ (P); // (its contract: types/core.d.ts S88PhraseApi)
})(typeof window !== 'undefined' ? window : globalThis);
