// STELLATE 88 core: THE LOOPER (docs/STELLATE88.md 61): four loops on the transport, recorded from the input (the
// browser's microphone, the host's input bus, the native machine's capture), each a bar or more, locked to the bars.
// REC, PLAY, OVERDUB, STOP, UNDO and REDO of the last layer, CLEAR, HALF, DOUBLE, REVERSE; a level and a FADE (what an
// overdub keeps of the layers under it); a track whose fader it follows; KEEP, a loop a take on an AUDIO track.
// The footswitch (F2, or a MIDI CC) runs REC, then PLAY, then OVERDUB on the selected loop. The engine keeps the loops
// (src/stellate88/Looper.cpp); M.looper is its status. UNDO is a stack of up to 8 layers. MONITOR: the input heard
// at its own level. TRIM: the interface's round trip moved by hand (the loops record earlier by what
// the browser or the machine reports, plus it). A loop that settled is a take of its own, and song.loops says so: saved
// with the song (61.5). No drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, A = window.S88App, C = window.S88C;
const U = window.S88State.U;
const msg = /** @type {any} */ (window).S88L10n.t;
const N = 4;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
/** loop k as the engine says it @param {number} k @returns {LoopState} */
A.loopOf = k => M.looper.loops[k] || M.looper.loops[0];
/** the loop a command acts on: its k, else the selected one @param {CommandArgs} a */
const K = (/** @type {CommandArgs} */ a) => (a && a.k != null ? Math.max(0, Math.min(N - 1, a.k | 0)) : M.looper.sel | 0);
const L = (/** @type {CommandArgs} */ a) => A.loopOf(K(a));
const has = (/** @type {CommandArgs} */ a) => L(a).frames > 0;
const gk = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => ({ k: rnd(r, N) });

// the input on (the browser asks for the microphone the first time), then the act
/** @param {number} k @param {string} act */
const withInput = async (k, act) => {
  const internal = M.song.loss?.[k]?.on, play = () => M.loop(k, act);
  const ok = internal ? await play() : await M.mic.start('loop', play);
  if (ok === 'cancelled') return null;
  if (ok === 'denied') {
    if (!M.looper.inputMissing) Host.say(msg('deck-missing'));
    M.looper.inputMissing = true;
    return null;
  }
  if (!internal) M.looper.inputMissing = false;
  if (!ok) Host.say(msg('deck-empty'));
  return null;
};
/** @param {number} k @param {string} act */
const act = (k, act) => { M.loop(k, act); return null; };
const STATES_PLAY = ['PLAY', 'DUB', 'STOP'];

// ---- the loops in the song (61.5): each loop with a take, as the engine has it (going in: the song's entry kept)
const LKEYS = ['k', 'media', 'steps', 'at', 'level', 'fade', 'track', 'stop', 'firstMedia', 'latestMedia', 'passCount', 'passPhase'];
/** @param {any} e */
const norm = e => LKEYS.map(key => (e && e[key] != null ? +e[key] : 0)).join(',');
/** song.loops as the engine's status says @returns {SongLoop[]} */
A.loopsWanted = () => {
  const have = (M.song && M.song.loops) || [];
  /** @type {SongLoop[]} */ const out = [];
  M.looper.loops.forEach((l, k) => {
    if (!(l.media && l.media > 0)) return;
    if (l.state === 'EMPTY' || !(l.steps > 0)) { const e = have.find(x => x.k === k && x.media === l.media); if (e) out.push(e); return; }
    out.push({ k, media: l.media, steps: l.steps, at: l.at || 0, level: l.level, fade: l.fade, track: l.track, stop: l.state === 'STOP' ? 1 : 0,
      ...(l.passCount ? {firstMedia:l.firstMedia, latestMedia:l.latestMedia, passCount:l.passCount, passPhase:l.passPhase||0} : {}) });
  });
  return out;
};
/** @type {any} */ (A).loopsHeard = () => { // (each status: os/app/wakes.js)
  if (!M.song || !M.onEngineOps) return;
  const want = A.loopsWanted(), have = M.song.loops || [];
  if (want.length === have.length && want.every((e, i) => norm(e) === norm(have[i]))) return;
  // A take appearing or disappearing is an edit. Position, playback and
  // the progress of a copy are status updates, never undo steps.
  const label = want.length===have.length ? undefined :
    msg(want.length>have.length ? 'deck-rec' : 'deck-clear');
  M.onEngineOps([O.set(['loops'],want.length ? want : undefined)],label);
};
// the trim is this machine's (a browser keeps it; the plugin's state, the engine's)
const KEY = 's88.looper';
const store = (() => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } })();
/** @type {any} */ (A).loopTrim = () => { try { const j = store && JSON.parse(store.getItem(KEY) || 'null'); if (j && typeof j.trim === 'number' && j.trim) M.loopIo({ trim: j.trim }); } catch (e) { /* none kept */ } }; // (once the engine is there: os/app/wakes.js)

// The send belongs to the track so it follows reordering. A zeroed column
// stays internal until explicitly disconnected. Never fall back to the mic.
const O=window.S88Ops;
// Before recording these are live settings. Once the loop has a take,
// keep the command's normal gesture history with the song as well.
/** @param {CommandArgs} a @param {'level'|'fade'|'track'} key @param {number} v */
function setLoop(a,key,v) {
  const k = K(a), list = M.song.loops;
  const i = list?.findIndex(l=>l.k===k) ?? -1;
  L(a)[key] = v;
  M.loopSet(k,key,v);
  return i<0 || list?.[i][key]===v ? [] : [O.set(['loops',i,key],v)];
}

/** @param {SongData} song @param {number} k @param {LossRoute} patch */
function route(song,k,patch) {
  const list=Array.from({length:N},(_,i)=>song.loss?.[i] || {});
  list[k]={...list[k],...patch};
  return O.set(['loss'],list);
}
const ready=(/** @type {number} */ k)=>!['REC','DUB','ARMED'].includes(A.loopOf(k).state);
// The standalone studio can choose track timing before raising a send.
// Keep an external input external unless the caller explicitly chooses tracks.
const trackTiming=(/** @type {CommandCtx} */ c,/** @type {CommandArgs} */ a)=>
  a.k>=0 && a.k<N && ready(a.k) && (!!c.s.loss?.[a.k]?.on || a.tracks===1);
A.loopProgress=k=>{
  const l=A.loopOf(k);
  const r=M.song.loss?.[k], steps=r?.on?r.length||16:r?.inputSteps;
  return l.state==='REC' && steps?Math.min(1,l.frames/(M.stepSamples()*steps)):l.pos;
};
// Only enabled sends to empty decks participate. A bar line is also a beat,
// so mixed settings share that edge without changing either deck's grid.
A.lossGroup=()=>{
  const s=M.song;
  const slots=M.looper.loops.flatMap((l,k)=>l.state==='EMPTY' && s.loss?.[k]?.on &&
    s.tracks.some(t=>(t.lossSends?.[k]??0)>0)?[k]:[]);
  if (slots.length<2) return null;
  const names=slots.map(k=>k+1).join('+'), mask=slots.reduce((bits,k)=>bits|(1<<k),0);
  const grid=slots.every(k=>s.loss?.[k]?.grid===4)?'beat':'bar';
  const lengths=slots.map(k=>(k+1)+' / '+A.durationName(s.loss?.[k]?.length||16));
  return {mask,names,grid,tip:'Capture together on the next '+grid+'. '+lengths.join(', ')};
};
// Combine wrap times from the same engine snapshot. A loop may have started
// late or backwards. Lengths alone give the period but not the next meeting.
A.loopCycle=(loops=M.looper.loops)=>{
  const active=loops.filter(l=>l.state==='PLAY' || l.state==='DUB');
  if (active.length<2) return null;
  let period=1, next=0, offset=false;
  for (const [i,l] of active.entries()) {
    const route=M.song.loss?.[M.looper.loops.indexOf(l)];
    if (route?.on && route.target===6 && (route.amount??40)>0) return null;
    const n=route?.on && route.medium===1 ? l.steps*100/(route.playback??100) : l.steps;
    if (!Number.isInteger(n) || n<1 || n>1024 || !Number.isFinite(l.pos)) return null;
    const wait=(l.rev?l.pos:1-l.pos)*n;
    if (!i) { period=n; next=wait%n; continue; }
    let a=period,b=n;
    while (b) [a,b]=[b,a%b];
    const turns=n/a;
    // Only search one new loop's distinct phases, even for long cycles.
    if (!offset) {
      const delta=wait-next, target=Math.round(delta);
      // Position is a float in the bridge. Allow for rounding at a wrap.
      if (Math.abs(delta-target)>.0002 || target%a) offset=true;
      else for (let j=0;j<turns;j++) {
        if ((j*period-target)%n===0) { next+=j*period; break; }
      }
    }
    period*=turns;
  }
  const left=offset?null:Math.ceil(next-.0002)%period;
  const span=period===1?'1 step':period%4===0 ? A.durationName(period) : period+' steps';
  // Hold the shared start for one sixteenth, then count down to the next.
  if (left===null) return {period,left,label:'Starts stay apart / Cycle '+span};
  const due=!left?'Together':
    left<4?'Meet in '+left+(left===1?' step':' steps'):
    'Meet in '+left/4+(left===4?' beat':' beats');
  return {period,left,label:due+' / Every '+span};
};
// The room chip uses 343 m/s. Dimensions on disk are centimetres.
A.roomTimes=k=>{
  const r=M.song.loss?.[k];
  return [r?.depth??600,r?.width??400,r?.height??300].map((size,i)=>({
    size, name:['LENGTH','WIDTH','HEIGHT'][i], hz:(17150/size).toFixed(1)+' Hz', delay:(20*size/343).toFixed(1)+' ms'
  }));
};
A.lossMachine=k=>{
  const machines=A.lossPanels.machines.find(c=>c.key==='medium')?.machines;
  if (!machines) throw Error('Missing Loss Studio machine definitions');
  return machines[M.song.loss?.[k]?.medium??0] || machines[0];
};
A.lossControls=k=>A.lossPanels[A.lossMachine(k).panel];
const control=(/** @type {CommandArgs} */ a)=>A.lossPanels.machines.find(item=>item.key===a.key) ||
  A.lossPanels.motion.find(item=>item.key===a.key) || A.lossControls(a.k).find(item=>item.key===a.key);
// The UI travels in option order. Only chip values reach the song.
A.lossOption=(k,{key,initial,values,options},connect=false)=>({
  min:0,max:values.length-1,step:1,def:values.indexOf(initial),
  get:()=>values.indexOf(Number(M.song.loss?.[k]?.[key]??initial)),
  fmt:i=>options[i]??'Custom',
  set:i=>{
    if (!Number.isInteger(i) || values[i]===undefined) return;
    if (connect && !M.song.loss?.[k]?.on) C.exec('loss.source',{k});
    C.exec('loss.set',{k,key,value:values[i]});
  }
});
A.lossTiming=k=>{
  const route=M.song.loss?.[k], rpm=route?.rpm??333;
  const turn=rpm===333?1.8:600/rpm, fps=route?.filmRate??24;
  const seconds=A.loopOf(k).frames/(M.sampleRate()||48000);
  return {turn,seconds,fps,frames:Math.max(1,Math.round(seconds*fps))};
};
// A soloed return needs a running transport and a nonzero return level.
function playReturn(/** @type {number} */ k) {
  const l=A.loopOf(k);
  if (!l.level) { l.level=100; M.loopSet(k,'level',100); }
  if (l.state==='STOP' || l.pend==='STOP') act(k,'PLAY');
}
C.defs('looper', [
  {id:'loss.age',args:{k:'int'},writes:['loss'],label:'AGE TAPE',icon:'studioTape',
    tip:'Solo this loop and copy each pass through tape. Listen to the latest copy.',
    when:(c,a)=>!!c.s.loss?.[a.k]?.on && has(a) && ready(a.k) && !L(a).passFull,
    whyNot:'Finish a recording with space for copies first',gen:gk,
    run:(c,a)=>{
      const routes=c.s.loss;
      if (!routes) return null;
      playReturn(a.k);
      // Solo here leaves the song out, not the other loops: a loop already heard joins the solo and keeps playing.
      const solo=routes.some(r=>r?.on && r.solo && !r.bypass);
      const heard=(/** @type {LossRoute} */ r,/** @type {number} */ i)=>!!r?.on && !r.bypass && !r.monitor && !solo && ['PLAY','DUB'].includes(A.loopOf(i).state);
      return [O.set(['loss'],routes.map((r,i)=>i===a.k?
        {...r,medium:1,copy:2,listen:0,solo:1,monitor:0,bypass:0,speed:r.speed??375,wear:r.wear??60}:
        heard(r,i)?{...r,solo:1}:r))];
    }},
  {id:'loss.set',args:{k:'int',key:'str',value:'int'},writes:['loss'],noIcon:'a menu',
    label:(c,a)=>control(a)?.label||'DIGITAL',tip:(c,a)=>control(a)?.tip||'Choose a machine control',
    opts:(c,a)=>{const o=control(a);return o?o.values.map((value,i)=>({value,label:o.options[i]})):[];},
    get:(c,a)=>{const o=control(a);return o?(c.s.loss?.[a.k]?.[o.key]??o.initial):0;},
    when:(c,a)=>!!c.s.loss?.[a.k]?.on && !!control(a),whyNot:'Connect a track and choose a machine control',
    gen:(c,r)=>({...gk(c,r),key:'bits',value:8}),
    run:(c,a)=>{
      const o=control(a);
      if (!o?.values.includes(a.value)) return null;
      return [route(c.s,a.k,{[o.key]:a.value})];
    }},
  {id:'loss.dry',args:{value:'int'},label:'SONG VOLUME',noIcon:'a level',writes:['lossDry','loss'],
    tip:'Blend the song under the loops, raising it leaves Solo',
    when:c=>!!c.s.loss?.some(r=>r.on),whyNot:'Connect a track first',
    get:c=>c.s.loss?.some(r=>r.on && r.solo && !r.bypass)?0:c.s.lossDry??100,
    range:{min:0,max:100,step:1,def:100},gen:(c,r)=>({value:rnd(r,101)}),
    run:(c,a)=>{
      const gain=Math.max(0,Math.min(100,Math.round(a.value)));
      const ops=[O.set(['lossDry'],gain)];
      const routes=c.s.loss;
      if (gain && routes?.some(r=>r.on && r.solo))
        ops.push(O.set(['loss'],routes.map(r=>r.solo?{...r,solo:0}:r)));
      return ops;
    }},
  {id:'loss.capture',args:{},label:'CAPTURE TOGETHER',short:'TOGETHER',icon:'rec',
    tip:()=>A.lossGroup()?.tip || 'Raise sends to at least two empty track loops',
    when:()=>!!A.lossGroup(),whyNot:'Raise sends to at least two empty track loops',gen:()=>({}),
    run:()=>{
      const group=A.lossGroup();
      if (!group) return null;
      M.flush();
      return M.call('loopCapture',group.mask).then(ok=>{
        if (!ok) Host.say('Could not arm the loops together');
        return null;
      });
    }},
  {id:'loss.stopAll',args:{},label:'STOP ALL',icon:'stop',writes:['loss'],
    tip:'Stop all track loops now. Cancel unfinished captures and turn off Input and Solo',
    when:c=>!!c.s.loss?.some(r=>r.on),whyNot:'Connect a track first',gen:()=>({}),
    run:c=>{
      act(0,'STOP_LOSS');
      const routes=c.s.loss;
      if (!routes?.some(r=>r.on && (r.monitor || r.solo))) return null;
      return [O.set(['loss'],routes.map(r=>r.on?{...r,monitor:0,solo:0}:r))];
    }},
  {id:'loss.reset',args:{k:'int'},label:'RESET',icon:'undo',tip:'Discard the copy history and begin again from the recording',
    when:(c,a)=>!!c.s.loss?.[a.k]?.on && !!L(a).generation,whyNot:'No copies yet',gen:gk,
    run:(c,a)=>act(a.k,'ORIGINAL')},

  {id:'loss.phase',args:{k:'int'},label:'RESTART',noIcon:'a clock',tip:'Restart the clock and keep every completed pass',
    when:(c,a)=>!!c.s.loss?.[a.k]?.on && !!c.s.loss[a.k].target,whyNot:'Choose an LFO target first',gen:gk,
    run:(c,a)=>act(a.k,'REPHASE')},
  {id:'loss.source',args:{k:'int'},label:'TRACKS',noIcon:'a switch',writes:['loss'],tip:'Use the track sends instead of the external input',
    on:(c,a)=>!!c.s.loss?.[a.k]?.on,when:(c,a)=>a.k>=0 && a.k<N && ready(a.k),whyNot:'Finish recording before switching inputs',
    gen:gk,run:(c,a)=>[route(c.s,a.k,{on:c.s.loss?.[a.k]?.on?0:1,monitor:0,solo:0,bypass:0})]},
  {id:'loss.send',args:{k:'int',t:'int',value:'num'},label:'SEND',noIcon:'a fader',writes:['tracks.*.lossSends','loss'],
    tip:(c,a)=>'Send '+c.s.tracks[a.t]?.name+' after its fader to loop '+(a.k+1),
    get:(c,a)=>c.s.tracks[a.t]?.lossSends?.[a.k]??0,range:{min:0,max:100,def:0,step:1},
    when:(c,a)=>!!c.s.tracks[a.t] && a.k>=0 && a.k<N && (!!c.s.loss?.[a.k]?.on || ready(a.k)),
    whyNot:'Finish recording before switching inputs',
    gen:(c,r)=>({...gk(c,r),t:rnd(r,c.s.tracks.length),value:rnd(r,101)}),
    run:(c,a)=>{
      const sends=Array.from({length:N},(_,i)=>c.s.tracks[a.t].lossSends?.[i]??0);
      sends[a.k]=Math.max(0,Math.min(100,Math.round(a.value)));
      const ops=[O.set(['tracks',a.t,'lossSends'],sends)];
      if (sends[a.k] && !c.s.loss?.[a.k]?.on) ops.push(route(c.s,a.k,{on:1}));
      return ops;
    }},
  {id:'loss.grid',whyNot:(_c,a)=>ready(a.k)?'Choose Tracks for this loop':'Finish recording first',args:{k:'int',tracks:'int?'},label:'BEAT',noIcon:'a switch',writes:['loss'],tip:'Start on the next beat or the next bar',
    when:(c,a)=>trackTiming(c,a),gen:gk,
    run:(c,a)=>[route(c.s,a.k,{on:1,grid:c.s.loss?.[a.k]?.grid===4?16:4})]},
  {id:'loop.length',args:{k:'int',value:'int'},label:'STEPS',noIcon:'a number',writes:['loss'],
    tip:'Record 1 to 64 steps at song tempo. Set 0 for a free recording.',
    when:(c,a)=>a.k>=0 && a.k<N && !c.s.loss?.[a.k]?.on && ready(a.k) && Number.isInteger(a.value) && a.value>=0 && a.value<=64,
    whyNot:(c,a)=>c.s.loss?.[a.k]?.on?'Choose External for this loop':!ready(a.k)?'Finish recording first':'Choose 0 to 64 steps',
    get:(c,a)=>c.s.loss?.[a.k]?.inputSteps??0,range:{min:0,max:64,def:0,step:1},
    gen:(c,r)=>({...gk(c,r),value:rnd(r,65)}),
    run:(c,a)=>[route(c.s,a.k,{inputSteps:a.value})]},
  {id:'loss.length',args:{k:'int',value:'int',tracks:'int?'},label:'STEPS',noIcon:'a number',writes:['loss'],
    tip:'Record 1 to 64 sixteenth notes on the next capture, on the same start grid',
    when:(c,a)=>trackTiming(c,a) && Number.isInteger(a.value) && a.value>=1 && a.value<=64,
    whyNot:(c,a)=>!c.s.loss?.[a.k]?.on && a.tracks!==1?'Choose Tracks for this loop':!ready(a.k)?'Finish recording first':'Choose 1 to 64 steps',
    get:(c,a)=>c.s.loss?.[a.k]?.length??16,range:{min:1,max:64,def:16,step:1},
    gen:(c,r)=>({...gk(c,r),value:1+rnd(r,64)}),
    run:(c,a)=>[route(c.s,a.k,{on:1,length:a.value})]},
  {id:'loss.listen',whyNot:(c,a)=>!c.s.loss?.[a.k]?.on?'Choose Tracks for this loop':a.key==='solo'?'Record into this loop first':'Choose solo, monitor or bypass',args:{k:'int',key:'str'},label:(c,a)=>String(a.key||'listen').toUpperCase(),noIcon:'a switch',writes:['loss'],
    tip:(c,a)=>a.key==='monitor'?'Hear the incoming blend in place of the loop':a.key==='solo'?'Listen to the soloed returns only':'Mute this return and keep its clock running',
    when:(c,a)=>{
      const r=c.s.loss?.[a.k];
      return !!r?.on && (a.key==='solo'?!!r.solo || !!r.monitor || (has(a)&&ready(a.k)):['monitor','bypass'].includes(a.key));
    },
    on:(c,a)=>!!c.s.loss?.[a.k]?.[/** @type {keyof LossRoute} */(a.key)],
    gen:(c,r)=>({...gk(c,r),key:'solo'}),
    run:(c,a)=>{
      const r=c.s.loss?.[a.k];
      if (a.key==='solo' && !r?.solo && !r?.monitor) {
        playReturn(a.k);
        return [route(c.s,a.k,{solo:1,bypass:0})];
      }
      return [route(c.s,a.k,{[a.key]:r?.[/** @type {keyof LossRoute} */(a.key)]?0:1})];
    }},

  { id: 'loop.pick', whyNot: () => 'The looper has loops 1 to ' + N, args: { k: 'int' }, label: (c, a) => 'LOOP ' + ((a.k | 0) + 1), short: (c, a) => String((a.k | 0) + 1), noIcon: 'a number on it', on: (c, a) => (M.looper.sel | 0) === (a.k | 0),
    when: (c, a) => a.k >= 0 && a.k < N, tip: 'The loop the footswitch works', gen: gk, run: (c, a) => { M.looper.sel = a.k | 0; M.loopSelect(a.k | 0); } },
  { id: 'loop.cycle', outside: 'it is in the looper of the sound engine', args: {}, label: 'FOOTSWITCH', short: 'SWITCH', icon: 'loop', keys: ['f2'],
    tip: () => { const s = A.loopOf(M.looper.sel | 0).state; return s === 'EMPTY' ? 'Record the selected loop' : s === 'PLAY' ? 'Overdub the selected loop' : 'Play the selected loop'; },
    gen: () => ({}), run: () => { const k = M.looper.sel | 0, s = A.loopOf(k).state; return s === 'EMPTY' || s === 'PLAY' ? withInput(k, 'CYCLE') : act(k, 'CYCLE'); } },
  { id: 'loop.rec', outside: 'it is in the looper of the sound engine', args: { k: 'int?' }, label: 'RECORD LOOP', short: 'REC', icon: 'rec', when: (c, a) => L(a).state === 'EMPTY',
    whyNot: 'CLEAR the loop first', tip: (c,a) => c.s.loss?.[K(a)]?.on ? 'Capture the track blend from the next '+(c.s.loss[K(a)].grid===4?'beat':'bar') :
      c.s.loss?.[K(a)]?.inputSteps ? 'Record '+c.s.loss[K(a)].inputSteps+' steps at song tempo' :
      (A.playing() ? 'Record from the next bar' : 'Record now. The first free loop sets the tempo'), gen: gk, run: (c, a) => withInput(K(a), 'REC') },
  { id: 'loop.play', whyNot: (_c, a) => L(a).state === 'EMPTY' ? 'Loop ' + (K(a) + 1) + ' is empty. Record into it first' : 'It is playing already', args: { k: 'int?' }, label: 'PLAY LOOP', short: 'PLAY', icon: 'play', when: (c, a) => L(a).state !== 'EMPTY' && L(a).state !== 'PLAY',
    tip: (c, a) => (L(a).state === 'REC' ? 'Close the loop at the bar and play it' : 'Play it from the next bar'), gen: gk, run: (c, a) => act(K(a), 'PLAY') },
  { id: 'loop.dub', args: { k: 'int?' }, label: 'OVERDUB', short: 'DUB', icon: 'plus', when: (c, a) => STATES_PLAY.includes(L(a).state) && has(a),
    whyNot: 'Record a loop first', tip: 'Layer the input over the loop', gen: gk, run: (c, a) => withInput(K(a), 'DUB') },
  { id: 'loop.stop', whyNot: (_c, a) => L(a).state === 'EMPTY' ? 'Loop ' + (K(a) + 1) + ' is empty' : 'It is stopped already', args: { k: 'int?' }, label: 'STOP LOOP', short: 'STOP', icon: 'stop', when: (c, a) => L(a).state !== 'EMPTY' && L(a).state !== 'STOP',
    tip: 'Silence it at the next bar', gen: gk, run: (c, a) => act(K(a), 'STOP') },
  { id: 'loop.undo', args: { k: 'int?' }, label: 'UNDO LAYER', short: 'UNDO', icon: 'undo', when: (c, a) => !!L(a).undo, whyNot: 'No layer to take off',
    tip: (c, a) => (((L(a).layers || 0) | 0) > 0 ? 'Take the last layer off (' + ((L(a).layers || 0) | 0) + ' on)' : 'Take the recording off'), gen: gk, run: (c, a) => act(K(a), 'UNDO') },
  { id: 'loop.redo', args: { k: 'int?' }, label: 'REDO LAYER', short: 'REDO', icon: 'redo', when: (c, a) => !!L(a).redo, whyNot: 'No layer to put back', tip: 'Put the layer back', gen: gk, run: (c, a) => act(K(a), 'REDO') },
  { id: 'loop.clear', whyNot: (_c, a) => 'Loop ' + (K(a) + 1) + ' is empty', args: { k: 'int?' }, label: 'CLEAR LOOP', short: 'CLEAR', icon: 'trash', when: (c, a) => L(a).state !== 'EMPTY', tip: 'Empty the loop', gen: gk, run: (c, a) => act(K(a), 'CLEAR') },
  { id: 'loop.half', args: { k: 'int?' }, label: 'HALF', icon: 'ruler', when: (c, a) => has(a) && (L(a).steps | 0) >= 8 && L(a).state !== 'REC', whyNot: 'Half a beat is too short', tip: 'Keep its first half', gen: gk, run: (c, a) => act(K(a), 'HALF') },
  { id: 'loop.double', whyNot: (_c, a) => has(a) ? 'Finish recording first' : 'Loop ' + (K(a) + 1) + ' is empty. Record into it first', args: { k: 'int?' }, label: 'DOUBLE', icon: 'dup', when: (c, a) => has(a) && L(a).state !== 'REC', tip: 'Twice as long, played twice: overdub the second half', gen: gk, run: (c, a) => act(K(a), 'DOUBLE') },
  { id: 'loop.reverse', whyNot: (_c, a) => 'Loop ' + (K(a) + 1) + ' is empty. Record into it first', args: { k: 'int?' }, label: 'REVERSE', icon: 'flip', on: (c, a) => !!L(a).rev, when: (c, a) => has(a), tip: (c, a) => (L(a).rev ? 'Play it forwards' : 'Play it backwards'), gen: gk, run: (c, a) => act(K(a), 'REVERSE') },
  { id: 'loop.level', outside: 'it is in the looper of the sound engine', writes: ['loops'], args: { k: 'int', value: 'num' }, label: 'LEVEL', noIcon: 'a number', tip: 'How loud it plays, in %', get: (c, a) => L(a).level, range: { min: 0, max: 200, step: 1, def: 100 },
    gen: (c, r) => ({ k: rnd(r, N), value: rnd(r, 201) }), run: (c, a) => { const v = Math.max(0, Math.min(200, Math.round(+a.value || 0))); return setLoop(a, 'level', v); } },
  { id: 'loop.fade', outside: 'it is in the looper of the sound engine', writes: ['loops'], args: { k: 'int', value: 'num' }, label: 'FADE', noIcon: 'a number', tip: 'What an overdub keeps of the layers under it, in %', get: (c, a) => L(a).fade, range: { min: 0, max: 100, step: 1, def: 100 },
    gen: (c, r) => ({ k: rnd(r, N), value: rnd(r, 101) }), run: (c, a) => { const v = Math.max(0, Math.min(100, Math.round(+a.value || 0))); return setLoop(a, 'fade', v); } },
  { id: 'loop.track', outside: 'it is in the looper of the sound engine', writes: ['loops'], args: { k: 'int', value: 'int' }, label: 'THROUGH', when:(c,a)=>!c.s.loss?.[K(a)]?.on, whyNot:'Track blends return directly to master', noIcon: 'a choice', tip: "Follow the track and its output buses for level, pan, mute and solo. Inserts and sends are bypassed to prevent feedback. Choose OFF for the main return.", get: (c, a) => L(a).track,
    opts: c => [{ label: 'OFF', value: -1 }].concat(c.s.tracks.map((t, i) => ({ label: (i + 1) + ' ' + t.name, value: i }))),
    gen: (c, r) => ({ k: rnd(r, N), value: rnd(r, c.s.tracks.length + 1) - 1 }), run: (c, a) => { const v = Math.max(-1, Math.min(c.s.tracks.length - 1, a.value | 0)); return setLoop(a, 'track', v); } },
  { id: 'loop.cc', outside: 'it is in the looper of the sound engine', writes: [], args: { value: 'int' }, label: 'FOOT CC', short: 'CC', noIcon: 'a number', tip: 'The MIDI CC that works the footswitch (-1: none)', get: () => M.looper.cc, range: { min: -1, max: 119, step: 1, def: 80 },
    gen: (c, r) => ({ value: rnd(r, 120) }), run: (c, a) => { const v = Math.max(-1, Math.min(119, a.value | 0)); M.looper.cc = v; M.loopCc(v); } },
  { id: 'loop.monitor', outside: 'it is in the looper of the sound engine', writes: [], args: {}, label: 'MONITOR', when:c=>!!M.looper.monitor || !c.s.loss?.[M.looper.sel]?.on, whyNot:'Use Monitor in Loss Studio', noIcon: 'a toggle: its word', on: () => !!M.looper.monitor,
    tip: () => (M.looper.monitor ? 'The input plays at its own level' : 'Hear the input at its own level'), gen: () => ({}),
    run: async () => {
      if (M.looper.monitor) {
        M.looper.monitor = false;
        M.loopIo({ monitor: 0 });
        M.mic.check();
      } else {
        const ok = await M.mic.start('monitor', () => {
          M.looper.monitor = true;
          return M.loopIo({ monitor: 1 });
        });
        if (ok === 'denied') Host.say(msg('deck-missing'));
      }
      return null;
    } },
  { id: 'loop.trim', outside: 'it is in the looper of the sound engine', writes: [], args: { value: 'num' }, label: 'TRIM', noIcon: 'a number', tip: () => 'Loops earlier (+) or later, in ms. Now ' + ((M.looper.late || 0) | 0) + ' ms early',
    get: () => (M.looper.trim || 0) | 0, range: { min: -100, max: 100, step: 1, def: 0 }, gen: (c, r) => ({ value: rnd(r, 41) - 20 }),
    run: (c, a) => { const v = Math.max(-100, Math.min(100, Math.round(+a.value || 0))); M.looper.trim = v; M.loopIo({ trim: v });
      if (store && !M.plugin) try { store.setItem(KEY, JSON.stringify({ trim: v })); } catch (e) { /* kept for this run */ } } },
  { id: 'loop.learn', outside: 'it is in the looper of the sound engine', args: {}, label: 'LEARN CC', short: 'LEARN', icon: 'ex:midi', on: () => !!M.looper.learn, tip: () => (M.looper.learn ? 'Waiting for a pedal' : 'Press a MIDI pedal to make it the footswitch'),
    gen: () => ({}), run: () => { M.looper.learn = !M.looper.learn; M.loopLearn(M.looper.learn); } },
  { id: 'loop.bar', writes: [], args: { value: 'int' }, label: 'KEEP AT', noIcon: 'a number', tip: 'The bar KEEP puts the loop on', get: () => U.looper.bar, range: { min: 1, max: 999, step: 1, def: 1 },
    gen: (c, r) => ({ value: 1 + rnd(r, 16) }), run: (c, a) => { U.looper.bar = Math.max(1, Math.min(999, a.value | 0)); } },
  { id: 'loop.keep', args: { k: 'int?' }, label: 'KEEP LOOP', short: 'KEEP', icon: 'check', needs: c => (c.tr.mode === 4 ? null : ['track.add', { mode: 4 }]),
    when: (c, a) => c.tr.mode === 4 && has(a) && L(a).state !== 'REC', whyNot: (c, a) => c.tr.mode !== 4 ? 'Choose an AUDIO track first' : has(a) ? 'Stop recording it first' : 'Record a loop first', tip: (c) => 'Put the loop on ' + c.tr.name + ' as a clip, saved with the song', gen: gk,
    run: (c, a) => Promise.resolve(M.loopKeep(K(a), c.t, (U.looper.bar | 0) - 1)).then(id => { Host.say(id >= 0 ? msg('deck-kept',{name:c.tr.name}) : msg('deck-failed')); return null; }) },
]);
})();
