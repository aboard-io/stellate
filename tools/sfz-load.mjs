// Disk census only. libsndfile stands in for the browser's compressed audio
// codecs. Use the public sample library loader to avoid a base64 copy per channel.
import {spawn} from 'node:child_process';
import {readFileSync,statSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createRequire} from 'node:module';

/**
 * @typedef {{
 *   lengthBytesUTF8(s: string): number;
 *   stringToUTF8(s: string, p: number, n: number): void;
 *   UTF8ToString(p: number): string;
 *   _malloc(n: number): number;
 *   _free(p: number): void;
 *   _s88_init(rate: number, block: number): void;
 *   _s88_heap_top(bytes: number): void;
 *   _s88_call(a: number, b: number): number;
 *   _s88_process(n: number): void;
 * }} SfzLoadModule
 * @typedef {{
 *   list(kind: string, meta: string, bytes: number): boolean;
 *   need(): [number, string, number, number][];
 *   put(id: number, chunk: Uint8Array): boolean;
 *   done(): boolean;
 * }} SfzLoadPieces
 * @typedef {{
 *   of(program: WebAssembly.Module, opts: object): Promise<SfzLoadModule>;
 *   pieces(m: SfzLoadModule): SfzLoadPieces;
 * }} SfzLoadEngine
 * @typedef {{ path: string; name?: string }} SfzAssetFile
 * @typedef {{ region: Record<string, string | number | undefined>; file?: SfzAssetFile }} SfzMapPart
 * @typedef {{ parts: SfzMapPart[]; curves: Record<string, number>[]; control: Record<string, string | number> }} SfzMapData
 * @typedef {{ label: string; keep: (p: SfzMapPart) => boolean }} SfzLayerEntry
 */

/** @param {unknown} v @returns {v is SfzLoadEngine} */
function isSfzEngine(v) {
  return (typeof v === 'function' || (typeof v === 'object' && v !== null))
    && 'of' in v && typeof v.of === 'function'
    && 'pieces' in v && typeof v.pieces === 'function';
}

const engineDir = process.env.S88_ENGINE_DIR;
if (!engineDir) throw Error('S88_ENGINE_DIR is required');
const base=resolve(engineDir,'s88engine');
const rawEngine=createRequire(import.meta.url)(base+'.js');
if (!isSfzEngine(rawEngine)) throw Error('Invalid s88engine module');
const Engine=rawEngine;
const program=await WebAssembly.compile(readFileSync(base+'.wasm'));
const cap=192<<20, pcm=Buffer.allocUnsafe(cap);
/** @type {SfzLoadModule | null} */
let m = null;
/** @param {string} s */
function str(s) {
  if (!m) throw Error('engine not initialized');
  const n=m.lengthBytesUTF8(s)+1,p=m._malloc(n);
  if (!p) throw Error('no memory for map');
  m.stringToUTF8(s,p,n);
  return p;
}
/** @param {string} cmd @param {...unknown} args */
function call(cmd,...args) {
  if (!m) throw Error('engine not initialized');
  const a=str(cmd),b=str(JSON.stringify(args));
  try { return JSON.parse(m.UTF8ToString(m._s88_call(a,b))); }
  finally { m._free(a);m._free(b); }
}
let previous='', table='', length=0;
/** @type {Map<SfzAssetFile, { sample: number; right?: number }> | undefined} */
let ids;
/** @param {string} root @param {SfzAssetFile[]} assets */
async function bank(root,assets) {
  const names=assets.map(f=>join(root,f.path)), key=names.join('\0');
  if (previous===key && ids) return;
  if (names.reduce((n,p)=>n+statSync(p).size,0)>(256<<20)) throw Error('source >256 MiB');
  previous='';
  const decoder = process.argv[3];
  if (!decoder) throw Error('decoder binary path required');
  const child=spawn(decoder,[],{stdio:['pipe','pipe','inherit']});
  const done=new Promise(ok=>child.on('close',ok));
  child.stdin.on('error',()=>{});
  child.stdin.end(key+'\0');
  const header=Buffer.alloc(12);
  /** @type {{ name: string; offset: number; len: number; rate: number }[]} */
  const meta=[];
  /** @type {Map<SfzAssetFile, { sample: number; right?: number }>} */
  const next=new Map();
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
        const asset = assets[next.size];
        if (asset) next.set(asset,ch===1?{sample}:{sample,right:sample+1});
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
/** @param {string} root @param {SfzMapData} map */
export async function check(root,{parts,curves,control}) {
  /** @type {SfzAssetFile[]} */
  const assets=[...new Set(parts.map(p=>p.file).filter(f => f !== undefined))];
  if (!assets.length) return 'silence only';
  await bank(root,assets);
  m=null;
  m=await Engine.of(program,{});
  m._s88_init(48000,128);
  m._s88_heap_top(256<<20);
  const P=Engine.pieces(m);
  if (!P.list('library',table,length)) return 'bank rejected';
  const regions=parts.map(({region,file})=>({...region,...((file && ids?.get(file))||{sample:-1})}));
  const patch={filter:0,ops:[{type:'SAMPLE',sample:0}],sampler:{regions,curves,control}};
  if (!call('setSong',{v:5,tracks:[{mode:0,patch}]}, 1)) return 'patch rejected';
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
/**
 * @param {string} root
 * @param {SfzMapData} map
 * @param {{ layers(parts: SfzMapPart[]): SfzLayerEntry[]; selected(parts: SfzMapPart[], keep: (p: SfzMapPart) => boolean): SfzMapPart[] }} F
 */
export async function layer(root,map,F) {
  /** @type {Map<SfzAssetFile, number>} */
  const sizes=new Map();
  /** @type {(SfzLayerEntry & { rows: number; mib: number }) | undefined} */
  let best;
  for (const choice of F.layers(map.parts)) {
    let bytes=0, rows=0;
    /** @type {Set<SfzAssetFile>} */
    const files=new Set();
    for (const p of map.parts) if (choice.keep(p)) {
      ++rows;
      if (!p.file || files.has(p.file)) continue;
      files.add(p.file);
      let sz = sizes.get(p.file);
      if (sz === undefined) { sz = statSync(join(root,p.file.path)).size; sizes.set(p.file, sz); }
      bytes+=sz;
      if (bytes>96<<20) break;
    }
    if (bytes && bytes<=96<<20 && (!best || rows>best.rows))
      best={...choice,rows,mib:Math.ceil(bytes/1048576)};
  }
  if (!best) return undefined;
  try {
    if (await check(root,{...map,parts:F.selected(map.parts,best.keep)})==='loaded') return best;
  } catch (e) { console.log('Layer failed',best.label,e instanceof Error ? e.message : String(e)); }
  return undefined;
}
