// The machines that the Fourth Hand comes with are scripts of its own commands (ui/spl/clockworks). Here each is run, and what
// then stands on the plate is written to ui/os/core/fourth-starts.js, which a page reads at once.
//   node tools/fourth-starts.mjs           write it
//   node tools/fourth-starts.mjs --check   say if it is out of date
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const at = f => fileURLToPath(new URL('../ui/' + f, import.meta.url)), OUT = at('os/core/fourth-starts.js');
const H = createRequire(import.meta.url)('../tests/headless').boot();
await H.ready;
const { S88C: C, S88App: A, S88Spl: Spl, S88LabStore: Store } = global.window;

const made = [];
for (const f of readdirSync(at('spl/clockworks')).filter(f => f.endsWith('.spl')).sort()) {
  await C.exec('song.init', {}, { confirmed: true });
  const r = await Spl.run(readFileSync(at('spl/clockworks/' + f), 'utf8'), A.splHost);
  if (!r.ok) { process.stderr.write(`ui/spl/clockworks/${f}, line ${r.line}: ${r.error}` + "\n"); process.exit(1); }
  const { preset, next, ...s } = JSON.parse(JSON.stringify(Store.state('fourth')));
  for (const p of s.parts) { delete p.came; delete p.cameLen; }
  made.push([f.slice(0, -4), s]);
}
const rows = ([id, { parts, ...rest }]) => `  ${id}: { ...${JSON.stringify(rest)}, parts: [\n${parts.map(p => '    ' + JSON.stringify(p) + ',\n').join('')}  ] },\n`;
const text = '// Written by node tools/fourth-starts.mjs from ui/spl/clockworks. Change the scripts there.\n'
  + "// Defines window.S88FourthStarts: the machines by name, as the Fourth Hand's state has them (lab-fourth.js).\n"
  + "(function (/** @type {any} */ root) {\n'use strict';\nroot.S88FourthStarts = {\n" + made.map(rows).join('')
  + "};\n})(typeof window !== 'undefined' ? window : globalThis);\n";
if (process.argv.includes('--check')) {
  if (readFileSync(OUT, 'utf8') !== text) { process.stderr.write("ui/os/core/fourth-starts.js is out of date: node tools/fourth-starts.mjs\n"); process.exit(1); }
  process.stdout.write('ui/os/core/fourth-starts.js: up to date' + "\n");
} else { writeFileSync(OUT, text); process.stdout.write('clockworks ' + made.length + '\n'); }
process.exit(0);
