// Performance benches. The live monitor and WAV writer play the same samples.
(function(root) {
'use strict';
const {takes,keepTake,builders,h,canvas,row,button,range,pick,panel}=root.S88Workshop;
const rate=48000, tau=2*Math.PI, hz=n=>440*2**((n-69)/12), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const samples=n=>new Float32Array(Math.max(1,Math.round(n*rate)));
function player() {
  let ac;
  const live=new Set();
  function context() {
    if (!ac) ac=new AudioContext();
    if (ac.state==='suspended') ac.resume();
    return ac;
  }
  function sound(data, delay=0, done) {
    const a=context(), src=a.createBufferSource(), buf=a.createBuffer(1,data.length,rate);
    buf.copyToChannel(data,0);src.buffer=buf;src.connect(a.destination);live.add(src);
    src.onended=()=>{if(live.delete(src)) done?.();};
    src.start(a.currentTime+delay);return src;
  }
  function stop(){for(const src of live) src.stop();live.clear();}
  return {sound,context,stop,close(){stop();ac?.close();}};
}
function wav(name,data) {
  const format={rate,frames:data.length,bits:16,float:false}, X=root.S88Export;
  const url=URL.createObjectURL(new Blob([X.wavHeader(format),X.encoder(format).write(data,data)],{type:'audio/wav'}));
  h('a',{download:name+'.wav',href:url}).click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function mix(out, data, at, level=1) {
  const start=Math.round(at*rate);
  for(let i=0;i<Math.min(data.length,out.length-start);i++) out[start+i]+=data[i]*level;
}
const note=(s,n,v=95,l=2)=>({s,n,l,v,p:100,c:0,r:1,o:0,g:0,a:0});
function pattern(host,name,notes,len) {
  if (!notes.length) {host.toast('Play some notes first');return;}
  host.commitNotes(name,notes,len,{track:host.melodicTrack()});
}
function scope(c,data,lo=0,hi=1) {
  const g=c.getContext('2d'), w=c.width, height=c.height;
  g.fillStyle='#101d1d';g.fillRect(0,0,w,height);
  g.fillStyle='#203937';g.fillRect(lo*w,0,(hi-lo)*w,height);
  g.fillStyle='#9be9b9';
  for(let x=0;x<w;x++) {
    let peak=0;
    for(let i=Math.floor(x*data.length/w);i<(x+1)*data.length/w;i++) peak=Math.max(peak,Math.abs(data[i]));
    const y=clamp(peak,0,1)*height;
    g.fillRect(x,(height-y)/2,1,Math.max(1,y));
  }
}
const defaults=()=>({tempo:112,length:8,ratio:1.5,attack:8,decay:380,base:48,wave:23,mod:32,
  rows:[[0,7,3,12,10,5,14,7],[75,35,60,20,85,38,75,50],[12,25,50,20,70,25,60,90]],
  cords:[0,1,2,3],random:12});
// Three control rows and repeatable random voltages, normalized separately
// from audio. Every destination can take the same source.
function strike(s,step,key,touch=1) {
  const j=step%s.length, volt=[s.rows[0][j]/24,s.rows[1][j]/100,s.rows[2][j]/100,
    (Math.sin(87.1*(step%64)+.3)+1)*.5,0];
  const [pitch,amp,index,drift]=s.cords.map(i=>volt[i]);
  const midi=key??s.base+Math.round(24*pitch);
  const f=hz(midi), level=(key==null && !amp && s.cords[1]!==4 ? 0 : .15+.85*amp)*touch, decay=s.decay/1000;
  const a=s.attack/1000, data=samples(a+decay*2);
  const freq=f*s.ratio*(1+drift*s.random*.0007);
  let phase=0;
  for(let i=0;i<data.length;i++){
    const t=i/rate, b=Math.sin(tau*freq*t), env=Math.min(t/a,1)*Math.exp(-3*Math.max(0,t-a)/decay);
    phase+=f/rate*(1+b*index*s.mod*.02*env);
    const sine=Math.sin(tau*phase), saw=2*(phase-Math.floor(phase)) - 1;
    data[i]=.26*level*env*((1-s.wave/100)*sine+s.wave/100*saw+.23*b)*Math.min(1,(data.length-i)/180);
  }
  return {data,midi,level};
}
// The ten source loops of docs/video-studies/workshop.mjs.
const studies=[
  {name:'Switchyard',tempo:120,base:38,titles:['Points','Signal','Siding','Crossing','Last car'],
    pitches:[[0,0,12,0,7,0,10,12],[12,19,15,22,14,19,17,10],[0,7,0,5,10,5,7,3],[19,15,12,17,22,14,10,7],[0,0,0,12,0,7,0,0]],
    ratio:[2,3,1.5,2.5,1],attack:[2,4,2,4,2],decay:[194,275,295,170,410]},
  {name:'Lunar Relay',tempo:96,base:33,titles:['Uplink','Beacon','Orbit','Eclipse','Return'],
    pitches:[[0,12,7,14,0,19,7,12],[12,14,19,23,21,19,14,7],[5,12,9,16,5,21,12,9],[21,16,12,7,9,14,16,12],[0,7,12,19,12,7,0,0]],
    ratio:[1.5,2.01,1.25,3.01,2],attack:[180,38,115,80,200],decay:[930,540,820,880,950]}
];
const patches=studies.flatMap((study,moon)=>study.titles.map((title,i)=>{
  const high=i%2;
  const gates=moon?[90,35,65,55,80,30,55,20]:high?[70,33,80,0,55,85,20,53]:[100,8,64,30,96,17,62,42];
  return {name:study.name+' · '+title,tempo:study.tempo,base:study.base+(high?12:0),
    ratio:study.ratio[i],attack:study.attack[i],decay:study.decay[i],
    wave:moon?8:high?14:33,mod:moon?32:high?76:56,random:moon?18:4,
    rows:[study.pitches[i],gates,[30,80,12,63,21,92,44,10]]};
}));
builders['buchla-100']=(el,host)=>{
  let close;
  function load(key){
    close?.();el.replaceChildren();
    const selector=pick('Study patch',[['','Song patch'],...patches.map(p=>[p.name,p.name])],key,load);
    close=panel100(el,host,selector,patches.find(p=>p.name===key));
  }
  load('');
  return ()=>close();
};
function panel100(el,host,selector,patch){
  const s=defaults(), saved=patch||host.getSong().series100, audio=player(), scopeView=canvas(500,90);
  // Bound imported control values before using them to allocate audio buffers.
  if(saved) {
    for(const [key,min,max] of [['tempo',40,230],['length',1,8],['ratio',.25,5],['attack',1,240],
      ['decay',40,950],['base',28,72],['wave',0,100],['mod',0,100],['random',0,100]]) {
      if(Number.isFinite(saved[key])) s[key]=clamp(saved[key],min,max);
    }
    s.length=Math.round(s.length);
    s.rows.forEach((row,k)=>row.forEach((v,i)=>{
      const n=saved.rows?.[k]?.[i];
      if(Number.isFinite(n))row[i]=clamp(n,0,k?100:24);
    }));
    s.cords.forEach((v,i)=>{const n=saved.cords?.[i];if(Number.isInteger(n))s.cords[i]=clamp(n,0,4);});
  }
  let timer=0,step=0,playing=false,next=0;
  const LEDs=[],pulses=new Set();
  const interval=()=>30/s.tempo;
  function show(j,d) {
    LEDs.forEach((led,i)=>led.classList.toggle('lit',i===j));scope(scopeView,d);
  }
  function schedule() {
    const ctx=audio.context();
    if(next<ctx.currentTime-.1) next=ctx.currentTime;
    while(next<ctx.currentTime+.09) {
      const j=step%s.length, hit=strike(s,step);
      const delay=Math.max(0,next-ctx.currentTime);
      audio.sound(hit.data,delay);
      const id=setTimeout(()=>{pulses.delete(id);show(j,hit.data);},delay*1000);pulses.add(id);
      step++;next+=interval();
    }
    timer=setTimeout(schedule,30);
  }
  function stop() {
    playing=false;clearTimeout(timer);pulses.forEach(clearTimeout);pulses.clear();audio.stop();
    run.textContent='Start clock'; LEDs.forEach(b=>b.classList.remove('lit'));
  }
  const run=button('Start clock',()=>{
    if(playing){stop();return;}
    playing=true;step=0;next=audio.context().currentTime+.03;run.textContent='Stop clock';schedule();
  },'hot');
  const knobs=(entries)=>entries.map(([key,label,min,max,inc])=>range(label,min,max,s[key],value=>s[key]=value,inc));
  const seq=h('div',{class:'ws-seq'});
  seq.append(h('b',{},'123'));
  for(let i=0;i<8;i++) {
    const b=button(String(i+1),()=>{const hit=strike(s,i);audio.sound(hit.data);show(i%s.length,hit.data);});
    LEDs.push(b);seq.append(b);
  }
  s.rows.forEach((values,k)=>{
    seq.append(h('b',{},'ABC'[k]));
    values.forEach((v,i)=>{
      const out=h('output',{},v);
      const knob=h('input',{type:'range',min:0,max:k?100:24,value:v,'aria-label':'Row '+'ABC'[k]+' stage '+(i+1),oninput:e=>{values[i]=+e.target.value;out.textContent=values[i];}});
      seq.append(h('label',{},knob,out));
    });
  });
  const matrix=h('div',{class:'ws-matrix'},h('b',{},'CV'),...['A','B','C','165','Off'].map(x=>h('span',{},x)));
  ['Pitch','Gate','FM','Drift'].forEach((dest,i)=>{
    matrix.append(h('span',{},dest));
    const ports=[0,1,2,3,4].map(src=>{
      const b=button('',()=>{s.cords[i]=src;ports.forEach((q,k)=>q.setAttribute('aria-pressed',String(k===src)));});
      b.setAttribute('aria-label',dest+' from '+['A','B','C','random','off'][src]);b.setAttribute('aria-pressed',String(s.cords[i]===src));return b;
    });
    matrix.append(...ports);
  });
  const pads=h('div',{class:'ws-plates'});
  for(let i=0;i<12;i++) {
    const play=(strength=1)=>{const hit=strike(s,i,s.base+i,strength);audio.sound(hit.data);show(i%s.length,hit.data);};
    const b=button(String(i+1),e=>{if(e.detail===0)play();});
    b.onpointerdown=e=>play(e.pointerType==='pen' ? .25+.75*e.pressure:1);
    b.onpointerenter=e=>{if(e.buttons===1&&e.pointerType==='mouse')play();};
    pads.append(b);
  }
  scope(scopeView,strike(s,0).data);
  const status=h('output',{'aria-live':'polite'});
  function cycle(loop) {
    const out=samples(loop ? interval()*s.length : interval()*(s.length-1)+(s.attack+2*s.decay)/1000);
    for(let i=0;i<s.length;i++){
      const data=strike(s,i).data;
      if(!loop) mix(out,data,i*interval());
      else {
        const start=Math.round(i*interval()*rate);
        for(let j=0;j<data.length;j++) out[(start+j)%out.length]+=data[j];
      }
    }
    return out;
  }
  const print=()=>wav('Series 100',cycle(false));
  const loopName=h('input',{'aria-label':'Loop name',placeholder:'Loop name',maxLength:36});
  loopName.value=patch?.name||'';
  function keepLoop(){
    const take=keepTake((loopName.value.trim()||'Series 100')+' · '+s.tempo+' BPM · '+s.length+' steps',cycle(true));
    status.textContent='Loop '+take.name+' · ready on all three decks in this tab';
  }
  const save=()=>{root.S88Doc.dispatch([root.S88Ops.set(['series100'],structuredClone(s))],{label:'SERIES 100 PATCH'});host.toast('Patch saved in the song');};
  el.append(row(selector,run,button('Save patch',save),button('Print WAV',print),button('Keep notes',()=>{
    const notes=Array.from({length:s.length},(_,i)=>{const h=strike(s,i);return note(i*2,h.midi,Math.round(h.level*110));}).filter(n=>n.v>0);
    pattern(host,'SERIES 100',notes,16);
  }),h('span',{},'Series 100 study · control voltages')),
    row(loopName,button('Keep loop',keepLoop,'hot'),button('Open Workshop',()=>location.hash='#/open/lab/radiophonic'),status),
    h('div',{class:'ws-split'},panel('123 · Sequential voltage source',seq),panel('140 · Pulse generator',scopeView,...knobs([['tempo','Clock · BPM',40,230],['length','Stages',1,8]]))),
    h('div',{class:'ws-three'},panel('158 · Dual oscillator',...knobs([['base','Base note',28,72],['ratio','Frequency ratio',.25,5,.01],['wave','Sine to saw',0,100],['mod','FM depth',0,100]])),
      panel('124 · Patchboard',matrix),panel('130 / 110 · Envelope and gate',...knobs([['attack','Attack · ms',1,240],['decay','Decay · ms',40,950],['random','165 · Random drift',0,100]]))),
    h('span',{},'Set a gate step to zero for a rest. Keep loop wraps the decay. Print WAV lets the final note ring out.'),
    panel('112 · Touch voltages',pads));
  return ()=>{stop();audio.close();};
}
// Three synchronized decks. In/out marks refer to the original recording,
// so reversing a splice never changes the boundaries of the cut.
function found(which) {
  const data=samples(2);let seed=37;
  for(let i=0;i<data.length;i++){
    const t=i/rate;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    data[i]=which===0 ? .38*(Math.sin(tau*t*490)+.6*Math.sin(tau*t*1281))*Math.exp(-4*t)
      : which===1 ? .4*Math.sin(tau*(60*t+130*t*t))*.5*(1-Math.cos(Math.PI*t))
      : .28*(seed/2147483648-1)*Math.exp(-5*(t%.4));
  }
  return data;
}
builders.radiophonic=(el,host)=>{
  const audio=player(), decks=[], mixScope=canvas(900,86), info=h('output',{});let closed=false;
  const deck=(k)=>{
    const d={data:found(k),begin:0,end:100,speed:[.5,1,2][k],level:65,reverse:k===1,start:k*.5,count:1};
    decks.push(d);
    const view=canvas(360,100), name=h('span',{},['Struck metal','Sweep oscillator','Noise pulses'][k]);
    const refresh=()=>scope(view,d.data,d.begin/100,d.end/100);
    refresh();
    const file=h('input',{type:'file',accept:'audio/*','aria-label':'Load deck '+(k+1),onchange:async e=>{
      const f=e.target.files[0]; if(!f)return;
      try {
        const buf=await audio.context().decodeAudioData(await f.arrayBuffer());
        if(closed)return;
        const n=Math.min(rate*30,Math.round(buf.duration*rate));
        const offline=new OfflineAudioContext(1,n,rate), src=offline.createBufferSource();
        src.buffer=buf;src.connect(offline.destination);src.start();
        d.loop=false;d.data=(await offline.startRendering()).getChannelData(0).slice();
        source.querySelector('select').selectedIndex=-1;
        name.textContent=f.name+(buf.duration>30?' · first 30 s':'');refresh();
      }catch{info.textContent='Could not decode this recording.';}
    }});
    const source=pick('Deck '+(k+1)+' source',[['',name.textContent],...takes.map(t=>[t.name,t.name])],'',key=>{
      const take=takes.find(t=>t.name===key);
      d.data=take ? take.data : found(k);d.loop=!!take;
      file.value='';
      name.textContent=take ? take.name : ['Struck metal','Sweep oscillator','Noise pulses'][k];
      refresh();render(decks);
    });
    const rev=button('Reverse',()=>{d.reverse=!d.reverse;rev.setAttribute('aria-pressed',String(d.reverse));});
    rev.setAttribute('aria-pressed',String(d.reverse));
    return panel('Deck '+(k+1),source,name,view,file,
      range('In · %',0,99,0,v=>{d.begin=v;refresh();}),range('Out · %',1,100,100,v=>{d.end=v;refresh();}),
      range('Speed',.25,3,d.speed,v=>d.speed=v,.05),range('Start · s',0,8,d.start,v=>d.start=v,.025),
      range('Copies',1,32,1,v=>d.count=v),range('Level',0,100,d.level,v=>d.level=v),
      row(rev,button('Solo',()=>play([d]))));
  };
  function render(list) {
    if(list.some(d=>d.end<=d.begin)) {info.textContent='Move Out past In on each deck.';return;}
    const length=d=>Math.floor(d.data.length*(d.end-d.begin)/100/d.speed);
    const duration=Math.max(...list.map(d=>d.start+d.count*length(d)/rate));
    if(duration>120){info.textContent='Shorten the mix to two minutes.';return;}
    const data=samples(duration);
    for(const d of list){
      const seamless=d.loop && d.begin===0 && d.end===100;
      const size=length(d), first=Math.floor(d.data.length*d.begin/100);
      for(let i=0;i<size*d.count;i++){
        const j=i%size,x=first+(d.reverse?size-j-1:j)*d.speed,a=Math.floor(x);
        const v=d.data[a]+((d.data[a+1]??d.data[a])-d.data[a])*(x-a);
        data[Math.round(d.start*rate)+i]+=v*(d.level/100)*Math.min(1,(seamless?i:j)/120,(seamless?size*d.count-i:size-j)/120);
      }
    }
    for(let i=0;i<data.length;i++) data[i]=Math.tanh(data[i]);
    scope(mixScope,data);info.textContent=duration.toFixed(2)+' s';return data;
  }
  const cueName=h('input',{'aria-label':'Mix name',placeholder:'Mix name',maxLength:36});
  function play(list) { audio.stop();const data=render(list);if(data)audio.sound(data); }
  el.append(row(button('Play mix',()=>play(decks),'hot'),button('Stop',audio.stop),button('Print WAV',()=>{const data=render(decks);if(data)wav('Radiophonic cue',data);}),info),
    row(cueName,button('Keep mix',()=>{
      const data=render(decks);
      if(data) info.textContent=keepTake((cueName.value.trim()||'Workshop')+' · '+(data.length/rate).toFixed(2)+' s',data).name+' · ready in this tab';
    }),button('Film Lab',()=>location.hash='#/open/lab/film'),button('Glitch Lab',()=>location.hash='#/open/lab/glitch'),
      h('span',{},'Choose kept loops on any deck. Print WAV before closing this tab.')),
    h('span',{},'BBC Radiophonic Workshop study · A lift arriving on the moon. Cut a sound, change its speed and layer the returns.'),
    mixScope,h('div',{class:'ws-three'},[0,1,2].map(deck)));
  render(decks);return ()=>{closed=true;audio.close();};
};
builders['chord-harp']=(el,host)=>{
  const chords=[['C',[0,4,7,12]],['Dm',[2,5,9,14]],['Em',[4,7,11,16]],['F',[5,9,12,17]],['G7',[7,11,14,17]],['Am',[9,12,16,21]],['B°',[11,14,17,23]]];
  const keys=row(),strings=h('div',{class:'ws-strings'}),status=h('output',{}),take=[];
  let chord=0,last=-1,held=false,unit=1;
  const pitch=i=>48+chords[chord][1][i%4]+12*Math.floor(i/4);
  const say=()=>{status.textContent=chords[chord][0]+' · '+take.length+' notes';};
  const play=i=>{
    const n=pitch(i);host.playNote(host.melodicTrack(),n,600,95);
    const b=strings.children[i];b.animate([{background:'#ffba44'},{background:'#292a39'}],420);
    if(take.length*unit<64)take.push(note(take.length*unit,n,95,unit));
    say();
  };
  chords.forEach(([name],i)=>keys.append(button(name,()=>{
    chord=i;Array.from(keys.children).forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    chords[i][1].forEach(n=>host.playNote(host.melodicTrack(),48+n,700,70));say();
  })));
  keys.firstChild.setAttribute('aria-pressed','true');
  for(let i=0;i<16;i++) strings.append(button(String(i+1),e=>{if(e.detail===0)play(i);}));
  function sweep(e) {
    const box=strings.getBoundingClientRect(),to=clamp(Math.floor((e.clientX-box.left)/box.width*16),0,15);
    if(last<0)play(to);
    else for(let i=last;i!==to;){i+=Math.sign(to-i);play(i);}
    last=to;
  }
  strings.onpointerdown=e=>{strings.setPointerCapture(e.pointerId);last=-1;held=true;sweep(e);};
  strings.onpointermove=e=>{if(held)sweep(e);};strings.onlostpointercapture=()=>held=false;
  say();
  el.append(row(keys,status),strings,row(button('Keep notes',()=>pattern(host,'CHORD HARP',take,take.length*unit),'hot'),
    button('Clear take',()=>{take.length=0;say();}),pick('Grid',[['1','Sixteenths'],['2','Eighths']],'1',v=>{
      unit=+v;take.splice(64/unit);take.forEach((n,i)=>{n.s=i*unit;n.l=unit;});say();
    })),h('span',{},'Choose a chord, then sweep the strings. The take holds four bars.'));
};
builders.graphical=(el,host)=>{
  const c=canvas(960,360),g=c.getContext('2d'),audio=player(),data=Array.from({length:32},()=>new Set());
  const pitches=[48,50,52,55,57,60,62,64,67,69,72,74,76,79,81,84];
  let mode='draw',column=-1,timer,paint=false,erase=false;
  c.className='ws-view draw';
  for(let x=0;x<32;x+=2)data[x].add(Math.round(7+5*Math.sin(x*.3)));
  const pitch=i=>mode==='draw'?pitches[i]:Math.round(36+12*Math.log2(i+1));
  function draw(){
    g.fillStyle='#071819';g.fillRect(0,0,960,360);
    data.forEach((steps,x)=>{
      if(column===x){g.fillStyle='#325e5c';g.fillRect(x*24,0,24,360);}
      for(let y=0;y<16;y++){
        g.fillStyle=steps.has(y)?'#ffcc68':x%4===0?'#284747':'#183333';
        g.fillRect(x*24+1,(15-y)*22.5+1,22,20);
      }
    });
    g.save();g.translate(864,180);discs(g,column);g.restore();
  }
  function discs(ctx,step) {
    for(let k=1;k<=16;k++) {
      const r=8+5*k, a=tau*k*Math.max(0,step)/32, hit=data[Math.floor(step)]?.has(k-1);
      ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.strokeStyle=hit?'#b77235':'#396a63';ctx.stroke();
      ctx.beginPath();ctx.arc(r*Math.cos(a),r*Math.sin(a),hit?5:2.5,0,tau);
      ctx.fillStyle=hit?'#ffc555':'#94cfbb';ctx.fill();
    }
  }
  function printDiscs() {
    const sheet=canvas(1536,864),ctx=sheet.getContext('2d');
    ctx.fillStyle='#071819';ctx.fillRect(0,0,1536,864);
    for(let i=0;i<64;i++){
      ctx.save();ctx.translate(i%8*192+96,(i>>3)*108+54);ctx.scale(.56,.56);
      ctx.lineWidth=1.8;discs(ctx,i/2);ctx.restore();
    }
    const clip=root.S88VideoEngine.makeObject('CLIP',0,{
      name:'HARMONIC DISCS',blend:'SCREEN',printLab:'graphical',loopBars:2,
      tapePrint:sheet.toDataURL('image/jpeg',.92),
      patch:[{track:host.melodicTrack(),signal:'FALL',port:'GLOW',amount:65}]
    });
    clip.end.scale=100;
    root.S88Video.keepClip(0,clip);
    host.toast('Discs added to video scene 1 · Keep notes to play the glow');
  }
  const cell=e=>{const r=c.getBoundingClientRect();return [Math.floor((e.clientX-r.left)/r.width*40),15-Math.floor((e.clientY-r.top)/r.height*16)];};
  function mark(e){const [x,y]=cell(e);if(!data[x]||y<0||y>15)return;if(erase)data[x].delete(y);else data[x].add(y);draw();}
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);const [x,y]=cell(e);erase=data[x]?.has(y);paint=true;mark(e);};
  c.onpointermove=e=>{if(paint)mark(e);};c.onlostpointercapture=()=>paint=false;
  const seq=()=>data.flatMap((s,x)=>[...s].map(i=>note(x,pitch(i),86,1)));
  const beat=()=>{column=(column+1)%32;draw();const buf=samples(.3);
    for(const y of data[column]){
      const f=mode==='draw'?hz(pitch(y)):hz(36)*(y+1);
      for(let i=0;i<buf.length;i++)buf[i]+=.16*Math.sin(tau*i*f/rate)*Math.min(1,i/100)*Math.exp(-i/3100)/Math.sqrt(data[column].size);
    }
    audio.sound(buf);
  };
  const toggle=button('Play',()=>{
    if(timer){clearInterval(timer);timer=null;audio.stop();toggle.textContent='Play';column=-1;draw();}
    else{beat();timer=setInterval(beat,15000/host.getSong().bpm);toggle.textContent='Stop';}
  },'hot');
  el.append(row(toggle,pick('Tuning',[['draw','Drawn scale'],['partials','Harmonic series']],mode,x=>mode=x),
    button('Rhythmicon',()=>{mode='partials';el.querySelector('select').value=mode;data.forEach((s,x)=>{s.clear();for(let i=1;i<=8;i++)if(Math.floor((x+1)*i/32)!==Math.floor(x*i/32))s.add(i-1);});draw();}),
    button('Clear',()=>{data.forEach(s=>s.clear());draw();}),button('Keep discs in video',printDiscs),button('Keep notes',()=>pattern(host,'GRAPHICAL',seq(),32))),c,
    h('span',{},'Draw from left to right. Height selects pitch. Draw over a mark to erase it. Harmonics play at exact ratios here and round to the nearest semitone in the song.'));
  draw();return ()=>{clearInterval(timer);audio.close();};
};
})(window);
