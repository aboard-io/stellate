// The Sound Mixer shares the genre field's seats, clock and command map, and its size and surface. Nothing is written on it: a player
// is its picture, and what can be done lies over the field as signs. What it has to say, says() gives to the line under both.
// A stroke previews the route. Only releasing it writes a musical edit.
(function(/** @type {Window & typeof globalThis} */ W){
'use strict';
const msg=W.S88L10n.t;
/** @param {number} n */
const bound=n=>Math.max(-1,Math.min(1,n));
/** @type {Window['S88Playground']['stage']} */
function stage(live,run,select,ink){
  const P=W.S88Plain,h=P.h;
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  const area=h('div',{class:'pg-field'},canvas);
  /** @param {string} id @param {string} symbol @param {()=>void} go @param {'toggle'|'standard'} [variant] */
  const over=(id,symbol,go,variant='standard')=>{
    const b=P.action('',{onclick:go,'aria-label':msg('pg-'+id),title:msg('pg-'+id)},{compact:true,symbol,variant});
    b.dataset.pg=id;return b;
  };
  const clear=over('clear-loop','erase',()=>{if(focus>=0)void run('motion-'+focus,{points:[]});});
  const unlink=over('disconnect','close',()=>{
    linking=false;leader=-1;void run('ensemble',{leader:-1,partner:-1,mode:'off'});
  });
  const connect=over('connect','link',()=>{linking=!linking;leader=-1;describe();},'toggle');
  const bar=h('div',{class:'pf-scale'},clear,unlink,connect);
  const box=h('section',{class:'pf-surface pg-stage','aria-label':msg('pg-mixer')},area,bar);
  let linking=false,said='',leader=-1,focus=-1,last='',drawn=-1,previous=-1,reply='';
  /** @type {Map<number,{el:HTMLButtonElement,name:string}>} */
  const nodes=new Map();
  /** @type {{id:number,i:number,start:PlayPoint,path:PlayPoint[],tip:PlayPoint,dragged:boolean}|undefined} */
  let stroke;
  /** @param {number} i */
  const name=i=>nodes.get(i)?.name||'';
  let recommendation='';
  function describe(){
    const {ensemble:e,review}=live.status();
    if(review)linking=false;
    if(!nodes.has(leader))leader=-1;
    const linked=e.mode!=='off'&&nodes.has(e.leader)&&nodes.has(e.partner);
    connect.setAttribute('aria-pressed',String(linking));
    connect.disabled=review;unlink.hidden=!linked||review;
    clear.hidden=review||!live.view()[focus]?.motion;
    clear.title=msg('pg-clear-loop')+' · '+name(focus);
    const seats=live.view(),a=seats[e.leader],b=seats[e.partner];
    const style=a?.mute||b?.mute?msg('pg-waiting'):a?.transfer?.audio||b?.transfer?.audio?msg('pg-clip-link'):recommendation||msg('pg-rel-'+(reply||e.mode));
    const partner=linked?msg('pg-answers',{lead:name(e.leader),answer:name(e.partner)})+' · '+style:'';
    const count=live.view()[focus]?.motion?.points.length;
    said=review?'':linking?(leader<0?msg('pg-link-help'):msg('pg-pick-answer',{name:name(leader)})):
      [partner,count?msg('pg-measures',{n:count}):''].filter(Boolean).join(' · ');
    for(const [i,{el}] of nodes){
      el.setAttribute('aria-pressed',String(linking?leader===i:live.selected().includes(i)));
      el.disabled=review;
    }
  }
  /** @param {number} a @param {number} b */
  function pair(a,b){
    linking=false;leader=-1;
    void run('ensemble',{leader:a,partner:b,mode:'auto',amount:live.status().ensemble.amount||68});
  }
  /** @param {number} i @param {boolean} shift */
  function tap(i,shift){
    if(!linking){select(i,shift);return;}
    if(leader>=0&&i!==leader)pair(leader,i);
    else {leader=leader===i?-1:i;describe();}
  }
  function cancel(){stroke=undefined;last='';describe();}
  /** @param {number} i */
  function make(i){
    const el=document.createElement('button');el.type='button';el.className='pg-node';
    el.onclick=e=>{if(!e.detail)tap(i,e.shiftKey);};
    el.dataset.player=String(i);el.style.setProperty('--player',ink(i));
    el.addEventListener('keydown',e=>{
      if(e.key==='Escape'){linking=false;cancel();return;}
      if(!e.key.startsWith('Arrow'))return;
      e.preventDefault();e.stopPropagation();
      const a=live.position(i);
      const x=bound(a.x+(e.key==='ArrowRight'?.25:e.key==='ArrowLeft'?-.25:0));
      const y=bound(a.y+(e.key==='ArrowDown'?.24:e.key==='ArrowUp'?-.24:0));
      if(a.x!==x||a.y!==y){drawn=i;void run('motion-'+i,{points:[a,{x,y}]});}
    });
    el.addEventListener('pointerdown',e=>{
      if(e.button||stroke||live.status().review)return;
      el.setPointerCapture(e.pointerId);
      const start={x:e.clientX,y:e.clientY},tip=live.position(i);
      stroke={id:e.pointerId,i,start,tip,path:[tip],dragged:false};
    });
    el.addEventListener('lostpointercapture',e=>{if(stroke?.id===e.pointerId)cancel();});
    area.append(el);return el;
  }
  /** @param {PointerEvent} e */
  function trace(e){
    if(!stroke||stroke.id!==e.pointerId||linking)return;
    const {start,path}=stroke;
    if(!stroke.dragged&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<6)return;
    stroke.dragged=true;
    const r=area.getBoundingClientRect(),w=r.width/2-25,h=r.height/2-22;
    const tip=stroke.tip={x:bound((e.clientX-r.left-r.width/2)/w),y:bound((e.clientY-r.top-r.height/2)/h)};
    // Sample by distance, independent of how often the device fires events.
    for(let p=path.at(-1);p&&path.length<16;p=path.at(-1)){
      const dx=tip.x-p.x,dy=tip.y-p.y,len=Math.hypot(dx*w,dy*h);
      if(len<55)break;
      path.push({x:p.x+dx*55/len,y:p.y+dy*55/len});
    }
    last='';
  }
  function preview(){
    if(!stroke)return [];
    const {path,tip}=stroke,p=path.at(-1);
    return p&&path.length<16&&(path.length===1||Math.hypot(tip.x-p.x,tip.y-p.y)>.14)?[...path,tip]:path;
  }
  area.addEventListener('pointermove',trace);
  area.addEventListener('pointerup',e=>{
    if(!stroke||stroke.id!==e.pointerId)return;
    trace(e);
    const {i,dragged}=stroke,points=preview();
    const dest=document.elementFromPoint(e.clientX,e.clientY)?.closest('.pg-node');
    cancel();
    if(!dragged)tap(i,e.shiftKey);
    else if(dest&&area.contains(dest)&&Number(dest.getAttribute('data-player'))!==i)pair(i,Number(dest.getAttribute('data-player')));
    else {drawn=i;void run('motion-'+i,{points});}
  });
  /** @param {{i:number;name:string;src:string}[]} players @param {number} active @param {string} guidance */
  function sync(players,active,guidance){
    recommendation=guidance;
    if(drawn>=0)focus=drawn;
    else if(active!==previous||!live.view()[focus]?.motion)focus=active;
    previous=active;
    drawn=-1;last='';
    for(const [i,node] of nodes)if(!players.some(p=>p.i===i)){node.el.remove();nodes.delete(i);}
    for(const {i,name,src} of players){
      const old=nodes.get(i),el=old?.el||make(i);
      if(!old||old.name!==name||el.dataset.src!==src){
        el.replaceChildren(src?h('img',{src,alt:'',draggable:'false'}):P.icon('keys',24));
        el.dataset.src=src;el.setAttribute('aria-label',name);el.title=name+' · '+msg('pg-motion-help');
        nodes.set(i,{el,name});
      }
      el.dataset.muted=String(!!live.view()[i]?.mute);
    }
    describe();
  }
  /** @param {ReturnType<FieldSession['status']>} state @param {string} mode */
  function draw(state,mode){
    if(reply!==mode){reply=mode;if(!stroke)describe();}
    const w=area.clientWidth,h=area.clientHeight,dpr=Math.min(W.devicePixelRatio||1,2);
    if(w<60||h<60)return;
    const seats=live.view(),key=[w,h,dpr,state.measure,state.playing].join('/');
    if(state.playing&&seats.some(s=>s.motion))last='';
    if(last===key)return;
    last=key;
    const ctx=canvas.getContext('2d');if(!ctx)return;
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    /** @param {PlayPoint} p */
    const xy=p=>({x:w/2+p.x*(w/2-25),y:h/2+p.y*(h/2-22)});
    /** @type {Map<number,PlayPoint>} */
    const anchors=new Map();
    /** @type {PlayPoint[]} */
    const marks=[];
    for(const i of nodes.keys()){
      anchors.set(i,xy(live.position(i)));
      const draft=stroke?.i===i&&stroke.dragged;
      const path=draft?preview():seats[i]?.motion?.points;
      if(!path)continue;
      const dots=path.map(xy);
      if(!draft)marks.push(...dots);
      ctx.strokeStyle=ctx.fillStyle=ink(i);ctx.lineWidth=2;
      ctx.globalAlpha=draft||focus===i?1:.55;
      ctx.beginPath();for(const p of dots)ctx.lineTo(p.x,p.y);
      ctx.closePath();ctx.stroke();
      for(const [j,p] of dots.entries()){
        ctx.beginPath();ctx.arc(p.x,p.y,j===0?6:4,0,2*Math.PI);ctx.fill();
      }
      ctx.globalAlpha=1;
      if(draft)said=msg('pg-measures',{n:dots.length});
    }
    // Keep the pictures apart when several instruments share the centre.
    // A short stem points to the actual pan and level.
    /** @type {PlayPoint[]} */
    const used=[];
    marks.push(...anchors.values());
    // Prefer a short leader without covering any measure dots. In tight
    // quarters keep the buttons usable even if a mark has to be hidden.
    for(const [i,{el}] of nodes){
      const a=anchors.get(i);if(!a)continue;
      const width=el.offsetWidth,half=width/2+5;
      let x=a.x,y=a.y,best=Infinity;
      for(let j=0;j<140;j++){
        const r=15*Math.sqrt(j);
        const u=Math.max(half,Math.min(w-half,a.x+r*1.6*Math.cos(j*2.4)));
        const v=Math.max(half,Math.min(h-half,a.y+r*Math.sin(j*2.4)));
        if(u+half>bar.offsetLeft&&v-half<bar.offsetTop+bar.offsetHeight)continue;
        const covered=marks.some(p=>Math.abs(p.x-u)<half+6&&Math.abs(p.y-v)<32);
        const clash=used.some(p=>Math.abs(p.x-u)<width+4&&Math.abs(p.y-v)<width+4);
        const score=(clash?1000:0)+(covered?220:0)+Math.hypot(u-a.x,v-a.y);
        if(score<best){best=score;x=u;y=v;}
        if(r>best)break;
      }
      used.push({x,y});
      el.style.transform='translate('+Math.round(x-width/2)+'px,'+Math.round(y-el.offsetHeight/2)+'px)';
      ctx.strokeStyle=ctx.fillStyle=ink(i);ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a.x,a.y);ctx.stroke();
      ctx.beginPath();ctx.arc(a.x,a.y,4,0,2*Math.PI);ctx.fill();
    }
    const e=state.ensemble,a=anchors.get(e.leader),b=anchors.get(e.partner);
    if(e.mode!=='off'&&a&&b){
      ctx.strokeStyle=ink(e.leader);ctx.lineWidth=3;ctx.setLineDash([5,4]);
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);
      const dx=b.x-a.x,dy=b.y-a.y;
      if(Math.hypot(dx,dy)>20){
        ctx.save();ctx.translate(a.x+dx*.65,a.y+dy*.65);ctx.rotate(Math.atan2(dy,dx));
        ctx.beginPath();ctx.moveTo(-6,-5);ctx.lineTo(0,0);ctx.lineTo(-6,5);ctx.stroke();ctx.restore();
      }
    }
  }
  return {box,sync,draw,says:()=>said};
}
W.S88Playground={stage};
})(window);
