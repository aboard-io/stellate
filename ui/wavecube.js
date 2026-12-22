// Reusable frame navigator. Consumers translate 0..127 coordinates to their
// own document fields. The map shows real frames in the current depth slice.
(() => {
'use strict';
const M=window.S88;
const limit=x=>Math.min(1,Math.max(0,x));
function mount(parent,{set,point,onMove,onCommit,live,preview,surface,modulation}){
  const [nx,ny,nz]=set.dims;
  const axes=['X','Y','Z'].map((key,i)=>set.axes?.[i]||key);
  const view=document.createElement('div');
  view.className='ds-wavecube';
  parent.append(view);
  const canvas=document.createElement('canvas');
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label',set.name+' · '+axes.slice(0,ny>1?2:1).join(' and ')+'. Arrow keys move between frames. Shift for fine movement.');
  canvas.title='Drag between waves · Arrow keys step through frames · Double-click to center';
  if(surface)canvas.title='Drag to play and blend · Arrow keys move · Double-click to center';
  view.append(canvas);
  const ctx=canvas.getContext('2d');
  const color=getComputedStyle(view).getPropertyValue('--ink').trim()||'#b6a3ff';
  const status=document.createElement('output');
  view.append(status);
  if(surface)status.classList.add("ds-position");
  let x=point[0],y=point[1],z=point[2],drag=null,lastY=null,grid,depth;
  let original=true,dirty=false;
  if(nz>1){
    depth=window.S88Studio.infoSlider(view,axes[2],z,0,127,(value,quiet)=>{
      z=value;edit();if(!quiet)commit();
    },v=>Math.round(v/127*100)+'%',64);
    depth.setAttribute('aria-label','Depth · '+axes[2]);
  }
  function edit(){
    original=false;dirty=true;
    status.textContent=[x,y,z].map((v,i)=>set.dims[i]>1?axes[i]+' '+Math.round(v/127*100)+'%':'').filter(Boolean).join(' · ');
    onMove([x,y,z]);paint();
  }
  function commit(){
    if(!dirty)return;
    dirty=false;status.textContent='';onCommit();
  }
  function paint(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(2,devicePixelRatio||1);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    const g=ctx;
    g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,w,h);
    if(surface){
      grid=surface(g,w,h,x/127,y/127,z/127);
      return;
    }
    const flat=ny===1;
    const gw=flat?w-16:w*.53-12, gh=flat?Math.min(48,h*.37):h-22;
    const cw=gw/nx,ch=gh/ny,left=8+cw/2,top=(flat?h-gh-5:4)+ch/2;
    grid={left,top,width:gw-cw,height:gh-ch};
    const u=x/127*(nx-1),v=y/127*(ny-1),slice=z/127*(nz-1);
    const lower=Math.floor(slice),upper=Math.ceil(slice),blend=slice-lower;
    function wave(px,py,width,height,value,count,ink,stroke){
      g.strokeStyle=ink;g.lineWidth=stroke;g.beginPath();
      for(let i=0;i<count;i++){
        const fraction=i/count;
        g.lineTo(px+width*fraction,py-value(i,fraction)*height*.43);
      }
      g.stroke();
    }
    g.lineJoin='round';g.font='600 10px system-ui';g.textAlign='center';
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const a=set.frames[M.tableFrameAt(set,i,j,lower)],b=set.frames[M.tableFrameAt(set,i,j,upper)];
      if(!a||!b)continue;
      const cx=left+i*cw,cy=top+(ny-1-j)*ch;
      const weight=Math.max(0,1-Math.abs(u-i))*Math.max(0,1-Math.abs(v-j));
      g.fillStyle=weight?color:'#263443';g.globalAlpha=weight?.08+.18*weight:.62;
      g.fillRect(cx-cw/2+1,cy-ch/2+1,cw-2,ch-2);g.globalAlpha=1;
      wave(cx-cw*.4,cy,cw*.8,ch*.78,(_,t)=>{
        const k=Math.floor(t*a.length);return a[k]+(b[k]-a[k])*blend;
      },Math.min(64,Math.ceil(cw)),weight?color:'#9aaec4',1.25);
    }
    const px=left+cw*u,py=top+ch*(ny-1-v);
    g.strokeStyle=color;g.lineWidth=1.5;
    g.beginPath();g.moveTo(px,top-ch/2);g.lineTo(px,top+gh-ch/2);g.stroke();
    if(!flat){g.beginPath();g.moveTo(8,py);g.lineTo(gw+8,py);g.stroke();}
    g.beginPath();g.arc(px,py,4,0,Math.PI*2);g.fillStyle='#101720';g.fill();g.stroke();
    const sx=flat?9:w*.55,sw=w-sx-9,sh=flat?h-gh-13:h-20;
    g.strokeStyle='#394859';g.lineWidth=1;g.beginPath();g.moveTo(sx,sh/2+3);g.lineTo(sx+sw,sh/2+3);g.stroke();
    const exact=original&&preview?.();
    const output=value=>modulation
      ? (modulation.uni?(value+1)/2:value)*(modulation.depth??100)/100 : value;
    wave(sx,sh/2+3,sw,sh,(i,t)=>output(exact?exact[i]:M.cubeAt(set.name,x,y,t,z)),exact?.length||256,color,2);
    if(!flat){
      g.fillStyle='#b9c8d8';g.fillText('↔ '+axes[0],gw*.5+8,h-4,gw);
      g.fillText('↕ '+axes[1],sx+sw/2,h-4,sw);
    }
    // A second cursor follows the engine only when a route moves the sound.
    const now=live?.();
    if(now&&!dirty&&[x,y,z].some((v,i)=>set.dims[i]>1&&Math.abs(now[i]-v)>.5)){
      const moving=left+now[0]/127*grid.width;
      g.beginPath();g.arc(moving,top+(1-now[1]/127)*grid.height,3,0,Math.PI*2);g.fillStyle='white';g.fill();
      wave(sx,sh/2+3,sw,sh,(_,t)=>output(M.cubeAt(set.name,now[0],now[1],t,now[2])),128,'#ffffff99',1);
    }
  }
  function move(e){
    if(!grid||drag!==e.pointerId)return;
    const r=canvas.getBoundingClientRect();
    if(nx>1)x=127*limit((e.clientX-r.left-grid.left)/grid.width);
    const raw=1-(e.clientY-r.top-grid.top)/grid.height, by=lastY===null?0:(lastY-e.clientY)/grid.height, past=raw-limit(raw);
    if(ny>1)y=127*limit(raw);
    if(nz>1&&by*past>0){ // (the map pulled on past its top or bottom: the slice above or below it)
      z=127*limit(z/127+Math.sign(by)*Math.min(Math.abs(by),Math.abs(past)));
      depth.setInfoValue(z);
    }
    lastY=e.clientY;
    edit();
  }
  canvas.onpointerdown=e=>{
    if(e.button||drag!==null)return;
    e.preventDefault();canvas.focus({preventScroll:true});drag=e.pointerId;lastY=null;canvas.setPointerCapture(drag);move(e);
  };
  canvas.onpointermove=move;
  canvas.onlostpointercapture=e=>{if(e.pointerId===drag){drag=null;commit();}};
  canvas.ondblclick=()=>{x=63.5;y=ny>1?63.5:0;z=nz>1?63.5:0;if(depth)depth.setInfoValue(z);edit();commit();};
  canvas.onkeydown=e=>{
    const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
    const dy=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown');
    if(!dx&&!dy)return;
    e.preventDefault();e.stopPropagation();
    const step=(v,d,n)=>!d||n<=1?v:127*limit(e.shiftKey?(v+d)/127:(Math.round(v/127*(n-1))+d)/(n-1));
    x=step(x,dx,nx);y=step(y,dy,ny);edit();
  };
  canvas.onkeyup=e=>{if(e.key.startsWith('Arrow'))commit();};
  canvas.onblur=()=>{if(drag===null)commit();};
  const observer=new ResizeObserver(paint);observer.observe(canvas);
  if(live){
    let last,frame=0;
    const tick=(time=0)=>{
      if(!view.isConnected){observer.disconnect();return;}
      if(time-frame>=50 && !document.hidden && view.getClientRects().length){
        frame=time;
        const value=live()?.join();
        if(value!==last){last=value;paint();}
      }
      requestAnimationFrame(tick);
    };
    tick();
  }
  paint();
  return paint;
}
window.S88Studio.wavecube=mount;
})();
