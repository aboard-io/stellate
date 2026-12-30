// node tests/wasm-builds.mjs build/mend   (after tools/build.mjs TARGET --out build/mend/TARGET)
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';

for(const target of ['web','website','apps']) test(target+' pins every engine entry point',()=>{
  const base=join(process.argv[2] || 'dist',target), daw=target==='web'?base:join(base,'daw');
  const read=(/** @type {string} */ name)=>readFileSync(join(daw,name),'utf8');
  const backend=read('web-backend.js');
  const stamp=backend.match(/s88engine(-[a-f0-9]{16})\.js\?v=\d+/)?.[1];
  assert.ok(stamp,'engine must have a release-specific path (the service worker ignores queries)');
  const js='s88engine'+stamp+'.js',wasm='s88engine'+stamp+'.wasm';
  assert.ok(backend.includes(wasm));
  const sw=read('sw.js');
  for(const file of [js,wasm,...['clockin','status','worklet','sound-ahead'].map(f=>f+stamp+'.js')]) {
    assert.ok(existsSync(join(daw,file)) && sw.includes(file) && backend.includes(file),file);
  }
  assert.ok(read('sound-ahead'+stamp+'.js').includes("new root.Worker('sound-ahead"+stamp+".js?"));
  for(const [page,worker] of [['web-backend','compute'],['alike-page','alike-worker'],['export-page','export-worker'],['kit/fx-pictures','kit/fx-measure']]){
    const file=worker+stamp+'.js',code=read(file);
    assert.ok(read(page+'.js').includes(file.split('/').pop() || file),file);
    assert.ok(code.includes(js) && sw.includes(file),file);
    if(worker==='compute'||worker==='kit/fx-measure')assert.ok(code.includes(wasm));
  }
  for(const old of ['s88engine.js','s88engine.wasm','compute.js','alike-worker.js','export-worker.js','worklet.js','clockin.js'])
    assert.ok(!existsSync(join(daw,old)),old);
  if(target!=='web'){
    const worker='render'+stamp+'.mjs';
    assert.ok(read('../apps/audio.mjs').includes(worker));
    const code=read('../apps/'+worker);
    for(const file of [js,wasm]){
      assert.ok(code.includes('../ui/'+file));
      assert.ok(readFileSync(join(base,'ui',file)).equals(readFileSync(join(daw,file))));
    }
    assert.ok(!existsSync(join(base,'apps/render.mjs')));
  }
});
