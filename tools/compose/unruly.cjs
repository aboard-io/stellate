// HANDS AT FROGS, TIDE, PURL AND PROOF (docs/UNRULY.md). One presses Another and wants bars they can use; one moves a thing and wants what
// moving it promises. What each did, how often it came true, and how long it takes a hand.
//   node tools/compose/unruly.cjs [seeds for each preset]
'use strict';
const w = s => process.stdout.write(s + '\n');
require('../../tests/headless.js').boot();
const W = globalThis.window, Store = W.S88LabStore, K = W.S88SeqKit, IDS = ['frogs', 'tide', 'purl', 'proof'], many = +(process.argv[2] || 24), e = K.PLAIN, PRESS = 1.2, DRAG = 1.8, HEAR = 4.4; // (two bars at 110, to know)
const start = (id, p, seed) => Store.change(id, Store.change(id, Store.state(id), 'use', { value: p.id }).state, 'set', { control: 'seed', value: seed }).state, plays = (id, s) => K.play(id, e, { state: s }), mean = l => l.reduce((a, b) => a + b, 0) / (l.length || 1);
/** what a bar one can use is: neither empty nor full, on the beat now and then, not one note over and over, not a leap at every turn, and no bar the same as all the others */
const usable = r => { const bars = Array.from({ length: r.len / e.span }, (_, b) => r.notes.filter(q => Math.floor(q.s / e.span) === b)), top = [...new Map(r.notes.map(q => [q.s, q.n]))].sort((a, b) => a[0] - b[0]).map(q => q[1]), leaps = top.slice(1).filter((n, i) => Math.abs(n - top[i]) > 12).length / Math.max(1, top.length - 1);
  return { full: bars.every(b => b.length >= 2 && b.length <= 24), beat: r.notes.filter(q => q.s % e.beat === 0).length / r.notes.length >= .15, wide: new Set(r.notes.map(q => q.n)).size >= 3, leaps: leaps < .35, varied: new Set(bars.map(b => JSON.stringify(b.map(q => [q.s % e.span, q.n])))).size > 1 }; };
w('A person who presses Another until these are bars to use');
for (const id of IDS) { const miss = {}, tries = []; let n = 0, good = 0, since = 1; for (const p of Store.get(id).presets) for (let k = 1; k <= many; ++k) { const u = usable(plays(id, start(id, p, k * 41))); ++n; const bad = Object.keys(u).filter(x => !u[x]); for (const b of bad) miss[b] = (miss[b] || 0) + 1; if (bad.length) ++since; else { ++good; tries.push(since); since = 1; } } w(`  ${id.padEnd(6)} ${good} of ${n}   ${(mean(tries) * (PRESS + HEAR)).toFixed(1)} s   ${Object.entries(miss).map(([a, b]) => 'not ' + a + ' ' + b).join(', ')}`); }
w('A person who moves a thing: how often it does what moving it promises');
const near = (r, a, b) => { const A = r.film.calls.filter(q => q.i === a && q.t > 32).map(q => q.t), B = r.film.calls.filter(q => q.i === b && q.t > 32).map(q => q.t); return A.length && B.length ? mean(A.map(x => Math.min(...B.map(y => Math.abs(x - y))))) : 9; }, hits = (r, i) => r.film.hits.filter(q => q.i === i && q.t >= 0);
const change = (id, s, act, a) => { const r = Store.change(id, s, act, a); if (r.no) throw new Error(id + '.' + act + ': ' + r.no); return r.state; };
const JOBS = [
  ['frogs', 'a frog put beside another leaves it room', s => { const q = change('frogs', s, 'set', { control: 'bars', value: 8 }), f = q.frogs[0]; const at = d => change('frogs', q, 'place', { frog: 2, x: K.mod(f.x + d, 100), y: f.y }); return near(plays('frogs', at(6)), 0, 1) >= 1.5; }],
  ['frogs', 'a heron, and fewer call in its bar', s => { const n = q => plays('frogs', q).notes.filter(x => x.s >= 16 && x.s < 32).length; return n(change('frogs', s, 'heron', { bar: 1, x: s.frogs[0].x, y: s.frogs[0].y })) < n(s); }],
  ['tide', 'a rock halfway up is struck more than one at the top', s => { const n = x => hits(plays('tide', change('tide', change('tide', s, 'set', { control: 'bars', value: 16 }), 'place', { rock: 1, x })), 0).length; return n(48) > n(92); }],
  ['tide', 'and more than one at the bottom', s => { const n = x => hits(plays('tide', change('tide', change('tide', s, 'set', { control: 'bars', value: 16 }), 'place', { rock: 1, x })), 0).length; return n(48) > n(6); }],
  ['tide', 'a wave sent is heard', s => { const r = q => JSON.stringify(plays('tide', q).notes); return r(change('tide', s, 'surge', { bar: 1, step: 4 })) !== r(s); }],
  ['purl', 'a stitch dropped is a rest', s => plays('purl', change('purl', s, 'drop', { stitch: 1, row: 1 })).notes.length < plays('purl', s).notes.length],
  ['purl', 'a loop moved moves the tune', s => { const r = q => JSON.stringify(plays('purl', q).notes); return r(change('purl', s, 'note', { stitch: 1, value: (s.cast[0] ?? 0) + 2 })) !== r(s); }],
  ['proof', 'a line struck out is another', s => { const l = q => JSON.stringify(plays('proof', q).film.lines[1].notes); return l(change('proof', s, 'strike', { line: 2 })) !== l(s); }],
  ['proof', 'and the axiom is where it was', s => { const l = q => JSON.stringify(plays('proof', q).film.lines[0].notes); return l(change('proof', s, 'strike', { line: 2 })) === l(s); }],
];
for (const [id, say, ok] of JOBS) { let n = 0, good = 0; for (const p of Store.get(id).presets) for (let k = 1; k <= many; ++k) { ++n; good += ok(start(id, p, k * 41)) ? 1 : 0; } w(`  ${id.padEnd(6)} ${say.padEnd(54)} ${good} of ${n}   ${(DRAG + HEAR).toFixed(1)} s`); }
process.exit(0);
