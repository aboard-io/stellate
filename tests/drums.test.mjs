// DRUM GROOVES (docs/STELLATE88.md 54.23): S88Drums's rules on grooves a drum teacher would pass and on ones they would
// mark, a family at a time: four on the floor, the backbeat, the hats' shape, ghost notes, swing, half time, the clave,
// the broken beat and the fill.
import S88L10n from '../ui/lib/l10n/index.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = vm.createContext({ S88L10n, window: {} });
vm.runInContext(readFileSync(new URL('../ui/os/music/drums.js', import.meta.url), 'utf8'), ctx);
const D = ctx.window.S88Drums;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
/** a groove as the course writes it: a line a pad (KSCHOTRB), a character a step, a 16-step line again each bar to 64;
 * X loud (accented), x a hit, s soft, g a ghost, l soft and late, r a roll, . nothing, | ignored */
const V = { X: 120, x: 96, s: 64, g: 36, l: 64, r: 80 };
const groove = lines => { const out = []; for (const [k, l0] of Object.entries(lines)) { const l = l0.replace(/\|/g, ''), full = l.length >= 64 ? l : l.repeat(Math.ceil(64 / l.length)).slice(0, 64);
  for (let s = 0; s < 64; ++s) { const c = full[s]; if (!V[c]) continue; const h = { s, n: 'KSCHOTRB'.indexOf(k), l: 1, v: V[c] }; if (c === 'X') h.a = 1; if (c === 'r') h.r = 3; if (c === 'l') h.o = 30; out.push(h); } } return out; };
const run = (lines, rules, o = {}) => D.check(Object.assign({ hits: groove(lines), len: 64, rules, swing: 50 }, o));
const rules = r => r.marks.map(m => m.rule + '@' + m.unit).join(' ');

const FLOOR = { K: 'x...x...x...x...', C: '....x.......x...', O: '..x...x...x...x.' };
const ROCK = { K: 'x.......x.......', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' };
let r = run(FLOOR, 'floor'); check(r.ok, 'four on the floor: ' + rules(r));
r = run(ROCK, 'backbeat'); check(r.ok, 'the backbeat: ' + rules(r));
r = run({ K: 'x.....x.x.......', S: '....X.......X...', H: 'XsxsXsxsXsxsXsxs' }, 'contour'); check(r.ok, 'sixteenth hats, louder on the beat: ' + rules(r));
r = run({ K: 'x.x.......x..x..', S: '....X..g.g..X..g', H: 'x.x.x.x.x.x.x.x.' }, 'ghost'); check(r.ok, 'ghost notes: ' + rules(r));
r = run({ K: 'x.........x.....', S: '....x.......x...', H: 'xsxsxsxsxsxsxsxs' }, 'swing', { swing: 62 }); check(r.ok && r.swing === 62, 'swung sixteenths at 62%: ' + rules(r));
r = run({ K: 'x.........x.....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }, 'swing', { swing: 62, swingDiv: 8 }); check(r.ok, 'swung eighths (the song swinging in eighths): ' + rules(r));
r = D.check({ hits: groove({ K: 'x.........x.....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }).concat([1, 3, 5, 7].map(k => ({ s: k * 2 + 0, n: 3, v: 64, o: 0 }))).map(h => h.n === 3 && h.s % 4 === 2 ? Object.assign(h, { o: 50 }) : h), len: 64, rules: 'swing' });
check(r.ok && Math.round(r.swing) === 63, 'swung by hand: the offbeat hats pushed late: ' + Math.round(r.swing) + ' ' + rules(r));
r = run({ K: 'x.........x.....', S: '....x.......x...', H: 'xlxlxlxlxlxlxlxl' }, 'swing'); check(r.ok && r.swing === 65, 'swung by hand, the song straight: ' + r.swing + ' ' + rules(r));
r = run({ K: 'x.....x.x.......', S: '........X.......', H: 'x.x.x.r.x.x.x.r.' }, 'halftime'); check(r.ok, 'half time, a roll: ' + rules(r));
r = run({ R: 'x.....x.....x.......x...x.......', T: '..x...x.x.x...x.', K: 'x..x....x..x....' }, 'clave'); check(r.ok, 'the son clave, three-two, congas round it: ' + rules(r));
r = run({ R: '....x...x.......x.....x.....x...', T: '..x...x.x.x...x.' }, 'clave'); check(r.ok, 'two-three: ' + rules(r));
r = run({ K: 'x......x..x.....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }, 'broken'); check(r.ok, 'a broken beat: ' + rules(r));
const FILL = { K: 'x.......x.x.....|x.......x.x.....|x.......x.x.....|x.......x.......', S: '....x.......x...|....x.......x...|....x.......x...|....x...x.xx....', T: '................|................|................|............xxxx', H: 'x.x.x.x.x.x.x.x.|x.x.x.x.x.x.x.x.|x.x.x.x.x.x.x.x.|x.x.x.x.........' };
r = run(FILL, 'fill'); check(r.ok, 'three bars of groove, a fill in the fourth: ' + rules(r));

// marked
r = run({ K: 'x...x...x.......', C: '....x.......x...', O: '..x...x...x...x.' }, 'floor'); check(/kick4@1/.test(rules(r)) && r.marks[0].n === 0, 'a kick missing on 4: ' + rules(r));
r = run({ K: 'x...x...x...x...', C: '....x...........', O: '..x...x...x...x.' }, 'floor'); check(/backbeat@1/.test(rules(r)), 'no clap on 4: ' + rules(r));
r = run({ K: 'x...x...x...x...', C: '....x.......x...', H: 'x...x...x...x...' }, 'floor'); check(/offhat/.test(rules(r)), 'the hats on the beat, not between: ' + rules(r));
r = run({ K: 'x.......x.x.....', S: 'x...x...x...x...', H: 'x.x.x.x.x.x.x.x.' }, 'backbeat'); check(r.marks.some(m => m.rule === 'backbeat' && /LOUD SNARE ON 1/.test(m.text)), 'the snare on every beat: ' + rules(r));
r = run({ K: '..x.....x.x.....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }, 'backbeat'); check(/kick1@1/.test(rules(r)), 'no kick on the one: ' + rules(r));
r = run({ K: 'x...............', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }, 'backbeat'); check(/kick3@1/.test(rules(r)), 'no kick on 3: ' + rules(r));
r = run({ K: 'x.......x.x.....', S: '....x.......x...', H: 'x...x...x...x...' }, 'backbeat'); check(/hats8@1/.test(rules(r)), 'quarter-note hats where eighths are asked: ' + rules(r));
r = run({ K: 'x.....x.x.......', S: '....X.......X...', H: 'xxxxxxxxxxxxxxxx' }, 'contour'); check(/contour/.test(rules(r)), 'the hats all one loudness: ' + rules(r));
r = run({ K: 'x.x.......x..x..', S: '....X.......X...', H: 'x.x.x.x.x.x.x.x.' }, 'ghost'); check(/ghost/.test(rules(r)), 'no ghost notes: ' + rules(r));
r = run({ K: 'x.x.......x..x..', S: '....X..s.s..X..s', H: 'x.x.x.x.x.x.x.x.' }, 'ghost'); check(r.marks.some(m => m.rule === 'ghost' && /NEITHER/.test(m.text)), 'snares too loud for ghosts: ' + rules(r));
r = run({ K: 'x.........x.....', S: '....x.......x...', H: 'xsxsxsxsxsxsxsxs' }, 'swing'); check(/swing/.test(rules(r)), 'straight: ' + rules(r));
r = run({ K: 'x.........x.....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }, 'swing', { swing: 62 }); check(/swing/.test(rules(r)), 'the song swings sixteenths, but nothing is on them: ' + rules(r));
r = run({ K: 'x.....x.x.......', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }, 'halftime'); check(/half/.test(rules(r)) && /roll/.test(rules(r)), 'a backbeat where half time is asked, no roll: ' + rules(r));
r = run({ R: 'x...x...x...x...', T: '..x...x.x.x...x.' }, 'clave'); check(/clave@1/.test(rules(r)), 'the rim on every beat is not the clave: ' + rules(r));
r = run({ R: 'x.....x.....x.......x...x.......' }, 'clave'); check(/toms/.test(rules(r)), 'no congas: ' + rules(r));
r = run(ROCK, 'broken'); check(/broken/.test(rules(r)), 'a straight rock beat where a broken one is asked: ' + rules(r));
r = run({ K: 'x...x...x...x...', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }, 'broken'); check(r.marks.some(m => /FOUR ON THE FLOOR/.test(m.text)), 'four on the floor is not broken: ' + rules(r));
r = run(ROCK, 'fill'); check(/fill@4/.test(rules(r)), 'no fill in the last bar: ' + rules(r));
r = run(Object.assign({}, FILL, { K: 'x.......x.x.....|x.......x.......|x.......x.x.....|x.......x.......' }), 'fill'); check(/held@2/.test(rules(r)), 'the groove changing before the fill: ' + rules(r));
r = D.check({ hits: [], rules: 'floor' }); check(rules(r) === 'empty@1', 'nothing written: ' + rules(r));

// the course's reader: the drum track, the song's swing
const song = { swing: 62, tracks: [{ mode: 3, cur: 0, patterns: [{ len: 64, notes: groove({ K: 'x.........x.....', S: '....x.......x...', H: 'xsxsxsxsxsxsxsxs' }) }] }] };
r = D.course({ rules: 'swing', cantus: 0, line: 0, song }); check(r.ok, 'course(): the song\'s swing: ' + rules(r));
song.swing = 50; r = D.course({ rules: 'swing', cantus: 0, line: 0, song }); check(!r.ok && /^BAR 1: STRAIGHT/.test(r.marks[0].text), 'course(): straight, said: ' + r.marks.map(m => m.text).join(' | '));

console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
