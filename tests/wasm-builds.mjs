// node tests/wasm-builds.mjs build/mend   (after tools/build.mjs TARGET --out build/mend/TARGET)
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {execFileSync} from 'node:child_process';
import {hash} from '../tools/later.mjs';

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
    // Audio Visuals also ships the page imports outside /daw/.
    for(const file of ['kit/fx-pictures.js','kit/fx-measure.js','kit/fx-measure'+stamp+'.js'])
      assert.equal(read('../ui/'+file)===read(file),true,file);
  }
});

for(const target of ['web','website','apps']) test(target+' Later hashes match loose scripts and packed slices',()=>{
  const daw=join(process.argv[2] || 'dist',target,target==='web'?'':'daw');
  const scope={};
  runInNewContext(readFileSync(join(daw,'later-index.js'),'utf8'),scope);
  const index=Reflect.get(scope,'S88LaterIndex');
  const parts=readFileSync(join(daw,index.pack.file));
  assert.ok(index.files.some((/** @type {{file:string}} */ f)=>f.file==='kit/fx-measure.js'));
  assert.equal(parts.length,index.pack.size);
  for(const f of index.files){
    assert.equal(hash(readFileSync(join(daw,f.file),'utf8')),f.hash,f.file);
    const [at,n,digest]=index.pack.at[f.file];
    assert.equal(hash(parts.subarray(at,at+n).toString('utf8')),digest,f.file);
  }
});

test('deploy dry run reports the worker-listed engine',()=>{
  const web=join(process.argv[2] || 'dist','web');
  const output=execFileSync('bash',['tools/deploy/deploy-release.sh','3','--dry-run',web],{encoding:'utf8'});
  const wasm=readFileSync(join(web,'sw.js'),'utf8').match(/"(s88engine-[0-9a-f]{16}\.wasm)"/)?.[1];
  assert.ok(wasm && existsSync(join(web,wasm)));
  assert.ok(output.includes('/'+wasm),output);
});
