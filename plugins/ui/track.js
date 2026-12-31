// @needs S88Plain.filterPlot for analog cubic sampler voice drums
// The fixed strip, with destinations and readings supplied by the current sound.
(function (win) {
'use strict';
/** @param {Window} w @returns {w is Window & PlugWindow} */
function ready(w) { return 'S88Page' in w; }
if (!ready(win)) throw Error('Missing shell');
const root=win;
const pg=root.S88Page, {h}=root.S88Plain, about=pg.about;
const msg=root.S88L10n.t;
const grid=about.id==='effects-grid';
const panel=h('div',{class:'family pl'});
/** @type {Map<number,()=>void>} */
const redraw=new Map();
/** @param {number} i */
function slider(i) {
  const paper=pg.sets(i)[0]?.path[0]==='distributor';
  const host=pg.param(i);
  const id=Number(host.sets[0]?.path[3]);
  const slot=grid?pg.song.tracks[0].inserts.find((x,j)=>(x.slotId??j)===id):null;
  const detail=slot && about.sheet.effects?.[slot.type]?.find(x=>x.slot===host.slot);
  const q=detail || (paper?{...host,min:0,max:100,unit:'%'}:host);
  const label=grid?q.name:about.labels?.[pg.program]?.[i] || q.name;
  const input=document.createElement('input'), value=document.createElement('input');
  input.type='range'; input.min='0'; input.max='1000'; input.step='1';
  value.type='number'; value.min=String(q.min); value.max=String(q.max); value.step='0.01';
  input.setAttribute('aria-label',label);
  value.setAttribute('aria-label',msg('plugin-control-value',{label}));
  const draw=()=>{
    const x=Number(pg.p[i]);
    input.value=String(Math.round(x*1000));
    input.setAttribute('aria-valuetext',root.S88PluginMoves.text(q,x));
    value.value=String(Math.round(root.S88PluginMoves.real(q,x)*100)/100);
  };
  redraw.set(i,draw); draw();
  input.oninput=()=>pg.turn(i,root.S88PluginMoves.snap(q,Number(input.value)/1000));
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
    const move=pg.sets(i)[0];
    const label=move?.label || about.labels?.[pg.program]?.[i] || q.name;
    const spec=controls[i], b=spec?.binding;
    const native=b && label===spec?.name && !spec?.reason && move?.path[0]==='tracks' && move.path[2]!=='pan'?b:null;
    const field=move?.path.at(-1);
    const cents=field==='fine' || field==='singFine' || field==='tuningCents';
    const physical=cents || field==='pan' || field==='vowel' || field==='gain';
    const timed=move?.path.at(-2)==='env' && field!=='s';
    const choices=move?.choices;
    // A taper changes the distance between readings. Keep the thumb
    // on the host position and use its inverse for typing and reset.
    const V=root.S88PluginMoves;
    const curved=move && !choices && (move.t.length>2 || timed);
    const min=choices?0:physical || curved?Number(move?.t[0]):native?.min ?? q.min;
    const max=choices?choices.length-1:physical || curved?Number(move?.t.at(-1)):native?.max ?? q.max;
    /** @param {number} x */
    const to=x=>choices?Math.round(x*max):curved?Number(V.value(q,move,x)):min+x*(max-min);
    /** @param {number} v */
    const from=v=>curved?V.where(q,move,v):(v-min)/(max-min);
    const value=()=>to(Number(pg.p[i]));
    const el=root.S88Controls.control({id:'p'+i,k:label.toLowerCase(),label,about:label,
      min,max,step:choices?1:0.1,marks:choices?.map((s,n)=>[n,s])??[],
      ...(curved?{curve:{from,to}}:{}),
      def:to(Number(pg.first?.[i]??pg.p[i])),value:value(),shape:'slider',
      format:v=>choices?choices[Math.round(v)]||label:timed?Math.round(v)+' ms':
        physical?v.toFixed(1)+(cents?' ct':field==='gain'?' dB':''):
        native && min===native.min && max===native.max?kit.formatControlValue(native,Math.round(v)):
        min<0?String(Math.round(v)):pg.text(i,(v-min)/(max-min)),
      set:v=>pg.turn(i,from(v))});
    el.param=i;
    if (field!=null) el.dataset.param=String(field);
    redraw.set(i,()=>el.sees?.(value()));
    return el;
  });
  return list;
}

/** @param {HTMLElement} art @param {HTMLElement[]} list */
function surface(art,list) {
  const tr=pg.song.tracks[0], p=tr.patch, pictures=root.S88SurfacePictures;
  const source=root.S88.layers(p)[0];
  const id=about.info[pg.program]?.body;
  const photo=about.id==='model' && root.S88ModelPictures.photo(id?{instrument:id}:source,p);
  panel.classList.toggle('has-body',!!photo);
  if(photo) {
    art.replaceChildren(root.S88ModelPictures.portrait(photo,about.presets[pg.program] || about.name,list));
    return;
  }
  const model=about.id==='model' && source && pictures.modelPic(source,p);
  if(model) { art.replaceChildren(model); return; }
  const fields=list.map((_,i)=>pg.sets(i)[0]?.path.at(-1));
  const x=fields.indexOf('pos');
  if(about.id==='cubic' && x>=0) {
    const axes=['pos','posY','posZ'].map(k=>fields.indexOf(k));
    const point=()=>axes.map(k=>k<0?0:Math.round(127*Number(pg.p[k])));
    const cube=root.S88Controls.cube({id:'wave',label:msg('plugin-cube'),color:about.accent,point:point(),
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
      {label:msg('plugin-filter'),keys:['cut','res'],lines:true,color:about.accent,flip:()=>cut.focus()},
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
  const picture=h('div',{class:'sound-art'},info?.picture?h('img',{src:info.picture,alt:'',loading:'lazy'}):null,
    h('strong',null,info?.group));
  const size=grid?tr.inserts.length*9:Math.min(8,about.params.length);
  const main=!grid && about.id!=='clockwork';
  const list=main?compact():grid?tr.inserts.flatMap((x,i)=>{
    x.slotId??=i;
    const start=x.slotId*9;
    return Array.from({length:9},(_,j)=>slider(start+j));
  }):Array.from({length:size},(_,i)=>slider(i));
  // The filter's picture borrows its two sliders. The row takes them back, so all eight show.
  if(main) surface(picture,list);
  const strip=h('div',{class:'strip',role:'group','aria-label':about.name},list);
  panel.replaceChildren(picture,strip);
  if(grid) {
    /** @param {string} type @param {number} k */
    const detailAddress=(type,k)=>type==='LOOPLAB' && k<52 || type==='FUZZLAB' && k===157 || type==='DELAYLAB' && k>=213 && k<229;
    const select=document.createElement('select');
    select.setAttribute('aria-label',msg('plugin-add-effect'));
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
    // Read the old slots by identity, including changes received while
    // the menu was open. A newly inserted slot has no previous controls.
    const original=new Set(tr.inserts);
    const apply=()=>{
      for(const x of tr.inserts) if(original.has(x)) {
        const id=x.slotId??0;
        for(const [i,q] of about.params.entries()) {
          if(q.sets[0]?.path[3]!==id) continue;
          const k=q.slot??-1;
          const d=about.sheet.effects?.[x.type]?.find(v=>v.slot===k) || q;
          if(k>=6 && k!==8 && !detailAddress(x.type,k)) continue;
          const move=d.sets[0], v=Number(pg.p[i]);
          if(!move) continue;
          if(k<0) {
            if(i%9===0) x.mix=100*v;
            else x.on=Number(v>=.5);
          } else if(x.p[k]!=null && Math.abs(V.where(d,move,x.p[k])-v)>1e-6)
            x.p[k]=Number(V.value(d,move,v));
        }
      }
      pg.replace(pg.song,{});
    };
    const button=(/** @type {string} */ name,/** @type {()=>void} */ run)=>h('button',{type:'button',onclick:run},name);
    route.append(select,button(msg('plugin-add'),async()=>{
      if(tr.inserts.length>=15) return;
      const lines=(await (await fetch('bank.txt')).text()).trim().split('\n');
      const x=JSON.parse(lines[Number(select.value)]||'{}').song.tracks[0].inserts[0];
      let cell=0;
      while(cells.has(cell)) ++cell;
      x.cell=cell;
      let id=0;
      while(tr.inserts.some(slot=>slot.slotId===id)) ++id;
      x.slotId=id;
      tr.inserts.push(x);
      apply();
    }),button(msg('plugin-series'),()=>{delete tr.joins; apply();}),
    button(msg('plugin-parallel'),()=>{tr.joins=[]; apply();}));
    const links=h('div',{class:'links'});
    const ends=[msg('plugin-from'),msg('plugin-to')].map(name=>{
      const menu=document.createElement('select');
      menu.setAttribute('aria-label',name);
      tr.inserts.forEach((x,i)=>menu.add(new Option(String(i+1),String(x.cell))));
      return menu;
    });
    const status=h('span',{role:'status'});
    const kind=document.createElement('select');
    kind.setAttribute('aria-label',msg('plugin-join-kind'));
    for(const [key,name] of [['all',msg('plugin-all')],['lows',msg('plugin-lows')],['highs',msg('plugin-highs')],
      ['loud',msg('plugin-louder')],['quiet',msg('plugin-quiet')],['removed',msg('plugin-removed')],['listens',msg('plugin-listens')]])
      kind.add(new Option(name,key));
    links.append(...ends,kind,button(msg('plugin-join'),()=>{
      const from=Number(ends[0]?.value),to=Number(ends[1]?.value);
      const joins=tr.joins||[];
      const seen=new Set([to]);
      for(let i=0;i<tr.inserts.length;++i)
        for(const j of joins) if(seen.has(j.from)) seen.add(j.to);
      if(seen.has(from)||joins.some(j=>j.from===from && j.to===to) ||
          Math.abs(from%5-to%5)>1 || Math.abs(Math.floor(from/5)-Math.floor(to/5))>1) {
        status.textContent=msg('plugin-cycle');
        return;
      }
      tr.joins=[...joins,{from,to,level:100,kind:kind.value,split:50}];
      apply();
    }),status);
    const number=(/** @type {number} */ cell)=>tr.inserts.findIndex(x=>x.cell===cell)+1;
    for(const j of tr.joins || []) links.append(button(number(j.from)+' → '+number(j.to)+' · '+j.kind+' ×',()=>{
      tr.joins=(tr.joins||[]).filter(other=>other!==j); apply();
    }));
    picture.replaceChildren(links);
    for(const [i,x] of tr.inserts.entries()) {
      const row=strip.children[i*10];
      if(!row) continue;
      if(x.type==='DELAYLAB' && x.p.length===213) x.p.push(...Array(16).fill(0));
      const more=h('details',null,h('summary',null,msg('plugin-more')));
      for(const q of about.sheet.effects?.[x.type] || []) {
        const k=q.slot, move=q.sets[0];
        if(k==null || k<6 || k===8 || !move || x.p[k]==null) continue;
        if(detailAddress(x.type,k)) {
          const index=about.params.findIndex(v=>v.slot===k && v.sets[0]?.path[3]===x.slotId);
          if(index>=0) more.append(slider(index));
          continue;
        }
        const input=document.createElement('input'), read=h('span');
        input.type='range'; input.min='0'; input.max='1000';
        input.setAttribute('aria-label',q.name);
        input.value=String(V.where(q,move,x.p[k])*1000);
        const draw=()=>{read.textContent=V.text(q,Number(input.value)/1000);};
        input.oninput=draw; draw();
        input.onchange=()=>{x.p[k]=Number(V.value(q,move,Number(input.value)/1000));apply();};
        more.append(h('label',{class:'fader'},h('b',null,q.name),input,read));
      }
      const move=(/** @type {number} */ to)=>{
        if(to<0 || to>=tr.inserts.length) return;
        tr.inserts.splice(i,1);
        tr.inserts.splice(to,0,x);
        apply();
      };
      strip.insertBefore(h('div',{class:'slot-title'},h('b',null,Number(x.slotId)+1+' · '+x.type),
        button('↑',()=>move(i-1)),button('↓',()=>move(i+1)),button(msg('plugin-delete'),()=>{
          if(tr.inserts.length===1) return;
          tr.inserts.splice(i,1);
          if(tr.joins) tr.joins=tr.joins.filter(j=>j.to!==x.cell && j.from!==x.cell);
          apply();
        }),more),row);
    }
    panel.prepend(route);
    return;
  }
  if(tr.mode===3) picture.replaceChildren(...(tr.kit || []).map((pad,i)=>{
    const b=h('button',{type:'button'},pad.name || String(i+1));
    b.onpointerdown=e=>{
      if(e.button) return;
      if(e.isTrusted) b.setPointerCapture(e.pointerId);
      const r=b.getBoundingClientRect();
      pg.note(36+i,e.clientY-r.top<r.height/3?124:100);
    };
    b.onlostpointercapture=()=>pg.note(36+i,0);
    b.onkeydown=e=>{if(!e.repeat && [' ','Enter'].includes(e.key)) pg.note(36+i,100);};
    b.onkeyup=()=>pg.note(36+i,0);
    return b;
  }));
  if(tr.mode===3) picture.classList.add('pads');
  if(about.params.length>size) {
    const more=h('details',null,h('summary',null,msg('plugin-more')));
    about.params.forEach((q,i)=>{
      if(q.key?.startsWith('pad') && !tr.kit?.[Number(q.key.match(/\d+/)?.[0])-1]) return;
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
