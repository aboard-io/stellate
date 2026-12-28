// SPL's theory library is checked against the model itself (ui/model.js), so a scale or chord the machine plays is the one a
// script gets. What the libraries do is tested in SPL, beside each (ui/spl/libraries/NAME.test.spl).
import S88L10n from '../ui/lib/l10n/index.js';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({ S88L10n, window: {}, console });
vm.runInContext(readFileSync(join(root, 'ui/os/core/spl.js'), 'utf8'), ctx);
vm.runInContext(readFileSync(join(root, 'ui/model.js'), 'utf8'), ctx);
const P = ctx.window.S88Spl, M = ctx.window.S88;
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };

const got = [];
// test.value hands an expression's value back as data
const host = { song: () => ({}), has: id => id === 'test.value', check: () => [], whyNot: () => 'NO',
  exec: (id, a) => { got.push(JSON.parse(JSON.stringify(a.value ?? null))); return true; },
  lib: name => { try { return readFileSync(join(root, 'ui/spl/libraries', name + '.spl'), 'utf8'); } catch { return null; } } };
const USE = 'use "theory"\n';
// each expression's value, as data
const said = async (...exprs) => {
  got.length = 0;
  const r = await P.run(USE + exprs.map(e => 'test.value value=' + e).join('\n'), host);
  return r.ok ? { out: got.slice() } : { error: r.error + ' (line ' + r.line + ')' };
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const expect = async (expr, want, what) => {
  const r = await said(expr);
  check(!r.error && same(r.out[0], want), (what || expr) + ' is ' + JSON.stringify(want) + (r.error ? ': ' + r.error : same(r.out[0], want) ? '' : ', not ' + JSON.stringify(r.out[0])));
};

for (const [note, key, scale] of [[61, 0, 'MAJOR'], [66, 0, 'MAJOR'], [70, 9, 'MINOR'], [63, 2, 'PENTA MAJOR']])
  await expect('snap(' + note + ', ' + key + ', "' + scale + '")', M.snapToScale(note, { key, scale }), 'snap ' + note + ' in ' + scale + ' on ' + key + ' as M.snapToScale');
for (const [text, key, scale] of [['bVII', 0, 'MAJOR'], ['ii', 0, 'MAJOR'], ['V', 9, 'MINOR'], ['iv', 7, 'DORIAN'], ['#IV', 2, 'BLUES']]) {
  const want = M.degreeRoot(text, key, scale).root;
  const r = await said('numeral_root("' + text + '", ' + key + ', "' + scale + '") % 12');
  check(!r.error && r.out[0] === want, 'numeral_root("' + text + '") in ' + scale + ' on ' + key + ' has the root M.degreeRoot gives, ' + want + (r.error ? ': ' + r.error : ''));
}
{
  const r = await said('scale_table()', 'chord_table()', 'chord_qualities()', 'chord_symbols()');
  check(!r.error && Object.keys(M.SCALES).every(k => same(r.out[0][k], M.SCALES[k])), 'every scale is the model\'s (M.SCALES)');
  check(!r.error && ['ION', 'DOR', 'PHR', 'LYD', 'MIX', 'AEO', 'HAR', 'PENT', 'PMAJ'].every(k => k in r.out[0]), 'the genres\' modes are there by name');
  check(!r.error && same(Object.keys(r.out[1]).sort(), Object.keys(M.CHORD_TONES).sort()) && M.CHORD_QUALITIES.every(q => same(r.out[1][q], M.CHORD_TONES[q])), 'every chord quality\'s tones are the model\'s (M.CHORD_TONES)');
  check(!r.error && same(r.out[2], M.CHORD_QUALITIES), 'the qualities in the model\'s order (M.CHORD_QUALITIES)');
  check(!r.error && M.CHORD_QUALITIES.every(q => r.out[3][q] === M.CHORD_QUALITY_NAMES[q]), 'the chord symbols are the model\'s (M.CHORD_QUALITY_NAMES)');
}
for (const q of M.CHORD_QUALITIES) await expect('chord_tones("' + q + '")', M.CHORD_TONES[q], 'chord_tones("' + q + '")');
for (const q of M.CHORD_QUALITIES) await expect('chord_quality("' + M.CHORD_QUALITY_NAMES[q] + '")', q, 'chord_quality reads the symbol "' + M.CHORD_QUALITY_NAMES[q] + '"');

console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
