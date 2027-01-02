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
const panel=h('div',{class:'family pl'});
/** @type {Map<number,()=>void>} */
const redraw=new Map();
/** @param {number} i */
function slider(i) {
  const paper=pg.sets(i)[0]?.path[0]==='distributor';
  const host=pg.param(i);
  const q=paper?{...host,min:0,max:100,unit:'%'}:host;
  const label=about.labels?.[pg.program]?.[i] || q.name;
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
  const size=Math.min(8,about.params.length);
  const main=about.id!=='clockwork';
  const list=main?compact():Array.from({length:size},(_,i)=>slider(i));
  // The filter's picture borrows its two sliders. The row takes them back, so all eight show.
  if(main) surface(picture,list);
  const strip=h('div',{class:'strip',role:'group','aria-label':about.name},list);
  panel.replaceChildren(picture,strip);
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
