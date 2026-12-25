// What a Move module is made of, from what plugins/bake.mjs wrote for the same instrument (plugin.json, bank.txt):
//   node move/bake.mjs BAKED ID OUT
// OUT/Baked.h             the knobs, presets and menus, for Module.cpp
// OUT/module/             what goes to the Move, but for the library: module.json, bank.txt, ui.js, ui_chain.js, LICENSE
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE);
const [baked, id, out] = process.argv.slice(2);
if (!out) { console.error('node move/bake.mjs BAKED ID OUT'); process.exit(2); }
const from = path.join(baked, id), module = path.join(out, 'module');
const it = JSON.parse(fs.readFileSync(path.join(from, 'plugin.json'), 'utf8'));
const bank = fs.readFileSync(path.join(from, 'bank.txt'), 'utf8');
const stands = bank.trim().split('\n').map(line => JSON.parse(line).p);
const stop = why => { throw new Error(`${id}: ${why}`); };

// the short word over a knob, where the whole one is too wide (docs/CONTROLS.md, section 1)
const SHORT = { Resonance: 'Reso', Contour: 'Env' };
const knobs = it.params.map(p => ({
  id: p.id, name: p.name === 'Contour' ? 'Env' : p.name, short: SHORT[p.name] || p.name,
  unit: p.unit, min: p.min, max: p.max, curve: p.curve || '',
}));
for (const p of it.params) {
  if (p.names) stop(p.name + ' has names, which move/screen.js cannot show yet');
  if (p.sets.length !== 1 || p.sets[0].sub) stop(p.name + ' moves more than one number');
}
for (const s of [...it.presets, ...it.params.flatMap(p => [p.id, p.name])]) if (/["\\]/.test(s)) stop('a quote in ' + s);

// ---- the host's own pages of knobs: eight at a time, and the presets by name
const pages = []; for (let i = 0; i < knobs.length; i += 8) pages.push(knobs.slice(i, i + 8));
const level = (page, i) => ({
  label: i ? `Knobs ${i * 8 + 1} to ${i * 8 + page.length}` : it.name, children: null, knobs: page.map(k => k.id),
  params: [...page.map(k => ({ key: k.id, label: k.name })), ...(pages[i + 1] ? [{ level: 'page' + (i + 2), label: 'More' }] : [])],
});
const hierarchy = { modes: null, levels: {
  root: { name: it.name, list_param: 'preset', count_param: 'preset_count', name_param: 'preset_name', children: 'page1', knobs: [], params: [] },
  ...Object.fromEntries(pages.map((p, i) => ['page' + (i + 1), level(p, i)])) } };
const params = knobs.map((k, i) => ({ key: k.id, name: k.name, type: 'float', min: 0, max: 1, step: 0.01, default: stands[0][i] }));

// ---- for the library
const c = s => JSON.stringify(s), f = x => (Number.isInteger(x) ? x + '.f' : x + 'f');
const header = `// Made by move/bake.mjs from plugins/catalog.json. Not kept: do not edit.
#pragma once
struct Knob { const char *id, *path; const double* t; int n; };
constexpr int KNOBS = ${knobs.length}, PRESETS = ${it.presets.length};
${it.params.map((p, i) => `constexpr double T${i}[] = { ${p.sets[0].t.join(', ')} };`).join('\n')}
constexpr Knob KNOB[KNOBS] = {
${it.params.map((p, i) => `  { ${c(p.id)}, ${c(JSON.stringify(p.sets[0].path))}, T${i}, ${p.sets[0].t.length} },`).join('\n')}
};
constexpr const char* PRESET[PRESETS] = { ${it.presets.map(c).join(', ')} };
constexpr float STAND[PRESETS][KNOBS] = {
${stands.map(s => `  { ${s.map(f).join(', ')} },`).join('\n')}
};
constexpr const char* HIERARCHY = ${c(JSON.stringify(hierarchy))};
constexpr const char* PARAMS = ${c(JSON.stringify(params))};
`;

// ---- for the Move
const about = {
  id: 'stellate-' + id, name: it.name, abbrev: it.name.slice(0, 4).toUpperCase(), version: it.version, description: it.tagline,
  author: 'STELLATE', license: 'MIT', ui: 'ui.js', ui_chain: 'ui_chain.js', dsp: 'dsp.so', api_version: 2, raw_midi: true,
  capabilities: { audio_out: true, audio_in: false, midi_in: true, midi_out: false, chainable: true, component_type: 'sound_generator' },
};
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const product = { name: it.name, presets: it.presets, knobs };
const ui = `${read('ui/controls-screen.js')}\n${read('move/screen.js')}
globalThis.chain_ui = globalThis.S88MoveScreen(${JSON.stringify(product)});\n`;
const alone = 'globalThis.init = chain_ui.init;\nglobalThis.tick = chain_ui.tick;\n'
  + 'globalThis.onMidiMessageInternal = chain_ui.onMidiMessageInternal;\n';
const manifest = JSON.stringify(about, null, 1) + '\n';
if (manifest.length > 8192) stop('module.json is over 8 KB, which Schwung will not read');

const write = (to, text) => { // (only what changed, so that nothing is compiled again for nothing)
  if (!fs.existsSync(to) || fs.readFileSync(to, 'utf8') !== text) fs.writeFileSync(to, text);
};
fs.mkdirSync(module, { recursive: true });
write(path.join(out, 'Baked.h'), header);
write(path.join(module, 'module.json'), manifest);
write(path.join(module, 'bank.txt'), bank);
write(path.join(module, 'ui_chain.js'), ui);
write(path.join(module, 'ui.js'), ui + alone);
write(path.join(module, 'LICENSE'), read('LICENSE'));
