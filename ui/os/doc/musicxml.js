// MUSICXML, read and written: the notation other programs exchange. No screen and no song: a file is a score (note-score.js) here,
// and a score a file. The files are data from elsewhere: they are read as text and never run, and nothing they name is fetched. Defines window.S88MusicXml.
//   await open(bytes, name)   a score from .musicxml, .xml or .mxl (a zip, opened with the browser's own DecompressionStream)
//   read(text, name)          a score from the text: parts and staves, chords, ties, tuplets, grace notes, dynamics and hairpins, metre, key and
//                             tempo, repeats and endings played out, transposing instruments, words by verse, unpitched drums, section names
//   write(score)              { text, left }: MusicXML 4.0, a part for each pitched sound at sounding pitch, drums unpitched
//
// WRITING ROUNDS a note to the page: the nearest of a quarter note's 24ths that a beat of thirty-seconds or a beat of triplets has. Loudness is
// kept to the note (its `dynamics`), with marks for a reader. A staff has four voices: a fifth note held at once is let go where the next begins.
(function (root) {
'use strict';
const X = /** @type {any} */ ({}), clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), MOST = 1 << 26, MAX_ENTRIES = 2048;
const LOUD = /** @type {Record<string, number>} */ ({ pppp: 28, ppp: 34, pp: 42, p: 54, mp: 66, mf: 78, f: 92, ff: 104, fff: 114, ffff: 120 }); // (for writing; reading has score-marks.js)

// ======================================================================= the file
const getZip = () => root.S88Zip || (typeof require === 'function' ? require('./zip.js') : null);
/** one file out of a zip via S88Zip @param {Uint8Array} b @param {number} [maxBytes] @returns {Promise<Uint8Array>} the score of a compressed .mxl */
async function openMxl(b, maxBytes = MOST) {
  const cap = clamp(maxBytes || MOST, 1024, MOST), Zip = getZip();
  if (!Zip) throw new Error('ZIP reader is not loaded');
  try {
    const archive = Zip.open(b, { maxBytes: cap, maxTotalBytes: cap,
      maxEntries: MAX_ENTRIES, skipZeroCrc: true });
    const keys = archive.names;
    const box = keys.find(f => /^META-INF\/container\.xml$/i.test(f));
    let name;
    if (box) {
      const xml = await archive.get(box, Math.min(cap, 65536));
      const container = kid(parse(text(xml)), 'container');
      const roots = kids(kid(container, 'rootfiles'), 'rootfile');
      // (a picture or a PDF may be named first)
      name = (roots.find(x => /musicxml/i.test(x.at['media-type'] || '')) ||
        roots.find(x => /\.(musicxml|xml)$/i.test(x.at['full-path'] || '')) || roots[0])?.at['full-path'];
    }
    name ??= keys.find(f => !/^META-INF|^__MACOSX/.test(f) && /\.(musicxml|xml)$/i.test(f));
    const raw = name && await archive.get(name);
    if (raw) return raw;
  } catch (e) {
    const msg = String(/** @type {Error} */ (e).message || e);
    if (/too big/i.test(msg) && !/damaged/.test(msg)) throw new Error('That .mxl file is too big');
    if (/too many entries/i.test(msg)) throw new Error('That .mxl file has too many entries');
    if (/Unsupported ZIP compression/i.test(msg)) throw new Error('That .mxl file is packed in a way that can’t be opened');
    throw new Error('That .mxl file is damaged');
  }
  throw new Error('That .mxl file has no score in it');
}
/** the text of a file, by its byte order mark or what it says of itself @param {Uint8Array} b */
function text(b) {
  if (b[0] === 0xFE && b[1] === 0xFF || b[0] === 0 && b[1] === 0x3C) return new TextDecoder('utf-16be').decode(b); if (b[0] === 0xFF && b[1] === 0xFE || b[0] === 0x3C && b[1] === 0) return new TextDecoder('utf-16le').decode(b);
  const m = /encoding\s*=\s*["']([\w.-]+)["']/.exec(String.fromCharCode(...b.subarray(0, 200))); try { return new TextDecoder(m ? m[1] : 'utf-8').decode(b); } catch (e) { return new TextDecoder().decode(b); }
}
X.is = (/** @type {Uint8Array} */ b) => (getZip()?.isZip(b) || (b[0] === 0x50 && b[1] === 0x4B)) || /<(score-partwise|score-timewise|!DOCTYPE score)/.test(text(b.subarray(0, 4000)));
X.open = async (/** @type {Uint8Array} */ b, /** @type {string} */ name = '', /** @type {{ maxBytes?: number, structured?: boolean }} */ opt = {}) => {
  const isZ = getZip()?.isZip(b) || (b[0] === 0x50 && b[1] === 0x4B);
  if (!isZ && b.length > clamp(opt.maxBytes || MOST, 1024, MOST)) {
    throw new Error('That MusicXML file is too big');
  }
  return X.read(text(isZ ? await openMxl(b, opt.maxBytes) : b), name, opt);
};
const MXL_CONTAINER = '<?xml version="1.0" encoding="UTF-8"?>\n<container>\n  <rootfiles>\n    <rootfile full-path="score.musicxml" media-type="application/vnd.recordare.musicxml+xml"/>\n  </rootfiles>\n</container>\n';
/** Write compressed MusicXML (.mxl) synchronously using stored ZIP entries.
 * @param {any} sc @param {any} [opt] @returns {Uint8Array} */
X.writeMxlSync = (sc, opt = {}) => {
  const Zip = getZip(); if (!Zip) throw new Error('ZIP writer is not loaded');
  const xmlText = opt.xml || X.write(sc, opt).text;
  return Zip.write([
    { name: 'mimetype', data: 'application/vnd.recordare.musicxml' },
    { name: 'META-INF/container.xml', data: MXL_CONTAINER },
    { name: 'score.musicxml', data: xmlText },
  ]);
};
/** Write compressed MusicXML (.mxl) asynchronously using deflate-raw compression.
 * @param {any} sc @param {any} [opt] @returns {Promise<Uint8Array>} */
X.writeMxl = async (sc, opt = {}) => {
  const Zip = getZip(); if (!Zip) throw new Error('ZIP writer is not loaded');
  const xmlText = opt.xml || X.write(sc, opt).text;
  return Zip.writeAsync([
    { name: 'mimetype', data: 'application/vnd.recordare.musicxml', store: true },
    { name: 'META-INF/container.xml', data: MXL_CONTAINER },
    { name: 'score.musicxml', data: xmlText },
  ]);
};

/** a small XML reader: {tag, at: {attributes}, kids, text}. No entities but the five, and no DTD @param {string} src */
function parse(src) {
  const top = { tag:'', at:{}, kids:/** @type {any[]} */ ([]), text:'' };
  const stack = [top], damaged = () => new Error('This MusicXML file is incomplete or malformed');
  if (src.length > MOST || /[\0\uD800-\uDFFF]/u.test(src)) throw damaged();
  const entities = /** @type {Record<string,string>} */ ({
    lt:'<', gt:'>', amp:'&', quot:'"', apos:"'"
  });
  const plain = (/** @type {string} */ s) =>
    s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (_, k) => {
      if (entities[k]) return entities[k];
      const n = k[1] === 'x' ? parseInt(k.slice(2), 16) : Number(k.slice(1));
      if (!(n > 0 && n <= 0x10ffff) || (n >= 0xd800 && n <= 0xdfff)) throw damaged();
      return String.fromCodePoint(n);
    });
  // Sticky tokens never search ahead after an unterminated declaration.
  const tokens = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<!DOCTYPE\s+[^<>\[]*(?:\[[\s\S]*?\]\s*)?>|<\?[^>]*>|<(\/?)([\w:.-]+)(?=[\s/>])((?:[^<>"']|"[^"<]*"|'[^'<]*')*?)(\/?)>|([^<]+)/gy;
  let offset = 0, count = 0;
  for (const m of src.matchAll(tokens)) {
    if (++count > 3000000 || m[4]?.length > 65536) throw complex();
    if (m.index !== offset) throw damaged();
    offset += m[0].length;
    const here = stack[stack.length - 1]; if (m[1] !== undefined) here.text += m[1]; else if (m[6] !== undefined) here.text += plain(m[6]);
    else if (m[3] && m[2]) {
      if (here.tag !== m[3] || m[4].trim() || m[5]) throw damaged();
      stack.pop();
    } else if (m[3]) {
      const attrs = /** @type {Record<string, string>} */ (Object.create(null));
      const attr = /\s+([\w:.-]+)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/gy;
      let pos = 0;
      for (const a of m[4].matchAll(attr)) {
        if (a[1] in attrs) throw damaged();
        attrs[a[1]] = plain(a[2] ?? a[3]);
        pos += a[0].length;
      }
      if (m[4].slice(pos).trim()) throw damaged();
      const x = { tag: m[3], at: attrs, kids: [], text: '' };
      if (here.tag === 'measure' && here.kids.length >= 2048) throw complex();
      here.kids.push(x);
      if (!m[5]) stack.push(x);
    }
  }
  if (offset !== src.length || stack.length !== 1 ||
      top.kids.length !== 1 || top.text.trim()) throw damaged();
  return top;
}
const kid = (/** @type {any} */ x, /** @type {string} */ tag) => x && x.kids.find((/** @type {any} */ k) => k.tag === tag), kids = (/** @type {any} */ x, /** @type {string} */ tag) => x ? x.kids.filter((/** @type {any} */ k) => k.tag === tag) : [], words = (/** @type {any} */ x, /** @type {string} */ tag) => { const k = kid(x, tag); return k ? k.text.replace(/\s+/g, ' ').trim() : ''; };

const MANY = 1 << 18; // (notes as played, of all parts together)
const complex = () => new Error('That score has too many parts, bars or events');
// All numeric text and attributes enter here, before arithmetic or indexing.
// Where the notes fall and how high they are must be right, or the file is refused.
// Anything else that is missing or makes no sense is 0: the caller's default.
const NEEDED = new Set(['divisions', 'duration', 'octave', 'alter', 'beats', 'beat-type']);
const ranges = /** @type {Record<string, number[]>} */ ({
  divisions:[1,1e7], duration:[0,1e7], offset:[-1e7,1e7],
  beats:[1,64], 'beat-type':[1,64], tempo:[1,1000], 'per-minute':[1,1000],
  tremolo:[0,8], 'root-alter':[-2,2], 'bass-alter':[-2,2],
  'midi-program':[1,128], 'midi-unpitched':[1,128], 'midi-channel':[1,16],
  fifths:[-7,7], octave:[-1,10], alter:[-12,12], staff:[1,32],
  times:[1,64], first:[0,1e7], second:[0,1e7], number:[0,1e7], voice:[1,1024],
  'actual-notes':[1,128], 'normal-notes':[1,128]
});
const decimals = new Set(['alter','chromatic','tempo','per-minute','volume','pan',
  'duration','offset','dynamics','divisions','first','second']);
/** @param {string} key @param {any} raw */
function numeric(key, raw) {
  if (raw == null || raw === '') return 0;
  const n = Number(raw), [min,max] = ranges[key] || [-1024,1024];
  if (!(n >= min && n <= max) || (!decimals.has(key) && !Number.isInteger(n)) ||
      (n && Math.abs(n) < 1e-6) || // (nobody writes, or hears, less)
      (key === 'beat-type' && (n & (n-1)))) {
    if (NEEDED.has(key)) throw new Error('Invalid ' + key + ' in the score');
    return 0;
  }
  return n;
}
/** @param {any} x @param {string} key */
const value = (x,key) => numeric(key, words(x,key));
/** beats a minute: 'ca. 120' and '108-112' are 120 and 108 @param {any} x */
const metronome = x => numeric('per-minute', /\d+(\.\d+)?/.exec(words(x, 'per-minute'))?.[0]);

/** the order the bars are played in: repeats, endings, da capo, dal segno, fine and coda @param {any[]} marks */
function playOrder(marks) {
  const order = /** @type {number[]} */ ([]); let i = 0, from = 0, pass = 1, back = false, was = -1;
  const most = (/** @type {number} */ k) => { let a = k, m = 0; while (a > 0 && marks[a - 1].ending) --a; for (; a < marks.length && marks[a].ending; ++a) for (const n of marks[a].ending) m = Math.max(m,n); return m; };
  while (i < marks.length) {
    if (order.length > 5000) throw new Error('The repeats in that file never end'); const m = marks[i];
    if (m.forward && i !== from) { from = i; pass = 1; }
    if (m.ending && !m.ending.includes(back ? most(i) : pass)) { was = i++; continue; }
    if (!m.ending && i && marks[i - 1].ending && was === i - 1 && pass > 1) { pass = 1; from = i; } // (past the last ending)
    order.push(i); was = i;
    if (m.backward && !back) { if (pass < (m.ending ? Math.max(2, most(i)) : m.backward)) { ++pass; i = from; continue; } if (!(marks[i + 1] && marks[i + 1].ending)) { pass = 1; from = i + 1; } }
    if (back && m.fine) break; if (back && m.tocoda) { const c = marks.findIndex((x, k) => x.coda && k > i); if (c > 0) { i = c; continue; } }
    if (!back && (m.dacapo || m.dalsegno)) { back = true; i = m.dacapo ? 0 : Math.max(0, marks.findIndex(x => x.segno)); continue; }
    ++i;
  }
  return order.length ? order : marks.map((_, k) => k);
}
const STEP = /** @type {Record<string, number>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
/** a drum by the line it is written on, where the file does not say which @type {Record<string, number>} */
const ON_LINE = { F4: 36, E4: 35, C5: 38, G5: 42, 'G5x': 42, A5: 49, F5: 51, E5: 48, D5: 47, A4: 43, D4: 44, B4: 45, G4: 41, B5: 57 };

// ---- a part's bars, read as they stand
const SIGNS = /** @type {Record<string, string>} */ ({ 'trill-mark': 'trill', turn: 'turn', 'delayed-turn': 'turn', 'inverted-turn': 'back turn', 'delayed-inverted-turn': 'back turn', mordent: 'mordent', 'inverted-mordent': 'prall', shake: 'trill' });
const one = (/** @type {any} */ y) => ({ staccato: 'dot', staccatissimo: 'wedge', 'detached-legato': 'dot', tenuto: 'ten', accent: 'accent', 'strong-accent': 'accent' }[/** @type {string} */ (y.tag)] || '');
/** the finger printed for a note, 1 a thumb: the first of them where two change on the key, 0 where none is @param {any} x */
const fingerOf = x => {
  for (const q of kids(x, 'notations')) for (const y of kids(q, 'technical')) for (const f of kids(y, 'fingering')) { const n = /[1-5]/.exec(f.text); if (n && f.at.alternate !== 'yes') return numeric('finger', n[0]); }
  return 0;
};
/** what hangs on a note: its slurs, dots and accents, its ornament, a fermata @param {any} x */
function signs(x) {
  const got = /** @type {any} */ ({ begin: [], end: [], tremolo: 0, slursRaw: [], articulations: [], ornamentsRaw: [] });
  for (const list of kids(x, 'notations')) for (const y of list.kids) {
    const no = y.at.number || '1';
    if (y.tag === 'slur') {
      got.slursRaw.push({ number: numeric('number', no) || 1, type: y.at.type, ...(y.at.placement ? { placement: y.at.placement } : {}) });
      if (y.at.type === 'start') got.begin.push(no); else if (y.at.type === 'stop') got.end.push(no);
    }
    else if (y.tag === 'articulations') for (const z of y.kids) { got.articulations.push(z.tag); if (one(z)) got[one(z)] = true; if (z.tag === 'detached-legato') got.ten = true; }
    else if (y.tag === 'ornaments') for (const z of y.kids) { got.ornamentsRaw.push(z.tag); if (SIGNS[z.tag]) got.orn = SIGNS[z.tag]; if (z.tag === 'tremolo' && (z.at.type || 'single') === 'single') got.tremolo = numeric('tremolo', z.text) || 0; else if (z.tag === 'tremolo') got.rock = { [z.at.type]: true, marks: numeric('tremolo', z.text) || 3 }; }
    else if (y.tag === 'fermata') { got.wait = true; got.articulations.push('fermata'); }
    else if (y.tag === 'arpeggiate') got.rolled = y.at.direction === 'down' ? -1 : 1;
    else if (y.tag === 'glissando' || y.tag === 'slide') got.plain = true;
    else if (y.tag === 'technical') for (const z of y.kids) { if (z.tag === 'up-bow') got.bow = 'up'; else if (z.tag === 'down-bow') got.bow = 'down'; else if (z.tag === 'harmonic') got.harmonic = true; }
  }
  return got;
}
/** Grace notes take their time before the beat, or from the note itself where there is none before it (half of it at most). Those
 *  written at the end of a bar are the end of that bar @param {any[]} graces @param {any} [note] the note of their voice they lean on */
function placeGraces(graces, note) {
  const steps = /** @type {any[][]} */ ([]);
  for (const g of graces) if (g.chord && steps.length) steps[steps.length - 1].push(g); else steps.push([g]);
  const n = steps.length, own = note && note.m === graces[0].m, beat = own ? note.at : graces[0].at, most = Math.min(0.125, 0.4 / n);
  const on = beat - most * n < 0 && !!own, unit = on ? Math.min(most, note.d / 2 / n) : Math.min(most, beat / n);
  steps.forEach((list, k) => { for (const g of list) { g.at = on ? beat + k * unit : beat - (n - k) * unit; g.d = unit; g.soft = true; } });
  if (on) { note.shift = unit * n; note.at += note.shift; note.d -= note.shift; }
}
/** A hidden note is there to hang a sign on, half way through the note that sounds: the sign is that note's. Of several it is the
 *  one of its own key, else of its voice or staff. A sign with no note to go to is left out @param {any[]} notes */
function unhide(notes) {
  const like = (/** @type {any} */ a, /** @type {any} */ b) => (a.n === b.n ? 4 : 0) + (a.voice === b.voice ? 2 : 0) + (a.staff === b.staff ? 1 : 0);
  for (const x of notes) {
    if (!x.hidden) continue;
    const under = notes.filter(q => !q.hidden && q.m === x.m && q.at <= x.at + 1e-6 && q.at + q.d > x.at + 1e-6 && like(q, x))
      .reduce((a, q) => !a || like(q, x) > like(a, x) ? q : a, null);
    if (under || x.orn) x.drop = true;
    if (under && x.orn) { under.orn = x.orn; under.turnAt = x.at; }
  }
  return notes.filter(x => !x.drop);
}
/** a tremolo between two notes or chords: the hand goes from one to the other, by the time its strokes say @param {any[]} notes */
function rock(notes) {
  const out = notes.filter(x => !x.rock), pairs = notes.filter(x => x.rock);
  while (pairs.length) {
    const a = pairs[0], same = pairs.filter(x => x.m === a.m && x.voice === a.voice), one = same.filter(x => Math.abs(x.at - a.at) < 1e-6), next = same.find(x => x.rock.stop && x.at > a.at + 1e-6);
    const two = next && a.rock.start ? same.filter(x => Math.abs(x.at - next.at) < 1e-6) : [];
    for (const x of one.concat(two)) pairs.splice(pairs.indexOf(x), 1);
    if (!two.length) { for (const x of one) out.push(x); continue; }
    const long = two[0].at + two[0].d - a.at, n = Math.max(2, 2 * Math.round(long * 2 ** a.rock.marks / 2));
    if (out.length + n * (one.length + two.length) / 2 > MANY) throw complex();
    for (let i = 0; i < n; ++i) for (const x of i % 2 ? two : one) out.push({ ...x, at: a.at + i * long / n, d: long / n, start: false, stop: false, under: i ? true : x.under });
  }
  return out.sort((a, b) => a.m - b.m || a.at - b.at || a.i - b.i);
}
/** the ornaments, rolled chords and tremolos of a part written out, and each note's length and how it is begun
 *  @param {any[]} notes @param {{quarter: number, above: boolean, fifths: (m: number) => number}} o */
function perform(notes, o) {
  const Signs = root.S88ScoreMarks, out = /** @type {any[]} */ ([]), chords = new Map();
  for (const x of notes) if (x.rolled) { const k = x.staff + ':' + x.m + ':' + x.at; if (!chords.has(k)) chords.set(k, []); chords.get(k).push(x); }
  for (const list of chords.values()) {
    list.sort((/** @type {any} */ a, /** @type {any} */ b) => (a.n - b.n) * a.rolled); const each = Math.min(0.045 / o.quarter, list[0].d / 3 / list.length);
    list.forEach((/** @type {any} */ x, /** @type {number} */ i) => { x.at += i * each; x.d -= i * each; });
  }
  for (const x of notes) {
    const own = x.orn ? Signs.ornament(x, { ...o, fifths: o.fifths(x.m) }) : [x], beats = x.tremolo ? 0.5 / 2 ** (x.tremolo - 1) : 0;
    for (const y of own) {
      const times = beats ? Math.max(1, Math.round(y.d / beats)) : 1;
      if (out.length + times > MANY) throw complex();
      for (let i = 0; i < times; ++i) {
        const z = times > 1 ? { ...y, at: y.at + i * y.d / times, d: y.d / times, under: i ? false : y.under, start: y.start && i === times - 1, stop: y.stop && !i } : y;
        z.j = Signs.join(z); z.short = Signs.length(z); out.push(z);
      }
    }
  }
  return out;
}

/** @param {string} src @param {string} [file]
 *  @param {{movement?: number, norepeat?: boolean, printed?: boolean, quarter?: number, above?: boolean, structured?: boolean}} [opt] one movement of a file that has
 *  several (from 1); the repeats left out; the marks' own loudness and not the file's numbers for them; how many seconds a quarter
 *  note takes; trills begin on the note above @returns {any} a score */
X.read = (src, file = '', opt = {}) => {
  const S = root.S88Score, Signs = root.S88ScoreMarks, top = parse(src); let score = kid(top, 'score-partwise'); const wise = kid(top, 'score-timewise');
  if (wise) { const by = new Map(); for (const m of kids(wise, 'measure')) for (const p of kids(m, 'part')) { if (!by.has(p.at.id)) by.set(p.at.id, { tag: 'part', at: p.at, kids: [], text: '' }); by.get(p.at.id).kids.push({ ...m, kids: p.kids }); } score = { ...wise, kids: wise.kids.filter((/** @type {any} */ k) => k.tag !== 'measure').concat([...by.values()]) }; }
  if (!score) throw new Error('That is not a MusicXML score');
  const about = new Map(), left = /** @type {string[]} */ ([]), seen = { chords: 0, orn: 0, cue: 0, micro: 0 };
  const groups = /** @type {any[]} */ ([]), openGroups = new Map();
  const partList = kid(score, 'part-list');
  if (partList?.kids.length > 1024) throw complex();
  for (const item of partList ? partList.kids : []) {
    if (item.tag === 'part-group') {
      const num = item.at.number || '1';
      if (item.at.type === 'start') openGroups.set(num, { symbol: words(item, 'group-symbol') || 'bracket', name: words(item, 'group-name'), partIds: [] });
      else if (item.at.type === 'stop' && openGroups.has(num)) { const g = openGroups.get(num); openGroups.delete(num); if (g.partIds.length) groups.push(g); }
      continue;
    }
    if (item.tag !== 'score-part') continue;
    const p = item;
    for (const g of openGroups.values()) g.partIds.push(p.at.id);
    const drums = new Map(), programs = new Map(); let program = -1, level = null, pan = null, ch = 0;
    for (const m of kids(p, 'midi-instrument')) {
      const gm = value(m, 'midi-program') - 1, hit = value(m, 'midi-unpitched') - 1;
      if (gm >= 0) { programs.set(m.at.id, gm); if (program < 0) program = gm; }
      if (hit >= 0) drums.set(m.at.id, hit);
      if (words(m, 'volume')) level = clamp(Math.round(value(m, 'volume') * 1.27), 0, 127);
      if (words(m, 'pan')) pan = clamp(Math.round(64 + value(m, 'pan') / 90 * 63), 0, 127);
      ch = value(m, 'midi-channel') || ch;
    }
    const names = kids(p, 'score-instrument').map((/** @type {any} */ q) => ({ id: q.at.id, name: words(q, 'instrument-name'), sound: words(q, 'instrument-sound') })); for (const q of names) if (!drums.has(q.id) && (ch === 10 || /^(drum|metal|wood|rattle|effect)\./.test(q.sound))) { const k = S ? S.drumKeys({ kit: [{ name: q.name }] })[0] : 38; drums.set(q.id, k); }
    about.set(p.at.id, { abbr: words(p, 'part-abbreviation'), channel: ch, name: words(p, 'part-name').replace(/^MusicXML Part$/i, '') || (names[0] || {}).name || '', program: ch === 10 ? 0 : program >= 0 ? program : S ? names.concat([{ id: '', name: words(p, 'part-name').replace(/^bass$/i, ''), sound: '' }]).map((/** @type {any} */ q) => { const g = S.guess(q.name); return g >= 0 ? g : S.guess(q.sound.replace(/[.-]/g, ' ')); }).find((/** @type {number} */ g) => g >= 0) ?? -1 : -1, programs, drums, level, pan });
  }
  for (const g of openGroups.values()) if (g.partIds.length) groups.push(g);
  let swing = 50, swingDiv = 16;
  const all = kids(score, 'part');
  if (all.length > 96) throw complex();
  const lists = all.map((/** @type {any} */ p) => kids(p, 'measure'));
  let total = 0;
  for (const list of lists) total = Math.max(total, list.length);
  if (total > 4096) throw complex();
  if (!total) throw new Error('That score has no bars in it');
  const meterBars = new Set(), keyBars = new Set();
  // movements of one file: the bar numbers start again (an upbeat's number, 0 or X1, may come first)
  const begins = [0]; let high = 0;
  lists[0].forEach((/** @type {any} */ m, /** @type {number} */ i) => { const n = /^\d+$/.test(m.at.number) ? numeric('number', m.at.number) : NaN; if (i && n <= 1 && high > 1) { if (begins[begins.length - 1] !== i - 1 || i === 1) begins.push(i); high = n; } else if (n > high) high = n; });
  const from = opt.movement ? begins[opt.movement - 1] : 0, to = opt.movement && begins[opt.movement] || total; if (from === undefined) throw new Error('There are ' + begins.length + ' movements in that file');
  const bars = Array.from({ length: total }, () => /** @type {any} */ ({})), len = Array(total).fill(0), meters = /** @type {any[]} */ ([]), keys = /** @type {any[]} */ ([]), named = Array(total).fill('');
  const tempo = /** @type {{m: number, at: number, bpm: number}[]} */ ([]), said = /** @type {{m: number, at: number, text: string, part: number}[]} */ ([]), waits = /** @type {{m: number, at: number, d: number}[]} */ ([]), staff = /** @type {any[]} */ ([]), scores = /** @type {any[]} */ ([]);
  all.forEach((/** @type {any} */ part, /** @type {number} */ pi) => {
    const who = about.get(part.at.id) || { abbr: '', channel: 0, name: '', program: -1, drums: new Map(), level: null, pan: null }, staves = new Map(), marks = /** @type {any[]} */ ([]), hands = /** @type {any[]} */ ([]), slurs = Signs.slurs();
    const notes = /** @type {any[]} */ ([]), writtenEvents = /** @type {any[]} */ ([]), writtenRests = /** @type {any[]} */ ([]), clefs = /** @type {Map<number, any>} */ (new Map());
    const graces = /** @type {Map<string, any[]>} */ (new Map()), split = voicesByStaff(lists[pi]);
    const lean = (/** @type {string} */ voice, /** @type {any} */ [note]) => { const g = graces.get(voice); if (g) placeGraces(g, note); graces.delete(voice); };
    let div = 1, move = /** @type {Record<string, number>} */ ({}), transposeObj = /** @type {any} */ (null), ending = /** @type {number[] | null} */ (null);
    lists[pi].forEach((/** @type {any} */ m, /** @type {number} */ i) => {
      let pos = 0, last = 0, far = 0, lead = /** @type {any} */ (null), pendingHarmony = /** @type {any} */ (null), pendingDynamics = /** @type {string[] | null} */ (null), pendingWedge = /** @type {any} */ (null);
      if (ending) bars[i].ending = ending; if (m.at.implicit === 'yes') bars[i].implicit = true; bars[i].label = m.at.number;
      if (i === from) slurs.shut();
      for (const [index,x] of m.kids.entries()) {
        if (x.tag === 'attributes') {
          if (kid(x, 'divisions')) {
            div = value(x, 'divisions');
            if (!div) throw new Error('Missing divisions in the score');
          }
          for (const tr of kids(x, 'transpose')) {
            const dia = value(tr, 'diatonic') || 0, chm = value(tr, 'chromatic') || 0, oct = value(tr, 'octave-change') || 0;
            move[tr.at.number || ''] = chm + 12 * oct;
            if (!transposeObj) transposeObj = { diatonic: dia, chromatic: chm, ...(oct ? { octaveChange: oct } : {}) };
          }
          const time = kid(x, 'time'), metre = time && metreOf(time); if (metre && !meterBars.has(i)) meters.push({ m: i, ...metre, ...(time.at.symbol ? { symbol: time.at.symbol } : {}) });
          const key = kid(x, 'key'); if (key && words(key, 'fifths') !== '' && !who.drums.size && !keyBars.has(i)) keys.push({ m: i, ...keyAt(key, move[key.at.number || ''] ?? move[''] ?? 0) });
          if (metre) meterBars.add(i);
          if (key && words(key, 'fifths') && !who.drums.size) keyBars.add(i);
          for (const cl of kids(x, 'clef')) {
            const sn = numeric('staff', cl.at.number || 1), sign = words(cl, 'sign') || 'G', ln = value(cl, 'line') || (sign === 'F' ? 4 : sign === 'C' ? 3 : 2), oct = value(cl, 'clef-octave-change') || 0;
            const cObj = { staff: sn, sign, line: ln, ...(oct ? { octaveChange: oct } : {}) };
            if (!clefs.has(sn)) clefs.set(sn, cObj);
            else { bars[i].clefChanges = bars[i].clefChanges || []; bars[i].clefChanges.push({ partId: part.at.id, ...cObj }); }
          }
        } else if (x.tag === 'backup') pos = Math.max(0, pos - value(x, 'duration') / div);
        else if (x.tag === 'forward') { pos += value(x, 'duration') / div; far = Math.max(far, pos); }
        else if (x.tag === 'harmony') {
          ++seen.chords;
          const rt = kid(x, 'root'), bs = kid(x, 'bass'), kd = kid(x, 'kind');
          const rAlt = value(rt, 'root-alter') || 0, bAlt = value(bs, 'bass-alter') || 0;
          const rootStr = rt ? words(rt, 'root-step') + (rAlt > 0 ? '#'.repeat(rAlt) : rAlt < 0 ? 'b'.repeat(-rAlt) : '') : '';
          const bassStr = bs ? words(bs, 'bass-step') + (bAlt > 0 ? '#'.repeat(bAlt) : bAlt < 0 ? 'b'.repeat(-bAlt) : '') : '';
          if (rootStr) pendingHarmony = { root: rootStr, kind: kd ? kd.text.trim() || 'major' : 'major', ...(bassStr ? { bass: bassStr } : {}) };
        }
        else if (x.tag === 'direction' || x.tag === 'sound') {
          const s = x.tag === 'sound' ? x : kid(x, 'sound'), off = kid(x, 'offset'), at = Math.max(0, pos + (off ? numeric('offset', off.text) / div : 0));
          if (s) { if (numeric('tempo', s.at.tempo) > 0) tempo.push({ m: i, at, bpm: numeric('tempo', s.at.tempo) }); for (const k of ['dacapo', 'dalsegno', 'fine', 'tocoda', 'coda', 'segno']) if (s.at[k]) bars[i][k] = true; }
          if (x.tag === 'direction') {
            for (const d of kids(x, 'direction-type')) {
              const dyn = kid(d, 'dynamics');
              if (dyn) {
                const tags = dyn.kids.map((/** @type {any} */ y) => y.tag === 'other-dynamics' ? y.text.trim() : y.tag).filter(Boolean);
                if (tags.length) pendingDynamics = (pendingDynamics || []).concat(tags);
              }
              const wd = kid(d, 'wedge');
              if (wd && wd.at.type !== 'continue') pendingWedge = { type: wd.at.type || 'crescendo', ...(wd.at.number ? { number: numeric('number', wd.at.number) } : {}) };
            }
          }
          const feel = kid(s, 'swing');
          if (feel && i === from) {
            const a = value(feel, 'first'), b = value(feel, 'second');
            if (a > 0 && b > 0) {
              swing = clamp(100 * a / (a + b), 50, 75);
              swingDiv = words(feel, 'swing-type') === '16th' ? 16 : 8;
            }
          }
          direct(x, s, i, at, marks, pi);
          handle(x, s, i, at, hands);
        } else if (x.tag === 'barline') {
          const r = kid(x, 'repeat'), e = kid(x, 'ending'), bs = words(x, 'bar-style');
          if (r) { if (r.at.direction === 'forward') bars[i].forward = true; else bars[i].backward = numeric('times', r.at.times) || 2; }
          if (/light-light|light-heavy/.test(bs) && x.at.location !== 'left') bars[i].double = true;
          if (bs && x.at.location !== 'left') bars[i].barlineRight = bs;
          if (e) {
            if (e.at.type === 'start') { ending = (e.at.number || '1').split(/[ ,]+/).map(Number).filter((/** @type {number} */ v) => Number.isInteger(v) && v >= 1 && v <= 64); if (ending.length > 64) throw complex(); if (!ending.length) ending = [1]; bars[i].ending = ending; bars[i].endingStart = ending; }
            else { bars[i].endingStop = e.at.type || 'stop'; ending = null; }
          }
        } else if (x.tag === 'note') {
          const chord = !!kid(x, 'chord'), grace = !!kid(x, 'grace'), d = grace ? 0 : (value(x, 'duration') || 0) / div, at = chord ? last : pos; if (!chord) { last = pos; pos += d; } far = Math.max(far, pos);
          const hangs = signs(x), voiceNum = value(x, 'voice') || 1, snNum = value(x, 'staff') || 1;
          const voice = (words(x, 'voice') || '1') + (split ? '/' + (words(x, 'staff') || '1') : '');
          // (a chord is one stroke: what hangs on any note of it hangs on all)
          if (!chord) for (let k = index + 1; m.kids[k] && m.kids[k].tag === 'note' && kid(m.kids[k], 'chord'); ++k) { const more = signs(m.kids[k]); hangs.begin.push(...more.begin); hangs.end.push(...more.end); }
          if (hangs.wait && !chord && !grace) waits.push({ m: i, at, d });
          if (kid(x, 'rest')) {
            slurs.note({ voice, start: [], stop: hangs.end, bar: i }); lean(voice, []);
            if (i >= from && i < to) {
              const rEv = { m: i, at, d, n: -1, rest: true, v: 0, voice: clamp(voiceNum, 1, 4), staff: snNum, barIndex: i - from, type: words(x, 'type') || undefined, dots: kids(x, 'dot').length || undefined, measureRest: kid(x, 'rest')?.at.measure === 'yes' };
              writtenEvents.push(rEv); writtenRests.push({ bar: i - from, at, d, voice: rEv.voice, staff: snNum, part: pi, measure: rEv.measureRest });
            }
            continue;
          }
          if (kid(x, 'cue')) { ++seen.cue; continue; }
          const n = keyOfNote(x, who, move); if (!Number.isFinite(+n)) throw new Error('Invalid pitch in the score');
          if (n < 0 || n > 127) continue;
          const under = !chord && slurs.note({ voice, start: hangs.begin, stop: hangs.end, bar: i }), drum = !!kid(x, 'unpitched') || !!n.drum, ties = kids(x, 'tie').map((/** @type {any} */ t) => t.at.type);
          const sn = words(x, 'staff') || '1', staff = part.at.id + ':' + (drum ? 'drums' : sn); if (!staves.has(staff)) staves.set(staff, { id: staff, number: snNum, program: who.programs?.get(kid(x, 'instrument')?.at.id) ?? who.program, drum, notes: [] });
          const fi = fingerOf(x), tm = kid(x, 'time-modification'), acc = kid(x, 'accidental'), pTag = kid(x, 'pitch');
          const spell = pTag ? { step: words(pTag, 'step'), alter: value(pTag, 'alter') || 0, octave: value(pTag, 'octave') || 4, ...(acc ? { accidental: acc.text.trim(), cautionary: acc.at.cautionary === 'yes', courtesy: acc.at.parentheses === 'yes' } : {}) } : undefined;
          const tuplet = tm ? { actual: value(tm, 'actual-notes') || 3, normal: value(tm, 'normal-notes') || 2 } : undefined;
          const note = { ...hangs, barIndex: i - from, voice, voiceNum: clamp(voiceNum, 1, 4), staffNum: snNum, staff, i: notes.length, m: i, at, d, n: +n, start: ties.includes('start'), stop: ties.includes('stop'), hidden: x.at['print-object'] === 'no', chord, ...(fi ? { fi } : {}), ...(spell ? { spell } : {}), ...(tuplet ? { tuplet } : {}), ...(pendingHarmony ? { harmony: pendingHarmony } : {}), ...(pendingDynamics?.length ? { dynamics: pendingDynamics } : {}), ...(pendingWedge ? { wedge: pendingWedge } : {}), own: numeric('dynamics', x.at.dynamics) > 0 ? numeric('dynamics', x.at.dynamics) * 0.9 : 0, verses: versesOf(x), under, slurs: under || hangs.begin.length > 0, type: words(x, 'type') || undefined, dots: kids(x, 'dot').length || undefined, grace: grace ? { slash: kid(x, 'grace')?.at.slash === 'yes' } : undefined };
          pendingHarmony = null; pendingDynamics = null; pendingWedge = null;
          notes.push(note); staves.get(staff).notes.push(note); if (hangs.plain) ++seen.orn;
          if (i >= from && i < to) writtenEvents.push(note);
          if (chord && lead) { for (const k of ['dot', 'wedge', 'ten', 'accent']) note[k] = note[k] || lead[k]; note.slurs = lead.slurs; note.under = lead.under; } else lead = note;
          if (grace) { if (!graces.has(voice)) graces.set(voice, []); graces.get(voice)?.push(note); }
          else if (!chord) lean(voice, [note]);
          else if (lead?.shift) { note.shift = lead.shift; note.at += lead.shift; note.d = Math.max(0.01, note.d - lead.shift); }
        }
      }
      if (far > 4096) throw new Error('That bar is too long');
      len[i] = Math.max(len[i], far);
    });
    for (const v of [...graces.keys()]) lean(v, []);
    const clefList = [...clefs.values()].sort((a, b) => a.staff - b.staff);
    const list = [...staves.values()].sort((a, b) => a.number - b.number).map(s => ({ ...s, who, part: pi, clefs: clefList, transpose: transposeObj, abbr: who.abbr, channel: who.channel })); if (staff.length + list.length > 96) throw complex(); staff.push(...list); scores.push({ part: pi, id: part.at.id, who, notes, writtenEvents, writtenRests, marks, hands, staves: list, clefs: clefList, transpose: transposeObj });
  });
  /** a direction's pizz., arco and mute, by its words, else by what it tells a machine
   *  @param {any} x @param {any} s its sound @param {number} m @param {number} at @param {any[]} hands */
  function handle(x, s, m, at, hands) {
    const staff = words(x, 'staff'), told = /** @type {any} */ ({}), play = s && kid(s, 'play');
    if (s && s.at.pizzicato) told.plucks = s.at.pizzicato === 'yes';
    if (play && words(play, 'mute')) told.muted = words(play, 'mute') !== 'off';
    for (const d of kids(x, 'direction-type')) Object.assign(told, Signs.hands(kids(d, 'words').map((/** @type {any} */ y) => y.text).join(' ').replace(/\s+/g, ' ').trim()));
    // (a value each: 1 with the bow, 2 plucked; 1 open, 2 muted)
    if ('plucks' in told) hands.push({ m, at, staff, of: 'plucks', v: told.plucks ? 2 : 1 });
    if ('muted' in told) hands.push({ m, at, staff, of: 'muted', v: told.muted ? 2 : 1 });
  }
  /** what a part's hands do at a place in the bars as they are played: PLUCKED and MUTED, for a staff
   *  @param {any[]} hands @returns {(t: number, staff: string) => number} */
  function handsAt(hands) {
    // (a movement begins with the bow, and no mute, unless it says so)
    const fresh = begins.flatMap(m => ['plucks', 'muted'].map(of => ({ m, at: 0, staff: '', of, v: 1 })));
    hands = [...fresh, ...hands];
    const lines = new Map(), says = (/** @type {string} */ of, /** @type {string} */ staff) => {
      const id = of + staff;
      if (!lines.has(id)) lines.set(id, travel(hands.filter(x => x.of === of && (!x.staff || x.staff === staff)), out, x => x.v, v => ({ v: v || 1 }), false));
      return lines.get(id);
    };
    const on = (/** @type {any[]} */ line, /** @type {number} */ t) => { let v = 1; for (const x of line) if (x.t <= t + 1e-4) v = x.v; else break; return v === 2; };
    return (t, staff) => (on(says('plucks', staff), t) ? Signs.PLUCKED : 0) + (on(says('muted', staff), t) ? Signs.MUTED : 0);
  }
  /** a direction's marks, words, tempo and heading @param {any} x @param {any} s @param {number} i @param {number} at @param {any[]} marks @param {number} pi */
  function direct(x, s, i, at, marks, pi) {
    if (!opt.printed && s && numeric('dynamics', s.at.dynamics) > 0 && !kids(x, 'direction-type').some((/** @type {any} */ d) => kid(d, 'dynamics'))) marks.push({ m: i, at, x: 'mf', v: numeric('dynamics', s.at.dynamics) * 0.9 });
    for (const d of kids(x, 'direction-type')) {
      for (const y of (kid(d, 'dynamics') || { kids: [] }).kids) {
        const text = y.tag === 'other-dynamics' ? y.text.trim() : ''; if (text && !/^[a-z]{2,4}$/.test(text)) said.push({ m: i, at, text, part: pi });
        marks.push({ m: i, at, x: text || y.tag, ...(!opt.printed && s && numeric('dynamics', s.at.dynamics) > 0 ? { v: numeric('dynamics', s.at.dynamics) * 0.9 } : {}) });
      }
      const w = kid(d, 'wedge'); if (w && w.at.type !== 'continue') marks.push({ m: i, at, x: w.at.type === 'stop' ? '!' : w.at.type === 'crescendo' ? '<' : '>' });
      for (const y of kids(d, 'words')) { const text = y.text.replace(/\s+/g, ' ').trim(), swell = Signs.swellWord(text); if (!text) continue; said.push({ m: i, at, text, part: pi }); if (swell) marks.push({ m: i, at, x: swell }); }
      const r = kid(d, 'rehearsal'); if (r && r.text.trim() && !named[i]) named[i] = r.text.trim();
      const mt = kid(d, 'metronome'); if (mt && !(s && numeric('tempo', s.at.tempo) > 0) && metronome(mt) > 0) tempo.push({ m: i, at, bpm: metronome(mt) * (UNIT[words(mt, 'beat-unit')] || 1) * (kid(mt, 'beat-unit-dot') ? 1.5 : 1) });
    }
  }
  if (said.length > 4096 || waits.length > 1024 || tempo.length > 4096) throw complex();
  const meterAt = new Map(meters.map(x => [x.m,x]));
  const keyAtBar = new Map(keys.map(x => [x.m,x]));
  const signatures = [], signaturesKey = [];
  let time = {num:4,den:4}, key;
  for (let i=0; i<total; i++) {
    signatures.push(time = meterAt.get(i) || time);
    signaturesKey.push(key = keyAtBar.get(i) || key);
  }
  const metre = (/** @type {number} */ i) => signatures[i], full = (/** @type {number} */ i) => { const m = metre(i); return m.num * 4 / m.den; };
  for (let i = 0; i < total; ++i) {
    const b = bars[i];
    const splitDouble = (b.double && bars[i + 1] && len[i + 1] > 1e-6 && Math.abs(len[i] + len[i + 1] - full(i)) < 1e-6)
      || (bars[i - 1]?.double && len[i - 1] > 1e-6 && Math.abs(len[i - 1] + len[i] - full(i)) < 1e-6);
    const broken = b.implicit || b.forward || b.backward || b.ending || splitDouble || begins.includes(i) || begins.includes(i + 1) || i === total - 1 || (bars[i + 1] && bars[i + 1].implicit && Math.abs(len[i] + len[i + 1] - full(i)) < 1e-6) || bars[i - 1]?.backward || (bars[i + 1] && bars[i + 1].forward);
    if (len[i] < 1e-6 || (len[i] < full(i) && !broken)) len[i] = full(i);
  } // (a bar whose rests were left out)
  // ---- the bars as they are played, and what the signs come to on the way: a mark holds on the path that is played, and going
  // back is going back to how it was when that bar was first reached
  const line = [0]; for (let i = 0; i < total; ++i) line.push(line[i] + len[i]);
  const spot = (/** @type {{m: number, at: number}} */ x) => line[x.m] + x.at, inside = (/** @type {{m: number}} */ x) => x.m >= from && x.m < to;
  const order = (opt.norepeat ? bars.slice(from, to).map((_, i) => i) : playOrder(bars.slice(from, to))).map(i => i + from), out = /** @type {any[]} */ ([]); let t = 0, past = from - 1;
  for (const i of order) { out.push({ t, len: len[i], full: full(i), i, label: bars[i].label, jump: i !== past + 1, back: i <= past }); t += len[i]; past = i; }
  const before = tempo.filter(x => x.m < from).pop(), opening = (before || tempo.find(x => x.m < to) || { bpm: 120 }).bpm;
  const base = [{ t: 0, bpm: opening }, ...travel(tempo, out, x => x.bpm, bpm => ({ bpm: bpm || opening }), true)], quarter = opt.quarter || 60 / (base.filter(x => x.t < 1e-6).pop() || base[0]).bpm;
  const heard = along(said.filter((x, i, l) => l.findIndex(q => q.text === x.text && Math.abs(spot(q) - spot(x)) < 1.01) === i), out);
  const holds = along(waits.slice().sort((a, b) => spot(a) - spot(b) || b.d - a.d).filter((x, i, l) => !l.slice(0, i).some(q => spot(q) <= spot(x) + 1e-6 && spot(q) + q.d > spot(x) + 1e-6)), out);
  const pace = Signs.tempoWords(heard, holds, base.map(x => x.t), t), fifths = (/** @type {number} */ i) => (signaturesKey[i] || { fifths: 0 }).fifths;
  let available = MANY;
  const played = scores.flatMap(p => {
    const loud = Signs.loudness(travel(p.marks, out, Signs.levelOf, v => ({ x: 'mf', v: v || Signs.FIRST }), false));
    const notes = perform(rock(unhide(p.notes.filter(inside))), { quarter, above: !!opt.above, fifths });
    const counts = new Map();
    for (const x of notes) counts.set(x.m, 1 + (counts.get(x.m) || 0));
    for (const b of out) available -= counts.get(b.i) || 0;
    if (available < 0) throw complex();
    const by = unfold(notes, out, loud, p.hands.length ? handsAt(p.hands) : () => 0), swell = loud.curve.length > 1 ? loud.curve : [], marks = p.marks.filter(inside).length;
    const solo = along(said.filter(x => x.part === p.part && Signs.solo(x.text)), out).map(x => x.t);
    return p.staves.map((/** @type {any} */ s, /** @type {number} */ k) => {
      // The upper staff may enter last. Keep separate registrations and an organ's pedal staff.
      const organ = s.program >= 16 && s.program <= 20, pedal = organ && s.number >= 3;
      const head = !s.drum && !pedal && p.staves.find((/** @type {any} */ q) => !q.drum && q.program === s.program && by.get(q.id)?.length);
      return { id: s.id, ...(p.transpose ? { transpose: p.transpose } : {}),
        clefs: p.clefs.filter((/** @type {any} */ c) => c.staff === s.number),
        name: s.who.name + (pedal ? ' Pedal' : k && !s.drum ? ' ' + s.number : '') || (s.drum ? 'Drums' : ''), program: s.drum ? 0 : s.program, drums: s.drum, level: s.who.level, pan: s.who.pan, notes: by.get(s.id) || [], swell, solo, marks, ...(head && head !== s ? { into: head.id } : {}) };
    });
  });
  const tempos = /** @type {any[]} */ ([]), mo = /** @type {any[]} */ ([]), ko = /** @type {any[]} */ ([]), marks = /** @type {any[]} */ ([]), doubles = /** @type {number[]} */ ([]);
  const last = (/** @type {any[]} */ l, /** @type {number} */ q) => l.filter(x => x.t <= q + 1e-6).pop();
  for (const q of [...new Set([...base, ...pace].map(x => x.t))].sort((a, b) => a - b)) { const by = last(pace, q); if (q < t - 1e-6) tempos.push({ t: q, bpm: last(base, q).bpm * (by ? by.by : 1) }); }
  for (const b of out) {
    if (b.jump || bars[b.i].forward || (b.i && (bars[b.i - 1].backward || bars[b.i - 1].double))) doubles.push(b.t);
    const m = metre(b.i), l = mo[mo.length - 1]; if (!l || l.num !== m.num || l.den !== m.den) mo.push({ t: b.t, num: m.num, den: m.den });
    const k = signaturesKey[b.i], z = ko[ko.length - 1]; if (k && (!z || z.fifths !== k.fifths || z.mode !== k.mode)) ko.push({ t: b.t, fifths: k.fifths, minor: k.minor, mode: k.mode }); if (named[b.i]) marks.push({ t: b.t, text: named[b.i] });
  }
  // (a file with a loudness of its own for most notes is a performance; else it is a page, for a player to shape)
  const numbers = scores.flatMap(p => p.notes), printed = numbers.filter(x => x.own).length * 2 < numbers.length;
  const say = (/** @type {number} */ n, /** @type {string} */ one, /** @type {string} */ more) => { if (n) left.push(n + ' ' + (n === 1 ? one : more)); }; say(seen.chords, 'chord name left out', 'chord names left out'); say(seen.orn, 'ornament is played plain', 'ornaments are played plain'); say(seen.cue, 'cue note left out', 'cue notes left out'); say(seen.micro, 'note between the keys is on the nearest', 'notes between the keys are on the nearest');
  if (S) S.linkHands(played);
  const idf = kid(score, 'identification'), enc = kid(idf, 'encoding'), crs = kids(idf, 'creator'), byRole = (/** @type {string} */ r) => crs.filter((/** @type {any} */ c) => (c.at.type || '').toLowerCase() === r).map((/** @type {any} */ c) => c.text.replace(/\s+/g, ' ').trim()).filter(Boolean).join('; ');
  const cred = (/** @type {string} */ t) => kids(score, 'credit').filter((/** @type {any} */ c) => words(c, 'credit-type').toLowerCase() === t).map((/** @type {any} */ c) => kids(c, 'credit-words').map((/** @type {any} */ w) => w.text.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' ')).filter(Boolean).join(' ');
  const work = kid(score, 'work'), workTitle = words(work, 'work-title'), workNumber = words(work, 'work-number'), movTitle = words(score, 'movement-title'), movNumber = words(score, 'movement-number');
  const title = workTitle || movTitle || cred('title');
  const creditWords = kids(score, 'credit').map((/** @type {any} */ c) => kids(c, 'credit-words').map((/** @type {any} */ w) => w.text.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' ')).filter(Boolean);
  const lyricist = byRole('lyricist') || cred('lyricist');
  const arrHit = /(?:^|[\s;,(])(arr\.\s*[^;]+|(?:arranged|transcribed|adapted)\s+by\s+[^;]+)/i.exec(lyricist);
  const arranger = byRole('arranger') || cred('arranger') || (arrHit ? arrHit[1].trim() : '');
  const meta = { title, workTitle, workNumber, movTitle, movNumber, subtitle: cred('subtitle'), composer: byRole('composer') || cred('composer'), arranger, lyricist, encoder: words(enc, 'encoder'), rights: words(idf, 'rights'), creditWords };
  // Build structured ScoreDoc written metadata (repeats, jumps, writtenBars, writtenParts, groups)
  const writtenBars = /** @type {any[]} */ ([]);
  let wBeat = 0;
  for (let i = from; i < to; ++i) {
    const b = bars[i], wm = meterAt.get(i), wk = keyAtBar.get(i);
    const bTempo = tempo.filter(q => q.m === i).map(q => ({ at: q.at, bpm: q.bpm }));
    const nav = /** @type {any} */ ({});
    for (const k of ['segno', 'coda', 'dacapo', 'dalsegno', 'tocoda', 'fine']) if (b[k]) nav[k] = k === 'segno' ? 'segno' : k === 'coda' ? 'coda' : true;
    writtenBars.push({
      number: b.label || String(i - from + 1), barIndex: i - from, t: wBeat, beatOffset: wBeat, len: len[i], lenBeats: len[i], full: full(i),
      ...(wm ? { num: wm.num, den: wm.den, ...(wm.symbol ? { symbol: wm.symbol } : {}) } : {}),
      ...(wk ? { fifths: wk.fifths, minor: !!wk.minor } : {}),
      ...(b.clefChanges?.length ? { clefChanges: b.clefChanges } : {}),
      ...(bTempo.length ? { tempos: bTempo } : {}),
      ...(b.forward || b.backward ? { repeat: { ...(b.forward ? { forward: true } : {}), ...(b.backward ? { backward: true, times: b.backward } : {}) } } : {}),
      ...(b.ending ? { ending: { numbers: b.ending.slice(), type: b.endingStart && b.endingStop ? 'start-stop' : b.endingStart ? 'start' : b.endingStop || 'continue' }, ...(b.endingStart ? { endingStart: b.endingStart.slice() } : {}), ...(b.endingStop ? { endingStop: b.endingStop } : {}) } : {}),
      ...(Object.keys(nav).length ? { nav } : {}),
      ...(b.barlineRight ? { barlineRight: b.barlineRight } : {}),
      ...(named[i] ? { rehearsal: named[i] } : {}),
    });
    wBeat += len[i];
  }
  // Extract structured repeats & jumps
  const repeats = /** @type {any[]} */ ([]), jumps = /** @type {any[]} */ ([]);
  {
    let fwd = 0, curEnds = /** @type {any[]} */ ([]);
    for (let wi = 0; wi < writtenBars.length; ++wi) {
      const wb = writtenBars[wi];
      if (wb.repeat?.forward) { fwd = wi; curEnds = []; }
      if (wb.ending) {
        const last = curEnds[curEnds.length - 1];
        if (last && last.toBar === wi - 1 && JSON.stringify(last.passes) === JSON.stringify(wb.ending.numbers)) last.toBar = wi;
        else curEnds.push({ fromBar: wi, toBar: wi, passes: wb.ending.numbers.slice() });
      }
      if (wb.repeat?.backward) {
        // Include any trailing ending (e.g. 2nd ending right after backward repeat)
        let toBar = wi;
        for (let k = wi + 1; k < writtenBars.length && writtenBars[k].ending; ++k) {
          const wb2 = writtenBars[k], last2 = curEnds[curEnds.length - 1];
          if (last2 && last2.toBar === k - 1 && JSON.stringify(last2.passes) === JSON.stringify(wb2.ending.numbers)) last2.toBar = k;
          else curEnds.push({ fromBar: k, toBar: k, passes: wb2.ending.numbers.slice() });
          toBar = k;
        }
        repeats.push({ fromBar: fwd, toBar: wi, times: wb.repeat.times || 2, ...(curEnds.length ? { endings: curEnds.slice() } : {}) });
        curEnds = [];
        fwd = toBar + 1;
      }
      if (wb.nav) for (const kind of ['segno', 'coda', 'dacapo', 'dalsegno', 'tocoda', 'fine']) if (wb.nav[kind]) jumps.push({ kind, bar: wi, targetBar: -1, afterRepeat: 1 });
    }
  }
  const writtenRests = scores.flatMap(p => p.writtenRests || []);
  const writtenParts = scores.map(p => {
    const evs = (p.writtenEvents || []).map((/** @type {any} */ x) => ({
      t: (line[x.m] - line[from]) + x.at, d: x.d, n: x.n, ...(x.rest ? { rest: true } : {}),
      v: x.rest ? 0 : clamp(Math.round(x.own || 78), 1, 127), voice: x.voiceNum || 1, staff: x.staffNum || 1, barIndex: x.m - from,
      ...(x.spell ? { spell: x.spell } : {}), ...(x.type ? { type: x.type } : {}), ...(x.dots ? { dots: x.dots } : {}),
      ...(x.tuplet ? { tuplet: x.tuplet } : {}), ...((x.start || x.stop) ? { tie: { ...(x.start ? { start: true } : {}), ...(x.stop ? { stop: true } : {}) } } : {}),
      ...(x.slursRaw?.length ? { slur: x.slursRaw } : {}), ...(x.grace ? { grace: x.grace } : {}), ...(x.chord ? { chord: true } : {}),
      ...(x.articulations?.length ? { articulations: x.articulations } : {}), ...(x.ornamentsRaw?.length ? { ornaments: x.ornamentsRaw } : {}),
      ...(x.fi || x.bow || x.harmonic ? { technical: { ...(x.fi ? { fingering: x.fi } : {}), ...(x.bow ? { bow: x.bow } : {}), ...(x.harmonic ? { harmonic: true } : {}) } } : {}),
      ...(x.fi ? { fi: x.fi } : {}), ...(x.verses?.[0]?.w ? { w: x.verses[0].w } : {}), ...(x.harmony ? { harmony: x.harmony } : {}),
      ...(x.dynamics?.length ? { dynamics: x.dynamics } : {}), ...(x.wedge ? { wedge: x.wedge } : {}),
    }));
    const p0 = p.staves[0];
    return {
      id: p.id, name: p.who.name, ...(p.who.abbr ? { abbr: p.who.abbr } : {}),
      program: p0?.drum ? 0 : Math.max(0, p0?.program ?? 0), ...(p.who.channel ? { channel: p.who.channel } : {}),
      drums: !!p0?.drum, staves: Math.max(1, p.staves.length), clefs: p.clefs, ...(p.transpose ? { transpose: p.transpose } : {}),
      events: evs, notes: evs,
    };
  });
  const playedParts = played.filter(p => p.notes.length).map(p => ({
    ...p, staves: 1, events: p.notes,
  }));
  const writtenMarks = /** @type {any[]} */ ([]);
  for (let i = from; i < to; ++i) if (named[i]) writtenMarks.push({ t: line[i] - line[from], bar: i - from, text: named[i] });
  const playOrderOut = order.map(i => i - from);
  if (opt.structured) {
    return { version: '4.0', name: title || file.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, ''), meta, printed, swing, swingDiv, tempos, meters: mo, keys: ko, marks: writtenMarks, doubles, movements: begins.length, bars: writtenBars, playOrder: playOrderOut, groups, repeats, jumps, rests: writtenRests, parts: writtenParts, end: wBeat, left };
  }
  return { version: '4.0', name: title || file.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, ''), meta, printed, swing, swingDiv, tempos, meters: mo, keys: ko, marks, doubles, movements: begins.length, bars: out.map(({ t: bt, len: blen, full: bfull, label, i }) => ({ t: bt, beatOffset: bt, len: blen, lenBeats: blen, full: bfull, label, number: label, barIndex: i - from })), playOrder: playOrderOut, groups, repeats, jumps, writtenBars, writtenParts, writtenRests, parts: playedParts, end: t, left };

  /** a note's key, or a drum's; -1 for none (and .drum if it is one) @param {any} x @param {any} who @param {Record<string, number>} move @returns {any} */
  function keyOfNote(x, who, move) {
    const p = kid(x, 'pitch'), u = kid(x, 'unpitched'), sn = words(x, 'staff') || '1', inst = kid(x, 'instrument'); if (!p && !u) return -1;
    if (p) { const al = value(p, 'alter') || 0; if (al % 1) ++seen.micro; if (inst && who.drums.has(inst.at.id)) return Object.assign(Object(who.drums.get(inst.at.id)), { drum: true }); return STEP[words(p, 'step')] + 12 * (value(p, 'octave') + 1) + Math.round(al) + (move[sn] ?? move[''] ?? 0); }
    return inst && who.drums.has(inst.at.id) ? who.drums.get(inst.at.id) : who.drums.size === 1 ? [...who.drums.values()][0] : ON_LINE[words(u, 'display-step') + words(u, 'display-octave')] || 38;
  }
};
const UNIT = /** @type {Record<string, number>} */ ({ whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25 });
/** The meter, or none when what is written cannot be one: the bars before go on.
 * @param {any} time */
function metreOf(time) {
  try { return meterIn(time); } catch { return null; }
}
/** @param {any} time */
function meterIn(time) {
  const bt = kids(time, 'beat-type'); if (!bt.length) return null;
  const types = bt.map((/** @type {any} */ q) => numeric('beat-type', q.text));
  let den = 1, num = 0;
  for (const d of types) den = Math.max(den, d);
  let k = 0;
  for (const q of kids(time,'beats')) {
    const d = types[k++] ?? types[0];
    for (const v of q.text.split('+')) num += numeric('beats', v) * den / d;
  }
  if (!num) throw new Error('Missing beats in the score');
  return { num:numeric('beats', num), den };
}
/** a key signature at sounding pitch @param {any} key @param {number} mv the part's transposition */
function keyAt(key, mv) {
  let f = value(key, 'fifths') + (((mv * 7) % 12) + 12) % 12; f = ((f % 12) + 12) % 12; if (!mv) f = value(key, 'fifths'); else if (f > 6) f -= 12;
  const mode = words(key, 'mode').toLowerCase(); return { fifths: f, minor: /^(minor|dorian|phrygian|aeolian)$/.test(mode), ...(mode && mode !== 'none' ? { mode } : {}) };
}
/** @param {any} x a note's syllables, by verse */
function versesOf(x) {
  return kids(x, 'lyric').map((/** @type {any} */ l) => { const t = kids(l, 'text').map((/** @type {any} */ q) => q.text.trim()).join(''), sy = kids(l, 'syllabic').pop(); return { n: l.at.number || '1', w: t && t.slice(0, 23) + (sy && /begin|middle/.test(sy.text) ? '-' : '') }; }).filter((/** @type {any} */ l) => l.w);
}
/** whether a part numbers its voices afresh on each staff: then two staves have one number at the same time @param {any[]} measures */
function voicesByStaff(measures) {
  for (const m of measures) {
    let pos = 0, last = 0; const busy = /** @type {any[]} */ ([]);
    for (const x of m.kids) {
      const d = value(x, 'duration') || 0; if (x.tag === 'backup') pos -= d; else if (x.tag === 'forward') pos += d; if (x.tag !== 'note' || kid(x, 'grace') || !d) continue;
      const a = kid(x, 'chord') ? last : pos, me = { v: words(x, 'voice') || '1', s: words(x, 'staff') || '1', a, b: a + d, chord: !!kid(x, 'chord') }; last = a; pos = Math.max(pos, a + d);
      if (!me.chord && busy.some(q => q.v === me.v && q.s !== me.s && q.a < me.b && q.b > me.a)) return true; busy.push(me);
    }
  }
  return false;
}
/** what is written in bars, at each time it is played @param {any[]} list @param {any[]} out @returns {any[]} */
function along(list, out) {
  return out.flatMap(indexBars(list));
}
/** @param {any[]} list */
function indexBars(list) {
  const by = new Map();
  for (const x of list.slice().sort((a,b) => a.at - b.at)) {
    if (!by.has(x.m)) by.set(x.m, []);
    by.get(x.m).push(x);
  }
  let left = 65536;
  return (/** @type {any} */ b) => {
    const items = by.get(b.i) || [];
    if ((left -= items.length) < 0) throw complex();
    return items.map((/** @type {any} */ x) => ({ ...x, t:b.t + Math.min(x.at, b.len) }));
  };
}
/** Marks that hold until the next, along the bars as they are played: where the music goes back, the one in force when that bar was
 *  first reached is said again @param {any[]} list @param {any[]} out @param {(x: any) => number} valueOf what a mark puts in force, or 0
 *  @param {(v: number) => any} say a mark of that value @param {boolean} always say it though it has not changed @returns {any[]} */
function travel(list, out, valueOf, say, always) {
  const atBar = indexBars(list);
  const made = /** @type {any[]} */ ([]), first = new Map(); let now = 0, swelling = false;
  for (const b of out) {
    const here = atBar(b);
    if (b.jump && swelling) { made.push({ t: b.t, x: '!' }); swelling = false; }
    if (b.back && first.has(b.i)) { const was = first.get(b.i); if ((always || was !== now) && !here.some(x => x.t < b.t + 1e-6 && valueOf(x))) made.push({ t: b.t, ...say(was) }); now = was; }
    if (!first.has(b.i)) first.set(b.i, now);
    for (const x of here) { now = valueOf(x) || now; if (x.x) swelling = /^[<>]/.test(x.x) || (swelling && !valueOf(x) && x.x !== '!'); }
    for (const x of here) made.push(x);
  }
  return made;
}
/** A part's notes over the bars as they are played, by staff: tied notes are one, in their voice and from one staff to another; a
 *  verse a time through; and nothing is slurred over a jump
 *  @param {any[]} notes @param {any[]} out @param {any} loud @param {(t: number, staff: string) => number} hands */
function unfold(notes, out, loud, hands) {
  const by = new Map(), staves = new Map(), held = /** @type {any[]} */ ([]), pass = new Map();
  for (const x of notes) { if (!by.has(x.m)) by.set(x.m, []); by.get(x.m).push(x); }
  for (const b of out) {
    const turn = (pass.get(b.i) || 0) + 1, fresh = b.jump ? new Map() : null; pass.set(b.i, turn);
    for (const x of (by.get(b.i) || []).slice().sort((/** @type {any} */ a, /** @type {any} */ c) => a.at - c.at || a.i - c.i)) {
      // (a string that is plucked rings: a dot over it takes nothing off, and no slur joins it)
      const at = Math.max(0, b.t + x.at), how = hands(b.t + x.at, x.staff.split(':').pop()), plucked = !!(how & root.S88ScoreMarks.PLUCKED);
      const sounds = (/** @type {number} */ d) => x.start || plucked ? d : d * x.short;
      const ends = x.stop ? held.filter(h => h.y.n === x.n && Math.abs(h.y.t + h.y.d - at) < 0.02) : [], tied = ends.find(h => h.voice === x.voice) || ends[0];
      if (fresh && !fresh.has(x.voice)) fresh.set(x.voice, tied ? -1 : at);
      if (tied) { tied.y.d = at + sounds(x.d) - tied.y.t; if (x.start) tied.voice = x.voice; else held.splice(held.indexOf(tied), 1); continue; }
      const again = fresh && x.j === 1 && Math.abs(fresh.get(x.voice) - at) < 1e-6, w = (x.verses.find((/** @type {any} */ q) => q.n === String(turn)) || x.verses[0] || {}).w;
      const v = clamp(Math.round(x.own || loud.at(at + 1e-4) + loud.hit(at) + (x.accent ? 12 : 0) - (x.soft ? 8 : 0)), 1, 127);
      const y = { t: at, d: Math.max(0.01, sounds(x.d)), n: x.n, v, j: plucked ? 0 : again ? 2 : x.j, ...(how ? { how } : {}), ...(x.fi ? { fi: x.fi } : {}), ...(w ? { w } : {}), ...(x.voiceNum > 1 ? { voice: clamp(x.voiceNum, 1, 4) } : {}), ...(x.tuplet ? { tuplet: x.tuplet } : {}), ...(x.spell ? { sp: clamp(Math.round(x.spell.alter || 0), -2, 2), spell: x.spell } : {}) };
      if (turn === 1 && (x.dynamics || x.wedge?.type || x.articulations.length ||
          x.ornamentsRaw.length || x.slursRaw.length)) {
        Object.assign(y, {
          barIndex: x.barIndex, dynamics: x.dynamics, articulations: x.articulations,
          ornaments: x.ornamentsRaw, slur: x.slursRaw,
          ...(x.wedge?.type ? { wedge: x.wedge } : {}),
        });
      }
      if (!staves.has(x.staff)) staves.set(x.staff, []); staves.get(x.staff).push(y);
      if (x.start) { for (let k = held.length; k--;) if (held[k].y.t + held[k].y.d < at - 0.02) held.splice(k, 1); held.push({ y, voice: x.voice }); }
    }
  }
  return staves;
}

// ======================================================================= writing
const DIV = 24, esc = (/** @type {any} */ s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// a length in 24ths of a quarter note, as it is written: plain and dotted, and in a beat of triplets
const PLAIN = /** @type {[number, string, number][]} */ ([[96, 'whole', 0], [72, 'half', 1], [48, 'half', 0], [36, 'quarter', 1], [24, 'quarter', 0], [18, 'eighth', 1], [12, 'eighth', 0], [9, '16th', 1], [6, '16th', 0], [3, '32nd', 0]]), TRIP = /** @type {[number, string, number][]} */ ([[16, 'quarter', 0], [12, 'eighth', 1], [8, 'eighth', 0], [6, '16th', 1], [4, '16th', 0], [2, '32nd', 0]]);
/** a pitch as the key spells it: the letter, its sharps or flats, its octave @param {number} n @param {number} fifths @param {boolean} minor */
X.spell = (n, fifths, minor) => { let f = ((n * 7) % 12 + 12) % 12; const lo = fifths - (minor ? 2 : 3); while (f < lo) f += 12; while (f >= lo + 12) f -= 12; const alter = Math.floor((f + 1) / 7); return { step: 'FCGDAEB'[((f + 1) % 7 + 7) % 7], alter, octave: Math.floor((n - alter) / 12) - 1 }; };
const DRUM_AT = /** @type {Record<number, [string, number, string]>} */ ({ 35: ['E', 4, ''], 36: ['F', 4, ''], 37: ['C', 5, 'x'], 38: ['C', 5, ''], 39: ['C', 5, 'x'], 40: ['C', 5, ''], 41: ['G', 4, ''], 42: ['G', 5, 'x'], 43: ['A', 4, ''], 44: ['D', 4, 'x'], 45: ['B', 4, ''], 46: ['G', 5, 'circle-x'], 47: ['D', 5, ''], 48: ['E', 5, ''], 49: ['A', 5, 'x'], 50: ['F', 5, ''], 51: ['F', 5, 'x'], 53: ['F', 5, 'diamond'], 56: ['E', 5, 'triangle'], 57: ['B', 5, 'x'], 59: ['F', 5, 'x'] });

/** the notes of a staff on the page: each beat's grid chosen, thirty-seconds or triplets */
function toGrid(/** @type {any[]} */ notes, /** @type {number[]} */ starts, /** @type {number} */ end, /** @type {any} */ told) {
  const beats = /** @type {number[]} */ ([]); starts.forEach((s, i) => { const e = starts[i + 1] ?? end; for (let q = s; q < e; q += DIV) beats.push(q); }); beats.push(end);
  const beatOf = (/** @type {number} */ q) => { let lo = 0, hi = beats.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (beats[m] <= q + 1e-6) lo = m; else hi = m - 1; } return lo; }, on = beats.map(() => /** @type {number[]} */ ([])), off = beats.map(() => /** @type {number[]} */ ([]));
  for (const x of notes) { const a = x.t * DIV, b = Math.min(end, (x.t + x.d) * DIV); on[beatOf(a)].push(a); off[beatOf(b)].push(b); }
  const err = (/** @type {number[]} */ l, /** @type {number} */ s, /** @type {number} */ g) => l.reduce((m, q) => Math.max(m, Math.abs((q - s) / g - Math.round((q - s) / g)) * g), 0);
  const grid = beats.slice(0, -1).map((s, i) => { const whole = beats[i + 1] - s === DIV, list = whole ? [6, 8, 4, 3, 2] : [6, 3]; if (!on[i].length && !off[i].length) return 6; for (const l of [on[i].concat(off[i]), on[i]]) if (l.length) { const g = list.find(q => err(l, s, q) < 0.3); if (g) return g; } if (!on[i].length) return 3;
    // The short final beat cannot take triplets. Use thirty-seconds
    // when a strum doesn't fit sixteenths, avoiding a second coarse snap.
    if (!whole) return 3;
    let best = 6, cost = Infinity; for (const g of list) { const c = on[i].reduce((a, q) => a + Math.abs((q - s) / g - Math.round((q - s) / g)) * g, 0) / on[i].length + ({ 6: 0, 8: 0.5, 4: 0.7, 3: 0.6, 2: 1.2 })[/** @type {6} */ (g)]; if (c < cost) { best = g; cost = c; } } return best; });
  const snap = (/** @type {number} */ q) => { const i = beatOf(q), s = beats[i] ?? 0, g = grid[i] ?? 6; return Math.min(beats[i + 1] ?? end, s + Math.round((q - s) / g) * g); };
  const out = notes.map(x => { let a = snap(x.t * DIV); if (a >= end) a = end - 3; const i = beatOf(a), least = grid[i] ?? 6; let b = snap(Math.min(end, (x.t + x.d) * DIV)); if (b < a + least) b = Math.min(beats[i + 1] ?? end, a + least); if (Math.abs(a - x.t * DIV) > 0.3) ++told.moved; return { a, b, orig:x, n: x.n, v: x.v, w: x.w, ...(x.extender ? { extender: x.extender } : {}), how: x.how || 0, ...(x.vc != null || x.voice != null ? { vc: clamp(x.vc || x.voice || 1, 1, 4) } : {}), ...(x.fi ? { fi: x.fi } : {}), ...(x.dy ? { dy: x.dy } : {}), ...(x.over ? { over: true } : {}), ...(x.on ? { on: true } : {}) }; }).filter(x => x.b > x.a);
  return { notes: out, beats, trip: grid.map(g => g === 8 || g === 4 || g === 2), beatOf };
}
/** @typedef {{ a: number, b: number, n: number, vc?: number }} GridNote a note on the grid: from, to, its key, the voice it is written in */
/** @template N @typedef {{ a: number, b: number, notes: N[] }} Chord */
/** @typedef {{ held: number }} Held how many notes were written shorter */
/** The notes of a staff in lines, none of which sounds two things at once: one where one is enough, and at most four, the highest
 * first. Every line has stems of its own, so where two go together the notes struck at once are shared out between them: the upper
 * line has the top ones. Bars that nothing is held into are settled by themselves.
 * @template {GridNote} N
 * @param {N[]} notes @param {Held} told @param {number[]} [starts] where the bars begin @param {(x: N) => number} [height] of a note on the staff
 * @returns {Chord<N>[][]} */
function voices(notes, told, starts = [], height = x => x.n) {
  // Each attack is a voice, even when following or quantising makes a unison.
  /** @type {Map<string, Chord<N>>} */
  const chords = new Map();
  for (const x of notes) {
    const id = x.a + '/' + x.b + ((x.vc ?? 1) > 1 ? '/' + x.vc : '');
    const c = chords.get(id);
    if (c) c.notes.push(x); else chords.set(id, { a: x.a, b: x.b, notes: [x] });
  }
  const list = [...chords.values()].sort((a, b) => a.a - b.a || b.b - a.b);
  /** @type {Chord<N>[][]} */
  const out = [[]];
  let bar = 0;
  for (let i = 0; i < list.length;) {
    let j = i, end = 0;
    const from = list[i]?.a ?? 0;
    while (bar + 1 < starts.length && (starts[bar + 1] ?? 0) <= from) ++bar;
    // (as far as the next barline that nothing is held over)
    for (let k = bar + 1; j < list.length; ++j) {
      const c = list[j]; if (!c) break;
      while (k < starts.length && (starts[k] ?? 0) < end) ++k;
      if (j > i && k < starts.length && c.a >= (starts[k] ?? 0)) break;
      end = Math.max(end, c.b);
    }
    const some = list.slice(i, j); i = j;
    /** @type {number[]} */
    let held = [];
    let most = 1;
    for (const c of some) { held = held.filter(q => q > c.a); held.push(c.b); most = Math.max(most, held.length); }
    const lines = most === 1 ? [some] : most <= 4 ? shared(some, most, starts[bar] ?? 0, height) : crowded(some, told, height);
    lines.forEach((l, k) => { (out[k] ??= []).push(...l); });
  }
  return out;
}
/** a hand that plays on with the next note's voice: the lines that leap and cross least, and rest least
 * @template N
 * @param {Chord<N>[]} chords in order @param {number} n how many lines @param {number} start @param {(x: N) => number} height @returns {Chord<N>[][]} */
function shared(chords, n, start, height) {
  /** @typedef {{ v: number, c: Chord<N>, top: number, low: number }} Piece */
  /** @typedef {{ end: number, top: number, low: number, any: boolean }} Line */
  /** @typedef {{ cost: number, lines: Line[], pieces: Piece[], from: State | null }} State */
  /** @type {State[]} */
  let states = [{ cost: 0, lines: Array.from({ length: n }, () => ({ end: start, top: 0, low: 0, any: false })), pieces: [], from: null }];
  const piece = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b, /** @type {N[]} */ notes) => {
    const at = notes.map(height); return { v, c: { a, b, notes }, top: Math.max(...at), low: Math.min(...at) };
  };
  for (let i = 0; i < chords.length;) {
    const a = chords[i]?.a ?? 0;
    /** @type {Chord<N>[]} */
    const now = [];
    for (let c = chords[i]; c && c.a === a; c = chords[++i]) now.push(c);
    const notes = now.flatMap(c => c.notes.map(x => ({ x, b: c.b }))).sort((p, q) => height(q.x) - height(p.x) || q.b - p.b);
    /** @type {Map<string, State>} */
    const best = new Map();
    for (const s of states) {
      const free = s.lines.map(l => l.end <= a);
      const take = (/** @type {Piece[]} */ pieces) => {
        const lines = s.lines.slice(); let cost = s.cost;
        for (const p of pieces) {
          const l = s.lines[p.v]; if (!l) continue;
          if (l.any) cost += 0.15 * Math.abs(p.v === 0 ? p.top - l.top : p.v === n - 1 ? p.low - l.low : (p.top + p.low - l.top - l.low) / 2);
          cost += (l.end < a ? 0.6 : 0) + 0.04 * (p.top - p.low);
          lines[p.v] = { end: p.c.b, top: p.top, low: p.low, any: true };
        }
        // (a chord in one line while another has nothing to say)
        if (pieces.some(p => p.c.notes.length > 1)) cost += 1.5 * (free.filter(Boolean).length - pieces.length);
        for (let u = 0; u < n; ++u) for (let v = u + 1; v < n; ++v) {
          const up = lines[u], down = lines[v];
          if (!up || !down || up.end <= a || down.end <= a || !pieces.some(p => p.v === u || p.v === v)) continue;
          if (up.low < down.top) cost += 4 + 0.2 * (down.top - up.low); else if (up.low === down.top) cost += 1;
        }
        const key = lines.map(l => Math.max(l.end, a)).join('/'), was = best.get(key);
        if (!was || cost < was.cost) best.set(key, { cost, lines, pieces, from: s });
      };
      // The top of what is struck to the upper lines, the rest below: every way to cut it.
      /** @type {{ x: N, b: number }[][]} */
      const cut = Array.from({ length: n }, () => []);
      const deal = (/** @type {number} */ k, /** @type {number} */ v) => {
        const q = notes[k];
        if (!q) { take(cut.flatMap((l, u) => l[0] ? [piece(u, a, l[0].b, l.map(y => y.x))] : [])); return; }
        for (let u = v; u < n; ++u) {
          const l = cut[u]; if (!l || !free[u] || l[0] && l[0].b !== q.b) continue;
          l.push(q); deal(k + 1, u); l.pop();
        }
      };
      deal(0, 0);
      // Or chord by chord, where a long one is on both sides of a short one.
      const whole = (/** @type {number} */ k, /** @type {Piece[]} */ done) => {
        const c = now[k]; if (!c) { take(done); return; }
        for (let u = 0; u < n; ++u) if (free[u] && !done.some(p => p.v === u)) whole(k + 1, [...done, piece(u, a, c.b, c.notes)]);
      };
      if (now.length > 1 || !best.size) whole(0, []);
    }
    states = [...best.values()].sort((p, q) => p.cost - q.cost).slice(0, 48);
  }
  /** @type {Chord<N>[][]} */
  const lines = Array.from({ length: n }, () => []);
  for (let s = states[0] ?? null; s; s = s.from) for (const p of s.pieces) lines[p.v]?.unshift(p.c);
  return lines;
}
/** which line of a voice goes by the voice's number: the one that sounds longest @param {{ a: number, b: number }[][]} lines */
const mainLine = lines => { const long = lines.map(l => l.reduce((s, c) => s + c.b - c.a, 0)); return long.indexOf(Math.max(...long)); };
/** more at once than four lines hold: the one that would end first is let go where the next begins
 * @template N
 * @param {Chord<N>[]} list @param {Held} told @param {(x: N) => number} height @returns {Chord<N>[][]} */
function crowded(list, told, height) {
  /** @type {{ line: Chord<N>[], end: Chord<N> }[]} each line, and the last of it */
  const out = [];
  for (const c of list) {
    const free = out.find(l => l.end.b <= c.a);
    if (free) { free.line.push(c); free.end = c; continue; }
    if (out.length < 4) { out.push({ line: [c], end: c }); continue; }
    const v = out.reduce((m, l) => l.end.a < c.a && (m.end.a >= c.a || l.end.b < m.end.b) ? l : m), p = v.end;
    if (p.a >= c.a) { p.notes.push(...c.notes); told.held += c.notes.length; continue; }
    p.b = c.a; told.held += p.notes.length; v.line.push(c); v.end = c;
  }
  const mean = (/** @type {Chord<N>[]} */ l) => l.reduce((s, c) => s + c.notes.reduce((q, x) => q + height(x), 0) / c.notes.length, 0) / Math.max(1, l.length);
  return out.map(l => l.line).sort((a, b) => mean(b) - mean(a));
}

/** may a length be written from here, where a beat is a dotted quarter? It fills the beat, or stays in it @param {number} w @param {number} r how far into the bar */
const beatOf3 = (w, r) => { const q = r % 36; return w === 72 ? !(r % 72) : w === 36 ? !q : w === 24 ? !q || q === 12 : w === 18 ? !q || q === 18 : w === 12 ? !(q % 12) : w === 9 ? !(q % 12) : w <= 6 && !(q % w); };
/** from one place to another in a bar, as written lengths: which part of the beat is a triplet's, and where that group begins and ends
 *  @param {any} s a staff on its grid @param {number} a @param {number} z @param {boolean} c a note, else a rest @param {{ s0: number, s1: number, bar: number, compound: boolean }} o the bar */
function lengths(s, a, z, c, { s0, s1, bar, compound }) {
  const out = /** @type {{ p: number, d: number, type: string, dot: number, trip: boolean, tup: string }[]} */ ([]); let p = a; while (p < z) {
    const bi = s.beatOf(p), bs = s.beats[bi], be = s.beats[bi + 1], trip = s.trip[bi]; let d = 0, type = '', dot = 0, three = false, tup = '';
    if (trip && !(p === bs && z >= be)) { const l = Math.min(z, be) - p, r = p - bs, t = TRIP.find(x => x[0] <= l && (x[0] !== 12 || !(r % 12)) && (x[0] !== 6 || !(r % 6)) && (x[0] !== 16 || !(r % 8)) && (x[0] !== 8 || !(r % 4))) || TRIP[5]; [d, type, dot] = t; three = true; if (r === 0) tup = 'start'; if (p + d >= be) tup = 'stop'; }
    else { let stop = Math.min(z, s1); for (let j = bi + (trip ? 1 : 0); s.beats[j] < stop; ++j) if (s.trip[j] && s.beats[j] >= p && !(s.beats[j] >= p && s.beats[j + 1] <= stop)) { stop = Math.max(s.beats[j], p + 3); break; } const l = stop - p, r = p - s0, ok = (/** @type {[number, string, number]} */ [w, , o]) => w <= l && (compound ? beatOf3(w, r) : o ? (!c ? false : w === 18 ? !(r % 24) || r % 24 === 6 : !(r % (w * 2 / 3)) || (bar === 72 && w === 36 && r === 36)) : !(r % w) || (c && w === 24 && r % 48 === 12) || (c && w === 12 && r % 24 === 6) || (w === 48 && !(r % 24) && bar === 72)); const t = PLAIN.find(ok) || PLAIN.find(x => x[0] <= l && !x[2]) || PLAIN[9]; [d, type, dot] = t; if (d > l) d = l; }
    out.push({ p, d, type, dot, trip: three, tup }); p += d;
  }
  return out;
}
/** what a player is told of the tempo. It is played from the points, a sixteenth apart where it moves, and written as a player
 * would have it: a number where it changes at once or settles, "rit." or "accel." where it starts to move, "a tempo" where the
 * speed before is back. say: a word, true for the number, or false for nothing @param {{t: number, bpm: number}[]} tempos */
const toldTempo = tempos => {
  const out = tempos.map(x => ({ ...x, say: /** @type {string | boolean} */ (false) })), near = (/** @type {number} */ a, /** @type {number} */ b) => Math.abs(a / b - 1) <= 0.03;
  let was = 0;
  for (let i = 0; i < out.length; ++i) {
    let j = i; const way = Math.sign(out[i].bpm - (out[i - 1]?.bpm ?? out[i].bpm));
    while (way && out[j + 1] && out[j + 1].t - out[j].t <= 0.5 && Math.sign(out[j + 1].bpm - out[j].bpm) === way) ++j;
    if (j > i && !near(out[j].bpm, was)) {
      out[i].say = way < 0 ? 'rit.' : 'accel.';
      const next = out[j + 1], back = next && next.t - out[j].t <= 0.5;
      if (back && near(next.bpm, was)) { next.say = 'a tempo'; i = j + 1; continue; }
      if (!back) { out[j].say = true; was = out[j].bpm; }
      i = j; continue;
    }
    if (!was || !near(out[j].bpm, was)) { out[j].say = true; was = out[j].bpm; }
    i = j;
  }
  return out;
};
/** the directions that take a string player's hands from one way to another (score-marks.js PLUCKED, MUTED), each with what it
 *  tells a machine @param {number} was @param {number} is @returns {string[][]} */
const sayHands = (was, is) => [
  ...((was ^ is) & 8 ? [is & 8 ? ['con sord.', '<sound><play><mute>on</mute></play></sound>'] : ['senza sord.', '<sound><play><mute>off</mute></play></sound>']] : []),
  ...((was ^ is) & 4 ? [is & 4 ? ['pizz.', '<sound pizzicato="yes"/>'] : ['arco', '<sound pizzicato="no"/>']] : [])];
/** @param {any} sc @returns {{text:string, left:string[]}} */
X.write = sc => {
  const S = root.S88Score, told = { moved: 0, held: 0 }, rawNotes = (/** @type {any} */ p) => (p.notes || p.events || []).filter((/** @type {any} */ x) => !x.rest && x.n >= 0);
  const m0 = sc.meters?.[0] || { num: 4, den: 4 }, k0 = sc.keys?.[0] || { fifths: 0, minor: false }, defBar = Math.max(1, Math.round(m0.num * 4 / m0.den * DIV));
  const rawBars = Array.isArray(sc.bars) && sc.bars.length && (sc.bars[0].lenBeats != null || sc.bars[0].len != null) ? sc.bars : null;
  /** @type {{s0: number, s1: number, bar: number, meter: any, key: any, number: string, implicit?: boolean, compound: boolean, wb: any}[]} */
  const bars = [];
  if (rawBars) {
    let cur = 0, pm = m0, pk = k0;
    const msSorted = (sc.meters || []).slice().sort((/** @type {any} */ a, /** @type {any} */ b) => (a.t || 0) - (b.t || 0));
    const ksSorted = (sc.keys || []).slice().sort((/** @type {any} */ a, /** @type {any} */ b) => (a.t || 0) - (b.t || 0));
    const meterAtB = (/** @type {number} */ t) => msSorted.filter((/** @type {any} */ q) => (q.t || 0) <= t + 1e-4).pop();
    const keyAtB = (/** @type {number} */ t) => ksSorted.filter((/** @type {any} */ q) => (q.t || 0) <= t + 1e-4).pop();
    for (let i = 0; i < rawBars.length; ++i) {
      const wb = rawBars[i], tBeats = cur / DIV;
      const mFromWb = wb.meter || (wb.num ? { num: wb.num, den: wb.den || 4, ...(wb.symbol ? { symbol: wb.symbol } : {}) } : null);
      const kFromWb = wb.key || (wb.fifths != null ? { fifths: wb.fifths, minor: !!wb.minor, ...(wb.mode ? { mode: wb.mode } : {}) } : null);
      const mm = mFromWb || meterAtB(tBeats) || pm, kk = kFromWb || keyAtB(tBeats) || pk; pm = mm; pk = kk;
      const lenB = wb.lenBeats ?? wb.len ?? (mm.num * 4 / mm.den), bTicks = Math.max(1, Math.round(lenB * DIV));
      bars.push({ s0: cur, s1: cur + bTicks, bar: bTicks, meter: mm, key: kk, number: String(wb.number || wb.label || i + 1), implicit: !!wb.implicit, compound: mm.den === 8 && mm.num % 3 === 0 && mm.num > 3, wb });
      cur += bTicks;
    }
    const targetEnd = Math.round((sc.end || 0) * DIV);
    while (cur < targetEnd - 1e-6) {
      const idx = bars.length, bTicks = Math.max(1, Math.round(pm.num * 4 / pm.den * DIV));
      bars.push({ s0: cur, s1: cur + bTicks, bar: bTicks, meter: pm, key: pk, number: String(idx + 1), compound: pm.den === 8 && pm.num % 3 === 0 && pm.num > 3, wb: null });
      cur += bTicks;
    }
  } else {
    const n = Math.max(1, Math.ceil((sc.end || 0) * DIV / defBar - 1e-6));
    for (let i = 0; i < n; ++i) bars.push({ s0: i * defBar, s1: (i + 1) * defBar, bar: defBar, meter: m0, key: k0, number: String(i + 1), compound: m0.den === 8 && m0.num % 3 === 0 && m0.num > 3, wb: null });
  }
  const n = bars.length, starts = bars.map(b => b.s0), end = bars[n - 1].s1, out = /** @type {string[]} */ ([]);
  const barAt = (/** @type {number} */ q) => { let lo = 0, hi = n - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (bars[mid].s0 <= q + 1e-6) lo = mid; else hi = mid - 1; } return lo; };
  // a staff each; a part that plays into another is that one's second staff
  const partIdx = new Map(); sc.parts.forEach((/** @type {any} */ p, /** @type {number} */ i) => partIdx.set(p, i));
  const heads = sc.parts.filter((/** @type {any} */ p) => rawNotes(p).length), alone = heads.filter((/** @type {any} */ p) => !(p.into && !p.drums && heads.some((/** @type {any} */ q) => q.id === p.into && !q.drums && !q.into))), groups = alone.map((/** @type {any} */ p) => p.drums ? [p] : [p, ...heads.filter((/** @type {any} */ q) => q.into === p.id && !alone.includes(q))]);
  if (!groups.length) throw new Error('There are no notes to write');
  const modeOf = (/** @type {any} */ kk) => /^(DORIAN|PHRYGIAN|LYDIAN|MIXOLYDIAN)$/i.test(kk.scale || kk.mode || '') ? String(kk.scale || kk.mode).toLowerCase() : kk.minor ? 'minor' : 'major';
  const ids = (/** @type {any} */ p) => [...new Set(rawNotes(p).map((/** @type {any} */ x) => x.n))].sort((a, b) => a - b);
  out.push('<?xml version="1.0" encoding="UTF-8"?>', '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">', '<score-partwise version="4.0">', `<work><work-title>${esc(sc.name)}</work-title></work>`, '<identification><encoding><software>STELLATE</software><supports element="beam" type="no"/><supports element="accidental" type="yes"/></encoding></identification>', '<part-list>');
  const docGroups = Array.isArray(sc.groups) ? sc.groups : [], openGrp = new Set();
  let ch = 0; groups.forEach((/** @type {any[]} */ g, /** @type {number} */ i) => {
    const p = g[0], origIndices = new Set(g.map(x => partIdx.get(x)));
    for (const grp of docGroups) {
      if (origIndices.has(grp.fromPart) && !openGrp.has(grp)) {
        openGrp.add(grp);
        out.push(`<part-group type="start" number="${grp.number || 1}">${grp.name ? `<group-name>${esc(grp.name)}</group-name>` : ''}${grp.symbol ? `<group-symbol>${esc(grp.symbol)}</group-symbol>` : ''}${grp.barline ? `<group-barline>${esc(grp.barline)}</group-barline>` : ''}</part-group>`);
      }
    }
    const id = 'P' + (i + 1), vol = `<volume>${+(clamp(p.level ?? 100, 0, 127) / 1.27).toFixed(2)}</volume><pan>${Math.round((clamp(p.pan ?? 64, 1, 127) - 64) / 63 * 90)}</pan>`; if (!p.drums && ++ch % 16 === 10) ++ch; const c = (ch - 1) % 16 + 1;
    out.push(`<score-part id="${id}"><part-name>${esc(p.name)}</part-name>${p.abbr ? `<part-abbreviation>${esc(p.abbr)}</part-abbreviation>` : ''}`);
    if (p.drums) { const l = ids(p); for (const d of l) out.push(`<score-instrument id="${id}-I${d}"><instrument-name>${esc(S ? S.drumName(d) : 'Drum ' + d)}</instrument-name></score-instrument>`); for (const d of l) out.push(`<midi-instrument id="${id}-I${d}"><midi-channel>10</midi-channel><midi-program>1</midi-program><midi-unpitched>${/** @type {number} */ (d) + 1}</midi-unpitched>${vol}</midi-instrument>`); }
    else out.push(`<score-instrument id="${id}-I1"><instrument-name>${esc(p.sound || (S ? S.GM[clamp(p.program, 0, 127)].name : p.name))}</instrument-name></score-instrument>`, `<midi-instrument id="${id}-I1"><midi-channel>${c}</midi-channel><midi-program>${clamp(p.program, 0, 127) + 1}</midi-program>${vol}</midi-instrument>`);
    out.push('</score-part>');
    for (const grp of docGroups) {
      if (openGrp.has(grp) && (origIndices.has(grp.toPart) || i === groups.length - 1)) {
        openGrp.delete(grp);
        out.push(`<part-group type="stop" number="${grp.number || 1}"/>`);
      }
    }
  });
  for (const grp of openGrp) out.push(`<part-group type="stop" number="${grp.number || 1}"/>`);
  out.push('</part-list>');
  const tempoAt = starts.map(() => /** @type {any[]} */ ([])), markAt = starts.map(() => /** @type {string[]} */ ([]));
  for (const x of toldTempo(sc.tempos || [])) { const q = Math.round(x.t * DIV), i = barAt(q); if (q < end) tempoAt[i].push({ at: q - bars[i].s0, bpm: x.bpm, say: x.say }); }
  for (const x of sc.marks || []) { const i = barAt(Math.round(x.t * DIV)); if (i < n && markAt[i] && (!bars[i].wb?.rehearsal || bars[i].wb.rehearsal !== x.text)) markAt[i].push(x.text); }
  groups.forEach((/** @type {any[]} */ g, /** @type {number} */ gi) => {
    const id = 'P' + (gi + 1), drums = g[0].drums;
    /** @type {any[]} */
    const rawStaves = [];
    for (const p of g) {
      const pn = rawNotes(p), sCount = p.staves > 1 ? p.staves : 1;
      if (sCount > 1 && g.length === 1) {
        for (let sn = 1; sn <= sCount; ++sn) rawStaves.push({ p, notes: pn.filter((/** @type {any} */ x) => (x.staff || 1) === sn), sn });
      } else rawStaves.push({ p, notes: pn, sn: rawStaves.length + 1 });
    }
    const tr = g[0].transpose, move = !drums && tr ? (tr.chromatic || 0) + 12 * (tr.octaveChange || 0) : 0;
    const staves = rawStaves.map(({ p, notes: pn, sn }) => {
      const shiftedNotes = move ? pn.map((/** @type {any} */ x) => ({ ...x, n: clamp(x.n - move, 0, 127) })) : pn;
      const byBeat = toGrid(shiftedNotes, starts, end, told);
      const mean = shiftedNotes.length ? shiftedNotes.reduce((/** @type {number} */ a, /** @type {any} */ x) => a + x.n, 0) / shiftedNotes.length : 60;
      const explicitClef = p.clefs?.find((/** @type {any} */ cl) => cl.staff === sn);
      const clefXml = explicitClef ? `<sign>${explicitClef.sign}</sign>${explicitClef.line ? `<line>${explicitClef.line}</line>` : ''}${explicitClef.octaveChange ? `<clef-octave-change>${explicitClef.octaveChange}</clef-octave-change>` : ''}` : drums ? '<sign>percussion</sign>' : mean < 57 ? '<sign>F</sign><line>4</line>' : '<sign>G</sign><line>2</line>';
      for (const gn of byBeat.notes) {
        const {orig}=gn;
        if (orig.sp != null || orig.spell) gn.sp = orig.sp ?? orig.spell;
        if (orig.slur) gn.slur = orig.slur;
        if (orig.articulations) gn.articulations = orig.articulations;
        if (orig.ornaments) gn.ornaments = orig.ornaments;
        if (orig.technical) gn.technical = orig.technical;
        if (orig.dynamics?.length) gn.dynamics = orig.dynamics;
        if (orig.wedge) gn.wedge = orig.wedge;
        if (orig.harmony) gn.harmony = orig.harmony;
      }
      let vList; const height = (/** @type {{ n: number }} */ x) => { const d = drums && DRUM_AT[x.n]; return d ? d[1] * 7 + 'CDEFGAB'.indexOf(d[0]) : x.n; };
      if (byBeat.notes.some((/** @type {any} */ x) => x.vc > 1)) {
        /** @type {any[][]} */
        const byVc = [[], [], [], []];
        for (const x of byBeat.notes) byVc[clamp((x.vc || 1) - 1, 0, 3)].push(x);
        // (a voice keeps its number, and what it cannot say in one line comes after them all)
        /** @type {ReturnType<typeof voices<typeof byBeat.notes[number]>>} */
        const packed = [[], [], [], []];
        const more = packed.slice(0, 0);
        byVc.forEach((l, vi) => { if (l.length) { const sub = voices(l, told, starts, height), own = mainLine(sub); packed[vi] = sub[own] ?? []; more.push(...sub.filter((_, i) => i !== own)); } });
        vList = [...packed, ...more];
      } else {
        vList = voices(byBeat.notes, told, starts, height);
      }
      return { ...byBeat, said: '', voices: vList, clef: clefXml, transpose: p.transpose };
    });
    const hasExplicitDyn = rawStaves.some(rs => rs.notes.some((/** @type {any} */ x) => x.dynamics?.length || x.wedge));
    const at = staves.map(s => s.voices.map(() => 0)); const hands = staves.map(() => 0); let mark = '', open = staves.map(s => s.voices.map(() => /** @type {any} */ (null)));
    out.push(`<part id="${id}">`);
    const keyFifthsForPart = (/** @type {any} */ kk) => {
      if (drums) return 0;
      if (!move) return kk.fifths;
      let wf = ((kk.fifths - move * 7) % 12 + 12) % 12;
      return wf > 6 ? wf - 12 : wf;
    };
    let prevMeter = bars[0].meter, prevKey = bars[0].key;
    bars.forEach((B, b) => {
      const s0 = B.s0, s1 = B.s1, bar = B.bar, compound = B.compound, m = B.meter, k = B.key, wFifths = keyFifthsForPart(k), mode = modeOf(k), wb = B.wb;
      out.push(`<measure number="${esc(B.number)}"${B.implicit ? ' implicit="yes"' : ''}>`);
      const endStartNums = wb?.endingStart || (wb?.ending && !Array.isArray(wb.ending) && (wb.ending.type === 'start' || wb.ending.type === 'start-stop') ? wb.ending.numbers : null);
      if (wb && (wb.repeat?.forward || endStartNums || wb.barlineLeft)) {
        const lbStyle = wb.barlineLeft || (wb.repeat?.forward ? 'heavy-light' : '');
        const endNum = endStartNums ? (Array.isArray(endStartNums) ? endStartNums : [endStartNums]).join(',') : '';
        out.push(`<barline location="left">${lbStyle ? `<bar-style>${esc(lbStyle)}</bar-style>` : ''}${endNum ? `<ending type="start" number="${esc(endNum)}"/>` : ''}${wb.repeat?.forward ? '<repeat direction="forward"/>' : ''}</barline>`);
      }
      const clefChanges = (wb?.clefChanges || []).filter((/** @type {any} */ cl) => g.some(p => p.id === cl.partId || p.id === cl.part) || cl.partId === id || (!cl.partId && cl.part == null && gi === 0));
      if (!b) {
        const trXml = tr && (tr.chromatic || tr.diatonic || tr.octaveChange) ? `<transpose>${tr.diatonic != null ? `<diatonic>${tr.diatonic}</diatonic>` : ''}<chromatic>${tr.chromatic || 0}</chromatic>${tr.octaveChange ? `<octave-change>${tr.octaveChange}</octave-change>` : ''}</transpose>` : '';
        out.push(`<attributes><divisions>${DIV}</divisions><key><fifths>${wFifths}</fifths>${drums ? '' : `<mode>${mode}</mode>`}</key><time${m.symbol ? ` symbol="${esc(m.symbol)}"` : ''}><beats>${m.num}</beats><beat-type>${m.den}</beat-type></time>${staves.length > 1 ? `<staves>${staves.length}</staves>` : ''}${staves.map((s, i) => `<clef${staves.length > 1 ? ` number="${i + 1}"` : ''}>${s.clef}</clef>`).join('')}${trXml}</attributes>`);
      } else {
        const keyChanged = !drums && (k.fifths !== prevKey.fifths || k.minor !== prevKey.minor);
        const meterChanged = m.num !== prevMeter.num || m.den !== prevMeter.den;
        if (keyChanged || meterChanged || clefChanges.length) {
          const clefChXml = clefChanges.map((/** @type {any} */ cl) => `<clef${staves.length > 1 ? ` number="${cl.staff || 1}"` : ''}><sign>${cl.sign}</sign>${cl.line ? `<line>${cl.line}</line>` : ''}${cl.octaveChange ? `<clef-octave-change>${cl.octaveChange}</clef-octave-change>` : ''}</clef>`).join('');
          out.push(`<attributes>${keyChanged ? `<key><fifths>${wFifths}</fifths><mode>${mode}</mode></key>` : ''}${meterChanged ? `<time${m.symbol ? ` symbol="${esc(m.symbol)}"` : ''}><beats>${m.num}</beats><beat-type>${m.den}</beat-type></time>` : ''}${clefChXml}</attributes>`);
        }
      }
      prevMeter = m; prevKey = k;
      if (!gi) {
        if (!b && sc.swing > 50) {
          const first = Math.round(clamp(sc.swing, 50, 75) * 100);
          const unit = sc.swingDiv === 8 ? 'eighth' : '16th';
          out.push('<sound><swing>' +
            `<first>${first}</first><second>${10000 - first}</second>` +
            `<swing-type>${unit}</swing-type></swing></sound>`);
        }
        if (wb?.rehearsal) out.push(`<direction placement="above"><direction-type><rehearsal>${esc(wb.rehearsal)}</rehearsal></direction-type></direction>`);
        if (wb?.nav) {
          if (wb.nav.segno) out.push(`<direction placement="above"><direction-type><segno/></direction-type><sound segno="${esc(typeof wb.nav.segno === 'string' ? wb.nav.segno : 'segno')}"/></direction>`);
          if (wb.nav.coda) out.push(`<direction placement="above"><direction-type><coda/></direction-type><sound coda="${esc(typeof wb.nav.coda === 'string' ? wb.nav.coda : 'coda')}"/></direction>`);
          if (wb.nav.dacapo) out.push('<direction placement="above"><direction-type><words>D.C.</words></direction-type><sound dacapo="yes"/></direction>');
          if (wb.nav.dalsegno) out.push(`<direction placement="above"><direction-type><words>D.S.</words></direction-type><sound dalsegno="${esc(typeof wb.nav.dalsegno === 'string' ? wb.nav.dalsegno : 'segno')}"/></direction>`);
          if (wb.nav.tocoda) out.push(`<direction placement="above"><direction-type><words>To Coda</words></direction-type><sound tocoda="${esc(typeof wb.nav.tocoda === 'string' ? wb.nav.tocoda : 'coda')}"/></direction>`);
          if (wb.nav.fine) out.push('<direction placement="above"><direction-type><words>Fine</words></direction-type><sound fine="yes"/></direction>');
        }
        for (const x of markAt[b]) out.push(`<direction placement="above"><direction-type><rehearsal>${esc(x)}</rehearsal></direction-type></direction>`);
        let pos = 0; for (const x of tempoAt[b]) { if (x.at > pos) out.push(`<forward><duration>${x.at - pos}</duration></forward>`); pos = x.at; const bpm = +x.bpm.toFixed(3); out.push(x.say && x.say !== true ? `<direction placement="above"><direction-type><words font-style="italic">${x.say}</words></direction-type><sound tempo="${bpm}"/></direction>` : x.say ? `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${+x.bpm.toFixed(1)}</per-minute></metronome></direction-type><sound tempo="${bpm}"/></direction>` : `<sound tempo="${bpm}"/>`); } if (pos) out.push(`<backup><duration>${pos}</duration></backup>`);
      }
      // what a string player's hands do, where it changes
      if (!drums) staves.forEach((s, si) => {
        let pos = s0;
        for (const x of s.notes.filter(x => x.a >= s0 && x.a < s1).sort((x, y) => x.a - y.a)) {
          const say = sayHands(hands[si], x.how); hands[si] = x.how; if (!say.length) continue;
          if (x.a > pos) out.push(`<forward><duration>${x.a - pos}</duration></forward>`); pos = x.a;
          for (const [text, sound] of say) out.push(`<direction placement="above"><direction-type><words>${text}</words></direction-type>${staves.length > 1 ? `<staff>${si + 1}</staff>` : ''}${sound}</direction>`);
        }
        if (pos > s0) out.push(`<backup><duration>${pos - s0}</duration></backup>`);
      });
      // how loud the bar is, said when it is another mark than before (skip if explicit dynamics/wedge annotations exist on events)
      const now = !hasExplicitDyn ? staves.flatMap(s => s.notes.filter(x => x.a >= s0 && x.a < s1)) : []; if (now.length) { const v = now.reduce((a, x) => a + x.v, 0) / now.length, near = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff'].reduce((a, q) => Math.abs(LOUD[q] - v) < Math.abs(LOUD[a] - v) ? q : a); if (near !== mark && (!mark || Math.abs(LOUD[mark] - v) > 8)) { mark = near; out.push(`<direction placement="below"><direction-type><dynamics><${mark}/></dynamics></direction-type>${staves.length > 1 ? '<staff>1</staff>' : ''}</direction>`); } }
      // four to a staff, as readers expect, and more where a staff needs them: a number is never used by two staves
      const firstVoice = staves.map((_, i) => staves.slice(0, i).reduce((n, s) => n + Math.max(4, s.voices.length), 1));
      let first = true; staves.forEach((s, si) => s.voices.forEach((line, vi) => {
        const live = open[si][vi] || (line[at[si][vi]] && line[at[si][vi]].a < s1); if (vi && !live) return; if (!first) out.push(`<backup><duration>${bar}</duration></backup>`); first = false;
        const voice = firstVoice[si] + vi, tail = staves.length > 1 ? `<staff>${si + 1}</staff>` : '', acc = new Map(); let q = s0;
        // from one place to another in this bar, as written lengths
        const span = (/** @type {number} */ a, /** @type {number} */ z, /** @type {any} */ c) => {
          if (!c && a === s0 && z === s1) { out.push(`<note><rest measure="yes"/><duration>${bar}</duration><voice>${voice}</voice>${tail}</note>`); return; }
          const lead = c && a === c.a ? c.notes?.[0] : null;
          if (lead && !si && !vi && lead.harmony) {
            const h = lead.harmony;
            const splitSA = (/** @type {any} */ s0, /** @type {any} */ a0) => {
              const mm = /^([A-Ga-g])(#+|b+|x)?$/.exec(String(s0 || 'C').trim());
              if (!mm) return { step: 'C', alter: a0 || 0 };
              const suf = mm[2] || '';
              let al = a0 != null ? a0 : 0;
              if (a0 == null && suf) al = suf[0] === '#' ? suf.length : suf[0] === 'x' ? 2 : -suf.length;
              return { step: mm[1].toUpperCase(), alter: al };
            };
            const rt = splitSA(h.root, h.rootAlter), bs = h.bass ? splitSA(h.bass, h.bassAlter) : null;
            out.push(`<harmony><root><root-step>${esc(rt.step)}</root-step>${rt.alter ? `<root-alter>${rt.alter}</root-alter>` : ''}</root><kind>${esc(h.kind || 'major')}</kind>${bs ? `<bass><bass-step>${esc(bs.step)}</bass-step>${bs.alter ? `<bass-alter>${bs.alter}</bass-alter>` : ''}</bass>` : ''}</harmony>`);
          }
          if (lead && lead.dynamics?.length) {
            for (const dyn of lead.dynamics) {
              const dTag = /^[a-z]{1,4}$/i.test(dyn) ? `<${dyn}/>` : `<other-dynamics>${esc(dyn)}</other-dynamics>`;
              out.push(`<direction placement="below"><direction-type><dynamics>${dTag}</dynamics></direction-type>${tail}</direction>`);
            }
          }
          if (lead && lead.wedge) {
            const w0 = lead.wedge;
            out.push(`<direction placement="below"><direction-type><wedge type="${esc(w0.type || 'crescendo')}"${w0.number > 1 ? ` number="${w0.number}"` : ''}/></direction-type>${tail}</direction>`);
          }
          for (const { p, d, type, dot, trip, tup } of lengths(s, a, z, !!c, { s0, s1, bar, compound })) {
            const tm = trip ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' : '';
            const stopT = c && p > c.a, startT = c && p + d < c.b, body = c ? c.notes : [null];
            body.forEach((/** @type {any} */ x, /** @type {number} */ i) => {
              let head = '', alter = '', nh = ''; if (!x) head = '<rest/>'; else if (drums) { const w = DRUM_AT[x.n] || ['E', 5, 'x']; head = `<unpitched><display-step>${w[0]}</display-step><display-octave>${w[1]}</display-octave></unpitched>`; if (w[2]) nh = `<notehead>${w[2]}</notehead>`; }
              else {
                const spOk = !move && typeof x.sp === 'object' && x.sp && STEP[x.sp.step] != null && (STEP[x.sp.step] + 12 * ((x.sp.octave ?? 4) + 1) + (x.sp.alter || 0) === x.n);
                const spNumHit = !move && typeof x.sp === 'number' && x.sp !== 0 ? Object.entries(STEP).find(([, st]) => ((x.n - x.sp) % 12 + 12) % 12 === st) : null;
                const w = spOk ? { step: x.sp.step, alter: x.sp.alter || 0, octave: x.sp.octave ?? 4 } : spNumHit ? { step: spNumHit[0], alter: x.sp, octave: Math.floor((x.n - x.sp) / 12) - 1 } : X.spell(x.n, wFifths, k.minor);
                const key0 = Math.floor((wFifths - 'FCGDAEB'.indexOf(w.step) - 1) / 7) + 1, id = w.step + w.octave, had = acc.has(id) ? acc.get(id) : key0;
                head = `<pitch><step>${w.step}</step>${w.alter ? `<alter>${w.alter}</alter>` : ''}<octave>${w.octave}</octave></pitch>`;
                if (had !== w.alter && !stopT) { acc.set(id, w.alter); alter = `<accidental>${/** @type {any} */ ({ '-2': 'flat-flat', '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'double-sharp' })[w.alter]}</accidental>`; }
              }
              const ties = x ? (stopT ? '<tie type="stop"/>' : '') + (startT ? '<tie type="start"/>' : '') : '';
              const slurXml = x && !i && x.slur ? (Array.isArray(x.slur) ? x.slur : [x.slur]).map((/** @type {any} */ sl) => `<slur type="${esc(sl.type || 'start')}" number="${sl.number || 1}"/>`).join('') : '';
              const ornXml = x && !stopT && x.ornaments?.length ? `<ornaments>${x.ornaments.map((/** @type {string} */ o) => `<${o}/>`).join('')}</ornaments>` : '';
              const fi = x ? (x.technical?.fingering ?? x.fi) : null;
              const techXml = x && !stopT && (fi != null || x.technical?.bow || x.technical?.harmonic) ? `<technical>${x.technical?.bow === 'up' ? '<up-bow/>' : x.technical?.bow === 'down' ? '<down-bow/>' : ''}${x.technical?.harmonic ? '<harmonic/>' : ''}${fi != null ? `<fingering>${esc(fi)}</fingering>` : ''}</technical>` : '';
              const artXml = x && !stopT && x.articulations?.length ? `<articulations>${x.articulations.map((/** @type {string} */ a0) => `<${a0}/>`).join('')}</articulations>` : '';
              const notations = (x ? (stopT ? '<tied type="stop"/>' : '') + (startT ? '<tied type="start"/>' : '') : '') + slurXml + (tup && !i ? `<tuplet type="${tup}" number="1"/>` : '') + ornXml + techXml + artXml;
              const w = x && !stopT && x.w && x.w !== '-' && x.w !== '_' ? String(x.w) : '', go = /-$/.test(w), into = w && s.said && /-$/.test(s.said); if (w) s.said = w;
              const ext = x && !stopT && !i ? (x.extender || '') : '';
              const lyricXml = w
                ? `<lyric number="1"><syllabic>${into ? go ? 'middle' : 'end' : go ? 'begin' : 'single'}</syllabic><text>${esc(w.replace(/-$/, ''))}</text>${ext === 'start' ? '<extend type="start"/>' : ''}</lyric>`
                : (ext === 'continue' || ext === 'stop' ? `<lyric number="1"><extend type="${ext}"/></lyric>` : '');
              out.push(`<note${x ? ` dynamics="${+(x.v / 0.9).toFixed(2)}"` : ''}>${i ? '<chord/>' : ''}${head}<duration>${d}</duration>${ties}${x && drums ? `<instrument id="${id}-I${x.n}"/>` : ''}<voice>${voice}</voice><type>${type}</type>${dot ? '<dot/>' : ''}${alter}${tm}${nh}${tail}${notations ? `<notations>${notations}</notations>` : ''}${lyricXml}</note>`);
            });
          }
        };
        if (open[si][vi]) { const c = open[si][vi]; span(q, Math.min(s1, c.b), c); q = Math.min(s1, c.b); if (c.b <= s1) open[si][vi] = null; }
        while (q < s1) { const c = line[at[si][vi]]; if (!c || c.a >= s1) { span(q, s1, null); break; } ++at[si][vi]; if (c.a > q) span(q, c.a, null); span(c.a, Math.min(s1, c.b), c); q = Math.min(s1, c.b); if (c.b > s1) open[si][vi] = c; }
      }));
      const endStopType = wb?.endingStop || (wb?.ending && !Array.isArray(wb.ending) && (wb.ending.type === 'stop' || wb.ending.type === 'discontinue' || wb.ending.type === 'start-stop') ? (wb.ending.type === 'discontinue' ? 'discontinue' : 'stop') : '');
      if (endStopType || wb?.repeat?.backward || wb?.barlineRight || b === n - 1) {
        const rbStyle = wb?.barlineRight || (wb?.repeat?.backward ? 'light-heavy' : b === n - 1 ? 'light-heavy' : '');
        const endArr = Array.isArray(wb?.ending) ? wb.ending : wb?.ending?.numbers || [1];
        const endNum = endStopType ? endArr.join(',') : '';
        // Strict MusicXML 4.0 DTD order inside <barline>: <bar-style> before <ending> before <repeat>
        out.push(`<barline location="right">${rbStyle ? `<bar-style>${esc(rbStyle)}</bar-style>` : ''}${endNum ? `<ending type="${esc(endStopType)}" number="${esc(endNum)}"/>` : ''}${wb?.repeat?.backward ? `<repeat direction="backward"${wb.repeat.times > 2 ? ` times="${wb.repeat.times}"` : ''}/>` : ''}</barline>`);
      }
      out.push('</measure>');
    });
    out.push('</part>');
  });
  out.push('</score-partwise>'); const left = /** @type {string[]} */ ((sc.left || []).slice()); if (told.moved) left.push(told.moved + (told.moved === 1 ? ' note is' : ' notes are') + ' written on the nearest thirty-second or triplet'); if (told.held) left.push(told.held + (told.held === 1 ? ' note is' : ' notes are') + ' written shorter: a staff has four voices');
  if (sc.parts.some((/** @type {any} */ p) => rawNotes(p).some((/** @type {any} */ x) => x.b) || Object.keys(p.moves || {}).length)) left.push('Bends and moving levels are not on the page'); return { text: out.join('\n') + '\n', left };
};
Object.assign(X, { toGrid, voices, mainLine, lengths, DIV });
root.S88MusicXml = X; if (typeof module !== 'undefined' && module.exports) module.exports = X;
})(typeof window !== 'undefined' ? window : globalThis);
