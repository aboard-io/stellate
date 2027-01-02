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
      const kept = M.song; C.exec('track.capture',{ tempo:'keep' }); assert.deepEqual(M.song,kept,'kept twice, it is there once');
    },
    'basics: capture takes the last complete loop and leaves the other track alone'() {
      fresh();
      const wasLoop = A.captureLoop; A.captureLoop = () => ({ start:16,length:16,origin:0 });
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
      } finally { A.captureLoop = wasLoop; }
    },
    'basics: a first note played early is the next time round, and a stopped song keeps the last round if it is whole'() {
      fresh();
      const wasLoop = A.captureLoop; A.captureLoop = () => ({ start:0,length:16,origin:0 });
      try {
        for (const [at,n] of [[1,60],[5,62],[15.8,64],[20,65],[24,67]]) { play(at); M.liveNoteOn(t,n,78); play(at + .5); M.liveNoteOff(t,n); }
        H.statusPatch = { transport:{ playing:false,posSteps:25,bpm:90,mode:'SONG' } }; H.frames();
        assert.deepEqual(A.capture.recent(t).notes.map(n => n.key),[64,65,67]);
        assert(C.exec('track.capture',{ t,bar:0 }));
        assert.equal(track().patterns.at(-1).notes.find(n => n.n === 64).s,0,'it is on the first beat');
      } finally { A.captureLoop = wasLoop; }
    },
    'basics: a recording is one step to take back, and one time round of it can be chosen'() {
      fresh(); D.clearHistory();
      const was = M.transport.quant, line = () => M.song.tracks[t].patterns[0].notes.map(n => [n.s,n.n]);
      A.U.track = t; A.U.roll.editCell = { k:0,t,p:0,existing:true }; A.U.page = 'notes';
      const before = line(), len = track().patterns[0].len, heard = n => { const s = O.clone(M.song); s.tracks[t].patterns[0].notes.push(M.note(n)); M.onEngineSong(s,'RECORDED'); };
      const wasLoop = A.captureLoop; A.captureLoop = () => ({ start:0,length:len,origin:0 }); M.transport.quant = 100;
      try {
        H.statusPatch = { transport:{ playing:false,posSteps:0,bpm:90,mode:'SONG' } }; H.frames();
        M.liveNoteOn(t,59,78); H.wait(90); A.takes.began(); heard({ s:0,n:59,l:1,v:78 }); play(0); M.liveNoteOff(t,59);
        for (const [at,n] of [[1,60],[3,62],[len + 1,64],[len + 3,65]]) {
          play(at); M.liveNoteOn(t,n,78); heard({ s:at % len,n,l:1,v:78 }); D.seal(); play(at + 1); M.liveNoteOff(t,n);
        }
        H.statusPatch = { transport:{ playing:false,posSteps:len + 5,bpm:90,mode:'SONG' } }; H.frames();
        assert.equal(D.history.length,1); assert.equal(A.takes.of(t,0).length,2);
        const own = () => line().filter(([,n]) => [59,60,62,64,65].includes(n)).map(x => x[1]);
        assert(C.exec('take.use',{ i:1 })); assert.deepEqual(own(),[64,65]); assert.equal(A.takes.now(t,0),1);
        assert(C.exec('take.use',{ i:0 })); assert.deepEqual(own(),[59,60,62],'the note just before the first beat is in the first');
        assert(C.exec('take.use',{})); assert.deepEqual(own().sort(),[59,60,62,64,65]);
        C.exec('note.remove',{ i:0 }); assert(!C.can('take.use',{ i:0 }),'an edit ends the choice');
        while (D.canUndo()) D.undo(); assert.deepEqual(line(),before);
      } finally { A.captureLoop = wasLoop; M.transport.quant = was; }
    },
    'basics: quantise goes to the nearest place, and half way is from how it was played'() {
      fresh(); A.U.track = t; A.U.roll.editCell = { k:0,t,p:0,existing:true }; A.U.page = 'notes';
      const at = () => track().patterns[0].notes.map(n => Math.round((n.s + (n.o || 0) / 100) * 100) / 100);
      D.dispatch([O.set(['tracks',t,'patterns',0,'notes'],[[1,80],[5,20],[8,90]].map(([s,o],i) => M.note({ s,o,n:60 + i,l:1.2 })))]);
      C.exec('sel.all'); C.exec('sel.quantize',{}); assert.deepEqual(at(),[2,5,9]);
      C.exec('sel.quantize',{ grid:2 }); assert.deepEqual(at(),[2,6,8]);
      C.exec('sel.quantize',{ grid:2,amount:50 }); assert.deepEqual(at(),[1.9,5.6,8.45]);
    },
    async 'basics: freeze, changes to the mix, side chain, thaw and bounce a range'() {
      fresh();
      assert(D.dispatch([O.set(['tracks',t,'inserts'],[{ type:'LIMITLAB',key:0 }]),O.set(['tracks',t,'shuffle'],60),O.set(['tracks',t,'groove'],20)]),D.errors.join());
      const original = track(), old = A.printTake;
      A.printTake = async (song,i,from,to) => {
        assert.equal(i,t); assert.equal(song.tracks[i].level,100);
        assert.equal(song.tracks[i].pan,0); assert.equal(to,2);
        return from + 100;
      };
      try {
        assert(await C.exec('track.freeze',{ t }));
        const frozen = JSON.parse(M.songForEngine()).tracks[t];
        assert.equal(frozen.clips[0].media,101);
        assert.deepEqual([frozen.shuffle,frozen.groove],[60,20]); // its mixer lanes keep the track's time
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
    },
    'basics: capture across repeated sections, orphan scenes, 64-scene limit, and mode-4 skip'() {
      fresh();
      // Repeat > 1 section: notes in repeat 2 must play instead of being cut off.
      D.dispatch([O.set(['sections',0,'bars'],1),O.set(['sections',0,'repeat'],2)]);
      play(20); M.liveNoteOn(t,60,90); play(22); M.liveNoteOff(t,60);
      play(34);
      assert(C.exec('track.capture',{ t }));
      assert.equal(M.song.sections[0].bars,2);
      assert.equal(M.song.sections[0].repeat,1);
      assert.equal(M.song.tracks[t].patterns.at(-1).notes[0].s,20);
      // Capture past song end must not leave an orphan scene behind.
      fresh();
      const last = { ...M.song.progs[0], id:'last' };
      D.dispatch([O.insert(['progs'],M.song.progs.length,last),O.set(['scenes',0,'prog'],last.id)]);
      const baseScenes = M.song.scenes.length;
      H.statusPatch = { transport:{ playing:false, posSteps:0, bpm:90, mode:'SONG' } };
      H.frames();
      for (let i = 0; i < 12; ++i) {
        M.liveNoteOn(t,60 + (i % 4),90); H.wait(250); M.liveNoteOff(t,60 + (i % 4)); H.wait(250);
      }
      assert(C.exec('track.capture',{ t, tempo:'keep', bar:2 }));
      assert.equal(M.song.scenes.length,baseScenes + 1);
      assert.equal(M.song.scenes.at(-1).prog,last.id);
      // At 64 scenes, capturing into an unshared section reuses its scene cleanly.
      fresh();
      const extra = [];
      for (let i = M.song.scenes.length; i < 64; ++i) {
        extra.push({ id:'s' + (i + 1), name:'S' + i, pats:Array(M.song.tracks.length).fill(-1) });
      }
      D.dispatch([O.set(['scenes'],M.song.scenes.concat(extra))]);
      assert.equal(M.song.scenes.length,64);
      M.liveNoteOn(t,64,88); H.wait(200); M.liveNoteOff(t,64);
      assert(C.exec('track.capture',{ t, tempo:'keep', bar:0 }));
      assert.equal(M.song.scenes.length,64);
      // At 64 patterns, capture refuses cleanly without corrupting the song.
      const pats = M.song.tracks[t].patterns.slice();
      while (pats.length < 64) pats.push(M.newPattern('P' + pats.length));
      D.dispatch([O.set(['tracks',t,'patterns'],pats)]);
      const fullSong = M.song;
      assert.equal(C.exec('track.capture',{ t, tempo:'keep', bar:0 }),false);
      assert.equal(M.song,fullSong);
      // latest() must skip a track converted to AUDIO (mode 4).
      fresh();
      M.liveNoteOn(1,48,90); H.wait(100); M.liveNoteOff(1,48);
      H.wait(100); M.liveNoteOn(2,60,90); H.wait(100); M.liveNoteOff(2,60);
      D.dispatch([O.set(['tracks',2,'mode'],4)]);
      assert.equal(A.capture.latest(),1);
    },
    'basics: capture loop wrap, held note across loop end, tempo map, and long bends'() {
      fresh();
      // Tempo map: bar 0 at 60 BPM, bar 1 at 180 BPM (2 bars = 32 steps).
      D.dispatch([O.set(['tempo'],[{ bar:0,bpm:60 },{ bar:1,bpm:180 }])]);
      // Pass 0 note at step 4, then full 2-bar loop wraps, Pass 1 note at step 10 (> 4!).
      play(4); M.liveNoteOn(t,60,90); H.wait(250); play(5); M.liveNoteOff(t,60);
      H.wait(5100); // > 1 full pass (bar 0 = 4s + bar 1 = 1.33s = 5.33s)
      play(10); M.liveNoteOn(t,64,90); H.wait(250); play(11); M.liveNoteOff(t,64);
      // Hold note across loop end (step 30 -> wraps to step 2 = 4 steps).
      H.wait(2500);
      play(30); M.liveNoteOn(t,67,90);
      H.wait(167 + 500); // 2 steps at 180 BPM + 2 steps at 60 BPM
      play(2); M.liveNoteOff(t,67);
      // Now in Pass 2 at step 6; Keep takes Pass 1 (notes 64 and 67, NOT Pass 0's 60).
      play(6);
      assert(C.exec('track.capture',{ t }));
      const kept = track().patterns.at(-1).notes;
      assert.deepEqual(kept.map(n => n.n),[64,67]);
      assert.equal(kept[1].s,30);
      assert.ok(Math.abs(kept[1].l - 4) < 0.05,'wrapped length should be 4 steps, got ' + kept[1].l);
      // Long note with 1000 bend & pressure updates must preserve early curve, not wipe it out.
      fresh();
      H.statusPatch = { transport:{ playing:false, posSteps:0, bpm:120, mode:'SONG' } };
      H.frames();
      const oldLow = A.mpe.lower; A.mpe.lower = 15;
      try {
        A.capture.midi(145,60,100,0);
        for (let i = 1; i <= 1000; ++i) {
          H.wait(10);
          A.capture.midi(225,0,Math.min(127,64 + Math.round(i * 63 / 1000)),0);
          A.capture.midi(209,Math.min(127,Math.round(i * 127 / 1000)),0,0);
        }
        A.capture.midi(129,60,64,0);
      } finally { A.mpe.lower = oldLow; }
      assert(C.exec('track.capture',{ t:0, tempo:'keep', bar:0 }));
      const bent = M.song.tracks[0].patterns.at(-1).notes[0];
      const times = bent.x.b.filter((_,i) => i % 2 === 0);
      const early = times.filter(x => x > 1 && x < 24);
      assert.ok(early.length >= 10,'early bend points were wiped out: ' + early.length);
      assert.ok(bent.x.p.length <= 256 && bent.x.p.at(-1) === 127);
    },
    'basics: tap tempo double-hit at 180 ms and memory cost after an hour'() {
      fresh();
      play(0);
      const tap = ms => { H.wait(ms); C.exec('song.tapTempo'); };
      tap(0); tap(500); assert.equal(M.song.bpm,120);
      tap(180); // accidental double-hit < 195 ms (faster than 300 BPM)
      tap(320); // next real beat at 1000 ms
      assert.equal(M.song.bpm,120);
      // Playing 16384 notes then resting > 5 min must not stall the next live note.
      fresh();
      for (let i = 0; i < 16384; ++i) {
        M.liveNoteOn(t,60 + (i % 12),80);
        M.liveNoteOff(t,60 + (i % 12));
        H.wait(10);
      }
      H.wait(3600000); // 1 hour later
      const t0 = performance.now();
      M.liveNoteOn(t,64,95);
      M.liveNoteOff(t,64);
      const dt = performance.now() - t0;
      assert.ok(dt < 20,'expiring 16384 old notes stalled live note by ' + dt.toFixed(1) + ' ms');
      assert.equal(A.capture.recent(t).notes.length,1);
    },
    async 'basics: freeze stays fresh across track edits, handles concurrent & failed renders, playsInto, and group solo'() {
      fresh();
      assert(D.dispatch([O.set(['tracks',t,'inserts'],[{ type:'LIMITLAB',key:3 }])]),D.errors.join());
      const old = A.printTake;
      try {
        A.printTake = async () => 201;
        assert(await C.exec('track.freeze',{ t }));
        // Adding, duplicating, moving, or deleting an unrelated track must not mark frozen track stale.
        assert(C.exec('track.add',{ mode:0 }));
        assert(!track().freeze.stale,'addTrack falsely marked frozen track stale');
        D.dispatch(window.S88Edits.duplicateTrack(M.song,t));
        assert(!track().freeze.stale,'duplicateTrack falsely marked frozen track stale');
        assert(M.song.tracks[t+1].freeze?.media === 201);
        D.dispatch(window.S88Edits.removeTrack(M.song,t+1));
        assert(!track().freeze.stale,'removeTrack of unrelated track falsely marked stale');
        // Moving the sidechain source track must not thaw the frozen track.
        D.dispatch(window.S88Edits.moveTrack(M.song,3,4));
        assert(track().freeze && !track().freeze.stale,'moving sidechain source thawed frozen track');
        // Deleting a track before a frozen track must still detect deleted sidechain source.
        assert(D.dispatch([O.set(['tracks',t,'inserts'],[{ type:'LIMITLAB',key:0 }])]),D.errors.join());
        assert(await C.exec('track.freeze',{ t }));
        D.dispatch(window.S88Edits.removeTrack(M.song,0));
        assert(!M.song.tracks[t-1].freeze,'deleting sidechain source before frozen track did not thaw');
        // Concurrent freezes on two independent tracks must both succeed; same track twice rejects 2nd.
        fresh();
        let release1, release2;
        const p1 = new Promise(r => { release1 = r; });
        const p2 = new Promise(r => { release2 = r; });
        A.printTake = async (s,i) => { await (i === 1 ? p1 : p2); return 300 + i; };
        const f1 = C.exec('track.freeze',{ t:1 });
        const f1dup = C.exec('track.freeze',{ t:1 });
        const f2 = C.exec('track.freeze',{ t:2 });
        assert.equal(await f1dup,false);
        release1(); release2();
        assert(await f1); assert(await f2);
        assert.equal(M.song.tracks[1].freeze?.media,301);
        assert.equal(M.song.tracks[2].freeze?.media,302);
        // A merged edit while rendering must reject the stale freeze.
        fresh();
        let release3;
        const p3 = new Promise(r => { release3 = r; });
        D.dispatch([O.set(['swing'],55)],{ label:'Swing', merge:'sw-1' });
        A.printTake = async () => { await p3; return 309; };
        const f3 = C.exec('track.freeze',{ t:2 });
        D.dispatch([O.set(['swing'],65)],{ label:'Swing', merge:'sw-1' });
        release3();
        assert.equal(await f3,false);
        assert(!M.song.tracks[2].freeze);
        // A failing render must return false cleanly without throwing or altering the song.
        const snap = M.song;
        A.printTake = async () => { throw new Error('worker failed'); };
        assert.equal(await C.exec('track.freeze',{ t:2 }),false);
        assert.equal(M.song,snap);
        // A bus's solo must be cleared in printSource; playsInto hand muted when target frozen.
        fresh();
        C.exec('bus.add');
        D.dispatch([O.set(['buses',0,'solo'],1),O.set(['tracks',1,'playsInto'],2)]);
        const src = A.printSource(M.song,2);
        assert.equal(src.buses[0].solo,0);
        assert.equal(src.tracks[2].out || 0,0);
        A.printTake = async () => 401;
        assert(await C.exec('track.freeze',{ t:2 }));
        assert.equal(JSON.parse(M.songForEngine()).tracks[1].mute,1);
        D.dispatch([O.set(['tracks',1,'patterns',0,'notes'],[{ s:0,n:60,l:1,v:90 }])]);
        assert(M.song.tracks[2].freeze.stale);
      } finally { A.printTake = old; }
    },
    async 'basics: tappedBpm export leak, bounce at 64 auto lanes, frozen host auto, held keep, and save/open'() {
      fresh();
      // Tap while playing, then stop: songForEngine(copy) / stopped playback must not inject synthetic tempo.
      play(0);
      H.wait(0); C.exec('song.tapTempo');
      H.wait(500); C.exec('song.tapTempo');
      assert.equal(M.song.bpm,120);
      H.statusPatch = { transport:{ playing:false, posSteps:0, bpm:120, mode:'SONG' } };
      H.frames();
      assert.equal(JSON.parse(M.songForEngine()).tempo?.length || 0,0);
      // Bounce with 64 existing automation lanes must not be refused by schema.
      fresh();
      const lanes = Array.from({ length:64 },(_,i) => ({
        id:'a' + (i + 1), name:'L' + i,
        target:{ track:i === 0 ? t : (i % 2), param:i === 0 ? 'level' : 'cutoff' },
        mode:'override', on:1, points:[{ bar:0,val:.5 },{ bar:2,val:.8 }]
      }));
      D.dispatch([O.set(['automation'],lanes)]);
      const old = A.printTake;
      A.printTake = async () => 501;
      try {
        assert(await C.exec('track.bounceInPlace',{ t }));
        assert.equal(M.song.automation.length,64);
        D.undo();
      } finally { A.printTake = old; }
      // Frozen track with host:* automation must not emit host automation events.
      fresh();
      const studio = M.hosts.defs().find(d => d.build && d.fresh && d.id !== 'rack');
      D.dispatch(M.hosts.mountOps(M.song,t,studio.id));
      const knobs = M.hosts.params(M.song,t);
      if (knobs.length) {
        D.dispatch([O.set(['automation'],[{
          id:'ah1', name:'H', target:{ track:t, param:'host:' + knobs[0].key },
          mode:'override', on:1, points:[{ bar:0,val:0 },{ bar:2,val:1 }]
        }])]);
        D.dispatch([O.set(['tracks',t,'freeze'],{ media:601 })]);
        const hAuto = M.hosts.automation(M.song,0,2,() => 0.5);
        assert.equal(hAuto.auto.length,0);
      }
      // Note still held when Keep is pressed + two tracks via zones.
      fresh();
      D.dispatch([O.set(['zones'],[
        { t:1, lo:0, hi:59, ch:0 }, { t:2, lo:60, hi:127, ch:0 }
      ])]);
      H.statusPatch = { transport:{ playing:false, posSteps:0, bpm:120, mode:'SONG' } };
      H.frames();
      M.keyIn(0,48,90); M.keyIn(0,60,95);
      H.wait(400);
      assert(C.exec('track.capture',{ t:1, tempo:'keep', bar:0 }));
      assert(C.exec('track.capture',{ t:2, tempo:'keep', bar:0 }));
      assert.ok(M.song.tracks[1].patterns.at(-1).notes[0].l >= 2.3);
      assert.ok(M.song.tracks[2].patterns.at(-1).notes[0].l >= 2.3);
      M.keyIn(0,48,0); M.keyIn(0,60,0);
      // Save/open mediaOf + remapMedia preserves frozen track media.
      D.dispatch([O.set(['tracks',t,'freeze'],{ media:707 })]);
      assert(H.L.mediaOf(M.song).includes(707));
      const copy = JSON.parse(JSON.stringify(M.song));
      H.L.remapMedia(copy,{ 707:909 });
      assert.equal(copy.tracks[t].freeze.media,909);
    }
  };
};
