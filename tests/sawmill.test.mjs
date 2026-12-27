// SAWMILL's picture and its settings (ui/kit/fx-sawmill.js), held to the engine: how long each repeat is
// (tests/fixtures/sawmill-sizes.json, written by tools/sawmill_lab.cpp, sizes), where each setting starts, what it costs.
// What it sounds like is tests/sawmill.cpp.
//   node tests/sawmill.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const at = f => new URL('../ui/' + f, import.meta.url), ok = t => console.log('ok   ' + t);
globalThis.window = globalThis;
for (const f of ['model.js', 'os/core/micro.js', 'os/core/micro-frame.js', 'os/core/spl.js', 'os/core/spl-bands.js', 'os/core/spl-effect.js', 'os/core/micro-ported.js', 'kit/fx-shapes.js', 'kit/fx-sawmill.js']) (0, eval)(readFileSync(at(f), 'utf8'));
const F = globalThis.S88Sawmill, E = globalThis.S88Effect, M = globalThis.S88, sheet = E.sheet(globalThis.S88Micro.NATIVE_FACES.SAWMILL), T = M.INSERT_TYPES.find(t => t.name === 'SAWMILL');
const start = T.params.map(q => q.def), k = id => sheet.params.findIndex(q => q.id === id), set = o => { const p = start.slice(); for (const [id, v] of Object.entries(o)) p[k(id)] = v; return p; };
const cpp = readFileSync(new URL('../src/stellate88/Sawmill.cpp', import.meta.url), 'utf8').replace(/\/\/.*/g, ''), places = name => cpp.split(name)[1].match(/\{([^}]*)\}/)[1].split(',').map(s => s.split('/').map(Number).reduce((a, b) => a / b));

const SIZES = places('SIZE_AT[SIZES]'); let n = 0;
for (const [change, after, until, first, span, ...lens] of JSON.parse(readFileSync(new URL('./fixtures/sawmill-sizes.json', import.meta.url), 'utf8'))) {
  const got = F.sizes(set({ CHANGE: change * 25, AFTER: (after - 1) / 7 * 100, UNTIL: until / 18 * 100 }), SIZES[first], span);
  assert.equal(got.length, lens.length, [change, after, until, first, span].join()); got.forEach((v, i) => { ++n; assert.ok(Math.abs(v - lens[i]) < 1e-3, `${[change, after, until, first, span]}: repeat ${i} is ${v}, and the engine's ${lens[i]}`); });
}
ok(`${n} repeats are drawn as long as the engine plays them`);

assert.equal(T.params.length, 155); assert.equal(sheet.params.length, 155);
assert.deepEqual(start, sheet.params.map(q => q.def));
const head = cpp.match(/HEAD\[STEPS\] = \{([^}]*)\}/)[1].split(',').map(Number); assert.equal(head.length, 27); assert.deepEqual(start.slice(0, 27), head);
for (let i = 0; i < 32; ++i) assert.deepEqual(start.slice(27 + 4 * i, 31 + 4 * i), [F.sliceAt(i + 1), 50, 100, 100]);
for (let s = -32; s <= 32; ++s) assert.equal(F.slice(F.sliceAt(s)), s);
ok('its 155 settings start alike in the engine, the song and the page');

// a list has as many words as the engine has places, each on its own place, and in the engine's order
const beats = s => { const m = /^(\d+)(?:\/(\d+))?\s*(bars?|beats?|T|dot)?$/.exec(s); if (!m) return s === 'Never' || s === 'Piece' ? 0 : NaN; return +m[1] / (+m[2] || 1) * (/^beat/.test(m[3]) ? 4 : 16) * (m[3] === 'T' ? 2 / 3 : m[3] === 'dot' ? 1.5 : 1); };
for (const [id, name] of [['SIZE', 'SIZE_AT[SIZES]'], ['UNTIL', 'SIZE_AT[SIZES]'], ['EVERY', 'EVERY_AT[EVERIES]'], ['LENGTH', 'LENGTH_AT[LENGTHS]'], ['START', 'START_AT[STARTS]']]) {
  const want = places(name), marks = Object.entries(sheet.params[k(id)].marks).sort((a, b) => a[0] - b[0]); assert.equal(marks.length, want.length, id);
  marks.forEach(([v, word], i) => { assert.equal(Math.round(v / 100 * (want.length - 1)), i, id + ' ' + word); assert.ok(Math.abs(beats(word) - want[i]) < 1e-9, `${id}: ${word} is ${beats(word)}, and the engine's ${want[i]}`); });
}
ok('every word of a list is the length the engine plays');

// a bar is a bar of the song's metre: in a waltz 12 sixteenths. The engine's own: tests/sawmill.cpp, metre
for (const [bar, sixteenth, eighth, fine] of [[16, 16, 8, 32], [12, 12, 6, 24], [14, 14, 7, 28], [20, 20, 10, 20], [2, 2, 1, 4]]) {
  assert.deepEqual([50, 0, 100].map(CUT => F.cuts(set({ PLAYS: 100, CUT }), bar).n), [sixteenth, eighth, fine]);
  const every = F.run(set({ EVERY: 44, OFFSET: 100, LENGTH: 0 }), bar); assert.equal(every.every, bar); assert.equal(every.from, Math.max(0, bar - 4), 'a beat past its end: the last place where it fits');
  assert.equal(F.run(set({ EVERY: 0, SIZE: 100 }), bar).size, bar); assert.equal(F.sizes(set({ CHANGE: 50, UNTIL: 100 }), bar / 2, bar * 4, true, bar)[1], bar);
  for (const name of Object.keys(F.READY)) for (const CUT of [0, 50, 100]) { const c = F.cuts(set({ PLAYS: 100, CUT }), bar), l = F.ready(name, c.n, c.len); assert.equal(l.length, c.n); assert.ok(l.every(s => Number.isInteger(s) && Math.abs(s) <= c.n), `${name} ${bar} ${CUT}`); }
}
{ const held = F.run(set({ HOLD: 100 }), 16, 6); assert.deepEqual([held.every, held.cut, held.long], [0, 6, 16], 'what a hand holds is shown where it was cut'); }
ok('the bars, the slices and the patterns of five metres');

assert.equal(M.sawmillCost(set({ PLAYS: 100 })), 24); assert.equal(M.sawmillCost(set({ PLAYS: 100, PITCH: 54 })), 400, 'over slices a hand can hold a repeat that goes up'); assert.equal(M.sawmillCost(set({ PLAYS: 100, TURN: 100 })), 220);
assert.equal(M.sawmillCost(start), 24); assert.equal(M.sawmillCost(set({ PITCH: 46 })), 220); assert.equal(M.sawmillCost(set({ PITCH: 54 })), 400);
assert.equal(sheet.presets.length, 23); assert.equal(new Set(sheet.presets.map(p => p.name)).size, 23); assert.equal(new Set(sheet.presets.map(p => JSON.stringify(p.values))).size, 23);
for (const p of sheet.presets) {
  const v = sheet.params.map(q => p.values[q.k] ?? q.def); assert.ok(v.every(x => x === Math.round(x) && x >= 0 && x <= 100), p.name + ' is on the steps of its settings');
  const r = F.run(v); if (r.every && v[0] < 50) assert.ok(r.from >= 0 && r.from + r.long <= r.wide && r.bar * 16 + r.from + r.long <= r.every, p.name + ' ends in the bars it is counted in');
}
for (const name of Object.keys(F.READY)) for (const cut of [8, 16, 32]) { const l = F.ready(name, cut); assert.equal(l.length, cut); assert.ok(l.every(s => Number.isInteger(s) && Math.abs(s) <= cut), name + ' ' + cut); }
for (const CUT of [0, 50, 100]) for (const [w, h] of [[360, CUT === 100 ? 396 : 300], [560, 340], [900, 330]]) {
  const g = F.plan(w, h, set({ PLAYS: 100, CUT })); assert.ok(g.w / g.per >= 44, 'as wide as a finger'); if (g.cut !== [8, 16, 32][CUT / 50]) throw Error('another cut');
  for (let i = 0; i < g.cut; ++i) for (const b of [g.held(i), g.step(i)]) { assert.ok(b.x >= 0 && b.x + b.w <= w + 1e-6 && b.y >= 0 && b.y + b.h <= h); if (w < 400) assert.ok(b.h >= 44, 'as high as a finger'); }
}
ok('23 presets, eight patterns, and a place for every slice at three sizes');
