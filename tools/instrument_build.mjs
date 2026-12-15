// THE INSTRUMENT GRAPH's scripts (docs/INSTRUMENT.md 10): runs each instruments/NAME.spl with instruments/lib.spl before
// it (through tools/spl.js, the app's own SPL) and keeps the JSON it says as instruments/NAME.json, which
// tests/instrument.cpp loads and plays and tools/port_render.cpp renders.
//   node tools/instrument_build.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dir = path.join(root, 'instruments');
const lib = fs.readFileSync(path.join(dir, 'lib.spl'), 'utf8');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'instrument-'));
let bad = 0;
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.spl') && f !== 'lib.spl').sort()) {
  const src = path.join(tmp, f);
  fs.writeFileSync(src, lib + '\n' + fs.readFileSync(path.join(dir, f), 'utf8'));
  const out = execFileSync(process.execPath, [path.join(root, 'tools/spl.js'), src, path.join(tmp, 'song.json')], { encoding: 'utf8' });
  const line = out.split('\n').find(l => l.startsWith('{"instrument"'));
  if (!line) { console.error(f + ': said no instrument'); bad++; continue; }
  const doc = JSON.parse(line);
  fs.writeFileSync(path.join(dir, f.replace(/\.spl$/, '.json')), JSON.stringify(doc, null, 1) + '\n');
  console.log(f + ' -> ' + f.replace(/\.spl$/, '.json') + ': ' + doc.parts.length + ' parts, ' + doc.joins.length + ' joins');
}
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(bad ? 1 : 0);
