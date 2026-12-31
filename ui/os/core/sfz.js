// SFZ interchange. The resolver is a closed set of user-supplied entries.
// It has no file system, URL or network fallback.
(function (root) {
'use strict';
const decoder = new TextDecoder();
const maxRegions=12338; // largest expanded instrument in the open census
const MiB=1048576;
const sourceLimit=()=>(root.S88.sampleHost?.memoryMiB??Infinity)<=128 || root.matchMedia?.('(pointer: coarse)').matches ||
  (root.navigator?.deviceMemory??8)<4?64*MiB:256*MiB;
// Include temporary decode/transport space and the expanded document.
/** @param {number} bytes @param {number} largest @param {number} rows */
async function fits(bytes,largest,rows) {
  return bytes<=sourceLimit() && largest<=sourceLimit()/2 &&
    await root.S88PNG.sampleFits(bytes,largest,rows);
}
/** @param {number} bytes */
const tooLarge=bytes=>'This bank ('+Math.ceil(bytes/MiB)+' MiB of recordings) needs more memory. Leave out a microphone or a velocity layer, or choose a smaller folder.';
/** @param {string} dir @param {string} name @returns {string} */
function path(dir, name) {
  if (!name || name.length > 1024 || /^[\\/]|[:\0]/.test(name)) throw Error('Invalid SFZ path ' + name.slice(0,120));
  const out = dir ? dir.split('/') : [];
  for (const part of name.replaceAll('\\','/').split('/')) {
    if (part === '..') {
      if (!out.length) throw Error('Outside the selected folder — ' + name);
      out.pop();
    } else if (part && part !== '.') out.push(part);
  }
  if (out.length > 40) throw Error('SFZ path too deep');
  return out.join('/');
}
/** @param {string} p */
const dirOf = p => p.split('/').slice(0,-1).join('/');
/** @param {InstFile} f @returns {f is SfzFile} */
function isSfzFile(f) {
  return typeof f.read === 'function' && typeof f.path === 'string' && typeof f.size === 'number';
}
/** @param {InstFile[]} files @returns {SfzFileLookup} */
function index(files) {
  /** @type {Map<string, SfzFile>} */
  const exact = new Map();
  /** @type {Map<string, SfzFile | null>} */
  const folded = new Map();
  for (const raw of files) {
    const p = path('', raw.path || raw.name), k = p.toLowerCase();
    if (exact.has(p)) throw Error('Duplicate file ' + p);
    /** @type {SfzFile} */
    const f = isSfzFile(raw) ? raw : {
      name: raw.name,
      path: p,
      size: raw.size ?? raw.bytes?.length ?? 0,
      get bytes() { return raw.bytes; },
      set bytes(v) { raw.bytes = v; },
      async read() { return raw.bytes ?? new Uint8Array(0); },
    };
    exact.set(p,f);
    folded.set(k, folded.has(k) ? null : f);
  }
  /** @type {SfzFileLookup} */
  const find = p => exact.get(p) || folded.get(p.toLowerCase()) || undefined;
  find.flat = files.every(f=>!(f.path||f.name).includes('/'));
  return find;
}
const fixed = new Set(('sample key lokey hikey pitch_keycenter lovel hivel tune pitch transpose pitch_keytrack seq_position seq_length ' +
  'lorand hirand group off_by off_mode off_time off_shape ampeg_decay_zero on_locc64 on_hicc64 trigger rt_decay sw_last sw_lolast sw_hilast sw_up sw_down sw_previous sw_default sw_lokey sw_hikey ' +
  'loop_mode loop_start loop_end loop_crossfade offset offset_random end delay cutoff cutoff2 resonance resonance2 fil_type fil2_type ' +
  'fil_keycenter fil_keytrack fil2_keytrack fil_veltrack volume group_volume master_volume global_volume pan width position amplitude ' +
  'amp_random amp_veltrack sustain_sw sustain_cc note_polyphony polyphony bend_up bend_down xf_keycurve xf_velcurve xf_cccurve ' +
  'default_path curve_index').split(' '));
const target = /^(?:eq[123]_(?:freq|bw|gain)|amp_veltrack|offset|delay|tune|pitch|pan|width|gain|volume|amplitude|cutoff2?|resonance2?|(?:amp|pitch|fil)eg_(?:start|delay|attack|hold|decay|sustain|release|depth)|lfo[1-6]_(?:freq|delay|fade|phase|wave|pitch|volume|cutoff|pan))$/;
/** @param {string} k @returns {string} */
function canonical(k) {
  const legacy = /^(amp|pitch|fil)lfo_(freq|delay|fade|depth)((?:_(?:on|curve)?cc)\d+)?$/.exec(k);
  if (legacy && legacy[1] && legacy[2]) {
    const id = ['amp','pitch','fil'].indexOf(legacy[1]);
    return 'lfo'+(id+1)+'_'+(legacy[2]==='depth'?['volume','pitch','cutoff'][id]:legacy[2])+(legacy[3]||'');
  }
  if (k.startsWith('set_hdcc')) return k;
  return k.replace(/^lfo0+(\d)/,'lfo$1').replace(/([a-z])cc(\d+)$/, (all,c,n) =>
    /(?:lo|hi|curve|on)cc\d+$/.test(k)?all:c+'_cc'+n);
}
/** @param {string} raw @returns {string} */
function status(raw) {
  const k = canonical(raw);
  if (/^(sample|key|lokey|hikey|pitch_keycenter|tune|transpose|loop_start|loop_end|default_path)$/.test(k)) return 'held';
  if (/^(?:(?:master|group|region|sw)_label|label_cc\d+)$/.test(k)) return 'metadata';
  const cc=Number(/cc(\d+)$/.exec(k)?.[1]);
  if (cc>=150 && cc<1024 && /^(set_(?:hd)?cc|locc|hicc|amplitude_oncc)\d+$/.test(k)) return 'bank control';
  if (cc>127 && ![131,133,135,136].includes(cc)) return 'virtual controller';
  if (/^(?:(?:amp|fil|pitch)eg_(?:attack|decay|release)_shape|eq[123]_type)$/.test(k) || fixed.has(k) || target.test(k) || /^(?:amp|fil|pitch)eg_vel2(?:start|delay|attack|hold|decay|sustain|release|depth)$/.test(k) ||
      /^(?:(?:set_(?:hd)?cc|amp_velcurve_|v|(?:xf(?:in|out)_)?(?:lo|hi)cc)\d+|xf(?:in|out)_(?:lo|hi)(?:key|vel))$/.test(k)) return 'added';
  const m = /^(.*)_(?:on|curve)?cc\d+$/.exec(k);
  if (m && m[1] && target.test(m[1])) return 'added';
  return /^eq/.test(k)?'per-region EQ':/^(eg|var|lfo)/.test(k)?'extended modulation':/^(type|param_offset)$/.test(k)?'external effect':'unsupported extension';
}
/** @type {Record<string, RegExp>} */
const enums = { loop_mode: /^(no_loop|one_shot|loop_continuous|loop_sustain)$/, trigger: /^(attack|first|legato|release|release_key)$/,
  off_mode: /^(fast|normal|time)$/, sustain_sw: /^(on|off)$/, fil_type: /^(?:[lh]pf_[124]p|b[pr]f_[24]p)$/ };
/** @param {string} s @returns {number} */
function note(s) {
  const m = /^([a-g])([#bs]?)(-?\d+)$/i.exec(s);
  return m && m[1] && m[2] !== undefined && m[3] ? (+m[3]+1)*12+'C D EF G A B'.indexOf(m[1].toUpperCase())+(m[2].toLowerCase()==='b'?-1:m[2]?1:0) : Number(s);
}
/**
 * @param {string} text
 * @param {SfzFileLookup} lookup
 * @param {string} [entry]
 * @param {Set<SfzFile>} [pending]
 * @returns {SfzParsed}
 */
function parse(text, lookup, entry='main.sfz', pending) {
  const rootDir=dirOf(path('',entry));
  /** @type {Map<string, string>} */
  const vars=new Map();
  /** @type {Set<string>} */
  const warnings=new Set();
  /** @type {Set<string>} */
  const seen=new Set();
  /** @type {Set<string>} */
  const includes=new Set();
  /** @type {Set<string>} */
  const notices=new Set();
  /** @type {{ region: SfzRawRegion; folder: string | undefined }[]} */
  const regions=[];
  /** @type {Record<string, string | number>} */
  const control={};
  /** @type {Record<string, number>[]} */
  const curves=[];
  /** @type {SfzRawRegion[]} */
  const effects=[];
  /** @type {SfzRawRegion[]} */
  const samples=[];
  /** @type {SfzRawRegion[]} */
  const midi=[];
  /** @type {SfzRawRegion} */
  let global={};
  /** @type {SfzRawRegion} */
  let master={};
  /** @type {SfzRawRegion} */
  let group={};
  /** @type {SfzRawRegion | Record<string, string | number> | Record<string, number> | undefined} */
  let current;
  let currentIsCurve = false;
  let total=0, count=0, fields=0, headers=0;
  let base=rootDir;
  /** @type {string | undefined} */
  let failure;
  /** @param {string} s */
  const warn = s => { if (warnings.size < 256) warnings.add(s.slice(0,256)); else warnings.add('Further diagnostics omitted'); };
  /** @param {string} message */
  const omit = message => { failure??=message; warn(message); };
  /** @param {string} p */
  function find(p) {
    const exact=lookup(p);
    if (exact || !lookup.flat) return exact;
    const baseName = p.split('/').pop();
    const flat=baseName ? lookup(baseName) : undefined;
    if (flat) warn('Using selected '+flat.name+' for '+p);
    return flat;
  }
  /** @param {string} name */
  function header(name) {
    if (++headers>32768 || name==='curve' && curves.length>=128) throw Error('Too many SFZ headers');
    currentIsCurve = false;
    switch(name) {
    case 'global': global={}; master={}; group={}; current=global; break;
    case 'master': master={}; group={}; current=master; break;
    case 'group': group={}; current=group; break;
    case 'region': {
      if (regions.length>=maxRegions || (fields+=Object.keys(global).length+Object.keys(master).length+Object.keys(group).length)>1000000) throw Error('SFZ region limit');
      /** @type {SfzRawRegion} */
      const reg={...global,...master,...group};
      current=reg;
      const folder = typeof control.default_path === 'string' ? control.default_path : undefined;
      regions.push({region:reg,folder}); break;
    }
    case 'control': delete control.default_path; current=control; break;
    case 'midi': current=control; break;
    case 'curve': {
      /** @type {Record<string, number>} */
      const curveObj = {};
      current = curveObj;
      currentIsCurve = true;
      curves.push(curveObj);
      break;
    }
    default: {
      /** @type {SfzRawRegion} */
      const obj = {};
      current = obj;
      if (name === 'effect') effects.push(obj);
      else if (name === 'sample') samples.push(obj);
      else if (name === 'midi') midi.push(obj);
      warn('Unsupported header <'+name+'>');
    }
    }
  }
  /** @param {string} s */
  function expand(s) {
    let size=0;
    return s.replace(/\$[\w]+/g,k=>{
      // A variable can touch the next part of a filename ($MIC_$KEY).
      let v=vars.get(k);
      if (v==null) for (let end=Math.min(128,k.length-1);end>1;--end) {
        const prefix=k.slice(0,end);
        if (vars.has(prefix)) { v=(vars.get(prefix)??'')+k.slice(end); break; }
      }
      if (v==null) warn('Undefined '+k);
      if ((size+=(v||k).length)>65536) throw Error('SFZ expansion too long');
      return v??k;
    });
  }
  /** @param {string} src @param {string} file @param {number} depth */
  function read(src,file,depth) {
    if (depth>16 || ++count>8192 || (total+=src.length)>16*1024*1024) throw Error('SFZ include or size limit');
    const headerText=src.match(/^(?:\s|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/)+/)?.[0].trim();
    if (headerText) notices.add(headerText.replace(/^\s*\/\/ ?/gm,''));
    const clean=src.replace(/\/\/[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)/g, s=>{
      if (s.startsWith('/*') && !s.endsWith('*/')) throw Error('Unclosed SFZ comment');
      return ' ';
    });
    // ARIA puts directives between opcodes and several includes on one line.
    const statements=clean.replace(/^[ \t]*#define[ \t]+\$\w+[ \t]+[^\r\n<#=]+$|#include[ \t]+(?:"[^"\r\n]+"|<[^>\r\n]+>)|#define[ \t]+\$\w+[ \t]+(?:"[^"\r\n]+"|[^\s<]+)/gim,'\n$&\n');
    for (let line of statements.split(/[\r\n]+/)) {
      line=line.trim();
      if (!line) continue;
      if (line.length>65536) throw Error('SFZ line too long');
      const def=/^#define\s+(\$\w+)\s+(.+)$/i.exec(line);
      if (def && def[1] && def[2]) {
        const value=expand(def[2].trim().replace(/^"(.*)"$/,'$1'));
        if (value.length>4096 || vars.size>8192 || (total+=value.length)>16777216) throw Error('SFZ definition limit');
        vars.set(def[1],value); continue;
      }
      line=expand(line);
      if ((total+=line.length)>32*1024*1024) throw Error('SFZ text limit');
      const inc=/^#include\s+["<]([^">]+)[">]$/i.exec(line);
      if (inc && inc[1]) {
        let p=path(dirOf(file),inc[1]), f=lookup(p);
        if (!f) {
          // The primary path was valid. An optional entry-relative retry
          // may run out of parents before the including file would.
          let retry;
          try { retry=path(rootDir,inc[1]); } catch {}
          if (retry!=null) f=find(retry);
        }
        // Some ARIA banks keep alternate key maps one folder below Programs.
        if (!f && /(?:^|\/)Programs\/[^/]+$/i.test(rootDir) && !inc[1].startsWith('..')) {
          const parent=dirOf(rootDir), other=path(parent,inc[1]);
          if (lookup(other)) { base=parent; p=other; f=lookup(other); warn('Includes relative to '+parent); }
        }
        if (!f) { omit('Missing include '+p); continue; }
        if (f.size>8*1024*1024) throw Error('SFZ include too large');
        const bytes=f.bytes;
        if (!bytes) { pending?.add(f); warn('Unavailable include '+p); continue; }
        includes.add(f.path||p);
        if (bytes.length>8*1024*1024) throw Error('SFZ include too large');
        read(decoder.decode(bytes),f.path||p,depth+1); continue;
      }
      const matches=[...line.matchAll(/<\s*(\w+)\s*>|(?:^|\s|(?<=>))([a-z_]\w*)\s*=/gi)];
      if (!matches.length || matches[0]?.index) warn('Unread text '+line);
      for (let i=0;i<matches.length;++i) {
        const m=matches[i];
        if (!m) continue;
        if (m[1]) { header(m[1].toLowerCase()); continue; }
        if (++fields>1000000) throw Error('SFZ opcode limit');
        const raw=(m[2]??'').toLowerCase(), k=canonical(raw), kind=status(raw);
        seen.add(raw);
        if (!current || !['held','metadata','added','bank control'].includes(kind)) { warn('Unsupported '+raw); continue; }
        const s=line.slice((m.index??0)+m[0].length,matches[i+1]?.index).trim().replace(/^"(.*)"$/,'$1');
        if ((!s && k!=='default_path') || s.length>1024) { warn('Invalid '+raw); continue; }
        const check=/^eq[123]_type$/.test(k)?/^(peak|lshelf|hshelf)$/:enums[k==='fil2_type'?'fil_type':k] || (/^xf_\w+curve$/.test(k)?/^(gain|power)$/:null);
        const key=/^(?:(?:xf(?:in|out)_)?(?:lo|hi)?key|(?:pitch|fil)_keycenter|sw_(?:last|lolast|hilast|up|down|previous|default|lokey|hikey))$/.test(k);
        const v=k==='pitch_keycenter' && s==='sample'?s:key?note(s):kind==='metadata'||k==='sample'||k==='default_path'?s:check?s.toLowerCase():Number(s);
        if (check && (typeof v !== 'string' || !check.test(v)) || typeof v==='number' && (!Number.isFinite(v) || Math.abs(v)>1e8 || key && (!Number.isInteger(v)||v<0 && !(v===-1 && (k==='lokey'||k==='hikey'))||v>127))) {
          warn('Invalid '+raw+'='+s); continue;
        }
        if (currentIsCurve) {
          if (typeof v === 'number') {
            const curveTarget = curves.at(-1);
            if (curveTarget) curveTarget[k] = v;
          }
        } else if (k==='key') {
          current.lokey=current.hikey=current.pitch_keycenter=v;
        } else {
          current[k]=v;
        }
        if (k==='sustain_cc' && v!==64) warn('Only pedal CC64 is available');
      }
    }
  }
  read(text,entry,0);
  /** @type {SfzPart[]} */
  const parts=[];
  for (const {region,folder} of regions) {
    const s=region.sample;
    if (region.lokey===-1 || region.hikey===-1) {
      if (region.on_locc64==null && region.on_hicc64==null) { omit('Missing pedal trigger'); continue; }
    }
    if (typeof s !== 'string' || !s) { omit('Region without a sample'); continue; }
    if (s.startsWith('*')) { if (s!=='*silence') { omit('Unsupported generator '+s); continue; } parts.push({region}); continue; }
    const dir=folder?path(base,folder):base;
    const p=path(dir,s), file=find(p);
    if (!file) { omit('Missing sample '+p); continue; }
    const lokey = typeof region.lokey === 'number' ? region.lokey : 0;
    const hikey = typeof region.hikey === 'number' ? region.hikey : 127;
    const lovel = typeof region.lovel === 'number' ? region.lovel : 0;
    const hivel = typeof region.hivel === 'number' ? region.hivel : 127;
    if (lokey>hikey || lovel>hivel) { omit('Reversed range '+p); continue; }
    parts.push({region,file});
  }
  delete control.default_path;
  const notes=[...notices].join('\n');
  if (notes.length>262144) throw Error('The source notes are too long to save intact');
  return {
    ...(failure !== undefined ? { failure } : {}),
    notes,control, curves, effects, midi, samples, parts, seen, includes, count:regions.length, warnings:[...warnings],
  };
}
// A stored archive is readable without an encoder. Keep stereo pairs together.
/**
 * @param {Float32Array} left
 * @param {Float32Array | null} right
 * @param {number} rate
 * @param {SampleRegion | SfzRawRegion} r
 * @returns {Uint8Array}
 */
function wave(left,right,rate,r) {
  const ch=right?2:1, n=right?Math.min(left.length,right.length):left.length;
  const pcm=new Int16Array(n*ch);
  /** @param {number} x */
  const code=x=>Math.round(Math.max(-1,Math.min(1,x))*32767);
  for (let i=0;i<n;++i) {
    pcm[i*ch]=code(left[i] ?? 0);
    if (right) pcm[i*ch+1]=code(right[i] ?? 0);
  }
  const wav=root.S88PNG.wav(pcm,rate);
  const loop=typeof r.loop_mode === 'string' && r.loop_mode.startsWith('loop_');
  const bytes=new Uint8Array(wav.length+(loop?68:44)), d=new DataView(bytes.buffer);
  /** @param {number} i @param {number} x */
  const u=(i,x)=>d.setUint32(i,x,true);
  bytes.set(wav);
  d.setUint16(22,ch,true); u(28,rate*ch*2); d.setUint16(32,ch*2,true);
  u(4,bytes.length-8);
  const a=wav.length;
  bytes.set([115,109,112,108],a); u(a+4,loop?60:36);
  u(a+16,Math.round(1e9/rate)); u(a+20,typeof r.pitch_keycenter === 'number' ? r.pitch_keycenter : 60);
  if (loop) {
    u(a+36,1);
    u(a+52,typeof r.loop_start === 'number' ? r.loop_start : 0);
    u(a+56,typeof r.loop_end === 'number' ? r.loop_end : n-1);
  }
  return bytes;
}
// Keep the notice with offline exports as well (ui/CREDITS.txt).
const libraryNotes=`Stellate sample library
FluidR3 GM by Frank Wen (MIT), FreePats and Versilian Community Sample Library (CC0 1.0).
The recordings were resampled, trimmed, tuned and level matched.

Copyright (c) 2000-2002, 2008 Frank Wen <getfrank@gmail.com>

Permission is hereby granted, free of charge, to any person
obtaining a copy of this software and associated documentation
files (the "Software"), to deal in the Software without
restriction, including without limitation the rights to use,
copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following
conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
OTHER DEALINGS IN THE SOFTWARE.`;
/**
 * @param {string} name
 * @param {SamplerMap} map
 * @param {Record<number, SfzBankEntry | undefined>} [bank]
 * @returns {Promise<Uint8Array>}
 */
async function write(name,map,bank=root.S88.samples) {
  const folder=(name||'Sampler').replace(/[^\w -]/g,'_').trim()||'Sampler';
  /** @type {string[]} */
  const lines=[];
  /** @type {{ name: string; data: Uint8Array | string }[]} */
  const entries=[];
  /** @type {Map<string, string>} */
  const names=new Map();
  const factory=bank===root.S88.samples && map.regions.some(r=>[r.sample,r.right].some(i=>typeof i === 'number' && i>=0 && !bank[i]?.user));
  const notes=[map.notes,factory && libraryNotes].filter(Boolean).join('\n\n');
  if (notes) {
    for (const line of notes.split(/\r\n?|\n/)) lines.push('// '+line);
    entries.push({name:folder+'/LICENSE.txt',data:notes+'\n'});
  } else lines.push('// '+folder);
  /** @param {Record<string, string | number | undefined>} o */
  const fields=o=>Object.entries(o).filter(([,v])=>v!==undefined).map(([k,v])=>{
    let val = v;
    if (status(k)==='metadata') val=String(val).replace(/[\r\n<>=$#\/]+/g,' ').replace(/\s+/g,' ').trim()||'-';
    if (!/^\w+$/.test(k) || /[\r\n<>=$]/.test(String(val))) throw Error('Invalid field '+k);
    return k+'='+val;
  }).join('\n');
  if (map.control && Object.keys(map.control).length) lines.push('<control>',fields(map.control));
  for (const c of map.curves||[]) lines.push('','<curve>',fields(c));
  /** @param {number} i @returns {Promise<Float32Array>} */
  const get=async i=>{
    const s=bank[i];
    if (!s) throw Error('Missing recording '+i);
    if (s.data) return s.data;
    const bankSample = root.S88.samples[i];
    const loaded = bankSample ? await root.S88.sampleData(bankSample) : null;
    if (!loaded) throw Error('Missing recording '+i);
    return loaded;
  };
  for (const {sample,right,...r} of map.regions) {
    const id=[sample,right].join('/');
    r.loop_mode??='no_loop';
    if (sample<0) { lines.push('','<region>',fields(r),'sample=*silence'); continue; }
    if (!names.has(id)) {
      const s=bank[sample];
      if (!s) throw Error('Missing recording '+sample);
      const left=await get(sample);
      const wavePath='audio/'+String(names.size+1).padStart(4,'0')+' '+(s.name||'Sample').replace(/[^\w -]/g,'_')+'.wav';
      names.set(id,wavePath);
      entries.push({name:folder+'/'+wavePath,data:wave(left,right!=null?await get(right):s.right??null,s.rate,{sample,...r})});
    }
    lines.push('','<region>',fields(r),'sample='+names.get(id));
  }
  entries.unshift({name:folder+'/'+folder+'.sfz',data:lines.join('\n')+'\n'});
  return root.S88Zip.write(entries);
}
// Keep large folders as handles. Only materialize the selected map's audio.
// The ZIP reader additionally budgets decompression and verifies each CRC.
/**
 * @param {SfzInputFile[]} input
 * @param {boolean} [lazy]
 * @returns {Promise<SfzFile[]>}
 */
async function files(input,lazy=false) {
  /** @type {SfzFile[]} */
  const list=[];
  let total=0;
  /** @param {string} p @param {number} size @param {() => Promise<Uint8Array>} get */
  function add(p,size,get) {
    if (list.length>=65536) throw Error('Too many files');
    /** @type {SfzFile} */
    const file={path:path('',p),name:p.split('/').pop()||p,size,async read() {
      if (file.bytes) return file.bytes;
      if (size>sourceLimit()/2 || (!lazy && (total+=size)>sourceLimit())) throw Error(tooLarge(Math.max(size,total)));
      try { return file.bytes=await get(); }
      catch (e) { throw Error(file.path+' — '+(e instanceof Error ? e.message : String(e))); }
    }};
    list.push(file);
  }
  for (const file of input) {
    if (/\.zip$/i.test(file.name) && input.length===1) {
      if (file.size>sourceLimit() || file.size>MiB && !await fits(file.size,0,0))
        throw Error(file.name+' — This zip is too large for memory ('+Math.ceil(file.size/MiB)+' MiB). Unzip it and choose the folder to load one layer.');
      const bytes=new Uint8Array(await file.arrayBuffer()),opts={maxEntries:16384};
      const zip=root.S88Zip.open(bytes,opts);
      for (const e of root.S88Zip.parseDirectory(bytes,opts))
        if (!e.name.endsWith('/')) add(e.name,e.rawSize,async()=>{
          const data=await zip.get(e.name);
          zip.files.delete(e.name);
          if (!data) throw Error('Missing zip entry ' + e.name);
          return data;
        });
    } else add(file.webkitRelativePath||file.relativePath||file.name,file.size,async()=>new Uint8Array(await file.arrayBuffer()));
  }
  if (!lazy) for (const file of list) await file.read();
  return list;
}
// Mic positions may be folders, group names or master labels. Keep the
// common rows alongside a chosen take and stop cycling through absent takes.
/** @param {SfzPart[]} parts @returns {SfzLayerChoice[]} */
function layers(parts) {
  /** @type {SfzLayerChoice[]} */
  const choices=[];
  /** @param {SfzPart} p */
  const velocity=p=>'Velocity '+(p.region.lovel??1)+'–'+(p.region.hivel??127);
  /** @param {SfzPart} p */
  const folder=p=>dirOf(p.file?.path||'');
  /** @param {SfzPart} p */
  const take=p=>p.region.seq_position!=null?'Take '+p.region.seq_position:null;
  /** @type {((p: SfzPart) => string | number | null | undefined)[]} */
  const getters = [p=>p.region.master_label, p=>p.region.group_label, folder, velocity, take];
  for (const get of getters) {
    /** @type {Set<string>} */
    const values=new Set();
    for (const p of parts) {
      if (!p.file) continue;
      const v = get(p);
      if (v) values.add(String(v));
    }
    if (values.size<2 || values.size>128) continue;
    for (const label of values) {
      /** @type {SfzKeep} */
      const keep=p=>!p.file || get(p)==null || String(get(p))===label;
      keep.take=get===take;
      keep.velocity=get===velocity;
      keep.label=label;
      keep.warning=get===folder?'Other folders, including any drums or articulations in them, are omitted.':'';
      choices.push({label,keep});
    }
  }
  return choices;
}
/** @param {SfzPart[]} parts @param {SfzKeep} keep @returns {SfzPart[]} */
function selected(parts,keep) {
  const chosen=parts.filter(keep);
  if (!keep.take && !keep.velocity) return chosen;
  return chosen.map(p=>{
    const region={...p.region};
    if (keep.take) { delete region.seq_length; delete region.seq_position; }
    if (keep.velocity && p.file) {
      region.lovel=0; region.hivel=127;
      for (const key of ['xfin_lovel','xfin_hivel','xfout_lovel','xfout_hivel']) delete region[key];
    }
    return {...p,region};
  });
}
/**
 * @param {SfzFile[]} files
 * @param {SfzFile} entry
 * @param {SfzKeep | null} [keep]
 * @param {SfzLayerOption[]} [options]
 * @returns {Promise<InstPlan | null>}
 */
async function prepare(files,entry,keep,options) {
  try {
    const plan=await prepareMap(files,entry,keep,options);
    if (plan) plan.source=entry.path||entry.name;
    return plan;
  } catch (e) { throw Error((entry.path||entry.name)+' — '+(e instanceof Error ? e.message : String(e))); }
}
/**
 * @param {SfzFile[]} files
 * @param {SfzFile} entry
 * @param {SfzKeep | null | undefined} keep
 * @param {SfzLayerOption[] | undefined} options
 * @returns {Promise<InstPlan | null>}
 */
async function prepareMap(files,entry,keep,options) {
  if (/\.sf2$/i.test(entry.name)) {
    if (!await fits(entry.size,0,0)) throw Error(tooLarge(entry.size));
    try { return root.S88Inst.fromSF2(await entry.read()); }
    finally { delete entry.bytes; }
  }
  const lookup=index(files);
  let textSize=0;
  /** @type {SfzParsed | undefined} */
  let parsed;
  let text='';
  const pending=new Set([entry]);
  // A folder can hold many unrelated maps. Read only the chosen entry and
  // its dependencies, even when the included text has no file extension.
  for (let pass=0;pending.size;++pass) {
    if (pass>16) throw Error('SFZ include depth limit');
    for (const f of pending) {
      if (f.size>8*1024*1024 || (textSize+=f.size)>32*1024*1024) throw Error('Too much SFZ text');
      try { await f.read(); }
      catch (e) { throw Error((f.path||f.name)+' — '+(e instanceof Error ? e.message : String(e))); }
    }
    pending.clear();
    text=decoder.decode(entry.bytes);
    parsed=parse(text,lookup,entry.path,pending);
  }
  if (!parsed) throw Error('Empty SFZ');
  if (parsed.failure) throw Error(parsed.failure);
  /** @param {SfzPart[]} parts */
  async function estimate(parts) {
    /** @type {Set<SfzFile>} */
    const uniq=new Set();
    for (const p of parts) if (p.file) uniq.add(p.file);
    let size=0, largest=0;
    for (const f of uniq) {
      size+=f.size;
      largest=Math.max(largest,f.size);
    }
    return {size,ok:size+textSize<=sourceLimit() && await fits(size,largest,parts.length)};
  }
  if (keep) parsed.parts=selected(parsed.parts,keep);
  const full=await estimate(parsed.parts);
  if (options && !keep) for (const choice of layers(parsed.parts)) {
    const chosen=parsed.parts.filter(choice.keep);
    const {size,ok}=await estimate(chosen);
    options.push({...choice,ok,summary:choice.label+' · '+chosen.length+' of '+parsed.count+
      ' regions · ~'+Math.ceil(size/MiB)+' MiB · omits '+(parsed.count-chosen.length)+
      (choice.keep.warning?' · '+choice.keep.warning:'')+(ok?'':' · Too large')});
  }
  if (!full.ok) throw Error(tooLarge(full.size));
  // A sidecar notice often contains the full terms behind a short header.
  for (const f of files) if (dirOf(f.path)===dirOf(entry.path) && /^(?:license|copying|credits)(?:\.(?:txt|md))?$/i.test(f.name)) {
    if (f.size>262144) throw Error('The source notes are too long to save intact');
    const notice=decoder.decode(await f.read()).trim();
    if (notice && !parsed.notes.includes(notice)) parsed.notes=[parsed.notes,notice].filter(Boolean).join('\n\n');
  }
  if (parsed.notes.length>262144) throw Error('The source notes are too long to save intact');
  parsed.lazy=true;
  return root.S88Inst.fromSFZ(text,files,entry.name.replace(/\.sfz$/i,''),entry.path,parsed);
}
/** @param {Operator} op @returns {SamplerMap} */
function operator(op) {
  const M=root.S88, group=root.S88D.groupOf(op);
  if (!group) throw Error('Choose a sample');
  /** @type {SampleRegion[]} */
  const regions=[];
  const baseSample = M.samples[typeof op.sample==='number'?op.sample:group.first];
  const shift=typeof op.root === 'number' && op.root>=0?op.root-(baseSample?.root??60):0;
  const ratio=1200*Math.log2(M.RATIOS[op.ratio??3]||1);
  for (const i of group.idx) {
    const s=M.samples[i];
    if (!s) continue;
    const env=op.env||{};
    const peers=group.idx.filter(k=>M.samples[k]?.lo===s.lo && M.samples[k]?.hi===s.hi);
    const levels=[...new Set(peers.map(k=>M.samples[k]?.vel??0))].sort((a,b)=>a-b);
    const layer=levels.indexOf(s.vel), rr=peers.filter(k=>M.samples[k]?.vel===s.vel);
    const {loop,loopEnd}=root.S88App.sampleLoopOf(s);
    /** @type {SampleRegion} */
    const r={sample:i,lokey:s.lo??0,hikey:s.hi??127,pitch_keycenter:s.root??60,
      pitch_keytrack:op.keytrack?100:0,tune:(op.fine||0)+ratio-(op.keytrack?(s.tune||0)+100*shift:0),
      amplitude:op.level??100,amp_veltrack:op.vel??50,
      lovel:Math.ceil(layer*128/levels.length),hivel:Math.ceil((layer+1)*128/levels.length)-1,
      loop_mode:loop>=0?'loop_continuous':'no_loop',pan:op.pan||0,offset:Math.floor((s.len||0)*(op.start||0)/100),
      ampeg_attack:(env.a||0)/1000,ampeg_decay:(env.d||0)/1000,ampeg_sustain:env.s??100,ampeg_release:(env.r||0)/1000};
    let tuneNum = Math.round(typeof r.tune === 'number' ? r.tune : 0);
    if (Math.abs(tuneNum)>100) {
      const trSemi=Math.trunc(tuneNum/100);
      r.transpose=trSemi;
      tuneNum-=100*trSemi;
    }
    r.tune=tuneNum;
    const ampNum = typeof r.amplitude === 'number' ? r.amplitude : 100;
    if (ampNum>100) {
      r.volume=20*Math.log10(ampNum/100);
      r.amplitude=100;
    }
    const xfade = typeof op.xfade === 'number' ? op.xfade : 0;
    if (loop>=0) Object.assign(r,{loop_start:loop,loop_end:(loopEnd>0?loopEnd:(s.len??0))-1,loop_crossfade:xfade/1000});
    if (rr.length>1) {
      const k=rr.indexOf(i);
      if (op.rrMode===0 && k) continue;
      if (op.rrMode===2) Object.assign(r,{lorand:k/rr.length,hirand:(k+1)/rr.length});
      else if (op.rrMode!==0) Object.assign(r,{seq_length:rr.length,seq_position:k+1});
    }
    regions.push(r);
  }
  return {regions};
}
// One private engine per export. Let each note settle, then listen through release.
/**
 * @param {Track} tr
 * @param {number[]} keys
 * @param {number[]} velocities
 * @param {SfzCaptureEngine} [engine]
 * @returns {Promise<Uint8Array>}
 */
async function capture(tr,keys,velocities,engine) {
  const drums=tr.mode===3, rate=48000;
  /** @type {SfzBankEntry[]} */
  const bank=[];
  /** @type {SampleRegion[]} */
  const regions=[];
  /** @param {number[]} a @param {number} min */
  function sorted(a,min) {
    const list=[...new Set(a)].sort((a,b)=>a-b);
    if (!list.length || list.some(n=>!Number.isInteger(n)||n<min||n>127)) throw Error('Choose MIDI values up to 127');
    return list;
  }
  keys=drums?(tr.kit||[]).map((_,i)=>36+i):sorted(keys,0);
  velocities=sorted(velocities,1);
  if (keys.length*velocities.length>96) throw Error('Choose at most 96 recordings');
  /** @param {number[]} a @param {number} i @returns {[number, number]} */
  const range=(a,i)=>[i?1+Math.floor(((a[i-1]??0)+(a[i]??0))/2):0,i+1<a.length?Math.floor(((a[i]??0)+(a[i+1]??0))/2):127];
  // Unity gain through the strip and master (MixConst.h).
  /** @type {RawSong} */
  const song={v:5,master:100/1.3,tracks:[{...tr,patterns:[],mute:0,solo:0,playsInto:-1,level:100,pan:0}]};
  const eng=engine||await root.S88.sampleHost?.offline?.(rate,song);
  if (!eng) throw Error('Offline audio engine unavailable');
  try {
    if (!engine) for (const s of root.S88.samples.filter(s=>s?.user)) {
      const data=s.data||await root.S88.sampleData(s);
      if (!data) continue;
      const right=s.right;
      let peak=0;
      for (const x of data) peak=Math.max(peak,Math.abs(x));
      if (right) for (const x of right) peak=Math.max(peak,Math.abs(x));
      const i=right
        ? eng.call('importWav',root.S88PNG.toB64(wave(data,right,s.rate,{})),s.name)
        : eng.call('importPcm',root.S88PNG.toB64(new Uint8Array(data.buffer,data.byteOffset,data.byteLength)),s.rate,s.name);
      if (typeof i !== 'number' || i<0) throw Error('Out of sample RAM');
      eng.call('sampleZone',i,{...s,data:undefined,right:undefined,peak,loop:s.loop>=0?[s.loop,s.loopEnd]:null});
    }
    for (const [i,key] of keys.entries()) for (const [j,vel] of velocities.entries()) {
      eng.call('allOff');
      if (eng.call('setSong', song, 1) !== true) throw Error('Cannot prepare the instrument');
      for (let k=0;k<80;++k) eng.process(128);
      eng.call('noteOn',0,drums?i:key,vel);
      const l=new Float32Array(rate*3),right=new Float32Array(l.length);
      for (let k=0;k<l.length;k+=128) {
        if (k===2*rate) eng.call('noteOff',0,drums?i:key,64);
        const [a,b]=eng.process(128);
        if (a) l.set(a,k);
        if (b) right.set(b,k);
      }
      const [lokey,hikey]=drums?[key,key]:range(keys,i),[lovel,hivel]=range(velocities,j);
      /** @type {SampleRegion} */
      const r={sample:bank.length,right:bank.length+1,pitch_keycenter:key,lokey,hikey,lovel,hivel,amp_veltrack:0,
        loop_mode:drums?'one_shot':'no_loop',ampeg_release:.3,volume:-20*Math.log10(.3)};
      if (!drums) {
        const held=l.subarray(0,rate*2);
        if (held.subarray(rate*1.8).some(x=>Math.abs(x)>.0005)) {
          const loop=root.S88App.loopFind(held,rate,Math.floor(rate*1.9),1)[0];
          if (loop) Object.assign(r,{loop_start:loop.start,loop_end:loop.end-1,loop_mode:'loop_sustain',loop_crossfade:.01});
        }
      } else {
        const padPatch = tr.kit?.[i];
        if (padPatch?.choke) r.group=r.off_by=padPatch.choke;
      }
      bank.push({data:l,name:'Key '+key+' v'+vel,rate},{data:right,rate});
      regions.push(r);
      await new Promise(ok=>setTimeout(ok,0));
    }
    /** @param {number | undefined} i */
    const factory=i=>typeof i === 'number' && i>=0 && !root.S88.samples[i]?.user;
    /** @type {(Patch | undefined)[]} */
    const patches = [];
    if (drums) {
      if (tr.kit) patches.push(...tr.kit);
    } else {
      patches.push(tr.patch);
      const rawLayers = Reflect.get(tr, 'layers');
      if (Array.isArray(rawLayers)) {
        for (const l of rawLayers) {
          if (l && typeof l === 'object' && 'patch' in l && l.patch) patches.push(l.patch);
        }
      }
    }
    const usesLibrary=patches.some(p=>p?.sampler?
      p.sampler.regions.some(r=>factory(r.sample)||factory(r.right)):
      p?.ops?.some(op=>['SAMPLE','ADD','SPECTRA','SPLICE','FORMANT'].includes(op.type) &&
        (typeof op.sample==='number'?factory(op.sample):root.S88D?.groupOf(op)?.idx.some(factory))));
    const notes=[...patches.map(p=>p?.sampler?.notes),usesLibrary && libraryNotes].filter(Boolean).join('\n\n');
    return write(tr.name,{regions,notes},bank);
  } finally { eng.free?.(); }
}
// The editor owns only recordings tagged by its importer. An undoable
// change may hold a whole song, one patch, a region or just a sample id.
let imports=0, watching=false;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let timer;
/** @param {boolean} busy */
function collecting(busy) {
  const doc=root.S88Doc;
  if (!doc) return;
  if (!watching) { doc.listeners.push(schedule); watching=true; }
  imports+=busy?1:-1;
  if (!imports) schedule();
}
function schedule() {
  clearTimeout(timer);
  if (!imports) timer=setTimeout(collect,250);
}
async function collect() {
  const m=root.S88,doc=root.S88Doc;
  if (imports || !doc || !m.call) return;
  /** @type {Set<number>} */
  const unused=new Set();
  m.samples.forEach((s,i)=>{ if (s?.user && s.cat==='SFZ') unused.add(i); });
  if (!unused.size) return;
  /** @type {Set<object>} */
  const seen=new Set();
  /** @param {unknown} x */
  function mark(x) {
    if (!x || typeof x!=='object' || seen.has(x) || ArrayBuffer.isView(x)) return;
    seen.add(x);
    if ('sample' in x) {
      const sv = Reflect.get(x, 'sample');
      if (typeof sv === 'number') {
        unused.delete(sv);
        const tv = 'type' in x ? Reflect.get(x, 'type') : undefined;
        const hasSampler = 'sampler' in x && Boolean(Reflect.get(x, 'sampler'));
        if (typeof tv === 'string' && ['SAMPLE','ADD','SPECTRA','SPLICE','FORMANT'].includes(tv) && !hasSampler) {
          const group=m.samples[sv]?.group||sv;
          for (const i of unused) if (m.samples[i]?.group===group) unused.delete(i);
        }
      }
    }
    if ('right' in x) {
      const rv = Reflect.get(x, 'right');
      if (typeof rv === 'number') unused.delete(rv);
    }
    if ('path' in x) {
      const pv = Reflect.get(x, 'path');
      const vv = 'value' in x ? Reflect.get(x, 'value') : undefined;
      if (Array.isArray(pv) && ['sample','right'].includes(String(pv.at(-1))) && typeof vv === 'number') unused.delete(vv);
    }
    if ('sampler' in x) {
      const sm = Reflect.get(x, 'sampler');
      if (sm) { mark(sm); return; }
    }
    for (const y of Object.values(x)) mark(y);
  }
  mark(m.song); mark(doc.history); mark(doc.future);
  if (unused.size && await m.call('sampleGc',[...unused])) {
    await m.refreshSamples();
  }
}
root.S88SFZ={sourceLimit,layers,selected,collecting,collect,tooLarge,maxRegions,note,parse,index,status,path,files,prepare,write,capture,operator,wave};
})(window);
