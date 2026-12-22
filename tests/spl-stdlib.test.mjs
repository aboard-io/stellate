// SPL's standard library (ui/spl/libraries: theory, rhythm, notes, lists): small programs run against the libraries
// as the app's host reads them, with no screen. The theory library's tables are checked against the model itself
// (ui/model.js), so a scale or chord the machine plays is the one a script gets.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({ window: {}, console });
vm.runInContext(readFileSync(join(root, 'ui/os/core/spl.js'), 'utf8'), ctx);
vm.runInContext(readFileSync(join(root, 'ui/model.js'), 'utf8'), ctx);
const P = ctx.window.S88Spl, M = ctx.window.S88;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };

const added = [], got = [];
// note.add keeps what it was given; test.value hands an expression's value back as data
const host = { song: () => ({}), has: id => id === 'note.add' || id === 'test.value', check: () => [], whyNot: () => 'NO',
  exec: (id, a) => { (id === 'note.add' ? added : got).push(JSON.parse(JSON.stringify(a.notes ?? a.value ?? null))); return true; },
  lib: name => { try { return readFileSync(join(root, 'ui/spl/libraries', name + '.spl'), 'utf8'); } catch { return null; } } };
const USE = 'use "theory"\nuse "rhythm"\nuse "notes"\nuse "lists"\n';
// each expression's value, as data
const said = async (...exprs) => {
  got.length = 0;
  const r = await P.run(USE + exprs.map(e => 'test.value value=' + e).join('\n'), host);
  return r.ok ? { out: got.slice() } : { error: r.error + ' (line ' + r.line + ')' };
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const expect = async (expr, want, what) => {
  const r = await said(expr);
  check(!r.error && same(r.out[0], want), (what || expr) + ' is ' + JSON.stringify(want) + (r.error ? ': ' + r.error : same(r.out[0], want) ? '' : ', not ' + JSON.stringify(r.out[0])));
};
const fails = async (expr, want) => {
  const r = await P.run(USE + 'say ' + expr, host);
  check(!r.ok && r.error.includes(want), expr + ' fails: ' + want + ' (' + (r.ok ? 'it ran' : r.error) + ')');
};

// ---- theory
await expect('scale_notes(57, "MINOR", 1)', [57, 59, 60, 62, 64, 65, 67]);
await expect('scale_notes("A3", "aeo", 1)', [57, 59, 60, 62, 64, 65, 67], 'a root by name and a mode by its genre name');
await expect('scale_notes(64, "PENTA MINOR", 2)', [64, 67, 69, 71, 74, 76, 79, 81, 83, 86]);
await expect('scale_run(57, "PENTA MINOR", 6)', [57, 60, 62, 64, 67, 69]);
await expect('[degree(60, "MAJOR", 0), degree(60, "MAJOR", 7), degree(60, "MAJOR", -1), degree(60, "PENTA MINOR", -6)]', [60, 72, 59, 46], 'degrees wrap by octaves, both ways');
await expect('[in_scale(61, 60, "MAJOR"), in_scale(71, 60, "MAJOR"), in_scale(-1, 0, "MAJOR")]', [false, true, true]);
await expect('[snap(61, 60, "MAJOR"), snap(66, 60, "MAJOR"), snap(64, 60, "MAJOR")]', [60, 65, 64], 'snap takes the lower of two as near, as the model does');
for (const [note, key, scale] of [[61, 0, 'MAJOR'], [66, 0, 'MAJOR'], [70, 9, 'MINOR'], [63, 2, 'PENTA MAJOR']])
  await expect('snap(' + note + ', ' + key + ', "' + scale + '")', M.snapToScale(note, { key, scale }), 'snap ' + note + ' in ' + scale + ' on ' + key + ' as M.snapToScale');
await expect('[pc(-1), pc(60), pc("F#3")]', [11, 0, 6]);
await expect('chord("C4", "MAJ7")', [60, 64, 67, 71]);
await expect('[triad(60, "MAJOR", 1), seventh(60, "MAJOR", 4)]', [[62, 65, 69], [67, 71, 74, 77]]);
await expect('numeral("MIX", 4)', 'v');
await expect('[numeral("MAJOR", 0), numeral("MAJOR", 1), numeral("MAJOR", 6), numeral("HAR", 2), numeral("HAR", 4)]', ['I', 'ii', 'vii°', 'III', 'V']);
for (const [text, key, scale] of [['bVII', 0, 'MAJOR'], ['ii', 0, 'MAJOR'], ['V', 9, 'MINOR'], ['iv', 7, 'DORIAN'], ['#IV', 2, 'BLUES']]) {
  const want = M.degreeRoot(text, key, scale).root;
  const r = await said('numeral_root("' + text + '", ' + key + ', "' + scale + '") % 12');
  check(!r.error && r.out[0] === want, 'numeral_root("' + text + '") in ' + scale + ' on ' + key + ' has the root M.degreeRoot gives, ' + want + (r.error ? ': ' + r.error : ''));
}
await expect('[chord_symbol("Am7"), chord_symbol("eb")]', [{ root: 9, quality: 'M7', symbol: 'm7' }, { root: 3, quality: 'MAJ', symbol: '' }]);
await expect('[pitch_class("Bb"), pitch_class("c"), pitch_class("Cb")]', [10, 0, 11]);
await expect('[pitch("F#3"), notename(70), interval("C4", "E4").name]', [54, 'a#4', 'major third'], 'the pitch library comes along');
{
  const r = await said('scale_table()', 'chord_table()', 'chord_qualities()', 'chord_symbols()');
  check(!r.error && Object.keys(M.SCALES).every(k => same(r.out[0][k], M.SCALES[k])), 'every scale is the model\'s (M.SCALES)');
  check(!r.error && ['ION', 'DOR', 'PHR', 'LYD', 'MIX', 'AEO', 'HAR', 'PENT', 'PMAJ'].every(k => k in r.out[0]), 'the genres\' modes are there by name');
  check(!r.error && same(Object.keys(r.out[1]).sort(), Object.keys(M.CHORD_TONES).sort()) && M.CHORD_QUALITIES.every(q => same(r.out[1][q], M.CHORD_TONES[q])), 'every chord quality\'s tones are the model\'s (M.CHORD_TONES)');
  check(!r.error && same(r.out[2], M.CHORD_QUALITIES), 'the qualities in the model\'s order (M.CHORD_QUALITIES)');
  check(!r.error && M.CHORD_QUALITIES.every(q => r.out[3][q] === M.CHORD_QUALITY_NAMES[q]), 'the chord symbols are the model\'s (M.CHORD_QUALITY_NAMES)');
}
for (const q of M.CHORD_QUALITIES) await expect('chord_tones("' + q + '")', M.CHORD_TONES[q], 'chord_tones("' + q + '")');
for (const q of M.CHORD_QUALITIES) await expect('chord_quality("' + M.CHORD_QUALITY_NAMES[q] + '")', q, 'chord_quality reads the symbol "' + M.CHORD_QUALITY_NAMES[q] + '"');
await fails('scale("NOPE")', 'Choose a scale');
await fails('chord_tones("NOPE")', 'Choose a chord quality');
await fails('numeral("BLUES", 1)', 'seven notes');
await fails('numeral_root("X", 0, "MAJOR")', 'numeral from I to VII');

// ---- rhythm
await expect('grid_hits("x..X|x--.")', [0, 3, 4]);
await expect('[count_aloud(0, 4), count_aloud(1, 4), count_aloud(6, 4), count_aloud(15, 4)]', ['1', '1 e', '2 and', '4 a']);
await expect('[count_aloud(4, 3), count_aloud(5, 3), count_aloud(3, 2), count_aloud(5, 6), count_aloud(8, 6)]', ['2 trip', '2 let', '2 and', '1 let and', '2 trip'], 'sixths are counted in words');
await expect('[count_aloud(4, 5), count_aloud(7, 5)]', ['1.5', '2.3'], 'other divisions count by number');
await expect('fraction_add(fraction(1, 3), fraction(1, 6))', { count: 1, parts: 2 });
await expect('[fraction(4, 8), fraction_steps(fraction(3, 4))]', [{ count: 1, parts: 2 }, 3]);
await expect('[onsets(8, 3, 0), picture(8, 3, 0)]', [[0, 3, 6], 'X..X..X.'], 'the euclid library comes along');
await fails('fraction(1, 0)', 'positive denominator');
{
  const r = await P.run('use "music"\nsay beats(2, 4)\nsay plusbeats(beats(1, 3), beats(2, 3))', host);
  check(r.ok && r.out.join('|') === '{count: 1, parts: 2}|{count: 1, parts: 1}', 'music\'s beats and plusbeats are rhythm\'s fractions: ' + r.out.join('|'));
}

// ---- notes
await expect('note_rows([[0, 60, 4], [4, 64, 2]], 90)', [{ s: 0, n: 60, l: 4, v: 90 }, { s: 4, n: 64, l: 2, v: 90 }]);
await expect('[shift_notes([note_at(0, 60, 1, 9)], 16), transpose_notes([note_at(0, 60, 1, 9)], -12)]', [[{ s: 16, n: 60, l: 1, v: 9 }], [{ s: 0, n: 48, l: 1, v: 9 }]]);
await expect('notes_between([note_at(0, 1, 1, 1), note_at(64, 2, 1, 1), note_at(70, 3, 1, 1), note_at(128, 4, 1, 1)], 64, 128)', [{ s: 0, n: 2, l: 1, v: 1 }, { s: 6, n: 3, l: 1, v: 1 }]);
await expect('drum_grid({K: "x.X.", H: "x|x"}, {X: {v: 120, a: 1}, x: 100, hat: 70}, 16)',
  [{ s: 16, n: 0, l: 1, v: 100 }, { s: 18, n: 0, l: 1, v: 120, a: 1 }, { s: 16, n: 3, l: 1, v: 70 }, { s: 17, n: 3, l: 1, v: 70 }], 'a drum grid: pads by letter, a feel, a hat level, | for the eye');
await expect('drum_grid({S: "r.l"}, {r: {v: 80, r: 3}, l: {v: 64, o: 30}, steps: 6}, 0)',
  [{ s: 0, n: 1, l: 1, v: 80, r: 3 }, { s: 2, n: 1, l: 1, v: 64, o: 30 }, { s: 3, n: 1, l: 1, v: 80, r: 3 }, { s: 5, n: 1, l: 1, v: 64, o: 30 }], 'a drum grid played again to fill its steps, with rolls and late hits');
for (const w of ['g4@2^', 'g4*2^']) await expect('parse_line(" c4  e4/2! ' + w + ' c3,e4 ~/2 ", 4)', [
  { s: 0, l: 4, names: ['c4'], rest: false, accent: false, slide: false }, { s: 4, l: 2, names: ['e4'], rest: false, accent: true, slide: false },
  { s: 6, l: 8, names: ['g4'], rest: false, accent: false, slide: true }, { s: 14, l: 4, names: ['c3', 'e4'], rest: false, accent: false, slide: false },
  { s: 18, l: 2, names: ['~'], rest: true, accent: false, slide: false }]);

// ---- lists
await expect('[unique([3, 1, 3, 2]), tally([1, 2, 1], 1), wrap_at([60, 64, 67], -1), wrap_at([60, 64, 67], 4)]', [[3, 1, 2], 2, 67, 64]);
await expect('[rotate_list([1, 2, 3], 1), flatten([1, [2, 3], []]), lerp(0, 10, 0.25), pad_left(7, 3, "0"), pad_right("a", 3, ".")]', [[2, 3, 1], [1, 2, 3], 2.5, '007', 'a..']);
await fails('wrap_at([], 0)', 'something in it');
await fails('pad_left(1, 3, "")', 'Pad with a letter');

// ---- the old entry points still answer: songs, writing and course
{
  added.length = 0;
  const r = await P.run('use "songs"\nnote.add notes=drumbars([{K: "x...", H: "x.x."}, {S: "X"}])\nnote.add notes=four(bassline([36, 31], [[0, 2, 100, 0], [8, 2, 90, 7]]), 1)', host);
  check(r.ok && same(added, [[{ s: 0, n: 0, l: 1, v: 104 }, { s: 0, n: 3, l: 1, v: 74 }, { s: 2, n: 3, l: 1, v: 74 }, { s: 16, n: 1, l: 1, v: 120 }],
    [{ s: 0, n: 31, l: 2, v: 100 }, { s: 8, n: 38, l: 2, v: 90 }]]), 'the songs library\'s score words: drum bars, a bass, four bars of it' + (r.ok ? '' : ': ' + r.error));
  const w = await P.run('use "writing"\nsay wordlen("c4*3", 4)\nsay wordnotes("c3,e4/2")\nsay quality("m7")\nsay quality("sus4")\nsay quality("?")', host);
  check(w.ok && w.out.join('|') === '12|["c3", "e4"]|[4, [0, 3, 7, 10]]|[9, [0, 5, 7]]|[0, [0, 4, 7]]', 'writing reads words and chord symbols through the standard library: ' + (w.ok ? w.out.join('|') : w.error));
}

console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
