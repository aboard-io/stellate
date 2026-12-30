// The four strips share the sequencer's sloped case and phone framing.
(function (W) {
'use strict';
const {S88:M, S88App:A, S88RoomDesk:D, S88RoomSeq:S} = W;
const NEXT_ID = {EMPTY:'deck-rec', ARMED:'deck-one', PLAY:'deck-dub'};
const STATE_ID = {EMPTY:'deck-EMPTY', REC:'deck-REC', PLAY:'deck-PLAY', STOP:'deck-STOP', DUB:'deck-DUB', wait:'deck-wait', beat:'deck-beat'};
const nextId = l => NEXT_ID[l.state] || 'deck-play';
const recording = l => ['ARMED','REC','DUB'].includes(l.state);
const tracks = () => M.song.tracks.flatMap((tr,t) => tr.host?.id==='tabletop' ? [] : [t]);
const sends = k => tracks().filter(t => M.song.tracks[t].lossSends?.[k]>0);
const after = t => {
  const list = [-1,...tracks()];
  return list[(list.indexOf(t)+1)%list.length];
};
const name = t => (t+1)+' '+W.S88Settings.nice(M.song.tracks[t].name);

function source(k,run,id) {
  const on = M.song.loss?.[k]?.on, was = sends(k);
  const t = on ? after(was[0]) : after(-1);
  if (!on && t<0) return;
  for (const i of was) if (i!==t) run('loss.send',{k,t:i,value:0},id);
  if (t<0) run('loss.source',{k},id);
  else run('loss.send',{k,t,value:100},id);
}

let keeping = false;
async function keep(k,run) {
  if (keeping) return;
  keeping = true;
  try { await keepOnce(k,run); }
  finally { keeping = false; }
}
async function keepOnce(k,run) {
  const doc = W.S88Doc, from = doc.history.length;
  const t = A.U.track;
  if (M.song.tracks[t]?.mode===4) {
    await run('loop.keep',{k},null,{track:t});
    await M.recorded?.();
    return;
  }
  // Add an audio lane without converting the player's instrument.
  // Group only adjacent steps in the same song.
  const track = M.song.tracks.length;
  const redo = doc.future.slice();
  doc.seal();
  doc.begin();
  let added;
  try {
    if (!run('track.add',{mode:4}) || M.song.tracks[track]?.mode!==4) return;
    added = doc.history[from];
    await run('loop.keep',{k},null,{track});
    await M.recorded?.();
  } finally {
    if (added && doc.history[from]===added) {
      if (M.song.tracks[track]?.clips?.length) {
        if (doc.history.length===from+2) doc.collapse(from,W.S88L10n.t('deck-keep'));
      } else if (doc.history.at(-1)===added) doc.cancelRun(from,redo);
    }
    doc.end();
  }
}

function status(l,k) {
  const msg = W.S88L10n.t;
  const route = M.song.loss?.[k];
  const wait = l.state==='ARMED' || !!l.pend;
  const steps = l.steps || (route?.on ? route.length || 16 : route?.inputSteps);
  const bars = !steps ? msg('deck-free') : steps%16 ? (steps===1 ? msg('deck-step') : msg('deck-steps',{n:steps})) :
    (steps===16 ? msg('deck-bar') : msg('deck-bars',{n:steps/16}));
  const state = wait ? (route?.on && route.grid===4 && !l.armBar ? 'beat':'wait') : l.state;
  return bars+' / '+msg(STATE_ID[state] || 'deck-EMPTY');
}

function panel(o,bank,banks) {
  const msg = W.S88L10n.t;
  const p = D.board('looper',74,{y:94,z:0,roll:.32});
  const center = bank<0 ? 0 : bank ? 16 : -16;
  const sel = M.looper.sel, slot = o.slot;
  const button = (x,z,r,label,command,k,extra={},cap=D.milk) => {
    const args = k==null ? {} : {k};
    p.button(x,z,r,cap,label,command,args,false,{
      loop:k,round:true,span:6.8,...extra
    });
    const q = p.controls.at(-1);
    q.key += ':'+x+':'+z;
    q.read = () => +(q.down || q.lit?.() || false);
  };
  p.plate(0,0,70,49,'#252b30');
  p.word(msg('deck-title'),center,-23,1.4,25);
  for (let k=0;k<4;k++) {
    if (bank>=0 && k>>1!==bank) continue;
    const x = k*16-24, l = A.loopOf(k), internal = !!M.song.loss?.[k]?.on;
    const live = () => A.loopOf(k);
    p.plate(x,0,15.65,42,sel===k?'#405052':'#323b41');
    const strip = (z,label,command,more) => button(x,z,1.42,label,command,k,
      {strip:true,width:13.6,legend:label,...more});
    strip(-19,msg('deck-pick',{n:k+1}),'loop.pick',{lit:()=>M.looper.sel===k});
    p.word(status(l,k),x,-16.2,1.03,14.4);
    for (let i=0;i<16;i++) p.lamps.push({x:x+(i-7.5)*.86,z:-14.6,r:.34,
      c:recording(l)?[1,.14,.04]:[.08,.91,.55],
      hot:()=>live().state!=='EMPTY' && i===Math.min(15,Math.floor(A.loopProgress(k)*16))});
    const from = sends(k);
    const label = !internal ? msg('deck-mic') : from.length===1 ? name(from[0]) : msg('deck-mix');
    strip(-11.6,msg('deck-input',{name:label}),'loss.send',{
      perform:(run,id)=>source(k,run,id),
      reason:recording(l)?msg('deck-busy'):!tracks().length?msg('deck-no-track'):''
    });
    const out = !internal && tracks().includes(l.track) ? name(l.track) : msg('deck-room');
    strip(-6.35,msg('deck-output',{name:out}),'loop.track',{
      args:{k,value:after(l.track)},reason:internal?msg('deck-fixed'):''
    });
    for (const [field,word,u,max,color] of [['level','deck-level',x-4,200,D.green],['fade','deck-fade',x+4,100,D.gold]]) {
      const fLabel = msg(word);
      p.knob(u,.35,1.25,color,fLabel,'loop.'+field,{k},l[field],100,{
        loop:k,kind:'slider',travel:6.4,max,step:1,unit:'%',linear:true
      });
      p.word(fLabel,u,5.2,1,6);
    }
    button(x-3.7,8.55,2.38,msg(nextId(l)),'loop.cycle',k,{
      args:{}, perform:(run,id)=>{
        run('loop.pick',{k},id);
        run('loop.cycle',{},id);
      },
      lit:()=>recording(live()) || live().state==='PLAY'
    },recording(l)?D.red:D.green);
    button(x+3.7,8.55,2.06,msg('deck-stop'),'loop.stop',k,{lit:()=>live().state==='STOP'},D.red);
    button(x-3.7,15.15,1.98,msg('deck-undo'),'loop.undo',k,{},D.gold);
    button(x+3.7,15.15,1.98,msg('deck-clear'),'loop.clear',k);
    strip(20.45,msg('deck-keep'),'loop.keep',{
      perform:run=>keep(k,run),reason:!l.frames || recording(l)?msg('deck-finish'):''
    });
  }
  const pedal = msg('deck-pedal',{n:sel+1,action:msg(nextId(A.loopOf(sel)))});
  button(center,26.25,1.4,pedal,'loop.cycle',null,{width:14,strip:true,legend:pedal,pedal:true});
  if (bank>=0) {
    const other = msg(bank?'deck-first-pair':'deck-last-pair');
    button(center+11.6,25.95,1.45,other,'room.look',null,
      {args:{slot,at:'near'},strip:true,width:6,legend:other,banks,bank:1-bank});
  }
  if (M.looper.inputMissing) p.word(msg('deck-missing'),center,-21.65,1,25);
  return p;
}
const look = S.look('looper');
S88TableLook('looper',{
  ...look,
  near(o,room) {
    const q = look.near(o);
    q.at = S.point(0,2);
    q.phone.at = S.point(room && D.deck(room).banks.get(o.slot) ? 16 : -16,2,.55);
    q.high = q.phone.high = 55;
    return q;
  },
  ends:{out:[[33,98,-18]]},
  draw(P,o) {
    const keep = o.keep || {}, size = P.room?.state;
    const phone = size && size.w/size.h<.95 && o.px>7;
    const deck = P.room && D.deck(P.room);
    const bank = phone ? deck.banks.get(o.slot) || 0 : -1;
    const key = [bank,M.looper.sel,M.looper.inputMissing,...M.looper.loops.flatMap(l=>
      [l.state,l.pend,l.armBar,l.steps,l.track,l.level,l.fade,!!l.frames])].join();
    if (keep.key!==key || keep.song!==M.song) {
      keep.kind = 'looper';
      keep.panel = panel(o,bank,deck?.banks);
      keep.body = W.S88SynthLook.make('looper',keep.panel);
      keep.song = M.song;
      keep.key = key;
      keep.bank = bank;
    }
    if (o.slot>=0 && !W.S88RoomCamera?.taking) deck?.laid.set(o.slot,keep);
    keep.body.draw(P,o);
  }
});
})(window);
