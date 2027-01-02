// STELLATE 88: a genre as a small SPL program, `let genre = {...}` (ui/spl/genres), and the record the band plays from it.
// One table of fields (FIELDS) says how each is written, read, checked and offered, so that the two never differ:
//   read(record) gives the whole map; make(map) gives the record, or what is wrong and where
//   resolve(map, of) lays a map over its parent (`from`) and what it blends in; differ(parent, map) is what is left to say
//   write(map) is the script; put(source, path, value) changes one field of a script and leaves the rest as it was typed
// No screen and no engine: tools/genres.js, the Studio's genre page and the tests all use it.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const { DIALS } = root.S88GenreDials || require('./genre-dials.js'), Melody = root.S88Melody || require('./generators/melody.js');
const Intel = root.S88GenreIntel || require('./genre-intel.js');
// the generators a genre may call, by the group that tells each what to do, and the written line that plays instead
const MAKERS = { melody: Melody, bassline: root.S88Bassline || require('./generators/bassline.js'), comping: root.S88Comping || require('./generators/comping.js'), beat: root.S88Beat || require('./generators/beat.js'), flow: root.S88Flow || require('./generators/flow.js') }, WRITTEN = { melody: 'lead', bassline: 'bass', comping: 'chords' };
const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const flip = o => Object.fromEntries(Object.entries(o).map(([a, b]) => [b, a]));
/** @param {unknown} x @returns {x is GenreSaid} */
const isMap = x => x != null && typeof x === 'object' && !Array.isArray(x);
/** @template T @param {T} x @returns {T} */
const copy = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
const flat = (k, v) => Array.isArray(v) ? v.some(isMap) && v.every(x => typeof x === 'number' || x?.at >= 0) ? v.slice().sort((a, b) => (a.at ?? a) - (b.at ?? b)) : v : isMap(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v, same = (a, b) => JSON.stringify(a, flat) === JSON.stringify(b, flat);   // (in whatever order its keys and strokes were written)
const num = x => typeof x === 'number' && Number.isFinite(x);

// ---- the words a script uses, and the record's codes for them
const WORDS = {
  scale: { major: 'ION', dorian: 'DOR', phrygian: 'PHR', lydian: 'LYD', mixolydian: 'MIX', minor: 'AEO', 'harmonic minor': 'HAR', 'penta major': 'PMAJ', hijaz: 'HIJAZ', shur: 'SHUR', homayun: 'HOMAYUN', chahargah: 'CHAHARGAH', pelog: 'PELOG' },
  voicing: { triads: 'PLAIN', sevenths: 'SEVENS', ninths: 'NINE', dominant: 'DOM7', jazz: 'JAZZ' },
  follow: { degree: 'DEG', semitone: 'SEMI', stay: 'NONE' },
  plays: { chords: 'STAB', line: 'LINE' },
  phrases: { vary: 'VARY', long: 'LONG', hold: 'HOLD', pairs: 'AABB', 'as written': 'WRITTEN' },
  chop: { 'now and then': 25, often: 55, always: 100 },
  // how far a section's key is from the song's, in the words of a rehearsal, and in half steps
  away: { 'half step up': 1, 'step up': 2, 'minor third up': 3, 'third up': 4, 'fourth up': 5, 'fifth up': 7, 'half step down': -1, 'step down': -2, 'minor third down': -3, 'third down': -4, 'fourth down': -5, 'fifth down': -7 },
  effect: { warm: 'SOFT', hard: 'HARD', fuzz: 'FUZZ', crush: 'CRUSH', chorus: 'CHOR', phaser: 'PHASR', flanger: 'FLANG' },
  wave: { tremolo: 'TREM', wobble: 'WOB', vibrato: 'VIB' },
  energy: { auto: 'AUTO', rise: 'RISE', fall: 'FALL', arc: 'ARC', wave: 'WAVE', flat: 'FLAT' },
  amp: { clean: 'CLEAN', wah: 'WAH', jazz: 'JAZZ', drive: 'DRIVE', crunch: 'CRUNCH', fuzz: 'FUZZ', nylon: 'NYLON', wash: 'WASH' },
  practice: { heterophony: 'HETEROPHONY', drone: 'DRONE', response: 'RESPONSE', interlock: 'INTERLOCK', flexible: 'FLEXIBLE' },
  chant: { plain: 1, organum: 1, ison: 1 }, chant_plan: { frame: 1, couplets: 1, verses: 1, grows: 1, solo: 1, organum: 1 },
};
// the scales by their own names (generators/scales.js); a scale may be written out in half steps too
const Scales = root.S88Scales || require('./generators/scales.js');
for (const name of Object.keys(Scales.NAMED)) WORDS.scale[name] ??= Scales.idOf(name);
// the theory shelf (ui/spl/theory, as generators/shelf.js has it): a genre's rhythm, scale and tuning by their ids there
const Shelf = root.S88TheoryShelf || require('./generators/shelf.js'), World = root.S88World || require('./os/music/world.js');
const shelfOf = kind => Object.fromEntries(Shelf.list.filter(x => World.sort(x) === kind).map(x => [x.id, 1]));
const onShelf = kind => v => { const x = Shelf.get(v); return x && World.sort(x) === kind ? '' : 'has no ' + kind + ' called ' + v + '. It takes an id of the theory shelf such as ' + Object.keys(shelfOf(kind))[0]; };
/** the word a genre has for a scale of the shelf: a plain mode's own, where it is one, or its id */
const scaleNamed = (id, which) => { const x = Shelf.get(id), l = x && World.sort(x) === 'scale' && x.steps.map(c => c / 100).join(); return x && Object.keys(SEMIS).find(k => WORDS[which][k] && WORDS[which][k][0] !== '=' && SEMIS[k].join() === l) || id; };
WORDS.tune_scale = Object.assign({}, WORDS.scale, { 'penta minor': 'PENT', blues: 'BLUES' });
// the plans: the form, and the plan the rest of the composer goes by where a form is not one of its own
const PLANS = { song: ['SONG'], arc: ['ARC'], dance: ['DANCE'], head: ['HEAD'], blues: ['BLUES'], dub: ['DUB'], aaba: ['HEAD', 'AABA'], strophic: ['SONG', 'STROPHIC'], rap: ['SONG', 'RAP'], punk: ['SONG', 'PUNK'], rondo: ['SONG', 'RONDO'], edm: ['DANCE', 'EDM'] };
const LANES = { kick: 'K', snare: 'S', clap: 'C', hat: 'H', open_hat: 'O', tom: 'T', rim: 'R', bell: 'B' }, LANE_OF = flip(LANES);
const ROLES = ['INTRO', 'VERSE', 'CHORUS', 'BRIDGE', 'BUILD', 'DROP', 'BREAK', 'HEAD', 'SOLO', 'TAG', 'OUTRO'];
const METERS = { '4/4': 16, '3/4': 12, '12/8': 12, '2/4': 8, '6/8': 12, '5/4': 20, '5/8': 10, '7/8': 14, '9/8': 18, '3/8': 6,
  '3+2+2/8': 14, '2+2+2+3/8': 18, '3+2+2+3/8': 20, '2+2+3+2+2/8': 22 };
/** a metre's id in the band: 4/4 is 44, 2+2+2+3/8 is 2223 */
const meterId = v => v.includes('+') ? Object.hasOwn(METERS, v) ? v.replace(/\/8|\+/g, '') : v.replace('/8', '') : v.replace('/', ''), METER_OF = Object.fromEntries(Object.keys(METERS).map(k => [meterId(k), k]));
const MEMBERS = ['drums', 'bass', 'chords', 'lead'], Company = root.S88Company || require('./generators/company.js'), EXTRAS = Object.fromEntries(Object.entries(Company.SEATS).map(([k, s]) => [k, s.role]));
const NO_BEAT = 'none', meterOf = r => METER_OF[r.meter] || (String(r.meter).includes('+') ? r.meter + '/8' : undefined);
/** the steps in a bar of it, or 0 where it is no metre: any bar of twos, threes and more counted in eighths, 2+3+2+3/8 */
const stepsOf = v => v === NO_BEAT ? 16 : Object.hasOwn(METERS, v) ? METERS[v] : /^[1-9](\+[1-9]){1,7}\/8$/.test(v) ? (n => n >= 5 && n <= 32 ? 2 * n : 0)(v.slice(0, -2).split('+').reduce((a, x) => a + +x, 0)) : 0;
const LIFTS = [0, -1, 1, 2, 3];
/** whether a cycle comes round with the bars: '' or what to write */
const cycleFits = (id, c) => { const r = Shelf.get(id), step = c.theory?.step || r.step, n = r.pulses * step; if (r.kind === 'timeline' ? n > 4 * c.steps || n % c.steps && c.steps % n : n > 256 || n % c.steps && c.steps % n) {
  const eighths = r.groups.map(g => g * step / 2), sum = n / 2, m = n === 16 ? '4/4' : n === 8 ? '2/4' : n === 12 ? '3/4' : eighths.every(Number.isInteger) && stepsOf(eighths.join('+') + '/8') ? eighths.join('+') + '/8' : sum === 7 ? '7/8' : '';
  return 'is a cycle of ' + n + ' steps, and a bar of ' + c.meter + ' has ' + c.steps + '. ' + (m ? 'Write meter: "' + m + '", or set theory.step' : 'Set the meter, or theory.step, so that it comes round with a bar'); } return ''; };

// ---- the kinds of value: ok(v, field, ctx) is '' or what is wrong with it
// what a chord can be, in the words a chart uses
const QUALITIES = { major: 'MAJ', minor: 'MIN', '7': '7', maj7: 'MAJ7', m7: 'M7', dim: 'DIM', 'm7b5': 'M7B5', aug: 'AUG', sus2: 'SUS2', sus4: 'SUS4', '6': '6', m6: 'M6', '9': '9', add9: 'ADD9', m9: 'MIN9', '13': '13', '5': '5' };
const quality = v => Object.hasOwn(QUALITIES, v) ? QUALITIES[v] : typeof v === 'string' && (root.S88?.chordTones || require('./model.js').chordTones)(v) ? v : null;
/** @param {unknown} v @param {string} what */
const list = (v, what) => Array.isArray(v) ? '' : 'needs a list ' + what;
/** @param {number} lo @param {number} hi */
const whole = (lo, hi) => Object.assign((/** @type {unknown} */ v) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? '' : 'needs a whole number from ' + lo + ' to ' + hi, { bounds: [lo, hi, 1] });
/** @param {number} lo @param {number} hi */
const number = (lo, hi) => Object.assign((/** @type {unknown} */ v) => typeof v === 'number' && num(v) && v >= lo && v <= hi ? '' : 'needs a number from ' + lo + ' to ' + hi, { bounds: [lo, hi, 0.5] });
/** @param {number} lo @param {number} hi */
const range = (lo, hi) => Object.assign((/** @type {unknown} */ v) => { const l = Array.isArray(v) ? v : [v]; return (l.length === 1 || l.length === 2) && l.every(x => Number.isInteger(x) && x >= lo && x <= hi) && !(l[1] < l[0]) ? '' : 'needs a number from ' + lo + ' to ' + hi + ', or [slowest, fastest]'.replace('slowest, fastest', 'least, most'); }, { bounds: [lo, hi, 1] });
/** @param {unknown} v */
const flag = v => typeof v === 'boolean' ? '' : 'needs true or false';
/** @param {unknown} v */
const text = v => typeof v === 'string' ? '' : 'needs a text in quotes';
/** @param {string[]} l */
const says = l => l.length < 3 ? l.join(' or ') : l.slice(0, -1).join(', ') + ' or ' + l[l.length - 1];
/** @param {object} words @returns {(v: unknown) => string} */
const word = words => v => typeof v === 'string' && Object.hasOwn(words, v.toLowerCase()) ? '' : 'needs ' + says(Object.keys(words));
/** @param {object} words @returns {(v: unknown) => string} */
const wordCI = words => { const low = Object.fromEntries(Object.keys(words).map(k => [k.toLowerCase(), k])); return v => typeof v === 'string' && Object.hasOwn(low, v.toLowerCase()) ? '' : 'needs ' + says(Object.keys(words)); };
// one name, or several with how often each is chosen: {"TINE EP": 3, "GRAND PIANO": 1}
const names = (v, has, what) => { const l = typeof v === 'string' ? [v] : isMap(v) && Object.keys(v).length ? Object.keys(v) : null; if (!l) return 'needs a ' + what + ', or several with how often each is chosen';
  if (isMap(v) && !Object.values(v).every(w => num(w) && w > 0)) return 'needs a number above 0 after each ' + what; const no = has && l.find(x => !has(x)); return no ? 'has no ' + what + ' called ' + no : ''; };
const steps = (v, f, c) => { const bad = list(v, 'of steps, counted from 0'); if (bad) return bad;
  for (const h of v) { const at = isMap(h) ? h.at : h; if (!Number.isInteger(at) || at < 0) return 'needs steps counted from 0'; if (at >= c.steps) return 'has step ' + at + ', and a bar of ' + c.meter + ' ends at ' + (c.steps - 1);
    if (isMap(h)) { const k = Object.keys(h).find(q => !['at', 'hard', 'chance'].includes(q)); if (k) return 'has a hit with ' + k + '. A hit takes at, hard and chance'; if (h.chance !== undefined && !(num(h.chance) && h.chance > 0 && h.chance <= 100)) return 'needs a chance from 1 to 100'; } } return ''; };
const deep = v => Array.isArray(v) && Array.isArray(v[0]) && Array.isArray(v[0][0]);   // (several lines, one chosen for each song)
// a note of a line played as written: any degree, or one raised or lowered, "#4" or "b7"
const noteOf = d => typeof d === 'string' && /^[#b]-?[1-9]\d?$/.test(d) ? { deg: +d.slice(1), alt: d[0] === '#' ? 1 : -1 } : Number.isInteger(d) ? { deg: d, alt: 0 } : null;
/** a line longer, wider or with notes outside the scale: only a player who plays it as written can */
const free = (v, bars) => (_, c) => { const bad = list(v, 'of notes, each [step, degree, length]'); if (bad) return bad; let end = 0;
  for (const n of v) { if (!Array.isArray(n) || n.length !== 3 || !Number.isInteger(n[0]) || !Number.isInteger(n[2]) || !noteOf(n[1])) return 'needs notes written [step, degree, length], and a degree such as 5, -2, "#4" or "b7"';
    const [s, d, l] = n; if (s < 0 || l < 1 || s + l > c.steps * bars) return 'has a note at step ' + s + ' that does not fit in ' + bars + ' bars'; if (s < end) return 'has two notes at step ' + s + '. One plays at a time';
    if (Math.abs(noteOf(d).deg) > 24) return 'has degree ' + d + '. Use 1 to 24, -1 for the note below 1, or 0 for a rest'; end = s + l; } return ''; };
/** the theme a written line is shown by: its first four bars, folded into one octave */
const themeOf = (v, steps) => v.filter(([s, , l]) => s + l <= steps * 4).map(([s, d, l]) => [s, Math.sign(noteOf(d).deg) * ((Math.abs(noteOf(d).deg) - 1) % 7 + 1), l]);
const simple = v => deep(v) || v.every(([, d]) => Number.isInteger(d) && Math.abs(d) <= 9);
const line = (v, f, c) => { if (deep(v)) return v.map(x => line(x, f, c)).find(Boolean) || ''; const bad = list(v, 'of notes, each [step, degree, length]'); if (bad) return bad; let end = 0;
  for (const n of v) { if (!Array.isArray(n) || n.length !== 3 || !n.every(Number.isInteger)) return 'needs notes written [step, degree, length]'; const [s, d, l] = n;
    if (s < 0 || l < 1 || s + l > c.steps * 4) return 'has a note at step ' + s + ' that does not fit in four bars'; if (s < end) return 'has two notes at step ' + s + '. One plays at a time'; if (d > 9 || d < -9) return 'has degree ' + d + '. Use 1 to 9, -1 for the note below 1, or 0 for a rest'; end = s + l; } return ''; };
const outside = d => typeof d === 'string' && /^[#b][1-7]$/.test(d), degree = d => Number.isInteger(d) && d >= 1 && d <= 7 || outside(d);
/** a chord's degree from 0, and how far it lies outside the scale: "b2" is 1 and -1 */
const placed = d => outside(d) ? [+d[1] - 1, d[0] === '#' ? 1 : -1] : [d - 1, 0], spelt = (d, a) => a ? (a > 0 ? '#' : 'b') + (d + 1) : d + 1;
// a bar's chord: 2, or {chord: 2, as: "m7", then: 5}, whose then is another chord from the middle of the bar
const chord = (d, inner) => { if (degree(d)) return ''; if (!isMap(d)) return 'needs chords by number, 1 to 7, a bar each, or one outside the scale such as "b2"'; const k = Object.keys(d).find(q => !['chord', 'as', 'then'].includes(q)); if (k) return 'has a chord with ' + k + '. A chord takes chord, as and then';
  if (!degree(d.chord)) return 'needs a chord from 1 to 7'; if (d.as !== undefined && !quality(d.as)) return 'has no chord called ' + d.as + '. Use ' + says(Object.keys(QUALITIES)); return d.then === undefined ? '' : inner ? 'has three chords in a bar. Use two' : chord(d.then, true); };
const degrees = v => { if (Array.isArray(v) && Array.isArray(v[0])) return v.map(degrees).find(Boolean) || ''; return list(v, 'of chords, a bar each') || (v.length ? v.map(d => chord(d)).find(Boolean) || '' : 'needs chords by number, 1 to 7, a bar each'); };
const chordIn = d => {
  if (!isMap(d) && !outside(d)) return d - 1;
  const c = isMap(d) ? d : { chord: d }, [at, a] = placed(c.chord), o = { d: at };
  if (a) o.a = a; if (c.as) o.q = quality(c.as);
  if (c.then !== undefined) { const t = isMap(c.then) ? c.then : { chord: c.then }, [d2, a2] = placed(t.chord); o.d2 = d2; if (a2) o.a2 = a2; if (t.as) o.q2 = quality(t.as); }
  return o.a || o.q || o.d2 !== undefined ? o : o.d;
};
const chordOut = x => {
  if (typeof x === 'number') return x + 1;
  const one = spelt(x.d, x.a); if (!x.q && x.d2 === undefined) return one;
  const o = { chord: one }; if (x.q) o.as = uncode(QUALITIES, x.q) ?? x.q;
  if (x.d2 !== undefined) { const two = spelt(x.d2, x.a2); o.then = x.q2 ? { chord: two, as: uncode(QUALITIES, x.q2) ?? x.q2 } : two; }
  return o;
};
const degreeOf = d => { const c = isMap(d) ? d.chord : d; return outside(c) ? +c[1] : c; };
const energy = v => Array.isArray(v) ? (v.length > 1 && v.every(x => num(x) && x >= 0 && x <= 100) ? '' : 'needs two or more numbers from 0 to 100') : word(WORDS.energy)(v);
const code = (words, v) => words[String(v).toLowerCase()];
const uncode = (words, c) => Object.keys(words).find(k => words[k] === c);
const heaviest = v => isMap(v) ? Object.keys(v).reduce((a, b) => v[b] > v[a] ? b : a) : v;
const caps = v => isMap(v) ? Object.entries(v).map(([k, w]) => [k.toUpperCase(), w]) : null;

// a line's steps, as the record keeps them (a character a step), and back
const lineText = (v, n) => { const long = Math.max(1, ...v.map(([s, , l]) => Math.ceil((s + l) / n))), a = Array(n * long).fill('.'); for (const [s, d, l] of v) { if (!d) continue; a[s] = d > 0 ? String(d) : String.fromCharCode(96 - d); for (let k = 1; k < l; ++k) a[s + k] = '-'; } return a.join(''); };
/** @param {string | undefined} t @param {number} n */
const lineOf = (t, n) => { const out = []; [...String(t || '')].forEach((c, i) => { const last = out[out.length - 1]; if (/[1-9]/.test(c)) out.push([i, +c, 1]); else if (/[a-i]/.test(c)) out.push([i, 96 - c.charCodeAt(0), 1]); else if (c === '-' && last && last[0] + last[2] === i) ++last[2]; }); const last = out[out.length - 1]; if (last && String(t).length > n && last[0] + last[2] <= n) out.push([n, 0, n]); return out; };

// ---- the fields: [path, how it is checked, read from the record, put on the record, what it is, the words it takes]
/** @type {{ path: string, ok: Function, read: Function, put: Function, about: string, words?: object | string, own?: boolean }[]} */
const FIELDS = [];
const F = (path, ok, read, put, about, words) => FIELDS.push({ path, ok, read, put, about, words });
/** a field kept as it is said, under a name of its own @param {string} path @param {string} key @param {(v: unknown) => string} ok @param {string} about @param {object | string} [words] */
const kept = (path, key, ok, about, words) => F(path, ok, (/** @type {GenreSaid} */ r) => r[key], (/** @type {GenreSaid} */ r, /** @type {GenreValue} */ v) => { r[key] = v; }, about, words);
const choose = r => r.choose || (r.choose = {});
/** @param {string} path @param {string} name @param {string} about */
const flagged = (path, name, about) => F(path, flag, r => (r.flags || []).includes(name), (r, v) => { if (v) r.flags.push(name); }, about);
/** @param {string} path @param {string} key @param {string} about */
const on = (path, key, about) => F(path, flag, (/** @type {GenreSaid} */ r) => !!r[key], (/** @type {GenreSaid} */ r, /** @type {GenreValue} */ v) => { r[key] = v ? 1 : 0; }, about);

F('name', v => text(v) || (/^[^"\\]{1,24}$/.test(v.trim()) ? '' : 'needs a name of 24 letters or fewer'), r => r.name, (r, v) => { r.name = v.trim().toUpperCase(); }, 'Its name');
F('from', text, r => r.parent || undefined, (r, v) => { r.parent = v.toUpperCase(); }, 'The genre it starts from', 'genre');
F('blend', v => isMap(v) && Object.values(v).every(x => num(x) && x > 0 && x < 100) ? '' : 'needs genres and how much of each, 1 to 99', r => r.blend, (r, v) => { r.blend = copy(v); }, 'Genres mixed in, and how much of each', 'genre');
F('group', text, (/** @type {GenreSaid} */ r) => r.tradition, (/** @type {GenreSaid} */ r, /** @type {string} */ v) => { r.tradition = v.toUpperCase(); }, 'Where it is listed');
kept('about', 'notes', text, 'What it is, in a sentence');
F('tags', v => list(v, 'of words') || (v.every(x => typeof x === 'string') ? '' : 'needs words in quotes'), r => r.tags, (r, v) => { r.tags = copy(v); }, 'Other names people look for');
kept('year', 'year', whole(-50000, 2100), 'When it began');
kept('place', 'place', text, 'Where it began');
F('dated', word({ stellate: 1, common: 1, parent: 1 }), (/** @type {GenreSaid} */ r) => r.yearSource, (/** @type {GenreSaid} */ r, /** @type {string} */ v) => { r.yearSource = v.toLowerCase(); }, 'Whose date it is', { stellate: 1, common: 1, parent: 1 });
F('tempo', range(root.S88 ? root.S88.BPM_MIN : 1, root.S88 ? root.S88.BPM_MAX : 1000), r => r.bpmLo && r.bpmHi > r.bpmLo ? [r.bpmLo, r.bpmHi] : r.bpm, (r, v) => { const l = [].concat(v); r.bpm = Math.round((l[0] + l[l.length - 1]) / 2); if (l[1] > l[0]) { r.bpmLo = l[0]; r.bpmHi = l[1]; } }, 'Beats a minute, or [slowest, fastest]');
F('meter', v => v === 'none' || stepsOf(v) ? '' : 'needs ' + says(Object.keys(METERS)) + ', or its groups of eighths, such as 2+3+2+3/8', r => r.free ? 'none' : meterOf(r), (r, v) => { if (v === 'none') r.free = 1; else r.meter = meterId(v); }, 'The beats in a bar, and how an uneven one is counted. none: no beat at all, the time given and taken by the phrase, and written in bars of sixteen steps', { ...METERS, none: 16 });
F('feel.swing', range(50, 75), r => r.choose?.swing || r.feel.swing, (r, v) => { const l = [].concat(v); r.feel.swing = Math.round((l[0] + l[l.length - 1]) / 2); if (l[1] > l[0]) choose(r).swing = l.slice(); }, 'How late the second of each pair comes: 50 even, 67 a triplet');
F('feel.on', v => v === 8 || v === 16 ? '' : 'needs 8 or 16', r => r.feel.div, (r, v) => { r.feel.div = v; }, 'What swings: eighths or sixteenths', { 8: 1, 16: 1 });
flagged('feel.loose', 'HUMAN', 'Players a little early or late');
F('key', v => { const l = [].concat(v); return l.length && l.every(k => KEYS.includes(k)) ? '' : 'needs a note such as "A" or "C#", or a list of them'; }, r => r.choose?.key ? r.choose.key.map(k => KEYS[k]) : KEYS[r.key], (r, v) => { const l = [].concat(v).map(k => KEYS.indexOf(k)); r.key = l[0]; if (l.length > 1) choose(r).key = l; }, 'The home note, or a list to choose from', Object.fromEntries(KEYS.map(k => [k, 1])));
const scaleIn = words => v => typeof v === 'string' && Object.hasOwn(words, v.toLowerCase()) ? '' : Scales.check(v), scaleId = (words, v) => Array.isArray(v) ? Scales.idOf(v) : code(words, v) ?? Scales.idOf(v), scaleWord = (words, id) => uncode(words, id) ?? Scales.wordOf(id);
const chordal = v => scaleIn(WORDS.scale)(v) || ((Scales.steps(scaleId(WORDS.scale, v)) || []).length > 9 ? 'has too many notes to build chords on. Write it as tune_scale' : '');
F('mode', chordal, () => undefined, () => {}, 'One scale for chords and melody. An explicit scale or tune_scale takes precedence', WORDS.scale);
F('scale', chordal, r => scaleWord(WORDS.scale, r.mode), (r, v) => { r.mode = scaleId(WORDS.scale, v); }, 'What the chords are built on: a name, an id of the theory shelf, or half steps from the home note', WORDS.scale);
F('tune_scale', scaleIn(WORDS.tune_scale), r => scaleWord(WORDS.tune_scale, r.subj), (r, v) => { r.subj = scaleId(WORDS.tune_scale, v); }, 'What the lines walk on: a name, an id of the theory shelf, or half steps from the home note', WORDS.tune_scale);
F('tuning', text, r => r.tuning?.name, (r, v, c) => { r.tuning = c.tuning ? copy(c.tuning(v)) : { name: v }; }, 'A tuning from Chords');
// what it takes from the theory shelf. Its lessons play the same records
const theory = (r, k, v) => { (r.theory ||= {})[k] = v; };
F('theory.rhythm', (v, f, c) => onShelf('rhythm')(v) || cycleFits(v, c), r => r.theory?.rhythm, (r, v) => theory(r, 'rhythm', v), 'Its cycle, as the theory shelf has it: the drummer plays those strokes, on those drums. A timeline is what all keep to', shelfOf('rhythm'));
F('theory.step', whole(1, 8), r => r.theory?.step, (r, v) => theory(r, 'step', v), 'The sixteenths in one of its pulses, where it goes at another speed than on the shelf');
F('theory.player', v => ['drums', ...Object.keys(EXTRAS).filter(k => EXTRAS[k] === 'DRUMS')].includes(v) ? '' : 'needs drums or percussion', r => r.theory?.player, (r, v) => theory(r, 'player', v), 'Who plays the cycle: drums, unless it says percussion', { drums: 1, percussion: 1 });
F('theory.scale', v => onShelf('scale')(v) || Scales.check(v), r => r.theory?.scale, (r, v) => theory(r, 'scale', v), 'Its scale, as the theory shelf has it: what the chords and the lines are made of, unless scale and tune_scale say otherwise', shelfOf('scale'));
F('theory.tuning', onShelf('tuning'), r => r.theory?.tuning, (r, v) => theory(r, 'tuning', v), 'Its tuning, as the theory shelf has it', shelfOf('tuning'));
F('harmony.voicing', word(WORDS.voicing), r => uncode(WORDS.voicing, r.chord), (r, v) => { r.chord = code(WORDS.voicing, v); }, 'How full the chords are', WORDS.voicing);
F('harmony.cycle', degrees, () => undefined, () => {}, 'One chord cycle for all sections, unless verse, chorus or bridge says otherwise');
F('harmony.follow', word(WORDS.follow), r => uncode(WORDS.follow, r.follow), (r, v) => { r.follow = code(WORDS.follow, v); }, 'How the lines move with the chords', WORDS.follow);
['verse', 'chorus', 'bridge'].forEach((part, i) => F('harmony.' + part, degrees, r => r.choose?.cycles?.[i]?.map(c => c.map(chordOut)) || (r.changes?.[i] || r.cycles[i]).map(chordOut), (r, v) => { const l = (Array.isArray(v[0]) ? v : [v]).map(c => c.map(chordIn)); r.cycles[i] = l[0].map(x => isMap(x) ? x.d : x); if (l[0].some(isMap)) (r.changes ||= [null, null, null])[i] = l[0]; if (l.length > 1) (choose(r).cycles ||= {})[i] = l; }, 'The chords of a ' + part + ', a bar each'));
on('harmony.held', 'hold', 'A chord that changes each bar lasts two');
on('harmony.settle', 'anchor', 'Long notes move onto the chord');
flagged('harmony.lean', 'LEAN', 'The bar before a change leans into it');
flagged('harmony.split', 'SPLIT', 'A dominant shares its bar with the chord before it');
on('harmony.blues', 'blues', 'Dominant chords under a blues-scale lead');
on('harmony.major_home', 'majorTonic', 'A major chord on 1, whatever the scale');
F('form.plan', v => names(v, x => Object.hasOwn(PLANS, x.toLowerCase()), 'plan'), r => r.choose?.plan ? Object.fromEntries(r.choose.plan) : Object.keys(PLANS).find(k => PLANS[k][1] === r.form && (r.form || PLANS[k][0] === r.plan)),
  (r, v) => { const p = PLANS[heaviest(v).toLowerCase()]; r.plan = p[0]; if (p[1]) r.form = p[1]; if (isMap(v)) choose(r).plan = Object.entries(v).map(([k, w]) => [k.toLowerCase(), w]); }, 'The order of its sections', PLANS);
kept('form.bars', 'secbars', v => [8, 12, 16].includes(v) ? '' : 'needs 8, 12 or 16', 'Bars in a full section', { 8: 1, 12: 1, 16: 1 });
F('form.energy', energy, r => r.contour?.map(x => Math.round(x * 100)) || uncode(WORDS.energy, r.curve || 'AUTO'), (r, v) => { if (Array.isArray(v)) r.contour = v.map(x => x / 100); else if (v.toLowerCase() !== 'auto') r.curve = code(WORDS.energy, v); }, 'How full it is from start to end', WORDS.energy);
flagged('form.even', 'SQUARE', 'No sections cut short or stretched, and no key change');
// a section of its own form: its parts, what is wrong with each, and how the record keeps it
const seats = () => [...MEMBERS, ...Object.keys(EXTRAS)], groove = (v, f, c) => lanesOk(v, f, c);
const styled = id => (v, f, c) => {
  const E = MAKERS[id]; if (typeof v === 'string') return Object.hasOwn(E.STYLES, v) ? '' : 'has no style called ' + v + '. Use ' + (near(v, Object.keys(E.STYLES)) || Object.keys(E.STYLES).slice(0, 6).join(', '));
  if (!isMap(v)) return 'needs a style, or a map such as {style: "' + Object.keys(E.STYLES)[0] + '"}';
  const no = Object.keys(v).find(k => !E.FIELDS[k]); return no ? 'has no ' + no : Object.keys(v).map(k => (bad => bad && k + ' ' + bad)(E.check(k, v[k], c.steps))).find(Boolean) || '';
};
const who = v => Array.isArray(v) && v.length && v.every(x => seats().includes(x)) ? '' : 'needs players from ' + says(seats());
const INTO = { steps: 1, 'leads in': 1 };
/** "steps", "leads in", or how many bars before the section the band starts to turn */
const intoOk = v => typeof v === 'number' ? (Number.isInteger(v) && v >= 1 && v <= 16 ? '' : 'needs whole bars, 1 to 16') : word(INTO)(v);
const intoIn = v => typeof v === 'number' ? v : v.toLowerCase();
/** @param {unknown} v */
const scoreOk = v => Array.isArray(v)&&v.length<=4096&&v.every(q=>isMap(q)&&typeof q.seat==='string'&&
  !whole(0,255)(q.bar)&&!whole(0,7)(q.repeat)&&(q.section==null||!whole(0,255)(q.section))&&
  Array.isArray(q.notes)&&q.notes.length<=512&&q.notes.every(n=>isMap(n)&&!whole(0,255)(n.s)&&
    !whole(0,127)(n.n)&&typeof n.l==='number'&&n.l>0&&n.l<=256&&!whole(0,127)(n.v)&&
    (n.w==null||typeof n.w==='string')))?'':'needs musical bars with a player, pass and valid notes';
const SECTION = {
  writtenBars: ['written bars of this section, by player and pass',scoreOk],
  transition: ['the outgoing transition, length, wet mix and strength', (/** @type {unknown} */ x) => isMap(x)&&typeof x.mode==='string'&&
    (x.mode==='OFF'||root.S88?.REMIX_MODES?.includes(x.mode)||(!root.S88?.REMIX_MODES&&/^[A-Z -]{1,24}$/.test(x.mode)))&&
    (x.length==null||['1/4 BAR','1/2 BAR','1 BAR','2 BARS','4 BARS','8 BARS'].includes(String(x.length)))&&
    [x.mix,x.amount].every(n=>n==null||!whole(0,100)(n))?'':'needs a transition mode, length and percentages'],
  role: ['what it is, such as verse', v => ROLES.includes(String(v).toUpperCase()) ? '' : 'needs ' + says(ROLES).toLowerCase()],
  name: ['what it is called', v => typeof v === 'string' && /^[^"\\]{1,16}$/.test(v) ? '' : 'needs a name of 16 letters or fewer'],
  bars: ['its bars', whole(1, 64)], times: ['how often it is played', whole(1, 8)], chance: ['how often a song has it', number(1, 100)],
  with: ['who plays', who], calls: ['who comes in for its last bar only, to lead the others into what follows, such as ["drums"]', who],
  tempo: ['its speed in hundredths of the song\'s: 60, or [60, 100] from its start to its end, or up to 17 it goes through on the way', v => { const l = [].concat(v); return l.length > 0 && l.length < 18 && l.every(x => !number(20, 300)(x)) ? '' : 'needs hundredths of the song\'s tempo: 60, or [60, 100] from its start to its end'; }],
  into: ['how the band comes to its speed: "steps" to it on its first beat, "leads in" over the bar before, or 4 to turn over the last four. Left out, the size of the change says', intoOk],
  meter: ['its own bar, such as 7/8. What is written in the section is written in that bar', v => v !== NO_BEAT && stepsOf(v) ? '' : 'needs ' + says(Object.keys(METERS)) + ', or its groups of eighths'],
  key: ['how far its key is from the song\'s, such as "fifth up"', v => word(WORDS.away)(v)],
  scale: ['its own scale, for the chords and the tune', v => scaleIn(WORDS.tune_scale)(v)],
  chords: ['its own chords, a bar each', v => Array.isArray(v?.[0]) ? 'needs chords, a bar each' : degrees(v)],
  comping: ['the style its chords are struck in, or the fields of comping', styled('comping')], bassline: ['the style of its bass, or the fields of bassline', styled('bassline')], melody: ['the style of its tune, or the fields of melody', styled('melody')],
  groove: ['the drummer\'s bar in it, such as {kick: [0, 8], snare: [4, 12]}', groove],
  line: ['its tune, played as written: notes as [step, degree, length], up to 32 bars', (v, f, c) => free(v, 32)(f, c)],
  lead: ['who has the tune, or a list of players who take it in turns, such as ["lead", "counter"]', v => typeof v === 'string' ? who([v]) : who(v)],
  words: ['what is sung in it, a hyphen between the syllables of a word: "o-ver the moun-tain, the wind is sing-ing"', v => text(v)],
  opens: ['the players whose filter opens from its start to its end', who], riser: ['a rising noise as long as the section', flag],
};
const sectionOk = (s, f, c) => {
  if (!isMap(s) || !s.role) return 'needs sections such as {role: "verse", bars: 8}';
  const k = Object.keys(s).find(q => !SECTION[q]); if (k) return 'has a section with ' + k + '. A section takes ' + says(Object.keys(SECTION)).replace(/ or /, ' and ');
  const own = s.meter && !SECTION.meter[1](s.meter) ? { ...c, meter: s.meter, steps: stepsOf(s.meter) } : c;
  for (const q of Object.keys(s)) { const bad = SECTION[q][1](s[q], f, own); if (bad) return 'has a ' + s.role + ' whose ' + q + ' ' + bad; }
  return '';
};
// what a section says of its own music, kept beside its role and its bars: [field, record to script, script to record]
const same1 = v => copy(v), OWN_MUSIC = {
  transition:[same1,same1],
  meter: [x => meterOf({ meter: x }), meterId], key: [x => uncode(WORDS.away, x), v => code(WORDS.away, v)],
  scale: [x => scaleWord(WORDS.tune_scale, x), v => scaleId(WORDS.tune_scale, v)], chords: [x => x.map(chordOut), v => v.map(chordIn)],
  comping: [same1, same1], bassline: [same1, same1], melody: [same1, same1], line: [same1, same1], words: [same1, same1], lead: [x => x.length > 1 ? copy(x) : x[0], v => [].concat(v)], opens: [same1, same1], riser: [Boolean, Number],
  groove: [x => Object.fromEntries(Object.entries(x).map(([k, l]) => [LANE_OF[k], copy(l)])), v => Object.fromEntries(Object.entries(v).map(([k, l]) => [LANES[k], copy(l)]))],
};
const sectionOut = s => {
  const o = { role: s.role.toLowerCase() };
  if (s.writtenBars) Object.assign(o,{writtenBars:copy(s.writtenBars)});
  if (s.name) o.name = s.name; if (s.bars) o.bars = s.bars; if (s.reps > 1) o.times = s.reps; if (s.keep < 100) o.chance = s.keep;
  if (s.with) o.with = s.with.slice(); if (s.calls) o.calls = s.calls.slice(); if (s.tempo) o.tempo = copy(s.tempo); if (s.into) o.into = s.into;
  for (const k in OWN_MUSIC) if (s.own?.[k] !== undefined) o[k] = OWN_MUSIC[k][0](s.own[k]);
  return o;
};
const sectionIn = s => {
  const o = { role: s.role.toUpperCase(), bars: s.bars || 0, reps: s.times || 1, keep: s.chance ?? 100, use: [-1, -1, -1] }, own = {};
  if (s.writtenBars) Object.assign(o,{writtenBars:copy(s.writtenBars)});
  if (s.name) o.name = s.name; if (s.with) o.with = s.with.slice(); if (s.calls) o.calls = s.calls.slice(); if (s.tempo) o.tempo = copy(s.tempo); if (s.into) o.into = intoIn(s.into);
  for (const k in OWN_MUSIC) if (s[k] !== undefined && s[k] !== false) own[k] = OWN_MUSIC[k][1](s[k]);
  if (Object.keys(own).length) o.own = own;
  return o;
};
F('form.sections', (v, f, c) => list(v, 'of sections') || v.map(s => sectionOk(s, f, c)).find(Boolean) || '', r => r.sections?.map(sectionOut), (r, v) => { if (v.length) r.sections = v.map(sectionIn); },
  'Use {again: "Name"} to repeat one earlier named section. Override fields or clear them with none. Each section has a role and may have ' + Object.entries(SECTION).filter(([k]) => k !== 'role').map(([k, [about]]) => k + ' (' + about + ')').join(', '));
F('form.into', intoOk, r => r.into, (r, v) => { r.into = intoIn(v); }, 'How the band comes to a section\'s own speed: "steps" to it on the first beat, as from one movement to the next, "leads in" over the bar before, or how many bars it turns over. Left out, the size of each change says', INTO);
F('form.wait', v => [].concat(v).length <= 2 && [].concat(v).every(x => typeof x === 'number' && x >= 0 && x <= 4) ? '' : 'needs beats from 0 to 4, or [with no drums, with the drums]', r => r.wait, (r, v) => { r.wait = copy(v); }, 'Beats that a pause adds, for the pauses dial. [2, 0] is two, and none where the drums play');
F('form.must', v => list(v, 'of sections') || (v.every(x => ROLES.includes(String(x).toUpperCase())) ? '' : 'needs sections: ' + ROLES.join(', ').toLowerCase()), r => r.must?.map(x => x.toLowerCase()), (r, v) => { if (v.length) r.must = v.map(x => x.toUpperCase()); }, 'Sections every song has');
F('form.length', v => Array.isArray(v) && v.length === 2 && v.every(x => Number.isInteger(x) && x >= 0 && x < 1000) && v[0] <= v[1] ? '' : 'needs [least, most] bars', r => r.barsHi ? [r.barsLo || 0, r.barsHi] : undefined, (r, v) => { [r.barsLo, r.barsHi] = v; }, 'The bars in a song, [least, most]');
F('form.key_change', v => LIFTS.includes(v) ? '' : 'needs -1 for never, 0 for now and then, or 1 to 3 semitones', r => r.lift || 0, (r, v) => { if (v) r.lift = v; }, 'The key change at the peak: -1 never, 0 now and then, 1 to 3 up', { '-1': 1, 0: 1, 1: 1, 2: 1, 3: 1 });
F('practice', word(WORDS.practice), r => uncode(WORDS.practice, r.practice), (r, v) => { r.practice = code(WORDS.practice, v); }, 'How the players share the time', WORDS.practice);
F('turns', v => Array.isArray(v) && v.length === 2 && v.every(x => Number.isInteger(x) && x >= 1 && x <= 8) ? '' : 'needs [the leader\'s bars, the group\'s], such as [2, 2]', r => r.turns, (r, v) => { r.turns = copy(v); }, 'Call and response: [the leader\'s bars, the group\'s]. The voice that plays "refrain" is the group');
// the pattern everybody keeps to: a bell, a clave, claps. It may run four bars
const longer = bars => (v, f, c) => steps(v, f, { ...c, steps: c.steps * bars });
F('timeline.steps', (v, f, c) => longer(4)(v, f, c) || (v.length && v.every(Number.isInteger) ? '' : 'needs the steps of its strokes'), r => r.timeline?.steps, (r, v) => { (r.timeline ||= { follow: 70 }).steps = copy(v); }, 'The pattern all keep to, from step 0, up to four bars');
F('timeline.follow', whole(0, 100), r => r.timeline?.follow, (r, v) => { (r.timeline ||= {}).follow = v; }, 'How far the bass, the chords and the tune are drawn onto it');

// how it is played apart from what is written: each a number from 0 to 100 (genre-dials.js)
for (const d of Object.values(DIALS)) F('dials.' + d.name, whole(0, 100), r => r.dials?.[d.name], (r, v) => { (r.dials ||= {})[d.name] = v; }, d.about + (d.mid ? ', 50 as written' : ''));

// what a hand does with what is written (generators/played.js): a word for everybody, or by player. Left out, the kind of record says
const Played = root.S88Played || require('./generators/played.js'), WHOSE = ['all', ...MEMBERS, ...Object.keys(EXTRAS)];
const byPlayer = words => v => { if (!isMap(v)) return word(words)(v) + (typeof v === 'string' && Object.hasOwn(words, v.toLowerCase()) ? '' : ', or players and a word for each, such as {all: "' + Object.keys(words)[0] + '"}'); const k = Object.keys(v).find(q => !WHOSE.includes(q)); if (k !== undefined) return 'has no player called ' + k + '. Use ' + says(WHOSE); return Object.entries(v).map(([q, x]) => word(words)(x) && q + ' ' + word(words)(x)).find(Boolean) || ''; };
for (const [k, words, about] of [['repeats', Played.REPEATS, 'What changes when a figure comes round again. A sequencer, a gong cycle and a written score are exact'], ['dynamics', Played.DYNAMICS, 'How far its loudness moves with the phrase and the beat'], ['accents', Played.ACCENTS, 'Where it leans'],
  ['strums', Played.STRUMS, 'How the notes of a chord are struck. Left out, the instrument says'], ['room', Played.ROOM, 'What an accompaniment does for the tune']])
  F('played.' + k, byPlayer(words), r => r.played?.[k], (r, v) => { (r.played ||= {})[k] = typeof v === 'string' ? v.toLowerCase() : Object.fromEntries(Object.entries(v).map(([who, w]) => [who, w.toLowerCase()])); }, about, words);

// what a part does when it comes back (generators/returns.js): one word for the first time, the next for the second
const Returns = root.S88Returns || require('./generators/returns.js'), AS_WAS = 'plain';
const comeBack = words => v => { const l = [].concat(v); return l.length < 1 || l.length > 4 ? 'needs 1 to 4 words, one for each time' : l.map(w => w === AS_WAS ? '' : word(words)(w)).find(Boolean) || ''; };
const returning = (who, words, about) => F('returns.' + who, comeBack(words), r => { const l = r.returns?.[who]?.map(w => w || AS_WAS); return l?.length === 1 ? l[0] : l; }, (r, v) => { (r.returns ||= {})[who] = [].concat(v).map(w => (w === AS_WAS ? '' : w.toLowerCase())); }, about, { ...words, [AS_WAS]: 'As it was' });
for (const who of ['lead', 'bass', 'chords', 'drums']) returning(who, Returns.WAYS[who], 'What it does when it comes back: a word for the first time, another for the second');
returning('last', Returns.WAYS.lead, 'What the lead does the last time its tune comes back');
returning('harmony', Returns.WAYS.harmony, 'Other chords where the same ones come back. Not over a drone');
F('returns.turn', flag, r => r.returns?.turn, (r, v) => { if (v) (r.returns ||= {}).turn = true; }, 'The bar before a part comes back leads there, by the chord a fifth above');
for (const [who, role] of Object.entries(EXTRAS)) if (role !== 'DRUMS') returning(who, { ...Company.WAYS[role], ...Returns.TUNE }, 'What it does when what it played comes back: another of its ways, or its tune changed');

// the drummer's bar, and what always and never happens in it
for (const [name, k] of Object.entries(LANES)) F('drums.' + name, steps, r => { const t = r.drums[k]; if (!t) return []; const p = r.chance?.[k] || {}; return [...t].flatMap((c, i) => c === '.' ? [] : [c === 'X' || p[i] ? Object.assign({ at: i }, c === 'X' ? { hard: true } : {}, p[i] ? { chance: p[i] } : {}) : i]); },
  (r, v, c) => { if (!v.length) return; const a = Array(c.steps).fill('.'); for (const h of v) { const at = isMap(h) ? h.at : h; a[at] = h.hard ? 'X' : 'x'; if (h.chance && h.chance < 100) ((r.chance ||= {})[k] ||= {})[at] = h.chance; } r.drums[k] = a.join(''); }, 'The steps it plays on, from 0');
const lanesOk = (v, f, c) => !isMap(v) ? 'needs drums and their steps, such as {kick: [0, 8]}' : Object.keys(v).find(k => !LANES[k]) ? 'has no drum called ' + Object.keys(v).find(k => !LANES[k]) : Object.values(v).map(s => steps(s, f, c)).find(Boolean) || '';
for (const [when, about] of [['always', 'Steps a drum plays in every bar it is in'], ['never', 'Steps a drum stays off']]) F('drums.' + when, lanesOk, r => r[when] && Object.fromEntries(Object.entries(r[when]).map(([k, s]) => [LANE_OF[k], s.slice()])), (r, v) => { if (Object.keys(v).length) r[when] = Object.fromEntries(Object.entries(v).map(([k, s]) => [LANES[k], s.slice()])); }, about);
F('drums.grooves', (v, f, c) => list(v, 'of other bars, such as {chance: 30, kick: [0, 10]}') || v.map(g => !isMap(g) || !(num(g.chance) && g.chance >= 1 && g.chance <= 99) ? 'needs a chance from 1 to 99 for each' : lanesOk(Object.fromEntries(Object.entries(g).filter(([k]) => k !== 'chance')), f, c)).find(Boolean) || '',
  r => r.choose?.drums?.map(g => Object.assign({ chance: g.chance }, copy(g.lanes))), (r, v) => { if (v.length) choose(r).drums = v.map(({ chance, ...lanes }) => ({ chance, lanes: copy(lanes) })); }, 'Other bars a song may use, and how often');
F('drums.then', (v, f, c) => list(v, 'of the bars after the first, such as [{kick: [0, 10]}]') || (v.length < 1 || v.length > 3 ? 'needs 1 to 3 bars' : v.map(b => lanesOk(b, f, c)).find(Boolean) || ''),
  r => r.then?.map(b => Object.fromEntries(Object.entries(b).map(([k, l]) => [LANE_OF[k], l.map(h => h.hard || h.chance ? Object.assign({ at: h.at }, h.hard ? { hard: true } : {}, h.chance ? { chance: h.chance } : {}) : h.at)]))),
  (r, v) => { r.then = v.map(b => Object.fromEntries(Object.entries(b).map(([k, l]) => [LANES[k], l.map(h => isMap(h) ? Object.assign({ at: h.at }, h.hard ? { hard: true } : {}, h.chance && h.chance < 100 ? { chance: h.chance } : {}) : { at: h })]))); }, 'The bars after the first, 1 to 3 of them, each the drums that differ');
F('drums.plays', flag, r => !(r.flags || []).includes('NOKIT'), (r, v) => { if (!v) r.flags.push('NOKIT'); }, 'Whether there is a drummer');
flagged('drums.rolls', 'ROLLS', 'The hat rolls at the end of a bar');
flagged('drums.steady', 'STEADY', 'No small fill every fourth bar');
flagged('drums.cycle', 'CYCLE', 'Played as written from start to end: no fill, no crash, no other feel');
flagged('drums.with_bass', 'LOCK', 'The hat keeps eighths while the bass is sparse');
makers('beat');
// chant: voices with no band, free on the grid (stellate.js chantCompose)
const chant = r => r.chant ||= {};
F('chant.kind', word(WORDS.chant), r => r.chant?.kind, (r, v) => { chant(r).kind = v.toLowerCase(); }, 'Voices alone, sung free of any beat: one line, a second voice beside it, or a drone under it', WORDS.chant);
F('chant.plan', word(WORDS.chant_plan), r => r.chant?.way, (r, v) => { chant(r).way = v.toLowerCase(); }, 'The order it is sung in, where it is not an antiphon and a psalm', WORDS.chant_plan);
F('chant.words', v => list(v, 'of lines') || (v.length && v.length <= 12 && v.every(x => typeof x === 'string' && /^[^"\\]{1,60}$/.test(x)) ? '' : 'needs 1 to 12 lines of words, each of 60 letters or fewer'), r => r.chant?.lines, (r, v) => { chant(r).lines = copy(v); }, 'What it sings, a line at a time');

// the players
F('drums.kit', (v, f, c) => names(v, c.kit, 'kit'), r => r.choose?.sounds?.[0] ? Object.fromEntries(r.choose.sounds[0]) : r.sounds[0].slice(4), (r, v) => { r.sounds[0] = 'KIT:' + heaviest(v); const l = isMap(v) ? Object.entries(v) : null; if (l) (choose(r).sounds ||= {})[0] = l; }, 'The kit', 'kit');
['bass', 'chords', 'lead'].forEach((who, i) => { const m = i + 1;
  F(who + '.sound', (v, f, c) => names(v, c.sound, 'sound'), r => r.choose?.sounds?.[m] ? Object.fromEntries(r.choose.sounds[m]) : r.sounds[m].slice(6), (r, v) => { r.sounds[m] = 'PATCH:' + heaviest(v); const l = isMap(v) ? Object.entries(v) : null; if (l) (choose(r).sounds ||= {})[m] = l; }, 'Its sound, or several and how often each is chosen', 'sound');
  F(who + '.player', text, r => r.who[i], (r, v) => { r.who[i] = v.toUpperCase(); }, 'Who plays it');
  F(who + '.line', (v, f, c) => i === 2 && c.written && !deep(v) ? free(v, 32)(f, c) : line(v, f, c), r => i === 2 && r.written || r.choose?.themes?.[i]?.map(t => lineOf(t, stepsOf(meterOf(r)))) || lineOf(r.themes[i], stepsOf(meterOf(r))), (r, v, c) => {
    // (played as written it may be longer and wider than a theme: the whole of it beside a theme of its first bars)
    if (i === 2 && c.written && !deep(v)) { r.written = copy(v); v = themeOf(v, c.steps); }
    const l = deep(v) ? v : [v]; r.themes[i] = lineText(l[0], c.steps); if (l.length > 1) (choose(r).themes ||= {})[i] = l.map(x => lineText(x, c.steps)); }, 'Its line: notes as [step, degree, length]' + (i === 2 ? '. With phrases "as written" it may run 32 bars and take any degree, or one outside the scale such as "#4"' : ''));
});
// what a generator is told: its parameters, from its own table
function makers(id) { const E = MAKERS[id]; for (const [k, [kind, about, words]] of Object.entries(E.FIELDS)) F(id + '.' + k, (v, f, c) => E.check(k, v, c.steps), r => r[id]?.[k], (r, v) => { (r[id] ||= {})[k] = k === 'style' ? v.toLowerCase() : copy(v); }, about, kind === 'style' ? E.STYLES : kind === 'words' ? words : undefined); }
on('bass.walks', 'walk', 'It walks in the solos');
flagged('bass.slides', 'ACID', 'It slides into notes and leans on the beats');
makers('bassline');
F('chords.plays', word(WORDS.plays), r => uncode(WORDS.plays, r.keys), (r, v) => { r.keys = code(WORDS.plays, v); }, 'Its line as chords, or as single notes', WORDS.plays);
F('chords.amp', word(WORDS.amp), r => uncode(WORDS.amp, r.amp), (r, v) => { r.amp = code(WORDS.amp, v); }, 'The guitar\'s amplifier', WORDS.amp);
makers('comping');
F('lead.phrases', word(WORDS.phrases), r => uncode(WORDS.phrases, r.sent), (r, v) => { r.sent = code(WORDS.phrases, v); }, 'How its phrases go', WORDS.phrases);
makers('melody');
makers('flow');
F('lead.chop', word(WORDS.chop), r => uncode(WORDS.chop, r.chop), (r, v) => { r.chop = code(WORDS.chop, v); }, 'How often a held syllable is cut and said over', WORDS.chop);
flagged('lead.in_thirds', 'HARM', 'A second voice in the choruses');
flagged('lead.tremolo', 'TREM', 'Long notes are picked over and over');
flagged('lead.hers', 'HERS', 'A woman sings it, though its way of singing is a man\'s');
flagged('lead.his', 'HIS', 'A man sings it, though its way of singing is a woman\'s');
const LANGUAGES = { english: 'EN', latin: 'LA', japanese: 'JA', spanish: 'ES', korean: 'KO', french: 'FR', german: 'DE', italian: 'IT', portuguese: 'PT' };
const VERSES = ['verse', 'chorus', 'bridge'];
F('words', v => !isMap(v) || !v.verse || !v.chorus ? 'needs {verse: ["the lines"], chorus: ["the lines"]}, and may have a bridge and a language' : v.language !== undefined && !LANGUAGES[v.language] ? 'has a language that needs ' + says(Object.keys(LANGUAGES))
  : Object.keys(v).some(k => k !== 'language' && !(VERSES.includes(k) && Array.isArray(v[k]) && v[k].length && v[k].every(l => typeof l === 'string' && l))) ? 'needs lines in quotes for its verse, its chorus and its bridge' : '',
  r => r.words && { ...(r.words.lang === 'EN' ? {} : { language: Object.keys(LANGUAGES).find(k => LANGUAGES[k] === r.words.lang) }), ...copy(r.words.text) },
  (r, v) => { r.words = { lang: LANGUAGES[v.language || 'english'], text: Object.fromEntries(VERSES.filter(k => v[k]).map(k => [k, copy(v[k])])) }; }, 'What its singers sing, when nobody writes them a lyric: lines for the verses, taken in turn, the chorus and the bridge, a hyphen between the syllables of a word');
F('lead.sings', text, (/** @type {GenreSaid} */ r) => r.voice, (/** @type {GenreSaid} */ r, /** @type {string} */ v) => { r.voice = v.toUpperCase(); }, 'How the singer sings', 'voice');
const MUTED = 'Muted: a mute in the bell of a horn, a hand on the strings of anything plucked, a darker tone for the rest';
const UNUSED = '. Kept with the genre: nothing uses it yet';
const LOOPED = 'The beats of its part that go round, whatever the bar has: 5 or 7 beside a band in four, or loops that never meet';
const OPENS = 'The bars its filter takes to open, from closed to bright, over and over';
/** @param {unknown} v */
const spaceLfoOk = v => {
  if (!isMap(v)) return 'needs {shape, rate?, size?, sync?, phase?, tilt?}';
  const shape = String(v.shape || '').toLowerCase();
  if (!Object.hasOwn(Intel.SPACE_LFO_SHAPES, shape) || shape === 'off') return 'shape needs ' + says(Object.keys(Intel.SPACE_LFO_SHAPES).filter(k => k !== 'off'));
  if (v.rate !== undefined && number(0, 100)(v.rate)) return 'rate ' + number(0, 100)(v.rate);
  if (v.size !== undefined && number(0, 100)(v.size)) return 'size ' + number(0, 100)(v.size);
  if (v.sync !== undefined && flag(v.sync)) return 'sync ' + flag(v.sync);
  if (v.phase !== undefined && number(0, 360)(v.phase)) return 'phase ' + number(0, 360)(v.phase);
  if (v.tilt !== undefined && number(-90, 90)(v.tilt)) return 'tilt ' + number(-90, 90)(v.tilt);
  const bad = Object.keys(v).find(k => !['shape', 'rate', 'size', 'sync', 'phase', 'tilt'].includes(k));
  return bad ? 'has no ' + bad : '';
};
/** @param {unknown} v */
const vocalOk = v => {
  if (!isMap(v)) return 'needs {style?, breath?, vibrato?, register?}';
  if (v.style !== undefined && word(Intel.VOCAL_STYLES)(v.style)) return 'style ' + word(Intel.VOCAL_STYLES)(v.style);
  if (v.breath !== undefined && number(0, 100)(v.breath)) return 'breath ' + number(0, 100)(v.breath);
  if (v.vibrato !== undefined && number(0, 100)(v.vibrato)) return 'vibrato ' + number(0, 100)(v.vibrato);
  if (v.register !== undefined && word(Intel.VOCAL_REGISTERS)(v.register)) return 'register ' + word(Intel.VOCAL_REGISTERS)(v.register);
  const bad = Object.keys(v).find(k => !['style', 'breath', 'vibrato', 'register'].includes(k));
  return bad ? 'has no ' + bad : '';
};
/** a field of where a player stands: who it is in a script, and the chair (or the name) it is kept by @param {string} who @param {string} seat @param {'depth' | 'height' | 'mic' | 'mic_near' | 'space_lfo'} key @param {(v: unknown) => string} ok @param {string} about @param {(v: GenreValue) => GenreValue} [as] @param {object} [words] */
const seated = (who, seat, key, ok, about, as = copy, words) => F(who + '.' + key, ok, (/** @type {{ stage3d?: { [seat: string]: GenreSaid } }} */ r) => r.stage3d?.[seat]?.[key],
  (/** @type {{ stage3d?: { [seat: string]: GenreSaid } }} */ r, /** @type {GenreValue} */ v) => { ((r.stage3d ||= {})[seat] ||= {})[key] = as(v); }, about, words);
/** a field of a group that a genre keeps as it is said @param {'space' | 'performer' | 'transform' | 'qualities' | 'notation' | 'canvas' | 'performance'} group @param {string} key @param {(v: unknown) => string} ok @param {string} about @param {object} [words] */
const grouped = (group, key, ok, about, words) => F(group + '.' + key, ok, (/** @type {{ [group: string]: GenreSaid | undefined }} */ r) => r[group]?.[key],
  (/** @type {{ [group: string]: GenreSaid | undefined }} */ r, /** @type {GenreValue} */ v) => { (r[group] ||= {})[key] = typeof v === 'string' ? v.toLowerCase() : copy(v); }, about, words);
/** the word as its list has it, however its letters were typed @param {object} words @returns {(v: GenreValue) => GenreValue} */
const asIn = words => v => Object.keys(words).find(k => k.toLowerCase() === String(v).toLowerCase());
/** @param {unknown} v */
const qualityCurveOk = v => Array.isArray(v)
  ? (v.length >= 2 && v.length <= 16 && v.every(x => num(x) && x >= 0 && x <= 100) ? '' : 'needs 2 to 16 numbers from 0 to 100')
  : number(0, 100)(v);
/** @param {unknown} v */
const transformStepOk = v => {
  if (!isMap(v) || typeof v.tile !== 'string' || !v.tile) return 'needs steps like {tile: "invert", params?: {...}}';
  const bad = Object.keys(v).find(k => !['tile', 'params'].includes(k));
  if (bad) return 'has no ' + bad;
  if (v.params !== undefined && !isMap(v.params)) return 'params needs a map';
  return '';
};
MEMBERS.forEach((who, m) => {
  const col = (i, zero) => [r => r.colour[m][i] || zero, (r, v) => { r.colour[m][i] = v; }];
  if (m) F(who + '.octave', whole(-3, 3), r => r.octaves?.[m] || 0, (r, v) => { if (v) (r.octaves ||= {})[m] = v; }, 'Octaves up, or down below 0, from where its sound lies');
  F(who + '.level', whole(-60, 60), r => r.trim[m], (r, v) => { r.trim[m] = v; }, 'Louder or softer, in half decibels');
  if (m) F(who + '.mute', flag, r => !!r.mutes?.[m], (r, v) => { if (v) (r.mutes ||= {})[m] = 1; }, MUTED);
  F(who + '.loop', number(0.5, 64), r => r.loops?.[m], (r, v) => { (r.loops ||= {})[m] = v; }, LOOPED);
  if (m) F(who + '.opens', whole(1, 64), r => r.opens?.[m], (r, v) => { (r.opens ||= {})[m] = v; }, OPENS);
  F(who + '.dark', whole(0, 3), r => r.tone[m], (r, v) => { r.tone[m] = v; }, 'How far the top is closed, 0 to 3');
  F(who + '.pan', whole(-100, 100), ...col(9, 0), 'Left below 0, right above');
  seated(who, String(m), 'depth', number(0, 100), 'Front-to-back stage depth: 0 front, 100 back');
  seated(who, String(m), 'height', number(-100, 100), 'Vertical height in the 3D Space Cube: -100 low to 100 high');
  seated(who, String(m), 'mic', wordCI(Intel.MICS), 'Microphone profile from ui/presets/mics.json', asIn(Intel.MICS), Intel.MICS);
  seated(who, String(m), 'mic_near', number(0, 30), 'Distance from the microphone in metres (0 to 30)');
  seated(who, String(m), 'space_lfo', spaceLfoOk, '3D Space Cube motion LFO: {shape: "orbit"|"fig8"|"helix"|"pendulum"|"bounce"|"drift", rate?, size?, sync?, phase?, tilt?}', v => isMap(v) ? copy({ ...v, shape: String(v.shape).toLowerCase() }) : undefined, Object.fromEntries(Object.keys(Intel.SPACE_LFO_SHAPES).filter(k => k !== 'off').map(k => [k, 1])));
  F(who + '.chorus', whole(0, 127), ...col(3, 0), 'How much goes to the chorus');
  F(who + '.echo', whole(0, 127), ...col(4, 0), 'How much goes to the echo');
  F(who + '.reverb', whole(0, 127), ...col(5, 0), 'How much goes to the reverb');
  const part = (path, words, amounts, about, has, read, put) => F(who + '.' + path, v => !isMap(v) ? 'needs ' + about.toLowerCase() : has(v) || Object.keys(v).map(k => k === words[0] ? '' : amounts[k] ? amounts[k](v[k]) && k + ' ' + amounts[k](v[k]) : 'has no ' + k).find(Boolean) || '', read, put, about, words[1]);
  part('effect', ['type', WORDS.effect], { amount: whole(0, 100), mix: whole(0, 100) }, 'An effect: {type: "phaser", amount: 50, mix: 80}', v => v.type === 'none' ? '' : word(WORDS.effect)(v.type) && 'type ' + word(WORDS.effect)(v.type), r => { const [t, amount, mix] = r.colour[m]; return t === 'OFF' ? undefined : { type: uncode(WORDS.effect, t), amount, mix }; }, (r, v) => { if (v.type !== 'none') { r.colour[m][0] = code(WORDS.effect, v.type); r.colour[m][1] = v.amount ?? 50; r.colour[m][2] = v.mix ?? 100; } });
  part('moves', ['shape', WORDS.wave], { depth: whole(0, 100), every: v => ['free', '1/8', '1/4', '1/2', '1 bar', '2 bars', '4 bars'].includes(v) ? '' : 'needs free, 1/8, 1/4, 1/2, 1 bar, 2 bars or 4 bars' }, 'A slow movement: {shape: "tremolo", depth: 25, every: "1/8"}', v => word(WORDS.wave)(v.shape) && 'shape ' + word(WORDS.wave)(v.shape),
    r => { const c = r.colour[m]; return c[6] === 'NONE' ? undefined : Object.assign({ shape: uncode(WORDS.wave, c[6]), depth: c[7] }, c[8] === 'FREE' ? {} : { every: EVERY[c[8]] }); }, (r, v) => { r.colour[m][6] = code(WORDS.wave, v.shape); r.colour[m][7] = v.depth ?? 20; r.colour[m][8] = uncode(EVERY, v.every || 'free'); });
  part('grows', ['type', 'insert'], { part: v => typeof v === 'string' ? '' : 'needs a part', low: whole(0, 100), high: whole(0, 100) }, 'An effect that opens with the part: {type: "MODLAB", low: 6, high: 20}', v => typeof v.type === 'string' ? '' : 'needs a type', r => { const x = (r.motion || []).find(q => q.m === m); return x && { type: x.type, ...(x.part ? {part:x.part} : {}), low: x.low, high: x.high }; }, (r, v) => { (r.motion ||= []).push({ m, type: v.type.toUpperCase(), ...(v.part ? {part:v.part} : {}), low: v.low ?? 0, high: v.high ?? 20 }); });
});
F('lead.vocal', vocalOk, r => r.vocal, (r, v) => { r.vocal = copy({ ...v, ...(v.style ? { style: String(v.style).toLowerCase() } : {}), ...(v.register ? { register: String(v.register).toLowerCase() } : {}) }); }, 'Voice Lab vocal school and tract profile: {style?, breath?, vibrato?, register?}' + UNUSED, Intel.VOCAL_STYLES);
const EVERY = { FREE: 'free', 8: '1/8', 4: '1/4', 2: '1/2', 1: '1 bar', '2BAR': '2 bars', '4BAR': '4 bars' };
// the players beside the four (generators/company.js), silent unless they have a sound
for (const [who, role] of Object.entries(EXTRAS)) {
  const of = r => (r.extras || []).find(x => x.name === who.toUpperCase()), to = r => { let x = of(r); if (!x) (r.extras ||= []).push(x = { name: who.toUpperCase(), role, sound: '', theme: '' }); return x; };
  F(who + '.sound', (v, f, c) => text(v) || names(v, role === 'DRUMS' ? c.kit : c.sound, role === 'DRUMS' ? 'kit' : 'sound'), r => of(r)?.sound || undefined, (r, v) => { to(r).sound = v; }, Company.SEATS[who].about, role === 'DRUMS' ? 'kit' : 'sound');
  const ways = { ...Company.WAYS[role], ...(role === 'KEYS' ? MAKERS.comping.STYLES : {}) }, exact = c => c.exact?.(who);   // (plays "as written")
  F(who + '.plays', (v, f, c) => typeof v !== 'string' || !Object.hasOwn(ways, v) ? 'needs ' + says(Object.keys(ways)) : v === 'as written' && !c.lined(who) ? 'needs a line for him to play as written' : '', r => of(r)?.plays, (r, v) => { to(r).plays = v; }, 'How it joins in', ways);
  if (role !== 'DRUMS')
  F(who + '.line', (v, f, c) => deep(v) ? 'needs one line' + (exact(c) ? '' : ', up to four bars of it') : exact(c) ? free(v, 32)(f, c) : line(v, f, c),
    r => of(r)?.written || (of(r)?.theme ? lineOf(of(r).theme, stepsOf(meterOf(r))) : undefined),
    (r, v, c) => { const x = to(r); if (exact(c)) x.written = copy(v); x.theme = lineText(exact(c) ? themeOf(v, c.steps) : v, c.steps); },
    'Its line: notes as [step, degree, length]. Played "as written" it may run 32 bars and take any degree, or one outside the scale such as "#4"');
  else {
  F(who + '.steps', (v, f, c) => !isMap(v) ? 'needs drums and their steps, such as {bell: [0, 4, 6]}' : Object.keys(v).find(k => !LANES[k]) ? 'has no drum called ' + Object.keys(v).find(k => !LANES[k]) : Object.values(v).map(s => longer(16)(s, f, c)).find(Boolean) || '',
    r => of(r)?.lanes && Object.fromEntries(Object.entries(of(r).lanes).map(([k, l]) => [LANE_OF[k], l.map(h => h.hard || h.chance ? copy(h) : h.at)])), (r, v) => { to(r).lanes = Object.fromEntries(Object.entries(v).map(([k, l]) => [LANES[k], l.map(h => isMap(h) ? copy(h) : { at: h })])); }, 'Its own steps, up to sixteen bars of them, round and round');
  F(who + '.bars', whole(1, 16), r => of(r)?.round, (r, v) => { to(r).round = v; }, 'The bars its steps take to come round');
  }
  F(who + '.player', v => text(v) || (/^[^"\\]{1,12}$/.test(v.trim()) ? '' : 'needs a name of 12 letters or fewer'), r => of(r)?.who, (r, v) => { to(r).who = v.trim().toUpperCase(); }, 'Who plays it');
  if (role === 'LEAD') F(who + '.words', text, r => of(r)?.words, (r, v) => { to(r).words = v; }, 'What it sings, if it is a voice with words of its own. Left out, it sings the singer\'s');
  if (role !== 'DRUMS') F(who + '.octave', whole(-3, 3), r => of(r)?.octave, (r, v) => { to(r).octave = v; }, 'Octaves up, or down below 0, from where its sound lies');
  F(who + '.level', whole(-60, 60), r => of(r)?.trim, (r, v) => { to(r).trim = v; }, 'Louder or softer, in half decibels');
  /** @param {string} key @param {(v: unknown) => string} ok @param {string} about */
  const own = (key, ok, about) => F(who + '.' + key, ok, r => of(r)?.[key], (r, v) => { to(r)[key] = v; }, about);
  own('pan', whole(-100, 100), 'Left below 0, right above'); own('echo', whole(0, 127), 'How much goes to the echo'); own('reverb', whole(0, 127), 'How much goes to the reverb');
  own('loop', number(0.5, 64), LOOPED);
  seated(who, who, 'depth', number(0, 100), 'Front-to-back stage depth: 0 front, 100 back');
  seated(who, who, 'height', number(-100, 100), 'Vertical height in the 3D Space Cube: -100 low to 100 high');
  seated(who, who, 'mic', wordCI(Intel.MICS), 'Microphone profile from ui/presets/mics.json', asIn(Intel.MICS), Intel.MICS);
  seated(who, who, 'mic_near', number(0, 30), 'Distance from the microphone in metres (0 to 30)');
  seated(who, who, 'space_lfo', spaceLfoOk, '3D Space Cube motion LFO: {shape, rate?, size?, sync?, phase?, tilt?}', v => isMap(v) ? copy({ ...v, shape: String(v.shape).toLowerCase() }) : undefined, Object.fromEntries(Object.keys(Intel.SPACE_LFO_SHAPES).filter(k => k !== 'off').map(k => [k, 1])));
  if (role !== 'DRUMS') { F(who + '.mute', flag, r => of(r)?.mute ? true : undefined, (r, v) => { if (v) to(r).mute = 1; }, MUTED); own('opens', whole(1, 64), OPENS); }
}
// how it is produced: the lists the composer keeps by kind of music
F('style.sound', text, (/** @type {GenreSaid} */ r) => r.style, (/** @type {GenreSaid} */ r, /** @type {string} */ v) => { r.style = v.toLowerCase(); }, 'The kind of record it sounds like', 'style');
F('style.mix', text, (/** @type {GenreSaid} */ r) => r.tag, (/** @type {GenreSaid} */ r, /** @type {string} */ v) => { r.tag = v.toUpperCase(); }, 'The mix it takes', 'mix');
F('style.like', text, (/** @type {GenreSaid} */ r) => r.as, (/** @type {GenreSaid} */ r, /** @type {string} */ v) => { r.as = v.toUpperCase(); }, 'The genre whose idioms it keeps', 'genre');
on('style.air', 'air', 'Brighter: an exciter on the lead and the chords');
kept('style.glue', 'glue', whole(0, 9), 'How hard the band is pressed together');
kept('console', 'console', text, 'The console its songs are mixed through, by name', 'console');
F('room', word(Intel.STUDIO_TEMPLATES), (/** @type {GenreSaid} */ r) => r.room, (/** @type {GenreSaid} */ r, /** @type {string} */ v) => { r.room = v.toLowerCase(); }, 'A 3D Studio Template id from library/studio-templates/' + UNUSED, Intel.STUDIO_TEMPLATES);
F('era', wordCI(Intel.ERAS), r => r.era, (r, v) => { r.era = Object.keys(Intel.ERAS).find(k => k.toLowerCase() === v.toLowerCase()); }, 'How a new song of it is finished: as records of a time were', Intel.ERAS);
grouped('space', 'ir', word(Intel.VERBLAB_IRS), 'Built-in VERBLAB convolution impulse response (LabImpulses.h)', Intel.VERBLAB_IRS);
grouped('space', 'stage', word(Intel.STAGE_PRESETS), '3D Stage layout preset from ui/spl/rooms/stages.spl', Intel.STAGE_PRESETS);
grouped('space', 'size', number(0, 100), 'Acoustic stage size: 0 cafe corner, 100 cathedral');
grouped('space', 'walls', number(0, 100), 'How strongly the walls reflect (0 to 100)');
grouped('space', 'ear', number(0, 100), 'How far the listener stands from the front (0 to 100)');
grouped('space', 'aspect', number(0, 100), 'Horizontal width expansion of the 3D Space Cube (50 balanced, 100 wide)');
grouped('performer', 'profile', word(Intel.PERFORMER_PROFILES), 'A region’s way with Rast (egypt, syria) or Bayati (levant-folk): it moves one step of the tuning', Intel.PERFORMER_PROFILES);
grouped('performer', 'amount', number(0, 100), 'Strength of the regional intonation profile (0 to 100)');
grouped('performer', 'ornament', word(Intel.PERFORMER_ORNAMENTS), 'PerformerKit plucked-string ornament style' + UNUSED, Intel.PERFORMER_ORNAMENTS);
grouped('performer', 'timing', word(Intel.PERFORMER_TIMINGS), 'Expressive timing archetype' + UNUSED, Intel.PERFORMER_TIMINGS);
grouped('performer', 'articulation', word(Intel.PERFORMER_ARTICULATIONS), 'Default note articulation character' + UNUSED, Intel.PERFORMER_ARTICULATIONS);
kept('writtenBars','writtenBars',scoreOk,'Written bars in a generated form');
kept('actions','actions', v=>Array.isArray(v)&&v.length<=512&&v.every(x=>isMap(x)&&typeof x.seat==='string'&&
  typeof x.command==='string'&&(/^(insert\.(type|param|mix|lab|row)|auto\.points|voice\.[a-zA-Z.]+)$/.test(x.command))&&
  (x.value==null||num(x.value)))?'':'needs player commands with a seat and numeric values',
  'Ordered mix and voice commands, addressed by player and lab');
grouped('transform', 'steps', v => list(v, 'of transform steps') || v.map(transformStepOk).find(Boolean) || '', 'Transform tiles that the lead’s patterns go through, in order: [{tile, params?}]');
for (const axis of Intel.QUALITY_AXES) grouped('qualities', axis, qualityCurveOk, 'Default ' + axis + ' curve for genre-qualities.js (0 to 100, or array of 2 to 16 values)' + UNUSED);
grouped('notation', 'font', word(Intel.NOTATION_FONTS), 'Default SMuFL engraving font for NotationKit' + UNUSED, Intel.NOTATION_FONTS);
grouped('notation', 'accidentals', word(Intel.ACCIDENTALS), 'Microtonal accidental spelling in Notation view' + UNUSED, Intel.ACCIDENTALS);
grouped('notation', 'repeats', word(Intel.REPEATS_MODES), 'How repeats are shown in Notation view' + UNUSED, Intel.REPEATS_MODES);
grouped('canvas', 'paper', word(Intel.CANVAS_PAPERS), 'Default paper surface for Handwriting Canvas' + UNUSED, Intel.CANVAS_PAPERS);
grouped('canvas', 'density', word(Intel.DENSITIES), 'Default visual density hint for Handwriting Canvas' + UNUSED, Intel.DENSITIES);
grouped('performance', 'mode', word(Intel.PRACTICE_MODES), 'PerformanceKit grading window tightness' + UNUSED, Intel.PRACTICE_MODES);
grouped('performance', 'fours', flag, 'Invite live Trading Fours call-and-response mode' + UNUSED);
grouped('performance', 'tap_bars', whole(1, 8), 'Bars per live turn in call-and-response performance' + UNUSED);
kept('score', 'score', text, 'A printed score that plays in its place');
const AT = new Map(FIELDS.map(f => [f.path, f])), GROUPS = [...new Set(FIELDS.filter(f => f.path.includes('.')).map(f => f.path.split('.')[0]))];

// what a genre is before it says anything
const PLAIN = { dated: 'stellate', tempo: 120, meter: '4/4', feel: { swing: 50, on: 16, loose: false }, key: 'C', scale: 'major', tune_scale: 'major',
  harmony: { voicing: 'triads', follow: 'degree', verse: [1, 5, 6, 4], chorus: [1, 5, 6, 4], bridge: [6, 4, 1, 5], held: false, settle: false, lean: false, split: false, blues: false, major_home: false },
  form: { plan: 'song', bars: 8, energy: 'auto', even: false, key_change: 0 },
  drums: Object.assign({ plays: true, kit: 'Standard kit, sampled', rolls: false, steady: false, cycle: false, with_bass: false }, Object.fromEntries(Object.keys(LANES).map(k => [k, []])), { level: 0, dark: 0, pan: 0, chorus: 0, echo: 0, reverb: 0 }),
  bass: { sound: 'Finger bass, model', player: 'BASS', line: [], walks: false, slides: false, mute: false, octave: 0, level: 0, dark: 0, pan: 0, chorus: 0, echo: 0, reverb: 0 },
  chords: { sound: 'Grand piano, model', player: 'KEYS', line: [], plays: 'chords', mute: false, octave: 0, level: 0, dark: 0, pan: 0, chorus: 0, echo: 0, reverb: 0 },
  lead: { sound: 'Saw lead', player: 'LEAD', line: [], phrases: 'vary', in_thirds: false, tremolo: false, hers: false, his: false, mute: false, octave: 0, level: 0, dark: 0, pan: 0, chorus: 0, echo: 0, reverb: 0 }, style: { air: false, glue: 4 } };

// ---- maps
const get = (m, path) => path.split('.').reduce((o, k) => o == null ? undefined : o[k], m);
const set = (m, path, v) => { const ks = path.split('.'), last = ks.pop(); let o = m; for (const k of ks) o = isMap(o[k]) ? o[k] : (o[k] = {}); if (v === undefined) delete o[last]; else o[last] = v; return m; };
/** the record as a whole map */
function read(r) { r = Object.assign({ flags: [] }, r); if (!r.feel) r.feel = { swing: Math.max(50, Math.min(75, 50 + Math.round((r.swing | 0) / 4))), div: r.walk || r.plan === 'HEAD' || r.plan === 'BLUES' || r.meter === '128' ? 8 : 16 };
  const m = {}; for (const f of FIELDS) { const v = f.read(r); if (v !== undefined) set(m, f.path, copy(v)); } return m; }
/** b laid over a: a role's fields one by one, everything else whole; `none` takes a field away */
const over = (a, b) => { const o = copy(a) || {}; for (const g in MAKERS) { const w = WRITTEN[g]; if (b?.[g]?.style) delete o[g]; if (w && isMap(b?.[g]) && o[w]) delete o[w].line; if (w && b?.[w]?.line && !b[g]) delete o[g]; } for (const k of Object.keys(b || {})) { if (GROUPS.includes(k) && isMap(b[k])) { o[k] = isMap(o[k]) ? o[k] : {}; for (const q of Object.keys(b[k])) if (b[k][q] === null) delete o[k][q]; else o[k][q] = copy(b[k][q]); } else if (b[k] === null) delete o[k]; else o[k] = copy(b[k]); } return shelved(o, b || {}); };
// (a scale of the shelf is the chords' and the tune's, unless it says otherwise)
const shelved = (o, b) => { const id = b.theory?.scale; if (id) for (const k of ['scale', 'tune_scale']) if (b[k] === undefined) o[k] = scaleNamed(id, k); return o; };
/** what b says that a does not: over(a, differ(a, b)) is b */
const differ = (a, b) => { const o = {}; a = copy(a); b = copy(b); for (const g in MAKERS) { const w = WRITTEN[g]; if (!same(a[g]?.style, b[g]?.style)) delete a[g]; if (w && b[g]) { if (a[w]) delete a[w].line; if (b[w]) delete b[w].line; } else if (w && b[w]?.line) delete a[g]; } for (const f of FIELDS) { const x = get(a, f.path), y = get(b, f.path); if (!same(x, y)) set(o, f.path, y === undefined ? null : copy(y)); } for (const g in MAKERS) if (b[g] && o[g] && Object.values(o[g]).includes(null)) o[g] = copy(b[g]);
  const id = o.theory?.scale; if (id) for (const k of ['scale', 'tune_scale']) if (b[k] === scaleNamed(id, k)) delete o[k]; else o[k] = copy(b[k]); return o; };
const OWN = ['name', 'from', 'blend', 'about', 'tags', 'score', 'console', 'room', 'theory', 'words', 'returns', ...Object.keys(EXTRAS)];   // (a child does not take these from its parent: who else is in the room, what they do the second time, and which cycle of the theory shelf it keeps, is its own business)
// Short forms belong to the source. Expand before inheritance so a parent
// can never leak its scale or chorus into an explicitly shared choice.
function expand(m) {
  if (m.mode === undefined && m.harmony?.cycle === undefined &&
      !m.form?.sections?.some?.(s => isMap(s) && 'again' in s)) return m;
  m = copy(m);
  if (m.mode !== undefined) {
    if (chordal(m.mode)) throw problem('mode', chordal(m.mode));
    for (const k of ['scale', 'tune_scale']) if (!(k in m)) m[k] = copy(m.mode);
    delete m.mode;
  }
  if (m.harmony?.cycle !== undefined) {
    const bad = degrees(m.harmony.cycle);
    if (bad) throw problem('harmony.cycle', bad);
    for (const k of VERSES) if (!(k in m.harmony)) m.harmony[k] = copy(m.harmony.cycle);
    delete m.harmony.cycle;
  }
  const prior = [];
  for (const s of Array.isArray(m.form?.sections) ? m.form.sections : []) {
    if (isMap(s) && 'again' in s) {
      const found = prior.filter(x => x?.name && x.name === s.again);
      if (found.length !== 1) throw problem('form.sections', 'needs one earlier section named ' + s.again);
      const overrides = { ...s };
      Object.assign(s, copy(found[0]), overrides);
      delete s.again;
      for (const k of Object.keys(s)) if (s[k] === null) delete s[k];
    }
    prior.push(s);
  }
  return m;
}

// Condense only explicit repetitions. Never erase an explicit default
// just because today's parent happens to play the same thing.
function compact(map) {
  const m = copy(expand(map)), h = m.harmony;
  if (m.scale != null && same(m.scale, m.tune_scale)) {
    m.mode = m.scale; delete m.scale; delete m.tune_scale;
  }
  if (h && VERSES.every(k => h[k] != null)) {
    for (const k of VERSES) {
      const matches = VERSES.filter(p => same(h[k], h[p]));
      if (matches.length < 2) continue;
      h.cycle = h[k]; for (const p of matches) delete h[p];
      break;
    }
  }
  const sections = m.form?.sections;
  if (sections) m.form.sections = sections.map((s, i) => {
    let best = s;
    const prior = sections.slice(0, i);
    for (const a of prior) {
      if (!a.name || a.role !== s.role || prior.filter(x => x.name === a.name).length !== 1) continue;
      const delta = { again: a.name };
      for (const k of new Set([...Object.keys(a), ...Object.keys(s)]))
        if (!same(a[k], s[k])) delta[k] = s[k] ?? null;
      if (say(delta).length < say(best).length) best = delta;
    }
    return best;
  });
  return m;
}

/** a map with everything its parent and its blends give it. of(name) is another genre's whole map */
function resolve(m, of) {
  m = expand(m);
  const from = typeof m.from === 'string' && m.from ? m.from.toUpperCase() : '', P = from && from !== String(m.name || '').toUpperCase() ? of(from) : null;
  if (from && !P) throw problem('from', 'has no genre called ' + m.from);
  let base = P ? copy(P) : copy(PLAIN); for (const k of OWN) delete base[k];
  if (isMap(m.blend)) for (const [name, amount] of Object.entries(m.blend)) { const Q = of(name.toUpperCase()); if (!Q) throw problem('blend', 'has no genre called ' + name); if (num(amount)) base = blend(base, Q, amount); }
  return over(base, m);
}
const problem = (path, say) => Object.assign(new Error(path + ' ' + say), { path });

/** two genres mixed: numbers part way; a drum hit only one has plays that often; sounds by weight; a line, the changes and
 * the form from the nearer of the two. At 0 it is a, at 100 b's music in a's name */
function blend(a, b, amount) {
  const t = Math.max(0, Math.min(100, amount)) / 100, o = copy(a), mid = (x, y) => Math.round(x + (y - x) * t), ends = v => [].concat(v), N = METERS[a.meter] || 16, M = METERS[b.meter] || 16;
  const lerp = (x, y) => { if (x === undefined || y === undefined) return t < 0.5 ? x : y; const p = ends(x), q = ends(y), r = [mid(p[0], q[0]), mid(p[p.length - 1], q[q.length - 1])]; return r[0] === r[1] ? r[0] : r; };
  if (t >= 0.5) for (const p of ['meter', 'scale', 'tune_scale', 'harmony', 'form', 'practice', 'tuning', ...Object.keys(MAKERS)]) if (b[p] === undefined) delete o[p]; else o[p] = copy(b[p]);
  o.tempo = lerp(a.tempo, b.tempo); o.feel = Object.assign({}, (t < 0.5 ? a : b).feel, { swing: lerp(a.feel.swing, b.feel.swing) });
  const n = METERS[o.meter] || 16, hits = (d, k, w, len, into) => { for (const h of d?.[k] || []) { const at = Math.floor((isMap(h) ? h.at : h) * n / len); const [c, hard] = into.get(at) || [0, 0], more = w * ((isMap(h) && h.chance) || 100); into.set(at, [c + more, hard + (isMap(h) && h.hard ? more : 0)]); } };
  o.drums = {}; for (const f of FIELDS) if (/^(drums|bass|chords|lead)\./.test(f.path)) { const x = get(a, f.path), y = get(b, f.path), key = f.path.split('.')[1];
    if (LANES[key]) { const w = new Map(); hits(a.drums.plays ? a.drums : null, key, 1 - t, N, w); hits(b.drums.plays ? b.drums : null, key, t, M, w); set(o, f.path, [...w].sort((p, q) => p[0] - q[0]).flatMap(([at, [c, hard]]) => { if (c < 8) return []; const h = { at }; if (hard > c / 2) h.hard = true; if (c < 95) h.chance = Math.round(c); return [Object.keys(h).length > 1 ? h : at]; })); }
    else if (key === 'plays' && f.path.startsWith('drums')) set(o, f.path, t < 0.5 ? x || (y && t >= 0.2) : y || (x && t <= 0.8));
    else if (key === 'sound' || key === 'kit') set(o, f.path, same(x, y) ? x : mixNames(x, y, t));
    else if (['level', 'pan', 'chorus', 'echo', 'reverb', 'dark'].includes(key)) set(o, f.path, lerp(x, y));
    else set(o, f.path, copy(t < 0.5 ? x : y)); }
  const turned = new Set([...Object.keys(a.dials || {}), ...Object.keys(b.dials || {})]); delete o.dials;
  for (const k of turned) set(o, 'dials.' + k, lerp(a.dials?.[k] ?? DIALS[k].rest, b.dials?.[k] ?? DIALS[k].rest));
  if (t >= 0.5) { o.style = copy(b.style); }
  for (const p of ['era', 'notation', 'canvas', 'performance', 'actions', 'transform', 'performer']) if (t >= 0.5) { if (b[p] === undefined) delete o[p]; else o[p] = copy(b[p]); }
  if (a.space || b.space) {
    const sa = a.space || {}, sb = b.space || {}, next = copy(t < 0.5 ? sa : sb);
    for (const k of ['size', 'walls', 'ear', 'aspect']) if (sa[k] !== undefined && sb[k] !== undefined) next[k] = mid(sa[k], sb[k]);
    o.space = next;
  }
  if (a.qualities || b.qualities) {
    const qa = a.qualities || {}, qb = b.qualities || {}, next = {};
    for (const k of Intel.QUALITY_AXES) {
      if (num(qa[k]) && num(qb[k])) next[k] = mid(qa[k], qb[k]);
      else if ((t < 0.5 ? qa[k] : qb[k]) !== undefined) next[k] = copy(t < 0.5 ? qa[k] : qb[k]);
    }
    if (Object.keys(next).length) o.qualities = next;
  }
  for (const g in WRITTEN) if (o[g] && o[WRITTEN[g]]) delete o[WRITTEN[g]].line;
  return o;
}
const mixNames = (x, y, t) => { const o = {}, add = (v, w) => { const m = isMap(v) ? v : { [v]: 1 }, sum = Object.values(m).reduce((p, q) => p + q, 0); for (const k in m) o[k] = (o[k] || 0) + Math.round(100 * w * m[k] / sum); }; if (x) add(x, 1 - t); if (y) add(y, t); for (const k in o) if (o[k] < 1) delete o[k]; return o; };

/** the record a whole map makes: {genre} or {errors: [{path, say}]}. c: {sound(name), kit(name)} say whether there is one, tuning(name) gives it */
function make(m, c = {}) {
  try { m = expand(m); } catch (e) { return { errors: [{ path: e.path, say: e.message }] }; }
  const errors = [], known = new Set([...AT.keys()]), top = new Set([...known].map(p => p.split('.')[0]));
  for (const k of Object.keys(m)) { if (!top.has(k)) errors.push({ path: k, say: unknown(near(k, [...top])) }); else if (GROUPS.includes(k)) { if (!isMap(m[k])) errors.push({ path: k, say: msg('genre-needs-its-fields') }); else for (const q of Object.keys(m[k])) if (!known.has(k + '.' + q)) errors.push({ path: k + '.' + q, say: unknown(near(q, [...known].filter(p => p.startsWith(k + '.')).map(p => p.slice(k.length + 1))), k) }); } }
  const ctx = Object.assign({}, c, { meter: stepsOf(m.meter) ? m.meter : '4/4' }); ctx.steps = stepsOf(ctx.meter); ctx.written = m.lead?.phrases === 'as written'; ctx.exact = who => m[who]?.plays === 'as written'; ctx.lined = who => !!m[who]?.line; ctx.theory = isMap(m.theory) ? m.theory : null;
  for (const f of FIELDS) { const v = get(m, f.path); if (v === undefined || v === null) continue; const bad = f.ok(v, f, ctx); if (bad) errors.push({ path: f.path, say: bad }); }
  if (!m.name) errors.unshift({ path: 'name', say: msg('genre-needs-a-name') });
  if (errors.length) return { errors };
  const r = { name: '', family: '', bpm: 120, swing: 0, key: 0, meter: '44', mode: 'ION', subj: 'ION', follow: 'DEG', chord: 'PLAIN', plan: 'SONG', secbars: 8, hold: 0, anchor: 0, keys: 'STAB', walk: 0, sent: 'VARY', kit: 'STD', cycles: [[0], [0], [0]], cycleNames: [], sounds: ['', '', '', ''], who: ['', '', ''], look: ['KEYS', 'SINGER'], amp: 'NONE',
    flags: [], drums: {}, themes: ['', '', ''], glue: 4, trim: [0, 0, 0, 0], tone: [0, 0, 0, 0], colour: MEMBERS.map(() => ['OFF', 0, 0, 0, 0, 0, 'NONE', 0, 'FREE', 0]), feel: { swing: 50, div: 16 }, parent: null };
  for (const f of FIELDS) { const v = get(m, f.path); if (v !== undefined && v !== null) f.put(r, v, ctx); }
  for (const k of ['blues', 'majorTonic', 'air']) if (!r[k]) delete r[k];
  if (r.blues) r.scale = 'BLUES';
  if (r.extras) { r.extras = r.extras.filter(x => x.sound); if (!r.extras.length) delete r.extras; }
  r.swing = r.feel.div === 8 || r.feel.swing > 57 ? Math.min(100, (r.feel.swing - 50) * 4) : 0;   // (the older fields read this one)
  r.cycleNames = r.cycles.map(x => x.every(d => !d) ? 'ONE' : CHANGES[x.join(' ')] || null);
  r.flags.sort((a, b) => FLAGS.indexOf(a) - FLAGS.indexOf(b));
  return { genre: r };
}
const FLAGS = ['ACID', 'HARM', 'HUMAN', 'LOCK', 'SQUARE', 'LEADGTR', 'LEAN', 'SPLIT', 'NOKIT', 'TREM', 'ROLLS', 'STEADY', 'CYCLE', 'HERS', 'HIS'];
// changes players know by name, by their degrees from 0
const CHANGES = { '0 4 5 3': 'FOUR', '0 5 3 4': 'DOOWOP', '1 4 0 5': 'HOUSE', '1 4 0 0': 'TWOFIVE', '0 5 2 6': 'MINOR', '0 6 5 4': 'ANDALUSIAN', '0 0 0 0 3 3 0 0 4 3 0 4': 'TWELVE', '0 3 0 0 3 3 0 0 4 3 0 4': 'QUICK CHANGE', '0 5 1 4': 'I-VI-II-V', '2 5 1 4': 'III-VI-II-V' };
function near(w, all) { const d = (a, b) => { const p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; ++i) { let q = p[0]; p[0] = i; for (let j = 1; j <= b.length; ++j) { const z = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, q + (a[i - 1] === b[j - 1] ? 0 : 1)); q = z; } } return p[b.length]; };
  const best = all.map(x => [d(w.toLowerCase(), x), x]).sort((a, b) => a[0] - b[0])[0]; return best && best[0] <= Math.max(1, w.length / 3) ? best[1] : ''; }
const unknown = (word, group) => group ? word ? msg('genre-unknown-field-in-try', { group, word }) : msg('genre-unknown-field-in', { group }) : word ? msg('genre-unknown-field-try', { word }) : msg('genre-unknown-field');

// ---- a script from a map
const plainKey = k => /^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : JSON.stringify(k);
const say = v => v === null ? 'none' : typeof v === 'string' ? JSON.stringify(v) : Array.isArray(v) ? '[' + v.map(say).join(', ') + ']' : isMap(v) ? '{' + Object.entries(v).map(([k, x]) => plainKey(k) + ': ' + say(x)).join(', ') + '}' : String(v);
const WIDTH = 96;
// fields side by side as far as they fit, a long one on its own line
function rows(m, pad, alone) { const out = []; let cur = ''; const push = () => { if (cur) out.push(pad + cur); cur = ''; };
  for (const [k, v] of Object.entries(m)) { const one = plainKey(k) + ': ' + (GROUPS.includes(k) && isMap(v) && pad === '  ' ? group(v) : say(v)) + ','; if (alone(k, one)) { push(); out.push(pad + one); } else { if (cur && pad.length + cur.length + one.length + 1 > WIDTH) push(); cur += (cur ? ' ' : '') + one; } } push(); return out; }
const group = v => { const one = say(v); return one.length < 74 && !Object.keys(v).some(k => LANES[k]) ? one : '{\n' + rows(v, '    ', k => !!LANES[k] || ['line', 'always', 'never', 'grooves', 'then', 'sections'].includes(k)).join('\n') + '\n  }'; };
/** @param {object} m @param {string} [head] the comment over it, each line with its # */
const write = (m, head) => { const o = {}; for (const f of FIELDS) { const k = f.path.split('.')[0]; if (m[k] === undefined || o[k] !== undefined) continue; o[k] = GROUPS.includes(k) && isMap(m[k]) ? Object.fromEntries(FIELDS.filter(q => q.path.startsWith(k + '.')).map(q => q.path.slice(k.length + 1)).filter(q => m[k][q] !== undefined).map(q => [q, m[k][q]])) : m[k]; }
  return (head ? head.replace(/\n*$/, '\n') : '') + 'let genre = {\n' + rows(o, '  ', k => GROUPS.includes(k)).join('\n') + '\n}\n'; };

// ---- where things are in a script. The fields of `let genre = {...}`: path to {from, at, to, line}: the name, its value, the value's end
function places(src) {
  const out = new Map(), start = /^[ \t]*(?:let[ \t]+)?genre[ \t]*=[ \t]*(?=\{)/m.exec(src); if (!start) return out;
  let i = start.index + start[0].length; const lineAt = p => src.slice(0, p).split('\n').length;
  const blank = () => { for (;;) { while (/\s/.test(src[i] || '')) ++i; if (src[i] !== '#') return; while (i < src.length && src[i] !== '\n') ++i; } };
  const quoted = () => { const a = i++; while (i < src.length && src[i] !== '"') i += src[i] === '\\' ? 2 : 1; ++i; return src.slice(a, i); };
  const value = () => { let deep = 0, end = i; for (; i < src.length; ) { const c = src[i]; if (c === '"') { quoted(); end = i; continue; } if (c === '#') { blank(); continue; } if (!deep && (c === ',' || c === '}')) break; if ('([{'.includes(c)) ++deep; else if (')]}'.includes(c)) --deep; ++i; if (!/\s/.test(c)) end = i; } return end; };
  const map = path => { const open = i++; for (;;) { blank(); if (src[i] === '}' || i >= src.length) break; if (src[i] === ',') { ++i; continue; }
    const from = i, name = src[i] === '"' ? JSON.parse(quoted()) : (/^\w+/.exec(src.slice(i)) || [''])[0]; if (src[from] !== '"') i += name.length; if (!name) { ++i; continue; } blank(); if (src[i] === ':') ++i; blank();
    const at = i, p = path ? path + '.' + name : name; if (src[i] === '{' && !path && GROUPS.includes(name)) { map(p); out.set(p, { from, at, to: i, line: lineAt(from), open: at }); } else { const to = value(); out.set(p, { from, at, to, line: lineAt(from) }); } }
    ++i; if (!path) out.set('', { from: open, at: open, to: i, line: lineAt(open), open }); };
  map(''); return out;
}
/** one field of a script changed: v undefined takes it out. Comments, order and everything else stay as typed */
function put(src, path, v) {
  const at = places(src), here = at.get(path);
  if (v === undefined) { if (!here) return src; let a = here.from, b = here.to; const tail = /^[ \t]*,?[ \t]*(#[^\n]*)?/.exec(src.slice(b))[0]; b += tail.length;
    const bol = src.lastIndexOf('\n', a - 1) + 1; if (!src.slice(bol, a).trim() && src[b] === '\n') { a = bol; ++b; } let s = src.slice(0, a) + src.slice(b);
    const up = path.includes('.') ? path.split('.')[0] : ''; if (up && ![...places(s).keys()].some(k => k.startsWith(up + '.'))) s = put(s, up, undefined); return s; }
  if (here) return src.slice(0, here.at) + (GROUPS.includes(path) && isMap(v) ? group(v) : say(v)) + src.slice(here.to);
  const [up, key] = path.includes('.') ? path.split('.') : ['', path], box = at.get(up);
  if (!box) return up && at.has('') ? put(src, up, { [key]: v }) : src;
  const order = FIELDS.map(f => up ? f.path : f.path.split('.')[0]), rank = p => order.indexOf(p), kids = [...at].filter(([p]) => p && (up ? p.startsWith(up + '.') : !p.includes('.'))).sort((a, b) => a[1].from - b[1].from);
  const text = plainKey(key) + ': ' + (GROUPS.includes(key) && !up && isMap(v) ? group(v) : say(v)) + ',', before = kids.filter(([p]) => rank(p) < rank(path)).pop(), many = src.slice(box.at, box.to).includes('\n'), pad = up ? '    ' : '  ';
  if (before) { let p = before[1].to; const c = /^[ \t]*,/.exec(src.slice(p)); const comma = c ? '' : ','; if (c) p += c[0].length; if (!many) return src.slice(0, p) + comma + ' ' + (kids[kids.length - 1] === before ? text.slice(0, -1) : text) + src.slice(p); const eol = src.indexOf('\n', p); return src.slice(0, p) + comma + src.slice(p, eol) + '\n' + pad + text + src.slice(eol); }
  const p = box.open + 1; return many ? src.slice(0, p) + '\n' + pad + text + src.slice(p) : src.slice(0, p) + (kids.length ? text + ' ' : text.slice(0, -1)) + src.slice(p);
}

// ---- what may be typed at a place in a script: [{text, about}]. c: {genres, sounds, kits, styles, mixes, voices, inserts}: names
function complete(src, at, c = {}) {
  const left = src.slice(0, at), start = /^[ \t]*(?:let[ \t]+)?genre[ \t]*=[ \t]*\{/m.exec(left); if (!start) return { from: at, list: [] };
  const path = []; let i = start.index + start[0].length, name = '', valued = false, str = -1;
  for (; i < left.length; ++i) { const ch = left[i]; if (str >= 0) { if (ch === '\\') ++i; else if (ch === '"') str = -1; continue; }
    if (ch === '"') str = i; else if (ch === '#') { const e = left.indexOf('\n', i); if (e < 0) return { from: at, list: [] }; i = e; } else if ('{[('.includes(ch)) { path.push(name); name = ''; valued = false; } else if ('}])'.includes(ch)) { path.pop(); name = ''; valued = false; } else if (ch === ',') { name = ''; valued = false; } else if (ch === ':') { valued = true; } else if (/\w/.test(ch) && !valued) { const w = /^\w+/.exec(left.slice(i))[0]; name = w; i += w.length - 1; } }
  const typed = str >= 0 ? left.slice(str + 1) : (/\w*$/.exec(left) || [''])[0], from = at - typed.length, hit = l => ({ from, list: l.filter(x => x.text.toLowerCase().startsWith(typed.toLowerCase()) || (typed.length > 1 && x.text.toLowerCase().includes(typed.toLowerCase()))) }), up = path.filter(Boolean).join('.');
  const lists = { genre: c.genres, sound: c.sounds, kit: c.kits, style: c.styles, mix: c.mixes, voice: c.voices, insert: c.inserts, console: c.consoles }, q = s => str >= 0 ? s : JSON.stringify(s);
  const field = AT.get((up ? up + '.' : '') + name) || AT.get(up);
  if (valued || (field && (field.words === 'genre' || field.words === 'sound' || field.words === 'kit') && up === field.path)) { if (!field) return { from: at, list: [] };
    if (typeof field.words === 'string') return hit((lists[field.words] || []).map(x => ({ text: q(x), about: '' }))); if (field.words) return hit(Object.keys(field.words).map(x => ({ text: field.path === 'form.bars' || field.path === 'feel.on' || field.path === 'form.key_change' ? x : q(x), about: '' }))); return hit(field.ok === flag ? [{ text: 'true', about: '' }, { text: 'false', about: '' }] : [{ text: '', about: field.about }]); }
  const used = new Set(places(src).keys()), inside = up ? FIELDS.filter(f => f.path.startsWith(up + '.')).map(f => ({ text: f.path.slice(up.length + 1), about: f.about })) : [...new Set(FIELDS.map(f => f.path.split('.')[0]))].map(k => ({ text: k, about: AT.get(k)?.about || '' }));
  return hit(inside.filter(x => !used.has((up ? up + '.' : '') + x.text) || x.text === typed));
}

/** a script run: {genre, map, whole, errors: [{line, path, say}]}. o: {Spl, of(name) a genre's whole map, sound, kit, tuning, host} */
async function run(src, o) {
  const session = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 }, host = Object.assign({ song: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => '', lib: () => null }, o.host);
  const r = await o.Spl.run(src, host, session); if (!r.ok) return { errors: [{ line: r.line, path: '', say: r.error }] };
  const map = copy(session.vars.get('genre')), at = places(src), where = p => (at.get(p) || at.get(p.split('.')[0]) || at.get('') || { line: 1 }).line;
  if (!isMap(map)) return { errors: [{ line: 1, path: '', say: msg('genre-write-as') }] };
  let whole; try { whole = resolve(map, o.of); } catch (e) { return { map, errors: [{ line: where(e.path || ''), path: e.path || '', say: e.message }] }; }
  const made = make(whole, o), errors = (made.errors || []).map(e => ({ line: where(e.path), path: e.path, say: e.path + ' ' + e.say }));
  return errors.length ? { map, whole, errors } : { map, whole, genre: made.genre, errors };
}

// ---- how alike two genres are, from their maps alone: 0 the same, about 1 nothing shared. The map of genres is drawn from it
const SEMIS = { major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10], 'harmonic minor': [0, 2, 3, 5, 7, 8, 11], 'penta major': [0, 2, 4, 7, 9], 'penta minor': [0, 3, 5, 7, 10], blues: [0, 3, 5, 6, 7, 10], hijaz: [0, 1, 4, 5, 7, 8, 10], pelog: [0, 1, 3, 7, 8] };
const nameWords = v => { const s = new Set(); for (const n of isMap(v) ? Object.keys(v) : v ? [v] : []) for (const w of n.toUpperCase().split(/[^A-Z0-9]+/)) if (w) s.add(w); return s; };
const share = (a, b) => { if (!a.size && !b.size) return 0; let n = 0; for (const x of a) if (b.has(x)) ++n; return 1 - n / (a.size + b.size - n); };
/** what likeness reads, worked out once a genre */
function traits(m) {
  const n = METERS[m.meter] || 16, grid = {}, onto = at => Math.min(15, Math.floor(at * 16 / n)), one = v => deep(v) ? v[0] : v || [];
  for (const k in LANES) { const g = Array(16).fill(0); if (m.drums?.plays !== false) for (const h of m.drums?.[k] || []) g[onto(isMap(h) ? h.at : h)] = (isMap(h) && h.chance ? h.chance : 100) / 100; grid[k] = g; }
  const lines = ['bass', 'chords', 'lead'].map(w => { const g = Array(16).fill(0), d = Array(8).fill(0); for (const [s, x, l] of one(m[w]?.line)) { if (!x) continue; g[onto(s % n)] = Math.max(g[onto(s % n)], Math.min(1, 0.6 + l / n)); d[(Math.abs(x) - 1) % 7] += 1; } return { g, d }; });
  // a generator's line: where its rhythms fall, and how it moves
  for (const [i, id] of [[0, 'bassline'], [1, 'comping'], [2, 'melody']]) if (m[id]) { const T = MAKERS[id].params(m[id], n), g = Array(16).fill(0), l = T.rhythms || []; if (l.length) for (const c of l) for (const s of c) g[onto(s % n)] += 1 / l.length; else g.fill((T.notes[0] + T.notes[1]) / 2 / n);
    const ways = Object.keys(MAKERS[id].WAYS), by = isMap(T.by) ? T.by : { [T.by]: 1 }, sum = Object.values(by).reduce((a, w) => a + w, 0);
    lines[i] = { g: g.map(x => Math.min(1, x)), d: i === 2 ? [T.leaps / 60, T.repeats / 60, T.offbeat / 80, T.held / 100, T.rests / 60, T.chromatic / 40, T.triplets / 40, (T.range[0] + T.range[1] + 8) / 20] : [...ways.map(w => (by[w] || 0) / sum), T.held / 100, T.offbeat / 80] }; }
  const chords = Array(7).fill(0); for (const [p, w] of [['verse', 2], ['chorus', 2], ['bridge', 1]]) { const v = m.harmony?.[p] || []; for (const d of Array.isArray(v[0]) ? v[0] : v) chords[degreeOf(d) - 1] += w / (Array.isArray(v[0]) ? v[0] : v).length; }
  return { grid, lines, chords, tempo: Math.log2([].concat(m.tempo).reduce((a, b) => a + b, 0) / [].concat(m.tempo).length), n, swing: ([].concat(m.feel?.swing ?? 50)[0] - 50) / 20 * (m.feel?.on === 8 ? 1.3 : 1), scale: new Set(SEMIS[m.scale] || SEMIS.minor), tune: new Set(SEMIS[m.tune_scale] || SEMIS.minor), voicing: m.harmony?.voicing,
    sounds: [m.drums?.plays === false ? new Set() : nameWords(m.drums?.kit), nameWords(m.bass?.sound), nameWords(m.chords?.sound), nameWords(m.lead?.sound)], plan: heaviest(m.form?.plan || 'song'), mix: m.style?.mix, sound: m.style?.sound };
}
function likeness(a, b) {
  a = a.grid ? a : traits(a); b = b.grid ? b : traits(b);
  const far = (x, y) => { let d = 0, s = 0; x.forEach((v, i) => { const w = y[i] || 0; d += Math.abs(v - w); s += Math.max(v, w); }); return s ? d / s : 0; }, W = { kick: 3, snare: 3, clap: 2, hat: 2, open_hat: 1, tom: 1, rim: 1, bell: 1 };
  let drums = 0, w = 0; for (const k in W) if (a.grid[k].some(Boolean) || b.grid[k].some(Boolean)) { drums += W[k] * far(a.grid[k], b.grid[k]); w += W[k]; }
  const tempo = Math.min(1, Math.abs(a.tempo - b.tempo) / 0.8), lines = a.lines.reduce((q, l, i) => q + 0.6 * far(l.g, b.lines[i].g) + 0.4 * far(l.d, b.lines[i].d), 0) / 3;
  return (3 * (w ? drums / w : 0) + 2 * tempo + Math.min(1, Math.abs(a.swing - b.swing)) + (a.n !== b.n ? 1 : 0) + 1.5 * lines + far(a.chords, b.chords) + 0.7 * share(a.scale, b.scale) + 0.4 * share(a.tune, b.tune) + (a.voicing !== b.voicing ? 0.4 : 0)
    + 3 * a.sounds.reduce((q, x, i) => q + share(x, b.sounds[i]), 0) / 4 + (a.plan !== b.plan ? 0.5 : 0) + (a.sound !== b.sound ? 1 : 0) + (a.mix !== b.mix ? 0.6 : 0)) / 16.1;
}
/** the genres nearest a map: [[name, distance]...]. all: name to traits */
const nearest = (m, all, n = 5) => { const t = traits(m); return [...all].filter(([k]) => k !== m.name).map(([k, x]) => [k, likeness(t, x)]).sort((a, b) => a[1] - b[1]).slice(0, n); };

// Compile both sides of a source edit. An open draft also carries pattern
// banks, section assignments and articulations that SPL does not serialize.
// Apply only the changed leaves, including removals (flags and ranges).
/** @type {S88GenreSplApi['revise']} */
function revise(draft, source, path, slot, value, ctx) {
  const field = AT.get(path);
  if (!field) throw new Error('Unknown genre field ' + path);
  const before = make(source, ctx), next = copy(source);
  if (path === 'form.sections' && slot !== undefined) {
    const [i = '', name = '', point] = slot.split('.');
    if (!Object.hasOwn(SECTION, name)) throw new Error('Unknown section field ' + name);
    const section = next.form.sections[i];
    if (point !== undefined && Array.isArray(section[name]) && Object.hasOwn(section[name], point)) section[name][point] = value;
    else if (value === '') delete section[name];
    else section[name] = value;
  } else if (slot === undefined) set(next, path, value);
  else {
    const list = get(next, path);
    if (!list || !Object.hasOwn(list, slot)) throw new Error('Unknown choice in ' + path);
    list[slot] = value;
  }
  const after = make(next, ctx);
  for (const result of [before, after]) if (!result.genre)
    throw new Error(result.errors.map(e => e.path + ' ' + e.say).join('. '));
  /** @param {GenreMap} out @param {GenreMap} a @param {GenreMap} b */
  function apply(out, a, b) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (same(a[k], b[k])) continue;
      if (isMap(out[k]) && (isMap(a[k]) || a[k] === undefined) && (isMap(b[k]) || b[k] === undefined)) {
        apply(out[k], a[k] || {}, b[k] || {});
        if (!Object.keys(out[k]).length) delete out[k];
      }
      else if (!Object.hasOwn(b, k)) delete out[k];
      else if (Array.isArray(out[k]) && Array.isArray(a[k]) && Array.isArray(b[k]) &&
         out[k].length === a[k].length && a[k].length === b[k].length) apply(out[k], a[k], b[k]);
      else out[k] = b[k];
    }
  }
  apply(draft, before.genre, after.genre);
}
const API = { revise, EVERY, UNUSED, compact, SECTION, noteOf, WORDS, SEMIS, PLANS, LANES, ROLES, METERS, meterId, MEMBERS, EXTRAS, FIELDS, GROUPS, OWN, PLAIN, KEYS, CHANGES, FIELD: (/** @type {string} */ p) => AT.get(p), get, set, read, make, over, differ, resolve, blend, traits, likeness, nearest, write, say, places, put, complete, run, near, Scales, meterOf, QUALITIES, degreeOf, lineOf, MAKERS, WRITTEN };
root.S88GenreSpl = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
