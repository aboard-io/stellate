// The commands a script may run and their arguments' names, for the Studio's editor (ui/wb-ide.js), which says at once
// that a name is wrong: ui/spl/commands.json, { id: [argument, ...] }, one command a line.
//   node tools/spl_commands.mjs            write it
//   node tools/spl_commands.mjs --check    say if it is old
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const H = createRequire(import.meta.url)('../tests/headless.js').boot(); await H.ready;
const A = globalThis.window.S88App, at = new URL('../ui/spl/commands.json', import.meta.url), ids = A.splCommands();
const text = '{\n' + ids.map(id => JSON.stringify(id) + ':' + JSON.stringify(A.splArgs(id).map(([k]) => k))).join(',\n') + '\n}\n';
if (process.argv.includes('--check')) { if (!existsSync(at) || readFileSync(at, 'utf8') !== text) { console.error('spl commands: ui/spl/commands.json is old: node tools/spl_commands.mjs'); process.exit(1); } console.log('spl commands: up to date'); }
else { writeFileSync(at, text); console.log('spl commands: ' + ids.length + ' -> ui/spl/commands.json'); }
process.exit(0);
