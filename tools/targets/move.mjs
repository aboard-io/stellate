// The Ableton Move module (docs/CONTROLS.md, step 3): built, tried in a stand-in host, and packed. It installs nothing,
// downloads nothing and speaks to no device.
//   node tools/build.mjs move
// It always builds the library for this machine and tries it. The library for the Move needs a compiler for 64-bit ARM Linux.
// The first of these that is there is used; with none, it says so, and there is no package to install:
//   MOVE_CROSS=/some/where/aarch64-linux-gnu-    the start of the compiler's name
//   aarch64-linux-gnu-g++                        on the path
//   the Docker image stellate-move               made once with move/Dockerfile
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const ID = 'silverfish', NEWEST_GLIBC = [2, 35]; // (what the Move is thought to have: docs/CONTROLS.md, the assumptions)
const works = (/** @type {string} */ c, /** @type {string[]} */ a) => spawnSync(c, a, { stdio: 'ignore' }).status === 0;

/** how to build for the Move here: { name, cross, docker }, or why not, in words */
function compiler() {
  const named = process.env.MOVE_CROSS;
  if (named) return works(named + 'g++', ['--version']) ? { name: named + 'g++', cross: named, docker: false } : `MOVE_CROSS is set, but ${named}g++ does not run`;
  for (const cross of ['aarch64-linux-gnu-', 'aarch64-unknown-linux-gnu-']) if (works(cross + 'g++', ['--version'])) return { name: cross + 'g++', cross, docker: false };
  if (!works('docker', ['--version'])) return 'there is no aarch64-linux-gnu-g++ on the path, and no Docker';
  if (!works('docker', ['info'])) return 'there is no aarch64-linux-gnu-g++ on the path, and Docker is not running';
  if (!works('docker', ['image', 'inspect', 'stellate-move'])) return 'there is no aarch64-linux-gnu-g++ on the path, and Docker has no image stellate-move. This makes it, and downloads Debian and a compiler: docker build -t stellate-move move';
  return { name: 'Docker, image stellate-move', cross: 'aarch64-linux-gnu-', docker: true };
}
/** the newest glibc a library asks for, read from the names in it: [2, 34] @param {string} file */
export function glibc(file) {
  const all = [...fs.readFileSync(file, 'latin1').matchAll(/GLIBC_(\d+)\.(\d+)/g)].map(m => [+m[1], +m[2]]);
  return all.sort((a, b) => a[0] - b[0] || a[1] - b[1]).pop() || [0, 0];
}

/** @param {{ root: string, out: string }} o */
export function build({ root, out }) {
  const work = path.join(root, 'build/move'), data = path.join(work, 'data'), module = path.join(data, 'module');
  const jobs = process.env.JOBS || String(Math.max(1, os.cpus().length - 2)), native = path.join(work, 'native');
  const go = (/** @type {string} */ c, /** @type {string[]} */ a) => execFileSync(c, a, { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] });
  go(process.execPath, ['plugins/bake.mjs', path.join(work, 'baked'), ID]);
  go(process.execPath, ['move/bake.mjs', path.join(work, 'baked'), ID, data]);

  // ---- here, and tried
  const options = ['-G', 'Ninja', '-DCMAKE_BUILD_TYPE=Release', '-DS88_PLUGINS=OFF', '-DS88_MOVE=ON', '-DS88_MOVE_DATA=build/move/data'];
  const targets = ['-j', jobs, '--target', 'stellate_move', 'move_host'];
  go('cmake', ['-S', '.', '-B', native, ...options, `-DS88_MOVE_DATA=${data}`]);
  go('cmake', ['--build', native, ...targets]);
  const host = path.join(native, 'move_host'), so = path.join(native, 'dsp.so'), raw = path.join(work, 'tune.raw');
  go(host, [so, module]);
  go(host, [so, module, '--time']);
  go(host, [so, module, '--raw', raw]);
  go(process.execPath, ['tests/move/parity.mjs', raw, path.join(module, 'bank.txt')]);
  go(process.execPath, ['tests/move/screen.test.mjs']);

  // ---- for the Move
  const name = JSON.parse(fs.readFileSync(path.join(module, 'module.json'), 'utf8')).id, cross = compiler();
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(module, path.join(out, name), { recursive: true });
  if (typeof cross === 'string') {
    console.log(`\nmove: tried on this machine only. NOT built for the Move: ${cross}.\nmove: ${name} has no dsp.so, so it cannot be installed yet.`);
    return { version: 'no library for the Move' };
  }
  console.log('move: building for the Move with ' + cross.name);
  const dir = path.join(work, 'aarch64'), make = ['-S', '.', '-B', 'build/move/aarch64', '-DCMAKE_TOOLCHAIN_FILE=move/aarch64.cmake', ...options];
  if (cross.docker) {
    const run = ['run', '--rm', '--network', 'none', '-v', `${root}:/src`, '-w', '/src', '-u', `${os.userInfo().uid}:${os.userInfo().gid}`, 'stellate-move'];
    // (its paths are its own, so its folder is never shared with a compiler outside)
    go('docker', [...run, 'cmake', ...make.map(a => a.replace('build/move/aarch64', 'build/move/docker')), '-DS88_MOVE_DATA=/src/build/move/data']);
    go('docker', [...run, 'cmake', '--build', 'build/move/docker', ...targets]);
  } else {
    process.env.MOVE_CROSS = cross.cross;
    go('cmake', [...make, `-DS88_MOVE_DATA=${data}`]);
    go('cmake', ['--build', dir, ...targets]);
  }
  const made = cross.docker ? path.join(work, 'docker') : dir, lib = path.join(made, 'dsp.so'), needs = glibc(lib);
  if (fs.readFileSync(lib).readUInt16LE(18) !== 183) throw new Error('dsp.so is not for 64-bit ARM');
  if (needs[0] > NEWEST_GLIBC[0] || needs[1] > NEWEST_GLIBC[1]) console.log(`move: WARNING: dsp.so asks for glibc ${needs.join('.')}, and the Move may have ${NEWEST_GLIBC.join('.')}`);
  fs.copyFileSync(lib, path.join(out, name, 'dsp.so'));
  fs.copyFileSync(path.join(made, 'move_host'), path.join(out, 'move_host'));
  process.env.COPYFILE_DISABLE = '1'; // (or a Mac's tar adds files of its own)
  go('tar', ['-czf', path.join(out, name + '-module.tar.gz'), '-C', out, name]);
  console.log(`move: ${name}-module.tar.gz, which asks for glibc ${needs.join('.')}. move_host --time measures it on a Move`);
  return { version: 'aarch64' };
}
