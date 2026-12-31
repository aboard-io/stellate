// The units of a NEURON patch (src/stellate88/Unit.h) as the page needs them to draw a panel, without asking the engine:
// ui/os/core/net-units.js, written from the engine's own net.units and net.library. After a unit is added or changed and the
// browser's engine built: node tools/net_units.mjs --write. Without --write it says whether the file is stale.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url), require = createRequire(import.meta.url), out = new URL('ui/os/core/net-units.js', root);
const dir = (process.env.S88_ENGINE_DIR || 'ui') + '/'; // (S88_ENGINE_DIR=build: a local build)
const m = await require(new URL(dir + 's88engine.js', root).pathname)({ wasmBinary: readFileSync(new URL(dir + 's88engine.wasm', root)), print() {}, printErr() {} }); m._s88_init(48000, 128);
const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
const call = cmd => JSON.parse(m.UTF8ToString(m._s88_call(str(cmd), str('[]'))));
const num = x => +(+x).toPrecision(6), ins = [], outs = [], at = (list, x) => { const t = JSON.stringify(x); let i = list.findIndex(q => q === t); if (i < 0) i = list.push(t) - 1; return i; };
// (a model that names an input twice is heard by the first of them)
// Older engine builds interleave the physical models with the named instruments.
// Keep the library's order across builds, before assigning the shared input indices.
const models = new Set('string body tube open_strings cello hammer bow reed lips fold jet osc noise envelope lfo filter drive gain delay wood'.split(' '));
const group = (/** @type {{name:string}} */ u) => u.name.includes(':') ? 2 : models.has(u.name) ? 1 : 0;
const units = call('net.units').sort((/** @type {{name:string}} */ a, /** @type {{name:string}} */ b) => group(a) - group(b)).map(u => [u.name, u.tip, u.life, u.heard ? 1 : 0, u.slots, u.in.filter((i, k) => u.in.findIndex(q => q.name === i.name) === k).map(i => at(ins, [i.name, i.unit, num(i.lo), num(i.hi), num(i.def), i.rate === 'audio' ? 1 : 0, i.curve === 'log' ? 1 : 0, i.tip])),
  u.out.map(o => at(outs, [o.name, o.tip])), u.port.map(p => [p.name, p.domain, p.role, p.tip])]);
const text = `// Made by tools/net_units.mjs from the engine's net.units and net.library: change a unit in src/stellate88 and run it again.
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
/** every input there is: [name, unit, lo, hi, def, audio, log, tip] @type {[string, string, number, number, number, number, number, string][]} */
const IN = [
${ins.map(x => '  ' + x).join(',\n')}
];
/** every output: [name, tip] @type {[string, string][]} */
const OUT = [${outs.join(', ')}];
/** [name, tip, life, heard, slots, its inputs, its outputs, its ports: [name, domain, role, tip]] @type {[string, string, string, number, number, number[], number[], [string, string, string, string][]][]} */
const LIST = [
${units.map(x => '  ' + JSON.stringify(x)).join(',\n')}
];
/** the shipped patches @type {NetLibraryPatch[]} */
const LIBRARY = [
${call('net.library').map(x => '  ' + JSON.stringify(x)).join(',\n')}
];
/** @param {number} i @returns {NetUnitInput} */
const input = i => {
  const row = IN[i];
  if (!row) throw new Error('bad net input ' + i);
  const [name, unit, lo, hi, def, audio, log, tip] = row;
  return { name, unit, lo, hi, def, audio: !!audio, log: !!log, tip };
};
/** @param {number} k */
const output = k => { const row = OUT[k]; return { name: row ? row[0] : '', tip: row ? row[1] : '' }; };
/** @type {Map<string, NetUnit>} */
const by = new Map(LIST.map(([name, tip, life, heard, slots, i, o, p]) => [
  name,
  { name, tip, life, heard: !!heard, slots, in: i.map(input), out: o.map(output), port: p.map(([pn, domain, role, ptip]) => ({ name: pn, domain, role, tip: ptip })) },
]));
root.S88NetUnits = { get: (/** @type {string} */ name) => by.get(name) || null, all: () => [...by.values()], library: LIBRARY };
})();
`;
let was = ''; try { was = readFileSync(out, 'utf8'); } catch { /* none yet */ }
if (process.argv.includes('--write')) writeFileSync(out, text); else if (was !== text) { console.error('ui/os/core/net-units.js is stale: node tools/net_units.mjs --write'); process.exit(1); }
console.log(units.length + ' units, ' + text.length + ' bytes'); process.exit(0);
