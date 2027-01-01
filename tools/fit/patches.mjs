// The patches of the model kit (ui/model-kit.js) and of the factory's presets by name, as the engine takes them, for
// tools/fit/play.cpp: node tools/fit/patches.mjs [--root DIR] OUT.json [id or preset name ...]   (none: every wind,
// brass, reed and organ)
import { resonator } from '../instruments/resonator.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import presetLibrary from '../../ui/library.js';
const { named } = presetLibrary;

const args = process.argv.slice(2);
const ri = args.indexOf('--root');
const root = ri >= 0 ? resolve(args.splice(ri, 2)[1]) : join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => readFileSync(join(root, 'ui', f));
const window = {};
const fetch = async f => ({ ok: true, text: async () => read(f).toString() });
for (const f of ['os/core/spl.js', 'spl-bridge.js', 'model.js', 'model-tuning.js', 'model-kit.js'])
  runInNewContext(read(f).toString(), { window, fetch, performance, structuredClone, TextEncoder, TextDecoder, console });
await window.S88SplBridge.ensureReady();
const kit = window.S88ModelKit.build(window.S88SplBridge.meta, window.S88SplBridge.physicalInstrument);
const [out, ...names] = args;
const FAM = ['WIND', 'BRASS', 'doubleReed', 'freeReed', 'flue', 'organ'];
const factory = JSON.parse(read('presets/patches.json')).map(p => p.patch.instrument ? { ...p, patch: resonator(p.patch) } : p);
const want = names.length ? names : [...kit.models.filter(m => FAM.includes(m.family)).map(m => m.id), 'great',
  ...factory.filter(p => (p.patch.ops ?? []).some(o => o && ['WIND', 'BRASS'].includes(o.type))).map(p => p.name)];
const all = {};
for (const n of want) {
  const f = named(factory, n);
  all[n] = f ? f.patch : (await kit.preset(n)).patch;
}
writeFileSync(out, JSON.stringify(all));
console.log(Object.keys(all).join(', '));
