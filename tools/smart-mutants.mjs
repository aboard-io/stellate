// Does the SMART MIX lab (tools/smart_lab.cpp, docs/SMART-MIX.md) notice a SMART MIX that is wrong? Each fault is put into
// a copy of the source, built and judged on a few demo songs: the line named must miss. The working tree is not touched.
//   node tools/smart-mutants.mjs [words of a fault's name]     a first run builds the engine, then a few minutes each
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), work = join(root, 'build-mutants'), tree = join(work, 'src'), out = join(work, 'build');
const EAR = 'src/stellate88/SmartListen.cpp', MIX = 'src/stellate88/SmartMix.cpp';
// [the fault, the file, what is there, what it becomes, the line that must miss]
const FAULTS = [
  ['each part takes its neighbour\'s loudness', EAR, 'ears[size_t(t)].push(', 'ears[size_t((t + 1) % nt)].push(', 'ear.lands'],
  ['the meter hears no K weighting', EAR, 'const double x = l.run(L[i]), y = r.run(R[i]);', 'const double x = L[i], y = R[i];', 'ear.lands'],
  ['the meter counts the silence', EAR, 'return abs > 0 ? db(over(std::max(-70.0, db(abs) - 10))) : -100;', 'return abs > 0 ? db(over(-200)) : -100;', 'ear.lands'],
  ['a fader goes half way', MIX, 'delta = -off; why', 'delta = -off / 2; why', 'ear.lands'],
  ['it hears two bars and no more', EAR, 'if (w.in || secs + w.bars * 4 * beat > most) continue;', 'if (w.in || secs > 0) continue;', 'ear.lands'],
  ['it never listens at all', EAR, 'if (!first.ok) return', 'if (true) return', 'ear.lands'],
  ['the trim forgets what the faders did', MIX, 'g0 - db10(sumP / sumP0) + (target', 'g0 + (target', 'ear.master'],
  ['the trim aims three decibels hot', MIX, '(target - heard.master) / opts', '(target + 3 - heard.master) / opts', 'ear.master'],
];
const SONGS = ['band-acid-house', 'band-afrobeat', 'band-bossa', 'band-jazz', 'band-river-road'].map(n => join(root, 'ui/songs', n + '.json'));

const words = process.argv.slice(2).join(' ').toLowerCase(), jobs = String(Math.max(2, cpus().length - 2));
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, stdio: ['ignore', 'ignore', 'pipe'], maxBuffer: 1 << 28 });
const build = () => run('cmake', ['--build', out, '--target', 's88smartlab', '-j', jobs]);
const misses = () => {
  const r = spawnSync(join(out, 's88smartlab'), ['--quick', '--jobs', '5', '--secs', '400', ...SONGS], { encoding: 'utf8', maxBuffer: 1 << 28 });
  return r.signal ? ['it crashed: ' + r.signal] : r.stdout.split('\n').filter(l => l.startsWith('MISS'));
};
mkdirSync(tree, { recursive: true });
run('rsync', ['-rlc', '--delete', '--exclude', 'build*', '--exclude', 'node_modules', '--exclude', '.git', '--exclude', '.claude', root + '/', tree + '/']);
if (!existsSync(join(out, 'CMakeCache.txt'))) run('cmake', ['-S', tree, '-B', out, '-DCMAKE_BUILD_TYPE=Release']);
const settle = () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1100); // (make counts in whole seconds)
for (const f of [EAR, MIX]) utimesSync(join(tree, f), new Date(), new Date());
build();
const first = misses();
if (first.length) { console.log('It misses before any fault: ' + first.join('; ')); process.exit(1); }
let escaped = 0, tried = 0;
for (const [what, file, from, to, line] of FAULTS) {
  if (words && !what.toLowerCase().includes(words)) continue;
  ++tried;
  const at = join(tree, file), good = readFileSync(at, 'utf8');
  if (good.split(from).length !== 2) { console.log('STALE   ' + what + ': its line is not in ' + file + ' once'); ++escaped; continue; }
  try {
    settle(); writeFileSync(at, good.replace(from, () => to)); build();
    const hit = misses().find(l => l.includes(line));
    console.log((hit ? 'caught  ' : 'ESCAPED ') + what + ': ' + (hit || line + ' still passes'));
    if (!hit) ++escaped;
  } finally { settle(); writeFileSync(at, good); }
}
build();
console.log(escaped ? escaped + ' of ' + tried + ' escaped' : 'all ' + tried + ' caught');
process.exit(escaped ? 1 : 0);
