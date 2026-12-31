// Check what was shipped, including stale resources after incremental builds.
import {licenseText} from '../tools/package_mac_vsts.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';

/** @type {{plugins:PluginEntry[],version:string,bundlePrefix:string,vendor:string}} */
const catalog = JSON.parse(fs.readFileSync(new URL('catalog.json', import.meta.url), 'utf8'));
const binaries = process.argv.slice(2,6);
/** @param {string} cmd @param {...string} args */
const run = (cmd, ...args) => execFileSync(cmd,args,{encoding:'utf8',maxBuffer:32*1024*1024});
assert.equal(binaries.length,4);
const products = catalog.plugins.filter(p=>process.argv.slice(6).includes(p.id));
assert.equal(products.length,process.argv.length-6);
const formats = new Set(), classes = new Set();
let total = 0;
for (const file of binaries) {
  const contents = path.resolve(path.dirname(file),'..'), bundle = path.dirname(contents);
  const ext = path.extname(bundle), app = ext === '.app';
  const resources = path.join(contents,'Resources'), name = path.basename(file);
  const plist = JSON.parse(run('plutil','-convert','json','-o','-',path.join(contents,'Info.plist')));
  const list = products;
  assert.equal(name,'Stellate');
  formats.add(ext);
  assert.equal(plist.CFBundleExecutable,name);
  assert.equal(plist.CFBundleIdentifier,catalog.bundlePrefix+'.'+(app ? 'suite.app' : 'suite'));
  assert.equal(plist.CFBundleShortVersionString,catalog.version);
  assert.equal(!!plist.NSMicrophoneUsageDescription,app);
  assert.deepEqual(fs.readdirSync(resources).sort(),app ?
    [plist.CFBundleIconFile,'MainMenu.nib','MainMenu.xib','Stellate.data','Licenses.txt'].sort() : ['Licenses.txt','Stellate.data']);
  const notices=fs.readFileSync(path.join(resources,'Licenses.txt'),'utf8');
  assert.equal(notices,licenseText());
  for (const line of run('otool','-L',file).split('\n').filter(s=>s.startsWith('\t')))
    assert.match(line,/^\t\/(usr\/lib|System\/Library)\//,file);

  const packed = fs.readFileSync(path.join(resources,'Stellate.data'));
  const start = packed.indexOf(10)+1, {ids,index} = JSON.parse(packed.subarray(0,start).toString());
  assert.deepEqual(ids,list.map(p=>p.id));
  const seen = new Map();
  let length = 0;
  for (const p of list) {
    const dir = path.join('plugin_data',p.id);
    /** @param {string} name @param {string} src */
    const check = (name,src) => {
      const key = p.id+'/'+name, [offset,size,n] = index[key];
      const data = inflateSync(packed.subarray(start+offset,start+offset+size));
      assert(data.length===n && data.equals(fs.readFileSync(src)),key);
      if (/\.(js|html|css)$/.test(name)) assert(!/juce/i.test(data.toString()),key+' contains a legacy bridge');
      if (name==='samples.wav') assert(notices.includes('Frank Wen'));
      if (name==='tables.wav') assert(notices.includes('VocalSet 1.2'));
      if (name.startsWith('cards__singer-')) assert(notices.includes('CMU ARCTIC') && notices.includes('VocalSet 1.2'));
      if (name==='lib__l10n__fluent.js') assert(notices.includes('Fluent'));
      const hash = createHash('sha256').update(data).digest('hex');
      if (seen.has(hash)) assert.equal(seen.get(hash),offset,key);
      else { seen.set(hash,offset); length += size; }
      delete index[key];
    };
    check('plugin.json',path.join(dir,p.kind==='effect'?'host':'','plugin.json'));
    check('index.json',path.join(dir,'index.json'));
    check('bank.txt',path.join(dir,'bank.txt'));
    for (const name of fs.readdirSync(path.join(dir,'page'))) check(name,path.join(dir,'page',name));
  }
  assert.deepEqual(index,{});
  assert.equal(start+length,packed.length);

  const bytes = fs.readdirSync(contents,{recursive:true}).reduce((sum,n)=>{
    const stat = fs.lstatSync(path.join(contents,n));
    assert(!stat.isSymbolicLink());
    return sum+(stat.isFile()?stat.size:0);
  },0);
  total += bytes;
  console.log(path.basename(bundle),bytes);

  if (ext === '.component') {
    assert.equal(plist.AudioComponents.length,list.length);
    for (const [i,p] of list.entries()) {
      const u = plist.AudioComponents[i];
      assert.equal(u.manufacturer,'Stlt');
      assert.equal(u.subtype,p.code);
      assert.equal(u.type,p.kind==='effect'?'aufx':'aumu');
      assert.equal(u.name,catalog.vendor+': '+p.name);
      assert.equal(u.factoryFunction,'wrapAsAUV2_'+p.code+'Factory');
      assert(u.sandboxSafe);
    }
  }
  const allowed = app ? ['__mh_execute_header','_main'] : ext==='.clap' ? ['_clap_entry'] : ext==='.vst3' ?
    ['_GetPluginFactory','_bundleEntry','_bundleExit'] : plist.AudioComponents.map((/** @type {{factoryFunction:string}} */ u)=>'_'+u.factoryFunction);
  for (const arch of run('lipo','-archs',file).trim().split(/\s+/)) {
    const symbols = run('nm','-arch',arch,'-gmU',file);
    assert.doesNotMatch(symbols,/weak external/);
    const exports = symbols.trim().split('\n').filter(Boolean).map(s=>s.split(/\s+/).pop());
    if (app) assert(exports.every(s=>allowed.includes(s)),file);
    else assert.deepEqual(exports.sort(),allowed.sort());
  }
  const names = new Set(run('strings',file).split('\n').filter(s=>/^S88(Page_|Web_|_Stellate_AU_)/.test(s)));
  assert.equal(names.size,ext==='.component'?4:2);
  for (const n of names) {
    assert.match(n,/_[a-f0-9]{16}(_UI|_View)?$/);
    assert(!classes.has(n)); classes.add(n);
  }
  if (!app) {
    const temp = fs.mkdtempSync(path.resolve('Moved suite '));
    try {
      const moved = path.join(temp,'Other name'+ext);
      fs.cpSync(bundle,moved,{recursive:true});
      const image = path.join(moved,'Contents/MacOS',name);
      assert(ids[0]);
      if (ext === '.clap') run(path.resolve('clap-check'),image,'0',ids[0]);
      if (ext === '.vst3') run(path.resolve('vst-check'),image,...list.flatMap(p=>[
        p.code,p.name,String(JSON.parse(fs.readFileSync(path.join('plugin_data',p.id,'plugin.json'),'utf8')).presets.length)
      ]));
      if (ext === '.component') run(path.resolve('au-check'),image,...list.flatMap((p,i)=>[
        p.code,plist.AudioComponents[i].type,String(JSON.parse(fs.readFileSync(path.join('plugin_data',p.id,'plugin.json'),'utf8')).presets.length)
      ]));
    } finally { fs.rmSync(temp,{recursive:true,force:true}); }
  }
}
assert.deepEqual(formats,new Set(['.app','.component','.vst3','.clap']));
console.log('Total bytes',total);
