// The heads as they are drawn (ui/os/core/tape-heads.js): sound shapes, something to see for each fault, and the same settings and
// starting points as the engine's (src/stellate88/TapeHeads.h, .cpp).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../ui/os/core/tape-heads.js';
const H = globalThis.S88TapeHeads, read = f => readFileSync(new URL('../src/stellate88/' + f, import.meta.url), 'utf8');

const S = H.shapes();
for (const [n, m] of Object.entries(S)) {
  assert.ok(m.v.length % 8 === 0 && m.v.every(Number.isFinite), n + ': whole, finite corners');
  assert.ok(m.i.length % 3 === 0 && m.i.every(i => i >= 0 && i < m.v.length / 8), n + ': its triangles are its own');
}
// the settings and what they are when a head is good
const is = {}; for (const m of read('TapeHeads.h').split('struct TapeHeadSet {')[1].split('};')[0].replace(/\/\/.*/g, '').matchAll(/(\w+) = ([\d.]+)/g)) is[m[1]] = +m[2];
assert.deepEqual(is, { ...H.GOOD }); assert.deepEqual(Object.keys(H.RANGES), Object.keys(H.GOOD));
// the starting points
const from = { PLAY: {}, RECORD: {}, ERASE: {} }, kinds = { TW_PLAY: 'PLAY', TW_REC: 'RECORD', TW_ERASE: 'ERASE' };
for (const m of read('TapeHeads.cpp').matchAll(/\{ "([^"]+)", (TW_\w+), (.*) \},/g)) from[kinds[m[2]]][m[1]] = Object.fromEntries([...m[3].matchAll(/s\.(\w+) = ([\d.]+)f?;/g)].map(q => [q[1], +q[2]]));
assert.deepEqual(from, JSON.parse(JSON.stringify(H.PRESETS)));
// each fault is seen, on the kinds of head that have it
const eye = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), draw = (kind, set, now = {}) => { const o = H.solids({ kind, set }, now, eye); for (const [n, m, mat, col, glow] of o) { assert.ok(S[n], n); assert.ok([...m, mat, ...col, glow].every(Number.isFinite), n); } return JSON.stringify(o); };
for (const [k, all] of Object.entries(H.PRESETS)) for (const [n, set] of Object.entries(all)) if (Object.keys(set).length && n !== 'TOO LOUD') { assert.notEqual(draw(k, set), draw(k, {}), `${k} ${n} looks wrong`); assert.ok(H.faults(set, k).length, n); }
assert.notEqual(draw('PLAY', {}, { caked: [20, 5] }), draw('PLAY', {})); assert.deepEqual(H.faults({}), []); draw('OFF', {});
assert.equal(H.shine({ kind: 'RECORD', set: { bias: 0 } }, {}, eye), null); assert.equal(H.shine({ kind: 'RECORD', set: {} }, {}, eye).length, 8);
console.log('tape heads: all well');
