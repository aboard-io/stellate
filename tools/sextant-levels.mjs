// THE SEXTANT'S LEVELS: turns each of its thirty-two sounds until it is as loud as another, and writes what that took into the table
// TRIM of ui/os/core/lab-sextant.js. Run it when a sound there is changed: node tools/sextant-levels.mjs
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const H = createRequire(import.meta.url)('../tests/headless.js').boot(); await H.ready;
const X = /** @type {any} */ (window).S88Sextant, file = new URL('../ui/os/core/lab-sextant.js', import.meta.url), out = {};
for (const p of X.PRESETS) { const s = p.make(), i = X.carriers(s)[0], at = window.S88SextantVoice.AT(i) + 16, was = s.fm[at] - (X.TRIM[p.id] || 0); X.levelled(s, X.HOME[p.family] || 60); const by = s.fm[at] - was; if (by) out[p.id] = by; }
const text = '{ ' + Object.entries(out).map(([k, v]) => `'${k}': ${v}`).join(', ') + ' }', was = readFileSync(file, 'utf8'), next = was.replace(/(const TRIM = .*? \()\{.*?\}(\);)/, (_, a, b) => a + text + b); writeFileSync(file, next); console.log(text); process.exit(0);
