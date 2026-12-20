// Local multi-note fitting. Compare references with isolated Neural9 renders.
// GPU predictions only shortlist positions. Every accepted edit is rerendered.
(() => {
'use strict';
const rate=48000, frames=24064;
function features(samples){
  let power=0,peak=0;
  for(const x of samples){power+=x*x;peak=Math.max(peak,Math.abs(x));}
  const rms=Math.sqrt(power/samples.length);
  if(!Number.isFinite(rms)||rms<1e-6)return null;
  let start=0;
  while(start<samples.length&&Math.abs(samples[start])<peak*.01)start++;
  const out=[];
  const at=i=>samples[start+i]||0;
  // Temporal energy and autocorrelation at several delays distinguish the
  // onset, noisy attacks, sustain and harmonic spacing. Gain is factored out.
  for(const [a,b] of [[0,1200],[1200,4800],[4800,12000],[12000,frames]]){
    const lags=[1,2,4,7,11,18,29,47,73,97,127,160,183,217,301,367];
    let energy=0;
    for(let j=a;j<b;j++)energy+=at(j)**2;
    for(const lag of lags){
      let dot=0;
      for(let j=a+lag;j<b;j++)dot+=at(j)*at(j-lag);
      out.push(dot/(energy+1e-12));
    }
  }
  for(let j=0;j<frames;j+=1504){
    let energy=0;
    for(let k=0;k<1504;k++)energy+=at(j+k)**2;
    out.push(Math.log1p(energy/(1504*rms*rms)));
  }
  return {out,rms};
}
function distance(a,b){
  if(!a)return Infinity;
  return a.out.reduce((sum,x,i)=>sum+(x-b.out[i])**2,0);
}
function predict(ref,corners){
  // Squared residual of a bilinear interpolation is a four-dimensional
  // quadratic form. Evaluate the grid in a single offscreen pass.
  const err=corners.map(c=>c.out.map((x,i)=>x-ref.out[i]));
  const gram=err.flatMap(a=>err.map(b=>a.reduce((s,x,i)=>s+x*b[i],0)));
  const size=128;
  let result=new Float32Array(size*size*4), gpu=false;
  const canvas=typeof document!=='undefined'&&document.createElement('canvas');if(canvas)canvas.width=canvas.height=size;
  const gl=canvas&&canvas.getContext('webgl2');
  if(gl&&gl.getExtension('EXT_color_buffer_float')){
    try{
      const program=gl.createProgram();
      function attach(type,src){
        const shader=gl.createShader(type);gl.shaderSource(shader,'#version 300 es\n'+src);gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program,shader);gl.deleteShader(shader);
      }
      attach(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}');
      attach(gl.FRAGMENT_SHADER,`precision highp float;
        uniform mat4 gram; out vec4 score;
        void main(){
          vec2 p=(gl_FragCoord.xy-.5)/127.;
          vec4 w=vec4(1.-p.x,p.x,1.-p.x,p.x)*vec4(1.-p.y,1.-p.y,p.y,p.y);
          score=vec4(dot(w,gram*w),0.,0.,1.);
        }`);
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);gl.uniformMatrix4fv(gl.getUniformLocation(program,'gram'),false,gram);
      const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,size,size);
      gl.bindFramebuffer(gl.FRAMEBUFFER,gl.createFramebuffer());
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.readPixels(0,0,size,size,gl.RGBA,gl.FLOAT,result);
      gpu=gl.getError()===gl.NO_ERROR&&!gl.isContextLost();
    }catch{gpu=false;}
    finally{gl.getExtension('WEBGL_lose_context')?.loseContext();}
  }
  let min=Infinity,point;
  for(let i=0;i<size*size;i++){
    const x=(i%size)/127,y=Math.floor(i/size)/127;
    let loss=result[i*4];
    if(!gpu){
      const w=[(1-x)*(1-y),x*(1-y),(1-x)*y,x*y];
      loss=0;
      for(let k=0;k<16;k++)loss+=w[k>>2]*w[k%4]*gram[k];
    }
    if(loss<min){min=loss;point=[Math.round(x*100),Math.round(y*100)];}
  }
  return {point,gpu};
}
const pitchNames=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const pitchName=n=>pitchNames[n%12]+(Math.floor(n/12)-1);
function settings(name){
  const pitch=name.match(/(?:^|[^a-z0-9])([a-g])([#b♯♭]?)(-?\d)(?=[^0-9]|$)/i);
  const midi=name.match(/(?:^|[^a-z0-9])(?:midi|note)[ _-]?(\d{1,3})/i);
  const vel=name.match(/(?:^|[^a-z0-9])v(?:elocity|el)?[ _-]?(\d{1,3})/i);
  let note=midi?Number(midi[1]):60;
  if(pitch)note=12*(Number(pitch[3])+1)+[0,2,4,5,7,9,11]['CDEFGAB'.indexOf(pitch[1].toUpperCase())]
    +({'#':1,'♯':1,b:-1,'♭':-1}[pitch[2]]||0);
  return {note:note>=0&&note<=127?note:60,velocity:vel&&+vel[1]<=127&&+vel[1]>0?+vel[1]:100};
}
async function decode(file){
  const ctx=new OfflineAudioContext(1,frames,rate);
  const audio=await ctx.decodeAudioData(await file.arrayBuffer());
  // Use the strongest channel so phase-inverted stereo doesn't cancel.
  let samples,peak=0;
  for(let i=0;i<audio.numberOfChannels;i++){
    const data=audio.getChannelData(i);
    for(const x of data)if(Math.abs(x)>peak){peak=Math.abs(x);samples=data;}
  }
  if(!samples)throw Error(file.name+' is silent.');
  let start=0;
  while(start<samples.length&&Math.abs(samples[start])<peak*.01)start++;
  const clip=new Float32Array(frames);
  clip.set(samples.subarray(start,start+frames));
  return clip;
}
const join=features=>({out:features.flatMap(f=>f.out)});
const mean=values=>values.reduce((sum,x)=>sum+x,0)/values.length;
async function fit(references,models,engine,report=()=>{},family=""){
  const train=references.filter(r=>!r.check),checks=references.filter(r=>r.check);
  if(!train.length)throw Error('Use at least one recording for fitting.');
  for(const r of references){
    if(!Number.isInteger(r.note)||r.note<0||r.note>127||!Number.isInteger(r.velocity)||r.velocity<1||r.velocity>127)
      throw Error('Check the note and velocity for each recording.');
    r.samples ||= await decode(r.file);
    r.target=features(r.samples);
    if(!r.target)throw Error('No audible note in '+(r.file?.name||pitchName(r.note)));
  }
  const defaults=window.S88ModelKit.material;
  const target=join(train.map(r=>r.target));
  function render(ops,material,rows,record=null){
    const song={v:4,tracks:[{mode:0,patch:{algo:11,filter:0,slop:0,ops,material}}],machine:{dac:'CLEAN'}};
    engine.call('allOff');
    if(!engine.call('setSong',JSON.stringify(song)))return null;
    const result=[];
    for(const row of rows){
      engine.call('allOff');
      for(let i=0;i<32;i++)engine.process(128);
      engine.call('noteOn',0,row.note,row.velocity);
      const buf=new Float32Array(frames);
      for(let i=0;i<frames;i+=128)buf.set(engine.process(128)[0],i);
      if(record)row[record]=buf;
      const f=features(buf);
      if(!f)return null;
      result.push(f);
    }
    return result;
  }
  let last=0;
  const pause=async(label,progress)=>{
    report(label,progress);
    if(performance.now()-last>30){
      await new Promise(resolve=>setTimeout(resolve,0));last=performance.now();
    }
  };
  try{
    const ranked=[];
    for(const [i,m] of models.entries()){
      await pause('Comparing '+m.name,i/models.length*.55);
      const f=render([m.op],[0,0,0,...defaults.slice(3)],train);
      if(f)ranked.push({m,f,loss:distance(join(f),target)});
    }
    ranked.sort((a,b)=>a.loss-b.loss);
    if(ranked.length<4)throw Error('Too few models speak across these pitches.');
    const preferred=family?ranked.filter(r=>r.m.family===family):[];
    if(family&&!preferred.length)throw Error('No model in that family covers these pitches.');
    const four=[...preferred,...ranked.filter(r=>!preferred.includes(r))].slice(0,4);
    const ops=four.map(({m,f})=>({...m.op,level:Math.max(1,Math.min(100,
      Math.round((m.op.level??100)*.04/mean(f.map(a=>a.rms)))))}));
    const {gpu,point}=predict(target,four.map(r=>join(r.f)));
    const backend=gpu?'WebGL':'CPU';
    let best,loss=Infinity,step=0;
    const baseline=[0,0,0,...defaults.slice(3)];
    async function test(values){
      await pause('Refining the shared body',.55+.41*(step++/32));
      const f=render(ops,values,train);
      if(!f)return;
      const err=distance(join(f),target);
      if(err<loss){loss=err;best=values;}
    }
    for(const [x,y] of [[0,0],[100,0],[0,100],[100,100],point,[50,50]])
      await test([x,y,0,...defaults.slice(3)]);
    if(!best)throw Error('No audible blend found.');
    for(let mode=0;mode<4;mode++){
      const v=best.slice();v[20]=mode;v[2]=48;await test(v);
    }
    for(const k of [0,1,2,4,5,7,9,11,15,17,18]){
      const center=best[k];
      for(const delta of [-20,20]){
        const v=best.slice();v[k]=Math.max(0,Math.min(100,center+delta));
        if(v[k]!==center)await test(v);
      }
    }
    for(const r of train){
      render(ops,baseline,[r],'single');
      render(ops,best,[r],'preview');
    }
    // Held-out recordings never influence source selection, levels, or any edit.
    const validation=[];
    for(const row of checks){
      await pause('Checking '+pitchName(row.note),.98);
      const error=v=>{
        const f=render(ops,v,[row],v===best?'preview':'single')?.[0];
        return f?Math.sqrt(distance(f,row.target)/row.target.out.length):null;
      };
      validation.push({note:row.note,velocity:row.velocity,baseline:error(baseline),fit:error(best)});
    }
    return {ops,material:best,names:four.map(r=>r.m.name),backend,validation,
      trainingError:Math.sqrt(loss/target.out.length)};
  }finally{engine.call('allOff');}
}
function fitControl(parent,getModels,offline,apply,families=[]){
  function add(root,tag,text='',cls=''){
    const e=document.createElement(tag);e.textContent=text;e.className=cls;
    if(tag==='button')e.type='button';
    root.append(e);return e;
  }
  const btn=add(parent,'button','Fit notes');
  const file=document.createElement('input');
  file.type='file';file.accept='audio/*';file.multiple=true;
  btn.title='Choose one or more isolated notes. Fitting runs on this device.';
  btn.onclick=()=>file.click();
  file.onchange=()=>{
    const refs=Array.from(file.files,f=>({file:f,...settings(f.name),check:false}));
    file.value='';
    if(!refs.length)return;
    const modal=add(parent.closest('.n9-editor')||document.body,'dialog','','ds-fit');
    modal.setAttribute('aria-label','Fit notes');
    const head=add(modal,'header');
    add(head,'h3','Fit notes');
    const cancel=add(head,'button','Cancel');
    cancel.onclick=()=>modal.close();
    const stage=add(modal,'div','','ds-fit-stage');
    const status=add(modal,'div','','ds-fit-status');
    status.setAttribute('role','status');
    const foot=add(modal,'footer');
    const back=add(foot,'button','Back'),single=add(foot,'button','Use A'),next=add(foot,'button','Start fit','chosen');
    let family='',audio,source;
    function silence(){
      if(source){source.stop();source.disconnect();source=null;}
    }
    modal.onclose=()=>{silence();audio?.close();modal.remove();};
    function play(samples){
      if(!samples)return;
      silence();
      audio ||= new AudioContext();
      audio.resume();
      const buf=audio.createBuffer(1,samples.length,rate);
      const data=buf.getChannelData(0);
      let peak=1e-6,power=0;
      for(const x of samples){peak=Math.max(peak,Math.abs(x));power+=x*x;}
      const gain=Math.min(.65/peak,.055/Math.sqrt(power/samples.length));
      for(let i=0;i<data.length;i++)data[i]=samples[i]*gain*Math.min(1,(data.length-1-i)/480);
      source=audio.createBufferSource();source.buffer=buf;
      source.connect(audio.destination);source.start();
    }
    function setup(){
      silence();single.hidden=true;back.hidden=true;next.disabled=false;next.textContent='Start fit';next.onclick=run;
      stage.replaceChildren();
      add(stage,'p','Use one isolated note per file. Adjust pitch and velocity if needed. Choose Check to keep a note out of the fit.');
      const familyRow=add(stage,'label','Prefer family','ds-fit-family');
      const choice=add(familyRow,'select');
      choice.append(new Option('Automatic',''));
      for(const f of new Set(families))choice.append(new Option(f,f));
      choice.value=family;choice.onchange=()=>family=choice.value;
      choice.title='Fill corners from this family first. Use other models for any remaining corners.';
      for(const r of refs){
        const row=add(stage,'div','','ds-fit-row');
        const name=add(row,'strong',r.file.name);name.title=r.file.name;
        const note=add(row,'select');note.setAttribute('aria-label','Pitch for '+r.file.name);
        for(let i=0;i<128;i++)note.append(new Option(pitchName(i),i));
        note.value=r.note;note.onchange=()=>r.note=Number(note.value);
        const velocity=window.S88Studio.infoSlider(row,'Velocity',r.velocity,1,127,v=>r.velocity=v,String,100);
        velocity.setAttribute('aria-label','Velocity for '+r.file.name);
        const role=add(row,'select');role.setAttribute('aria-label','Use for '+r.file.name);
        role.append(new Option('Fit','fit'),new Option('Check','check'));
        role.value=r.check?'check':'fit';role.onchange=()=>r.check=role.value==='check';
      }
      status.textContent='Audio stays on this device. Each comparison uses the first half second after onset.';
    }
    function results(fit){
      const fmt=n=>n==null?'Silent':n.toFixed(4);
      stage.replaceChildren();
      const count=refs.filter(r=>!r.check).length;
      add(stage,'p',fit.backend+' · '+count+' training '+(count===1?'note':'notes'));
      const preview=add(stage,'div','','ds-fit-preview');
      const selected=add(preview,'select');selected.setAttribute('aria-label','Compare note');
      for(const [i,r] of refs.entries())
        selected.append(new Option(pitchName(r.note)+' · '+r.velocity+(r.check?' · Check':''),i));
      selected.value=String(Math.max(0,refs.findIndex(r=>r.check)));
      selected.onchange=silence;
      add(preview,'button','Reference').onclick=()=>play(refs[selected.value].samples);
      add(preview,'button','Corner A').onclick=()=>play(refs[selected.value].single);
      add(preview,'button','Fitted').onclick=()=>play(refs[selected.value].preview);
      for(const [k,name] of fit.names.entries())add(stage,'div','ABCD'[k]+'   '+name,'ds-fit-name');
      if(fit.validation.length){
        add(stage,'p','Check notes · Lower error means a closer match.');
        for(const check of fit.validation){
          add(stage,'div',pitchName(check.note)+' at velocity '+check.velocity+' · Corner A '+fmt(check.baseline)+' · Fit '+fmt(check.fit));
        }
      }else add(stage,'p','No independent check. Use Back to reserve a note.');
      status.textContent='Apply fit replaces the four voices and their interaction routes.';
      single.hidden=false;single.title='Start at corner A with body depth off. Keep the other corners available.';
      single.onclick=()=>{modal.close();apply({...fit,material:[0,0,0,...fit.material.slice(3)]});};
      back.hidden=false;next.disabled=false;next.textContent='Apply fit';
      next.onclick=()=>{modal.close();apply(fit);};
    }
    async function run(){
      next.disabled=true;back.hidden=true;
      stage.replaceChildren();
      const title=add(stage,'p','Preparing models…'),progress=add(stage,'progress');
      progress.max=1;progress.value=0;
      let engine;
      try{
        const models=await getModels();
        if(!modal.open)return;
        engine=await offline();
        const result=await fit(refs,models,engine,(label,value)=>{
          if(!modal.open||!parent.isConnected)throw Error('Closed');
          title.textContent=label;progress.value=value;
        },family);
        if(modal.open)results(result);
      }catch(err){
        if(modal.open){setup();status.textContent=err.message;}
      }finally{engine?.free?.();}
    }
    back.onclick=setup;
    setup();modal.showModal();
  };
}
Object.assign(window.S88Studio,{fitMaterial:fit,fitControl,referenceSettings:settings});
})();
