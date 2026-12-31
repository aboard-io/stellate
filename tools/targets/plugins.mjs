// Mac release build. JUCE_DIR supplies only the comparison host and test fixtures.
// S88_PLUGINS=model,effects-grid selects a subset of the catalog.
import {catalog} from '../../plugins/installer/catalog.mjs';
import path from 'node:path';
import {readFileSync} from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pack } from '../package_mac_vsts.mjs';
import { signer } from '../mac-sign.mjs';

/** @param {{ root: string, out: string }} o */
export async function build({ root, out }) {
  if (process.platform !== 'darwin') throw new Error('The Mac plug-ins are built on a Mac');
  const dir = path.join(root, 'build/clap'), only = process.env.S88_PLUGINS || '';
  const jobs = String(Math.max(1, Math.min(4, Number(process.env.JOBS) || 4)));
  const go = (/** @type {string} */ c, /** @type {string[]} */ a) =>
    execFileSync(c, a, { stdio: 'inherit', env: { ...process.env, JOBS: jobs, CMAKE_BUILD_PARALLEL_LEVEL: jobs } });
  const list = catalog.plugins.filter(p => !only || only.split(',').includes(p.id));
  if (!list.length || (only && list.length !== new Set(only.split(',')).size))
    throw new Error('Unknown plug-in in ' + only);
  if (!process.env.JUCE_DIR) throw new Error('Set JUCE_DIR to the local source for the comparison tests');
  const sig = signer();
  go('cmake', ['-S', root, '-B', dir, '-G', 'Ninja', '-DCMAKE_BUILD_TYPE=Release',
    '-DS88_MAC_VSTS=ON', '-DS88_PLUGINS=OFF', '-DS88_NATIVE_PLUGINS=ON', '-DS88_LTO=OFF',
    '-DS88_PRODUCTS=' + only, '-DS88_CHECK_JUCE=' + path.resolve(process.env.JUCE_DIR),
    '-DCLAP_WRAPPER_COPY_AFTER_BUILD=OFF',
    '-DFETCHCONTENT_FULLY_DISCONNECTED=ON', '-DCMAKE_OSX_ARCHITECTURES=arm64;x86_64',
    '-DCMAKE_OSX_DEPLOYMENT_TARGET=11.0']);
  const grid=list.some(p=>p.id==='effects-grid');
  const checks=['settings','shell','clap','au','vst','incoming','notes','lab'];
  if(grid) checks.push('editor','suite');
  if(!only) checks.push('bank');
  go('cmake', ['--build', dir, '-j', jobs, '--target', 'plugins', 'PluginCheck',
    ...checks.map(name=>name+'-check')]);
  const tests=['plugins_no_juce','plugin_bundles','plugin_incoming','plugin_notes',
    'plugin_settings','plugin_au','plugin_vst'];
  if(grid) tests.push('plugin_editor','plugin_suite');
  for(const {id,kind} of list) {
    tests.push('shell_'+id,'clap_'+id);
    if(kind==='effect') tests.push('insert_'+id);
  }
  if(!only) tests.push('clap_stellate','plugin_panel','plugin_picker','plugin_review',
    'plugin_bank','plugin_(strip|touch)_('+list.map(p=>p.id).join('|')+')');
  go('ctest', ['--test-dir', dir, '-j', jobs, '--output-on-failure', '--no-tests=error',
    '-R', '^('+tests.join('|')+')$']);
  const suite = path.join(dir, 'Stellate_artefacts/Release');
  const snapshot=path.join(root,'plugins/installer/presets.json');
  /** @type {Record<string,number>} */
  const counts=JSON.parse(readFileSync(snapshot,'utf8'));
  go(path.join(dir, 'PluginCheck_artefacts/Release/PluginCheck'),
    [...list.flatMap(p=>['--expect',p.name,String(counts[p.id])]),
     path.join(suite,'VST3/Stellate.vst3'), path.join(suite,'AU/Stellate.component')]);
  return pack({ build: dir, out, only, sig });
}
