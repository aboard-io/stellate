// A region is a rectangle in MIDI coordinates. Both pictures preview a drag
// locally and commit a single document step on pointer-up.
(function () {
'use strict';
const {S88:M,S88Plain:{h,range,choice,menu},S88SFZ:F,S88Inst:I,S88C:C}=window;
/** @param {string} id @param {Record<string, string | number>} [args] */
const msg=(id,args)=>window.S88L10n?window.S88L10n.t(id,args):id;
/** @typedef {{ isFile?: boolean; isDirectory?: boolean; fullPath: string; file(ok: (f: File) => void, no: (err: unknown) => void): void; createReader(): { readEntries(ok: (list: DropEntry[]) => void, no: (err: unknown) => void): void } }} DropEntry */
/** @typedef {Record<string, string | number | number[] | SamplerMap | Record<string, string | number | undefined> | undefined>} SamplerActArgs */
/** @typedef {{ U: { t: number }; samplerFiles?: (SfzFile | DropEntry | SfzInputFile)[] | null; act(id: string, args: SamplerActArgs, merge?: string): void; undo(): void }} SamplerPage */
/** @typedef {HTMLElement & { width: number; height: number; getContext(id: '2d'): CanvasRenderingContext2D | null; resize?: () => void }} ResizableCanvas */
/** @param {unknown} v @returns {v is ResizableCanvas} */
function isCanvasLike(v) {
  return typeof v === 'object' && v !== null && 'getContext' in v && typeof v.getContext === 'function';
}
/** @param {number} x @param {number} a @param {number} b */
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
/** @param {number} n */
const note=n=>window.S88MusicLabels?.noteName?.(n,true) ?? String(n);
/** @param {string} s */
const readNote=s=>F.note(s.trim().replace('\u266f','#').replace('\u266d','b'));
/** @param {number} v */
const time=v=>v>0 && v<1
  ?(window.S88Units?window.S88Units.ms(Number((v*1000).toPrecision(4)),{upTo:3}):msg('unit-ms',{value:Number((v*1000).toPrecision(4))}))
  :(window.S88Units?window.S88Units.seconds(Number(v.toFixed(4)),{upTo:4}):msg('unit-seconds',{value:Number(v.toFixed(4))}));
/** @param {string} s */
const readNumber=s=>{
  if (window.S88Typed?.measure) {
    const m=window.S88Typed.measure(s);
    return m.n==null?NaN:m.n;
  }
  const clean=String(s).replace(/[\u200e\u200f\u061c\u2066-\u2069]/g,'').replace(/\u066c/g,'').replace(/\u066b/g,'.').replace(/[\u2212\u2013]/g,'-').replace(',','.');
  return parseFloat(clean);
};
/** @param {string} s */
const seconds=s=>{
  if (window.S88Typed?.measure) {
    const m=window.S88Typed.measure(s);
    if (m.n==null) return NaN;
    return m.kind==='s'?m.n*m.scale:m.n;
  }
  const clean=String(s).replace(/[\u200e\u200f\u061c\u2066-\u2069]/g,'').trim();
  return readNumber(clean)*(/ms$/i.test(clean)?.001:1);
};
/** @param {Element | null} at @param {ReadonlyArray<PlainMenuItem>} items @param {string} label */
function pickMenu(at,items,label) {
  const box=menu(at,items,{label});
  if (box) for (const b of box.querySelectorAll('button')) b.style.minHeight='44px';
}
/** @param {string} label @param {(e: MouseEvent) => void} onclick */
const button=(label,onclick)=>h('button',{type:'button',class:'pl-b',style:{'min-height':'44px','min-width':'44px'},onclick},label);
/** @param {DropEntry[]} entries @returns {Promise<SfzInputFile[]>} */
async function dropped(entries) {
  /** @type {SfzInputFile[]} */
  const files=[];
  /** @param {DropEntry} entry @param {number} depth */
  async function visit(entry,depth) {
    if (depth>40 || files.length>=65536) throw Error(msg('sampler-folder-limit'));
    if (entry.isFile) {
      /** @type {File} */
      const f=await new Promise((ok,no)=>entry.file(ok,no));
      files.push({relativePath:entry.fullPath.slice(1),name:f.name,size:f.size,arrayBuffer:()=>f.arrayBuffer()});
    } else {
      const reader=entry.createReader();
      for (;;) {
        /** @type {DropEntry[]} */
        const children=await new Promise((ok,no)=>reader.readEntries(ok,no));
        if (!children.length) break;
        for (const child of children) await visit(child,depth+1);
      }
    }
  }
  for (const e of entries) await visit(e,0);
  return files;
}
/**
 * @template T
 * @param {string} name
 * @param {number} height
 * @param {(ctx: CanvasRenderingContext2D, preview?: T) => void} draw
 * @param {(x: number, y: number) => ((px: number, py: number) => T) | undefined} start
 * @param {(preview: T) => void} commit
 * @returns {ResizableCanvas}
 */
function picture(name,height,draw,start,commit) {
  const el=h('canvas',{'aria-label':name,style:{display:'block',width:'100%',height:height+'px','touch-action':'none','border-radius':'8px'}});
  if (!isCanvasLike(el)) throw new TypeError();
  const canvas = el;
  const ctx=canvas.getContext('2d');
  /** @param {PointerEvent} e @returns {[number, number]} */
  const point=e=>{
    const b=canvas.getBoundingClientRect();
    return [clamp((e.clientX-b.left)/b.width,0,1),clamp((e.clientY-b.top)/b.height,0,1)];
  };
  /** @type {((px: number, py: number) => T) | undefined} */
  let drag;
  /** @type {T | undefined} */
  let preview;
  canvas.onpointerdown=e=>{
    drag=start(...point(e));
    if (!drag || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    preview=drag(...point(e)); draw(ctx,preview);
  };
  canvas.onpointermove=e=>{ if (drag && ctx) { preview=drag(...point(e)); draw(ctx,preview); } };
  canvas.onpointercancel=()=>{ drag=undefined; if (ctx) draw(ctx); };
  canvas.onpointerup=()=>{ if (drag && preview !== undefined) { drag=undefined; commit(preview); } else { drag=undefined; } };
  // Measure after mounting. Both axes use two drawing units per CSS pixel.
  canvas.resize=()=>{
    if (!ctx) return;
    const dpr=window.devicePixelRatio||1;
    canvas.width=Math.round(canvas.clientWidth*dpr);
    canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr/2,0,0,dpr/2,0,0);
    draw(ctx,preview);
  };
  return canvas;
}
/** @param {Float32Array} data @param {number} n */
function snap(data,n) {
  for (let d=0;d<Math.min(data.length/10,1024);d++)
    for (const i of [n-d,n+d]) if ((data[i-1] ?? 0)<0 && (data[i] ?? -1)>=0) return i;
  return n;
}
/** @param {unknown} v @returns {v is SfzFile} */
function isSfzFile(v) {
  return typeof v === 'object' && v !== null && 'read' in v && typeof v.read === 'function';
}
/** @param {unknown} v @returns {v is DropEntry} */
function isDropEntry(v) {
  return typeof v === 'object' && v !== null && 'isDirectory' in v && v.isDirectory != null;
}
/** @param {unknown} v @returns {v is SfzInputFile} */
function isInputFile(v) {
  return typeof v === 'object' && v !== null && 'arrayBuffer' in v && typeof v.arrayBuffer === 'function';
}
/** @param {unknown} v @returns {v is SamplerPage} */
function isSamplerPage(v) {
  return typeof v === 'object' && v !== null && 'U' in v && typeof v.U === 'object' && v.U !== null;
}
if (window.S88Rooms) window.S88Rooms.made.sampler=(el,rawG)=>{
  if (!isSamplerPage(rawG)) return { paint() {}, close() {} };
  const g = rawG;
  let chosen=0, busy=false, zero=true, slider=false, zoom=false, origin=48, lastHit='';
  /** @type {string[]} */
  let messages=[];
  /** @type {SfzFile[]} */
  let choices=[];
  /** @type {SfzFile[]} */
  let files=[];
  /** @type {Track | undefined} */
  let last;
  /** @type {SfzLayerOption[]} */
  let options=[];
  /** @type {SfzFile | null} */
  let retry=null;
  /** @type {{ id: string; value: string | number } | null} */
  let filter=null;
  /** @type {number[]} */
  let stack=[];
  /** @type {{ track: number; key: number; solo: boolean; timer: ReturnType<typeof setTimeout> | null } | null} */
  let playing=null;
  const resize=()=>{
    for (const c of panel.querySelectorAll('canvas')) {
      /** @type {ResizableCanvas} */
      const rc = c;
      rc.resize?.();
    }
  };
  const observer=new ResizeObserver(resize);
  /** @type {HTMLElement | undefined} */
  let hearButton;
  function stop() {
    if (!playing) return;
    if (playing.timer !== null) clearTimeout(playing.timer);
    if (playing.solo) M.call('noteOff',playing.track,playing.key);
    else C.exec('keys.hear',{t:playing.track,notes:[playing.key],on:false});
    playing=null;
    if (hearButton) hearButton.textContent=msg('sampler-hear');
  }
  /** @param {number} key @param {number} vel @param {number | null} [i] @param {boolean} [held] */
  function hear(key,vel,i,held=false) {
    stop();
    M.start(); M.flush?.();
    const track=t();
    if (i==null) C.exec('keys.hear',{t:track,notes:[key],vel,on:true});
    else M.call('noteOn',track,key,vel,i);
    playing={track,key,solo:i!=null,timer:held?null:setTimeout(stop,2500)};
    if (i!=null && hearButton) hearButton.textContent=msg('sampler-stop-region');
  }
  const t=()=>g.U.t, track=()=>M.song.tracks[t()], map=()=>track()?.patch?.sampler;
  const panel=h('div',{style:{height:'100%',overflow:'auto',padding:'12px','box-sizing':'border-box'}});
  el.replaceChildren(panel);
  observer.observe(panel);
  window.addEventListener('blur',stop);
  /** @param {...unknown} kids */
  const line=(...kids)=>h('div',{style:{display:'flex','align-items':'center',gap:'6px','flex-wrap':'wrap','margin-block':'6px'}},...kids);
  /** @param {string} id @param {SamplerActArgs} args @param {string} [merge] */
  function act(id,args,merge) {
    const a={t:t(),...args}, why=C.whyNot(id,a);
    if (why) { messages=[why]; paint(true); return; }
    g.act(id,a,merge);
  }
  /** @param {() => Promise<void>} task */
  async function read(task) {
    if (busy) return;
    busy=true;messages=[msg('sampler-reading-files')];paint(true);
    try { await task(); } catch (e) { messages=[e instanceof Error ? e.message : String(e)]; }
    finally { busy=false;paint(true); }
  }
  /** @param {SfzFile} f @param {SfzKeep} [keep] */
  async function load(f,keep) {
    const tr=track(), target=t();
    if (!tr || tr.mode>=3) throw Error(msg('sampler-choose-pitched-track'));
    retry=f;
    if (!keep) options=[];
    const plan=await F.prepare(files,f,keep,options);
    if (!plan?.parts.length) { messages=[msg('sampler-no-playable-regions',{name:f.name}),...plan?.warnings||[]]; return; }
    F.collecting(true);
    try {
      const p=await I.load(plan,true);
      if (t()!==target || track()!==tr) throw Error(msg('sampler-track-changed',{name:f.name}));
      const why=C.whyNot('sample.map',{t:target,map:p.sampler,name:p.name});
      if (why || p.first<0) throw Error(msg('sampler-load-failed',{name:f.name,why:why||msg('sampler-no-playable-recordings')}));
      messages=[[msg('sampler-loaded',{got:p.got,of:p.of}),keep?.label,
        p.of>p.got?msg('sampler-omitted',{count:p.of-p.got}):''].filter(Boolean).join(' \u00b7 ')+(keep?.warning?' '+keep.warning:''),...p.warnings];
      chosen=0; filter=null; stack=[]; lastHit=''; zoom=false;
      const pk = p.sampler.regions[0]?.pitch_keycenter;
      origin=clamp((typeof pk === 'number' ? pk : 60)-3,0,121);
      act('sample.map',{map:p.sampler,name:p.name});
      options=[]; retry=null;
      if (choices.length===1) { files=[]; choices=[]; }
    } finally { F.collecting(false); }
  }
  /** @param {(SfzFile | DropEntry | SfzInputFile)[]} input */
  const open=input=>read(async()=>{
    retry=null; options=[];
    const first = input[0];
    if (isSfzFile(first)) {
      files = input.filter(isSfzFile);
    } else if (isDropEntry(first)) {
      files = await F.files(await dropped(input.filter(isDropEntry)), true);
    } else {
      files = await F.files(input.filter(isInputFile), true);
    }
    choices=files.filter(f=>/\.(sfz|sf2)$/i.test(f.name)).sort((a,b)=>a.path.split('/').length-b.path.split('/').length);
    if (!choices.length) throw Error(msg('sampler-include-sfz'));
    const c0 = choices[0];
    if (choices.length===1 && c0) await load(c0);
    else messages=[msg('sampler-choose-instrument')];
  });
  /** @param {boolean} folder */
  function pick(folder) {
    const input=h('input',{type:'file',multiple:true});
    if (folder) Reflect.set(input,'webkitdirectory',true);
    input.onchange=()=>{
      const fl = Reflect.get(input,'files');
      if (fl && typeof fl === 'object' && Symbol.iterator in fl) open(Array.from(fl));
    };
    input.click();
  }
  const keys=new Set([36,48,60,72,84]), velocities=new Set([64,112]);
  /** @param {number} render */
  const exportZip=render=>act('sample.sfz',{keys:[...keys],velocities:[...velocities],render});
  /** @param {string} label @param {Set<number>} values @param {boolean} key */
  function captureSet(label,values,key) {
    const fmt=key?note:String;
    return button(label+' \u00b7 '+[...values].sort((a,b)=>a-b).map(fmt).join(' '),e=>{
      pickMenu(e.currentTarget instanceof Element ? e.currentTarget : null,Array.from({length:key?128:127},(_,i)=>{
        const n=key?i:i+1;
        return {label:fmt(n),on:values.has(n),go:()=>{
          if (!values.has(n)) values.add(n);
          else if (values.size>1) values.delete(n);
          paint(true);
        }};
      }),label);
    });
  }
  /** @param {boolean} [force] */
  function paint(force=false) {
    const tr=track(), rows=map()?.regions, op=tr?.patch?.ops?.find((/** @type {Operator} */ o)=>o.type==='SAMPLE');
    const pending=g.samplerFiles;
    if (pending) { g.samplerFiles=null; open(pending); return; }
    if (slider || (force!==true && last===tr)) return;
    if (last!==tr) { stop(); stack=[]; lastHit=''; }
    last=tr;
    const box=h('div',{style:{'max-width':'780px',margin:'auto'}});
    panel.replaceChildren(box);
    box.append(line(window.S88InstrumentName?.button(t(),tr?.patch?.name || tr?.name || msg('sampler-title'),'synth:SAMPLE') || h('strong',null,tr?.name||msg('sampler-title')),button(msg('sampler-files'),()=>pick(false)),button(msg('sampler-folder'),()=>pick(true)),
      button(msg('sampler-undo'),()=>{stop();g.undo();paint(true);})));
    if (choices.length>1) box.append(line(button(msg('sampler-instrument'),e=>pickMenu(e.currentTarget instanceof Element ? e.currentTarget : null,
      choices.map(f=>({label:f.path,go:()=>read(()=>load(f))})),msg('sampler-instrument')))));
    const currentRetry = retry;
    if (currentRetry && options.length && !busy) box.append(line(button(msg('sampler-load-one-layer'),e=>pickMenu(e.currentTarget instanceof Element ? e.currentTarget : null,
      options.map(o=>({label:o.summary,off:!o.ok,go:()=>read(()=>load(currentRetry,o.keep))})),msg('sampler-load-one-layer')))));
    if (messages.length) box.append(h('div',{role:'status',style:{'overflow-wrap':'anywhere'}},messages[0],
      messages.length>1 && h('details',null,h('summary',{style:{'min-height':'44px','line-height':'44px'}},msg('sampler-import-notes',{count:messages.length-1})),messages.slice(1).map(x=>h('div',null,x)))));
    if (busy || !tr || tr.mode===4) return;
    if (rows?.length && tr.mode<3) {
      chosen=clamp(chosen,0,rows.length-1);
      const r=rows[chosen];
      if (!r) return;
      const s=M.samples[r.sample];
      /** @param {Record<string, string | number | undefined>} values @param {string} [merge] */
      const edit=(values,merge)=>act('sample.region',{i:chosen,values},merge);
      /** @param {SampleRegion} row @returns {[number, number, number, number]} */
      const bounds=row=>[
        typeof row.lokey === 'number' ? row.lokey : 0,
        typeof row.hikey === 'number' ? row.hikey : 127,
        typeof row.lovel === 'number' ? row.lovel : 0,
        typeof row.hivel === 'number' ? row.hivel : 127,
      ];
      /** @param {number} i */
      const name=i=>{
        const v=rows[i];
        if (!v) return msg('sampler-silence');
        return String(v.region_label||v.group_label||M.samples[v.sample]?.name||msg('sampler-silence'));
      };
      /** @param {number} i */
      const describe=i=>{
        const v=rows[i];
        if (!v) return String(i+1);
        const [a,b,c,d]=bounds(v);
        return [i+1,name(i),a<0?msg('sampler-pedal'):note(a)+'\u2013'+note(b),c+'\u2013'+d,
          typeof v.sw_last === 'number' && note(v.sw_last),v.seq_position && msg('sampler-take-number',{n:v.seq_position})].filter(Boolean).join(' \u00b7 ');
      };
      /** @param {number} i @param {boolean} [held] */
      const audition=(i,held=false)=>{
        const v=rows[i];
        if (!v) return;
        const [a,b,c,d]=bounds(v);
        const rootKey = typeof v.pitch_keycenter === 'number' ? v.pitch_keycenter : 60;
        hear(a<0?60:clamp(rootKey,a,b),Math.max(1,Math.round((c+d)/2)),i,held);
      };
      /** @param {number} i @param {boolean} [play] */
      const change=(i,play=false)=>{
        stop();chosen=i;
        const v = rows[i];
        if (v) {
          const [a,b]=bounds(v);
          if (a>=0 && (origin>b || origin+6<a)) origin=clamp(Math.floor((a+b)/2)-3,0,121);
        }
        if (play) audition(i);
        paint(true);
      };
      const all=rows.map((/** @type {SampleRegion} */ _,/** @type {number} */ i)=>i);
      const curFilter = filter;
      const visible=curFilter?all.filter((/** @type {number} */ i)=>rows[i]?.[curFilter.id]===curFilter.value):all;
      if (!visible.length || !visible.includes(chosen)) { filter=null; paint(true); return; }
      /** @param {number} by */
      const step=by=>{
        const nextIdx = visible[(visible.indexOf(chosen)+by+visible.length)%visible.length];
        if (nextIdx !== undefined) change(nextIdx);
      };
      /** @param {Element | null} at @param {number[]} ids */
      const pickRows=(at,ids)=>pickMenu(at,ids.map(i=>({label:describe(i),on:i===chosen,go:()=>change(i,true)})),msg('sampler-region'));
      hearButton=button(playing?.solo?msg('sampler-stop-region'):msg('sampler-hear'),()=>playing?.solo?stop():audition(chosen,true));
      const nav=line(button(msg('sampler-previous'),()=>step(-1)),button((chosen+1)+' / '+rows.length+' \u00b7 '+name(chosen),e=>pickRows(e.currentTarget instanceof Element ? e.currentTarget : null,visible)),
        button(msg('sampler-next'),()=>step(1)),hearButton);
      if (stack.length>1) nav.append(button(msg('sampler-stack-here',{count:stack.length}),e=>pickRows(e.currentTarget instanceof Element ? e.currentTarget : null,stack)));
      for (const [id,labelKey] of /** @type {const} */ ([['group','sampler-group'],['sw_last','sampler-switch'],['seq_position','sampler-take'],['lovel','sampler-layer']])) {
        const label = msg(labelKey);
        /** @type {(string | number)[]} */
        const values=[...new Set(rows.map((/** @type {SampleRegion} */ v)=>v[id]))].filter(x=>x!==undefined);
        if (!values.length || (values.length===1 && rows.every((/** @type {SampleRegion} */ v)=>v[id]!=null))) continue;
        /** @param {string | number} x */
        const fmt=x=>id==='sw_last' && typeof x === 'number'?note(x):String(x);
        /** @param {string | number | null} value */
        const pickFilter=value=>{
          filter=value==null?null:{id,value}; stack=[]; lastHit='';
          change(value==null?chosen:rows.findIndex((/** @type {SampleRegion} */ v)=>v[id]===value));
        };
        nav.append(button(filter?.id===id?label+' '+fmt(filter.value):label,e=>pickMenu(e.currentTarget instanceof Element ? e.currentTarget : null,
          [{label:msg('sampler-all'),go:()=>pickFilter(null)},...values.map(x=>({label:fmt(x),on:filter?.id===id && filter.value===x,go:()=>pickFilter(x)}))],label)));
      }
      const from=zoom?origin:0,count=zoom?7:128;
      /** @typedef {{ i: number; hits?: number[]; key?: number; values?: SampleRegion }} RectPreview */
      /** @param {CanvasRenderingContext2D} ctx @param {RectPreview} [preview] */
      const draw=(ctx,preview)=>{
        const width=ctx.canvas.clientWidth*2,unit=width/count;
        ctx.fillStyle='#142128';ctx.fillRect(0,0,width,360);
        for (let i=0;i<count;i++) {
          const key=i+from;
          if (key%12===0 || zoom) {
            ctx.fillStyle='#53636c';ctx.fillRect(i*unit,0,2,360);
            ctx.fillStyle='#e1ebed';ctx.font='30px sans-serif';ctx.fillText(note(key),i*unit+3,352);
          }
        }
        /** @param {number} i @param {SampleRegion} v @param {boolean} active */
        function rect(i,v,active) {
          const [a,b,c,d]=bounds(v);
          if (b<from || a>=from+count) return;
          const x=Math.max(0,a-from)*unit,y=(127-d)*2.5;
          const w=(Math.min(b+1,from+count)-Math.max(a,from))*unit,rh=(d-c+1)*2.5;
          ctx.fillStyle=active?'#feb665de':'hsla('+(165+i*37%100)+',55%,54%,.33)';
          ctx.fillRect(x,y,w,rh);
          ctx.strokeStyle=active?'#ffe4ac':'#a0e4e6';ctx.lineWidth=active?4:2;
          ctx.strokeRect(x,y,w,rh);
          if (w>86 && rh>34) {
            ctx.fillStyle=active?'#172329':'#ffffff';ctx.font='30px sans-serif';
            ctx.save();ctx.beginPath();ctx.rect(x,y,w,rh);ctx.clip();
            ctx.fillText((i+1)+' '+name(i),x+6,y+30);ctx.restore();
          }
        }
        const sel=preview?.i??chosen;
        for (const i of visible) {
          const row = rows[i];
          if (i!==sel && row) rect(i,row,false);
        }
        const selRow = preview?.values||rows[sel];
        if (selRow) rect(sel,selRow,true);
      };
      /** @param {number} x @param {number} y @returns {((px: number, py: number) => RectPreview) | undefined} */
      const start=(x,y)=>{
        const key=from+Math.min(count-1,Math.floor(x*count)), vel=clamp(127-Math.floor(y*144),1,127);
        if (y>=320/360) { hear(key,90); origin=clamp(key-3,0,121); zoom=true; paint(true); return undefined; }
        const hits=visible.filter((/** @type {number} */ i)=>{ const row = rows[i]; if (!row) return false; const [a,b,c,d]=bounds(row); return key>=a && key<=b && vel>=c && vel<=d; });
        const firstHit = hits[0];
        if (firstHit === undefined) return undefined;
        const i=hits.includes(chosen)?chosen:firstHit;
        const hitRow = rows[i];
        if (!hitRow) return undefined;
        const [a,b,c,d]=bounds(hitRow);
        const left=key-a<(b-a)*.22, right=b-key<(b-a)*.22, bottom=vel-c<(d-c)*.22, top=d-vel<(d-c)*.22;
        return (px,py)=>{
          let dx=Math.round((px-x)*count),dy=Math.round((y-py)*144);
          if (!dx && !dy) return {i,hits,key};
          if (left||right) { if (!top&&!bottom) dy=0; }
          else if (top||bottom) dx=0;
          dx=clamp(dx,right?a-b:-a,left?b-a:127-b);
          dy=clamp(dy,top?c-d:-c,bottom?d-c:127-d);
          return {i,values:{...hitRow,lokey:a+(right?0:dx),hikey:b+(left?0:dx),lovel:c+(top?0:dy),hivel:d+(bottom?0:dy)}};
        };
      };
      box.append(nav,picture(msg('sampler-ranges-canvas'),180,draw,start,p=>{
        if (p.hits) {
          stack=p.hits;
          const hit=stack.join(',');
          const next = lastHit===hit ? (stack[(stack.indexOf(chosen)+1)%stack.length] ?? p.i) : p.i;
          lastHit=hit; origin=clamp((p.key??60)-3,0,121); change(next,true);
        } else if (p.values) { chosen=p.i; stack=[]; lastHit=''; edit(p.values); paint(true); }
      }));
      const keyboard=line();
      keyboard.setAttribute('aria-label',msg('sampler-keyboard'));
      keyboard.style.gap='2px';
      const lovelNum = typeof r.lovel === 'number' ? r.lovel : 1;
      const hivelNum = typeof r.hivel === 'number' ? r.hivel : 127;
      for (let k=origin;k<origin+7;k++) {
        /** @param {boolean} held */
        const press=held=>hear(k,clamp(Math.round((lovelNum+hivelNum)/2),1,127),null,held);
        const key=button(note(k),e=>{ if (!e.detail) press(false); });
        key.style.touchAction='none';
        key.onpointerdown=e=>{key.setPointerCapture(e.pointerId);press(true);};
        key.onpointerup=key.onpointercancel=key.onlostpointercapture=()=>{
          if (playing?.key===k && !playing.solo) stop();
        };
        const kb = Reflect.get(window,'S88Keybed');
        const black = typeof kb === 'object' && kb !== null && 'black' in kb && typeof kb.black === 'function' ? Boolean(kb.black(k)) : false;
        Object.assign(key.style,{background:black?'#192a34':'#e1ebed',color:black?'#fff':'#172329',padding:'0',flex:'1'});
        keyboard.append(key);
      }
      /** @param {number} d */
      const move=d=>{origin=clamp(origin+d,0,121);paint(true);};
      box.append(keyboard,line(button('\u22127',()=>move(-7)),button('+7',()=>move(7)),
        button(msg(zoom?'sampler-all-keys':'sampler-zoom'),()=>{zoom=!zoom;paint(true);})));
      if (s) {
        const data=s.data;
        if (!data) M.sampleData(s).then(d=>{if (d && last===tr) paint(true);});
        else {
          const n=data.length,rate=s.rate;
          const a=typeof r.loop_start === 'number' ? r.loop_start : 0;
          const b=(typeof r.loop_end === 'number' ? r.loop_end : n-1)+1;
          const f=typeof r.loop_crossfade === 'number' ? r.loop_crossfade : 0;
          const looping=typeof r.loop_mode === 'string' && r.loop_mode.startsWith('loop_');
          /** @typedef {{ start: number; end: number; fade: number }} LoopPreview */
          /** @param {CanvasRenderingContext2D} ctx @param {LoopPreview} [p] */
          const wave=(ctx,p={start:a,end:b,fade:f})=>{
            const width=ctx.canvas.clientWidth*2;
            ctx.fillStyle='#142128';ctx.fillRect(0,0,width,320);
            ctx.fillStyle='#6cb8c3';
            for (let i=0;i<width;++i) {
              let lo=0,hi=0;
              for (let k=Math.floor(i*n/width);k<(i+1)*n/width;k++) { const sampleV = data[k] ?? 0; lo=Math.min(lo,sampleV);hi=Math.max(hi,sampleV); }
              ctx.fillRect(i,160-hi*152,1,1+(hi-lo)*152);
            }
            if (!looping) return;
            const x=width/n;
            ctx.fillStyle='#feb66540';ctx.fillRect((p.end-p.fade*rate)*x,0,p.fade*rate*x,320);
            for (const [i,k] of [p.start,p.end,p.end-p.fade*rate].entries()) {
              ctx.fillStyle=i===2?'#96edc9':'#feb665';ctx.fillRect(k*x-2,0,4,320);
            }
          };
          /** @param {number} handle @param {number} k @returns {LoopPreview} */
          const moveHandle=(handle,k)=>{
            const mark=zero&&handle!==2?snap(data,k):k;
            return {start:handle===0?clamp(mark,0,b-2):a,end:handle===1?clamp(mark,a+2,n):b,
              fade:handle===2?clamp(b-k,0,Math.min(a,b-a))/rate:f};
          };
          /** @param {LoopPreview} p */
          const commit=p=>act('sample.regionLoop',{i:chosen,...p,end:p.end-1,mode:r.loop_mode==='loop_sustain'?'loop_sustain':'loop_continuous'});
          const canvas=picture(msg('sampler-loop-canvas'),160,wave,(x,y)=>{
            if (!looping || (y>2/3 && !a)) return undefined;
            const handle=y>2/3?2:Math.abs(x*n-a)<Math.abs(x*n-b)?0:1;
            return px=>moveHandle(handle,Math.round(px*n));
          },commit);
          const wrap=h('div',{style:{position:'relative','margin-block':'10px'}},canvas);
          /** @param {number} k */
          const at=k=>'clamp(0px,calc('+100*k/n+'% - 22px),100% - 44px)';
          const handleLabels = [msg('sampler-in'),msg('sampler-out'),msg('sampler-fade')];
          const handleAria = [msg('sampler-loop-start'),msg('sampler-loop-end'),msg('sampler-loop-fade')];
          for (const [i,k] of [a,b,b-f*rate].entries()) {
            if (!looping || (i===2 && !a)) continue;
            const handle=button(handleLabels[i] ?? '',()=>{});
            handle.setAttribute('aria-label',handleAria[i] ?? '');
            Object.assign(handle.style,{position:'absolute',width:'44px',height:'44px',padding:'0',top:(7+i*48)+'px',left:at(k),touchAction:'none'});
            /** @type {number | null} */
            let down = null;
            /** @type {LoopPreview | null} */
            let next = null;
            handle.onpointerdown=e=>{down=e.clientX;handle.setPointerCapture(e.pointerId);};
            handle.onpointermove=e=>{
              if (down==null) return;
              next=moveHandle(i,Math.round(k+(e.clientX-down)*n/wrap.clientWidth));
              handle.style.left=at([next.start,next.end,next.end-next.fade*rate][i] ?? 0);
              const wctx = canvas.getContext('2d');
              if (wctx) wave(wctx,next);
            };
            handle.onpointerup=()=>{down=null;if(next) commit(next);next=null;};
            handle.onpointercancel=()=>{down=null;next=null;handle.style.left=at(k);const wctx = canvas.getContext('2d'); if (wctx) wave(wctx);};
            handle.onkeydown=e=>{
              if (e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
              e.preventDefault();e.stopPropagation();
              commit(moveHandle(i,Math.round(k)+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?100:1)));
            };
            wrap.append(handle);
          }
          const modes=choice(msg('sampler-loop-mode'),[['no_loop',msg('sampler-off')],['one_shot',msg('sampler-one-shot')],['loop_continuous',msg('sampler-loop')],['loop_sustain',msg('sampler-sustain-loop')]],
            typeof r.loop_mode === 'string' ? r.loop_mode : 'no_loop',v=>edit({loop_mode:v}));
          modes.style.flexWrap='wrap';
          for (const bEl of modes.children) { if (bEl instanceof HTMLElement) { bEl.style.minHeight='44px'; bEl.style.minWidth='44px'; } }
          const snapButton=button(msg('sampler-zero'),()=>{zero=!zero;paint(true);});
          snapButton.setAttribute('aria-pressed',String(zero));
          if (looping && !a) box.append(h('div',null,msg('sampler-fade-room-tip')));
          box.append(wrap,line(modes,button(msg('sampler-find-loop'),()=>act('sample.regionFind',{i:chosen})),snapButton));
          const grid=h('div',{style:{display:'grid','grid-template-columns':'repeat(auto-fit,minmax(138px,1fr))',gap:'6px'}});
          const lokeyNum = typeof r.lokey === 'number' ? r.lokey : 0;
          const hikeyNum = typeof r.hikey === 'number' ? r.hikey : 127;
          /** @type {[string, string, number, number, number, number?][]} */
          const fields=[['lokey',msg('sampler-low-key'),0,hikeyNum,0],['hikey',msg('sampler-high-key'),lokeyNum,127,127],
            ['lovel',msg('sampler-low-velocity'),0,hivelNum,0],['hivel',msg('sampler-high-velocity'),typeof r.lovel === 'number' ? r.lovel : 0,127,127],['pitch_keycenter',msg('sampler-root'),0,127,60],['tune',msg('sampler-cents'),-1200,1200,0],
            ['loop_start',msg('sampler-start'),0,b-2,a],['loop_end',msg('sampler-end'),a+1,n-1,b-1],['loop_crossfade',msg('sampler-fade'),0,Math.min(a,b-a)/rate,f,.0001],
            ['volume',msg('sampler-level'),-96,12,0,.1],['pan',msg('sampler-pan'),-100,100,0],['ampeg_release',msg('sampler-release'),0,12,.001,.001]];
          for (const [id,label,min,max,def,step=1] of fields) {
            const key=['lokey','hikey','pitch_keycenter'].includes(id), duration=['loop_crossfade','ampeg_release'].includes(id);
            if (!looping && id.startsWith('loop_')) continue;
            if (key && (r.lokey===-1 || r.hikey===-1)) continue;
            const curVal = r[id];
            const bar=range({id,label,arrow:step,
              format:key?note:duration?time:id==='volume'?(/** @param {number} v */ v=>window.S88Units?window.S88Units.db(Number(v.toFixed(1)),{upTo:1,sign:true}):msg('unit-db',{value:v.toFixed(1)})):(/** @param {number} v */ v=>window.S88Units?window.S88Units.number(v,{upTo:step<1?Math.max(1,Math.ceil(-Math.log10(step))):0}):String(v)),
              parse:key?readNote:duration?seconds:readNumber,min,max:Math.max(min,max),step,value:typeof curVal === 'number' ? curVal : def,def,disabled:min>=max,
              set:(/** @param {number} v @param {string} k */ (v,k)=>{slider=true;edit({[id]:v},'region'+id+k);}),done:()=>{slider=false;paint(true);}});
            bar.style.minHeight='44px';
            bar.addEventListener('keyup',()=>{slider=false;});
            bar.addEventListener('blur',()=>{slider=false;});
            grid.append(bar);
          }
          box.append(grid);
        }
      }
    } else if (op && tr.mode<3) box.append(button(msg('sampler-map-sample'),()=>act('sample.map',{map:F.operator(op),name:tr.name})));
    if (tr.mode!==3 && (rows||op)) box.append(line(button(msg('sampler-save-sfz'),()=>exportZip(0))));
    box.append(line(tr.mode!==3 && captureSet(msg('sampler-keys'),keys,true),captureSet(msg('sampler-velocities'),velocities,false),button(msg(tr.mode===3?'sampler-save-kit':'sampler-render-sfz'),()=>exportZip(1))));
    resize();
  }
  paint();
  return {paint,close(){stop();observer.disconnect();window.removeEventListener('blur',stop);}};
};
})();
