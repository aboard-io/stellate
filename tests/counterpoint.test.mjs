// COUNTERPOINT (docs/STELLATE88.md 54.2): S88Counterpoint's rules on lines the old teaching books would pass and on
// lines they would mark, rule by rule, a species at a time; and every example and model answer of the course
// ui/spl/courses/counterpoint.spl held to its own check (an example that breaks the rules on purpose: marked).
import S88L10n from '../ui/lib/l10n/index.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = vm.createContext({ S88L10n, window: {} });
for (const f of ['phrase.js', 'counterpoint.js']) vm.runInContext(readFileSync(new URL('../ui/os/music/' + f, import.meta.url), 'utf8'), ctx);
const CP = ctx.window.S88Counterpoint;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
// a line as the course's voice() writes it: a word a note, a unit long (8 steps), /2 half, *2 twice, ~ a rest
const pitch = w => { w = w.toLowerCase(); let n = 'c d ef g a b'.indexOf(w[0]), i = 1; if (w[1] === '#') { n++; i = 2; } else if (w[1] === 'b' && w.length > 2) { n--; i = 2; } return n + 12 * (+w.slice(i) + 1); };
const voice = (t, u = 8) => { let at = 0; const out = []; for (const w of t.trim().split(/\s+/)) { let l = u; const p = w.split('/'); if (p.length > 1) l = u / +p[1]; const m = p[0].split(/[*@]/); if (m.length > 1) l = u * +m[1]; // (c5*2, or c5@0.75)
  if (m[0] !== '~') out.push({ s: at, n: pitch(m[0]), l }); at += l; } return out; };
const run = (cf, cp, species) => CP.check({ cf: voice(cf), cp: voice(cp), species, key: 0, scale: 'MAJOR' });
const rules = r => r.marks.map(m => m.rule + '@' + m.unit).join(' ');
const CF = 'c4 d4 f4 e4 g4 f4 d4 c4', CF2 = 'c4 e4 d4 g4 f4 e4 d4 c4';

// the words
for (const [a,b,num,label] of [[60,73,8,'AN AUGMENTED OCTAVE'],[66,72,5,'A DIMINISHED FIFTH'],[60,66,4,'AN AUGMENTED FOURTH']]) {
  const [v]=CP.verticals([{s:0,l:4,n:a}],[{s:0,l:4,n:b}],true);
  check(v.num===num && v.name===label,'staff spelling '+label);
}
check(CP.name(7) === 'A FIFTH' && CP.name(12) === 'AN OCTAVE' && CP.name(9) === 'A MAJOR SIXTH' && CP.name(16) === 'A MAJOR TENTH' && CP.name(0) === 'A UNISON', 'intervals named: ' + [7, 12, 9, 16, 0].map(CP.name).join(', '));
check(CP.num(19) === 12 && CP.num(3) === 3 && CP.num(6) === 4, 'figures: a twelfth, a third, the tritone as a fourth');
check(['perfect', 'imperfect', 'dissonant', 'dissonant', 'imperfect', 'perfect'].join() === [0, 3, 5, 6, 8, 19].map(CP.kind).join(), 'kinds: the fourth and the tritone dissonant in two voices');
check(CP.motion(60, 72, 62, 71) === 'contrary' && CP.motion(60, 72, 60, 71) === 'oblique' && CP.motion(64, 72, 65, 74) === 'parallel' && CP.motion(62, 69, 64, 72) === 'similar', 'the four motions (sixths in a row: parallel, though minor then major)');

// first species
let r = run(CF, 'c5 b4 a4 c5 b4 d5 b4 c5', 1); check(r.ok, 'first species, textbook-correct: no marks ' + rules(r));
r = run(CF2, 'c5 g4 a4 b4 d5 c5 b4 c5', 1); check(r.ok, 'first species over another cantus: no marks ' + rules(r));
r = run(CF, 'c5 d5 c5 b4 d5 c5 d5 g4', 1); check(/parallel@2/.test(rules(r)) && /parallel@4/.test(rules(r)) && /cadence/.test(rules(r)) && /end@8/.test(rules(r)), 'octaves and fifths in a row, no leading tone, ends on a fifth: ' + rules(r));
r = run(CF2, 'g4 c5 a4 b4 d5 c5 b4 c5', 1); check(rules(r) === 'hidden@3', 'a hidden fifth, and nothing else: ' + rules(r));
r = run(CF, 'c5 b4 a4 b4 b4 d5 b4 c5', 1); check(/repeat@5/.test(rules(r)), 'a note twice: ' + rules(r));
r = run(CF, 'd5 b4 a4 c5 b4 d5 b4 c5', 1); check(/begin@1/.test(rules(r)) && /dissonance@1/.test(rules(r)), 'a seventh to begin: not perfect, and a dissonance: ' + rules(r));
r = run(CF, 'c5 b4 a4 c5 b4 d5 b4 c5'.replace('a4 c5', 'a4 e4'), 1); check(/unison@4/.test(rules(r)) && /cross/.test(rules(r)) === false, 'a unison in the middle: ' + rules(r));
r = run(CF, 'c5 b4 f5 c5 b4 d5 b4 c5', 1); check(r.marks.some(m => m.rule === 'leap' && m.unit === 3 && /TRITONE/.test(m.text)), 'b to f: a tritone leap: ' + rules(r));
r = run(CF, 'c5 b4 a4 c5 b4 d5 g4 c5', 1); check(/leap|recover|cadence/.test(rules(r)), 'a sixth down and no leading tone: ' + rules(r));
r = run(CF, 'c5 b4 c5 b4 c5 d5 b4 c5', 1); check(r.marks.some(m => m.rule === 'dissonance' && /SEVENTH|FOURTH|SECOND/.test(m.text)), 'a dissonance said by name: ' + r.marks.map(m => m.text).join(' | '));
r = run(CF, 'c5 b4 a4', 1); check(/count@4/.test(rules(r)), 'a line that stops short: ' + rules(r));
r = CP.check({ cf: voice(CF), cp: [], species: 1 }); check(rules(r) === 'empty@1', 'nothing written: ' + rules(r));
r = run(CF, 'c4 b3 a3 c4 b3 d4 b3 c4', 1); check(r.ok && !r.above, 'a line below the cantus, textbook-correct (unison, thirds and sixths below, home from B): read as below, no marks ' + rules(r));
r = run(CF, 'c3 b2 a2 a2 g2 a2 b2 c3', 1); check(!r.above && /repeat/.test(rules(r)) && !/cross/.test(rules(r)), 'a line below: repeats found, no crossing: ' + rules(r));
// a named rule set: only the consonances
r = CP.check({ cf: voice('c4 d4 e4 c4 f4 e4 d4 c4'), cp: voice('e4 f4 g4 e4 a4 g4 f4 e4'), species: 'consonance' }); check(r.ok, 'the consonance set: thirds throughout pass (the cadence is not its business) ' + rules(r));
r = CP.check({ cf: voice('c4 d4 e4 c4 f4 e4 d4 c4'), cp: voice('e4 f4 g4 f4 a4 g4 f4 e4'), species: 'consonance' }); check(rules(r) === 'dissonance@4', 'the consonance set: a fourth marked: ' + rules(r));

// second species
r = run(CF, 'g4/2 a4/2 b4/2 a4/2 d5/2 c5/2 g4/2 c5/2 d5/2 e5/2 f5/2 d5/2 a4/2 b4/2 c5', 2); check(r.ok, 'second species, textbook-correct (passing and neighbour notes, one long note at the end): ' + rules(r));
r = run(CF, 'c5/2 b4/2 a4/2 f4/2 a4/2 d5/2 c5/2 g4/2 b4/2 c5/2 d5/2 c5/2 d5/2 b4/2 c5', 2); check(/parallel@8/.test(rules(r)), 'octaves beat after beat at the close: ' + rules(r));
r = run(CF, 'g4/2 f4/2 b4/2 a4/2 d5/2 c5/2 g4/2 c5/2 d5/2 e5/2 f5/2 d5/2 a4/2 b4/2 c5', 2); check(/dissonance@1/.test(rules(r)), 'a fourth leapt to and from off the beat: ' + rules(r));
r = run(CF, 'g4 a4 b4/2 a4/2 d5/2 c5/2 g4/2 c5/2 d5/2 e5/2 f5/2 d5/2 a4/2 b4/2 c5', 2); check(/count@1/.test(rules(r)), 'one note against one in second species: ' + rules(r));
// third species
r = run(CF, 'c5/4 b4/4 a4/4 g4/4 f4/4 g4/4 a4/4 b4/4 c5/4 d5/4 c5/4 a4/4 g4/4 a4/4 b4/4 c5/4 d5/4 e5/4 f5/4 e5/4 d5/4 c5/4 b4/4 a4/4 f4/4 g4/4 a4/4 b4/4 c5', 3); check(r.ok, 'third species, textbook-correct: ' + rules(r));
r = run(CF, 'c5/4 b4/4 a4/4 g4/4 f4/4 g4/4 a4/4 b4/4 c5/4 d5/4 c5/4 a4/4 g4/4 a4/4 b4/4 c5/4 d5/4 e5/4 f5/4 e5/4 d5/4 c5/4 b4/4 a4/4 f4/4 g4/4 a4/4 b4/4 c5', 2); check(/count/.test(rules(r)), 'four against one where two are wanted: ' + rules(r));
r = CP.check({ cf: voice('c4 d4 e4 c4'), cp: [{ s: 0, n: 72, l: 2 }, { s: 2, n: 71, l: 2 }, { s: 4, n: 69, l: 2 }, { s: 6, n: 74, l: 2 }, { s: 8, n: 74, l: 2 }], species: 3 });
check(r.marks.some(m => m.rule === 'dissonance' && m.at === 4) === false, 'a passing seventh between consonances: allowed: ' + rules(r));
r = CP.check({ cf: voice('c4 d4'), cp: [{ s: 0, n: 72, l: 2 }, { s: 2, n: 71, l: 2 }, { s: 4, n: 67, l: 2 }, { s: 6, n: 69, l: 2 }, { s: 8, n: 71, l: 8 }], species: 3 });
check(!r.marks.some(m => m.rule === 'dissonance'), 'the cambiata: down a step to a clash (B over C), down a third, up a step: ' + rules(r));
r = CP.check({ cf: voice('c4 d4'), cp: [{ s: 0, n: 72, l: 2 }, { s: 2, n: 71, l: 2 }, { s: 4, n: 67, l: 2 }, { s: 6, n: 65, l: 2 }, { s: 8, n: 71, l: 8 }], species: 2 });
check(r.marks.some(m => m.rule === 'dissonance' && m.at === 2), 'a clash left by leap: marked: ' + rules(r));
// fourth species: the suspensions
r = run(CF, '~/2 g5 f5 d5 c5 b4 a4 b4/2 c5', 4); check(r.ok && r.verts.filter(v => v.held && v.kind === 'dissonant').length >= 3, 'fourth species, a chain of suspensions (7 to 6, 4 to 3): ' + rules(r) + ' ' + r.verts.map(v => v.num + (v.held ? 'h' : '')).join(' '));
r = run(CF2, '~/2 c5 b4 d5 e5 d5 c5 b4/2 c5', 4); check(r.ok, 'fourth species over another cantus, three 7-6 suspensions: ' + rules(r));
r = run(CF2, '~/2 c5 b4 d5 e5 f5 c5 b4/2 c5', 4); check(/suspension@6/.test(rules(r)), 'a suspension that rises instead of falling: ' + rules(r));
r = run(CF2, 'c5 b4 d5 e5 d5 c5 b4 c5', 4); check(/count|rhythm/.test(rules(r)), 'no syncopation in fourth species: ' + rules(r));
{
  const cf = voice(CF2), cp = voice('~/2 c5 b4 d5 e5 d5 c5 b4/2 c5');
  cp[0].l = 4;
  const broken = CP.check({ cf, cp, species: 4 });
  check(broken.marks.some(m => m.rule === 'rhythm' && m.at === 4 && /8 STEPS/.test(m.text)), 'a released preparation needs a real hold');
  check([broken.verts, CP.verticals(cf, cp)].every(v => !v.some(x => x.at === 8)), 'a rest draws no phantom interval');
  cp[0].l = 9;
  check(CP.check({ cf, cp, species: 4 }).marks.some(m => m.rule === 'one'), 'an overlap is not a tie');
  cp[0].l = 8; cp.at(-1).l = 1;
  check(CP.check({ cf, cp, species: 4 }).marks.some(m => /FINISH WITH/.test(m.text)), 'the written close must sustain');
  check(CP.check({ cf, cp: cf, species: 5 }).marks.some(m => /MIX/.test(m.text)), 'an even pulse is not florid');
  check(CP.check({ cf: cp.slice(-2), cp: cp.slice(-2) }).marks.some(m => m.rule === 'cadence'), 'two ascending semitones do not make a contrary close');
}
// fifth species
r = run(CF, '~/2 c5/2 b4/4 a4/4 g4/4 f4/4 a4/2 c5 b4/8 a4/8 g4/8 a4/8 b4/4 c5/4 d5 c5 b4/2 c5', 5); check(r.ok, 'fifth species, florid: ' + rules(r));
r = run(CF, '~/2 c5/2 b4/4 a4/4 g4/4 f4/4 a4/2 c5 b4/8 a4/8 g4/8 b4/8 b4/4 c5/4 d5 c5 b4/2 c5', 5); check(/repeat/.test(rules(r)), 'florid, a note struck twice: ' + rules(r));
r = run(CF, '~/2 c5/2 b4/4 a4/4 g4/4 f4/4 a4/2 c5 b4/8 a4/8 g4/8 a4/8 b4/4 c5/4 d5 e5 b4/2 c5', 5); check(/suspension|dissonance/.test(rules(r)), 'florid, a held clash that does not fall: ' + rules(r));

// the nearest mend: for each mark, one note moved that clears it and makes no other
const mended = (cf, cp, sp) => { const o = { cf: voice(cf), cp: voice(cp), species: sp, key: 0, scale: 'MAJOR' }, r = CP.check(o), ms = CP.mends(o); return { o, r, ms }; };
const keyOf = m => m.at + ':' + m.rule;
const holds = ({ o, r, ms }) => ms.every((m, k) => { if (!m) return true; const v = o.cp.map((x, j) => j === m.i ? Object.assign({}, x, { n: m.to }) : x), r2 = CP.check(Object.assign({}, o, { cp: v })), had = new Set(r.marks.map(keyOf));
  return o.cp[m.i].n === m.from && !r2.marks.some(q => keyOf(q) === keyOf(r.marks[k]) || !had.has(keyOf(q))); });
let md = mended(CF2, 'g4 c5 a4 b4 d5 c5 b4 c5', 1);
check(md.ms.length === 1 && md.ms[0] && /^A4 UP .* TO D5$/.test(md.ms[0].text) && holds(md), 'a hidden fifth: one note moved mends it, and nothing new is marked: ' + md.ms.map(m => m && m.text).join(' | '));
md = mended(CF2, 'c5 b4 a4 b4 d5 c5 b4 c5', 1);
check(md.ms[0] && holds(md) && CP.check(Object.assign({}, md.o, { cp: md.o.cp.map((x, j) => j === md.ms[0].i ? Object.assign({}, x, { n: md.ms[0].to }) : x) })).ok, 'parallel fifths: the mend makes the line hold: ' + (md.ms[0] && md.ms[0].text));
md = mended(CF, 'c5 d5 c5 b4 d5 c5 d5 g4', 1);
check(md.ms.length === md.r.marks.length && md.ms.filter(Boolean).length >= 3 && md.ms.some(m => !m) && holds(md), 'many marks: a mend for each that has a near one, none for the rest, each clearing its own: ' + md.ms.map(m => m ? m.text : '-').join(' | '));
md = mended(CF, 'g4/2 f4/2 b4/2 a4/2 d5/2 c5/2 g4/2 c5/2 d5/2 e5/2 f5/2 d5/2 a4/2 b4/2 c5', 2);
check(md.ms.every(Boolean) && holds(md), 'second species, a clash and a tritone: a mend for each: ' + md.ms.map(m => m && m.text).join(' | '));
md = mended(CF, 'c5 b4 a4', 1); check(md.ms.every(m => !m), 'a line that stops short: no note to move mends it');
md = { o: { cf: voice(CF), cp: [], species: 1 } }; check(CP.mends(md.o).every(m => !m), 'nothing written: nothing to mend');
check(CP.noteName(72) === 'C5' && CP.noteName(66) === 'F#4', 'notes named with their octave');
// a cantus as the books give one
check(CP.cantus(voice(CF)).ok && CP.cantus(voice(CF2)).ok, 'the course\'s cantus are cantus: ' + CP.cantus(voice(CF)).faults.concat(CP.cantus(voice(CF2)).faults).join(', '));
check(CP.cantus(voice('d4 e4 f4 g4 a4 g4 e4 d4')).faults.some(f => /KEYNOTE/.test(f)), 'a cantus in C that begins on D: not one');
check(CP.cantus(voice('c4 g4 c5 b4 a4 g4 d4 c4')).faults.some(f => /STEPPED BACK|PAST/.test(f)), 'a cantus leaping on and on: not one: ' + CP.cantus(voice('c4 g4 c5 b4 a4 g4 d4 c4')).faults.join(', '));

// the course: every example held to its own check, every model answer to the task's
const src = readFileSync(new URL('../ui/spl/courses/counterpoint.spl', import.meta.url), 'utf8').split('\n');
const vars = {}; let ph = null; const phases = []; let part = '';
for (const line of src) {
  let m = /^let (\w+) = "(.*)"$/.exec(line); if (m) { vars[m[1]] = m[2]; continue; }
  m = /^phase\("(.*)"\)/.exec(line); if (m) { ph = { title: m[1], ex: {}, task: {}, answer: {}, exSp: null, wrong: false, check: null }; phases.push(ph); part = 'lead'; continue; }
  if (!ph) continue;
  m = /^cantus\((.*)\)$/.exec(line); if (m) { ph.choices = ph.choices || []; ph.choices.push(JSON.parse('[' + m[1] + ']')); continue; }
  m = /^(example|mistake)\((\d)\)/.exec(line); if (m) { ph.exSp = +m[2]; ph.wrong = m[1] === 'mistake'; part = 'ex'; continue; }
  if (/^task\(/.test(line)) { part = 'task'; continue; } if (/^answer\(\)/.test(line)) { part = 'answer'; continue; }
  m = /^check\((.*)\)/.exec(line); if (m) { ph.check = JSON.parse(m[1]); continue; }
  m = /^voice\((\d), (?:"(.*)"|(\w+)), 8\)/.exec(line); if (m && ph[part]) ph[part][+m[1]] = m[2] != null ? m[2] : vars[m[3]];
}
check(phases.length === 9, 'the course has nine phases: ' + phases.map(p => p.title).join(', '));
for (const p of phases) {
  if (p.exSp) { const e = CP.check({ cf: voice(p.ex[3]), cp: voice(p.ex[5]), species: p.exSp }); check(p.wrong ? !e.ok : e.ok, p.title + ': the example ' + (p.wrong ? 'breaks its rules, as it means to: ' : 'keeps its rules: ') + rules(e)); }
  if (p.check != null) { const cf = p.task[1], a = CP.check({ cf: voice(cf), cp: voice(p.answer[2]), species: p.check }); check(!!cf && a.ok, p.title + ': the model answer passes the check: ' + rules(a));
    if (p.task[2]) { const g = CP.check({ cf: voice(cf), cp: voice(p.task[2]), species: p.check }); check(!g.ok, p.title + ': the line given to mend is marked: ' + rules(g)); }
    check(CP.cantus(voice(cf)).ok, p.title + ': its own cantus is one: ' + CP.cantus(voice(cf)).faults.join(', ')); }
  // the other cantus a task offers: each a cantus (in the key, within a tenth), its model answer passing, its line to mend marked
  const cs = p.choices || []; if (p.check != null) check(cs.length >= 3, p.title + ': three cantus more to choose from: ' + cs.length);
  for (const [cf, ans, mend] of cs) {
    const c = CP.cantus(voice(cf)), a = CP.check({ cf: voice(cf), cp: voice(ans), species: p.check, key: 0, scale: 'MAJOR' });
    check(c.ok && a.ok && voice(cf).length === 8, p.title + ', cantus ' + cf + ': a cantus, its model answer holds ' + c.faults.join(', ') + rules(a));
    if (p.task[2]) { const g = CP.check({ cf: voice(cf), cp: voice(mend), species: p.check }), ms = CP.mends({ cf: voice(cf), cp: voice(mend), species: p.check });
      check(!g.ok && g.marks.every(x => x.rule === g.marks[0].rule) && ms.some(Boolean), p.title + ', cantus ' + cf + ': the line to mend is marked, as the phase means, and a mend is found: ' + rules(g) + ' ' + ms.map(x => x && x.text).join()); }
    else check(!mend, p.title + ': no line to mend where the phase gives none');
  }
}
console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
