// The graph of what STELLATE can do, written out (docs/GRAPH.md): ui/spl/commands.json, { id: { label, tip, args, writes ... } }, one
// command a line, as S88C.graph({ now: false }) tells it. script: a script may run it.
//   node tools/spl_commands.mjs            write it
//   node tools/spl_commands.mjs --check    say if it is old
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const H = createRequire(import.meta.url)('../tests/headless.js').boot(); await H.ready;
let seed = 1; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647; // (an example that picks one of many picks the same each time)
const { S88App: A, S88C: C } = globalThis.window, at = new URL('../ui/spl/commands.json', import.meta.url), graph = C.graph({ now: false }).sort((a, b) => (a.id < b.id ? -1 : 1)), ids = graph.map(x => x.id);
const text = '{\n' + graph.map(({ id, family, example, ...x }) => JSON.stringify(id) + ':' + JSON.stringify({ ...x, script: A.splHost.has(id) || undefined })).join(',\n') + '\n}\n';
if (process.argv.includes('--check')) { if (!existsSync(at) || readFileSync(at, 'utf8') !== text) { console.error('spl commands: ui/spl/commands.json is old: node tools/spl_commands.mjs'); process.exit(1); } console.log('spl commands: up to date'); }
else { writeFileSync(at, text); console.log('spl commands: ' + ids.length + ' -> ui/spl/commands.json'); }
process.exit(0);
