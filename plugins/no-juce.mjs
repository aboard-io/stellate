// Only walk the plug-in graph. The comparison host may use JUCE in the same tree.
import { execFileSync } from 'node:child_process';

const [dir, ninja, ...binaries] = process.argv.slice(2);
if (!dir || !ninja || !binaries.length) throw new Error('No plug-ins to check');
const run = (/** @type {string} */ file, /** @type {string[]} */ args) =>
  execFileSync(file, args, { cwd: dir, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
function check(/** @type {string} */ text) {
  // The checkout itself can be called stellate-jucefree.
  const bad = text.match(/(?:^|[\/\s="']|-D|-I|-l)(?:lib)?juce(?:[\/_.:-]|$)|__?ZNK?4juce/im);
  if (bad) throw new Error('JUCE dependency near ' + text.slice(Math.max(0, (bad.index || 0) - 45), (bad.index || 0) + 100));
}
const commands = run(ninja, ['-t', 'commands', 'plugins']);
check(commands);
const objects = [...commands.matchAll(/ -o ([^\s]+\.o) /g)].map(m => m[1] || '');
if (!objects.length) throw new Error('No plug-in object files in the build graph');
for (let i = 0; i < objects.length; i += 32) {
  const deps = run(ninja, ['-t', 'deps', ...objects.slice(i, i + 32)]);
  if (/deps not found|STALE/.test(deps)) throw new Error('Build all selected plug-ins before checking headers');
  check(deps);
}
for (const file of binaries) {
  check(run('otool', ['-L', file]));
  check(run('nm', ['-a', file]));
}
console.log(objects.length, 'objects and', binaries.length, 'binaries checked');
