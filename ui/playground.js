// Playground's mixer, drawn. What it plays, and every rule of it, is in ui/os/app/playground-mixer.js.
(function(/** @type {Window & typeof globalThis} */ W){
'use strict';
const {S88:M,S88App:A,S88C:C}=W,msg=W.S88L10n.t;
/** @param {number} x */
const clamp=x=>Math.max(-1,Math.min(1,x));
/** @param {PlayPoint} p */
const distance=p=>Math.hypot(p.x,p.y);
const period=64;
// Shape is playable area. Colour follows the same voice through the strip.
const colors=['#ffb86c','#77dfc5','#a9adff','#ff8d9b','#f5df79','#82cbff'];
/** @type {(()=>void)|undefined} */
let close;
let generation=0;
function unmount(){generation++;close?.();close=undefined;}
/** @type {Window['S88Playground']['mount']} */
async function mount(container,host,back){
  unmount();
  const token=generation,P=W.S88Plain,h=P.h;
  await C.exec('playground.open',{mixer:true});
  if(generation!==token||!A.playground)return;
  const live=A.playground,map=live.map;
  const canvas=h('canvas',{'aria-hidden':'true'}),trace=h('canvas',{'aria-hidden':'true'});
  const field=h('div',{class:'pg-field'},canvas);
  const status=h('output',{class:'pg-status',role:'status'});
  const info=h('div',{class:'pg-info'},msg('pg-how'));
  const title=h('strong',{},msg('pg-start'));
  const top=h('header',{},back&&P.action(msg('pg-back'),{onclick:()=>{unmount();back();}},{symbol:'left'}),title);
  const footer=h('footer',{},h('div',{class:'pg-trace'},trace,status));
  const root=h('section',{class:'pg pl'},top,field,info,footer);
  container.replaceChildren(root);
  const items=map.read();
  /** @param {string} key @param {StudioJson} [values] */
  function run(key,values){
    if(key==='keep'&&!W.confirm(msg('pg-replace')))return;
    if(key==='record'&&live.length()&&!W.confirm(msg('pg-erase')))return;
    const r=map.run(key,values,{confirmed:key==='keep'});
    /** @param {StudioRan} result */
    function done(result){
      if(!result.ok)info.textContent=result.why;
      else if(key==='keep')host?.openArrange?.();
      else if(['again','undo','listen','stop','finish'].includes(key)){
        lastTouch=-1;info.textContent=msg('pg-how');
      }
    }
    if('then' in r)void r.then(done);else done(r);
  }
  const buttons=new Map();
  for(const id of ['play','stop','undo','again','record','finish','listen','keep']){
    const symbol=({play:'play',stop:'stop',undo:'undo',again:'dice',finish:'stop',listen:'play',keep:'right'})[id];
    const b=P.action(msg('pg-'+id),{onclick:()=>run(id)},{...symbol&&{symbol},...id==='keep'&&{variant:'primary'}});
    b.dataset.pg=id;buttons.set(id,b);
    (id==='listen'||id==='keep'?footer:top).append(b);
  }
  const size=()=>{const w=field.clientWidth,h=field.clientHeight;
    return {w,h,rx:Math.max(1,w/2-(w<580?50:70)),ry:Math.max(1,h/2-(w<580?56:76))};};
  let lastTouch=-1;
  /** @param {number} i @param {number} x @param {number} y @param {boolean} begin */
  function move(i,x,y,begin){
    if(!live.can('tug'))return;
    run('tug-'+i,{x:clamp(x),y:clamp(y),begin});
    const v=live.voices[i];
    if(v&&begin){
      lastTouch=i;
      info.textContent=[v.name,v.source,v.traits.filter(t=>t!==v.name).join(' · ')].filter(Boolean).join('   —   ');
    }
  }
  const handles=live.voices.map((voice,i)=>{
    const text=h('b',{}),source=h('small',{}),b=h('button',{class:'pg-node',type:'button','data-pg':'tug-'+i,
      title:msg('pg-key'),'aria-label':items.find(p=>p.key==='tug-'+i)?.label||voice.name},h('span',{},text,source));
    b.style.setProperty('--pg-ink',colors[i]||'white');
    field.append(b);
    b.addEventListener('pointerdown',e=>{
      const p=live.points[i];if(!p||e.button>0||!live.can('tug'))return;
      const {rx,ry}=size(),{x,y}=p;
      const grab=e.pointerId;
      b.setPointerCapture(grab);
      b.classList.add('pg-held');b.style.zIndex='3';
      move(i,x,y,true);
      /** @param {PointerEvent} q */
      function slide(q){
        if(q.pointerId===grab)move(i,x+(q.clientX-e.clientX)/rx,y+(q.clientY-e.clientY)/ry,false);
      }
      /** @param {PointerEvent} q */
      function release(q){
        if(q.pointerId!==grab)return;
        b.classList.remove('pg-held');b.style.zIndex='';
        b.removeEventListener('pointermove',slide);
        b.removeEventListener('lostpointercapture',release);
      }
      b.addEventListener('pointermove',slide);b.addEventListener('lostpointercapture',release);
    });
    b.addEventListener('keydown',e=>{
      const p=live.points[i];if(!p)return;
      const d=e.shiftKey ? .24 : .08;
      const dx=e.key==='ArrowLeft'?-d:e.key==='ArrowRight'?d:0,dy=e.key==='ArrowUp'?-d:e.key==='ArrowDown'?d:0;
      if(!dx&&!dy)return;
      e.preventDefault();e.stopPropagation();move(i,p.x+dx,p.y+dy,!e.repeat);
    });
    b.addEventListener('click',e=>{
      const p=live.points[i];if(e.detail===0&&p)move(i,p.x,p.y,true);
    });
    return {b,text,source};
  });
  /** @param {HTMLCanvasElement} el */
  function paint(el){
    const w=el.clientWidth,h=el.clientHeight,dpr=Math.min(2,W.devicePixelRatio||1);
    if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){
      el.width=Math.round(w*dpr);el.height=Math.round(h*dpr);
    }
    const ctx=el.getContext('2d');
    if(!ctx)throw Error('Missing canvas');
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    return ctx;
  }
  const reduced=W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf=0,stamp='',oldTrace='',idle='';
  function draw(){
    raf=requestAnimationFrame(draw);
    const recording=live.recording(),playing=live.playing(),listening=live.replaying(),length=live.length();
    const time=playing?(M.heardSteps?.()??M.transport?.posSteps??0):0;
    const phase=reduced?0:time/4;
    const now=[recording,playing,listening,length>0,live.can('undo'),live.voices.map(v=>v.sound+v.source),
      Math.ceil(length/16),Math.floor(time/16)].join('/');
    if(stamp!==now){
      stamp=now;
      for(const [id,b] of buttons){
        b.hidden=(id==='play'&&playing)||(id==='stop'&&(!playing||recording))||(id==='record'&&recording)||
          (id==='finish'&&!recording)||(id==='listen'&&listening);
        b.disabled=!live.can(id);
      }
      title.textContent=playing?msg('pg-bar',{n:1+Math.floor(time/16)}):msg('pg-start');
      status.textContent=(recording?msg('pg-recording'):listening?msg('pg-listening'):length?msg('pg-recorded'):msg('pg-ready'))+
        (length?'  ·  '+msg('pg-bar',{n:Math.ceil(length/16)}):'');
      handles.forEach(({b,text,source},i)=>{
        const v=live.voices[i];if(!v)return;
        text.textContent=v.name;source.textContent=v.source||'';b.setAttribute('aria-label',v.name);b.toggleAttribute('disabled',listening);
      });
    }
    const {w,h,rx,ry}=size();
    const idleKey=[now,w,h,trace.clientWidth,trace.clientHeight,W.devicePixelRatio].join('/');
    if(!playing&&idle===idleKey)return;
    idle=playing?'':idleKey;
    const ctx=paint(/** @type {HTMLCanvasElement} */ (canvas));
    ctx.translate(w/2,h/2);
    for(const r of [.25,.5,.75,1]){
      ctx.beginPath();ctx.ellipse(0,0,rx*r,ry*r,0,0,2*Math.PI);
      ctx.strokeStyle='#d4ffff26';ctx.setLineDash([2,5]);ctx.stroke();
    }
    ctx.setLineDash([]);
    const pulse=playing&&!reduced?1-phase%1:0;
    ctx.fillStyle='#d4fff482';ctx.beginPath();ctx.arc(0,0,3+pulse*3,0,Math.PI*2);ctx.fill();
    const frames=live.frames();
    let frame;
    if(listening)for(let i=frames.length-1;i>=0;i--){
      const f=frames[i];if(f&&f.step<=time){frame=f;break;}
    }
    const locations=frame?frame.points:live.points;
    // Keep both members of a duet reachable, even at identical coordinates.
    // The fine stem points back to each exact mix position.
    const handlesAt=locations.map(p=>({x:p.x*rx,y:p.y*ry}));
    const spacing=w<580?54:82;
    for(let pass=0;pass<6;pass++){
      for(const [i,a] of handlesAt.entries())for(let j=0;j<i;j++){
        const b=handlesAt[j];if(!b)continue;
        const dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);
        if(d>=spacing)continue;
        const push=(spacing-d)/2,ux=d?dx/d:1,uy=d?dy/d:0;
        a.x+=ux*push;a.y+=uy*push;b.x-=ux*push;b.y-=uy*push;
      }
    }
    for(const [i,p] of locations.entries()){
      const pos=handlesAt[i],c=colors[i]||'#ffffff',node=handles[i];if(!node||!pos)continue;
      const x=clamp(pos.x/rx)*rx,y=clamp(pos.y/ry)*ry;
      node.source.hidden=locations.some((q,j)=>j!==i&&Math.abs(q.x-p.x)*rx<125&&Math.abs(q.y-p.y)*ry<115);
      if(Math.hypot(x-p.x*rx,y-p.y*ry)>1){
        ctx.strokeStyle=c;ctx.beginPath();ctx.moveTo(p.x*rx,p.y*ry);ctx.lineTo(x,y);ctx.stroke();
      }
      node.b.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
      ctx.strokeStyle=c+'55';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(x,y);ctx.stroke();
      for(let j=0;j<i;j++){
        const q=locations[j];if(!q||Math.hypot(p.x-q.x,p.y-q.y)>=.24)continue;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(handlesAt[j]?.x??0,handlesAt[j]?.y??0);ctx.lineWidth=3;ctx.strokeStyle=c;ctx.stroke();ctx.lineWidth=1;
      }
      const tr=playing&&M.song.tracks[i],step=Math.floor(time);
      const hit=tr&&tr.patterns[listening?Math.floor(step/period):0]?.notes.some(n=>n.s===step%period);
      const r=(w<580?18:26)+(1-distance(p))*6+(!reduced&&hit?5:0);
      ctx.save();ctx.translate(x,y);
      const glow=ctx.createRadialGradient(0,0,2,0,0,r*2.6);
      glow.addColorStop(0,c+(!reduced&&hit?'8c':lastTouch===i?'59':'36'));glow.addColorStop(1,c+'00');ctx.fillStyle=glow;
      ctx.fillRect(-r*3,-r*3,6*r,6*r);
      ctx.strokeStyle=c+'99';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
      for(let k=0;k<18;k++){
        const a=(k/18+phase*.014*(i%2?1:-1))*Math.PI*2;
        const d=r*(.62+.48*Math.sin(a*(i+2)+i+phase*.26));
        ctx.beginPath();ctx.arc(Math.cos(a)*d,Math.sin(a)*d,k%3?2:3.5,0,Math.PI*2);
        ctx.fillStyle=c+(k%3?'aa':'ff');ctx.fill();
      }
      ctx.restore();
    }
    const key=[frames.length,length,trace.clientWidth,trace.clientHeight,recording?time:0,listening?time:0].join('/');
    if(oldTrace===key)return;oldTrace=key;
    const pen=paint(/** @type {HTMLCanvasElement} */ (trace)),tw=trace.clientWidth,th=trace.clientHeight;
    const end=Math.max(64,Math.ceil(length/64)*64);
    frames.forEach((f,k)=>{
      const x=f.step*tw/end,width=((frames[k+1]?.step??length)-f.step)*tw/end;
      for(const [i,m] of f.mix.entries()){
        pen.globalAlpha=m.level/85;pen.fillStyle=colors[i]||'#fff';
        pen.fillRect(x,i*th/6,width+.25,th/6-1);
      }
    });
    if(listening||recording){pen.globalAlpha=1;pen.fillStyle='white';pen.fillRect((recording?length:time)*tw/end,0,2,th);}
  }
  close=()=>{cancelAnimationFrame(raf);live.dispose();container.replaceChildren();};
  draw();
}
W.S88Playground={stop:unmount,mount};
})(window);
