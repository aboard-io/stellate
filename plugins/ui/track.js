// The fixed strip, with destinations and readings supplied by the current sound.
(function (win) {
'use strict';
/** @param {Window} w @returns {w is Window & PlugWindow} */
function ready(w) { return 'S88Page' in w; }
if (!ready(win)) throw Error('Missing shell');
const root=win;
const pg=root.S88Page, {h}=root.S88Plain, about=pg.about;
const grid=about.id==='effects-grid';
const panel=h('div',{class:'family pl'});
/** @type {Map<number,()=>void>} */
const redraw=new Map();
/** @param {number} i */
function slider(i) {
  const paper=pg.sets(i)[0]?.path[0]==='distributor';
  const q=paper?{...pg.param(i),min:0,max:100,unit:'%'}:pg.param(i), slot=pg.song.tracks[0].inserts[Math.floor(i/9)];
  const label=grid ? about.sheet.effects?.[slot?.type || '']?.find(x=>x.slot===q.slot)?.name || q.name
    : about.labels?.[pg.program]?.[i] || q.name;
  const input=document.createElement('input'), value=document.createElement('input');
  input.type='range'; input.min='0'; input.max='1000'; input.step=q.names?'1000':'1';
  value.type='number'; value.min=String(q.min); value.max=String(q.max); value.step='0.01';
  input.setAttribute('aria-label',label);
  value.setAttribute('aria-label',label+' value');
  const draw=()=>{
    const x=Number(pg.p[i]);
    input.value=String(Math.round(x*1000));
    input.setAttribute('aria-valuetext',root.S88PluginMoves.text(q,x));
    value.value=String(Math.round(root.S88PluginMoves.real(q,x)*100)/100);
  };
  redraw.set(i,draw); draw();
  input.oninput=()=>pg.turn(i,Number(input.value)/1000);
  value.onchange=()=>pg.turn(i,root.S88PluginMoves.norm(q,Number(value.value)));
  const el=h('div',{class:'fader'},h('b',null,label),input,value);
  el.param=i;
  return el;
}
// The compact device uses the native binding's range for typing, keyboard
// steps and units. Only the host boundary speaks normalized values.
function compact() {
  const tr=pg.song.tracks[0], kit=root.S88InstrumentKit;
  const patch=tr.mode===3 && tr.kit?.[0]?{kit:[tr.kit[0]]}:tr.patch;
  const controls=kit.instrumentPanel(patch);
  const list=about.params.slice(0,8).map((q,i)=>{
    const label=about.labels?.[pg.program]?.[i] || q.name;
    const spec=controls[i], b=spec?.binding;
    const move=pg.sets(i)[0];
    const native=b && !spec?.reason && move?.path[0]==='tracks' && move.path[2]!=='pan'?b:null;
    const min=native?.min ?? (move?.path[2]==='pan'?-100:q.min);
    const max=native?.max ?? q.max;
    const value=()=>min+Number(pg.p[i])*(max-min);
    const el=root.S88Controls.control({id:'p'+i,k:label.toLowerCase(),label,about:label,
      min,max,step:1,def:native?.def ?? null,value:value(),shape:'slider',
      format:v=>native?kit.formatControlValue(native,Math.round(v)):
        min<0?String(Math.round(v)):pg.text(i,(v-min)/(max-min)),
      set:v=>pg.turn(i,(v-min)/(max-min))});
    el.param=i;
    redraw.set(i,()=>el.sees?.(value()));
    return el;
  });
  return list;
}

/** @param {HTMLElement} art @param {HTMLElement[]} list */
function surface(art,list) {
  const tr=pg.song.tracks[0], p=tr.patch, pictures=root.S88SurfacePictures;
  const source=root.S88.layers(p)[0];
  const model=about.id==='model' && source && pictures.modelPic(source,p);
  if(model) { art.replaceChildren(model); return; }
  const fields=list.map((_,i)=>pg.sets(i)[0]?.path.at(-1));
  const x=fields.indexOf('pos');
  if(about.id==='cubic' && x>=0) {
    const axes=['pos','posY','posZ'].map(k=>fields.indexOf(k));
    const point=()=>axes.map(k=>k<0?0:Math.round(127*Number(pg.p[k])));
    const cube=root.S88Controls.cube({id:'wave',label:'Cube',color:about.accent,point:point(),
      set3:(/** @type {number[]} */ v)=>axes.forEach((k,j)=>{if(k>=0) pg.move(k,Number(v[j])/127);})});
    for(const i of axes) if(i>=0) {
      const draw=redraw.get(i);
      redraw.set(i,()=>{draw?.();cube.to(point());});
    }
    art.replaceChildren(cube);
    return;
  }
  const cut=list[fields.indexOf('cut')],res=list[fields.indexOf('res')];
  const symbol={analog:'OSC',fm:'FM',sampler:'SAMPLE',voice:'VOICE',rack:'RACK'}[about.id];
  const icon=symbol?root.S88Plain.icon('synth:'+symbol,92):null;
  if(cut && p.filter>0) {
    const curve=root.S88Controls.response(res?{cut,res}:{cut},
      {label:'Filter',keys:['cut','res'],lines:true,color:about.accent,flip:()=>cut.focus()},
      ()=>[p.filter,p.fshape]);
    curve.classList.add('tall');
    art.replaceChildren(...(icon?[icon]:[]),curve);
  } else if(icon) {
    art.replaceChildren(icon,pictures.wavePic(tr,about.accent));
  }
}
function opened() {
  const tr=pg.song.tracks[0], info=about.info[pg.program];
  redraw.clear();
  const picture=h('div',{class:'sound-art'},info?.picture?h('img',{src:info.picture,alt:''}):null,
    h('strong',null,info?.group));
  const size=grid?tr.inserts.length*9:Math.min(8,about.params.length);
  const main=!grid && about.id!=='clockwork';
  const list=main?compact():Array.from({length:size},(_,i)=>slider(i));
  const strip=h('div',{class:'strip',role:'group','aria-label':about.name},list);
  if(main) surface(picture,list);
  panel.replaceChildren(picture,strip);
  if(grid) {
    const select=document.createElement('select');
    select.setAttribute('aria-label','Add effect');
    about.presets.forEach((name,i)=>select.add(new Option(name,String(i))));
    const route=h('div',{class:'route'});
    const V=root.S88PluginMoves;
    const cells=new Set(tr.inserts.map(x=>x.cell));
    for(const x of tr.inserts) if(x.cell==null) {
      let cell=0;
      while(cells.has(cell)) ++cell;
      cells.add(cell);
      x.cell=cell;
    }
    const apply=()=>{
      let song=pg.song;
      for(let i=0;i<size;++i) {
        const move=pg.sets(i)[0], q=pg.param(i), v=Number(pg.p[i]);
        if(move && Math.abs(V.stands(q,song,move)-v)>1e-6)
          song=V.put(song,move.path,V.value(q,move,v));
      }
      pg.replace(song,{});
    };
    const button=(/** @type {string} */ name,/** @type {()=>void} */ run)=>h('button',{type:'button',onclick:run},name);
    route.append(select,button('Add',async()=>{
      if(tr.inserts.length>=15) return;
      const lines=(await (await fetch('bank.txt')).text()).trim().split('\n');
      const x=JSON.parse(lines[Number(select.value)]||'{}').song.tracks[0].inserts[0];
      let cell=0;
      while(cells.has(cell)) ++cell;
      x.cell=cell;
      tr.inserts.push(x);
      apply();
    }),button('Series',()=>{delete tr.joins; apply();}),
    button('Parallel',()=>{tr.joins=[]; apply();}));
    const links=h('div',{class:'links'});
    const ends=['From','To'].map(name=>{
      const menu=document.createElement('select');
      menu.setAttribute('aria-label',name);
      tr.inserts.forEach((x,i)=>menu.add(new Option(String(i+1),String(x.cell))));
      return menu;
    });
    const status=h('span',{role:'status'});
    links.append(...ends,button('Join',()=>{
      const from=Number(ends[0]?.value),to=Number(ends[1]?.value);
      const joins=tr.joins||[];
      const seen=new Set([to]);
      for(let i=0;i<tr.inserts.length;++i)
        for(const j of joins) if(seen.has(j.from)) seen.add(j.to);
      if(seen.has(from)||joins.some(j=>j.from===from && j.to===to) ||
          Math.abs(from%5-to%5)>1 || Math.abs(Math.floor(from/5)-Math.floor(to/5))>1) {
        status.textContent='Choose adjacent slots without a cycle.';
        return;
      }
      tr.joins=[...joins,{from,to,level:100,kind:'all',split:50}];
      apply();
    }),status);
    const number=(/** @type {number} */ cell)=>tr.inserts.findIndex(x=>x.cell===cell)+1;
    for(const j of tr.joins || []) links.append(button(number(j.from)+' → '+number(j.to)+' ×',()=>{
      tr.joins=(tr.joins||[]).filter(other=>other!==j); apply();
    }));
    picture.replaceChildren(links);
    for(const [i,x] of tr.inserts.entries()) {
      const row=strip.children[i*10];
      if(!row) continue;
      const more=h('details',null,h('summary',null,'More'));
      for(const q of about.sheet.effects?.[x.type] || []) {
        const k=q.slot, move=q.sets[0];
        if(k==null || k<6 || k===8 || !move || x.p[k]==null) continue;
        const input=document.createElement('input'), read=h('span');
        input.type='range'; input.min='0'; input.max='1000';
        input.setAttribute('aria-label',q.name);
        input.value=String(V.where(q,move,x.p[k])*1000);
        const draw=()=>{read.textContent=V.text(q,Number(input.value)/1000);};
        input.oninput=draw; draw();
        input.onchange=()=>{x.p[k]=Number(V.value(q,move,Number(input.value)/1000));apply();};
        more.append(h('label',{class:'fader'},h('b',null,q.name),input,read));
      }
      strip.insertBefore(h('div',{class:'slot-title'},h('b',null,(i+1)+' · '+x.type),more),row);
    }
    panel.prepend(route);
    return;
  }
  if(tr.mode===3) picture.replaceChildren(...(tr.kit || []).map((pad,i)=>{
    const b=h('button',{type:'button'},pad.name || String(i+1));
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);pg.note(36+i,100);};
    b.onlostpointercapture=()=>pg.note(36+i,0);
    b.onkeydown=e=>{if(!e.repeat && [' ','Enter'].includes(e.key)) pg.note(36+i,100);};
    b.onkeyup=()=>pg.note(36+i,0);
    return b;
  }));
  if(tr.mode===3) picture.classList.add('pads');
  if(about.params.length>size) {
    const more=h('details',null,h('summary',null,'More'));
    about.params.forEach((q,i)=>{
      if(i>=size && (!q.key?.startsWith('model:') || pg.map?.[q.key])) more.append(slider(i));
    });
    panel.append(more);
  }
}
Object.assign(root.S88Face,{
  mount(/** @type {HTMLElement} */ el) { el.append(panel); opened(); },
  opened,moved(/** @type {number} */ i) { redraw.get(i)?.(); }
});
})(window);
