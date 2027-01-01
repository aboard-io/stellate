// Every setting that a Mac plug-in has is a parameter its host can move, or is on the short list of the ones that are not, with why
// (plugins/settings.mjs: LEFT). What there is comes from the app's own descriptions (plugins/bake.mjs: settings.txt), not from a list kept here.
import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import V from '../plugins/ui/moves.js';
import { LEFT } from '../plugins/settings.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-settings-'));
execFileSync(process.execPath, [path.join(ROOT, 'plugins/bake.mjs'), dir], { stdio: ['ignore', 'ignore', 'inherit'] });
const read = (/** @type {string} */ id, /** @type {string} */ f) => JSON.parse(fs.readFileSync(path.join(dir, id, f), 'utf8'));
/** @typedef {{kind:string,all:string[],covers:Record<string,string[]>,reads:string[][]}} Settings */
/** @typedef {{presets:string[],params:(PlugParam & {group:string,short:string})[]}} Published */
/** @type {{id:string,about:Published,has:Settings}[]} */
const plugs = fs.readdirSync(dir).map(id => ({ id, about: read(id, 'plugin.json'), has: read(id, 'settings.txt') }));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
/** a model's settings are named by their place in the patch, and what is beside the patch by its own name */
const plain = (/** @type {string} */ k) => k.replace(/^tracks\.0\.patch\./, '').replace('tracks.0.mode', 'mode');

test('every setting is published, or is left out for a reason that is written down', () => {
  /** @type {{plugins:PluginEntry[]}} */
  const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'plugins/catalog.json'), 'utf8'));
  assert.deepEqual(plugs.map(p => p.id).sort(), catalog.plugins.map(p => p.id).sort());
  const used = new Set();
  for (const { id, has } of plugs) {
    const mine = new Set(Object.values(has.covers).flat().map(plain)), lost = [];
    for (const s of has.all) { if (mine.has(s) || (s === 'track level' && mine.has('tracks.0.level'))) continue; const why = LEFT.find(([who, which]) => (who === id || who === has.kind) && which.test(s)); if (why) used.add(why); else lost.push(s); }
    assert.deepEqual(lost, [], id + ' has settings that no host can move: publish them (plugins/bake.mjs), or say why not in plugins/settings.mjs');
  }
  assert.deepEqual(LEFT.filter(x => !used.has(x)).map(x => x[0] + ' ' + x[1]), [], 'reasons for settings that nothing has');
});

test('each has a name, a short name and a place among the others', () => {
  for (const { id, about, has } of plugs) {
    const all = about.params, twice = (/** @type {string[]} */ l) => l.filter((x, i) => l.indexOf(x) !== i);
    assert.deepEqual(twice(all.map(p => p.name)), [], id + ': two of one name'); assert.deepEqual(twice(all.map(p => p.short)), [], id + ': two of one short name');
    assert.deepEqual(all.filter(p => !p.short || p.short.length > 8).map(p => p.short), [], id + ': too long for a small display');
    const groups = all.map(p => p.group).filter((g, i, l) => g !== l[i - 1]); assert.deepEqual(twice(groups), [], id + ': a group in two pieces'); assert.equal(groups[0], id === 'effects-grid' ? 'Slot 1' : 'Main', id); // (the grid is its slots)
    assert(all.filter(p => p.group === 'Main').length <= 20, id + ': the first group is for what matters most');
    for (const p of all) { if (p.names && !p.between) assert.equal(p.names.length, Math.round(p.max - p.min) + 1, `${id} ${p.name}: its names`); assert(p.max > p.min, `${id} ${p.name}: its range`); }
    for (const [i, five] of has.reads.entries()) for (const t of five) assert(typeof t === 'string' && t && !/NaN|undefined|Infinity/.test(t), `${id} ${all[i]?.name} reads “${t}”`);
  }
});

test('a preset says of every parameter where its song has it', () => {
  for (const { id, about } of plugs) for (const [n, line] of fs.readFileSync(path.join(dir, id, 'bank.txt'), 'utf8').trim().split('\n').map(l => JSON.parse(l)).entries()) {
    const seen = new Map(), off = about.params.filter((q,i) => { const x = V.stands(q, line.song, ((line.map && q.key && line.map[q.key]) || q.sets)[0], seen); return x >= 0 && Math.abs(x - line.p[i]) > 2e-6; });
    assert.deepEqual(off.map(q => q.name), [], `${id}, ${about.presets[n]}`);
  }
});
