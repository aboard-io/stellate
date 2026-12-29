// THE REPOSITORY AS IT WAS AT A COMMIT, with its submodule if it had one then, for tests that compare. MIT
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const PACKAGE = 'ui/lib/command-graph';
/** @param {string} cwd @param {...string} args */
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

/** @param {string} from a checkout @param {string} commit @param {string} to a folder that is empty, or not there yet */
export function asOf(from, commit, to) {
  git(from, 'clone', '-q', '--shared', '--no-checkout', from, to);
  git(to, '-c', 'advice.detachedHead=false', 'checkout', '-q', commit);
  const [, type, at] = git(to, 'ls-tree', 'HEAD', PACKAGE).split(/\s+/);
  if (type === 'commit' && at) asOf(path.join(from, PACKAGE), at, path.join(to, PACKAGE));
}
