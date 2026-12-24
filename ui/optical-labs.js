// Film and Glitch share the source reader, preview clock and contact printer.
(function(root) {
'use strict';
const {takes,builders,h,canvas,row,button,range,pick,panel} = root.S88Workshop;
const V = root.S88VideoEngine, video = root.S88Video;
const mod = (a,b) => ((a%b)+b)%b;
function workshop(el,host,film) {
  let close;
  function open(id='') {
    close?.();
    el.replaceChildren();
    close=bench(el,host,film,id,open);
  }
  open();
  return ()=>close();
}
function bench(el, host, film, id, open) {
  const scenes = video.project().scenes.map(s=>({...s,objects:s.objects.slice()})), song = host.getSong();
  const lab=film?'film':'glitch';
  const prints=scenes.flatMap((sc,i)=>sc.objects.flatMap((o,j)=>
    o.printLab===lab && o.recipe?.layers?.length===2 ? [{o,i,j}] : []));
  const selected=prints.find(p=>p.o.id===id), recipe=selected?.o.recipe;
  // Render the source layers as they stood before this print was added.
  if(selected) scenes[selected.i].objects.length=selected.j;
  const start = selected?.i ?? Math.min(scenes.length-1, root.S88SplHome.ui.vid_sel_scene || 0);
  const sources = scenes.map((s,i)=>[String(i),(i+1)+' · '+s.name]);
  const offsets = scenes.map((_,i)=>scenes.slice(0,i).reduce((sum,x)=>sum+x.bars,0));
  const frame = canvas(), g = frame.getContext('2d'), info = h('output',{'aria-live':'polite'});
  frame.className = 'ws-view' + (film ? ' draw' : '');
  const layers = [start, (start+1)%scenes.length].map((i,j)=>({
    source:String(i), c:canvas(), length:film ? 16-j : 64, shift:0, exposure:j ? 55:100, marks:[], x:0
  }));
  const clips=new Map();
  const choices=sources.slice();
  scenes.forEach((sc,i)=>sc.objects.forEach(o=>{
    if(!o.tapePrint || clips.has(o.id))return;
    clips.set(o.id,V.makeScene(i,{bg:'#000000',objects:[{...o,visible:true,blend:'NORMAL',layer:0}]}));
    choices.push([o.id,'Print '+clips.size+' · '+sc.name+' · '+o.name]);
  }));
  if(film)choices.push(['black','Black leader'],['clear','Clear leader']);
  let at=0, run=true, fps=12, pen='Scratch', width=3, active=0, weave=2, blend='screen', stroke=null;
  let mode=V.faults[0], depth=80, beats=2, wipe=true, busy=false, closed=false, last=0, raf;
  if(recipe) {
    layers.forEach((l,j)=>{
      const {source,length,shift,exposure,marks,x}=recipe.layers[j];
      Object.assign(l,{length,shift,exposure,x,marks:structuredClone(marks)});
      if(choices.some(([key])=>source===key)) l.source=source;
    });
    ({weave,blend,mode,depth,wipe,beats=2,fps=12}=recipe);
  }
  const position = (l,n) => mod(n+l.shift,l.length);
  function read(l,n) {
    const i=position(l,n), ctx=l.c.getContext('2d');
    if (l.source==='black' || l.source==='clear') {
      ctx.fillStyle=l.source==='black'?'#080707':'#fff8df'; ctx.fillRect(0,0,384,216);
    } else {
      const sc=clips.get(l.source)||scenes[+l.source], bar=i/l.length * sc.bars;
      if (!V.still(l.c,sc,i/l.length,bar*240/song.bpm,root.S88NewSchool.clock(song,(offsets[+l.source]||0)+bar))) return false;
    }
    ctx.save(); ctx.lineCap='round'; ctx.lineJoin='round';
    for (const m of l.marks) if (m.frame===i) {
      ctx.lineWidth=m.width; ctx.strokeStyle=m.color;
      ctx.beginPath(); ctx.moveTo(m.points[0][0]-.01,m.points[0][1]);
      for (const q of m.points) ctx.lineTo(...q);
      ctx.stroke();
    }
    ctx.restore(); return true;
  }
  function draw(n,ctx=g) {
    if (!film && !wipe) {
      if (!read(layers[0],n)) return false;
      // A stalled decoder keeps blocks from the last key frame.
      if (mode==='BLOCK HOLD' && depth && !read({...layers[0],c:layers[1].c},n-n%8)) return false;
    } else if (!layers.every(l=>read(l,n))) return false;
    ctx.fillStyle='#080707'; ctx.fillRect(0,0,384,216);
    if (!film) {
      const t=n/63;
      V.fault(ctx,layers[0].c,wipe || (mode==='BLOCK HOLD' && depth) ? layers[1].c : layers[0].c,mode,wipe?t:.5,depth/100,t);
      return true;
    }
    ctx.save();
    layers.forEach((l,j)=>{
      ctx.globalCompositeOperation=j ? blend : 'source-over'; ctx.globalAlpha=l.exposure/100;
      const x=l.x + weave*Math.sin(n*12.3+j), y=weave*Math.cos(n*5.23+j);
      ctx.drawImage(l.c,x,y);
    });
    ctx.restore(); return true;
  }
  function strip(l,j) {
    return panel('Strip '+(j?'B':'A'),
      pick('Source '+(j?'B':'A'),choices,l.source,x=>{l.source=x;dirty=true;}),
      range('Frames',1,64,l.length,x=>{l.length=x;dirty=true;}),
      range('Slip',-16,16,l.shift,x=>{l.shift=x;dirty=true;}),
      range('Exposure',0,100,l.exposure,x=>{l.exposure=x;dirty=true;}),
      range('Registration',-28,28,l.x,x=>{l.x=x;dirty=true;}));
  }
  const play=button('Pause',()=>playing(!run)), counter=h('output',{}), scrub=h('input',{type:'range',min:0,max:63,value:0,'aria-label':'Print frame',oninput:e=>seek(+e.target.value)});
  let track,ac,voice,epoch;
  const duration=()=>track.data.length/48000;
  function playing(on) {
    voice?.stop(); voice=null;
    run=on; play.textContent=on?'Pause':'Run';
    if(on && track){
      ac??=new AudioContext();
      ac.resume();
      voice=ac.createBufferSource();
      const buf=ac.createBuffer(1,track.data.length,48000);
      buf.copyToChannel(track.data,0);voice.buffer=buf;voice.loop=true;
      voice.connect(ac.destination);
      const offset=at/64*duration();
      epoch=ac.currentTime-offset;
      voice.start(0,offset);
    }
  }
  const soundtrack=pick('Soundtrack',[['','Projector only'],...takes.map(t=>[t.name,t.name])],'',id=>{
    track=takes.find(t=>t.name===id);
    at=0;playing(true);
    info.textContent=track?'64 frames over '+duration().toFixed(2)+' s':'';
  });
  function seek(n) { playing(false); at=mod(n,64); }
  const thumbs=Array.from({length:8},(_,i)=>{
    const c=canvas(96,54), label=h('span',{}), b=button('',()=>seek(Math.floor(at/8)*8+i));
    b.append(c,label); return {b,c,label};
  });
  let dirty=true, page=-1,shown=-1;
  const mini=canvas();
  function refresh() {
    if (!dirty && page===Math.floor(at/8)) return;
    page=Math.floor(at/8); dirty=false;
    thumbs.forEach(({c,label},i)=>{
      const n=page*8+i;
      if (draw(n,mini.getContext('2d'))) c.getContext('2d').drawImage(mini,0,0,96,54);
      else dirty=true;
      label.textContent=String(n+1).padStart(2,'0');
    });
  }
  function loop(t) {
    if (closed || !el.isConnected) return;
    raf=requestAnimationFrame(loop);
    if (busy || (!run && !dirty && shown===at) || (!track && t-last<1000/fps)) return;
    last=t;
    if (run) {
      at=track ? mod(Math.floor(64*(ac.currentTime-epoch)/duration()),64) : (at+1)%64;
      if(track && shown===at && !dirty)return;
    }
    refresh(); shown=draw(at)?at:-1;
    counter.textContent='Frame '+(at+1)+' / 64'; scrub.value=at;
    thumbs.forEach(({b},i)=>b.setAttribute('aria-pressed',String(i===at%8)));
  }
  const point=e=>{const r=frame.getBoundingClientRect();return [(e.clientX-r.left)*384/r.width-layers[active].x-weave*Math.sin(at*12.3+active),(e.clientY-r.top)*216/r.height-weave*Math.cos(at*5.23+active)];};
  if (film) {
    frame.onpointerdown=e=>{
      if (busy) return;
      frame.setPointerCapture(e.pointerId); playing(false);
      const l=layers[active];
      stroke={frame:position(l,at),points:[point(e)],width:pen==='Punch'?width*4:width,color:{Scratch:'#fff4db',Ink:'#060504',Carmine:'#ee4323',Punch:'#fff'}[pen]};
      l.marks.push(stroke); dirty=true; draw(at);
    };
    frame.onpointermove=e=>{ if (stroke && pen!=='Punch') { stroke.points.push(point(e)); draw(at); } };
    frame.onlostpointercapture=()=>{stroke=null;dirty=true;};
  }
  let dest=start;
  function download(blob,name){
    const href=URL.createObjectURL(blob);
    h('a',{href,download:name}).click();
    setTimeout(()=>URL.revokeObjectURL(href),30000);
  }
  async function movie(){
    const rate=48000, frames=Math.max(1,Math.round(duration()*24));
    const enc=await root.S88Host.encoder({w:384,h:216,fps:frames/duration(),rate,scale:2});
    if(enc.why)throw Error(enc.why);
    try {
      let prev=-1,rgba;
      for(let k=0;k<frames;k++){
        if(closed)return;
        const i=Math.floor(64*k/frames);
        if(i!==prev){
          if(!draw(i)) throw Error('Waiting for a picture. Try again when both strips are visible.');
          rgba=g.getImageData(0,0,384,216).data;
          info.textContent='Printing movie · '+(i+1)+' / 64';
          prev=i;
        }
        enc.frame(rgba,k);
        const a=Math.round(track.data.length*k/frames),b=Math.round(track.data.length*(k+1)/frames);
        const part=track.data.subarray(a,b);
        enc.audio(part,part);
        await enc.ready();
      }
      const file=await enc.end(duration()*1000);
      if(closed)return;
      download(new Blob([file.bytes],{type:file.mime}),lab+'-loop.'+file.ext);
      info.textContent=file.frames+' frames · '+duration().toFixed(2)+' s · '+enc.kind;
    } finally {enc.close();}
  }
  async function print(full){
    if (busy) return;
    if(full==='movie' && !track){info.textContent='Choose a soundtrack first.';return;}
    busy=true; playing(false);
    const w=full?384:192,hgt=full?216:108;
    const sheet=canvas(w*8,hgt*8), out=sheet.getContext('2d');
    const fields=[...el.querySelectorAll('button,input,select')].filter(x=>!x.disabled);
    fields.forEach(x=>x.disabled=true);
    try {
      if(full==='movie'){await movie();return;}
      for(let i=0;i<64;i++) {
        if (closed) return;
        if (!draw(i)) throw Error('Waiting for a source. Try again when both strips are visible.');
        out.drawImage(frame,i%8*w,(i>>3)*hgt,w,hgt);
        if (i%4===3) { info.textContent='Printing '+(i+1)+' / 64'; await new Promise(ok=>requestAnimationFrame(ok)); }
      }
      if (closed) return;
      if(full){
        const blob=await new Promise(ok=>sheet.toBlob(ok,'image/png'));
        if(closed)return;
        download(blob,lab+'-64.png');
        info.textContent='64 frames · 384 × 216 · 8 across';
        return;
      }
      const clip=V.makeObject('CLIP',0,{name:film?'CONTACT PRINT':mode,tapePrint:sheet.toDataURL('image/jpeg',.88)});
      clip.start.opacity=clip.end.opacity=100;clip.end.scale=100;
      clip.printLab=lab;
      clip.recipe={layers:layers.map(({c,...l})=>structuredClone(l)),weave,blend,mode,depth,wipe,beats,fps};
      video.keepClip(dest,clip);
      recall.querySelector('select').add(new Option(scenes[dest].name+' · '+clip.name+' '+(++count),clip.id));
      info.textContent='Kept in '+scenes[dest].name;
    } catch(e) { info.textContent=e.message; }
    finally { shown=-1;busy=false;fields.forEach(x=>x.disabled=false); }
  }
  const keep=button('Keep clip',()=>print(false),'hot');
  const screen=h('div',{class:'ws-monitor'},frame,row(play,button('−1',()=>seek(at-1)),button('+1',()=>seek(at+1)),counter,scrub),
    h('div',{class:'ws-frames'},thumbs.map(q=>q.b)),range('Projector · frames / sec',1,24,fps,x=>fps=x));
  const tools=film?panel('Emulsion',pick('Work on',[['0','Strip A'],['1','Strip B']],'0',x=>active=+x),
    pick('Tool',['Scratch','Ink','Carmine','Punch'].map(x=>[x,x]),pen,x=>pen=x),
    range('Width',1,16,width,x=>width=x),button('Undo stroke',()=>{layers[active].marks.pop();dirty=true;}),
    pick('Print through',[['screen','Double exposure'],['multiply','Contact'],['difference','Difference'],['lighter','Add light']],blend,x=>{blend=x;dirty=true;}),
    range('Gate weave',0,8,weave,x=>{weave=x;dirty=true;}),h('span',{},'Draw on the picture. A scratch returns with its frame.')):
    panel('Signal path',pick('Processor',V.faults.map(x=>[x,x]),mode,x=>{mode=x;dirty=true;}),
      pick('Mode',[['wipe','Wipe A into B'],['insert','Damage A']],wipe?'wipe':'insert',x=>{wipe=x==='wipe';dirty=true;}),
      ...layers.map((l,i)=>pick('Source '+(i?'B':'A'),choices,l.source,x=>{l.source=x;dirty=true;})),
      range('Damage',0,100,depth,x=>{depth=x;dirty=true;}),
      range('Wipe beats',.25,8,beats,x=>beats=x,.25),
      button('Set incoming wipe',()=>{
        const i=+layers[1].source;
        if (!i || +layers[0].source!==i-1 || !wipe) { info.textContent='Choose wipe mode and two consecutive scenes.'; return; }
        video.wipe(i,mode,beats,depth/100); info.textContent='Wipe into '+scenes[i].name;
      }));
  if(takes.length)el.append(row(soundtrack,button('Print movie',()=>print('movie'),'hot'),h('span',{},'One print per loop · Print movie includes the soundtrack')));
  el.append(h('div',{class:'ws-split'},screen,tools));
  if (film) el.append(h('div',{class:'ws-split ws-strips'},...layers.map(strip)));
  let count=prints.length;
  const recall=pick('Reopen print',[['','New print'],...prints.map(({o,i},k)=>[o.id,scenes[i].name+' · '+o.name+' '+(k+1)])],id,open);
  el.append(row(recall,pick('Print to',sources,String(dest),x=>dest=+x),keep,button('Print PNG sheet',()=>print(true)),info,button('Open video',()=>location.hash='#/video/'+(dest+1))));
  raf=requestAnimationFrame(loop);
  return ()=>{closed=true;playing(false);ac?.close();cancelAnimationFrame(raf);};
}
builders.film=(el,host)=>workshop(el,host,true);
builders.glitch=(el,host)=>workshop(el,host,false);
})(window);
