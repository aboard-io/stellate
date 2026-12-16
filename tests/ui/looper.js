// THE LOOPER on the screen (docs/STELLATE88.md 60; ui/os/app/looper.js): LOOPER by the keyboard opens the page; the
// footswitch, with a fake microphone into the real engine (H.engAudio), records a free loop that sets the tempo, closes
// it, overdubs it; UNDO and REDO the layer; HALF, DOUBLE, LEVEL; the card on LO-RES. What the engine does with the
// loops, sample by sample, is tests/s88looper.cpp.
'use strict';
module.exports = (H, assert) => {
  const { M, K, U } = H, C = window.S88C, A = window.S88App;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const run = async (id, args) => { await C.exec(id, args || {}); await H.tick(3); };
  const L0 = () => A.loopOf(0);
  T['looper: shared downbeats follow position, reverse, staggered starts and odd lengths'] = () => {
    const cycle=(...loops)=>A.loopCycle(loops);
    const loop=(steps,elapsed,rev=false)=>({steps,state:'PLAY',pos:Math.fround(rev?1-elapsed/steps:elapsed/steps),rev});
    assert.equal(cycle(loop(12,0)),null);
    assert.equal(cycle(loop(12,0),{...loop(16,0),state:'STOP'}),null);
    assert.equal(cycle(loop(12,0),loop(16,0)).label,'Together / Every 3 bars');
    assert.equal(cycle(loop(12,4),loop(16,0)).left,32);
    assert.equal(cycle(loop(12,4),loop(16,2)).left,null);
    assert.equal(cycle(loop(12,4),loop(16,4.25)).left,null);
    assert.equal(cycle(loop(5,2),loop(4,1),loop(3,0)).left,3);
    for (let a=1;a<=64;a++) for(let b=1;b<=64;b++) {
      let period=a;
      while(period%b) period+=a;
      const now=period-.4;
      const c=cycle(loop(a,now%a,true),loop(b,now%b));
      assert.equal(c.period,period);
      assert.equal(c.left,period===1?0:1);
    }
  };

  T['looper: LOOPER opens the page; the footswitch records a free loop, plays it, overdubs it; undo, half, double; LO-RES'] = async () => {
    await H.ready;
    H.eng('stop'); H.engAudio(0.05, 0);
    H.clickId('kb.looper'); assert.strictEqual(U.page, 'looper', 'LOOPER by the keyboard opens the page');
    assert.strictEqual(L0().state, 'EMPTY', 'the loops start empty'); lints('LOOPER, empty');
    assert(!C.can('loop.play', { k: 0 }) && !C.can('loop.undo', { k: 0 }) && C.can('loop.rec', { k: 0 }), 'only REC on an empty loop');
    // the footswitch (F2), stopped: the first loop records at once, free; its length sets the tempo
    await run('loop.cycle');
    let st = H.engAudio(2, 0.5); H.frames(1);
    assert.strictEqual(L0().state, 'REC', 'recording'); assert(M.audioRec.input > 0.3, 'the meter shows the input: ' + M.audioRec.input);
    assert(H.hit('lp.in') && H.hit('lp.rec0') && H.hit('lp.lv0'), 'the meter, the buttons, the fields');
    lints('LOOPER, recording');
    await run('loop.cycle'); st = H.engAudio(0.1, 0); H.frames(1);
    assert.strictEqual(L0().state, 'PLAY', 'the footswitch again: it plays');
    assert.strictEqual(L0().steps, 16, 'two seconds is a bar');
    assert(Math.abs(st.transport.bpm - 120) < 0.01 && st.transport.playing, 'the bar at 120 BPM, and the transport plays: ' + st.transport.bpm);
    assert(Math.abs(L0().frames - 96000) < 200, 'its frames: ' + L0().frames);
    // The mock bridge only forwards loop state. Acknowledge the free tempo as Studio does.
    await run('song.bpm',{value:st.transport.bpm}); H.engAudio(.05,0);
    // the third press overdubs; a fourth plays: the layer can come off and go back
    await run('loop.cycle'); H.engAudio(0.1, 0); assert.strictEqual(L0().state, 'DUB', 'overdubbing');
    H.engAudio(2, 0.3, 330);
    await run('loop.cycle'); H.engAudio(0.1, 0); H.frames(1);
    assert.strictEqual(L0().state, 'PLAY', 'playing again'); assert(L0().undo && C.can('loop.undo', { k: 0 }), 'a layer to take off');
    lints('LOOPER, a layer');
    H.clickId('lp.undo0'); await H.tick(3); H.engAudio(0.1, 0); assert((L0().layers | 0) === 0 && L0().undo && L0().redo, 'UNDO: the layer off (the recording could go next)');
    H.clickId('lp.redo0'); await H.tick(3); H.engAudio(0.1, 0); assert(L0().layers === 1 && L0().undo && !L0().redo, 'REDO: back');
    // saved with the song (61.5): the loop a take of its own, in song.loops and among the song's media
    await H.tick(3); H.engAudio(0.05, 0); await H.tick(3);
    const sl = (M.song.loops || [])[0];
    assert(sl && sl.k === 0 && sl.media > 0 && sl.steps === 16 && window.S88L.mediaOf(M.song).includes(sl.media), 'song.loops: loop 1, its take among the song\'s: ' + JSON.stringify(M.song.loops));
    assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'a valid song, its loops in it');
    // MONITOR and TRIM
    assert(H.hit('lp.mon') && !H.hit('lp.trim') && !H.hit('lp.half0'), 'MONITOR on the page; TRIM and the rarer buttons under MORE');
    U.more.looper = 1; H.frames(1); assert(H.hit('lp.trim') && H.hit('lp.cc') && H.hit('lp.half0') && H.hit('lp.fd0'), 'MORE: TRIM, the pedal, HALF, FADE'); lints('LOOPER, unfolded'); delete U.more.looper; H.frames(1);
    await run('loop.monitor'); H.engAudio(0.05, 0); assert(M.looper.monitor, 'MONITOR on, as the engine says');
    await run('loop.trim', { value: 10 }); H.engAudio(0.05, 0); assert(M.looper.trim === 10 && M.looper.late >= 10, 'TRIM 10 ms: the loops record 10 ms earlier or more: ' + M.looper.late);
    lints('LOOPER, MONITOR');
    await run('loop.monitor'); await run('loop.trim', { value: 0 }); H.engAudio(0.05, 0); assert(!M.looper.monitor && M.looper.trim === 0, 'both back');
        // HALF, DOUBLE, LEVEL, REVERSE
    await run('loop.half', { k: 0 }); H.engAudio(0.05, 0); assert.strictEqual(L0().steps, 8, 'HALF: half a bar');
    await run('loop.double', { k: 0 }); H.engAudio(0.05, 0); assert.strictEqual(L0().steps, 16, 'DOUBLE: a bar again');
    await run('loop.level', { k: 0, value: 50 }); await run('loop.reverse', { k: 0 }); H.engAudio(0.05, 0); H.frames(1);
    assert(L0().level === 50 && L0().rev, 'LEVEL 50%, reversed');
    H.V.selectTrack(M.song.tracks.findIndex(t => t.mode !== 4)); assert(!C.can('loop.keep', { k: 0 }), 'KEEP wants an AUDIO track');
    // another loop picked: the footswitch arms it for the next bar (the transport plays)
    H.clickId('lp.k1'); await H.tick(3); H.engAudio(0.05, 0); H.frames(1);
    assert.strictEqual(M.looper.sel, 1, 'loop 2 picked');
    await run('loop.cycle'); H.engAudio(0.02, 0.5);
    assert(['ARMED', 'REC'].includes(A.loopOf(1).state), 'loop 2 waits for the bar: ' + A.loopOf(1).state);
    // LO-RES: the card of MORE
    C.exec('view.lores', { on: 1 }); H.frames(1); C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'looper' }); H.frames(2);
    for (const c of ['loop.cycle', 'loop.pick', 'loop.rec', 'loop.dub', 'loop.undo']) assert(K.hits.some(h => h.cmd === c), 'LO-RES LOOPER: ' + c);
    lints('LO-RES LOOPER');
    const seen = new Set(); for (let i = 0; i < 20; ++i) { K.hits.forEach(h => seen.add(h.cmd)); H.V.lo.scrollBy('lo.lp', 40); H.frames(1); }
    for (const c of ['loop.length','loop.half', 'loop.level', 'loop.track', 'loop.keep', 'loop.cc', 'loop.learn', 'loop.monitor', 'loop.trim']) assert(seen.has(c), 'LO-RES LOOPER, scrolled: ' + c);
    lints('LO-RES LOOPER, scrolled');
    C.exec('view.lores', { on: 0 }); H.frames(1);
    // cleared, and the engine stopped, for the tests after
    await run('loop.clear', { k: 0 }); await run('loop.clear', { k: 1 }); H.eng('stop'); H.engAudio(0.05, 0);
    assert(L0().state === 'EMPTY' && A.loopOf(1).state === 'EMPTY', 'CLEAR empties them');
    await H.tick(3); H.engAudio(0.05, 0); await H.tick(3);
    assert(!(M.song.loops || []).length, 'cleared: out of the song');
    await run('loop.pick', { k: 0 });
  };
  T['looper: two input loops end independently at song tempo'] = async () => {
    await H.ready;
    const start=H.V.clone(M.song);
    try {
      H.eng('stop'); H.engAudio(.05,0); H.page('looper');
      const bpm=112; await run('song.bpm',{value:bpm});
      H.frames(2);H.clickId('lp.length0.pick');H.frames(1);
      const menu=K.menu;
      menu.set(menu.opts.findIndex(o=>o.label==='2 BARS'));K.menu=null;
      assert.strictEqual(M.song.loss[0].inputSteps,32);
      H.engAudio(.05,0);
      await run('loop.rec',{k:0});
      const take=H.engAudio(31*15/bpm,0);
      assert.strictEqual(L0().state,'REC');
      // engAudio normally patches only the loop and leaves the UI clock at 104.
      H.statusPatch.transport=take.transport;
      try {
        H.frames(1);
        assert.equal(M.transport.bpm,bpm);
        assert(Math.abs(A.loopProgress(0)-31/32)<.01);
      } finally {delete H.statusPatch.transport;}
      H.engAudio(2*15/bpm,0);
      assert.strictEqual(L0().state,'PLAY');
      assert.strictEqual(L0().steps,32);
      await run('loop.clear',{k:0}); H.eng('stop'); H.engAudio(.05,0);
      await run('loop.length',{k:0,value:63});lints('long capture duration');
      await run('loop.length',{k:0,value:7}); await run('loop.length',{k:1,value:11});
      H.engAudio(.05,0); H.frames(2);
      assert.strictEqual(H.hit('lp.length0').get(),7);
      assert.strictEqual(H.hit('lp.length1').get(),11);
      await run('loop.rec',{k:0}); await run('loop.rec',{k:1});
      H.engAudio(.1,0);
      assert.strictEqual(L0().state,'REC');
      assert(!C.can('loop.length',{k:0,value:3}));
      H.engAudio(8*15/bpm-.1,0);
      assert.strictEqual(L0().steps,7);
      assert.strictEqual(A.loopOf(1).state,'REC');
      const st=H.engAudio(4*15/bpm,0);
      assert.strictEqual(A.loopOf(1).steps,11);
      assert.strictEqual(st.transport.bpm,bpm);
      assert(Math.abs(L0().frames*11-A.loopOf(1).frames*7)<12);
    } finally {
      await run('loop.clear',{k:0}); await run('loop.clear',{k:1});
      H.eng('stop'); H.engAudio(.05,0); H.V.setSong(start); H.frames(1);
    }
  };
  T['looper: Loss Studio captures independent post-fader sends in sync without a microphone'] = async () => {
    await H.ready;
    const start=H.V.clone(M.song), input=M.audioInput, Doc=window.S88Doc;
    try {
      H.eng('stop'); H.engAudio(.04,0);
      M.audioInput=()=>{throw Error('A track capture requested the microphone');};
      H.page('looper'); H.frames(2); H.clickId('lp.loss'); H.frames(2);
      assert(U.looper.loss && H.hit('loss.send0.0'));
      lints('Loss Studio');
      assert(!C.can('loss.length',{k:0,value:16}));
      assert(!C.can('loss.grid',{k:0}));
      assert(C.can('loss.length',{k:0,value:16,tracks:1}));
      assert(C.can('loss.grid',{k:0,tracks:1}));
      for (const [k,t,value] of [[0,0,50],[1,0,25],[2,0,25],[2,1,25],[3,0,100],[3,0,0]]) {
        await run('loss.send',{t,k,value});
      }
      assert.deepStrictEqual(M.song.tracks[0].lossSends,[50,25,25,0]);
      assert(M.song.loss[3].on,'silence stays internal');
      for(let k=0;k<4;k++) {
        await run('loss.grid',{k}); await run('loss.length',{k,value:k===3?3:4});
      }
      H.frames(2);
      assert.strictEqual(H.hit('loss.len3').get(),3);
      assert(!C.can('loss.length',{k:3,value:65}));
      assert(!C.can('loss.length',{k:3,value:0}));
      assert(C.can('loss.length',{k:3,value:64}));
      assert.equal(H.hit('loss.dry').get(),100);
      const dry=await A.splRun('loss.dry value=0');
      assert(dry.ok && M.song.lossDry===0,dry.error);
      H.engAudio(.03,0);
      for(let k=0;k<4;k++) await run('loop.rec',{k});
      H.engAudio(.04,.7);
      assert(A.loopOf(0).state==='REC',JSON.stringify(M.looper.loops));
      assert(!C.can('loss.source',{k:0}));
      let peak=0;
      H.engAudio(.15,0,220,(left,right)=>{for(const v of [...left,...right]) peak=Math.max(peak,Math.abs(v));});
      assert(peak<.00001 && A.loopOf(0).inputPeak>0,'silent monitor keeps the recording feed live '+peak);
      await run('loss.dry',{value:100});
      // The test bridge forwards the loop state alone. Supply its matching transport.
      const snapshot=H.engAudio(.84,.7), transport=M.transport;
      try {
        M.transport=snapshot.transport; H.frames(2);
        assert(H.texts.some(t=>t.s.includes('Every 3 beats')),JSON.stringify(A.loopCycle()));
        lints('shared downbeat');
      } finally {M.transport=transport;}
      const [a,b,c,d]=M.looper.loops;
      assert([a,b,c,d].every(l=>l.state==='PLAY'),JSON.stringify(M.looper.loops));
      assert(a.steps===4 && b.steps===4 && d.steps===3 && a.frames===b.frames && Math.abs(3*a.frames-4*d.frames)<=4,JSON.stringify(M.looper.loops));
      assert.equal(A.loopCycle().period,12);
      assert(a.at===b.at && a.pos===b.pos && a.pos===c.pos,'simultaneous capture');
      assert(d.peak===0 && d.inputPeak===0,'no external input or return leaking into the silent bus');
      assert(a.peak>0 && Math.abs(a.peak-2*b.peak)<.0001,JSON.stringify(M.looper.loops));
      assert.deepStrictEqual(A.lossPanels.digital.map(o=>o.key),['hz','bits','linear']);
      for(const [key,value] of [['bits',12],['hz',12000],['linear',1],['copy',2]]) {
        assert(H.hit('loss.'+key+'2'));
        await run('loss.set',{k:2,key,value});
      }
      const recipe=await A.splRun('loss.set k=1 key="copy" value=1');
      assert(recipe.ok && M.song.loss[1].copy===1,recipe.error);
      await H.tick(3);
      H.engAudio(2.15,0); H.frames(2);
      const passes=A.loopOf(2).generation;
      assert(passes>=2 && A.loopOf(2).copyPeak>0 && A.loopOf(1).generation===1,JSON.stringify(M.looper.loops));
      await run('loss.set',{k:2,key:'copy',value:0});
      await run('loss.set',{k:2,key:'listen',value:2});
      H.engAudio(1.3,0);
      assert.strictEqual(A.loopOf(2).generation,passes);
      assert.strictEqual(M.song.loss[2].listen,2);
      for (const value of [3,4]){
        await run('loss.set',{k:2,key:'listen',value}); H.engAudio(.06,0);
        assert(Number.isFinite(A.loopOf(2).peak) && A.loopOf(2).generation===passes);
      }
      await run('loss.reset',{k:2}); H.engAudio(.04,0);
      assert.strictEqual(A.loopOf(2).generation,0);
      assert.strictEqual(A.loopOf(1).generation,1);
      for(const [medium,panel] of [[3,'film'],[4,'disc']]){
        const selection=await A.splRun('loss.set k=3 key="medium" value='+medium);
        assert(selection.ok,selection.error); H.frames(2);
        H.clickId('loss.deck3'); H.frames(2);
        assert.strictEqual(A.lossMachine(3).panel,panel);
        for(const o of A.lossPanels[panel]){
          assert(H.hit('deck.'+o.key),o.key);
          assert.strictEqual(C.tipOf('loss.set',{k:3,key:o.key}),o.tip);
          await run('loss.set',{k:3,key:o.key,value:o.values.at(-1)});
        }
        await run('loss.set',{k:3,key:'copy',value:2});
        H.engAudio(1,0); H.frames(2);
        assert(A.loopOf(3).generation && A.loopOf(3).copyPeak>0,'surface noise on silent input');
        lints(panel);
        H.clickId('loss.deck3'); H.frames(2);
        await run('loss.set',{k:3,key:'copy',value:0});
        if(medium===3){await run('loss.reset',{k:3}); H.engAudio(.05,0);}
      }
      const change=await A.splRun('loss.set k=0 key="medium" value=1\nloss.set k=0 key="speed" value=375');
      assert(change.ok && M.song.loss[0].speed===375,change.error); H.frames(2);
      H.clickId('loss.deck0'); H.frames(2);
      assert.strictEqual(U.looper.deck,0);
      const speed=H.hit('deck.speed');
      assert.strictEqual(speed.kind,'slider');
      speed.set(3); H.frames(1);
      assert.strictEqual(M.song.loss[0].speed,1500);
      for(const o of A.lossPanels.tape) {
        assert(H.hit('deck.'+o.key),o.key);
        await run('loss.set',{k:0,key:o.key,value:o.values[1]});
      }
      assert.strictEqual(M.song.loss[0].playback,50);
      await run('loss.set',{k:0,key:'playback',value:100});
      lints('tape deck');
      await run('loss.set',{k:0,key:'copy',value:2});
      H.engAudio(1.9,0);
      assert(A.loopOf(0).generation>=2 && A.loopOf(0).copyPeak>0);
      assert.strictEqual(A.loopOf(1).generation,1);
      assert.strictEqual(M.song.loss[2].hz,12000);
      H.clickId('loss.deck0'); H.frames(2);
      assert(H.hit('loss.send0.0'));
      assert.strictEqual(M.song.loss[0].speed,375);
      const room=await A.splRun('loss.set k=2 key="medium" value=2\nloss.set k=2 key="depth" value=500');
      assert(room.ok && M.song.loss[2].depth===500,room.error); H.frames(2);
      assert.deepStrictEqual(A.roomTimes(2)[0],{size:500,name:'LENGTH',hz:'34.3 Hz',delay:'29.2 ms'});
      H.clickId('loss.deck2'); H.frames(2);
      for(const o of A.lossPanels.room) assert(H.hit('deck.'+o.key),o.key);
      H.clickId('room.select0'); H.frames(2); assert.strictEqual(M.song.loss[2].axis,1);
      lints('room with isolated length');
      H.clickId('room.select0'); H.frames(2); assert.strictEqual(M.song.loss[2].axis,0);
      await run('loss.set',{k:2,key:'copy',value:2});
      H.engAudio(2.1,0);
      assert(A.loopOf(2).generation>=2 && A.loopOf(2).copyPeak>0);
      assert.strictEqual(M.song.loss[0].medium,1);
      H.clickId('loss.deck2'); H.frames(2);
      await run('loss.listen',{k:0,key:'solo'}); await run('loss.listen',{k:0,key:'monitor'});
      await run('loss.listen',{k:2,key:'bypass'}); H.engAudio(.1,0); await H.tick(4);
      H.clickId('loss.lfo0'); H.frames(2);
      for(const [key,value] of Object.entries({target:3,period:-100,shape:2,amount:80,offset:90})){
        assert(K.hits.some(h=>h.id==='motion.'+key));
        await run('loss.set',{k:0,key,value});
        assert.strictEqual(M.song.loss[0][key],value);
      }
      H.engAudio(.1,0); await H.tick(4);
      lints('Loop LFO'); H.clickId('motion.restart'); H.frames(2);
      const live=await A.splRun('loss.set k=0 key="target" value=6');
      assert(live.ok && M.song.loss[0].target===6,live.error);
      H.engAudio(.1,0); H.frames(2);
      assert.strictEqual(A.loopCycle(),null,'a moving playback rate has no fixed shared period');
      lints('Live playback bend');
      await run('loss.set',{k:0,key:'target',value:3});
      H.clickId('loss.lfo0'); H.frames(2);
      lints('Loss Studio playing');
      const recorded=M.looper.loops.map(l=>l.frames), generation=A.loopOf(2).generation;
      H.clickId('loss.stopAll'); await H.tick(3); H.engAudio(.02,0); await H.tick(3);
      assert(M.looper.loops.every(l=>l.state==='STOP' && !l.pend),JSON.stringify(M.looper.loops));
      assert.deepStrictEqual(M.looper.loops.map(l=>l.frames),recorded);
      assert.strictEqual(A.loopOf(2).generation,generation);
      assert(M.song.loss.every(r=>!r.monitor && !r.solo));
      assert(M.song.loss[2].bypass && M.song.loss[0].target===3);
      assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      assert(M.song.loops?.some(l=>l.k===3 && l.steps===3),'three-step take saved');
      C.exec('view.lores',{on:1}); H.frames(1); C.exec('lo.tab',{tab:'more'}); C.exec('lo.card',{card:'looper'}); H.frames(2);
      lints('Loss Studio by touch');
      const seen=new Set();
      for(let i=0;i<30;i++){
        K.hits.forEach(h=>seen.add(h.cmd)); H.V.lo.scrollBy('lo.loss',40); H.frames(1);
      }
      for(const cmd of ['loss.stopAll','loss.send','loss.source','loss.listen','loss.length','loss.grid','loss.set','loss.phase','loss.reset','loop.rec']) assert(seen.has(cmd),cmd);
      lints('Loss Studio sends by touch');
      await run('loop.pick',{k:2}); H.engAudio(.03,0); assert.strictEqual(M.looper.sel,2);
      H.V.lo.scrollBy('lo.loss',-2000); H.frames(1);
      let axes=false;
      for(let i=0;i<24;i++){
        if(K.hits.some(h=>h.cmd==='loss.set' && h.args?.key==='axis' && h.args?.value===1)) {
          axes=true; lints('room time and pitch by touch'); break;
        }
        H.V.lo.scrollBy('lo.loss',20); H.frames(1);
      }
      assert(axes,'touch room axes');
      await run('loop.pick',{k:3}); H.engAudio(.03,0);
      for(const [medium,key] of [[3,'dust'],[4,'scratch']]){
        await run('loss.set',{k:3,key:'medium',value:medium});
        H.V.lo.scrollBy('lo.loss',-2000); H.frames(1);
        for(let i=0;i<30 && !K.hits.some(h=>h.args?.key===key);i++){
          H.V.lo.scrollBy('lo.loss',20); H.frames(1);
        }
        assert(K.hits.some(h=>h.cmd==='loss.set' && h.args?.key===key),key);
        lints(key+' by touch');
      }
      await run('loop.pick',{k:0}); H.engAudio(.03,0);
      await H.tick(3);
      const take=M.song.loops.find(l=>l.k===0), once=M.song.loops.find(l=>l.k===1);
      assert(take.passCount>=2 && take.firstMedia!==take.latestMedia,JSON.stringify(M.song.loops));
      assert(once.passCount===1 && once.firstMedia===once.latestMedia);
      const hashes=l=>Promise.all([l.media,l.firstMedia,l.latestMedia].map(id=>M.call('audioHash',id)));
      const expected=await hashes(take);
      assert.strictEqual(new Set(expected).size,3);
      const audioOut=M.audioOut;
      try {
        M.audioOut=async ids=>(await audioOut(ids)).filter(m=>m.id!==take.firstMedia);
        await assert.rejects(H.L.songPNG('INCOMPLETE'),/Missing loop audio/);
      } finally { M.audioOut=audioOut; }
      const disk=await H.L.songPNG('LOSS TEST');
      const back=await H.L.songFromPNG(disk), saved=back.loops.find(l=>l.k===0);
      assert(saved.firstMedia!==take.firstMedia && saved.latestMedia!==take.latestMedia);
      assert.deepStrictEqual(await hashes(saved),expected);
      assert.deepStrictEqual(window.S88Schema.validate(back),[]);
      H.eng('stop'); H.engAudio(.03,0);
      for(let k=0;k<4;k++) await run('loop.clear',{k});
      H.engAudio(.05,0); await H.tick(3);
      assert.strictEqual(A.loopOf(0).generation,0);
      A.setSong(back);
      H.frames(1); // a stale EMPTY status before the new song reaches the engine
      assert(M.song.loops?.some(l=>l.firstMedia===saved.firstMedia));
      await H.tick(4); H.engAudio(.12,0); await H.tick(4);
      const restored=A.loopOf(0);
      assert.strictEqual(restored.generation,take.passCount,JSON.stringify(restored));
      assert.strictEqual(restored.state,'STOP');
      assert.strictEqual(A.loopOf(1).generation,1);
      assert(Math.abs(restored.lfoPhase-take.passPhase)<.0001);
      assert.strictEqual(M.song.loss[0].period,-100);
      assert.strictEqual(M.song.loss[3].medium,4);
      assert.strictEqual(M.song.loss[3].rpm,780);
      assert.strictEqual(M.song.loss[3].slit,160);
      assert(A.loopOf(3).generation>0 && A.loopOf(3).copyPeak>0);
      assert.deepStrictEqual(await hashes(M.song.loops.find(l=>l.k===0)),expected);
      await run('loop.play',{k:0}); H.engAudio(3.2,0); await H.tick(3);
      const advanced=A.loopOf(0).generation;
      assert(advanced>saved.passCount,JSON.stringify(A.loopOf(0)));
      const resumed=await H.L.songFromPNG(await H.L.songPNG('PASS TWO'));
      const next=resumed.loops.find(l=>l.k===0);
      assert.strictEqual(next.passCount,advanced);
      const changed=await hashes(next);
      assert.deepStrictEqual(changed.slice(0,2),expected.slice(0,2));
      assert.notStrictEqual(changed[2],expected[2]);
      M.flush(); await H.tick(3); await run('loss.reset',{k:0}); H.engAudio(.08,0); await H.tick(3);
      assert(!M.song.loops.find(l=>l.k===0).firstMedia);
      assert.strictEqual(A.loopOf(1).generation,1);
    } finally {
      C.exec('view.lores',{on:0}); M.audioInput=input; U.looper.loss=false; U.looper.deck=undefined;
      for (let k=0;k<4;k++) await run('loop.clear',{k});
      H.eng('stop'); H.engAudio(.05,0); Doc.load(start); H.frames(2);
    }
  };
  T['looper: Loss Studio AGE on a second loop keeps the first one sounding'] = async () => {
    await H.ready;
    const start=H.V.clone(M.song), input=M.audioInput, Doc=window.S88Doc;
    // the master's peak over SECS, the engine running
    const heard=secs=>{let peak=0;H.engAudio(secs,0,220,(l,r)=>{for(let i=0;i<l.length;i++) peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));});return peak;};
    try {
      H.eng('stop'); H.engAudio(.04,0);
      M.audioInput=()=>{throw Error('A track capture requested the microphone');};
      for (const k of [0,1]) { await run('loss.send',{t:0,k,value:100}); await run('loss.grid',{k}); await run('loss.length',{k,value:4}); }
      H.engAudio(.03,0);
      for (const k of [0,1]) await run('loop.rec',{k});
      H.engAudio(.04,.7); H.engAudio(.84,.7);
      assert([0,1].every(k=>A.loopOf(k).state==='PLAY'),JSON.stringify(M.looper.loops));
      await run('loss.age',{k:0}); H.engAudio(.1,0);
      await run('loss.age',{k:1}); H.engAudio(.1,0);
      const both=heard(.5);
      assert(both>.6,'two aged loops sound together, louder than one (0.45 each): '+both);
      await run('loop.stop',{k:1}); H.engAudio(.6,0); await H.tick(3);
      assert(A.loopOf(1).state==='STOP' && A.loopOf(0).state==='PLAY',JSON.stringify(M.looper.loops));
      const alone=heard(.5);
      assert(alone>.1,'loop 1 still sounds with loop 2 stopped: '+alone);
      assert(M.song.loss[0].solo && M.song.loss[1].solo,'aging loop 2 keeps loop 1 in the solo');
    } finally {
      M.audioInput=input;
      for (let k=0;k<4;k++) await run('loop.clear',{k});
      H.eng('stop'); H.engAudio(.05,0); Doc.load(start); H.frames(2);
    }
  };
  T['looper: Loss Studio inserts on loop 2: one undo step with Recopy, saved and reloaded, heard on each copy'] = async () => {
    await H.ready;
    const start=H.V.clone(M.song), input=M.audioInput, Doc=window.S88Doc;
    try {
      H.eng('stop'); H.engAudio(.04,0);
      M.audioInput=()=>{throw Error('A track capture requested the microphone');};
      await run('loss.send',{t:0,k:1,value:100});
      assert(!M.song.loss[1].copy,'a loop starts on Freeze');
      const before=H.V.clone(M.song.loss);
      assert(C.exec('insert.add',{loss:1,type:'FILTER'}),C.whyNot('insert.add',{loss:1,type:'FILTER'}));
      assert.deepStrictEqual(M.song.loss[1].inserts.map(x=>x.type),['FILTER']);
      assert.strictEqual(M.song.loss[1].copy,2,'the first insert on a frozen loop turns Recopy on');
      assert(!M.song.loss[0].inserts,'loop 1 untouched');
      await run('insert.param',{loss:1,slot:0,k:0,value:30});
      assert.strictEqual(M.song.loss[1].inserts[0].p[0],30);
      assert(C.exec('insert.add',{loss:1,type:'DRIVE'}) && M.song.loss[1].inserts.length===2);
      assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      // saved with the song and back
      const back=await H.L.songFromPNG(await H.L.songPNG('LOSS INSERTS'));
      assert.deepStrictEqual(back.loss[1].inserts,M.song.loss[1].inserts,'the inserts saved and read back');
      assert.deepStrictEqual(window.S88Schema.validate(back),[]);
      A.setSong(back); H.frames(2);
      assert.deepStrictEqual(M.song.loss[1].inserts.map(x=>x.type),['FILTER','DRIVE'],'and loaded');
      C.exec('edit.undo'); C.exec('edit.undo');
      Doc.load(H.V.clone(start)); await run('loss.send',{t:0,k:1,value:100});
      assert(C.exec('insert.add',{loss:1,type:'FILTER'}));
      C.exec('edit.undo');
      assert.deepStrictEqual(M.song.loss,before,'one undo takes the insert and Recopy away together');
      // the engine copies through it: a loop through a high-pass loses its level pass by pass, one without does not
      for (const k of [0,1]) { await run('loss.send',{t:0,k,value:100}); await run('loss.grid',{k}); await run('loss.length',{k,value:4}); }
      await run('insert.add',{loss:1,type:'FILTER'});
      await run('insert.mode',{loss:1,slot:0,value:2}); await run('insert.param',{loss:1,slot:0,k:0,value:60}); // (a high-pass at 1.5 kHz)
      H.engAudio(.03,0);
      for (const k of [0,1]) await run('loop.rec',{k});
      H.engAudio(.04,.7); H.engAudio(.84,.7);
      for (const k of [0,1]) await run('loss.set',{k,key:'copy',value:2});
      const peaks=[];
      for (let i=0;i<8;i++) { H.engAudio(.3,0); await H.tick(2); peaks.push(M.looper.loops.slice(0,2).map(l=>+l.copyPeak.toFixed(3))); }
      assert(A.loopOf(1).generation>=3 && A.loopOf(0).generation>=3,JSON.stringify(M.looper.loops.slice(0,2)));
      const [plain,filtered]=[0,1].map(k=>peaks[peaks.length-1][k]);
      assert(filtered<plain*.7,'the copies through the high-pass lose level, the others do not: '+JSON.stringify(peaks));
    } finally {
      M.audioInput=input;
      for (let k=0;k<4;k++) await run('loop.clear',{k});
      H.eng('stop'); H.engAudio(.05,0); Doc.load(start); H.frames(2);
    }
  };
  T['looper: group capture waits for the common grid and protects existing takes'] = async () => {
    await H.ready;
    const start=H.V.clone(M.song), input=M.audioInput;
    try {
      H.eng('stop'); H.engAudio(.04,0);
      await C.exec('song.init',{}, {confirmed:true});
      M.audioInput=()=>{throw Error('Group requested the microphone');};
      H.page('looper'); U.looper.loss=true; H.frames(2);
      await run('loss.send',{k:0,t:0,value:50});
      assert(!C.can('loss.capture'));
      await run('loss.send',{k:2,t:1,value:70});
      await run('loss.grid',{k:0});
      await run('loss.length',{k:0,value:12});
      await run('loss.length',{k:2,value:16});
      H.frames(2);
      assert.equal(A.lossGroup().names,'1+3');
      assert.equal(A.lossGroup().grid,'bar');
      assert(H.hit('loss.capture')); lints('group capture');
      C.exec('view.lores',{on:1}); C.exec('lo.tab',{tab:'more'}); C.exec('lo.card',{card:'looper'}); H.frames(2);
      assert(K.hits.some(h=>h.cmd==='loss.capture'));
      lints('group capture on touch'); C.exec('view.lores',{on:0});
      H.eng('locate',[0]); H.eng('play'); H.engAudio(.14,0);
      const result=await A.splRun('loss.capture');
      assert(result.ok,result.error);
      H.engAudio(.65,0);
      const loops=()=>M.looper.loops;
      assert.deepEqual(loops().map(l=>l.state),['ARMED','EMPTY','ARMED','EMPTY']);
      assert(A.loopOf(0).armBar);
      assert(!C.can('loss.capture'));
      H.engAudio(1.5,0);
      assert.equal(A.loopOf(0).state,'REC');
      assert.equal(A.loopOf(0).frames,A.loopOf(2).frames);
      H.engAudio(1.9,0);
      assert.deepEqual(loops().map(l=>l.steps),[12,0,16,0]);
      assert.equal(A.loopCycle().period,48);
      assert.equal(M.song.loss[0].grid,4);
      await run('loss.send',{k:1,t:0,value:50});
      H.eng('loopCapture',[3]); H.engAudio(.08,0);
      assert.equal(A.loopOf(1).state,'EMPTY','a stale group cannot record a subset');
      assert.equal(A.loopOf(0).state,'PLAY');
    } finally {
      C.exec('view.lores',{on:0}); M.audioInput=input; U.looper.loss=false;
      for (let k=0;k<4;k++) await run('loop.clear',{k});
      H.eng('stop'); H.engAudio(.05,0); window.S88Doc.load(start); H.frames(2);
    }
  };
  return T;
};
