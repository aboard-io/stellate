// WHICH KINDS OF FILES ARE STILL SHOWN AS TEXT, in any folder that git knows: the commonest first, so that the next kind to write is the one that
// tells most (docs/ZUI-KINDS.md). MIT
//   node tools/atlas/kinds-wanted.mjs [FOLDER]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createKinds } from './kinds.mjs';

const root = path.resolve(process.argv[2] || '.'), kinds = createKinds();
const files = execFileSync('git', ['ls-files', '-z', '--recurse-submodules'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter(Boolean);
/** how many there are of each, and one of them @typedef {Map<string, { n: number, eg: string }>} Count */
/** @type {Count} */ const plain = new Map();
/** @type {Count} */ const told = new Map();
for (const f of files) {
  const at = path.join(root, f);
  /** @type {import('node:fs').Stats} */ let s;
  try { s = fs.lstatSync(at); } catch { continue; }
  if (!s.isFile() || !s.size || s.size > 2e6) continue;
  const text = fs.readFileSync(at, 'utf8');
  if (text.slice(0, 4096).includes('\0')) continue;
  const kind = kinds.of(f, text)[0], name = path.basename(f);
  // (files of one shape are often in one folder: that tells more than the end of their names)
  const like = kind ? kind.id : name.includes('.', 1) ? `.${name.split('.').pop()} in ${path.dirname(f).split('/').slice(0, 3).join('/')}` : name;
  const l = kind ? told : plain, q = l.get(like);
  if (q) ++q.n; else l.set(like, { n: 1, eg: f });
}
const show = (/** @type {Count} */ l, /** @type {number} */ most) => [...l].sort((a, b) => b[1].n - a[1].n).slice(0, most).map(([k, q]) => `${String(q.n).padStart(6)}  ${k.padEnd(46)} ${q.eg}`).join('\n');
console.log(`Told by a kind:\n${show(told, 99) || '     none'}\n\nShown as text:\n${show(plain, 40)}`);
