// The files of ui/os, in the order they load: read from ui/os/packages.json, the one list. The UI tests' harness, the
// web build and the package checks import it; the page (ui/learn.html) and the native machine (src/machine/CpuA.cpp)
// read the same JSON for themselves.
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';

/** @typedef {{name: string, dir: string, about: string, exports: string[], uses: string[], files: string[], bootstrap?: boolean, optional?: boolean}} Package */
/** @type {Package[]} */
export const packages = JSON.parse(readFileSync(new URL('../ui/os/packages.json', import.meta.url), 'utf8')).packages;

/** a package's files, from ui/ */
export const filesOf = (/** @type {Package} */ p) => p.files.map(f => posix.join('os', p.dir, f));

/** every file after the engine's own ("bootstrap": the host loads those itself, choosing its backend), in load order */
export const loadList = packages.filter(p => !p.bootstrap).flatMap(filesOf);

/** the files a build may go without */
export const optional = packages.filter(p => p.optional).flatMap(filesOf);
