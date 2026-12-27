'use strict';
module.exports = (H, assert) => {
  const { S88C:C, S88Doc:doc, S88App:A, S88:M, S88Ops:O } = window;
  const X = A.mishear, t = 5, p = 0;
  const hook = () => M.song.tracks[t].patterns[p];
  const names = row => row.map(q => q.s+M.noteName(q.n)).join(' ');
  const only = (who,pat,song = M.song,seed = 7,more = {}) =>
    X.pass(pat,song,{ line:who,seed,...more }).players[0];
  const degree = n => Array.from({ length:128 },(_,i) => i)
    .filter(i => M.inScale(i,M.song)).indexOf(n);
  const tune = (len,...notes) => M.pattern('A',len,notes);
  return {
    'bad translator: bass moves, the soprano breathes and chords ring'() {
      function trip(file,t) {
        const song = require('../../ui/songs/'+file+'.json');
        const pat = song.tracks[t].patterns[0];
        return X.pass(pat,song,{ t,seed:7,line:'usual' }).players;
      }
      const bass = trip('acid-jam',1);
      assert.equal(names(bass[3].loads),'0D2 4F2 8D2 12F2');
      assert.equal(names(bass[4].loads),'0D2 4F2 8Bb1 12C2');
      const voice = trip('choir',0);
      assert.deepEqual(voice[3].notes.map(q => q.w),voice[2].notes.map(q => q.w));
      assert.equal(names(voice[4].loads),'4A4 12F4 16G4 36A4 44F4 48F4');
      const chords = trip('fifty-hertz',2);
      assert(chords.every(q => q.loads.length === 8));
      const chord = q => q.voices.map(v => M.noteName(v.n)).join(' ');
      assert.deepEqual(chords[4].loads.map(chord),[
        'G3 C4 E4','G3 C4 E4','G3 B3 D4','G3 B3 D4',
        'G3 C4 E4','G3 C4 E4','G3 B3 D4','A3 C4 E4',
      ]);
      assert(trip('river',3).every(q => q.loads.length === 2));
    },
    'bad translator: River goes down the line'() {
      const r = X.pass(hook(),M.song,{ line:'usual',seed:7 });
      assert.deepEqual([r.written,...r.players.map(q => q.loads)].map(names),[
        '0D5 3C5 4A4 10G4 12A4 16D5 18E5 20F5 28E5 30D5',
        '0D5 3C5 4B4 10A4 12B4 16C5 18D5 20E5 28D5 30C5',
        '4D5 7C5 8B4 14A4 16B4 20C5 22D5 24E5 30C5',
        '0B4 4C5 6D5 8E5 14C5 16B4 20C5 22D5 24E5 30C5',
        '0B4 4C5 8E5 12C5 16B4 20C5 24E5 28C5',
        '0B4 4C5 8C5 12D5 16B4 20C5 24C5 28D5',
      ]);
    },
    'bad translator: Mrs Pell never leaps, and goes the way she was told'() {
      const heard = X.pass(hook(),M.song,{ line:'pell' }).written;
      const { loads,left } = only('pell',hook());
      assert.equal(left.length,0);
      loads.slice(1).forEach((q,i) => {
        assert.equal(q.s,heard[i+1].s);
        assert.equal(degree(q.n)-degree(loads[i].n),Math.sign(heard[i+1].n-heard[i].n));
      });
    },
    'bad translator: Mr Moss is a beat late, catches up, and what was in the way is out'() {
      for (let seed = 0; seed < 20; seed++) {
        const { loads,left } = only('moss',hook(),M.song,seed);
        const late = loads.filter(q => q.new), back = loads.filter(q => !q.new);
        assert(late.length && back.length && left.length);
        assert(late.every(q => q.s === q.from+4 && q.n === q.was));
        assert.equal(loads.at(-1).s,30);
        assert(late.at(-1).s < back[0].s);
        assert.equal(loads.length+left.length,hook().notes.length);
      }
    },
    'bad translator: Mrs Abbott has the end, and only the end'() {
      const { loads } = only('abbott',hook());
      const half = i => loads.filter(q => q.s >= 16*i && q.s < 16*i+16)
        .map(q => [q.s-16*i,q.n]);
      assert.deepEqual(half(0),half(1));
      assert.deepEqual(half(1),hook().notes.filter(q => q.s >= 16).map(q => [q.s-16,q.n]));
    },
    'bad translator: Miss Fitch counts three in four, and is right in three'() {
      for (let seed = 0; seed < 12; seed++) {
        const { loads } = only('fitch',hook(),M.song,seed);
        assert(loads.every(q => q.s%4 === 0));
        const loud = loads.filter(q => q.v > 100).map(q => q.s);
        assert.deepEqual(loud,[0,12,24]);
      }
      const waltz = { ...M.song,meter:{ num:3,den:4 } };
      const pat = tune(24,[0,62,3],[4,69],[8,65,2],[12,74,4],[20,72,4]);
      const q = only('fitch',pat,waltz);
      assert(q.loads.every(x => !x.new) && !q.left.length);
      assert.deepEqual(q.notes,pat.notes);
    },
    'bad translator: Colin brings every bar home by step and holds it there'() {
      for (let seed = 0; seed < 8; seed++) {
        const { loads } = only('colin',hook(),M.song,seed);
        for (const bar of [0,1]) {
          const row = loads.filter(q => Math.floor(q.s/16) === bar);
          const last = row.at(-1);
          assert.equal(last.n%12,M.song.key);
          assert.equal(last.s+last.l,bar*16+16);
          assert.equal(Math.abs(degree(row.at(-2).n)-degree(last.n)),1);
        }
      }
    },
    'bad translator: in scale, in time and in the pattern, for every scale, meter and division'() {
      const meters = [[4,4],[3,4],[5,4],[7,8],[6,8]];
      for (const [i,scale] of M.SCALE_NAMES.entries()) for (const div of [0,1,2,3,4]) {
        const [num,den] = meters[(i+div)%5];
        for (const len of [1,7,16,30,96,256]) {
          const song = { scale,key:(i*5)%12,meter:{ num,den } }, pat = M.newPattern('A',len);
          for (let s = 0; s < len; s += 1+(s+i)%3)
            pat.notes.push(M.note({ s,n:(s*37+i)%128,l:1+s%2,v:s%127+1,r:3,p:50 }));
          const was = JSON.stringify(pat), args = { line:'usual',seed:i*77+div,div };
          const r = X.pass(pat,song,args);
          assert.deepEqual(r,X.pass(pat,song,args));
          assert.equal(JSON.stringify(pat),was);
          for (const { loads,notes } of r.players) {
            assert(loads.length && notes.length);
            assert.equal(new Set(loads.map(q => q.s)).size,loads.length);
            for (const q of notes) {
              assert(Number.isInteger(q.s) && q.s >= 0 && q.s < len && q.l > 0);
              assert(q.n >= 0 && q.n < 128 && M.inScale(q.n,song));
              assert(q.v > 0 && q.v < 128 && q.r === 3 && q.p === 50);
            }
          }
        }
      }
    },
    'bad translator: late by a beat of the meter, home at the bars of 3/4, 5/4 and triplets'() {
      for (const [num,div,beat] of [[3,1,4],[5,1,4],[4,3,3],[3,4,6],[5,0,2]]) {
        const span = num*beat, song = { ...M.song,meter:{ num,den:4 } };
        const notes = Array.from({ length:4*num },(_,i) => [i*beat,62+(i%3)*2,1]);
        const pat = tune(4*span,...notes);
        const moss = only('moss',pat,song,3,{ div });
        assert(moss.loads.some(q => q.s === q.from+beat));
        assert(moss.loads.some(q => q.s === 2*span+beat));
        const home = only('colin',pat,song,3,{ div }).loads.filter(q => q.s%span === span-beat);
        assert.equal(home.length,4);
        assert(home.every(q => q.n%12 === 2));
      }
    },
    'bad translator: a chord moves together and a note keeps all it had'() {
      const pat = tune(32,[0,62,3],[0,65,2],[0,69,3],[4,74,4],[8,62,2],[16,67,2],[20,65,2],[24,69,2]);
      const more = { p:75,c:1,r:2,o:-8,x:{ b:[0,2],p:[0,20],y:[0,64] },f:4,rv:96,w:'a',ph:'AA',cl:20,a:1,g:1 };
      Object.assign(pat.notes[4],more);
      pat.lanes.push({ dst:'LEVEL',vals:Array.from({ length:32 },(_,i) => i),on:1 });
      const late = only('moss',pat);
      assert.deepEqual(late.notes.slice(0,3).map(q => [q.s,q.n,q.l]),[[4,62,3],[4,65,2],[4,69,3]]);
      const kept = late.notes.find(q => q.w);
      assert.deepEqual(kept,{ ...pat.notes[4],s:12 });
      assert.deepEqual(late.lanes[0].vals.slice(4,16),pat.lanes[0].vals.slice(0,12));
      assert.deepEqual(pat.lanes[0].vals.slice(0,5),[0,1,2,3,4]);
      const chord = tune(32,[0,62,3],[0,65,3],[0,69,3],[8,74,3],[8,77,3],[8,81,3]);
      const step = only('pell',chord).notes.slice(3).map(q => degree(q.n));
      const heard = chord.notes.slice(0,3).map(q => degree(q.n));
      assert.deepEqual(step,heard.map(n => n+1));
    },
    'bad translator: one note, pickup, offsets, slides and held lane values'() {
      const pat = tune(16,[4,62,5]);
      const fields = { o:-12,p:76,g:1,r:3,w:'go',ph:'G OW',x:{ b:[0,3] } };
      Object.assign(pat.notes[0],fields);
      for (const { notes } of X.pass(pat,M.song).players) {
        assert(notes.length);
        for (const note of notes) {
          for (const k in fields) assert.deepEqual(note[k],fields[k]);
          assert(note.l > 1);
        }
      }
      const pickup = tune(32,[26,62,2],[28,65,2],[30,69,2]);
      assert.deepEqual(only('moss',pickup).notes,pickup.notes);
      const vals = [10,-1,22,-1,33,-1,-1,-1];
      const lanes = [{ vals,handles:[0,2,4] },{ steps:2,vals:[50,70] }];
      const [lane,cycle] = A.audition.lanesOf({ len:8,lanes },[0,1,0,1,2,5,6,7]);
      assert.deepEqual(lane.vals,[10,-1,10,-1,22,33,-1,-1]);
      assert.deepEqual(lane.handles,[0,2,4]);
      assert.deepEqual(cycle,lanes[1]);
    },
    'bad translator: the order matters, and nobody listens differently for standing elsewhere'() {
      const end = line => names(X.pass(hook(),M.song,{ line,seed:7 }).players.at(-1).loads);
      assert.notEqual(end('pell fitch'),end('fitch pell'));
      const r = X.pass(hook(),M.song,{ line:'pell moss',seed:7 });
      const heard = { ...hook(),notes:r.players[0].notes,lanes:r.players[0].lanes };
      assert.deepEqual(only('moss',heard).notes,r.players[1].notes);
      assert.notEqual(names(only('moss',hook(),M.song,7).loads),names(only('moss',hook(),M.song,8).loads));
    },
    'bad translator: the engine plays the line in turn, a round, one, and the page'() {
      const n = M.song.tracks.length, pat = hook(), started = H.clone(M.song);
      const hear = (how,who,secs) => {
        const r = X.pass(pat,M.song,{ t,how,line:'usual',seed:7 });
        X.listen(t,p,pat,r,who);
        H.engAudio(.001,0);
        H.eng('stop');
        M.resendSong();
        M.flush();
        assert(H.eng('setSong',[H.calls.findLast(([k]) => k === 'setSong')[1]]));
        H.eng('transport',[{ mode:'SONG' }]);
        H.eng('locate',[0]);
        H.eng('play');
        const got = Array.from({ length:who == null ? 5 : 1 },() => new Map());
        for (let i = 0; i < secs*20; i++) {
          const st = H.engAudio(.05,0);
          assert.equal(st.heldNotes[t].length,0);
          assert.equal(st.cur[t],0);
          got.forEach((m,k) => {
            const x = st.playPass[n+k]*32+st.playStep[n+k];
            const cycle = X.timing(r).passes*r.len;
            const at = who == null ? X.whereIs(r,k,x%cycle) : x%r.len;
            const q = st.heldNotes[n+k]?.[0];
            // (a note let go on the last step can still be in the report)
            if (q != null && at != null) m.set(at,q);
            else if (q != null) assert(x%32 < 2,JSON.stringify({ how,k,x,q,at }));
          });
        }
        H.eng('stop');
        return { got,r };
      };
      try {
        for (const [how,secs] of [['turn',23],['round',18]]) {
          const { got,r } = hear(how,null,secs);
          r.players.forEach((q,k) => {
            const on = q.loads.filter(x => got[k].get(x.s) === x.n);
            assert(on.length >= q.loads.length-1,how+' '+q.who+' '+names(on));
          });
        }
        const { got:[one],r } = hear('turn','colin',5);
        assert(r.players[4].loads.filter(q => one.get(q.s) === q.n).length > 6);
        const { got:[page] } = hear('turn','written',5);
        assert.equal(page.get(20),77);
        assert.deepEqual(M.song,started);
      } finally {
        X.listen();
        H.eng('stop');
        H.eng('setSong',[M.songForEngine()]);
        H.eng('transport',[{ mode:'PATTERN' }]);
      }
    },
    'bad translator: a full song hears the line on its own track'() {
      const pat = hook(), r = X.pass(pat,M.song,{ t,line:'usual',seed:7 });
      const s = { ...M.song,limits:{ tracks:M.song.tracks.length+2 } };
      const heard = X.perform(s,t,p,r,null);
      assert.equal(heard.tracks.length,s.tracks.length);
      assert.equal(X.first(s,r,null,t),t);
      const { subs:[u] } = heard.tracks[t].patterns[p];
      assert.deepEqual(u.vars.map(v => v.notes),r.players.map(q => q.notes));
      assert.equal(X.first(s,r,'colin',t),s.tracks.length);
      const wide = X.perform(M.song,t,p,r,null).tracks.slice(-5).map(q => q.pan);
      assert.deepEqual(wide,[-70,-35,0,35,70]);
      const errs = window.S88Schema.validate(X.perform(M.song,t,p,r,null));
      assert.deepEqual(errs,[]);
    },
    'bad translator: five spare tracks, four or none, even in a resting scene'() {
      const song = H.clone(M.song);
      const pat = song.tracks[t].patterns[1];
      const r = X.pass(pat,song,{ t });
      for (const sc of song.scenes) sc.pats[t] = -1;
      try {
        for (const spare of [5,4,0]) {
          const n = M.MAX_TRACKS-spare;
          while (song.tracks.length < n) song.tracks.push(H.clone(song.tracks[0]));
          const heard = X.perform(song,t,1,r,null);
          const first = X.first(song,r,null,t);
          assert.equal(first,spare === 5 ? n : t);
          assert.equal(heard.tracks.length,spare === 5 ? n+5 : n);
          assert(heard.scenes.every(sc => sc.pats[first] === (first === t ? 1 : 0)));
          assert(song.scenes.every(sc => sc.pats[t] === -1));
          assert.deepEqual(window.S88Schema.validate(heard),[]);
          assert(H.eng('setSong',[M.songForEngine(heard)]));
          H.eng('transport',[{ mode:'SONG' }]);
          H.eng('locate',[0]);
          H.eng('play');
          const st = H.engAudio(.03,0);
          assert.equal(st.tracks,heard.tracks.length);
          assert.equal(st.cur[first],first === t ? 1 : 0);
          H.eng('stop');
        }
      } finally {
        H.eng('stop');
        H.eng('setSong',[M.songForEngine()]);
        H.eng('transport',[{ mode:'PATTERN' }]);
      }
    },
    'bad translator: status, undo, crash and lost track leave no preview behind'() {
      const start = () => {
        X.listen(t,p,hook(),X.pass(hook(),M.song,{ t }));
        M.flush();
        assert(M.previewing('mishear'));
      };
      const cur = M.song.tracks[t].cur;
      try {
        assert(C.exec('mishear.again',{ seed:21 }));
        start();
        H.statusCur = M.song.tracks.map(tr => tr.cur);
        H.statusCur[t] = 1;
        H.frames();
        assert.equal(M.song.tracks[t].cur,cur);
        H.statusCur = undefined;
        doc.undo();
        assert(!M.previewing());
        for (const event of ['error','unhandledrejection','pagehide']) {
          start();
          H.winH[event]({});
          assert(!M.previewing());
          assert.equal(H.calls.findLast(([k]) => k === 'setSong')[1],M.songForEngine());
        }
        start();
        const other = { ...M.song };
        assert.equal(M.previewPattern(other),other);
        doc.dispatch(S88Edits.removeTrack(M.song,t));
        assert(!M.previewing());
      } finally {
        H.statusCur = undefined;
        M.stopPreview();
      }
    },
    'bad translator: what is tried reaches no save, and two rooms cannot both try'() {
      const was = H.clone(M.song), depth = doc.history.length;
      const r = X.pass(hook(),M.song,{ t });
      try {
        X.listen(t,p,hook(),r,null);
        assert(M.previewing('mishear') && !M.previewing('ants'));
        assert.equal(M.previewPattern(M.song).tracks.length,was.tracks.length+5);
        assert.deepEqual(JSON.parse(M.songForEngine()).tracks.length,was.tracks.length);
        A.ants.listen();
        assert(M.previewing('mishear'));
        A.ants.listen(t,p,hook(),A.ants.plan(hook(),M.song,{ t }));
        assert(M.previewing('ants') && !M.previewing('mishear'));
        assert.equal(M.previewPattern(M.song).tracks.length,was.tracks.length);
        X.listen();
        assert(M.previewing('ants'));
        A.ants.listen();
        X.listen(t,p,hook(),r,'colin');
        doc.load(M.song);
        assert(!M.previewing());
        assert.deepEqual(M.song,was);
        assert.equal(doc.history.length,depth);
      } finally { M.stopPreview(); }
    },
    async 'bad translator: Keep one and Keep all are one undo each, and a script agrees'() {
      const old = H.clone(M.song), args = { t,p,line:'fitch pell colin',seed:9 };
      const { players } = X.pass(hook(),M.song,args);
      const depth = doc.history.length;
      assert(C.exec('mishear.keep',{ ...args,who:'pell' }));
      assert.equal(doc.history.length,depth+1);
      assert.deepEqual(hook().notes,players[1].notes);
      assert.deepEqual(JSON.parse(M.songForEngine()).tracks[t].patterns[p].notes,players[1].notes);
      doc.undo();
      assert.deepEqual(M.song,old);
      assert(C.exec('mishear.keepAll',args));
      const added = M.song.tracks[t].patterns.slice(old.tracks[t].patterns.length);
      assert.deepEqual(added.map(q => q.name),['Miss Fitch','Mrs Pell','Colin']);
      assert.deepEqual(added.map(q => q.notes),players.map(q => q.notes));
      assert.deepEqual(window.S88Schema.validate(M.song),[]);
      doc.undo();
      assert.deepEqual(M.song,old);
      const script = 'mishear.keep track=5 pattern=0 who="pell" line="fitch pell colin" seed=9';
      assert((await window.S88Spl.run(script,A.splHost)).ok);
      assert.deepEqual(hook().notes,players[1].notes);
      doc.undo();
      assert.deepEqual(M.song,old);
    },
    'bad translator: malformed arguments cannot reuse a valid cached answer'() {
      const good = { t,p,who:'pell',line:'usual',seed:7 };
      for (const [key,value] of Object.entries(good)) {
        assert(C.can('mishear.keep',good));
        const bad = [null,false,true,{},[],[value],-99,1.25,65536,'__proto__','constructor'];
        if (typeof value === 'number') bad.push(String(value));
        for (const x of bad) {
          const args = { ...good,[key]:x };
          assert(!C.can('mishear.keep',args),JSON.stringify(args));
          assert(C.whyNot('mishear.keep',args));
        }
      }
      assert(!X.lineOf(Array(1)));
      assert(!C.can('mishear.line',{ line:['pell'] }));
      assert(!C.can('mishear.move',{ who:'pell',to:'0' }));
    },
    'bad translator: the line can be moved, sent home and asked back, and bad words change nothing'() {
      const was = H.clone(M.song), line = () => X.settings(M.song).line.join(' ');
      assert(C.exec('mishear.line',{ line:'word' }));
      assert.equal(line(),'pell colin');
      assert(C.exec('mishear.move',{ who:'moss',to:1 }));
      assert.equal(line(),'pell moss colin');
      assert(C.exec('mishear.move',{ who:'colin',to:0 }));
      assert(C.exec('mishear.move',{ who:'pell',to:-1 }));
      assert.equal(line(),'colin moss');
      assert(C.exec('mishear.move',{ who:'moss',to:-1 }));
      assert(!C.can('mishear.move',{ who:'colin',to:-1 }));
      assert(C.exec('mishear.how',{ how:'round' }));
      assert(C.exec('mishear.again',{}));
      assert.deepEqual(X.settings(M.song),{ seed:8,line:['colin'],how:'round' });
      assert.deepEqual(window.S88Schema.validate(M.song),[]);
      for (let i = 0; i < 7; i++) doc.undo();
      assert.deepEqual(X.settings(M.song),{ seed:7,line:X.cast,how:'turn' });
      const now = H.clone(M.song);
      for (const x of ['','pell pell','toString','bob',' , ']) assert(!C.can('mishear.line',{ line:x }));
      for (const a of [{ who:'bob',to:0 },{ who:'pell',to:9 },{ who:'pell',to:-2 },{ who:'pell',to:.5 }])
        assert(!C.can('mishear.move',a));
      for (const a of [{ t:0 },{ t:99 },{ p:99 },{ p:-1 },{ who:'bob' },{ seed:-1 },{ line:'x' },{ line:'moss' }])
        assert(!C.can('mishear.keep',{ t,p,who:'pell',...a }));
      assert(!C.can('mishear.again',{ seed:65536 }) && !C.can('mishear.how',{ how:'loud' }));
      assert.deepEqual(M.song,now);
      assert.deepEqual(M.song.tracks,was.tracks);
    },
  };
};
