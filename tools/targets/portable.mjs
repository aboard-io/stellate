// The portable controller module (docs/CONTROLS.md, step 3): built, tried in a stand-in host, and packed. It installs nothing,
// downloads nothing and speaks to no device.
//   node tools/build.mjs portable
// It always builds the library for this machine and tries it. The library for the controller needs a compiler for 64-bit ARM Linux.
// The first of these that is there is used; with none, it says so, and there is no package to install:
//   PORTABLE_CROSS=/some/where/aarch64-linux-gnu-    the start of the compiler's name
//   aarch64-linux-gnu-g++                        on the path
//   the Docker image stellate-portable               made once with tools/portable/Dockerfile
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const ID = 'silverfish', LIMIT = 35;
const works = (/** @type {string} */ c, /** @type {string[]} */ a) =>
  spawnSync(c, a, { stdio: 'ignore', timeout: 10000 }).status === 0;

function compiler() {
  const named = process.env.PORTABLE_CROSS;
  for (const cross of named ? [named] : ['aarch64-linux-gnu-', 'aarch64-unknown-linux-gnu-']) {
    if (!named && !works(cross + 'g++', ['--version'])) continue;
    for (const tool of ['g++', 'gcc', 'readelf']) {
      if (!works(cross + tool, ['--version'])) return `${cross + tool} is missing or cannot run. Check PORTABLE_CROSS.`;
    }
    return { name: cross + 'g++', cross, docker: false };
  }
  const missing = 'No ARM cross compiler on PATH. ';
  if (!works('docker', ['--version'])) return missing + 'Docker is missing too.';
  if (!works('docker', ['info'])) return missing + 'Cannot reach the Docker daemon.';
  if (!works('docker', ['image', 'inspect', 'stellate-portable'])) {
    return missing + 'Docker lacks the stellate-portable image. See tools/portable/Dockerfile for the separate download step.';
  }
  return { name: 'Docker, image stellate-portable', cross: 'aarch64-linux-gnu-', docker: true };
}

// Inspect the loader's actual dependencies, not matching bytes in .rodata.
/** @param {string} name @param {string} report */
export function checkElf(name, report) {
  const bad = (/** @type {string} */ why) => { throw new Error(`portable: ${name}: ${why}. Package withheld.`); };
  if (!/Class:\s+ELF64/.test(report) || !/Machine:\s+AArch64/.test(report)
      || !/Data:.*little endian/.test(report)) bad('expected little-endian 64-bit ARM');
  const libs = [...report.matchAll(/\(NEEDED\).*?\[([^\]]+)\]/g)].map(m => m[1] ?? "");
  const versions = [...new Set([...report.matchAll(/Name: (GLIBC_[\w.]+)/g)].map(m => m[1] ?? ""))];
  const needs = `${name} needs ${libs.join(', ')} and ${versions.join(', ')}`;
  if (!libs.includes('libc.so.6') || !versions.length) bad('missing dependency or version information');
  if (libs.some(lib => !/^(?:lib(?:c|m|dl|rt|pthread)\.so\.\d+|ld-linux-aarch64\.so\.1)$/.test(lib))
      || /GLIBCXX_|CXXABI_|GCC_/.test(report)) bad('unexpected dependency, check static libstdc++ and libgcc');
  for (const v of versions) {
    const m = /^GLIBC_(\d+)\.(\d+)$/.exec(v);
    if (!m || m[1] !== '2' || Number(m[2]) > LIMIT) bad(`${v} outside glibc limit 2.${LIMIT}`);
  }
  if (name === 'dsp.so') {
    const exports = report.split('\n').filter(line =>
      /^\s*\d+:\s+\w+\s+\d+\s+\w+\s+(GLOBAL|WEAK|UNIQUE)\s+\w+\s+(?!UND\b)\S+\s+\S+/.test(line));
    if (exports.length !== 1 || !/\bmove_plugin_init_v2\s*$/.test(exports[0] ?? "")) bad('unexpected exported symbols');
  }
  return needs;
}

/** @param {{ root: string, out: string }} o */
export function build({ root, out }) {
  const work = path.join(root, 'build/portable'), data = path.join(work, 'data'), module = path.join(data, 'module');
  for (const tool of ['cmake', 'ninja', 'cc', 'c++']) {
    if (!works(tool, ['--version'])) throw new Error(`portable: ${tool} is required for the local build but cannot run`);
  }
  process.env.CCACHE_DIR ||= path.join(work, 'cache');
  const jobs = process.env.JOBS || String(Math.max(1, os.cpus().length - 2)), native = path.join(work, 'native');
  const go = (/** @type {string} */ c, /** @type {string[]} */ a) => execFileSync(c, a, { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] });
  go(process.execPath, ['plugins/bake.mjs', path.join(work, 'baked'), ID]);
  go(process.execPath, ['tools/portable/bake.mjs', path.join(work, 'baked'), ID, data]);

  // ---- here, and tried
  const options = ['-G', 'Ninja', '-DCMAKE_BUILD_TYPE=Release', '-DS88_PLUGINS=OFF', '-DS88_PORTABLE=ON', '-DS88_PORTABLE_DATA=build/portable/data'];
  const targets = ['-j', jobs, '--target', 'stellate_portable', 'portable_host'];
  go('cmake', ['-S', '.', '-B', native, ...options, `-DS88_PORTABLE_DATA=${data}`]);
  go('cmake', ['--build', native, ...targets]);
  const host = path.join(native, 'portable_host'), so = path.join(native, 'dsp.so'), raw = path.join(work, 'tune.raw');
  go(host, [so, module]);
  go(host, [so, module, '--time']);
  go(host, [so, module, '--raw', raw]);
  go(process.execPath, ['tests/portable/parity.mjs', raw, path.join(module, 'bank.txt')]);
  go(process.execPath, ['tests/portable/screen.test.mjs']);
  go(process.execPath, ['tests/portable/elf.test.mjs']);

  // ---- for the controller
  const name = JSON.parse(fs.readFileSync(path.join(module, 'module.json'), 'utf8')).id, cross = compiler();
  fs.rmSync(out, { recursive: true, force: true });
  const dest = path.join(out, name);
  fs.mkdirSync(dest, { recursive: true });
  for (const file of ['module.json', 'bank.txt', 'ui.js', 'ui_chain.js', 'LICENSE']) {
    fs.copyFileSync(path.join(module, file), path.join(dest, file));
  }
  if (typeof cross === 'string') {
    console.log(`\nportable: tried on this machine only. NOT built for the controller: ${cross}\nportable: ${name} has no dsp.so, so it cannot be installed yet.`);
    return { version: 'no library for the controller' };
  }
  console.log('portable: building for the controller with ' + cross.name);
  if (!works('tar', ['--version'])) throw new Error('portable: tar is required to pack the module');
  const dir = cross.docker ? 'build/portable/docker' : 'build/portable/aarch64';
  const make = ['-S', '.', '-B', dir, '-DCMAKE_TOOLCHAIN_FILE=tools/portable/aarch64.cmake', ...options];
  const run = ['run', '--rm', '--pull=never', '--network', 'none', '-v', `${root}:/src`, '-w', '/src',
    '-u', `${os.userInfo().uid}:${os.userInfo().gid}`, 'stellate-portable'];
  if (cross.docker) {
    go('docker', [...run, 'cmake', ...make, '-DS88_PORTABLE_DATA=/src/build/portable/data']);
    go('docker', [...run, 'cmake', '--build', dir, ...targets]);
  } else {
    process.env.PORTABLE_CROSS = cross.cross;
    go('cmake', [...make, `-DS88_PORTABLE_DATA=${data}`]);
    go('cmake', ['--build', dir, ...targets]);
  }
  const made = path.join(root, dir), lib = path.join(made, 'dsp.so');
  for (const file of ['dsp.so', 'portable_host']) {
    const elf = cross.cross + 'readelf';
    const args = ['-W', '-h', '-d', '-V', '--dyn-syms', path.join(dir, file)];
    const report = execFileSync(cross.docker ? 'docker' : elf, cross.docker ? [...run, elf, ...args] : args,
      { cwd: root, encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } });
    console.log('portable: ' + checkElf(file, report));
  }
  fs.copyFileSync(lib, path.join(out, name, 'dsp.so'));
  fs.copyFileSync(path.join(made, 'portable_host'), path.join(out, 'portable_host'));
  process.env.COPYFILE_DISABLE = '1'; // (or a Mac's tar adds files of its own)
  go('tar', ['-czf', path.join(out, name + '-module.tar.gz'), '-C', out, name]);
  console.log(`portable: ${name}-module.tar.gz, checked against glibc 2.${LIMIT}. Run portable_host --time on the controller`);
  return { version: 'aarch64' };
}
