import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/** @param {string} file */
const read = file => readFileSync(new URL('../ui/'+file+'.js',import.meta.url),'utf8');
test('all engine loaders follow the worklet version', async () => {
  const backend = read('web-backend');
  const files = [backend, ...['compute','alike-worker','export-worker','kit/fx-measure'].map(read)];
  assert.equal(files.join('\n').match(/\?v=\d+/g)?.length,1);
  const tag = '?v=98765';
  const code = backend.replace(/\?v=\d+/,tag);
  const urls = vm.runInNewContext(code.slice(code.indexOf('const ENGINE ='),code.indexOf('\n',code.indexOf('const engineWasm =')))+'\n;[ENGINE[0],engineTag,engineWasm]');
  assert.ok(Array.isArray(urls));
  assert.deepEqual(Array.from(urls),['s88engine.js'+tag,tag,'s88engine.wasm'+tag]);
  for (const page of ['web-backend','export-page','alike-page','kit/fx-pictures']) {
    assert.match(read(page),/new Worker\([^\n]*engineTag/,page);
  }
  for (const worker of ['compute','export-worker','alike-worker','kit/fx-measure']) {
    /** @type {string[]} */
    const loads = [];
    const scope = vm.createContext({
      location:{search:tag}, WorkerGlobalScope:class { static [Symbol.hasInstance]() { return true; } },
      importScripts(/** @type {string[]} */ ...files) { loads.push(...files); },
      fetch(/** @type {string} */ file) { loads.push(file); return Promise.resolve({ok:false}); },
      postMessage(){}, S88Engine:{}
    });
    scope.self = scope;
    vm.runInContext(read(worker),scope);
    if (worker==='kit/fx-measure') {
      assert.ok(typeof scope.onmessage === 'function');
      await scope.onmessage({data:{id:1,job:{}}});
      assert.ok(loads.includes('../s88engine.js'+tag));
      assert.ok(loads.includes('../s88engine.wasm'+tag));
      continue;
    }
    assert.ok(loads.includes('s88engine.js'+tag),worker);
    if (worker==='compute') {
      assert.ok(typeof scope.onmessage === 'function');
      await scope.onmessage({data:{type:'init'}});
      assert.ok(loads.includes('s88engine.wasm'+tag));
    }
  }
});

test('workers refuse an old untagged page before touching the engine',()=>{
  for(const worker of ['compute','export-worker','alike-worker']){
    /** @type {string[]} */
    const loads=[];
    const scope=vm.createContext({
      location:{search:''},
      importScripts(/** @type {string[]} */ ...files){loads.push(...files);}
    });
    scope.self=scope;
    assert.throws(()=>vm.runInContext(read(worker),scope),/Reload Studio/);
    assert.equal(loads.some(file=>file.includes('s88engine')),false);
  }
});
