// The Film Lab and the Glitch Lab share the source reader, preview clock and contact printer. What each is set to is the song's
// (song.labs.filmLab, glitchLab: ui/os/core/lab-optical.js); the page draws it and runs its commands (ui/os/app/lab-optical.js).
// print() makes the clip, the sheet or the movie with no page open: the commands ask the labs' store for it.
(function(root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const {builders,h,canvas,row,button,range,pick,panel} = root.S88Workshop;
const V = root.S88VideoEngine, Store = root.S88LabStore, Takes = root.S88LabTakes, Lab = root.S88OpticalLab;
const mod = (a,b) => ((a%b)+b)%b;
const INKS = {SCRATCH:'#fff4db',INK:'#060504',CARMINE:'#ee4323',PUNCH:'#fff'};
const nextFrame = () => new Promise(ok=>requestAnimationFrame(ok));
/** the film the strips read: a print opened again sees its own scene as it stood before it was made */
function reader(st) {
  const scenes = root.S88Video.project().scenes.map(s=>({...s,objects:s.objects.slice()}));
  if (st.print) for (const s of scenes) { const k = s.objects.findIndex(o=>o.id===st.print); if (k>=0) s.objects.length = k; }
  const offsets = scenes.map((_,i)=>scenes.slice(0,i).reduce((sum,x)=>sum+x.bars,0));
  const clips = new Map(), choices = scenes.map((s,i)=>[String(i+1),(i+1)+' · '+s.name]);
  scenes.forEach((sc,i)=>sc.objects.forEach(o=>{
    if (!o.tapePrint || clips.has(o.id)) return;
    clips.set(o.id,V.makeScene(i,{bg:'#000000',objects:[{...o,visible:true,blend:'NORMAL',layer:0}]}));
    choices.push([o.id,'Print '+clips.size+' · '+sc.name+' · '+o.name]);
  }));
  return {scenes,offsets,clips,choices};
}
/** draws frame n of 64, 384 by 216. film: the Film Lab; get(): its state now. False while a picture is still loading */
function printer(film, get, from) {
  const {scenes,offsets,clips} = from, cs = [canvas(),canvas()];
  const position = (l,n) => film ? mod(n+l.shift,l.length) : mod(n,64);
  const weave = (n,j,w) => [w*Math.sin(n*12.3+j), w*Math.cos(n*5.23+j)];
  function read(c,l,n) {
    const song = root.S88.song, len = film ? l.length : 64, i = position(l,n), ctx = c.getContext('2d');
    if (l.source==='black' || l.source==='clear') {
      ctx.fillStyle = l.source==='black' ? '#080707' : '#fff8df'; ctx.fillRect(0,0,384,216);
    } else {
      const sc = clips.get(l.source) || scenes[+l.source-1]; if (!sc) { ctx.fillStyle = '#080707'; ctx.fillRect(0,0,384,216); return true; }
      const bar = i/len * sc.bars;
      if (!V.still(c,sc,i/len,bar*240/song.bpm,root.S88NewSchool.clock(song,(offsets[+l.source-1]||0)+bar))) return false;
    }
    if (!film) return true;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const m of l.marks) if (m.frame===i) {
      ctx.lineWidth = m.width; ctx.strokeStyle = INKS[m.tool];
      ctx.beginPath(); ctx.moveTo(m.points[0][0]-.01,m.points[0][1]);
      for (const q of m.points) ctx.lineTo(...q);
      ctx.stroke();
    }
    ctx.restore(); return true;
  }
  function draw(n,ctx) {
    const st = get(), [a,b] = st.layers, held = !film && st.mode==='BLOCK HOLD' && st.depth;
    if (!film && !st.wipe) {
      if (!read(cs[0],a,n)) return false;
      // A stalled decoder keeps blocks from the last key frame.
      if (held && !read(cs[1],a,n-n%8)) return false;
    } else if (!st.layers.every((l,j)=>read(cs[j],l,n))) return false;
    ctx.fillStyle = '#080707'; ctx.fillRect(0,0,384,216);
    if (!film) {
      const t = n/63;
      V.fault(ctx,cs[0],st.wipe || held ? cs[1] : cs[0],st.mode,st.wipe?t:.5,st.depth/100,t);
      return true;
    }
    ctx.save();
    st.layers.forEach((l,j)=>{
      ctx.globalCompositeOperation = j ? st.blend : 'source-over'; ctx.globalAlpha = l.exposure/100;
      const [x,y] = weave(n,j,st.weave); ctx.drawImage(cs[j],l.x+x,y);
    });
    ctx.restore(); return true;
  }
  return {draw,position,weave};
}
function download(blob,name){
  const href = URL.createObjectURL(blob);
  h('a',{href,download:name}).click();
  setTimeout(()=>URL.revokeObjectURL(href),30000);
}
/** the 64 frames as a clip for the film (given back), a PNG sheet, or a movie with its soundtrack. o: {said(text), gone()} */
async function print(id, what, st, o = {}) {
  const film = id==='filmLab', name = film ? 'film' : 'glitch', said = o.said || (()=>{}), gone = o.gone || (()=>false);
  const p = printer(film,()=>st,reader(st)), frame = canvas(), g = frame.getContext('2d');
  const draw = async n => { for (let w=0;!p.draw(n,g);w++) { if (w>300) throw Error(S88L10n.t('ui-optical-labs-waiting-for-a-source-try-again-error')); await nextFrame(); } };
  if (what==='movie') {
    const track = Takes.named(st.soundtrack); if (!track) throw Error(S88L10n.t('ui-optical-labs-choose-a-soundtrack-first-error'));
    const seconds = track.data.length/48000, frames = Math.max(1,Math.round(seconds*24));
    const enc = await root.S88Host.encoder({w:384,h:216,fps:frames/seconds,rate:48000,scale:2});
    if (enc.why) throw Error(enc.why);
    try {
      let prev = -1, rgba;
      for (let k=0;k<frames;k++) {
        if (gone()) return null;
        const i = Math.floor(64*k/frames);
        if (i!==prev) { await draw(i); rgba = g.getImageData(0,0,384,216).data; said(S88L10n.t('ui-optical-labs-printing-movie-value-64-notice', { value: String((i+1)) })); prev = i; }
        enc.frame(rgba,k);
        const part = track.data.subarray(Math.round(track.data.length*k/frames),Math.round(track.data.length*(k+1)/frames));
        enc.audio(part,part);
        await enc.ready();
      }
      const file = await enc.end(seconds*1000); if (gone()) return null;
      download(new Blob([file.bytes],{type:file.mime}),name+'-loop.'+file.ext);
      said(file.frames+' frames · '+seconds.toFixed(2)+' s · '+enc.kind); return file;
    } finally { enc.close(); }
  }
  const full = what==='sheet', w = full?384:192, hgt = full?216:108, sheet = canvas(w*8,hgt*8), out = sheet.getContext('2d');
  for (let i=0;i<64;i++) {
    if (gone()) return null;
    await draw(i); out.drawImage(frame,i%8*w,(i>>3)*hgt,w,hgt);
    if (i%4===3) { said('Printing '+(i+1)+' / 64'); await nextFrame(); }
  }
  if (full) {
    const blob = await new Promise(ok=>sheet.toBlob(ok,'image/png')); if (gone()) return null;
    download(blob,name+'-64.png'); said('64 frames · 384 × 216 · 8 across'); return blob;
  }
  const clip = V.makeObject('CLIP',0,{name:film?'CONTACT PRINT':st.mode,tapePrint:sheet.toDataURL('image/jpeg',.88)}), {print:_,soundtrack:__,to:___,...recipe} = structuredClone(st);
  clip.start.opacity = clip.end.opacity = 100; clip.end.scale = 100; clip.printLab = id; clip.recipe = recipe;
  return clip;
}
if (Store) for (const id of ['filmLab','glitchLab']) Store.screen(id,(what,st)=>print(id,what,st));

function workshop(el,id) {
  let close; const film = id==='filmLab', page = Store.page(id,{moved:st=>{ if (!close?.(st)) open(st); }});
  // (what is in hand, until something is chosen: the scene the video page has, and the one after)
  function first() {
    const st = page.now(); if (Store.raw(id)) return st; const n = root.S88Video.project().scenes.length, i = Math.min(n,(root.S88SplHome?.ui.vid_sel_scene||0)+1);
    st.layers[0].source = String(i); st.layers[1].source = String(i%n+1); st.to = i; return st;
  }
  function open(st = first()) { close?.(); el.replaceChildren(); close = bench(el,film,id,page,st); }
  open();
  return ()=>{close();page.stop();};
}
/** the page over one state; gives back a function: with nothing, it shuts; with a state, true when it has taken it in */
function bench(el, film, id, page, st) {
  const from = reader(st), {scenes,choices} = from, p = printer(film,()=>st,from);
  const frame = canvas(), g = frame.getContext('2d'), info = h('output',{'aria-live':'polite'});
  frame.className = 'ws-view' + (film ? ' draw' : '');
  if (film) choices.push(['black',S88L10n.t('ui-optical-labs-black-leader-tip')],['clear',S88L10n.t('ui-optical-labs-clear-leader-tip')]);
  let at=0, run=true, pen='SCRATCH', width=3, active=0, stroke=null, busy=false, closed=false, last=0, raf, mine=false;
  /** a control moved: the state here, and by the lab's commands the song's */
  const put = fn => { fn(st); dirty = true; mine = true; try { page.push(st); } finally { mine = false; } };
  const act = (name,args) => { mine = true; try { return page.run(name,args); } finally { mine = false; } };
  function strip(l,j) {
    const set = k => x => put(s=>{s.layers[j][k]=x;});
    return panel('Strip '+(j?'B':'A'),
      pick('Source '+(j?'B':'A'),choices,l.source,set('source')),
      range('Frames',1,64,l.length,set('length')),range('Slip',-16,16,l.shift,set('shift')),
      range('Exposure',0,100,l.exposure,set('exposure')),range('Registration',-28,28,l.x,set('x')));
  }
  const play=button(msg('optical-labs-pause'),()=>playing(!run)), scrub=range(msg('optical-labs-print-frame'),0,63,0,seek,1,v=>msg('optical-labs-frame-of',{index:v+1,count:64}));
  let track=Takes.named(st.soundtrack),ac,voice,epoch;
  const duration=()=>track.data.length/48000;
  function playing(on) {
    voice?.stop(); voice=null;
    run=on; play.textContent=on?msg('optical-labs-pause'):msg('optical-labs-run');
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
  const soundtrack=pick('Soundtrack',[Lab.SILENT,...Takes.list.map(t=>t.name)].map((n,i)=>[n,i?n:S88L10n.t('ui-optical-labs-projector-only-notice')]),st.soundtrack,name=>{
    put(s=>{s.soundtrack=name;}); track=Takes.named(name);
    at=0;playing(true);
    info.textContent=track?msg('optical-labs-frames-over',{count:64,time:root.S88Units.seconds(duration(),{places:2})}):'';
  });
  function seek(n) { playing(false); at=mod(n,64); }
  const thumbs=Array.from({length:8},(_,i)=>{
    const c=canvas(96,54), label=h('span',{}), b=button('',()=>seek(Math.floor(at/8)*8+i));
    b.append(c,label); return {b,c,label};
  });
  let dirty=true, sheet=-1,shown=-1;
  const mini=canvas();
  function refresh() {
    if (!dirty && sheet===Math.floor(at/8)) return;
    sheet=Math.floor(at/8); dirty=false;
    thumbs.forEach(({c,label},i)=>{
      const n=sheet*8+i;
      if (p.draw(n,mini.getContext('2d'))) c.getContext('2d').drawImage(mini,0,0,96,54);
      else dirty=true;
      label.textContent=String(n+1).padStart(2,'0');
    });
  }
  function loop(t) {
    if (closed || !el.isConnected) return;
    raf=requestAnimationFrame(loop);
    if (busy || (!run && !dirty && shown===at) || (!track && t-last<1000/st.fps)) return;
    last=t;
    if (run) {
      at=track && ac ? mod(Math.floor(64*(ac.currentTime-epoch)/duration()),64) : (at+1)%64;
      if(track && shown===at && !dirty)return;
    }
    refresh(); shown=p.draw(at,g)?at:-1;
    scrub.sees(at);
    thumbs.forEach(({b},i)=>b.setAttribute('aria-pressed',String(i===at%8)));
  }
  const point=e=>{const r=frame.getBoundingClientRect(),[x,y]=p.weave(at,active,st.weave);return [(e.clientX-r.left)*384/r.width-st.layers[active].x-x,(e.clientY-r.top)*216/r.height-y];};
  if (film) {
    // (the stroke is drawn here as it is made, and is the song's when the hand is lifted)
    frame.onpointerdown=e=>{
      if (busy) return;
      frame.setPointerCapture(e.pointerId); playing(false);
      const l=st.layers[active];
      stroke={frame:p.position(l,at),tool:pen,points:[point(e)],width:pen==='PUNCH'?width*4:width};
      l.marks.push(stroke); dirty=true; p.draw(at,g);
    };
    frame.onpointermove=e=>{ if (stroke && pen!=='PUNCH') { stroke.points.push(point(e)); p.draw(at,g); } };
    frame.onlostpointercapture=()=>{ if (!stroke) return; const m=stroke; stroke=null; st.layers[active].marks.pop(); page.push(st); act('mark',{strip:'ab'[active],frame:m.frame+1,tool:m.tool,width,points:m.points}); st=page.now(); dirty=true; };
  }
  async function make(what){
    if (busy) return;
    busy=true; playing(false); mine=true;
    const fields=[...el.querySelectorAll('button,input,select')].filter(x=>!x.disabled), turns=[...el.querySelectorAll('.rg')], C=root.S88C;
    fields.forEach(x=>x.disabled=true); turns.forEach(x=>x.inert=true);
    try {
      page.push(st);
      if (C && C.get(id+'.keep') && what==='clip') { info.textContent=msg('optical-labs-printing',{count:64}); if (await C.exec(id+'.keep',{})===false) throw Error(C.whyNot(id+'.keep')); }
      else { const made=await print(id,what,st,{said:t=>{info.textContent=t;},gone:()=>closed}); if (!made || closed) return; if (what==='clip') root.S88Video.keepClip(st.to-1,made); }
      if (what==='clip') { again(); info.textContent=msg('optical-labs-kept-in',{name:scenes[st.to-1].name}); }
    } catch(e) { info.textContent=e.message; }
    finally { mine=false; shown=-1;busy=false;fields.forEach(x=>x.disabled=false); turns.forEach(x=>x.inert=false); }
  }
  const keep=button(msg('optical-labs-keep-clip'),()=>make('clip'),'hot');
  const screen=h('div',{class:'ws-monitor'},frame,row(play,button('−1',()=>seek(at-1)),button('+1',()=>seek(at+1)),scrub),
    h('div',{class:'ws-frames'},thumbs.map(q=>q.b)),range('Projector, frames a second',1,24,st.fps,x=>put(s=>{s.fps=x;})));
  const tools=film?panel('Emulsion',pick('Work on',[['0','Strip A'],['1','Strip B']],'0',x=>active=+x),
    pick('Tool',Lab.TOOLS.map(x=>[x,x[0]+x.slice(1).toLowerCase()]),pen,x=>pen=x),
    range('Width',1,16,width,x=>width=x),button(msg('optical-labs-undo-stroke'),()=>{ if (act('unmark',{strip:'ab'[active]})!==false) { st=page.now();dirty=true; } }),
    pick(S88L10n.t('ui-optical-labs-print-through-notice'),[['screen',S88L10n.t('ui-optical-labs-double-exposure-tip')],['multiply','Contact'],['difference','Difference'],['lighter',S88L10n.t('ui-optical-labs-add-light-tip')]],st.blend,x=>put(s=>{s.blend=x;})),
    range(S88L10n.t('ui-optical-labs-gate-weave-notice'),0,8,st.weave,x=>put(s=>{s.weave=x;})),h('span',{},msg('optical-labs-draw-on-the-picture-a-scratch'))):
    panel(S88L10n.t('ui-optical-labs-signal-path-notice'),pick('Processor',Lab.FAULTS.map(x=>[x,x[0]+x.slice(1).toLowerCase()]),st.mode,x=>put(s=>{s.mode=x;})),
      pick('Mode',[['1',S88L10n.t('ui-optical-labs-wipe-a-into-b-tip')],['0','Damage A']],String(st.wipe),x=>put(s=>{s.wipe=+x;})),
      ...st.layers.map((l,i)=>pick('Source '+(i?'B':'A'),choices,l.source,x=>put(s=>{s.layers[i].source=x;}))),
      range('Damage',0,100,st.depth,x=>put(s=>{s.depth=x;})),
      range(S88L10n.t('ui-optical-labs-wipe-beats-notice'),.25,8,st.beats,x=>put(s=>{s.beats=x;}),.25),
      button(msg('optical-labs-set-incoming-wipe'),()=>{
        const [a,b]=st.layers.map(l=>+l.source), C=root.S88C;
        if (!(b===a+1) || !st.wipe) { info.textContent=msg('optical-labs-choose-wipe-mode-and-two-consecutive'); return; }
        put(()=>{}); if (C && C.get('glitchLab.setWipe')) C.exec('glitchLab.setWipe',{}); else root.S88Video.wipe(b-1,st.mode,st.beats,st.depth/100);
        info.textContent=msg('optical-labs-wipe-into',{name:scenes[b-1].name});
      }));
  if(Takes.list.length)el.append(row(soundtrack,button(msg('optical-labs-print-movie'),()=>make('movie'),'hot'),h('span',{},msg('optical-labs-one-print-per-loop-print-movie'))));
  const benches=[h('div',{class:'ws-split'},screen,tools)];
  if (film) benches.push(h('div',{class:'ws-split ws-strips'},...st.layers.map(strip)));
  // the prints of this lab in the film, and a new one
  const prints=()=>root.S88Video.project().scenes.flatMap((sc,i)=>sc.objects.flatMap(o=>o.printLab===id && o.recipe ? [{o,i,name:sc.name}] : []));
  const recall=pick(S88L10n.t('ui-optical-labs-reopen-print-notice'),[],'',key=>{
    const q=prints().find(x=>x.o.id===key), was=page.now();
    act('put',{value:q ? {...structuredClone(q.o.recipe),soundtrack:was.soundtrack,to:q.i+1,print:key} : {soundtrack:was.soundtrack,to:was.to}});
    reopen();
  }), again=()=>recall.querySelector('select').replaceChildren(new Option(S88L10n.t('ui-optical-labs-new-print-notice'),'',false,!st.print),...prints().map(({o,name},k)=>new Option(name+' · '+o.name+' '+(k+1),o.id,false,o.id===st.print)));
  const reopen=()=>{ shut(); el.replaceChildren(); next=bench(el,film,id,page,page.now()); };
  let next=null; again();
  el.append(row(recall,pick('Print to',scenes.map((s,i)=>[String(i+1),(i+1)+' · '+s.name]),String(st.to),x=>put(s=>{s.to=+x;})),keep,button(msg('optical-labs-print-png-sheet'),()=>make('sheet')),info,button(msg('optical-labs-open-video'),()=>location.hash='#/video/'+st.to)),...benches);
  raf=requestAnimationFrame(loop);
  const shut=()=>{closed=true;voice?.stop();voice=null;ac?.close();ac=null;cancelAnimationFrame(raf);};
  return is=>next ? next(is) : is ? mine : (shut(),false);
}
builders.film=el=>workshop(el,'filmLab');
builders.glitch=el=>workshop(el,'glitchLab');
})(window);
