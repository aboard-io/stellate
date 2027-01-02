// The last eighteen pitches of the desk. Only the page is local. The mixer
// owns the selected strip and slot, and the song owns every setting and seam.
(function (W) {
'use strict';
const msg = W.S88L10n.t, M = W.S88, A = W.S88App, D = W.S88RoomDesk;
/**
 * @typedef {{cell:number,slot:number,x:number,z:number,type:string}} Tile
 * @typedef {{from:Tile,to:Tile,edge?:LabJoin|undefined}} Pair
 * @typedef {(run:TableRunFn,id:string,e:PointerEvent)=>void} Press
 */
/** @type {Record<string,string>} */
const colors = {
  FUZZLAB:'#ff7161', FILTERLAB:'#78baff', FREQLAB:'#9b9aff',
  LIMITLAB:'#ffc24f', DELAYLAB:'#58e3ef', VERBLAB:'#c7a0ff',
  MODLAB:'#62e3ac', PITCHLAB:'#ff87c8', BEATLAB:'#c1e65f'
};
let presetRevision=0;
const modes = ['none','all','lows','highs','loud','quiet','removed','listens'];
const glyphs = ['○','→','◣','◥','▰','▱','⊖','◉'];
/** @type {Record<string, string>} */
const GRID_KEY = {
  join: 'labgrid-join', none: 'labgrid-none', all: 'labgrid-all', lows: 'labgrid-lows',
  highs: 'labgrid-highs', loud: 'labgrid-loud', quiet: 'labgrid-quiet', removed: 'labgrid-removed', listens: 'labgrid-listens',
};
/** @type {Record<string, string>} */
const LAB_TITLE = {
  fuzzlab: 'fuzzlab-title', filterlab: 'filterlab-title', freqlab: 'freqlab-title',
  limitlab: 'limitlab-title', delaylab: 'delaylab-title', verblab: 'verblab-title',
  modlab: 'modlab-title', pitchlab: 'pitchlab-title', beatlab: 'beatlab-title', looplab: 'looplab-title',
};
/** @param {string} id */
const gridName = id => { const k = Object.hasOwn(GRID_KEY, id) ? GRID_KEY[id] : ''; return k ? W.S88L10n.t(k) : id; };
/** @param {string} type */
const title = type => { const k = Object.hasOwn(LAB_TITLE, type.toLowerCase()) ? LAB_TITLE[type.toLowerCase()] : ''; return k ? W.S88L10n.t(k) : type; };
const channel = (s,a) => a.g === -1 ? s.mix : a.g != null ? s.buses?.[a.g]
  : a.pad != null ? s.tracks[a.t]?.kit?.[a.pad]?.strip : s.tracks[a.t];
// Keep the full name in the value readout. The plate has room for a
// single short legend, with the part number already on the scribble strip.
/** @type {Record<string,string>} */
const legends = {
  'Drive weight':'Weight', 'Threshold':'Thresh', 'Threshold offset':msg('desk-legend-thr-trim'),
  'Ratio factor':'Ratio x', 'Time factor':'Time x', 'Dynamic range':'Range',
  'Res offset':msg('desk-legend-res-trim'), 'Time change':msg('desk-legend-time-var'), 'High decay':msg('desk-legend-hi-decay'),
  'Keep slides':'Slides', 'Repeat now':'Repeat', 'Feedback':'Feed',
  'Resonance':'Res', 'Frequency':'Hz'
};
/** @param {string} label */
const short = label => legends[label] || label.replace(/^Interval \d+$/,'Interval').slice(0,9);
/** @param {string} name */
const recallName = name => name.length<=10 ? name :
  name.replace(/ the | a | for /g,' ').replace(/^(.{1,10}) .{1,}$/,'$1').slice(0,10);
/** @param {PointerEvent} e */
const anchorAt = e => {
  const anchor = W.document.createElement('span');
  anchor.getBoundingClientRect = () =>
    new DOMRect(e?.clientX ?? W.innerWidth/2,e?.clientY ?? W.innerHeight/2,1,1);
  return anchor;
};
/** @param {PointerEvent} e @param {(PlainMenuItem & {labIcon?:string,glyph?:string})[]} items */
const menu = (e,items) => {
  const box = W.S88Plain.menu(anchorAt(e),items);
  if (!box) return;
  const actionItems = items.filter(it => it && typeof it === 'object' && !it.head);
  const buttons = box.querySelectorAll('button');
  buttons.forEach((b,i) => {
    b.style.minHeight='44px';
    const item = actionItems[i];
    if (item?.labIcon && W.S88Icons) {
      const ico = W.document.createElement('span');
      ico.className = 'wing-ico';
      ico.setAttribute('aria-hidden','true');
      ico.innerHTML = W.S88Icons.svg(W.S88Icons.effect(item.labIcon).icon,18);
      b.prepend(ico);
    } else if (item?.glyph) {
      const g = W.document.createElement('span');
      g.className = 'wing-glyph';
      g.setAttribute('aria-hidden','true');
      g.textContent = item.glyph;
      b.prepend(g);
    }
  });
  const r=box.getBoundingClientRect();
  if (r.bottom>W.innerHeight-8) box.style.top=Math.max(8,W.innerHeight-r.height-8)+'px';
};
/** @param {number} page */
function wing(p,s,page) {
  const sel = A.U.mix.sel;
  const at = sel?.g === -1 ? { g:-1 } : A.deskSel();
  const strip = channel(s,at) || {};
  const grid = M.gridOf(strip);
  const start = p.controls.length, field = p.wide/2-56, module = field+36;
  const track = at.t==null ? null : s.tracks[at.t];
  const name = at.g===-1 ? msg('daw-master') : strip.name || track?.name || msg('desk-patch');
  const cells = Array.from({ length:15 },(_,cell) => {
    const slot = grid.inserts.findIndex(v => v?.type !== 'OFF' && v?.cell === cell);
    const fx = grid.inserts[slot];
    return { cell,slot,type:fx?.type || '',x:field+10.6*((cell/5|0)-1),z:-2+10.6*(cell%5-2) };
  });
  const labs = M.gridOrder(grid).map(i=>cells[i])
    .filter(/** @returns {q is Tile} */ q=>!!q && !!M.LABS[q.type]);
  const active = labs.find(q=>q.slot===A.U.mix.slot) || labs[0];
  /** @type {Pair[]} */
  const routes = [];
  p.wing = { field,module,labs,active,at,page,cells,routes };
  const wing=p.wing;
  const address = at.g == null ? String(at.t) : at.g < 0 ? 'left' : 'bus'+at.g;
  wing.hot = () => D.level(address);
  /** @param {number} x @param {number} z @param {string} label
   * @param {Press} perform @param {object} [opts] */
  function action(x,z,label,perform,opts={}) {
    p.button(x,z,1.72,D.milk,label,'',{},false,
      { key:'pad.'+x+'.'+z,action:true,span:8,legend:short(label),perform,...opts });
  }
  /** @param {TableRunFn} run @param {number} x */
  const lock = (run,x) => run('room.lock',{slot:p.slot,on:true,pan:x});
  /** @param {TableRunFn} run @param {Tile|null|undefined} q */
  wing.choose = (run,q) => {
    if (q) window.S88C.front({ slot: q.slot });
    lock(run,q ? module : field);
  };
  /** @param {TableRunFn} run @param {number} x @param {number} direction */
  wing.swipe = (run,x,direction) => {
    const i = x===field || !active ? -1 : labs.indexOf(active);
    wing.choose(run,labs[(i+1+direction+labs.length+1)%(labs.length+1)-1]);
  };
  /** @param {TableRunFn} run @param {PointerEvent} e
   * @param {number|undefined} cell @param {boolean} [room] */
  function add(run,e,cell,room=false) {
    menu(e,Object.keys(M.LABS).map(type=>({ label:title(type),labIcon:type,go() {
      if (room) {
        if (run('room.add',{kind:'desk',lab:type})===false) return;
        run('bus.select',{g:W.S88Edits.roomBus(M.song)});
      } else {
        if (run('grid.put',{...at,type,cell})===false) return;
        window.S88C.front({ slot: M.gridOf(channel(M.song,at)).inserts.findIndex(x=>x?.cell===cell) });
      }
      lock(run,module);
    }})));
  }
  /** @param {TableRunFn} run @param {PointerEvent} e @param {number} x */
  wing.menu = (run,e,x) => {
    const room = W.S88Edits.roomBus(M.song);
    const options = [
      {label:msg('desk-lock-field'),go:()=>lock(run,field)},
      ...(active ? [{label:msg('desk-lock-lab',{name:title(active.type)}),go:()=>lock(run,module)}] : []),
      {label:msg('daw-master'),go:()=>{ window.S88C.front({ strip: {g:-1} }); lock(run,field); }},
      {label:room<0 ? msg('desk-add-room') : msg('desk-room-bus'),go:()=>{
        if (room<0) return add(run,e,0,true);
        run('bus.select',{g:room}); lock(run,field);
      }}
    ];
    if (active && x===module) {
      options.push({label:msg('fxface-remove',{name:title(active.type)}),
        go:()=>run('insert.remove',{...at,slot:active.slot})});
    }
    menu(e,options);
  };
  p.plate(field,0,35.8,66,'#464e55');
  p.plate(module,-9.4,35.8,47.2,'#596269');
  p.plate(module,24.1,35.8,19.4,'#434b52');
  for (const q of cells) {
    const filled = q.slot>=0;
    const label = filled ? q.type.replace(/LAB$/,'') : msg('desk-add-lab');
    action(q.x,q.z,label,(run,_id,e)=>{
      if (!filled) return add(run,e,q.cell);
      if (M.LABS[q.type]) wing.choose(run,q);
      else menu(e,['bypass','remove'].map(cmd=>({
        label:cmd==='bypass'?msg('plugins-bypass'):msg('labs-remove'),go:()=>run('insert.'+cmd,{...at,slot:q.slot})
      })));
    },{ tile:q,filled,cap:colors[q.type] || D.milk,value:+(q===active),
      hit:filled ? [2.64,2.64] : [4.1,4.1] });
  }
  // Two diagonal joins can share a single corner.
  /** @type {Map<string,{x:number,z:number,pairs:Pair[]}>} */
  const seams = new Map();
  for (const a of cells) for (const b of cells) {
    if (a.slot<0 || b.slot<0 || a.cell>=b.cell ||
        Math.abs(a.x-b.x)>11 || Math.abs(a.z-b.z)>11) continue;
    const x=(a.x+b.x)/2, z=(a.z+b.z)/2, key=x+','+z;
    if (!seams.has(key)) seams.set(key,{x,z,pairs:[]});
    const edge = grid.joins.find(j=>j.from===a.cell && j.to===b.cell ||
      j.from===b.cell && j.to===a.cell);
    const reverse = edge ? edge.from===b.cell :
      a.cell%5===b.cell%5 && grid.joins.some(j=>j.to===a.cell);
    const pair = { from:reverse?b:a,to:reverse?a:b,edge };
    seams.get(key)?.pairs.push(pair);
    if (edge) routes.push(pair);
  }
  for (const {x,z,pairs} of seams.values()) {
    action(x,z,gridName('join'),(run,_id,e)=>{
      /** @param {Pair} pair */
      function join({from,to,edge}) {
        /** @param {string} kind */
        const set = (kind,flip=false) => run('grid.join',{...at,kind,
          from:(flip?to:from).cell,to:(flip?from:to).cell});
        const label = msg('labgrid-flip',{path:title(from.type)+' → '+title(to.type)});
        menu(e,[{label,glyph:'⇄',go:()=>edge ? set(edge.kind,true) : join({from:to,to:from})},
          ...modes.map((kind,i)=>({label:gridName(kind),glyph:glyphs[i],on:kind===(edge?.kind||'none'),
            go:()=>set(kind)}))]);
      }
      if (pairs.length===1 && pairs[0]) join(pairs[0]);
      else menu(e,pairs.map(pair=>({label:title(pair.from.type)+' → '+title(pair.to.type),go:()=>join(pair)})));
    },{seam:true,filled:pairs.some(q=>q.edge),value:+pairs.some(q=>q.edge),cap:D.green,
      direction:pairs.filter(q=>q.edge)});
  }
  /** @param {number} x @param {string} label @param {Press} go */
  const stripButton = (x,label,go) => action(x,31.8,label,go,
    {strip:true,width:28,legend:label.slice(0,22),hit:[14,2.6]});
  stripButton(field,name+' / '+msg('desk-patch'),(run,_id,e)=>wing.menu(run,e,field));
  if (active && W.S88FxFace && W.S88Labs) {
    moduleFace(p,wing,s,action);
    stripButton(module,title(active.type)+' / '+wing.pageName,
      (run,_id,e)=>wing.menu(run,e,module));
  } else {
    action(module,0,msg('desk-add-lab'),(run,_id,e)=>add(run,e,cells.find(q=>q.slot<0)?.cell),
      {span:14});
    stripButton(module,msg('folder-labs'),(run)=>lock(run,field));
  }
  wing.controls = p.controls.slice(start);
  for (const q of wing.controls) {
    q.wing = true;
    q.hit ||= [2.63,q.travel ? 8.2 : 2.63];
  }
  wing.draw = (P,print,block,pad,updates)=>draw(wing,P,print,block,pad,updates);
}

/** @param {(x:number,z:number,label:string,perform:Press,options?:object)=>void} action */
function moduleFace(p,w,s,action) {
  const {active,at,module:x} = w, {type,slot} = active, args={...at,slot};
  let fx = channel(s,at).inserts[slot];
  const F=W.S88FxFace, sheet=F.sheetOf(fx,s), cap=colors[type];
  const {count,stride,sources,mix,kind}=sheet.lab;
  const values=sheet.params.map((/** @type {{def:number}} */ f,/** @type {number} */ k)=>fx.p[k]??f.def);
  const ctx={sheet,x:()=>fx,full:()=>values,host:{song:()=>s}};
  const field=(/** @type {number} */ k)=>W.S88Labs.field(ctx,k);
  /** @param {number} k @param {number} [v] */
  const value=(k,v)=>F.valueOf(field(k),v??values[k],String);
  const main={name:msg('io-main'),k:0,n:9};
  const pages=[main];
  for (let i=0;i<count;i++) pages.push({name:msg('labs-drive-kind-label',{n:i+1}),k:9+i*stride,n:stride});
  for (let i=0;i<2;i++) pages.push({name:msg('desk-lfos',{first:1+i*2,last:2+i*2}),k:sources+i*6,n:6});
  pages.push({name:msg('tabletop-presets'),k:0,n:0});
  const page=pages[w.page] ?? main;
  w.pageName=page.name;
  w.pages=pages;
  w.cap=W.S88SynthLook.paint(cap);
  const start=p.controls.length;
  for (let i=0;i<page.n;i++) {
    const k=page.k+i, f=field(k), label=f.label||f.id;
    const cx=i===9 ? x+10 : x+10*(i%3-1), z=i===9 ? 19.8 : -13.6+7.3*(i/3|0);
    p.knob(cx,z,1.93,cap,label,'insert.param',{...args,k},values[k],f.def,
      {legend:short(label),span:9.1,format:(/** @type {number} */ v)=>value(k,v),step:.0001});
  }
  if (!page.n) {
    // The shelf can outlive the panel that opened it. Follow immutable song
    // edits, but never recall into a different Lab or wake a discarded page.
    const live=s===M.song;
    const song=()=>live?M.song:s;
    const insert=()=>channel(song(),at)?.inserts?.[slot];
    const inserts=W.S88L?.presets?.inserts;
    const selected=A.U.mix.slot, owner=A.U.mix.sel, track=A.U.track;
    let bank=W.S88Labs.presetBank(type,sheet);
    /** @type {(()=>void)|undefined} */
    let refill;
    W.S88L?.presetsReady?.('inserts')?.then(()=>{
      if(insert()!==fx || w.retired || w.page!==pages.length-1) return;
      if(live && (selected!==A.U.mix.slot || owner!==A.U.mix.sel || track!==A.U.track)) return;
      const fresh=F.sheetOf(fx,song());
      if(fresh.presets.length===sheet.presets.length && inserts===W.S88L?.presets?.inserts) return;
      bank=W.S88Labs.presetBank(type,fresh);
      w.dirty=true;
      presetRevision++;
      refill?.();
    });
    /** @param {LabShelfItem} item */
    const clocks=item=>(item.labClock||[0,0,0,0]).map(v=>at.g==null && at.pad==null?v:v&~56);
    function current() {
      const x=insert();
      if(x?.type!==type) return -1;
      return bank.findIndex(item=>item.mix===x.mix && (item.on==null || item.on===x.on) &&
        item.p.every((v,k)=>v===x.p[k]) && clocks(item).every((v,k)=>v===(x.labClock?.[k]||0)) &&
        (kind!=='space' || (x.ir||'')===(item.ir||'')) &&
        (kind!=='beat' || M.rowsOf(x).every((v,k)=>v===(item.rows?.[k]||''))));
    }
    const name=bank[current()]?.label || page.name;
    w.pageName=name;
    /** @param {LabShelfItem} item @param {TableRunFn} run */
    function apply(item,run) {
      if(insert()?.type!==type || bank[current()]===item) return;
      run('insert.lab',{...args,type,p:item.p,mix:item.mix,labClock:clocks(item),
        ...(item.on!=null && {on:!!item.on}), ...(kind==='space' && {ir:item.ir||''}),
        ...(kind==='beat' && {rows:item.rows||[]})});
    }
    /** @param {TableRunFn} run @param {number} d */
    const step=(run,d)=>{
      const item=W.S88Labs.stepPreset(bank,current(),d);
      if(item) apply(item,run);
    };
    action(x-10,-6.3,msg('labs-prev-preset'),run=>step(run,-1),
      {key:'presets.prev',legend:msg('desk-prev'),span:9.1});
    action(x+10,-6.3,msg('labs-next-preset'),run=>step(run,1),
      {key:'presets.next',legend:msg('desk-next'),span:9.1});
    action(x,-6.3,msg('labs-preset')+' · '+name,(run,_id,e)=>{
      const opener=W.document.activeElement;
      const proxy=opener?.getAttribute?.('data-rh-id');
      let folder='all';
      const shelf=W.S88Plain.h('div',{class:'lab-shelf'});
      const fill=()=>W.S88Labs.presetShelf({sheet,shelf,bank,folder,select:key=>{folder=key;},nice:String,bpm:()=>song().bpm,
        recall(item) { W.S88Plain.closeMenu(); apply(item,run); },
        showPreset() {
          const match=current();
          bank.forEach((item,i)=>{
            item.card?.classList.toggle('active',i===match);
            item.card?.setAttribute('aria-pressed',String(i===match));
          });
        }
      });
      fill();
      const box=W.S88Plain.menu(anchorAt(e),[shelf],{
        cls:'ff-lab desk-presets',label:msg('desk-all-presets'),role:'dialog',
        closed:()=>{refill=undefined;},
        returnFocus() {
          const target=proxy?W.document.querySelector('[data-rh-id="'+CSS.escape(proxy)+'"]'):opener;
          if(target && 'focus' in target && typeof target.focus==='function') target.focus({preventScroll:true});
        }
      });
      refill=()=>{
        if(!box || !shelf.isConnected) return;
        const held=W.document.activeElement;
        const focused=held && shelf.contains(held);
        const card=held?.classList.contains('lab-pick-btn') && held.getAttribute('aria-label');
        const tab=held?.getAttribute('aria-pressed')!=null && held.getAttribute('data-folder');
        const scroll=shelf.scrollTop;
        fill();
        shelf.scrollTop=scroll;
        const rect=box.getBoundingClientRect();
        box.style.top=Math.max(8,Math.min(rect.top,W.innerHeight-rect.height-8))+'px';
        if(focused) {
          const target=card?bank.find(item=>item.label===card)?.card:
            [...shelf.querySelectorAll('button')].find(b=>b.dataset.folder===tab);
          (target || shelf.querySelector('button[aria-pressed=true]') || shelf.querySelector('button'))?.focus();
        }
      };
    },{key:'presets.all',legend:recallName(name),span:9.1});
  }
  p.button(x-10,8.5,1.7,cap,msg('desk-power'),'insert.bypass',args,fx.on!==0,{icon:'power',bare:true});
  const power=p.controls.at(-1);
  p.knob(x,8.5,1.93,cap,msg('desk-mix'),'insert.mix',args,fx.mix,mix,{unit:'%',step:1,span:7});
  action(x+10,8.5,msg('seq-page'),()=>{w.page=(w.page+1)%pages.length;w.dirty=true;});
  const master=at.g===-1, prefix=at.g!=null?'bus':at.pad!=null?'pad':'track';
  p.fader(x-10,22.8,cap,master?'song.master':prefix+'.level',master?{}:at,
    master?s.master:channel(s,at)?.level,master?85:at.g!=null?100:80);
  const fader=p.controls.at(-1);
  fader.hit=[2.63,7.7];
  if (prefix==='pad') fader.step=1;
  p.bars.push({x:x-5,z:22.8,w:.85,h:13,hot:w.hot});
  action(x+2,19.8,msg('desk-patch'),run=>w.choose(run,null),{icon:'grid',bare:true});
  const controls=p.controls.slice(start);
  const place=F.meterPlace({at:args});
  const face={sheet,p:ctx.full,value,place,selected:()=>w.page<=count?Math.max(0,w.page-1):0,
    rows:()=>M.rowsOf(fx),bpm:()=>s.bpm,bar:()=>s.meter?.[0]||4};
  w.screen=screen(w,W.S88Labs.shape(face),kind,values,sheet);
  w.place=place;
  const meterId=at.t ?? (at.g<0 ? -1-M.MAX_BUSES : -1-at.g);
  function readRow() {
    const rows=place && M.status?.mix?.insertNow;
    if (!rows) return;
    for (let i=0;i<rows.length;i++) {
      const row=rows[i];
      if (row[0]===meterId && row[1]===slot) return row;
    }
  }
  w.refresh=(song,live,changed)=>{
    if (changed) {
      const next=channel(song,at)?.inserts?.[slot];
      if (!next || next.type!==type) return;
      if (!page.n && fx!==next) w.dirty=true;
      if (fx!==next || s.bpm!==song.bpm) w.screen.dirty=true;
      fx=next; s=song;
    }
    const row=live && readRow();
    w.row=row;
    const dim=!(power.live??power.value);
    w.dim=dim;
    for (const q of controls) {
      q.dim=dim;
      const k=q.args.k;
      if (row && !dim) {
        if (k!=null) q.live=W.S88Labs.position(sheet,row,k)??q.live;
        else if (q.command==='insert.mix') q.live??=row[2];
      }
    }
    if (changed) {
      for (let k=0;k<values.length;k++) values[k]=fx.p[k]??sheet.params[k].def;
      // A change of part can rename its other knobs.
      if (w.page>0 && w.page<=count) for (const q of controls) {
        const k=q.args.k;
        if (k!=null && q.label!==(field(k).label||field(k).id)) w.dirty=true;
      }
    }
  };
}

// Test the glass in clip space before asking the Lab face for its plot.
// The desk matrix already includes the camera's floating origin.
function visible(P,x) {
  const v=P.room?.state.vp, m=P.M;
  if (!v || !m) return true;
  let sides=31;
  for (let i=0;i<4;i++) {
    const u=x+(i&1?14:-14), z=i&2?-17.3:-28.9;
    const h=79.6-.14944*z, d=.98877*z;
    const a=m[0]*u+m[4]*h+m[8]*d+m[12];
    const b=m[1]*u+m[5]*h+m[9]*d+m[13];
    const c=m[2]*u+m[6]*h+m[10]*d+m[14];
    const X=v[0]*a+v[4]*b+v[8]*c+v[12];
    const Y=v[1]*a+v[5]*b+v[9]*c+v[13];
    const Z=v[3]*a+v[7]*b+v[11]*c+v[15];
    sides &= (X < -Z ? 1:0)|(X>Z ? 2:0)|(Y < -Z ? 4:0)|(Y>Z ? 8:0)|(Z<=0 ? 16:0);
  }
  return !sides;
}

// Use the face's native paths. The fixed stroke buffer shares a draw with
// the rest of the console. Never tessellate a new face for a meter tick.
function screen(w,shape,kind,values,shapeSheet) {
  const x=w.module, height=.64;
  let last=-Infinity;
  // The lower ribbon is the Lab's mechanism. Its quads reuse the same
  // stroke storage as the plot, even as the engine moves the controls.
  const points = new Float32Array(2048*32);
  let strokes=points;
  let used=0, base=0, phase=0;
  /** @param {number} u @param {number} v @param {number} width @param {number} depth */
  function light(u,v,width,depth) {
    for (let j=0;j<4;j++) {
      points[used]=x+u+(j&1 ? width : -width)/2;
      points[used+1]=height;
      points[used+4]=1;
      points[used+2]=-19.8+v+(j&2 ? depth : -depth)/2;
      used+=8;
    }
  }
  function mechanism() {
    const v=w.signal;
    if (!v) return;
    // Mark live offsets of the four main knobs above the mechanism.
    for (let k=0;k<4;k++) {
      const now=w.row && W.S88Labs.position(shapeSheet,w.row,k);
      if (now!=null && Math.abs(now-values[k])>.02)
        light(24*(now*.01-.5),-6.2+k*1.35,.42,.42);
    }
    const head=(W.S88Labs.position(shapeSheet,w.row,0)??values[0])*.01;
    if (kind==='delay' || kind==='pitch' || kind==='modulation') {
      for (let i=0;i<2;i++) for (let j=0;j<3;j++) {
        const a=phase*(i?-1:1)+j*2.0944;
        light((i?9:-9)+Math.cos(a)*1.1,Math.sin(a)*.75,.44,.38);
      }
    } else if (kind==='dynamics') {
      light(-11+22*v,0,.36,1.8);
    } else {
      for (let j=0;j<16;j++) {
        const u=(j+.5)/16;
        const level=kind==='beat' ? +(j===Math.floor(phase*3)%16)
          : kind==='drive' ? +(u<v)
          : kind==='filter' ? 1/(1+Math.exp(20*(u-head)))
          : .5+.5*Math.sin(phase+j*(kind==='space'?.5:1.7));
        light(24*(u-.5),0,.8,.16+1.4*v*level);
      }
    }
  }
  const trace={
    /** @type {{write:(p:Float32Array)=>void}|null} */
    buffer:null,
    id:'wing.trace.'+x,
    dirty:true,
    mesh() {
      const a=W.S88SynthParts.print();
      for (let i=0;i<2048;i++) a.rect(x,-23.1,0,0,height);
      return Object.assign(a,{strokes:true,used:0});
    },
    plot() {
      const a=W.S88SynthParts.print();
      /** @param {number} v */
      const X=v=>x+27*(Math.min(1,Math.max(0,v/460))-.5);
      /** @param {number} v */
      const Z=v=>-24.0+7.2*(Math.min(1,Math.max(0,v/230))-.5);
      const html=shape.look(460,230,'').html;
      for (const [,tag,attrs] of html.matchAll(/<(path|circle|rect)\b([^>]*)>/g)) {
        const q=Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>m.slice(1)));
        if (+q.opacity<.35 || /fs-(grid|floor|note)/.test(q.class)) continue;
        if (tag==='rect') a.rect(X(+q.x+q.width/2),Z(+q.y+q.height/2),
          +q.width*27/460,+q.height*7.2/230,height);
        if (tag==='circle') a.rect(X(q.cx),Z(q.cy),.38,.38,height);
        if (!q.d) continue;
        let u=0,v=0;
        for (const [,op,r,t] of q.d.matchAll(/([MLHhVv])\s*(-?[\d.]+)(?:[ ,]+(-?[\d.]+))?/g)) {
          const b=op==='h'?u+(+r):/[vV]/.test(op)?u:+r;
          const c=op==='v'?v+(+r):op==='V'?+r:t==null?v:+t;
          if (op!=='M') a.line(X(u),Z(v),X(b),Z(c),q.class?.includes('fs-out')?.21:.11,height);
          u=b; v=c;
        }
      }
      return a.v;
    }
  };
  /** @param {StandDrawPen} P @param {number} secs @param {boolean} still */
  w.tick=(P,secs,still)=>{
    if (!trace.buffer || secs>=last && secs-last<.05-1e-6 || !visible(P,x)) return;
    const dt=Math.min(.1,Math.max(0,secs-last));
    last=secs;
    const signal=still || w.dim ? 0 : w.meter ?? w.hot();
    if (!trace.dirty && !signal && !w.signal) return;
    w.signal=signal;
    if (trace.dirty) {
      const plot=trace.plot();
      base=Math.min(points.length-32*20,plot.length);
      for (let i=0;i<base;i++) points[i]=plot[i];
      strokes=points.subarray(0,base+20*32);
      trace.dirty=false;
    }
    const old=used;
    used=base;
    if (signal) phase+=dt*(1+values[0]*.06);
    mechanism();
    if (used<old) points.fill(0,used,old);
    trace.buffer.write(strokes);
  };
  return trace;
}

function draw(w,P,print,block,pad,updates) {
  const black=[.005,.009,.012], rim=[.047,.057,.063], off=[.024,.04,.043];
  const x=w.module, trace=w.screen;
  // Links sit on top of the rubber lips, underneath the seam key.
  for (const {from,to,edge} of w.routes) {
    const dx=to.x-from.x, dz=to.z-from.z, a=-Math.atan2(dx,dz);
    const cap=W.S88SynthLook.paint(colors[from.type]||D.green);
    for (const i of [0,1,2,4,5,6]) {
      const f=.24+i*.087;
      pad(P,cap,from.x+dx*f,.68,from.z+dz*f,.64-i*.064,.66,.2,a);
      const row=P.list?.at(-1);
      if (row && P.retain) updates.push(still=>{
        row[4]=!still && edge.level && w.flow>0 && w.pulse===i ? 1.4 : 0;
      });
    }
  }
  if (!trace) return;
  block(P,black,x,.29,-23.1,29.4,.41,11.6,'rubber',true);
  block(P,off,x,.51,-23.1,28.5,.16,10.8,'lacquer',true);
  for (let i=0;i<w.pages.length;i++) {
    const step=25/w.pages.length;
    pad(P,i===w.page?w.cap:rim,x+(i+.5)*step-12.5,.62,-18.5,step*.7,.42,i===w.page?.6:0);
  }
  print(trace,w.dim?rim:w.cap,{glow:w.dim?0:.4});
  const row=P.list?.at(-1);
  if (!row?.[0]?.write) return;
  trace.buffer=row[0];
  trace.dirty=true;
  // Attach before the first update, including a still frame.
  w.tick({room:P.room,M:w.frame},w.time,w.still);
  updates.push(()=>{
    row[3]=w.dim?rim:w.cap;
    row[4]=w.dim?0:.35+.75*(w.signal||0);
  });
}
W.S88RoomMachine={wing,visible,modes,get presetRevision(){return presetRevision;}};
})(window);
