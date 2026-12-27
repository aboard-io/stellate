// MORTAR's picture and its page (ui/kit/fx-mortar.js), held to what the engine makes of the same hit (tests/fixtures/mortar-hits.json,
// written by tools/mortar_lab.cpp, hits). What it sounds like is tests/mortar.cpp.
//   node tests/mortar.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const at = f => new URL('../ui/' + f, import.meta.url), ok = t => console.log('ok   ' + t);
globalThis.window = globalThis;
for (const f of ['model.js', 'os/core/micro.js', 'os/core/micro-frame.js', 'os/core/spl.js', 'os/core/spl-bands.js', 'os/core/spl-effect.js', 'os/core/micro-ported.js', 'kit/fx-shapes.js', 'kit/fx-mortar.js']) (0, eval)(readFileSync(at(f), 'utf8'));
const { S88Mortar: F, S88FxShapes: X, S88: M } = globalThis, sheet = globalThis.S88Effect.sheet(globalThis.S88Micro.NATIVE_FACES.MORTAR), T = M.INSERT_TYPES.find(t => t.name === 'MORTAR');

const cpp = readFileSync(new URL('../src/stellate88/Mortar.cpp', import.meta.url), 'utf8').replace(/\/\/.*/g, ''), starts = T.params.map(q => q.def);
assert.deepEqual(starts, sheet.params.map(q => q.def)); assert.equal(starts.length, 13);
assert.ok(cpp.replace(/\s|f(?=[,}])/g, '').includes('{' + starts.join(',') + '}'), 'it starts alike in the engine');
assert.deepEqual(sheet.params.map(q => q.id), readFileSync(new URL('../src/stellate88/Mortar.h', import.meta.url), 'utf8').match(/enum \{ ([^}]*), COUNT \}/)[1].split(', '));
ok('its 13 settings stand in one order and start alike in the engine, the song and the page');

const real = p => Object.fromEntries(sheet.params.map(q => [q.id, X.real(q, p[q.k])])), none = starts.map((v, k) => ({ 1: 0, 2: 50, 10: 0 })[k] ?? v), TIMES = [5, 10, 20, 40, 80, 150, 250];
let worst = 0;
for (const [set, ...dbs] of JSON.parse(readFileSync(new URL('./fixtures/mortar-hits.json', import.meta.url), 'utf8'))) {
  const p = none.slice(); for (const [k, v] of Object.entries(set)) p[k] = v; const out = F.hit(real(p));
  dbs.forEach((db, i) => { const drawn = 20 * Math.log10(out[Math.round(TIMES[i] / 1000 / F.DT)]), d = Math.abs(drawn - db); worst = Math.max(worst, d); assert.ok(d < 2.5, `${JSON.stringify(set)} at ${TIMES[i]} ms: drawn ${drawn.toFixed(1)}, the engine ${db}`); });
}
ok(`a hit is drawn as the engine makes it, within ${worst.toFixed(1)} dB`);
assert.equal(F.rings(0, 1), 1); assert.ok(Math.abs(20 * Math.log10(F.rings(1, 1)) + 60) < 1e-6 && F.rings(9, 0.05) < 1e-12);

assert.deepEqual([[31, 2], [31, 7], [36, 11], [24, 5], [31, -1]].map(q => F.sounding(...q)), [26, 31, 35, 29, 31]); // (G1 in D is D1)
assert.equal(sheet.presets.length, 16); assert.equal(new Set(sheet.presets.map(p => p.name)).size, 16);
assert.equal(new Set(sheet.presets.map(p => JSON.stringify(p.values))).size, 16);
const hard = sheet.presets.map(p => X.real(sheet.params[1], p.values[1] ?? starts[1])).sort((a, b) => a - b); assert.ok(hard[8] <= 7 && hard[15] <= 18, 'moderate: half of them drive by 7 dB or less');
// (a plain number in a preset is a place on the slider, not a note: the notes are named)
const NOTE = sheet.params.findIndex(p => p.name === 'Note' || p.label === 'Note'); const falls = Object.fromEntries(sheet.presets.filter(p => p.values[NOTE] != null).map(p => [p.name, X.real(sheet.params[NOTE], p.values[NOTE])]));
assert.deepEqual([falls['Trap low end'], falls['Rumble under techno'], falls['Boom bap'], falls['Tight machine']].map(Math.round), [29, 31, 33, 36], 'F1, G1, A1 and C2');
{ const n = sheet.params[7], at = on => () => on, g1 = X.knobAt(n, 31); assert.deepEqual([F.says(n, g1, 'G1', at(100), 2), F.says(n, g1, 'G1', at(100), 7), F.says(n, g1, 'G1', at(0), 2), F.says(sheet.params[1], 50, '20 dB', at(100), 2)], ['G1 \u2192 D1', 'G1', 'G1', '20 dB']); }
ok('sixteen presets, no two alike, most of them driven gently');
