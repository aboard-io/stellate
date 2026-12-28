// The sketches written in SPL (ui/spl/sketches), compiled, as their rooms and commands read them: ui/os/app/sketches.js.
// A sketch is read and checked here first, so one that is wrong never gets there. It needs data of its own (what was
// drawn), so it is not in the library with the other effects.
//   node tools/spl_sketches.mjs           write it
//   node tools/spl_sketches.mjs --check   say if it is out of date
import S88L10n from '../ui/lib/l10n/index.js';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const at = f => fileURLToPath(new URL('../ui/' + f, import.meta.url));
const OUT = at('os/app/sketches.js');
const page = vm.createContext({ S88L10n, console });
page.window = page;
for (const f of ['micro.js', 'micro-frame.js', 'spl.js', 'spl-bands.js', 'spl-effect.js'])
  vm.runInContext(readFileSync(at('os/core/' + f), 'utf8'), page);

const made = readdirSync(at('spl/sketches')).filter(f => f.endsWith('.spl')).sort().map(f => {
  const text = readFileSync(at('spl/sketches/' + f), 'utf8');
  try {
    const { prog, face } = page.S88Effect.from(text);
    const spl = text.slice(text.search(/^effect\s/m)).trim() + '\n';
    return [f.slice(0, -4), { prog: { ...prog, spl }, controls: face.controls }];
  } catch (e) {
    console.error(`ui/spl/sketches/${f}, line ${e.line}: ${e.message}`);
    process.exit(1);
  }
});
const text = '// Written by node tools/spl_sketches.mjs from ui/spl/sketches. Change the scripts there.\n'
  + "'use strict';\nwindow.S88App.sketches = {\n"
  + made.map(([name, x]) => JSON.stringify(name) + ': ' + JSON.stringify(x) + ',\n').join('') + '};\n';

if (process.argv.includes('--check')) {
  let was = '';
  try { was = readFileSync(OUT, 'utf8'); } catch { /* none yet */ }
  if (was !== text) {
    console.error('ui/os/app/sketches.js is out of date: node tools/spl_sketches.mjs');
    process.exit(1);
  }
  console.log('ui/os/app/sketches.js: up to date');
} else {
  writeFileSync(OUT, text);
  console.log('sketches ' + made.length);
}
