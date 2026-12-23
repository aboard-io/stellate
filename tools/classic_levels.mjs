// The classics' racks (docs/CLASSICS.md) brought to one loudness, that of every other preset: each rack's sound measured by the
// leveller (tools/level_presets.cpp) and its trim written into its script as patch.value key="gain".
//   node tools/classic_levels.mjs [--write] [id...]      (build/engine/s88level built)
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { R, M, Doc, Hosts, lib, init } = await import('../tests/hosts-kit.mjs');
const root = new URL('../', import.meta.url).pathname, dir = root + 'ui/spl/racks/', args = process.argv.slice(2), write = args.includes('--write'), want = args.filter(a => a !== '--write');
// where each is measured: a bass low, the rest at C3 as every preset is
const HOME = { silverfish: 36, walnut: 48, quintet: 48, 'field-case': 48 };
const ids = readdirSync(dir).filter(f => f.endsWith('.spl')).map(f => f.slice(0, -4)).filter(id => (want.length ? want.includes(id) : /^use "classics"/m.test(readFileSync(dir + id + '.spl', 'utf8'))));
const line = /\npatch\.value key="gain" value=[-\d.]+/, list = [];
for (const id of ids) {
  await init(1); const src = readFileSync(dir + id + '.spl', 'utf8').replace(line, ''), b = await R.run(src, { lib }); if (!b.ok) throw new Error(id + ' line ' + b.line + ': ' + b.error);
  Doc.dispatch(R.mountOps(M.song, 0, b.built[0]), { label: 'RACK' }); const kind = Object.keys(HOME).find(k => id.startsWith(k));
  list.push({ name: id, patch: Hosts.expand(M.song).tracks[0].patch, home: (kind && HOME[kind]) || 48 });
}
const at = join(mkdtempSync(join(tmpdir(), 'classics-')), 'sounds.json'); writeFileSync(at, JSON.stringify(list));
for (const row of execFileSync(root + 'build/engine/s88level', ['sounds', at], { encoding: 'utf8' }).trim().split('\n')) {
  const [id, trim, loud, peak] = row.split('\t'); console.log(id.padEnd(26), loud + ' LUFS', 'peak ' + peak, 'trim ' + trim);
  if (!write) continue; const f = dir + id + '.spl', src = readFileSync(f, 'utf8').replace(line, ''); writeFileSync(f, src.replace(/\npattern\.len/, '\npatch.value key="gain" value=' + trim + '\npattern.len'));
}
process.exit(0);
