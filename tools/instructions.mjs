// Keep the native initializers as the source so the chip can build without Node.
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const frame = read('src/stellate88/MicroFrame.h');
const kinds = { K_NONE: '-', K_KW: 'W', K_B: 'B', K_K: 'K', K_Q: 'Q', K_L: 'L', K_V: 'V', K_F: 'F' };
function number(token) {
  if (/^\d+$/.test(token)) return Number(token);
  if (token === 'true' || token === 'false') return Number(token === 'true');
  const limit = /^(NF|NIR) - 1$/.exec(token);
  if (limit) {
    const def = frame.match(new RegExp('constexpr int ' + limit[1] + ' = ([0-9]+);'));
    if (def) return Number(def[1]) - 1;
  }
  throw Error('Unknown operand ' + token);
}
const rows = [], names = new Set();
for (const line of read('src/stellate88/Instructions.inc').split('\n')) {
  const s = line.split('//')[0].trim();
  if (!s) continue;
  const match = /^\{ "([A-Z0-9_]+)", (.*) \},$/.exec(s);
  if (!match || names.has(match[1])) throw Error('Invalid instruction ' + s);
  names.add(match[1]);
  const fields = match[2].split(/,\s*/);
  const registers = fields.splice(0, 3).map(k => kinds[k]);
  if (registers.includes(undefined) || fields.length < 3 || fields.length > 6) throw Error(s);
  rows.push([match[1], ...registers, ...fields.map(number)]);
}
const target = 'ui/os/core/micro.js', src = read(target);
const pattern = /\/\*OPS\*\/([\s\S]*?)\/\*END\*\//;
const body = '[\n' + rows.map(row => '    ' + JSON.stringify(row)).join(',\n') + '\n  ]';
const old = src.match(pattern)[1];
if (process.argv.includes('--write')) {
  writeFileSync(new URL(target, root), src.replace(pattern, '/*OPS*/' + body + '/*END*/'));
} else if (JSON.stringify(JSON.parse(old)) !== JSON.stringify(rows)) {
  throw Error('Stale DSP metadata. Run node tools/instructions.mjs --write');
}
console.log(rows.length + ' DSP instructions');
