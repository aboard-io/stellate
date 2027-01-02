// The racks brought to one loudness, that of every other preset: each rack's sound measured by the
// leveller (tools/level_presets.cpp) and its trim written into its script as patch.value key="gain".
//   node tools/rack_levels.mjs [--write] [id...]      (s88level built: in build/engine, or where S88LEVEL says)
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { R, M, Doc, Hosts, lib, init } = await import('../tests/hosts-kit.mjs');
const root = new URL('../', import.meta.url).pathname, dir = root + 'ui/spl/racks/', args = process.argv.slice(2), write = args.includes('--write'), want = args.filter(a => a !== '--write');
// (each is measured where its own pattern plays it, acid(36, ...) or chords(48, ...): a bass low, a lead high; else at its pattern's first note; one with no line at C3, as every preset is)
const ids = readdirSync(dir).filter(f => f.endsWith('.spl')).map(f => f.slice(0, -4)).filter(id => !want.length || want.includes(id));
const line = /\n *patch\.value key="gain" value=[-\d.]+/, list = [];
for (const id of ids) {
  await init(1); const src = readFileSync(dir + id + '.spl', 'utf8').replace(line, ''), b = await R.run(src, { lib }); if (!b.ok) throw new Error(id + ' line ' + b.line + ': ' + b.error);
  Doc.dispatch(R.mountOps(M.song, 0, b.built[0]), { label: 'RACK' }); const root = /\b(?:acid|chords)\((\d+)/.exec(src);
  const song = Hosts.expand(M.song);
  list.push({ name: id, patch: song.tracks[0].patch, micro: song.micro || [], tables: song.tables || [], home: root ? +root[1] : b.built[0].notes[0] ? b.built[0].notes[0].n : 48 });
}
const at = join(mkdtempSync(join(tmpdir(), 'classics-')), 'sounds.json'); writeFileSync(at, JSON.stringify(list));
for (const row of execFileSync(process.env.S88LEVEL || root + 'build/engine/s88level', ['sounds', at], { encoding: 'utf8' }).trim().split('\n')) {
  const [id, trim, loud, peak] = row.split('\t'); console.log(id.padEnd(26), loud + ' LUFS', 'peak ' + peak, 'trim ' + trim);
  if (+loud < -60) { console.log('  (silent by itself: an effect)'); continue; }
  if (!write) continue; const f = dir + id + '.spl', src = readFileSync(f, 'utf8').replace(line, ''); const put = src.replace(/\n( *)(pattern\.length|play\(.*)/, (m, pad, a) => { const g = pad + 'patch.value key="gain" value=' + trim; return a === 'pattern.length' ? '\n' + g + m : m + '\n' + g; }); // (inside a script's own function, as far in as it is)
  if (put === src) throw new Error(id + ': nowhere to put its trim'); writeFileSync(f, put);
}
process.exit(0);
