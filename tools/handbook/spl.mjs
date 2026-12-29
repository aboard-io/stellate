// The same front end that parses a script on screen also reads the handbook.
// The compiler and disassembler remain the source of truth for DSP-88 listings.
import { readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { language } from '../spl_tests.mjs';
import { readInstructions } from '../instructions.mjs';

const fence = (lang, text) => '```' + lang + '\n' + text.trimEnd() + '\n```';
const libraryId = name => 'spl-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function prose(lines) {
  return lines.filter(s => !s.startsWith('# @')).map(s => s.replace(/^# ?/, '')).join('\n').trim();
}

function libraryPage(root, source, spl) {
  const name = basename(source, '.spl');
  const text = readFileSync(join(root, source), 'utf8').replaceAll('\r\n', '\n');
  const lines = text.split('\n');
  const parsed = spl.parse(text);
  if (parsed.error) throw Error(source + ': ' + parsed.error);
  const definitions = [...Object.values(parsed.defs), ...Object.values(parsed.dsps)];
  const namedExports = definitions.filter(fn => fn.exported);
  const visible = namedExports.length ? namedExports : definitions;
  visible.sort((a, b) => a.line - b.line);

  const header = lines.findIndex(s => !s.startsWith('#'));
  const intro = header === visible[0]?.line - 1 ? '' : prose(lines.slice(0, header));
  const imports = parsed.uses.map(dep => '[' + dep + '](#/' + libraryId(dep) + ')');
  const blocks = [
    '# ' + name,
    intro || spl.metadata(text).about,
    'Import with `use "' + name + '"`.',
    imports.length && 'Uses ' + imports.join(', ') + '.',
  ];
  for (const fn of visible) {
    const row = fn.line - 1;
    let from = row;
    while (lines[from - 1]?.startsWith('#')) --from;
    blocks.push('## ' + fn.f, '`' + lines[row].trim() + '`', prose(lines.slice(from, row)),
      '[Line ' + fn.line + '](repo:' + source + '#L' + fn.line + ')');
  }
  return { id: libraryId(name), title: name, group: 'SPL', source, markdown: blocks.filter(Boolean).join('\n\n') };
}

function instructionsPage(instructions) {
  const source = 'src/stellate88/Instructions.inc';
  const title = 'DSP-88 instructions';
  const blocks = [
    '# ' + title,
    'Read a [compiled delay](#/microcode-echo) beside its SPL source. ' +
    'Each row in a program selects an operation, register numbers and, when required, an immediate value stored in the instruction.',
    'Read the three operand slots in order: `d`, `a`, `b`. A dash means the slot is unused. ' +
    '`K` holds a scalar and `W` names a writable scalar. `B` holds an audio block, `Q` a biquad, ' +
    '`L` a delay line, `V` a vector and `F` a spectral frame.',
    'Base costs come from the verifier table. The verifier accounts for scalar batching, lane counts, ' +
    'frame sizes and sample regions when it prices a whole program. Use the verified total for a budget.',
  ];
  for (const { row, line, description } of instructions) {
    const [name, d, a, b, cost, scalar, imm, span = 0, limit = 0, version = 1] = row;
    const operands = [d, a, b].join(' ') + (imm ? (limit ? ' imm[0..' + limit + ']' : ' imm') : '');
    blocks.push('## ' + name, description,
      '`' + name + ' ' + operands + '` · ' + (scalar ? 'scalar' : 'block') +
      ' · base cost ' + cost + (span ? ' · register span ' + span : '') +
      ' · since v' + version + ' · [Line ' + line + '](repo:' + source + '#L' + line + ')');
  }
  return { id: 'microcode-instructions', title, group: 'Microcode', source, markdown: blocks.join('\n\n') };
}

function programPage(root, source, spl, chip) {
  const program = JSON.parse(readFileSync(join(root, source), 'utf8'));
  const result = chip.verify(program);
  if (!result.ok) throw Error(source + ': ' + result.error);
  const { title = program.name, about } = spl.metadata(program.spl);
  const ops = [...new Set(program.code.map(row => row[0]))].sort();
  const blocks = [
    '# ' + title,
    about || program.about,
    '**Standalone example.** Compare the SPL source with the compiled instructions below. ' +
      'The example name and its metadata may differ from the current effects menu. ' +
      'To try it as a new script, copy the block from `effect` through its final `end`.',
    'DSP-88 v' + program.mc + ' · ' + program.code.length + ' instructions · ' + result.cost + ' cycles per sample',
    '## Source', fence('spl', program.spl),
    '## Instructions',
    'The listing shows the stored program. Follow an operation to check its operands.',
    ops.map(op => '[' + op + '](#/microcode-instructions/' + op.toLowerCase() + ')').join(' · '),
    fence('text', chip.listing(program).join('\n')),
  ];
  return {
    id: 'microcode-' + basename(source, '.json'), title, source, group: 'Microcode',
    markdown: blocks.filter(Boolean).join('\n\n'),
  };
}

/** Read SPL and microcode as data. The build never runs a user script. */
export function splPages(root) {
  const spl = language().S88Spl;
  const dir = 'ui/spl/libraries/';
  const files = readdirSync(join(root, dir), { recursive: true }).sort();
  const libraries = files.filter(file => file.endsWith('.spl') && !file.endsWith('.test.spl'))
    .map(file => libraryPage(root, dir + file.replaceAll('\\', '/'), spl));

  const context = { window: {} };
  const filename = join(root, 'ui/os/core/micro.js');
  runInNewContext(readFileSync(filename, 'utf8'), context, { filename });
  const chip = context.window.S88Micro;
  const instructions = readInstructions(root);
  if (JSON.stringify(chip.OPS) !== JSON.stringify(instructions.map(i => i.row))) {
    throw Error('DSP-88 tables differ. Run node tools/instructions.mjs --write');
  }
  const effects = readdirSync(join(root, 'ui/micro')).sort().filter(file => file.endsWith('.json'))
    .map(file => programPage(root, 'ui/micro/' + file, spl, chip));
  return [...libraries, instructionsPage(instructions), ...effects];
}
