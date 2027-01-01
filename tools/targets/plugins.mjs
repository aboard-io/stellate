// Mac release build.
// S88_PLUGINS=model,effects-grid selects a subset of the catalog.
import {catalog} from '../../plugins/installer/catalog.mjs';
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
    execFileSync(c, a, { stdio: 'inherit', env: { ...process.env, JOBS: jobs, CMAKE_BUILD_PARALLEL_LEVEL: jobs } });
  const list = catalog.plugins.filter(p => !only || only.split(',').includes(p.id));
  if (!list.length || (only && list.length !== new Set(only.split(',')).size))
    throw new Error('Unknown plug-in in ' + only);
  const sig = signer();
  go('cmake', ['-S', root, '-B', dir, '-G', 'Ninja', '-DCMAKE_BUILD_TYPE=Release',
    '-DS88_MAC_VSTS=ON', '-DS88_PRODUCTS=' + only,
    '-DCLAP_WRAPPER_COPY_AFTER_BUILD=OFF',
    '-DCMAKE_OSX_ARCHITECTURES=arm64;x86_64',
    '-DCMAKE_OSX_DEPLOYMENT_TARGET=11.0']);
  const grid=list.some(p=>p.id==='effects-grid');
  const checks=['settings','shell','clap','au','vst','incoming','notes','lab'];
  if(grid) checks.push('editor','suite');
  if(!only) checks.push('bank');
  go('cmake', ['--build', dir, '-j', jobs, '--target', 'plugins',
    ...checks.map(name=>name+'-check')]);
  const tests=['plugin_bundles','plugin_incoming','plugin_notes',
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
  return pack({ build: dir, out, only, sig });
}
