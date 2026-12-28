// STELLATE 88 core: THE LOOPER (docs/STELLATE88.md 61): four loops on the transport, recorded from the input (the
// browser's microphone, the host's input bus, the native machine's capture), each a bar or more, locked to the bars.
// REC, PLAY, OVERDUB, STOP, UNDO and REDO of the last layer, CLEAR, HALF, DOUBLE, REVERSE; a level and a FADE (what an
// overdub keeps of the layers under it); a track whose inserts it plays through; KEEP, a loop a take on an AUDIO track.
// The footswitch (F2, or a MIDI CC) runs REC, then PLAY, then OVERDUB on the selected loop. The engine keeps the loops
// (src/stellate88/Looper.cpp); M.looper is its status. UNDO is a stack of up to 8 layers. MONITOR: the input heard
// through the selected loop's route. TRIM: the interface's round trip moved by hand (the loops record earlier by what
// the browser or the machine reports, plus it). A loop that settled is a take of its own, and song.loops says so: saved
// with the song (61.5). No drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, A = window.S88App, C = window.S88C;
const U = window.S88State.U;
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
const withInput = (k, act) => Promise.resolve(!M.song.loss?.[k]?.on && M.audioInput ? M.audioInput(true) : true).then(ok => {
  if (!ok) { Host.say(S88L10n.t('ui-looper-no-audio-input-here-notice')); return null; }
  return Promise.resolve(M.loop(k, act)).then(r => { if (!r) Host.say(S88L10n.t('ui-looper-no-loop-here-notice')); return null; });
});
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
  M.onEngineOps([{ op: 'set', path: ['loops'], value: want.length ? want : undefined }]);
};
// the trim is this machine's (a browser keeps it; the plugin's state, the engine's)
const KEY = 's88.looper';
const store = (() => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } })();
/** @type {any} */ (A).loopTrim = () => { try { const j = store && JSON.parse(store.getItem(KEY) || 'null'); if (j && typeof j.trim === 'number' && j.trim) M.loopIo({ trim: j.trim }); } catch (e) { /* none kept */ } }; // (once the engine is there: os/app/wakes.js)

// The send belongs to the track so it follows reordering. A zeroed column
// stays internal until explicitly disconnected. Never fall back to the mic.
const O=window.S88Ops;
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
  return {mask,names,grid,tip:S88L10n.t('ui-looper-capture-together-on-the-next-grid-tip', { grid: String(grid), value: String(lengths.join(', ')) })};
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
  const span=period===1?S88L10n.t('ui-looper-1-step-label'):period%4===0 ? A.durationName(period) : S88L10n.t('ui-looper-period-steps-label', { period: String(period) });
  // Hold the shared start for one sixteenth, then count down to the next.
  if (left===null) return {period,left,label:S88L10n.t('ui-looper-starts-stay-apart-cycle-span-label', { span: String(span) })};
  const due=!left?S88L10n.t('ui-looper-together-label'):
    left<4?S88L10n.t('ui-looper-meet-in-left-value-yes-step-label', { left: String(left), value: (left===1) ? 'yes' : 'no' }):
    S88L10n.t('ui-looper-meet-in-value-value2-yes-beat-label', { value: String(left/4), value2: (left===4) ? 'yes' : 'no' });
  return {period,left,label:S88L10n.t('ui-looper-due-every-span-label', { due: String(due), span: String(span) })};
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
  if (!machines) throw Error(S88L10n.t('ui-looper-missing-loss-studio-machine-definitions-error'));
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
  {id:'loss.age',args:{k:'int'},writes:['loss'],copyKeys: 'ltw',icon:'studioTape',

    when:(c,a)=>!!c.s.loss?.[a.k]?.on && has(a) && ready(a.k) && !L(a).passFull,
    gen:gk,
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
    label:(c,a)=>control(a)?.label||S88L10n.t('command-loss-set-label'),tip:(c,a)=>control(a)?.tip||S88L10n.t('command-loss-set-tip'),
    opts:(c,a)=>{const o=control(a);return o?o.values.map((value,i)=>({value,label:o.options[i]})):[];},
    get:(c,a)=>{const o=control(a);return o?(c.s.loss?.[a.k]?.[o.key]??o.initial):0;},
    when:(c,a)=>!!c.s.loss?.[a.k]?.on && !!control(a),copyKeys: 'w',
    gen:(c,r)=>({...gk(c,r),key:'bits',value:8}),
    run:(c,a)=>{
      const o=control(a);
      if (!o?.values.includes(a.value)) return null;
      return [route(c.s,a.k,{[o.key]:a.value})];
    }},
  {id:'loss.dry',args:{value:'int'},copyKeys: 'ltw',noIcon:'a level',writes:['lossDry','loss'],

    when:c=>!!c.s.loss?.some(r=>r.on),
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
  {id:'loss.capture',args:{},copyKeys: 'lsw',icon:'rec',
    tip:()=>A.lossGroup()?.tip || S88L10n.t('command-loss-capture-tip'),
    when:()=>!!A.lossGroup(),gen:()=>({}),
    run:()=>{
      const group=A.lossGroup();
      if (!group) return null;
      M.flush();
      return M.call('loopCapture',group.mask).then(ok=>{
        if (!ok) Host.say(S88L10n.t('ui-looper-could-not-arm-the-loops-together-notice'));
        return null;
      });
    }},
  {id:'loss.stopAll',args:{},copyKeys: 'ltw',icon:'stop',writes:['loss'],

    when:c=>!!c.s.loss?.some(r=>r.on),gen:()=>({}),
    run:c=>{
      act(0,'STOP_LOSS');
      const routes=c.s.loss;
      if (!routes?.some(r=>r.on && (r.monitor || r.solo))) return null;
      return [O.set(['loss'],routes.map(r=>r.on?{...r,monitor:0,solo:0}:r))];
    }},
  {id:'loss.reset',args:{k:'int'},copyKeys: 'ltw',icon:'undo',
    when:(c,a)=>!!c.s.loss?.[a.k]?.on && !!L(a).generation,gen:gk,
    run:(c,a)=>act(a.k,'ORIGINAL')},

  {id:'loss.phase',args:{k:'int'},copyKeys: 'ltw',noIcon:'a clock',
    when:(c,a)=>!!c.s.loss?.[a.k]?.on && !!c.s.loss[a.k].target,gen:gk,
    run:(c,a)=>act(a.k,'REPHASE')},
  {id:'loss.source',args:{k:'int'},copyKeys: 'ltw',noIcon:'a switch',writes:['loss'],
    on:(c,a)=>!!c.s.loss?.[a.k]?.on,when:(c,a)=>a.k>=0 && a.k<N && ready(a.k),
    gen:gk,run:(c,a)=>[route(c.s,a.k,{on:c.s.loss?.[a.k]?.on?0:1,monitor:0,solo:0,bypass:0})]},
  {id:'loss.send',args:{k:'int',t:'int',value:'num'},copyKeys: 'lw',noIcon:'a fader',writes:['tracks.*.lossSends','loss'],
    tip:(c,a)=>S88L10n.t('command-loss-send-tip', { value: String(c.s.tracks[a.t]?.name), value2: String((a.k+1)) }),
    get:(c,a)=>c.s.tracks[a.t]?.lossSends?.[a.k]??0,range:{min:0,max:100,def:0,step:1},
    when:(c,a)=>!!c.s.tracks[a.t] && a.k>=0 && a.k<N && (!!c.s.loss?.[a.k]?.on || ready(a.k)),

    gen:(c,r)=>({...gk(c,r),t:rnd(r,c.s.tracks.length),value:rnd(r,101)}),
    run:(c,a)=>{
      const sends=Array.from({length:N},(_,i)=>c.s.tracks[a.t].lossSends?.[i]??0);
      sends[a.k]=Math.max(0,Math.min(100,Math.round(a.value)));
      const ops=[O.set(['tracks',a.t,'lossSends'],sends)];
      if (sends[a.k] && !c.s.loss?.[a.k]?.on) ops.push(route(c.s,a.k,{on:1}));
      return ops;
    }},
  {id:'loss.grid',args:{k:'int',tracks:'int?'},copyKeys: 'lt',noIcon:'a switch',writes:['loss'],
    when:(c,a)=>trackTiming(c,a),gen:gk,
    run:(c,a)=>[route(c.s,a.k,{on:1,grid:c.s.loss?.[a.k]?.grid===4?16:4})]},
  {id:'loop.length',args:{k:'int',value:'int'},copyKeys: 'lt',noIcon:'a number',writes:['loss'],

    when:(c,a)=>a.k>=0 && a.k<N && !c.s.loss?.[a.k]?.on && ready(a.k) && Number.isInteger(a.value) && a.value>=0 && a.value<=64,
    whyNot:(c,a)=>c.s.loss?.[a.k]?.on?S88L10n.t('command-loop-length-why-1'):!ready(a.k)?S88L10n.t('command-loop-length-why-2'):S88L10n.t('command-loop-length-why-3'),
    get:(c,a)=>c.s.loss?.[a.k]?.inputSteps??0,range:{min:0,max:64,def:0,step:1},
    gen:(c,r)=>({...gk(c,r),value:rnd(r,65)}),
    run:(c,a)=>[route(c.s,a.k,{inputSteps:a.value})]},
  {id:'loss.length',args:{k:'int',value:'int',tracks:'int?'},copyKeys: 'lt',noIcon:'a number',writes:['loss'],

    when:(c,a)=>trackTiming(c,a) && Number.isInteger(a.value) && a.value>=1 && a.value<=64,
    whyNot:(c,a)=>!c.s.loss?.[a.k]?.on && a.tracks!==1?S88L10n.t('command-loss-length-why-1'):!ready(a.k)?S88L10n.t('command-loss-length-why-2'):S88L10n.t('command-loss-length-why-3'),
    get:(c,a)=>c.s.loss?.[a.k]?.length??16,range:{min:1,max:64,def:16,step:1},
    gen:(c,r)=>({...gk(c,r),value:1+rnd(r,64)}),
    run:(c,a)=>[route(c.s,a.k,{on:1,length:a.value})]},
  {id:'loss.listen',args:{k:'int',key:'str'},label:(c,a)=>String(a.key||'listen').toUpperCase(),noIcon:'a switch',writes:['loss'],
    tip:(c,a)=>a.key==='monitor'?S88L10n.t('command-loss-listen-tip'):a.key==='solo'?S88L10n.t('command-loss-listen-tip-2'):S88L10n.t('command-loss-listen-tip-3'),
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

  { id: 'loop.pick', args: { k: 'int' }, label: (c, a) => S88L10n.t('command-loop-pick-label', { value: String(((a.k | 0) + 1)) }), short: (c, a) => String((a.k | 0) + 1), noIcon: 'a number on it', on: (c, a) => (M.looper.sel | 0) === (a.k | 0),
    when: (c, a) => a.k >= 0 && a.k < N, copyKeys: 't', gen: gk, run: (c, a) => { M.looper.sel = a.k | 0; M.loopSelect(a.k | 0); } },
  { id: 'loop.cycle', args: {}, copyKeys: 'ls', icon: 'loop', keys: ['f2'],
    tip: () => { const s = A.loopOf(M.looper.sel | 0).state; return s === 'EMPTY' ? S88L10n.t('command-loop-cycle-tip') : s === 'PLAY' ? S88L10n.t('command-loop-cycle-tip-2') : S88L10n.t('command-loop-cycle-tip-3'); },
    gen: () => ({}), run: () => { const k = M.looper.sel | 0, s = A.loopOf(k).state; return s === 'EMPTY' || s === 'ARMED' ? withInput(k, 'CYCLE') : act(k, 'CYCLE'); } },
  { id: 'loop.rec', args: { k: 'int?' }, copyKeys: 'lsw', icon: 'rec', when: (c, a) => L(a).state === 'EMPTY',
    tip: (c,a) => c.s.loss?.[K(a)]?.on ? S88L10n.t('command-loop-rec-tip', { value: (c.s.loss[K(a)].grid===4) ? 'yes' : 'no' }) :
      c.s.loss?.[K(a)]?.inputSteps ? S88L10n.t('command-loop-rec-tip-2', { inputSteps: String(c.s.loss[K(a)].inputSteps) }) :
      (A.playing() ? S88L10n.t('command-loop-rec-tip-3') : S88L10n.t('command-loop-rec-tip-4')), gen: gk, run: (c, a) => withInput(K(a), 'REC') },
  { id: 'loop.play', args: { k: 'int?' }, copyKeys: 'ls', icon: 'play', when: (c, a) => L(a).state !== 'EMPTY' && L(a).state !== 'PLAY',
    tip: (c, a) => (L(a).state === 'REC' ? S88L10n.t('command-loop-play-tip') : S88L10n.t('command-loop-play-tip-2')), gen: gk, run: (c, a) => act(K(a), 'PLAY') },
  { id: 'loop.dub', args: { k: 'int?' }, copyKeys: 'lswt', icon: 'plus', when: (c, a) => STATES_PLAY.includes(L(a).state) && has(a),
    gen: gk, run: (c, a) => withInput(K(a), 'DUB') },
  { id: 'loop.stop', args: { k: 'int?' }, copyKeys: 'lst', icon: 'stop', when: (c, a) => L(a).state !== 'EMPTY' && L(a).state !== 'STOP',
    gen: gk, run: (c, a) => act(K(a), 'STOP') },
  { id: 'loop.undo', args: { k: 'int?' }, copyKeys: 'lsw', icon: 'undo', when: (c, a) => !!L(a).undo,
    tip: (c, a) => (((L(a).layers || 0) | 0) > 0 ? S88L10n.t('command-loop-undo-tip', { value: String(((L(a).layers || 0) | 0)) }) : S88L10n.t('command-loop-undo-tip-2')), gen: gk, run: (c, a) => act(K(a), 'UNDO') },
  { id: 'loop.redo', args: { k: 'int?' }, copyKeys: 'lswt', icon: 'redo', when: (c, a) => !!L(a).redo, gen: gk, run: (c, a) => act(K(a), 'REDO') },
  { id: 'loop.clear', args: { k: 'int?' }, copyKeys: 'lst', icon: 'trash', when: (c, a) => L(a).state !== 'EMPTY', gen: gk, run: (c, a) => act(K(a), 'CLEAR') },
  { id: 'loop.half', args: { k: 'int?' }, copyKeys: 'lwt', icon: 'ruler', when: (c, a) => has(a) && (L(a).steps | 0) >= 8 && L(a).state !== 'REC', gen: gk, run: (c, a) => act(K(a), 'HALF') },
  { id: 'loop.double', args: { k: 'int?' }, copyKeys: 'lt', icon: 'dup', when: (c, a) => has(a) && L(a).state !== 'REC', gen: gk, run: (c, a) => act(K(a), 'DOUBLE') },
  { id: 'loop.reverse', args: { k: 'int?' }, copyKeys: 'l', icon: 'flip', on: (c, a) => !!L(a).rev, when: (c, a) => has(a), tip: (c, a) => (L(a).rev ? S88L10n.t('command-loop-reverse-tip') : S88L10n.t('command-loop-reverse-tip-2')), gen: gk, run: (c, a) => act(K(a), 'REVERSE') },
  { id: 'loop.level', writes: [], args: { k: 'int', value: 'num' }, copyKeys: 'lt', noIcon: 'a number', get: (c, a) => L(a).level, range: { min: 0, max: 200, step: 1, def: 100 },
    gen: (c, r) => ({ k: rnd(r, N), value: rnd(r, 201) }), run: (c, a) => { const v = Math.max(0, Math.min(200, Math.round(+a.value || 0))); L(a).level = v; M.loopSet(K(a), 'level', v); } },
  { id: 'loop.fade', writes: [], args: { k: 'int', value: 'num' }, copyKeys: 'lt', noIcon: 'a number', get: (c, a) => L(a).fade, range: { min: 0, max: 100, step: 1, def: 100 },
    gen: (c, r) => ({ k: rnd(r, N), value: rnd(r, 101) }), run: (c, a) => { const v = Math.max(0, Math.min(100, Math.round(+a.value || 0))); L(a).fade = v; M.loopSet(K(a), 'fade', v); } },
  { id: 'loop.track', writes: [], args: { k: 'int', value: 'int' }, copyKeys: 'lwt', when:(c,a)=>!c.s.loss?.[K(a)]?.on, noIcon: 'a choice', get: (c, a) => L(a).track,
    opts: c => [{ label: S88L10n.t('ui-looper-off-label'), value: -1 }].concat(c.s.tracks.map((t, i) => ({ label: (i + 1) + ' ' + t.name, value: i }))),
    gen: (c, r) => ({ k: rnd(r, N), value: rnd(r, c.s.tracks.length + 1) - 1 }), run: (c, a) => { const v = Math.max(-1, Math.min(c.s.tracks.length - 1, a.value | 0)); L(a).track = v; M.loopSet(K(a), 'track', v); } },
  { id: 'loop.cc', writes: [], args: { value: 'int' }, copyKeys: 'lst', noIcon: 'a number', get: () => M.looper.cc, range: { min: -1, max: 119, step: 1, def: 80 },
    gen: (c, r) => ({ value: rnd(r, 120) }), run: (c, a) => { const v = Math.max(-1, Math.min(119, a.value | 0)); M.looper.cc = v; M.loopCc(v); } },
  { id: 'loop.monitor', writes: [], args: {}, copyKeys: 'lw', when:c=>!!M.looper.monitor || !c.s.loss?.[M.looper.sel]?.on, noIcon: 'a toggle: its word', on: () => !!M.looper.monitor,
    tip: () => (M.looper.monitor ? S88L10n.t('command-loop-monitor-tip') : S88L10n.t('command-loop-monitor-tip-2')), gen: () => ({}),
    run: () => Promise.resolve(!M.looper.monitor && M.audioInput ? M.audioInput(true) : true).then(() => { M.looper.monitor = !M.looper.monitor; M.loopIo({ monitor: M.looper.monitor ? 1 : 0 }); return null; }) },
  { id: 'loop.trim', writes: [], args: { value: 'num' }, copyKeys: 'l', noIcon: 'a number', tip: () => S88L10n.t('command-loop-trim-tip', { value: String(((M.looper.late || 0) | 0)) }),
    get: () => (M.looper.trim || 0) | 0, range: { min: -100, max: 100, step: 1, def: 0 }, gen: (c, r) => ({ value: rnd(r, 41) - 20 }),
    run: (c, a) => { const v = Math.max(-100, Math.min(100, Math.round(+a.value || 0))); M.looper.trim = v; M.loopIo({ trim: v });
      if (store && !M.plugin) try { store.setItem(KEY, JSON.stringify({ trim: v })); } catch (e) { /* kept for this run */ } } },
  { id: 'loop.learn', args: {}, copyKeys: 'ls', icon: 'ex:midi', on: () => !!M.looper.learn, tip: () => (M.looper.learn ? S88L10n.t('command-loop-learn-tip') : S88L10n.t('command-loop-learn-tip-2')),
    gen: () => ({}), run: () => { M.looper.learn = !M.looper.learn; M.loopLearn(M.looper.learn); } },
  { id: 'loop.bar', writes: [], args: { value: 'int' }, copyKeys: 'lt', noIcon: 'a number', get: () => U.looper.bar, range: { min: 1, max: 999, step: 1, def: 1 },
    gen: (c, r) => ({ value: 1 + rnd(r, 16) }), run: (c, a) => { U.looper.bar = Math.max(1, Math.min(999, a.value | 0)); } },
  { id: 'loop.keep', args: { k: 'int?' }, copyKeys: 'lsw', icon: 'check', needs: c => (c.tr.mode === 4 ? null : ['track.mode', { v: 3 }]),
    when: (c, a) => c.tr.mode === 4 && has(a) && L(a).state !== 'REC', tip: (c) => S88L10n.t('command-loop-keep-tip', { name: String(c.tr.name) }), gen: gk,
    run: (c, a) => Promise.resolve(M.loopKeep(K(a), c.t, (U.looper.bar | 0) - 1)).then(id => { Host.say(id >= 0 ? S88L10n.t('ui-looper-kept-on-name-notice', { name: String(c.tr.name) }) : S88L10n.t('ui-looper-not-kept-notice')); return null; }) },
]);
})();
