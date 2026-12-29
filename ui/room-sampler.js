// A region is a rectangle in MIDI coordinates. Both pictures preview a drag
// locally and commit a single document step on pointer-up.
(function () {
'use strict';
const {S88:M,S88Plain:{h,range},S88SFZ:F,S88Inst:I,S88C:C}=window;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const button=(label,onclick)=>h('button',{type:'button',class:'pl-b',style:{'min-height':'44px'},onclick},label);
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
  const canvas=h('canvas',{width:1200,height:height*2,'aria-label':name,style:{display:'block',width:'100%',height:height+'px','touch-action':'none','border-radius':'8px'}});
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
  draw(ctx);
  return canvas;
}
function snap(data,n) {
  for (let d=0;d<Math.min(data.length/10,1024);d++)
    for (const i of [n-d,n+d]) if (data[i-1]<0 && data[i]>=0) return i;
  return n;
}
window.S88Rooms.made.sampler=(el,g)=>{
  let chosen=0, messages=[],busy=false, choices=[],files=[],zero=true,last,slider=false;
  const t=()=>g.U.t, track=()=>M.song.tracks[t()], map=()=>track()?.patch?.sampler;
  const panel=h('div',{style:{height:'100%',overflow:'auto',padding:'12px','box-sizing':'border-box'}});
  el.replaceChildren(panel);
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
  async function load(f) {
    const tr=track(), target=t();
    if (!tr || tr.mode>=3) throw Error('Choose a pitched track before importing');
    const plan=await F.prepare(files,f);
    if (!plan?.parts.length) { messages=['No playable regions',...plan?.warnings||[]]; return; }
    const p=await I.load(plan);
    if (t()!==target || track()!==tr) throw Error('Track changed during import');
    messages=[p.got+' of '+p.of+' regions',...p.warnings];
    if (p.first<0) return;
    chosen=0;
    act('sample.map',{map:p.sampler,name:p.name});
    if (choices.length===1) { files=[]; choices=[]; }
  }
  const open=input=>read(async()=>{
    files=await F.files(input[0]?.isDirectory!=null?await dropped(input):input,true);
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
  const keys=h('input',{'aria-label':'Keys',value:'36 48 60 72 84',style:{height:'44px',width:'9em'}});
  const velocities=h('input',{'aria-label':'Velocities',value:'64 112',style:{height:'44px',width:'6em'}});
  const numbers=input=>input.value.trim().split(/[ ,]+/).map(Number);
  const exportZip=render=>act('sample.sfz',{keys:numbers(keys),velocities:numbers(velocities),render});
  function paint(force=false) {
    const tr=track(), rows=map()?.regions, op=tr?.patch?.ops?.find(o=>o.type==='SAMPLE');
    const pending=g.samplerFiles;
    if (pending) { g.samplerFiles=null; open(pending); return; }
    if (slider || (force!==true && last===tr)) return;
    last=tr;
    const box=h('div',{style:{'max-width':'780px',margin:'auto'}});
    panel.replaceChildren(box);
    box.append(line(h('strong',null,tr?.name||'Sampler'),button('Files',()=>pick(false)),button('Folder',()=>pick(true))));
    if (choices.length>1) {
      const select=h('select',{'aria-label':'Instrument',style:{height:'44px','max-width':'75%'}},choices.map((f,i)=>h('option',{value:String(i)},f.path)));
      box.append(line(select,button('Load',()=>read(()=>load(choices[select.selectedIndex])))));
    }
    if (messages.length) box.append(h('div',{role:'status',style:{'overflow-wrap':'anywhere'}},messages[0],
      messages.length>1 && h('details',null,h('summary',null,'Import notes · '+(messages.length-1)),messages.slice(1).map(x=>h('div',null,x)))));
    if (busy || !tr || tr.mode===4) return;
    if (rows?.length && tr.mode<3) {
      chosen=clamp(chosen,0,rows.length-1);
      const r=rows[chosen], s=M.samples[r.sample];
      const edit=(values,merge)=>act('sample.region',{i:chosen,values},merge);
      const change=i=>{chosen=i;paint(true);};
      const bounds=r=>[r.lokey??0,r.hikey??127,r.lovel??0,r.hivel??127];
      const draw=(ctx,preview)=>{
        ctx.fillStyle='#142128';ctx.fillRect(0,0,1200,360);
        for (let i=0;i<128;++i) {
          ctx.fillStyle=[1,3,6,8,10].includes(i%12)?'#16242c':'#d1d9da';
          ctx.fillRect(i*1200/128,316,8,44);
          if (i%12===0) {ctx.fillStyle='#53636c';ctx.fillRect(i*1200/128,0,2,316);}
        }
        function rect(i,v,active) {
          const [a,b,c,d]=bounds(v);
          ctx.fillStyle=active?'#feb665d9':'#78c5ce77';
          ctx.fillRect(a*1200/128,(127-d)*316/128,(b-a+1)*1200/128,(d-c+1)*316/128);
          if (active) {ctx.fillStyle='#ff9342';ctx.fillRect((v.pitch_keycenter??60)*1200/128,316,9,44);}
        }
        const sel=preview?.i??chosen;
        rows.forEach((v,i)=>{if (i!==sel) rect(i,v,false);});
        rect(sel,preview?.values||rows[sel],true);
      };
      const start=(x,y)=>{
        const key=Math.min(127,Math.floor(x*128)), vel=clamp(127-Math.floor(y*360/316*128),0,127);
        const hits=rows.map((v,i)=>i).filter(i=>{const [a,b,c,d]=bounds(rows[i]);return key>=a && key<=b && vel>=c && vel<=d;});
        if (!hits.length) return;
        const i=hits.includes(chosen)?chosen:hits[0], [a,b,c,d]=bounds(rows[i]);
        const left=key-a<(b-a)*.22, right=b-key<(b-a)*.22, bottom=vel-c<(d-c)*.22, top=d-vel<(d-c)*.22;
        return (px,py)=>{
          let dx=Math.round((px-x)*128),dy=Math.round((y-py)*360/316*128);
          if (left||right) { if (!top&&!bottom) dy=0; }
          else if (top||bottom) dx=0;
          dx=clamp(dx,right?a-b:-a,left?b-a:127-b);
          dy=clamp(dy,top?c-d:-c,bottom?d-c:127-d);
          return {i,values:{...rows[i],lokey:a+(right?0:dx),hikey:b+(left?0:dx),lovel:c+(top?0:dy),hivel:d+(bottom?0:dy)}};
        };
      };
      box.append(line(button('Previous',()=>change(chosen-1)),h('span',null,(chosen+1)+' / '+rows.length+' · '+(s?.name||'Silence')),button('Next',()=>change(chosen+1))),
        picture('Key and velocity ranges',180,draw,start,p=>{chosen=p.i;edit(p.values);paint(true);}));
      if (s) {
        const data=s.data;
        if (!data) M.sampleData(s).then(d=>{if (d && last===tr) paint(true);});
        else {
          const n=data.length,rate=s.rate,a=r.loop_start??0,b=(r.loop_end??n-1)+1,f=r.loop_crossfade||0;
          const wave=(ctx,p={start:a,end:b,fade:f})=>{
            ctx.fillStyle='#142128';ctx.fillRect(0,0,1200,240);
            ctx.fillStyle='#6cb8c3';
            for (let i=0;i<1200;++i) {
              let lo=0,hi=0;
              for (let k=Math.floor(i*n/1200);k<(i+1)*n/1200;k++) {lo=Math.min(lo,data[k]);hi=Math.max(hi,data[k]);}
              ctx.fillRect(i,120-hi*116,1,1+(hi-lo)*116);
            }
            const x=1200/n;
            ctx.fillStyle='#feb66540';ctx.fillRect((p.end-p.fade*rate)*x,0,p.fade*rate*x,240);
            for (const [i,k] of [p.start,p.end,p.end-p.fade*rate].entries()) {
              ctx.fillStyle=i===2?'#96edc9':'#feb665';ctx.fillRect(k*x-2,0,4,240);
              ctx.fillRect(clamp(k*x-20,0,1160),i===2?204:0,40,36);
            }
          };
          const drag=(x,y)=>{
            const handle=y>.64?2:Math.abs(x*n-a)<Math.abs(x*n-b)?0:1;
            return px=>{
              const k=Math.round(px*n), mark=zero&&handle!==2?snap(data,k):k;
              return {start:handle===0?clamp(mark,0,b-2):a,end:handle===1?clamp(mark,a+2,n):b,
                fade:handle===2?clamp(b-k,0,Math.min(a,b-a))/rate:f};
            };
          };
          box.append(picture('Loop start and end above, fade below',120,wave,drag,p=>act('sample.regionLoop',{i:chosen,...p,end:p.end-1,mode:r.loop_mode==='loop_sustain'?'loop_sustain':'loop_continuous'})));
          const modes=['no_loop','one_shot','loop_continuous','loop_sustain'];
          box.append(line(h('select',{'aria-label':'Loop mode',style:{height:'44px'},onchange:e=>edit({loop_mode:e.target.value})},
            modes.map(v=>h('option',{value:v,selected:v===(r.loop_mode||'no_loop')},v.replaceAll('_',' ')))),
            button('Find a loop',()=>act('sample.regionFind',{i:chosen})),button(zero?'Zero ✓':'Zero',()=>{zero=!zero;paint(true);})));
          const grid=h('div',{style:{display:'grid','grid-template-columns':'repeat(auto-fit,minmax(138px,1fr))',gap:'6px'}});
          const fields=[['lokey','Low key',0,r.hikey??127,0],['hikey','High key',r.lokey??0,127,127],
            ['lovel','Soft',0,r.hivel??127,0],['hivel','Loud',r.lovel??0,127,127],['pitch_keycenter','Root',0,127,60],['tune','Cents',-1200,1200,0],
            ['loop_start','Start',0,b-2,a],['loop_end','End',a+1,n-1,b-1],['loop_crossfade','Fade · s',0,Math.min(a,b-a)/rate,f,.0001],
            ['volume','Level · dB',-96,12,0,.1],['pan','Pan',-100,100,0],['ampeg_release','Release · s',0,12,.001,.001]];
          for (const [id,label,min,max,def,step=1] of fields) {
            const bar=range({id,label,min,max:Math.max(min,max),step,value:r[id]??def,def,disabled:min>=max,
              set:(v,k)=>{slider=true;edit({[id]:v},'region'+id+k);},done:()=>{slider=false;paint(true);}});
            bar.style.minHeight='44px';grid.append(bar);
          }
          box.append(grid);
        }
      }
    } else if (op && tr.mode<3) box.append(button('Map sample',()=>act('sample.map',{map:F.operator(op),name:tr.name})));
    if (tr.mode!==3 && (rows||op)) box.append(line(button('Save SFZ',()=>exportZip(0))));
    box.append(line(tr.mode!==3 && ['Keys',keys],'Velocities',velocities,button(tr.mode===3?'Save kit':'Render SFZ',()=>exportZip(1))));
  }
  paint();
  return {paint};
};
})();
