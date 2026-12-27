// A PROGRESSION AS A LINE: what somebody types, and the same line back. The one reader of typed chords (the chord editor, the row over
// the song, the REPL and the piano editor), and the one writer.
//   C Am F G            a chord a bar                 I vi IV V     the same by degrees: these follow the key
//   C | Am F | G        with bar lines, those between two of them share the bar
//   C@3 F | Am@2        @ is its share of the bar; with no bar line, how many bars
//   Am*2  (C Am)*2      again                         %             the bar before, again
//   C [Am F] G          a bar that two share, as in the notes of the REPL
//   C/E  Fmaj7 Bm7b5 Gsus4 Dadd9                      a lowest note, and every kind the chords have
// And as people jot them down: Verse: C - Am - F - G (x2) // Chorus: F / G / | C, with beats as C(3) or as strokes.
// Adds to window.S88Chords: read, write, symbol.
(function (root) {
'use strict';
const H = root.S88Chords, mod = (/** @type {number} */ n) => ((n % 12) + 12) % 12;
/** each kind: as it is written, after a letter and after a degree, and how else it is typed. The first that fits is meant
 * @type {[string, string, string, RegExp][]} */
const KINDS = [
  ['M7B5', 'm7b5', 'm7b5', /^(m7b5|m7-5|ø7?|h7?|min7b5)$/], ['DIM', 'dim', 'o', /^(dim|o|°)$/], ['AUG', 'aug', '+', /^(aug|\+|#5)$/],
  ['MAJ7', 'maj7', 'maj7', /^(maj7|Maj7|M7|ma7|\^7?|Δ7?|△7?)$/], ['MIN9', 'm9', '9', /^(m9|min9|-9)$/], ['M7', 'm7', '7', /^(m7|min7|-7)$/], ['M6', 'm6', '6', /^(m6|min6|-6)$/],
  ['ADD9', 'add9', 'add9', /^(add9|\(add9\)|add2|2)$/], ['SUS2', 'sus2', 'sus2', /^sus2$/], ['SUS4', 'sus4', 'sus4', /^sus4?$/],
  ['13', '13', '13', /^13$/], ['11', '11', '11', /^11$/], ['9', '9', '9', /^9$/], ['7', '7', '7', /^(7|dom7)$/], ['6', '6', '6', /^6$/], ['5', '5', '5', /^5$/],
  ['MIN', 'm', '', /^(m|min|-)$/], ['MAJ', '', '', /^(maj|M)?$/],
];
/** kinds that people write and the chords do not have: the nearest that they do */
const NEAR = /** @type {[RegExp, string][]} */ ([[/^(m|min|-)(11|13)$/, 'm9'], [/^(maj|M|Δ)(9|11|13)$/, 'maj7'], [/^(7|9|13)sus4?$/, 'sus4'], [/^(dim7|o7|°7)$/, 'dim'], [/^m(maj|M|Δ)7$/, 'm'], [/^(aug7|7#5|\+7)$/, 'aug'], [/^(6\/?9|69)$/, '6'], [/^(7|9|13)[b#(].*$/, '7']]);
const SMALL = ['MIN', 'M7', 'M6', 'MIN9', 'DIM', 'M7B5'], /** @type {Record<string, string>} */ LESS = { MAJ: 'MIN', 7: 'M7', 6: 'M6', 9: 'MIN9' };
const kind = (/** @type {string} */ s) => KINDS.find(k => k[3].test(s))?.[0];
const tonesOf = (/** @type {Chord} */ c) => root.S88?.CHORD_TONES?.[c.q || 'MAJ'] || H.intervals(c.q);

/** one chord as it is typed, with no length, or null @param {string} word @param {KeyScale} s @returns {Chord | null} */
function one(word, s) {
  const [, name, low] = /^(.*?)(?:\/([A-Ga-g][#b♯♭]?))?$/.exec(word.replace(/♯/g, '#').replace(/♭/g, 'b')) || [], d = /^([b#]?)([iv]+|[IV]+)(.*)$/.exec(name), n = /^([A-Ga-g])([#b]?)(.*)$/.exec(name);
  /** @type {Chord | null} */ let c = null;
  // (a degree goes first: no chord's letter is an I or a V)
  if (d && H.DEGREES.includes(d[2].toUpperCase())) { const q = kind(d[3]), small = d[2] === d[2].toLowerCase(); if (q) c = { deg: d[1] + d[2].toUpperCase(), q: small && LESS[q] || q, beats: 4 }; }
  else if (n) { const q = kind(n[3]); if (q) c = { root: n[1].toUpperCase() + n[2], q, beats: 4 }; }
  if (!c) return null;
  c.inv = 0;
  if (low) {
    const bass = low[0].toUpperCase() + low.slice(1), up = mod(H.rootPc({ root: bass }, s) - H.rootPc(c, s)), at = tonesOf(c).map(mod).indexOf(up);
    // (a note of the chord: the chord turned. Any other: a bass under it)
    if (at > 0 && at < 4) c.inv = at; else if (at) c.bass = bass;
  }
  return c;
}
/** a chord as it is written @param {Chord} c @param {KeyScale} s */
function symbol(c, s) {
  const small = !!c.deg && !c.root && /^[b#]?[iv]/.test(c.deg), q = c.q || (small ? 'MIN' : 'MAJ'), k = KINDS.find(x => x[0] === String(q)) || KINDS[KINDS.length - 1];
  const low = c.bass || (c.inv && !c.voicing && tonesOf(c)[c.inv] != null ? H.rootNames(s)[mod(H.rootPc(c, s) + tonesOf(c)[c.inv])] : '');
  return (c.root ? c.root + k[1] : String(c.deg || 'I')[SMALL.includes(k[0]) ? 'toLowerCase' : 'toUpperCase']().replace(/^B/, 'b') + k[2]) + (low ? '/' + low : '');
}

/** the bars of one part of a line, put after those before it; or what is wrong, and with which word
 * @param {string} text @param {KeyScale} s @param {number} bar @param {Chord[][]} out @returns {[string, string] | null} */
function part(text, s, bar, out) {
  // (its beats after a chord: C(3); so many times: x2, and (x2) after all of it)
  let line = text.replace(/([^\s(|])\s?\((\d+)\)(?=\s|\||$)/g, '$1@$2').replace(/\)\s*[x×](\d+)/g, ')*$1').replace(/([^\s(])\s?[x×](\d+)(?=\s|$)/g, '$1*$2').replace(/^([^]*?)\(?[x×](\d+)\)?[\s|]*$/, '($1)*$2').replace(/^[\s|]+|[\s|]+$/g, '');
  // (with no bar line, a dash with room around it, a comma or an arrow is one)
  // (and where one ends the line, or two stand together, each holds the chord before it: F#m — D —)
  const holds = /(\s[-–—]+\s*$)|(\s[-–—]\s+[-–—](\s|$))/.test(line) || line.includes('|'); if (holds) line = line.replace(/(^|\s)[-–—]+(?=\s|$)/g, '$1\u0001');
  const between = /(?:^|\s)[-–—>→]+(?=\s|$)|→|,|;/g, lined = /\||\s[-–—>→]+\s|→|,|;/.test(line);
  line = line.replace(between, line.includes('|') ? ' ' : ' | ').replace(/\|+/g, ' | ').replace(/(^|\s)\((?=\S)/g, '$1 ( ').replace(/(\S)\)(?=\*\d|\s|$)/g, '$1 )');
  for (let n = 0; ; ++n) {
    const g = /(^|\s)\(\s([^()]*)\s\)(?:\*(\d+))?(?=\s|$)/.exec(line); if (!g) break;
    const times = Math.max(1, Math.min(64, +(g[3] || 1))), and = lined ? ' | ' : ' '; if (n > 64 || line.length * times > 20000) return ['That repeats too many times.', g[2]];
    line = line.slice(0, g.index) + and + Array(times).fill(g[2]).join(and) + and + line.slice(g.index + g[0].length);
  }
  const open = /(?:^|\s)([()])(?:\s|\*|$)/.exec(line); if (open) return ['A bracket has no other half. Write (C Am)*2.', open[1]];
  /** a bar's words; shared: they lie in one bar @type {{ words: string[], shared: boolean }[]} */ const cells = [], words = (/** @type {string} */ x) => x.replace(/[\[\]]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (lined) for (const x of line.split('|')) cells.push({ words: words(x), shared: true });
  else for (const x of line.match(/\[[^\]]*\]|[^\s\[\]]+/g) || []) { const last = cells[cells.length - 1]; if (x === '/' && last) { last.words.push(x); last.shared = true; } else if (x === '\u0001' && last) last.words.push(x); else cells.push({ words: words(x), shared: x[0] === '[' }); }
  for (const { words: cell, shared } of cells) {
    /** @type {{ c: Chord, w: number }[]} */ const l = [];
    for (const word of cell) {
      // (a stroke is one more beat of the chord before it)
      if (word === '/') { if (!l.length) return ['/ is one more beat of the chord before it, and there is none yet.', word]; l[l.length - 1].w += 1; continue; }
      if (word === '\u0001') { if (l.length) l[l.length - 1].w += 1; continue; }
      const [, name, share, times] = /^(.*?)(?:@(\d+(?:\.\d+)?))?(?:\*(\d+))?$/.exec(word) || [], w = share ? +share : 1, many = times ? +times : 1;
      if (!(w > 0) || !(many > 0) || many > 64) return [`${word} has no length. Use @ or * with a number, for example Am@2 or Am*2.`, word];
      if (name === '%') {
        if (!out.length) return ['% repeats the bar before, and there is none yet.', word];
        if (shared && cell.length > 1) return ['% stands for a whole bar. Put it between bar lines.', word];
        for (let i = 0; i < many; ++i) out.push(out[out.length - 1].map(c => ({ ...c })));
        continue;
      }
      const c = one(name, s), m = c ? null : /^([A-Ga-g][#b]?|[b#]?(?:[iv]+|[IV]+))([^/]*)/.exec(name), near = m && NEAR.find(([x]) => x.test(m[2]));
      if (near && m) return [`${name} is not among the chords yet. ${m[1]}${near[1]} is the nearest.`, word];
      if (!c) return [`${name || word} is not a chord. Write C, Am, F#m7, Gsus4 or C/E, or a degree such as vi.`, word];
      for (let i = 0; i < many; ++i) l.push({ c: { ...c }, w });
    }
    if (!l.length) continue;
    const all = shared ? l.reduce((v, x) => v + x.w, 0) : 1, put = l.map(x => ({ ...x.c, beats: Math.round(x.w / all * bar * 4) / 4 }));
    if (put.some(c => c.beats < 0.25)) return ['There are too many chords in one bar.', cell[0]];
    // (thirds of a bar do not come out in sixteenths: the last one takes what is left)
    if (shared) put[put.length - 1].beats += bar - put.reduce((v, c) => v + c.beats, 0);
    if (shared) out.push(put); else out.push(...put.map(c => [c]));
  }
  return null;
}
/** The chords of a line, each with its beats, or what is wrong and where. bar: the beats of a bar. parts: those that are named in it
 * @param {string} text @param {KeyScale} s @param {{ bar?: number }} [o]
 * @returns {{ chords: Chord[], bars: number, parts?: { name: string, from: number, to: number }[], error?: string, word?: string, at?: number }} */
function read(text, s, { bar = 4 } = {}) {
  const src = String(text || ''), chord = (/** @type {string} */ x) => !!one(x, s);
  let line = src.replace(/\n/g, ' // ').replace(/[Δ△]7?/g, 'maj7').replace(/♯/g, '#').replace(/♭/g, 'b').replace(/\|:/g, ' ( ').replace(/:\|/g, ' )*2 ');
  // (names of parts, and where one ends: Verse: [A] //)
  line = line.replace(/(^|\s)(?:\[([A-Za-z][\w ]*)\]:?(?=\s|$)|([A-Za-z][\w ]{0,15}):(?=\s|$))/g, (all, gap, a, b) => { const l = String(a || '').trim().split(/\s+/); return a && l.length > 1 && l.every(chord) ? all : `${gap}\n${(a || b).trim()}\n`; }).replace(/(^|\s)\/\/(?=\s|$)/g, '$1\n\n');
  /** @type {Chord[][]} */ const out = [], /** @type {{ name: string, from: number }[]} */ names = [], bits = line.split('\n');
  // (each part by itself: one has bar lines, and the next may not)
  for (let i = 0; i < bits.length; ++i) {
    if (i % 2) { if (bits[i]) names.push({ name: bits[i], from: out.flat().length }); continue; }
    const wrong = part(bits[i], s, bar, out); if (wrong) return { chords: [], bars: 0, error: wrong[0], word: wrong[1], at: src.indexOf(wrong[1]) };
  }
  const chords = out.flat(); if (chords.length > 512) return { chords: [], bars: 0, error: 'A progression can have up to 512 chords.', word: '', at: 0 };
  return { chords, bars: chords.reduce((v, c) => v + (c.beats || 0), 0) / bar, ...(names.length && { parts: names.map((x, i) => ({ ...x, to: names[i + 1]?.from ?? chords.length })) }) };
}

/** The line of these chords: with no bar lines where every chord has whole bars @param {Chord[]} chords @param {KeyScale} s @param {{ bar?: number }} [o] */
function write(chords, s, { bar = 4 } = {}) {
  const r = (/** @type {number} */ v) => Math.round(v * 1000) / 1000, long = (/** @type {Chord} */ c) => c.beats || 4, tail = (/** @type {number} */ n) => (r(n) === 1 ? '' : '@' + r(n));
  // (whole bars, or lengths that do not stay inside bars: each says its own)
  /** @type {Chord[][]} */ const cells = [[]]; let at = 0, whole = true, inside = true;
  for (const c of chords) { if (long(c) % bar) whole = false; if (at + long(c) > bar + 0.001) inside = false; cells[cells.length - 1].push(c); at += long(c); if (at > bar - 0.001) { cells.push([]); at = 0; } }
  if (whole || !inside || at) return chords.map(c => symbol(c, s) + tail(long(c) / bar)).join(' ');
  return cells.filter(x => x.length).map(x => { const least = Math.min(...x.map(long)), even = x.every(c => (long(c) / least) % 1 === 0); return x.map(c => symbol(c, s) + (x.length > 1 ? tail(even ? long(c) / least : long(c)) : '')).join(' '); }).join(' | ');
}
/** New chords, with what a hand had made of the old ones where the same chord stands on: its voicing, its held bass
 * @param {Chord[]} next @param {Chord[]} was @param {KeyScale} s @returns {Chord[]} */
function keep(next, was, s) {
  let from = 0;
  return next.map(c => { const at = was.findIndex((x, i) => i >= from && symbol(x, s) === symbol(c, s)); if (at < 0) return c; from = at + 1; return { ...was[at], beats: c.beats }; });
}
Object.assign(H, { read, write, symbol, keep, one });
})(/** @type {any} */ (typeof window !== 'undefined' ? window : globalThis));
