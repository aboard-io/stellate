// Whether a build may put its output in a folder, which it replaces whole, and a file beside it. The two questions only look.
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

/** The same of a FILE that a build writes over: OURS is asked of what is in it.
 * @param {string} root @param {string} file @param {(text: string) => boolean} ours */
export function refusedFile(root, file, ours) {
  let is; try { is = fs.lstatSync(file); } catch { return ''; }
  if (is.isSymbolicLink()) return 'it is a link to somewhere else';
  if (!is.isFile()) return 'it is not a file';
  if (!path.relative(root, file).startsWith('..') && fs.existsSync(path.join(root, '.git')) && execFileSync('git', ['ls-files', '--', file], { cwd: root, encoding: 'utf8' }).trim()) return 'it is among the source';
  let mine = false; try { mine = ours(fs.readFileSync(file, 'utf8')); } catch { /* not ours */ }
  return mine ? '' : 'this did not make it';
}
/** TEXT in FILE's place, all of it or none. It is written beside it and then takes its name, so a link there is replaced, not followed.
 * @param {string} file @param {string} text */
export function replace(file, text) {
  const next = `${file}.${process.pid}-next`; fs.writeFileSync(next, text, { flag: 'wx' });
  try { fs.renameSync(next, file); } catch (e) { fs.rmSync(next, { force: true }); throw e; }
}
