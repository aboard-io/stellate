// Resolve by catalog reference, even when several presets share a name.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
const require=createRequire(import.meta.url);
const harness=require('../tests/headless.js');
if(!harness || typeof harness!=='object' || !('boot' in harness) || typeof harness.boot!=='function') throw Error('Missing harness');
await harness.boot().ready;
require('../ui/instrument-photos.js');
require('../ui/kit/plain.js');
const icon=require('../ui/instrument-picker.js');
assert(typeof icon==='function');
/** @param {unknown} w @returns {w is BakeWindow} */
function ready(w){return !!w && typeof w==='object' && 'S88Instruments' in w;}
assert(ready(globalThis.window));
const picker=globalThis.window.S88Instruments;
await picker.ready();
const items=new Map();
for(const [i,f] of picker.families().entries()) for(const k of f.kinds) for(const e of k.entries)
  for(const sound of e.sounds)
    items.set(sound.for,{group:f.name+' / '+k.name,picture:e.picture,icon:icon(i,e),color:f.color});
/** @type {{plugins:PluginEntry[]}} */
const catalog=JSON.parse(fs.readFileSync('plugins/catalog.json','utf8'));
let count=0,photos=0,other=0;
for(const {id,kind} of catalog.plugins) {
  const dir=process.argv[2]+'/'+id+'/';
  /** @type {PlugMeta} */
  const m=JSON.parse(fs.readFileSync(dir+'plugin.json','utf8'));
  assert.equal(m.info.length,m.presets.length);
  for(const [i,{ref,group,picture,icon,color}] of m.info.entries()) {
    if(kind==='effect'||id==='clockwork') {
      // Insert palettes and mechanical scores have no instrument entry.
      assert(!ref && !picture && group);
      ++other;
      continue;
    }
    assert(ref);
    assert.deepEqual({group,picture,icon,color},items.get(ref),id+' '+m.presets[i]);
    if(picture) {
      const page=dir+'page/'+picture.replaceAll('/','__');
      assert.deepEqual(fs.readFileSync(page),fs.readFileSync('ui/'+picture));
      ++photos;
    }
    ++count;
  }
}
console.log(count,'picker entries matched,',photos,'photos,',count-photos,'icons,',other,'outside instrument picker');
process.exit(0);
