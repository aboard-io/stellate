// The songs in one line, before a change and after it, as loud as each other: NAME-before.wav and NAME-after.wav, 24 kHz mono, in
// build/listen/lines-ab. Before is a git revision, with its own engine, sounds and songs; after is this tree.
//   node tools/listen/lines.mjs REVISION [seconds, 40] [acid minuet ...]
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../../', import.meta.url)), OUT = ROOT + 'build/listen/lines-ab/', [rev = 'HEAD', seconds = '40', ...ids] = process.argv.slice(2);
const git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 30 }), sha = git('rev-parse', '--short=8', rev).toString().trim(), old = ROOT + 'build/listen/lines-rev/' + sha + '/';
if (!existsSync(old + 'ui')) { mkdirSync(old, { recursive: true }); execFileSync('tar', ['-x', '-C', old], { input: git('archive', sha, 'ui', 'tools', 'tests', 'package.json') }); symlinkSync(ROOT + 'node_modules', old + 'node_modules'); }
for (const [from, to] of [[old, 'before'], [ROOT, 'after']]) { const r = spawnSync(process.execPath, [ROOT + 'tools/lines_wav.mjs', ...ids], { env: { ...process.env, LINES_FROM: from, LINES_TO: OUT + to, LINES_SECONDS: seconds }, encoding: 'utf8' }); if (r.status) throw new Error(to + ': ' + r.stderr); }
const read = f => { const b = readFileSync(f); return { b, x: Array.from({ length: (b.length - 44) / 2 }, (_, i) => b.readInt16LE(44 + i * 2) / 32768) }; }, rms = x => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length), db = v => (20 * Math.log10(v)).toFixed(1);
for (const f of readdirSync(OUT + 'after').filter(f => f.endsWith('.wav') && (!ids.length || ids.includes(f.slice(0, -4))) && existsSync(OUT + 'before/' + f))) {
  const pair = ['before', 'after'].map(k => ({ k, ...read(OUT + k + '/' + f) })), peak = x => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
  // both to -20 dB, or as far as the one with the higher peak lets them
  const to = Math.min(0.1, ...pair.map(({ x }) => 0.89 * rms(x) / peak(x))); console.log(f.slice(0, -4).padEnd(8), 'both', db(to), 'dB', pair.map(p => p.k + ' was ' + db(rms(p.x))).join(', '));
  for (const { k, b, x } of pair) { const by = to / rms(x); x.forEach((v, i) => b.writeInt16LE(Math.round(v * by * 32767), 44 + i * 2)); writeFileSync(OUT + f.replace('.wav', '-' + k + '.wav'), b); }
}
