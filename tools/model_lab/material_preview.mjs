// Build a self-contained instrument for local listening. No recordings or server.
import {readFileSync,writeFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=f=>readFileSync(new URL('../../ui/'+f,import.meta.url));
const source=f=>read(f).toString();
const window={};
const fetch=async f=>({ok:true,text:async()=>source(f)});
for(const f of ['os/core/spl.js','studio/lib/spl-bridge.js','model.js','studio/lib/model-tuning.js','studio/lib/model-kit.js'])
  runInNewContext(source(f),{window,fetch,performance,structuredClone,TextEncoder,TextDecoder,console});
const spl=window.S88SplBridge;
await spl.ensureReady();
const kit=window.S88ModelKit.build(spl.meta,spl.neural9Instrument);
const strings=process.argv.includes('--strings');
const {patch}=await kit.preset(strings?'stringMaterial':'material');
const slider=await spl.call('ui_infoslider','',0,127,1,0,'',null,{col:'var(--ink)'});
const models=[];
for(const m of kit.models)models.push({name:m.name,family:window.S88ModelKit.families[m.family][0],op:window.S88.op(await m.create())});
const simple=source('studio/css/simple.css');
const data={strings,patch,models,slider,worklet:source('s88engine.js')+'\n'+source('worklet.js'),wasm:read('s88engine.wasm').toString('base64')};
const scripts=['s88engine.js','studio/lib/n9-pack.js','studio/lib/studio-components.js','studio/lib/infoslider.js','studio/lib/wavecube.js','studio/lib/model-kit.js','studio/lib/material.js','studio/lib/material-fit.js'].map(source);
const html=`<!doctype html>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Material · Neural9</title>
<style>
${simple.slice(simple.indexOf('\n.isl {'),simple.indexOf('\n.isl.row-lvl-isl {'))}
${source('studio/css/studio-ds.css')}
${source('studio/css/neural9-editor.css')}
${source('studio/css/studio-day.css')}
* {box-sizing:border-box}
body.studio {background:var(--ds-canvas);margin:0}
main.n9-editor {max-width:960px;margin:auto;padding:clamp(12px,3vw,32px)}
#map,#controls {display:flex;flex-direction:column;padding:16px;background:var(--ds-surface);border:1px solid var(--ds-edge);border-radius:12px;gap:14px;margin:12px 0}
#map .ds-wavecube {min-height:clamp(230px,36vh,390px)}
#map .isl {height:28px}
#map header {display:grid;grid-template-columns:1fr 1fr 1fr 1fr}
#map header select {width:100%;color:var(--ds-ink);border-bottom:3px solid var(--ink)}
#controls select {flex:1}
#keys button {flex:1;height:48px;touch-action:none}
#keys button:active {background:var(--ds-action);color:var(--well)}
h1 {margin:0 auto 0 0;letter-spacing:-1px;font:650 26px system-ui}
small {color:var(--ds-secondary)}
#status {color:var(--ds-action)}
@media(max-height:850px) and (min-width:621px){
  main.n9-editor {padding-block:12px}
  #map,#controls {margin:8px 0;padding:10px;gap:8px}
  #map .ds-wavecube {min-height:clamp(175px,30vh,255px)}
  #keys button {height:36px}
  #status {margin:8px 0}
}
@media(max-width:620px){#map header {grid-template-columns:1fr 1fr} #map,#controls{padding:9px} #keys button{padding:0} #keys{gap:3px} #controls>header{flex-wrap:wrap} #controls>header select{flex:1 1 110px}}
</style>
<body class="studio">
<main class="n9-editor">
<header><h1>Material</h1><small>NEURAL9</small><button id="reset">Reset</button></header>
<p id="status">Drag to play. Choose how the other corners influence A.</p>
<section id="map"></section>
<header id="keys"></header>
<section id="controls"></section>
<header><button id="save">Save preset</button><button id="open">Open preset</button></header>
<p><small>Mix plays the sources together. Morph keeps A playing. Fuse builds one new body. Fit notes compares isolated recordings locally. Filenames like C4_v90.wav set pitch and velocity. Apply fit replaces all four corners.</small></p>
<small>Hold a key to play at a different pitch. Drag any slider to adjust it. Double-click to reset.</small>
</main>
<script>
${scripts.join('\n')}
(${preview.toString()})(${JSON.stringify(data).replaceAll('<','\\u003c')});
</script>`;
writeFileSync(process.argv[2]||'Material.html',html);

function preview({strings,patch,models,slider,worklet,wasm}){
  const DS=window.S88Studio;
  const init=structuredClone(patch);
  const map=document.querySelector('#map'),controls=document.querySelector('#controls');
  const info=document.querySelector('#status');
  const colors=['#6cdac1','#ffba75','#b6a3ff','#7fc5ff'];
  const labels=strings?['Grand piano','Nylon guitar','Cello · Arco','Electric guitar']:['Grand piano','Church bell','Cello · Arco','Alto voice'];
  if(strings)info.textContent='Play a key or drag the cube. Blend hammer, pluck and bow on one string.';
  let names=[...labels],audio,node,ready,note=null,auto=false,analyser,samples;
  function scope(){
    if(!analyser)return null;
    analyser.getFloatTimeDomainData(samples);
    return samples;
  }
  const call=(cmd,...args)=>node.port.postMessage({type:'call',cmd,args,id:0});
  function load(){
    if(!node)return;
    call('allOff');
    call('setSong',JSON.stringify({v:4,tracks:[{mode:0,patch}],machine:{dac:'CLEAN'}}));
  }
  async function start(){
    const url='data:text/javascript;charset=utf-8,'+encodeURIComponent(worklet);
    await audio.audioWorklet.addModule(url);
    const bytes=Uint8Array.from(atob(wasm),c=>c.charCodeAt(0));
    node=new AudioWorkletNode(audio,'s88',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{wasm:bytes.buffer}});
    node.onprocessorerror=()=>info.textContent='Audio stopped. Reload to restart.';
    analyser=audio.createAnalyser();analyser.fftSize=1024;
    samples=new Float32Array(analyser.fftSize);
    node.connect(analyser);node.connect(audio.destination);
    load();
    if(note!==null)call('noteOn',0,note,100);
    info.textContent='Audio on · Drag between corners or hold a key while you shape the sound.';
  }
  let released,started;
  function release(){
    const id=started;
    ready?.then(()=>{
      if(started===id&&note!==null)
        released=setTimeout(stop,Math.max(0,220-(performance.now()-started)));
    });
  }
  function stop(){
    clearTimeout(released);
    if(node&&note!==null)call('noteOff',0,note);
    note=null;auto=false;
  }
  function play(pitch){
    stop();started=performance.now();note=pitch;
    if(node)call('noteOn',0,pitch,100);
    audio ||= new AudioContext();
    audio.resume();
    ready ||= start().catch(err=>{info.textContent='Audio unavailable. '+err.message;});
  }
  window.addEventListener('blur',stop);
  function el(parent,tag,cls='',txt=''){
    const e=document.createElement(tag);
    e.className=cls;e.textContent=txt;
    parent?.append(e);return e;
  }
  function mount(tree){
    const n=el(null,tree.t,tree.c,tree.txt);
    Object.assign(n.style,tree.s);
    for(const [k,v] of Object.entries(tree.a||{}))n.setAttribute(k,v);
    for(const child of tree.ch||[])n.append(mount(child));
    if(tree.drag)DS.attachInfoSlider(n,tree.drag);
    return n;
  }
  DS.infoSlider=DS.infoSliderFactory(slider,mount);
  function menu(parent,label,rows,value,change){
    const s=el(parent,'select');s.setAttribute('aria-label',label);
    const groups=new Map();
    for(const [id,name,group] of rows){
      if(group&&!groups.has(group)){const g=el(s,'optgroup');g.label=group;groups.set(group,g);}
      (groups.get(group)||s).append(new Option(name,id));
    }
    s.value=value;s.onchange=()=>change(s.value);return s;
  }
  function render(){
    map.replaceChildren();controls.replaceChildren();
    const bar=el(map,'header');
    names.forEach((name,k)=>{
      const letter='ABCD'[k];
      const rows=[['',letter+' · '+name],...models.map((m,i)=>[i,m.name,m.family])];
      menu(bar,'Corner '+letter,rows,'',id=>{
        if(!id)return;
        stop();names[k]=models[id].name;
        const op=structuredClone(models[id].op);
        op.level=window.S88ModelKit.cornerLevel(op);
        Object.assign(patch,window.S88ModelKit.replaceCorner(patch,k,op));
        patch.ops[k]=op;load();render();
      }).style.setProperty('--ink',colors[k]);
    });
    DS.material(map,controls,{scope,operation:patch.materialMode??0,
      mode(next){stop();Object.assign(patch,next);load();render();},
      values:patch.material,mix:patch.materialMix,ops:patch.ops,corners:patch.materialCorners,names,colors,el,menu,
      begin(){if(note===null){play(60);auto=true;}},
      end(){if(auto)release();},
      change(fields){
        for(const [[key,k],v] of fields){
          if(key==='materialCorners')patch.materialCorners=v;
          else patch[key][k]=v;
        }
        if(node)call('setValues',fields.filter(([path])=>path.length===2).map(([path,v])=>[['tracks',0,'patch',...path],v]));
      }
    });
  }
  async function offline(){
    const e=await window.S88Engine({wasmBinary:Uint8Array.from(atob(wasm),c=>c.charCodeAt(0))});
    e._s88_init(48000,128);
    function str(s){
      const bytes=new TextEncoder().encode(s+String.fromCharCode(0));
      const p=e._malloc(bytes.length);e.HEAPU8.set(bytes,p);return p;
    }
    return {
      call(cmd,...args){
        const a=str(cmd),b=str(JSON.stringify(args));
        try{return JSON.parse(e.UTF8ToString(e._s88_call(a,b)));}
        finally{e._free(a);e._free(b);}
      },
      process(n){e._s88_process(n);const l=e._s88_out_left()>>2;return [e.HEAPF32.subarray(l,l+n)];}
    };
  }
  function fitButton(){
    const bar=document.querySelector('main > header');
    DS.fitControl(bar,()=>models,offline,fit=>{
      stop();names=fit.names;patch.ops=fit.ops;Object.assign(patch,window.S88ModelKit.makeCube(fit.ops,fit.material));
      load();render();
      info.textContent='Fitted locally · '+fit.backend+' · '+names.join(' / ');
    },models.map(m=>m.family));
  }
  fitButton();
  for(const [name,n] of [['C3',48],['E3',52],['G3',55],['C4',60],['E4',64],['G4',67],['C5',72]]){
    const b=el(document.querySelector('#keys'),'button','',name);
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);play(n);};
    b.onlostpointercapture=()=>{if(note===n)release();};
    b.onkeydown=e=>{if(!e.repeat&&(e.key===' '||e.key==='Enter'))play(n);};
    b.onkeyup=b.onblur=()=>{if(note===n)release();};
  }
  document.querySelector('#save').onclick=()=>{
    const url=URL.createObjectURL(new Blob([window.S88N9Pack.encodePreset({patch})]));
    const link=document.createElement('a');link.download='Material.n9p';link.href=url;link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  document.querySelector('#open').onclick=()=>{
    const file=document.createElement('input');file.type='file';file.accept='.n9p';
    file.onchange=async()=>{
      if(!file.files[0])return;
      try{
        const decoded=window.S88N9Pack.decodePreset(new Uint8Array(await file.files[0].arrayBuffer()));
        const p=decoded?.patch;
        if(p?.material?.length!==init.material.length||!p.material.every(Number.isFinite)||p.ops?.length!==4)
          throw Error('Choose a Material preset.');
        const nextNames=p.ops.map(op=>models.find(m=>m.op.type===op.type&&m.op.wave===op.wave&&(op.type!=='TABLE'||m.op.pos===op.pos)&&
          m.op.voiceType===op.voiceType&&m.op.inst?.instrument===op.inst?.instrument)?.name||op.type);
        stop();patch=p;names=nextNames;load();render();info.textContent='Opened '+file.files[0].name;
      }catch{info.textContent='Could not read this Material preset.';}
    };
    file.click();
  };
  document.querySelector('#reset').onclick=()=>{stop();patch=structuredClone(init);names=[...labels];load();render();};
  render();
}
