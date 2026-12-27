// Mangles written in SPL (docs/STELLATE88.md 55): the `mangle NAME ... end` block (ui/os/core/spl-mangle.js, S88Mangle)
// and the scripts in ui/spl/mangles. Each of the seven the machine opens as designs, written as formulas, compiles to
// the very program the machine's own graph does; a design written back as a block (text) reads to the same program;
// each mistake is said at its line; and through the browser's engine (ui/s88engine.wasm) each plays, for a bar of ACID
// JAM, the notes the factory's own mangle plays wherever that one throws no dice.
//   node tests/mangle.test.mjs
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { banks } from './banks.mjs';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), ui = f => join(root, 'ui', f);
const engine = resolve(process.env.S88_ENGINE_DIR || ui(''), 's88engine');
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const ctx = vm.createContext({ console }); ctx.window = ctx;
for (const f of ['micro.js', 'micro-note.js', 'spl.js', 'spl-mangle.js']) vm.runInContext(readFileSync(ui('os/core/' + f), 'utf8'), ctx);
const NT = ctx.S88Note, P = ctx.S88Spl, MG = ctx.S88Mangle;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// a script's block, as SPL reads it: the call of mangle_build it becomes, and its graph compiled
const blockOf = src => {
  const r = P.parse(src); if (!r.ok) return { error: r.error, line: r.line };
  const s = r.prog.find(x => x.k === 'expr' && x.e.f === 'mangle_build'); if (!s) return { error: 'NO MANGLE', line: 0 };
  const name = s.e.args[0].args[0].v, g = s.e.args[1].args[0].v;
  const graph = { knobs: g.knobs, defaults: g.starts, nodes: g.nodes.map(([id, type, x, y, p]) => ({ id, type, x, y, p })), wires: g.wires.map(([from, to, inp]) => ({ from, out: 'v', to, in: inp })) };
  return { name, about: g.about, makes: g.makes, graph, uses: r.uses, c: NT.compile(graph, name) };
};
const files = readdirSync(ui('spl/mangles')).filter(f => f.endsWith('.spl')).sort();
const made = Object.fromEntries(files.map(f => [f.replace(/\.spl$/, ''), blockOf(readFileSync(ui('spl/mangles/' + f), 'utf8'))]));
check(Object.values(made).every(b => !b.error && b.c.ok && same(b.uses, ['mangles'])), files.length + ' mangles in ui/spl/mangles, each a block that compiles: ' + Object.entries(made).map(([k, b]) => k + (b.error ? ' LINE ' + b.line + ': ' + b.error : b.c.ok ? ' ' + b.c.prog.kind + ' ' + b.c.prog.nm.length : ' ' + b.c.error)).join(', '));

// A user program sees the track's octave and the semitones of a fifth.
{
  const o = { per: 31, over: (_, n) => Math.round(n * 31 / 12) };
  const play = (name, n, k1, k2) => NT.run(made[name].c.prog, [n, 100, 0, 12, 0, 1, 0, 16, 29, 0, k1, k2], 1, 29, [0, 5, 10, 13, 18, 23, 28], { root: 29, tones: [0, 10, 18] }, o)[0];
  check(play('octave', 60, 100, 1) === 91 && play('answer', 78, 0, 4) === 91, 'OCTAVE and the tonal ANSWER in 31 equal');
}
// the seven the machine opens as designs: written as formulas, the same program, knobs, starts and words
for (const [k, o] of Object.entries(NT.OWN)) {
  const b = made[k.toLowerCase()], own = NT.compile(o.graph, k);
  check(!!b && !b.error && same(b.c.prog, own.prog) && same([b.graph.knobs, b.graph.defaults, b.about], [o.graph.knobs, o.defaults, o.about]) && b.makes === (own.prog.kind === 'GEN'),
    k + ' as formulas: the program the machine\'s own graph compiles to, step for step (' + own.prog.nm.length + ' steps), its knobs and where they start');
}
// a design written back as a block reads to the same program: the machine's own, and every script's
{
  const back = (graph, name, about) => { const t = MG.text(graph, name, about), b = blockOf(t.join('\n')); return b.error ? 'LINE ' + b.line + ': ' + b.error + '\n' + t.join('\n') : same(b.c.prog.nm, NT.compile(graph, name).prog.nm) && same(b.graph.knobs, graph.knobs) ? '' : 'ANOTHER PROGRAM\n' + t.join('\n'); };
  const bad = Object.entries(NT.OWN).map(([k, o]) => [k, back(Object.assign({}, o.graph, { defaults: o.defaults }), k, o.about)]).concat(Object.entries(made).map(([k, b]) => [k, back(b.graph, b.name, b.about)])).filter(x => x[1]);
  check(!bad.length, 'a design written back as a block (S88Mangle.text) reads to the same program: the machine\'s seven and the ' + files.length + ' scripts' + (bad.length ? ': ' + bad[0].join(' ') : ''));
  const t = MG.text(NT.OWN.THIN.graph, 'THIN', NT.OWN.THIN.about, NT.OWN.THIN.defaults);
  check(t[0] === 'mangle THIN' && t.includes('  knob CHANCE = 30') && t.includes('  note = pick(min(start % 48, dice(index) < CHANCE), -1, note)') && t[t.length - 1] === 'end', 'THIN, the patch, as its block: ' + t.slice(2).join(' / '));
}
// the words: what each operator and function becomes
{
  const g = src => { const b = blockOf('mangle X\n' + src + '\nend'); return b.error ? 'LINE ' + b.line + ': ' + b.error : b.graph.nodes.map(n => n.id + ':' + n.type + (Object.keys(n.p).length ? JSON.stringify(n.p) : '')).join(' ') + ' | ' + b.graph.wires.map(w => w.from + '>' + w.to + '.' + w.in).join(' '); };
  check(g('note = note + 12') === 'note:NOTE add:ADD{"b":12} out:OUT | note>add.a add>out.note', 'a number into an input is the node\'s setting, no node: ' + g('note = note + 12'));
  check(g('up = note + 12\nnote = up\nvel = 2 * 3 + 100 / 7 % 5') === 'note:NOTE up:ADD{"b":12} number:NUMBER{"v":10} out:OUT | note>up.a up>out.note number>out.vel', 'a name is its node\'s own; numbers alone are worked out, whole: ' + g('up = note + 12\nnote = up\nvel = 2 * 3 + 100 / 7 % 5'));
  check(g('note = pick(vel > 100, -note, snap(60))').startsWith('vel:VELOCITY less:LESS{"a":100} note:NOTE sub:SUB{"a":0} number:NUMBER{"v":60} snap:SNAP pick:PICK out:OUT'), '>, a minus before, a number into a node with no setting: ' + g('note = pick(vel > 100, -note, snap(60))'));
  check(g('note = pick(not(vel <= 64) , note, -1)').includes('less:LESS{"a":64} same:SAME{"b":0} same2:SAME{"b":0}'), '<= and not(): LESS turned round, then SAME 0');
  check(g('note = shift(note, -1) + (K2 + K2)').includes('shift:SHIFT{"n":-1} k2:SETTING{"k":1} add:ADD add2:ADD') && g('note = shift(note, -1) + (K2 + K2)').includes('k2>add.a k2>add.b'), 'SHIFT by a number; a knob read twice is one node');
}
// each mistake, at its line
{
  const fails = [
    ['mangle X\n  note = nope + 1\nend', 2, 'NO NAME NOPE'], ['mangle X\n  knob A = 1\n  note = bogus(note)\nend', 3, 'no function called bogus'], ['mangle X\n  note = note +\nend', 2, 'STOPS SHORT'],
    ['mangle X\n  note = note\n  knob A = 3\nend', 3, 'KNOBS COME BEFORE'], ['mangle X\n  knob A\n  knob B\n  knob C\n  knob D\n  knob E\nend', 6, 'FOUR KNOBS'], ['mangle X\n  knob A = 128\nend', 2, '0 TO 127'],
    ['mangle X\n  note = note\n  note = 3\nend', 3, 'SET TWICE'], ['mangle X\n  x = 1\n  x = 2\n note = x\nend', 3, 'SET TWICE'], ['mangle X\n  note = note * 0.5\nend', 2, 'WHOLE NUMBERS'],
    ['say 1\nmangle X\n  x = note\nend', 2, 'SETS WHAT THE NOTE BECOMES'], ['mangle X\n  note = 60', 1, 'mangle has no end'], ['mangle X makes\n  note = note + 1\nend', 2, 'NO NOTE GOING PAST'],
    ['mangle X\n  dice = 3\n  note = dice\nend', 2, 'ANOTHER NAME'], ['mangle X\n  note 60\nend', 2, 'NAME = FORMULA'], ['mangle X\n  note = pick(1, 2)\nend', 2, 'PICK TAKES 3'], ['mangle X\n  note = shift(note, vel)\nend', 2, 'SHIFT BY A NUMBER'],
    ['mangle X maybe\n  note = note\nend', 1, 'MANGLE NAME'],
    ['mangle X\n' + Array.from({ length: 12 }, (_, i) => '  v' + i + ' = dice(index, ' + i + ') * dice(bar, ' + i + ')').join('\n') + '\n  note = ' + Array.from({ length: 12 }, (_, i) => 'v' + i).join(' + ') + '\nend', 1, 'MORE THAN 48 STEPS'],
  ];
  const got = fails.map(([src]) => P.parse(src));
  const wrong = fails.filter(([, line, why], i) => got[i].ok || got[i].line !== line || !String(got[i].error).toLowerCase().includes(why.toLowerCase())).map(([src, line, why]) => { const r = P.parse(src); return JSON.stringify(src) + ' wanted ' + line + ' ' + why + ', got ' + r.line + ' ' + r.error; });
  check(!wrong.length, fails.length + ' mistakes, each at its line with why' + (wrong.length ? ': ' + wrong.join('; ') : ''));
  const r = P.parse('let mangle = 3\nmangle = mangle + 1\nsay mangle');
  check(r.ok && r.prog.length === 3, 'a name called mangle is still a name');
}

// ---- the engine: a bar of ACID JAM through each
const require = createRequire(import.meta.url);
const m = await require(engine + '.js')({ wasmBinary: readFileSync(engine + '.wasm'), print() {}, printErr() {} });
const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
m._s88_init(48000, 128); banks(m, S88Engine);
const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = m._s88_call(a, b); m._free(a); m._free(b); const t = r ? m.UTF8ToString(r) : ''; return t ? JSON.parse(t) : null; };
const base = JSON.parse(readFileSync(ui('songs/acid-jam.json'), 'utf8')), TR = 1; // (the ACID track: a line of ten notes in a bar of 16 steps)
base.tracks[TR].patterns[0].notes.forEach((n, i) => { if (i % 3 === 1) n.n += 1; }); // (some notes off the scale, for SCALE and DROP)
/** the notes of some bars of a track (the ACID track) with a mangle on its pattern: the factory's ({ type, p }), or a script's with its knobs */
const plays = (mangle, knobs, bars = 1, tr = TR) => {
  const s = JSON.parse(JSON.stringify(base)), b = typeof mangle === 'string' ? made[mangle] : null;
  s.micro = b ? [{ name: b.name, tool: 'MANGLER', graph: {}, code: [], kind: b.c.prog.kind, nm: b.c.prog.nm }] : [];
  s.tracks[tr].patterns[0].mangles = b ? [{ type: 'USER', on: 1, prog: 0, p: Object.fromEntries((knobs || b.graph.defaults).map((v, i) => ['k' + (i + 1), v])) }] : mangle ? [Object.assign({ on: 1 }, mangle)] : [];
  call('setSong', JSON.stringify(s));
  return (call('render', tr, 0, bars) || []).map(x => ({ s: Math.round(x.s * 12) / 12, n: x.n, v: x.v, l: x.l })).sort(order);
};
const order = (x, y) => x.s - y.s || x.n - y.n || x.v - y.v;
/** bar b of what was played, its notes' starts from the bar's */
const barOf = (l, b) => l.filter(x => x.s >= b * 16 && x.s < b * 16 + 16).map(x => Object.assign({}, x, { s: x.s - b * 16 }));
const line = plays(null), pitch = l => l.map(x => x.s + ':' + x.n).join(' ');
check(line.length === 10, 'the acid line\'s bar: ' + pitch(line));
// EUCLID: the factory's hits, step for step, in the first bar
{
  const sets = [[3, 8, 0], [5, 8, 1], [4, 16, 0], [7, 12, 2], [5, 16, 3], [2, 5, 0], [9, 16, 0]];
  const bad = sets.filter(([h, n, r]) => !same(plays('euclid', [h, n, r, 60]), plays({ type: 'EUCLID', p: { steps: n, hits: h, rot: r, note: 60, vel: 100, accent: 0, len: 1 } })));
  check(!bad.length, 'EUCLID: the factory\'s EUCLID, note for note, at ' + sets.map(x => x[0] + ' IN ' + x[1] + (x[2] ? ' TURNED ' + x[2] : '')).join(', ') + (bad.length ? ' (not at ' + JSON.stringify(bad) + ')' : ''));
}
check(same(plays('scale'), plays({ type: 'SCALE', p: { how: 0 } })) && !same(plays('scale'), line), 'SCALE: the factory\'s SCALE (SNAP), note for note: ' + pitch(plays('scale')));
check(same(plays('drop'), plays({ type: 'SCALE', p: { how: 1 } })) && plays('drop').length < line.length, 'DROP: the factory\'s SCALE (DROP), note for note: ' + plays('drop').length + ' of ' + line.length + ' left');
check(same(plays('thin', [100, 0, 0, 0]), plays({ type: 'THIN', p: { chance: 100, keep: 1 } })) && plays('thin', [100, 0, 0, 0]).length < line.length, 'THIN at 100: the factory\'s THIN at 100 keeping the beats, note for note: ' + pitch(plays('thin', [100, 0, 0, 0])));
check(same(plays('thin', [0, 0, 0, 0]), line), 'THIN at 0: the bar as it came');
check(same(plays('octave', [100, 1, 0, 0]), plays({ type: 'OCTAVE', p: { chance: 100, range: 1 } })) && same(plays('octave', [0, 1, 0, 0]), line), 'OCTAVE at 100 and at 0: the factory\'s OCTAVE, note for note');
{
  const mine = plays('velocity', [4, 120, 80, 0]), fac = plays({ type: 'VELOCITY', p: { curve: 0, every: 4, amount: 20, random: 0 } });
  check(mine.length === line.length && mine.every((x, i) => (x.v === 120) === (fac[i].v > line[i].v || line[i].s % 4 === 0) && (x.v === 120 || x.v === 80)) && mine.some(x => x.v === 120), 'VELOCITY: its accents on the notes the factory\'s VELOCITY accents (every fourth step)');
}
check(same(plays('humanize', [0, 0, 0, 0]), line) && same(plays('humanize', [24, 30, 0, 0]), plays('humanize', [24, 30, 0, 0])) && !same(plays('humanize', [24, 30, 0, 0]), line), 'HUMANIZE: at 0 the bar as it came; a bar played twice the same');
check(same(plays('acid'), plays('acid')) && plays('acid').length > line.length, 'ACID: a line added from the dice, the same each time the bar plays');
{
  // HARMONY VOICE beside the part itself: the factory's HARMONY (on the STAB: HARMONY is for a track of chords)
  const ST = 4, stab = plays(null, null, 2, ST);
  const both = stab.concat(plays('harmony-voice', [2, 0, 100, 0], 2, ST)).sort(order), fac = plays({ type: 'HARMONY', p: { interval: 5, chance: 100 } }, null, 2, ST);
  check(stab.length > 0 && fac.length === 2 * stab.length && same(both, fac), 'HARMONY VOICE (a third up) beside the STAB\'s ' + stab.length + ' notes: the factory\'s HARMONY at +3RD, note for note');
  const down = stab.concat(plays('harmony-voice', [0, 3, 100, 0], 2, ST)).sort(order);
  check(same(down, plays({ type: 'HARMONY', p: { interval: 3, chance: 100 } }, null, 2, ST)), 'and a fourth down: HARMONY at -4TH');
  check(!plays('harmony-voice', [2, 0, 0, 0], 2, ST).length, 'at CHANCE 0 it sings nothing');
}
{
  // CANON: the line DELAY steps later, an octave up (seven scale steps), on into the next bar
  const two = plays('scale', null, 2), can = plays('canon', [8, 7, 0, 0], 2), want = two.map(x => Object.assign({}, x, { s: x.s + 8, n: x.n + 12 })).filter(x => x.s < 32);
  const sung = plays('canon', [8, 7, 0, 0], 2).filter((x, i) => two[i].n === plays(null, null, 2)[i].n);
  check(can.length === want.length && sung.length > 0 && sung.every(x => want.some(y => same(x, y))), 'CANON at 8 steps and an octave: the line half a bar later, twelve semitones up: ' + pitch(can.slice(0, 4)));
  const fifth = plays('canon', null, 2), sn = plays('scale');
  check(!barOf(fifth, 0).length && barOf(fifth, 1).length === line.length && barOf(fifth, 1).every((x, i) => x.s === line[i].s && (line[i].n !== sn[i].n || [6, 7, 8].includes(x.n - line[i].n))), 'CANON as it starts (a bar later, a fifth up in the scale): the second bar is the first\'s line, a fifth above');
}
{
  // ANSWER: silent for a bar, then the subject a fifth up, its fifths a fourth up
  const ans = plays('answer', [1, 4, 0, 0], 2), sn = plays('scale'), up = barOf(ans, 1).map((x, i) => x.n - line[i].n);
  check(!barOf(ans, 0).length && up.length === line.length && up.every((d, i) => line[i].n !== sn[i].n || d === 7 || (d === 5 && (line[i].n - base.key) % 12 === 7)) && up.includes(5) && up.includes(7), 'ANSWER: a bar\'s wait, then the subject a fifth up, the chord\'s fifth answered a fourth up: ' + up.join(' '));
}
{
  // CALL: a bar as written, then a bar thinned to its first note and softer, then the call again
  const c = plays('call', [1, 100, 50, 0], 3), half = barOf(plays('call', [1, 50, 70, 0], 2), 1);
  check(same(barOf(c, 0), line) && barOf(c, 1).length === 1 && barOf(c, 1)[0].n === line[0].n && barOf(c, 1)[0].v === Math.trunc(line[0].v / 2) && same(barOf(c, 2), line), 'CALL at THIN 100: the call as written, the response its first note at half the velocity, then the call again');
  check(half.length > 1 && half.length < line.length && half.every(x => line.some(y => y.s === x.s && y.n === x.n && x.v === Math.trunc(y.v * 70 / 100))), 'CALL as it starts: the response ' + half.length + ' of the call\'s ' + line.length + ' notes, softer');
}

{
  // CASCADE: at a STEP of 14 the line again, softer; at 16 a third up. SWELL: louder over two bars, then again
  const c = plays('cascade', [2, 2, 14, 50]), up = plays('cascade', [1, 16, 16, 0], 2), first = line[0], on = plays('scale')[0].n === first.n;
  check(on && c.some(x => x.s === first.s + 2 && x.n === first.n && x.v === Math.trunc(first.v / 2)) && barOf(up, 0).length === line.length && barOf(up, 1).length === 2 * line.length && barOf(up, 1).some(x => x.s === first.s && [3, 4].includes(x.n - first.n)), 'CASCADE: each note again two steps later and half as loud; with a STEP of 16 a third up, a bar later');
  const w = plays('swell', [20, 120, 2, 0], 3);
  check(w.every(x => x.v === 20 + Math.trunc(100 * Math.trunc((x.s % 32) * 1000 / 32) / 1000)) && same(barOf(w, 2), barOf(w, 0)), 'SWELL over two bars: 20 rising to 120, then from 20 again: ' + w.map(x => x.v).join(' '));
}

// ---- the five the machine plays as written in SPL (55): CHORD, HARMONY, ROLL, ECHO and SPLIT
{
  const { files, PORTS } = await import('../tools/mangle_progs.mjs');
  const stale = files().filter(([f, t]) => readFileSync(f, 'utf8') !== t).map(([f]) => f.replace(root + '/', ''));
  check(!stale.length, 'src/stellate88/MangleProgs.h and S88Note.PORTS are the five scripts compiled (node tools/mangle_progs.mjs)' + (stale.length ? ': STALE ' + stale.join(' ') : ''));
  check(PORTS.every(([k]) => NT.PORTS[k] && made[k.toLowerCase()] && same(NT.compile(NT.PORTS[k].graph, k).prog.nm, made[k.toLowerCase()].c.prog.nm) && made[k.toLowerCase()].c.prog.nm.length <= NT.MAX),
    'each opens from OPEN THE MACHINE\'S as its script makes it: ' + PORTS.map(([k]) => k + ' ' + (made[k.toLowerCase()] ? made[k.toLowerCase()].c.prog.nm.length : '?')).join(', ') + ' steps of ' + NT.MAX);
  // the factory's mangle and its script forked as a USER design: note for note over random patterns and settings
  const PAR = { CHORD: ['kind', 'inversion', 'spread'], HARMONY: ['interval', 'chance'], ROLL: ['chance', 'count', 'decay'], ECHO: ['time', 'repeats', 'decay', 'pitch'], SPLIT: ['how', 'count', 'shape', 'gate'] };
  const RANGE = { CHORD: [[0, 7], [0, 3], [0, 2]], HARMONY: [[0, 9], [0, 100]], ROLL: [[0, 100], [2, 8], [0, 100]], ECHO: [[0, 8], [1, 8], [0, 100], [-12, 12]], SPLIT: [[0, 1], [2, 8], [0, 3], [10, 100]] };
  let seed = 55;
  const rnd = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };
  const exact = (tr, mangle, knobs, notes, bars = 2, div) => {
    const s = JSON.parse(JSON.stringify(base)), b = typeof mangle === 'string' ? made[mangle] : null;
    if (div != null) s.tracks[tr].div = div;
    s.micro = b ? [{ name: b.name, tool: 'MANGLER', graph: {}, code: [], kind: b.c.prog.kind, nm: b.c.prog.nm }] : [];
    const pat = s.tracks[tr].patterns[0]; pat.notes = notes; pat.len = 16;
    pat.mangles = b ? [{ type: 'USER', on: 1, prog: 0, p: Object.fromEntries(knobs.map((v, i) => ['k' + (i + 1), v])) }] : [Object.assign({ on: 1 }, mangle)];
    call('setSong', JSON.stringify(s));
    return (call('render', tr, 0, bars) || []).map(x => [x.s, x.o, x.n, x.v, x.l, x.g, x.a].join(':')).sort();
  };
  const randomNotes = drums => Array.from({ length: 1 + rnd(10) }, () => ({ s: rnd(16), n: drums ? rnd(8) : 40 + rnd(40), l: 1 + rnd(drums ? 1 : 6), v: 1 + rnd(127), p: 100, c: 0, r: 1, o: rnd(3) ? 0 : rnd(60) - 30, a: rnd(4) ? 0 : 1, g: rnd(5) ? 0 : 1 }));
  for (const [k] of PORTS) {
    let bad = '', n = 0;
    for (let t = 0; t < 40 && !bad; ++t) {
      const tr = ['CHORD', 'HARMONY'].includes(k) ? 4 : [4, 1, 0][rnd(3)], notes = randomNotes(tr === 0);
      const p = Object.fromEntries(PAR[k].map((id, i) => [id, RANGE[k][i][0] + rnd(RANGE[k][i][1] - RANGE[k][i][0] + 1)]));
      const knobs = PAR[k].map((id, i) => k === 'ECHO' && i === 3 ? (tr === 0 ? 24 : p[id] + 24) : p[id]);
      const a = exact(tr, { type: k, p }, null, notes), b = exact(tr, k.toLowerCase(), knobs, notes);
      n += a.length;
      if (!same(a, b) || !a.length) bad = JSON.stringify({ tr, p, notes, factory: a.slice(0, 12), fork: b.slice(0, 12) });
    }
    check(!bad, k + ': the factory\'s and its script\'s, forked as a design, note for note over 40 random patterns and settings (' + n + ' notes)' + (bad ? ': ' + bad.slice(0, 900) : ''));
  }
  // what each says it does
  const one = (tr, m, notes) => exact(tr, m, null, notes, 1).map(x => x.split(':').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const c = one(4, { type: 'CHORD', p: { kind: 0, inversion: 0, spread: 0 } }, [{ s: 0, n: 60, l: 2, v: 100 }]), c7 = one(4, { type: 'CHORD', p: { kind: 1, inversion: 1, spread: 0 } }, [{ s: 0, n: 60, l: 2, v: 100 }]);
  const pc = l => l.map(x => x[2]).sort((a, b) => a - b), key = base.key | 0;
  check(c.length === 3 && c7.length === 4 && pc(c7)[3] === pc(c)[0] + 12, 'CHORD: a TRIAD of three tones, a SEVENTH of four, its lowest up an octave at INVERSION 1: ' + pc(c).join(' ') + ' / ' + pc(c7).join(' '));
  const pw = one(4, { type: 'CHORD', p: { kind: 5, inversion: 0, spread: 0 } }, [{ s: 0, n: 60, l: 2, v: 100 }]);
  check(same(pc(pw), [60, 67]), 'CHORD at POWER: the note and a fifth, in semitones');
  const h = one(4, { type: 'HARMONY', p: { interval: 5, chance: 100 } }, [{ s: 0, n: 60, l: 1, v: 100 }]), h0 = one(4, { type: 'HARMONY', p: { interval: 5, chance: 0 } }, [{ s: 0, n: 60, l: 1, v: 100 }]);
  check(h.length === 2 && h0.length === 1 && h.find(x => x[2] !== 60)[3] === 85, 'HARMONY: at CHANCE 100 a second voice, softer (85); at 0 none');
  const e = one(1, { type: 'ECHO', p: { time: 2, repeats: 3, decay: 50, pitch: 0 } }, [{ s: 0, n: 48, l: 1, v: 120 }]);
  check(same(e.map(x => x[0]), [0, 2, 4, 6]) && same(e.map(x => x[3]), [120, 60, 30, 15]), 'ECHO: an eighth apart, three repeats, each half as loud: ' + e.map(x => x[0] + '/' + x[3]).join(' '));
  const ep = one(1, { type: 'ECHO', p: { time: 0, repeats: 2, decay: 0, pitch: -12 } }, [{ s: 0, n: 60, l: 1, v: 100 }]), ed = one(0, { type: 'ECHO', p: { time: 0, repeats: 2, decay: 0, pitch: 5 } }, [{ s: 0, n: 3, l: 1, v: 100 }]);
  check(same(pc(ep), [36, 48, 60]) && same(pc(ed), [3, 3, 3]), 'ECHO\'s PITCH: an octave down a repeat; on drums the pad kept');
  // a fork's PITCH knob: 24 none, 0 two octaves down a repeat, 48 two up; the times by the track's meter (12/8: an eighth a step)
  const fork = (pitch, time, div, bars = 1) => exact(1, 'echo', [time, 2, 0, pitch], [{ s: 0, n: 60, l: 1, v: 100 }], bars, div).map(x => x.split(':').map(Number)).sort((a, b) => a[0] - b[0]);
  check(same(pc(fork(0, 0)), [12, 36, 60]) && same(pc(fork(48, 0)), [60, 84, 108]) && same(pc(fork(24, 0)), [60, 60, 60]), 'ECHO forked: PITCH -24 to 24 a repeat (knob 0 to 48, 24 none)');
  const e8 = fork(24, 2, 3), e16 = fork(24, 2, 1), bar = fork(24, 8, 3, 3);
  check(same(e8.map(x => x[0]), [0, 1, 2]) && same(e16.map(x => x[0]), [0, 2, 4]) && [12, 24].every(t => bar.some(x => x[0] === t)) && !bar.some(x => x[0] > 0 && x[0] < 12) && same(one(1, { type: 'ECHO', p: { time: 2, repeats: 2, decay: 0, pitch: 0 } }, [{ s: 0, n: 48, l: 1, v: 100 }]).map(x => x[0]), [0, 2, 4]),
    'ECHO\'s times by the meter: an eighth a step in 12/8, two in 4/4, A BAR the bar\'s 12 steps: ' + [e8, e16, bar].map(l => l.map(x => x[0]).join(' ')).join(' / '));
  const r = one(1, { type: 'ROLL', p: { chance: 100, count: 4, decay: 0 } }, [{ s: 0, n: 48, l: 1, v: 100 }, { s: 8, n: 50, l: 1, v: 100 }]);
  check(r.length === 8 && r.filter(x => x[2] === 48).every(x => x[0] === 0 || (x[0] === 1 && x[1] < 0)), 'ROLL at 100: four hits in each note\'s step');
  const sp = one(1, { type: 'SPLIT', p: { how: 1, count: 2, shape: 1, gate: 80 } }, [{ s: 0, n: 48, l: 4, v: 100 }]);
  check(same(sp.map(x => x[0]), [0, 1, 2, 3]) && sp[0][3] === 100 && sp[3][3] === 50, 'SPLIT one a step, FALLING: four pieces, 100 down to 50: ' + sp.map(x => x[3]).join(' '));
}
process.exit(failures ? 1 : 0);
