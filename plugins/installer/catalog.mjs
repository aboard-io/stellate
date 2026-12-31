// Use the picker portraits, Room and Lab art, and the site's piano and effects pictures.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const root = path.resolve(import.meta.dirname,'../..');
/** @type {{version:string, vendor:string, bundlePrefix:string, plugins:PluginEntry[]}} */
export const catalog = JSON.parse(fs.readFileSync(path.join(root,'plugins/catalog.json'),'utf8'));
const script = fs.readFileSync(path.join(root,'tools/build-plugins.sh'),'utf8');
export const minimum = /-DCMAKE_OSX_DEPLOYMENT_TARGET=(\d+\.\d+)/.exec(script)?.[1];
if (!minimum) throw Error('Missing plug-in deployment target');
/** @param {string} id */
export function portrait(id) {
  if (id==='model') return path.join(root,'site/media/piano.webp');
  if (id==='effects-grid') return path.join(root,'site/media/effects.webp');
  const other = new Map([['clockwork','preset-clockwork'],['drone-lab','lab-drone'],['loop-lab','room-looplab']]);
  return path.join(root,'ui/kit/shelf',(other.get(id) || 'inst-lab-'+id)+'.webp');
}

// Snapshot the bank compiler's counts for static builds without a native toolchain.
// The packer independently reads the embedded banks and the website requires a match.
if (process.argv[1] === import.meta.filename) {
  const banks = process.argv[2];
  if (!banks) throw Error('Expected the plugin_data folder');
  const folder = path.join(root,'site/media/plugins');
  fs.mkdirSync(folder,{recursive:true});
  const counts = catalog.plugins.map(({id})=>{
    const bank = JSON.parse(fs.readFileSync(path.join(banks,id,'plugin.json'),'utf8'));
    if (bank.id!==id || bank.version!==catalog.version || !bank.presets.length) throw Error(id);
    execFileSync('cwebp',['-quiet','-resize','192','0','-q','74',portrait(id),'-o',path.join(folder,id+'.webp')]);
    return [id,bank.presets.length];
  });
  fs.writeFileSync(path.join(import.meta.dirname,'presets.json'),JSON.stringify(Object.fromEntries(counts),null,2)+'\n');
}
