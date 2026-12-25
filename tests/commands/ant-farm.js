'use strict';
module.exports = (H, assert) => {
  const { S88C:C, S88Doc:doc, S88App:A, S88:M } = window;
  const { plan, policies, listen, settings } = A.ants;
  const t = 3, p = 1;
  const pattern = () => M.song.tracks[t].patterns[p];
  const played = () => JSON.parse(M.songForEngine()).tracks[t].patterns[p].notes;
  return {
    'ants: all scales, extreme pitches, odd lengths, deterministic and bounded'() {
      for (const scale of M.SCALE_NAMES) for (const preset of policies) {
        for (const len of [1,7,16,31,64,256]) {
          const song = { scale, key:11 };
          const pat = M.newPattern('A',len);
          for (let s=0; s<len; s++) {
            pat.notes.push(M.note({ s, n:(s*127)%128, l:8, v:s%127+1, o:74, r:3, p:50 }));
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
            assert(q.p === 100 && q.c === 0 && q.r === 1 && q.o === 0);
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
    'ants: the worn route repeats pitches, weights, lengths and rhythm'() {
      const a = plan(pattern(),M.song,{ seed:7, preset:'stores' });
      assert.notDeepEqual(a.notes,plan(pattern(),M.song,{ seed:8 }).notes);
      assert(a.cuts.length && a.buried.length && a.chord);
      const phrase = i => a.notes.filter(q => Math.floor(q.s/a.span) === i)
        .map(q => ({ ...q,s:q.s%a.span }));
      assert(a.phrases.some(q => q.pass === 3));
      a.phrases.forEach((q,i) => {
        if (q.pass > 1) assert.deepEqual(phrase(i),phrase(q.id));
      });
      assert(plan(pattern(),M.song,{preset:'tea'}).notes.length < a.notes.length);
    },
    'ants: the sequencer leaves the buried beat open and follows the next chord'() {
      const route = plan(pattern(),M.song,{ seed:7, preset:'stores' });
      listen(t,p,pattern(),route);
      try {
        assert(H.eng('setSong',[M.songForEngine()]));
        H.eng('transport',[{ mode:'SONG' }]);
        H.eng('locate',[0]);
        H.eng('play');
        const held = new Map();
        for (let i=0; i<65 && !held.has(17); i++) {
          const st = H.engAudio(.055,0);
          held.set(st.playStep[t],st.heldNotes[t]);
        }
        assert.deepEqual(held.get(1),[50]);
        assert.deepEqual(held.get(5),[57]);
        assert.deepEqual(held.get(9),[]);
        assert.deepEqual(held.get(13),[62]);
        assert.deepEqual(held.get(17),[47]);
      } finally {
        listen();
        H.eng('stop');
        H.eng('setSong',[M.songForEngine()]);
        H.eng('transport',[{ mode:'PATTERN' }]);
      }
    },
    async 'ants: audition, export song, Keep, undo and script agree'() {
      const old = H.clone(M.song);
      const args = { t,p,seed:318,preset:'short' };
      const r = plan(pattern(),M.song,args);
      const was = played();
      try {
        listen(t,p,pattern(),r);
        assert.deepEqual(played(),r.notes);
        assert.deepEqual(M.song,old);
        listen();
        assert.deepEqual(played(),was);
        listen(t,p,pattern(),r);
        const depth = doc.history.length;
        assert(C.exec('ants.keep',args));
        assert.equal(doc.history.length,depth+1);
        assert.deepEqual(pattern().notes,r.notes);
        assert.deepEqual(played(),r.notes);
        assert.deepEqual(pattern().lanes,old.tracks[t].patterns[p].lanes);
        assert.deepEqual(window.S88Schema.validate(M.song),[]);
        doc.undo();
        assert.deepEqual(M.song,old);
        assert.deepEqual(played(),was);
        doc.redo();
        assert.deepEqual(played(),r.notes);
        doc.undo();
      } finally { listen(); }
      const script = 'ants.keep t=3 p=1 seed=318 preset="short"';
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
