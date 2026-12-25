// The Mac plug-ins (docs/TARGETS.md): built, checked as a host uses them, and packed. It installs nothing.
// JOBS=6 is how many files are compiled at once. JUCE_DIR=... uses a copy of JUCE that is there already, instead of fetching it.
// S88_PLUGINS=bucket,walnut builds only those.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { pack } from '../package_mac_vsts.mjs';
import { signer } from '../mac-sign.mjs';

/** @param {{ root: string, out: string }} o */
export async function build({ root, out }) {
  if (process.platform !== 'darwin') throw new Error('The Mac plug-ins are built on a Mac');
  const sig = signer(); // (first, so that a certificate that is missing is known before the build and not after it)
  const dir = path.join(root, 'build/vst'), only = process.env.S88_PLUGINS || '', jobs = process.env.JOBS || String(Math.max(1, os.cpus().length - 2)), go = (/** @type {string} */ c, /** @type {string[]} */ a) => execFileSync(c, a, { stdio: 'inherit' });
  const list = JSON.parse(fs.readFileSync(path.join(root, 'plugins/catalog.json'), 'utf8')).plugins.filter((/** @type {any} */ p) => !only || only.split(',').includes(p.id)); if (!list.length) throw new Error('No plug-in called ' + only);
  go('cmake', ['-S', root, '-B', dir, '-G', 'Ninja', '-DCMAKE_BUILD_TYPE=Release', '-DS88_MAC_VSTS=ON', '-DS88_LTO=OFF', '-DCMAKE_OSX_ARCHITECTURES=arm64;x86_64', '-DCMAKE_OSX_DEPLOYMENT_TARGET=11.0', ...(process.env.JUCE_DIR ? ['-DFETCHCONTENT_SOURCE_DIR_JUCE=' + path.resolve(process.env.JUCE_DIR)] : [])]);
  go('cmake', ['--build', dir, '-j', jobs, '--target', ...(only ? [...list.map((/** @type {any} */ p) => p.target + '_All'), 'PluginCheck', 'SettingsCheck', 'shell_checks'] : ['plugins'])]);
  for (const t of ['WestDistributor', 'Bucket', 'DroneLab', 'StellateBrass']) go(path.join(dir, `ShellCheck${t}_artefacts/Release/ShellCheck${t}`), []); // (the shell by itself, for what no host may ask of a built plug-in)
  go(path.join(dir, 'SettingsCheck_artefacts/Release/SettingsCheck'), [path.join(dir, 'plugin_data'), ...(only ? list.map((/** @type {any} */ p) => p.id) : [])]); // (every setting of each: moved, read, automated, saved and opened)
  go(path.join(dir, 'PluginCheck_artefacts/Release/PluginCheck'), list.flatMap((/** @type {any} */ p) => ['VST3/' + p.name + '.vst3', 'AU/' + p.name + '.component'].map(f => path.join(dir, `${p.target}_artefacts/Release`, f))));
  return pack({ build: dir, out, only, sig });
}
