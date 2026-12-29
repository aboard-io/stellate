// Keep the native initializers as the source so the chip can build without Node.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const kinds = { K_NONE: '-', K_KW: 'W', K_B: 'B', K_K: 'K', K_Q: 'Q', K_L: 'L', K_V: 'V', K_F: 'F' };

function number(token, frame) {
  if (/^\d+$/.test(token)) return Number(token);
  if (token === 'true' || token === 'false') return Number(token === 'true');
  const limit = /^(NF|NIR) - 1$/.exec(token);
  if (limit) {
    const def = frame.match(new RegExp('constexpr int ' + limit[1] + ' = ([0-9]+);'));
    if (def) return Number(def[1]) - 1;
  }
  throw Error('Unknown operand ' + token);
}

/**
 * Read the native verifier's instruction table in opcode order. Keep the
 * inline description and line number alongside each browser metadata row.
 * @param {string} root Absolute path of the Stellate checkout.
 */
export function readInstructions(root) {
  const dir = join(root, 'src/stellate88');
  const frame = readFileSync(join(dir, 'MicroFrame.h'), 'utf8');
  const lines = readFileSync(join(dir, 'Instructions.inc'), 'utf8').split('\n');
  const instructions = [];
  const names = new Set();
  for (const [index, line] of lines.entries()) {
    const [entry, ...comments] = line.split('//');
    const s = entry.trim();
    if (!s) continue;
    const match = /^\{ "([A-Z0-9_]+)", (.*) \},$/.exec(s);
    if (!match || names.has(match[1])) throw Error('Invalid instruction ' + s);
    names.add(match[1]);
    const fields = match[2].split(/,\s*/);
    const registers = fields.splice(0, 3).map(k => kinds[k]);
    if (registers.includes(undefined) || fields.length < 3 || fields.length > 6) throw Error(s);
    const row = [match[1], ...registers, ...fields.map(token => number(token, frame))];
    instructions.push({ row, line: index + 1, description: comments.join('//').trim() });
  }
  return instructions;
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const rows = readInstructions(root).map(instruction => instruction.row);
  const target = join(root, 'ui/os/core/micro.js');
  const src = readFileSync(target, 'utf8');
  const pattern = /\/\*OPS\*\/([\s\S]*?)\/\*END\*\//;
  const body = '[\n' + rows.map(row => '    ' + JSON.stringify(row)).join(',\n') + '\n  ]';
  const old = src.match(pattern)[1];
  if (process.argv.includes('--write')) {
    writeFileSync(target, src.replace(pattern, '/*OPS*/' + body + '/*END*/'));
  } else if (JSON.stringify(JSON.parse(old)) !== JSON.stringify(rows)) {
    throw Error('Stale DSP metadata. Run node tools/instructions.mjs --write');
  }
  console.log(rows.length + ' DSP instructions');
}
