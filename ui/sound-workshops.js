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
