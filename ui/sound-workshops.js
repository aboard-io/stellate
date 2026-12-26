// Three benches. What each is set to is the song's (song.labs.radiophonic, chordHarp, graphical), and what it sounds like is worked
// out in ui/os/core/lab-benches.js; the pages here draw them and run their commands (ui/os/app/lab-benches.js).
(function(root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const {builders,h,canvas,row,button,range,pick,panel}=root.S88Workshop;
const Store=root.S88LabStore, B=root.S88LabBenches, Takes=root.S88LabTakes, rate=48000, tau=2*Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const command=id=>{const C=root.S88C;return C&&C.get(id)?C:null;};
/** a page's hold on its bench: st the state in hand, put(fn) a change by the hand, act(name, args) a command, show() drawn again */
function hold(id,show) {
  const o={st:null};
  const page=Store.page(id,{moved:s=>{o.st=s;show();}});
  o.st=page.now();
  o.put=fn=>{fn(o.st);page.push(o.st);};
  o.act=(name,args)=>page.run(name,args);
  o.stop=()=>page.stop();
  return o;
}
function wav(name,data) {
  const format={rate,frames:data.length,bits:16,float:false}, X=root.S88Export;
  const url=URL.createObjectURL(new Blob([X.wavHeader(format),X.encoder(format).write(data,data)],{type:'audio/wav'}));
  h('a',{download:name+'.wav',href:url}).click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
const note=(s,n,v=95,l=2)=>({s,n,l,v,p:100,c:0,r:1,o:0,g:0,a:0});
function pattern(host,name,notes,len) {
  if (!notes.length) {host.toast(msg('sound-workshops-play-some-notes-first'));return;}
  host.commitNotes(name,notes,len,{track:host.melodicTrack()});
}
function scope(c,data,lo=0,hi=1) {
  const g=c.getContext('2d'), w=c.width, height=c.height;
  g.fillStyle='#fff';g.fillRect(0,0,w,height);
  g.fillStyle='#dfe9f7';g.fillRect(lo*w,0,(hi-lo)*w,height);
  g.fillStyle='#3a63cc';
  for(let x=0;x<w;x++) {
    let peak=0;
    for(let i=Math.floor(x*data.length/w);i<(x+1)*data.length/w;i++) peak=Math.max(peak,Math.abs(data[i]));
    const y=clamp(peak,0,1)*height;
    g.fillRect(x,(height-y)/2,1,Math.max(1,y));
  }
}
// Three synchronized decks. In/out marks refer to the original recording,
// so reversing a splice never changes the boundaries of the cut.
builders.radiophonic=(el,host)=>{
  const mixScope=canvas(900,86), info=h('output',{}), cueName=h('input',{class:'p-field','aria-label':msg('sound-workshops-mix-name'),placeholder:msg('sound-workshops-mix-name'),maxLength:36});let closed=false;
  const lab=hold('radiophonic',()=>build()), title=n=>n[0]+n.slice(1).toLowerCase();
  function render(k) {
    const {data,no}=B.mix(lab.st,k);
    if(no){info.textContent=no+'.';return;}
    if(k==null)scope(mixScope,data);
    info.textContent=root.S88Units.seconds(data.length/rate,{places:2});return data;
  }
  const play=k=>{ if(!render(k))return; const C=command('radiophonic.play'); if(C)C.exec('radiophonic.play',k==null?{}:{deck:k+1}); else{B.player.stop();B.player.play(B.mix(lab.st,k).data);} };
  const deck=k=>{
    const d=lab.st.decks[k], view=canvas(360,100), name=h('span',{},title(d.source));
    const HW = root.S88HwControls;
    const picture = h('div', { class: 'ws-cut' }, view);
    const svg = HW.plotLayer(picture, 360, 100);
    const fields = {}, grips = [];
    // The source is unchanged while a splice is being trimmed.
    let sourceDrawn;
    const selection = document.createElementNS(svg.namespaceURI, 'rect');
    selection.setAttribute('height', '100');
    selection.setAttribute('fill', '#3a63cc');
    selection.setAttribute('opacity', '.16');
    svg.append(selection);
    function refresh() {
      const q = lab.st.decks[k];
      if (sourceDrawn !== q.source) {
        scope(view, B.sound(q.source, k).data, 0, 0);
        sourceDrawn = q.source;
      }
      selection.setAttribute('x', String(q.begin * 3.6));
      selection.setAttribute('width', String(Math.max(0, q.end - q.begin) * 3.6));
      for (const key of ['begin', 'end']) {
        fields[key].querySelector('input').value = q[key];
        fields[key].querySelector('output').textContent = q[key];
      }
      for (const place of grips) place();
    }
    const set = (key, again) => v => {
      const q = lab.st.decks[k];
      if (key === 'begin') v = Math.min(v, q.end - 1);
      if (key === 'end') v = Math.max(v, q.begin + 1);
      if (v !== q[key]) lab.put(s => { s.decks[k][key] = v; });
      if (again) refresh();
      render();
    };
    for (const key of ['begin', 'end']) {
      const start = key === 'begin', put = set(key, true);
      fields[key] = range(msg(start ? 'plot-in' : 'plot-out'), start ? 0 : 1, start ? 99 : 100, d[key], put);
      // Opposite ends of the two edges stay reachable for a very short cut.
      grips.push(HW.plotGrip(svg, {
        id: key, name: msg(start ? 'plot-deck-in' : 'plot-deck-out', { index: k + 1 }),
        point: () => [HW.axis(0, 360), start ? 25 : 75],
        bounds: () => start ? [0, d.end - 1] : [d.begin + 1, 100],
        read: () => [lab.st.decks[k][key] / 100],
        write: v => put(Math.round(v * 100)),
        text: () => root.S88Units.percent(lab.st.decks[k][key]),
      }));
    }
    refresh();
    // (a file is a take of its own: any deck can have it)
    const file=h('input',{type:'file',accept:'audio/*','aria-label':msg('sound-workshops-load-deck',{index:k+1}),onchange:async e=>{
      const f=e.target.files[0]; if(!f)return;
      try {
        const buf=await B.player.context().decodeAudioData(await f.arrayBuffer());
        if(closed)return;
        const n=Math.min(rate*30,Math.round(buf.duration*rate));
        const offline=new OfflineAudioContext(1,n,rate), src=offline.createBufferSource();
        src.buffer=buf;src.connect(offline.destination);src.start();
        const take=Takes.keep(f.name+(buf.duration>30?' · first 30 s':''),(await offline.startRendering()).getChannelData(0).slice(),false);
        if(closed)return;
        lab.put(s=>{s.decks[k].source=take.name;});build();
      }catch{info.textContent=msg('sound-workshops-could-not-decode-this-recording');}
    }});
    const names=Store.get('radiophonic').setting(lab.st,(k+1)+'.source').names, source=pick('Deck '+(k+1)+' source',names.map(n=>[n,title(n)]),d.source,v=>{set('source',true)(v);name.textContent=title(v);});
    const rev=button(msg('sound-workshops-reverse'),()=>{const on=lab.st.decks[k].reverse?0:1;set('reverse')(on);rev.setAttribute('aria-pressed',String(!!on));});
    rev.setAttribute('aria-pressed',String(!!d.reverse));
    return panel('Deck '+(k+1),source,name,picture,file,
      fields.begin, fields.end,
      range('Speed',.25,3,d.speed,set('speed'),.05),range('Start, s',0,8,d.start,set('start'),.025),
      range('Copies',1,32,d.count,set('count')),range('Level',0,100,d.level,set('level')),
      row(rev,button(msg('sound-workshops-solo'),()=>play(k))));
  };
  const three=h('div',{class:'ws-three'}), build=()=>{three.replaceChildren(...[0,1,2].map(deck));render();};
  el.append(row(button(msg('sound-workshops-play-mix'),()=>play(),'hot'),button(msg('app-stop'),()=>B.player.stop()),button(msg('sound-workshops-print-wav'),()=>{const data=render();if(data)wav('Radiophonic cue',data);}),info),
    row(cueName,button(msg('sound-workshops-keep-mix'),()=>{
      const data=render(); if(!data)return;
      const C=command('radiophonic.keep'); if(C)C.exec('radiophonic.keep',{name:cueName.value.trim()}); else Takes.keep((cueName.value.trim()||'Workshop')+' · '+(data.length/rate).toFixed(2)+' s',data);
      build();info.textContent=msg('sound-workshops-ready',{name:Takes.list.at(-1).name});
    }),button(msg('sound-workshops-film-lab'),()=>location.hash='#/open/lab/film'),button(msg('sound-workshops-glitch-lab'),()=>location.hash='#/open/lab/glitch'),
      h('span',{},msg('sound-workshops-choose-kept-loops-on-any-deck'))),
    h('span',{},msg('sound-workshops-bbc-radiophonic-workshop-study-a-lift')),
    mixScope,three);
  build();return ()=>{closed=true;B.player.stop();lab.stop();};
};
builders['chord-harp']=(el,host)=>{
  const lab=hold('chordHarp',()=>say()), chords=Object.keys(B.CHORDS);
  const keys=row(),strings=h('div',{class:'ws-strings'}),status=h('output',{});
  let last=-1,held=false;
  const hear=(list,ms,v)=>list.forEach(n=>host.playNote(host.melodicTrack(),n,ms,v));
  const say=()=>{
    const {chord,take,grid}=lab.st; status.textContent=msg('sound-workshops-chord-notes',{chord,count:take.length});
    Array.from(keys.children).forEach((b,k)=>b.setAttribute('aria-pressed',String(chords[k]===chord))); if(gridPick)gridPick.querySelector('select').value=String(grid);
  };
  const play=i=>{
    if(!command('chordHarp.pluck'))hear([B.pitch(lab.st,i)],600,95);
    lab.act('pluck',{value:i+1});
    strings.children[i].animate([{backgroundColor:'#f3d9a8'},{backgroundColor:'#ffffff00'}],420);
  };
  chords.forEach(name=>keys.append(button(name,()=>{
    lab.put(s=>{s.chord=name;}); const C=command('chordHarp.strum'); if(C)C.exec('chordHarp.strum',{}); else hear([0,1,2,3].map(i=>B.pitch(lab.st,i)),700,70); say();
  })));
  for(let i=0;i<16;i++) strings.append(button(String(i+1),e=>{if(e.detail===0)play(i);}));
  function sweep(e) {
    const box=strings.getBoundingClientRect(),to=clamp(Math.floor((e.clientX-box.left)/box.width*16),0,15);
    if(last<0)play(to);
    else for(let i=last;i!==to;){i+=Math.sign(to-i);play(i);}
    last=to;
  }
  strings.onpointerdown=e=>{strings.setPointerCapture(e.pointerId);last=-1;held=true;sweep(e);};
  strings.onpointermove=e=>{if(held)sweep(e);};strings.onlostpointercapture=()=>held=false;
  const gridPick=pick('Grid',[['1','Sixteenths'],['2','Eighths']],String(lab.st.grid),v=>{lab.act('choose',{control:'grid',value:v==='2'?'EIGHTHS':'SIXTEENTHS'});say();});
  say();
  el.append(row(keys,status),strings,row(button(msg('sound-workshops-keep-notes'),()=>{const {take,grid}=lab.st;pattern(host,'CHORD HARP',take.map((n,i)=>note(i*grid,n,95,grid)),take.length*grid);},'hot'),
    button(msg('sound-workshops-clear-take'),()=>{if(lab.st.take.length)lab.act('erase');say();}),gridPick),h('span',{},msg('sound-workshops-choose-a-chord-then-sweep-the')));
  return ()=>lab.stop();
};
function discs(ctx,st,step) {
  for(let k=1;k<=16;k++) {
    const r=8+5*k, a=tau*k*Math.max(0,step)/32, hit=step>=0 && st.columns[Math.floor(step)]>>(k-1)&1;
    ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.strokeStyle=hit?'#b77235':'#396a63';ctx.stroke();
    ctx.beginPath();ctx.arc(r*Math.cos(a),r*Math.sin(a),hit?5:2.5,0,tau);
    ctx.fillStyle=hit?'#ffc555':'#5fa893';ctx.fill();
  }
}
/** the discs turning once round the picture, as a clip that track t's notes light */
function printDiscs(st,t) {
  const sheet=canvas(1536,864),ctx=sheet.getContext('2d');
  ctx.fillStyle='#071819';ctx.fillRect(0,0,1536,864);
  for(let i=0;i<64;i++){
    ctx.save();ctx.translate(i%8*192+96,(i>>3)*108+54);ctx.scale(.56,.56);
    ctx.lineWidth=1.8;discs(ctx,st,i/2);ctx.restore();
  }
  const clip=root.S88VideoEngine.makeObject('CLIP',0,{
    name:'HARMONIC DISCS',blend:'SCREEN',printLab:'graphical',loopBars:2,
    tapePrint:sheet.toDataURL('image/jpeg',.92),
    patch:[{track:t,signal:'FALL',port:'GLOW',amount:65}]
  });
  clip.end.scale=100;
  return clip;
}
builders.graphical=(el,host)=>{
  const c=canvas(960,360),g=c.getContext('2d'),lab=hold('graphical',()=>draw());
  let paint=false,erase=false;
  c.className='ws-view draw';
  function draw(){
    const {columns,tuning}=lab.st, column=B.beat.step;
    g.fillStyle='#fff';g.fillRect(0,0,960,360);
    columns.forEach((marks,x)=>{
      if(column===x){g.fillStyle='#bcd0f2';g.fillRect(x*24,0,24,360);}
      for(let y=0;y<16;y++){
        g.fillStyle=marks>>y&1?'#3a63cc':x%4===0?'#dbe0e0':'#edf0f0';
        g.fillRect(x*24+1,(15-y)*22.5+1,22,20);
      }
    });
    g.save();g.translate(864,180);discs(g,lab.st,column);g.restore();
    toggle.textContent=B.beat.on?msg('app-stop'):msg('app-play'); tune.querySelector('select').value=tuning;
  }
  const cell=e=>{const r=c.getBoundingClientRect();return [Math.floor((e.clientX-r.left)/r.width*40),15-Math.floor((e.clientY-r.top)/r.height*16)];};
  function mark(e){const [x,y]=cell(e);if(x<0||x>31||y<0||y>15)return;lab.put(s=>{s.columns[x]=erase?s.columns[x]&~(1<<y):s.columns[x]|1<<y;});draw();}
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);const [x,y]=cell(e);erase=!!(lab.st.columns[x]>>y&1);paint=true;mark(e);};
  c.onpointermove=e=>{if(paint)mark(e);};c.onlostpointercapture=()=>paint=false;
  const toggle=button(msg('app-play'),()=>{ const what=B.beat.on?'stop':'start', C=command('graphical.play'); if(C)C.exec(B.beat.on?'graphical.stop':'graphical.play',{}); else B.beat[what](); },'hot');
  const tune=pick('Tuning',[['draw','Drawn scale'],['partials','Harmonic series']],lab.st.tuning,x=>lab.put(s=>{s.tuning=x;}));
  const keepDiscs=()=>{
    const C=command('graphical.discs'), t=host.melodicTrack();
    if(C){if(C.exec('graphical.discs',{t})===false)return;} else root.S88Video.keepClip(0,printDiscs(lab.st,t));
    host.toast(msg('sound-workshops-discs-added-to-video-scene-1'));
  };
  el.append(row(toggle,tune,button(msg('sound-workshops-rhythmicon'),()=>lab.act('rhythmicon')),
    button(msg('sound-workshops-clear'),()=>{if(lab.st.columns.some(Boolean))lab.act('wipe');}),button(msg('sound-workshops-keep-discs-in-video'),keepDiscs),button(msg('sound-workshops-keep-notes'),()=>pattern(host,'GRAPHICAL',B.notes(lab.st).map(n=>note(n.s,n.n,n.v,n.l)),32))),c,
    h('span',{},msg('sound-workshops-draw-from-left-to-right-height')));
  B.beat.changed=draw;
  draw();return ()=>{B.beat.changed=null;B.beat.stop();lab.stop();};
};
Store.screen('wav',wav);Store.screen('discs',printDiscs);
})(window);
