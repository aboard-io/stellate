// The Lab operates the same tools and command cursors as Script Paint.
(function(W){
'use strict';
const P=W.S88Plain,{h}=P,C=W.S88C,A=W.S88App;
let panel='',gesture='key',bank=0,setting=0;
const song=()=>W.S88.song;
/** @param {string} k */
const say=k=>W.S88L10n.t('picture-'+k);
/** @param {string} s */
const american=s=>s.replace(/olour/gi,'olor').replace(/osterise/g,'osterize').replace(/entre/g,'enter');
/** @param {string} s */
const nice=s=>american(s.charAt(0).toUpperCase()+s.slice(1).toLowerCase());
/** @typedef {{key:string,label:string,min?:number,max:number,tip:string,list?:string[]}} Option */
/** @param {number} slot @param {boolean} moving @param {HTMLElement} image
 * @param {HTMLCanvasElement} live @param {()=>void} paint */
function make(slot,moving,image,live,paint){
  const pt=A.paint,ma=A.motion,mo=ma.core,s=song(),u=pt.ui(),photo=pt.photo;
  const scene=s.drawings?.motion.findIndex(sc=>sc?.slot===slot)??-1;
  if(u.slot!==slot){
    C.exec('paint.slot',{value:pt.addresses(s).indexOf(slot)});
    photo.hold('',null);panel='';
  }
  if(moving && ma.ui().scene!==scene) C.exec('motion.scene',{value:scene});
  const sc=s.drawings?.motion[scene];
  const sh=sc?.shapes[ma.sel(s)];
  const clip=pt.clip(s,slot);
  u.frame=Math.min(u.frame,Math.max(0,(clip?.n||1)-1));
  const face=moving?Number(sh?.face??0)-3:u.tool==='TEXT'?pt.text.get().face:-1;
  const name=A.drawings.FONTS[face],font=name && pt.font(name,100);
  if(font && document.fonts && !document.fonts.check(font))
    void document.fonts.load(font).then(()=>{if(canvas.isConnected) paint();});
  const tools=h('div',{class:'picture-row va-tools'}),options=h('div',{class:'picture-row va-options'});
  const foot=h('div',{class:'picture-row va-time'});
  const prefix='vid.lab.drawing.'+slot+'.';
  const ctx=W.S88Pictures.sheet(pt.W,pt.H),canvas=ctx.canvas;
  canvas.className='va-canvas';
  image.append(canvas);
  live.addEventListener('picture',()=>{canvas.hidden=A.playing() && !canvas.onpointermove;});
  /** @param {string} id @param {CommandArgs} args */
  function exec(id,args={}){
    if(song()!==s && (song().id!==s.id || !song().drawings?.clips[slot] || pt.ui().slot!==slot)){
      paint();return;
    }
    const previous=photo.src;
    if(C.exec(id,args)){
      if(id==='paint.photo.disk'){
        if(!photo.src || photo.src===previous) return;
        delete photo.disk;
      }
      if(id==='paint.photo.keep'){panel='';photo.hold('',null);}
    }
    paint();
  }
  /** @param {string} key @param {string} label @param {()=>unknown} go @param {string} [sign] @param {boolean} [on] */
  function button(key,label,go,sign='',on=undefined,tip=label){
    const b=h('button',{type:'button',class:'pl-b vp-action','data-k':prefix+key,'aria-label':label,
      'aria-pressed':on==null?null:String(on),title:american(tip),'aria-description':american(tip),onclick:go},sign?'':label);
    if(sign) W.S88Icons.draw(b,sign,20);
    return b;
  }
  /** @param {string} id @param {CommandArgs} args @param {string} [label] @param {boolean} [on] */
  function cmd(id,args={},sign='',label='',on=undefined){
    return button(id+'.'+Object.values(args).join('.'),label||nice(C.labelOf(id,args)),()=>exec(id,args),sign,on,C.tipOf(id,args));
  }
  /** @param {string} id @param {string} label @param {number} value @param {number} min
   * @param {number} max @param {(n:number)=>void} set @param {string[]} [list] */
  function range(id,label,value,min,max,set,list=undefined,tip=label){
    const address=prefix+id;
    const dim=/^motion\.pose\.[xy]$/.test(id)?mo:/^paint\.move\.d?[xy]$/.test(id)?pt:null;
    const span=dim && (id.endsWith('x')?dim.W:dim.H);
    const el=P.range({label:nice(label),id:address,song:address,min,max,value,step:1,
      ...(span?{parse:(/** @type {string} */ text)=>Math.round(parseFloat(text)*span/100)}:{}),
      format:(/** @type {number} */ n)=>span?+(n*100/span).toFixed(1)+'%':
        list?.[n]?(id==='track'||id==='sprite'?W.S88Settings.nice(list[n]):nice(list[n])):String(n),set,done:paint});
    el.title=american(span?tip.replace('in pixels',say('percent')):tip);
    el.addEventListener('keydown',e=>{if(/^(Arrow|Home|End|Page)/.test(e.key)) paint();});
    return el;
  }
  /** @param {string} id @param {Option} q @param {number} value */
  function option(id,q,value,keyed=true){
    const args=keyed?{key:q.key}:{};
    const k=id+'.'+q.key;
    return range(k,q.label,value,q.min??0,q.max,n=>C.exec(id,{...args,value:n},{merge:prefix+k+'.'+stamp}),q.list,q.tip);
  }
  const stamp=Date.now();
  /** @param {string} id @param {string} value */
  function text(id,value){
    return h('input',{class:'p-field',title:C.tipOf(id),'aria-label':C.labelOf(id),'data-k':prefix+id,value,
      onchange:(/** @type {Event} */ e)=>{if(e.target instanceof HTMLInputElement) exec(id,{value:e.target.value});}});
  }
  /** @param {HTMLElement[]} list */
  function settings(list){
    const span=innerWidth<600?2:5;
    if(setting>=list.length) setting=0;
    options.append(...list.slice(setting,setting+span));
    if(list.length>span) options.append(button('more',say('more'),()=>{setting+=span;paint();},'right'));
  }
  const data=ctx.createImageData(pt.W,pt.H);
  /** @param {Uint8Array} px @param {number[]} pal */
  function show(px,pal){
    photo.maths.rgbaOf(px,pal,data.data);
    ctx.putImageData(data,0,0);
  }
  /** @param {number} n */
  const color=n=>'#'+n.toString(16).padStart(3,'0');
  const pal=pt.palOf(s);
  const tool=pt.toolOf(u.tool);
  canvas.title=moving?C.tipOf('motion.'+gesture):tool?.tip||say('paint');
  /** @param {number[][]} pts */
  function preview(pts=[]){
    if(moving && sc){
      const f=ma.atStep(s,scene,ma.at(s));
      if(f) show(f.px,ma.palOf(s,sc));
      if(sh){
        const path=pts.length?pts:sh.path;
        ctx.strokeStyle='white';ctx.lineWidth=4;ctx.beginPath();
        for(const [x=0,y=0] of path) ctx.lineTo(x*pt.W/mo.W,y*pt.H/mo.H);
        ctx.stroke();
        const pose=ma.poseNow(s);
        ctx.beginPath();ctx.arc(pose.x*pt.W/mo.W,pose.y*pt.H/mo.H,24,0,Math.PI*2);ctx.stroke();
      }
      return;
    }
    const held=panel==='photo' && photo.made(s);
    if(held){show(held.px,held.pal);return;}
    const px=pts.length && pt.strokeOn(s,{pts}) || pt.frameOf(s,slot,u.frame);
    if(!px) return;
    show(px,pal);
    const prev=u.onion!==false && u.frame>0 && pt.frameOf(s,slot,u.frame-1);
    if(prev){
      for(let i=0;i<prev.length;i++) if(prev[i] && prev[i]!==px[i]){
        const rgb=pal[prev[i]||0]||0;
        for(let j=0;j<3;j++) data.data[4*i+j]=(data.data[4*i+j]||0)*.68+(rgb>>(8-4*j)&15)*17*.32;
      }
      ctx.putImageData(data,0,0);
    }
    if(tool?.band && pts.length){
      const [x=0,y=0]=pts[0]||[],[x1=0,y1=0]=pts.at(-1)||[];
      ctx.strokeStyle='white';ctx.lineWidth=3;ctx.strokeRect(x,y,x1-x,y1-y);
    }
  }
  canvas.onpointerdown=e=>{
    if(canvas.onpointermove || panel==='photo'&&!moving || !canvas.isConnected || font && document.fonts && !document.fonts.check(font)) return;
    const r=canvas.getBoundingClientRect();
    /** @type {number[][]} */
    const pts=[];
    const point=(/** @type {PointerEvent} */ p)=>{
      const w=moving?mo.W:pt.W,h=moving?mo.H:pt.H;
      pts.push([Math.max(0,Math.min(w-1,Math.floor((p.clientX-r.left)*w/r.width))),
        Math.max(0,Math.min(h-1,Math.floor((p.clientY-r.top)*h/r.height)))]);
      preview(pts);
    };
    canvas.setPointerCapture(e.pointerId);
    canvas.dataset['heldPlot']='1';
    point(e);
    const timer=!moving && tool?.hold?setInterval(()=>{
      const p=pts.at(-1);if(!p || !canvas.isConnected){clearInterval(timer);return;} p[2]=(p[2]||0)+1;preview(pts);
    },60):0;
    const end=()=>{
      delete canvas.dataset['heldPlot'];
      clearInterval(timer);
      canvas.onpointermove=canvas.onpointerup=canvas.onlostpointercapture=null;
    };
    canvas.onpointermove=point;
    canvas.onlostpointercapture=()=>{end();paint();};
    canvas.onpointerup=p=>{
      end();point(p);
      if(!moving) return exec(tool?.cmd||'paint.stroke',{pts});
      const [x,y]=pts.at(-1)||[];
      if(gesture==='key') return exec('motion.key',{x,y});
      const center=ma.poseNow(s);
      exec('motion.'+gesture,{pts:gesture==='points'?pts.map(([a=0,b=0])=>[a-center.x,b-center.y]):pts});
    };
  };
  if(moving && sc){
    const at=ma.at(s),len=mo.len(sc);
    const icons=['shLine','shBox','shOval','shShape','shText','filmSprite'];
    mo.KINDS.forEach((/** @type {string} */ kind,/** @type {number} */ i)=>{
      tools.append(cmd('motion.add',{kind},icons[i]));
    });
    tools.append(cmd('motion.raise',{d:-1},'filmBehind'),cmd('motion.raise',{d:1},'filmFront'),
      cmd('motion.removeShape',{},'trash'),cmd('motion.loop',{},'loop','',!!sc.loop));
    const modes=['key','path',...(sh?.kind==='POLY'?['points']:[])];
    if(!modes.includes(gesture)) gesture='key';
    for(const k of modes) tools.append(button(k,nice(C.labelOf('motion.'+k)),()=>{
      gesture=k;setting=0;paint();
    },k==='key'?'filmSetKey':k==='points'?'shShape':'pencil',gesture===k,C.tipOf('motion.'+k)));
    if(sh){
      tools.append(cmd('motion.wait',{},'stop','',!!sh.keys[ma.keyBefore(s)]?.wait),
        cmd('motion.path',{pts:[]},'del'));
      if(sh.kind==='TEXT') options.append(text('motion.text',sh.text));
      const pose=ma.poseNow(s);
      settings([...ma.poseOf(sh).map((/** @type {Option} */ q)=>option('motion.pose',q,pose[q.key])),
        ...ma.propsOf(sh).filter((/** @type {Option} */ q)=>q.key!=='face').map((/** @type {Option} */ q)=>{
          if(q.key==='clip'){
            const ids=pt.addresses(s).filter(i=>i!==slot && pt.clip(s,i));
            return range('sprite',q.label,ids.indexOf(sh.clip)+1,0,Math.max(1,ids.length),
              n=>{const value=ids[n-1];if(value!=null) C.exec('motion.set',{key:'clip',value},{merge:prefix+'sprite.'+stamp});},
              ['–',...ids.map(i=>pt.clip(s,i)?.name||'')],q.tip);
          }
          return option('motion.set',q,typeof sh[q.key]==='string'?q.list?.indexOf(String(sh[q.key]))||0:Number(sh[q.key]||0));
        }),
        option('motion.bg',{key:'bg',label:'Background',tip:C.tipOf('motion.bg'),max:255},sc.bg,false),
        option('motion.bars',{key:'bars',label:'Bars',tip:C.tipOf('motion.bars'),min:1,max:16},sc.bars,false)]);
    }
    foot.append(range('at',say('beat'),at,0,len,n=>C.exec('motion.at',{value:n})),
      cmd('motion.keyGo',{d:-1},'left'),cmd('motion.key',{},'filmSetKey'),cmd('motion.keyRemove',{},'filmDropKey'),
      cmd('motion.keyGo',{d:1},'right'),
      range('track',say('note'),sc.track+1,0,s.tracks.length,n=>C.exec('motion.track',{value:n},{merge:'notes'+stamp}),['–',...s.tracks.map(t=>t.name)]));
    if(sh) foot.append(range('ease',nice(C.labelOf('motion.ease')),mo.EASES.indexOf(sh.keys[ma.keyBefore(s)]?.ease||'LINEAR'),0,mo.EASES.length-1,
      n=>C.exec('motion.ease',{value:n},{merge:'ease'+stamp}),mo.EASES));
    sc.shapes.forEach((shape,i)=>{
      const lane=h('div',{class:'va-lane'});
      const line=h('div',{class:'va-keys'});
      line.style.setProperty('--cursor',100*at/len+'%');
      for(const key of shape.keys){
        const b=button('key.'+i+'.'+key.t,shape.kind+' · '+key.t,()=>{
          C.exec('motion.pick',{value:i});exec('motion.at',{value:key.t});
        },'filmSetKey',i===ma.sel(s)&&key.t===at);
        b.style.left='calc('+100*key.t/len+'% - '+key.t/len+' * var(--tap))';
        line.append(b);
      }
      lane.append(cmd('motion.pick',{value:i},'',nice(shape.kind),i===ma.sel(s)),line);foot.append(lane);
    });
  }else{
    const groups=[
      ['DRAW','AIRBRUSH','SHADE','FILL','DITHER','GRADIENT'],
      ['LINE','CURVE','BOX','SOLIDBOX','OVAL','SOLIDOVAL','SHAPE','TEXT'],
      ['BRUSH','MOVE','brush'],['photo'],['PICK','color','cycle']
    ];
    /** @type {Record<string,string>} */
    const signs={
      SHADE:'paintShade',BRUSH:'paintGrab',MOVE:'paintFly',brush:'paintBrush',
      photo:'paintPhoto',color:'palette',cycle:'loop'
    };
    for(const group of groups) group.forEach((key,i)=>{
      const q=pt.toolOf(key);
      const b=q?button('paint.tool.'+key,nice(q.name),()=>{
        panel='';setting=0;exec('paint.tool',{key});
      },signs[key]||q.icon,!panel && key===u.tool,q.tip):
        button('panel.'+key,say(key),()=>{panel=panel===key?'':key;setting=0;paint();},signs[key],panel===key);
      if(!i && group!==groups[0]) b.classList.add('va-break');
      tools.append(b);
    });
    const opts=(tool?.opts||[]).map(q=>option('paint.opt',q,pt.optsOf(u.tool)[q.key]??q.def));
    const brushes=range('brush',say('brush'),u.brush,pt.custom?-1:0,pt.BRUSHES.length-1,
      n=>C.exec('paint.brush',{value:n}),pt.BRUSHES.map(b=>nice(b[0])));
    const mode=range('mode',say('mode'),u.mode,0,pt.MODES.length-1,n=>C.exec('paint.mode',{value:n}),pt.MODES);
    const ink=button('ink',say('color'),()=>{panel='color';bank=u.fg>>4;paint();},'palette');
    ink.style.borderBottom='6px solid '+color(pal[u.fg]??0);
    if(panel==='brush'){
      options.append(brushes,mode,cmd('paint.brushUndo',{},'undo'));
      for(const key of ['FlipX','FlipY','Turn','Double','Halve','Colour','Outline','Handle'])
        options.append(cmd('paint.brush'+key));
    }else if(panel==='color'){
      const picker=h('input',{type:'color',title:say('color'),'data-k':prefix+'colour',
        value:'#'+(pal[u.fg]??0).toString(16).padStart(3,'0').replace(/./g,'$&$&'),
        onchange:(/** @type {Event} */ e)=>{if(e.target instanceof HTMLInputElement) exec('paint.colour',{k:u.fg,value:parseInt(e.target.value.replace(/^#(.).(.).(.).$/,'$1$2$3'),16)});}});
      options.append(picker,cmd('paint.exchange',{},'random'),
        range('bg',C.labelOf('paint.bg'),u.bg,0,255,n=>C.exec('paint.bg',{value:n}),undefined,C.tipOf('paint.bg')),
        ...[0,1,2].map(gun=>range('gun.'+gun,C.labelOf('paint.gun',{gun}),(pal[u.fg]??0)>>(8-gun*4)&15,0,15,
          n=>C.exec('paint.gun',{gun,value:n},{merge:'gun'+gun+stamp}),undefined,C.tipOf('paint.gun',{gun}))),
        range('bank',say('color'),bank,0,15,n=>{bank=n;}),
        range('palette',say('bank'),0,0,pt.READY.length-1,n=>C.exec('paint.palette',{value:n},{merge:'palette'+stamp}),pt.READY));
      for(let i=bank*16;i<bank*16+16;i++){
        const b=cmd('paint.fg',{value:i},'',String(i),i===u.fg);
        b.style.borderBottom='12px solid '+color(pal[i]??0);options.append(b);
      }
      for(const id of ['protect','invertMask','freeMask','spread','copyColour','swap','makeSafe']) options.append(cmd('paint.'+id));
    }else if(panel==='cycle'){
      const cycles=pt.cyclesOf(s),k=Math.min(pt.cycleUi().sel,cycles.length-1),cycle=cycles[k];
      options.append(cmd('paint.cycleAdd',{},'plus'),cmd('paint.cycleRemove',{},'trash'),cmd('paint.cycleFrom',{},'stairs'),
        ...cycles.map((_,i)=>cmd('paint.cycleRange',{value:i},'',String(i+1),i===k)));
      if(cycle) settings(pt.CYCLE_KEYS.map(key=>{
        const [label,tip,list]=pt.cycleKey(key)||[key,key,null];
        return range(key,label,Number(Reflect.get(cycle,key)),0,list?1:255,n=>C.exec('paint.cycleSet',{key,k,value:n},{merge:key+stamp}),list||undefined,tip);
      }));
    }else if(panel==='photo'){
      const disk=h('div',{class:'vp-gallery va-disk'});
      /** @param {HTMLImageElement} img */
      function pixels(img){
        if(!img.naturalWidth) return null;
        const w=img.naturalWidth,h=img.naturalHeight;
        const read=W.S88Pictures.sheet(w,h);read.drawImage(img,0,0);
        return {w,h,data:read.getImageData(0,0,w,h).data};
      }
      function pickFile(){
        const file=document.createElement('input');
        file.type='file';file.accept='image/png,image/jpeg,image/webp';
        file.onchange=async()=>{
          const f=file.files?.[0];if(!f||!/^image\/(png|jpeg|webp)$/.test(f.type)) return;
          const img=new Image();img.src=URL.createObjectURL(f);
          try{
            await img.decode();
            if(pt.ui().slot===slot && song()===s){photo.hold(f.name,pixels(img));paint();}
          }finally{URL.revokeObjectURL(img.src);}
        };file.click();
      }
      options.append(button('disk',say('disk'),async()=>{
        /** @type {{id:string,file:string,name:string,title:string,author:string,cat:string,licence:string}[]} */
        const photos=await (await fetch('photos/index.json')).json();
        if(!canvas.isConnected) return;
        const stock=photo.disk=new Map();
        disk.replaceChildren();
        for(const cat of new Set(photos.map(q=>q.cat))){
          disk.append(h('h3',null,nice(cat)));
          for(const q of photos) if(q.cat===cat){
            const img=document.createElement('img');
            img.src='photos/'+q.file;img.alt=q.name;
            stock.set(q.id,{name:q.name,read:()=>pixels(img)});
            const b=button('photo.disk.'+q.id,nice(q.name),async()=>{
              if(!img.complete) await img.decode().catch(()=>{});
              if(img.naturalWidth && b.isConnected && photo.disk===stock) exec('paint.photo.disk',{id:q.id});
            },'',undefined,
              [q.title,q.author,q.licence].filter(Boolean).join(' · '));
            b.prepend(img);disk.append(b);
          }
        }
      },'grid16'),button('photo.import',say('photo'),()=>{
        photo.pickFile=pickFile;
        try{C.exec('paint.photo.import',{});}finally{delete photo.pickFile;}
      },'import'),cmd('paint.photo.take',{},'pickup'));
      if(photo.src){
        options.append(cmd('paint.photo.keep'),cmd('paint.photo.drop',{},'del'));
        settings(photo.SETTINGS.map(q=>option('paint.photo.set',q,photo.get()[q.key])));
      }
      options.append(disk);
    }else if(u.tool==='TEXT'){
      const tx=pt.text.get();
      options.append(text('paint.text.words',tx.words),cmd('paint.text.brush',{},'pickup'));
      settings(['size','outline','shadow'].map((key,i)=>option('paint.text.'+key,{
        key,label:key,tip:C.tipOf('paint.text.'+key),min:i===0?7:0,max:[100,3,8][i]??1
      },Reflect.get(tx,key),false)));
    }else if(u.tool==='MOVE'){
      options.append(cmd('paint.move.draw',{},'scene'),range('preset',say('bank'),pt.move.pre(),0,pt.move.PRESETS.length-1,
        n=>C.exec('paint.move.preset',{value:n}),pt.move.PRESETS.map(q=>nice(q.name))));
      settings(pt.move.SETTINGS.map(q=>option('paint.move.'+q.id,q,pt.move.get()[q.key]??q.def,false)));
    }else{
      options.append(ink);
      settings([...opts,brushes,mode]);
    }
    foot.append(cmd('paint.onion',{},'layers',say('onion'),u.onion!==false),
      cmd('paint.addFrame',{},'plus'),cmd('paint.removeFrame',{},'trash'),cmd('paint.clear',{},'del'),
      range('beats',say('beats'),clip?.beats||0,0,16,n=>C.exec('paint.beats',{value:n},{merge:'loop'+stamp}),pt.beatLabels));
    for(let i=0;i<(clip?.n||0);i++) foot.append(cmd('paint.frame',{value:i},'',String(i+1),i===u.frame));
  }
  if(moving?sh?.kind==='TEXT':!panel && u.tool==='TEXT'){
    const id=moving?'motion.set':'paint.text.face';
    const selected=moving?sh?.face??0:pt.text.get().face;
    const names=moving?['STROKE','BOLD','ITALIC',...A.drawings.FONTS]:pt.text.faces();
    const grid=h('div',{class:'ff-seg vp-seg va-faces',role:'group','aria-label':say('face')});
    names.forEach((name,value)=>{
      const label=nice(name);
      const b=button(id+'.face.'+value,say('face')+' · '+label,()=>{
        if(selected!==value) exec(id,moving?{key:'face',value}:{value});
      },'',selected===value);
      b.replaceChildren(W.S88PictureArt.sample(name,label));
      grid.append(b);
    });
    foot.append(grid);
  }
  preview();
  return {tools,options,foot};
}
W.S88PictureStudio={make};
})(window);
