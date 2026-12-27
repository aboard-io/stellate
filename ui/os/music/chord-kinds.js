// EVERY KIND OF CHORD. There is no list of them: a chord's kind is the notes over its root. A song keeps it as a short name
// (MAJ, M7, 9 ...: M.CHORD_TONES) or, for every other, as those notes in semitones: "0 4 7 10 13". This file reads what
// people write after a chord's letter, 7b9, m(maj7), 6/9, sus2sus4, maj9#11(no5), as such notes, and writes them so again.
//   parse('7b9')        [0, 4, 7, 10, 13], or null: nobody writes that
//   suffix('0 4 7 10 13')   '7b9'. What no symbol says exactly is written out: {0,1,2}
//   family(q)           what a chord is, from its notes: its third, its fifth, its seventh, and the words for them
//   GROUPS              the common ones, for a menu
// A half between two keys is a decimal: n for a neutral third (3.5). {4:5:6:7} gives notes as a ratio.
// Adds to window.S88Chords (theory.js): kindOf, parseKind, suffix, family, KIND_GROUPS.
(function (root) {
'use strict';
const M = root.S88, sorted = (/** @type {number[]} */ l) => [...new Set(l.map(v => Math.round(v * 100) / 100))].sort((a, b) => a - b);
const cents = (/** @type {number} */ r) => 12 * Math.log2(r);

/** the signs people use, as one alphabet @param {string} s */
const plain = s => s.replace(/♯|＃/g, '#').replace(/♭/g, 'b').replace(/𝄫/gu, 'bb').replace(/𝄪/gu, '##').replace(/[Δ△∆]/g, '^').replace(/[°º]/g, 'dim').replace(/[øØ]/g, 'h').replace(/[−–]/g, '-')
  .replace(/[⁰¹²³⁴-⁹]/g, c => String('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))).replace(/[₀-₉]/g, c => String(c.charCodeAt(0) - 0x2080));
/** where a number lies over the root, with nothing in front of it */
const AT = /** @type {Record<number, number>} */ ({ 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 10, 8: 12, 9: 14, 10: 16, 11: 17, 12: 19, 13: 21, 15: 24 });
const STACKS = /** @type {Record<string, number[]>} */ ({ quartal: [0, 5, 10, 15], quintal: [0, 7, 14, 21], cluster: [0, 1, 2], whole: [0, 2, 4, 6, 8, 10] });
const BASE = /** @type {[RegExp, (o: any) => void][]} */ ([
  [/^(minor|min|mi|m)(?!aj|a\d|a$)|^-(?![59]$|1)|^-(?=[79]|11|13)/, o => { o.third = 3; }],
  [/^(dim|o)/, o => { o.third = 3; o.fifth = [6]; o.dim = 9; }],
  [/^(half-?dim|hdim|h)/, o => { o.third = 3; o.fifth = [6]; o.seventh = 10; }],
  [/^(aug|\+)/, o => { o.fifth = [8]; }],
  [/^(neutral|n)/, o => { o.third = 3.5; o.seven = 10.5; }],
  [/^(major|maj|Maj|MAJ|ma|Ma|M)(?![a-z])/, o => { o.major = true; }],
  [/^(dom)(?=\d)/, () => {}]
]);

/** a seventh with a sign on it: C7's is flat as it stands, so b7 is that one, #7 the major one and bb7 the diminished one @param {string} sign @param {boolean} major */
const sevenAt = (sign, major) => (!sign ? major ? 11 : 10 : /^(bb|dim)$/.test(sign) ? 9 : /^(b|-)$/.test(sign) ? 10 : 11);

/** the notes of a chord's kind as somebody writes it after the letter, or null @param {string} text @returns {number[] | null} */
function parse(text) {
  let s = plain(String(text ?? '')).replace(/\s+/g, '');
  const set = /^\{(.*)\}$/.exec(s);
  if (set) {
    const l = set[1].split(/[,;:_]/).map(Number); if (l.length < 2 || l.length > 12 || l.some(v => !(v >= 0 && v < 1e5))) return null;
    const over = set[1].includes(':') ? l.map(v => cents(v / l[0])) : l; return over[0] === 0 && over.every(v => v >= 0 && v <= 48) ? sorted(over) : null;
  }
  if (Object.hasOwn(STACKS, s.toLowerCase())) return STACKS[s.toLowerCase()].slice();
  if (/^(harmonic7(th)?|harm7|7harm(onic)?)$/.test(s)) return sorted([0, 12 * Math.log2(5 / 4), 12 * Math.log2(3 / 2), 12 * Math.log2(7 / 4)]);
  // (brackets around what the chord is, right after its letter, say no more than it does: C(dim7) is Cdim7. C(-9) and C(+9) are the ninth's)
  s = s.replace(/^[([](minor|min|mi|m|-|dim|o|half-?dim|hdim|h|aug|\+|neutral|n)(7?)[)\]](?!\d)/, '$1$2').replace(/[(),[\]]/g, '|').replace(/6\/9/g, '69').replace(/\|+/g, '|');
  const o = { third: /** @type {number | null} */ (4), fifth: [7], seventh: /** @type {number | null} */ (null), nine: /** @type {number[]} */ ([]), more: /** @type {number[]} */ ([]), without: new Set(), major: false, dim: 0, seven: 10, sus: false };
  const base = BASE.find(([r]) => r.test(s)); if (base) { base[1](o); s = s.replace(base[0], ''); }
  const seventh = () => { o.seventh = o.major ? 11 : o.dim || o.seven; };
  /** a number that stacks thirds: 7, 9, 11, 13 @param {number} n */
  const stack = n => { if (o.seventh !== 11) { if (o.seventh !== 10 || o.dim) seventh(); } if (n > 7) o.nine = [14]; if (n === 11) o.more.push(17); if (n === 13) o.more.push(21); };
  if (s[0] === '^') { o.major = true; s = s.slice(1); if (!/^(7|9|11|13)/.test(s)) stack(7); }
  const long = /^\|?(maj|Maj|M|ma|\^)(7|9|11|13)?(?=\D|$)/.exec(s);
  if (long && base && !o.major) { o.major = true; stack(+(long[2] || 7)); s = s.slice(long[0].length); }
  const n = /^(69|13|11|9|7|6|5|4|2)(?!\d)/.exec(s);
  if (n) {
    s = s.slice(n[0].length); const v = +n[1];
    if (v === 5) { if (base && !o.dim) return null; if (!base) o.third = null; } else if (v === 2) o.nine = [14]; else if (v === 4) { o.third = null; o.more.push(5); }
    else if (v === 6 || v === 69) { o.more.push(9); if (v === 69) o.nine = [14]; } else stack(v);
  }
  let fifths = 0, nines = 0, elevens = 0, thirteens = 0;
  while (s) {
    let m;
    if (s[0] === '|' || s[0] === '/') { s = s.slice(1); continue; }
    if ((m = /^sus(24|42|2|4)?(?!\d)|^sus(?=7|9|11|13)/.exec(s))) { o.third = null; o.sus = true; const w = m[1] || '4'; if (w.includes('4')) o.more.push(5); if (w.includes('2')) o.more.push(2); s = s.slice(m[0].length); m = /^(7|9|11|13)/.exec(s); if (m) { stack(+m[1]); s = s.slice(m[0].length); } continue; }
    if ((m = /^alt/.exec(s))) { o.fifth = [8]; if (o.seventh == null) o.seventh = 10; o.nine = [15]; s = s.slice(3); continue; }
    if ((m = /^(?:maj|Maj|M|\^)(7|9|11|13)?/.exec(s))) { o.major = true; o.seventh = null; stack(+(m[1] || 7)); s = s.slice(m[0].length); continue; }
    if ((m = /^(?:no|omit|drop)\.?(3|5|7|9|11)(?:rd|th)?/.exec(s))) { o.without.add(+m[1]); s = s.slice(m[0].length); continue; }
    if ((m = /^add\.?([b#]*)(13|11|10|15|12|2|3|4|6|7|8|9)/.exec(s))) { o.more.push(m[2] === '7' ? sevenAt(m[1], o.major) : AT[+m[2]] + lift(m[1])); s = s.slice(m[0].length); continue; }
    if ((m = /^(bb|##|b|#|-|\+|aug|dim)(5|6|7|9|11|13)(?!\d)/.exec(s))) {
      const up = lift(m[1]), at = +m[2], v = AT[at] + up; s = s.slice(m[0].length);
      if (at === 5) { if (fifths++) o.fifth.push(v); else o.fifth = [v]; }
      else if (at === 7) o.seventh = sevenAt(m[1], false); else if (at === 9) { if (nines++) o.nine.push(v); else o.nine = [v]; }
      else if (at === 11) { if (!elevens++) o.more = o.more.filter(x => x !== 17); o.more.push(v); }
      else if (at === 13) { if (!thirteens++) o.more = o.more.filter(x => x !== 21); o.more.push(v); } else o.more.push(v);
      continue;
    }
    if ((m = /^(aug|\+)/.exec(s))) { o.fifth = [8]; s = s.slice(m[0].length); continue; }
    if ((m = /^(2|4|8|9|11|13|15)(?!\d)/.exec(s)) && text.includes(m[0])) { o.more.push(AT[+m[1]]); s = s.slice(m[0].length); continue; } // (6 9, add2,4)
    return null;
  }
  const out = [0], put = (/** @type {number} */ d, /** @type {(number | null)[]} */ l) => { if (!o.without.has(d)) for (const v of l) if (v != null) out.push(v); };
  put(3, [o.third]); put(5, o.fifth); put(7, [o.seventh]); put(9, o.nine); put(11, o.more.filter(v => v === 17 || v === 18)); out.push(...o.more.filter(v => v !== 17 && v !== 18));
  const l = sorted(out); return l.length > 1 && l.length <= 12 ? l : null;
}
const lift = (/** @type {string} */ s) => (s === '-' || s === 'dim' ? -1 : s === '+' || s === 'aug' ? 1 : [...s].reduce((v, c) => v + (c === '#' ? 1 : c === 'b' ? -1 : 0), 0));

/** the kind as the song keeps it: a short name where there is one @param {number[]} tones @returns {string} */
const NAMES = new Map(Object.entries(M.CHORD_TONES).map(([q, t]) => [t.join(' '), q]));
const kindOf = tones => { const t = sorted(tones).join(' '); return NAMES.get(t) || t; };
/** the same from what is typed, or null @param {string} text */
const parseKind = text => { const t = parse(text); return t && kindOf(t); };

/** @type {Map<string, string>} */ const said = new Map();
/** a kind as people write it after the letter @param {string | number | undefined} q @returns {string} */
function suffix(q) {
  const k = String(q ?? 'MAJ'); let s = said.get(k); if (s != null) return s;
  const own = M.CHORD_QUALITY_NAMES[k], t = M.chordTones(k) || [0, 4, 7];
  s = own ?? spell(t); if (said.size > 2000) said.clear(); said.set(k, s); return s;
}
/** @param {number[]} t @returns {string} */
function spell(t) {
  const has = (/** @type {number} */ v) => t.includes(v), same = (/** @type {string} */ s) => { const p = parse(s); return !!p && p.join() === t.join(); };
  for (const [s, l] of Object.entries(STACKS)) if (l.join() === t.join()) return s;
  const third = has(4) ? 4 : has(3) ? 3 : has(3.5) ? 3.5 : null, left = new Set(t.filter(v => v && v !== third)), take = (/** @type {number} */ v) => left.delete(v);
  let head = third === 3 ? 'm' : third === 3.5 ? 'n' : '', tail = '';
  const fifth = take(7) ? 7 : 0, dim = third === 3 && !fifth && has(6), seven = third === 3.5 ? 10.5 : 10;
  const top = take(11) ? 'maj' : take(seven) ? '7' : dim && take(9) ? 'o' : '';
  if (dim && top !== '7') { take(6); head = 'dim'; }
  const sus = third == null ? (take(5) ? '4' : '') : '', two = third == null && (sus || fifth) && take(2) ? '2' : '';
  if (top) {
    const n = has(14) || has(13) || has(15) ? (take(21) ? 13 : has(17) && has(14) && take(17) ? 11 : has(14) ? 9 : 7) : 7; if (has(14) && n > 7) take(14); else if (n === 9) take(14);
    head += top === 'maj' ? (head ? '(maj' + n + ')' : 'maj' + n) : String(n);
  } else if (third != null || sus || two) { if (take(9)) head += has(14) && take(14) ? '6/9' : '6'; }
  if (sus || two) tail += two && sus ? 'sus2sus4' : two ? 'sus2' : 'sus4';
  if (!fifth && !dim || dim && top === '7' && take(6)) { if (dim) tail += 'b5'; else if (has(6) && has(8)) { take(6); take(8); tail += 'b5#5'; } else if (take(6)) tail += 'b5'; else if (take(8)) tail += top || third !== 4 || left.size ? '#5' : 'aug'; else tail += third == null && !sus && !two ? '' : '(no5)'; }
  for (const [v, s] of /** @type {[number, string][]} */ ([[13, 'b9'], [15, '#9'], [18, '#11'], [20, 'b13']])) if (left.has(v)) { take(v); tail += top ? s : 'add' + s; }
  for (const v of [...left].sort((a, b) => a - b)) { const n = Object.keys(AT).find(k => AT[+k] === v && +k !== 7 && +k !== 3), f = ['b6', 8]; if (n) { tail += 'add' + n; take(v); } else if (v === f[1]) { tail += 'b6'; take(v); } }
  if (left.size) return written(t);
  if (third == null && !sus && !two) { if (!top && fifth && !tail) head = '5'; else tail += '(no3)'; }
  // (an alteration right after the letter would be read as the letter's own: C(b5), not Cb5)
  const all = head + tail, tries = [all, head + tail.replace(/add([b#]?\d+)/g, '(add$1)'), head.replace('(maj', 'maj').replace(')', '') + tail];
  for (const x of tries) { const y = /^[b#]/.test(x) ? x.replace(/^((?:[b#]\d+)+)/, '($1)') : x; if (same(y)) return y; }
  return written(t);
}
const written = (/** @type {number[]} */ t) => '{' + t.join(',') + '}';

/** @typedef {{ tones: number[], third: number, fifth: number, seventh: number, minor: boolean, dim: boolean, aug: boolean, sus: boolean, open: boolean, dominant: boolean, major7: boolean, rich: boolean, name: 'major' | 'minor' | 'dim' | 'open' }} Family */
/** @type {Map<string, Family>} */ const read = new Map();
/** What a chord is, from its notes and not from its name. third, fifth, seventh: 0 where it has none. dim: a small third and a small
 * fifth. open: no third to say major or minor. dominant: the seventh that wants to go home. rich: a seventh, or more than one
 * @param {string | number | undefined} q @returns {Family} */
function family(q) {
  const k = String(q ?? 'MAJ'); let f = read.get(k); if (f) return f;
  const tones = M.chordTones(k) || [0, 4, 7], has = (/** @type {number[]} */ ...l) => l.find(v => tones.includes(v)) || 0;
  const third = has(4, 3) || tones.find(v => v > 3 && v < 4) || 0, fifth = has(7, 6, 8) || tones.find(v => v > 6.5 && v < 7.5) || 0, seventh = has(11, 10) || tones.find(v => v > 9.5 && v < 11) || (third === 3 && fifth === 6 ? has(9) : 0);
  const dim = third === 3 && fifth === 6, minor = third === 3 && !dim, open = !third;
  f = { tones, third, fifth, seventh, minor, dim, open, aug: third === 4 && fifth === 8, sus: open && !!has(5, 2), dominant: (third === 4 || open && !!has(5)) && seventh > 9.5 && seventh < 11, major7: seventh === 11, rich: !!seventh, name: open ? 'open' : dim ? 'dim' : minor ? 'minor' : 'major' };
  read.set(k, f); return f;
}

/** the common ones, by what they are: a menu's groups. Every other is typed */
const KIND_GROUPS = /** @type {{ id: string, kinds: string[] }[]} */ ([
  ['triads', ['', 'm', 'dim', 'aug', '(b5)', 'n']], ['sus', ['sus4', 'sus2', 'sus2sus4', '7sus4', '7sus2', '9sus4', '13sus4', '7sus4b9']],
  ['sixths', ['6', 'm6', '6/9', 'm6/9', 'add2', 'add4', 'add9', 'madd9', 'add11']],
  ['sevenths', ['7', 'maj7', 'm7', 'm(maj7)', 'm7b5', 'dim7', '7#5', 'maj7#5', 'n7']], ['stacked', ['9', 'maj9', 'm9', '11', 'maj11', 'm11', '13', 'maj13', 'm13']],
  ['altered', ['7b9', '7#9', '7b5', '7#11', '7b13', '7alt', '7b9#11', '7b9b13', '13b9', '13#11', 'maj7#11', 'maj9#11']], ['stacks', ['5', 'quartal', 'quintal']], ['clusters', ['cluster', '{0,1,2,3}', '{0,2,4}', 'whole']]
].map(([id, l]) => ({ id, kinds: /** @type {string[]} */ (l).map(s => /** @type {string} */ (parseKind(s))) })));

Object.assign(root.S88Chords, { kindOf, parseKind, suffix, family, KIND_GROUPS });
})(/** @type {any} */ (typeof window !== 'undefined' ? window : globalThis));
