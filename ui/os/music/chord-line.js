// A PROGRESSION AS A LINE: what somebody types, and the same line back. The one reader of typed chords (the chord editor, the row over
// the song, the REPL and the piano editor), and the one writer.
//   C Am F G            a chord a bar                 I vi IV V     the same by degrees: these follow the key
//   C | Am F | G        with bar lines, those between two of them share the bar
//   C@3 F | Am@2        @ is its share of the bar; with no bar line, how many bars
//   Am*2  (C Am)*2      again                         %             the bar before, again
//   C [Am F] G          a bar that two share, as in the notes of the REPL
//   C/E  Fmaj7 Bm7b5 G7(b9,#11) C{0,1,2}              a lowest note, and any kind there is (chord-kinds.js)
//   V7/V  viio7/ii  Ger6  N6  V65                     a chord borrowed for the next one, and the old names
//   1 5 6- 4   Do Lam Fa Sol   D\\C                     numbers, as sung, and one chord over another
// And as people jot them down: Verse: C - Am - F - G (x2) // Chorus: F / G / | C, with beats as C(3) or as strokes.
// Adds to window.S88Chords: read, write, symbol.
(function (root) {
'use strict';
const H = root.S88Chords, mod = (/** @type {number} */ n) => ((n % 12) + 12) % 12;
/** what a chord is after its letter is chord-kinds.js's: any kind there is. Here: the letter, the degree, and the note under it */
const DEG = '[b#]?(?:VII|III|VI|IV|II|V|I|vii|iii|vi|iv|ii|v|i)';
const tonesOf = (/** @type {Chord} */ c) => [...new Set((root.S88.chordTones(c.q || 'MAJ') || [0, 4, 7]).map((/** @type {number} */ v) => Math.floor(v + 0.5)))];
const SOL = /** @type {Record<string, string>} */ ({ Do: 'C', Re: 'D', 'R\u00e9': 'D', Mi: 'E', Fa: 'F', Sol: 'G', La: 'A', Si: 'B' });
/** the chord of the sixth degree lowered, that leads to the fifth: Italian, French, German */ const SIXTH = /** @type {Record<string, string>} */ ({ It: '0 4 10', Fr: '0 4 6 10', Ger: '7' });
/** a name's letter and its sign: C, F#, Bb; as sung, Do Re Mi; and H, the B of Germany @param {string} w @param {any} [s] @returns {[string, string] | null} */
const letter = (w, s) => {
  // (a key of the song's tuning between two names, as the page writes them: C\u00bd#m7, E\u2193)
  const own = /^([A-Ha-h])((?:\u00bd?[#b]|[\u2191\u2193^v])*(?:\u00bd[#b]|[\u2191\u2193^v]))(.*)$/.exec(w), o = own && root.S88.octave?.(s), k = o ? o.spelt(own[1].toUpperCase().replace('H', 'B') + own[2]) : null;
  if (own) {
    if (!o || k == null) return null;
    // Across a twelfth the nearest pitch name can refer to a different key.
    const written = o.fifth ? o.written(k) : own[1].toUpperCase().replace('H', 'B') + own[2].replace(/\u00bd#|\u2191/g, '^').replace(/\u00bdb|\u2193/g, 'v');
    return [written, own[3]];
  }
  const sung = /^(Do|R[e\u00e9]|Mi|Fa|Sol|La|Si)([#b]?)(?![a-z]*[A-Z]?[iu])(.*)$/.exec(w), n = /^([A-Ha-h])([#b]?)(.*)$/.exec(w);
  if (sung && H.parseKind(sung[3]) && !(n && H.parseKind(n[3]))) return [SOL[sung[1]] + sung[2], sung[3]];
  return n && [n[1].toUpperCase().replace('H', 'B') + n[2], n[3]];
};
// (Do7 alone is D\u00b07. Where its line sings the other names, it is Do)
/** the kind over a small numeral, whose third is small: ii7 is a minor seventh. What says its third itself stays @param {string} t */
const small = t => (/^[(]*(m(?!aj)|min|-|o|dim|\u00b0|\u00f8|\u00d8|h|n|sus|5|aug|\+|\{)|^\u00ba|^\(\u00ba7?\)/.test(t) ? H.parseKind(t) : H.parseKind('m' + t));
/** a degree so many semitones over home, as the key writes it @param {number} r @param {KeyScale} s @param {boolean} [up] */
const degreeAt = (r, s, up) => {
  for (const sign of up ? ['', '#', 'b'] : ['', 'b', '#']) for (const d of H.DEGREES) if (mod(H.rootPc({ deg: sign + d }, s) - (s.key || 0)) === mod(r)) return sign + d;
  return 'I';
};
/** figures under a numeral: V65, or V6/5, is V7 with its third lowest @type {Record<string, [number, string]>} */
const FIGURES = { 6: [1, ''], 64: [2, ''], 65: [1, '7'], 43: [2, '7'], 42: [3, '7'] };

/** one chord as it is typed, with no length, or null @param {string} word @param {KeyScale} s @returns {Chord | null} */
function one(word, s) {
  const w = own(word).replace(/\u266f/g, '#').replace(/\u266d/g, 'b');
  // (two chords at once: the first over the second)
  const two = w.split('\\'); if (two.length === 2) {
    const a = one(two[0], s), b = one(two[1], s); if (!a || !b) return null;
    const under = tonesOf(b), from = mod(H.rootPc(a, s) - H.rootPc(b, s)), up = under[under.length - 1] < 12 ? 12 : 24, all = [...under, ...tonesOf(a).map((/** @type {number} */ v) => v + from + (from > 0 || up > 12 ? up : 12))];
    return all.length <= 12 && Math.max(...all) <= 48 ? { ...b, q: H.kindOf(all) } : null;
  }
  const six = /^(It|Fr|Ger)\+?6$/.exec(w); if (six) return { deg: degreeAt(8, s), q: SIXTH[six[1]], beats: 4, inv: 0 };
  if (/^N6?$/.test(w)) return { deg: degreeAt(1, s), q: 'MAJ', beats: 4, inv: w === 'N6' ? 1 : 0 };
  const cut = /^(.*?)(?:\/([A-Ha-h](?:\u00bd?[#b]|[\u2191\u2193^v])*|DEG))?$/.source.replace('DEG', DEG), [, name, low] = new RegExp(cut).exec(w) || [];
  const d = new RegExp('^(' + DEG + ')(.*)$').exec(name), num = /^([b#]?)([1-7])(?!\d*x)(.*)$/.exec(name);
  /** @type {Chord | null} */ let c = null; let inv = 0;
  // (a degree goes first: no chord's letter is an I or a V)
  if (d) {
    const fig = /^(maj|M|[o\u00b0\u00ba]|dim|[h\u00f8\u00d8])?(64|65|43|42)$|^([o\u00b0\u00ba]|dim)?(6)$/.exec(d[2].replace(/([64])\/([2-5])$/, '$1$2')), under = fig && (fig[2] || fig[4]), rest = under ? (fig[1] || fig[3] || '') + FIGURES[under][1] : d[2], low = /[iv]/.test(d[1]), q = low ? small(rest) : H.parseKind(rest); if (under) inv = FIGURES[under][0];
    if (q) c = { deg: d[1].replace(/[iv]+/, x => x.toUpperCase()), q, beats: 4 };
  } else if (num) {
    // (numbers, as bands in Nashville write them: a bare one is the key's own chord there)
    const deg = num[1] + H.DEGREES[+num[2] - 1], q = num[3] ? H.parseKind(num[3]) : num[1] ? 'MAJ' : H.diatonic(deg, s); if (q) c = { deg, q, beats: 4 };
  } else { const n = letter(name, s), q = n && H.parseKind(n[1]); if (n && q) c = { root: n[0], q, beats: 4 }; }
  if (!c) return null;
  c.inv = inv;
  if (low && new RegExp('^' + DEG + '$').test(low)) {
    // (V7/V: the chord that is V7 where V is home; its degrees are a major key's, or a minor one's under a small numeral)
    if (!c.deg) return null;
    const home = { key: H.rootPc({ deg: low.replace(/[iv]+/, x => x.toUpperCase()) }, s), scale: /[iv]/.test(low) ? 'HARMONIC MIN' : 'MAJOR' }, r = H.rootPc({ deg: c.deg }, home) - (s.key || 0), f = H.family(c.q);
    c.deg = degreeAt(r, s, f.dim || f.dominant);
  } else if (low) {
    const parsed = letter(low, s); if (!parsed || parsed[1]) return null;
    const bass = parsed[0], o = root.S88.octave?.(s), keyed = o?.put({ ...c, bass });
    const at = o && keyed ? keyed.tones.findIndex((/** @type {number} */ t) => (keyed.root + t - keyed.bass) % o.per === 0)
      : tonesOf(c).map(mod).indexOf(mod(H.rootPc({ root: bass }, s) - H.rootPc(c, s)));
    // (a note of the chord: the chord turned. Any other: a bass under it)
    if (at > 0) c.inv = at; else if (at) c.bass = bass;
  }
  return c;
}
/** two chords, one over the other, where that says it shorter: D\\C @param {Chord} c @param {string} q @param {KeyScale} s */
function stacked(c, q, s) {
  const t = tonesOf(c), over = t.slice(-3), kind = H.kindOf(over.map((/** @type {number} */ v) => v - over[0])), under = H.kindOf(t.slice(0, -3)); if (t.length < 5 || !['MAJ', 'MIN', 'DIM', 'AUG'].includes(kind) || over[0] < 12) return '';
  const w = H.rootNames(s)[mod(H.rootPc(c, s) + over[0])] + H.suffix(kind) + '\\' + c.root + H.suffix(under); return one(w, s)?.q === q ? w : '';
}
/** a chord as it is written @param {Chord} c @param {KeyScale} s */
function symbol(c, s) {
  const o = c.inv && root.S88.octave?.(s), keyed = o && o.fifth && o.put(c);
  const least = !!c.deg && !c.root && /^[b#]?[iv]/.test(c.deg), q = String(c.q || (least ? 'MIN' : 'MAJ')), as = H.suffix(q), f = H.family(q), six = (/** @type {string} */ t) => (t === '6' ? 'add6' : t), low = c.bass && H.rootShown(c.bass, s) || (c.inv && !c.voicing && tonesOf(c)[c.inv] != null ? keyed && o ? o.name(keyed.bass - keyed.lift, false) : H.rootNames(s)[mod(H.rootPc(c, s) + tonesOf(c)[c.inv])] : '');
  let word = c.root ? H.rootShown(c.root, s) + as : '';
  if (c.root && !low && /add.*add|^\{/.test(as)) word = stacked(c, q, s) || word;
  if (!word) {
    const deg = String(c.deg || 'I'), tail = as === 'm7b5' ? as : as.startsWith('dim') ? 'o' + as.slice(3) : six(as.replace(/^m(?!aj)/, '')), lower = (f.minor || f.dim) && small(tail) === q;
    word = (lower ? deg.toLowerCase() + tail : deg.toUpperCase().replace(/^B/, 'b') + six(as));
  }
  return word + (low ? '/' + low : '');
}

/** the bars of one part of a line, put after those before it; or what is wrong, and with which word
 * @param {string} text @param {KeyScale} s @param {number} bar @param {Chord[][]} out @returns {[string, string] | null} */
function part(text, s, bar, out) {
  // (its beats after a chord: C(3); so many times: x2, and (x2) after all of it)
  let line = text.replace(/([^\s(|])\s?\((\d+)\)(?=\s|\||$)/g, '$1@$2').replace(/\)\s*[x×](\d+)/g, ')*$1').replace(/([^\s(])\s?[x×](\d+)(?=\s|$)/g, '$1*$2').replace(/^([^]*?)\(?[x×](\d+)\)?[\s|]*$/, '($1)*$2').replace(/^[\s|]+|[\s|]+$/g, '');
  // (with no bar line, a dash with room around it, a comma or an arrow is one)
  // (and where one ends the line, or two stand together, each holds the chord before it: F#m — D —)
  const holds = /(\s[-–—]+\s*$)|(\s[-–—]\s+[-–—](\s|$))/.test(line) || line.includes('|'); if (holds) line = line.replace(/(^|\s)[-–—]+(?=\s|$)/g, '$1\u0001');
  const between = /(?:^|\s)[-–—>→]+(?=\s|$)|→|,|;/g, lined = /\||\s[-–—>→]+\s|→|,|;/.test(line) || /^\s*\|[^|]*\|\s*$/.test(text); // (| C G | is one bar)
  line = line.replace(between, line.includes('|') ? ' ' : ' | ').replace(/\|+/g, ' | ').replace(/(^|\s)\((?=\S)/g, '$1 ( ').replace(/(\S)\)(?=\*\d|\s|$)/g, '$1 )');
  for (let n = 0; ; ++n) {
    const g = /(^|\s)\(\s([^()]*)\s\)(?:\*(\d+))?(?=\s|$)/.exec(line); if (!g) break;
    const times = Math.max(1, Math.min(64, +(g[3] || 1))), and = lined ? ' | ' : ' '; if (n > 64 || line.length * times > 20000) return ['Too many repeats. Shorten the group or use fewer repeats.', g[2]];
    line = line.slice(0, g.index) + and + Array(times).fill(g[2]).join(and) + and + line.slice(g.index + g[0].length);
  }
  const open = /(?:^|\s)([()])(?:\s|\*|$)/.exec(line); if (open) return ['A bracket is missing. To repeat chords, type (C Am)*2.', open[1]];
  /** a bar's words; shared: they lie in one bar @type {{ words: string[], shared: boolean }[]} */ const cells = [], words = (/** @type {string} */ x) => x.replace(/[\[\]]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (lined) for (const x of line.split('|')) cells.push({ words: words(x), shared: true });
  else for (const x of line.match(/\[[^\]]*\]|[^\s\[\]]+/g) || []) { const last = cells[cells.length - 1]; if (x === '/' && last) { last.words.push(x); last.shared = true; } else if (x === '\u0001' && last) last.words.push(x); else cells.push({ words: words(x), shared: x[0] === '[' }); }
  for (const { words: cell, shared } of cells) {
    /** @type {{ c: Chord, w: number }[]} */ const l = [];
    for (const word of cell) {
      // (a stroke is one more beat of the chord before it)
      if (word === '/') { if (!l.length) return ['There’s no chord to extend. Type a chord before / to hold it for another beat.', word]; l[l.length - 1].w += 1; continue; }
      if (word === '\u0001') { if (l.length) l[l.length - 1].w += 1; continue; }
      const [, name, share, times] = /^(.*?)(?:@(\d+(?:\.\d+)?))?(?:\*(\d+))?$/.exec(word) || [], w = share ? +share : 1, many = times ? +times : 1;
      if (!(w > 0) || !(many > 0) || many > 64) return [`${word} has an invalid length or repeat count. Type Am@2 for length or Am*2 for repeats.`, word];
      if (name === '%') {
        if (!out.length) return ['There’s no bar to repeat. Type a bar of chords before %.', word];
        if (shared && cell.length > 1) return ['% repeats a whole bar. Type it on its own between bar lines.', word];
        for (let i = 0; i < many; ++i) out.push(out[out.length - 1].map(c => ({ ...c })));
        continue;
      }
      const c = one(name, s);
      if (!c) return [`${name || word} is not a chord symbol I can read. Type C, Am, F#m7, Gsus4 or C/E, or use a scale degree like vi.`, word];
      for (let i = 0; i < many; ++i) l.push({ c: { ...c }, w });
    }
    if (!l.length) continue;
    const all = shared ? l.reduce((v, x) => v + x.w, 0) : 1, put = l.map(x => ({ ...x.c, beats: H.beat(x.w / all * bar) }));
    if (put.some(c => c.beats < 0.25)) return ['A chord is too short to play. Use fewer chords in this bar or give it more time.', cell[0]];
    // (fifths of a bar do not come out in quarters or thirds of a beat: the last one takes what is left)
    if (shared) { const last = put[put.length - 1]; last.beats = Math.round((last.beats + bar - put.reduce((v, c) => v + c.beats, 0)) * 12) / 12; }
    if (shared) out.push(put); else out.push(...put.map(c => [c]));
  }
  return null;
}
const OWN = /(?<=[^\s(|])(?:(\()|\{)((?<=\()\s*(?:[b#+\u266d\u266f\u0394^-]|no|omit|add|maj|M|sus|alt|dim|aug|min|m7?(?=\))|o7?(?=\))|[\u00b0\u00ba\u00f8\u00d8]|\d+[,/])[^()]*|(?<=\{)[^{}]*)(?:(?<=\([^(]*)\)|\})/g;
const own = (/** @type {string} */ t) => t.replace(/[\u0002-\u0004]/g, x => ',()'[x.charCodeAt(0) - 2]);
/** The chords of a line, each with its beats, or what is wrong and where. bar: the beats of a bar. parts: those that are named in it
 * @param {string} text @param {KeyScale} s @param {{ bar?: number }} [o]
 * @returns {{ chords: Chord[], bars: number, parts?: { name: string, from: number, to: number }[], error?: string, word?: string, at?: number }} */
function read(text, s, { bar = 4 } = {}) {
  // (what stands in a chord's own brackets is the chord's: C7(b9,#11), C(no3), C{0,1,2})
  const src = String(text || ''), whole = src.replace(OWN, (_, a, x, b) => (a ? '\u0003' : '{') + x.replace(/\s*[,;]\s*|(?<=\d)\s+(?=\d)/g, '\u0002').replace(/\s+/g, '') + (a ? '\u0004' : '}')), chord = (/** @type {string} */ x) => !!one(x, s);
  let line = (/(^|[\s|(])(R[e\u00e9]|Mi|Fa|Sol|La|Si)(?![a-z]*[iu])/.test(whole) ? whole.replace(/(^|[\s|(])Do/g, '$1C') : whole).replace(/\n/g, ' // ').replace(/♯/g, '#').replace(/♭/g, 'b').replace(/\|:/g, ' ( ').replace(/:\|/g, ' )*2 ');
  // (names of parts, and where one ends: Verse: [A] //)
  line = line.replace(/(^|\s)(?:\[([A-Za-z][\w ]*)\]:?(?=\s|$)|([A-Za-z][\w ]{0,15}):(?=\s|$))/g, (all, gap, a, b) => { const l = String(a || '').trim().split(/\s+/); return a && l.length > 1 && l.every(chord) ? all : `${gap}\n${(a || b).trim()}\n`; }).replace(/(^|\s)\/\/(?=\s|$)/g, '$1\n\n');
  /** @type {Chord[][]} */ const out = [], /** @type {{ name: string, from: number }[]} */ names = [], bits = line.split('\n');
  // (each part by itself: one has bar lines, and the next may not)
  for (let i = 0; i < bits.length; ++i) {
    if (i % 2) { if (bits[i]) names.push({ name: bits[i], from: out.flat().length }); continue; }
    const wrong = part(bits[i], s, bar, out); if (wrong) return { chords: [], bars: 0, error: own(wrong[0]), word: own(wrong[1]), at: src.indexOf(own(wrong[1])) };
  }
  const chords = out.flat(); if (chords.length > 512) return { chords: [], bars: 0, error: 'Too many chords. Shorten the progression to 512 chords or fewer.', word: '', at: 0 };
  return { chords, bars: chords.reduce((v, c) => v + (c.beats || 0), 0) / bar, ...(names.length && { parts: names.map((x, i) => ({ ...x, to: names[i + 1]?.from ?? chords.length })) }) };
}

/** The line of these chords: with no bar lines where every chord has whole bars @param {Chord[]} chords @param {KeyScale} s @param {{ bar?: number }} [o] */
function write(chords, s, { bar = 4 } = {}) {
  const r = (/** @type {number} */ v) => Math.round(v * 1000) / 1000, long = (/** @type {Chord} */ c) => c.beats || 4, tail = (/** @type {number} */ n) => (r(n) === 1 ? '' : '@' + r(n));
  // (whole bars, or lengths that do not stay inside bars: each says its own)
  /** @type {Chord[][]} */ const cells = [[]]; let at = 0, whole = true, inside = true;
  for (const c of chords) { if (long(c) % bar) whole = false; if (at + long(c) > bar + 0.001) inside = false; cells[cells.length - 1].push(c); at += long(c); if (at > bar - 0.001) { cells.push([]); at = 0; } }
  if (whole || !inside || at) return chords.map(c => symbol(c, s) + tail(long(c) / bar)).join(' ');
  const bars = cells.filter(x => x.length).map(x => { const least = Math.min(...x.map(long)), even = x.every(c => (long(c) / least) % 1 === 0); return x.map(c => symbol(c, s) + (x.length > 1 ? tail(even ? long(c) / least : long(c)) : '')).join(' '); });
  return bars.length > 1 ? bars.join(' | ') : '[' + bars[0] + ']'; // (one bar by itself has no line beside it to say so)
}
/** New chords, with what a hand had made of the old ones where the same chord stands on: its voicing, its held bass
 * @param {Chord[]} next @param {Chord[]} was @param {KeyScale} s @returns {Chord[]} */
function keep(next, was, s) {
  let from = 0;
  return next.map(c => { const at = was.findIndex((x, i) => i >= from && symbol(x, s) === symbol(c, s)); if (at < 0) return c; from = at + 1; return { ...was[at], beats: c.beats }; });
}
Object.assign(H, { read, write, symbol, keep, one });
})(/** @type {any} */ (typeof window !== 'undefined' ? window : globalThis));
