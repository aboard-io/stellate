// STELLATE 88: LO-RES LOOPER (docs/STELLATE88.md 60; HI-RES's LOOPER), a card of MORE. The input's level, the
// FOOTSWITCH, MONITOR, the round trip's TRIM and its MIDI CC; the loop picked: its state, where it plays, REC, PLAY, DUB, STOP, UNDO, REDO, HALF,
// DOUBLE, REVERSE, CLEAR, LEVEL, FADE, the track it plays through, KEEP. The commands: os/app/looper.js.
(function () {
'use strict';
const M = window.S88, G = window.S88G, K = window.S88K, V = window.S88V, LO = /** @type {S88LoRes} */ (V.lo), A = window.S88App;
/** @type {Record<string, Colour>} */
const COL = { EMPTY: 'g5', ARMED: 'amber', REC: 'rec', DUB: 'rec', PLAY: 'select', STOP: 'g4' };
const B = (/** @type {string} */ cmd, /** @type {CommandArgs} */ args, /** @type {string} */ label, /** @type {string} */ icon, /** @type {Partial<ButtonOpts>} */ o = {}) => ({ btn: Object.assign({ cmd, args, label, icon }, o) });
LO.add({ key: 'looper', name: 'LOOPER', icon: 'loop', tab: 'more', hi: 'looper', tip: 'Four loops from the input, locked to the bars',
  covers: ['loop.pick', 'loop.cycle', 'loop.rec', 'loop.play', 'loop.dub', 'loop.stop', 'loop.undo', 'loop.redo', 'loop.clear', 'loop.half', 'loop.double', 'loop.reverse',
    'loss.dry','loss.age','loss.set','loss.capture','loss.stopAll','loss.phase','loss.reset','loss.view','loss.send','loss.source','loss.grid','loss.listen','loss.length',
    'loop.length', 'loop.level', 'loop.fade', 'loop.track', 'loop.cc', 'loop.learn', 'loop.bar', 'loop.keep', 'loop.monitor', 'loop.trim'],
  draw(r, p) {
    const b = LO.header(r, p,window.S88State.U.looper.loss?{title:'LOSS STUDIO'}:{}), k = M.looper.sel | 0, l = A.loopOf(k), a = { k };
    const route=M.song.loss?.[k], loss=!!window.S88State.U.looper.loss;
    const tab=B('loss.view',{},loss?'LOOPER':'LOSS STUDIO','',{icon:null,col:'select'});
    const cycle=A.playing() && A.loopCycle();
    /** @type {LoRow|false|null} */
    const timing=cycle && {h:16,draw:(x,y,w)=>{
      G.fill(x,y,w,16,'well');
      K.loopCount(x+4,y+8,w-8,cycle);
    }};
    if (loss) {
      const setting=(/** @type {S88AppApi['lossPanels'][string][number]} */ item)=>{
        const args={k,key:item.key}, label=item.label.toUpperCase();
        return item.widget==='bar'?{bar:'loss.set',args,label,o:A.lossOption(k,item)}:{pick:'loss.set',args,label};
      };
      const group=A.lossGroup();
      /** @type {LoRows} */
      const studio=[
        {row:[tab,B('loss.stopAll',{},'STOP ALL','stop',{col:'rec'}),B('loss.source',a,route?.on?'TRACKS':'EXTERNAL','',{icon:null,col:'amber'})]},
        {row:[0,1,2,3].map(i=>B('loop.pick',{k:i},String(i+1),'',{icon:null,col:'select'}))},
        timing,
        {head:'LOOP '+(k+1)+'   '+A.loopWord(l)+'   '+A.loopLen(l)},
        {row:[B('loop.rec',a,'REC','rec'),B('loop.play',a,'PLAY','play'),B('loop.dub',a,'DUB','plus'),B('loop.stop',a,'STOP','stop')]},
        group && {row:[B('loss.capture',{},'REC '+group.names+' ON '+group.grid.toUpperCase(),'rec',{col:'rec'})]},
        {row:[B('loss.grid',a,route?.grid===4?'BEAT':'BAR','',{icon:null}),{num:route?.on?'loss.length':'loop.length',args:a,label:'LENGTH',o:{fmt:A.durationName}}]},
        {row:[B('loss.age',{k},'AGE TAPE','studioTape')]},
        {row:['monitor','solo','bypass'].map((key,i)=>B('loss.listen',{k,key},['INPUT','SOLO','BYPASS'][i],'',{icon:null,col:'amber'}))},
        {bar:'loss.dry',args:{},label:'SONG VOLUME'},
        {num:'loop.level',args:a,label:'RETURN',o:{min:0,max:200}},
        {head:A.lossMachine(k).title.toUpperCase()+(l.passFull?'   NO ROOM':'   PASS '+(l.generation||0))},
        route?.medium===1 && {h:72,draw:(x,y,w,h)=>{
          G.well(x,y,w,h,'well');
          K.tapeReels(x+Math.round(w/2)-68,y+31,136,25,l,route.speed||750);
        }},
        ...[...A.lossPanels.machines,...A.lossControls(k)].map(setting),
        // its inserts, run on every copy: each one's type and settings, and ADD for another
        {head:'INSERTS   '+A.insList(M.song,{loss:k}).length+' OF 3'},
        ...A.insList(M.song,{loss:k}).flatMap((/** @type {Insert} */ it,i)=>{
          const at={loss:k,slot:i};
          return [{row:[{pick:'insert.type',args:at,label:String(i+1)},B('insert.remove',at,'','trash',{w:30})]},
            ...window.S88D.insertParams(it,M.song).slice(0,4).map((/** @type {any} */ q,/** @type {number} */ p)=>q.list?{pick:'insert.param',args:{...at,k:p},label:q.label}:{bar:'insert.param',args:{...at,k:p},label:q.label})];
        }),
        A.insList(M.song,{loss:k}).length<3 && {row:[B('insert.add',{loss:k,type:'FILTER'},'ADD AN INSERT','plus')]},
        route?.medium===3 && {head:'GATE   '+A.lossTiming(k).fps+' FPS   '+(l.frames?A.lossTiming(k).frames+' FRAMES':'NO FILM')},
        route?.medium===4 && {head:'ONE TURN   '+A.lossTiming(k).turn.toFixed(3)+' s'},
        route?.medium===2 && {head:'FIRST RESONANCES'},
        ...(route?.medium===2 ? A.roomTimes(k).map((time,i)=>({
          row:[B('loss.set',{k,key:'axis',value:route.axis===i+1?0:i+1},
            time.name+'  '+time.hz+'  '+time.delay,'',{icon:null,on:route.axis===i+1,col:'select'})]
        })) : []),
        {head:'LOOP LFO'},
        {h:54,draw:(x,y,w,h)=>{
          G.well(x,y,w,h,'well');
          K.lossWave(x+8,y+27,w-16,18,route,l);
        }},
        ...A.lossPanels.motion.map(setting),
        {row:[B('loss.phase',a,'RESTART','')]},
        {row:[B('loss.reset',a,'RESET','undo'),B('loop.keep',a,'KEEP','check')]},
        {head:'TRACK SENDS'},
        ...M.song.tracks.map((track,t)=>({num:'loss.send',args:{k,t},label:(t+1)+' '+track.name.slice(0,10),o:{min:0,max:100}})),
      ];
      LO.form('lo.loss',b,studio); return;
    }
    /** @type {LoRows} */
    const rows = [
      { h: 12, draw: (x, y, w) => { K.meter(x, y + 3, w, 6, (M.audioRec && M.audioRec.input) || 0, {}); K.region(x, y, w, 12, { id: 'lo.lp.in', tip: 'The input level' }); } },
      { row: [B('loop.cycle', {}, 'FOOTSWITCH', '', { primary: true, icon: null }),tab] },
      { row: [B('loop.monitor', {}, 'MONITOR', '', { col: 'amber', icon: null }), { num: 'loop.trim', label: 'TRIM', o: { min: -100, max: 100, fmt: (/** @type {number} */ v) => (v > 0 ? '+' : '') + v } }] },
      { row: [0, 1, 2, 3].map(i => B('loop.pick', { k: i }, String(i + 1), '', { icon: null, col: 'select' })) },
      timing,
      { head: 'LOOP ' + (k + 1) + ': ' + A.loopWord(l) + (l.steps ? ' · ' + A.loopLen(l) : '') },
      { h: 10, draw: (x, y, w) => { G.well(x, y + 1, w, 8, 'well'); if (l.frames > 0) G.fill(x + 1, y + 2, Math.max(1, (w - 2) * Math.max(0, Math.min(1, A.loopProgress(k)))), 6, COL[l.state] || 'select');
        K.region(x, y, w, 10, { id: 'lo.lp.pos', tip: l.frames > 0 ? 'Where it plays' : 'Empty' }); } },
      { row: [B('loop.rec', a, 'REC', 'rec', { col: 'rec' }), B('loop.play', a, 'PLAY', 'play'), B('loop.dub', a, 'DUB', 'plus'), B('loop.stop', a, 'STOP', 'stop')] },
      { row: [B('loop.undo', a, 'UNDO', 'undo'), B('loop.redo', a, 'REDO', 'redo'), B('loop.clear', a, 'CLEAR', 'trash')] },
      {num:route?.on?'loss.length':'loop.length',args:a,label:'NEXT CAPTURE',
        o:{min:route?.on?1:0,max:64,fmt:A.durationName}},
      { row: [B('loop.half', a, 'HALF', 'ruler'), B('loop.double', a, 'DOUBLE', 'dup'), B('loop.reverse', a, 'REVERSE', 'flip', { col: 'select' })] },
      { row: [{ num: 'loop.level', args: a, label: 'LEVEL', o: { min: 0, max: 200, fmt: (/** @type {number} */ v) => v + '%' } }, { num: 'loop.fade', args: a, label: 'FADE', o: { min: 0, max: 100, fmt: (/** @type {number} */ v) => v + '%' } }] },
      { pick: 'loop.track', args: a, label: 'THROUGH' },
      { row: [{ num: 'loop.bar', label: 'KEEP AT', o: { min: 1, max: 999 } }, B('loop.keep', a, 'KEEP', 'check')] },
      { head: 'MIDI' },
      { row: [{ num: 'loop.cc', label: 'CC', o: { min: -1, max: 119, fmt: (/** @type {number} */ v) => (v < 0 ? 'OFF' : String(v)) } }, B('loop.learn', {}, 'LEARN', '', { col: 'amber', icon: null })] },
    ];
    LO.form('lo.lp', b, rows);
  } });
})();
