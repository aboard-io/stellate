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
const units = call('net.units').map(u => [u.name, u.tip, u.life, u.heard ? 1 : 0, u.slots, u.in.filter((i, k) => u.in.findIndex(q => q.name === i.name) === k).map(i => at(ins, [i.name, i.unit, num(i.lo), num(i.hi), num(i.def), i.rate === 'audio' ? 1 : 0, i.curve === 'log' ? 1 : 0, i.tip])),
  u.out.map(o => at(outs, [o.name, o.tip])), u.port.map(p => [p.name, p.domain, p.role, p.tip])]);
const text = `// Made by tools/net_units.mjs from the engine's net.units and net.library: change a unit in src/stellate88 and run it again.
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
/** every input there is: [name, unit, lo, hi, def, audio, log, tip] */
const IN = [
${ins.map(x => '  ' + x).join(',\n')}
];
/** every output: [name, tip] */
const OUT = [${outs.join(', ')}];
/** [name, tip, life, heard, slots, its inputs, its outputs, its ports: [name, domain, role, tip]] */
const LIST = [
${units.map(x => '  ' + JSON.stringify(x)).join(',\n')}
];
/** the shipped patches */
const LIBRARY = [
${call('net.library').map(x => '  ' + JSON.stringify(x)).join(',\n')}
];
const input = (/** @type {number} */ i) => { const [name, unit, lo, hi, def, audio, log, tip] = /** @type {any[]} */ (IN[i]); return { name, unit, lo, hi, def, audio: !!audio, log: !!log, tip }; };
const by = new Map(LIST.map(q => { const [name, tip, life, heard, slots, i, o, p] = /** @type {any[]} */ (q);
  return [name, { name, tip, life, heard: !!heard, slots, in: i.map(input), out: o.map((/** @type {number} */ k) => ({ name: OUT[k][0], tip: OUT[k][1] })), port: p.map((/** @type {any[]} */ x) => ({ name: x[0], domain: x[1], role: x[2], tip: x[3] })) }]; }));
root.S88NetUnits = { get: (/** @type {string} */ name) => by.get(name) || null, all: () => [...by.values()], library: LIBRARY };
})();
`;
let was = ''; try { was = readFileSync(out, 'utf8'); } catch { /* none yet */ }
if (process.argv.includes('--write')) writeFileSync(out, text); else if (was !== text) { console.error('ui/os/core/net-units.js is stale: node tools/net_units.mjs --write'); process.exit(1); }
console.log(units.length + ' units, ' + text.length + ' bytes'); process.exit(0);
