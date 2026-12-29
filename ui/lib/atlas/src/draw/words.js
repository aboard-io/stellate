// @ts-check
// WORDS AS THEY ARE WRITTEN: whole characters, words in scripts whose letters join, and the order in which a line that goes both
// ways is seen. Strings in, strings out, the same for every target. No page in it. MIT

const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
const byWord = new Intl.Segmenter('en', { granularity: 'word' });
/** Letters that stand alone, from left to right: each code unit is one of them. Most text is only these, and is not looked at
 * any further: Latin, Greek and Cyrillic without loose accents, general punctuation, arrows and mathematics */
const PLAIN = /^[\u0020-\u007e\u00a0-\u00ac\u00ae-\u02ff\u0370-\u0482\u048a-\u052f\u1e00-\u1fff\u2010-\u2027\u2030-\u205e\u20a0-\u20bf\u2100-\u218f\u2190-\u22ff\u2500-\u25ff]*$/;
const plain = (/** @type {string} */ text) => PLAIN.test(text);

/** the whole characters of a text, as a person counts them @param {string} text @returns {string[]} */
const letters = text => plain(text) ? text.split('') : Array.from(segmenter.segment(text), s => s.segment);

/** Words cut to a width between whole characters, with an ellipsis; '' when fewer than `least` go in
 * @param {string} text @param {(text: string) => number} wide @param {number} most @param {number} [least] */
function cut(text, wide, most, least = 1) {
  if (wide(text) <= most) return text;
  const l = letters(text);
  let lo = 0, hi = l.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (wide(l.slice(0, mid).join('') + '…') <= most) lo = mid;
    else hi = mid - 1;
  }
  return lo >= least && lo ? l.slice(0, lo).join('').trimEnd() + '…' : '';
}

/** Words in lines, at most so many, and the last says with an ellipsis that there was more. A word longer than a line is broken,
 * and so is one of Chinese or Japanese, between any two letters
 * @param {string} text @param {(text: string) => number} wide @param {number} most @param {number} rows @returns {string[]} */
function lines(text, wide, most, rows) {
  /** @type {string[]} */ const out = [];
  let rest = text.replace(/[^\S\n]+/g, ' ').trim();
  while (rest && out.length < rows) {
    const line = /^[^\n]*/.exec(rest)?.[0] || '';
    if (wide(line) <= most) {
      const after = rest.slice(line.length + 1);
      if (after && out.length === rows - 1) { out.push(cut(line + ' ' + after, wide, most) || line); break; }
      out.push(line.trim());
      rest = after.trimStart();
      continue;
    }
    if (out.length === rows - 1) { out.push(cut(line, wide, most)); break; }
    // (as much as goes in, back to the last place where it may be broken)
    const l = letters(line);
    let n = 0, joint = 0, at = '';
    while (n < l.length && wide((at + l[n]).trimEnd()) <= most) {
      const c = /** @type {string} */ (l[n++]), next = l[n];
      at += c;
      if (c === ' ' || c === '-' || HAN.test(c) || next !== undefined && HAN.test(next)) joint = at.length;
    }
    if (!n) break;
    const end = joint || at.length;
    out.push(rest.slice(0, end).trimEnd());
    rest = rest.slice(end).trimStart();
  }
  return out.filter(Boolean);
}
const HAN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

/** Letters whose form depends on the ones beside them: a word of them is one picture */
const JOINED = new RegExp('^[' + ['Arabic', 'Syriac', 'Nko', 'Mandaic', 'Mongolian', 'Devanagari', 'Bengali', 'Gurmukhi',
  'Gujarati', 'Oriya', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Sinhala', 'Tibetan', 'Myanmar', 'Khmer', 'Adlam']
  .map(s => `\\p{Script=${s}}`).join('') + ']', 'u');
/** scripts of these that put no space between words */ const UNSPACED = /[\p{Script=Tibetan}\p{Script=Myanmar}\p{Script=Khmer}]/u;

// ---- both ways: the rules of Unicode for one line (UAX 9), without the marks that nest one text in another
const ARABIC = /^[\u0600-\u0605\u0608\u060b\u060d\u061b-\u064a\u066d-\u066f\u0671-\u06d5\u06e5\u06e6\u06ee\u06ef\u06fa-\u07bf\u0860-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/;
const RIGHT = /^[\u0590-\u05ff\u07c0-\u085f\u200f\ufb1d-\ufb4f\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u;
/** @typedef {'L' | 'R' | 'AL' | 'EN' | 'AN' | 'ES' | 'ET' | 'CS' | 'ON'} Way */
/** @param {string} c @returns {Way} */
function wayOf(c) {
  if (/^[0-9\u06f0-\u06f9]/.test(c)) return 'EN';
  if (/^[\u0660-\u0669\u066b\u066c]/.test(c)) return 'AN';
  if (ARABIC.test(c)) return 'AL';
  if (RIGHT.test(c)) return 'R';
  if (/^[+-]/.test(c)) return 'ES';
  if (/^[#$%\u00a2-\u00a5\u00b0\u00b1\u066a\u2030-\u2034\u20a0-\u20bf]/.test(c)) return 'ET';
  if (/^[,./:\u00a0\u060c]/.test(c)) return 'CS';
  return /^[\p{L}\p{Nl}\u200e]/u.test(c) ? 'L' : 'ON';
}
/** whether a text is one that begins at the right: its first letter says it @param {string} text */
function fromRight(text) {
  if (plain(text)) return false;
  for (const c of letters(text)) {
    const w = wayOf(c);
    if (w === 'L') return false;
    if (w === 'R' || w === 'AL') return true;
  }
  return false;
}
const PAIRS = new Map([...'()[]{}<>«»‹›≤≥「」『』（）［］'].map((c, i, l) => [c, l[i ^ 1]]));
const OPENS = new Map([...'()[]{}（）［］「」'].flatMap((c, i, l) => i % 2 ? [] : [[c, l[i + 1]]]));

/** how deep each letter is: even ones are seen from left to right @param {string[]} l @param {number} base @returns {number[]} */
function levels(l, base) {
  const was = l.map(wayOf), w = was.slice(), n = l.length;
  /** @type {Way} */ const own = base ? 'R' : 'L';
  let strong = /** @type {Way} */ (own);
  for (let i = 0; i < n; ++i) {
    const q = w[i];
    if (q === 'L' || q === 'R' || q === 'AL') strong = q;
    else if (q === 'EN' && strong === 'AL') w[i] = 'AN';
  }
  for (let i = 0; i < n; ++i) if (w[i] === 'AL') w[i] = 'R';
  for (let i = 1; i < n - 1; ++i) {
    const q = w[i - 1];
    if (q === w[i + 1] && (w[i] === 'CS' && (q === 'EN' || q === 'AN') || w[i] === 'ES' && q === 'EN')) w[i] = q;
  }
  for (let i = 0; i < n; ++i) if (w[i] === 'ET') {
    let to = i;
    while (to < n && w[to] === 'ET') ++to;
    const on = w[i - 1] === 'EN' || w[to] === 'EN';
    for (; i < to; ++i) w[i] = on ? 'EN' : 'ON';
    --i;
  }
  strong = own;
  for (let i = 0; i < n; ++i) {
    const q = w[i];
    if (q === 'ES' || q === 'CS') w[i] = 'ON';
    else if (q === 'L' || q === 'R') strong = q;
    else if (q === 'EN' && strong === 'L') w[i] = 'L';
  }
  const side = (/** @type {number} */ i) => i < 0 || i >= n ? own : w[i] === 'L' ? 'L' : w[i] === 'ON' ? null : 'R';
  brackets(l, w, own, side);
  for (let i = 0; i < n; ++i) if (w[i] === 'ON') {
    let to = i;
    while (to < n && w[to] === 'ON') ++to;
    const a = side(i - 1), way = a && a === side(to) ? a : own;
    for (; i < to; ++i) w[i] = way;
    --i;
  }
  /** @type {number[]} */ const out = w.map(q => q === 'L' ? (base ? 2 : 0) : q === 'R' ? 1 : 2);
  for (let i = n - 1; i >= 0 && /^\s/.test(/** @type {string} */ (l[i])); --i) out[i] = base;
  return out;
}
/** two brackets go the way of what is between them
 * @param {string[]} l @param {Way[]} w @param {Way} own @param {(i: number) => Way | null} side */
function brackets(l, w, own, side) {
  /** @type {[string, number][]} */ const open = [];
  /** @type {[number, number][]} */ const pairs = [];
  l.forEach((c, i) => {
    if (w[i] !== 'ON') return;
    const close = OPENS.get(c);
    if (close) { open.push([close, i]); return; }
    const k = open.findLastIndex(q => q[0] === c), was = open[k];
    if (was) { pairs.push([was[1], i]); open.length = k; }
  });
  for (const [a, b] of pairs.sort((p, q) => p[0] - q[0])) {
    /** @type {Set<Way | null>} */ const inside = new Set();
    for (let i = a + 1; i < b; ++i) inside.add(side(i));
    let way = inside.has(own) ? own : null;
    if (!way && inside.has(own === 'L' ? 'R' : 'L')) {
      let i = a - 1;
      while (i >= 0 && !side(i)) --i;
      way = side(i);
    }
    if (way) w[a] = w[b] = way;
  }
}

/** What is drawn one after another from left to right. joined: a word that is one picture @typedef {{ text: string,
 * joined: boolean }} Piece */
/** @param {string} text @returns {Piece[]} */
function pieces(text) {
  const l = letters(text), base = fromRight(text) ? 1 : 0;
  const both = l.some(c => { const w = wayOf(c); return w === 'R' || w === 'AL' || w === 'AN'; });
  const deep = both ? levels(l, base) : l.map(() => 0);
  /** @type {(Piece & { deep: number })[]} */ const out = [];
  l.forEach((c, i) => {
    const joined = JOINED.test(c), was = out[out.length - 1], at = /** @type {number} */ (deep[i]);
    if (joined && was?.joined && was.deep === at) was.text += c;
    else out.push({ text: at % 2 && PAIRS.get(c) || c, joined, deep: at });
  });
  const parts = out.flatMap(p => p.joined && UNSPACED.test(p.text)
    ? Array.from(byWord.segment(p.text), s => ({ ...p, text: s.segment })) : [p]);
  const depth = (/** @type {number} */ i) => parts[i]?.deep ?? 0;
  for (let d = Math.max(0, ...parts.map(p => p.deep)); d > 0; --d) {
    for (let i = 0; i < parts.length; ++i) if (depth(i) >= d) {
      let to = i;
      while (depth(to) >= d) ++to;
      parts.splice(i, to - i, ...parts.slice(i, to).reverse());
      i = to;
    }
  }
  return parts;
}

// ---- in cells, as a terminal counts
const WIDE = /^[\u1100-\u115f\u2e80-\u303e\u3041-\ua4cf\ua960-\ua97c\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6\u{1f200}-\u{1f2ff}\u{20000}-\u{3fffd}]|^\p{Emoji_Presentation}|\ufe0f/u;
/** how many cells one whole character takes: 2 for a wide one, 0 for one that is not seen @param {string} letter */
const cells = letter => letter.length === 1 && letter >= ' ' && letter < '\u0300' ? 1
  : WIDE.test(letter) ? 2 : /^[\p{Mn}\p{Me}\p{Cc}\p{Cf}]+$/u.test(letter) ? 0 : 1;

export { plain, letters, cut, lines, pieces, fromRight, cells };
