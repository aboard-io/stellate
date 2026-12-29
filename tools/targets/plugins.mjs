// Mac release build. JUCE_DIR supplies only the comparison host and test fixtures.
// S88_PLUGINS=silverfish,walnut selects a subset of the catalog.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pack } from '../package_mac_vsts.mjs';
import { signer } from '../mac-sign.mjs';

/** @param {{ root: string, out: string }} o */
export async function build({ root, out }) {
  if (process.platform !== 'darwin') throw new Error('The Mac plug-ins are built on a Mac');
  const dir = path.join(root, 'build/clap'), only = process.env.S88_PLUGINS || '';
  const jobs = String(Math.max(1, Math.min(4, Number(process.env.JOBS) || 4)));
  const go = (/** @type {string} */ c, /** @type {string[]} */ a) =>
    execFileSync(c, a, { stdio: 'inherit', env: { ...process.env, CMAKE_BUILD_PARALLEL_LEVEL: jobs } });
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'plugins/catalog.json'), 'utf8'));
  const list = catalog.plugins.filter((/** @type {any} */ p) => !only || only.split(',').includes(p.id));
  if (!list.length || (only && list.length !== new Set(only.split(',')).size))
    throw new Error('Unknown plug-in in ' + only);
  if (!process.env.JUCE_DIR) throw new Error('Set JUCE_DIR to the local source for the comparison tests');
  const sig = signer();
  go('cmake', ['-S', root, '-B', dir, '-G', 'Ninja', '-DCMAKE_BUILD_TYPE=Release',
    '-DS88_MAC_VSTS=ON', '-DS88_PLUGINS=OFF', '-DS88_NATIVE_PLUGINS=ON', '-DS88_LTO=OFF',
    '-DS88_PRODUCTS=' + only, '-DS88_CHECK_JUCE=' + path.resolve(process.env.JUCE_DIR),
    '-DFETCHCONTENT_FULLY_DISCONNECTED=ON', '-DCMAKE_OSX_ARCHITECTURES=arm64;x86_64',
    '-DCMAKE_OSX_DEPLOYMENT_TARGET=11.0']);
  go('cmake', ['--build', dir, '-j', jobs, '--target', 'plugins', 'PluginCheck',
    'settings-check', 'shell-check', 'clap-check', 'au-check', 'vst-check', 'lab-check', 'incoming-check', 'notes-check',
    ...(!only || only.split(',').includes('freq-lab') ? ['editor-check'] : []),
    ...(!only || only.split(',').includes('limit-lab') ? ['suite-check'] : [])]);
  const ids = list.map((/** @type {any} */ p) => p.id).join('|');
  go('ctest', ['--test-dir', dir, '--output-on-failure', '--no-tests=error',
    '-R', `^(plugins_no_juce|plugin_suite|plugin_editor|plugin_bundles|plugin_incoming|plugin_notes|plugin_settings|plugin_au|plugin_vst|(shell|clap|insert)_(${ids}))$`]);
  const suite = path.join(dir, 'Stellate_artefacts/Release');
  go(path.join(dir, 'PluginCheck_artefacts/Release/PluginCheck'),
    [path.join(suite,'VST3/Stellate.vst3'), path.join(suite,'AU/Stellate.component')]);
  return pack({ build: dir, out, only, sig });
}
