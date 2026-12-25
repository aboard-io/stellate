'use strict';
module.exports = (H,assert) => {
  const { M } = H, { S88App:A, S88C:C, S88Doc:D, S88Ops:O } = window;
  const fresh = () => {
    const s = A.INIT.song();
    s.bpm = 90;
    s.sections[0].bars = 2;
    D.load(s);
  };
  const t = 2, track = () => M.song.tracks[t];
  const play = at => {
    H.statusPatch = { transport:{ playing:true, posSteps:at, bpm:90, mode:'SONG' } };
    H.frames();
  };
  return {
    'basics: tap while playing, steady, restart and undo with a locked clip'() {
      fresh();
      const clip = { media:4, at:0, lock:1, bpm:90 };
      D.dispatch([O.set(['tracks',1,'mode'],4),O.set(['tracks',1,'clips'],[clip])]);
      D.clearHistory();
      play(4);
      const tap = ms => { H.wait(ms); C.exec('song.tapTempo'); };
      tap(0); assert.equal(M.song.bpm,90);
      tap(500); assert.equal(M.song.bpm,120);
      tap(540); tap(460); assert.equal(M.song.bpm,120);
      assert.equal(D.history.length,1);
      tap(1000); assert.equal(M.song.bpm,120);
      tap(600); assert.equal(M.song.bpm,100);
      tap(5000); assert.equal(M.song.bpm,100);
      assert.deepEqual(M.song.tracks[1].clips,[clip]);
      D.undo(); assert.equal(M.song.bpm,120);
      D.undo(); assert.equal(M.song.bpm,90);
      A.capture.learn(true);
      for (const ms of [0,100,400]) {
        H.wait(ms);
        assert(A.capture.midi(144,55,110,t));
        assert(A.capture.midi(128,55,0,t));
      }
      A.capture.learn(false);
      assert.equal(M.song.bpm,150);
      assert.equal(A.capture.recent(t),null);
    },
    'basics: stopped proposal, half, double, refuse, pedal and MPE'() {
      fresh();
      const before = M.song, old = A.mpe.lower;
      A.mpe.lower = 15;
      const midi = (a,b,c) => A.capture.midi(a,b,c,0);
      try {
        midi(145,63,94); H.wait(100); midi(225,0,80); midi(209,50,0);
        midi(177,74,93); midi(176,64,127); midi(129,63,33);
        H.wait(275); midi(176,64,0);
        for (let i = 0; i < 3; ++i) {
          H.wait(125); M.liveNoteOn(0,39,80); H.wait(375); M.liveNoteOff(0,39);
        }
      } finally { A.mpe.lower = old; }
      const keep = tempo => C.exec('track.capture',{ t:0,tempo });
      assert.deepEqual(C.exec('track.capture',{ t:0 }),{ bpm:120,first:0 });
      assert.equal(M.song,before); assert.equal(D.history.length,0);
      for (const [choice,bpm] of [['half',60],['double',240],['keep',90],['use',120]]) {
        assert(keep(choice));
        assert.equal(M.song.bpm,bpm);
        const [n,second] = M.song.tracks[0].patterns.at(-1).notes;
        assert.equal(second.n,3); assert.equal(n.v,94); assert.equal(n.rv,33);
        assert.equal(n.l,375*bpm/15000);
        assert.equal(n.x.b.at(-1),12); assert.equal(n.x.p.at(-1),50);
        assert.equal(n.x.y.at(-1),93);
        D.undo(); assert.deepEqual(M.song,before);
      }
      H.wait(301000); assert.equal(keep('use'),false);
    },
    'basics: capture finds the sound played last, and a long rest begins a new phrase'() {
      fresh();
      const hit = (n,at) => { M.liveNoteOn(at,n,90); H.wait(200); M.liveNoteOff(at,n); };
      hit(60,1); H.wait(9000);
      assert.equal(A.capture.latest(),1);
      hit(62,0); H.wait(300); hit(64,0);
      assert.equal(A.capture.latest(),0);
      assert.deepEqual(A.capture.recent(0).notes.map(n => n.key),[62,64]);
      H.wait(9000); hit(65,0);
      assert.deepEqual(A.capture.recent(0).notes.map(n => n.key),[65]);
      assert(C.exec('track.capture',{ tempo:'keep' }));
      assert.equal(M.song.tracks[0].patterns.at(-1).notes.length,1);
    },
    'basics: capture takes the last complete loop and leaves the other track alone'() {
      fresh();
      A.captureLoop = () => ({ start:16,length:16,origin:0 });
      try {
        for (const [at,n] of [[1,60],[19.25,62],[34,64]]) {
          play(at); M.liveNoteOn(t,n,78); play(at+1); M.liveNoteOff(t,n);
        }
        assert(C.exec('track.capture',{ t }));
        const notes = track().patterns.at(-1).notes;
        assert.equal(notes.length,1); assert.equal(notes[0].n,62);
        assert.equal(notes[0].s,19); assert.equal(notes[0].o,25);
        assert.equal(notes[0].l,1);
        assert.equal(M.song.tracks[1].patterns.length,1);
        D.undo(); assert.equal(track().patterns.length,1);
      } finally { delete A.captureLoop; }
    },
    async 'basics: freeze, changes to the mix, side chain, thaw and bounce a range'() {
      fresh();
      D.dispatch([O.set(['tracks',t,'inserts'],[{ type:'COMPRESSOR',key:0 }])]);
      const original = track(), old = A.printTake;
      A.printTake = async (song,i,from,to) => {
        assert.equal(i,t); assert.equal(song.tracks[i].level,100);
        assert.equal(song.tracks[i].pan,0); assert.equal(to,2);
        return from + 100;
      };
      try {
        assert(await C.exec('track.freeze',{ t }));
        assert.equal(JSON.parse(M.songForEngine()).tracks[t].clips[0].media,101);
        assert(H.L.mediaOf(M.song).includes(101));
        C.exec('track.pan',{ t,value:25 });
        assert(track().freeze && !track().freeze.stale);
        C.exec('song.bpm',{ value:120 }); assert(track().freeze.stale);
        D.undo(); assert(!track().freeze.stale);
        C.exec('track.level',{ t:0,value:50 }); assert(track().freeze.stale);
        D.undo();
        D.dispatch([O.set(['tracks',t,'inserts'],[])]);
        assert(!track().freeze);
        D.undo(); assert(track().freeze);
        assert(C.exec('track.unfreeze',{ t }));
        assert.deepEqual(track(),{ ...original,pan:25 });
        const before = M.song;
        assert(await C.exec('track.bounceInPlace',{ t,from:2,to:2 }));
        const copy = M.song.tracks[t+1];
        assert.equal(copy.mode,4); assert(track().mute);
        assert.equal(copy.clips[0].at,16); assert.equal(copy.clips[0].media,102);
        D.undo(); assert.deepEqual(M.song,before);
      } finally { A.printTake = old; }
    }
  };
};
