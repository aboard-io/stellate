'use strict';
module.exports = (H, assert) => {
  const { S88C:C, S88Doc:doc, S88App:A, S88:M } = window;
  const { plan, policies, listen, settings } = A.ants;
  const t = 3, p = 1;
  const pattern = () => M.song.tracks[t].patterns[p];
  return {
    'ants: all scales, extreme pitches, odd lengths, deterministic and bounded'() {
      for (const scale of M.SCALE_NAMES) for (const preset of policies) {
        for (const len of [1,7,16,31,64,256]) {
          const song = { scale, key:11 };
          const pat = M.newPattern('A',len);
          for (let s=0; s<len; s++) {
            pat.notes.push(M.note({ s, n:(s*127)%128, l:1, v:s%127+1, o:24, r:3, p:50 }));
          }
          const original = JSON.stringify(pat);
          const options = { preset, seed:65535 };
          const r = plan(pat,song,options);
          assert.deepEqual(r,plan(pat,song,options));
          assert.equal(JSON.stringify(pat),original);
          assert.equal(r.notes[0].s,0);
          assert(new Set(r.notes.map(q => q.n)).size <= 5);
          let end = 0;
          for (const q of r.notes) {
            assert(q.n >= 0 && q.n <= 127 && M.inScale(q.n,song));
            assert(Number.isInteger(q.s) && q.s >= end && q.l > 0);
            assert(q.p === 50 && q.c === 0 && q.r === 3 && q.o === 24);
            assert(!r.buried.some(s => s >= q.s && s < q.s+q.l));
            end = q.s+q.l;
            assert(end <= len);
          }
        }
      }
    },
    'ants: sparse quarter notes get a quieter second helping on the grid'() {
      const pat = M.pattern('A',16,[[0,62],[4,64],[8,67],[12,64]]);
      const a = plan(pat,M.song,{ seed:7, preset:'stores' });
      const b = plan(pat,M.song,{ seed:8, preset:'stores' });
      assert.notDeepEqual(a.notes,b.notes);
      const extra = a.notes.find(q => q.s%4);
      assert.equal(extra.s%4,2);
      assert(extra.v < 100);
      assert.equal(extra.n,a.notes.find(q => q.s === extra.s-2).n);
      assert.equal(plan(M.newPattern('B'),M.song),null);
    },
    'ants: a chord travels intact with slides, ties, words and its lane'() {
      const pat = M.pattern('A',48,[[0,62,3],[0,65,2],[0,69,3],[3,64,2],[8,67,1],
        [16,62,3],[30,65,4],[36,64,2]]);
      const fields = { p:75,c:1,r:2,o:-8,x:{ b:[0,2],p:[0,20],y:[0,64] },
        f:4,rv:96,w:'a',ph:'AA',cl:20,a:1 };
      Object.assign(pat.notes[1],fields);
      pat.notes[3].g = 1;
      pat.lanes.push({ dst:'LEVEL',vals:Array.from({ length:48 },(_,i) => i),on:1 });
      const r = plan(pat,M.song,{ preset:'short' });
      assert.deepEqual(r.notes.slice(0,4),pat.notes.slice(0,4));
      assert.equal(r.notes.find(q => q.s === 30).l,4);
      const loop = { ...pat,len:32,notes:pat.notes.slice(0,6) };
      loop.lanes = [{ ...pat.lanes[0],vals:pat.lanes[0].vals.slice(0,32) }];
      const moved = plan(loop,M.song,{ preset:'short' });
      assert.equal(moved.phrases[1].pass,2);
      assert.equal(moved.notes.filter(q => q.s === 16).length,3);
      assert.deepEqual(moved.notes.find(q => q.s === 16 && q.w),{ ...pat.notes[1],s:16 });
      assert.equal(moved.notes.find(q => q.s === 19).g,1);
      assert.deepEqual(moved.lanes[0].vals.slice(16),loop.lanes[0].vals.slice(0,16));
      assert.equal(loop.lanes[0].vals[16],16);
      const path = ['tracks',t,'patterns',p];
      assert(doc.dispatch([S88Ops.set(path,loop)]));
      const args = { t,p,preset:'short' };
      assert(C.exec('ants.keep',args));
      assert.deepEqual(pattern().notes,moved.notes);
      assert.deepEqual(pattern().lanes,moved.lanes);
      doc.undo();
      assert.deepEqual(pattern(),loop);
      doc.undo();
    },
    'ants: returns start on bars in 3/4, 5/4 and both triplet divisions'() {
      for (const [num,div,beat] of [[3,1,4],[5,1,4],[4,3,3],[3,4,6],[5,0,2]]) {
        const span = num*beat;
        const pat = M.pattern('A',span*3,[[0,62],[beat,64],[span,67],[2*span,69]]);
        const tr = { div,patterns:[pat] };
        const song = { ...M.song,meter:{ num,den:4 },tracks:[tr] };
        const r = plan(pat,song,{ t:0,preset:'stores' });
        assert.equal(r.span,span);
        assert.equal(r.phrases[2].pass,2);
        assert(r.notes.some(q => q.s === 2*span));
        assert(r.notes.some(q => q.s%beat === Math.ceil(beat/2)));
        assert(r.notes.every(q => Number.isInteger(q.s)));
      }
    },
    'ants: River hook comes home once with a changed middle and a cadence'() {
      const hook = M.song.tracks[5].patterns[0];
      const a = plan(hook,M.song,{ seed:7,preset:'stores' });
      assert.notDeepEqual(a.notes,plan(hook,M.song,{ seed:8 }).notes);
      const phrase = i => a.notes.filter(q => Math.floor(q.s/a.span) === i);
      assert.equal(a.phrases.filter(q => q.pass > 1).length,1);
      const first = phrase(0), last = phrase(1);
      assert.equal(first[0].n,last[0].n);
      const passing = last.find(q => !first.some(x => x.s+a.span === q.s));
      assert(passing && passing.v < 100);
      assert(first.every(q => last.some(x => q.s+a.span === x.s)));
      assert(passing.n > last.at(-3).n && passing.n < last.at(-1).n);
      assert.notDeepEqual(first.slice(1,-1).map(q => q.n),last.slice(1,-1).map(q => q.n));
      assert.equal(last.at(-1).n%12,M.song.key);
      assert(plan(hook,M.song,{ preset:'tea' }).notes.length < a.notes.length);
    },
    'ants: the sequencer holds the whole plank through the bar'() {
      const route = plan(pattern(),M.song,{ seed:7, preset:'stores' });
      listen(t,p,pattern(),route);
      try {
        M.resendSong();
        M.flush();
        assert(H.eng('setSong',[H.calls.findLast(([k]) => k === 'setSong')[1]]));
        H.eng('transport',[{ mode:'SONG' }]);
        H.eng('locate',[0]);
        H.eng('play');
        const held = new Map();
        for (let i=0; i<65 && !held.has(17); i++) {
          const st = H.engAudio(.055,0);
          held.set(st.playStep[t],st.heldNotes[t]);
        }
        for (const step of [1,5,9,13,17])
          assert.deepEqual(held.get(step),[50,57,62]);
      } finally {
        listen();
        H.eng('stop');
        H.eng('setSong',[M.songForEngine()]);
        H.eng('transport',[{ mode:'PATTERN' }]);
      }
    },
    async 'ants: audition, export song, Keep, undo and script agree'() {
      const old = H.clone(M.song);
      const t = 5, p = 0;
      const pattern = () => M.song.tracks[t].patterns[p];
      const played = () => JSON.parse(M.songForEngine()).tracks[t].patterns[p].notes;
      const args = { t,p,seed:318,preset:'short' };
      const r = plan(pattern(),M.song,args);
      const was = played();
      try {
        listen(t,p,pattern(),r);
        assert.deepEqual(played(),was);
        assert.deepEqual(M.song,old);
        listen();
        assert.deepEqual(played(),was);
        listen(t,p,pattern(),r);
        const depth = doc.history.length;
        assert(C.exec('ants.keep',args));
        assert.equal(doc.history.length,depth+1);
        assert.deepEqual(pattern().notes,r.notes);
        assert.deepEqual(played(),r.notes);
        assert.deepEqual(pattern().lanes,r.lanes);
        assert.deepEqual(window.S88Schema.validate(M.song),[]);
        doc.undo();
        assert.deepEqual(M.song,old);
        assert.deepEqual(played(),was);
        doc.redo();
        assert.deepEqual(played(),r.notes);
        doc.undo();
      } finally { listen(); }
      const script = 'ants.keep track=5 pattern=0 seed=318 preset="short"';
      assert((await window.S88Spl.run(script,A.splHost)).ok);
      assert.deepEqual(played(),r.notes);
      doc.undo();
      assert.deepEqual(M.song,old);
    },
    'ants: options are undoable and bad arguments leave the score alone'() {
      const was = H.clone(M.song);
      const old = settings(M.song);
      assert(C.exec('ants.plan',{ seed:65535,preset:'tea' }));
      assert(C.exec('ants.plan',{}));
      assert.deepEqual(settings(M.song),{ seed:0,preset:'tea' });
      doc.undo();
      assert.equal(settings(M.song).seed,65535);
      doc.undo();
      assert.deepEqual(settings(M.song),old);
      for (const args of [{t:0},{t:8},{t:99},{p:99},{p:-1},{t:1,p:0},{t:4,p:0}])
        assert(!C.can('ants.keep',{ t,p,...args }));
      for (const args of [{seed:-1},{seed:65536},{seed:.4},{preset:'constructor'}]) {
        assert(!C.can('ants.plan',args));
        assert(!C.can('ants.keep',{ t,p,...args }));
      }
      assert.deepEqual(M.song,was);
    },
  };
};
