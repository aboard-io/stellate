// The same script buffer, code editor and library as Design, with touch-sized controls.
(function () {
'use strict';
const G = window.S88G, V = window.S88V, LO = /** @type {S88LoRes} */ (V.lo), A = window.S88App, C = window.S88C, K = window.S88K, U = V.U;

const browse = (/** @type {string=} */ kind) => C.exec('lo.sheet', { kind: 'scripts', mode: kind || '' });
LO.SHEETS.scripts = s => s.mode==='commands' ? {
  title:'INSERT COMMAND',
  items:A.splTopics().map(t=>({label:t.label.toUpperCase(),icon:t.icon,hint:String(t.count),cmd:'spl.openMenu',
    act:()=>V.splCode.commandMenu(t,0,0)}))
} : ({
  title: s.mode ? (s.mode.replace(/^icons:/,'') || 'icons').toUpperCase() : 'OPEN SCRIPT',
  items: (s.mode?.startsWith('icons:') ? V.splCode.icons(group=>browse('icons:'+group),s.mode.slice(6)) : [...(!s.mode ? [{label:'Insert command',icon:'plus',act:()=>browse('commands')},{ label:'Choose script icon', icon:'pencil', act:()=>browse('icons:') }] : []), ...A.splOpenItems(browse, s.mode)]).map(it => it.sep ? { head: it.label } : {
    label: it.label, icon: it.icon, hint: it.hint, tip: it.tip,
    cmd: it.cmd || 'spl.openMenu', args: it.args, act: it.act
  })
});

LO.opts['spl.picture'] = a => {
  const d=A.pixelDraft();
  return d ? V.pixelSettings(d).find(o=>o.j===a.j)?.opts || [] : [];
};
LO.gets['spl.picture'] = a => A.pixelDraft()?.knobs[a.j] ?? 0;
LO.opts['spl.control'] = a => A.panelControl(a.key,a.scene)?.options || [];
LO.gets['spl.control'] = a => Number(A.panelControl(a.key,a.scene)?.value ?? 0);
LO.pictureRows=(d,scene=false)=>LO.controlRows(d.widgets,scene?'lo.mo.control.':'lo.sp.control.',scene);
LO.controlRows=(widgets,prefix,scene=false)=>{
  const labelWidth = Math.max(0,...widgets.filter(o=>o.kind==='field').map(o=>Math.ceil(G.tw(o.label,'small'))+8));
  const rows=/** @type {LoRow[]} */ ([]);
  for (const o of widgets) {
    const id=prefix+o.key;
    if (o.kind==='field') {
      rows.push({draw:(x,y,w,h)=>{
        const lw=Math.min(Math.floor(w*0.42),labelWidth);
        K.elide(id+'.label',x+2,y+h/2,lw-4,o.label,'ink','small');
        K.textField(id,x+lw,y,w-lw,h,{cmd:'spl.field',max:o.limit,upper:false,allowEmpty:true,
          tip:o.label+' · up to '+o.limit+' characters',title:o.label,elide:true,font:'small',
          get:()=>o.value,set:value=>C.exec('spl.field',{key:o.key,value,scene})});
      }});
    } else if (o.kind==='choice') {
      rows.push({draw:(xx,yy,ww,hh)=>LO.pick(id,xx,yy,ww,hh,{
        cmd:'spl.control',args:{scene,key:o.key},label:o.label
      })});
    } else if (o.kind==='steps' && Array.isArray(o.value)) {
      rows.push({head:o.label});
      for (let i=0;i<o.value.length;i+=4) {
        rows.push({row:o.value.slice(i,i+4).map((on,j)=>({
          draw:(xx,yy,ww,hh)=>LO.btn(id+'.'+(i+j),xx,yy,ww,hh,{
            cmd:'spl.control',args:{scene,key:o.key,value:i+j},label:String(i+j+1),
            on:!!on,col:'amber',ink:'ink',tip:o.label+' · '+(i+j+1)
          })
        }))});
      }
    } else rows.push({
      draw:(xx,yy,ww,hh)=>LO.bar(id,xx,yy,ww,hh,{
        cmd:'spl.control',args:{scene,key:o.key},tip:o.label,min:o.low,max:o.high,step:1,
        get:()=>Number(o.value),set:value=>C.exec('spl.control',{scene,key:o.key,value})
      },o.label,'select')
    });
  }
  return rows;
};

/** @param {'spl.voice'|'spl.effect'} cmd
 * @param {{k:number;heading:string;control:FaceControl;value:number;def?:number}[]} settings */
function audioRows(cmd,settings) {
  const rows=/** @type {LoRow[]} */ ([]);
  for (const {k,heading,control,value,def} of settings) {
    if (heading) rows.push({head:heading});
    const args={k}, face=LO.faceRow(control,cmd,args,100,def??(k?50:0),'select',value);
    const id=(cmd==='spl.voice'?'lo.sp.voice.':'lo.sp.effect.')+k;
    rows.push({draw:(xx,yy,ww,hh)=>face.btn ? LO.btn(id,xx,yy,ww,hh,face.btn) :
      LO.bar(id,xx,yy,ww,hh,{cmd,args,min:0,max:100,get:()=>value,
        set:v=>C.exec(cmd,{k,value:v}),...face.o},control.label,'select')});
  }
  return rows;
}

LO.add({ key: 'script', name: 'SCRIPT', icon: 'studyCode', tab: 'more', hi: null,
  tip: 'Read, edit and run SPL. Your draft also appears in Design.',
  covers: ['spl.insert', 'spl.icon', 'spl.openMenu', 'spl.open', 'spl.text', 'spl.find', 'spl.run', 'spl.listen', 'spl.control', 'spl.field', 'spl.picture', 'spl.video', 'spl.savePicture', 'spl.voice', 'spl.effect', 'design.use'],
  draw(r) {
    const y = r.y + 1, x = r.x + 2, right = r.x + r.w - 2;
    LO.btn('lo.back', x, y, 28, 26, { cmd: 'lo.card', args: { card: '' }, label: '' });
    LO.btn('lo.sp.open', x + 30, y, 62, 26, { cmd: 'spl.openMenu', label: 'OPEN', icon:A.splIcon(U.spl.src) || 'open', args: { open: () => browse('') } });
    const sp = U.spl, field = V.scriptField(), parsed = field.parsed;
    const patch = field.current ? A.splBuilt() : null;
    const edge = patch ? right - 46 : right;
    if (patch) LO.btn('lo.sp.use', edge + 2, y, 44, 26, { cmd: 'design.use', label: 'USE', icon: null, primary: true });
    const video=field.current && A.hasSavedVideo();
    if (video) LO.btn('lo.sp.video',x+94,y,66,26,{cmd:'spl.video',label:'VIDEO'});
    const find=x+(video?162:94);
    K.textField('sp.find', find, y, edge-find-88, 26, V.splFindOpts);
    LO.btn('lo.sp.next', edge - 86, y, 30, 26, { cmd: 'spl.find', args: { value: U.spl.find }, label: '', icon: 'studyNext', tip: 'Find next match' });
    LO.btn('lo.sp.run', edge - 54, y, 54, 26, {...V.pictureAction(field.current),primary:!patch});
    const compare = field.current && A.transitionScript(parsed);
    if (!patch && A.effectPlan(sp.src)) {
      const d=field.current ? A.effectDraft() : null, width=132, left=right-width, by=r.y+r.h-27;
      if (d && !d.source) {
        const rows=audioRows('spl.effect',V.effectSettings(d));
        if (d.note!=null) rows.unshift({draw:(xx,yy,ww,hh)=>
          LO.bar('lo.sp.effect.note',xx,yy,ww,hh,V.testNote(d),'Test note','select')});
        if (d.side!==undefined || !rows.length)
          rows.push({text:window.S88Spl.metadata(d.src).about || d.read.about || d.read.name});
        LO.form('lo.sp.effects',{x,y:y+28,w:left-x-3,h:by-y-30},rows,{pair:false});
      } else field.draw(x,y+28,d?left-x-3:r.w-4,by-y-30);
      if (d) {
        V.effectScope(d,left,y+28,width,by-y-70);
        const cost=d.read.prog.cost+' CYCLES  '+d.read.registers.used+' REG';
        K.label('lo.sp.effect.cost',left,by-35,width,G.tw(cost,'small')<=width?cost:cost.replace('CYCLES','CYC'),'ink','small','center');
        LO.btn('lo.sp.effect.dry',left,by-28,56,26,{...V.effectButton(d,true),icon:null});
        LO.btn('lo.sp.effect.wet',left+58,by-28,width-58,26,{...V.effectButton(d,false),icon:null});
        if (d.side!==undefined) {
          LO.btn('lo.sp.effect.signal',left,by,48,26,{...V.signalButton(d),icon:null,font:'small'});
          LO.btn('lo.sp.effect.side',left+50,by,width-80,26,{...V.sideButton(d),font:'small'});
        } else LO.btn('lo.sp.effect.signal',left,by,width-30,26,V.signalButton(d));
        LO.btn('lo.sp.effect.source',x,by,left-x-3,26,{cmd:'spl.effect',args:{source:!d.source},
          icon:d.source?'pMix':'studyCode',label:d.source?'CONTROLS':'SOURCE'});
      } else K.elide('lo.sp.effect.tip',x,by+13,left-x-3,field.message || 'Compare dry and wet',field.message?'recDk':'ink','small');
      LO.btn('lo.sp.effect',d?right-28:left,by,d?28:width,26,{cmd:'spl.effect',label:d?'':'PREVIEW',
        icon:d?'studyAgain':'pMix',tip:d?'Reset the effect':'Try the controls without changing the mix'});
      return;
    }
    if (!patch && A.voiceScript(sp.src)) {
      const d=field.current ? A.voiceDraft() : null;
      const width=116, left=right-width, by=r.y+r.h-27;
      if (d && !d.source) {
        const rows=audioRows('spl.voice',V.voiceSettings(d));
        if (!rows.length) rows.push({text:sp.src.match(/^# (?!@)(.+)/m)?.[1] || 'One fixed wave.'});
        LO.form('lo.sp.drawbars',{x,y:y+28,w:left-x-3,h:by-y-30},rows,{pair:false});
      } else field.draw(x,y+28,d?left-x-3:r.w-4,by-y-30);
      if (d) {
        V.voiceScope(d,left,y+28,width,by-y-30);
        LO.btn('lo.sp.voice.source',x,by,left-x-3,26,{cmd:'spl.voice',args:{source:!d.source},
          icon:d.source?'pMix':'studyCode',label:d.source?'CONTROLS':'SOURCE'});
        LO.btn('lo.sp.voice.hear',left,by,width-30,26,{cmd:'spl.voice',args:{hear:true},label:'HEAR',icon:'speaker',tip:'Hear this cycle at 125 Hz'});
      } else K.elide('lo.sp.voice.tip',x,by+13,left-x-3,field.message || 'See the wave and harmonics',field.message?'recDk':'ink','small');
      LO.btn('lo.sp.voice',d?right-28:left,by,d?28:width,26,{cmd:'spl.voice',label:d?'':'PREVIEW',
        icon:d?'studyAgain':'pSound',tip:d?'Reset the voice':'See the wave and harmonics'});
      return;
    }
    const pixel=A.pixelPlan(sp.src);
    if (pixel) {
      const draft=field.current ? A.pixelDraft() : null, frame=draft?.frame;
      const width=Math.min(128,Math.floor((r.h-72)*1.6),Math.floor((r.w-4)*0.42)), left=right-width;
      const body={x,y:y+28,w:left-x-3,h:r.h-30};
      const controls=draft?V.pixelSettings(draft):[];
      const clip=frame && A.backdropClip();
      const choose=!pixel.backdrop && !A.pixelEdit() && !A.backdropEdit();
      if (choose) {
        body.h-=28;
        LO.btn('lo.sp.channel',x,r.y+r.h-27,controls.length?body.w-34:body.w,26,V.pixelChannel(pixel));
      }
      if (clip) {
        body.h-=28;
        LO.btn('lo.sp.only',x,r.y+r.h-27,controls.length?body.w-34:body.w,26,{cmd:'spl.savePicture',args:{only:true},label:'THIS CLIP',icon:'vidIndependent'});
      }
      if (draft && controls.length) {
        if (!choose && !clip) body.h-=28;
        LO.btn('lo.sp.source',choose||clip?x+body.w-32:x,r.y+r.h-27,choose||clip?32:body.w,26,{cmd:'spl.picture',args:{source:!draft.source},
          label:choose||clip?'':draft.source?'CONTROLS':'SOURCE',icon:draft.source?'pMix':'studyCode'});
      }
      if (draft && controls.length && !draft.source) {
        const rows=/** @type {LoRow[]} */ ([]);
        if (draft.title!=null) rows.push({draw:(xx,yy,ww,hh)=>V.titleField('lo.sp.title',draft,xx,yy,ww,hh)});
        for (const o of controls) {
          if (o.heading) rows.push({head:o.heading});
          const id='lo.sp.pixel.'+o.j, args={j:o.j};
          if (o.opts) {
            rows.push({draw:(xx,yy,ww,hh)=>LO.pick(id,xx,yy,ww,hh,{cmd:'spl.picture',args,label:o.label})});
            continue;
          }
          const face=o.control && LO.faceRow(o.control,'spl.picture',args,255,pixel.knobs[o.j],'select',o.get());
          rows.push({draw:(xx,yy,ww,hh)=>face?.btn ? LO.btn(id,xx,yy,ww,hh,face.btn) :
            LO.bar(id,xx,yy,ww,hh,{...o,cmd:'spl.picture',args,step:1,...face?.o},o.label,'select')});
        }
        LO.form('lo.sp.controls',body,rows,{pair:false});
      } else field.draw(body.x,body.y,body.w,body.h);
      if (draft?.error) G.wrap(draft.error,width,'small').slice(0,4).forEach((line,i)=>K.elide('lo.sp.picerr'+i,left,y+42+12*i,width,line,'recDk','small'));
      else if (frame && draft) {
        const h=Math.round(width*frame.h/frame.w);
        V.pixelView(draft,frame,left,y+28,width,h);
        const load=frame.cost/frame.budget, over=load>1;
        const percent=over ? Math.ceil(load*100) : Math.round(load*100);
        const count=A.backdropEdit()?.links.length;
        const scope=clip?'L'+(clip.ch+1)+' BAR '+(clip.bar+1)+'  ':count==null ? (frame.testCard?'BARS ':'SOLO ') : count===0?'SCENE ':count+(count===1?' CLIP ':' CLIPS ');
        K.elide('lo.sp.cost',left,y+34+h,width,scope+percent+'% VSE',over?'recDk':'ink','small');
        G.fill(left,y+39+h,width,3,'g9');
        G.fill(left,y+39+h,Math.round(width*Math.min(1,load)),3,over?'rec':'select');
      } else K.elide('lo.sp.target',left,y+42,width,pixel.backdrop || 'CHANNEL '+(pixel.ch+1),'ink','small');
      if (draft && frame?.compare) LO.btn('lo.sp.fx',left+30,r.y+r.h-27,width-62,26,{cmd:'spl.picture',
        args:{bypass:!draft.bypass},label:'FX',icon:null,on:!draft.bypass,tip:'Turn the pixel effect off or on for this preview'});
      const copy=!!A.backdropEdit(), save=frame && (copy || (choose && pixel.program.kind==='GEN'));
      if (save) LO.btn('lo.sp.save',left+30,r.y+r.h-27,width-62,26,{cmd:'spl.savePicture',args:copy?{copy:true}:{},label:copy?'COPY':'SAVE',icon:null});
      if (draft && frame) LO.btn('lo.sp.play',left,r.y+r.h-27,frame.compare||save?28:width-32,26,{cmd:'spl.picture',args:{playing:!draft.playing},
        label:'',icon:draft.playing?'stop':'play',tip:draft.playing?'Pause the picture':'Play the picture'});
      LO.btn('lo.sp.picture',frame?right-30:left,r.y+r.h-27,frame?30:width,26,{cmd:'spl.picture',label:frame?'':'PREVIEW',
        icon:frame?'studyAgain':null,tip:frame?'Reset the picture':pixel.backdrop?'Preview the backdrop':pixel.program.kind!=='GEN'?'Preview on this channel':'Preview the source',disabled:!!draft?.busy});
      return;
    }
    const picture = A.pictureScript(sp.src), d = picture && field.current && A.pictureDraft();
    if (picture) {
      const width = Math.min(128,Math.floor((r.h-62)*1.6),Math.floor((r.w-4)*0.42));
      const left = right-width;
      const body={x,y:y+28,w:left-x-3,h:r.h-30};
      if (d && d.widgets.length) {
        body.h-=28;
        LO.btn('lo.sp.source',x,r.y+r.h-27,body.w,26,{cmd:'spl.picture',args:{source:!d.source},
          label:d.source?'CONTROLS':'SOURCE',icon:d.source?'pMix':'studyCode'});
      }
      if (d && d.widgets.length && !d.source) {
        const rows=LO.pictureRows(d);
        LO.form('lo.sp.controls',body,rows,{pair:false});
      } else field.draw(body.x,body.y,body.w,body.h);
      if (d && !d.error) {
        const height=Math.floor(width*5/8), len=A.motion.core.len(A.motion.scene(d.song,d.k));
        V.pictureFrame(d,left,y+28,width,height);
        const seek=(/** @type {number} */ mx)=>C.exec('spl.picture',{at:Math.round((mx-left)*len/(width-1))});
        K.region(left,y+28,width,height,{id:'lo.sp.frame',cmd:'spl.picture',cursor:'ew',axis:'x',
          tip:'Drag across the picture to pause at a step',down:seek,move:seek});
      }
      else if (d && d.error) K.elide('lo.sp.picerr',left,y+42,width,d.error,'recDk','small');
      LO.btn('lo.sp.picture',left,r.y+r.h-27,width,26,{cmd:'spl.picture',label:d && !d.error ? d.playing?'PAUSE':'PLAY':'PREVIEW',icon:null});
      return;
    }
    const width = r.w - (compare ? 146 : 8), error = field.message;
    const lines = error ? G.wrap(error, width, 'small') : [];
    const extra = !compare && lines.length > 1 ? 12 : 0;
    field.draw(x, y + 28, r.w - 4, r.h - (compare ? 58 : 44) - extra);
    const move = compare && (A.readTransition(sp.src) || window.S88Spl.transition(parsed));
    const k=U.arrange.at, op=move && move.steps[0]?.op;
    const timing=op==='SPLICER' && window.S88.song.sections[k] ? A.transitionWindow(k,undefined,op) : null;
    if (compare) {
      const by = r.y+r.h-27;
      LO.btn('lo.sp.song',right-136,by,66,26,{cmd:'spl.listen',args:{draft:false},label:'SONG',icon:'play'});
      if (timing && !timing.span) LO.btn('lo.sp.extend',right-68,by,68,26,{cmd:'section.bars',args:{k,bars:2},
        label:'SET 2 BARS',icon:null,tip:'Extend this section to two bars so Splicer can record the first.'});
      else LO.btn('lo.sp.draft',right-68,by,68,26,{cmd:'spl.listen',args:{draft:true},label:'DRAFT',icon:'play'});
    }
    const title = window.S88Spl.metadata(sp.src).title || (move && move.mode) || sp.name;
    const splice=timing && (timing.span?'Record 4 beats, slice '+timing.span*4:'Splicer needs 2 bars');
    const status = splice || (patch ? patch.name + '  ' + (C.can('design.use', {}) ? C.tipOf('design.use', {}) : C.whyNot('design.use', {})) : sp.out[sp.out.length - 1] || title || 'SPL   Open a script or tap to write');
    const bottom = r.y + r.h - (compare ? 14 : 7);
    if (lines.length > 1) K.elide('lo.sp.problem', x + 2, bottom - 12, width, lines[0], 'recDk', 'small');
    K.elide('lo.sp.status', x + 2, bottom, width, lines.length ? lines.slice(1).join(' ') || lines[0] : status, error ? 'recDk' : 'ink', 'small');
  }
});
})();
