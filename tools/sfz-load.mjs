// Disk census only. libsndfile stands in for the browser's compressed audio
// codecs. Use the public sample library loader to avoid a base64 copy per channel.
import {spawn} from 'node:child_process';
import {readFileSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createRequire} from 'node:module';
const base=resolve(process.env.S88_ENGINE_DIR,'s88engine');
const Engine=createRequire(import.meta.url)(base+'.js');
const program=await WebAssembly.compile(readFileSync(base+'.wasm'));
const cap=192<<20, pcm=Buffer.allocUnsafe(cap);
let m;
function str(s) {
  const n=m.lengthBytesUTF8(s)+1,p=m._malloc(n);
  if (!p) throw Error('no memory for map');
  m.stringToUTF8(s,p,n);
  return p;
}
function call(cmd,...args) {
  const a=str(cmd),b=str(JSON.stringify(args));
  try { return JSON.parse(m.UTF8ToString(m._s88_call(a,b))); }
  finally { m._free(a);m._free(b); }
}
let previous='',ids,table,length;
async function bank(root,assets) {
  const names=assets.map(f=>join(root,f.path)), key=names.join('\0');
  if (previous===key && ids) return;
  if (names.reduce((n,path)=>n+statSync(path).size,0)>(256<<20)) throw Error('source >256 MiB');
  previous='';
  const child=spawn(process.argv[3],[],{stdio:['pipe','pipe','inherit']});
  const done=new Promise(ok=>child.on('close',ok));
  child.stdin.on('error',()=>{});
  child.stdin.end(key+'\0');
  const header=Buffer.alloc(12),meta=[],next=new Map();
  let got=0,left=0,n=0;
  for await (const buf of child.stdout) {
    let k=0;
    while (k<buf.length) {
      if (!left) {
        const b=Math.min(12-got,buf.length-k);
        buf.copy(header,got,k,k+b); k+=b; got+=b;
        if (got<12) continue;
        const len=header.readInt32LE(),rate=header.readInt32LE(4),ch=header.readInt32LE(8);
        got=0;left=2*len*ch;
        if (n+left>cap) { child.kill(); throw Error('PCM >192 MiB'); }
        const sample=meta.length;
        next.set(assets[next.size],ch===1?{sample}:{sample,right:sample+1});
        for (let i=0;i<ch;i++) meta.push({name:'s'+meta.length,offset:n/2+i*len,len,rate});
      }
      const b=Math.min(left,buf.length-k);
      buf.copy(pcm,n,k,k+b); n+=b; left-=b; k+=b;
    }
  }
  if (await done || next.size!==assets.length || left) throw Error('decode failed');
  table=JSON.stringify(meta);
  length=n;
  previous=key;ids=next;
}
export async function check(root,{parts,curves,control}) {
  const assets=[...new Set(parts.map(p=>p.file).filter(Boolean))];
  if (!assets.length) return 'silence only';
  await bank(root,assets);
  m=null;
  m=await Engine.of(program,{});
  m._s88_init(48000,128);
  m._s88_heap_top(256<<20);
  const P=Engine.pieces(m);
  if (!P.list('library',table,length)) return 'bank rejected';
  const regions=parts.map(({region,file})=>({...region,...(ids.get(file)||{sample:-1})}));
  const patch={filter:0,ops:[{type:'SAMPLE',sample:0}],sampler:{regions,curves,control}};
  if (!call('setSong',{v:2,tracks:[{mode:0,patch}]})) return 'patch rejected';
  let sent=0;
  for (const [id,file,at,n] of P.need()) {
    if (file!=='samples' || !P.put(id,pcm.subarray(at,at+n))) return 'piece rejected';
    sent+=n;
  }
  if (sent!==length || !P.done()) return 'incomplete bank';
  m._s88_process(128);
  return 'loaded';
}

// Try one editor choice per oversized bank. Prefer the most rows under
// 96 MiB of source, leaving room for decompression. Cache sizes, never PCM.
export async function layer(root,map,F) {
  const sizes=new Map();
  let best;
  for (const choice of F.layers(map.parts)) {
    let bytes=0, rows=0;
    const files=new Set();
    for (const p of map.parts) if (choice.keep(p)) {
      ++rows;
      if (!p.file || files.has(p.file)) continue;
      files.add(p.file);
      if (!sizes.has(p.file)) sizes.set(p.file,statSync(join(root,p.file.path)).size);
      bytes+=sizes.get(p.file);
      if (bytes>96<<20) break;
    }
    if (bytes && bytes<=96<<20 && (!best || rows>best.rows))
      best={...choice,rows,mib:Math.ceil(bytes/1048576)};
  }
  if (!best) return;
  try {
    if (await check(root,{...map,parts:F.selected(map.parts,best.keep)})==='loaded') return best;
  } catch (e) { console.log('Layer failed',best.label,e.message); }
}
