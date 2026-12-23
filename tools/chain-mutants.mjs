// Does the audit of the signal chain (s88chain, docs/SIGNAL-CHAIN.md) catch a fault? Each fault here is put into a copy of
// the source, the copy is built and the audit run on it: the check named must fail. The working tree is not touched.
//   node tools/chain-mutants.mjs [words of a fault's name]    a first run builds the whole engine (minutes), then seconds each
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), work = join(root, 'build-mutants'), tree = join(work, 'src'), out = join(work, 'build');
// [the fault, the file, what is there, what it becomes, the check that must fail]
const FAULTS = [
  ['a strip a hundredth of a decibel off on the left', 'src/stellate88/Process.cpp', 'aL[t] = &trackBuf[size_t(t * 2 * maxBlock)];', 'aL[t] = &trackBuf[size_t(t * 2 * maxBlock)]; for (int q = 0; q < n; ++q) aL[t][q] *= 1.00115f;', 'clean.balance48'],
  ['the PDC forgets a group in a group', 'src/stellate88/Process.cpp', 'pdc.groupIn[o] = std::max(pdc.groupIn[o], L);', '(void)o;', 'pdc.cascade'],
  ['the PDC forgets a DRIVE is late', 'src/stellate88/Insert.cpp', 'const int one = sr > 50000 ? 2 : 4;', 'const int one = 0;', 'pdc.drive'],
  ['the meter a quarter of a decibel out', 'src/stellate88/Master.cpp', '-0.691 + 10', '-0.441 + 10', 'meter.lufs48'],
  ['the limiter looks only at the samples', 'src/stellate88/Master.cpp', 'pk = std::max(pk, TruePeak::between(*tpTaps, w, ceil));', 'pk = std::max(pk, std::fabs(w[TP_HALF - 1]));', 'limiter.ceiling48'],
  ['the EQ\'s bell warped at the top', 'src/stellate88/Eq.cpp', '&& kind == BELL) return', '&& kind == LOW_SHELF + 99) return', 'eq.bell48'],
  ['the DRIVE at twice the rate, not four times', 'src/stellate88/Shaper.h', 'times = sr > 50000 ? 2 : 4;', 'times = 2;', 'alias.drive.insert.48'],
  ['a compressor a tenth too gentle', 'src/stellate88/Insert.cpp', 'dyn::compGainDb(lv, thr, rat);', 'dyn::compGainDb(lv, thr, rat) * 0.9f;', 'dyn.curve'],
  ['a mute with no ramp', 'src/stellate88/Insert.cpp', 'const float k = float(1 - s88m::exp(-1 / (0.004 * sr)));', 'const float k = 1; if (muted) tl0 = tr0 = 0;', 'move.mute'],
  ['a fader in steps, a block at a time', 'src/stellate88/Insert.cpp', 'const float k = float(1 - s88m::exp(-1 / (0.004 * sr)));', 'const float k = 1; tl0 = tl; tr0 = tr;', 'move.fader'],
  ['a NaN past every catch but the last', 'src/stellate88/Process.cpp', 'return !((a[0] + a[1]) + (a[2] + a[3]) == 0.f);', 'return false;', 'heal.others'],
  ['the EQ not cleared after a NaN', 'src/stellate88/Process.cpp', 'eqs[t].reset(); ++st.healed;', '++st.healed;', 'heal.eq'],
  ['the sampler\'s SINC without its cut', 'src/stellate88/Sinc.h', 'step * cut > 1.0001', 'step * cut > 1e9', 'read.sample.fold.sinc'],
  ['a take read a phase at a time', 'src/stellate88/Warp.cpp', 'const float g = x - float(ph);', 'const float g = 0;', 'read.take.10k'],
  ['the dither left out', 'src/stellate88/Master.cpp', '                if (m.dither) {', '                if (false) {', 'dither'],
];

const words = process.argv.slice(2).join(' ').toLowerCase(), jobs = String(Math.max(2, cpus().length - 2));
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, stdio: ['ignore', 'ignore', 'pipe'], maxBuffer: 1 << 28 });
const build = () => run('cmake', ['--build', out, '--target', 's88chain', '-j', jobs]);
/** the checks that missed; every one, when the audit did not finish */
const misses = part => {
  const r = spawnSync(join(out, 's88chain'), ['--only', part], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.signal) return ['it crashed: ' + r.signal];
  return r.stdout.split('\n').filter(l => /^(MISS|colour) /.test(l)).map(l => l.split(/\s+/).slice(1, 4).join(' '));
};

mkdirSync(tree, { recursive: true });
run('rsync', ['-rlc', '--delete', '--exclude', 'build*', '--exclude', 'node_modules', '--exclude', '.git', '--exclude', '.claude', root + '/', tree + '/']);
if (!existsSync(join(out, 'CMakeCache.txt'))) run('cmake', ['-S', tree, '-B', out, '-DCMAKE_BUILD_TYPE=Release']);
const settle = () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1100); // (make counts in whole seconds)
const picked = FAULTS.filter(([what]) => !words || what.toLowerCase().includes(words));
for (const f of new Set(FAULTS.map(f => f[1]))) utimesSync(join(tree, f), new Date(), new Date()); // (a run stopped half way left a fault built)
build();
const before = new Map(picked.map(f => [f[4], misses(f[4])]));
let escaped = 0, tried = 0;
for (const [what, file, from, to, check] of picked) {
  ++tried;
  const at = join(tree, file), good = readFileSync(at, 'utf8');
  if (good.split(from).length !== 2) { console.log('STALE   ' + what + ': its line is not in ' + file + ' once'); ++escaped; continue; }
  try {
    settle();
    writeFileSync(at, good.replace(from, () => to));
    build();
    const now = misses(check), was = before.get(check), caught = !was.length && now.length > 0;
    console.log((caught ? 'caught  ' : 'ESCAPED ') + what + ': ' + (was.length ? 'failed before the fault: ' + was[0] : now[0] || check + ' still passes'));
    if (!caught) ++escaped;
  } finally { settle(); writeFileSync(at, good); }
}
console.log(tried - escaped + ' of ' + tried + ' faults caught');
process.exit(escaped ? 1 : 0);
