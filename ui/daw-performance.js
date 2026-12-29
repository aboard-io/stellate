// Keeping what was just played, the tempo tapped, and a track made into a recording: rows of the bar's and a track's menus.
(function () {
'use strict';
const A = window.S88App, C = window.S88C, M = window.S88;
const { h, menu } = window.S88Plain, msg = window.S88L10n.t;
/** the last notes that were played, made a clip of the song: in its tempo, or the song in theirs */
function keep(g, el) {
  const t = A.capture.latest(), bar = g.secStart(g.U.k);
  if (t < 0) return g.say(msg('keep-empty'));
  const result = C.exec('track.capture',{ t,bar });
  if (!result) return g.say(msg('keep-room'));
  if (!result.bpm) return g.paint();
  const choose = (tempo,rate,label = window.S88Units.bpm(M.bpmIn(result.bpm*rate))) => ({
    label,
    go:() => {
      if (!C.exec('track.capture',{ t,bar,tempo })) g.say(msg('keep-room'));
      g.paint();
    }
  });
  menu(el,[
    { head:M.song.tracks[t].name },
    choose('use',1), choose('half',.5), choose('double',2),
    choose('keep',M.song.bpm/result.bpm,msg('keep-tempo')), '-',
    { label:msg('app-cancel'), go:() => {} }
  ],{ label:msg('keep-playing') });
}
function tempoItems() {
  return [{
    label:A.capture.pad() == null ? msg('tap-learn') : msg('tap-forget'),
    go:async () => {
      if (A.capture.pad() != null) return A.capture.learn(false);
      if (!A.U.zones.midi && C.when('midi.web')) await C.exec('midi.web');
      if (!A.U.zones.midi) return;
      A.capture.learn(true);
      window.S88Host.say(msg('tap-next'));
    }
  }];
}
const frozen = tr => tr.freeze ? msg(tr.freeze.stale ? 'print-stale' : 'print-frozen') : tr.bounce ? 'Bounced' : '';
function trackItems(g,t) {
  const tr = M.song.tracks[t];
  if (g.TR.midiInto(t) >= 0) return [];
  return [
    tr.freeze && { label:msg('print-thaw'), go:() => g.act('track.unfreeze',{ t }) },
    (!tr.freeze || tr.freeze.stale) && { label:msg(tr.freeze ? 'print-refreeze' : 'print-freeze'),
      go:() => start(g,{t},'track.freeze') },
    { label:'Bounce', go:() => start(g,defaults(g,t)) },
    { label:'Bounce options…', go:() => bounce(g,t) },
    tr.bounce && C.when('bounce.unbounce',{t}) && { label:'Unbounce', go:() => g.act('bounce.unbounce',{t}) }
  ];
}
// The render belongs to the song window. Closing the drawer or moving
// to another track must leave progress and Cancel within reach.
const jobs=new Map();
async function start(g,args,id='bounce.run') {
  A.printRules.watch=t=>jobs.get(t);
  const why=C.whyNot(id,args);
  if(why) return g.say(why);
  const t=args.t, controller=new AbortController(), signal=controller.signal;
  const bar=h('progress',{max:1,value:0,'aria-label':'Bounce progress'});
  const amount=h('strong',{},'0%');
  const cancel=h('button',{class:'pl-b',type:'button',onclick:()=>controller.abort()},msg('app-cancel'));
  const panel=h('div',{class:'pl bounce-job',role:'status'},h('span',{},args.what==='song'?'Song':M.song.tracks[t].name),bar,amount,cancel);
  let reason='';
  const job={signal,progress:p=>{
    bar.value=p;
    amount.textContent=Math.min(99,Math.floor(p*100))+'%';
  },error:text=>{reason=text;}};
  jobs.set(t,job);
  const stack=document.querySelector('.bounce-jobs')||h('div',{class:'bounce-jobs'});
  if(!stack.isConnected) document.body.append(stack);
  stack.append(panel);
  try {
    const result=await C.exec(id,args);
    if(signal.aborted) return;
    if(result) {g.paint();g.say(id==='track.freeze'?msg('print-frozen'):msg('print-done'));}
    else if(reason) g.say(reason);
  } catch(e) {if(!signal.aborted) g.say(e.message);}
  finally {
    panel.remove();
    if(!stack.childElementCount) stack.remove();
    jobs.delete(t);
  }
}
function defaults(g,t,what='track',k=0,range) {
  const song=what==='song';
  return {t,what,to:song?'file':'inPlace',tap:song?'master':'postFx',tail:'auto',sends:song,
    ...(what==='clip'?{k}:{}),...range};
}
function bounce(g,t,what='track',k,range) {
  const from=g.secStart(g.U.k)*16, sec=M.song.sections[g.U.k];
  const b={from,end:from+16*(sec?g.secBars(sec):1),bus:0,seconds:2,format:'24',k:0,...defaults(g,t,what,k,range)};
  const {tab,bus,shut}=g.U;
  b.back={tab,bus,shut,t:g.U.t};
  Object.assign(g.U,{t,tab:'sound',bus:null,shut:false,bouncing:b});
  g.paint();
}
function drawBounce(g,box) {
  const b=g.U.bouncing,tr=M.song.tracks[b.t],clips=tr.clips||[],buses=M.song.buses||[];
  if(box.querySelector('.bounce-form')?.job===b) return;
  const form=h('form',{class:'bounce-form','aria-label':'Bounce'}),icon=window.S88Plain.icon;
  form.job=b;
  const close=()=>{delete g.U.bouncing; Object.assign(g.U,b.back); box.replaceChildren(); g.paint();};
  function choice(title,key,sign,items) {
    const current=items.find(x=>x[0]===b[key])||items[0];
    const button=h('button',{type:'button',class:'pl-b pl-q',name:key,'aria-haspopup':'menu',
      'aria-label':title+' '+current[1]},icon(sign),current[1],icon('down',13));
    button.onclick=()=>menu(button,items.map(([value,label])=>({label,on:value===b[key],go:()=>{
      b[key]=value;
      if(key==='what') Object.assign(b,defaults(g,b.t,value,b.k));
      if(key==='sends' && value && ['raw','postFx'].includes(b.tap)) b.tap='postFader';
      if(key==='tap') b.sends=value==='master';
      form.remove();drawBounce(g,box);
      box.querySelector('[name="'+key+'"]')?.focus();
    }})),{label:title});
    form.append(button);
  }
  function number(title,key,time=false) {
    const v=b[key], el=h('input',{type:time?'text':'number',required:true,inputmode:'decimal',
      value:time?1+Math.floor(v/16)+'.'+(1+Math.floor(v%16/4))+(v%4?'.'+(1+Math.floor(v%4)):''):v});
    el.oninput=()=>{
      const [bar,beat=1,part=1]=el.value.split('.').map(Number);
      b[key]=time?(bar-1)*16+(beat-1)*4+part-1:el.valueAsNumber;
      el.setCustomValidity(time && (!Number.isInteger(bar)||bar<1||beat<1||beat>4||part<1||part>4)?'Use bar.beat':'');
    };
    form.append(h('label',{},title,el));
  }
  const submit=h('button',{type:'submit',class:'pl-b'},icon('export'),'Bounce');
  form.append(submit);
  const scopes=[['track','Track'],['selection','Selection'],['song','Song']];
  if(clips.length) scopes.unshift(['clip','Clip']);
  if(buses.length) scopes.push(['group','Group']);
  choice('Source','what','audio',scopes);
  if(b.what==='clip') choice('Clip','k','rows',clips.map((c,i)=>[i,c.name||'Clip '+(i+1)]));
  if(b.what==='group') choice('Bus','bus','mixer',buses.map((x,i)=>[i,x.name||'Bus '+(i+1)]));
  if(b.what==='selection') {number('From','from',true);number('To','end',true);}
  choice('Destination','to','right',[['inPlace','In place'],['newTrack','New track'],['sampler','Sampler'],['file','File']]);
  choice('Sound','tap','mixer',[['raw','Dry'],['postFx','With effects'],['postFader','After fader'],['master','Master']]);
  choice('Sends','sends','link',[[false,'No sends'],[true,'With sends']]);
  choice('Tail','tail','curve',[['auto','Auto tail'],['none','No tail'],['fixed','Fixed tail'],['wrap','Wrap loop']]);
  if(b.tail==='fixed') number('Seconds','seconds');
  if(b.to==='file') choice('WAV','format','paper',[['16','16 bit'],['24','24 bit'],['32f','32 bit float']]);
  const status=h('output',{'aria-live':'polite'});
  form.append(h('button',{type:'button',class:'pl-b pl-q',onclick:close},msg('app-cancel')),status);
  form.onsubmit=e=>{
    e.preventDefault();
    const {t,what,tap,sends,tail,to}=b,args={t,what,tap,sends,tail,to};
    if(what==='clip') args.k=b.k;
    if(what==='group') args.bus=b.bus;
    if(what==='selection') Object.assign(args,{from:b.from,end:b.end});
    if(tail==='fixed') args.seconds=b.seconds;
    if(to==='file') args.format=b.format;
    const why=C.whyNot('bounce.run',args);
    if(why) {status.textContent=why;return;}
    close();start(g,args);
  };
  box.replaceChildren(form);
}
window.S88Performance={keep,tempoItems,trackItems,frozen,bounce,drawBounce,
  quick:(g,t,what,k,range)=>start(g,defaults(g,t,what,k,range))};
})();
