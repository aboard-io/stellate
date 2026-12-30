// The looper (docs/STELLATE88.md 61; ui/os/app/looper.js) and the separate Looplab insert.
'use strict';
module.exports = (H, assert) => {
  const { M, K, U } = H, C = window.S88C, A = window.S88App;
  const T = {};
  T['looplab: command search opens the track effect without editing the song'] = () => {
    const nav = A.nav, song = M.song;
    let opened = '';
    try {
      A.nav = { open: (/** @type {string} */ id) => { opened = id; return true; } };
      for (const word of ['loop', 'looper']) {
        const hit = C.help.find(word, { most: 4 }).find((/** @type {{id:string}} */ q) => q.id === 'go.looplab');
        assert(hit, word);
        opened = '';
        C.exec(hit.id);
        assert.strictEqual(opened, 'room:looplab/in');
        assert.strictEqual(M.song, song);
      }
    } finally { A.nav = nav; }
  };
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

  T['looper: Loss Studio AGE on a second loop keeps the first one sounding'] = async () => {
    await H.ready;
    const start=H.V.clone(M.song), input=M.audioInput, Doc=window.S88Doc;
    // the master's peak over SECS, the engine running
    const heard=secs=>{let peak=0;H.engAudio(secs,0,220,(l,r)=>{for(let i=0;i<l.length;i++) peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));});return peak;};
    try {
      H.eng('stop'); H.engAudio(.04,0);
      M.audioInput=()=>{throw Error('A track capture requested the microphone');};
      // Loss taps the post-fader track (Process.cpp), not the simulated microphone.
      // Give both returns the same reference level independent of RIVER's mix trim.
      await run('track.level',{t:0,value:44});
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
      assert(alone>.35 && alone<.55,'loop 1 still sounds with loop 2 stopped: '+alone);
      assert(both>alone*1.5, 'both vs one: '+both+' vs '+alone);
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
      // Legacy FILTER and DRIVE were retired for Labs; test with FILTERLAB and FUZZLAB.
      assert(C.exec('insert.add',{loss:1,type:'FILTERLAB'}),C.whyNot('insert.add',{loss:1,type:'FILTERLAB'}));
      assert.deepStrictEqual(M.song.loss[1].inserts.map(x=>x.type),['FILTERLAB']);
      assert.strictEqual(M.song.loss[1].copy,2,'the first insert on a frozen loop turns Recopy on');
      assert(!M.song.loss[0].inserts,'loop 1 untouched');
      await run('insert.param',{loss:1,slot:0,k:0,value:30});
      assert.strictEqual(M.song.loss[1].inserts[0].p[0],30);
      assert(C.exec('insert.add',{loss:1,type:'FUZZLAB'}) && M.song.loss[1].inserts.length===2);
      assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      // saved with the song and back
      const back=await H.L.songFromPNG(await H.L.songPNG('LOSS INSERTS'));
      assert.deepStrictEqual(back.loss[1].inserts,M.song.loss[1].inserts,'the inserts saved and read back');
      assert.deepStrictEqual(window.S88Schema.validate(back),[]);
      A.setSong(back); H.frames(2);
      assert.deepStrictEqual(M.song.loss[1].inserts.map(x=>x.type),['FILTERLAB','FUZZLAB'],'and loaded');
      C.exec('edit.undo'); C.exec('edit.undo');
      Doc.load(H.V.clone(start)); await run('loss.send',{t:0,k:1,value:100});
      assert(C.exec('insert.add',{loss:1,type:'FILTERLAB'}));
      C.exec('edit.undo');
      assert.deepStrictEqual(M.song.loss,before,'one undo takes the insert and Recopy away together');
      // the engine copies through it: a loop through a high-pass loses its level pass by pass, one without does not
      for (const k of [0,1]) { await run('loss.send',{t:0,k,value:100}); await run('loss.grid',{k}); await run('loss.length',{k,value:4}); }
      await run('insert.add',{loss:1,type:'FILTERLAB'});
      await run('insert.param',{loss:1,slot:0,k:9,value:42}); await run('insert.param',{loss:1,slot:0,k:0,value:65}); // (FILTERLAB High 24 at ~1.8 kHz)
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
  return T;
};
