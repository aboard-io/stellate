(function (root) {
'use strict';
let current;
const close=()=>current?.close();
function open(slot,run) {
  close();
  const {S88:M,S88Plain:P,S88VideoPatch:patch,S88VideoScore:score,S88VideoPlay:play}=root;
  const {h,range}=P, W=score.words;
  const thing=()=>patch.find(M.song,slot);
  const monitor=thing().kind==='monitor', title=monitor?W.watch:W.panel;
  const button=(text,onclick,props)=>h('button',{type:'button',onclick,...props},text);
  const dialog=current=h('dialog',{class:'vs-desk','aria-label':title});
  dialog.addEventListener('keydown',e=>{
    if (!(e.metaKey||e.ctrlKey) || e.key.toLowerCase()!=='z' || e.target.tagName==='INPUT') return;
    e.stopPropagation(); e.preventDefault();
    run(e.shiftKey?'edit.redo':'edit.undo');
  });
  const picture=h('canvas',{'aria-label':title}), status=h('span',{role:'status'});
  const strip=h('div',{class:'vs-flow'}), shelf=h('div',{class:'vs-shelf',hidden:true});
  const area=h('div',{class:'vs-area'},strip);
  const transport=button(W.live,()=>run(root.S88App.playing()?'transport.stop':'transport.play'));
  const controls=new Map(), taps=new Map();
  let pending='',last='',seen,layout='',raf,moveKey='',moving=null;
  function act(id,args,merge) {
    const ok=run('videosynth.'+id,{slot,...args},merge);
    status.textContent=ok===false?W.error:'';
    return ok!==false;
  }
  function field(label,value,done) {
    return h('label',{},label,h('input',{value,maxlength:160,onchange:e=>done(e.target.value)}));
  }
  function source(key,value) { act('source',{key,value}); }
  let photos,mine;
  function inputs(p) {
    const clips=M.song.tracks[patch.table(M.song)].host.state.things
      .filter(t=>['camera','kaleidoscope'].includes(t.kind)||(monitor && t.kind==='videosynth'))
      .map(t=>(t.kind==='videosynth'?'synth:':'camera:')+t.slot);
    const clip=p.clip || (monitor?clips.find(c=>c.startsWith('synth:'))||'film':'cat');
    const choose=(key,label)=>h('select',{'aria-label':label,
      onchange:e=>source(key,e.target.value)});
    const films=choose('clip',W.clip);
    for (const v of new Set([clip,'film',...clips,...root.S88VideoEngine.BUILTIN_CLIPS.map(c=>c.id)]))
      films.append(h('option',{value:v},v==='film'?W.film:v));
    mine ||= root.S88Footage.mine().catch(()=>[]);
    mine.then(cards=>{
      for (const c of cards) if ('own:'+c.id!==clip)
        films.append(h('option',{value:'own:'+c.id},c.name));
    });
    const box=h('div',{class:'vs-input'},field(W.clip,clip,v=>source('clip',v)),films);
    if (!monitor) {
      const photo=p.photo||'the-moon.png', images=choose('photo',W.photo);
      images.append(h('option',{value:photo},photo));
      photos ||= root.S88L.fetchJSON('photos/index.json').catch(()=>[]);
      photos.then(items=>{
        for (const item of items||[]) if (item.file!==photo)
          images.append(h('option',{value:item.file},item.name));
      });
      box.append(field(W.photo,photo,v=>source('photo',v)),images,
        field(W.text,p.text||W.message,v=>source('text',v)));
    }
    return box;
  }
  const labelFor=key=>(monitor?score.tube:score.modules.flatMap(q=>q[1])).find(q=>q[0]===key)[1];
  function routes(key) {
    const list=[[W.off,{}],[W.one,{by:'SLOW'}],[W.two,{by:'SECOND'}],
      [W.signal,{by:'LEVEL'}],[W.beat,{by:'BEAT'}],[W.bar,{by:'BAR'}]];
    M.song.tracks.forEach((t,track)=>{
      const name=(track+1)+' '+t.name;
      list.push([W.track+' · '+name,{by:'TRACK',track}],[W.level+' · '+name,{by:'METER',track}],
        [W.pitch+' · '+name,{by:'PITCH',track}]);
      const waves=root.S88Movers?.sound({t:track,pad:-1})?.lfo||t.patch?.lfo||[];
      waves.slice(0,4).forEach((_,lfo)=>list.push([W.lfo+' '+(lfo+1)+' · '+name,{by:'LFO',track,lfo}]));
    });
    for (const l of M.song.automation||[]) if (l.target) list.push([W.line+' · '+l.name,{by:'LINE',lane:l.id}]);
    const now=thing().video?.moves?.[key];
    if (now?.track===-1) list.push([W.room,{by:now.by,track:-1}]);
    const pick=h('select',{'aria-label':W.route},list.map(([name,o],i)=>
      h('option',{value:i,selected:!!o.by && Object.entries(o).every(([k,v])=>now?.[k]===v)},name)));
    let deep=now?.deep??30;
    const write=id=>act('move',{key,deep,...list[pick.selectedIndex][1]},id);
    pick.onchange=()=>write();
    const depth=range({label:W.depth,id:'depth',value:deep,min:-100,max:100,mid:0,
      set:(v,id)=>{deep=v; if (pick.selectedIndex) write(id);}});
    moveKey=key;
    moving?.remove();
    moving=h('div',{class:'vs-route'},h('strong',{},labelFor(key)),pick,depth,
      button(W.close,()=>{moving.remove(); controls.get(moveKey)?.focus();moveKey='';}));
    dialog.insertBefore(moving,area);
    pick.focus();
  }
  function slider([key,label,def,options],p) {
    const step=options?100/(options.length-1):1;
    const format=v=>options?options[Math.round(v/step)]:['RATE','FREQ'].includes(key)?
      String(root.S88Signal.cycles(v)):Math.round(v)+'%';
    const bar=range({label,id:key,min:0,max:100,value:p.set[key],def,step,arrow:step,
      format,set:(v,id)=>act('set',{key,value:Math.min(100,v)},id)});
    controls.set(key,bar);
    if (p.moves?.[key]) bar.classList.add('vs-moving');
    const move=button(p.moves?.[key]?'↝ ✓':'↝',()=>routes(key),
      {'aria-label':W.route+' '+label,title:W.route+' '+label});
    return h('div',{class:'vs-row'},bar,move);
  }
  function connect(socket) {
    if (!patch.accepts(socket,pending)) {status.textContent=W.error;return;}
    act('patch',{socket,from:pending});
    pending='';
    for (const b of strip.querySelectorAll('[data-send]')) b.setAttribute('aria-pressed','false');
    build();
  }
  function ports(name,p) {
    const send=button('● '+name,()=>{
      pending=name;
      status.textContent=name+' →';
      for (const b of strip.querySelectorAll('[data-send]'))
        b.setAttribute('aria-pressed',String(b.dataset.send===name));
    },{'data-send':name,'aria-label':W.output+' '+name});
    const holes=[name,name==='Mix'?'Key':name==='Scan'?'Deflect':''].filter(k=>score.sockets[k]);
    return h('div',{class:'vs-ports'},name!=='Out'&&send,holes.map(k=>{
      const from=p.wire?.[k]||score.sockets[k];
      return button((k===name?'':k+' ')+'◉ '+from,()=>connect(k),
        {'data-socket':k,'aria-label':k+' '+W.wire+' '+from});
    }));
  }
  function build() {
    const x=area.scrollLeft,y=area.scrollTop,p=patch.patch(thing());
    const position=dialog.ownerDocument.activeElement;
    const focus=position?.dataset;
    controls.clear(); taps.clear();
    const modules=monitor?[[W.watch,score.tube]]:score.modules;
    strip.replaceChildren(...modules.map(([name,rows],i)=>{
      const screen=h('canvas',{'aria-label':name});
      taps.set(name,screen);
      return h('section',{},h('h3',{},'0'+(i+1)+'  /  '+name),!monitor&&screen,
        !monitor&&ports(name,p),rows.map(row=>slider(row,p)),!i&&inputs(p));
    }));
    if (focus?.socket) strip.querySelector('[data-socket="'+focus.socket+'"]')?.focus();
    area.scrollLeft=x; area.scrollTop=y; last='';
    layout=signature(p);
    requestAnimationFrame(cords);
  }
  function cords() {
    strip.querySelector('svg')?.remove();
    const ns='http://www.w3.org/2000/svg', ink=document.createElementNS(ns,'svg');
    ink.setAttribute('aria-hidden','true');
    const r=strip.getBoundingClientRect();
    ink.setAttribute('width',r.width); ink.setAttribute('height',r.height);
    const p=thing()?.video;
    for (const b of strip.querySelectorAll('[data-socket]')) {
      const key=b.dataset.socket, from=p?.wire?.[key]||score.sockets[key];
      const a=strip.querySelector('[data-send="'+from+'"]');
      if (!a) continue;
      const start=a.getBoundingClientRect(),end=b.getBoundingClientRect();
      const x=start.left-r.left+12, y=start.top-r.top, u=end.left-r.left+12,v=end.top-r.top;
      const lift=22+Math.abs(x-u)*.022;
      const path=document.createElementNS(ns,'path');
      path.setAttribute('d',`M${x},${y} C${x},${y-lift} ${u},${v-lift} ${u},${v}`);
      ink.append(path);
    }
    strip.append(ink);
  }
  const signature=p=>JSON.stringify([p.wire,p.clip,p.text,p.photo,Object.keys(p.moves||{})]);
  function choose(name,item) {
    if (!act('preset',{name,item})) return;
    moving?.remove(); moving=null; moveKey=''; pending='';
    shelf.hidden=true; area.hidden=false; build();
  }
  async function presets() {
    if (!shelf.hidden) {shelf.hidden=true;area.hidden=false;cords();return;}
    shelf.hidden=false;area.hidden=true;
    const name=h('input',{'aria-label':W.name,placeholder:W.name,maxlength:48});
    const own=h('div',{class:'vs-grid'});
    function refresh() {
      const bank=new Map();
      for (const q of root.S88L.user.videosynth||[]) {
        try { bank.set(q.name,JSON.parse(q.json)); } catch { /* unreadable memory */ }
      }
      for (const q of thing()?.video?.bank||[]) bank.set(q.name,q.item);
      own.replaceChildren(...[...bank].map(([k,v])=>button(k,()=>choose(k,v))));
    }
    const save=button(W.save,async()=>{
      const k=name.value.trim();
      if (!act('keep',{name:k})) return;
      refresh();
      const item=thing().video.bank.find(q=>q.name===k).item;
      await root.S88L.saveUser('videosynth',k,item);
    });
    shelf.replaceChildren(h('h3',{},W.mine),h('div',{class:'vs-save'},name,save),own);
    let folder,grid;
    score.pictures.forEach(([group,title],i)=>{
      if (group!==folder) {
        folder=group; grid=h('div',{class:'vs-grid'});
        shelf.append(h('h3',{},group),grid);
      }
      const tile=h('span',{style:{'background-position':'center '+(100*i/(score.pictures.length-1))+'%'}});
      shelf.lastChild.append(button([tile,title],()=>choose(title)));
    });
    refresh();
    await root.S88L.refreshUser('videosynth'); refresh();
  }
  const header=h('header',{},picture,h('div',{},h('strong',{},title+' · '+slot),
    transport,!monitor&&button(W.presets,presets),button(W.close,close),status));
  dialog.append(header,area,shelf); document.body.append(dialog); dialog.showModal(); build();
  const size=new ResizeObserver(cords); size.observe(strip);
  function loop() {
    if (!dialog.open) return;
    raf=requestAnimationFrame(loop);
    if (document.hidden) return;
    const t=thing();
    if (!t || (monitor?t.kind!=='monitor':t.kind!=='videosynth')) return close();
    const n=play.now(),key=n+'/'+play.revision+'/'+root.S88App.playing()+'/'+shelf.hidden;
    if (seen===M.song && last===key) return;
    if (seen!==M.song) {
      const p=patch.patch(t);
      if (layout!==signature(p)) build();
      for (const [k,e] of controls) if (e.stands()!==p.set[k]) e.sees(p.set[k]);
    }
    seen=M.song;last=key;
    transport.textContent=root.S88App.playing()?W.stop:W.live;
    const result=play.frame(slot,n);
    if (!result) return;
    const moved=play.settings(t,n,()=>{}).set;
    for (const [key,e] of controls) if (t.video?.moves?.[key])
      e.style.setProperty('--moving',moved[key]+'%');
    play.paint(picture,result.stages.Out);
    if (!monitor && !area.hidden) for (const [name,c] of taps) play.paint(c,result.stages[name]);
  }
  dialog.onclose=()=>{
    size.disconnect();cancelAnimationFrame(raf);dialog.remove();
    if (current===dialog) current=null;
    play.release();
  };
  loop();
}
root.S88VideoPanel={open,close,shown:()=>!!current?.open};
})(window);
