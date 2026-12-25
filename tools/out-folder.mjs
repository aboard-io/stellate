// Whether a build may put its output in a folder, which it replaces whole. These only look: they change nothing.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

/** Why OUT may not be built into: it is, or holds, the repository; it has source in it; or it has files no build left (OURS says whether
 * one did). '' when it may.
 * @param {string} root @param {string} out @param {() => boolean} ours */
export function refused(root, out, ours) {
  const up = path.relative(out, root), down = path.relative(root, out), within = !down.startsWith('..') && !path.isAbsolute(down);
  if (!up || !up.startsWith('..')) return 'the repository is in it';
  if (within && /^(ui|src|tools|tests|docs|targets|plugins|products|wasm|engine|third_party|\.git)$/.test(down.split(path.sep)[0])) return 'it is among the source';
  let is; try { is = fs.lstatSync(out); } catch { return ''; }
  if (!is.isDirectory()) return 'it is not a folder';
  if (within && fs.existsSync(path.join(root, '.git')) && execFileSync('git', ['ls-files', '--', out], { cwd: root, encoding: 'utf8' }).trim()) return 'it has source in it';
  return fs.readdirSync(out).some(f => f !== '.DS_Store') && !ours() ? 'it has files in it that this did not make' : '';
}
