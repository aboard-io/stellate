// ANY DRAWING OF THE APP, SKETCHED (ui/kit/sketch-scene.js): every block and every thing of the Table comes out as a
// drawing with nothing broken in it, by hand and in clean lines.   node tests/sketch-scene.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
globalThis.window = globalThis;
const ui = f => new URL('../ui/' + f, import.meta.url);
await import(ui('lib/l10n/index.js')); globalThis.S88L10n ||= (await import(ui('lib/l10n/index.js'))).default;
for (const f of ['kit/sketch-paper.js', 'kit/sketch-scene.js']) await import(ui(f));
const S = window.S88SketchScene, sizes = [[220, 124], [350, 300], [560, 320]], bad = [];
const look = (name, scene) => { for (const plain of [false, true]) {
  window.S88Sketch.plain = plain; const t = S.svg(scene, { label: name }), n = (t.match(/<(path|circle|rect|text)\b/g) || []).length;
  if (!t.startsWith('<svg') || n < 2 || /NaN|undefined|Infinity/.test(t)) bad.push([name, plain, n]);
  const out = scene.parts.flatMap(p => p.line || []).filter(([x, y]) => x < -2 || y < -2 || x > scene.w + 2 || y > scene.h + 2); if (out.length) bad.push([name + ' sticks out', out.length, out[0]]);
} };
for (const b of Object.keys(S.BLOCKS)) for (const [w] of sizes) for (const v of [0, 0.5, 1]) for (const now of [null, { t: 1.7, on: true, vu: 0.8 }]) look(`${b} ${w} ${v}`, S.blocks([[b, v, v, v]], w, () => v, now));
const kinds = readdirSync(ui('table/things/'), { withFileTypes: true }).filter(d => d.isDirectory() && !['in', 'out'].includes(d.name)).map(d => d.name);
const without = kinds.filter(k => !existsSync(ui('synthbook/shapes/' + k + '.json'))); assert.deepEqual(without, [], 'node tools/synthbook.mjs shapes draws them');
for (const k of kinds) for (const [w, h] of sizes) look(`${k} ${w}`, S.fit(JSON.parse(readFileSync(ui('synthbook/shapes/' + k + '.json'))), w, h));
assert.deepEqual(bad.slice(0, 12), [], bad.length + ' are broken');
console.log(`ok   ${Object.keys(S.BLOCKS).length} blocks and ${kinds.length} things of the Table are drawn, by hand and clean`);
