// THE STUDIOS on the screen (docs/ROADMAP.md 1b; ui/os/app/studios.js): the cards' menu on DESIGN, a tool opened as a
// design of yours and put on the track, a piece opened in SCRIPT and run; and THE TAPE STUDIO's razor blade on the
// AUDIO page in both modes (a sample to tape, the cut, the splice, its angle), against the real engine's takes. What
// each tool sounds like is tests/studios.test.mjs.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, A = window.S88App, Doc = window.S88Doc, S = window.S88Schema;
  const T = {};
  T['studios: tempo tape spaces all four heads at the song clock and keeps shared designs intact'] = async () => {
    const saved=V.clone(M.song),design={...U.design},track=U.track;
    try {
      await C.exec('song.init',{},{confirmed:true});
      C.exec('studio.put',{t:0,name:'TAPE LOOP'});
      C.exec('insert.add',{t:1,type:'USER'});
      const tape=()=>A.inserts(M.song.tracks[0])[0];
      const old=tape().prog;
      assert.equal(A.inserts(M.song.tracks[1])[0].prog,old);
      const result=await A.splRun('insert.duration track=0 slot=0 value=16');
      assert(result.ok,result.error);
      assert.notEqual(tape().prog,old);
      assert.equal(A.tapeDuration({t:1,slot:0}),0);
      assert.equal(A.tapeDuration({t:0,slot:0}),16);
      const chip=M.song.micro[tape().prog];
      assert.equal(chip.error,undefined);
      const sr=12000;
      for (const bpm of [80,120,160]) {
        const gap=60*sr/bpm, input=new Float32Array(gap*4+10); input[0]=1;
        const out=window.S88Micro.machine(chip,sr).run(input,input,[tape().p[0],0,100,100],bpm,0,0);
        for (let head=1;head<=4;head++) {
          const ch=head%2?out.L:out.R, at=head*gap;
          assert(ch.slice(at-2,at+3).some(x=>x>.3),'head '+head+' at '+bpm);
        }
      }
      C.exec('insert.duration',{t:0,slot:0,value:6});
      assert.equal(A.tapeDuration({t:0,slot:0}),6);
      assert.equal(M.song.micro.length,2);
      C.exec('insert.duration',{t:0,slot:0,value:0});
      assert.equal(A.tapeDuration({t:0,slot:0}),0);
      V.undo();assert.equal(A.tapeDuration({t:0,slot:0}),6);
      assert.deepStrictEqual(S.validate(M.song),[]);
    } finally {V.setSong(saved);V.selectTrack(track);Object.assign(U.design,design);}
  };
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const settle = async () => { for (let i = 0; i < 12; ++i) await Promise.resolve(); await H.tick(3); H.frames(1); };

  T['studios: trying the same tool again reuses only a free unchanged design'] = async () => {
    const start=V.clone(M.song),track=U.track,design={...U.design};
    try {
      await C.exec('song.init',{},{confirmed:true});
      const put=t=>C.exec('studio.put',{name:'TAPE LOOP',t});
      const slot=t=>A.inserts(M.song.tracks[t])[0]?.prog;
      put(1);put(1);put(1);
      assert.equal(M.song.micro.length,1,'a repeated audition needs one design');
      assert.equal(slot(1),0);
      put(2);assert.equal(slot(2),1,'two tracks stay independently editable');
      put(1);put(2);
      H.write(s=>{ s.micro[0].defaults[0]=12; });
      put(1);assert.equal(slot(1),1,'leave a custom design alone');
      put(1);
      const s=V.clone(M.song);
      while(s.micro.length<64) s.micro.push({...s.micro[0],name:'OTHER '+s.micro.length});
      V.setSong(s);
      const args={name:'TAPE LOOP',t:1};
      assert(C.can('studio.put',args));
      put(1);assert.equal(slot(1),1);
      assert.equal(M.song.micro.length,64);
      assert(!C.can('studio.put',{...args,t:2}));
      V.undo();assert.equal(slot(1),undefined);
      V.redo();assert.equal(slot(1),1);
      assert.equal(M.song.micro[0].defaults[0],12);
    } finally {V.setSong(start); V.selectTrack(track); Object.assign(U.design,design);}
  };

  T['studios: a script gives a track the Drone Lab, keeps two sounds and sets off from one to the other'] = async () => {
    const start=V.clone(M.song);
    try {
      await C.exec('song.init',{},{confirmed:true});
      const r=await A.splRun(['track.studio track=0 id="drone" preset="BRONZE SHADOW"','track.knob track=0 key="travel.store" value=1','track.knob track=0 key="v1.level" value=20','track.knob track=0 key="travel.store" value=2','track.knob track=0 key="weight" value=8','track.knob track=0 key="travel.time" value=600','track.knob track=0 key="travel.to" value=1'].join('\n'));
      assert(r.ok,r.error); const s=M.song.tracks[0].host.state;
      assert.equal(s.travel.to,'A'); assert.equal(s.travel.secs,600); assert.equal(s.weight,8); assert.equal(s.travel.from.voices[0].level,20); assert.notEqual(s.voices[0].level,20);
      assert(!C.can('track.knob',{t:0,key:'nothing',value:1})); assert(!C.can('track.knob',{t:1,key:'level',value:1})); assert(!C.can('track.studio',{t:0,id:'nothing'}));
    } finally {V.setSong(start);}
  };

  return T;
};
