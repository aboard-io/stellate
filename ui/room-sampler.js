// A region is a rectangle in MIDI coordinates. Both pictures preview a drag
// locally and commit a single document step on pointer-up.
(function () {
'use strict';
const {S88:M,S88Plain:{h,range,choice,menu},S88SFZ:F,S88Inst:I,S88C:C}=window;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const note=n=>window.S88MusicLabels.noteName(n,true);
const readNote=s=>F.note(s.trim().replace('♯','#').replace('♭','b'));
const time=v=>v>0 && v<1?Number((v*1000).toPrecision(4))+' ms':Number(v.toFixed(4))+' s';
const seconds=s=>parseFloat(s)*(/ms$/i.test(s.trim())?.001:1);
function pickMenu(at,items,label) {
  const box=menu(at,items,{label});
  for (const b of box.querySelectorAll('button')) b.style.minHeight='44px';
}
const button=(label,onclick)=>h('button',{type:'button',class:'pl-b',style:{'min-height':'44px','min-width':'44px'},onclick},label);
async function dropped(entries) {
  const files=[];
  async function visit(entry,depth) {
    if (depth>40 || files.length>=65536) throw Error('Folder exceeds the sampler limits');
    if (entry.isFile) {
      const f=await new Promise((ok,no)=>entry.file(ok,no));
      files.push({relativePath:entry.fullPath.slice(1),name:f.name,size:f.size,arrayBuffer:()=>f.arrayBuffer()});
    } else {
      const reader=entry.createReader();
      for (;;) {
        const children=await new Promise((ok,no)=>reader.readEntries(ok,no));
        if (!children.length) break;
        for (const child of children) await visit(child,depth+1);
      }
    }
  }
  for (const e of entries) await visit(e,0);
  return files;
}
function picture(name,height,draw,start,commit) {
  const canvas=h('canvas',{'aria-label':name,style:{display:'block',width:'100%',height:height+'px','touch-action':'none','border-radius':'8px'}});
  const ctx=canvas.getContext('2d');
  const point=e=>{
    const b=canvas.getBoundingClientRect();
    return [clamp((e.clientX-b.left)/b.width,0,1),clamp((e.clientY-b.top)/b.height,0,1)];
  };
  let drag,preview;
  canvas.onpointerdown=e=>{
    drag=start(...point(e));
    if (!drag) return;
    canvas.setPointerCapture(e.pointerId);
    preview=drag(...point(e)); draw(ctx,preview);
  };
  canvas.onpointermove=e=>{ if (drag) { preview=drag(...point(e)); draw(ctx,preview); } };
  canvas.onpointercancel=()=>{drag=null;draw(ctx);};
  canvas.onpointerup=()=>{if (drag) { drag=null;commit(preview); }};
  // Measure after mounting. Both axes use two drawing units per CSS pixel.
  canvas.resize=()=>{
    const dpr=window.devicePixelRatio||1;
    canvas.width=Math.round(canvas.clientWidth*dpr);
    canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr/2,0,0,dpr/2,0,0);
    draw(ctx,preview);
  };
  return canvas;
}
function snap(data,n) {
  for (let d=0;d<Math.min(data.length/10,1024);d++)
    for (const i of [n-d,n+d]) if (data[i-1]<0 && data[i]>=0) return i;
  return n;
}
window.S88Rooms.made.sampler=(el,g)=>{
  let chosen=0, messages=[],busy=false, choices=[],files=[],zero=true,last,slider=false;
  let options=[],retry,filter,zoom=false,origin=48,stack=[],lastHit='',playing;
  const resize=()=>panel.querySelectorAll('canvas').forEach(c=>c.resize());
  const observer=new ResizeObserver(resize);
  let hearButton;
  function stop() {
    if (!playing) return;
    clearTimeout(playing.timer);
    if (playing.solo) M.call('noteOff',playing.track,playing.key);
    else M.noteOff(playing.track,playing.key);
    playing=null;
    if (hearButton) hearButton.textContent='Hear';
  }
  function hear(key,vel,i,held=false) {
    stop();
    M.start(); M.flush?.();
    const track=t();
    if (i==null) M.noteOn(track,key,vel);
    else M.call('noteOn',track,key,vel,i);
    playing={track,key,solo:i!=null,timer:held?null:setTimeout(stop,2500)};
    if (i!=null && hearButton) hearButton.textContent='Stop region';
  }
  const t=()=>g.U.t, track=()=>M.song.tracks[t()], map=()=>track()?.patch?.sampler;
  const panel=h('div',{style:{height:'100%',overflow:'auto',padding:'12px','box-sizing':'border-box'}});
  el.replaceChildren(panel);
  observer.observe(panel);
  window.addEventListener('blur',stop);
  const line=(...kids)=>h('div',{style:{display:'flex','align-items':'center',gap:'6px','flex-wrap':'wrap','margin-block':'6px'}},...kids);
  function act(id,args,merge) {
    const a={t:t(),...args}, why=C.whyNot(id,a);
    if (why) { messages=[why]; paint(true); return; }
    g.act(id,a,merge);
  }
  async function read(task) {
    if (busy) return;
    busy=true;messages=['Reading files…'];paint(true);
    try { await task(); } catch (e) { messages=[String(e.message||e)]; }
    finally { busy=false;paint(true); }
  }
  async function load(f,keep) {
    const tr=track(), target=t();
    if (!tr || tr.mode>=3) throw Error('Choose a pitched track before importing');
    retry=f;
    if (!keep) options=[];
    const plan=await F.prepare(files,f,keep,options);
    if (!plan?.parts.length) { messages=[f.name+' — No playable regions',...plan?.warnings||[]]; return; }
    F.collecting(true);
    try {
      const p=await I.load(plan,true);
      if (t()!==target || track()!==tr) throw Error(f.name+' — Track changed during import');
      const why=C.whyNot('sample.map',{t:target,map:p.sampler,name:p.name});
      if (why || p.first<0) throw Error(f.name+' — '+(why||'No playable recordings'));
      messages=['Loaded '+p.got+' of '+p.of+' regions'+(keep?.label?' · '+keep.label:'')+
        (p.of>p.got?' · Omitted '+(p.of-p.got)+' regions.':'')+(keep?.warning?' '+keep.warning:''),...p.warnings];
      chosen=0; filter=null; stack=[]; lastHit=''; zoom=false;
      origin=clamp((p.sampler.regions[0].pitch_keycenter??60)-3,0,121);
      act('sample.map',{map:p.sampler,name:p.name});
      options=[]; retry=null;
      if (choices.length===1) { files=[]; choices=[]; }
    } finally { F.collecting(false); }
  }
  const open=input=>read(async()=>{
    retry=null; options=[];
    files=input[0]?.read?input:await F.files(input[0]?.isDirectory!=null?await dropped(input):input,true);
    choices=files.filter(f=>/\.(sfz|sf2)$/i.test(f.name)).sort((a,b)=>a.path.split('/').length-b.path.split('/').length);
    if (!choices.length) throw Error('Include an SFZ or SoundFont');
    if (choices.length===1) await load(choices[0]);
    else messages=['Choose an instrument'];
  });
  function pick(folder) {
    const input=h('input',{type:'file',multiple:true});
    if (folder) input.webkitdirectory=true;
    input.onchange=()=>open([...input.files]); input.click();
  }
  const keys=new Set([36,48,60,72,84]), velocities=new Set([64,112]);
  const exportZip=render=>act('sample.sfz',{keys:[...keys],velocities:[...velocities],render});
  function captureSet(label,values,key) {
    const fmt=key?note:String;
    return button(label+' · '+[...values].sort((a,b)=>a-b).map(fmt).join(' '),e=>{
      pickMenu(e.currentTarget,Array.from({length:key?128:127},(_,i)=>{
        const n=key?i:i+1;
        return {label:fmt(n),on:values.has(n),go:()=>{
          if (!values.has(n)) values.add(n);
          else if (values.size>1) values.delete(n);
          paint(true);
        }};
      }),label);
    });
  }
  function paint(force=false) {
    const tr=track(), rows=map()?.regions, op=tr?.patch?.ops?.find(o=>o.type==='SAMPLE');
    const pending=g.samplerFiles;
    if (pending) { g.samplerFiles=null; open(pending); return; }
    if (slider || (force!==true && last===tr)) return;
    if (last!==tr) { stop(); stack=[]; lastHit=''; }
    last=tr;
    const box=h('div',{style:{'max-width':'780px',margin:'auto'}});
    panel.replaceChildren(box);
    box.append(line(h('strong',null,tr?.name||'Sampler'),button('Files',()=>pick(false)),button('Folder',()=>pick(true)),
      button('Undo',()=>{stop();g.undo();paint(true);})));
    if (choices.length>1) box.append(line(button('Instrument',e=>pickMenu(e.currentTarget,
      choices.map(f=>({label:f.path,go:()=>read(()=>load(f))})),'Instrument'))));
    if (retry && options.length && !busy) box.append(line(button('Load one layer',e=>pickMenu(e.currentTarget,
      options.map(o=>({label:o.summary,off:!o.ok,go:()=>read(()=>load(retry,o.keep))})),'Load one layer'))));
    if (messages.length) box.append(h('div',{role:'status',style:{'overflow-wrap':'anywhere'}},messages[0],
      messages.length>1 && h('details',null,h('summary',{style:{'min-height':'44px','line-height':'44px'}},'Import notes · '+(messages.length-1)),messages.slice(1).map(x=>h('div',null,x)))));
    if (busy || !tr || tr.mode===4) return;
    if (rows?.length && tr.mode<3) {
      chosen=clamp(chosen,0,rows.length-1);
      const r=rows[chosen], s=M.samples[r.sample];
      const edit=(values,merge)=>act('sample.region',{i:chosen,values},merge);
      const bounds=r=>[r.lokey??0,r.hikey??127,r.lovel??0,r.hivel??127];
      const name=i=>{
        const v=rows[i];
        return v.region_label||v.group_label||M.samples[v.sample]?.name||'Silence';
      };
      const describe=i=>{
        const v=rows[i], [a,b,c,d]=bounds(v);
        return [i+1,name(i),a<0?'Pedal':note(a)+'–'+note(b),c+'–'+d,
          v.sw_last!=null && note(v.sw_last),v.seq_position && 'Take '+v.seq_position].filter(Boolean).join(' · ');
      };
      const audition=(i,held=false)=>{
        const v=rows[i],[a,b,c,d]=bounds(v);
        hear(a<0?60:clamp(v.pitch_keycenter??60,a,b),Math.max(1,Math.round((c+d)/2)),i,held);
      };
      const change=(i,play=false)=>{
        stop();chosen=i;
        const [a,b]=bounds(rows[i]);
        if (a>=0 && (origin>b || origin+6<a)) origin=clamp(Math.floor((a+b)/2)-3,0,121);
        if (play) audition(i);
        paint(true);
      };
      const all=rows.map((_,i)=>i);
      const visible=filter?all.filter(i=>rows[i][filter.id]===filter.value):all;
      if (!visible.length || !visible.includes(chosen)) { filter=null; paint(true); return; }
      const step=by=>change(visible[(visible.indexOf(chosen)+by+visible.length)%visible.length]);
      const pickRows=(at,ids)=>pickMenu(at,ids.map(i=>({label:describe(i),on:i===chosen,go:()=>change(i,true)})),'Region');
      hearButton=button(playing?.solo?'Stop region':'Hear',()=>playing?.solo?stop():audition(chosen,true));
      const nav=line(button('Previous',()=>step(-1)),button((chosen+1)+' / '+rows.length+' · '+name(chosen),e=>pickRows(e.currentTarget,visible)),
        button('Next',()=>step(1)),hearButton);
      if (stack.length>1) nav.append(button(stack.length+' here',e=>pickRows(e.currentTarget,stack)));
      for (const [id,label] of [['group','Group'],['sw_last','Switch'],['seq_position','Take'],['lovel','Layer']]) {
        const values=[...new Set(rows.map(v=>v[id]))].filter(x=>x!=null);
        if (!values.length || (values.length===1 && rows.every(v=>v[id]!=null))) continue;
        const fmt=x=>id==='sw_last'?note(x):String(x);
        const pick=value=>{
          filter=value==null?null:{id,value}; stack=[]; lastHit='';
          change(value==null?chosen:rows.findIndex(v=>v[id]===value));
        };
        nav.append(button(filter?.id===id?label+' '+fmt(filter.value):label,e=>pickMenu(e.currentTarget,
          [{label:'All',go:()=>pick(null)},...values.map(x=>({label:fmt(x),on:filter?.id===id && filter.value===x,go:()=>pick(x)}))],label)));
      }
      const from=zoom?origin:0,count=zoom?7:128;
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
        function rect(i,v,active) {
          const [a,b,c,d]=bounds(v);
          if (b<from || a>=from+count) return;
          const x=Math.max(0,a-from)*unit,y=(127-d)*2.5;
          const w=(Math.min(b+1,from+count)-Math.max(a,from))*unit,h=(d-c+1)*2.5;
          ctx.fillStyle=active?'#feb665de':'hsla('+(165+i*37%100)+',55%,54%,.33)';
          ctx.fillRect(x,y,w,h);
          ctx.strokeStyle=active?'#ffe4ac':'#a0e4e6';ctx.lineWidth=active?4:2;
          ctx.strokeRect(x,y,w,h);
          if (w>86 && h>34) {
            ctx.fillStyle=active?'#172329':'#ffffff';ctx.font='30px sans-serif';
            ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
            ctx.fillText((i+1)+' '+name(i),x+6,y+30);ctx.restore();
          }
        }
        const sel=preview?.i??chosen;
        for (const i of visible) if (i!==sel) rect(i,rows[i],false);
        rect(sel,preview?.values||rows[sel],true);
      };
      const start=(x,y)=>{
        const key=from+Math.min(count-1,Math.floor(x*count)), vel=clamp(127-Math.floor(y*144),1,127);
        if (y>=320/360) { hear(key,90); origin=clamp(key-3,0,121); zoom=true; paint(true); return; }
        const hits=visible.filter(i=>{const [a,b,c,d]=bounds(rows[i]);return key>=a && key<=b && vel>=c && vel<=d;});
        if (!hits.length) return;
        const i=hits.includes(chosen)?chosen:hits[0], [a,b,c,d]=bounds(rows[i]);
        const left=key-a<(b-a)*.22, right=b-key<(b-a)*.22, bottom=vel-c<(d-c)*.22, top=d-vel<(d-c)*.22;
        return (px,py)=>{
          let dx=Math.round((px-x)*count),dy=Math.round((y-py)*144);
          if (!dx && !dy) return {i,hits,key};
          if (left||right) { if (!top&&!bottom) dy=0; }
          else if (top||bottom) dx=0;
          dx=clamp(dx,right?a-b:-a,left?b-a:127-b);
          dy=clamp(dy,top?c-d:-c,bottom?d-c:127-d);
          return {i,values:{...rows[i],lokey:a+(right?0:dx),hikey:b+(left?0:dx),lovel:c+(top?0:dy),hivel:d+(bottom?0:dy)}};
        };
      };
      box.append(nav,picture('Key and velocity ranges',180,draw,start,p=>{
        if (p.hits) {
          stack=p.hits;
          const hit=stack.join(',');
          const i=lastHit===hit?stack[(stack.indexOf(chosen)+1)%stack.length]:p.i;
          lastHit=hit; origin=clamp(p.key-3,0,121); change(i,true);
        } else { chosen=p.i; stack=[]; lastHit=''; edit(p.values); paint(true); }
      }));
      const keyboard=line();
      keyboard.setAttribute('aria-label','Keyboard');
      keyboard.style.gap='2px';
      for (let k=origin;k<origin+7;k++) {
        const press=held=>hear(k,clamp(Math.round(((r.lovel??1)+(r.hivel??127))/2),1,127),null,held);
        const key=button(note(k),e=>{ if (!e.detail) press(false); });
        key.style.touchAction='none';
        key.onpointerdown=e=>{key.setPointerCapture(e.pointerId);press(true);};
        key.onpointerup=key.onpointercancel=key.onlostpointercapture=()=>{
          if (playing?.key===k && !playing.solo) stop();
        };
        const black=window.S88Keybed.black(k);
        Object.assign(key.style,{background:black?'#192a34':'#e1ebed',color:black?'#fff':'#172329',padding:'0',flex:'1'});
        keyboard.append(key);
      }
      const move=d=>{origin=clamp(origin+d,0,121);paint(true);};
      box.append(keyboard,line(button('−7',()=>move(-7)),button('+7',()=>move(7)),
        button(zoom?'All keys':'Zoom',()=>{zoom=!zoom;paint(true);})));
      if (s) {
        const data=s.data;
        if (!data) M.sampleData(s).then(d=>{if (d && last===tr) paint(true);});
        else {
          const n=data.length,rate=s.rate,a=r.loop_start??0,b=(r.loop_end??n-1)+1,f=r.loop_crossfade||0;
          const looping=r.loop_mode?.startsWith('loop_');
          const wave=(ctx,p={start:a,end:b,fade:f})=>{
            const width=ctx.canvas.clientWidth*2;
            ctx.fillStyle='#142128';ctx.fillRect(0,0,width,320);
            ctx.fillStyle='#6cb8c3';
            for (let i=0;i<width;++i) {
              let lo=0,hi=0;
              for (let k=Math.floor(i*n/width);k<(i+1)*n/width;k++) {lo=Math.min(lo,data[k]);hi=Math.max(hi,data[k]);}
              ctx.fillRect(i,160-hi*152,1,1+(hi-lo)*152);
            }
            if (!looping) return;
            const x=width/n;
            ctx.fillStyle='#feb66540';ctx.fillRect((p.end-p.fade*rate)*x,0,p.fade*rate*x,320);
            for (const [i,k] of [p.start,p.end,p.end-p.fade*rate].entries()) {
              ctx.fillStyle=i===2?'#96edc9':'#feb665';ctx.fillRect(k*x-2,0,4,320);
            }
          };
          const moveHandle=(handle,k)=>{
            const mark=zero&&handle!==2?snap(data,k):k;
            return {start:handle===0?clamp(mark,0,b-2):a,end:handle===1?clamp(mark,a+2,n):b,
              fade:handle===2?clamp(b-k,0,Math.min(a,b-a))/rate:f};
          };
          const commit=p=>act('sample.regionLoop',{i:chosen,...p,end:p.end-1,mode:r.loop_mode==='loop_sustain'?'loop_sustain':'loop_continuous'});
          const canvas=picture('Loop start and end above, fade below',160,wave,(x,y)=>{
            if (!looping || (y>2/3 && !a)) return;
            const handle=y>2/3?2:Math.abs(x*n-a)<Math.abs(x*n-b)?0:1;
            return px=>moveHandle(handle,Math.round(px*n));
          },commit);
          const wrap=h('div',{style:{position:'relative','margin-block':'10px'}},canvas);
          const at=k=>'clamp(0px,calc('+100*k/n+'% - 22px),100% - 44px)';
          for (const [i,k] of [a,b,b-f*rate].entries()) {
            if (!looping || (i===2 && !a)) continue;
            const handle=button(['In','Out','Fade'][i],()=>{});
            handle.setAttribute('aria-label',['Loop start','Loop end','Loop fade'][i]);
            Object.assign(handle.style,{position:'absolute',width:'44px',height:'44px',padding:'0',top:(7+i*48)+'px',left:at(k),touchAction:'none'});
            let down,next;
            handle.onpointerdown=e=>{down=e.clientX;handle.setPointerCapture(e.pointerId);};
            handle.onpointermove=e=>{
              if (down==null) return;
              next=moveHandle(i,Math.round(k+(e.clientX-down)*n/wrap.clientWidth));
              handle.style.left=at([next.start,next.end,next.end-next.fade*rate][i]);
              wave(canvas.getContext('2d'),next);
            };
            handle.onpointerup=()=>{down=null;if(next) commit(next);next=null;};
            handle.onpointercancel=()=>{down=null;next=null;handle.style.left=at(k);wave(canvas.getContext('2d'));};
            handle.onkeydown=e=>{
              if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
              e.preventDefault();e.stopPropagation();
              commit(moveHandle(i,Math.round(k)+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?100:1)));
            };
            wrap.append(handle);
          }
          const modes=choice('Loop mode',[['no_loop','Off'],['one_shot','One shot'],['loop_continuous','Loop'],['loop_sustain','Sustain loop']],
            r.loop_mode||'no_loop',v=>edit({loop_mode:v}));
          modes.style.flexWrap='wrap';
          for (const b of modes.children) { b.style.minHeight='44px'; b.style.minWidth='44px'; }
          const snapButton=button('Zero',()=>{zero=!zero;paint(true);});
          snapButton.setAttribute('aria-pressed',String(zero));
          if (looping && !a) box.append(h('div',null,'Move In past the start of the recording to make room for a fade.'));
          box.append(wrap,line(modes,button('Find a loop',()=>act('sample.regionFind',{i:chosen})),snapButton));
          const grid=h('div',{style:{display:'grid','grid-template-columns':'repeat(auto-fit,minmax(138px,1fr))',gap:'6px'}});
          const fields=[['lokey','Low key',0,r.hikey??127,0],['hikey','High key',r.lokey??0,127,127],
            ['lovel','Low velocity',0,r.hivel??127,0],['hivel','High velocity',r.lovel??0,127,127],['pitch_keycenter','Root',0,127,60],['tune','Cents',-1200,1200,0],
            ['loop_start','Start',0,b-2,a],['loop_end','End',a+1,n-1,b-1],['loop_crossfade','Fade',0,Math.min(a,b-a)/rate,f,.0001],
            ['volume','Level',-96,12,0,.1],['pan','Pan',-100,100,0],['ampeg_release','Release',0,12,.001,.001]];
          for (const [id,label,min,max,def,step=1] of fields) {
            const key=['lokey','hikey','pitch_keycenter'].includes(id), duration=['loop_crossfade','ampeg_release'].includes(id);
            if (!looping && id.startsWith('loop_')) continue;
            if (key && (r.lokey===-1 || r.hikey===-1)) continue;
            const bar=range({id,label,arrow:step,
              format:key?note:duration?time:id==='volume'?v=>v.toFixed(1)+' dB':String,
              parse:key?readNote:duration?seconds:parseFloat,min,max:Math.max(min,max),step,value:r[id]??def,def,disabled:min>=max,
              set:(v,k)=>{slider=true;edit({[id]:v},'region'+id+k);},done:()=>{slider=false;paint(true);}});
            bar.style.minHeight='44px';
            bar.addEventListener('keyup',()=>{slider=false;});
            bar.addEventListener('blur',()=>{slider=false;});
            grid.append(bar);
          }
          box.append(grid);
        }
      }
    } else if (op && tr.mode<3) box.append(button('Map sample',()=>act('sample.map',{map:F.operator(op),name:tr.name})));
    if (tr.mode!==3 && (rows||op)) box.append(line(button('Save SFZ',()=>exportZip(0))));
    box.append(line(tr.mode!==3 && captureSet('Keys',keys,true),captureSet('Velocities',velocities,false),button(tr.mode===3?'Save kit':'Render SFZ',()=>exportZip(1))));
    resize();
  }
  paint();
  return {paint,close(){stop();observer.disconnect();window.removeEventListener('blur',stop);}};
};
})();
