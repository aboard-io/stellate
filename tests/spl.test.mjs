// SPL, the Stellate Programming Language (docs/STELLATE88.md 53): the language alone (ui/os/core/spl.js), run with
// a host of its own (the app's, with the real commands, is tests/commands/design.js's). Statements, expressions, reads of
// the song, the bounds, the sandbox, and each mistake said at its line.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { splRead, splNames } from '../tools/spl_files.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({ window: {}, console });
vm.runInContext(readFileSync(join(root, 'ui/os/core/spl.js'), 'utf8'), ctx);
const P = ctx.window.S88Spl;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };

const song = { bpm: 120, tracks: [{ name: 'A' }, { name: 'B' }] }, log = [];
const host = { song: () => song, has: id => /^(song|track)\./.test(id), check: (id, a) => (id === 'track.select' && typeof a.t !== 'number' ? ['track.select: t is "x", not int'] : []),
  exec: (id, a) => { log.push(id); if (id === 'song.bpm') song.bpm = a.value; return id === 'track.refuse' ? false : id === 'song.ask' ? 'asked' : true; }, whyNot: () => 'NOT NOW' };
const run = src => P.run(src, host);

{
  const r = await run('# a comment\nlet n = 2\nfor i in 0..3\n  n = n + i * 2\n  if i == 1\n    say "ONE " + song.tracks[i].name\n  else\n    say "I " + i\n  end\nend\nsong.bpm value=n * 10 + len(song.tracks)\nsay song.bpm');
  check(r.ok && song.bpm === 82 && JSON.stringify(r.out) === '["I 0","ONE B","I 2","82"]' && r.cmds === 1, 'LET, REPEAT AS, IF ELSE, SAY, a read of the song, a command: ' + JSON.stringify(r));
}
{
  const r = await run('say 7 % 3 + 2 * (1 + 1) - -1\nsay min(4, 2) + max(1, 9) + floor(2.7) + round(2.5) + abs(-3)\nsay not 1 == 2 and 3 >= 3 or false\nsay "A" + 1');
  check(r.ok && JSON.stringify(r.out) === '["6","19","true","A1"]', 'arithmetic, the functions, logic, joining: ' + JSON.stringify(r.out));
}
{
  const desc='let freq = {low:40, high:4000, unit:"Hz", scale:"exp"}\n';
  const r=await run(desc+'say knobvalue(freq,"0.4 kHz")\nsay knobvalue(freq,"40Hz")\nsay knobvalue(freq,"4000hz")');
  check(r.ok && r.out.join(',')==='50,0,100','knobvalue reads exponential measurements, including both endpoints');
  const bad=await run(desc+'say knobvalue(freq,"400ms")');
  check(!bad.ok && bad.line===2 && /40Hz to 4000Hz/.test(bad.error),'knobvalue explains the unit and range');
}
const fails = [
  ['repeat 3', 1, 'This repeat has no end'], ['let 3 = 4', 1, 'let gives a name to something: let x = 1'], ['x = 1', 1, 'There is no name x. Make it with let'], ['let a = 1\nlet a = 2', 2, 'a is already a name: set it without let'],
  ['say (1 + ', 1, 'Add ) to close ('], ['say 1 + ', 1, 'Something is missing at the end of this line'], ['say song.__proto__', 1, 'There is no part called __proto__'], ['say song.tracks[0].constructor', 1, 'There is no part called constructor'],
  ['repeat 9999999\nend', 1, 'A loop goes round 1048576 at most'], ['say 1/0', 1, 'This divides by 0'], ['nope.cmd', 1, 'There is no command nope.cmd'], ['else', 1, 'This else has no if'],
  ['spl 3', 1, 'What is spl?'], ['\n\ntrack.refuse', 3, 'track.refuse cannot run here: NOT NOW'], ['song.ask', 1, 'song.ask asks for a value. Give it value='], ['track.select track="x"', 1, 't is "x", not int'],
  ['fail "STOP " + 3', 1, 'STOP 3'], ['say "open', 1, 'Add "'], ['say 1 $ 2', 1, 'What is $?'], ['song.bpm 4', 1, 'What a command is given has a name:'],
  ['let i = 0\nrepeat 1000000\n  repeat 1000000\n    i = i + 1\n  end\nend', 4, 'This takes more than 50000000 steps. Is there'],
  // a reserved word as a name says so (break, continue: SPL's words; list, type: its functions)
  ['let break = 1', 1, 'break is a word of SPL\'s own: pick another'], ['break = 1', 1, 'break is a word of SPL\'s own: pick another'], ['say 1 + break', 1, 'break is a word of SPL\'s own, not a name'],
  ['def f(list)\nend', 1, 'list is one of SPL\'s own functions: pick'], ['def type(a)\nend', 1, 'type is one of SPL\'s own functions: pick'], ['for type in [1]\nend', 1, 'type is one of SPL\'s own functions: pick'],
  ['for x in [1] as list\nend', 1, 'list is one of SPL\'s own functions: pick'], ['for continue in 0..2\nend', 1, 'continue is a word of SPL\'s own: pick another'], ['for i in 0..4096\n  song.bpm value=1\n  song.bpm value=2\nend', 2, 'This takes more than 5000 commands'],
];
for (const [src, line, want] of fails) {
  const r = await run(src);
  check(!r.ok && r.line === line && r.error.includes(want), JSON.stringify(src).slice(0, 40) + ': line ' + line + ', ' + want + ' (' + r.line + ': ' + r.error + ')');
}
{ const c = song.tracks; await run('say song.tracks'); check(song.tracks === c && song.tracks.length === 2, 'a read is a copy: the song is never handed out'); }
check(!('VERSION' in P) && !('version' in P.parse('say 1')), 'one SPL grammar without a version field');

// ---- SPL (docs/STELLATE88.md 54): lists, maps, functions, FOR, WHILE, BREAK, CONTINUE, setting parts, libraries
const libs = { euclid: 'def hits(steps, n, rot)\n  let out = []\n  for i in 0..steps\n    push(out, floor(((i + rot) % steps) * n / steps) != floor((((i + rot) % steps) - 1) * n / steps))\n  end\n  return out\nend',
  twice: 'use "euclid"\ndef twice(x)\n  return x * 2\nend', bad: 'say 1', loop: 'use "loop"\ndef f()\n  return 1\nend' };
const host2 = Object.assign({}, host, { lib: n => libs[n] ?? null });
const run2 = src => P.run(src, host2);
// a function given by its name, a script's or a library's: a def's name alone is the function; one that runs a command is
// refused inside an expression, as is a name that is no function
{
  const libs3 = Object.assign({}, libs, { each: 'def each(f, xs)\n  let o = []\n  for x in xs\n    push(o, f(x))\n  end\n  return o\nend\ndef dbl(x)\n  return x * 2\nend' });
  const host3 = Object.assign({}, host, { lib: n => libs3[n] ?? null });
  const r = await P.run('use "each"\ndef sq(x)\n  return x * x\nend\nsay each(sq, [1, 2, 3])\nsay each(dbl, [4])\nlet g = sq\nsay g(5)\nsay g\nfor i in 0..2\n  say g(i)\nend', host3);
  check(r.ok && r.out.join('|') === '[1, 4, 9]|[8]|25|sq|0|1', 'a script\'s function passed to a library\'s, a library\'s passed back, by a name held in a variable, in a loop: ' + (r.error || r.out.join('|')));
  for (const [src, line, want] of [['let f = "nope"\nsay f(1)', 2, 'Only a function can be called, not nope'], ['def f(a)\n  return a\nend\nlet g = f\nsay g()', 5, 'f takes 1, not 0. Try f(a)'],
    ['def f()\n  song.bpm value=3\nend\nlet g = f\nsay g()', 5, 'A function that runs a command is called on a'], ['def len(x)\nend', 1, 'len is one of SPL\'s own functions: pick'], ['say nothing_here', 1, 'There is no name nothing_here']]) {
    const b = await P.run(src, host3);
    check(!b.ok && b.line === line && b.error.includes(want), JSON.stringify(src).slice(0, 40) + ': line ' + line + ', ' + want + ' (' + b.line + ': ' + b.error + ')');
  }
}
{
  const r = await run2(`use "twice"
def fib(n)
  if n < 2
    return n
  end
  return fib(n - 1) + fib(n - 2)
end
let xs = [3, 1, 2]
xs[0] = 9
push(xs, 4)
let m = {name: "A", "two words": 2}
m.name = m.name + "B"
m["three"] = len(xs)
say xs
say m
say fib(15)
let total = 0
for x in xs as i
  if x == 1
    continue
  end
  total = total + x * i
end
say total
let n = 0
while true
  n = n + 1
  if n >= 5
    break
  end
end
say n
say join(hits(8, 3, 0), ",")
say twice(21)
say sort([3, 1, 2]) + reverse([1, 2])
say slice("STELLATE", 0, 4) + " " + upper("eighty") + " " + str(none)
say song.tracks[1].name + " " + type(song.tracks) + " " + type(m)
seed(5)
let a = rand()
seed(5)
say a == rand() and a >= 0 and a < 1
say 2..10 by 3
say has(m, "name") and not has(m, "x") and has([1, 2], 2)`);
  const want = ['[9, 1, 2, 4]', '{name: "AB", two words: 2, three: 4}', '610', '' + (9 * 0 + 2 * 2 + 4 * 3), '5', 'true,false,false,true,false,false,true,false', '42', '[1, 2, 3, 2, 1]', 'STEL EIGHTY none', 'B list map', 'true', '[2, 5, 8]', 'true'];
  check(r.ok && JSON.stringify(r.out) === JSON.stringify(want), 'SPL: lists, maps, recursion, FOR AS, CONTINUE, WHILE, BREAK, a library using another, the functions: ' + JSON.stringify(r.ok ? r.out : r));
}
{
  const r = await run2('let t = song.tracks[0]\nt.name = "CHANGED"\nsay song.tracks[0].name');
  check(r.ok && r.out[0] === 'A' && song.tracks[0].name === 'A', 'a read is a copy all the way down: setting a part of it leaves the song as it was');
}
const fails2 = [
  ['def f(a)\n  return a\nend\nsay f()', 4, 'f takes 1, not 0. Try f(a)'],
  ['def f(n)\n  return f(n + 1)\nend\nsay f(0)', 2, 'Functions call each other 256 deep at most'], ['say g(1)', 1, 'There is no function g'], ['break', 1, 'break is only for inside a loop'], ['return 1', 1, 'return is only for inside a def'],
  ['use "nope"', 1, 'There is no library nope'], ['use "bad"', 1, 'The library bad does more than def and use'], ['song.bpm = 3', 1, 'The song changes by its commands, not by =:'], ['let x = [1]\nx[3] = 1', 2, 'There is no place 3 in a list of 1'],
  ['let m = {}\nm.__proto__ = 1', 2, 'There is no part called __proto__'], ['let x = {__proto__: 1}', 1, 'There is no name __proto__'], ['while true\nend', 1, 'This takes more than 50000000 steps. Is there'], ['say list(70000, 0)', 1, 'A list holds from 0 to 65536'],
  ['for x in 5\nend', 1, 'for goes through a list, a text or a map'], ['if true\n  export def f()\n  end\nend', 2, 'export goes at the top'], ['let x = 1\nx.a = 2', 2, 'Only a list or a map has parts to set'],
];
for (const [src, line, want] of fails2) {
  const r = await run2(src);
  check(!r.ok && r.line === line && r.error.includes(want), JSON.stringify(src).slice(0, 44) + ': line ' + line + ', ' + want + ' (' + r.line + ': ' + r.error + ')');
}
{ const r = await run2('use "loop"\nsay f()'); check(r.ok && r.out[0] === '1', 'a library that uses itself is loaded once'); }
// ---- the machine's libraries (ui/spl/libraries/*.spl): each one functions only, read without a fault; EUCLID's rhythms as the
// song EUCLID has them
{
  const dir = join(root, 'ui/spl/libraries'), files = readdirSync(dir).filter(f => /(?<!\.test)\.spl$/.test(f));
  const hostL = Object.assign({}, host, { lib: n => { try { return splRead('libraries', n); } catch (e) { return null; } } });
  const music = src => P.run('use "music"\n' + src, hostL);
  for (const v of [0, 128, 2.5]) {
    const bad = await music('say score(melody([60], [beats(1, 1)]), beats(0, 1), ' + v + ')');
    if (bad.ok || !/velocity/i.test(bad.error)) throw Error('score accepted velocity ' + v);
  }
  const spelling = await music(`use "course"
use "lesson"
for k in 0..128
  if pitch(notename(k)) != k
    fail "Round trip failed at " + str(k)
  end
end
say [pitch("C-1"), pitch("G9"), pitch("Bb4"), pitch("A♯4"), pitch(" B♭4 "), pitch("F#3"), pitch("B#3"), pitch("Cb4")]
say pitches("C4", [0, 4, 7])`);
  check(spelling.ok && !spelling.cmds && JSON.parse(spelling.out[0]).join() === '0,127,70,70,70,54,60,59' &&
    JSON.parse(spelling.out[1]).join() === '60,64,67', 'music: all keys round trip, enharmonics and named roots across courses and lessons');
  for (const word of ['', 'Q4', 'Bb', 'C4x', 'c-2', 'Cb-1', 'G#9', 'F3.5']) {
    const r = await music('say pitch(' + JSON.stringify(word) + ')');
    check(!r.ok && r.error.includes('Check'), 'music: explains invalid pitch ' + JSON.stringify(word));
  }
  const pairs = await music('for pair in [interval("C4","F#4"), interval("C4","Gb4"), interval("F4","A#3"), interval("C#4","Db4"), interval("Bb3","D5"), interval("B#3","Fb4")]\n say [pair.name,pair.semitones,pair.keys]\nend');
  if (!pairs.ok) throw Error(pairs.error);
  const intervals = pairs.out.map(s=>JSON.parse(s));
  check(intervals.map(v=>v[0]).join() === 'augmented fourth,diminished fifth,diminished sixth,diminished second,major tenth,triply diminished fifth' &&
    intervals.map(v=>v[1]).join() === '6,6,-7,0,16,4' && intervals[0][2].join() === intervals[1][2].join(),
    'written intervals preserve letter distance, signed keyboard distance, compounds and altered spellings');
  const timed = await music(`
let triplet = beats(1, 3)
let tune = melody([60, none, 67], list(3, triplet))
let slower = stretch(tune, 2, 1)
let original = score(tune, beats(0, 1), 80)
let twice = score(slower, beats(0, 1), 80)
say [len(original), original[1].s, original[1].o]
say [len(twice), twice[1].s, twice[1].o]
let total = beats(0, 1)
repeat 300
  total = plusbeats(total, triplet)
end
say [total.count, total.parts]
say firstpitch([{s: 4, n: 72}, {s: 2, n: 60}], 0)
say firstpitch([], 55)
say transpose(pitches(60, [0, 4, 7]), -12)`);
  if (!timed.ok) throw Error(timed.error);
  const [a, b, total, first, empty, chord] = timed.out.map(x => JSON.parse(x));
  const time = n => n[1] + n[2] / 100;
  check(a[0] === 2 && b[0] === 2 && Math.abs(time(a) - 8/3) < 1e-10 && Math.abs(time(b) - 16/3) < 1e-10 &&
    total[0] === 100 && total[1] === 1 && first === 60 && empty === 55 && String(chord) === '48,52,55' && !timed.cmds,
    'music: rests take time, stretching preserves the original, 300 thirds make exactly 100 beats, no edits');
  for (const bad of ['beats(1, 0)', 'beats(-1, 2)', 'melody([60], [])', 'stretch([], 0, 1)', 'beats(1, 67108864)']) {
    check(!(await music('say ' + bad)).ok, 'music: rejects ' + bad);
  }
  for (const f of files) { const r = await P.run('use "' + f.replace(/\.spl$/, '') + '"', hostL); check(r.ok, 'the library ' + f + ' loads (' + (r.error || 'functions only') + ')'); }
  const bj = (steps, hits, rot) => { const out = []; for (let i = 0; i < steps; ++i) out.push(Math.floor((i * hits) / steps) !== Math.floor(((i - 1) * hits) / steps) ? 1 : 0); return out.map((_, i) => out[(i + rot + steps) % steps]); };
  const cases = [[8, 3, 0], [16, 5, 0], [12, 7, 2], [16, 9, 1], [7, 3, 0], [9, 4, 1], [8, 5, 3], [16, 16, 0], [5, 0, 0]];
  const r = await P.run('use "euclid"\n' + cases.map(([a, b, c]) => 'say picture(' + a + ', ' + b + ', ' + c + ')').join('\n'), hostL);
  check(r.ok && cases.every(([a, b, c], i) => r.out[i] === bj(a, b, c).map(x => x ? 'X' : '.').join('')), 'EUCLID in SPL: the demo song\'s rhythms, step for step: ' + JSON.stringify(r.out));
}
// ---- THE CONSOLE's session (spec 54): a line at a time, each keeping what the ones before it made
{
  const S = P.session(host), outs = [];
  for (const line of ['let x = 2', 'def twice(n)\n  return n * 2\nend', 'say twice(x)', 'let x = 5', 'say twice(x)', 'say rand() == rand()'])
    { const r = await S.run(line); outs.push(r.ok ? r.out.join('|') : 'ERR ' + r.error); }
  check(JSON.stringify(outs) === JSON.stringify(['', '', '4', '', '10', 'false']), 'a session keeps names and functions from line to line, and a LET may name a name again: ' + JSON.stringify(outs));
  check(S.names().includes('x') && S.funcs().includes('twice'), 'a session says its names and functions (for completion)');
  const a = await S.run('say rand()'), b = await S.run('say rand()');
  check(a.out[0] !== b.out[0], 'its random source goes on from line to line, not seeded again each time');
  const bad = await S.run('say nope'), after = await S.run('say x');
  check(!bad.ok && after.ok && after.out[0] === '5', 'a line that fails leaves the session as it was');
  const plain = await P.run('let y = 1\nlet y = 2', host);
  check(!plain.ok && plain.error.includes('already a name'), 'outside a session a LET names a name once');
}
// ---- compiled (docs/STELLATE88.md 53.1): a def that waits on a command, called from a loop and an expression; the
// bounds a host gives; recursion as deep as the bound; the IR's types and its numeric subset
{
  const later = Object.assign({}, host, { has: () => true, exec: id => id === 'x.later' ? Promise.resolve(true) : true });
  const r = await P.run('def g(n)\n  x.later\n  return n * 5\nend\nlet s = 0\nfor i in 0..3\n  s = s + g(i)\nend\nlet xs = [0, 0]\nxs[g(0)] = g(1) + 1\nsay s\nsay xs', later);
  check(r.ok && r.out.join('|') === '15|[6, 0]' && r.cmds === 5, 'a def that waits on its command, called in a loop and in a part set: ' + JSON.stringify(r));
  const b = await P.run('let i = 0\nwhile true\n  i = i + 1\nend', Object.assign({}, host, { steps: 1000 }));
  check(!b.ok && b.line === 2 && b.error === 'This takes more than 1000 steps. Is there a loop that does not end?', 'a host\'s own bound stops a loop at its line: ' + b.line + ': ' + b.error);
  // work is steps: no few lines can hold the page or fill its memory, however little of it is a loop
  for (const [what, line, src, says = /^This takes more than \d+ steps\. Is there a loop/] of [
    ['a list of lists of lists, said', 5, 'let a = [1]\nrepeat 40\n  a = [a, a]\nend\nsay a'], ['copied', 5, 'let a = [1]\nrepeat 40\n  a = [a, a]\nend\nlet b = copy(a)'],
    ['as text', 5, 'let a = {x: 1}\nrepeat 40\n  a = {x: a, y: a}\nend\nlet b = "" + a'], ['a list in itself', 3, 'let a = []\npush(a, a)\nsay a', /^This goes more than 100 deep/],
    ['long lists sorted', 3, 'let xs = [str(x) for x in 0..60000]\nwhile true\n  sort(xs)\nend'], ['mapped', 3, 'let xs = 0..60000\nwhile true\n  map(xs, abs)\nend'], ['counted out', 2, 'while true\n  let x = 0..60000\nend'],
    ['joined', 3, 'let xs = 0..9000\nwhile true\n  join(xs, ",")\nend'], ['put end to end', 3, 'let xs = 0..30000\nwhile true\n  let y = xs + xs\nend'], ['kept', 3, 'let k = []\nfor i in 0..60000\n  push(k, list(60000, i))\nend'],
    ['said', 2, 'while true\n  say "x"\nend'], ['a text too long', 5, 'let s = "x"\nrepeat 15\n  s = s + s\nend\nlet t = join([s, s, s], "")', /^A text holds 65536 at most/]]) for (const inDef of [false, true]) {
    const at = Date.now(), r = await P.run(inDef ? 'def f()\n' + src + '\nend\nf()' : src, Object.assign({}, host, { steps: 3000000 }));
    check(!r.ok && r.line === line + inDef && says.test(r.error) && Date.now() - at < 5000, 'too much work, ' + what + (inDef ? ' in a def' : '') + ': ' + r.line + ': ' + String(r.error).slice(0, 120));
  }
  const d = await P.run('def f(n)\n  if n == 0\n    return 0\n  end\n  return 1 + f(n - 1)\nend\nsay f(' + (P.MAX_DEPTH - 1) + ')', host);
  check(d.ok && d.out[0] === String(P.MAX_DEPTH - 1), 'calls ' + P.MAX_DEPTH + ' deep: ' + JSON.stringify(d));
  // (the written JavaScript's own names never meet SPL's helpers: a loop's count by min() inside a second loop)
  const tdz = await P.run('def f(a)\n  let s = 0\n  repeat 1\n    repeat min(a, 3)\n      s = s + 1\n    end\n  end\n  return s\nend\nsay f(2)\nrepeat 1\n  repeat max(1, 2)\n  end\nend', host);
  check(tdz.ok && tdz.out[0] === '2', 'a loop counted by a function of numbers, inside another loop: ' + JSON.stringify(tdz));
  const boom = await P.run('def f()\n  say 1\n  x.boom\nend\nsay 0\nf()', Object.assign({}, host, { has: () => true, exec: () => { throw new Error('BOOM'); } }));
  check(!boom.ok && boom.line === 3 && boom.error === 'BOOM', 'an error that is not SPL\'s says the line the run was at: ' + JSON.stringify(boom));
  const ir = P.ir('let a = sin(x * 2) + 1 < k\nlet b = len(xs) + 1\nlet c = "A" + 1');
  check(ir.ok && ir.prog.map(s => s.e.ty).join() === 'bool,num,str' && ir.prog.map(s => P.numeric(s.e)).join() === 'true,false,false', 'the IR: what each expression is, and the numeric subset');
}
// ---- a bracket left open goes on to the next lines; fill (a default filled in by what is given: the presets, spec 54)
{
  const r = await run('let m = {a: 1,\n  b: [2,   # a comment inside\n    3],\n}\nsay m.b[1] + m.a\nsay fill({x: 1, y: {p: 2, q: 3}, z: [{k: 1}, {k: 2}]}, {w: 9, y: {q: 4}, z: [{}, {k: 5}, {k: 6}]})');
  check(r.ok && r.out[0] === '4' && r.out[1] === '{x: 1, y: {p: 2, q: 4}, z: [{k: 1}, {k: 5}, {k: 6}], w: 9}', 'a map over several lines; fill: field by field, the default\'s order, a list place by place: ' + JSON.stringify(r));
  const pad = await run('say fill({l: [1, 2, 3]}, {l: [7]})\nsay fill([1], "s")');
  check(pad.ok && pad.out[0] === '{l: [7, 2, 3]}' && pad.out[1] === 's', 'a list given short keeps the default\'s places after it; anything else is what is given: ' + JSON.stringify(pad));
  const open = await run('say 1\nlet m = {a: 1,\nsay 2');
  check(!open.ok && open.line === 2 && open.error.includes('Add } to close {'), 'a bracket never closed fails at the line it opened: ' + JSON.stringify(open));
  const mismatch = await run('say [\n  max(1, 2]\n]');
  check(!mismatch.ok && mismatch.line===2 && mismatch.error.includes('Use )') && mismatch.error.includes('instead of ]'), 'name the actual closing bracket and the one it replaces');
  const nested = await run('say [\n  {a: 2 # }');
  check(!nested.ok && nested.line===2 && nested.error.includes('Add }'), 'an unfinished map points to its own opening line');
  const extra = await run('say "([)]" # (\nsay 2)');
  check(!extra.ok && extra.line===2 && extra.error.includes('extra )'), 'ignore punctuation inside comments and strings');
  for (const prefix of ['', 'say 1\n', '']) {
    const result=await run(prefix+'say [\n  {x: missing}\n]');
    check(!result.ok && result.line===(prefix?3:2),'cached continuation tokens keep the current line '+JSON.stringify(result));
  }
  const local=await run('def lookup()\n  return {\n    x: missing\n  }\nend\nsay lookup()');
  check(!local.ok && local.line===3,'report the expression inside a multiline function return '+JSON.stringify(local));
  const colon=await run('say {\n  name "value"\n}');
  check(!colon.ok && colon.line===2,'missing colon points to the map entry');
  const multiline = await run('let n = (1 +\n2)\nsay n');
  check(multiline.ok && multiline.out[0] === '3', 'multiline expressions work from the first line');
  const r2 = await run('let a = [1, 2]\nlet b = fill(a, [])\nb[0] = 9\nsay a[0]');
  check(r2.ok && r2.out[0] === '1', 'fill copies: the default is left as it was');
}
// ---- the lexer (53.1): a line's words kept by its text; a line that fails says its own line each time
{
  const a = await run('say "open'), b = await run('say 1\nsay 2\nsay "open');
  check(!a.ok && a.line === 1 && !b.ok && b.line === 3 && b.error.includes('Add "'), 'a line met again that fails fails at its own line: ' + a.line + ', ' + b.line);
  const c = await run('say .5 + 1.5e1 + 2\nsay song.tracks[1].name\nsay "a#b" # c');
  check(c.ok && c.out.join('|') === '17.5|B|a#b', 'numbers (.5, 1.5e1), a part after ], a # in a string: ' + JSON.stringify(c.out));
}

// ---- an EFFECT written in SPL (spec 74; plan 5d2): the numeric part of the language, a sample at a time, compiled to a
// microcode program (version 4: one SAMPLE region, 16 knobs) a USER insert plays; held to the same block run as SPL
{
  const ctx2 = vm.createContext({ console }); ctx2.window = ctx2;
  for (const f of ['micro.js', 'micro-frame.js', 'spl.js', 'spl-bands.js', 'spl-effect.js', 'spl-path.js']) vm.runInContext(readFileSync(join(root, 'ui/os/core/' + f), 'utf8'), ctx2);
  const S = ctx2.S88Spl, E = ctx2.S88Effect, MC = ctx2.S88Micro;
  const { createRequire } = await import('node:module');
  const eng = await createRequire(import.meta.url)(join(root, 'ui/s88engine.js'))({ wasmBinary: readFileSync(join(root, 'ui/s88engine.wasm')), print() {}, printErr() {} });
  const cstr = x => { const n = eng.lengthBytesUTF8(x) + 1, q = eng._malloc(n); eng.stringToUTF8(x, q, n); return q; };
  eng._s88_init(48000, 128);
  const call = (cmd, ...args) => { const a = cstr(cmd), b = cstr(JSON.stringify(args)), r = eng._s88_call(a, b); eng._free(a); eng._free(b); const t = r ? eng.UTF8ToString(r) : ''; return t ? JSON.parse(t) : null; };
  const quiet = { song: () => ({}), has: () => false, check: () => [], exec: () => true, whyNot: () => '' };
  let seed = 74; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
  const sr = 8000, N = 2400;
  const inL = Array.from({ length: N }, (_, i) => Math.fround(0.6 * Math.sin(i * 0.05) + (i < 300 ? 0.3 * (rnd() * 2 - 1) : 0)));
  const inR = Array.from({ length: N }, (_, i) => Math.fround(i % 397 === 0 ? 0.9 : 0.2 * (rnd() * 2 - 1)));
  const dual = E.from(`effect "Input test"
  if hasInputB
    left = inputB
    right = inputB
  end
end`);
  check(dual.prog.code.filter(c=>c[0]==='BSIDE').length===2 &&
    dual.sourceLines[dual.prog.code.findIndex(c=>c[0]==='BSIDE' && !c[4])]===3,
    'input B compiles one read per signal with its original line');
  const l=inL.slice(0,137), rr=inR.slice(0,137);
  const probe=E.from('effect PROBE\nleft = trackNote\nright = trackNote + 1\nend');
  const ops=probe.prog.code, noteOp=ops.findIndex(c=>c[0]==='KNOTE');
  check(ops.filter(c=>c[0]==='KNOTE').length===1 && noteOp<ops.findIndex(c=>c[0]==='SAMPLE') &&
    ops[noteOp][4]===2 && probe.sourceLines[noteOp]===2 && !dual.prog.code.some(c=>c[0]==='KNOTE'),
    'trackNote reads the newest track note once per chunk on its first SPL line');
  const swell=E.from(splRead('effects','key-swell'));
  const keys=swell.prog.code.filter(c=>c[0]==='KNOTE');
  check(keys.length===2 && keys[0][4]===0 && keys[1][4]===1,'Key swell shares its gate and velocity reads');
  for (const [gate,vel] of [[0,0],[1,0.25],[1,1],[0,0.75]]) {
    const knobs=[20,30,100], input=Array(137).fill(1);
    const ref=await S.run(E.reference(swell,input,input,{sr,knobs,gate,vel}),quiet);
    const js=MC.machine(swell.prog,sr,{gate,vel}).run(input,input,knobs);
    const engine=call('microRun',swell.prog,input,input,knobs,sr,null,null,null,gate,vel);
    const expected=JSON.parse(ref.out[0]);
    check(ref.ok && Math.abs(js.L.at(-1)-gate*vel)<0.02 &&
      js.L.every((v,i)=>Math.abs(v-expected[i])<1e-6 && v===Math.fround(engine[0][i]) && v===js.R[i]),
      'Key swell gate '+gate+', velocity '+vel+' agrees in SPL, preview and engine');
  }
  const machine=MC.machine(probe.prog,sr);
  for (const note of [-1,0,69,127,-1]) {
    machine.setTrack(note,true);
    const js=machine.run(l,rr,[]), wasm=call('microRun',probe.prog,l,rr,[],sr,null,null,null,null,null,null,note);
    const ref=await S.run(E.reference(probe,l,rr,{sr,note}),quiet);
    check(ref.ok && [js.L,js.R].every((ch,k)=>{
      const values=JSON.parse(ref.out[k]);
      return ch.every((v,i)=>v===note+k && v===values[i] && v===wasm[k][i]);
    }),'trackNote '+note+' agrees in SPL, the preview chip and the engine');
  }
  let readOnly;
  try { E.from('effect BAD\ntrackNote = 1\nend'); } catch(e) { readOnly=e; }
  check(readOnly?.line===2 && /READ ONLY/i.test(readOnly.message),'trackNote cannot overwrite the song');
  for (const side of [null, l.map(()=>0), rr.slice().reverse()]) {
    const ref=await S.run(E.reference(dual,l,rr,{side}),quiet);
    const js=MC.machine(dual.prog,sr,{side}).run(l,rr,[],120);
    const wasm=call('microRun',dual.prog,l,rr,[],sr,null,null,null,null,null,side);
    check(ref.ok && [js.L,js.R].every((ch,k)=>{
      const plain=JSON.parse(ref.out[k]), expected=side || (k?rr:l);
      return ch.every((v,i)=>v===expected[i] && v===Math.fround(wasm[k][i]) && v===Math.fround(plain[i]));
    }), 'SPL, JS and wasm agree across chunks with input B '+(!side?'unplugged':side[0]?'connected':'silent'));
  }
  // An output can still refer to the previous sample after the state
  // variable has been assigned a new register.
  for (const [name,body] of [
    ['dry subtraction','state a = 0.25\nleft = (left - a) * 0.5\nright = (a - right) * 0.25'],
    ['feedback mix','state a = 0.5\na = a * 0.5\nleft = left + a\nright = right - a'],
    ['shared wet','let w = left * right\nleft = w + 0.25\nright = w * 0.5'],
    ['delay','state a = 0\nright = a\na = left'],
    ['history','state a = 0\nstate b = 0\nstate c = 0\nright = c\nc = b\nb = a\na = left'],
    ['cycle with fanout','state a = 1\nstate b = 2\nstate c = 3\nstate d = 4\nlet temp = a\na = b\nb = c\nc = temp\nleft = d\nd = temp\nright = a'],
    ['swap','state a = 1\nstate b = 2\nlet old = a\na = b\nb = old\nleft = old\nright = a'],
    ['alias','state a = 1\nlet old = a\na = a + left\nright = old\nleft = a'],
    ['shared','state a = 1\nstate b = 2\nlet v = a + b\na = v\nb = v\nleft = a\nright = b']
  ]) {
    const r=E.from('effect TEST\n'+body+'\nend'), x=l.slice(0,70), y=rr.slice(0,70);
    const ref=await S.run(E.reference(r,x,y,{sr}),quiet);
    const actual=MC.machine(r.prog,sr).run(x,y,[],120), wasm=call('microRun',r.prog,x,y,[],sr);
    check(ref.ok && [actual.L,actual.R].every((channel,k)=>{
      const expected=JSON.parse(ref.out[k]);
      return channel.every((v,i)=>v===Math.fround(expected[i]) && v===Math.fround(wasm[k][i]));
    }),name+' preserves the old state through both outputs and across the chunk boundary');
  }
  for (const f of ['lowpass', 'folder', 'echo', 'tremolo', 'string', 'smoother', 'line-enhancer', 'plucked-string', 'diffuser', 'stiff-string', 'look-comp', 'fuzz-2x', 'folder-2x', 'zdf-filter', 'zdf-ladder', 'ota-filter', 'diode-wdf', 'drive', 'exciter', 'compressor', 'noise-gate', 'de-esser', 'autopan', 'filter', 'wah', 'crusher', 'ring-mod', 'lo-fi', 'trance-gate', 'chopper', 'amp-tremolo', 'machine-echo', 'wider', 'ping-pong', 'flanger', 'doubler', 'transient', 'sponsor-duck', 'ensemble', 'float-delay', 'three-combs', 'pitch-ring', 'mid-side', 'half-squash', 'magnetic-tape', 'thick-bass', 'one-cell']) {
    const src = splRead('effects',f), r = E.from(src), p = r.prog, v = MC.verify(p);
    let worst = 0, refOk = true, eng1 = true;
    for (const knobs of [p.defaults, p.defaults.map((_, i) => (i * 37 + 13) % 101), p.defaults.map(() => 0), p.defaults.map(() => 100)]) {
      const ref = await S.run(E.reference(r, inL, inR, { knobs, sr }), quiet);
      if (!ref.ok) { refOk = false; console.log(ref.line, ref.error); break; }
      const L = JSON.parse(ref.out[0]), R = JSON.parse(ref.out[1]), o = MC.machine(p, sr).run(Float32Array.from(inL), Float32Array.from(inR), knobs, 120, 0, 8/sr);
      for (let i = 0; i < N; ++i) worst = Math.max(worst, Math.abs(o.L[i] - L[i]), Math.abs(o.R[i] - R[i]));
      const e = call('microRun', p, inL, inR, knobs, sr, null,null,null,null,null,null,null,null,[120,0,8/sr]);
      if (!(e && o.L.every((x, i) => x === Math.fround(e[0][i])) && o.R.every((x, i) => x === Math.fround(e[1][i])))) eng1 = false;
    }
    // These run a line of samples at a time. The others have a part that needs its own last sample (SAMPLE): the
    // compressor since 5ec6475d, whose gain is smoothed so that a hit does not click.
    check(v.ok && p.mc === 4 && p.code.some(c => c[0] === 'SAMPLE')===(!['folder','tremolo','look-comp','fuzz-2x','folder-2x','drive','exciter','noise-gate','de-esser','autopan','filter','wah','crusher','ring-mod','lo-fi','trance-gate','chopper','amp-tremolo','machine-echo','wider','ping-pong','flanger','doubler','transient','sponsor-duck','ensemble'].includes(f)) && refOk && worst < 1e-6 && eng1 && /^effect/m.test(p.spl) && p.spl.includes('#'),
      f.toUpperCase() + ': compiles (' + p.code.length + ' steps, ' + v.cost + ' cycles), the program matches the block run as SPL at four settings (worst ' + worst.toExponential(1) + '), the engine plays it to the bit, the block kept with its comments');
  }
  // More temporary results than physical registers. The coefficient must
  // survive every iteration of SAMPLE, including the partial last chunk.
  const chainSource=['effect CHAIN',...Array.from({length:16},(_,i)=>'  knob P'+(i+1)+' = 50'),
    '  state previous = 0.125','  let gain = (P16 + P5) * 0.25','  let x = left',
    '  repeat 64','    x = (x * gain + right) * 0.5 + x * 0.25','  end',
    '  left = previous','  previous = x','  right = x','end'].join('\n');
  const chain=E.from(chainSource);
  const temps=new Set(chain.prog.code.filter(c=>c[0].startsWith('K')).map(c=>c[1]));
  check(chain.prog.code.length>MC.NK && temps.size<12 && temps.size===chain.registers.used &&
    chain.registers.capacity===172 && !('registers' in chain.prog) && [...temps].every(r=>!MC.isInput(r)) &&
    chain.sourceLines.filter(n=>n===22).length===320,'unrolled SPL shares registers and keeps all 320 arithmetic instructions on their source line');
  for (const k of [0,31,100]) {
    const knobs=chain.prog.defaults.slice();knobs[15]=k;
    const js=MC.machine(chain.prog,sr).run(l,rr,knobs), wasm=call('microRun',chain.prog,l,rr,knobs,sr);
    let previous=0.125;
    check(l.every((v,i)=>{
      let x=v;
      for(let j=0;j<64;j++) x=(x*((k/100+0.5)*0.25)+rr[i])*0.5+x*0.25;
      const ok=js.L[i]===Math.fround(previous) && js.R[i]===Math.fround(x) &&
        js.L[i]===Math.fround(wasm[0][i]) && js.R[i]===Math.fround(wasm[1][i]);
      previous=x;
      return ok;
    }),'reused registers preserve P16 at '+k+', per-chunk gain and delayed stereo output');
  }
  const pressure=['effect FULL',...Array.from({length:173},(_,i)=>'let v'+i+' = left + '+(i+1)),
    ...Array.from({length:173},(_,i)=>'right = right + v'+i),'end'].join('\n');
  let full;
  try { E.from(pressure); } catch(e) { full=e; }
  check(full?.line===172 && /registers.*at once/i.test(full.message),'report the expression where simultaneous values exhaust DSP registers');
  const reserved=E.from(['effect SLOTS',...Array.from({length:121},(_,i)=>'state s'+i+' = 0.125'),
    'left = s120','end'].join('\n'));
  check(reserved.prog.init[140]===0.125 && reserved.prog.init.slice(128,140).every(v=>v===0) &&
    MC.verify(JSON.parse(JSON.stringify(reserved.prog))).ok,'state initialization skips all 12 extended knob registers on disk');
  let limit;
  try { E.from('effect HUGE\nrepeat 64\nrepeat 64\nleft = left * 0.99\nend\nend\nend'); } catch(e) { limit=e; }
  check(limit?.line===4 && limit.message.includes('1024 instructions'),'stop unrolling at the chip instruction limit on the source line');
  const enhancer=E.from(splRead('effects','line-enhancer'));
  const mono=enhancer.prog.code;
  check(mono.filter(c=>c[0]==='BK').length===1 && mono.at(-1).join()==='BMOV,1,0,0' &&
    enhancer.prog.spl.split('\n')[enhancer.sourceLines.at(-1)-1].trim()==='right = left' &&
    MC.verify(enhancer.prog).cost<=154,'mono output copies the final gain once and points to the right channel assignment');
  for (const mode of [0,100]) {
    const [out,other]=call('microRun',enhancer.prog,inL,inR,[100,mode,100,100],sr);
    check(out.every((v,i)=>Math.abs(v)<2 && v===other[i]) && out.some(v=>Math.abs(v)>0.1),
      'a sharp attack at full Speed stays finite on both channels in mode '+mode);
  }
  const smooth=E.from(splRead('effects','smoother'));
  const factory=JSON.parse(readFileSync(join(root,'ui/micro/smoother.json'),'utf8'));
  check(factory.spl===smooth.prog.spl && JSON.stringify(factory.code)===JSON.stringify(smooth.prog.code),
    'the factory design contains the editable Smoother source and its compiled instructions');
  check(!smooth.prog.code.some(c=>c[0]==='KMOV') && MC.verify(smooth.prog).cost<=108 &&
    smooth.sourceLines.length===smooth.prog.code.length,'SMOOTHER writes four states directly and retains its source map');
  for (const rate of [44100,48000,96000]) {
    let worst=0;
    for (const knobs of [factory.defaults,[0,0,100,100],[100,100,100,70],[21,77,59,90]]) {
      const output=call('microRun',factory,inL,inR,knobs,rate);
      const [base,sense,mix,level]=knobs.map(k=>Math.fround(k/100));
      const cutoff=4*Math.PI*1000**base/rate, sensitivity=1001**sense-1;
      for (const [side,input] of [inL,inR].entries()) {
        let a=0,b=0;
        for (const [i,x] of input.entries()) {
          const g=Math.min(1,cutoff+Math.abs(a-b)*sensitivity);
          a+=(x-a)*g;
          b+=(a-b)*g;
          const expected=Math.fround((x+(b-x)*mix)*(level*1.4));
          worst=Math.max(worst,Math.abs(expected-Math.fround(output[side][i])));
        }
      }
    }
    check(worst===0,'factory SMOOTHER against independent filter equations at '+rate+' Hz, worst sample difference '+worst);
  }
  for (const [mode,kind] of ['lowpass','highpass','allpass','bandpass'].entries()) {
    const stage=E.from('effect SWEEP\nknob WIDTH = 50\n'+kind+'(1700, WIDTH * 200)\nend');
    const row=stage.prog.code.find(c=>c[0]==='QVAR');
    check(row && row[4]===mode && MC.verify(stage.prog).ok,kind+' accepts control-rate Q');
    const x=Array(137).fill(0), y=x.slice(); x[0]=1;
    for (const value of [0,8,100]) {
      const ref=await S.run(E.reference(stage,x,y,{sr,knobs:[value]}),quiet);
      const js=MC.machine(stage.prog,sr).run(x,y,[value]), engine=call('microRun',stage.prog,x,y,[value],sr);
      const expected=ref.ok?JSON.parse(ref.out[0]):[];
      check(ref.ok && js.L.some(v=>v!==0) && js.L.every((v,i)=>Math.abs(v-expected[i])<1e-6 &&
        js.R[i]===0 && engine[1][i]===0 && v===Math.fround(engine[0][i])),kind+' variable Q at '+value+'% '+(ref.error||''));
    }
  }
  for (const [kind,op] of [['highpass','QHP'],['lowpass','QLP'],['bandpass','QBP'],['allpass','QAP']]) {
    const stage=E.from('effect FILTERS\nknob F = 50\n'+kind+'(2000 * F, 0.7)\nlowpass(8000, 1)\nend');
    const rows=MC.instructionRows(stage.prog), index=rows.findIndex(row=>row.op===op);
    check(index>=0 && stage.sourceLines[index]===3 && rows.filter(row=>row.op==='BQ' && row.sources.includes(index)).length===2,
      kind+' shares coefficients and traces both channels to the filter line');
    const x=Array(137).fill(0), y=x.slice(); x[0]=1;
    const ref=await S.run(E.reference(stage,x,y,{sr}),quiet);
    const js=MC.machine(stage.prog,sr).run(x,y,[50]), engine=call('microRun',stage.prog,x,y,[50],sr);
    const expected=ref.ok?JSON.parse(ref.out[0]):[];
    check(ref.ok && js.L.some(v=>v!==0) && js.L.every((v,i)=>Math.abs(v-expected[i])<1e-6 &&
      js.R[i]===0 && engine[1][i]===0 && v===Math.fround(engine[0][i])),kind+' stereo isolation and reference '+(ref.error||''));
  }
  for (const feedback of [false,true]) {
    const stage=E.from('effect PATHS\n'+(feedback?'state last = 0\n':'')+
      'let a = highpass(left'+(feedback?' + last * 0.5':'')+', 1200, 0.7)\n'+
      'let b = highpass(right, 1200, 0.7)\n'+(feedback?'last = a\n':'')+'left = a\nright = b\nend');
    const code=stage.prog.code;
    const x=Array(137).fill(0), y=x.slice(); x[0]=1;
    const ref=await S.run(E.reference(stage,x,y,{sr}),quiet);
    const js=MC.machine(stage.prog,sr).run(x,y,[]), engine=call('microRun',stage.prog,x,y,[],sr);
    const expected=ref.ok?JSON.parse(ref.out[0]):[];
    check(ref.ok && code.some(c=>c[0]==='SAMPLE')===feedback && code.filter(c=>c[0]==='QHP').length===1 &&
      code.filter(c=>c[0]==='BQ').map(c=>c[4]).join()==='0,1' && js.L.some(v=>v!==0) &&
      js.L.every((v,i)=>Math.abs(v-expected[i])<1e-6 && js.R[i]===0 && engine[1][i]===0 &&
        v===Math.fround(engine[0][i])), 'named filters share coefficients and isolate histories '+(feedback?'in feedback':'in blocks'));
  }
  for (const [body,msg] of [['highpass(left,1)',/frequency/],
    ['let wet = lowpass(left, right, 1)',/frequency/],['let wet = highpass(left, 200)',/signal/],['lowpass(20,0)',/constant Q/],['lowpass(20,129)',/constant Q/],['bandpass(200,left)',/filter Q/],
    ['let x = left\nallpass(50,1)',/first calculation/],['left = bandpass(200,1)',/own line/],
    ['highpass(20,1)\n'.repeat(17),/16 stereo/]]) {
    let failure;
    try { E.from('effect BAD\n'+body+'\nend'); } catch(e) { failure=e; }
    check(msg.test(failure?.message),'filter diagnostic '+msg);
  }
  for (const [name,period,extra,hoist] of [
    ['fixed','2.5','',true],['moving','2.5 + left','',false],
    ['full','2.5',Array.from({length:8},(_,i)=>'let p'+i+' = beatPhase('+(i+1)+')\n').join(''),false]]) {
    const delay=E.from('effect DELAY\nline d = 0.01\n'+extra+'let x = tapSamples(d, '+period+')\nwrite(d, left)\nright = x\nend');
    const code=delay.prog.code, tap=code.findIndex(c=>c[0]==='DTAP'), write=code.find(c=>c[0]==='DWRITE');
    const ref=await S.run(E.reference(delay,l,rr,{sr}),quiet);
    const expected=ref.ok?JSON.parse(ref.out[1]):[];
    const js=MC.machine(delay.prog,sr).run(l,rr,[]), engine=call('microRun',delay.prog,l,rr,[],sr);
    check((code[tap][2]>=8)===hoist && write[2]===2 && js.R.every((v,i)=>Math.abs(v-expected[i])<1e-6 &&
      v===Math.fround(engine[1][i]) && js.L[i]===Math.fround(l[i])),name+' delay shares output safely and respects clock buffers '+(ref.error||''));
  }
  const look=E.from(splRead('effects','look-comp'));
  const lookRows=MC.instructionRows(look.prog);
  check(lookRows.filter(row=>row.op==='DLOOP' && row.sources.some(i=>lookRows[i].op==='BK')).length===2 &&
    lookRows.filter(row=>row.op==='BENV' && row.sources.some(i=>lookRows[i].op==='KMOV')).length===2 &&
    lookRows.length===look.sourceLines.length && !lookRows.some(row=>row.nested),'Look Comp traces both delays and envelopes outside SAMPLE');
  for (const rate of [8000,32000,44100,48000,96000]) {
    const x=Array(1237).fill(0), y=x.slice();
    for (const i of [0,15,16,47,48,63,64,65,100,190]) { x[i]=(i+1)/256; y[i]=-(i+2)/256; }
    for (const k of [0,1,30,77,100]) {
      const knobs=[60,0,30,k], lag=MC.lateSamples(look.prog,knobs,rate);
      const expected=Math.round((1.5+8.5*Math.fround(k/100))*0.001*rate);
      const js=MC.machine(look.prog,rate).run(x,y,knobs);
      const engine=call('microRun',look.prog,x,y,knobs,rate);
      check(lag===expected && call('microVerify',look.prog,knobs,rate).late===expected &&
        [x,y].every((samples,ch)=>samples.every((_,i)=>{
          const value=samples[i-expected]??0;
          return (ch?js.R:js.L)[i]===value && Math.fround(engine[ch][i])===value;
        })),'Look Comp unity ratio arrives at the declared '+lag+' samples at '+rate+' Hz, knob '+k);
    }
  }
  {
    const units=E.from('effect DB\nleft = toDb(left)\nright = fromDb(right)\nend');
    const x=[1,-1,0.5,-0.5,0,0.1], y=[0,-20,20,-40,-60,6];
    const db=MC.machine(units.prog,sr).run(x,y,[]), engine=call('microRun',units.prog,x,y,[],sr);
    const ref=await S.run(E.reference(units,x,y,{sr}),quiet);
    check(ref.ok && x.every((v,i)=>Math.abs(db.L[i]-20*Math.log10(Math.max(1e-30,Math.abs(v))))<1e-5 &&
      Math.abs(db.R[i]-10**(y[i]/20))<1e-6 && db.L[i]===Math.fround(engine[0][i]) &&
      db.R[i]===Math.fround(engine[1][i]) && Math.abs(db.L[i]-JSON.parse(ref.out[0])[i])<1e-5),
      'dB uses absolute amplitude, a finite floor for silence and unity at 0 dB');
    const gate=E.from(splRead('effects','noise-gate')).prog;
    check(gate.code.filter(c=>c[0]==='BGT').length===2,'both gate decisions use DSP block comparisons');
    const compare=E.from('effect TEST\nlet level = follow(left, 1, 1)\nlet flag = 0\nif left > right\n  flag = 1\nend\nleft = flag\nright = level\nend');
    const a=Array.from({length:137},(_,i)=>(i%3-1)/4), b=a.map(()=>0);
    const flags=MC.machine(compare.prog,sr).run(a,b,[]), wasm=call('microRun',compare.prog,a,b,[],sr);
    check(compare.prog.code.some(c=>c[0]==='BGT') && a.every((v,i)=>flags.L[i]===+(v>0) && wasm[0][i]===flags.L[i]),
      'block comparison keeps strict equality, operand order and a partial final block');
  }
  // Exercise both compiler paths. Each branch writes both channels from
  // shared values, including equality and the last partial chunk.
  for (const [op,cmp] of [['<',(a,b)=>a<b],['<=',(a,b)=>a<=b],['>',(a,b)=>a>b],
      ['>=',(a,b)=>a>=b],['==',(a,b)=>a===b],['!=',(a,b)=>a!==b]]) {
    for (const feedback of [false,true]) {
      const source=['effect CHOOSE',...(feedback?['state memory = 0','memory = left + memory * 0.5']:[]),
        'let a = left','let b = right','if a '+op+' b','  left = a + 1','  right = a - 1',
        'else','  left = b + 2','  right = b - 2','end',...(feedback?['right = right + memory']:[]),'end'];
      const r=E.from(source.join('\n')), p=r.prog;
      const x=Array.from({length:137},(_,i)=>(i%5-2)/4), y=x.map((v,i)=>i%2?v:0);
      const js=MC.machine(p,sr).run(x,y,[]), wasm=call('microRun',p,x,y,[],sr);
      const line=source.findIndex(s=>s.startsWith('if '))+1;
      const branches=p.code.flatMap((c,i)=>c[0]===(feedback?'KSEL':'BSEL')?[r.sourceLines[i]]:[]);
      let memory=0;
      check(branches.length===2 && branches.every(n=>n===line) && x.every((a,i)=>{
        const b=y[i], take=cmp(a,b);
        memory=feedback?a+memory*0.5:0;
        return js.L[i]===(take?a+1:b+2) && js.R[i]===Math.fround((take?a-1:b-2)+memory)
          && js.L[i]===Math.fround(wasm[0][i]) && js.R[i]===Math.fround(wasm[1][i]);
      }),op+' selects both outputs and traces to IF in '+(feedback?'a feedback loop':'block code'));
    }
  }
  {
    const r=E.from('effect GUARD\nstate history = 0\nif left < 2\n  history = pow(left, 1000)\nelse\n  history = history + 1\nend\nleft = history\nend');
    const x=[10,10,1,10], js=MC.machine(r.prog,sr).run(x,x,[]), wasm=call('microRun',r.prog,x,x,[],sr);
    check([1,2,1,2].every((v,i)=>js.L[i]===v && wasm[0][i]===v),'an unused branch cannot poison the feedback state');
  }
  const header='effect PRESS\nknob LOOK\ncontrol LOOK "Time" linear 1 20 "ms"\nlookahead LOOK\n';
  for (const [body,loop] of [
    ['let env = follow(abs(left), 1, 12)\nleft = delayedLeft * env\nright = delayedRight * env',false],
    ['state old = 0\nlet env = follow(abs(left), 1, 12)\nleft = delayedLeft * env\nright = delayedRight * env + old\nold = left',true],
    ['line d = 0.01\nlet env = peakHold(abs(left), 2)\nleft = delayedLeft * env\nright = tapSamples(d, 1)\nwrite(d, delayedRight)',true],
    ['let env = follow(abs(left), 1, 12)\nleft = delayedLeft * sqrt(env)\nright = delayedRight / (1 + env)',false]]) {
    const r=E.from(header+body+'\nend'), knobs=[0], rate=32000;
    const ref=await S.run(E.reference(r,l,rr,{knobs,sr:rate}),quiet);
    const js=MC.machine(r.prog,rate).run(l,rr,knobs), engine=call('microRun',r.prog,l,rr,knobs,rate);
    check(ref.ok && r.prog.code.some(c=>c[0]==='SAMPLE')===loop && [js.L,js.R].every((ch,k)=>{
      const expected=JSON.parse(ref.out[k]);
      return ch.every((v,i)=>v===Math.fround(engine[k][i]) && Math.abs(v-expected[i])<1e-6);
    }),'envelope and short delay '+(loop?'sample fallback':'block dispatch')+' '+body.split('\n').at(-1)+' '+(ref.error||''));
  }
  for (const [body,at] of [['left = toDb()',2],['left = fromDb(left,right)',2],['lookahead UNKNOWN',2],['left = delayedLeft',2],['left = scaled(1)',2],
    ['let v = follow(left, right, 20)',2],['let v = peakHold(left, 0)',2],['left = follow(left, 1, 20)',2],
    ['knob L\ncontrol L "L" linear 1 51 "ms"\nlookahead L',4]]) {
    let issue;
    try { E.from('effect BAD\n'+body+'\nend'); } catch(e) { issue=e; }
    check(issue?.line===at,'dynamics diagnostic for '+body.split('\n').at(-1));
  }
  const scaled=E.from('effect RANGE\nknob A\nknob B\ncontrol A "Range" steps 3 7 "x"\nswitch B "Active"\nleft = scaled(A)\nright = scaled(B)\nend');
  for (const k of [0,25,49,50,75,100]) {
    const knobs=[k,k], js=MC.machine(scaled.prog,sr).run(l,rr,knobs);
    check(js.L[0]===S.controlNumber(scaled.face.controls[0],Math.fround(k/100)) && js.R[0]===+(k>=50),
      'scaled step and switch controls at '+k);
  }
  let unused;
  try { E.from(header+'left = left * 0.5\nend'); } catch(e) { unused=e; }
  check(unused?.line===4 && /delayedLeft/.test(unused.message),'flag an unused mixer delay at its declaration');
  for (const name of ['chaos-vocoder','band-shuffle']) {
    const src=splRead('effects',name);
    for (let count=1;count<=32;count++) {
      const text=src.replace('let count = 16','let count = '+count);
      const r=E.from(text), p=r.prog, rows=MC.instructionRows(p), mix=rows.find(row=>row.op==='VMIX');
      const banks=p.code.filter(c=>c[0]==='VBANK');
      check(banks.length===2 && banks.every(c=>c[4]===count+(count<=24?64:0)) &&
        r.face.bands && mix.sources.length===count+1 && mix.sources.some(k=>rows[k].op==='VMUL') &&
        p.code.length===r.sourceLines.length && !rows.some(row=>row.op==='SAMPLE') && S.parse(text).ok,
        name+' compiles both banks, pan positions and sources for '+count+' bands');
      if (![1,7,16,24,25,32].includes(count)) continue;
      const rate=32000, bpm=127, pos=31.98, step=bpm/(15*rate);
      for (const side of [null,inR]) {
        const bandMeter=[[],[]], note=side?-1:57;
        const bandPreview={length:137,lanes:[]};
        const js=MC.machine(p,rate,{side,note,bandMeter,bandPreview}).run(inL,inR,p.defaults,bpm,pos,step);
        check(bandPreview.lanes.length===count && bandPreview.lanes.every(({hz,left,right},i)=>
          Math.abs(hz-120*60**(i/Math.max(1,count-1)))<1e-6 && left.length===137 && right.length===137),
          name+' captures the carrier frequencies and a bounded stereo excerpt');
        const wasm=call('microRun',p,inL,inR,p.defaults,rate,null,null,null,null,null,side,note,1,[bpm,pos,step]);
        const worst=Math.max(...[js.L,js.R].map((ch,k)=>Math.max(...ch.map((v,i)=>Math.abs(v-wasm[k][i])))));
        check(worst<1e-6 && bandMeter.every(ch=>ch.length===count && ch.every(Number.isFinite) && ch.some(v=>v>0)),
          name+' '+count+' bands with '+(side?'Input B':'fallback')+' at the clock boundary, worst '+worst);
      }
    }
  }
  {
    const choose='effect PICK\nknob RATE\ncontrol RATE "Spacing" choice 0 3 ""\nlet index = scaled(RATE)\n';
    const r=E.from(choose+'left = [0, 1/3, -1, 2][index]\nright = [5, 4, 3][2]\nend');
    const m=MC.machine(r.prog,sr);
    check(Array.from({length:101},(_,k)=>k).every(k=>{
      const out=m.run([0],[0],[k]);
      return out.L[0]===Math.fround([0,1/3,-1,2][Math.round(3*k/100)]) && out.R[0]===3;
    }),'fixed lists read zero-based choice positions and constant indices');
    for (const [expr,reason] of [['[1,2][index]',/Spacing needs 4/],['[1,2][left]',/scaled/],
        ['[1,2][2]',/0 to 1/],['[1,2][0.5]',/0 to 1/],['[1,RATE][1]',/fixed number/]]) {
      let error;
      try { E.from(choose+'left = '+expr+'\nend'); } catch(e) { error=e; }
      check(error?.line===5 && reason.test(error.message),'list diagnostic for '+expr);
    }
  }
  const power=E.from('effect TIME\nknob P\ncontrol P "Period" powers 1 16 "beat"\nleft = scaled(P)\nend');
  for (let k=0;k<=100;k++) {
    const n=2**Math.round(k*4/100);
    check(S.controlNumber(power.face.controls[0],k/100)===n && MC.machine(power.prog,sr).run(l,rr,[k]).L[0]===n,
      'power scale at '+k+' matches its beat readout');
  }
  for (const feedback of [false,true]) {
    const r=E.from(['effect HOLD',...(feedback?['state last = 0']:[]),
      'let saved = sampleHold(left, right)', 'left = saved',
      'right = roundAway(left)'+(feedback?' + last':''),...(feedback?['last = saved']:[]),'end'].join('\n'));
    const x=Array.from({length:137},(_,i)=>i%2?0.5:-0.5);
    const y=x.map((_,i)=>[0,1,63,64,65,127,129].includes(i)?1:0.5);
    const js=MC.machine(r.prog,sr).run(x,y,[]), engine=call('microRun',r.prog,x,y,[],sr);
    const ref=await S.run(E.reference(r,x,y,{sr}),quiet);
    const expected=ref.ok?JSON.parse(ref.out[0]):[];
    let held=0;
    check(ref.ok && r.prog.code.some(c=>c[0]==='SAMPLE')===feedback && x.every((v,i)=>{
      const old=held;
      if (y[i]>0.5 && !(y[i-1]>0.5)) held=v;
      return js.L[i]===held && js.L[i]===expected[i] && engine[0][i]===held &&
        js.R[i]===Math.sign(held)+(feedback?old:0) && engine[1][i]===js.R[i];
    }),'hold changes only on a rising edge across blocks, signed halves round outwards, feedback '+feedback);
  }
  {
    const r=E.from('effect CLOCK\nlet p = phaseHz(1000)\nlet q = phaseStep(0.125)\nleft = p\nright = q\nend');
    const timer=MC.machine(r.prog,8000);
    let n=0;
    for (const count of [67,31,128]) {
      const x=Array(count).fill(0);
      const js=timer.run(x,x,[],85,123,0);
      check(js.L.every((v,i)=>v===(++n%8)/8 && js.R[i]===v),'free phases continue independently of transport, '+count+' samples');
    }
    const noise=E.from('effect TEST\nlet a = noise(4294967295)\nlet b = noise(4294967295)\nleft = a\nright = b\nend');
    const x=Array(137).fill(0), js=MC.machine(noise.prog,sr).run(x,x,[]);
    const engine=call('microRun',noise.prog,x,x,[],sr);
    check(js.L.some(v=>v!==0) && js.L.every((v,i)=>v===js.R[i] && v===Math.fround(engine[0][i])),
      'equal noise seeds reproduce the same stream on two independent generators');
  }
  {
    const src=splRead('effects','transient');
    const make=header=>E.from(src.replace('automation 16',header)).prog;
    const normal=make(''), fine=make('automation 16'), medium=make('automation 32'), stepped=make('automation step');
    check(!normal.automation && fine.automation===16 && medium.automation===32 &&
      fine.cost>=medium.cost && medium.cost>=normal.cost && fine.cost>normal.cost &&
      stepped.automation==='step' && stepped.cost===normal.cost && [fine,medium,normal,stepped].every(p=>call('microVerify',p).cost===p.cost),
      'the compiler and engine budget finer control intervals at the same price');
    for (const automation of [-1,0,1,16.5,64,'16','snap',null]) {
      const p={...fine,automation};
      check(!MC.verify(p).ok && !call('microVerify',p).ok,'invalid automation interval '+JSON.stringify(automation));
    }
    for (const header of ['automation 8','automation 16\nautomation 32','let x = left\nautomation 16']) {
      let failure;
      try { make(header); } catch(e) { failure=e; }
      check(/automation 16/.test(failure?.message),'automation diagnostic for '+header);
    }
  }
  for (const body of ['let x = slideKnob(left)', 'let x = slideKnob()', 'let x = slideKnob(1)', 'let x = phaseHz(left)','let x = phaseStep()', 'let x = phaseFrom(2)', 'let x = phaseFrom(2, left)', 'let x = glide(1, 0)', 'let x = glide(left, 0.1)', 'let x = glide(1, 1.1)', 'let x = syncPhase(0.01, 1)', 'let x = syncPhase(1)',
      'left = stepMask("", left)', 'left = stepMask("x-x", left)', 'left = stepMask("xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", left)','let x = noise(-1)','let x = noise(4294967296)',
      'let x = noise(1.5)','let x = noiseHz(0, 0)','let x = noiseHz(0, left)','let x = lag(left, 2)','let x = sampleHold(left)','left = sampleHold(left, right)']) {
    let failure;
    try { E.from('effect BAD\n'+body+'\nend'); } catch (e) { failure=e; }
    check(failure?.line===2,'clock, hold and noise diagnostic for '+body);
  }
  {
    const r=E.from('effect SLIDE\nknob X = 50\nautomation step\nlet a = slideKnob(X)\nleft = a\nright = X\nend');
    const dsp=MC.machine(r.prog,sr), z=new Float32Array(137);
    const a=dsp.run(z,z,[25]), b=dsp.run(z,z,[75]), c=dsp.run([0],[0],[0]);
    check(a.L.every(x=>x===0.25) && b.R.every(x=>x===0.75) && c.L[0]===0 &&
      b.L.every((x,i)=>x===Math.fround(0.25+0.5*((i+1)/137))) && r.knobUses[0].includes(4),
      'slideKnob joins targets across two whole chunks and a short tail while direct knob reads step');
    for (const code of [[['SAMPLE'],['BSLIDE',2,8,0],['END']],[['BUP',2,0,8],['BSLIDE',3,10,0],['BDOWN',0,3,20]]])
      check(/CONTROL RAMP/i.test(MC.verify({mc:4,code}).error),'reject a ramp outside the base clock');
  }
  {
    const r=E.from('effect SEED\nstate bits = 4294967295\nbits = nextSeed(bits)\nleft = seedNoise(bits)\nright = seedNoise(2147483648)\nend');
    const z=Array(257).fill(0), ref=await S.run(E.reference(r,z,z,{sr}),quiet);
    const js=MC.machine(r.prog,sr).run(z,z,[]), wasm=call('microRun',r.prog,z,z,[],sr);
    const expected=ref.ok && JSON.parse(ref.out[0]);
    let seed=0xffffffff;
    check(ref.ok && js.L.every((v,i)=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return v===Math.fround((seed|0)/2147483648) && v===Math.fround(expected[i]) &&
        v===Math.fround(wasm[0][i]) && js.R[i]===-1;
    }),'nextSeed preserves all 32 bits across chunks and seedNoise reads the sign bit '+(ref.error||''));
  }
  {
    const r=E.from(splRead('effects','tape'));
    const l=Array.from({length:211},(_,i)=>+(i===0)), right=l.map(()=>0), knobs=[40,90,80,0];
    const ref=await S.run(E.reference(r,l,right,{sr,knobs}),quiet);
    const js=MC.machine(r.prog,sr).run(l,right,knobs);
    const wasm=call('microRun',r.prog,l,right,knobs,sr);
    check(ref.ok && js.L.some(v=>v>0.05) && [js.L,js.R].every((ch,k)=>{
      const expected=JSON.parse(ref.out[k]);
      return ch.every((v,i)=>Math.abs(v-wasm[k][i])<1e-6 && Math.abs(v-expected[i])<0.00007);
    }),'Tape record head, fractional delay and independent hiss in SPL, JavaScript and WASM '+(ref.error||''));
  }
  {
    const r=E.from(splRead('effects','formant'));
    const bpm=117,pos=0.5,inc=bpm/(15*sr),knobs=[45,92,60,100];
    const l=Array.from({length:137},(_,i)=>+(i===0)), right=l.map(()=>0);
    const ref=await S.run(E.reference(r,l,right,{sr,bpm,pos,knobs}),quiet);
    const js=MC.machine(r.prog,sr).run(l,right,knobs,bpm,pos,inc);
    const wasm=call('microRun',r.prog,l,right,knobs,sr,null,null,null,null,null,null,null,1,[bpm,pos,inc]);
    check(ref.ok && js.L.some(v=>v!==0) && js.R.every(v=>v===0) && [js.L,js.R].every((ch,k)=>{
      const expected=JSON.parse(ref.out[k]);
      return ch.every((v,i)=>v===Math.fround(wasm[k][i]) && Math.abs(v-expected[i])<1e-6);
    }),'Formant sweeps with independent stereo filter histories '+(ref.error||''));
  }
  {
    const input=Array.from({length:137},(_,i)=>i);
    for (const [label,body] of [
      ['fine control clock with static knobs','automation 16\nleft = pos\nright = beatPhase(1)'],
      ['medium control clock with static knobs','automation 32\nleft = pos\nright = pos'],
      ['step masks wrap through bit 31','left = stepMask("x..", left)\nright = stepMask("...............................x", right)'],
      ['two lanes share one random stream','let a = noiseBlock(77)\nlet b = noiseBlock(77)\nleft = a\nright = b'],
      ['sync follows a seek and a free ramp','let a = syncPhase(0.5, 0)\nlet b = syncPhase(0, 125)\nleft = a\nright = b'],
      ['held noise advances once per period','let a = noiseHz(77, 300)\nlet b = noiseHz(77, 500)\nleft = a\nright = b'],
      ['damped feedback reads before writing','line buf = 0.01\nlet a = feedbackDelay(buf, left * 0.001, 1.5, -0.8, 0.25)\nleft = a\nright = a'],
      ['short delays include the current block','line buf = 0.01\nlet a = delaySamples(buf, left, 1.5)\nleft = a\nright = a'],
      ['short taps read the block snapshot','line buf = 0.01\nlet a = blockTap(buf, 1.5)\nwrite(buf, left)\nleft = a\nright = a']
    ]) {
      const r=E.from('effect TEST\n'+body+'\nend'), bpm=93, pos=3.125, inc=bpm/(15*sr);
      const ref=await S.run(E.reference(r,input,input,{sr,bpm,pos}),quiet);
      const js=MC.machine(r.prog,sr).run(input,input,[],bpm,pos,inc);
      const wasm=call('microRun',r.prog,input,input,[],sr,null,null,null,null,null,null,null,1,[bpm,pos,inc]);
      check(ref.ok && [js.L,js.R].every((ch,k)=>{
        const expected=JSON.parse(ref.out[k]);
        return ch.every((v,i)=>v===Math.fround(wasm[k][i]) && Math.abs(v-expected[i])<1e-6);
      }),label+' across two blocks and a short tail '+(ref.error||''));
    }
    for (const body of ['write(buf, left)\nleft = blockTap(buf, 1)','left = tapSamples(buf, 1)\nright = blockTap(buf, 1)']) {
      let failure;
      try { E.from('effect BAD\nline buf = 0.01\n'+body+'\nend'); } catch (e) { failure=e; }
      check(failure?.line===4 && /blockTap/.test(failure.message),'snapshot diagnostic for '+body);
    }
  }
  {
    const r=E.from('effect TEST\nknob X = 50\nlet g = glide(X, 0.5)\nleft = g\nright = cubicSat(fastSinTurns(g))\nend');
    const m=MC.machine(r.prog,sr), zeros=Array(67).fill(0);
    const a=m.run(zeros,zeros,[25]), b=m.run(zeros,zeros,[75]);
    check(a.L.every(x=>x===0.25) && b.L[0]===0.5 && b.L[1]===0.625 && b.L[66]===0.75 &&
      a.R[0]===Math.fround(1-Math.fround(4/27)) && b.R[0]===0,
      'glide starts on target, then follows a control change across a short block');
  }
  {
    const source='effect TEST\nline buf = 0.01\nlet a = delaySamples(buf, left, 1)\n';
    const r=E.from(source+'left = a\nend'), sig=Array.from({length:135},(_,i)=>i%4);
    const js=MC.machine(r.prog,sr).run(sig,sig,[]);
    check(r.prog.code.some(c=>c[0]==='DLOOP') && !r.prog.code.some(c=>c[0]==='SAMPLE') &&
      js.L.every((v,i)=>v===(sig[i-1]||0)), 'one sample of delay crosses chip blocks without a scalar loop');
    for (const body of ['write(buf, right)','let b = feedbackDelay(buf, right, 1, 0.2, 0)','let b = delaySamples(buf, right, 10)','right = tap(buf, 0.001)']) {
      let error;
      try { E.from(source+body+'\nend'); } catch(e) { error=e; }
      check(error?.line===4,'delaySamples owns its line: '+body);
    }
  }
  const timing=E.from('effect CLOCK\nleft = readCycle(1) + blockPhase(1)\nright = tickHz(80)\ndef readCycle(n)\nreturn beatCycle(n)\nend\nend');
  const sim=await S.run(E.reference(timing,l,rr,{sr,bpm:120,pos:3.96}),quiet);
  const timed=MC.machine(timing.prog,sr).run(l,rr,[],120,3.96,8/sr);
  check(sim.ok && [timed.L,timed.R].every((ch,k)=>{
    const expected=JSON.parse(sim.out[k]);
    return ch.every((v,i)=>v===Math.fround(expected[i]));
  }),'cycle count, end phase and ticks in a scalar effect match the chip across a short block '+(sim.error||''));
  const makeBank='let bank = bands(5,120,7200,2.6,1)\n';
  const crowded=['effect FULL',...['a','b','c','d','e'].map(n=>makeBank.trim().replace('bank =',n+' =')),
    'let ab = multiplyBands(a,b)','let cd = multiplyBands(c,d)','let four = multiplyBands(ab,cd)',
    'let five = multiplyBands(four,e)','mixBands(five,1,1)','end'];
  let fullBank;
  try { E.from(crowded.join('\n')); } catch(e) { fullBank=e; }
  check(fullBank?.line===6 && /four live banks/.test(fullBank.message),'vector pressure identifies the fifth live bank');
  {
    const r=E.from('effect TEST\n'+makeBank+'let moved = rotateBands(bank, 2)\nmixBands(moved,1,1)\nend');
    const bandPreview={length:137,lanes:[]}, m=MC.machine(r.prog,sr,{bandPreview});
    const a=m.run(l.slice(0,71),rr.slice(0,71),[]), b=m.run(l.slice(71,155),rr.slice(71,155),[]);
    const lanes=bandPreview.lanes;
    check(lanes.length===5 && lanes[3].hz===120 && Math.abs(lanes[2].hz-sr*0.45)<1e-6 &&
      ['left','right'].every((key,k)=>[...a[k?'R':'L'],...b[k?'R':'L']].slice(0,137).every((v,i)=>
        Math.abs(v-lanes.reduce((sum,lane)=>sum+lane[key][i],0))<1e-6)),
      'rotated bands follow clamped filter centres and sum to the output across partial calls');
  }
  const panTest=E.from('effect PAN\n'+makeBank+'for i in bank\npan = -1\nend\nmixBands(bank,1,1)\nend');
  const hardLeft=MC.machine(panTest.prog,sr).run(l,rr,[]);
  check(hardLeft.L.some(v=>v!==0) && hardLeft.R.every(v=>v===0),'band pan reaches hard left without leaking into right');
  for (const [body,at] of [['let a = bands(33,10,500,1,1)',2],['let a = bands(2,10,500,1,3)',2],
    [makeBank+'let bad = rotateBands(bank,left)',3],[makeBank+'for i in bank\nlet a = 1\nend',3],
    [makeBank+'let b = bands(4,100,500,1,1)\nlet c = multiplyBands(bank,b)',4],
    [makeBank+'for i in bank\npan = beatPhase(1)\nend',4],
    [makeBank+'let a = 0\nfor i in bank\na = i\nend',5],
    [makeBank+'let out = keyBands(bank,3)',3],[makeBank+'mixBands(bank,1,1)\nmixBands(bank,1,1)',4],
    ['scope bands\nleft = 0',2],['knob X\ncontrol X "Bad" powers 1 3 "beat"',3]]) {
    let error;
    try { E.from('effect BAD\n'+body+'\nend'); } catch(e) { error=e; }
    check(error?.line===at,'band diagnostic on line '+at+' for '+body.split('\n').at(-1));
  }
  const clipInput=[-10,-4.97,-1,-0.1,0,0.1,1,4.97,10,...l].map(Math.fround);
  for (const state of [false,true]) {
    const r=E.from('effect SAT\n'+(state?'state last = 0\n':'')+
      'left = saturate(left'+(state?' + last * 0.2':'')+')\nright = saturate(right) - saturate(0.25)\n'+(state?'last = left\n':'')+'end');
    const p=r.prog, js=MC.machine(p,sr).run(clipInput,clipInput,[]), wasm=call('microRun',p,clipInput,clipInput,[],sr);
    const ref=await S.run(E.reference(r,clipInput,clipInput,{sr}),quiet);
    check(ref.ok && p.code.some(c=>c[0]==='SAMPLE')===state && [js.L,js.R].every((ch,k)=>{
      const expected=JSON.parse(ref.out[k]);
      return ch.every((v,i)=>v===Math.fround(expected[i]) && v===Math.fround(wasm[k][i]));
    }),'saturate matches single precision in '+(state?'a feedback loop':'block arithmetic'));
  }
  const reduced=E.from('effect ROUND\nleft = float32(1 + left) - 1\nright = sign(right)\nend');
  const tiny=[2**-26,0,-(2**-26)], rounded=call('microRun',reduced.prog,tiny,tiny,[],sr);
  check(rounded[0].every(v=>v===0) && rounded[1].every((v,i)=>v===Math.sign(tiny[i])),
    'float32 rounds inside the equation and sign handles silence');
  const marked='effect LABEL\nknob MODE\ncontrol MODE "Sweep"\n';
  for (const mark of ['mark OTHER 0 "Low"','mark MODE 101 "High"','mark MODE 0 "Too many letters"',
    'mark MODE 1 "One"\nmark MODE 01 "Again"']) {
    let error;
    try { E.from(marked+mark+'\nleft = left * MODE\nend'); } catch(e) { error=e; }
    check(error?.line===3+mark.split('\n').length,'invalid control mark '+mark.split('\n').at(-1));
  }
  const stereoSource=['effect MEMORY','let channel_ = 0.5','for x in stereo','  state prev = 0.25',
    '  let old = prev','  prev = x + old * channel_','  x = old','end','end'].join('\n');
  const stereo=E.from(stereoSource);
  check(stereo.states.length===2 && stereo.sourceLines.filter(line=>line===6).length===4 &&
    S.parse(stereoSource).ok && S.scope(stereoSource.split('\n').slice(0,5).join('\n')).names.includes('prev') &&
    !S.scope(stereoSource.split('\n').slice(0,8).join('\n')).names.includes('prev'),
    'stereo loop maps both copies to one source and keeps local names inside the loop');
  const pairInputs=[l,rr], stereoJS=MC.machine(stereo.prog,sr).run(l,rr,[]);
  const stereoEngine=call('microRun',stereo.prog,l,rr,[],sr);
  check([stereoJS.L,stereoJS.R].every((out,k)=>{
    let prev=0.25;
    return out.every((v,i)=>{
      const expected=Math.fround(prev);
      prev=pairInputs[k][i]+prev*0.5;
      return v===expected && v===Math.fround(stereoEngine[k][i]);
    });
  }),'independent stereo memories survive block boundaries');
  for (const [body,at] of [['for x in stereo\nx = typo\nend',3],
    ['for x in stereo\nx = 1\nstate a = 0\nend',4],
    ['for x in stereo\nfor y in stereo\nend\nend',3],
    ['for x in stereo\nstate a = 0\nend\nleft = a',5],['left = prewarp(1, 2)',2]]) {
    let error;
    try { E.from('effect BAD\n'+body+'\nend'); } catch(e) { error=e; }
    check(error?.line===at,'stereo and prewarp errors keep source line '+at+' '+body.split('\n').at(-1));
  }
  const warp=E.from('effect WARP\nknob HZ\nleft = prewarp(HZ * sr)\nright = prewarp(-1)\nend');
  for (const k of [0,25,45,100]) {
    const a=MC.machine(warp.prog,sr).run(l,rr,[k]);
    check(Math.abs(a.L[0]-Math.tan(Math.PI*Math.min(k/100,0.45)))<0.00001 && a.R[0]===0,'prewarp at '+k+'% of sample rate');
  }
  for (const shape of ['softClip','waveFold']) {
    let cost=0;
    for (const rate of [1,2,4,8]) {
      const r=E.from('effect SHAPE\nscope wave 16 ms\n'+shape+'(4, 0.1, '+rate+')\nleft = left + left * 0.5\nright = right - right * 0.25\nend');
      const p=r.prog, price=MC.verify(p).cost, rows=MC.instructionRows(p);
      check(price>cost && r.face.wave && r.face.scopeMs===16 && !rows.some(c=>c.op==='SAMPLE') &&
        rows.filter(c=>c.op==='BUP').length===(rate===1?0:2),shape+' block cost at '+rate);
      cost=price;
      for (const row of rows.filter(c=>c.op==='BFOLD'))
        check(['BK','KMOV'].every(op=>row.sources.some(i=>rows[i].op===op)), 'trace fold gain and bias');
      const js=MC.machine(p,sr).run(l,rr,[]), engine=call('microRun',p,l,rr,[],sr);
      const ref=await S.run(E.reference(r,l,rr,{sr}),quiet);
      check(ref.ok && [js.L,js.R].every((ch,k)=>{
        const expected=JSON.parse(ref.out[k]);
        return ch.every((v,i)=>v===Math.fround(engine[k][i]) && Math.abs(v-expected[i])<1e-6);
      }),shape+' stereo with a short final block at '+rate+' '+(ref.error||''));
    }
  }
  for (const [body,at] of [['waveFold(2,0)',2],['softClip(left,0,2)',2],['waveFold(2,0,3)',2],
    ['knob RATE\nsoftClip(2,0,RATE)',3],['left = 1\nwaveFold(2,0,2)',3],['right = softClip(2,0,1)',2]]) {
    let error;
    try { E.from('effect BAD\n'+body+'\nend'); } catch(e) { error=e; }
    check(error?.line===at,'shaper diagnostic for '+body.split('\n').at(-1));
  }
  const folded=E.from('effect FOLD\nmono()\nhighpass(100,0.7)\nlowpass(1800,1)\nlet dry = right\nleft = left * 0.25\nright = right + dry * 0.5\nend');
  const foldOps=folded.prog.code;
  check(foldOps.filter(c=>c[0]==='BQ').length===2 && foldOps.filter(c=>c[0]==='KLAST').length===1 &&
    foldOps[0][0]==='BADD' && folded.sourceLines[0]===2 && folded.sourceLines[1]===2,
    'mono shares one filtered input and traces the downmix to its declaration');
  for (const other of [rr,l.map(x=>-x)]) {
    const js=MC.machine(folded.prog,sr).run(l,other,[]);
    const ref=await S.run(E.reference(folded,l,other,{sr}),quiet);
    const engine=call('microRun',folded.prog,l,other,[],sr);
    check(ref.ok && [js.L,js.R].every((ch,k)=>{
      const expected=JSON.parse(ref.out[k]);
      return ch.every((v,i)=>v===Math.fround(engine[k][i]) && Math.abs(v-expected[i])<1e-6 &&
        (other===rr?Math.abs(js.R[i]-6*js.L[i])<1e-6:v===0));
    }),'mono averages before filtering, cancels opposite inputs and allows separate stereo outputs');
  }
  for (const [body,at] of [['mono(1)',2],['left = mono()',2],['mono()\nmono()',3],
    ['highpass(100,1)\nmono()',3],['if left > 0\n  mono()\nend',3]]) {
    let error;
    try { E.from('effect BAD\n'+body+'\nend'); } catch(e) { error=e; }
    check(error?.line===at && /mono\(\)/.test(error.message),'mono diagnostic for '+body.split('\n')[0]);
  }
  const partials=E.from('effect LENS\nknob F\nscope partials F\ncontrol F "Pitch" exp 110 440 "Hz"\nend');
  check(partials.face.partialKnob===0,'partial spectrum can use a frequency control declared later');
  for (const [text,at] of [['scope partials Y',3],['scope partials X',3],
    ['scope 100 ms\nscope partials X',4],['scope partials X\nscope 100 ms',4]]) {
    let error;
    try { E.from('effect LENS\nknob X\n'+text+'\nend'); } catch(e) { error=e; }
    check(error?.line===at,'partial spectrum requires one view and a tuned control');
  }
  const reads=E.from(['effect TRACE','knob GAIN','knob SPARE','control GAIN "Gain" linear 0 100 "%"',
    '# GAIN is only mentioned here','for x in stereo','  x = x * scaled(GAIN)','end','left = left * GAIN * GAIN','end'].join('\n'));
  check(JSON.stringify(reads.knobUses)==='[[7,9],[]]' && reads.knobLines.join(',')==='2,3',
    'effect knob links deduplicate stereo and repeated reads, skipping labels and comments');
  const scoped=E.from('effect LENS\nscope 160 ms\nleft = left * 0.5\nend');
  check(scoped.face.scopeMs===160 && JSON.stringify(scoped.prog.code)===
    JSON.stringify(E.from('effect LENS\nleft = left * 0.5\nend').prog.code),'scope only affects the preview');
  for (const [text,at] of [['scope spectrum 0 Hz',2],['scope spectrum 16001 Hz',2],
    ['scope spectrum 500 Hz\nscope bands',3],['scope stereo\nscope spectrum 5000 Hz',3],['scope 0 ms',2],['scope 1501 ms',2],['scope 1.5 ms',2],
    ['scope 100 ms\nscope 200 ms',3],['left = right\nscope 5 ms',3]]) {
    let error;
    try { E.from('effect LENS\n'+text+'\nend'); } catch(e) { error=e; }
    check(error?.line===at,'invalid scope declaration points at line '+at);
  }
  const nestedDelay=['effect PAIR','line a = 0.01','line b = 0.01',
    'def stepDelay(d, x)','  let y = tapSamples(d, 1)','  write(d, x)','  return y','end',
    'def send(d, x)','  return stepDelay(d, x)','end','left = send(a, left)'];
  const pair=E.from([...nestedDelay,'right = send(b, right)','end'].join('\n'));
  const pairJS=MC.machine(pair.prog,sr).run(l,rr,[]), pairEngine=call('microRun',pair.prog,l,rr,[],sr);
  const pairRef=await S.run(E.reference(pair,l,rr,{sr}),quiet);
  check(pairRef.ok && [l,rr].every((samples,k)=>{
    const ref=JSON.parse(pairRef.out[k]);
    return samples.every((_,i)=>{
      const want=i?Math.fround(samples[i-1]):0;
      return want===(k?pairJS.R:pairJS.L)[i] && want===Math.fround(pairEngine[k][i]) && want===Math.fround(ref[i]);
    });
  }),'nested line arguments retain independent channel histories');
  for (const [stmt,at,msg] of [['right = send(a, right)',13,/already written on line 12/],
    ['if left > 0\n  right = send(b, right)\nend',14,/OUTSIDE AN IF/i],
    ['if left > 0 and send(b, right) > 0\n  right = 0\nend',13,/SHORT-CIRCUIT/i],
    ['if left > 0 or send(b, right) > 0\n  right = 0\nend',13,/SHORT-CIRCUIT/i]]) {
    let failure;
    try { E.from([...nestedDelay,stmt,'end'].join('\n')); } catch(e) { failure=e; }
    check(failure?.line===at && msg.test(failure.message),'delay write diagnostic on caller line '+at+' for '+stmt.split('\n')[0]);
  }
  for (const mode of ['svfLow','svfBand','svfHigh','svfNotch']) {
    for (const feedback of [false,true]) {
      const r=E.from(['effect SWEEP',...(feedback?['state last = 0']:[]),
        'let hz = 1500 + right * 500','let res = abs(right)',
        'let wet = '+mode+'(left'+(feedback?' + last * 0.1':'')+', hz, res)',
        ...(feedback?['last = wet']:[]),'left = wet','end'].join('\n'));
      const x=inL.slice(0,151), y=inR.slice(0,151);
      const ref=await S.run(E.reference(r,x,y,{sr}),quiet);
      const expected=ref.ok?JSON.parse(ref.out[0]):[];
      const js=MC.machine(r.prog,sr).run(x,y,[]), engine=call('microRun',r.prog,x,y,[],sr);
      const rows=MC.instructionRows(r.prog), stage=rows.find(row=>row.op==='BSVF');
      check(ref.ok && rows.some(row=>row.op==='SAMPLE')===feedback && stage?.sources.length>=2 &&
        js.L.every((v,i)=>Math.abs(v-expected[i])<1e-6 && v===Math.fround(engine[0][i]) && js.R[i]===y[i]),
        mode+' follows two audio inputs in '+(feedback?'feedback':'blocks')+' and traces both controls '+(ref.error||''));
    }
  }
  for (const [body,line] of [['let wet = svfLow(left, 100)',2],['left = svfBand(left, 900, 0.3)',2],
      ['if left > 0\nlet x = svfNotch(right, 500, 0.5)\nend',3]]) {
    let failure;
    try { E.from('effect BAD\n'+body+'\nend'); } catch(e) { failure=e; }
    check(failure?.line===line && /resonance/.test(failure.message),'sweep diagnostic on line '+line);
  }
  {
    const r=E.from('effect START\nknob OFFSET = 0\nlet p = phaseFrom(0, OFFSET - 0.5)\nleft = p\nright = p\nend');
    const machine=MC.machine(r.prog,sr), input=Array(91).fill(0);
    check([25,100,0].every(n=>machine.run(input,input,[n]).L.every(x=>x===0.75)),
      'phaseFrom wraps a negative initial phase and keeps it when the control moves');
  }
  {
    const r=E.from('effect CLOCKS\nleft = songPhase(1)\nright = beatPhase(1)\nend');
    const z=Array(137).fill(0), inc=8/sr;
    for (const running of [false,true]) {
      const pos=running ? -64*inc : 0;
      const js=MC.machine(r.prog,sr,{running}).run(z,z,[],120,pos,inc);
      const engine=call('microRun',r.prog,z,z,[],sr,null,null,null,null,null,null,null,running,[120,pos,inc]);
      const ref=await S.run(E.reference(r,z,z,{sr,pos,running}),quiet);
      const expected=ref.ok && JSON.parse(ref.out[0]);
      check(ref.ok && js.L.every((v,i)=>v===Math.fround(engine[0][i]) &&
        v===Math.fround(expected[i]) && (running && i>=64 ? v===js.R[i] : v===-1 && js.R[i]>=0)),
        'songPhase and beatPhase keep separate clocks while '+(running?'crossing zero':'stopped'));
    }
  }
  const sync=E.from('effect SYNC\nknob SPAN = 50\nleft = cycle(SPAN)\nright = beatPhase(SPAN)\ndef cycle(period)\n  return beatPhase(period)\nend\nend');
  const clockCode=sync.prog.code, clockIndex=clockCode.findIndex(c=>c[0]==='BCLOCK');
  check(clockCode.filter(c=>c[0]==='BCLOCK').length===1 && clockIndex<clockCode.findIndex(c=>c[0]==='SAMPLE') &&
    sync.sourceLines[clockIndex]===6 && MC.verify(sync.prog).ok,'two channels share a clock, mapped to the helper that requested it');
  const timingRows=MC.instructionRows(sync.prog);
  check(timingRows[clockIndex].sources.includes(clockIndex-1) &&
    timingRows.some(row=>row.op==='KLAST' && row.sources.includes(clockIndex)),
    'the listing traces a sample back through BCLOCK to the period control');
  const timer=MC.machine(sync.prog,sr);
  for (const [pos,bpm,k] of [[7.94,120,50],[43.3,97,25],[1.9,150,0],[-0.05,143,75]]) {
    const inc=bpm/(15*sr), knobs=[k];
    const ref=await S.run(E.reference(sync,l,rr,{knobs,sr,bpm,pos}),quiet);
    const js=timer.run(l,rr,knobs,bpm,pos,inc);
    const wasm=call('microRun',sync.prog,l,rr,knobs,sr,null,null,null,null,null,null,null,1,[bpm,pos,inc]);
    const values=ref.ok?JSON.parse(ref.out[0]):[];
    check(ref.ok && js.L.every((v,i)=>{
      const cycles=(pos+i*inc)/(4*Math.max(1/16,k/100));
      return Math.abs(v-(cycles-Math.floor(cycles)))<1e-6 && v===js.R[i] &&
        Math.abs(values[i]-v)<1e-6 && v===Math.fround(wasm[0][i]) && v===Math.fround(wasm[1][i]);
    }),'beatPhase follows a seek to '+pos+' at '+bpm+' BPM across partial chunks '+(ref.error||''));
  }
  const periods=Array.from({length:9},(_,i)=>'left = left + beatPhase('+(i+1)+')');
  const multi=E.from(['effect MANY',...Array.from({length:119},(_,i)=>'state s'+i+' = 0'),...periods.slice(0,8),'end'].join('\n'));
  const reservedClocks=multi.prog.code.filter(c=>c[0]==='BCLOCK').flatMap(c=>[0,1,2,3].map(i=>c[3]+i));
  check(new Set(reservedClocks).size===32 && reservedClocks.every(r=>!MC.isInput(r) && r>=127) &&
    MC.verify(multi.prog).ok,'eight clocks avoid state and extended knob registers');
  for (const [body,msg] of [['beatPhase()',/one cycle/],['beatPhase(left)',/control/],['beatPhase(0)',/shortest/],[periods.join('\n'),/eight effect clocks/]]) {
    let err;
    try { E.from('effect BAD\n'+body+'\nend'); } catch(e) { err=e; }
    check(err?.line===body.split('\n').length+1 && msg.test(err.message),'clock mistake explained on the correct line: '+msg);
  }
  const tremoloSource = splRead('effects','tremolo');
  const face = E.from(tremoloSource).face;
  check(face.signal==='buzz' && JSON.stringify(E.from(tremoloSource.replace('signal buzz','signal hit')).prog.code)===
    JSON.stringify(E.from(tremoloSource).prog.code), 'the preview signal leaves DSP code unchanged');
  const timedHit=E.from(tremoloSource.replace('signal buzz','signal hit 8 beats'));
  check(timedHit.face.beats===8 && timedHit.face.signal==='hit' &&
    JSON.stringify(timedHit.prog.code)===JSON.stringify(E.from(tremoloSource).prog.code),
    'a preview duration follows the song without changing the DSP program');
  check(face.title === 'Tremolo' && face.meter && face.controls[0].scale === 'exp' && face.controls[1].unit === '%', 'effect panel reads the scale, unit and meter');
  const grouped = E.from(tremoloSource.replace(/  (control RATE.*)\n  (control DEPTH.*)/, '  group "Level"\n  $2\n  group "Time"\n  $1'));
  check(grouped.face.controls[1].group === 'Level' && grouped.face.controls[0].order === 1 &&
    JSON.stringify(grouped.prog.code) === JSON.stringify(E.from(tremoloSource).prog.code), 'effect groups reorder the panel without moving the signal inputs');
  const toggle = tremoloSource.replace(/control DEPTH.*/, 'switch DEPTH "Deep" "Full depth"').replace(/\n  (?:picture|handle) .*/g, ''); // (a handle moves a number, never a switch)
  check(E.from(toggle).face.controls[1].scale === 'switch' && JSON.stringify(E.from(toggle).prog.code) === JSON.stringify(E.from(tremoloSource).prog.code), 'switch leaves the DSP untouched');
  for (const invalid of [...['0 beats','17 beats','2 beats from beat 0','2 beats from beat -1','2.5 beats','3 bars'].map(t=>tremoloSource.replace('signal buzz','signal hit '+t)),
    tremoloSource.replace('signal buzz','signal noise'), tremoloSource.replace('signal buzz','signal buzz\n  signal hit'),
    tremoloSource.replace('exp 0.5', 'exp 0'), tremoloSource.replace('control RATE', 'control UNKNOWN')]) {
    let refused = false;
    try { E.from(invalid); } catch { refused = true; }
    check(refused, 'reject invalid faceplate controls');
  }
  const trace = E.from('# header\neffect TRACE\n  knob LEVEL = 50\n  let g = LEVEL + 1\n  left = scale(left, g)\n  def scale(x, gain)\n    return x * gain\n  end\nend');
  const traced = op => trace.prog.code.flatMap(([name],i)=>name===op ? [trace.sourceLines[i]] : []);
  check(trace.sourceLines.length === trace.prog.code.length && !('sourceLines' in trace.prog) &&
    traced('KADDI').includes(4) && traced('BMULK').includes(7) && trace.prog.code.findIndex(c=>c[0]==='BMULK')>trace.prog.code.findIndex(c=>c[0]==='END') && traced('SAMPLE')[0]===0 && traced('END')[0]===0,
    'source lines follow chunk scheduling and inlined returns, outside the stored program');
  const stores = E.from('effect STORE\n  state n = 0\n  n = 2\n  left = 0\nend');
  check(stores.prog.code.every(([op,r],i)=>op==='KSET' ? stores.sourceLines[i]===(r===8 ? 3 : 4)
    : op!=='BK' || stores.sourceLines[i]===(r===2 ? 4 : 0)), 'folded state and output stores retain their assignment lines');
  const prog = f => E.from(splRead('effects',f)).prog;
  const SR = 48000, sine = hz => Float32Array.from({ length: 9600 }, (_, i) => 0.5 * Math.sin(2 * Math.PI * hz * i / SR));
  const rms = (y, from = 4800) => { let a = 0; for (let i = from; i < y.length; ++i) a += y[i] * y[i]; return Math.sqrt(a / (y.length - from)); };
  const steady = new Float32Array(SR).fill(1), tremolo = prog('tremolo');
  const pulse = MC.machine(tremolo, SR).run(steady, steady, [50, 100], 120, 0, 8/SR);
  const dry = MC.machine(tremolo, SR).run(steady, steady, [100, 0], 120, 0, 8/SR);
  check(pulse.L[0] > 0.99 && pulse.L[12000] < 0.01 && pulse.L[24000] > 0.99 &&
    pulse.L.every((x,i) => x === pulse.R[i]) && dry.L.every(x => x === 1),
    'TREMOLO: one cycle per beat, stereo linked, zero depth leaves the signal alone');
  const string = prog('string');
  const resonance = (hz, tune, note=-1, follow=0) => {
    const signal = sine(hz);
    const out = MC.machine(string, SR, {note}).run(signal, new Float32Array(signal.length), [tune, 85, 100, follow]);
    return out.R.every(x => x === 0) ? rms(out.L) : NaN;
  };
  check(resonance(220, 50) > 8 * resonance(330, 50) && resonance(440, 100) > 8 * resonance(220, 100),
    'SECOND STRING: follows the selected fundamental and keeps the opposite channel silent');
  check(resonance(440,50,69,100)===resonance(440,100) &&
    resonance(220,50,69,0)===resonance(220,50,-1,100) &&
    resonance(440,50,69,100)>8*resonance(220,50,69,100),
    'Second String follows A4 at 440 Hz and returns to 220 Hz with Follow off or no note');
  const lp = prog('lowpass'), at = (hz, k) => rms(MC.machine(lp, SR).run(sine(hz), sine(hz), k).L) / rms(sine(hz));
  check(at(100, [40, 0]) > 0.9 && at(5000, [40, 0]) < 0.1 && at(317, [40, 100]) > at(317, [40, 0]) * 3, 'LOWPASS: 100 Hz through, 5 kHz stopped (at ' + at(5000, [40, 0]).toFixed(3) + '), RES rings at its corner');
  const fo = MC.machine(prog('folder'), SR).run(sine(220).map(x => 2 * x), sine(220), [100, 50, 100]);
  check(fo.L.every(x => Math.abs(x) <= 1 + 1e-6) && Math.max(...fo.L) > 0.9, 'FOLDER: a loud wave folded back inside -1 to 1');
  const imp = new Float32Array(SR); imp[0] = 1;
  const ec = MC.machine(prog('echo'), SR).run(imp, imp, [0, 0, 100, 100], 120), first = ec.L.findIndex((x, i) => i > 0 && Math.abs(x) > 0.5);
  check(first === 6000, 'ECHO: a sixteenth at 120 BPM later, the click again (' + first + ' samples)');
  // knobs past four: P5.. read from K128 on
  const many = E.from('effect MANY\n' + Array.from({ length: 16 }, (_, i) => '  knob K' + (i + 1) + ' = ' + (i * 6)).join('\n') + '\n  left = K16\n  right = K5\nend').prog;
  const mo = MC.machine(many, SR).run(new Float32Array(64), new Float32Array(64), many.defaults);
  check(many.knobs.length === 16 && mo.L[10] === Math.fround(0.9) && mo.R[10] === Math.fround(0.24), 'sixteen knobs: K16 and K5 read as the insert sets them');
  // through SPL itself: an effect block among the script's lines, its own IFs and REPEATs ending inside it
  const pr = S.parse('# a gain, written out\neffect GAIN\n  knob G = 50\n  for i in 0..2\n    if i == 1\n      left = left * G\n    end\n  end\nend\nsay 1');
  const call1 = pr.ok && pr.prog[0].e;
  check(pr.ok && pr.uses.includes('effects') && call1.f === 'effect_build' && call1.args[0].args[0].v.spl.startsWith('# a gain, written out\neffect GAIN') && pr.prog[1].k === 'say',
    'an effect block in a script: its own ENDs inside it, built by the effects library, its comments kept');
  const bad = [
    ['effect X\n  left = "A"\nend', 2, 'An effect is numbers only'], ['effect X\n  song.bpm value=1\nend', 2, 'Not in an effect: a command'], ['effect X\n  left = y\nend', 2, 'There is no name y'],
    ['effect X\n  line d = 1\n  if left > 0\n    write(d, left)\n  end\nend', 4, 'Write a line outside an if or a short-circuit'], ['effect X\n  left = tap(q, 1)\nend', 2, 'TAP(LINE, SECONDS): a line of the effect\'s'],
    ['effect X\n  left = 1\n  knob A = 2\nend', 3, 'The knobs, lines and states come first'], ['effect X\n  repeat left\n  end\nend', 2, 'Repeat in an effect: a number, 0 to 64 (it is'], ['effect X\n  left = atan2(1, left)\nend', 2, 'There is no atan2 in an effect'],
    ['effect X\n  left = (left > 0) + 1\nend', 2, '+ wants numbers'], ['effect X\n  knob A = 200\nend', 2, 'A knob starts at 0 to 100'], ['effect X\n  line d = 30\nend', 1, 'Lines of 25.6 seconds in all at most'],
    ['effect X\n  knob sr = 2\nend', 2, 'sr is a word of SPL\'s: another name'], ['effect X\n  knob A\n  A = 1\nend', 3, 'A is a knob: not set'], ['effect X\n  line d = 1\n  write(d, 1)\n  write(d, 2)\nend', 4, 'ONCE A SAMPLE'],
    ['effect X\n  left = left / 0\nend', 2, 'This divides by 0'], ['effect X\n  left = f(1)\n  def f(a)\n    let b = a\n  end\nend', 3, 'A function of an effect ends in return and a'],
  ];
  for (const [src, line, want] of bad) {
    let e = null; try { E.from(src); } catch (x) { e = x; }
    const pe = S.parse(src);
    check(!!e && e.line === line && e.message.includes(want) && !pe.ok && pe.line === line, JSON.stringify(src).slice(0, 44) + ': line ' + line + ', ' + want + ' (' + (e ? e.line + ': ' + e.message : 'none') + ')');
  }
  // what the language means, worked out the same: IF chosen per sample, a comparison's names, %, round, sign, a DEF
  const odd = E.from('effect ODD\n  state n = 0\n  knob A = 30\n  n = n + 1\n  let t = 0\n  if n % 3 == 0 and not (left < 0)\n    t = round(left * 7) / 7\n  else\n    t = sign(left) * abs(sqrt(abs(left))) + max(A, left, -1)\n  end\n  left = t + f(left, A)\n  right = clamp(right * 4, -1, cos(A))\n  def f(a, b)\n    return pow(abs(a), b) - floor(a * 3) % 2 + ceil(log2(1 + abs(a)) * exp(b) - log(2 + a))\n  end\nend');
  const ro = await S.run(E.reference(odd, inL, inR, { knobs: [30], sr }), quiet), oo = MC.machine(odd.prog, sr).run(Float32Array.from(inL), Float32Array.from(inR), [30], 120);
  const L2 = ro.ok ? JSON.parse(ro.out[0]) : [], R2 = ro.ok ? JSON.parse(ro.out[1]) : [];
  let w2 = 0; for (let i = 0; i < N && ro.ok; ++i) w2 = Math.max(w2, Math.abs(oo.L[i] - L2[i]) / Math.max(1, Math.abs(L2[i])), Math.abs(oo.R[i] - R2[i]));
  check(ro.ok && w2 < 1e-5, 'IF, AND, NOT, %, ROUND, SIGN, SQRT, MAX of three, CLAMP, COS, POW, LOG2, EXP, LOG and a DEF: the program as the script, sample for sample (worst ' + w2.toExponential(1) + (ro.ok ? '' : ', ' + ro.error) + ')');
  // 74.1, 74.2: lines at a faster rate, and copies that each keep their own. The program, the engine and the script agree.
  const one = 'def one(x, hz)\n  state y = 0\n  y = y + (1 - exp(-6.28 * hz / sr)) * (x - y)\n  return y\nend\n';
  const comb = 'def comb(x, hz, fb)\n  line loop = 0.03\n  let y = tapSamples(loop, sr / hz)\n  write(loop, x + y * fb)\n  return y\nend\n';
  const held = async (what, body, late, want = () => true) => {
    let made, worst = 0, same = true, why = '';
    try { made = E.from('effect T\n' + body + '\nend'); } catch (e) { check(false, what + ': line ' + e.line + ', ' + e.message); return null; }
    const v = MC.verify(made.prog);
    for (const knobs of [made.prog.defaults, made.prog.defaults.map(() => 100)]) {
      const x = Float32Array.from(inL), y = Float32Array.from(inR), js = MC.machine(made.prog, sr).run(x, y, knobs, 120, 0, 8 / sr);
      const w = call('microRun', made.prog, inL, inR, knobs, sr, null, null, null, null, null, null, null, null, [120, 0, 8 / sr]);
      if (!w || !js.L.every((q, i) => q === Math.fround(w[0][i]) && js.R[i] === Math.fround(w[1][i]))) same = false;
      const ref = await S.run(E.reference(made, inL, inR, { knobs, sr }), quiet);
      if (!ref.ok) { why = ref.line + ' ' + ref.error; worst = 1; break; }
      const [L, R] = ref.out.slice(0, 2).map(q => JSON.parse(q)); js.L.forEach((q, i) => { worst = Math.max(worst, Math.abs(q - L[i]), Math.abs(js.R[i] - R[i])); });
    }
    check(v.ok && same && worst < 1e-6 && (made.prog.late?.samples || 0) === late && want(made), what + ': the engine to the bit, the script to ' + worst.toExponential(1) + ', ' + (made.prog.late?.samples || 0) + ' samples late ' + why);
    return made;
  };
  for (const [rate, late] of [[2, 3], [4, 5], [8, 6]])
    await held('OVERSAMPLE ' + rate + ' round a loop with a state', 'knob C = 60\nlet dry = left\noversample ' + rate + '\n  state a = 0\n  a = a + (1 - exp(-6.28 * 1000 * (C + 0.1) / sr)) * (saturate(left * 3 - a) - a)\n  left = a\nend\nleft = left + dry * 0.5', late,
      m => m.prog.code.filter(c => c[0] === 'BUP').length === 1 && MC.verify(m.prog).cost > 2 * [12, 36, 84][Math.log2(rate) - 1]);
  await held('filters, followers and copies inside a faster block', one + 'oversample 4\n  let w = svfHigh(saturate(left * 5), 500, 0.3)\n  let e = follow(abs(w), 3, 30)\n  let s = 0\n  for i in 0..3\n    s = s + one(w, 300 * (i + 1))\n  end\n  left = s * e\nend\nright = one(right, 300)', 5);
  await held('two blocks, one after the other', 'oversample 2\n  left = saturate(left * 3)\nend\nleft = left * 0.5 + right * 0.1\noversample 8\n  left = saturate(left * 3)\nend', 9);
  await held('two blocks side by side', 'oversample 4\n  left = saturate(left * 3)\nend\noversample 4\n  right = saturate(right * 3)\nend', 5);
  await held('OVERSAMPLE for each side of a stereo loop', 'for x in stereo\n  oversample 4\n    state z = 0\n    z = z + 0.2 * (x - z)\n    x = softLimit(z * 5)\n  end\nend', 5);
  await held('a delay round a faster block, read with blockTap', 'line e = 0.2\nlet y = blockTap(e, 700)\nlet m = left + y * 0.6\noversample 4\n  m = saturate(m * 1.5)\nend\nwrite(e, m)\nleft = left + y', 0);
  await held('a function keeps its own at each call, one inside another, in an IF and after AND', one + 'def two(x)\n  state z = 0.1\n  z = z + 0.2 * (one(x, 500) - z)\n  return z\nend\nlet s = two(left)\nif left > 0 and one(right, 900) > 0\n  s = s + two(right)\nend\nleft = s\nright = one(one(right, 300), 600)', 0);
  await held('copies in a REPEAT, each with a line, a filter and its place across the sound', 'knob D = 20\n' + comb + 'let a = 0\nlet b = 0\nfor i in 0..4\n  let y = comb(left, 200 * exp2((i - 1.5) * D * 0.1), 0.7)\n  let r = bandpass(y, 300 * (i + 1), 4)\n  a = a + r * cosTurns(i / 12)\n  b = b + r * sinTurns(i / 12)\nend\nleft = a\nright = b', 0, m => m.prog.lines.length === 4);
  await held('copies start where their number says', 'let s = 0\nfor i in 0..4\n  state p = i / 4\n  p = p + (200 + i) / sr\n  p = p - floor(p)\n  s = s + p * 2 - 1\nend\nleft = s * 0.1', 0);
  { // the copies are what typing them out makes
    const typed = E.from('effect A\nstate a = 0\nstate b = 0\na = a + 0.1 * (left - a)\nb = b + 0.2 * (left - b)\nleft = 0 + a + b\nend'), made = E.from('effect A\ndef low(x, g)\n  state y = 0\n  y = y + g * (x - y)\n  return y\nend\nlet s = 0\nfor i in 0..2\n  s = s + low(left, 0.1 * (i + 1))\nend\nleft = s\nend');
    const [t, m] = [typed, made].map(e => MC.machine(e.prog, sr).run(Float32Array.from(inL), Float32Array.from(inR), [], 120).L);
    check(t.every((q, i) => q === m[i]) && MC.verify(typed.prog).cost === MC.verify(made.prog).cost, 'two copies of a function sound as the two typed out, at the same cost');
  }
  for (const [body, line, want] of [
    ['oversample 3\nleft = left\nend', 2, 'oversample 2, oversample 4'], ['oversample 2\nleft = saturate(left)\noversample 2\nleft = left * 2\nend\nend', 4, 'already runs faster'],
    ['if left > 0\noversample 2\nleft = saturate(left)\nend\nend', 3, 'top level'], ['state fb = 0\nleft = left + fb * 0.5\noversample 2\nleft = saturate(left)\nend\nfb = left', 4, 'comes back into it'],
    ['line d = 0.1\noversample 2\nleft = tap(d, 0.05)\nend\nwrite(d, left)', 4, "song's rate"], ['state z = 0\noversample 2\nz = z * 0.5 + left\nleft = z\nend\nright = right + z', 7, 'Copy it there'],
    ['oversample 2\nlet a = left * 2\nend', 2, 'Nothing leaves'], ['def f(x)\nlet y = x\nstate z = 0\nz = y\nreturn z\nend\nleft = f(left)', 4, 'before its other lines'],
    ['def f(x)\nstate z = x\nz = x\nreturn z\nend\nleft = f(left)', 3, 'Use a number or a control'], ['def f(x)\nstate z\nreturn x\nend\nleft = f(left)', 3, 'where it starts'],
    [comb + 'let s = 0\nrepeat 9\ns = s + comb(left, 200, 0)\nend\nleft = s', 10, 'eight delay lines'],
  ]) {
    let e = null; try { E.from('effect X\n' + body + '\nend'); } catch (x) { e = x; }
    check(!!e && e.line === line && e.message.includes(want), 'said at line ' + line + ': ' + (e ? e.line + ', ' + e.message : 'nothing'));
  }
  { // a drawing: an empty table that a command fills, and a line of it that is read
    const { prog } = E.from('effect T\ndrawing HAND = 4\nleft = left * drawn(HAND, 2, 0.25)\nend');
    check(prog.tables?.length === 1 && prog.code.some(c => c[0] === 'TREAD'), 'a drawing is a table of the program, read by TREAD');
    for (const [body, line, want] of [['drawing HAND = 0', 2, '1 to 16'], ['drawing A = 1\ndrawing B = 1\ndrawing C = 1\ndrawing D = 1\ndrawing E = 1', 6, 'four drawings'],
      ['drawing HAND = 2\nleft = drawn(HAND, 2, 0)', 3, 'number of one of its lines'], ['drawing HAND = 2\nleft = HAND', 3, 'Read a drawing with']]) {
      let e = null; try { E.from('effect T\n' + body + '\nend'); } catch (x) { e = x; }
      check(!!e && e.line === line && e.message.includes(want), 'a drawing, line ' + line + ': ' + (e ? e.line + ', ' + e.message : 'nothing'));
    }
  }
  { // a script holding such an effect still finds its END
    const p = S.parse('effect T\n  oversample 2\n    left = saturate(left)\n  end\nend\nsay 1');
    check(p.ok && p.prog.length === 2 && p.prog[1].k === 'say', 'an OVERSAMPLE block ends inside its effect');
  }
  // 74.3: the path drawn from the script
  {
    const P3 = ctx2.window.S88Path, src = splRead('effects', 'eight-strings'), g = P3.graph(E.from(src, true)), rows = src.split('\n'), box = t => g.boxes.find(b => b.line && rows[b.line - 1].includes(t));
    const [y, a, out] = [box('let y = string('), box('a = a + y'), g.boxes.at(-1)], left = box('left = left + (sat');
    check(y?.op === 'string' && y.knobs.join() === 'TUNE,DETUNE,RING,TONE' && left?.op === 'saturate' && g.groups.map(q => q.label).join() === 'REPEAT 8,OVERSAMPLE 4' && !box('let push') &&
      [[y, a], [a, left], [left, out]].every(([p, q]) => g.wires.some(w => w.from === p.id && w.to === q.id && !w.back)), 'EIGHT STRINGS as a path: a box a line, its knobs on it, the settings folded away');
    const loop = P3.graph(E.from('effect T\nline d = 0.1\nstate z = 0\nlet y = tap(d, 0.05)\nz = z + 0.1 * (y - z)\nwrite(d, left + z * 0.5)\nleft = y\nend'));
    check(loop.wires.some(w => w.back && loop.boxes[w.from].op === 'write' && loop.boxes[w.to].op === 'tap') && loop.boxes.find(b => b.name === 'z').keeps, 'a delay\'s way back, and a line that keeps its last value');
    let faults = 0, drawn = 0;
    for (const f of splNames('effects')) { let r; try { r = E.from(splRead('effects', f), true); } catch { continue; } // (a patch, not a block)
      const l = P3.layout(P3.graph(r), 220); ++drawn;
      for (const b of l.boxes) { if (b.x < 0 || b.x + b.w > 220) ++faults; for (const c of l.boxes) if (c.id > b.id && c.x < b.x + b.w && b.x < c.x + c.w && c.y < b.y + b.h && b.y < c.y + c.h) ++faults; }
      for (const w of l.wires) for (let i = 1; i < w.points.length; ++i) { const [p, q] = [w.points[i - 1], w.points[i]];
        for (const b of l.boxes) if (Math.max(p[0], q[0]) > b.x && Math.min(p[0], q[0]) < b.x + b.w && Math.max(p[1], q[1]) > b.y && Math.min(p[1], q[1]) < b.y + b.h) ++faults; }
    }
    check(drawn > 40 && !faults, drawn + ' effects drawn in a column: no box over another, no wire through one');
  }
}
process.exit(failures ? 1 : 0);
