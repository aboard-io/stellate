// HARMONY (docs/STELLATE88.md 54.21): S88Harmony's rules on four voices the old harmony books would pass and on ones
// they would mark, rule by rule; chords read and named; four voices read from two tracks (two staves) and from four.
import S88L10n from '../ui/lib/l10n/index.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = vm.createContext({ S88L10n, window: {} });
for (const f of ['harmony.js']) vm.runInContext(readFileSync(new URL('../ui/os/music/' + f, import.meta.url), 'utf8'), ctx);
const HA = ctx.window.S88Harmony;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const pitch = w => { w = w.toLowerCase(); let n = 'c d ef g a b'.indexOf(w[0]), i = 1; if (w[1] === '#') { n++; i = 2; } else if (w[1] === 'b' && w.length > 2) { n--; i = 2; } return n + 12 * (+w.slice(i) + 1); };
/** chords as the course writes them: a word a chord, bass to soprano, a unit each (8 steps), *2 twice as long */
const satb = (text, u = 8) => { const vs = [[], [], [], []]; let at = 0; for (const w of text.trim().split(/\s+/)) { const [ns, k] = w.split('*'), l = u * (k ? +k : 1); ns.split(',').forEach((x, v) => vs[v].push({ s: at, n: pitch(x), l })); at += l; } return vs; };
const run = (text, rules, key = 0, scale = 'MAJOR') => HA.check({ voices: satb(text), rules, key, scale });
const rules = r => r.marks.map(m => m.rule + '@' + m.unit).join(' ');
const I = 'c3,e4,g4,c5', IV = 'f3,f4,a4,c5', V = 'g3,d4,g4,b4';

// reading chords
const id = ns => HA.identify(ns.split(' ').map(pitch), 0, 'MAJOR');
check(id('c3 e4 g4 c5').name === 'I' && id('e3 c4 g4 c5').name === 'I6' && id('g3 e4 g4 c5').name === 'I64', 'I, I6, I64 named: ' + ['c3 e4 g4 c5', 'e3 c4 g4 c5', 'g3 e4 g4 c5'].map(x => id(x).name).join(' '));
check(id('g3 f4 g4 b4').name === 'V7' && id('b2 d4 f4 g4').name === 'V65' && id('d3 f4 a4 d5').name === 'ii' && id('d3 f3 b3 d4').name === 'viio6', 'V7 (no fifth), V65, ii, viio6: ' + ['g3 f4 g4 b4', 'b2 d4 f4 g4', 'd3 f4 a4 d5', 'd3 f3 b3 d4'].map(x => id(x).name).join(' '));
check(HA.identify([60, 62, 65, 67].map(x => x), 0, 'MAJOR') === null || HA.identify([60, 62, 65, 67], 0, 'MAJOR').q !== 'MAJ', 'C D F G is no triad');
check(HA.identify([57, 64, 69, 72], 9, 'MINOR').name === 'i' && HA.identify([52, 59, 64, 68], 9, 'MINOR').name === 'V', 'in A minor: i, and V with the raised seventh');
check(HA.cadenceOf(HA.chords(satb(V + ' ' + I))[0], HA.chords(satb(V + ' ' + I))[1], 0) === 'authentic', 'V to I: authentic');

// four voices, well written
let r = run(I + ' ' + IV + ' ' + V + ' ' + I); check(r.ok && r.cadence === 'authentic', 'I IV V I in four voices, textbook: no marks ' + rules(r));
r = run(I + ' ' + IV + ' ' + V + ' ' + I, 'voices'); check(r.ok, 'the set "voices" (I IV V I asked): ' + rules(r));
r = run('c3,e4,g4,c5 a2,e4,a4,c5 f3,f4,a4,c5 ' + V + ' ' + I, 'roots'); check(r.ok, 'I vi IV V I, root position: ' + rules(r));
r = run(I + ' f3,f4,a4,c5 d3,f4,a4,d5 g3,g4,b4,d5 c4,g4,c5,e5', 'common'); check(r.ok, 'I IV ii V I, common tones held: ' + rules(r));
r = run(I + ' b2,d4,g4,d5 ' + I + ' ' + IV + ' ' + V + ' ' + I, 'inversions'); check(r.ok, 'I V6 I IV V I: ' + rules(r));
r = run(I + ' a2,e4,a4,c5 ' + IV + ' ' + V + ' ' + I + ' ' + IV + ' ' + V + ' ' + I, 'cadences'); check(r.ok, 'a half cadence, then an authentic one: ' + rules(r));
r = run(I + ' f3,d4,a4,d5 g3,d4,f4,b4 c3,c4,e4,c5', 'sevenths'); check(r.ok, 'I ii6 V7 I, the seventh falling, the leading tone rising: ' + rules(r));
r = run('c3,c4,g4,e5 g2,b3,g4,d5 c3,c4,e4,c5 b2,g3,g4,d5 c3,g3,g4,e5 f3,d4,a4,f5 g3,b3,f4,d5 c3,c4,e4,c5', 'melody'); check(r.ok, 'a tune harmonised: ' + rules(r));
r = run('f3,a3,f4,c5 a2,f3,c4,f4 c3,a3,f4,c5', 'triads'); check(r.ok, 'IV, IV6, IV64: ' + rules(r));
r = run(I + ' ' + IV + ' g3,e4,g4,c5 ' + V + ' ' + I, 'moving'); check(r.ok, 'the cadence\'s six-four, before V on the same bass: ' + rules(r));

// marked
r = run(I + ' f3,c4,a4,f5 g3,d4,b4,g5 ' + I); check(/parallel@2/.test(rules(r)) && r.marks.some(m => /FIFTHS, BASS AND TENOR/.test(m.text)) && r.marks.some(m => /OCTAVES, BASS AND SOPRANO/.test(m.text)), 'parallel fifths and octaves, named by voice: ' + r.marks.map(m => m.text).join(' | '));
r = run(I + ' ' + IV + ' g3,g4,b4,d5 ' + I, 'parallels'); check(/parallel@3/.test(rules(r)), 'octaves between bass and tenor at V: ' + rules(r));
r = run('c3,g3,e4,c5 g2,d4,b4,g5'); check(/parallel@2/.test(rules(r)) && r.marks.some(m => /CONTRARY/.test(m.text)), 'octaves by contrary motion, still marked: ' + rules(r));
r = run('c3,e4,g4,c5 g3,d4,g4,b4 g3,d4,g4,b4'.replace(/ g3,d4,g4,b4$/, ' c3,e4,g4,a4')); check(r.marks.some(m => m.rule === 'leading'), 'the leading tone falling in the soprano: ' + rules(r));
r = run('g3,d4,g4,b4 c3,e4,g4,c5'); check(!r.marks.some(m => m.rule === 'leading'), 'the alto\'s leading tone falls to the fifth: allowed ' + rules(r));
r = run('g3,f4,g4,b4 c3,g4,g4,c5'); check(r.marks.some(m => m.rule === 'seventh'), 'a seventh that rises: ' + rules(r));
r = run('g3,b3,d4,b4 ' + I); check(r.marks.some(m => m.rule === 'doubling' && /LEADING TONE/.test(m.text)), 'the leading tone doubled: ' + rules(r));
r = run('c3,g3,c4,g4'); check(r.marks.some(m => m.rule === 'doubling' && /NO THIRD/.test(m.text)), 'no third: ' + rules(r));
r = run('c3,e3,c4,e4'); check(r.marks.some(m => m.rule === 'doubling' && /THIRD \(E\) DOUBLED/.test(m.text)), 'the third doubled in root position: ' + rules(r));
r = run('c3,g3,c4,c6'); check(/range/.test(rules(r)) && /spacing/.test(rules(r)), 'a soprano too high, too far from the alto: ' + rules(r));
r = run('c3,g4,e4,c5'); check(/cross/.test(rules(r)), 'the tenor above the alto: ' + rules(r));
r = run('c3,e4,g4,c5 f3,a4,c5,f5'); check(/overlap@2/.test(rules(r)), 'the tenor moves above where the alto was: ' + rules(r));
r = run('c3,g3,c4,e4 g3,b3,d4,d5'); check(/hidden@2/.test(rules(r)), 'into a fifth, the soprano leaping the same way as the bass: a hidden fifth ' + rules(r));
r = run(I + ' ' + IV + ' ' + V + ' ' + I, 'roots'); check(/degree/.test(rules(r)), 'the chords asked for (I VI IV V I) not written: ' + rules(r));
r = run(I + ' e3,c4,g4,c5 ' + IV + ' ' + V + ' ' + I, 'roots'); check(/root@2/.test(rules(r)), 'an inversion where root position is asked for: ' + rules(r));
r = run('f3,a3,f4,c5 f3,a3,f4,c5 c3,a3,f4,c5', 'triads'); check(/inv@2/.test(rules(r)), 'root position where the first inversion is asked: ' + rules(r));
r = run(I + ' ' + V + ' ' + I + ' ' + IV + ' ' + V + ' ' + I, 'inversions'); check(/need/.test(rules(r)), 'no first inversion where one is asked for: ' + rules(r));
r = run(I + ' g3,e4,g4,c5 ' + IV + ' ' + V + ' ' + I, 'moving'); check(/six4@2/.test(rules(r)), 'a six-four that goes nowhere: ' + rules(r));
r = run(I + ' a2,e4,a4,c5 ' + IV + ' ' + I + ' ' + I + ' ' + IV + ' ' + V + ' ' + I, 'cadences'); check(r.marks.some(m => m.rule === 'cadence' && m.unit === 4), 'no half cadence at chord 4: ' + rules(r));
r = run(I + ' f3,d4,a4,d5 ' + V + ' ' + I, 'sevenths'); check(r.marks.some(m => m.rule === 'need'), 'no seventh where a V7 is asked for: ' + rules(r));
r = HA.check({ voices: [[], [], [], []] }); check(rules(r) === 'empty@1', 'nothing written: ' + rules(r));
r = HA.check({ voices: satb(I + ' ' + IV).map((v, i) => i === 1 ? v.slice(0, 1) : v) }); check(r.marks.some(m => m.rule === 'count' && m.unit === 2), 'the tenor silent at the second chord: ' + rules(r));

// two staves: the lower track tenor and bass, the upper alto and soprano
const both = satb(I + ' ' + IV + ' ' + V + ' ' + I), lower = both[0].concat(both[1]), upper = both[2].concat(both[3]);
let f = HA.fromTracks([lower, upper]); check(f.voices.length === 4 && f.voices.map(v => v.map(x => x.n).join(',')).join(' | ') === both.map(v => v.map(x => x.n).join(',')).join(' | ') && f.track.join() === '0,0,1,1', 'two tracks read as four voices: ' + f.voices.map(v => v.length).join(','));
r = HA.check({ voices: f.voices, track: f.track }); check(r.ok, 'and passing: ' + rules(r));
f = HA.fromTracks(both); check(f.voices.length === 4 && f.track.join() === '0,1,2,3', 'four tracks: a voice each');
// a voice holding while the other on its track moves
f = HA.fromTracks([[{ s: 0, n: 48, l: 16 }, { s: 0, n: 55, l: 8 }, { s: 8, n: 57, l: 8 }], [{ s: 0, n: 64, l: 16 }, { s: 0, n: 72, l: 16 }]]); check(f.voices[0].length === 1 && f.voices[1].length === 2, 'the bass held, the tenor moving: ' + f.voices.map(v => v.length).join(','));
// the course's reader
const song = { key: 0, scale: 'MAJOR', tracks: [{}, { cur: 0, patterns: [{ notes: lower }] }, { cur: 0, patterns: [{ notes: upper }] }] };
r = HA.course({ rules: 'voices', cantus: 1, line: 2, song }); check(r.ok && r.verts.map(v => v.num).join(' ') === 'I IV V I', 'course(): a song\'s two tracks, the chords figured: ' + r.verts.map(v => v.num).join(' ') + ' ' + rules(r));
r = HA.course({ rules: 'roots', cantus: 1, line: 2, song }); check(!r.ok && r.marks.every(m => ['cp', 'cf', 'both'].includes(m.voice)), 'course(): marked, on a track: ' + rules(r));

console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
