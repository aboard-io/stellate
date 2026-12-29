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
const frozen = tr => tr.freeze ? msg(tr.freeze.stale ? 'print-stale' : 'print-frozen') : '';
async function printTrack(g,t,id,range = {}) {
  g.say(msg('print-wait'));
  try {
    if (await C.exec(id,{ t,...range }) === false) return g.say(msg('print-failed'));
    g.paint();
    g.say(id === 'track.freeze' ? msg('print-frozen') : msg('print-done'));
  } catch { g.say(msg('print-failed')); }
}
function trackItems(g,t) {
  const tr = M.song.tracks[t];
  if (g.TR.midiInto(t) >= 0) return [];
  return [
    tr.freeze && { label:msg('print-thaw'), go:() => g.act('track.unfreeze',{ t }) },
    (!tr.freeze || tr.freeze.stale) && { label:msg(tr.freeze ? 'print-refreeze' : 'print-freeze'),
      go:() => printTrack(g,t,'track.freeze') },
    { label:'Bounce…', icon:'export', go:() => bounce(g,t) },
    tr.bounce && { label:'Unbounce', icon:'undo', go:() => g.act('bounce.unbounce',{t}) }
  ];
}
// Use the track's drawer so the arrangement and playhead stay visible.
function bounce(g,t,what='track',k) {
  const from = g.secStart(g.U.k)*16, sec = M.song.sections[g.U.k];
  const b = { t,what,k,from,end:from+16*(sec?g.secBars(sec):1),bus:0,tail:'auto',seconds:2,
    to:what==='song'?'file':'inPlace',tap:what==='song'?'master':'postFx',sends:what==='song',format:'24' };
  Object.assign(g.U,{t,tab:'sound',bus:null,shut:false,bouncing:b});
  g.paint();
}
function drawBounce(g,box) {
  const b=g.U.bouncing, tr=M.song.tracks[b.t], clips=tr.clips||[], buses=M.song.buses||[];
  const old=box.querySelector('.bounce-form');
  if (old?.job===b) return;
  const form=h('form',{class:'bounce-form','aria-label':'Bounce'});
  form.job=b;
  const close=()=>{delete g.U.bouncing; box.replaceChildren(); g.paint();};
  const redraw=()=>{form.remove();drawBounce(g,box);};
  function choice(title,key,items) {
    const el=h('select',{onchange:()=>{
      b[key]=items[el.selectedIndex][0];
      if(key==='what') {
        b.tap=b.what==='song'?'master':'postFx'; b.sends=b.what==='song';
        b.to=b.what==='song'?'file':'inPlace';
      }
      redraw();
      box.querySelector('[name="'+key+'"]')?.focus();
    },name:key},items.map(([value,text])=>h('option',{selected:b[key]===value},text)));
    form.append(h('label',{},title,el));
  }
  function number(title,key) {
    const el=h('input',{type:'number',min:'0',step:'any',required:true,value:b[key],oninput:()=>{b[key]=el.valueAsNumber;}});
    form.append(h('label',{},title,el));
  }
  const scopes=[['track','Track'],['selection','Selection'],['song','Song']];
  if(clips.length) scopes.unshift(['clip','Clip']);
  if(buses.length) scopes.push(['group','Group']);
  choice('Bounce','what',scopes);
  if(b.what==='clip') choice('Clip','k',clips.map((c,i)=>[i,c.name||'Clip '+(i+1)]));
  if(b.what==='group') choice('Bus','bus',buses.map((x,i)=>[i,x.name||'Bus '+(i+1)]));
  if(b.what==='selection') {number('Start (16ths)','from');number('End (16ths)','end');}
  choice('Sound','tap',[['raw','Dry'],['postFx','With effects'],['postFader','After fader'],['master','Master']]);
  choice('Sends','sends',[[false,'Off'],[true,'Include']]);
  choice('Tail','tail',[['auto','Auto'],['none','None'],['fixed','Fixed'],['wrap','Wrap loop']]);
  if(b.tail==='fixed') number('Seconds','seconds');
  choice('To','to',[['inPlace','In place'],['newTrack','New track'],['sampler','Sampler'],['file','File']]);
  if(b.to==='file') choice('WAV','format',[['16','16 bit'],['24','24 bit'],['32f','32 bit float']]);
  const submit=h('button',{type:'submit',class:'pl-b'},window.S88Plain.icon('export'),'Bounce');
  const cancel=h('button',{type:'button',class:'pl-b',onclick:close},msg('app-cancel'));
  const status=h('output',{'aria-live':'polite'});
  form.append(submit,cancel,status);
  form.onsubmit=async e=>{
    e.preventDefault();
    const {t,what,tap,sends,tail,to}=b, args={t,what,tap,sends,tail,to};
    if(what==='clip') args.k=b.k??0;
    if(what==='group') args.bus=b.bus;
    if(what==='selection') Object.assign(args,{from:b.from,end:b.end});
    if(tail==='fixed') args.seconds=b.seconds;
    if(to==='file') args.format=b.format;
    const why=C.whyNot('bounce.run',args);
    if(why) {status.textContent=why;return;}
    const lock=on=>form.querySelectorAll('button,input,select').forEach(x=>{x.disabled=on;});
    lock(true);status.textContent=msg('print-wait');
    try {
      if(await C.exec('bounce.run',args)) {
        if(g.U.bouncing===b) close();
        g.say(msg('print-done'));
      } else status.textContent=msg('print-failed');
    } catch(err) {status.textContent=err.message;}
    finally {lock(false);}
  };
  box.replaceChildren(form);
}
window.S88Performance = { keep, tempoItems, trackItems, frozen, bounce, drawBounce };
})();
