// The same face for a Table slot and a temporary probe on the mixer.
(function(/** @type {typeof globalThis} */ root) {
'use strict';
/** @type {HTMLDialogElement | null} */
let current=null;
const close=()=>current?.close();
/** @type {S88BenchPanelApi['open']} */
function open(scope) {
  close();
  const {S88:M,S88Bench:B,S88C:C,S88Beam:beam,S88VideoPlay:play,S88Tabletop:T}=root;
  const {h}=root.S88Plain, msg=root.S88L10n.t, kind=B.kind(), saved=scope!=null;
  const get=()=>saved?root.S88VideoPatch.find(M.song,scope):B.current();
  const doc=root.document;
  const dialog=current=/** @type {HTMLDialogElement} */ (h('dialog',{class:'bench88','aria-label':kind.title}));
  const tube=/** @type {HTMLCanvasElement} */ (h('canvas',{width:640,height:384,role:'img','aria-label':kind.title}));
  const meter=h('div',{class:'reading'}), panel=h('div',{class:'bank'});
  /** @param {string} name @param {() => void} onclick */
  const button=(name,onclick)=>/** @type {HTMLButtonElement} */ (h('button',{type:'button',onclick},name));
  if(!saved) play.release();
  const stop=button(msg('app-close'),()=>C.exec('scope.close'));
  const hold=button(msg('scope-hold'),()=>act('hold',{on:get()?.video?.hold==null}));
  hold.dataset['k']='scope-hold';
  const arm=button(msg('scope-arm'),()=>act('arm'));
  const run=button('',()=>C.exec(root.S88App.playing()?'transport.stop':'transport.play'));
  const choices=/** @type {HTMLSelectElement} */ (h('select',{'aria-label':msg('scope-preset'),onchange:()=>{
    act('preset',{name:choices.value});choices.selectedIndex=0;
  }},h('option',{disabled:true,selected:true},msg('scope-preset')),
  ...kind.presets.map(([value,,name])=>h('option',{value},name))));
  const probes=['A','B'].map((key,i)=>{
    const el=/** @type {HTMLSelectElement} */ (h('select',{'aria-label':kind.ins[i]??key,onchange:()=>act('source',{key,.../** @type {Record<string, unknown>} */ (JSON.parse(el.value))})}));
    return {el,box:h('label',null,kind.ins[i]??key,el)};
  });
  /** @type {Map<string, (x: number) => void>} */
  const knobs=new Map();
  let visible=false,raf=0;
  /** @type {VideoThing | null} */
  let previous=null;
  /** @type {VideoPlayShot | null} */
  let painted=null;
  /** @type {BenchInput[]} */
  let inputs=[];
  const source=saved?button(msg('scope-live'),()=>C.exec('scope.live',{scope,on:!B.live(scope)})):null;
  /** @param {string} id @param {Record<string, unknown>} [args] @param {string | null} [merge] */
  function act(id,args={},merge) {
    C.exec('scope.'+id,{...(saved?{scope,frame:play.now()}:{}),...args},merge?{merge}:{});
  }
  for(const [name,ids] of kind.groups) {
    const row=h('fieldset',null,h('legend',null,name));
    for(const key of ids) {
      const d=T.dial(kind,key), steps=d.marks?d.marks.length-1:d.curve==='switch'?1:1000;
      const pointer=h('i'), output=h('b');
      /** @type {string | null} */
      let merge=null;
      const input=/** @type {HTMLInputElement} */ (h('input',{type:'range',min:0,max:steps,step:1,'data-knob':key,'aria-label':d.name,
        onpointerdown:()=>{merge='scope.'+key+performance.now();},onchange:()=>{merge=null;},
        oninput:()=>act('set',{key,value:+input.value*100/steps},merge)}));
      knobs.set(key,x=>{
        const tick=Math.round(x*steps/100), value=T.shown(d,tick*100/steps);
        input.value=String(tick);input.setAttribute('aria-valuetext',value);
        pointer.style.transform='rotate('+(tick/steps*270-135)+'deg)';output.textContent=value;
      });
      row.append(h('label',{class:'dial',title:d.hint},d.name,h('span',null,pointer,input),output));
    }
    panel.append(row);
  }
  const actions=h('nav',null,run,hold,arm,source,saved?button(msg('app-undo'),()=>C.exec('edit.undo')):null,stop);
  dialog.append(h('style',null,css),h('header',null,h('strong',null,kind.title),choices,actions),
    h('section',null,h('main',null,tube,meter,h('div',{class:'leads'},...probes.map(p=>p.box))),panel));
  /** @param {VideoThing} t @param {VideoParamMap} v @returns {BenchInput[]} */
  function refresh(t,v) {
    for(const [k,f] of knobs) f(v[k]??0);
    hold.setAttribute('aria-pressed',String(t.video?.hold!=null));
    const s=M.song, ins=B.inputs(s,t);
    /** @type {Array<[BenchPlace, string]>} */
    const list=[];
    /** @param {BenchPlace} p @param {string} name @param {{ inserts?: Array<{ type: string } | null> } | undefined} strip */
    function add(p,name,strip) {
      list.push([p,name]);
      strip?.inserts?.forEach((x,slot)=>{
        if(x && x.type!=='OFF') list.push([{...p,slot},name+' · '+(slot+1)+' '+x.type]);
      });
    }
    add({bus:-1},msg('scope-mix'),/** @type {{ inserts?: Array<{ type: string } | null> } | undefined} */ (/** @type {unknown} */ (s.mix)));
    s.tracks.forEach((x,tr)=>add({t:tr},(tr+1)+' '+x.name,/** @type {{ inserts?: Array<{ type: string } | null> }} */ (/** @type {unknown} */ (x))));
    s.buses?.forEach((x,bus)=>add({bus},'Bus '+(bus+1)+' '+x.name,/** @type {{ inserts?: Array<{ type: string } | null> }} */ (/** @type {unknown} */ (x))));
    const tableTrack=/** @type {{ host?: { state?: { things?: VideoThing[]; strings?: Array<[number, number, number, number]> } } } | undefined} */ (/** @type {unknown} */ (s.tracks[root.S88VideoPatch.table(s)]));
    const table=tableTrack?.host?.state;
    for(const x of table?.things||[]) T.kind(x.kind)?.outs.forEach((name,end)=>
      add({t:root.S88VideoPatch.table(s),thing:x.slot,end},T.called(table,x)+' · '+name,undefined));
    const follow=!t.video?.B && !table?.strings?.some(q=>q[2]===t.slot && q[3]===1);
    probes.forEach(({el},i)=>{
      /** @type {Array<[BenchPlace, string]>} */
      const items=i?[[{auto:true},msg('scope-follow')],...list]:list;
      const value=JSON.stringify(i&&follow?{auto:true}:ins[i]?.at);
      el.replaceChildren(...items.map(([p,title])=>h('option',{value:JSON.stringify(p)},title)));
      el.value=value;
    });
    return ins;
  }
  /** @param {VideoStages} result @param {VideoParamMap} v */
  function show(result,v) {
    const q=result.sweep,c=beam.cursor(q,v);
    const status=(result.failed && msg('scope-no-tap')) || (!q?msg('scope-wait'):q.locked?((v['SLOPE']??0)>=50?'↘ ':'↗ ')+((v['FROM']??0)>=50?'B':'A'):'AUTO');
    const pre=inputs[0]?.row===2?' · A '+msg('scope-before')+' / B '+msg('scope-after'):'';
    const prefix=beam.time(v)+' ms/div · '+beam.volts(v)+' V/div · '+status+pre;
    /** @param {readonly number[]} x */
    const read=x=>x.map(n=>n.toFixed(3)).join(' / ')+' V';
    meter.textContent=prefix+(c && (v['CURSORS']??0)>=50?' · Δ '+c.ms.toFixed(3)+' ms · '+c.hz.toFixed(1)+' Hz '+c.note+
      ' · A '+read(c.a)+' · B '+read(c.b):'');
  }
  /** @type {Song | null} */
  let previousSong=null;
  function frame() {
    if(!dialog.open) return;
    raf=requestAnimationFrame(frame);
    if(doc.hidden) return;
    const t=get();
    if(t?.kind!=='scope') return close();
    run.textContent=msg(root.S88App.playing()?'app-stop':'app-play');
    source?.setAttribute('aria-pressed',String(B.live(scope)));
    const v=B.settings(t);
    if(previous!==t||previousSong!==M.song) {
      inputs=refresh(t,v);
      previous=t; previousSong=M.song;
    }
    if(!visible) return;
    const shot=play.monitor(scope);
    if(shot?.image && painted!==shot) {
      tube.getContext('2d')?.drawImage(shot.image,0,0,tube.width,tube.height);
      show(shot.stages,v);painted=shot;
    }
  }
  const unseen=()=>{play.release();painted=null;};
  const observer=new IntersectionObserver(([e])=>{visible=!!e?.isIntersecting;if(!visible) unseen();});
  const hidden=()=>{if(doc.hidden) unseen();};
  doc.addEventListener('visibilitychange',hidden);
  dialog.addEventListener('close',()=>{
    cancelAnimationFrame(raf);observer.disconnect();doc.removeEventListener('visibilitychange',hidden);
    dialog.remove();if(current===dialog) current=null;
    if(!current) play.panelClosed();
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();C.exec('scope.close');});
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  doc.body.append(dialog);dialog.showModal();observer.observe(tube);frame();
}
const css=`
dialog.bench88{background:linear-gradient(135deg,#efeadd,#bbbdb6);color:#213435;width:min(1050px,96vw);max-width:96vw;max-height:95dvh;box-sizing:border-box;border:5px solid #254c50;border-radius:14px;padding:14px;font:600 14px system-ui;overscroll-behavior:contain}
.bench88::backdrop{background:#070e12a8}
.bench88 *{box-sizing:border-box;min-width:0}
.bench88 :is(header,nav,.leads){display:flex;gap:7px;align-items:center;flex-wrap:wrap}
.bench88 header{margin-bottom:14px;justify-content:space-between}
.bench88 strong{font-size:19px;letter-spacing:.04em}
.bench88 :is(button,select,input){font:inherit;max-width:100%;min-height:44px;min-width:44px;border:1px solid #747971;border-radius:6px;padding:5px 9px;background:#faf8ec;color:inherit}
.bench88 button[aria-pressed=true]{color:white;background:#245250}
.bench88 :focus-visible,.bench88 .dial:focus-within{outline:3px solid #0662a0;outline-offset:1px}
.bench88 section{display:grid;grid-template-columns:1.35fr 1fr;gap:16px}
.bench88 main{align-self:start;position:sticky;top:0;background:#243335;color:#d0eee3;padding:14px;border-radius:10px;z-index:1}
.bench88 canvas{display:block;width:100%;height:auto;aspect-ratio:5/4;border-radius:8%;box-shadow:0 0 0 7px #101919,0 0 0 9px #66716d;background:#051910}
.bench88 .reading{font:14px/1.5 ui-monospace,monospace;color:#abffca;margin:16px 0 8px}
.bench88 .leads label{flex:1}
.bench88 .leads select{width:100%;margin-top:5px;color:#213435}
.bench88 fieldset{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;border:1px solid #80837d;border-radius:6px;padding:10px 3px;margin:0 0 12px}
.bench88 legend{letter-spacing:.1em;text-transform:uppercase;padding:0 6px;font-size:12px}
.bench88 .dial{display:grid;grid-template-rows:36px 60px auto;text-align:center;font-size:13px;align-items:center;justify-items:center}
.bench88 .dial span{position:relative;width:56px;height:56px;background:repeating-conic-gradient(#334548 0 2deg,transparent 2deg 22.5deg);border-radius:50%}
.bench88 i{position:absolute;inset:5px;border-radius:50%;background:radial-gradient(circle,#536367,#1c2527 64%,#0b0d0d 66%);box-shadow:0 3px 5px #0007}
.bench88 i:before{content:'';display:block;margin:auto;width:3px;height:17px;background:#fff5d8}
.bench88 .dial input{position:absolute;inset:0;margin:0;width:100%;height:100%;padding:0;opacity:0;cursor:ew-resize}
.bench88 select{appearance:none;-webkit-appearance:none;padding-inline-end:27px;background:#faf8ea url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' fill='none' stroke='%23333' stroke-width='2'%3E%3Cpath d='M1 1l5 5 5-5'/%3E%3C/svg%3E") no-repeat right 9px center}
@media(max-width:820px){.bench88 section{display:block}.bench88 main{position:static;margin-bottom:12px}.bench88 canvas{width:min(100%,48vh);margin:auto}.bench88 fieldset{grid-template-columns:repeat(auto-fit,minmax(74px,1fr))}dialog.bench88{padding:8px}}
`;
root.S88BenchPanel={open,close,shown:()=>!!current?.open};
root.S88Bench.openPanel = open;
root.S88Bench.closePanel = close;
})(window);
