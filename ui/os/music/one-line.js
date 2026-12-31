// STELLATE 88 system software: A SONG IN ONE LINE (docs/ONE-LINE.md). A line is parts with ; between them, each a name, a :
// and its music. Words that stand before the first part are the song's: with them the line is a whole new song.
//   Am 126 AAaB <0 5 3 4>;  acid: 07020417 xDB !8 ^2 cut20..90;  drums: k8 c08 h2 / k8 h2
//   NOTES       by name (gabc, d5 f#; eb is e flat where the key has it, else e and b) or as steps of the scale (0 2 4). A note that is named is the note that sounds: the harmony
//               moves the steps and leaves the names. A number after a name is its octave, and carries on until another is given;
//               a part, a section and a word after % begin in the part's own octave
//   THE SONG    Am 126 3/4   key, tempo, metre        AAaB  its sections: a small letter has no drums. A4 is AAAA
//               <Am F C G>   the harmony, a chord a bar: in it 0 is the root, 2 the third, 4 the fifth of each part's steps. Small
//                            letters (<a f c g>) or steps (<0 5 2 6>) are roots, with the chord the key has there        swing60 bars4
//   PLAYED WITH OTHERS  the tune is louder than what stands under it, the metre gives the accents, a voice that comes in stands out,
//               and the second time a section comes the tune has its octave. plain, in a part: as written
//   THE MUSIC   notes as in a phrase (os/music/phrase.js), and between them, in any order:
//     xDB       the rhythm: a digit a beat, its four bits the four sixteenths (8 on the beat, 2 half way, F all four).
//               The notes are then taken in turn, one a stroke. Or x(3,8) spread, x(t%3<1) worked out, x..x..x. written out
//     !8 ^2     accents, and slides into the note: written as rhythms are
//     +2 +<0 3> +t/16    moved by steps of the scale: all of it, bar by bar, or by arithmetic
//     &2+4      the same line again, in a voice of its own: 2 bars later, 4 steps up. i upside down, r backwards, *3 three more
//     %4+2      in every fourth bar only, the word after it: notes [5421], a rhythm xF, moved, i, r, _ rings on, . rests
//     | &-1     for a bar, & is the bar before (&4: 4 bars before), changed the same way. *3: and twice more
//     / 5 3 1   after a / the music of section B, then C. / &+2: the section before, changed
//     cut20..90 res echo room vol pan gate oct in     a name and a number set the sound. a..b goes there over the song
//   THE DRUMS   k8 c08 h2    a pad's letter (kick snare clap hat open tom rim bell) and its rhythm
// What it gives is notes in steps from the song's start, for os/app/one-line.js to put in a song. Pure. Defines window.S88OneLine.
(function (root) {
'use strict';
const PH = root.S88Phrase, F = /** @type {any} */ (root).S88Formula;
/** @typedef {{ s: number, n: number, l: number, v?: number, a?: number, g?: number, f?: number }} LNote (f: it was named, and the harmony leaves it) */
const PADS = 'kscho' + 'trb', PAD_NAMES = ['kick', 'snare', 'clap', 'hat', 'open', 'tom', 'rim', 'bell'];
/** how hard each pad is hit, on the beat, half way and between */
const HITS = [[112, 100, 92], [108, 92, 70], [104, 94, 84], [88, 96, 66], [88, 88, 74], [102, 94, 84], [92, 84, 72], [88, 78, 66]];
const SETS = { cut: [0, 100], res: [0, 100], drive: [0, 100], vol: [0, 100], pan: [-100, 100], echo: [0, 100], room: [0, 100], gate: [5, 100], oct: [-4, 4], in: [1, 512] };
const CURVES = new Set(['cut', 'res', 'drive', 'vol', 'pan', 'echo', 'room', 'in']);
const HEAD_SETS = { swing: [50, 75], bars: [1, 64] };
/** a scale with fewer than seven steps, whose chords are those of a whole one: a part moves with them as it is (the blues' 3 is the fourth) */
const CHORDS = /** @type {Record<string, string>} */ ({ BLUES: 'MINOR', 'PENTA MINOR': 'MINOR', 'PENTA MAJOR': 'MAJOR' });
const LETTER = /** @type {Record<string, number>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
const NICK = /** @type {Record<string, string>} */ ({ '': 'MAJOR', m: 'MINOR', pen: 'PENTA MINOR' });
/** @returns {never} */
const no = (/** @type {string} */ why, /** @type {string[]} */ [word] = ['']) => { const e = /** @type {any} */ (new Error(why)); e.word = word; throw e; };

/** cut at a sign outside brackets @param {string} text @param {(c: string, i: number) => boolean} at */
const cut = (text, at) => { const out = []; let d = 0, cur = ''; for (let i = 0; i < text.length; ++i) { const c = text[i]; if ('[('.includes(c)) ++d; if (')]'.includes(c)) d = Math.max(0, d - 1); if (!d && at(c, i)) { out.push(cur); cur = ''; } else cur += c; } return out.concat(cur); };
/** a line's words: brackets and < > hold theirs together, a | is a word @param {string} text */
const words = text => {
  const out = /** @type {string[]} */ ([]); let d = 0, cur = '';
  const done = () => { if (cur) out.push(cur); cur = ''; };
  for (let i = 0; i < text.length; ++i) { const c = text[i];
    if ('[('.includes(c) || (c === '<' && (!cur || /^[+-]$/.test(cur)))) ++d; if (')]'.includes(c) || (c === '>' && d && /^[+-]?</.test(cur))) d = Math.max(0, d - 1);
    if (!d && /\s/.test(c)) { done(); continue; } if (!d && c === '|') { done(); out.push('|'); continue; } cur += c; }
  done(); return out;
};
/** a bar as a phrase says it: digits written together are a note each (0242), a . among them a rest and a _ the note before going on; (12) is the
 * one step 12 @param {string} text */
const spell = text => {
  let out = '', i = 0;
  while (i < text.length) {
    const rest = text.slice(i), open = !i || /[\s[\],<]/.test(text[i - 1]); let m;
    if (open && F && F.starts(text, i)) { let end = i; try { end = F.read(text, i).end; } catch (e) { out += rest; break; } if (end > i) { out += text.slice(i, end); i = end; continue; } }
    if (open && (m = /^\((-?\d+)\)/.exec(rest))) out += m[1] + ' ';
    else if ((m = /^(?:\([^()]*\)|[@*!]\s*\d*\.?\d+|[a-gA-G][#b♯♭]?-?\d)/.exec(rest))) out += m[0];
    else if ((m = /^(?:-?\d[#b]?|[._])+/.exec(rest))) out += (m[0].match(/-?\d[#b]?|[._]/g) || []).map(c => c === '.' ? '~' : c).join(' ') + ((/^\d$/.test(m[0]) && /[a-gA-G][#b♯♭]?$/.test(text.slice(0, i)) ? /^\[/ : /^[[a-gA-G]/).test(text.slice(i + m[0].length)) ? ' ' : '');
    else { m = [text[i]]; out += m[0]; }
    i += m[0].length;
  }
  return out;
};
const parse = (/** @type {string} */ text, /** @type {any} */ o) => PH.parseBar(spell(text), Object.assign({ mark: true, line: true }, o));
/** is this piece of a line a part? */
const partOf = (/** @type {string} */ piece) => { const m = /^\s*([A-Za-z][\w ,'-]*?)\s*:(?!:)([\s\S]*)$/.exec(piece); return m && !/^(?:let|say|def|if|for|while|repeat|return|use|test|expect|abc|write|append|alias)\b./.test(m[1]) ? { name: m[1].trim(), text: m[2] } : null; };
const pieces = (/** @type {string} */ text) => cut(String(text), c => c === ';').map(x => x.trim()).filter(Boolean);

// ============================================================ the words before the parts
/** @param {string} w @param {string[]} scales */
const keyOf = (w, scales) => {
  // (Eblu is e in the blues, Eb is e flat)
  const m = /^([A-G])(#|b(?!lu))?([a-z]*)$/.exec(w); if (!m) return null;
  const q = m[3].toUpperCase(), scale = NICK[m[3]] || (q.length > 2 ? scales.find(x => x.replace(/ /g, '').startsWith(q)) : ''); if (!scale) return null;
  return { key: (LETTER[m[1]] + (m[2] === '#' ? 1 : m[2] ? 11 : 0)) % 12, scale };
};
/** the song's own words, or null when one of them is none of these @param {string} text @param {string[]} scales */
const head = (text, scales) => {
  const h = /** @type {any} */ ({ n: 0 });
  for (const w of words(text)) {
    ++h.n; const k = h.scale ? null : keyOf(w, scales); let m;
    if (k) Object.assign(h, k);
    else if (/^\d+(\.\d+)?$/.test(w) && +w >= 20 && +w <= 400 && h.bpm == null) h.bpm = +w;
    else if ((m = /^(\d+)\/(2|4|8|16)$/.exec(w)) && +m[1] >= 1 && +m[1] <= 32) { h.num = +m[1]; h.den = +m[2]; }
    else if (/^(?:[A-Ha-h]\d*)+$/.test(w) && w.length > 1 && !h.form) h.form = [...w.matchAll(/([A-Ha-h])(\d*)/g)].flatMap(x => Array(Math.min(64, +(x[2] || 1))).fill(x[1]));
    else if (/^<.+>$/.test(w)) h.chords = w;
    else if ((m = /^([a-z]+)(\d+)$/.exec(w)) && Object.hasOwn(HEAD_SETS, m[1])) { const [lo, hi] = /** @type {any} */ (HEAD_SETS)[m[1]]; if (+m[2] < lo || +m[2] > hi) no(m[1] + ' goes from ' + lo + ' to ' + hi + '.', [w]); h[m[1]] = +m[2]; }
    else return null;
  }
  if (h.chords) h.harmony = harmony(h.chords, h.key || 0, h.scale || 'MAJOR');
  return h.n ? h : null;
};
// ============================================================ the harmony
/** a bar's chord: how many steps its root is over the key's, the kind it was given, and by how much each step of the scale is
 * raised in it (E in Am has g#). semi: in a scale that is no seven, how far the root is @typedef {{ by: number, name: string, q?: string, alt?: number[], semi?: number }} Chord */
/** the scale's steps as notes of the octave, from the key @param {number} key @param {string} scale */
const ladder = (key, scale) => PH.scaleOf(key, scale).map((/** @type {number} */ _, /** @type {number} */ i) => PH.stepBy(60 + key, i, key, scale) % 12);
/** a chord on a root @param {number} pc @param {string} letter the root's @param {number[] | null} tones over the root, null: as the key has them @param {number} key @param {string} scale @param {string} name @returns {Chord} */
const chordOn = (pc, letter, tones, key, scale, name) => {
  const whole = CHORDS[scale] || scale, l = ladder(key, whole), near = (/** @type {number} */ i) => (pc - l[i] + 18) % 12 - 6;
  let by = l.indexOf(pc);
  if (l.length !== 7 || CHORDS[scale]) {
    if (tones) no('The scale has ' + ladder(key, scale).length + ' notes, and there a chord only moves the parts. Write roots in small letters: <' + letter + '>. Chords with thirds of their own need a key of seven notes, such as ' + PH.name(key, key, scale).replace(/-?\d/, '').replace(/^./, (/** @type {string} */ c) => c.toUpperCase()) + 'm or ' + PH.name(key, key, scale).replace(/-?\d/, '').replace(/^./, (/** @type {string} */ c) => c.toUpperCase()) + 'mix.', [name]);
    if (by < 0 && !CHORDS[scale]) no(name + ' is not in the scale, which has ' + l.map(x => PH.name(x, key, scale).replace(/-?\d/, '')).join(' ') + '.', [name]);
    return { by: Math.max(0, by), name, semi: (pc - key + 12) % 12 };
  }
  // (a root that is not in the key: the step with its letter, raised or lowered)
  if (by < 0) by = l.findIndex((x, i) => Math.abs(near(i)) === 1 && PH.name(x, key, scale)[0] === letter); if (by < 0) by = l.findIndex((x, i) => Math.abs(near(i)) === 1);
  const alt = Array(7).fill(0), put = (/** @type {number} */ step, /** @type {number} */ over) => { const i = (by + step) % 7; alt[i] = (pc + over - l[i] + 126) % 12 - 6; };
  put(0, 0);
  if (tones) {
    const has = (/** @type {number[]} */ ...v) => v.find(x => tones.includes(x));
    if (tones.some(x => x % 1) || has(2, 3, 4, 5) === undefined) no(name + ' has no third that a part could play. Take it with one: ' + name[0] + ', ' + name[0] + 'm, ' + name[0] + 'sus4.', [name]);
    const fifth = has(7, 6, 8) ?? 7, dim7 = fifth === 6 && tones.includes(9); put(2, has(4, 3, 5, 2) ?? 4); put(4, fifth);
    const more = /** @type {[number, number | undefined][]} */ ([[6, has(10, 11) ?? (dim7 ? 9 : undefined)], [5, dim7 ? undefined : has(9, 21, 20)], [1, has(14, 13, 15)], [3, has(17, 18)]]); for (const [step, over] of more) if (over !== undefined) put(step, over);
  }
  return alt.some(Boolean) ? { by, name, alt } : { by, name };
};
/** <Am F C G>, <a f c g>, <0 5 3 4>, each for a bar, !2 for two @param {string} w @param {number} key @param {string} scale @returns {Chord[]} */
const harmony = (w, key, scale) => {
  const out = /** @type {Chord[]} */ ([]), Ch = /** @type {any} */ (root).S88Chords;
  for (const word of w.slice(1, -1).replace(/\|/g, ' ').trim().split(/\s+/)) {
    const m = /^(.*?)(?:[!@](\d+))?$/.exec(word) || [word, word], x = m[1], times = Math.min(256, +(m[2] || 1)); let these = /** @type {Chord[]} */ ([]);
    if (/^-?\d/.test(x)) these = steps('<' + x + '>', w).map(by => ({ by, name: String(by) }));
    else if (/^(?:[a-g][#b♯♭]?)+$/.test(x)) these = PH.parseBar(x, { key, scale, line: true }).map((/** @type {any} */ it, /** @type {number} */ _, /** @type {any[]} */ all) => { const nm = PH.name(it.node.n, key, scale).replace(/-?\d/, ''), one = all.length === 1; return chordOn(it.node.n % 12, one ? x[0] : nm[0], null, key, scale, one ? x : nm); });
    else {
      const c = /^([A-G])([#b♯♭]?)(.*)$/.exec(x);
      if (/^[Hh]/.test(x)) no('There is no h here. The note below c is b: B or Bm. B flat is Bb.', [x]);
      if (!c && /^[a-g]/.test(x)) no('"' + x + '" is no chord. A chord begins with a capital: ' + x[0].toUpperCase() + x.slice(1) + '. Small letters are roots alone, with the chord the key has there: <a f c g>.', [x]);
      if (!c) return no('"' + x + '" is no chord. A chord for each bar: <Am F C G>, roots alone <a f c g>, or steps <0 5 2 6>.', [x]);
      const slash = /^(.*)\/([A-G][#b]?)$/.exec(c[3]); if (slash && slash[1] !== '6') no(x + ' has a bass of its own. Write the chord, ' + x.slice(0, x.lastIndexOf('/')) + ', and that note in a bass part: bass:' + slash[2].toLowerCase() + '.', [x]);
      const kind = Ch && Ch.parseKind(c[3]); if (!kind) no('"' + x + '" is no chord that is known. After the letter stands nothing, m, 7, m7, maj7, dim, aug, sus4 or 6, and a space before the next chord: <Am F C7 G>.', [x]);
      const pc = (LETTER[c[1]] + (!c[2] ? 0 : /[#♯]/.test(c[2]) ? 1 : 11)) % 12; these = [Object.assign(chordOn(pc, c[1].toLowerCase(), root.S88.chordTones(kind), key, scale, x), { q: kind })];
    }
    for (let k = 0; k < times; ++k) out.push(...these);
  }
  return out;
};
/** a harmony in few letters, as it was written @param {Chord[]} h */
const harmonyText = h => { if (h.every(x => /^-?\d+$/.test(x.name))) return h.map(x => x.name).join(' '); const out = /** @type {string[]} */ ([]); for (let i = 0; i < h.length;) { let k = 1; while (h[i + k] && h[i + k].name === h[i].name) ++k; out.push(h[i].name + (k > 1 ? '!' + k : '')); i += k; } return '<' + out.join(' ') + '>'; };
/** a note that was written as a step, in a bar's chord @param {number} n @param {Chord} c @param {any} cx */
const inChord = (n, c, cx) => {
  if (CHORDS[cx.scale]) return n + (c.semi ?? PH.stepBy(60 + cx.key, c.by, cx.key, CHORDS[cx.scale]) - 60 - cx.key);
  const to = c.by ? PH.stepBy(n, c.by, cx.key, cx.scale) : n, i = c.alt ? ladder(cx.key, cx.scale).indexOf((to % 12 + 12) % 12) : -1; return i < 0 ? to : to + /** @type {number[]} */ (c.alt)[i];
};
/** <0 5!2 3@2 4>: a number a bar @param {string} w @param {string} whole @returns {number[]} */
function steps(w, whole) {
  const out = /** @type {number[]} */ ([]);
  for (const x of w.slice(1, -1).trim().split(/\s+/).flatMap(x => /^\d{2,}$/.test(x) ? x.split('') : x)) { const m = /^(-?\d+)(?:[!@](\d+))?$/.exec(x); if (!m) no('"' + x + '" is no step. ' + (whole[0] === '+' ? 'A move counts steps of the scale, a number for each bar: +<0 3 4 0>.' : 'A number for each bar: <0 5 3 4>, and <0!4 3> for four bars of 0.'), [whole]); else for (let k = 0; k < Math.min(256, +(m[2] || 1)); ++k) out.push(+m[1]); }
  return out;
}

// ============================================================ a rhythm: how hard each step is struck, 0 not at all
/** what stands after an x, ! or ^, or a pad's letter @param {string} w @param {string} whole @returns {{ at: (t: number) => number, long: number }} (long: its steps, 0 for one worked out) */
const rhythm = (w, whole) => {
  let m;
  if (/^[0-9A-F]+$/.test(w)) return { long: w.length * 4, at: t => parseInt(w[Math.floor(t / 4) % w.length], 16) >> (3 - t % 4) & 1 };
  if (/^[xX.|-]+$/.test(w)) { const r = w.replace(/\|/g, ''); return { long: r.length, at: t => ({ x: 1, X: 2 })[r[t % r.length]] || 0 }; }
  if ((m = /^\(\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(-?\d+)\s*)?\)$/.exec(w))) { const k = +m[1], n = +m[2]; if (n < 1 || n > 64 || k > n) no('(3,8) is 3 strokes over 8 sixteenths: no more strokes than places.', [whole]); const s = PH.spread(k, n, +(m[3] || 0)); return { long: n, at: t => +s[t % n] }; }
  if (/^\(.*\)$/.test(w) && F) { let r; try { r = F.read(w); } catch (e) { no(said(/** @type {Error} */ (e).message), [whole]); } if (r && r.end === w.length) return { long: 0, at: t => +!!(r.f(t, t) > 0) }; }
  return no('"' + whole + '" is no rhythm. Digits and capitals A to F, one a beat: ' + (whole[0] || 'x') + '8 on the beat, ' + (whole[0] || 'x') + 'A eighths. Or ' + (whole[0] || 'x') + '(3,8).', [whole]);
};
/** the reader of phrases speaks in capitals: said as a sentence */
const said = (/** @type {string} */ s) => { const t = s.replace(/^\(?([^\s]*t[^\s]*) IS/, '$1 is'); return (/^[A-Z ,()0-9'<>[\]-]{6}/.test(t) ? t[0] + t.slice(1).toLowerCase() : t).replace(/[^.]$/, '$&.'); };

// ============================================================ how & changes what it takes again
/** @typedef {{ back: number | null, by: number, inv: boolean, rev: boolean, times: number, set: boolean }} Again */
/** @param {string} w @returns {Again} */
const again = w => {
  const m = /^&(\d*\.?\d+)?((?:[+-]\d+|i|r)*)(?:\*(\d+))?$/.exec(w);
  if (!m) return no('"' + w + '" is not understood. & and bars, then steps up or down, i or r: &2, &2+4, &-1*3, &4r.', [w]);
  const by = [...m[2].matchAll(/[+-]\d+/g)].reduce((a, x) => a + +x[0], 0);
  return { back: m[1] == null ? null : +m[1], by, inv: m[2].includes('i'), rev: m[2].includes('r'), set: /[+-]/.test(m[2]), times: Math.max(1, Math.min(64, +(m[3] || 1))) };
};
/** @param {LNote[]} ns (from step 0) @param {Again} g @param {number} k how many times over @param {number} span @param {any} o @returns {LNote[]} */
const changed = (ns, g, k, span, o) => {
  let out = ns; if (g.inv && k % 2) out = PH.invert(out, o.key, o.scale); if (g.rev && k % 2) out = PH.retro(out, 0, span).sort((/** @type {LNote} */ a, /** @type {LNote} */ b) => a.s - b.s);
  return g.by ? out.map(x => Object.assign({}, x, { n: PH.stepBy(x.n, g.by * k, o.key, o.scale) })) : out;
};

// ============================================================ a part's words
/** @typedef {{ bars: ({ text: string } | { again: Again })[], x?: any, acc?: any, slide?: any, plus: any[], voices: Again[], own: number, whole: Again | null, pads: { k: number, r: any }[] | null, every: { n: number, how?: Again, q?: any, ring?: boolean }[] }} Section */
/** @param {string} text @param {boolean} drums @param {any} o @param {Section | null} before @param {Record<string, number[]>} sets @returns {Section} */
const section = (text, drums, o, before, sets) => {
  const q = /** @type {Section} */ ({ bars: [], x: before?.x, acc: before?.acc, slide: before?.slide, plus: [], voices: [], own: 1, whole: null, pads: drums ? [] : null, every: [] });
  const ws = words(text.replace(/([\d\]>)#♯♭a-gA-G_])x(?=[0-9A-F(])/g, '$1 x')); let bar = /** @type {string[]} */ ([]), ref = /** @type {Again | null} */ (null), any = false; const plus = /** @type {any[]} */ ([]), voices = /** @type {Again[]} */ ([]);
  const close = () => { if (ref) { for (let k = 0; k < ref.times; ++k) q.bars.push({ again: Object.assign({}, ref) }); if (bar.length) no('A bar that begins with & is that bar again: nothing stands beside it but a |. Write ' + '| &+1 | ' + bar.join(' ') + '.', [bar[0]]); } else q.bars.push({ text: bar.join(' ') }); bar = []; ref = null; };
  for (let i = 0; i < ws.length; ++i) {
    const w = ws[i]; let m;
    // (%4 and a word: that word in every fourth bar only)
    if ((m = /^%(\d+)(.*)$/.exec(w))) { const n = +m[1], v = m[2] || ws[++i] || '', move = v.replace(/\+-/g, '-'); if (!n || !v || '|&%/'.includes(v[0])) no('"' + w + '" needs a word after it, for every ' + (n || 4) + 'th bar: %4[g f e] other notes, %4+2 moved, %4i upside down, %4_ lets it ring, %4. rests.', [w]);
      if (!drums && /^(?:[+-]\d+|i|r)+$/.test(move)) q.every.push({ n, how: again('&' + move) }); else if (!drums && /^_+$/.test(v)) q.every.push({ n, ring: true });
      else { if (/^[a-z]+-?\d/.test(v) && Object.hasOwn(SETS, v.replace(/-?\d.*$/, ''))) no(v + ' holds for the whole song. After %' + n + ' stands notes, a rhythm or a move: %4[g f e], %4xF, %4+2.', [w]); const own = section(v, drums, o, null, {}); if (!own.x && !own.acc && !own.slide && !own.pads && !own.plus.length && !own.bars.some(b => /** @type {any} */ (b).text)) no('"' + v + '" cannot stand after %' + n + '. Notes can, a rhythm or a move: %4[g f e], %4xF, %4+2.', [w]); q.every.push({ n, q: own }); }
      continue; }
    if (w === '|') { if (!drums) close(); any = true; continue; }
    if ((m = /^([a-z]+?)(-?\d+(?:\.\d+)?(?:\.\.-?\d+(?:\.\d+)?)*)$/.exec(w)) && Object.hasOwn(SETS, m[1])) {
      const [lo, hi] = /** @type {any} */ (SETS)[m[1]], v = m[2].split('..').map(Number); if (v.some(x => x < lo || x > hi)) no(m[1] + ' goes from ' + lo + ' to ' + hi + '.', [w]); if (v.length > 1 && !CURVES.has(m[1])) no(m[1] + ' is one number for the whole song: ' + m[1] + v[0] + '.', [w]); sets[m[1]] = v; continue; }
    if (/^x([0-9A-F(]|[xX.|-]*$)/.test(w) && w.length > 1) { q.x = rhythm(/^x[0-9A-F(]/.test(w) ? w.slice(1) : w, w); continue; }
    if (!drums && /^[X.-]*[xX][xX.|-]+$/.test(w)) { q.x = rhythm(w, w); continue; }
    if (w === 'plain') { sets.plain = [1]; continue; } // (played as written: none of PLAYED WITH OTHERS below)
    if (w === 'stay') { sets.stay = [1]; continue; } // (the harmony does not move it)
    if (/^![0-9A-F(]/.test(w)) { q.acc = rhythm(w.slice(1), w); continue; }
    if (/^\^[0-9A-F(]/.test(w)) { q.slide = rhythm(w.slice(1), w); continue; }
    if (w[0] === '+' && !drums) { const v = w.slice(1);
      if (/^-?\d+$/.test(v)) plus.push({ at: () => +v }); else if (/^<.*>$/.test(v)) { const l = steps(v, w); plus.push({ at: (/** @type {number} */ t, /** @type {number} */ b) => l[b % l.length], long: l.length }); }
      else { let r; try { r = F.read(v); } catch (e) { no(said(/** @type {Error} */ (e).message), [w]); } if (!r || r.end < v.length) no('"' + w + '" is no move. +2 is two steps up, +-2 down, +<0 3> bar by bar, +t/16 worked out.', [w]); plus.push({ at: (/** @type {number} */ t) => Math.floor(r.f(t, t) || 0) }); }
      continue; }
    if (w[0] === '&') { const g = again(w);
      if (drums) { if (ws.length > 1) no('In the drums, / & is the section before again, and stands alone.', [w]); q.whole = g; } else if (!bar.length && !ref && (i === 0 || ws[i - 1] === '|')) { ref = g; if (g.back !== null && g.back % 1) no('Whole bars back: &2.', [w]); } else voices.push(g);
      any = true; continue; }
    if (drums) { any = true; if (/^[~.]$/.test(w)) continue;
      const long = PAD_NAMES.find(p => w.toLowerCase().startsWith(p)), k = long ? PAD_NAMES.indexOf(long) : PADS.indexOf(w[0].toLowerCase()), rest = long ? w.slice(long.length) : w.slice(1);
      if (k < 0) no('"' + w + '" is no drum. A pad and its rhythm: k8 is a kick on each beat, h2 a hat between, c08 a clap on two and four. The pads: ' + PAD_NAMES.map(p => p[0] + ' ' + p).join(', ') + '.', [w]);
      if (!rest && !ws[i + 1]) no('"' + w + '" needs a rhythm: ' + PADS[k] + '8 on each beat, ' + PADS[k] + '(3,8) spread.', [w]);
      /** @type {any} */ (q.pads).push({ k, r: rhythm(rest || ws[++i], w) }); continue; }
    if (/^[x!^][A-Za-z0-9]/.test(w)) rhythm(w.slice(1), w);
    any = true; bar.push(w);
  }
  if (!drums) close();
  if (!q.every.length && before) q.every = before.every;
  if (!any && before) return Object.assign(q, { bars: before.bars, plus: plus.length ? plus : before.plus, voices: voices.length ? voices : before.voices, own: before.own, pads: before.pads, whole: before.whole });
  q.plus = plus.length ? plus : before ? before.plus : []; q.voices = voices.length ? voices : before ? before.voices : [];
  const one = q.bars[0]; if (!drums && q.bars.length === 1 && 'again' in one) { if (!before) no('& takes again what stands before it, and here nothing does. Write the music first: c e g | &+1.', [ws.find(w => w[0] === '&') || '']); q.whole = one.again; }
  if (!drums && !before && 'again' in one) no('& takes again what stands before it, and here nothing does. Write the music first: c e g | &+1.', [ws.find(w => w[0] === '&') || '']);
  return q;
};
const gcd = (/** @type {number} */ a, /** @type {number} */ b) => { while (b) [a, b] = [b, a % b]; return a; }, lcm = (/** @type {number} */ a, /** @type {number} */ b) => a / gcd(a, b) * b;
/** how many bars < > takes to come round @param {any[]} items @returns {number} */
const turns = items => items.reduce((a, it) => { const nd = it.node; return Math.max(a, nd.k === 'alt' ? nd.items.length * turns(nd.items) : nd.k === 'seq' ? turns(nd.items) : nd.k === 'stack' ? Math.max(...nd.seqs.map(turns)) : 1); }, 1);
/** the words of a bar, one a stroke: groups opened, copies made @param {any[]} items @returns {any[]} */
const flat = items => items.flatMap(it => { const one = it.node.k === 'seq' ? flat(it.node.items) : [{ node: it.node, w: Math.max(1, Math.round(it.w)) }]; const k = it.eu ? it.eu[0] : it.times; return Array.from({ length: k }, () => one).flat(); });

/** the octave a part's names begin in, the same in every key: that of the first c its sound has @param {any} sound @param {Record<string, number[]>} sets */
const own = (sound, sets) => Math.floor((sound.low + 11) / 12) - 1 + (sets.oct || [0])[0];
/** a section's music as notes from its first step, S bars long @param {any} part @param {number} qi @param {number} S @param {any} o @returns {LNote[]} */
const play = (part, qi, S, o) => {
  const q = /** @type {Section} */ (part.sections[qi]), B = o.bar, T = S * B, low = part.sound;
  /** the words that hold only in this bar. More bars than the section has are counted in the song @param {number} b */
  const only = b => q.every.filter(e => ((e.n > S ? (o.from || 0) : 0) + b + 1) % e.n === 0);
  if (q.pads) {
    if (q.whole && qi) return play(part, Math.max(0, qi - (q.whole.back || 1)), S, o);
    const out = /** @type {LNote[]} */ ([]), hit = new Map();
    for (let b = 0; b < S; ++b) { let pads = q.pads; for (const e of only(b)) pads = e.q.pads.length ? pads.filter(x => !e.q.pads.some((/** @type {any} */ y) => y.k === x.k)).concat(e.q.pads) : [];
      for (const { k, r } of pads) for (let t = b * B; t < b * B + B; ++t) { const h = r.at(t); if (!h) continue; const v = HITS[k][t % 4 === 0 ? 0 : t % 2 ? 2 : 1], loud = h > 1 || (q.acc && q.acc.at(t)); hit.set(t + ':' + k, { s: t, n: k, l: 1, v: loud ? Math.min(127, v + 18) : v, ...(loud ? { a: 1 } : {}) }); } }
    out.push(...hit.values()); return out.sort((a, b) => a.s - b.s || a.n - b.n);
  }
  if (q.whole) { const src = Math.max(0, qi - (q.whole.back || 1)); return changed(play(part, src, S, o), q.whole, 1, T, o); }
  const oct = Math.floor((low.low + 11 - o.key) / 12) - 1 + ((part.sets.oct || [0])[0]), nb = q.bars.length;
  const parsed = /** @type {any[]} */ ([]), first = own(low, part.sets); let last = first, on = false;
  // (a number after a name carries on from bar to bar. Steps count from the part's own octave)
  const readBar = (/** @type {any} */ b, from = last, after = on) => { const end = /** @type {any} */ ({}); let items; try { items = parse(b.text, { after, lead: true, oct: from, home: oct, key: o.key, scale: o.scale, end }); } catch (e) { const x = /** @type {any} */ (e); return fails(b.text, x); } last = end.oct; on = end.on; return items; };
  for (const b of q.bars) { parsed.push('again' in b ? null : readBar(b)); if ('again' in b) on = true; }
  /** @type {LNote[][]} */ const bars = []; let turn = 0, stroke = 0, held = /** @type {LNote[]} */ ([]);
  for (let b = 0; b < S; ++b) {
    const def = q.bars[b % nb], t0 = b * B, now = only(b), other = now.filter(e => e.q && e.q.bars.some((/** @type {any} */ x) => x.text)).pop(), beat = now.reduce((a, e) => e.q?.x || a, q.x); let ns = /** @type {LNote[]} */ ([]);
    if (now.some(e => e.ring)) { for (const x of q.x ? [] : bars.flatMap((l, k) => l.filter(x => k * B + x.s + x.l >= t0 - .01))) x.l += B; bars.push([]); continue; }
    if ('again' in def && !other) { const g = def.again, from = b - (g.back || 1); if (from < 0 && !qi && b < nb) no('&' + (g.back || '') + ' looks ' + (g.back || 1) + (g.back === 1 || !g.back ? ' bar' : ' bars') + ' back, and only ' + b + (b === 1 ? ' stands' : ' stand') + ' before it.', ['&' + (g.back || '')]); const src = from >= 0 ? bars[from] : qi || part.sections.length > 1 ? play(part, Math.max(0, qi - 1), S, o).filter(x => x.s >= T + from * B && x.s < T + (from + 1) * B).map(x => Object.assign({}, x, { s: x.s - T - from * B })) : []; ns = changed(src, g, 1, B, o).map(x => Object.assign({}, x)); held = []; bars.push(ns); continue; }
    const items = other ? readBar(other.q.bars[0], first, true) : parsed[b % nb], c = Math.floor(b / nb); const kept = turn; if (nb === 1 && !b || nb > 1 || other) turn = 0;
    if (!beat) { const r = PH.play(items, t0, B, c); ns = r.filter((/** @type {any} */ x) => !x.tie).map((/** @type {LNote} */ x) => ({ s: x.s, n: x.n, l: x.l, ...(x.f ? { f: 1 } : {}) })); held = []; const tie = r.find((/** @type {any} */ x) => x.tie); if (tie) bars.forEach((l, k) => { for (const x of l) if (Math.abs(k * B + x.s + x.l - t0) < .01) x.l += tie.l; }); }
    else {
      const fl = flat(items);
      for (let t = 0; t < B; ++t) {
        if (!beat.at(t0 + t)) continue; const hard = beat.at(t0 + t) > 1; for (const x of held) x.l = Math.max(x.l, 0); const n0 = stroke++;
        // (a note sounds until the next stroke; one held by _ or @ through the strokes it takes)
        for (const x of held) if (!(/** @type {any} */ (x).more)) x.l = t0 + t - /** @type {any} */ (x).t;
        const going = held.filter(x => /** @type {any} */ (x).more > 0); if (going.length) { for (const x of going) --/** @type {any} */ (x).more; held = going; continue; }
        const before = held; held = []; if (!fl.length) continue; const it = fl[turn++ % fl.length];
        if (it.node.k === 'tie') { held = before; for (const x of held) /** @type {any} */ (x).more = it.w - 1; continue; }
        for (const k of keysOf(it.node, c, t0 + t, n0)) { const x = /** @type {any} */ ({ s: t, ...k, l: B - t, t: t0 + t, more: it.w - 1, ...(hard ? { a: 1 } : {}) }); ns.push(x); held.push(x); }
      }
    }
    if (other) turn = kept;
    bars.push(ns);
  }
  if (held.length && q.x) { let t = T; while (t < T + 256 && !q.x.at(t)) ++t; for (const x of held) x.l = t - /** @type {any} */ (x).t; }
  // (one that lasts past its bar without a stroke there: to the next note)
  const out = bars.flatMap((ns, b) => ns.map(x => ({ s: b * B + x.s, n: x.n, l: x.l, ...(x.a ? { a: 1 } : {}), ...(x.f ? { f: 1 } : {}) })));
  for (let b = 0; b < S; ++b) for (const e of only(b)) if (e.how) { const at = b * B, mine = out.filter(x => x.s >= at && x.s < at + B); for (const x of mine) out.splice(out.indexOf(x), 1); out.push(...changed(mine.map(x => Object.assign(x, { s: x.s - at })), e.how, 1, B, o).map(x => Object.assign({}, x, { s: x.s + at }))); }
  for (const x of out) { let by = 0; for (const p of only(Math.floor(x.s / B)).flatMap(e => e.q ? e.q.plus : []).concat(q.plus)) by += p.at(x.s, Math.floor(x.s / B)); if (by) x.n = PH.stepBy(x.n, by, o.key, o.scale); }
  const seen = new Set(), done = out.filter(x => { const id = x.s + ':' + x.n; if (seen.has(id)) return false; seen.add(id); return true; }).sort((a, b) => a.s - b.s || a.n - b.n);
  for (const x of done) { const now = only(Math.floor(x.s / B)), acc = now.reduce((a, e) => e.q?.acc || a, q.acc), slide = now.reduce((a, e) => e.q?.slide || a, q.slide); if (acc && acc.at(x.s)) /** @type {any} */ (x).a = 1; if (slide && slide.at(x.s) && x.s) /** @type {any} */ (x).g = 1; }
  return done;
};
/** what a word gives at a stroke @param {any} nd @param {number} c @param {number} t @param {number} n @returns {{ n: number, f?: number }[]} */
const keysOf = (nd, c, t, n) => nd.k === 'note' ? [nd.f ? { n: nd.n, f: 1 } : { n: nd.n }] : nd.k === 'fn' ? [PH.valueAt(nd, t, n)].filter(x => x >= 0).map(x => ({ n: x })) : nd.k === 'alt' && nd.items.length ? keysOf(nd.items[c % nd.items.length].node, Math.floor(c / nd.items.length), t, n) : nd.k === 'stack' ? nd.seqs.flatMap((/** @type {any[]} */ s) => flat(s).slice(0, 1).flatMap(x => keysOf(x.node, c, t, n))) : nd.k === 'seq' && nd.items.length ? keysOf(nd.items[0].node, c, t, n) : [];
/** a flat that the key has not, written as a word: it is two notes, and how to have the flat. Said, not refused @param {string} text @param {any} cx @returns {string[]} */
const noFlat = (text, cx) => {
  for (const [, w, l] of text.matchAll(/(?<![a-gA-G#♯♭\d_.~-])(([a-gA-G])b(?:-?\d)?)(?![a-gA-G#♯♭\d_.~-])/g)) {
    const its = parse(w, { key: cx.key, scale: cx.scale, after: true }); if (its.length < 2) continue;
    return ['"' + w + '" is ' + (l.toLowerCase() === 'b' ? 'b twice' : l.toLowerCase() + ' and then b') + ', since this key has no ' + l.toLowerCase() + ' flat. For that note write ' + PH.name(its[0].node.n - 1, 0, 'MAJOR').replace(/-?\d/, '') + '.'];
  }
  return [];
};
/** the slip that is easiest to make with names: b after c5 is b5, a seventh up, where the b beside it was meant. Said, not refused @param {Section} q @param {any} p @param {any} cx @returns {string[]} */
const jump = (q, p, cx) => {
  let oct = own(p.sound, p.sets), was = /** @type {any} */ (null);
  for (const b of q.bars) { if ('again' in b) continue; const end = /** @type {any} */ ({}); let its; try { its = parse(b.text, { after: true, lead: true, oct, key: cx.key, scale: cx.scale, end }); } catch (e) { return []; } oct = end.oct;
    for (const it of flat(its)) { const nd = it.node; if (nd.k !== 'note' || !nd.f) { if (nd.k !== 'rest' && nd.k !== 'tie') was = null; continue; }
      if (was && !nd.o && Math.abs(nd.n - was.n) > 9) { const nm = (/** @type {number} */ n) => PH.name(n, cx.key, cx.scale), up = nd.n > was.n; return [nm(nd.n).replace(/-?\d/, '') + ' after ' + nm(was.n) + ' is ' + nm(nd.n) + ', a seventh ' + (up ? 'up' : 'down') + ': a number carries on. For the one beside it write ' + nm(nd.n + (up ? -12 : 12)) + '.']; }
      was = nd; } }
  return [];
};
/** a word that is no music: which, and what would have been @returns {never} */
const fails = (/** @type {string} */ text, /** @type {any} */ e) => {
  const m = /NOT A NOTE: (\S+)/.exec(e.message), w = m ? (text.split(/[\s|[\],<>]+/).find(x => x.endsWith(m[1])) || m[1]).toLowerCase() : '';
  if (m && w[0] === 'h') no('There is no h here. The note below c is b. B flat is bb where the key has it, else a#.', [w]);
  if (/OFF THE KEYBOARD/.test(e.message)) no('A note goes off the keyboard, which has c-1 to g9. The middle c is c4. In: ' + text, [text]);
  if (m) no('"' + w + '" is no note. Notes are a to g (c4 d f#), steps of the scale are numbers (0 2 4), a rest is a dot' + (/^x?[0-9a-f]+$/.test(w) ? ', a rhythm has capitals (x' + w.replace(/^x/, '').toUpperCase() + ')' : /^[a-z]+\d/.test(w) ? '. The settings are ' + Object.keys(SETS).join(' ') : '') + '.', [w]);
  return no(said(e.message) + (/OFF THE KEYBOARD|WITH NO|WANTED/.test(e.message) && text ? ' In: ' + text : ''), [text]);
};

// ============================================================ the whole line
/** @param {string} text @param {any} o what: { scales, sound(name) -> { low, kit, gate, fold, swing, ... } or throws, song: for parts alone, the song they go in: { key, scale, bar, insts, unit } } @returns {any} */
const read = (text, o) => {
  const ps = pieces(text), first = ps.length ? partOf(ps[0]) : null, scales = o.scales || Object.keys(PH.SCALES);
  try {
    const h = first ? null : ps.length ? head(ps[0], scales) : null;
    const ws = first || h ? [] : words(ps[0] || ''), odd = ws.find(w => /^[a-g][#b]?\d$/.test(w)) || ws.find((w, i) => { try { return !head(ws.slice(0, i + 1).join(' '), scales); } catch (e) { return false; } }) || '';
    if (/^[a-g][#b]?\d?$/.test(odd)) no('"' + odd + '" is a note, and notes stand in a part: the name of a sound, a colon, then its music. ' + ps[0].slice(0, ps[0].indexOf(odd)).trim() + '; piano: ' + odd + ' ...', [odd]);
    if (!first && !h) no('"' + odd + '" is neither a part nor a word of the song. A song begins with its key and tempo, then its parts: Am 126; bass: a c d x8; drums: k8 h2.', [odd]);
    const parts = ps.slice(first ? 0 : 1).map(p => { const q = partOf(p); if (!q) return no('"' + p + '" has no name. A part is a sound, a colon and its music: bass: a c d x8.', [p]); return q; });
    if (h && !parts.length) return { ok: true, head: h, tracks: [], sections: [] };
    const cx = h ? { key: h.key || 0, scale: h.scale || 'MAJOR', num: h.num || 4, den: h.den || 4, bar: (h.num || 4) * 16 / (h.den || 4) } : o.song, unit = cx.bar % 16 ? 16 / gcd(cx.bar, 16) : 1;
    const made = parts.map(p => {
      const names = p.name.split(',').map(x => x.trim()), sounds = names.map(x => o.sound(x)), sound = sounds[0], sets = /** @type {Record<string, number[]>} */ ({}), sections = /** @type {Section[]} */ ([]);
      for (const s of cut(p.text, (c, i) => c === '/' && /^$|\s/.test(p.text[i - 1] || '') && /^$|\s/.test(p.text[i + 1] || ''))) sections.push(section(s, !!sound.kit, cx, sections[sections.length - 1] || null, sets));
      for (const q of sections) if (q.pads) { q.own = Math.ceil(Math.max(1, ...q.pads.map(x => x.r.long)) / cx.bar); } else {
        const alt = q.bars.reduce((a, b) => { if ('again' in b) return a; let it; try { it = parse(b.text.replace(/^[\s_]+/, x => x.replace(/_/g, '.')), { oct: 4, key: cx.key, scale: cx.scale }); } catch (e) { return a; } return Math.max(a, turns(it)); }, 1);
        q.own = Math.max(q.bars.length * alt, ...q.plus.map(x => x.long || 1), ...[q.x, q.acc, q.slide].map(r => r ? Math.ceil(r.long / cx.bar) : 1)); }
      for (const q of sections) for (const e of q.every) { const all = lcm(q.own, e.n); if (all <= 16 && all * cx.bar <= 256) q.own = all; }
      for (let i = 0; i < sections.length; ++i) if (sections[i].whole && i) sections[i].own = sections[i - 1].own;
      if (sounds.length > 1 && sounds.some(x => x.kit)) no('A comma gives each voice its sound, and drums have no voices: a part for each.', [p.name]);
      return { name: p.name, names, sounds, text: p.text.trim(), sound, sets, sections, long: 0 };
    });
    // the sections, in the song's order: how long each is
    let insts = /** @type {any[]} */ ([]), at = 0;
    if (h) {
      const long = (/** @type {number} */ q) => { const own = Math.max(...made.map(p => p.sections[q % p.sections.length].own), h.harmony ? h.harmony.length : 1), least = h.bars || Math.max(8, own); let n = own; while (n < least) n += own; while (n % unit) ++n; if (n * cx.bar > 256) no('A section holds ' + Math.floor(256 / cx.bar) + ' bars at most, and this one has ' + n + '. Put a / where its second half begins, and AB before the parts.', ['']); return n; };
      for (const c of h.form || ['A']) { const q = c.toUpperCase().charCodeAt(0) - 65, bars = long(q); insts.push({ name: c, q, still: c !== c.toUpperCase(), bars, at, harmony: h.harmony || null }); at += bars; }
      if (insts.length > 64) no('A song has 64 sections at most.', ['']);
      const late = Math.max(0, ...made.flatMap(p => p.sections.flatMap(s => s.voices.map(v => (v.back || 0) * v.times)))); if (late) { const bars = Math.min(Math.floor(256 / cx.bar / unit) * unit, Math.ceil(late / unit) * unit); insts.push({ name: 'END', q: 0, still: true, tail: true, bars, at, harmony: h.harmony || null }); at += bars; }
    } else { insts = cx.insts; at = insts.reduce((a, x) => Math.max(a, x.at + x.bars), 0); }
    const B = cx.bar, tracks = /** @type {any[]} */ (made.flatMap(p => {
      const [from, to] = [(p.sets.in || [1])[0] - 1, (p.sets.in || [1, 999])[1] || 999];
      /** the part from the song's start, no harmony on it yet */ const whole = /** @type {LNote[]} */ ([]), kept = new Map();
      insts.forEach((x, k) => { if (x.tail || k < Math.floor(from) || k >= to || (x.still && p.sound.kit)) return; const q = x.q % p.sections.length, id = q + ':' + x.bars + ':' + (p.sections[q].every.some(e => e.n > x.bars) ? x.at : ''); if (!kept.has(id)) kept.set(id, play(p, q, x.bars, Object.assign({}, cx, { from: x.at }))); const first = k === Math.floor(from) ? Math.round((from % 1) * x.bars * B) : 0; for (const n of kept.get(id)) if (n.s >= first) whole.push(Object.assign({}, n, { s: n.s + x.at * B })); });
      const vs = (p.sections.find(s => s.voices.length) || p.sections[0]).voices, lines = /** @type {{ late: number, ns: LNote[] }[]} */ ([{ late: 0, ns: whole }]);
      for (const g of vs) for (let k = 1; k <= g.times; ++k) {
        let ns = /** @type {LNote[]} */ ([]); for (const x of insts) { const a = x.at * B, z = a + x.bars * B; ns = ns.concat(changed(whole.filter(n => n.s >= a && n.s < z).map(n => Object.assign({}, n, { s: n.s - a })), g, k, z - a, cx).map(n => Object.assign({}, n, { s: n.s + a }))); }
        const late = Math.round((g.back || 0) * k * B); if (late) {
          // (a round's voices, each in an octave of its own where nothing says where they go)
          const all = whole.map(n => n.n), by = late < B || g.set || p.names.length > 1 || p.sets.plain ? 0 : [0, -12, 12, -24][(lines.length) % 4], shift = Math.max(...all) + by <= 100 && Math.min(...all) + by >= 36 ? by : 0;
          lines.push({ late, ns: ns.map(n => Object.assign({}, n, { s: n.s + late, n: n.n + shift })).filter(n => n.s < at * B) }); } else lines[0].ns = lines[0].ns.concat(ns);
      }
      // (more sounds than voices: the first voice again, each where it is at home)
      const home = (/** @type {any} */ x) => Math.floor((x.low + 11 - cx.key) / 12) * 12; for (let v = lines.length; v < p.sounds.length; ++v) lines.push({ late: 0, ns: whole.map(n => Object.assign({}, n, { n: n.n + home(p.sounds[v]) - home(p.sound) })) });
      return lines.map((l, v) => {
        const sound = p.sounds[v % p.sounds.length], nm = p.names[v % p.names.length], again = Math.floor(v / p.names.length), ns = finish(l.ns, Object.assign({}, p, { sound }), cx, insts), secs = insts.map(x => ns.filter(n => n.s >= x.at * B && n.s < (x.at + x.bars) * B).map(n => Object.assign({}, n, { s: n.s - x.at * B, l: Math.min(n.l, (x.at + x.bars) * B - n.s) })));
        const poly = ns.some((n, i) => i && ns[i - 1].s === n.s);
        return { name: nm + (again ? ' ' + (again + 1) : ''), all: p.name, of: p, role: '', ride: null, voice: v, voices: lines.length, late: l.late, sound, sets: p.sets, poly, secs: secs.map(x => fold(x, B)), text: p.text };
      });
    }));
    if (h) { roles(tracks); for (const p of made) if (!p.sets.plain && !p.sets.vol) entries(tracks.filter(t => t.of === p), insts, B);
      const tune = tracks.find(t => t.role === 'tune') || tracks.filter(t => t.role === 'equal').sort((a, b) => b.secs[0].notes.length - a.secs[0].notes.length)[0]; if (tune && tune.voices === 1 && tracks.length > 1 && !tune.sets.plain) { const up = octave(tune, insts); if (up) tracks.splice(tracks.indexOf(tune) + 1, 0, up); } }
    for (const t of tracks) for (const x of t.secs) struck(x.notes, t, cx);
    if (tracks.length > 32) no('A song has 32 tracks at most.', ['']);
    if (!tracks.some(t => t.secs.some((/** @type {any} */ s) => s.notes.length))) no('That makes no sound: it is all rests.', ['']);
    return { ok: true, hint: [...(h && h.harmony ? noFlat((/<.*>/.exec(ps[0] || '') || [''])[0], cx) : []), ...made.flatMap(p => p.sound.kit ? [] : noFlat(p.text, cx)), ...made.flatMap(p => p.sound.kit ? [] : p.sections.flatMap(q => jump(q, p, cx)))][0] || '', head: h, cx, sections: insts, bars: at, tracks, unit };
  } catch (e) {
    const x = /** @type {any} */ (e); if (x.word === undefined) { if (!/OFF THE KEYBOARD/.test(x.message)) throw e; const m = /^(\S+) IS (-?\d+) AT STEP (\d+)/.exec(x.message); if (!m) throw e; x.word = m[1]; x.message = m[1] + ' is ' + m[2] + ' at step ' + m[3] + ', off the keyboard. Keep it inside: (' + m[1] + ')%8.'; }
    const at = x.word ? String(text).indexOf(x.word) : -1; return { ok: false, error: x.message, word: x.word, at, tracks: [], sections: [] };
  }
};
/** the harmony put under it, the loudness of its place in the bar, how much of each length sounds @param {LNote[]} ns @param {any} p @param {any} cx @param {any[]} insts */
const finish = (ns, p, cx, insts) => {
  const B = cx.bar, kit = p.sound.kit, gate = (p.sets.gate || [p.sound.gate || 100])[0] / 100; ns = ns.slice().sort((a, b) => a.s - b.s || a.n - b.n);
  if (kit) return ns;
  const out = /** @type {LNote[]} */ ([]);
  for (const n0 of ns) { const n = Object.assign({}, n0), x = insts.find(y => n.s >= y.at * B && n.s < (y.at + y.bars) * B); if (!x) continue;
    if (x.harmony && !p.sets.stay && !n.f) n.n = inChord(n.n, x.harmony[(Math.floor(n.s / B) - x.at) % x.harmony.length], cx);
    if (p.sound.fold && !n.f) { const lo = p.sound.low + 12 * (p.sets.oct || [0])[0]; n.n = lo + ((n.n - lo) % 12 + 12) % 12; }
    if (n.n < 0 || n.n > 127) no('The ' + p.name + ' goes off the keyboard at bar ' + (Math.floor(n.s / B) + 1) + '. Move it: oct-1, or oct1.', [p.name]);
    delete n.f; out.push(n); }
  const starts = [...new Set(out.map(n => n.s))].sort((a, b) => a - b), slid = new Set(out.filter(n => n.g).map(n => n.s));
  for (const n of out) { const next = starts.find(s => s > n.s); const legato = next !== undefined && slid.has(next); if (legato) n.l = Math.max(1, next - n.s); else n.l = Math.max(0.1, Math.round(n.l * gate * 100) / 100); }
  return out;
};
// ============================================================ played with others: what a player adds without being asked
/** how hard a place in the bar is struck: the first beat most, a waltz's second and third light @param {number} t @param {any} cx */
const strength = (t, cx) => {
  const beat = 16 / cx.den, i = t / beat; if (i % 1) return t % 2 ? 76 : 84; if (!i) return 106;
  return cx.den === 8 && cx.num % 3 === 0 ? (i % 3 ? 82 : 98) : cx.num === 3 ? [106, 84, 88][i] : cx.num === 4 ? [106, 90, 98, 88][i] : 90;
};
/** a number from -4 to 4, the same each time for the same place and part @param {string} name @param {number} at */
const uneven = (name, at) => { let h = 2166136261 ^ at * 7919; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ h >>> 15) >>> 0) % 9 - 4; };
/** each note of a section as hard as its place, its height and its hand say, and no two in a row alike. It comes round every four bars @param {LNote[]} ns @param {any} t @param {any} cx */
const struck = (ns, t, cx) => {
  const B = cx.bar, kit = !!t.sound.kit, mean = ns.reduce((a, n) => a + n.n, 0) / (ns.length || 1), was = new Map(), plain = !!t.sets.plain;
  for (let i = ns.length - 1; i >= 0; --i) { const n = ns[i], hand = kit ? n.n : 0, top = kit || !ns[i + 1] || ns[i + 1].s !== n.s; let v = kit ? /** @type {number} */ (n.v) : (t.role === 'equal' ? 94 : strength(n.s % B, cx)) + (n.a ? 18 : 0);
    if (!plain) { v += uneven(t.name + hand, n.s % (4 * B)) + (t.role === 'tune' ? Math.max(-6, Math.min(6, Math.round((n.n - mean) * 0.6))) : 0); v = Math.min(127, v); if (top && was.get(hand) === v) v -= 3; if (!top) v -= 8; else was.set(hand, v); }
    n.v = Math.max(1, Math.min(127, v)); }
};
/** which part is the tune and which stand behind it: the highest single line is the tune, a single line far under it the bass @param {any[]} tracks */
const roles = tracks => {
  const pitched = tracks.filter(t => !t.sound.kit).map(t => { const ns = t.secs.flatMap((/** @type {any} */ x) => x.notes); return { t, ns, kinds: new Set(ns.map((/** @type {LNote} */ n) => n.n)).size, mean: ns.reduce((/** @type {number} */ a, /** @type {LNote} */ n) => a + n.n, 0) / (ns.length || 1) }; }).filter(x => x.ns.length);
  const voiced = pitched.filter(x => x.t.voices > 1), lines = pitched.filter(x => !x.t.poly && x.kinds > 2 && x.t.sound.low > 40).sort((a, b) => b.mean - a.mean), tune = voiced.length ? voiced : lines.slice(0, 1);
  if (!tune.length || tune.length === pitched.length) { for (const x of tune) x.t.role = 'tune'; return; }
  // (lines in the same range fill each other's gaps, as in a gamelan: all of one weight, and none is the tune)
  const near = voiced.length ? [] : lines.filter(x => tune[0].mean - x.mean < 5); if (near.length > 1) tune.splice(0, 1, ...near);
  const low = Math.min(...tune.map(x => x.mean)); for (const x of pitched) x.t.role = near.length > 1 && near.includes(x) ? 'equal' : near.length > 1 && !x.t.poly ? '' :  tune.includes(x) ? 'tune' : !x.t.poly && x.mean < low - 9 ? 'bass' : 'under';
};
/** in a round or a fugue, who has just come in stands out and the others step back: [bar, how much of its level] for each voice @param {any[]} vs @param {any[]} insts @param {number} B */
const entries = (vs, insts, B) => {
  if (vs.length < 2 || !vs.some(t => t.late >= B)) return;
  const at = insts.filter(x => !x.tail).flatMap(x => vs.map((t, v) => ({ bar: x.at + t.late / B, v }))).sort((a, b) => a.bar - b.bar || a.v - b.v);
  vs.forEach((t, v) => { const ride = /** @type {number[][]} */ ([[0, 1]]); let now = 1; for (const e of at) { const bass = vs[e.v].sound.low <= 40, to = e.v === v ? (bass ? 0.7 : 1) : bass ? 0.45 : 0.6; // (a bass that comes in is heard as it is: lighter, and those over it thinner)
    if (to === now || (!ride[1] && e.v !== v && e.bar < t.late / B)) continue; ride.push([e.v !== v ? e.bar : Math.max(0, e.bar - 0.05), now], [e.v !== v ? e.bar + 0.5 : e.bar, to]); now = to; } if (ride.length > 1) t.ride = ride; });
};
/** the second time a section comes, the tune has a line at the octave over it (or under it, where that is too high), soft, on a track of its own @param {any} t @param {any[]} insts */
const octave = (t, insts) => {
  const times = new Map(), again = insts.map(x => { if (x.tail) return false; const n = (times.get(x.q) || 0) + 1; times.set(x.q, n); return n % 2 === 0; }), all = t.secs.flatMap((/** @type {any} */ x, /** @type {number} */ k) => again[k] ? x.notes : []);
  if (!all.length) return null; const by = Math.max(...all.map((/** @type {LNote} */ n) => n.n)) + 12 <= 98 ? 12 : -12;
  return Object.assign({}, t, { name: t.name + (by > 0 ? ' high' : ' low'), voice: 1, voices: 1, role: 'octave', secs: t.secs.map((/** @type {any} */ x, /** @type {number} */ k) => Object.assign({}, x, { notes: again[k] ? x.notes.map((/** @type {LNote} */ n) => Object.assign({}, n, { n: n.n + by })) : [] })) });
};
/** a section's notes as the shortest pattern that says them: { len, notes } of `long` steps @param {LNote[]} ns @param {number} B */
const fold = (ns, B) => ({ notes: ns, B });
/** the shortest loop, in steps, that plays the same over `long` steps @param {LNote[]} ns @param {number} long @param {number} B */
const loop = (ns, long, B) => {
  const id = (/** @type {LNote} */ n, /** @type {number} */ s) => [s, n.n, n.v, n.a || 0, n.g || 0].join(), all = new Map(ns.map(n => [id(n, n.s), n])), cutOff = (/** @type {LNote} */ n) => n.s + n.l >= long - 0.01;
  // (a note the section's end cut short is the same note)
  for (let p = B; p < long; p += B) if (long % p === 0 && ns.length % (long / p) === 0 && ns.every(n => { const o = all.get(id(n, (n.s + p) % long)); return o && (o.l === n.l || cutOff(o) || cutOff(n)); })) return p;
  return long;
};
/** Human-readable explanation of every piece of a one-line song. Pure (no DOM). */
const explain = (/** @type {string} */ text, /** @type {{ scales?: string[], sound: (name: string) => object, song?: object }} */ o) => {
  const r = read(text, o);
  if (!r.ok) return { ok: false, error: r.error, header: [], parts: [], notes: [] };
  const ps = pieces(text);
  const firstPart = ps[0] ? partOf(ps[0]) : null;
  const keyName = (/** @type {number} */ k) => PH.name(k, k, 'MAJOR').replace(/-?\d/, '');
  const SET_NAMES = new Map([
    ['cut', 'filter cutoff'], ['res', 'resonance'], ['drive', 'drive'], ['vol', 'volume'],
    ['pan', 'pan'], ['echo', 'echo send'], ['room', 'reverb send'], ['gate', 'note length %'],
    ['oct', 'octave shift'], ['in', 'enter at bar/section'],
  ]);
  const expandRhythm = (/** @type {string} */ spec, /** @type {string} */ whole) => {
    try {
      const rh = rhythm(spec, whole);
      if (rh.long > 0 && rh.long <= 32) {
        const steps = Array.from({ length: rh.long }, (_, i) => rh.at(i) > 1 ? 'X' : rh.at(i) ? 'x' : '.').join('');
        return steps.replace(/(.{4})(?=.)/g, '$1 ');
      }
      return rh.long ? rh.long + ' steps' : 'formula rhythm';
    } catch { return 'rhythm'; }
  };
  const nth = (/** @type {number} */ n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  /** a move by steps, as it was written: 2, -3, +-3 @param {string} v */
  const steps = v => { const n = Number(v.replace(/^\+/, '')); return Math.abs(n) + ' scale step' + (Math.abs(n) === 1 ? '' : 's') + (n < 0 ? ' down' : ' up'); };
  const MOVE = /^\+?-?\d+$/;
  /** @param {string} w @param {boolean} drums @returns {string} */
  const explainToken = (w, drums) => {
    let m;
    if (w === '|') return 'bar line (next bar)';
    if (w === '/') return 'next section (B, C, ...)';
    if (w === 'plain') return 'play exactly as written (no auto-balance, accents, or octave double)';
    if (w === 'stay') return 'keep written pitches fixed (harmony does not shift them)';
    if ((m = /^%(\d+)(.*)$/.exec(w)) && m[1]) {
      const body = m[2] || '(next word)';
      const extra = body === '_' ? 'hold previous note across the bar'
        : body === '.' ? 'rest for the bar'
        : body === 'i' ? 'invert pitches upside down'
        : body === 'r' ? 'play backwards (retrograde)'
        : body[0] === '+' && MOVE.test(body) ? 'move ' + steps(body)
        : body === '(next word)' ? body : explainToken(body, drums);
      return 'every ' + nth(Number(m[1])) + ' bar: ' + extra;
    }
    if ((m = /^([a-z]+?)(-?\d+(?:\.\d+)?(?:\.\.-?\d+(?:\.\d+)?)*)$/.exec(w)) && m[1] && m[2] && Object.hasOwn(SETS, m[1])) {
      const vals = m[2].split('..');
      const label = SET_NAMES.get(m[1]) || m[1];
      return vals.length > 1 ? label + ' sweeps ' + vals.join(' -> ') + ' across the song' : label + ' = ' + vals[0];
    }
    if (/^x([0-9A-F(]|[xX.|-]+$)/.test(w) && w.length > 1) {
      const spec = /^x[0-9A-F(]/.test(w) ? w.slice(1) : w;
      return 'rhythm mask -> ' + expandRhythm(spec, w);
    }
    if (/^![0-9A-F(]/.test(w)) return 'accent mask -> ' + expandRhythm(w.slice(1), w);
    if (/^\^[0-9A-F(]/.test(w)) return 'legato slide mask -> ' + expandRhythm(w.slice(1), w);
    if (w[0] === '+' && !drums) {
      const v = w.slice(1);
      if (/^<.*>$/.test(v)) return 'bar-by-bar transposition: ' + v.slice(1, -1);
      if (MOVE.test(v)) return 'move ' + steps(v);
      return 'formula transposition: ' + v;
    }
    if (w[0] === '&') {
      const g = again(w);
      const bits = [];
      if (g.back !== null) bits.push(g.back + ' bar' + (g.back === 1 ? '' : 's') + ' back/later');
      else bits.push('previous bar/section');
      if (g.by) bits.push((g.by > 0 ? '+' : '') + g.by + ' scale steps');
      if (g.inv) bits.push('inverted');
      if (g.rev) bits.push('backwards');
      if (g.times > 1) bits.push('x' + g.times + ' copies');
      return 'repeat/canon: ' + bits.join(', ');
    }
    if (drums) {
      if (/^[~.]$/.test(w)) return 'rest';
      const long = PAD_NAMES.find(p => w.toLowerCase().startsWith(p));
      const k = long ? PAD_NAMES.indexOf(long) : PADS.indexOf((w[0] || '').toLowerCase());
      const rest = long ? w.slice(long.length) : w.slice(1);
      if (k >= 0 && rest) return PAD_NAMES[k] + ' drum -> ' + expandRhythm(rest, w);
      if (k >= 0) return PAD_NAMES[k] + ' drum';
    }
    if (w === '_') return 'hold / tie previous note';
    if (w === '.') return 'rest';
    if (/^\[.*\]$/.test(w)) return 'group/chord inside one beat: ' + w.slice(1, -1);
    if (/^<.*>$/.test(w)) return 'alternating bar values: ' + w.slice(1, -1);
    // (a t in it: ui/os/music/formula.js)
    if (/(?:^|[^a-z])t(?:[^a-z]|$)/.test(w)) return 'arithmetic, t is the sixteenth, counted from 0: ' + w;
    if (/^[-\d(_.]/.test(w) && /^[-\d#b()_.]+$/.test(w)) return 'scale steps (relative to key/chord): ' + (w.match(/\(-?\d+[#b]*\)|-?\d[#b]*|[_.]/g) || [w]).join(' ');
    return 'notes by name: ' + w;
  };
  const hd = r.head;
  const header = hd && !firstPart ? words(ps[0] || '').map(w => {
    let m;
    const k = keyOf(w, o.scales || Object.keys(PH.SCALES));
    if (k) return { token: w, meaning: 'key: ' + keyName(k.key) + ' ' + k.scale.toLowerCase() };
    if (/^\d+(\.\d+)?$/.test(w) && +w >= 20 && +w <= 400) return { token: w, meaning: 'tempo: ' + w + ' BPM' };
    if (/^\d+\/(2|4|8|16)$/.test(w)) return { token: w, meaning: 'time signature: ' + w };
    if (/^(?:[A-Ha-h]\d*)+$/.test(w) && w.length > 1) {
      const list = (hd.form || []).map((/** @type {string} */ s) => s === s.toLowerCase() ? s + ' (no drums)' : s);
      return { token: w, meaning: 'form (' + list.length + ' sections): ' + list.join(', ') };
    }
    if (/^<.+>$/.test(w)) {
      const hs = (hd.harmony || []).map((/** @type {Chord} */ c) => c.name);
      return { token: w, meaning: 'harmony (' + hs.length + ' bars): ' + hs.join(' | ') };
    }
    if ((m = /^swing(\d+)$/.exec(w))) return { token: w, meaning: 'swing: ' + m[1] + '%' };
    if ((m = /^bars(\d+)$/.exec(w))) return { token: w, meaning: 'minimum section length: ' + m[1] + ' bars' };
    return { token: w, meaning: 'header setting' };
  }) : [];
  const seen = new Set();
  /** @typedef {{ all: string, text: string, sound: { kit?: string, rec?: { name?: string }, preset?: string }, sets: { oct?: number[] }, role?: string }} OLTrack */
  const parts = r.tracks.filter((/** @type {OLTrack} */ t) => {
    if (seen.has(t.all)) return false;
    seen.add(t.all);
    return true;
  }).map((/** @type {OLTrack} */ t) => {
    const drums = !!t.sound.kit;
    const raw = t.text.replace(/([\d\]>)#♯♭a-gA-G_])x(?=[0-9A-F(])/g, '$1 x');
    const secs = cut(raw, (c, i) => c === '/' && /^$|\s/.test(raw[i - 1] || '') && /^$|\s/.test(raw[i + 1] || ''));
    const tokens = secs.flatMap((sec, si) => [
      ...(si > 0 ? [{ token: '/', meaning: 'section ' + String.fromCharCode(65 + si) }] : []),
      ...words(sec).map(w => ({ token: w, meaning: explainToken(w, drums) })),
    ]);
    const startOct = own(t.sound, t.sets);
    return {
      name: t.all,
      sound: (t.sound.rec?.name || t.sound.preset || t.sound.kit || t.all) + (drums ? ' (kit)' : ' (starts oct ' + startOct + ')'),
      drum: drums,
      role: t.role || (drums ? 'rhythm' : 'part'),
      tokens,
    };
  });
  const notes = [
    ...(r.hint ? [r.hint] : []),
    ...(r.bars ? ['Total length: ' + r.bars + ' bars (' + r.sections.length + ' sections).'] : []),
  ];
  return { ok: true, header, parts, notes };
};
/** the explanation as lines of text @param {ReturnType<typeof explain>} ex */
const explained = ex => ex.ok ? [
  ...(ex.header.length ? ['HEADER', ...ex.header.map(h => '  ' + h.token + '  \u2014  ' + h.meaning)] : []),
  ...ex.parts.flatMap((/** @type {{ name: string, sound: string, role: string, tokens: { token: string, meaning: string }[] }} */ p) => ['', p.name.toUpperCase() + '  [' + p.sound + ', role: ' + p.role + ']', ...p.tokens.map(tk => '  ' + tk.token + '  \u2014  ' + tk.meaning)]),
  ...ex.notes.flatMap(n => ['', n]),
].join('\n').trim() : ex.error || '';
root.S88OneLine = /** @type {any} */ ({ harmonyText, chordOn, read, head, partOf, pieces, words, loop, CHORDS, PADS, PAD_NAMES, SETS, HEAD_SETS });
Reflect.set(root.S88OneLine, 'explain', explain);
Reflect.set(root.S88OneLine, 'explained', explained);
})(typeof window !== 'undefined' ? window : globalThis);
