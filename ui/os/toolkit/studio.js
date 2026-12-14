// Scrollable LO-RES component surface. DOM elements mirror toolkit controls
// for accessibility and touch scrolling. All visible controls come from K.
(function(){
'use strict';
const K=window.S88K,G=window.S88G,M=window.S88,C=window.S88C;
K.studioStyles=()=>{
  const css=document.createElement('link');
  css.rel='stylesheet';
  css.href='os/toolkit/studio.css';
  const ready=new Promise((resolve,reject)=>{css.onload=resolve;css.onerror=reject;});
  document.head.append(css);
  return ready;
};
K.studio=(slug,title,invalidate,endGesture,stepLengths)=>{
  const root=document.createElement('main');
  root.id=slug;
  root.className='loop-studio';
  root.setAttribute('aria-label',title);
  root.innerHTML='<header><canvas aria-hidden="true"></canvas></header><section><canvas aria-hidden="true"></canvas></section><footer hidden><canvas aria-hidden="true"></canvas></footer>';
  const [head,body]=[root.querySelector('header'),root.querySelector('section')], canvas=body.querySelector('canvas'), strip=head.querySelector('canvas');
  const foot=root.querySelector('footer'), feedbackCanvas=foot.querySelector('canvas');
  let footer,paintingFooter=false;
  // Draw in the same coordinate system as LO-RES. Mirror the transport
  // into a sticky strip so the tap targets stay put while the song scrolls.
  const W=320, nodes=new Map();
  let revealId,y,top,topMessage,seen,choice='',question,scale,offset;
  const togglePicker=id=>choice=choice===id?'':id;
  function ask(prompt,action="Replace") {
    return new Promise(resolve=>{
      question={prompt,action,answer:v=>{question=null;resolve(v);invalidate();}};
      invalidate();
    });
  }
  // Capture individual fingers. A cancelled gesture, disappearing key or
  // backgrounded tab must release exactly the note that finger started.
  const held=new Map();
  function release(pointer) {
    const key=held.get(pointer);
    if (!key) return;
    held.delete(pointer);
    key.stop(); invalidate();
  }
  function silence() {
    for (const pointer of held.keys()) release(pointer);
    cancelSlider();
  }
  // Use the widget's formatter for the large touch readout and screen
  // readers. A curved control can have different pointer and display units.
  let readout=null, readoutAbove=false;
  function dragValue() {
    const d=K.drag;
    if (!readout || !d?.moved || sliderPointer===null) return;
    const {label,value}=readout;
    const h=38, width=144, x=(W-width)/2;
    // Keep the digits steady. Move to the other edge only if the finger
    // reaches the readout, leaving the transport and active row visible.
    const finger=d.ly-(head.contains(nodes.get(d.h.id))?0:offset);
    if (G.H-top<h+64) return;
    if (finger<top+h+28) readoutAbove=false;
    else if (finger>G.H-h-28) readoutAbove=true;
    const at=Math.round(offset+(readoutAbove?top+4:G.H-h-6));
    G.fill(x+2,at+2,width,h,'black');
    G.fill(x,at,width,h,'well');
    G.frame(x,at,width,h,'amber');
    K.elide('drag.label',x+5,at+10,width-10,label,'white','small','center');
    K.elide('drag.value',x+5,at+25,width-10,value,'amber','title','center');
  }
  function mirror(id,x,w,h,o,yy=y) {
    const parent=paintingFooter?foot:top?body:head;
    let el=nodes.get(id);
    if (!el) {
      el=document.createElement(o.get?'div':'button');
      el.id=id;
      if (o.get) { el.setAttribute('role','slider'); el.tabIndex=0; }
      nodes.set(id,el);
    }
    if (el.parentNode!==parent) parent.append(el);
    seen.add(id);
    const label=o.tip||o.label;
    el.setAttribute('aria-label',label);
    const title=o.help||label;
    if (el.title!==title) el.title=title;
    const geometry='left:'+x/W*100+'%;width:'+w/W*100+'%;top:'+yy*scale+'px;height:'+h*scale+'px';
    if (el.geometry!==geometry) { el.style.cssText=geometry; el.geometry=geometry; }
    // The browser chooses a pan target before pointer capture. A whole
    // slider or playing key owns the touch. Sketch backgrounds still scroll.
    el.toggleAttribute('data-drag',!!(o.hold || (o.get && !o.zones)) && !o.disabled);
    if (o.get) {
      const zones=o.zones||[];
      while(el.childElementCount>zones.length) el.lastElementChild.remove();
      zones.forEach(({x,y,w,h},i)=>{
        const hit=el.children[i]||el.appendChild(document.createElement('span'));
        const rect='left:'+x+'%;top:'+y+'%;width:'+w+'%;height:'+h+'%';
        if(hit.geometry!==rect) {hit.style.cssText=rect;hit.geometry=rect;}
      });
      const value=o.accessible||o;
      for (const [k,v] of Object.entries({min:value.min,max:value.max,now:value.get()})) el.setAttribute('aria-value'+k,v);
      if (o.locked) el.setAttribute('aria-readonly','true');
      else el.removeAttribute('aria-readonly');
      const display=o.valueText || o.fmt?.(o.get());
      if (display) el.setAttribute('aria-valuetext',display);
      else el.removeAttribute('aria-valuetext');
      if (K.isDrag(id) && !o.disabled && (!o.zones || !o.take || !o.locked))
        readout={label:o.label||label,value:String(o.recording?value.get():display??value.get())};
      el.onblur=o.sketchKey?()=>{cursor=null;invalidate();}:null;
      el.onkeydown=e=>{
        if (o.sketchKey?.(e)) {
          e.preventDefault();endGesture();invalidate();return;
        }
        if (!/^Arrow/.test(e.key)) return;
        e.preventDefault();
        const next=value.get()+(/Right|Up/.test(e.key)?1:-1);
        if (o.accessible) value.set(K.clamp(next,value.min,value.max));
        else K.hits.find(r=>r.id===id)?.set?.(next);
        endGesture(); invalidate();
      };
    } else {
      el.disabled=!!o.disabled;
      if (o.on!=null) el.setAttribute('aria-pressed',!!o.on);
      if (o.hold) {
        el.onpointerdown=e=>{
          if (e.button!==0 || held.has(e.pointerId)) return;
          el.setPointerCapture(e.pointerId);
          held.set(e.pointerId,{id,stop:o.hold()});
          invalidate();
        };
        el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>release(e.pointerId);
      }
      // Keyboard activation and assistive technology still play a tap.
      el.onclick=e=>{ if (!o.hold || !e.detail) {o.click(); invalidate();} };
    }
  }
  const btn=(id,label,click,on,disabled=false,extra={})=>({id,label,click,on,disabled,...extra});
  // One graph per SPL takebar. Double taps are local to a step and never
  // commit on a cancelled scroll. A drag edits from the initial snapshot.
  let lastTap, cursor=null;
  function sketch(b,{steps,points,put,position,math,scope,name,parent,reset,resize,target}) {
    const id=b.id, lane=b.take;
    const raw=i=>lane?math.heldVals(lane.vals)[i]??0:Math.round((b.get()-b.min)*127/(b.max-b.min));
    const amount=v=>Math.round(b.min+v*(b.max-b.min)/127);
    const focus=cursor?.scope===scope?cursor.step:null;
    loopLength({id:id+'Steps',name,unit:'steps',steps,target,linked:!lane?.steps,link:'Part',parent,
      amount:focus!=null && lane?amount(raw(focus)):b.get(),reset,set:resize});
    const x=5,w=W-10,h=76, top=y+6, left=x+7, height=h-12, dx=(w-14)/steps;
    const px=i=>left+i*dx, py=v=>top+height-1-(height-2)*v/127;
    const value=yy=>K.clamp(Math.round((top+height-1-yy)*127/(height-2)),0,127);
    const index=xx=>K.clamp(Math.round((xx-left)/dx),0,steps-1);
    const tip=b.help+'. Double tap to add or remove a handle. Drag to shape. Enter adds a handle. Use arrows to move between steps and adjust values. Delete removes a handle.';
    const sketchKey=e=>{
      if(e.altKey || e.metaKey || e.ctrlKey) return false;
      const i=cursor?.scope===scope?cursor.step:b.position??0;
      let step=i;
      const next=points.slice();
      if(e.key==='Enter') {
        if(next[i]<0) {next[i]=raw(i);put(next);}
      } else if(!lane) return false;
      else if(e.key==='ArrowLeft' || e.key==='ArrowRight') step=(i+steps+(e.key==='ArrowLeft'?-1:1))%steps;
      else if(e.key==='ArrowUp' || e.key==='ArrowDown') {
        next[i]=K.clamp(raw(i)+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?8:1),0,127);
        put(next);
      } else if(e.key==='Backspace' || e.key==='Delete') {
        if(next[i]>=0) {next[i]=-1;put(next);}
      } else return false;
      cursor={scope,step};return true;
    };
    G.well(x,y,w,h,'well');
    // Leave at least four pixels between grid lines on long sweeps.
    const stride=steps>128?4:steps>64?2:1;
    for(let i=0;i<=steps;i+=stride) G.fill(px(i),y+2,1,h-4,i%(4*stride)?'g3':'g6');
    if (position!=null) G.fill(px(position),y+2,Math.max(2,dx),h-4,'select');
    G.fill(left,py(64),w-14,1,'g4');
    if (lane) K.laneCurve(math,lane,left,top,dx,height);
    // A single handle sets one value for the entire cycle. Drag anywhere
    // along its line to adjust the value without moving the handle in time.
    const handle=lane?.handles?.length===1?lane.handles[0]:-1;
    const single=handle>=0 && points.every((v,i)=>i===handle || v<0)?handle:-1;
    const zones=[], flat=!lane?py((b.get()-b.min)*127/(b.max-b.min)):single>=0?py(points[single]):null;
    // Give fingers a wider target without changing the painted handles.
    const radius=Math.max(13,20/scale);
    const zone=(cx,cy,width)=>zones.push({x:(cx-x-width/2)*100/w,y:(cy-y-radius)*100/h,w:width*100/w,h:2*radius*100/h});
    if (flat!=null) {
      G.fill(left,flat,w-14,2,'white');
      zone(x+w/2,flat,w);
    }
    points.forEach((v,i)=>{
      if (v<0) return;
      zone(px(i),py(v),2*radius);
      G.fill(px(i)-5,py(v)-5,11,11,'ink');
      G.fill(px(i)-4,py(v)-4,9,9,'amber');
    });
    const readout={...b,help:tip,zones,sketchKey};
    if(focus!=null && lane) {
      const v=raw(focus);
      G.frame(px(focus)-6,py(v)-6,13,13,'white',1);
      const info='Step '+(focus+1)+' / '+amount(v);
      const at=px(focus)<x+w/2?x+w-104:x+3;
      G.fill(at,y+3,100,16,'ink');
      K.label(id+'.point',at+3,y+11,94,info,'amber','small');
      readout.get=()=>amount(v);
      readout.valueText=info+(points[focus]>=0?', handle':', between handles');
      readout.locked=false;
    }
    let grab=-1, dragLine=false, shiftX=0,shiftY=0;
    const nearest=(xx,yy)=>{
      let hit=-1,best=Infinity;
      points.forEach((v,i)=>{
        if(v<0) return;
        const ax=Math.abs(px(i)-xx), ay=Math.abs(py(v)-yy);
        if(ax>radius || ay>radius) return;
        const d=Math.hypot(ax,ay);
        if(d<best) {best=d;hit=i;}
      });
      return hit;
    };
    K.region(x,y,w,h,{id,cmd:'lane.set',tip,set:b.set,
      down(xx,yy,e){
        cursor=null;
        const touch=e.pointerType==='touch';
        grab=nearest(xx,yy);
        dragLine=grab<0 && flat!=null && ((!touch && !lane) || Math.abs(yy-flat)<=radius);
        if(grab>=0) {
          // A finger can land off-centre, especially on a long cycle.
          shiftX=xx-px(grab);shiftY=yy-py(points[grab]);
        }
      },
      move(xx,yy){
        if(!K.drag?.moved) return;
        lastTap=null;
        if(dragLine && !lane) return b.set(amount(value(yy)));
        const from=dragLine?single:grab;
        if(from<0) return;
        const next=points.slice();
        let step=dragLine?from:index(xx-shiftX);
        // Moving through another point must not silently delete it.
        while(step!==from && next[step]>=0) step+=Math.sign(from-step);
        next[from]=-1; next[step]=value(yy-shiftY);
        cursor={scope,step};put(next);
      },
      click(xx,yy,d){
        if(d.moved) return;
        const now=K.now();
        if(lastTap?.scope===scope && now-lastTap.time<400 && Math.hypot(xx-lastTap.x,yy-lastTap.y)<14) {
          lastTap=null;
          const next=points.slice();
          if(grab>=0) next[grab]=-1;
          else next[index(xx)]=value(yy);
          put(next);
        } else lastTap={x:xx,y:yy,scope,time:now};
      }
    });
    mirror(id,x,w,h,readout);
    y+=h+4;
  }
  // Keep the whole slider draggable, including the curve. Only
  // written steps have squares. The line shows the held values too.
  function takeBar(o,x,w,h) {
    const {take,position,math}=o;
    const ch=21, cy=y+h-ch, step=(w-6)/take.vals.length;
    K.bar(o.id,x,y,w,h-ch,{step:1,touch:true,hit:[x,y,w,h],...o});
    G.well(x,cy,w,ch,'well');
    const left=x+3;
    for (let i=0;i<take.vals.length;i+=4) G.fill(left+i*step,cy+1,1,ch-2,'g7');
    if (position!=null) G.fill(left+step*position,cy+1,step,ch-2,'select');
    K.laneCurve(math,take,left,cy+2,step,ch-5);
    take.vals.forEach((v,i)=>{
      if (v>=0) G.fill(Math.round(left+i*step)-1,cy+ch-5-Math.round(v*(ch-7)/127),3,3,'amber');
    });
  }
  function row(items,h=34,paint=true) {
    const cols=K.cols(5,W-10,items.map(o=>o?.width||'*'),3);
    items.forEach((o,i)=>{
      if (!o) return;
      const [x,cell]=cols[i];
      if (!paint) {
        mirror(o.id,x,cell,h,o);
        return;
      }
      // A split button has one footprint and two independent tab stops.
      const w=o.side?cell-35:cell;
      if (o.take) takeBar(o,x,w,h);
      else if (o.recording) K.bar(o.id,x,y,w,h,{step:1,touch:true,...o});
      else if (o.get) K.slider(o.id,x,y,w,h,{inside:true,step:1,touch:true,...o});
      else {
        const opts={iconSize:12,...o};
        // SPL labels may be wider than the factory names. Keep the full
        // accessible label even when a pad has room for text alone.
        if (opts.icon && opts.label) {
          const room=w-opts.iconSize-7;
          if (G.tw(opts.label,opts.font || 'ui')>room) opts.font='small';
          if (G.tw(opts.label,opts.font || 'ui')>room) {
            opts.icon=null;
            opts.label=G.fit(opts.label,w-6,'small');
          }
        }
        K.button(o.id,x,y,w,h,opts);
      }
      if (o.progress!=null) {
        G.fill(x+4,y+h-7,w-8,4,'well');
        G.fill(x+4,y+h-7,Math.max(1,Math.round((w-8)*K.clamp(o.progress,0,1))),4,o.recordingLoop?'rec':'amber');
      }
      mirror(o.id,x,w,h,o);
      if (o.side) {
        const side=o.side;
        K.button(side.id,x+w,y,35,h,{iconSize:12,...side});
        mirror(side.id,x+w,35,h,side);
      }
      if (o.selected) K.selFrame(x,y,w,h);
    });
    y+=h+4;
  }
  // The selected section stays in the middle of a moving five-button
  // window. The play marker belongs to the sounding section, even mid-cue.
  function sectionBar(count,current,playing,choose,add,copy,repeat) {
    if (count===1) {
      // The only section shares a row with the three insertion actions.
      for (const [i,o] of [add,copy,repeat].entries()) {
        const x=189+i*43;
        K.button(o.id,x,y-44,40,40,{...o,label:'',iconSize:24});
        mirror(o.id,x,40,40,o,y-44);
      }
      return;
    }
    const first=Math.max(0,Math.min(current-2,count-5));
    const tabs=Array.from({length:Math.min(5,count)},(_,slot)=>{
      const i=first+slot;
      return btn('jump'+i,String(i+1),()=>choose(i),current===i,false,{
        tip:'Section '+(i+1)+(playing===i?', playing':'')+(current===i?', show section controls':'')
      });
    });
    const wide=count<=2;
    const top=y;
    row([...tabs,...[add,copy,repeat].map((o,i)=>({...o,label:wide?['Add','Copy','Repeat'][i]:'',
      width:wide?76:38,iconSize:wide?12:24,font:'small'}))]);
    if (playing>=first && playing<first+tabs.length) {
      const hit=K.hits.find(h=>h.id==='jump'+playing);
      if (hit) G.fill(hit.x+4,top+27,hit.w-8,4,'amber');
    }
  }
  function grid(items,n,h) { for(let i=0;i<items.length;i+=n) row(items.slice(i,i+n),h); }
  function text(str,col='white') {
    if (col==='amber' && !topMessage) {root.setAttribute('aria-description',str);topMessage=true;}
    // Keep the sticky transport at a fixed height as status messages change.
    const lines=top && col!=='amber'?G.wrap(str,W-12,'small'):[str];
    for (const line of lines) {
      K.elide('caption'+y,6,y+10,W-12,line,col,'small');
      y+=12;
    }
    y+=9;
  }
  // A focused phone lesson keeps its place while a long step grid scrolls.
  function lessonProgress(title,step,count,complete,feedback) {
    root.setAttribute('aria-description',title+', '+(step+1)+' of '+count+'. '+feedback);
    const done=step+Number(complete);
    K.elide('lesson.title',6,y+10,W-64,title,'white','ui');
    K.label('lesson.count',W-56,y+10,50,(step+1)+' / '+count,'amber','ui','right');
    y+=22;
    for (let i=0;i<count;i++) {
      const x=5+Math.round(i*(W-8)/count);
      G.fill(x,y,Math.round((W-8)/count)-3,10,i<done?'play':i===step?'amber':'wellLine');
    }
    y+=16;
  }
  function lessonFooter(feedback,complete,last,advance) {
    const lines=G.wrap(feedback,W-20,'ui');
    footer={lines,complete,last,advance,height:60+17*lines.length};
  }
  function paintFeedback({lines,complete,last,advance}) {
    y+=6;
    for (const line of lines) {
      K.elide('lesson.line'+y,10,y+9,W-20,line,'white','ui');
      y+=17;
    }
    y+=8;
    const label=complete?(last?'Finish':'Next'):'Skip';
    row([btn('lessonNext',label,advance,null,false,{primary:complete,
      icon:complete?'studyNext':'studyLeave',tip:complete?label:'Skip lesson and keep edits'})],42);
  }
  function bar(id,label,cmd,args={},extra={}) {
    return {id,label,help:C.tipOf(cmd,args)||label,...C.range(cmd,args),get:()=>C.getValue(cmd,args),set:value=>C.exec(cmd,{...args,value}),...extra};
  }
  function picker(id,label,values,chosen,set,n=4) {
    pickers([{id,label,values,chosen,set,n}]);
  }
  function pickers(items) {
    row(items.map(({id,label,options})=>btn(id,label,()=>togglePicker(id),choice===id,false,options)));
    const active=items.find(o=>o.id===choice);
    if (!active) return;
    const {id,values,chosen,set,n}=active;
    grid(values.map((v,i)=>btn(id+i,v,()=>{set(i);choice='';},chosen===i)),n);
  }
  // A compact SPL panel. Menus choose modes, bars move through the chip's
  // legal settings in panel order, including descending and non-linear scales.
  function optionBank(items) {
    const menus=items.filter(o=>!o.widget), bars=items.filter(o=>o.widget==='bar');
    for (let i=0;i<menus.length;i+=3) {
      const group=menus.slice(i,i+3);
      const cols=K.cols(5,W-10,group.map(()=>'*'),3);
      group.forEach(({id,label},j)=>K.elide(id+'.label',cols[j][0]+2,y+8,cols[j][1]-4,label,'g12','small'));
      y+=16;
      pickers(group.map(({id,label,options,get,set,tip})=>{
        const chosen=get(), value=options[chosen]??'Custom';
        return {id,label:value,values:options,chosen,set,n:options.length>9?4:3,
          options:{icon:'down',tip:label+' / '+value,help:tip}};
      }));
      const active=group.find(o=>o.id===choice);
      if (active) text(active.tip);
    }
    for (const {id,label,values,options,get,set,tip} of items.filter(o=>o.widget==='strip')) {
      row(options.map((name,i)=>btn(id+values[i],name,()=>set(i),get()===i,false,
        {font:'small',tip:label+' / '+name,help:tip})),34);
    }
    grid(bars.map(o=>({...o,help:o.tip,valueText:o.fmt(o.get())})),2,33);
  }
  function lossMonitor(loop,route,machine,number,length,motion,progress,peaks) {
    const reel=machine.panel==='tape' && !motion, h=92;
    const recording=loop.state==='REC', steps=loop.steps||route.length||16;
    G.well(5,y,W-10,h,'well');
    if (motion) K.lossWave(12,y+37,124,24,route,loop);
    else if (reel) K.tapeReels(6,y+31,134,25,loop,route?.speed||750);
    else {
      K.elide('deck.name',12,y+14,123,machine.title,'white','ui');
      K.elide('deck.time',12,y+32,123,length,'amber','small');
      K.elide('deck.source',12,y+48,124,route.monitor?'Hearing input':route.bypass?'Muted':route.solo?'Solo':loop.frames?'Loop volume '+loop.level+'%':'Ready for input','g12','small');
    }
    const x=148;
    K.elide('deck.state',x,y+13,161,'Loop '+number+' / '+(recording?'Recording':loop.generation?'Pass '+loop.generation:loop.frames?'Original':loop.state),'amber','ui');
    for (const [i,label] of ['Input','Copy'].entries()) {
      K.label('deck.meter'+i,x,y+32+i*15,36,label,'white','small');
      K.meter(x+38,y+28+i*15,119,7,(i?loop.copyPeak:loop.inputPeak)||0,{segs:24,unlit:'g4',pad:0});
    }
    // Beat marks line up with the original at any capture length.
    const left=10, width=300, mid=y+74, played=Math.round(progress*width);
    G.fill(left,mid-12,width,24,'g2');
    for (let i=0;i<steps;i++) {
      const px=left+Math.floor(i*width/steps);
      G.fill(px,mid-12,1,i%4?4:24,i%16?'g5':'g8');
    }
    if (peaks) {
      for (let i=0;i<width;i++) {
        const hi=Math.round(peaks[i*2+1]*11),lo=Math.round(peaks[i*2]*11);
        G.fill(left+i,mid-hi,1,1+hi-lo,i<played?'amber':'g12');
      }
    } else if (played) G.fill(left,mid-4,played,8,recording?'rec':'amber');
    else K.elide('deck.ruler',left+6,mid,width-12,loop.state==='ARMED'?'Waiting for '+(!loop.armBar && route.grid===4?'beat':'bar'):
      loop.frames?'Original waveform':(steps===1?'1 sixteenth':steps+' sixteenths')+'  /  '+(route.grid===4?'Start on beat':'Start on bar'),'white','small');
    if (loop.frames) G.fill(left+Math.min(width-1,played),mid-12,1,24,'white');
    y+=h+4;
  }
  function loopCount(cycle) {
    K.loopCount(6,y+9,W-12,cycle);
    y+=21;
  }
  function duration(id,label,steps,options,set,disabled=false) {
    const display=label+' / '+options.name(steps);
    const toggle=btn(id,display,()=>{
      togglePicker(id);
      if (choice===id) revealId=id;
    },choice===id,disabled,
      {icon:'down',tip:display,help:options.help||display});
    row(options.start?[options.start,toggle]:[toggle],36);
    if (choice!==id || disabled) return;
    grid(options.values.map(n=>btn(id+n,options.name(n),()=>{
      choice='';set(n);
    },steps===n,false,{font:'small',tip:options.name(n)+(n?', '+n+' sixteenths':'')})),4,34);
    if (options.fine) row([options.fine],36);
    if (options.help) text(options.help);
  }
  function sectionLength(number,bars,presets,set) {
    const id='sectionBars', open=choice===id;
    const title='Section '+number+' / '+bars+(bars===1?' bar':' bars');
    row([btn('shorter','-',()=>set(bars-1),null,bars<=1,{width:48,tip:'Shorten section by one bar'}),
      btn(id,title,()=>{togglePicker(id);if (!open) revealId=id;},open,false,{icon:'pSong',tip:title+'. Choose length'}),
      btn('longer','+',()=>set(bars+1),null,bars>=256,{width:48,tip:'Extend section by one bar'})],38);
    if (open && presets) grid(presets.map(n=>btn(id+n,String(n),()=>set(n),bars===n,false,
      {tip:'Set section '+number+' to '+n+(n===1?' bar':' bars')})),4,36);
    return open;
  }
  function stepChoices(id,steps,set) {
    if (stepLengths) grid(stepLengths.map(n=>btn(id+n,String(n),()=>set(n),n===steps)),4);
  }
  function loopLength({id,name,unit,steps,linked,link,parent,set,initial=undefined,reset,amount,target}) {
    const drum=id==='drumLength';
    const less=btn(drum?'shorterPad':id+'Less','-',()=>set(steps-1),null,steps<=1,{width:42,tip:'Shorten '+name+' loop'});
    const more=btn(drum?'longerPad':id+'More','+',()=>set(steps+1),null,steps>=256,{width:42,tip:'Lengthen '+name+' loop'});
    const follow=btn(drum?'followKit':id+'Follow',link,()=>set(linked?steps:0),linked,false,{width:55,tip:'Follow '+parent+' length'});
    const count=steps+' '+(steps===1?'step':unit);
    const choose=btn(id,reset?count:name+' / '+count,()=>togglePicker(id),choice===id,false,{font:'small',tip:name+' / '+count});
    if (reset) {
      K.elide(id+'.label',6,y+10,W-60,name,'white','ui');
      K.label(id+'.value',W-54,y+10,48,String(amount),'amber','ui','right');
      y+=21;
      row([target.button,{...choose,width:98,icon:linked?'link':'loop'},
        btn(id+'Reset','Reset',reset,null,false,{width:62,font:'small',icon:'undo',tip:target.resetTip})],36);
      if (choice===target.button.id) {
        text(target.hint);
        if (target.actions.length) row(target.actions,38);
      }
      if (choice===id) row([less,{...follow,width:undefined,label:linked?'Following '+parent:'Follow '+parent},more]);
    } else row([less,choose,more,follow],36);
    if (choice!==id) return;
    if (!reset) text(linked?name+' follows '+parent+'. Use - or + to unlink.':name+' loops separately. Tap '+link+' to link it.');
    if (initial && (linked || steps!==initial))
      row([btn('restorePadLength','Restore '+name+' / '+initial+' steps',()=>set(initial),null,false,{icon:'undo',font:'small'})]);
    stepChoices(id,linked?0:steps,value=>{ if (drum) choice=''; set(value); });
  }
  // All rows share a time scale. The dark space after the last tick
  // makes unequal lengths visible even when the transport is stopped.
  function loopRows(rows) {
    const span=Math.max(...rows.map(r=>r.len*r.unit));
    for (const {id,label,parent,track,len,unit,step,click,summary,tail} of rows) {
      const tip=(parent?parent+' / ':'')+label+', '+len+(len===1?' step':' steps')+(summary?', '+summary:step==null?'':', playing step '+(step+1));
      const width=174, x=W-width-9, edge=i=>x+Math.round(width*i*unit/span);
      mirror(id,5,W-10,36,{label,tip,click});
      if (y+36>=offset && y<=offset+G.H) {
        K.button(id,5,y,W-10,36,{label:'',click,tip});
        if (parent) K.elide(id+'.part',11,y+11,91,parent,'g5','small');
        K.elide(id+'.name',11,y+(parent?24:18),91,label,'ink','small');
        K.label(id+'.len',104,y+18,23,String(len),'ink','ui','right');
        const top=summary?20:8, h=28-top;
        if (summary) K.elide(id+'.count',x,y+11,width,summary,'ink','ui');
        G.well(x-2,y+top-3,width+4,h+6,'well');
        for (let i=0;i<len;i++) {
          const w=Math.max(1,edge(i+1)-edge(i)-1);
          G.fill(edge(i),y+top,w,h,i<tail?'amber':i%8<4?'wellLine2':'wellLine');
          G.fill(edge(i),y+26,w,2,G.TRACK[track]);
        }
        if (!summary && step!=null) G.fill(edge(step),y+top,Math.max(2,edge(step+1)-edge(step)-1),h,'amber');
      }
      y+=39;
    }
  }
  function drumPads(pads,pad,notes,pos,press) {
    const sounding=new Set();
    if (pos!=null) {
      const at=[];
      for (const o of pads) at[o.pad]=pos%o.length;
      for (const n of notes) if (at[n.n]===n.s) sounding.add(n.n);
    }
    grid(pads.map(({pad:i,label,icon,status,off})=>{
      const hit=!off&&sounding.has(i);
      return btn('pad'+i,label,()=>press(i),i===pad,false,{
        icon,font:icon?'small':undefined,tip:status?label+', '+status:label,
        inkOff:off?'g5':'ink',selected:hit,face:hit?'amber':'g12'
      });
    }),4,40);
  }
  function steps({len,noteAt,padLabel,selected,pos,press,onlyHits=false}) {
    // One continuous grid. Keep every button accessible while only painting visible rows.
    for (let start=0;start<len;start+=8) {
      if (len>32 && start%16===0) text('Steps '+(start+1)+' to '+Math.min(start+16,len),'g12');
      const items=Array.from({length:Math.min(8,len-start)},(_,j)=>{
        const i=start+j;
        const n=noteAt(i), name=n?(padLabel||window.S88Chords.noteName(n.n,M.song)):'Rest';
        const flags=n?[!padLabel&&n.g&&'Slide',n.a&&'Accent',!padLabel&&n.l>1&&'Tie'].filter(Boolean):[];
        return btn('step'+i,n&&!padLabel?name:String(i+1),()=>press(i),!!n,onlyHits&&!n,{
          width:36,tip:['Step '+(i+1),name,...flags,pos===i?'playing':''].filter(Boolean).join(', '),selected:selected===i,
          face:pos===i?'amber':i%8<4?'g12':'g10',col:pos===i?'amber':n?.a?'rec':'select',font:'small'
        });
      });
      row(items,37,y+37>=offset && y<=offset+G.H);
    }
  }
  // Zoom both sections to the same eight steps around the changed hit.
  // This row is a readout. Its section button above launches playback.
  function lessonRhythm(id,name,change,pat,length,tick) {
    const start=change.s-change.s%8;
    const hits=new Set(pat.notes.filter(n=>n.n===change.n && n.s<length).map(n=>n.s));
    const summary=name+' / Step '+(change.s+1)+' / '+(hits.has(change.s)?'Hit':'Rest');
    nodes.get(id).setAttribute('aria-description',summary);
    text(summary);
    for (let i=start;i<Math.min(length,start+8);i++) {
      const x=6+(i-start)*39, hit=hits.has(i);
      G.fill(x,y,35,31,hit?'select':'well');
      K.label(id+'.beat'+i,x,y+14,35,String(i+1),hit?'white':'g10','ui','center');
      if (i===change.s) G.frame(x,y,35,31,'white',2);
      if (tick!=null && tick%length===i) G.fill(x+3,y+24,29,4,'amber');
    }
    y+=42;
  }
  // The same pattern miniature opens a section or imports its patterns.
  function section(id,label,click,active,parts,pos,transition,disabled=false,detail='',compact=false) {
    const top=y, w=compact?100:142, plot=compact?77:160, tip=label+(detail?', '+detail:'')+(transition?' / '+transition.label:'');
    mirror(id,5,w+4+plot,40,{label,tip,click,on:active,disabled},top);
    y+=44;
    if (top+40<offset || top>offset+G.H) return;
    K.button(id,5,top,w,40,{label:'',click,on:active,disabled,tip});
    const ink=disabled?'g7':active?'white':'ink';
    G.icon(pos!=null?'play':active?'down':'right',11,top+14,ink,null,12);
    K.elide(id+'.title',28,top+(detail?13:20),w-28,label,ink,'ui');
    if (detail) K.elide(id+'.detail',28,top+28,w-28,detail,ink,'small');
    const x=w+9;
    G.well(x,top,plot,40,'well');
    parts.forEach(({track,notes,len,partLength,padSteps,tick},r)=>{
      const lane=36/parts.length, y0=top+2+r*lane, dx=(plot-2)/len;
      const edge=i=>x+1+Math.round(i*dx);
      for (let i=0;i<len;i+=8) G.fill(edge(i),y0,edge(Math.min(i+4,len))-edge(i),lane,'desk2');
      for (const note of notes) {
        if (note.s>=(padSteps?.[note.n]||partLength)) continue;
        const offset=track?1-K.clamp((note.n-24)/36,0,1):1-note.n/7;
        const yy=top+2+Math.round(r*lane+offset*(lane-3));
        const left=edge(note.s), width=Math.max(1,edge(note.s+1)-left-1);
        G.fill(left,yy,width,note.a?3:2,G.TRACK[track]);
        if (track&&note.l>1) G.fill(left+width,yy,edge(Math.min(len,note.s+note.l))-left-width,1,G.TRACK[track]);
        if (track&&note.g) G.fill(left-1,yy-1,2,4,'white');
      }
      const step=pos?.[track];
      if (step>=0 && step<len) {
        G.fill(edge(step),y0,2,lane,'amber');
      }
      if (padSteps) for (const [pad,n] of padSteps.entries()) {
        if (!n || n===partLength) continue;
        const yy=Math.round(y0+(1-pad/7)*(lane-3));
        G.fill(edge(n)-1,yy,1,3,'g9');
        if (tick!=null) G.fill(edge(tick%n),yy,3,3,'white');
      }
    });
    if (transition?.span) {
      const width=plot-2, left=Math.min(width-1,Math.round(transition.from*width));
      const right=Math.round((transition.from+transition.span)*width);
      G.fill(x+1+left,top+37,Math.max(1,right-left),3,'amber');
    }
  }
  // One key per pitch class. The stepped white-key hits use the same
  // geometry as the note keyboard, with separate ids for changing a root.
  function chordKeyboard(tones,press,playing=[]) {
    // Reveal from the top of the keyboard after a tall picker folds away.
    if (revealId==='chordKeyboard') revealId='rootk0.u';
    const h=84;
    K.chordKeyboard(5,y,W-10,h,tones,press,playing,(id,x,yy,w,height,tip,click,on)=>{
      mirror(id,x,w,height,btn(id,tip,click,on),yy);
    });
    y+=h+4;
  }
  // Both halves of a stepped white key use the same pitch bands as
  // the adjacent black keys. The wide ends are the main white targets.
  function pitchBands(t,selected,press,playing) {
    const live=new Set(M.status?.heldNotes?.[t]||[]), chord=new Set(playing.map(o=>o.pc));
    const bands=5, height=2*bands*15;
    K.keyboard(5,y,W-10,height,{
      base:24,nWhite:8,track:t,octaves:false,blackFraction:0.5,
      offScale:()=>false,down:()=>false,guide:()=>{},
      keyHit(key,x,yy,w,h,base) {
        const narrow=key.endsWith('.u'), black=!narrow && yy===y;
        for (let i=0;i<bands;i++) {
          const n=base+12*(bands-1-i), on=live.has(n), name=window.S88Chords.noteName(n,M.song);
          const id='k'+n+(base===36 && n!==84?'.end':'')+(narrow?'.u':'');
          const bh=h/bands, top=yy+i*bh, chosen=n===selected;
          const ink=on?'white':chosen?'ink':black?'g11':'ink';
          const scale=M.inScale(n,{key:M.song.key,scale:M.song.scale});
          G.fill(x,top,w,bh,on?'select':chosen?'amber':black?'ink':'paper');
          G.fill(x,top+bh-1,w,1,black?'g4':'g10');
          if (chosen && on) G.frame(x,top,w,bh-1,'amber',1);
          if (narrow) {
            K.label(id+'.octave',x,top+bh/2-1,w,name.slice(-1),chosen||on?ink:'g7','small','center');
          } else {
            K.label(id+'.label',x,top+bh/2-1,w,name,ink,'small','center');
            if (scale || chord.has(n%12)) G.fill(x+w/2-4,top+bh-3,8,2,chord.has(n%12)?'plus':on?'white':'select');
          }
          const tip=name+(chord.has(n%12)?', current chord tone':'');
          const button=btn(id,tip,()=>press(n),on,false,{help:'Set step to '+tip});
          K.region(x,top,w,bh,{id,tip,cmd:'step.pitch',click:button.click});
          mirror(id,x,w,bh,button,top);
        }
      }
    });
    y+=height+4;
  }
  function keyboard(t,base,selected,press,playing=[],hold) {
      if (!hold) return pitchBands(t,selected,press,playing);
      const active=new Set(playing.map(tone=>tone.pc));
      const live=M.status?.heldNotes?.[t]||[];
      const down=n=>live.some(p=>p>=base&&p<=base+12?p===n:p%12===n%12&&n<base+12);
      K.keyboard(5,y,W-10,100,{
        base,nWhite:8,track:t,offScale:n=>!M.inScale(n,{key:M.song.key,scale:M.song.scale}),
        down,
        guide(n,cx,black) {
          if (M.inScale(n,{key:M.song.key,scale:M.song.scale})) G.fill(cx-3,y+(black?46:76),6,4,'select');
          if (active.has(n%12)) G.fill(cx-7,y+(black?34:65),14,5,'plus');
          if (selected===n) G.fill(cx-5,y+9,10,7,'amber');
        },
        keyHit(key,x,yy,w,h,n) {
          const id=hold?'live'+t+'-'+key:key;
          const button=btn(id,window.S88Chords.noteName(n,M.song)+(active.has(n%12)?', current chord tone':''),()=>press(n),down(n),
            false,hold?{hold:()=>hold(n)}:{});
          K.region(x,yy,w,h,{id,tip:button.label,cmd:hold?'keys.play':'step.pitch',click:button.click});
          mirror(id,x,w,h,button,yy);
        }
      });
      y+=104;
  }
  function envelope(id,where,e) {
    K.envelopeGraph(5,y,W-10,46,e);
    y+=50;
    // A square law gives short plucks room without losing the long tail.
    const controls=Object.entries({a:'Attack',d:'Decay',s:'Sustain',r:'Release'}).map(([key,label])=>{
      const args={where,k:0,key}, b=bar(id+key,label,'env.value',args);
      if (key==='s') return {...b,fmt:C.fmt.pct};
      const time=v=>Math.max(b.min,Math.round(v*v/b.max));
      return {...b,min:0,get:()=>Math.sqrt(b.get()*b.max),set:v=>b.set(time(v)),
        fmt:v=>C.fmt.ms(time(v)),valueText:C.fmt.ms(b.get()),accessible:b};
    });
    grid(controls,2,38);
  }
  function draw(transport,song) {
    // Keep the backing store one screen tall, even with 64 sections and
    // a long list of saved songs. Hits remain in document coordinates.
    scale=root.clientWidth/W;
    if (!scale) return;
    const height=Math.max(200,Math.ceil(root.clientHeight/scale));
    G.setLores(W,1,height);
    offset=root.scrollTop/scale;
    footer=null; seen=new Set(); topMessage=false; readout=null; y=5; top=0;
    K.hits=[]; K.lint.clear();
    G.begin(); G.fill(0,0,W,G.H,'desk');
    if (question) {
      text(question.prompt);
      row([btn('cancel','Cancel',()=>question.answer(false)),btn('confirm',question.action,()=>question.answer(true))]);
    } else {
      transport();
      const dialog=window.frameElement?.closest('dialog.studio-preview');
      if (dialog && dialog.tagName==='DIALOG') row([btn('closeStudio','Close studio',()=>/** @type {HTMLDialogElement} */ (dialog).close())],30);
    }
    top=y;
    const copyStrip=(target,height)=>{
      const h=Math.round(height*G.S);
      if (target.width!==canvas.width||target.height!==h) {
        target.width=canvas.width; target.height=h;
        target.style.aspectRatio=W+'/'+height;
      }
      target.getContext('2d').drawImage(canvas,0,0,canvas.width,h,0,0,canvas.width,h);
    };
    root.style.setProperty('--head',top*scale+'px');
    copyStrip(strip,top);
    // Keep the instruction beside the visible steps. Short windows still
    // need room for two rows of targets, so let the instruction scroll there.
    const pinned=footer && root.clientHeight/scale>=top+footer.height+90;
    foot.hidden=!pinned;
    root.style.setProperty('--foot',pinned?footer.height*scale+'px':'0px');
    if (pinned) {
      G.fill(0,0,W,footer.height,'desk');
      paintingFooter=true;y=0;
      paintFeedback(footer);
      copyStrip(feedbackCanvas,y);
      paintingFooter=false;y=top;
    }
    G.fill(0,0,W,G.H,'desk');
    G.begin(offset);
    if (!question) {
      song();
      if (footer && !pinned) paintFeedback(footer);
      // The sticky drawing canvas must fit inside its section all the
      // way down, otherwise the last steps drift above their tap targets.
      body.style.height=Math.max(root.clientHeight,(y+(pinned?footer.height:0))*scale)+'px';
    }
    for (const [pointer,key] of held) if (!seen.has(key.id)) release(pointer);
    if (sliderPointer!==null && K.drag && !seen.has(K.drag.h.id)) cancelSlider();
    for (const [id,node] of nodes) if(!seen.has(id)) {node.remove();nodes.delete(id);}
    // Keep keyboard and screen-reader traversal in drawing order when
    // a row opens inline or a new section enters the strip from the left.
    let previous=strip;
    for (const id of seen) {
      const node=nodes.get(id);
      if (node.parentNode!==previous.parentNode) previous=node.parentNode.firstElementChild;
      if (previous.nextSibling!==node) previous.after(node);
      previous=node;
    }
    if (revealId) {
      const target=nodes.get(revealId);
      if (target && (revealId===choice || revealId==='sectionBars' || target.offsetTop<root.scrollTop+head.offsetHeight ||
          target.offsetTop+3*target.offsetHeight>root.scrollTop+root.clientHeight))
        root.scrollTop=Math.max(0,target.offsetTop-head.offsetHeight);
      revealId=null;
    }
    dragValue();
    if (offset!==root.scrollTop/scale) invalidate();
  }
  /** @returns {[number,number]} */
  function point(e) {
    const rect=(head.contains(e.target)?strip:body).getBoundingClientRect();
    return [(e.clientX-rect.left)*W/rect.width,(e.clientY-rect.top)*W/rect.width];
  }
  // One slider gesture at a time, independent of any fingers playing keys.
  let sliderPointer=null;
  root.onpointerdown=e=>{
    if (!(e.target instanceof HTMLElement)) return;
    const control=e.target.closest('[role=slider]');
    if (!control || sliderPointer!==null) return;
    readoutAbove=e.clientY-root.getBoundingClientRect().top>(root.clientHeight+head.offsetHeight)/2;
    cursor=null;sliderPointer=e.pointerId;
    control.setPointerCapture(e.pointerId);
    K.pointerDown(...point(e),e);
  };
  root.onpointermove=e=>{if(K.drag && sliderPointer===e.pointerId) {K.pointerMove(...point(e),e);invalidate();}};
  root.onpointerup=e=>{
    if(sliderPointer!==e.pointerId) return;
    sliderPointer=null;
    if (K.drag) K.pointerUp(...point(e));
    cursor=null;
    endGesture(); invalidate();
  };
  function cancelSlider() {
    if (sliderPointer===null) return;
    sliderPointer=null;
    cursor=null;K.pointerCancel();endGesture();invalidate();
  }
  root.onpointercancel=root.onlostpointercapture=e=>{
    if (sliderPointer===e.pointerId) cancelSlider();
  };
  function mount() {
    window.addEventListener('blur',silence);
    window.addEventListener('pagehide',silence);
    document.addEventListener('visibilitychange',()=>{if(document.hidden) silence();});
    document.body.append(root);
    document.body.classList.add('studio');
    G.setLores(W,1,640); G.setMode('lores'); G.setup(canvas);
    // Some touch browsers still start a native pan despite pointer capture.
    // Touch targets stay fixed for the gesture even when a handle moves.
    root.addEventListener('touchmove',e=>{
      if (e.cancelable && e.target instanceof Element && e.target.closest('[data-drag],[role=slider]>span'))
        e.preventDefault();
    },{passive:false});
    root.addEventListener('scroll',()=>{lastTap=null;invalidate();},{passive:true});
    new ResizeObserver(()=>{G.resize();invalidate();}).observe(root);
  }
  return {root,draw,mount,ask,sketch,envelope,lessonProgress,lessonFooter,reveal:id=>{revealId=id;},row,btn,grid,text,bar,sectionBar,sectionLength,duration,loopCount,optionBank,lossMonitor,picker,pickers,keyboard,chordKeyboard,stepChoices,loopLength,loopRows,drumPads,steps,section,lessonRhythm,mangleIcon:G.mangleIcon,
    togglePicker,picked:id=>choice===id,closePicker:()=>choice=''};
};
})();
