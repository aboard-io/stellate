// Keeping what was just played, the tempo tapped, and a track made into a recording: rows of the bar's and a track's menus.
(function () {
'use strict';
const A = window.S88App, C = window.S88C, M = window.S88;
const { h, menu } = window.S88Plain, msg = window.S88L10n.t;
const pct = (/** @type {number} */ v) => window.S88Units ? window.S88Units.percent(v) : (window.S88L10n.percent ? window.S88L10n.percent(v) : String(v));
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
/** @typedef {{ t: number; what: string; to: string; tap: string; tail: string; sends: boolean; from: number; end: number; bus: number; seconds: number; format: string; k: number; back?: { tab: string; bus: number | null; shut: boolean; t: number } }} BounceDraft */
/** @typedef {{ U: { k: number; t: number; tab: string; bus: number | null; shut: boolean; bouncing?: BounceDraft }; TR: { midiInto(t: number): number }; secStart(k: number): number; secBars(sec: Section): number; say(msg: string): void; paint(): void; act(id: string, args: CommandArgs): unknown }} DawPerfG */
/** @param {Track} tr */
const frozen = tr => tr.freeze ? msg(tr.freeze.stale ? 'print-stale' : 'print-frozen') : tr.bounce ? msg('bounce-bounced') : '';
/** @param {DawPerfG} g @param {number} t */
function trackItems(g,t) {
  const tr = M.song.tracks[t];
  if (!tr || g.TR.midiInto(t) >= 0) return [];
  return [
    tr.freeze && { label:msg('print-thaw'), go:() => g.act('track.unfreeze',{ t }) },
    (!tr.freeze || tr.freeze.stale) && { label:msg(tr.freeze ? 'print-refreeze' : 'print-freeze'),
      go:() => start(g,{t},'track.freeze') },
    { label:msg('bounce-run'), go:() => start(g,defaults(g,t)) },
    { label:msg('bounce-options'), go:() => bounce(g,t) },
    tr.bounce && C.when('bounce.unbounce',{t}) && { label:msg('bounce-unbounce'), go:() => g.act('bounce.unbounce',{t}) }
  ];
}
// The render belongs to the song window. Closing the drawer or moving
// to another track must leave progress and Cancel within reach.
/** @type {Map<number, PrintTakeIo>} */
const jobs=new Map();
/** @type {WeakMap<Element, BounceDraft>} */
const formJobs=new WeakMap();
/** @param {DawPerfG} g @param {CommandArgs} args @param {string} [id] */
async function start(g,args,id='bounce.run') {
  A.printRules.watch=t=>jobs.get(t);
  const why=C.whyNot(id,args);
  if(why) return g.say(why);
  const t=Number(args.t ?? 0), controller=new AbortController(), signal=controller.signal;
  const bar=document.createElement('progress');
  bar.max=1; bar.value=0; bar.setAttribute('aria-label',msg('bounce-progress'));
  const amount=h('strong',{},pct(0));
  const cancel=h('button',{class:'pl-b',type:'button',onclick:()=>controller.abort()},msg('app-cancel'));
  const panel=h('div',{class:'pl bounce-job',role:'status'},h('span',{},args.what==='song'?msg('bounce-song'):M.song.tracks[t]?.name || ''),bar,amount,cancel);
  let reason='';
  /** @type {PrintTakeIo} */
  const job={signal,progress:(/** @type {number} */ p)=>{
    bar.value=p;
    amount.textContent=pct(Math.min(99,Math.floor(p*100)));
  },error:(/** @type {string} */ text)=>{reason=text;}};
  jobs.set(t,job);
  const stack=document.querySelector('.bounce-jobs')||h('div',{class:'bounce-jobs'});
  if(!stack.isConnected) document.body.append(stack);
  stack.append(panel);
  try {
    const result=await C.exec(id,args);
    if(signal.aborted) return;
    if(result) {g.paint();g.say(id==='track.freeze'?msg('print-frozen'):msg('print-done'));}
    else if(reason) g.say(reason);
  } catch(e) {if(!signal.aborted) g.say(e instanceof Error ? e.message : String(e));}
  finally {
    panel.remove();
    if(!stack.childElementCount) stack.remove();
    jobs.delete(t);
  }
}
/** @param {DawPerfG} _g @param {number} t @param {string} [what] @param {number} [k] @param {Partial<BounceDraft>} [range] */
function defaults(_g,t,what='track',k=0,range) {
  const song=what==='song';
  return {t,what,to:song?'file':'inPlace',tap:song?'master':'postFx',tail:'auto',sends:song,
    ...(what==='clip'?{k}:{}),...range};
}
/** @param {DawPerfG} g @param {number} t @param {string} [what] @param {number} [k] @param {Partial<BounceDraft>} [range] */
function bounce(g,t,what='track',k,range) {
  const from=g.secStart(g.U.k)*16, sec=M.song.sections[g.U.k];
  /** @type {BounceDraft} */
  const b={from,end:from+16*(sec?g.secBars(sec):1),bus:0,seconds:2,format:'24',k:0,...defaults(g,t,what,k,range)};
  const {tab,bus,shut}=g.U;
  b.back={tab,bus,shut,t:g.U.t};
  Object.assign(g.U,{t,tab:'sound',bus:null,shut:false,bouncing:b});
  g.paint();
}
/** @param {DawPerfG} g @param {HTMLElement} box */
function drawBounce(g,box) {
  const b=g.U.bouncing;
  if(!b) return;
  const tr=M.song.tracks[b.t],clips=tr?.clips||[],buses=M.song.buses||[];
  const existing=box.querySelector('.bounce-form');
  if(existing && formJobs.get(existing)===b) return;
  const form=h('form',{class:'bounce-form','aria-label':msg('bounce-label')}),icon=window.S88Plain.icon;
  formJobs.set(form,b);
  const close=()=>{delete g.U.bouncing; if(b.back) Object.assign(g.U,b.back); box.replaceChildren(); g.paint();};
  /** @template {string | number | boolean} V @param {string} title @param {'what'|'k'|'bus'|'to'|'tap'|'sends'|'tail'|'format'} key @param {string} sign @param {readonly [V, string][]} items */
  function choice(title,key,sign,items) {
    const current=items.find(x=>x[0]===b[key])||items[0];
    if(!current) return;
    const button=h('button',{type:'button',class:'pl-b pl-q',name:key,'aria-haspopup':'menu',
      'aria-label':title+' '+current[1]},icon(sign),current[1],icon('down',13));
    button.onclick=()=>menu(button,items.map(([value,label])=>({label,on:value===b[key],go:()=>{
      Object.assign(b,{[key]:value});
      if(key==='what' && typeof value==='string') Object.assign(b,defaults(g,b.t,value,b.k));
      if(key==='sends' && value && ['raw','postFx'].includes(b.tap)) b.tap='postFader';
      if(key==='tap') b.sends=value==='master';
      form.remove();drawBounce(g,box);
      const next=box.querySelector('[name="'+key+'"]');
      if(next instanceof HTMLElement) next.focus();
    }})),{label:title});
    form.append(button);
  }
  /** @param {string} title @param {'from'|'end'|'seconds'} key @param {boolean} [time] */
  function number(title,key,time=false) {
    const v=b[key], el=document.createElement('input');
    el.type=time?'text':'number';
    el.required=true;
    el.inputMode='decimal';
    el.value=String(time?1+Math.floor(v/16)+'.'+(1+Math.floor(v%16/4))+(v%4?'.'+(1+Math.floor(v%4)):''):v);
    el.oninput=()=>{
      const parts=el.value.split('.').map(Number);
      const bar=parts[0]??NaN, beat=parts[1]??1, part=parts[2]??1;
      b[key]=time?(bar-1)*16+(beat-1)*4+part-1:el.valueAsNumber;
      el.setCustomValidity(time && (!Number.isInteger(bar)||bar<1||beat<1||beat>4||part<1||part>4)?msg('bounce-use-bar-beat'):'');
    };
    form.append(h('label',{},title,el));
  }
  const submit=h('button',{type:'submit',class:'pl-b'},icon('export'),msg('bounce-run'));
  form.append(submit);
  /** @type {[string, string][]} */
  const scopes=[['track',msg('bounce-track')],['selection',msg('bounce-selection')],['song',msg('bounce-song')]];
  if(clips.length) scopes.unshift(['clip',msg('bounce-clip')]);
  if(buses.length) scopes.push(['group',msg('bounce-group')]);
  choice(msg('bounce-source'),'what','audio',scopes);
  if(b.what==='clip') {
    /** @type {[number, string][]} */
    const clipItems=clips.map((/** @type {AudioClip} */ c,/** @type {number} */ i)=>[i,c.name||msg('bounce-clip-number',{n:i+1})]);
    choice(msg('bounce-clip'),'k','rows',clipItems);
  }
  if(b.what==='group') {
    /** @type {[number, string][]} */
    const busItems=buses.map((x,i)=>[i,x.name||msg('bounce-bus-number',{n:i+1})]);
    choice(msg('bounce-bus'),'bus','mixer',busItems);
  }
  if(b.what==='selection') {number(msg('bounce-from'),'from',true);number(msg('bounce-to'),'end',true);}
  choice(msg('bounce-destination'),'to','right',[['inPlace',msg('bounce-in-place')],['newTrack',msg('bounce-new-track')],['sampler',msg('bounce-sampler')],['file',msg('bounce-file')]]);
  choice(msg('bounce-sound'),'tap','mixer',[['raw',msg('bounce-dry')],['postFx',msg('bounce-with-effects')],['postFader',msg('bounce-after-fader')],['master',msg('bounce-master')]]);
  choice(msg('bounce-sends'),'sends','link',[[false,msg('bounce-no-sends')],[true,msg('bounce-with-sends')]]);
  choice(msg('bounce-tail'),'tail','curve',[['auto',msg('bounce-auto-tail')],['none',msg('bounce-no-tail')],['fixed',msg('bounce-fixed-tail')],['wrap',msg('bounce-wrap-loop')]]);
  if(b.tail==='fixed') number(msg('bounce-seconds'),'seconds');
  if(b.to==='file') choice(msg('bounce-wav'),'format','paper',[['16',msg('bounce-16-bit')],['24',msg('bounce-24-bit')],['32f',msg('bounce-32-bit-float')]]);
  const status=h('output',{'aria-live':'polite'});
  form.append(h('button',{type:'button',class:'pl-b pl-q',onclick:close},msg('app-cancel')),status);
  form.onsubmit=e=>{
    e.preventDefault();
    const {t,what,tap,sends,tail,to}=b;
    /** @type {CommandArgs} */
    const args={t,what,tap,sends,tail,to};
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
  quick:(/** @type {DawPerfG} */ g,/** @type {number} */ t,/** @type {string} */ what,/** @type {number} */ k,/** @type {Partial<BounceDraft>} */ range)=>start(g,defaults(g,t,what,k,range))};
})();
