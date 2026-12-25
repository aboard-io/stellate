// Where the sound of each modelled instrument leaves it, for the engine's pair of microphones (src/stellate88/Capture.h):
// src/stellate88/CaptureTable.h, written from the pictures' own measurements (ui/kit/model-shapes.js), so a microphone in the
// Studio's picture is where the engine has it. After a shape is changed: node tools/model_shapes.mjs --write, and build the
// engine. Without --write it says whether the table is stale.
import { readFileSync, writeFileSync } from 'node:fs';
await import('../ui/kit/keybed.js');
await import('../ui/kit/model-shapes.js');
const out = new URL('../src/stellate88/CaptureTable.h', import.meta.url), num = x => { const s = String(+x.toFixed(3)); return (/\./.test(s) ? s : s + '.') + 'f'; };
const all = globalThis.S88ModelShapes.rows();
const text = `#pragma once
// Made by tools/model_shapes.mjs from ui/kit/model-shapes.js: change a shape there and run it again.
namespace s88::eng {
// An instrument under the microphones, in metres: its lowest and highest keys, the area they are placed over, and where its
// attack and its body sound from at the lowest key and at the highest.
struct CaptureShape { float lo, hi, w, d, ax0, ay0, ax1, ay1, bx0, by0, bx1, by1; };
${all.map(t => `constexpr CaptureShape CAPTURE_${t.type}[] = {\n${t.rows.map(r => `    { ${r.n.map(num).join(', ')} }, // ${r.name}`).join('\n')}\n};`).join('\n')}
}
`;
let was = ''; try { was = readFileSync(out, 'utf8'); } catch { /* none yet */ }
if (process.argv.includes('--write')) writeFileSync(out, text); else if (was !== text) { console.error('src/stellate88/CaptureTable.h is stale: node tools/model_shapes.mjs --write'); process.exit(1); }
console.log(all.reduce((n, t) => n + t.rows.length, 0) + ' instruments');
