// FURNACE's picture and its page (ui/kit/fx-furnace.js), held to the engine's own curves (tests/fixtures/furnace-curves.json,
// written by tools/furnace_lab.cpp, curves). What it sounds like is tests/furnace.cpp.
//   node tests/furnace.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const at = f => new URL('../ui/' + f, import.meta.url), ok = t => console.log('ok   ' + t);
globalThis.window = globalThis;
for (const f of ['model.js', 'os/core/micro.js', 'os/core/micro-frame.js', 'os/core/spl.js', 'os/core/spl-bands.js', 'os/core/spl-effect.js', 'os/core/micro-ported.js', 'kit/fx-shapes.js', 'kit/fx-furnace.js']) (0, eval)(readFileSync(at(f), 'utf8'));
const F = globalThis.S88Furnace, E = globalThis.S88Effect, M = globalThis.S88, sheet = E.sheet(globalThis.S88Micro.NATIVE_FACES.FURNACE), T = M.INSERT_TYPES.find(t => t.name === 'FURNACE');

let worst = 0, n = 0;
for (const [kind, db, lean, ...ys] of JSON.parse(readFileSync(new URL('./fixtures/furnace-curves.json', import.meta.url), 'utf8'))) {
  if (kind === 10) continue; // (noise: the engine's is another each time)
  ys.forEach((y, i) => { const x = (i - 10) * 0.0997, d = Math.abs(F.curve(kind, db, lean, x) - y); ++n; if (d > worst) worst = d; assert.ok(d < 0.01, `curve ${kind}, ${db} dB, lean ${lean}, at ${x.toFixed(2)}: ${F.curve(kind, db, lean, x)}, and the engine ${y}`); });
}
ok(`${n} places on twelve curves are drawn as the engine has them, within ${worst.toFixed(4)}`);

assert.deepEqual(T.params.map(q => q.def), sheet.params.map(q => q.def)); assert.equal(sheet.params.length, 68); assert.equal(T.params.length, 68);
const cpp = readFileSync(new URL('../src/stellate88/Furnace.cpp', import.meta.url), 'utf8');
const nums = name => cpp.replace(/\/\/.*/g, '').split('float ' + name + '[')[1].match(/= (\{[^;]*\});/)[1].match(/[\d.]+/g).map(Number);
assert.deepEqual(T.params.map(q => q.def), [...nums('HEAD'), ...nums('EACHS'), ...nums('REST')]);
ok('its 68 settings start alike in the engine, the song and the page');

const start = T.params.map(q => q.def), set = o => { const p = start.slice(); for (const [k, v] of Object.entries(o)) p[k] = v; return p; };
assert.equal(M.furnaceCost(start), 480); assert.equal(M.furnaceCost(set({ 9: 0 })), 180);
assert.equal(sheet.presets.length, 24); assert.equal(new Set(sheet.presets.map(p => p.name)).size, 24);
for (let join = 0; join < 7; ++join) for (let order = 0; order < 6; ++order) {
  const p = set({ 4: Math.round(join / 6 * 100), 5: order * 20 }), who = F.seats(p), all = F.whole(p);
  assert.equal(who.length, [1, 3, 3, 3, 2, 2, 2][join]); assert.equal(new Set(who).size, who.length);
  for (const f of all) { assert.ok(Math.abs(f(0)) < 1e-9); for (let x = -1; x <= 1; x += 0.05) assert.ok(Math.abs(f(x)) <= 1, 'under the clip'); }
  for (const [w, h] of [[660, 340], [366, 380], [320, 380]]) { const q = F.plan(w, h, p); for (const b of q.boxes) assert.ok(b.x >= 0 && b.x + b.w <= w && b.y + b.h <= q.bottom && b.w >= 70, `${join} at ${w}`); }
}
ok('seven ways to join, six orders: every stage once, silence at rest, nothing over the clip, every box in the picture');
const hidden = p => sheet.params.filter(q => !F.uses(q.k, p)).map(q => q.id);
assert.ok(hidden(start).includes('FREQ1') && hidden(start).includes('LOW') && hidden(start).includes('NOTE') && !hidden(start).includes('MS'));
assert.ok(!hidden(set({ 14: 11 })).includes('FREQ1') && hidden(set({ 14: 11 })).includes('BELL1') && !hidden(set({ 14: 56 })).includes('BELL1'));
ok('a setting that does nothing as the others stand is not shown');
