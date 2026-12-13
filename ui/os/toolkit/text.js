// STELLATE 88 system software: the text editor every field shares (K.textField, K.textArea, LO-RES's keyboard). The
// model only: a value, a caret and an anchor (the selection is between them), the undo of the typing, words, lines,
// what a field takes, and the layout of the lines (wrapped at a width, measured a character at a time: the pixel
// fonts have no kerning, so a string's width is its characters' advances). The toolkit draws it and sends it the
// keys and the pointer (ui/os/toolkit/kit.js). Defines window.S88Text.
(function () {
'use strict';
const T = window.S88Text = /** @type {S88TextApi} */ ({});

// ======================================================================= what the machine can draw
// The codepoints the VDP-88's character ROM has in any of its three fonts (Departure Mono, Silkscreen, Pixelify Sans:
// a font without a glyph falls back to the others, src/machine/Fonts88.cpp). Read from the font files (tests/ui/fontmetrics.js
// reads their cmaps): ranges in hex. A character outside them would draw as '?', so a field never takes it.
const RANGES = '20-7e,a0-17f,181,186,189-18a,18e-194,197-199,19d,1af-1b0,1b2-1b4,1c0-1c3,1cd-1d4,1dd,1e6-1e7,1ea-1eb,1f8-1ff,218-21b,21e-21f,232-233,237,244,253-254,256-257,259,25b,260,263,268,272,27c,289,28b,294,2bb-2bc,2c6-2c7,2d8-2dd,300-304,306-308,30a-30c,312,323,326-328,32e,37a,384-386,388-38a,38c,38e-3a1,3a3-3ce,400-45f,462-463,474-475,48a-49b,49e-4b7,4ba-4d7,4dc-4f9,4fc-4fd,510-513,51c-51d,524-527,e3f,1e02-1e03,1e0a-1e0d,1e10-1e11,1e1e-1e21,1e24-1e25,1e2a-1e2b,1e32-1e33,1e36-1e37,1e3e-1e41,1e44-1e45,1e56-1e57,1e5a-1e5b,1e60-1e63,1e6a-1e6d,1e7c-1e7d,1e80-1e85,1e8e-1e8f,1e92-1e93,1e9b,1e9e,1ea0-1ea1,1eb8-1eb9,1ebc-1ebd,1eca-1ecd,1ee4-1ee5,1ef2-1ef3,1ef8-1ef9,2010,2013-2015,2018-201a,201c-201e,2020-2022,2026-2027,2030,2032-2033,2039-203a,203c,2044,204a,2052,2070,2074-2079,2080-2089,20a1,20a3-20a4,20a7,20a9-20aa,20ac,20ae,20b4,20b8-20ba,20bd,20bf,2113,2116,2122,2126,212e,2150-2151,2153-215e,2189,2190-2193,2195-2199,21b0-21b5,2202,2206,220f,2211-2212,2215,2219-221a,221e,222b,2248,2260,2264-2265,2318,2325,2500-25a1,25aa-25ab,25b2-25b3,25b7,25ba,25bc-25bd,25c1,25c4,25ca,25cc,2605-2606,2660,2663,2665-2666,2669-266c,2726-2727,276c-2771,27e8-27e9,2e17,a78b-a78c,fb00-fb04,fb06'.split(',').map(r => { const [a, b] = r.split('-'); return [parseInt(a, 16), parseInt(b || a, 16)]; });
T.drawable = ch => {
  const c = /** @type {number} */ (String(ch).codePointAt(0)); let lo = 0, hi = RANGES.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1, r = RANGES[m]; if (c < r[0]) hi = m - 1; else if (c > r[1]) lo = m + 1; else return true; }
  return false;
};
// text as a field takes it (o: {multi, upper, filter}): line breaks made one kind (none in one line: a space), tabs
// spaces, accents composed (e and a combining acute: é), capitals when the field is capitals, then only what it draws
T.clean = (s, o = {}) => {
  s = String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
  if (typeof s.normalize === 'function') s = s.normalize('NFC');
  if (!o.multi) s = s.replace(/\n+/g, ' ');
  if (o.upper !== false) s = s.toUpperCase();
  let out = '';
  for (const ch of s) if ((ch === '\n' && o.multi) || (ch !== '\n' && T.drawable(ch) && (!o.filter || o.filter.test(ch)))) out += ch;
  return out;
};

// ======================================================================= characters, words, lines
/** @type {(c: number) => boolean} */
const hiSur = c => c >= 0xD800 && c <= 0xDBFF, loSur = /** @type {(c: number) => boolean} */ (c => c >= 0xDC00 && c <= 0xDFFF);
T.next = (v, i) => i >= v.length ? v.length : i + (hiSur(v.charCodeAt(i)) && loSur(v.charCodeAt(i + 1)) ? 2 : 1);
T.prev = (v, i) => i <= 0 ? 0 : i - (loSur(v.charCodeAt(i - 1)) && hiSur(v.charCodeAt(i - 2)) ? 2 : 1);
let WORD; try { WORD = new RegExp('[\\p{L}\\p{N}\\p{M}_\'’]', 'u'); } catch (e) { WORD = /[A-Za-z0-9_'’À-ɏͰ-ϿЀ-ӿ]/; }
T.isWord = ch => !!ch && WORD.test(ch);
/** @param {string | undefined} ch */
const space = ch => ch === ' ' || ch === ' ';
// option-left and option-right: past what is not a word, then past the word (as a Mac's text does)
T.wordLeft = (v, i) => { while (i > 0 && !T.isWord(v[i - 1])) i--; while (i > 0 && T.isWord(v[i - 1])) i--; return i; };
T.wordRight = (v, i) => { while (i < v.length && !T.isWord(v[i])) i++; while (i < v.length && T.isWord(v[i])) i++; return i; };
// what a double-click takes: the word at i, or the run of spaces, or the one character that is neither
T.wordAt = (v, i) => {
  if (!v.length) return [0, 0];
  let k = Math.min(i, v.length - 1);
  if (i === v.length || (v[k] === '\n' && k > 0)) k = Math.max(0, i - 1); // (at the end of a line: the word before)
  const ch = v[k]; if (ch === '\n') return [i, i];
  const same = T.isWord(ch) ? T.isWord : space(ch) ? space : null;
  if (!same) return [k, T.next(v, k)];
  let a = k, b = k; while (a > 0 && same(v[a - 1])) a--; while (b < v.length && same(v[b])) b++;
  return [a, b];
};
// the paragraph at i (a triple-click in a text area): from the line break before to the one after (and it)
T.paraAt = (v, i) => { const a = v.lastIndexOf('\n', i - 1) + 1, e = v.indexOf('\n', i); return [a, e < 0 ? v.length : e + 1]; };

// ======================================================================= the editor: a value, a caret, an anchor, undo
// ed: {value, caret, anchor, o (the field's options), multi, undo, redo, kind (what the last change was: typing groups)}
T.make = (value, o = {}) => ({ value, caret: value.length, anchor: value.length, o, multi: !!o.multi, undo: [], redo: [], kind: '', goal: null });
T.max = ed => ed.o.max || (ed.multi ? 2000 : 24);
T.range = ed => ed.anchor < ed.caret ? [ed.anchor, ed.caret] : [ed.caret, ed.anchor];
T.hasSel = ed => ed.anchor !== ed.caret;
T.selected = ed => { const [a, b] = T.range(ed); return ed.value.slice(a, b); };
/** @param {TextEd} ed @returns {TextSnap} */
const snap = ed => ({ value: ed.value, caret: ed.caret, anchor: ed.anchor });
// before a change: a new undo step when the change is of another kind than the last (typing, deleting, a paste), or a
// word ended (a space typed after a letter): the typing undoes a word at a time
/** @param {TextEd} ed @param {string} kind @param {boolean} brk */
const mark = (ed, kind, brk) => {
  if (brk || kind !== ed.kind) { ed.undo.push(snap(ed)); if (ed.undo.length > 300) ed.undo.shift(); }
  ed.kind = kind; ed.redo.length = 0; ed.goal = null;
};
// the selection replaced by text (cleaned for the field, cut to its length); false when nothing changed
T.insert = (ed, text, kind = 'type') => {
  text = T.clean(text, ed.o);
  const [a, b] = T.range(ed), room = T.max(ed) - (ed.value.length - (b - a));
  if (text.length > room) { let cut = ''; for (const ch of text) { if (cut.length + ch.length > room) break; cut += ch; } text = cut; }
  if (!text) return false; // (nothing the field takes: the selection stays)
  const brk = kind !== 'type' || a !== b || (/\s/.test(text) && !/\s/.test(ed.value[a - 1] || ' '));
  mark(ed, kind, brk);
  ed.value = ed.value.slice(0, a) + text + ed.value.slice(b);
  ed.caret = ed.anchor = a + text.length;
  return true;
};
// Apply a whole source edit or none of it. Unlike typing or clipboard paste,
// truncating an indent or a completion would destroy part of the program.
T.replaceRange = (ed, from, to, text, select) => {
  if (ed.value.length - (to - from) + text.length > T.max(ed)) return false;
  if (ed.value.slice(from, to) === text) return true;
  const backwards = ed.anchor > ed.caret;
  mark(ed, 'replace', true);
  ed.value = ed.value.slice(0, from) + text + ed.value.slice(to);
  const end = from + text.length;
  ed.anchor = select && !backwards ? from : end;
  ed.caret = select && backwards ? from : end;
  return true;
};
T.erase = (ed, from, to, kind = 'del') => {
  if (from > to) [from, to] = [to, from];
  if (from === to) return false;
  mark(ed, kind, kind !== 'del');
  ed.value = ed.value.slice(0, from) + ed.value.slice(to);
  ed.caret = ed.anchor = from;
  return true;
};
// delete and forward delete: the selection, or a character, a word, or to the line's start (or end) from the caret.
// lines: the layout (the line a caret is on is the line drawn: a wrapped one ends where it wraps)
T.del = (ed, back, unit = 'char', lines) => {
  if (T.hasSel(ed)) { const [a, b] = T.range(ed); return T.erase(ed, a, b); }
  const v = ed.value, c = ed.caret;
  let to;
  if (unit === 'word') to = back ? T.wordLeft(v, c) : T.wordRight(v, c);
  else if (unit === 'line') { const L = lines ? lines[T.lineOf(lines, c)] : null; to = back ? (L ? L.s : 0) : (L ? L.end : v.length); if (to === c) to = back ? T.prev(v, c) : T.next(v, c); }
  else to = back ? T.prev(v, c) : T.next(v, c);
  return T.erase(ed, c, to, unit === 'char' ? 'del' : 'delw');
};
T.goTo = (ed, i, extend, keepGoal) => {
  ed.caret = Math.max(0, Math.min(ed.value.length, i));
  if (!extend) ed.anchor = ed.caret;
  ed.kind = 'move'; if (!keepGoal) ed.goal = null;
};
T.select = (ed, a, b) => { ed.anchor = Math.max(0, Math.min(ed.value.length, a)); ed.caret = Math.max(0, Math.min(ed.value.length, b)); ed.kind = 'move'; ed.goal = null; };
T.selectAll = ed => T.select(ed, 0, ed.value.length);
T.undo = ed => { if (!ed.undo.length) return false; ed.redo.push(snap(ed)); Object.assign(ed, ed.undo.pop()); ed.kind = ''; ed.goal = null; return true; };
T.redo = ed => { if (!ed.redo.length) return false; ed.undo.push(snap(ed)); Object.assign(ed, ed.redo.pop()); ed.kind = ''; ed.goal = null; return true; };

// ======================================================================= the layout: the lines as drawn
// lines: [{s, e, end}] (s: the line's first character; e: past its last, a space it wrapped at included; end: the last
// place a caret takes on it). One line in a field; a text area breaks at its line breaks and wraps at the width, at a
// space when it can (a word longer than the line is cut). cw(ch): a character's advance.
T.layout = (v, width, cw, multi, code = false) => {
  if (!multi) return [{ s: 0, e: v.length, end: v.length }];
  /** @type {TextLine[]} */
  const lines = [];
  let ps = 0;
  for (;;) {
    let pe = v.indexOf('\n', ps); const hard = pe >= 0; if (!hard) pe = v.length;
    // A continuation starts two spaces beyond its source indentation.
    // Keep the offset in pixels only, never in the editable string.
    let indent = 0;
    if (code) {
      indent = 2 * cw(' ');
      for (let j = ps; j < pe && space(v[j]); ++j) indent += cw(v[j]);
      indent = Math.min(indent, Math.floor(width / 3));
    }
    let ls = ps, x = 0, brk = -1, i = ps;
    while (i < pe) {
      const n = T.next(v, i), ch = v.slice(i, n), w = cw(ch);
      if (space(ch)) { x += w; i = n; brk = i; continue; } // (spaces hang past the edge: a line wraps after them)
      if (x + w > width && i > ls) {
        const cut = brk > ls ? brk : i;
        lines.push({ indent: ls === ps ? 0 : indent, s: ls, e: cut, end: brk > ls ? T.prev(v, cut) : cut });
        ls = i = cut; brk = -1; x = indent;
        continue;
      }
      x += w; i = n;
    }
    lines.push({ indent: ls === ps ? 0 : indent, s: ls, e: pe, end: pe });
    if (!hard) break;
    ps = pe + 1;
  }
  return lines;
};
// the line a caret at i is on
T.lineOf = (lines, i) => { let lo = 0, hi = lines.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (lines[m].s <= i) lo = m; else hi = m - 1; } return lo; };
// the x of a caret at i on its line, from the line's left
T.xOf = (v, L, i, cw) => { let x = L.indent || 0; for (let j = L.s; j < Math.min(i, L.e); j = T.next(v, j)) x += cw(v.slice(j, T.next(v, j))); return x; };
// the place on line L nearest x (a click: the nearer side of the character under it)
T.hitLine = (v, L, x, cw) => {
  let acc = L.indent || 0;
  for (let j = L.s; j < L.end; j = T.next(v, j)) { const w = cw(v.slice(j, T.next(v, j))); if (x < acc + w / 2) return j; acc += w; }
  return L.end;
};
// up and down a line (n lines: a page), keeping the column it started in; past the first line: the start, past the
// last: the end (as a Mac's text does)
T.vertical = (ed, n, lines, cw, extend) => {
  const v = ed.value, k = T.lineOf(lines, ed.caret);
  if (ed.goal == null) ed.goal = T.xOf(v, lines[k], ed.caret, cw);
  const to = k + n;
  if (to < 0) return T.goTo(ed, 0, extend, true);
  if (to >= lines.length) return T.goTo(ed, v.length, extend, true);
  T.goTo(ed, T.hitLine(v, lines[to], ed.goal, cw), extend, true);
};
})();
