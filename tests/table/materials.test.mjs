// The one table of materials (ui/table/materials.json, docs/MATERIALS.md): whole, sourced, the same for the page and the engine, and what
// a look asks for by name is there.   node tests/table/materials.test.mjs
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { files, read } from '../../tools/materials.mjs';
import { Stand, T, drawn } from './drawn.mjs';

const text = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8'), { list } = read(), of = Object.fromEntries(list.map(m => [m.name, m]));

test('what is written from the table is as the table is', () => { for (const [f, s] of Object.entries(files())) assert.equal(text(f), s, f + ': node tools/materials.mjs'); });

test('its numbers can be those of a thing', () => {
  for (const m of list) {
    assert(m.density > 100 && m.density < 20000 && m.along >= m.across && m.across > 0, m.name);
    assert(m.loss > 0 && m.loss < 1 && m.wet > 0 && m.wet <= 1, m.name); if (m.along < 0.001) assert(m.stiffens > 1.5, m.name + ' is soft, and gets harder as it is pressed');
    assert(m.colour.every(v => v >= 0 && v <= 1), m.name);
  }
  assert(of.spruce.along / of.spruce.density > of.maple.along / of.maple.density, 'spruce is stiffer for its weight than maple: why a soundboard is made of it');
  assert(of.rosewood.loss < of.maple.loss && of.springSteel.loss < of.spruce.loss, 'rosewood rings longer than maple, steel longer than wood');
});

test('every material has a number of its own and a way to be drawn', () => {
  const numbers = list.map(m => m.number); assert.equal(new Set(numbers).size, numbers.length); assert.equal(Stand.MATERIAL.spruce, of.spruce.number);
  assert.equal(Math.max(...numbers), 34 + list.filter(m => m.number >= 34).length - 1, 'no gap: the shader looks them up by number');
});

test('no look asks for a material there is not', () => {
  for (const k of T.THINGS) for (const px of [1, 4, 12]) for (const p of drawn(k.id, { px, lies: k.id === 'piano' ? [['bolt', 40, 20], ['paper', 60, 20]] : [] })) assert(p.material in Stand.MATERIAL, `${k.id}: ${p.name} is of '${p.material}'`);
});

test('the piano is made of what a concert grand is made of', () => {
  const is = Object.fromEntries(drawn('piano').map(p => [p.name, p.material]));
  for (const [part, m] of Object.entries({ board: 'spruce', plate: 'castIron', bridges: 'maple', copper: 'copper', steel: 'springSteel', head: 'hammerFelt', shank: 'maple', pad: 'damperFelt', holds: 'brass', case: 'blackLacquer', u0: 'spruce' })) assert.equal(is[part], m, part);
});

test('a part made of something else is drawn of it, and no other part is', () => {
  for (const [kind, made, part, is, others] of [['trombone', { BELL: 'maple' }, 'bell', 'maple', []], ['snare', { STICKS: 'iron' }, 'stick', 'iron', []], ['piano', { HAMMERS: 'leather' }, 'head', 'leather', []], ['guitar', { STRINGS: 'gut' }, 'tiesPlain', 'gut', []], ['marimba', { 'BAR.12': 'glass' }, 'bar1', 'glass', ['rosewood']]]) {
    const of = drawn(kind, { made }).filter(p => p.name === part).map(p => p.material); assert(of.includes(is), kind); assert.deepEqual([...new Set(of)].filter(m => m !== is), others, kind);
  }
  for (const k of T.THINGS) for (const q of k.made || []) { assert(Stand.LOOKS[k.id].parts, k.id + ' says where it is'); for (const m of q.of) assert(m in Stand.MATERIAL, m); }
});
