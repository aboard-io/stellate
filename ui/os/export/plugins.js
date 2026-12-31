// Set interchange. Keep the host clock, events, faders and sends outside the processor.
(function (root) {
'use strict';
/** @typedef {[string,string,number,number[],number]} Control */
/** @typedef {[string,string,string,Control[]]} Part */
/** @typedef {{time:number,value:number,hold:boolean}} Point */
/** @typedef {{key:string,id:number,value:number,scale:number,table:number[],points:Point[]}} Parameter */
/** @typedef {{id:string,name:string,code:string,type:string,deviceID:string,format:string,ext:string,fx:boolean,state:Uint8Array,preset:Uint8Array,params:Parameter[],slot:number}} Device */
/** @typedef {{devices:Device[], lanes:Map<string,Point[]>}} Channel */
/** @typedef {{track:number,name:string,bytes:Uint8Array,rate:number,frames:number,duration?:number,left?:string[]}} Take */
/** @typedef {{from?:number,to?:number,devices?:string,pluginFormat?:string,audio?:Take[],render?:(track:number,raw:boolean,bus?:number)=>Promise<Take>}} Options */
/** @typedef {{track?:number,k?:number,module?:string,param:string,pad?:number,slot?:number,lo?:number,hi?:number}} Target */
/** @typedef {{target:Target,id?:string,mode?:string,on?:number|boolean,points?:{bar:number,val:number,curve?:string,mode?:string}[]}} Lane */
if (!Reflect.has(root,'S88PartsMap') && typeof require === 'function') require('./parts'+'.js');
/** @type {Record<string,Part>} */
const parts=Reflect.get(root,'S88PartsMap');
/** @type {{songForEngine?:(s:Song)=>string,hosts?:{printOutputs:(s:Song,t:number)=>{parts?:number[],bus?:number}},initSong:(n:number)=>Song,insert:(x:Insert)=>Insert,INSTRUMENTS:Record<string,{bindings:Record<string,string>,limits:Record<string,number[]>}>,samples:{name:string,group?:string,user?:boolean,card?:string,cardIn?:string}[],TABLE_ROM?:{name:string,card?:string|null,cardIn?:string,user?:boolean}[]}} */
const model=Reflect.get(root,'S88') || require('../../model'+'.js');
const enc = new TextEncoder(), dec = new TextDecoder(), limit = 16 << 20;
/** @param {Uint8Array} data */
const hex = data => Array.from(data,b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
/** @param {string} s */
const four = s => parseInt(hex(enc.encode(s)),16);
/** @param {string} key */
function address(key) {
  let id = 0;
  for (const c of key) id = (31*id + c.charCodeAt(0)) & 0x7fffffff;
  return id;
}
/** @param {Part} part @param {string} format */
function identity([id,name,code],format) {
  const fx = id === 'effects-grid' || id === 'loop-lab', type = fx ? 'aufx' : 'aumu';
  const deviceID = format==='clap' ? 'com.stellate.vst.'+id : format==='au' ?
    hex(enc.encode(type+code+'Stlt')) : 'ABCDEF019182FAEB'+hex(enc.encode('Stlt'+code));
  const ext = format==='clap'?'clap-preset':format==='au'?'aupreset':'vstpreset';
  return {id,name,code,format,fx,type,deviceID,ext};
}
/** @param {Device} d @param {Uint8Array} raw */
function wrap(d,raw) {
  if (d.format==='clap') return raw;
  if (d.format==='au') {
    let data = '';
    for (let i=0;i<raw.length;i+=8192) data+=String.fromCharCode(...raw.subarray(i,i+8192));
    return enc.encode(`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>version</key><integer>0</integer><key>type</key><integer>${four(d.type)}</integer>
<key>subtype</key><integer>${four(d.code)}</integer><key>manufacturer</key><integer>${four('Stlt')}</integer>
<key>name</key><string>${d.name}</string><key>data</key><data>${btoa(data)}</data>
</dict></plist>`);
  }
  // vstpresetfile.h: version 1, one component chunk, little-endian 64-bit offsets.
  const list = 48+raw.length, out = new Uint8Array(list+28), v = new DataView(out.buffer);
  out.set(enc.encode('VST3')); v.setUint32(4,1,true); out.set(enc.encode(d.deviceID),8);
  v.setBigUint64(40,BigInt(list),true); out.set(raw,48); out.set(enc.encode('List'),list);
  v.setUint32(list+4,1,true); out.set(enc.encode('Comp'),list+8);
  v.setBigUint64(list+12,48n,true); v.setBigUint64(list+20,BigInt(raw.length),true);
  return out;
}
// Read only the top-level dictionary's data object. Never search arbitrary
// blobs for a stream signature or follow links into unrelated objects.
/** @param {Uint8Array} bytes @param {Error} invalid */
function binaryState(bytes,invalid) {
  const trailer=bytes.length-32;
  /** @param {number} at @param {number} n */
  function integer(at,n) {
    if (at<0 || n<1 || n>8 || at+n>bytes.length) throw invalid;
    let v=0;
    for (let i=0;i<n;i++) v=v*256+Number(bytes[at+i]);
    if (!Number.isSafeInteger(v)) throw invalid;
    return v;
  }
  const width=integer(trailer+6,1), ref=integer(trailer+7,1);
  const count=integer(trailer+8,8), root=integer(trailer+16,8), table=integer(trailer+24,8);
  if (width<1 || ref<1 || table<8 || table+count*width>trailer) throw invalid;
  /** @param {number} id */
  function object(id) {
    if (id>=count) throw invalid;
    let at=integer(table+id*width,width);
    if (at<8 || at>=table) throw invalid;
    const tag=integer(at++,1), kind=tag>>4;
    let n=tag&15;
    if (n===15) {
      const length=integer(at++,1);
      if (length<16 || length>19) throw invalid;
      n=integer(at,2**(length-16));
      at+=2**(length-16);
    }
    const end=at+n*(kind===13?2*ref:kind===6?2:1);
    if (end>table) throw invalid;
    return {kind,at,end,n};
  }
  const dict=object(root);
  if (dict.kind!==13 || dict.n>count) throw invalid;
  for (let i=0;i<dict.n;i++) {
    const key=object(integer(dict.at+i*ref,ref));
    if (key.n!==4 || (key.kind!==5 && key.kind!==6)) continue;
    const name=dec.decode(bytes.subarray(key.at,key.end));
    if (name!==(key.kind===6?'\0d\0a\0t\0a':'data')) continue;
    const value=object(integer(dict.at+(i+dict.n)*ref,ref));
    if (value.kind!==4) throw invalid;
    return bytes.subarray(value.at,value.end);
  }
  throw invalid;
}
/** @param {Uint8Array} data @param {string} deviceID */
async function decode(data,deviceID) {
  const d = Object.values(parts).flatMap(p=>['vst3','clap','au'].map(f=>identity(p,f))).find(x=>x.deviceID===deviceID);
  if (!d) return null;
  const invalid = Error('Invalid '+d.name+' state');
  if (d.format==='vst3') {
    const v = new DataView(data.buffer,data.byteOffset,data.length);
    if (data.length<76 || dec.decode(data.subarray(0,4))!=='VST3' || dec.decode(data.subarray(8,40))!==deviceID) throw invalid;
    const list = Number(v.getBigUint64(40,true));
    if (list+8>data.length || dec.decode(data.subarray(list,list+4))!=='List') throw invalid;
    let found = false;
    for (let i=0;i<v.getUint32(list+4,true);++i) {
      const k = list+8+i*20;
      if (k+20>data.length) throw invalid;
      if (dec.decode(data.subarray(k,k+4))!=='Comp') continue;
      const a = Number(v.getBigUint64(k+4,true)), b = a+Number(v.getBigUint64(k+12,true));
      if (a<48 || b>data.length) throw invalid;
      data=data.subarray(a,b); found=true; break;
    }
    if (!found) throw invalid;
  } else if (d.format==='au' && dec.decode(data.subarray(0,8))==='bplist00') {
    data=binaryState(data,invalid);
  } else if (d.format==='au') {
    const b64 = /<key>data<\/key>\s*<data>([\s\S]*?)<\/data>/.exec(dec.decode(data))?.[1];
    if (!b64) throw invalid;
    data=Uint8Array.from(atob(b64.replace(/\s/g,'')),c=>c.charCodeAt(0));
  }
  if (data.length<8 || dec.decode(data.subarray(0,4))!=='S88\x01') throw invalid;
  const size = new DataView(data.buffer,data.byteOffset).getUint32(4,true);
  if (!size || size>limit) throw invalid;
  const reader = new Blob([data.slice(8)]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const bytes = new Uint8Array(size);
  let at=0;
  for (;;) {
    const {done,value}=await reader.read();
    if (done) break;
    if (at+value.length>size) { await reader.cancel(); throw invalid; }
    bytes.set(value,at); at+=value.length;
  }
  if (at!==size) throw invalid;
  const s=JSON.parse(dec.decode(bytes));
  if (s.version!==1 || s.id!==d.id) throw invalid;
  /** @type {Song} */
  const song=JSON.parse(s.song);
  const track=song.tracks?.[0];
  if (!track || song.tracks.length!==1 || (d.fx && (!track.inserts?.length || (d.id==='loop-lab' && track.inserts[0]?.type!=='LOOPLAB')))) throw invalid;
  // The native instrument plays compiled nets. The editor needs the live
  // TABLE operator to find the voice that supplied the rack's inserts.
  if (!d.fx && s.doc && track.patch?.ops) {
    const saved=JSON.parse(s.doc)?.rackOps;
    if (Array.isArray(saved)) for (const [i,op] of track.patch.ops.entries()) {
      const original=saved[i];
      if (op?.type==='NET' && original?.type==='TABLE' && original.table===op.table)
        track.patch.ops[i]=original;
    }
  }
  return {song,track,fx:d.fx,id:d.id};
}
/** @type {S88InstrumentKitApi} */
const instruments=Reflect.get(root,'S88InstrumentKit');
/** @param {Track} tr */
function family(tr) {
  if(tr.mode===3) return 'drums';
  const patch=tr.patch;
  if(['PIANO','PHYS','GUITAR','PLUCK','HAND','STRUCK','WIND','BRASS','BUILT','NET'].includes(patch.ops?.[0]?.type||'') ||
     ['taiko','melodic-tom','kettle-drum','gm-kit'].includes(patch.instrument?.id||'')) return 'model';
  if(patch.instrument) return patch.instrument.family;
  const id=instruments && instruments.instrumentId(patch);
  if(id && instruments.instrumentRegistry[id]) return instruments.instrumentRegistry[id].family;
  const op=patch.ops?.[0], type=op?.type;
  if(patch.sampler || ['SPLICE','SAMPLE','SPECTRA'].includes(type)) return 'sampler';
  if(type==='TABLE' && op?.live) return 'rack';
  if(type==='VECTOR'||type==='TABLE'&&!['BASICS','COMBINED','PD'].includes(op?.table || '')) return 'cubic';
  if(['FM','FM4','FM6'].includes(type)) return 'fm';
  if(['VOICE','FORMANT'].includes(type)) return 'voice';
  return type==='DRUM'?'drums':'analog';
}
// A ROM card label describes a factory bank. cardIn identifies an inserted card.
const bank=globalThis.S88PluginBank;
/** @param {number|string|undefined} sample */
function missingSample(sample) {
  if (typeof sample==='string') {
    if (!sample) return false;
    const s=model.samples.find(x=>x.group===sample && !x.user) ||
      model.samples.find(x=>x.name===sample || x.group===sample);
    return s ? !!(s.user || s.cardIn) : !bank.samples.includes(sample);
  }
  if (sample==null || sample<0) return false;
  const s=model.samples[sample];
  return sample>=bank.count || (s ? !!(s.user || s.cardIn) : model.samples.length>0);
}
/** @param {number|string} cube */
function missingCube(cube) {
  const t=typeof cube==='number'?model.TABLE_ROM?.[cube]:model.TABLE_ROM?.find(x=>x.name===cube);
  return !!(t && (t.cardIn || t.user || t.card && !bank.tables.includes(t.name)));
}
/** @param {Song} song @param {number} index @param {boolean} bus */
function channelLanes(song,index,bus) {
  /** @type {Lane[]} */
  const lanes=song.automation || [];
  return lanes.filter(({target:g,on,points})=>g && on!==0 && on!==false && points?.length &&
    (g.module==='bus')===bus && g.module!=='master' && (bus?g.k:g.track)===index);
}
/** Highest normalized setting reachable by an active lane, including offsets.
 * @param {Lane} lane @param {number} base */
function peak(lane,base) {
  const offset=lane.mode==='offset'?base-.5:0;
  return (lane.points || []).reduce((v,p)=>Math.max(v,p.val+offset),base);
}
/** @typedef {{part?:string,param?:string,lo?:number,hi?:number}} Move */
/** DdspExciter::stepControl and tick, including nested drum zones.
 * @param {unknown} inst @param {boolean} ml @param {Lane[]} lanes @returns {boolean} */
function externalGraph(inst,ml,lanes) {
  if (typeof inst==='string') {
    try { inst=JSON.parse(inst); } catch { return true; }
  }
  if (!inst || typeof inst!=='object') return false;
  if ('zones' in inst && Array.isArray(inst.zones))
    for (const z of inst.zones) if (externalGraph(z?.inst ?? z,ml,lanes)) return true;
  /** @type {(Move & {moves?:Move[]})[]} */
  const controls='controls' in inst && Array.isArray(inst.controls)?inst.controls:[];
  const moves=controls.flatMap(c=>c.moves || [c]);
  if ('parts' in inst && Array.isArray(inst.parts)) for (const part of inst.parts) {
    if (part?.kind!=='ddsp') continue;
    const {coreA=0,coreB=0,program=0,morphTarget=56,pcmA=-1,pcmB=-1,cubeIdx=0,morph=0,couple=0}=part.set || {};
    /** @param {string} param @param {number} value @param {number} scale */
    function reach(param,value,scale) {
      for (const m of moves) if (m.part===part.id && m.param===param)
        value=Math.max(value,m.lo??0,m.hi??1);
      for (const lane of lanes) if (lane.target.param===param) value=Math.max(value,peak(lane,value/scale)*scale);
      return value;
    }
    // A nonnegative PCM index selects playback independently of the core number.
    /** @param {number} core @param {number} prog @param {number} pcm */
    function needs(core,prog,pcm) {
      if (Math.round(pcm)>=0) return missingSample(Math.round(pcm));
      const c=Math.round(core), p=Math.round(prog);
      return (ml && c===7) || (c===0 && (p<128 || p>191)) || (c===11 && missingCube(Math.round(cubeIdx)));
    }
    if (needs(coreA,program,pcmA)) return true;
    const mix=reach('morph',morph,1);
    // A physical lead promotes B to the primary oscillator in stepControl.
    // Its output, PCM and cubes are mixed directly, even below the learned-slot threshold.
    const physical=Math.round(coreA)===0 && Math.round(program)>=128 && Math.round(program)<=191;
    const direct=physical || Math.round(pcmB)>=0 || Math.round(coreB)===11;
    const used=mix>(direct ? 0 : .005) || Math.round(reach('couple',couple,4))>0;
    if (used && needs(coreB,morphTarget,pcmB)) return true;
  }
  return false;
}
/** @param {Bus|undefined} strip @param {Lane[]} lanes @param {Track} [track] */
function impulse(strip,lanes,track) {
  return strip?.inserts?.some((x,slot)=>{
    if (x?.type!=='VERBLAB' || !x.ir || String(x.ir).startsWith('@')) return false;
    const dst='INSERT '+(slot+1)+' P54';
    let on=x.on??1, mode=x.p?.[53]??0;
    for (const lane of lanes) {
      const g=lane.target, key=g.param.replace(/^bus_/,'').replace(/^control\./,'');
      if (key===dst) mode=peak(lane,mode/100)*100;
      if ((g.slot ?? (g.module==='insert'?g.k:0))!==slot) continue;
      if (key==='on') on=peak(lane,on);
      if (key==='ir') mode=peak(lane,mode/100)*100;
    }
    if (on<.5) return false;
    return mode>=98 || track?.patterns?.some(p=>p.lanes?.some(l=>l.on!==0 && l.dst===dst && l.vals?.some(v=>v*100/127>=98))) ||
      track?.patch?.mod?.some((/** @type {Route} */ r)=>r.dst===dst && r.amt && r.on!==0);
  });
}
/** @param {Track} tr @param {Song} song @param {Lane[]} lanes */
function external(tr,song,lanes) {
  if (tr.freeze?.media || 'card' in tr && tr.card) return true;
  for (const sound of [tr,...tr.sounds || []]) {
    const kit=sound.kit || [];
    const patches=[...kit,sound.patch,...(sound.layers || []).map(l=>l.patch)];
    for (const [i,patch] of patches.entries()) {
      if (!patch) continue;
      const own=lanes.filter(l=>(l.target.pad??-1)===(i<kit.length?i:-1));
      if (impulse(patch.strip,own)) return true;
      if (patch?.sampler) {
        for (const r of patch.sampler.regions || []) if (missingSample(r.sample) || missingSample(r.right)) return true;
        continue;
      }
      for (const o of patch?.ops || []) {
        if (!o) continue;
        const ml=o.engine===4 || !!o.seng?.includes(4);
        if (o.type==='VOICE' && ml || o.type==='BUILT' && externalGraph(o.inst,ml,own)) return true;
        if (o.card || o.media || (['SAMPLE','SPLICE','ADD','SPECTRA','FORMANT'].includes(o.type) && missingSample(o.sample)) ||
            (o.table && (missingCube(o.table) || song.cubes?.some(c=>c.name===o.table && c.media)))) return true;
      }
    }
  }
  return false;
}
/** Clip at the requested boundaries. Approximate curved segments with straight pieces.
 * @param {NonNullable<Lane['points']>} list @param {number} start @param {number} end @param {number} offset */
function curve(list,start,end,offset) {
  const points=[];
  for (const [i,p] of list.entries()) {
    const next=list[i+1];
    if (p.bar>end || next && next.bar<=start) continue;
    const hold=p.curve==='step'||p.mode==='HOLD';
    const a=Math.max(p.bar,start), b=next?Math.min(next.bar,end):a;
    const count=['smooth','exp','log'].includes(p.curve || '') && b>a ? 16:1;
    const steps=next && next.bar>end ? count+1 : count;
    for (let j=0;j<steps;j++) {
      const bar=a+(b-a)*j/count, x=next?(bar-p.bar)/Math.max(1e-6,next.bar-p.bar):0;
      const u=hold?0:p.curve==='exp'?x**3:p.curve==='log'?1-(1-x)**3:p.curve==='smooth'?x*x*(3-2*x):x;
      const value=Math.max(0,Math.min(1,p.val+offset+u*((next?.val??p.val)-p.val)));
      points.push({time:(bar-start)*4,value,hold});
    }
  }
  return points;
}
// Tables list the song values at equally spaced knob positions, including gaps.
/** @param {number[]} table @param {number} value */
function position(table,value) {
  let best=0, error=Infinity;
  for (let i=1;i<table.length;i++) {
    const a=Number(table[i-1]), span=Number(table[i])-a;
    const f=span ? Math.max(0,Math.min(1,(value-a)/span)) : 0;
    const distance=Math.abs(value-a-span*f);
    if (distance<error) { best=(i-1+f)/(table.length-1); error=distance; }
  }
  return best;
}
const shared=['tables','micro','cubes','tuning','temperament','singers','limits','grooves'];
/** @param {Song} source @param {Options} opts */
function plan(source,opts) {
  /** @type {{device:Device,bytes:Uint8Array}[]} */
  const pending=[];
  /** @type {(()=>Promise<void>)[]} */
  const renders=[];
  const format=opts.pluginFormat || 'vst3', mode=opts.devices || 'plugins';
  if (!['vst3','au','clap'].includes(format) || !['plugins','native','audio'].includes(mode)) throw Error('Unknown set format or device choice');
  /** @type {Song} */
  const played=model.songForEngine ? JSON.parse(model.songForEngine(source)) : source;
  const tempo=played.tempo || Reflect.get(root,'S88Automation')?.tempoLine(source) || source.tempo;
  const audio=[...opts.audio || []], tracks=source.tracks.slice();
  /** @type {string[]} */
  const left=[];
  /** @param {Take} take */
  function report(take) {
    for (const note of take.left || []) if (!left.includes(note)) left.push(note);
  }
  audio.forEach(report);
  /** @param {Take} take */
  function rendered(take) { audio.push(take); report(take); }
  /** @type {Channel[]} */
  const channels=[];
  const from=opts.from || 0, to=opts.to ?? Infinity;
  /** @param {Track|Bus} strip @param {number} index @param {boolean} bus */
  function channel(strip,index,bus) {
    /** @type {Device[]} */
    const devices=[];
    /** @type {Map<string,Point[]>} */
    const lanes=new Map();
    const name=strip.name || (bus?'Bus ':'Track ')+(index+1);
    const active=channelLanes(source,index,bus);
    channels.push({devices,lanes});
    const original=source.tracks[index], tr=bus?undefined:played.tracks[index];

    /** @param {Part} part @param {number} slot @param {Insert} [x] */
    function device(part,slot,x) {
      const d=identity(part,format);
      const base=model.initSong(1);
      const single={...base,seed:played.seed,bpm:played.bpm,key:played.key,scale:played.scale,
        master:100/1.3,buses:[],mix:{comp:0,glue:0,consoleOn:0,tape:0,monoBass:0,limiter:0,dither:0,width:100}};
      if (!single.tracks[0]) throw Error("Missing track");
      const track=Object.assign(single.tracks[0],x ? {} : tr,{level:100,pan:0,solo:0,mute:0,
        midiCh:1,midiPort:0,midiLocal:1,out:0,vca:0,sends:[],cur:0,patterns:[{len:16,notes:[]}],
        mode:x?4:tr?.mode,inserts:x?strip.inserts:[],joins:x?strip.joins:undefined,
        clips:[],free:undefined,freeClips:undefined,playsInto:-1});
      if (!x) for (const key of shared)
        if (Reflect.get(played,key)!=null) Reflect.set(single,key,Reflect.get(played,key));
      /** @type {Record<string,{path:(string|number)[],t:number[],or?:number,label?:string}[]>} */
      const map={};
      /** @type {Record<string,number>} */
      const timing={};
      x?.labClock?.forEach((/** @type {number} */ word,/** @type {number} */ i)=>{
        const k='wave'+(i+1)+'.';
        timing[k+'clock']=word&7; timing[k+'turns']=(word>>6)&15; timing[k+'beats']=(word>>10)&15;
      });
      /** @type {Parameter[]} */
      const params=[];
      if(!x && original && instruments) {
        const pad=original.mode===3;
        const patch=pad?original.kit?.[0]:original.patch;
        // Prerequisites are commands for the app. Sending them on the
        // first automation event would switch voices or reset sustain.
        const bands=['low','mid','mid2','high'];
        if(patch) for(const {binding:b,graphKey,reason} of instruments.instrumentPanel(pad?{kit:[patch]}:patch)) {
          if(graphKey||reason) continue;
          const key='main.'+b.role;
          if(instruments.controlEdits(patch,b,b.def).length>1) {
            const band=bands.shift();
            if(!band) {
              map[key]=[{path:['tracks',0,'pan'],t:[-100,100],or:0,label:'Pan'}];
              continue;
            }
            const eq={...Reflect.get(track,'eq')};
            eq[band]??=64;
            Reflect.set(track,'eq',eq);
            map[key]=[{path:['tracks',0,'eq',band],t:[0,127],
              label:band==='low'?'Warmth':band==='mid'?'Midrange':band==='mid2'?'Presence':'Treble'}];
            continue;
          }
          const n=b.unit==='ms'?b.max-b.min:1;
          const {path,value}=instruments.controlEdit(b,b.def);
          const t=Array.from({length:n+1},(_,i)=>instruments.controlEdit(b,b.min+i*(b.max-b.min)/n).value);
          const bipolar=['tuningCents','fine','singFine','vowel'].includes(String(path.at(-1)));
          map[key]=[{path:['tracks',0,...(pad?['kit',0]:['patch']),...path],t,or:bipolar?0:value}];
        }
      }
      for (const [key,id,k,defaultTable,scale] of part[3]) {
        let table=defaultTable;
        if(key.startsWith('main.')) {
          const move=map[key]?.[0];
          if(!move) continue;
          const sourceValue=single;
          const value=move.path.reduce((/** @type {unknown} */ obj,step)=>
            obj && typeof obj==='object'?Reflect.get(obj,step):undefined,sourceValue)??move.or;
          if(Number.isFinite(value)) {
            const a=Number(move.t[0]), z=Number(move.t.at(-1)), v=Number(value);
            if(v<Math.min(a,z) || v>Math.max(a,z)) {
              if(move.path.at(-1)==='fine') move.t=[v-50,v+50];
              else if(v>z) move.t.push(v);
              else move.t.unshift(v);
            }
            params.push({key,id:address(id),value:position(move.t,v),scale,table:move.t,points:[]});
          }
          continue;
        }
        let value;
        if (key.startsWith('model:')) {
          const control=key.slice(6), inst=track.patch?.instrument;
          const spec=model.INSTRUMENTS?.[inst?.id], range=spec?.limits[control];
          if (!range) continue;
          map[key]=[{path:['tracks',0,'patch','instrument','controls',control],t:range}];
          const binding=spec.bindings[control];
          if (binding) {
            const [scope,field]=binding.split('.');
            const dest=scope==='patch'?[field]:scope==='rack'?['rack',Number(field)]:['ops',scope==='second'?1:0,field??scope];
            if (dest.every(v=>v!=null)) map[key].push({path:['tracks',0,'patch',...dest.filter(v=>v!=null)],
              t:scope==='fine'?range.map(x=>x+(track.patch.tuningCents || 0)):range});
          }
          value=(inst.controls[control]-Number(range[0]))/(Number(range[1])-Number(range[0]));
        } else if (x) {
          const cell=strip.inserts?.[Number(key.match(/^(\d+)\./)?.[1]||0)];
          if(!cell) continue;
          if(k>=0 && cell.type==='LOOPLAB') {
            const deck=parts.LOOPLAB?.[3].find(q=>q[2]===k);
            if(!deck) continue;
            table=deck[3];
          } else if(k>=6 && k!==8 && !(cell.type==='FUZZLAB'&&k===157) && !(cell.type==='DELAYLAB'&&k>=213&&k<229)) continue;
          value=Number(k>=0 ? cell.p?.[k]??(cell.type==='LOOPLAB' && k>=48?0:undefined):cell[key.replace(/^\d+\./,'')]);
        }
        else value=Number(key==='decay'?track.decay:track.patch?.[key==='cutoff'?'cut':key==='env'?'fenv':key]);
        if (!Number.isFinite(value)) continue;
        if (!key.startsWith('model:')) value=position(table,value);
        params.push({key,id:address(id),value,scale,table,points:[]});
      }
      // Keep the editable operators alongside the playable state. The document
      // travels with the component even if the project source is removed.
      let doc='';
      if (!x && original?.inserts?.some(q=>q.rack===1) && original.patch?.ops) {
        const rackOps=original.patch.ops.map((/** @type {Operator} */ op, /** @type {number} */ i) =>
          op?.type==='TABLE' && track.patch.ops?.[i]?.type==='NET' ? op : null);
        if (rackOps.some(Boolean)) doc=JSON.stringify({rackOps});
      }
      const bytes=enc.encode(JSON.stringify({version:1,id:d.id,program:0,doc,map:JSON.stringify(map),
        hold:0,bypass:0,width:0,song:JSON.stringify({...single,timing})}));
      if (bytes.length>limit) return false;
      const device={...d,slot,params,state:new Uint8Array(),preset:new Uint8Array()};
      pending.push({device,bytes});
      devices.push(device);
      return true;
    }
    let bounce=mode==='audio' && tr?.mode!==4 ? 'Audio selected' : '';
    if (tr && mode==='plugins' && original?.freeze?.media) bounce='frozen recording';
    if (tr && mode==='plugins') {
      const main=active.filter(l=>(l.target.pad??-1)<0);
      if (impulse(tr,main,tr) || impulse(original,main,original)) bounce='custom impulse response';
    }
    if (tr && !bounce && tr.mode!==4 && mode==='plugins') {
      const outputs=original?.host && model.hosts?.printOutputs(source,index);
      if (outputs?.bus!=null || (outputs?.parts?.length || 0)>1 || Object.keys(original?.units || {}).length)
        bounce='the rack plays several engine tracks';
      else if (external(tr,played,active) || original && external(original,source,active)) bounce='external sound file or recording';
      else {
        const part=parts[family(original || tr)];
        if (!part) bounce='unavailable instrument';
        else if (!device(part,-1)) bounce='state exceeds 16 MiB';
      }
    }
    const first=strip.inserts?.find(x=>x && x.type!=='OFF');
    if (!bounce && mode==='plugins' && first) {
      if(!parts.GRID || !device(parts.GRID,0,first)) {
        if(tr) bounce='Grid state exceeds 16 MiB';
        else left.push(name+': Grid state exceeds 16 MiB');
      }
    }
    if (tr && original && (tr.mode===4 || bounce)) {
      if (bounce) devices.length=0;
      if (!audio.some(a=>a.track===index)) {
        const render=opts.render;
        if (render) renders.push(async ()=>{rendered(await render(index,!bounce && mode==='plugins'));});
        else if (bounce) throw Error(name+': '+bounce+'. An audio render is required.');
        else left.push(name+': no recording supplied');
      }
      tracks[index]=Object.assign({...original},{mode:4,patterns:[],free:[],freeClips:[]});
      if (bounce) left.push(name+' bounced to audio ('+bounce+').');
    }
    /** @type {Lane[]} */
    const automation=[];
    if (tr && !bounce) {
      const step=([2,1,.5,4/3,2/3][tr.div ?? 1] || 1)/16;
      let bar=0;
      /** @type {Map<string,NonNullable<Lane['points']>>} */
      const moves=new Map();
      for (const sec of source.sections || []) {
        const start=bar;
        bar+=(sec.bars||4)*(sec.repeat||1);
        if (bar<=from || start>=to) continue;
        const k=source.scenes?.find(x=>x.id===sec.scene)?.pats?.[index];
        if (k==null || k<0) continue;
        for (const lane of tr.patterns?.[k]?.lanes || []) {
          if (lane.on===0 || !lane.vals?.length) continue;
          const key=lane.dst.toLowerCase().replace(/^send ([a-p])$/,(_,letter)=>'send'+letter.toUpperCase());
          const list=moves.get(key) || [];
          const a=Math.max(start,from), first=Math.round((tr.clock==='FREE'?a:a-start)/step);
          for (let j=0;a+j*step<Math.min(to,bar);j++) {
            const value=lane.vals[(first+j)%lane.vals.length];
            if (value!=null && value>=0) list.push({bar:a+j*step,val:Math.min(1,value/127),mode:'HOLD'});
          }
          moves.set(key,list);
        }
      }
      for (const [param,points] of moves) automation.push({target:{track:index,param},points});
    }
    automation.push(...active);
    for (const lane of automation) {
      const g=lane.target;
      if (!lane.points?.length || g.param==='bpm') continue;
      const slot=g.slot ?? (g.module==='insert'?g.k:-1);
      const raw=g.param.replace(/^bus_/,'').replace(/^control\./,'');
      const type=strip.inserts?.[Number(slot)]?.type;
      const key=type ? bank.macros[type]?.[raw] || raw : raw.replace(/^cut$/,'cutoff');
      const target=devices.find(d=>d.slot===(Number(slot)>=0?0:-1));
      const addressKey=Number(slot)>0?slot+'.'+key:key;
      const p=target?.params.find(q=>q.key===addressKey || q.key==='control.'+addressKey || q.key==='model:'+key);
      const mix=!(Number(g.pad)>=0) && /^(level|pan|send[A-P])$/.test(key);
      const base=key==='level'?(strip.level??80)/100:key==='pan'?((strip.pan||0)+100)/200:
        key.startsWith('send')?(strip.sends?.[key.charCodeAt(4)-65] || 0)/100:p?.value??.5;
      const points=curve(lane.points,from,to,lane.mode==='offset'?base-.5:0);
      if (!points.length) continue;
      if (mix) lanes.set(key,points);
      else {
        if (p && !(Number(g.pad)>=0)) {
          const {lo,hi}=g;
          p.points=p.table.length>2 && lo!=null && hi!=null
            ? points.map(q=>({...q,value:position(p.table,lo+q.value*(hi-lo))})) : points;
        }
        else left.push(name+': no exposed parameter for '+key);
      }
    }
  }
  for (const [i,tr] of source.tracks.entries()) channel(tr,i,false);
  const buses=(source.buses || []).slice();
  // A Lab cannot load an impulse file. Print the processed return as a
  // separate audio track and disconnect its inputs to avoid doubling it.
  /** @type {Set<number>} */
  const printed=new Set();
  if (mode==='plugins') for (const [i,b] of buses.entries()) if (impulse(b,channelLanes(source,i,true))) {
    const index=tracks.length, name=b.name || 'Bus '+(i+1);
    const render=opts.render;
    if (!audio.some(a=>a.track===index)) {
      if (!render) throw Error(name+': a custom impulse response requires a bus render.');
      renders.push(async()=>{rendered(await render(index,false,i));});
    }
    tracks.push({name,mode:4,patterns:[],level:100,pan:0,out:b.out || 0,sends:b.sends || []});
    channels.push({devices:[],lanes:new Map()});
    buses[i]={name,mute:1};
    printed.add(i);
    left.push(name+' bounced to audio (custom impulse response).');
  }
  for (const [i,b] of buses.entries()) channel(b,i,true);
  if (printed.size) {
    /** @template {Bus} T @param {T} strip @param {number} index */
    function disconnect(strip,index) {
      const ch=channels[index];
      if (printed.has(index-tracks.length)) ch?.lanes.clear();
      for (const bus of printed) ch?.lanes.delete('send'+String.fromCharCode(65+bus));
      return {...strip,sends:(strip.sends || []).map((v,k)=>printed.has(k)?0:v),
        ...(printed.has(strip.out-1)?{mute:1,out:0}:{})};
    }
    tracks.forEach((tr,i)=>{tracks[i]=disconnect(tr,i);});
    buses.forEach((bus,i)=>{buses[i]=disconnect(bus,tracks.length+i);});
  }
  return {result:{channels,tracks,buses,audio,left,mode,tempo},pending,renders};
}
/** @param {Device} d @param {number} size @param {Uint8Array} zipped */
function finish(d,size,zipped) {
  const state=new Uint8Array(zipped.length+8);
  state.set([83,56,56,1]); new DataView(state.buffer).setUint32(4,size,true); state.set(zipped,8);
  d.state=state; d.preset=wrap(d,state);
}
/** @param {Song} source @param {Options} opts */
async function prepare(source,opts) {
  const {result,pending,renders}=plan(source,opts);
  for (const render of renders) await render();
  for (const {device,bytes} of pending) {
    const data=await new Response(new Blob([bytes.slice()]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer();
    finish(device,bytes.length,new Uint8Array(data));
  }
  return result;
}
/** Synchronous archives use stored blocks for both ZIP and the component's zlib stream.
 * @param {Song} source @param {Options} opts */
function prepareSync(source,opts) {
  const {result,pending,renders}=plan(source,opts);
  if (renders.length) throw Error('Synchronous export needs pre-rendered audio');
  for (const {device,bytes} of pending) {
    const data=new Uint8Array(bytes.length+6+5*Math.ceil(bytes.length/65535));
    data.set([120,1]);
    let at=2,a=1,b=0;
    for (let start=0;start<bytes.length;start+=65535) {
      const block=bytes.subarray(start,start+65535), n=block.length;
      data.set([+(start+n===bytes.length),n,n>>8,~n,~n>>8],at);
      data.set(block,at+5); at+=5+n;
      for (const v of block) {a=(a+v)%65521; b=(b+a)%65521;}
    }
    new DataView(data.buffer).setUint32(at,(b<<16)|a);
    finish(device,bytes.length,data);
  }
  return result;
}
/** @param {Channel} channel @param {string} track @param {string} xml
 * @param {string[]} busIds @param {string[]} lanes @param {{name:string,data:Uint8Array}[]} entries */
function project(channel,track,xml,lanes,entries,busIds) {
  let n=0, curves='';
  /** @param {Point[]} points */
  function target(points,unit='normalized') {
    const id=track+'_p'+(++n);
    if (points.length) curves+='<Points unit="'+unit+'"><Target parameter="'+id+'"/>'+
      points.map(p=>`<RealPoint time="${p.time}" value="${p.value}" interpolation="${p.hold?'hold':'linear'}"/>`).join('')+'</Points>';
    return id;
  }
  // Consume each Send with its nested volume so the channel controls
  // can never capture a send, regardless of tag or attribute order.
  xml=xml.replace(/<Send [^>]*destination="([^"]+)"[^>]*>\s*<Volume |<(Volume|Pan) /g,
    (tag,destination,control)=>{
      const key=control==='Volume'?'level':control==='Pan'?'pan':'send'+String.fromCharCode(65+busIds.indexOf(destination));
      const points=channel.lanes.get(key);
      return points ? tag+'id="'+target(points,key==='pan'?'normalized':'linear')+'" ' : tag;
    });
  if (channel.devices.length) {
    const devices=channel.devices.map((d,i)=>{
      const tag=d.format==='clap'?'ClapPlugin':d.format==='au'?'AuPlugin':'Vst3Plugin';
      const id=track+'_d'+i, path='plugins/'+id+'.'+d.ext;
      entries.push({name:path,data:d.preset});
      const params=d.params.filter(p=>p.points.length).map(p=>
        `<RealParameter id="${target(p.points)}" parameterID="${p.id}" name="${p.key}" unit="normalized" min="0" max="1" value="${p.value}"/>`).join('');
      return `<${tag} id="${id}" deviceID="${d.deviceID}" deviceName="${d.name}" name="${d.name}" pluginVersion="1.0.0" deviceVendor="Stellate" deviceRole="${d.fx?'audioFX':'instrument'}" loaded="true"><Parameters>${params}</Parameters><Enabled value="true"/><State path="${path}" external="false"/></${tag}>`;
    });
    xml=xml.replace('<Mute ', '<Devices>'+devices.join('')+'</Devices><Mute ');
  }
  if (curves) lanes.push('<Lanes track="'+track+'">'+curves+'</Lanes>');
  return xml;
}
/** @typedef {{tag:string,attrs:Record<string,string>,children:Branch[]}} Branch */
/** @param {Branch} tree @param {{tracks:Partial<{patterns:object[],name:string,level:number,pan:number,sends:number[],sendPre:number[],out:number,mute:number,solo:number,color:string|undefined,inserts:Insert[]}>[],buses:Bus[]}} song @param {(name:string,limit:number)=>Promise<Uint8Array|undefined>} get */
async function restore(tree,song,get) {
  const structure=tree.children.find(x=>x.tag==='Structure');
  /** @type {Lane[]} */
  const lanes=[];
  const busIds=(structure?.children || []).flatMap(x=>x.children.filter(c=>c.tag==='Channel' && ['effect','submix'].includes(c.attrs.role||'')).map(c=>c.attrs.id));
  /** @type {Map<string,Target>} */
  const targets=new Map();
  let bus=0,t=0;
  for (const row of structure?.children || []) {
    const ch=row.children.find(x=>x.tag==='Channel');
    if (!ch || ch.attrs.role==='master') continue;
    const group=['effect','submix'].includes(ch.attrs.role || '');
    const strip=group?song.buses[bus++]:song.tracks[t++];
    if (!strip) continue;
    const home=group?{module:'bus',k:bus-1}:{track:t-1};
    for (const el of ch.children) {
      if (el.attrs.id && (el.tag==='Volume' || el.tag==='Pan'))
        targets.set(el.attrs.id,{...home,param:(group?'bus_':'')+(el.tag==='Volume'?'level':'pan')});
      if (el.tag==='Sends') for (const send of el.children) {
        const id=send.children.find(x=>x.tag==='Volume')?.attrs.id, k=busIds.indexOf(send.attrs.destination);
        if (id && k>=0) targets.set(id,{...home,param:(group?'bus_':'')+'send'+String.fromCharCode(65+k)});
      }
    }
    const inserts=[];
    for (const child of ch.children.find(x=>x.tag==='Devices')?.children || []) {
      const id=child.attrs.deviceID, path=child.children.find(x=>x.tag==='State')?.attrs.path;
      if (!id || !path || !/^(Vst3|Au|Clap)Plugin$/.test(child.tag)) continue;
      const bytes=await get(path,24<<20);
      if (!bytes) continue;
      const d=await decode(bytes,id);
      if (!d) continue;
      const part=Object.values(parts).find(p=>p[0]===d.id);
      for (const param of child.children.find(x=>x.tag==='Parameters')?.children || []) {
        const key=part?.[3].find(p=>address(p[1])===Number(param.attrs.parameterID))?.[0];
        if (param.attrs.id && key) {
          const slot=Number(key.match(/^(\d+)\./)?.[1]||0);
          const field=key.replace(/^(control|\d+)\./,'');
          const type=d.track.inserts?.[slot]?.type;
          const name=type && Object.keys(bank.macros[type]||{}).find(k=>bank.macros[type]?.[k]===field);
          targets.set(param.attrs.id,{...home,...(d.fx?{module:group?'bus':'insert',slot}:{}),param:name || field});
        }
      }
      if (d.fx) {
        inserts.push(...(d.track.inserts||[]));
        if(d.track.joins) Object.assign(strip,{joins:d.track.joins});
      }
      else if (!group) {
        const {patterns,name,level,pan,sends,sendPre,out,mute,solo,color}=strip;
        Object.assign(strip,d.track,{patterns,name,level,pan,sends,sendPre,out,mute,solo,color});
        for (const k of [...shared,'seed','key','scale'])
          if (k in d.song) Reflect.set(song,k,Reflect.get(d.song,k));
      }
    }
    if (inserts.length) strip.inserts=inserts;
  }
  /** @param {Branch} node */
  function walk(node) {
    if (node.tag==='Points') {
      const target=targets.get(node.children.find(x=>x.tag==='Target')?.attrs.parameter || '');
      if (!target) return;
      const points=node.children.filter(x=>x.tag==='RealPoint').map(x=>({bar:Number(x.attrs.time)/4,
        val:Number(x.attrs.value),curve:x.attrs.interpolation==='hold'?'step':'linear'}));
      if (points.length) lanes.push({id:'a'+(lanes.length+1),target,points,on:1,mode:'override'});
    } else for (const el of node.children) walk(el);
  }
  walk(tree);
  if (lanes.length) Reflect.set(song,'automation',lanes);
}
/** @typedef {{params:number,envelopes:number,devices:number}} Counts */
/** @param {Device} d @param {number} i @param {()=>number} next
 * @param {(target:number,points:Point[])=>void} automate @param {Counts} counts */
function pluginXml(d,i,next,automate,counts) {
  const au=d.format==='au', tag=au?'AuPluginDevice':'PluginDevice';
  const uid='<Uid>'+d.deviceID.match(/.{8}/g)?.map((word,k)=>`<Fields.${k} Value="${parseInt(word,16)|0}" />`).join('')+'</Uid>';
  const ident=au?`<ComponentType Value="${four(d.fx?'aufx':'aumu')}" /><ComponentSubType Value="${four(d.code)}" /><ComponentManufacturer Value="${four('Stlt')}" /><ComponentFlags Value="0" /><Manufacturer Value="Stellate" />`:
    uid+`<DeviceType Value="${d.fx?2:1}" />`;
  const data=hex(au?d.preset:d.state).match(/.{1,80}/g)?.join('\n');
  const params=d.params.map((p,k)=>{
    const id=next();
    const max=au?p.scale:1;
    const plain=(/** @type {number} */ v)=>max>1?Math.round(v*max):v;
    automate(id,p.points.map(q=>({...q,value:plain(q.value)})));
    counts.params++;
    return `<PluginFloatParameter Id="${k}"><ParameterName Value="${p.key}" /><ParameterId Value="${p.id}" /><VisualIndex Value="${k}" /><ParameterValue><Manual Value="${plain(p.value)}" /><MidiControllerRange><Min Value="0" /><Max Value="${max}" /></MidiControllerRange><AutomationTarget Id="${id}"><LockEnvelope Value="0" /></AutomationTarget><ModulationTarget Id="${next()}" /></ParameterValue></PluginFloatParameter>`;
  }).join('');
  counts.devices++;
  const kind=au?'Au':'Vst3', name=`<Name Value="${d.name}" />`;
  return `<${tag} Id="${i}"><IsExpanded Value="true" /><On><Manual Value="true" /><AutomationTarget Id="${next()}" /></On><Pointee Id="${next()}" /><UserName Value="${d.name}" />
<PluginDesc><${kind}PluginInfo><WinPosX Value="-1" /><WinPosY Value="-1" /><NumAudioInputs Value="${d.fx?2:0}" /><NumAudioOutputs Value="2" /><IsPlaceholderDevice Value="false" />
<Preset><${kind}Preset><OverwriteProtectionNumber Value="1" /><MpeEnabled Value="false" /><ParameterSettings /><IsOn Value="true" /><StoredAllParameters Value="false" />${ident}
${au?'<Buffer>'+data+'</Buffer>':'<ProcessorState>'+data+'</ProcessorState><ControllerState />'}${name}<PluginVersion Value="1.0.0" /></${kind}Preset></Preset>
${name}${ident}<Version Value="1.0.0" /></${kind}PluginInfo></PluginDesc><ParameterList>${params}</ParameterList></${tag}>`;
}
/** @param {string} s */
const escaped=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;');
/** @param {string} xml @param {string} tag @param {string} value */
function field(xml,tag,value) {
  return xml.replace(new RegExp('<'+tag+' Value="[^"]*"'),()=>'<'+tag+' Value="'+escaped(value)+'"');
}
/** @param {string} template @param {Take|undefined} take @param {number} beats @param {number} id */
function audioTrack(template,take,beats,id) {
  const clip=template.match(/<AudioClip [\s\S]*?<\/AudioClip>/)?.[0];
  if (!clip) throw Error('Missing audio template');
  const empty=template.replace(clip,'');
  if (!take) return empty;
  const seconds=take.frames/take.rate;
  let audio=clip.replace('<AudioClip Id="0"', '<AudioClip Id="'+id+'"');
  for (const [k,v] of Object.entries({Name:take.name,RelativePath:'audio/'+take.name,Path:'',OriginalFileSize:take.bytes.length,OriginalCrc:0,IsWarped:false,
    DefaultDuration:take.frames,DefaultSampleRate:take.rate,LoopOn:false,CurrentEnd:beats,LoopEnd:beats,OutMarker:beats,HiddenLoopEnd:beats}))
    audio=field(audio,k,String(v));
  audio=audio.replace(/<WarpMarkers>[\s\S]*?<\/WarpMarkers>/,`<WarpMarkers><WarpMarker Id="0" SecTime="0" BeatTime="0" /><WarpMarker Id="1" SecTime="${seconds}" BeatTime="${beats}" /></WarpMarkers>`);
  return empty.replace(/<ArrangerAutomation>\s*<Events \/>/,()=>'<ArrangerAutomation><Events>'+audio+'</Events>');
}
/** @param {string} xml @param {Channel} channel @param {Track|Bus} strip @param {Bus[]} buses
 * @param {()=>number} next @param {Counts} counts
 * @param {{elementAfter:(s:string,k:string)=>{text:string},renumber:(s:string,n:()=>number)=>string,
 * setStrip:(s:string,o:{pan:number},v:number)=>string,automationEnvelope:(id:number,t:number,p:Point[])=>string,
 * putEnvelopes:(s:string,l:string[])=>string}} host */
function decorate(xml,channel,strip,buses,next,counts,host) {
  /** @type {string[]} */
  const envs=[];
  /** @param {number} target @param {Point[]} points */
  function automate(target,points) {
    if (!points.length) return;
    const steps=points.flatMap((p,i)=>{
      const b=points[i+1];
      return p.hold && b ? [p,{...p,time:b.time-1e-6}]:[p];
    });
    envs.push(host.automationEnvelope(envs.length,target,steps)); counts.envelopes++;
  }
  xml=field(field(xml,'EffectiveName',strip.name||''),'UserName',strip.name||'');
  const old=host.elementAfter(xml,'Devices').text;
  xml=xml.replace(old,()=>'<Devices>'+channel.devices.map((d,i)=>pluginXml(d,i,next,automate,counts)).join('')+'</Devices>');
  xml=host.setStrip(xml,{pan:(strip.pan||0)/100},(strip.level??('patterns' in strip?80:100))/100);
  const mix=host.elementAfter(xml,'Mixer').text, sends=host.elementAfter(mix,'Sends').text;
  const one=host.elementAfter(sends,'TrackSendHolder')?.text;
  const list=buses.map((_,k)=>{
    if (!one) throw Error('Missing send template');
    const send=host.renumber(one.replace(/Holder Id="\d+"/,'Holder Id="'+k+'"'),next);
    const key='send'+String.fromCharCode(65+k);
    automate(Number(/<AutomationTarget Id="(\d+)"/.exec(send)?.[1]),channel.lanes.get(key)||[]);
    return field(send,'Manual',String(Math.max(.0003162277571,(strip.sends?.[k]||0)/100)));
  });
  for (const [key,tag] of [['level','Volume'],['pan','Pan']]) {
    if (!tag || !key) continue;
    const target=host.elementAfter(mix,tag).text;
    automate(Number(/<AutomationTarget Id="(\d+)"/.exec(target)?.[1]),(channel.lanes.get(key)||[]).map(p=>key==='pan'?{...p,value:p.value*2-1}:p));
  }
  let mixer=mix.replace(sends,'<Sends>'+list.join('')+'</Sends>');
  if (strip.mute) {
    const speaker=host.elementAfter(mix,'Speaker').text;
    mixer=mixer.replace(speaker,field(speaker,'Manual','false'));
  }
  xml=xml.replace(mix,mixer);
  return host.putEnvelopes(xml,envs);
}
// A portable grid can outlive its rack. Keep ownership only with the
// corresponding voice design, including in a source-only reimport.
/** @param {Song} song */
function restoreOwnership(song) {
  for (const tr of song.tracks) {
    if (!tr.inserts?.some(x=>x.rack===1)) continue;
    const attached=tr.patch?.ops?.some((/** @type {{type:string,table?:string}} */ op)=>{
      if (op.type!=='TABLE') return false;
      const design=song.tables?.find(t=>t.name===op.table)?.design;
      const voice=design==null ? undefined : song.micro?.[design];
      return voice?.tool==='VOICE' && voice.graph?.nodes.some(node=>node.mod);
    });
    if (!attached) for (const x of tr.inserts) delete x.rack;
  }
  return song;
}
const api={restoreOwnership,prepare,prepareSync,decode,hex,four,project,restore,decorate,audioTrack};
root.S88SetPlugins=api;
if (typeof module!=='undefined') module.exports=api;
})(globalThis);
