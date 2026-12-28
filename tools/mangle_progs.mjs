// The machine's own mangles written in SPL (docs/STELLATE88.md 55): CHORD, HARMONY, ROLL, ECHO and SPLIT are their
// scripts in ui/spl/mangles, and the machine plays those. This compiles each (as SPL reads a `mangle` block: S88Mangle,
// S88Note.compile) and writes what the two sides keep of them: the programs the engine runs
// (src/stellate88/MangleProgs.h) and the designs OPEN THE MACHINE'S opens (S88Note.PORTS, in ui/os/core/micro-note.js).
//   node tools/mangle_progs.mjs           write both
//   node tools/mangle_progs.mjs --check   say whether both are as the scripts make them (exit 1 if not)
import S88L10n from '../ui/lib/l10n/index.js';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PORTS = [['CHORD', 'MG_CHORD'], ['HARMONY', 'MG_HARMONY'], ['ROLL', 'MG_ROLL'], ['ECHO', 'MG_ECHO'], ['SPLIT', 'MG_SPLIT']];
const NOTE_JS = join(root, 'ui/os/core/micro-note.js'), HEADER = join(root, 'src/stellate88/MangleProgs.h');
const BEGIN = '  // ---- PORTS: made by tools/mangle_progs.mjs from ui/spl/mangles (do not edit here)', END = '  // ---- end of PORTS';

/** each port: { name, type, about, defaults, graph, nm, spl (the block as written) } as its script makes it */
export function made(src = f => readFileSync(join(root, f), 'utf8')) {
  const ctx = vm.createContext({ S88L10n, console }); ctx.window = ctx;
  for (const f of ['micro.js', 'micro-note.js', 'spl.js', 'spl-mangle.js']) vm.runInContext(src('ui/os/core/' + f), ctx);
  return PORTS.map(([name, type]) => {
    const file = 'ui/spl/mangles/' + name.toLowerCase() + '.spl', r = ctx.S88Spl.parse(src(file));
    if (!r.ok) throw new Error(file + ', line ' + r.line + ': ' + r.error);
    const g = r.prog.find(x => x.k === 'expr' && x.e.f === 'mangle_build').e.args[1].args[0].v;
    const graph = { knobs: g.knobs, nodes: g.nodes.map(([id, t, x, y, p]) => ({ id, type: t, x, y, p })), wires: g.wires.map(([from, to, inp]) => ({ from, out: 'v', to, in: inp })) };
    const c = ctx.S88Note.compile(graph, name);
    if (!c.ok) throw new Error(file + ': ' + c.error);
    return { name, type, about: g.about, defaults: g.starts, graph, nm: c.prog.nm, spl: g.spl };
  });
}

const jsOf = ports => [BEGIN, '  const PORTS = /** @type {Record<string, { graph: MicroGraph, about: string, defaults: number[], spl?: string }>} */ ({',
  ...ports.map(p => '    ' + p.name + ': ' + JSON.stringify({ about: p.about, defaults: p.defaults, graph: p.graph, spl: p.spl }) + ','), '  });', END].join('\n');
const headerOf = ports => ['// The machine\'s own mangles written in SPL (docs/STELLATE88.md 55): ui/spl/mangles\' scripts compiled to the note',
  '// microcode. Made by tools/mangle_progs.mjs: do not edit (tests/mangle.test.mjs holds it to the scripts).',
  '#pragma once', '#include "Mangles.h"', '', 'namespace s88 {', '',
  'struct BuiltinNoteProg { int type; int n; int32_t code[NOTE_MAX][5]; };', 'inline const BuiltinNoteProg BUILTIN_NOTE_PROGS[] = {',
  ...ports.map(p => '    { ' + p.type + ', ' + p.nm.length + ', { ' + p.nm.map(q => '{ ' + q.join(', ') + ' }').join(', ') + ' } }, // ' + p.name),
  '};', '', '} // namespace s88', ''].join('\n');

/** the two files as the scripts make them: [[path, text]] */
export function files(src) {
  const ports = made(src), js = readFileSync(NOTE_JS, 'utf8'), a = js.indexOf(BEGIN), b = js.indexOf(END);
  if (a < 0 || b < 0) throw new Error('micro-note.js has no PORTS markers');
  return [[NOTE_JS, js.slice(0, a) + jsOf(ports) + js.slice(b + END.length)], [HEADER, headerOf(ports)]];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = files(), check = process.argv.includes('--check');
  let stale = 0;
  for (const [f, t] of out) { let had = ''; try { had = readFileSync(f, 'utf8'); } catch (e) { had = ''; } if (had !== t) { ++stale; if (!check) writeFileSync(f, t); console.log((check ? 'STALE ' : 'wrote ') + f); } }
  process.exit(check && stale ? 1 : 0);
}
