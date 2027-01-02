import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {plugins,render,stage} from '../tools/site-plugins.mjs';
import {catalog,minimum} from '../plugins/installer/catalog.mjs';

const site = path.resolve(import.meta.dirname,'../site');
const home = fs.readFileSync(path.join(site,'index.html'),'utf8');

test('the static home and search use the full catalog without offering an absent installer',()=>{
  const find = fs.readFileSync(path.join(site,'find-plugin.html'),'utf8');
  assert.equal(home,render(home));
  assert.equal(plugins.length,12);
  assert.match(home,/href="#plugins"/);
  assert.match(home,/Coming soon/);
  assert.doesNotMatch(home,/\.dmg|Open Anyway|VST3 installer/);
  for (const {id,name,count,image,about} of plugins) {
    assert(home.includes('id="plugin-'+id+'"'));
    assert(home.includes('<h3>'+name+'</h3>') && home.includes(about) && home.includes(count+' presets'));
    assert(home.includes('loading="lazy" decoding="async" src="'+image+'"'));
    assert(fs.statSync(path.join(site,image)).size<5000);
    assert(find.includes('href="index.html#plugin-'+id+'"') && find.includes(about));
  }
});

test('the release uses verified files, the manifest date and an explicit notarization flag',()=>{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'s88-website-'));
  const out = path.join(dir,'site');
  try {
    const paths = ['Stellate plug-ins.dmg','installer/Licenses.txt'];
    fs.mkdirSync(path.join(dir,'installer'));
    const files = Object.fromEntries(paths.map(file=>{
      fs.writeFileSync(path.join(dir,file),file);
      return [file,{bytes:file.length,sha256:createHash('sha256').update(file).digest('hex')}];
    }));
    const manifest = {...catalog,minimum,notarized:false,date:'2025-04-12',files,source:{url:'https://github.com/aboard-io/stellate/tree/abc123'},
      plugins:plugins.map(({id,name,count})=>({id,name,presetCount:count,
        formats:{au:{bytes:1},clap:{bytes:1},vst3:{bytes:1}}}))};
    const build = ()=>{
      fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(manifest));
      return render(home,stage(dir,out));
    };
    const html = build();
    assert.match(html,/Open Anyway/);
    assert.match(html,/2025-04-12/);
    assert.doesNotMatch(html,/Coming soon/);
    assert.equal(html.match(/\.dmg" download/g)?.length,1);
    const downloads = fs.readdirSync(path.join(out,'downloads'));
    assert.equal(downloads.length,3);
    assert.match(html,/href="https:\/\/github.com\/aboard-io\/stellate\/tree\/abc123"/);
    for (const name of downloads) assert(name.includes(catalog.version) && html.includes('downloads/'+name+'"'));
    manifest.notarized=true;
    assert.doesNotMatch(build(),/Open Anyway/);
    const last=manifest.plugins.pop();
    assert(last);
    assert.throws(build,/catalog/);
    fs.writeFileSync(path.join(dir,'Stellate plug-ins.dmg'),'x'.repeat('Stellate plug-ins.dmg'.length));
    manifest.plugins.push(last);
    assert.throws(build,/Checksum/);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
