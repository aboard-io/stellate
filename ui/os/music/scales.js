// EVERY SCALE. A song's scale is one of the short names of M.SCALES or its own notes over the key, "0 1 4 5 7 8 11"
// (M.scaleSteps reads both). This file knows what people call them, and reads one however it is written:
//   dorian   harmonic minor mode 5   lydian dominant   mela 29   messiaen 3   rast          by name, with a key in front or not
//   0 2 3 5 7 9 10     0 1.5 3.5 5 7 8.5 10.5     semitones from the key; a decimal lies between two keys
//   1 2 b3 4 5 6 b7    W H W W W H W   2 1 2 2 2 1 2   C D Eb F G A Bb                      degrees, steps, notes
//   1/1 9/8 5/4 4/3 3/2 5/3 15/8       0c 204c 386c 498c                                   ratios, cents
// The families come from rules, not from a list: every mode of a parent scale, the 72 melakartas by their two halves.
// S88Scale: read(text, song) => { steps, name, key?, id? } or { error, word }; name(scale, song); groups(); all().
(function (root) {
'use strict';
const M = root.S88, W = root.S88World, mod = (/** @type {number} */ n) => ((n % 12) + 12) % 12;
const plain = (/** @type {string} */ t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'\u2019]/g, '').replace(/\u266f/g, '#').replace(/\u266d/g, 'b').replace(/\bflat\s?(\d)/g, 'b$1').replace(/\bsharp\s?(\d)/g, '#$1').replace(/[^a-z0-9#]+/g, ' ').trim();
const from = (/** @type {number[]} */ l, /** @type {number} */ k) => l.map((_, i) => mod(l[(i + k) % l.length] - l[k]));

/** a parent, and what its modes are called, from the first note up. A name | another name @type {[string, string, number[], string[]][]} */
const PARENTS = [
  ['modes', 'Major', [0, 2, 4, 5, 7, 9, 11], ['Major|Ionian', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Minor|Aeolian|Natural minor', 'Locrian']],
  ['melodic', 'Melodic minor', [0, 2, 3, 5, 7, 9, 11], ['Melodic minor|Jazz minor', 'Dorian b2|Phrygian natural 6|Phrygian #6', 'Lydian augmented', 'Lydian dominant|Acoustic|Overtone|Lydian b7', 'Mixolydian b6|Melodic major|Hindu', 'Locrian natural 2|Half diminished|Locrian #2', 'Altered|Super Locrian']],
  ['harmonic', 'Harmonic minor', [0, 2, 3, 5, 7, 8, 11], ['Harmonic minor', 'Locrian natural 6|Locrian #6', 'Ionian #5|Major #5', 'Dorian #4|Romanian minor|Ukrainian Dorian|Misheberak|Misheberakh|Mi Sheberach', 'Phrygian dominant|Freygish|Spanish gypsy|Ahava rabbah', 'Lydian #2', 'Ultralocrian|Ultra Locrian|Super Locrian bb7|Altered diminished|Locrian bb7 b4']],
  ['harmonic-major', 'Harmonic major', [0, 2, 4, 5, 7, 8, 11], ['Harmonic major', 'Dorian b5', 'Phrygian b4', 'Lydian b3', 'Mixolydian b2', 'Lydian augmented #2', 'Locrian bb7']],
  ['double', 'Double harmonic', [0, 1, 4, 5, 7, 8, 11], ['Double harmonic|Double harmonic major|Byzantine|Arabic', 'Lydian #2 #6', 'Ultraphrygian', 'Hungarian minor|Double harmonic minor|Gypsy minor', 'Oriental', 'Ionian #2 #5', 'Locrian bb3 bb7']],
];
/** the rest, each by itself @type {[string, string, string][]} */
const ALONE = [
  ['symmetric', 'Whole tone', '0 2 4 6 8 10'], ['symmetric', 'Octatonic, half first|Half whole|Diminished half whole|Half whole diminished|Dominant diminished', '0 1 3 4 6 7 9 10'], ['symmetric', 'Octatonic, whole first|Whole half|Diminished|Diminished whole half|Whole half diminished', '0 2 3 5 6 8 9 11'],
  ['symmetric', 'Augmented|Hexatonic', '0 3 4 7 8 11'], ['symmetric', 'Tritone|Petrushka', '0 1 4 6 7 10'], ['colour', 'Romanian major', '0 1 4 6 7 9 10'], ['symmetric', 'Chromatic', '0 1 2 3 4 5 6 7 8 9 10 11'],
  ['symmetric', 'Messiaen 3', '0 2 3 4 6 7 8 10 11'], ['symmetric', 'Messiaen 4', '0 1 2 5 6 7 8 11'], ['symmetric', 'Messiaen 5', '0 1 5 6 7 11'], ['symmetric', 'Messiaen 6', '0 2 4 5 6 8 10 11'], ['symmetric', 'Messiaen 7', '0 1 2 3 5 6 7 8 9 11'],
  ['blues', 'Minor pentatonic|Penta minor', '0 3 5 7 10'], ['blues', 'Major pentatonic|Penta major', '0 2 4 7 9'], ['blues', 'Blues|Minor blues', '0 3 5 6 7 10'], ['blues', 'Major blues', '0 2 3 4 7 9'], ['blues', 'Suspended pentatonic|Egyptian', '0 2 5 7 10'], ['blues', 'Blues minor pentatonic|Man gong', '0 3 5 8 10'], ['blues', 'Ritusen|Blues major pentatonic', '0 2 5 7 9'],
  ['bebop', 'Bebop dominant|Bebop', '0 2 4 5 7 9 10 11'], ['bebop', 'Bebop major', '0 2 4 5 7 8 9 11'], ['bebop', 'Bebop dorian|Bebop minor', '0 2 3 4 5 7 9 10'], ['bebop', 'Bebop melodic minor', '0 2 3 5 7 8 9 11'], ['bebop', 'Bebop harmonic minor', '0 2 3 5 7 8 10 11'],
  ['colour', 'Neapolitan minor', '0 1 3 5 7 8 11'], ['colour', 'Neapolitan major|Neapolitan', '0 1 3 5 7 9 11'], ['colour', 'Hungarian major', '0 3 4 6 7 9 10'], ['colour', 'Persian', '0 1 4 5 6 8 11'], ['colour', 'Major Locrian|Arabian', '0 2 4 5 6 8 10'],
  ['colour', 'Leading whole tone', '0 2 4 6 8 10 11'], ['colour', 'Enigmatic', '0 1 4 6 8 10 11'], ['colour', 'Prometheus|Mystic', '0 2 4 6 9 10'], ['colour', 'Prometheus Neapolitan', '0 1 4 6 9 10'], ['colour', 'Algerian', '0 2 3 6 7 8 11'], ['colour', 'Spanish eight-tone|Spanish 8 tone', '0 1 3 4 5 6 8 10'], ['colour', 'Istrian', '0 1 3 4 6 7'],
];
const MELA = ('Kanakangi Ratnangi Ganamurti Vanaspati Manavati Tanarupi Senavati Hanumatodi Dhenuka Natakapriya Kokilapriya Rupavati Gayakapriya Vakulabharanam Mayamalavagowla Chakravakam Suryakantam Hatakambari '
  + 'Jhankaradhwani Natabhairavi Keeravani Kharaharapriya Gourimanohari Varunapriya Mararanjani Charukesi Sarasangi Harikambhoji Dheerasankarabharanam Naganandini Yagapriya Ragavardhini Gangeyabhushani Vagadheeswari Shulini Chalanata '
  + 'Salagam Jalarnavam Jhalavarali Navaneetam Pavani Raghupriya Gavambhodi Bhavapriya Shubhapantuvarali Shadvidamargini Suvarnangi Divyamani Dhavalambari Namanarayani Kamavardhani Ramapriya Gamanashrama Vishwambari '
  + 'Shamalangi Shanmukhapriya Simhendramadhyamam Hemavati Dharmavati Neetimati Kantamani Rishabhapriya Latangi Vachaspati Mechakalyani Chitrambari Sucharitra Jyotiswarupini Dhatuvardhini Nasikabhushani Kosalam Rasikapriya').split(' ');
/** the melakarta of a number, 1 to 72: which fourth, then the pair under the fifth, then the pair over it @param {number} n */
const mela = n => { const k = n - 1, low = [[1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]][Math.floor(k / 6) % 6], high = [[8, 9], [8, 10], [8, 11], [9, 10], [9, 11], [10, 11]][k % 6]; return [0, ...low, k < 36 ? 5 : 6, 7, ...high]; };

/** the ten thaats @type {[string, string][]} */
const THAATS = [['Bilawal', '0 2 4 5 7 9 11'], ['Khamaj', '0 2 4 5 7 9 10'], ['Kafi', '0 2 3 5 7 9 10'], ['Asavari', '0 2 3 5 7 8 10'], ['Bhairavi', '0 1 3 5 7 8 10'], ['Bhairav', '0 1 4 5 7 8 11'],
  ['Kalyan', '0 2 4 6 7 9 11'], ['Marwa', '0 1 4 6 7 9 11'], ['Purvi|Poorvi', '0 1 4 6 7 8 11'], ['Todi', '0 1 3 6 7 8 11']];
/** a word for a kind of scale, and where on the shelf its kind is @type {[RegExp, string][]} */
const KINS = [[/^(raga|raag|rag) /, 'india'], [/^(maqam|maqaam) /, 'arab'], [/^(turkish makam|makam|turkish) /, 'turkey'], [/^(dastgah e|dastgah|persian) /, 'iran'], [/^(japanese|okinawan) /, 'japan'],
  [/^ethiopian /, 'ethiopia'], [/^javanese /, 'java'], [/^balinese /, 'bali'], [/^korean /, 'korea'], [/^chinese /, 'china'], [/^klezmer /, 'europe']];

/** @typedef {{ name: string, group: string, steps: number[], id?: string }} Known */
/** @type {Map<string, Known>} */ const BY = new Map(); /** @type {Known[]} */ const LIST = [];
const know = (/** @type {string} */ names, /** @type {string} */ group, /** @type {number[]} */ steps) => { const l = names.split('|'), x = { name: l[0], group, steps }; LIST.push(x); for (const t of l) if (!BY.has(plain(t))) BY.set(plain(t), x); };
for (const [group, , steps, names] of PARENTS) names.forEach((t, k) => know(t, group, from(steps, k)));
for (const [group, names, steps] of ALONE) know(names, group, steps.split(' ').map(Number));
for (const [names, l] of THAATS) know(names.split('|').map(t => t + ' thaat|Thaat ' + t).join('|'), 'thaat', l.split(' ').map(Number));
MELA.forEach((t, k) => know([t, 'mela ' + (k + 1), 'melakarta ' + (k + 1), 'mela ' + (k + 1) + ' ' + t, 'melakarta ' + (k + 1) + ' ' + t, 'raga ' + t].join('|'), 'melakarta', mela(k + 1)));
BY.set('messiaen 1', /** @type {Known} */ (BY.get('whole tone'))); BY.set('messiaen 2', /** @type {Known} */ (BY.get('octatonic half first'))); BY.set('octatonic', /** @type {Known} */ (BY.get('octatonic half first')));
for (const [n, t] of Object.entries(M.SCALES)) { const k = plain(n); if (!BY.has(k)) { const same = LIST.find(x => x.steps.join() === t.join()); BY.set(k, same || { name: n[0] + n.slice(1).toLowerCase(), group: 'more', steps: t }); } }

/** the shelf's own, those of the world, with their exact cents @param {any} song @param {string} text */
const shelved = (song, text) => {
  const said = plain(text), kin = KINS.find(k => k[0].test(said + ' ')), t = kin ? said.replace(kin[0], '') : said;
  // A text command can arrive before the full theory browser has been opened.
  // Let private records and the loaded shelf win over the generator's compact copy.
  const pitch = [...W.records(song, 'scale'), ...W.records(song, 'tuning')];
  const shelf = root.S88TheoryShelf?.list;
  if (!W.all('scale').length && shelf) {
    for (const r of shelf) if (/^(scale|tuning)\//.test(r.id)) pitch.push({ ...r, period: r.period ?? 1200 });
  }
  const of = pitch.filter((/** @type {any} */ x) => x.steps?.length > 2 && (!kin || x.id.includes(kin[1])));
  const x = of.find((/** @type {any} */ v) => v.id === text || plain(v.name) === t) || of.find((/** @type {any} */ v) => plain(v.name).split(' ').join('') === t.split(' ').join('')) || of.find((/** @type {any} */ v) => plain(String(v.id).split('/').pop() || '') === t);
  return x && { name: x.name, id: x.id, steps: x.steps.map((/** @type {number} */ c) => c / 100), period: (x.period || 1200) / 100 };
};
const LETTERS = /** @type {Record<string, number>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }), signs = (/** @type {string} */ s) => [...s].reduce((v, c) => v + (c === '#' ? 1 : c === 'b' ? -1 : 0), 0);
const up = (/** @type {number[]} */ l) => l.every((v, i) => !i || v > l[i - 1]);

/** a scale as somebody writes it @param {string} text @param {any} [song]
 * @returns {{ steps: number[], name: string, period?: number, key?: number, id?: string, error?: undefined, word?: undefined } | { error: string, word: string, steps?: undefined, name?: undefined }} */
function read(text, song = M.song) {
  const src = String(text || '').trim().replace(/[\u266f\uff03]/g, '#').replace(/\u266d/g, 'b'), wrong = (/** @type {string} */ error, word = src) => ({ error, word });
  if (!src) return wrong('Write a scale: a name, or its notes.');
  // (by name, a key in front of it or not: D dorian)
  const byName = (/** @type {string} */ t) => {
    // (Dorian (mode 2) says which mode Dorian is; harmonic minor (mode 5) asks for that one of it)
    const said = /^(.+?)\s*\(\s*mode\s+(\d+)\s*\)\s*$/i.exec(t), is = said && /** @type {any} */ (byName(said[1])); if (said && is && PARENTS.some(x => +said[2] >= 1 && +said[2] <= x[2].length && from(x[2], +said[2] - 1).join() === is.steps.join())) return is;
    const p = plain(t.replace(/\b(scale|mode of limited transposition|ascending|descending|illustrative|idealized|collection)\b/gi, '')).replace(/^messiaen (?:mode )?(\d)$/, 'messiaen $1'), k = BY.get(p), w = shelved(song, t.trim()), m = /^(?:(\d+)(?:st|nd|rd|th)? mode of (.+)|(?:mode )(\d+) of (.+)|(.+?) mode (\d+))$/.exec(p);
    // (Shur is Phrygian on the keys; the shelf has Shur itself, at its own pitches)
    if (w && (!k || plain(k.name) !== p)) return w; if (k) return { steps: k.steps.slice(), name: k.name };
    const kin = KINS.find(q => q[0].test(p)), bare = kin && BY.get(p.replace(kin[0], ''));
    if (bare) return { steps: bare.steps.slice(), name: bare.name };
    if (m) { const n = +(m[1] || m[3] || m[6]), of = /** @type {any} */ (byName(m[2] || m[4] || m[5])); if (of && n >= 1 && n <= of.steps.length) { const steps = of.steps.map((/** @type {number} */ _, /** @type {number} */ i) => { const v = of.steps[(i + n - 1) % of.steps.length] - of.steps[n - 1]; return Math.round((v < 0 ? v + 12 : v) * 100) / 100; }); return { steps, name: called(steps) || of.name + ', mode ' + n }; } }
    return null;
  };
  // (as books write it: "Melodic minor (jazz)", "Miyako-bushi / In", "Insen (Japan)": the first part that is a name)
  const parts = /^\s*0[\s,]|\d\/\d/.test(src) ? [] : [src.replace(/\([^)]*\)/g, ' '), ...src.split(/[()/,;]|\bor\b/)].map(t => t.trim()).filter(t => t.length > 1);
  const inParts = (/** @type {string} */ t) => byName(t) || t.split(/[()/,;]|\bor\b/).map(x => x.trim()).filter(x => x.length > 1).map(byName).find(Boolean), whole = byName(src); if (whole) return whole;
  const keyed = /^([A-Ga-g])([#b]?)\s+(.{2,})$/.exec(src), rest = keyed && (inParts(keyed[3]) || (/^[\d{]/.test(keyed[3]) ? /** @type {any} */ (read(keyed[3], song)) : null)); if (keyed && rest?.error) return rest; if (keyed && rest) return { ...rest, key: mod(LETTERS[keyed[1].toUpperCase()] + signs(keyed[2])) };
  const named = parts.map(byName).find(Boolean); if (named) return named;
  const words = src.replace(/[{}[\]()]/g, ' ').split(/[\s,;|]+|(?<=[\da-zA-Z])\s*[-\u2013]\s*(?=[\da-zA-Z#])/).filter(Boolean), nums = words.map(Number), some = (/** @type {number[]} */ l, extra = {}) => {
    const steps = l.map(v => Math.round(v * 10000) / 10000); if (steps.length < 2) return wrong('A scale has two notes or more.');
    if (steps.length > 48) return wrong('A scale can have up to 48 notes.'); return { steps, name: called(steps) || 'My scale', ...extra };
  };
  const asRatio = words.map(w => { const m = /^(\d+)[/:](\d+)$/.exec(w); return m && +m[2] ? 12 * Math.log2(+m[1] / +m[2]) : /^\d+(\.\d*)?c$|^\d+\.$/.test(w) ? parseFloat(w) / 100 : NaN; });
  if (asRatio.some(v => !Number.isNaN(v))) {
    const at = asRatio.findIndex(Number.isNaN); if (at >= 0 && !(at === 0 && +words[0] < 2)) return wrong(`${words[at]} is neither a ratio such as 3/2 nor cents such as 702c.`, words[at]);
    const l = asRatio.map(v => Number.isNaN(v) ? 0 : v); if (l[0] > 0.0001) l.unshift(0); if (!up(l)) return wrong('The notes go up from the key.'); const end = l[l.length - 1], octave = Math.abs(end - 12) < 0.001; if (octave) l.pop(); return some(l);
  }
  if (nums.every(v => !Number.isNaN(v))) {
    const sum = nums.reduce((a, b) => a + b, 0);
    if (nums[0] === 0) { if (!up(nums)) return wrong('The notes go up from 0, the key.'); return some(nums.filter(v => v < 12)); }
    if (Math.abs(sum - 12) < 0.001 && nums.length > 2) { let v = 0; return some(nums.slice(0, -1).reduce((l, n) => (l.push(v += n), l), [0])); }
  }
  if (words.every(w => /^(W|H|T|S|WH|w|h|t|s)$/.test(w)) || words.length === 1 && /^[WHTS]{5,}$/.test(src)) {
    const l = words.length === 1 ? [...src] : words, size = /** @type {Record<string, number>} */ ({ W: 2, T: 2, H: 1, S: 1, WH: 3 }); let v = 0; const all = [0, ...l.map(w => v += size[w.toUpperCase()])];
    if (v !== 12 && v !== 24) return wrong(`Those steps make ${v} semitones. An octave has 12.`); return some(all.filter(x => x < 12));
  }
  if (words.every(w => /^[b#]*\d+$/.test(w)) && /^1$/.test(words[0])) {
    const l = words.map(w => { const m = /** @type {RegExpExecArray} */ (/^([b#]*)(\d+)$/.exec(w)), d = +m[2]; return d > 7 ? 12 : [0, 2, 4, 5, 7, 9, 11][d - 1] + signs(m[1]); }).filter(v => v < 12);
    if (!up(l)) return wrong('The degrees go up from 1.'); return some(l);
  }
  if (words.length > 1 && words.every(w => /^[A-Ga-g][b#]*$/.test(w))) {
    const l = words.map(w => LETTERS[w[0].toUpperCase()] + signs(w.slice(1))), key = mod(l[0]), t = l.map(v => mod(v - key)); if (t.length > 2 && t[t.length - 1] === 0) t.pop(); if (!up(t)) return wrong('The notes go up from the first.'); return some(t, { key });
  }
  const near = like(src, song); return wrong(`${src} is not a scale I know${near ? '. Did you mean ' + near + '?' : '. Write its notes: 0 2 3 5 7 9 10, or C D Eb F G A Bb.'}`);
}
/** how many letters two words differ by @param {string} a @param {string} b */
function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; ++i) {
    const next = [i];
    for (let j = 1; j <= b.length; ++j) next.push(Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length];
}
/** the name most like a word that is none @param {string} t @param {any} song */
function like(t, song) {
  const p = plain(t), all = [...BY.keys(), ...W.records(song, 'scale').map((/** @type {any} */ x) => x.name)];
  let best = '', most = Math.max(1, Math.floor(p.length / 3)) + 1;
  for (const n of all) { const v = apart(p, plain(n)); if (v < most) { most = v; best = BY.get(n)?.name || n; } }
  return best;
}
/** what these notes are called, or '' @param {number[]} steps */
function called(steps) { const t = steps.join(); return LIST.find(x => x.steps.join() === t)?.name || ''; }
/** the song's scale as the song keeps it: a short name where there is one, or its keys @param {number[]} steps on whole keys */
const kept = steps => Object.keys(M.SCALES).find(n => M.SCALES[n].join() === steps.join()) || steps.join(' ');
/** what a song's scale is called: by the shelf's record it keeps to, by its own name, or by its notes @param {string} scale @param {any} [song] */
function name(scale, song) {
  const th = song && W.now(song).scale; if (th) return th.name;
  if (song?.tuning?.keyed && /^0 [\d. ]+$/.test(song.tuning.name)) return song.tuning.name; // (written with notes between the keys)
  const own = String(scale || 'MAJOR'), l = M.scaleSteps(own);
  if (Object.hasOwn(M.SCALES, own)) return BY.get(plain(own))?.name || own; return l && called(l) || own;
}
const groups = () => { const ids = [...new Set(LIST.map(x => x.group))]; return ids.map(id => ({ id, list: LIST.filter(x => x.group === id) })); };
root.S88Scale = { read, name, called, kept, groups, all: () => LIST.slice() };
})(/** @type {any} */ (typeof window !== 'undefined' ? window : globalThis));
