// The factory's presets are programs (docs/STELLATE88.md 54, step 6): every script of ui/spl/presets, run
// (tools/presets.js --check), makes ui/presets/*.json to the byte; every script is in the index and nothing in the index
// is missing; and a preset changed in its script changes that preset in the file, and nothing else.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };

const index = JSON.parse(readFileSync(join(root, 'ui/spl/presets/index.json'), 'utf8'));
check(Object.keys(index).join() === 'patches,kits,fx,inserts,chains,mangles,grooves,ops,programs,models,gm,drones,recipes', 'the index has the eight kinds and the five kept elsewhere');
for (const [kind, files] of Object.entries(index)) {
  const on = readdirSync(join(root, 'ui/spl/presets', kind)).filter(f => f.endsWith('.spl')).map(f => f.replace(/\.spl$/, '')).sort();
  check(JSON.stringify(files.slice().sort()) === JSON.stringify(on), kind + ': a script for every file in the index, and no other');
}
const r = spawnSync('node', [join(root, 'tools/presets.js'), '--check'], { cwd: root, encoding: 'utf8' });
check(r.status === 0, 'the presets run from their scripts equal ui/presets exactly' + (r.status === 0 ? '' : ': ' + r.stderr.trim()));

// a preset edited in its script: on a copy, Acid bass's cutoff moved
const tmp = mkdtempSync(join(tmpdir(), 's88-presets-'));
try {
  cpSync(join(root, 'ui/spl/presets'), join(tmp, 'spl'), { recursive: true });
  cpSync(join(root, 'ui/presets'), join(tmp, 'out'), { recursive: true });
  const f = join(tmp, 'spl/patches/bass.spl'), src = readFileSync(f, 'utf8');
  const at = src.indexOf('name: "Acid bass"'), cut = /cut: (\d+)/g; cut.lastIndex = at;
  const m = cut.exec(src);
  writeFileSync(f, src.slice(0, m.index) + 'cut: 99' + src.slice(m.index + m[0].length));
  const env = Object.assign({}, process.env, { S88_PRESETS_SPL: join(tmp, 'spl'), S88_PRESETS_OUT: join(tmp, 'out') });
  const w = spawnSync('node', [join(root, 'tools/presets.js')], { cwd: root, encoding: 'utf8', env });
  const was = JSON.parse(readFileSync(join(root, 'ui/presets/patches.json'), 'utf8')), now = JSON.parse(readFileSync(join(tmp, 'out/patches.json'), 'utf8'));
  const moved = now.filter((p, i) => JSON.stringify(p) !== JSON.stringify(was[i])).map(p => p.name);
  check(w.status === 0 && now.find(p => p.name === 'Acid bass').patch.cut === 99 && moved.join() === 'Acid bass'
    && readFileSync(join(tmp, 'out/kits.json'), 'utf8') === readFileSync(join(root, 'ui/presets/kits.json'), 'utf8'),
  'a cutoff changed in the script is changed in patches.json, that preset alone: ' + (w.stderr || '').trim() + ' ' + moved.join());
  const c = spawnSync('node', [join(root, 'tools/presets.js'), '--check'], { cwd: root, encoding: 'utf8', env: Object.assign({}, env, { S88_PRESETS_OUT: join(root, 'ui/presets') }) });
  check(c.status === 1 && /patches\.json is not what its scripts make/.test(c.stderr), '--check says which file the scripts no longer make');
  const patchLine = src.split('\n').findIndex(line => line.includes('push(presets, patch({')) + 1;
  writeFileSync(f, src.replace('push(presets, patch({', 'push(presets, patch({ :'));
  const bad = spawnSync('node', [join(root, 'tools/presets.js'), 'patches'], { cwd: root, encoding: 'utf8', env });
  check(bad.status === 2 && bad.stderr.includes('patches/bass.spl:' + patchLine + ': '), 'a script that fails says its file and line: ' + bad.stderr.trim());
} finally { rmSync(tmp, { recursive: true, force: true }); }
process.exit(failures ? 1 : 0);
