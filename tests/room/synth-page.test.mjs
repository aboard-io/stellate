// A RACK IN THE ROOM AND ITS PAGE (ui/room/synth.js): the page has its rows of modules further apart than the body has. Each control of the page is
// found on the body by what it turns, and each lamp by its name, so that none is drawn a second time somewhere else.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

/** @typedef {{ x: number, z: number, page: object }} Body */
/** @typedef {{ S88RoomSynth: { fitted(v: object, look: object, parts: object[]): object, toPage(look: object, map: object, x: number, z: number): number[], moreOf(look: object, map: object, parts: object[]): Body[], lampsOf(look: object, map: object, parts: object[]): { id: string }[] } }} Made */
const box = { console, Map, Set, Math, S88SynthLook: { paint: () => [0, 0, 0] } };
vm.runInNewContext('var window = globalThis;' + fs.readFileSync(new URL('../../ui/room/synth.js', import.meta.url), 'utf8'), box);
/** @param {object} o @returns {o is Made} */
const made = o => 'S88RoomSynth' in o;
if (!made(box)) throw Error('no S88RoomSynth');
const S = box.S88RoomSynth;

/** two rows, each of a module with two knobs, and a third module with only a lamp; scale 1, so that a cm is a px */
const HIGH = 100, PAGE = 180, mods = [{ name: 'A', x: 0, y: 0 }, { name: 'PLAIN', x: 100, y: 0 }, { name: 'B', x: 0, y: HIGH }].map(m => ({ ...m, w: 100, h: HIGH }));
const at = (/** @type {number} */ x, /** @type {number} */ y) => ({ x: x - 100, z: y - 200 });
const knob = (/** @type {string} */ mod, /** @type {string} */ field, /** @type {number} */ x, /** @type {number} */ y) => ({ kind: 'knob', mod, node: mod, field, param: mod + '.' + field, r: 5, travel: 0, ...at(x, y) });
const lamp = (/** @type {string} */ mod, /** @type {string} */ of, /** @type {number} */ x, /** @type {number} */ y) => ({ kind: 'lamp', mod, param: mod + ':' + of, id: mod + ':' + of, r: 1, ...at(x, y) });
const look = { lies: { wide: 200, scale: 1, margin: 0, end: 200, modules: mods, controls: [
  knob('A', 'one', 20, 20), knob('A', 'two', 80, 80), knob('B', 'one', 20, 120), knob('B', 'two', 80, 180), lamp('A', 'OUT', 90, 5), lamp('B', 'OUT', 90, 105), lamp('PLAIN', 'KEY', 190, 5)] } };
/** the same on the page: 7 px in, 50 px down, and its second row 180 px under the first */
const row = (/** @type {string} */ mod) => (mod === 'B' ? PAGE - HIGH : 0), px = (/** @type {string} */ mod, /** @type {number} */ x, /** @type {number} */ y) => ({ mod, x: x + 7, y: y + 50 + row(mod), w: 10, h: 10 });
const parts = [...mods.map(m => ({ is: 'module', ...px(m.name, m.x + 50, m.y + 50), w: 100, h: HIGH })),
  ...[['A', 'one', 20, 20], ['A', 'two', 80, 80], ['B', 'one', 20, 120], ['B', 'two', 80, 180]].map(([mod, param, x, y]) => ({ is: 'knob', node: mod, param, ...px(String(mod), Number(x), Number(y)) })),
  { is: 'lamp', of: 'A|OUT', ...px('A', 50, 95) }, { is: 'lamp', of: 'B|IN 1', ...px('B', 50, 195) }, { is: 'lamp', of: 'PLAIN|KEY', ...px('PLAIN', 150, 95) }];
const values = { of: new Map(['A|one', 'A|two', 'B|one', 'B|two'].map(k => [k, { key: k }])) }, map = S.fitted(values, look, parts);

test('a place on the body is the same place on its page, in every row', () => {
  for (const { mod, x, y } of [{ mod: 'A', x: 20, y: 20 }, { mod: 'A', x: 50, y: 60 }, { mod: 'B', x: 20, y: 120 }, { mod: 'B', x: 60, y: 150 }, { mod: 'PLAIN', x: 150, y: 40 }]) {
    const want = px(mod, x, y), q = at(x, y); assert.deepEqual([...S.toPage(look, map, q.x, q.z)].map(Math.round), [want.x, want.y], mod);
  }
});
test('no control that the body has is made again from the page', () => {
  assert.equal(S.moreOf(look, map, parts).length, 0);
  const own = { is: 'button', cap: '#ffffff', ...px('B', 50, 150), w: 6, h: 6 }, [only, ...others] = S.moreOf(look, map, [...parts, own]);
  assert.equal(others.length, 0); assert(only); assert.deepEqual([only.x, only.z].map(Math.round), Object.values(at(50, 150)), 'what only the page has stands in its own module');
});
test('each lamp of the page lights the one on the body, by its name or its place in the row', () => {
  assert.deepEqual([...S.lampsOf(look, map, parts)].map(l => l.id), ['A:OUT', 'B:OUT', 'PLAIN:KEY']);
});
