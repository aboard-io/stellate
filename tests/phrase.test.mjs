// The phrase line (docs/STELLATE88.md 54): read into notes, written back, and the moves on a phrase.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = vm.createContext({ window: {} });
vm.runInContext(readFileSync(new URL('../ui/os/music/phrase.js', import.meta.url), 'utf8'), ctx);
const P = ctx.window.S88Phrase;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const J = x => JSON.stringify(x), sn = r => r.notes.map(x => [x.s, x.n, x.l]);
let r = P.read('c d e g');
check(r.ok && J(sn(r)) === J([[0, 60, 4], [4, 62, 4], [8, 64, 4], [12, 67, 4]]), 'a bar shared by four: a beat each: ' + J(sn(r)));
r = P.read('c5 [d e] ~ eb3');
check(r.ok && J(sn(r)) === J([[0, 72, 4], [4, 74, 2], [6, 76, 2], [12, 51, 4]]), '[ ] shares a place, ~ a rest, an octave given and carried, eb: ' + J(sn(r)));
r = P.read('[c,e,g]@3 b3');
check(r.ok && J(sn(r)) === J([[0, 60, 12], [0, 64, 12], [0, 67, 12], [12, 59, 4]]), 'a chord, @ its places: ' + J(sn(r)));
r = P.read('c _ _ d');
check(r.ok && J(sn(r)) === J([[0, 60, 12], [12, 62, 4]]), '_ holds a note on');
check(J(sn(P.read('c [_ d] e _ | [_ f] g a b'))) === J([[0, 60, 6], [6, 62, 2], [8, 64, 10], [18, 65, 2], [20, 67, 4], [24, 69, 4], [28, 71, 4]]), 'a _ that begins a bracket holds the note before it, over a bar line too');
check(J(sn(P.read('[c,e] [_ d,f]'))) === J([[0, 60, 12], [0, 64, 12], [8, 65, 8], [12, 62, 4]]), 'in one voice of a chord');
check(!P.read('[_ e] c').ok && !P.read('c ~ [_ e] c').ok && !P.read('_ c').ok, 'with nothing before it, it is refused');
check(P.read('[c4,e4,c5] d').notes.at(-1).n === 62 && P.write(P.read('[c4,e4,c5] d').notes) === '[c,e,c5] d', 'after a chord the octave of its first note carries on, read and written');
r = P.read('c*4 e!2 bb');
check(r.ok && J(sn(r).map(x => x.slice(0, 2))) === J([[0, 60], [1, 60], [2, 60], [3, 60], [4, 64], [8, 64], [12, 70]]), '*4 in its place, !2 as two places, bb: ' + J(sn(r)));
r = P.read('c(3,8)');
check(r.ok && J(r.notes.map(x => x.s)) === '[0,6,12]', '(3,8): three spread over eight: ' + J(r.notes.map(x => x.s)));
r = P.read('c <e g>', { bars: 3 });
check(r.ok && J(r.notes.map(x => x.n)) === '[60,64,60,67,60,64]' && r.steps === 48, '< >: one a bar in turn, over three bars: ' + J(r.notes.map(x => x.n)));
r = P.read('0 2 4 -1', { key: 9, scale: 'MINOR' });
check(r.ok && J(r.notes.map(x => x.n)) === '[69,72,76,67]', 'numbers: steps of A minor from A4: ' + J(r.notes.map(x => x.n)));
r = P.read('c d e | f g');
check(r.ok && r.steps === 32 && r.notes[3].s === 16 && r.notes[3].l === 8, '| a bar each: ' + J(sn(r)));
r = P.read('c d e');
check(r.ok && r.warn.length === 1, 'three in a bar: rounded to the step, and said');
r = P.read('c x');
check(!r.ok && /NOT A NOTE: x/.test(r.error) && r.bar === 1 && r.at === 2, 'a word it cannot read, and where: ' + J(r));
r = P.read('[c e');
check(!r.ok && /\[ WITH NO \]/.test(r.error), 'an unclosed [');
for (const src of ['c d e g', 'c5 [d e] ~ eb3', '[c,e,g]@3 b3', 'c ~ ~ d | e@2 [f g] a', 'c(3,8)', 'c d e f g a b c5']) {
  const a = P.read(src), w = P.write(a.notes, { steps: a.steps }), b = P.read(w);
  check(b.ok && J(sn(b)) === J(sn(a)), 'written and read back the same: ' + src + ' -> ' + w);
}
check(P.write([{ s: 4, n: 60, l: 4 }], { steps: 16 }) === '~ c ~@2', 'rests before and after: ' + P.write([{ s: 4, n: 60, l: 4 }], { steps: 16 }));
check(P.write([{ s: 0, n: 70, l: 16 }], { key: 5 }) === 'bb', 'a flat key writes flats');
check(P.write([{ s: 0, n: 60, l: 16 }, { s: 16, n: 62, l: 16 }]) === 'c | d', 'a bar each');
const cde = P.read('c d e ~').notes;
check(J(P.diatonic(cde, 1, 0).map(x => x.n)) === '[62,64,65]', 'up a step of C major');
check(J(P.diatonic(cde, 2, 9, 'MINOR').map(x => x.n)) === '[64,65,67]', 'up a third of A minor');
check(J(P.invert(P.read('c e g ~').notes, 0).map(x => x.n)) === '[60,57,53]', 'upside down about the first note, in the key');
check(J(P.retro(P.read('c d e ~').notes, 0, 16).map(x => [x.s, x.n])) === '[[12,60],[8,62],[4,64]]', 'backwards');
check(J(P.harmonize(cde, 2, 0).slice(3).map(x => x.n)) === '[64,65,67]', 'a third above, in the key');
check(P.name(61, 0) === 'c#4' && P.name(61, 5) === 'db4', 'names by the key');
{ // a fugue from a figure
  const subj = P.read('c4 [d e] f [e d]').notes, f = P.fugue(subj, { voices: 3, key: 0, scale: 'MAJOR' });
  check(f.voices.length === 3 && f.len % 16 === 0 && f.len <= 256, 'three voices, whole bars: ' + f.len);
  const shape = (ns, from) => ns.filter(x => x.s >= from && x.s < from + 16).map(x => [x.s - from, x.n]);
  check(J(shape(f.voices[0], 0)) === J(subj.map(x => [x.s, x.n])), 'the first voice opens with the subject');
  check(J(shape(f.voices[1], 16).map(x => x[0])) === J(subj.map(x => x.s)) && shape(f.voices[1], 16)[0][1] === 67, 'the second answers a bar later, a fifth up: ' + J(shape(f.voices[1], 16)));
  check(!f.voices[1].some(x => x.s < 16) && !f.voices[2].some(x => x.s < 32), 'each voice silent until it enters');
  const last = f.voices.map(v => v[v.length - 1]);
  check(last.every(x => x.s === f.len - 16) && last.every(x => [0, 4, 7].includes(x.n % 12)), 'it closes together on the tonic chord: ' + J(last.map(x => x.n)));
  check(f.voices.every(v => v.every((x, i) => i === 0 || v[i - 1].s + v[i - 1].l <= x.s)), 'a voice is one line: no note over the next');
  check(f.plan.length === 4, 'what it did, in words: ' + f.plan.join(' / '));
}
if (failures) { console.log(failures + ' FAILED'); process.exit(1); }
{ // a fugue as far as a stage: the whole fugue's own notes, so each stage is heard as it arrives
  const subj = P.read('c4 [d e] f [e d]').notes, o = { voices: 3, key: 0, scale: 'MAJOR' }, full = P.fugue(subj, o);
  const st = [1, 2, 3, 4, 5, 6].map(k => P.fugue(subj, Object.assign({ upto: k }, o))), count = f => f.voices.reduce((n, v) => n + v.length, 0);
  check(P.FUGUE_STAGES.length === 6 && st[0].stage === 1 && st[0].len === 16 && J(st[0].voices.map(v => v.length)) === J([subj.length, 0, 0]), 'stage 1: the subject alone, a bar: ' + J(st[0].voices.map(v => v.length)));
  check(st[1].len === 32 && st[1].voices[1].length === subj.length && st[1].voices[1].every(x => x.s >= 16) && st[1].voices[1][0].n === 67 && !st[1].voices[2].length, 'stage 2: the answer a fifth up, a bar later, alone');
  check(st[2].len === 48 && st[2].voices[0].some(x => x.s >= 16) && st[2].voices[2].length > 0, 'stage 3: the countersubject under the answer, the third entry');
  check(st.every((f, i) => !i || (f.len >= st[i - 1].len && count(f) > count(st[i - 1]))), 'each stage adds to the one before: ' + J(st.map(count)));
  check(J(st[5]) === J(full) && full.stage === 6, 'stage 6 is the whole fugue');
  const has = (f, g) => g.voices.every((v, i) => v.every(x => f.voices[i].some(y => y.s === x.s && y.n === x.n)));
  check(st.every(f => has(full, f)), 'a stage\'s notes are the whole fugue\'s own (pitch and place)');
}
{ // the writer groups where it reads better; whatever it writes reads back the same
  const w = l => { const r = P.read(l); return P.write(r.notes, { steps: r.steps }); };
  check(w('c@2 d e f@2 e d') === 'c [d e] f [e d]', 'two quick notes in a beat: a group, not @2 everywhere: ' + w('c@2 d e f@2 e d'));
  check(w('c@4 d@4 e@4 f g a b') === 'c d e [f g a b]', 'four in the last beat: ' + w('c@4 d@4 e@4 f g a b'));
  check(w('c*16') === Array(16).fill('c').join(' '), 'sixteen notes stay sixteen words');
  check(w('[c ~ ~ ~] d e f') === '[c ~@3] d e f' && w('[c,e,g]@2 d [e f]') === '[c,e,g]@2 d [e f]' && w('c@3 d') === 'c@3 d', 'a short note in its beat; a chord held; three and one: ' + w('[c ~ ~ ~] d e f'));
  check(P.write(P.read('c4 [d e] f [e d]').notes, { mode: 'interval', scale: 'MAJOR', steps: 16 }) === 'c4 [^1 ^1] ^1 [v1 v1]', 'grouped in intervals too');
  check(J(sn(P.read('c5 d | e'))) === J([[0, 72, 8], [8, 74, 8], [16, 76, 16]]), 'the octave carries over a bar line: ' + J(sn(P.read('c5 d | e'))));
  let x = 7, bad = 0, first = ''; const rnd = n => { x = (x * 1103515245 + 12345) % 2147483648; return Math.floor(x / 2147483648 * n); };
  for (let i = 0; i < 400; ++i) {
    const ns = []; let s = 0;
    while (s < 32) { const l = 1 + rnd(4); if (rnd(4)) { const n = 48 + rnd(24); ns.push({ s, n, l: Math.min(l, 32 - s) }); if (!rnd(6)) ns.push({ s, n: n + 4, l: Math.min(l, 32 - s) }); } s += l + (rnd(3) ? 0 : rnd(3)); }
    for (const mode of [undefined, 'interval']) { const t = P.write(ns, { steps: 32, mode, scale: 'MAJOR' }), b = P.read(t, { mode, scale: 'MAJOR' });
      if (!b.ok || J(ns.slice().sort((p, q) => p.s - q.s || p.n - q.n).map(q => [q.s, q.n])) !== J(b.notes.map(q => [q.s, q.n]))) { ++bad; first = first || t; } }
  }
  check(!bad, '400 random two-bar phrases, as notes and as intervals, written and read back the same' + (bad ? ': ' + bad + ' differ, the first ' + first : ''));
}
// intervals
{ let r = P.read('c4 +2 +2 -4', { mode: 'interval' });
  check(r.ok && J(r.notes.map(x => x.n)) === '[60,62,64,60]', 'intervals: semitones from the note before: ' + J(r));
  r = P.read('c4 ^2 ^2 v1 | = ^1', { mode: 'interval', key: 0 });
  check(r.ok && J(r.notes.map(x => x.n)) === '[60,64,67,65,65,67]', 'intervals: scale steps, = again, carried over a bar: ' + J(r.notes.map(x => x.n)));
  r = P.read('c4 [=,+4,+7] +5', { mode: 'interval' });
  check(r.ok && J(r.notes.map(x => x.n)) === '[60,60,64,67,65]', 'a chord from the note before, the next from its first: ' + J(r.notes.map(x => x.n)));
  r = P.read('c4 x', { mode: 'interval' }); check(!r.ok && /INTERVAL WANTED/.test(r.error), 'intervals: a word it cannot read');
  for (const [src, o] of [['c4 +2 +2 -4', {}], ['c4 ^2 ^2 v1 | = ^1', { scale: 'MAJOR' }], ['c4 [=,+4,+7]@2 +5 ~', {}], ['e4 +1 [d e] ~', {}]]) {
    const a = P.read(src, Object.assign({ mode: 'interval' }, o)), w = P.write(a.notes, Object.assign({ mode: 'interval', steps: a.steps }, o)), b = P.read(w, Object.assign({ mode: 'interval' }, o));
    check(b.ok && J(sn(b)) === J(sn(a)), 'intervals written and read back the same: ' + src + ' -> ' + w);
  }
}
// the tracker
{ let r = P.readTracker('C-4 ... ... ... E-4 === ... ... G-4,B-4 ... ... ... ... ... ... ...');
  check(r.ok && J(sn(r)) === J([[0, 60, 4], [4, 64, 1], [8, 67, 8], [8, 71, 8]]) && r.steps === 16, 'the tracker: a step a word, held to the next, an off: ' + J(sn(r)));
  r = P.readTracker('C-4 ... | D-4'); check(r.ok && r.warn.length === 1, 'a bar that is not 16 steps, said');
  r = P.readTracker('C-4 H-4'); check(!r.ok && r.at === 2, 'a row it cannot read');
  const a = P.read('c d [e,g] ~ | a@3 b'), w = P.writeTracker(a.notes, { steps: 32 }), b = P.readTracker(w);
  check(b.ok && J(sn(b)) === J(sn(a)), 'the tracker written and read back the same: ' + w);
  check(J(P.rows(P.read('c ~ ~ ~').notes, { steps: 5 })) === J(['00 C-4', '01 ...', '02 ...', '03 ...', '04 ===']), 'rows to read one at a time: ' + J(P.rows(P.read('c ~ ~ ~').notes, { steps: 5 })));
}
// a unit: each place so long, the line on over the bars, and written back to be read the same
{ let r = P.read('c4 e g@2 [a b] | c5', { unit: 2 });
  check(r.ok && J(sn(r)) === J([[0, 60, 2], [2, 64, 2], [4, 67, 4], [8, 69, 1], [9, 71, 1], [16, 72, 2]]) && r.steps === 18, 'a unit of an eighth: ' + J(sn(r)));
  check(J(sn(P.read('c2 * 16', { unit: 1 }))) === J(Array.from({ length: 16 }, (_, k) => [k, 36, 1])), 'c2 * 16 with a unit of a sixteenth: sixteen of them');
  check(J(sn(P.read('c*4 e', { unit: 2 }))) === J([[0, 60, 2], [2, 60, 2], [4, 60, 2], [6, 60, 2], [8, 64, 2]]) && P.read('c(3,8)', { unit: 1 }).steps === 8, 'with a unit a repeat takes a place each time');
  check(J(sn(P.read('c * 4 e'))) === J(sn(P.read('c*4 e'))) && P.read('c*4 e').notes[4].s === 8, 'without one it shares its place, spaces or not');
  check(P.read('c d e f g a b c d', { unit: 2 }).notes[8].s === 16, 'nine eighths run into the next bar');
  let bad = 0; const lines = ['c4 e g c5 | b4 g f d', 'c@3 d', '[c4,e,g]@3 [d e f g] ~ | a', 'c ~ ~ ~ [d e] ~ g ~', '~ | c(5,8)'];
  for (const l of lines) for (const unit of [1, 2, 4, 8, 16]) for (const mode of [undefined, 'interval']) { const a = P.read(l), t = P.write(a.notes, { unit, mode, steps: a.steps }), b = P.read(t, { unit, mode }); if (J(sn(a)) !== J(sn(b))) { bad++; console.log(unit, l, '->', t); } }
  check(!bad, 'written for a unit and read back with it: the same notes'); }
// a cloud, a ramp, a cascade
{ const base = { steps: 256, bar: 16, seed: 3, hits: [8], pitch: [[36, 84]], vel: [[40, 60], [90, 110]], hold: [[1, 1], [2, 6]], key: 0, scale: 'MAJOR' };
  const mean = l => l.reduce((a, x) => a + x, 0) / l.length, of = w => mean(P.cloud(Object.assign({}, base, { weight: [w] })).map(x => x.n));
  const c = P.cloud(base);
  check(c.length === 128 && new Set(c.map(x => x.s)).size === 128 && J(c) === J(P.cloud(base)) && J(c) !== J(P.cloud(Object.assign({}, base, { seed: 4 }))), 'a cloud: eight a bar over sixteen bars, a step each, the same for a seed');
  check(of('LOW') < of('MID') - 3 && of('MID') < of('HIGH') - 3, 'gathered low, in the middle, high: ' + ['LOW', 'MID', 'HIGH'].map(w => of(w).toFixed(1)).join(' '));
  check(c.every(x => x.v >= 39 + 50 * x.s / 255 && x.v <= 61 + 50 * x.s / 255 && x.s + x.l <= 256), 'its loudness inside its bounds all the way, none past the end');
  const d = P.cloud(Object.assign({}, base, { pitch: [[60, 62]] })); check(J(d.map(x => [x.s, x.v, x.l])) === J(c.map(x => [x.s, x.v, x.l])), 'another range moves the pitches alone');
  check(P.cloud(Object.assign({}, base, { hits: [16] })).length === 256 && !P.cloud(Object.assign({}, base, { hits: [0] })).length && P.cloud(Object.assign({}, base, { pitch: [[61, 61]] })).every(x => x.n === 60), 'full, empty, and a range with no note of the scale in it: the nearest');
  check(P.cloud(Object.assign({}, base, { scale: [0, 2, 4, 7, 9] })).every(x => [0, 2, 4, 7, 9].includes(x.n % 12)), 'a scale of five notes');
  const ch = [{ s: 0, n: 60, l: 1 }, { s: 0, n: 64, l: 1 }, { s: 8, n: 60, l: 1 }, { s: 8, n: 64, l: 1 }];
  check(J(P.ramp(ch, 'pitch', [60, 67], { key: 0, scale: 'MAJOR' }).map(x => x.n)) === J([60, 64, 67, 71]), 'a chord goes up the line in its shape');
  const r = P.cascade([{ s: 0, n: 120, l: 1, v: 100 }], { count: 32, end: 256, step: [2], every: [1], key: 0, scale: 'MAJOR' }), q = P.cascade([{ s: 0, n: 60, l: 1, v: 100 }], { count: 32, end: 256, step: [1], every: [1], fade: 90 });
  check(r.notes.every(x => x.n <= 127) && r.added === 2 && q.added === 2, 'a cascade ends at the top of the keyboard and at silence: ' + r.added + ', ' + q.added);
}
// a scale of any number of notes: every step up and down, and back, is a note of it, an octave after as many steps as it has
{ const FIVE = [0, 3, 5, 7, 10], ALL = Array.from({ length: 12 }, (_, i) => i);
  for (const sc of [FIVE, [0, 2, 4, 6, 8, 10], [0, 1, 3, 4, 6, 7, 9, 10], ALL, P.SCALES.MAJOR, [0, 7]]) for (const key of [0, 5, 11]) {
    const row = Array.from({ length: 4 * sc.length + 1 }, (_, i) => P.stepBy(60 + key, i - 2 * sc.length, key, sc)), all = J(sc) + ' from ' + key;
    check(row.every((n, i) => sc.includes((n - key + 120) % 12) && (!i || n > row[i - 1])) && row[0] === 36 + key && row[sc.length] === 48 + key && row.at(-1) === 84 + key, 'step by step through ' + all + ': ' + J(row.slice(0, 6)));
    check(row.every((n, i) => P.stepBy(n, 2 * sc.length - i, key, sc) === 60 + key), 'and back to where it began: ' + all);
    const ns = row.filter(n => n < 128).slice(0, 16).map((n, s) => ({ s, n, l: 1 })), t = P.write(ns, { mode: 'interval', key, scale: sc, steps: 16 }), b = P.read(t, { mode: 'interval', key, scale: sc });
    check(b.ok && J(sn(b)) === J(ns.map(x => [x.s, x.n, x.l])), 'written in its steps and read again: ' + t);
  }
  check(J(P.read('0 1 2 3 4 5 -1 -5', { key: 0, scale: FIVE }).notes.map(x => x.n)) === '[60,63,65,67,70,72,58,48]', 'numbers in a scale of five');
  check(J(P.invert([{ s: 0, n: 60, l: 4 }, { s: 4, n: 63, l: 4 }, { s: 8, n: 72, l: 4 }], 0, FIVE).map(x => x.n)) === '[60,58,48]', 'upside down in a scale of five');
  check(J(P.harmonize([{ s: 0, n: 67, l: 4 }], 2, 0, FIVE).map(x => x.n)) === '[67,72]' && P.stepBy(60, -1, 0, ALL) === 59, 'two steps above; a step of twelve is a semitone');
  const f = P.fugue(P.read('c4 [eb f] g [f eb]').notes, { voices: 3, key: 0, scale: FIVE }), notes = f.voices.flat();
  check(notes.length > 20 && notes.every(x => [...FIVE].includes(x.n % 12)) && f.voices[1][0].n === 67 && f.voices.map(v => v.at(-1).n % 12).join() === '0,3,0', 'a fugue on five notes: in them, answered a fifth up, home at the end: ' + J(f.voices.map(v => v.at(-1).n)));
  // written out, as a song keeps one that has no name
  check(J(P.scaleOf(2, '0 1 4 5 7 8 11')) === '[1,2,3,6,7,9,10]' && P.stepBy(60, 1, 0, '0 1 4 5 7 8 11') === 61, 'a scale written out: ' + J(P.scaleOf(2, '0 1 4 5 7 8 11')));
  check(J(P.scaleOf(0, 'nonsense')) === J(P.SCALES.MAJOR) && J(P.scaleOf(0)) === J(P.SCALES.MAJOR), 'what is no scale is major');
}
if (failures) { console.log(failures + ' FAILED'); process.exit(1); }
