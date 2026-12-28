// BASS LINES (docs/STELLATE88.md 54.22): S88Bass's rules on lines a bass teacher would pass and on ones they would mark,
// a phase at a time, from the root once a bar to the acid line; chords read from a chord track and from a sequence.
import S88L10n from '../ui/lib/l10n/index.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = vm.createContext({ S88L10n, window: {} });
for (const f of ['theory.js', 'phrase.js', 'harmony.js', 'bassline.js']) vm.runInContext(readFileSync(new URL('../ui/os/music/' + f, import.meta.url), 'utf8'), ctx);
const B = ctx.window.S88Bass;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const pitch = w => { w = w.toLowerCase(); let n = 'c d ef g a b'.indexOf(w[0]), i = 1; if (w[1] === '#') { n++; i = 2; } else if (w[1] === 'b' && w.length > 2) { n--; i = 2; } return n + 12 * (+w.slice(i) + 1); };
/** a line as the course writes it: a word a note, UNIT steps, *3 three units, /2 half, ~ a rest, ! accented, ^ slid into */
const line = (text, u = 4) => { let at = 0; const out = []; for (let w of text.trim().split(/\s+/)) { const a = /!/.test(w) ? 1 : 0, g = /\^/.test(w) ? 1 : 0; w = w.replace(/[!^]/g, ''); let l = u; const p = w.split('/'); if (p.length > 1) l = u / +p[1]; const m = p[0].split('*'); if (m.length > 1) l = u * +m[1]; if (m[0] !== '~') out.push({ s: at, n: pitch(m[0]), l, v: 100, a, g }); at += l; } return out; };
/** chords, a bar each: c am f g dm7 g7 cmaj7 a7 (as a chord track would sound them) */
const Q = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11] };
const bars = text => B.fromNotes(text.split(' ').flatMap((w, i) => { const m = /^([a-g][#b]?)(m7|maj7|m|7)?$/.exec(w); const r = pitch(m[1] + '3'); return Q[m[2] || ''].map(iv => ({ s: i * 16, n: r + iv, l: 16 })); }), 64);
const run = (chords, bass, rules, o = {}) => B.check(Object.assign({ chords: bars(chords), bass: line(bass, o.unit || 4), rules, key: 0, scale: 'MAJOR', len: 64 }, o));
const rules = r => r.marks.map(m => m.rule + '@' + m.unit).join(' ');
const POP = 'c am f g', TASK = 'am f c g';

// chords read
let cs = bars('c am f g'); check(cs.map(c => c.name).join(' ') === 'C AM F G' && cs.every(c => c.l === 16), 'a chord track read: ' + cs.map(c => c.name).join(' '));
cs = bars('dm7 g7 cmaj7 a7'); check(cs[0].root === 2 && cs[1].root === 7 && cs[3].tones.includes(1), 'sevenths: roots D and G, A7 holds C#');
cs = B.fromSequence([{ deg: 'I', q: 'MAJ', beats: 4 }, { deg: 'VI', q: 'MIN', beats: 4 }], { key: 0, scale: 'MAJOR' }, 64); check(cs.length === 4 && cs[1].root === 9 && cs[2].root === 0 && cs[3].s === 48, 'a chord sequence laid end to end until the pattern ends: ' + cs.map(c => c.name + '@' + c.s).join(' '));

// each phase: right
let r = run(TASK, 'a1*4 f1*4 c2*4 g1*4', 'roots'); check(r.ok, 'roots, a bar each: ' + rules(r));
r = run(TASK, 'a1 a1 a1 a1 f1 f1 f1 f1 c2 c2 c2 c2 g1 g1 g1 g1', 'beat'); check(r.ok, 'the root on every beat: ' + rules(r));
r = run(TASK, 'a1 e2 a1 e2 f1 c2 f1 c2 c2 g2 c2 g2 g1 d2 g1 d2', 'fifth'); check(r.ok, 'root and fifth: ' + rules(r));
r = run(TASK, 'a1 c2 e2 c2 f1 a1 c2 a1 c2 e2 g2 e2 g1 b1 d2 b1', 'tones'); check(r.ok, 'the chord\'s tones: ' + rules(r));
r = run(TASK, 'a1 a2 a1 a2 a1 a2 a1 a2 f2 f1 f2 f1 f2 f1 f2 f1 c2 c3 c2 c3 c2 c3 c2 c3 g2 g1 g2 g1 g2 g1 g2 g1', 'octaves', { unit: 2 }); check(r.ok, 'octaves in eighths: ' + rules(r));
r = run(TASK, 'a1*3 g1 f1*3 b1 c2*3 d2 g1*3 b1', 'approach'); check(r.ok, 'approach notes: a step down, a half step up, a fifth above: ' + rules(r));
r = run(POP, 'c2*3 b1 a1*3 e1 f1*3 f#1 g1*3 d2', 'approach'); check(r.ok, 'a chromatic approach (F# to G): ' + rules(r));
r = run('em7 a7 dm7 g7', 'e2 d2 b1 g1 a1 c#2 e2 c#2 d2 e2 f2 a2 g2 f2 d2 b1', 'walking'); check(r.ok, 'a walking line: ' + rules(r));
r = run('dm7 g7 cmaj7 cmaj7', 'd2 e2 f2 a1 g1 a1 b1 d2 c2 e2 g2 e2 c2 b1 g1 e1', 'walking'); check(r.ok, 'a walking line over II V I: ' + rules(r));
const SYNC = 'a1*3 a1*3 c2*2 e2*3 ~*2 f1*5 c2*3 f1*3 a1*3 ~*2 c2*5 g1*3 c2*3 e2*3 ~*2 g1*5 d2*3 g1*3 b1*3 ~*2 a1*3';
r = run(TASK, SYNC, 'syncopated', { unit: 1 }); check(r.ok, 'syncopated, the changes anticipated: ' + rules(r));
const ACID = 'c2 c2 c3^ c2 ~ c2! eb2 c2 g1 c2 c3^ c2 ~ bb1 c2! g1';
r = B.check({ chords: bars('cm cm ab bb'), bass: line(ACID + ' ' + ACID + ' ab1 ab1 ab2^ ab1 ~ ab1! c2 ab1 eb2 ab1 ab2^ ab1 ~ g1 ab1! eb2 bb1 bb1 bb2^ bb1 ~ bb1! d2 bb1 f2 bb1 bb2^ bb1 ~ f1 bb1! c2^', 1), rules: 'acid', key: 0, scale: 'MINOR', mono: true, len: 64 });
check(r.ok, 'an acid line in C minor, slides and accents, MONO: ' + rules(r));

// each phase: wrong
r = run(TASK, 'a1*4 f1*4 e2*4 g1*4', 'roots'); check(/root@3/.test(rules(r)) && /tones@3/.test(rules(r)), 'E where C begins: ' + rules(r));
r = run(TASK, 'a1*2 a1*2 f1*4 c2*4 g1*4', 'roots'); check(/grid@1|density@1/.test(rules(r)), 'two notes in a bar where one is asked: ' + rules(r));
r = run(TASK, 'a1 a1 a1 a1 f1 f1 f1 f1 e2 c2 c2 c2 g1 g1 g1 g1', 'beat'); check(/root@3/.test(rules(r)) && /tones@3/.test(rules(r)), 'E where C changes: ' + rules(r));
r = run(TASK, 'a1 a1 a1 a1 f1 f1 f1 f1 c2 c2 c2 c2 g1 g1 g1 g1', 'fifth'); check(/need/.test(rules(r)), 'no fifth: ' + rules(r));
r = run(TASK, 'a1 b1 a1 e2 f1 c2 f1 c2 c2 g2 c2 g2 g1 d2 g1 d2', 'fifth'); check(/tones@1/.test(rules(r)), 'a B where root or fifth is asked: ' + rules(r));
r = run(TASK, 'a1 a2 a1 a2 a1 a1 a1 a1 f1 f1 f1 f1 f1 f1 f1 f1 c2 c2 c2 c2 c2 c2 c2 c2 g1 g1 g1 g1 g1 g1 g1 g1', 'octaves', { unit: 2 }); check(/need/.test(rules(r)), 'too few octave jumps: ' + rules(r));
r = run(TASK, 'a1*3 e2 f1*3 b1 c2*3 d2 g1*3 b1', 'approach'); check(/approach@1/.test(rules(r)), 'E does not lead into F: ' + rules(r));
r = run('em7 a7 dm7 g7', 'e2 e2 b1 g1 a1 c#2 e2 c#2 d2 e2 f2 a2 g2 f2 d2 b1', 'walking'); check(/repeat@1/.test(rules(r)), 'the same note twice in a walk: ' + rules(r));
r = run('em7 a7 dm7 g7', 'e2 d2 c2 g1 a1 c#2 e2 c#2 d2 e2 f2 a2 g2 f2 d2 b1', 'walking'); check(/strong@1/.test(rules(r)), 'C on beat 3 of Em7: ' + rules(r));
r = run('em7 a7 dm7 g7', 'e2 d2 b1 g1 a1 c#2 e2 c#2 d2 e2 f2 a2 g2 f2 d2 g4', 'walking'); check(/range@4/.test(rules(r)), 'G4 out of the bass\'s range: ' + rules(r));
r = run('em7 a7 dm7 g7', 'e2 d2 b1 g1 a1 c#2 e2 c#2 d2 e2 f2 d1 g2 f2 d2 b1', 'walking'); check(/leap@3|leap@4/.test(rules(r)), 'a leap past the octave: ' + rules(r));
r = run(TASK, 'a1*4 f1*4 c2*4 g1*4'.replace('c2*4', 'c#2*4'), 'line'); check(/key@3/.test(rules(r)), 'C# where C is: not in the key: ' + rules(r));
r = run(TASK, SYNC.replace(/\*5/g, '*3 ~*2'), 'syncopated', { unit: 1 }); check(/need/.test(rules(r)) && /root/.test(rules(r)), 'struck early but not held over the bar line: no anticipation: ' + rules(r));
r = B.check({ chords: bars('cm cm ab bb'), bass: line(ACID.replace(/[!^]/g, '') + ' ' + ACID.replace(/[!^]/g, '') + ' ab1 ab1 ab2 ab1 ~ ab1 c2 ab1 eb2 ab1 ab2 ab1 ~ g1 ab1 eb2 bb1 bb1 bb2 bb1 ~ bb1 d2 bb1 f2 bb1 bb2 bb1 ~ f1 bb1 c2', 1), rules: 'acid', key: 0, scale: 'MINOR', mono: false, len: 64 });
check(/mono/.test(rules(r)) && r.marks.filter(m => m.rule === 'need').length === 2, 'no slides, no accents, not MONO: ' + rules(r));
r = B.check({ chords: bars('cm cm ab bb'), bass: line('c2 ~ c3^ c2 c2 c2 c2 c2 c2 c2 c2 c2 c2 c2 c2 c2', 1), rules: 'acid', key: 0, scale: 'MINOR', mono: true, len: 16 });
check(/slide@1/.test(rules(r)), 'a slide after a rest: nothing to glide from: ' + rules(r));
r = B.check({ chords: bars(TASK), bass: [], rules: 'roots' }); check(rules(r) === 'empty@1', 'nothing written: ' + rules(r));
r = B.check({ chords: bars(TASK), bass: line('a1*4 f1*4 c2*4 g1*4').concat([{ s: 0, n: 40, l: 4 }]), rules: 'roots' }); check(/one@1/.test(rules(r)), 'two notes at once: ' + rules(r));

// the course's reader: the chord track, or the song's sequence when it has none
const notes = bars(TASK).flatMap(c => c.tones.map(t => ({ s: c.s, n: 48 + t, l: 16 })));
const song = { key: 0, scale: 'MAJOR', progs: [{ chords: [{ deg: 'VI', q: 'MIN', beats: 4 }, { deg: 'IV', q: 'MAJ', beats: 4 }, { deg: 'I', q: 'MAJ', beats: 4 }, { deg: 'V', q: 'MAJ', beats: 4 }] }],
  tracks: [{}, { mode: 1, cur: 0, patterns: [{ len: 64, notes: line('a1*4 f1*4 c2*4 g1*4') }] }, { mode: 0, cur: 0, patterns: [{ len: 64, notes }] }] };
r = B.course({ rules: 'roots', cantus: 2, line: 1, song }); check(r.ok && r.verts.map(v => v.num).join('') === '1111', 'course(): the chord track: ' + rules(r));
song.tracks[2].patterns[0].notes = []; r = B.course({ rules: 'roots', cantus: 2, line: 1, song }); check(r.ok, 'course(): the song\'s chord sequence: ' + rules(r));
song.tracks[1].patterns[0].notes = line('a1*4 f1*4 e2*4 g1*4'); r = B.course({ rules: 'roots', cantus: 2, line: 1, song }); check(!r.ok && /^BAR 3: /.test(r.marks[0].text) && r.marks[0].unit === 0, 'course(): marked, the bar said: ' + r.marks.map(m => m.text).join(' | '));

console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
