'use strict';
// The sheet of the Handwriting room: marks to notes, the locks they are drawn to, straightening, copies, and the grid.
/**
 * @typedef {{ at: number; n: number; l: number; v: number; s: number; o: number; w: string; vc: number; layer: number; ink: number; x: { b: number[] } }} WrittenNote
 * @typedef {{ (v: unknown, msg?: string): asserts v; equal(a: unknown, b: unknown, msg?: string): void; notEqual(a: unknown, b: unknown, msg?: string): void; deepEqual(a: unknown, b: unknown, msg?: string): void }} AssertFn
 */
/** @param {{ reset?: () => void }} H @param {AssertFn} assert */
module.exports = (H, assert) => {
  const { S88Schema: Schema, S88C: C, S88Doc: doc, S88App: A, S88: M, S88Chalk: K, S88Lock: L, S88Cells: Cells, S88Ops: O, S88Edits: E } = window;
  const text = () => JSON.stringify(M.song);
  /** @param {number} a @param {number} b @param {number} by @param {string} [why] */
  const near = (a, b, by, why) => assert(Math.abs(a - b) <= by, (why || '') + ' ' + a + ' is not ' + b);
  /** a song in C major with a C chord for a bar and an F chord for a bar, and a chalk on its last track */
  async function sheet(kind = 'melody', set = {}) {
    H.reset?.(); await A.chalk.ready(); await A.worldReady();
    const s = M.song, prog = { ...s.progs[0], chords: [{ root: 'C', q: 'MAJ', beats: 4 }, { root: 'F', q: 'MAJ', beats: 4 }] }; delete prog.home;
    doc.dispatch([O.set(['key'], 0), O.set(['scale'], 'MAJOR'), O.set(['bpm'], 120), O.set(['progs'], [prog]), O.set(['scenes'], s.scenes.map((/** @type {object} */ x) => ({ ...x, prog: prog.id })))], { label: 'A plain song' });
    assert.notEqual(C.exec('chalk.new', { kind }), false);
    const t = M.song.tracks.length - 1;
    C.exec('track.lock', { t, to: 'key', pull: 100, time: 0, ...set });
    return t;
  }
  /** @param {number} t @param {unknown[]} strokes */
  const draw = (t, ...strokes) => assert.notEqual(C.exec('chalk.draw', { t, strokes }), false);
  /** @param {number} t */
  const heard = t => K.notes(M.song, t);
  /** a straight line, as a hand draws it @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 */
  const slope = (x0, y0, x1, y1, p = 90, k = 0) => K.stroke(k, Array.from({ length: 40 }, (_, i) => [x0 + (x1 - x0) * i / 39, y0 + (y1 - y0) * i / 39, p]));
  /** @param {number} t @returns {WrittenNote[]} */
  const written = t => Cells.clips(M.song, t).flatMap((/** @type {unknown} */ c) => Cells.notes(M.song, t, c)).map((/** @type {{ at: number; note: { o?: number } }} */ h) => ({ at: h.at + (h.note.o || 0) / 100, ...h.note }));

  return {
    async 'chalk: drawing on a hand rest keeps the new attack and the other rests'() {
      await A.chalk.ready();
      C.exec('song.init',{},{confirmed:true});
      const t=1, s=M.song, p=E.sceneOf(s,0).pats[t];
      const pattern={...s.tracks[t].patterns[p],len:16,notes:[M.note({s:0,n:60}),M.note({s:4,n:62})],
        hand:[{at:16,notes:[]},{at:20,notes:[]}]};
      doc.dispatch([O.set(['sections'],[{...s.sections[0],bars:2,repeat:1}]),O.set(['tracks',t,'patterns',p],pattern)]);
      const attacks=()=>written(t).map(q=>q.at);
      assert.deepEqual(attacks(),[0,4]);
      draw(t,K.stroke(0,[[16,7200,90]]));
      assert.deepEqual(attacks(),[0,4,16]);
    },
    async 'chalk: drawing over a repeating SUB keeps its second pass silent'() {
      await A.chalk.ready();
      C.exec("song.init",{},{confirmed:true}); const t=1, s=M.song, p=E.sceneOf(s,0).pats[t];
      const pattern={...s.tracks[t].patterns[p],len:16,notes:[M.note({s:0,n:60})],
        subs:[{type:'NOTES',s:0,len:16,lo:48,hi:72,sel:0,vars:[{rep:1,notes:[]},{rep:1,notes:[]}]}]};
      doc.dispatch([O.set(['sections'],[{...s.sections[0],bars:2,repeat:1}]),O.set(['tracks',t,'patterns',p],pattern)]);
      const attacks=()=>written(t).filter(q=>q.n===60).map(q=>q.at);
      assert.deepEqual(attacks(),[0]);
      draw(t,K.stroke(0,[[8,7800,90]]));
      assert.deepEqual(attacks(),[0]);
    },
    async 'chalk: every pictured rhythm writes its attacks, including short tuplets and opening rests'() {
      const t=await sheet('drums',{time:100}), R=window.S88Rhythm;
      for(const id of Object.values(R.grids).flat()) {
        const g=R.cycle(id,16);
        assert(g.hits.length && g.hits.length===g.weights.length,id);
        assert(g.hits.every((/** @type {number} */ x,/** @type {number} */ i)=>x>=0&&x<g.period&&(!i||x>g.hits[i-1])),id);
        assert.notEqual(C.exec('chalk.rhythm',{t,id}),false,id);
        assert.notEqual(C.exec('chalk.line',{t,from:0,to:32,y:50}),false,id);
        assert.deepEqual(written(t).map(z=>Math.round(z.at*100)),R.beats(g,0,32).map((/** @type {{ at: number }} */ z)=>Math.round(z.at*100)),id);
        doc.undo(); doc.undo();
      }
    },
    async 'chalk: a longer line replaces only the stretch it takes on a mono layer'() {
      const t=await sheet('melody');
      /** @param {number} from @param {number} to @param {number} y @param {number} [index] */
      const line=(from,to,y,index)=>assert.notEqual(C.exec('chalk.line',{t,from,to,y,...(index==null?{}:{index})}),false);
      line(0,4,6000); line(8,16,6700);
      const before=text();
      line(0,12,6000,0);
      assert.deepEqual(written(t).map(z=>[z.n,z.at,z.l]),[[60,0,12],[67,12,4]]);
      doc.undo(); assert.equal(text(),before);
    },
    async 'chalk: recording markers follow warp and loops, and a clip starts at its own zero'() {
      await sheet();
      const takes=M.takes;
      try {
        M.takes=[{id:77,rate:48000,frames:48000}];
        /** @type {{ media: number; at: number; loops: number; marks: number[][]; hits?: number[] }} */
        const clip={media:77,at:4,loops:2,marks:[[0,0],[24000,3],[48000,8]],hits:[0,24000]};
        const s={...M.song,tracks:[{mode:4,name:'Drums',clips:[clip]}]};
        assert.deepEqual(A.chalk.capture(s,0).hits,[4,7,12,15]);
        const g=A.chalk.capture(s,0,0);
        assert.deepEqual(g.hits,[0,3,8,11]);
        assert.equal(g.period,16);
        delete clip.hits;
        assert.deepEqual(A.chalk.capture(s,0,0).hits,[0,8]);
      } finally { M.takes=takes; }
    },
    async 'chalk: four bars of kick from a single line, in written meter, with one undo'() {
      const t=await sheet('drums',{time:100});
      for(const [num,den,bar] of /** @type {const} */ ([[4,4,16],[3,4,12],[7,8,14]])) {
        assert.notEqual(C.exec('song.meter',{num,den}),false);
        for(const id of ['1/4','son-32','rumba-23','swing60','shuffle']) {
          assert.notEqual(C.exec('chalk.rhythm',{t,id}),false);
          const was=text(), before=doc.history.length;
          assert.notEqual(C.exec('chalk.line',{t,from:0,to:bar*4,y:50,end:745}),false);
          /** @type {number[]} */
          const expected=[];
          if(id==='son-32'||id==='rumba-23') {
            const pulses=id==='son-32'?[0,3,6,10,12]:[2,4,8,11,15];
            for(const a of [0,bar*2]) for(const i of pulses) expected.push(a+bar*i/8);
          } else for(let a=0;a<4*bar;a+=bar) for(let x=0;x<bar;x+=4) {
            expected.push(a+x);
            const off=id==='swing60'?2.4:8/3;
            if(id!=='1/4' && x+off<bar) expected.push(a+x+off);
          }
          const actual=written(t);
          assert.deepEqual(actual.map(z=>[z.n,Math.round(z.at*100)]),expected.map(x=>[0,Math.round(x*100)]),id);
          if(num===4&&id==='1/4') assert.deepEqual(actual.map(z=>z.at),[0,4,8,12,16,20,24,28,32,36,40,44,48,52,56,60]);
          if(num===4 && id==='1/4') {
            const score=window.S88Score.fromSong(M.song,{preserveRepeats:true});
            const kicks=score.parts.find((/** @type {{trackIdx:number}} */ part)=>part.trackIdx===t).notes;
            assert.deepEqual(kicks.map((/** @type {{t:number,d:number}} */ n)=>[n.t,n.d]),Array.from({length:16},(_,i)=>[i,1]));
            assert(actual.every((/** @type {{l:number}} */ z)=>z.l===4));
          }
          if(id!=='1/4') assert(actual.some(z=>z.v<(actual[0]?.v??0)));
          assert(K.saved(M.song,t));
          assert.equal(doc.history.length,before+1);
          doc.undo(); assert.equal(text(),was);
        }
      }
    },
    async 'chalk: held line, scale run, end move, selected rhythm and captured clip survive SPL'() {
      const t=await sheet('melody',{time:100});
      /** @param {string} id @param {object} args */
      const run=(id,args)=>assert.notEqual(C.exec('chalk.'+id,{t,...args}),false);
      run('line',{from:0,to:16,y:6000,end:6020});
      assert.deepEqual(written(t).map(z=>[z.n,z.l]),[[60,16]]);
      run('rhythm',{id:'1/4',list:[0]});
      assert.deepEqual(written(t).map(z=>z.n),[60,60,60,60]);
      run('line',{index:0,from:0,to:32,y:6000,end:7200});
      const keys=written(t).map(z=>z.n);
      assert.equal(keys.length,8);
      assert((keys.at(-1)??0)>(keys[0]??0) && keys.every(n=>[0,2,4,5,7,9,11].includes(n%12)));
      run('rhythm',{id:'euclid',k:3,n:8,turn:1});
      assert.deepEqual(written(t).map(z=>z.n),keys);
      run('rhythm',{source:t,clip:0,keep:'My line'});
      assert.deepEqual(M.song.rhythms[0].hits,[0,4,8,12,16,20,24,28]);
      run('rhythm',{saved:0});
      const script=window.S88SongSpl.write(M.song);
      const ran=await window.S88Spl.run(script,A.splHost);
      assert(ran.ok,ran.error);
      assert.equal(M.song.rhythms[0].name,'My line');
      assert(K.saved(M.song,t));
      assert.equal(M.song.tracks[t].chalk.strokes[0].straight,1);
      assert.deepEqual(Schema.validate(M.song),[]);
    },
    async 'chalk: SPL makes a turned rhythm and partial snap pulls one line without changing earlier marks'() {
      const t=await sheet('drums',{time:50});
      const script='chalk.rhythm track='+t+' id="1/4"\nchalk.line track='+t+' from=1 to=16 y=50';
      const ran=await window.S88Spl.run(script,A.splHost);
      assert(ran.ok,ran.error);
      assert.deepEqual(written(t).map(z=>z.at),[.5,4.5,8.5,12.5]);
      C.exec('track.lock',{t,time:100});
      const turned=await window.S88Spl.run('chalk.rhythm track='+t+' id="euclid" count=3 steps=8 turn=1',A.splHost);
      assert(turned.ok,turned.error);
      assert(K.saved(M.song,t));
      C.exec('chalk.line',{t,from:16,to:32,y:150});
      assert.deepEqual(written(t).filter(z=>z.n===1).map(z=>z.at),[20,26,30]);
      assert(!C.can('chalk.rhythm',{t,id:'euclid',k:12,n:8}));
      assert(!C.can('chalk.rhythm',{t,hits:[3,0],period:4}));
      assert(!C.can('chalk.rhythm',{t,id:'unknown'}));
    },
    async 'chalk: private passes, one undo, overlapping voices and a band'() {
      const t=await sheet(), tr=M.song.tracks[t], scene=E.sceneOf(M.song,0);
      const notes=[{s:0,n:60,l:10,v:82},{s:0,n:72,l:12,v:96},
        ...[60,64,67].map(n=>({s:12,n,l:4,v:84}))];
      doc.dispatch([O.set(['tracks',t,'patterns',0],{...tr.patterns[0],len:16,notes}),
        O.set(['scenes',M.song.scenes.indexOf(scene),'pats'],scene.pats.map((/** @type {number} */ p,/** @type {number} */ k)=>k===t?0:p)),
        O.set(['sections'],[0,1].map(()=>({...M.song.sections[0],bars:2,repeat:1})))]);
      const before=text(), board=()=>K.board(M.song,t);
      assert.equal(board().layers.length,3);
      assert.deepEqual(board().strokes.slice(0,5).map((/** @type {{ layer: number }} */ q)=>q.layer),[1,0,2,2,2]);
      assert.equal(board().bands.size,1);
      assert(C.can('chalk.remove',{t,from:16,to:32}));
      C.exec('chalk.remove',{t,from:16,to:32});
      assert.deepEqual(written(t).map(n=>n.at),[0,0,12,12,12,32,32,44,44,44,48,48,60,60,60]);
      doc.undo();assert.equal(text(),before);
      C.exec('chalk.rub',{t,path:[[5,7000],[5,7400]],wide:1,high:40});
      assert.deepEqual(written(t).filter(n=>n.n===72).map(n=>[n.at,n.l]),[[0,4],[6,6],[16,12],[32,12],[48,12]]);
      doc.undo();assert.equal(text(),before);
      C.exec('chalk.change',{t,list:[1],by:1,up:100,copy:true});
      assert.equal(written(t).filter(n=>n.n===73).length,1);
      doc.undo();assert.equal(text(),before);
      C.exec('chalk.change',{t,list:[1],by:1,up:100});
      assert.equal(written(t).filter(n=>n.n===72).length,3);
      assert.equal(written(t).filter(n=>n.n===73).length,1);
      doc.undo();assert.equal(text(),before);
    },
    async 'chalk: redraw a repeated Arrange melody and clear bars 9 through 16'() {
      const t=await sheet(), tr=M.song.tracks[t], sc=E.sceneOf(M.song,0);
      const notes=[{s:0,n:60,l:12,v:80,w:'la'},{s:0,n:72,l:10,v:92}];
      doc.dispatch([O.set(['tracks',t,'patterns',0],{...tr.patterns[0],len:16,notes}),
        O.set(['scenes',M.song.scenes.indexOf(sc),'pats'],sc.pats.map((/** @type {number} */ p,/** @type {number} */ i)=>i===t?0:p)),
        O.set(['sections'],[0,1,2].map(()=>({...M.song.sections[0],bars:8,repeat:1})))]);
      const before=text();
      draw(t,slope(132,6700,136,6700));
      assert.deepEqual(written(t).filter(n=>n.at>=128 && n.at<144).map(n=>[n.at,n.n,n.l]),
        [[128,60,12],[128,72,4],[132,67,4],[136,72,2]]);
      assert(written(t).filter(n=>n.n===60).every(n=>n.w==='la'));
      assert.equal(written(t).filter(n=>n.n===72 && n.l===10).length,23);
      doc.undo();assert.equal(text(),before);
      C.exec('chalk.remove',{t,from:128,to:256});
      assert.equal(written(t).length,32);
      assert(written(t).every(n=>n.at<128 || n.at>=256));
      doc.undo();assert.equal(text(),before);
    },
    async 'chalk: mono replaces only its stretch, layers sound together and survive saving'() {
      const t=await sheet();
      draw(t,slope(0,6000,12,6000));
      draw(t,slope(4,6700,8,6700));
      assert.deepEqual(heard(t).map((/** @type {{ at: number; len: number }} */ z)=>[z.at,z.len]),[[0,4],[4,4],[8,4]]);
      C.exec('chalk.layer',{t,add:true});
      draw(t,slope(0,7200,12,7200));
      assert.equal(written(t).length,4);
      assert.equal(written(t).find(n=>n.n===72)?.vc,2);
      const before=text();
      C.exec('chalk.layer',{t,mute:true,hide:true});
      const s=JSON.parse(text());
      assert.deepEqual(Schema.validate(s),[]);
      assert.equal(K.board(s,t).layers[1].hide,1);
      const out=window.S88Hosts.expand(s,false);
      assert(!out.tracks[t].patterns.some((/** @type {{ notes: { n: number }[] }} */ p)=>p.notes.some(n=>n.n===72)));
      doc.undo();assert.equal(text(),before);
      C.exec('chalk.layer',{t,mono:false});
      draw(t,slope(0,6500,12,6500));
      assert.equal(written(t).length,5);
      const script=window.S88SongSpl.write(M.song);
      const voices=()=>written(t).map(n=>[n.at,n.n,n.l,n.layer,n.vc]);
      const wanted=voices();
      C.exec('chalk.remove',{t});
      const ran=await window.S88Spl.run(script,A.splHost);
      assert(ran.ok,ran.error);
      assert.deepEqual(voices(),wanted);
      assert.equal(M.song.tracks[t].chalk.active,1);
      assert.equal(M.song.tracks[t].chalk.layers[1].mono,0);
    },
    async 'chalk: notes from Arrange are erased and cleared like marks'() {
      H.reset?.(); await A.chalk.ready(); await A.worldReady();
      /** @param {number} t */
      const count = t => M.song.tracks[t].patterns.reduce(/** @param {number} n @param {{ notes: unknown[] }} p */ (n, p) => n + p.notes.length, 0);
      const t = M.song.tracks.findIndex(/** @param {{ mode: number }} tr */ tr => tr.mode < 3), drum = M.song.tracks.findIndex(/** @param {{ mode: number }} tr */ tr => tr.mode === 3);
      const notes = [0, 4, 8].map(s => ({ s, n: 60, l: 2, v: 100 }));
      doc.dispatch([...[t, drum].flatMap(k => M.song.tracks[k].patterns.map(/** @param {unknown} _ @param {number} p */ (_, p) => O.set(['tracks', k, 'patterns', p, 'notes'], []))),
        O.set(['tracks', t, 'patterns', 0, 'notes'], notes),
        O.set(['tracks', drum, 'patterns', 0, 'notes'], [{ s: 0, n: 36, v: 100 }, { s: 4, n: 38, v: 100 }]),
        ...M.song.scenes.map(/** @param {{ pats: number[] }} x @param {number} i */ (x, i) => O.set(['scenes', i, 'pats'], x.pats.map((q, k) => (k === t || k === drum ? 0 : q))))], { label: 'Notes' });
      const was = text(); assert.equal(K.of(M.song.tracks[t]).strokes.length, 0);
      assert.notEqual(C.exec('chalk.rub', { t, path: [[4, 6000], [5, 6000]], wide: .5, high: 80, whole: true }), false);
      assert.deepEqual(written(t).filter(n=>n.at<12).map(n=>n.at),[0,8]); doc.undo(); assert.equal(text(), was);
      assert(C.can('chalk.remove', { t })); C.exec('chalk.remove', { t });
      assert.equal(count(t), 0); assert.equal(count(drum), 2); doc.undo(); assert.equal(text(), was);
      const pad = M.padOf(M.song.tracks[drum], 38);
      C.exec('chalk.remove', { t: drum, pad }); assert.equal(count(drum), 1); doc.undo();
      C.exec('chalk.remove', { all: true });
      assert.equal(M.song.tracks.reduce(/** @param {number} n @param {{ mode: number }} tr @param {number} k */ (n, tr, k) => n + (tr.mode === 4 ? 0 : count(k)), 0), 0);
      doc.undo(); assert.equal(text(), was);
    },
    async 'chalk: on a chalk that slides one line is one note, and on keys it is a note for each line'() {
      const t = await sheet('melody');
      draw(t, slope(0, 6000, 16, 7200));
      let l = heard(t);
      assert.equal(l.length, 1);
      near(l[0].c, 6000, 1); near(l[0].bend.at(-1)[1], 7200, 30, 'the bend ends where the hand did');
      assert(l[0].bend.every((q, i) => !i || q[1] >= l[0].bend[i - 1][1] - 5), 'a glide goes on up, however strong the lock');
      C.exec('chalk.set', { t, how: 'keys' });
      l = heard(t);
      assert.deepEqual(l.map(z => z.c), [6000, 6200, 6400, 6500, 6700, 6900, 7100, 7200]);
      l.slice(1).forEach((z, i) => near(l[i].at + l[i].len, z.at, .01, 'each lasts until the next'));
    },
    async 'chalk: a tremble on one line is vibrato on a violin, and no new note on keys'() {
      const t = await sheet('melody'), wave = K.stroke(0, Array.from({ length: 200 }, (_, i) => [i * .08, 6420 + 35 * Math.sin(i * .5), 80]));
      draw(t, wave);
      const [z] = heard(t), late = z.bend.filter(q => q[0] > 2 && q[0] < 14).map(q => q[1]);
      assert(Math.max(...late) - Math.min(...late) > 45, 'the tremble is left');
      near(late.reduce((a, b) => a + b, 0) / late.length, 6400, 12, 'its middle is on the line');
      C.exec('chalk.set', { t, how: 'keys' });
      assert.equal(heard(t).length, 1);
    },
    async 'chalk: a dot, a dotted line, a shade and a scribble are different music'() {
      const t = await sheet('melody', { to: 'chord' });
      draw(t, K.stroke(0, [[4, 6440, 100]]));
      assert.deepEqual(heard(t).map(z => [z.at, z.c, z.v]), [[4, 6400, 100]]);
      draw(t, slope(32, 6400, 36, 6400, 80, 1));
      assert.deepEqual(heard(t).slice(1).map(z => z.at), [32, 33, 34, 35, 36]);
      C.exec('chalk.remove', { t });
      draw(t, K.stroke(2, Array.from({ length: 30 }, (_, i) => [i * .5, 6400, 30 + 3 * i])));
      const chord = heard(t);
      assert.deepEqual(chord.map(z => z.c).sort(), [6000, 6400, 6700]);
      assert(chord.every(z => z.gain && z.gain.at(-1)[1] > z.gain[0][1] * 2), 'it swells with the hand');
      C.exec('chalk.remove', { t });
      draw(t, K.stroke(3, Array.from({ length: 49 }, (_, i) => [i / 6, 6350 + 220 * Math.abs((i / 6) % 2 - 1) * 2, 90])));
      const roll = heard(t);
      assert.equal(roll.length, 9, 'a note at each turn of the hand');
      assert.equal(new Set(roll.map(z => z.c)).size, 2);
    },
    async 'chalk: on drums a tick is a hit, a long line a row of them, a zigzag a roll on one pad'() {
      const t = await sheet('drums', { to: 'semi', time: 100 });
      draw(t, K.stroke(0, [[3.9, 130, 60], [4.1, 160, 60]]), K.stroke(0, [[8.1, 130, 120]]));
      assert.deepEqual(heard(t).map(z => [z.at, z.pad, z.v]), [[4, 1, 60], [8, 1, 120]]);
      draw(t, slope(16, 250, 20, 250));
      assert.deepEqual(heard(t).slice(2).map(z => [z.at, z.pad]), [16, 17, 18, 19, 20].map(x => [x, 2]));
      C.exec('chalk.remove', { t });
      draw(t, K.stroke(0, Array.from({ length: 33 }, (_, i) => [24 + i / 8, 120 + 70 * (i % 4 < 2 ? i % 2 : 1 - i % 2) + (i % 2) * 10, 90])));
      const roll = heard(t);
      assert(roll.length > 6 && roll.every(z => z.pad === roll[0].pad), JSON.stringify(roll));
      const gaps = roll.slice(1).map((z, i) => z.at - roll[i].at);
      assert(Math.max(...gaps) - Math.min(...gaps) < .01, 'quantised, it is even');
    },
    async 'lock: one line held over a change of chord goes to the next chord’s nearest note'() {
      const t = await sheet('melody', { to: 'chord' });
      draw(t, slope(2, 6400, 30, 6400));
      const [z] = heard(t), at = x => z.bend.findLast(q => q[0] <= x - z.at)[1];
      near(at(12), 6400, 2, 'E over C'); near(at(28), 6500, 2, 'F over F');
      C.exec('chalk.set', { t, how: 'keys' });
      assert.deepEqual(heard(t).map(q => [Math.round(q.at), q.c]), [[2, 6400], [16, 6500]]);
      C.exec('chalk.remove', { t }); draw(t, slope(2, 6000, 30, 6000));
      assert.equal(heard(t).length, 1, 'C is in both, so it is held');
    },
    async 'lock: pure ratios and a pelog are at their own cents, in the ear and in the grid'() {
      const t = await sheet('melody', { to: 'tuning/europe/just' });
      draw(t, slope(0, 6410, 12, 6410), slope(16, 6690, 28, 6690));
      assert.deepEqual(heard(t).map(z => Math.round(z.bend.at(-1)[1] * 10) / 10), [6386.3, 6702]);
      C.exec('track.lock', { t, to: 'scale/java/pelog-nem' });
      const seen = heard(t).map(z => Math.round(z.bend.at(-1)[1]));
      assert(seen.every(c => [0, 120, 270, 670, 785, 1200].some(x => Math.abs(c - 6000 - x) < 2)), seen.join());
      assert.notEqual(C.exec('chalk.set', { t, how: K.of(M.song.tracks[t]).how }), false);
      const l = written(t); assert.equal(l.length, 2);
      l.forEach((q, i) => near(q.n * 100 + q.x.b.at(-1) * 100, seen[i], 2, 'the grid has the same pitch'));
      const kept = M.song.tracks[t].lock; assert.equal(kept.steps.length, 5, 'the song needs no shelf');
    },
    async 'lock: half the pull is half the way, and free is where the hand was'() {
      const t = await sheet('melody', { pull: 50 });
      draw(t, slope(0, 6440, 12, 6440));
      near(heard(t)[0].bend.at(-1)[1], 6420, 2);
      C.exec('track.lock', { t, to: 'free' });
      near(heard(t)[0].bend.at(-1)[1], 6440, 1);
      assert.equal(M.song.tracks[t].snap, 0);
    },
    async 'lock: a scale that goes up one way and down another has the right lines each way'() {
      const t = await sheet('keys', { to: 'scale/north-india/bhimpalasi' });
      draw(t, slope(0, 6000, 16, 7200));
      const up = heard(t).map(z => z.c); C.exec('chalk.remove', { t }); draw(t, slope(0, 7200, 16, 6000));
      const down = heard(t).map(z => z.c);
      assert(!up.includes(6200) && down.includes(6200), up + ' / ' + down);
    },
    async 'chalk: straighten eases to the lines and the grid, keeps loudness, and is one Undo'() {
      const t = await sheet('melody', { pull: 0 });
      draw(t, slope(.4, 6430, 11.7, 6430, 77));
      const was = text(), [a] = heard(t);
      near(a.at, .4, .05);
      for (const value of [20, 60, 100]) C.exec('chalk.straighten', { t, value }, { merge: 'one drag' });
      const [b] = heard(t);
      assert.equal(b.at, 0); near(b.at + b.len, 12, .01); near(b.bend.at(-1)[1], 6400, 2); assert.equal(b.v, a.v);
      doc.undo();
      assert.equal(text(), was);
      C.exec('chalk.straighten', { t, value: 100 }); C.exec('chalk.straighten', { t, value: 0 });
      assert.deepEqual(heard(t), [a], 'the hand is kept, so it can go back');
    },
    async 'chalk: a copy lands on the lines of the place it comes to'() {
      const t = await sheet('keys', { to: 'chord' });
      draw(t, K.stroke(1, [[0, 6000, 90]]), K.stroke(1, [[4, 6400, 90]]), K.stroke(1, [[8, 6700, 90]]));
      C.exec('chalk.change', { t, by: 16, copy: true });
      assert.deepEqual(heard(t).map(z => z.c), [6000, 6400, 6700, 6000, 6500, 6500]);
      C.exec('chalk.change', { t, list: [3, 4, 5], flip: true });
      assert.deepEqual(heard(t).slice(3).map(z => z.c), [6500, 6500, 6000]);
      C.exec('chalk.change', { t, list: [0, 1, 2], wide: 2 });
      assert.deepEqual(heard(t).map(z => z.at).slice(0, 2), [0, 8]);
    },
    async 'chalk: the rubber takes out what is under it and leaves both ends'() {
      const t = await sheet('melody');
      draw(t, slope(0, 6400, 16, 6400));
      C.exec('chalk.rub', { t, path: [[8, 6400]], wide: 1, high: 100 });
      const l = heard(t);
      assert.equal(l.length, 2);
      near(l[0].at + l[0].len, 7, .3); near(l[1].at, 9, .3);
      const was = text(); C.exec('chalk.rub', { t, path: [[8, 9000]], wide: 1, high: 100 }); assert.equal(text(), was);
    },
    async 'chalk: drawn strokes land in clips at once, and the drawing stays'() {
      const t = await sheet('melody', { to: 'chord' }), others = () => JSON.stringify(M.song.tracks.slice(0, t).map(tr => tr.patterns.map(p => p.notes)));
      const rest = others(), bars = E.songBars(M.song), was = text();
      draw(t, slope(2, 6400, 30, 6400), K.stroke(0, [[40, 6000, 100]]));
      const l = heard(t);
      assert(K.saved(M.song, t), 'drawn strokes sync immediately to the song grid');
      const w = written(t);
      assert.equal(w.length, l.length);
      w.forEach((q, i) => { near(q.at, l[i].at, .02); near(q.l, l[i].len, .02); near(q.n * 100, l[i].c, 60); assert.equal(q.ink, K.of(M.song.tracks[t]).strokes[i].id); });
      assert.deepEqual(K.drawn(M.song).filter(k => !K.saved(M.song,k)), []); assert.equal(others(), rest); assert.equal(E.songBars(M.song), bars);
      assert.equal(K.of(M.song.tracks[t]).strokes.length, 2);
      // a note a person adds in the grid is theirs, and is there after the drawing is changed
      const [p, at] = [Cells.inPart(M.song, t, 0)[0].p, 6];
      C.exec('song.edit', { ops: E.addNotes(M.song, t, p, [M.note({ s: at, n: 80 })]) });
      C.exec('chalk.remove', { t, list: [1] });
      assert.deepEqual(written(t).map(q => q.n).sort(), [64, 80]);
      while (text() !== was && doc.undo() !== false);
      assert.equal(text(), was);
    },
    async 'chalk: what is played while the sheet is open is what would be saved, and it changes nothing'() {
      const t = await sheet('chords');
      draw(t, K.stroke(2, [[0, 6400, 40], [30, 6400, 110]]));
      const was = text(), play = K.played(M.song);
      assert.equal(text(), was);
      assert(K.saved(M.song, t));
      assert.deepEqual(play.tracks[t], M.song.tracks[t]);
      assert(play.tracks[t].patch.mod.some(r => r.dst === 'VOICE VOLUME'), 'the sound hears the swell');
      assert.equal(K.played(M.song), M.song, 'nothing more to do');
    },
    async 'chalk: a drawing beside notes that follow the chords sounds as it was drawn'() {
      await sheet('melody'); const s = M.song, t = s.tracks.findIndex(tr => tr.mode === 0 && tr.follow === 'DEGREE');
      C.exec('track.lock', { t, to: 'key', pull: 100, time: 0 }); C.exec('chalk.set', { t, how: 'keys' });
      draw(t, K.stroke(0, [[20, 6700, 90]]));
      const q = Cells.clips(K.played(M.song), t).flatMap(c => Cells.notes(K.played(M.song), t, c)).find(h => h.note.ink);
      assert.equal(L.follow(M.song, M.song.tracks[t], 20, q.note.n), 67);
    },
    async 'lock: a key that is written in the note editor is drawn to the lines, and a line between two keys is a key and a bend'() {
      const t = await sheet('chords', { to: 'chord' });
      assert.equal(A.lock.put(M.song, t, 0, 69).n, 67, 'over C'); assert.equal(A.lock.put(M.song, t, 16, 69).n, 69, 'over F');
      C.exec('track.lock', { t, to: 'tuning/everywhere/harmonics' });
      const q = A.lock.put(M.song, t, 0, 66); assert.equal(q.n, 66); near(q.x.b[1], -.49, .03, 'the eleventh harmonic');
      C.exec('track.lock', { t, pull: 0 }); assert.deepEqual(A.lock.put(M.song, t, 0, 66), { n: 66 }, 'at no strength the key is the key');
      // (what the editor writes keeps the bend, and a note that is moved gives it up)
      const p = t2 => { C.exec('track.select', { t: t2 }); C.exec('note.add', { notes: [{ s: 0, n: 66, l: 4, x: q.x }] }); return C.ctx().pat.notes; };
      assert.deepEqual(p(M.song.tracks.findIndex(x => x.mode === 0)).at(-1).x, q.x);
      const i = C.ctx().pat.notes.length - 1; C.exec('notes.set', { to: [[i, { n: 65, x: null }]] });
      assert.deepEqual(C.ctx().pat.notes.find(n => n.s === 0 && n.n === 65).x, {});
    },
    async 'chalk: a hit a moment before the beat is written on the beat and early, as far as the engine can move one'() {
      const t = await sheet('drums', { to: 'semi', time: 0 });
      draw(t, K.stroke(0, [[3.94, 130, 90]]), K.stroke(0, [[15.95, 30, 90]]), K.stroke(0, [[20.4, 30, 90]]));
      assert(K.saved(M.song, t));
      const l = written(t); near(l.find(q => q.n === 1).at, 3.94, .02);
      assert.deepEqual(l.filter(q => q.n === 0).map(q => Math.round(q.at)), [16, 20], 'the one before the bar is the bar\u2019s first');
      assert(l.every(q => Math.abs(q.o || 0) <= 50), JSON.stringify(l.map(q => [q.s, q.o])));
    },
    async 'lock: the lines of a chord have its own letters'() {
      const t = await sheet('chords', { to: 'chord' }), prog = { ...M.song.progs[0], chords: [{ root: 'B', q: '7', beats: 4 }, { root: 'F', q: 'MIN', beats: 4 }] };
      doc.dispatch([O.set(['progs'], [prog])], { label: 'x' });
      const names = at => [...new Set(L.linesAt(M.song, M.song.tracks[t], L.of(M.song.tracks[t]), at).map(q => q.name.replace(/-?\d+$/, '')))].sort().join(' ');
      assert.equal(names(0), 'A B D# F#'); assert.equal(names(16), 'Ab C F');
    },
    async 'chalk: a line that leaves a note does not first tug the other way, and a roll is no faster than two sticks'() {
      const t = await sheet('melody', { pull: 80 });
      draw(t, K.stroke(0, Array.from({ length: 81 }, (_, i) => { const x = i / 5; return [x, 7600 - 200 * Math.max(0, Math.min(1, x - 9)), 90]; })));
      const b = heard(t)[0].bend.map(q => q[1]); assert(Math.max(...b) < 7606 && Math.min(...b) > 7394, 'from ' + Math.min(...b) + ' to ' + Math.max(...b));
      const d = await sheet('drums', { to: 'semi', time: 0 });
      draw(d, K.stroke(3, Array.from({ length: 65 }, (_, i) => [i / 16, 150 + (i % 2 ? 28 : -28), 80])));
      const l = heard(d), gaps = l.slice(1).map((z, i) => (z.at - l[i].at) * 125);
      assert(Math.min(...gaps) >= 39 && l.length > 9, l.length + ' strokes, ' + Math.min(...gaps)); near(l.at(-1).at, 4, .07, 'the last stroke is there');
    },
    async 'chalk: a clip knows that it was drawn, for as long as the drawing is there'() {
      const t = await sheet('melody'); draw(t, slope(18, 6000, 26, 6700));
      assert(K.inked(M.song, t, 16, 32)); assert(!K.inked(M.song, t, 32, 64));
      C.exec('chalk.remove', { t }); assert(!K.inked(M.song, t, 0, 64));
    },
    async 'chalk: what is wrong is refused with a reason'() {
      const t = await sheet('melody');
      for (const strokes of [[], [{ k: 9, m: [0, 0, 1] }], [{ k: 0, m: [0, 0] }], [{ k: 0, m: [0, 0, 0] }], [{ k: 0, m: [.5, 0, 9] }]]) { assert(!C.can('chalk.draw', { t, strokes })); assert(C.whyNot('chalk.draw', { t, strokes }).length > 8); }
      assert(!C.can('chalk.new', { kind: 'trombones' })); assert(!C.can('track.lock', { t, to: 'nowhere' })); assert(!C.can('chalk.remove', { t }));
    },
    async 'chalk: drum single hits, multi-hit rows, chord bands, whole-stroke and all-chalk rubbing work reliably'() {
      const d = await sheet('drums', { to: 'semi', time: 100 });
      draw(d, K.stroke(0, [[4, 150, 90]]), slope(16, 250, 20, 250));
      assert.equal(heard(d).length, 6);
      // Erase single drum hit even slightly off-center vertically
      C.exec('chalk.rub', { t: d, path: [[4, 120]], wide: .6, high: 30 });
      assert.equal(heard(d).length, 5, 'single drum hit erased');
      // Erase middle hit of a multi-hit row
      C.exec('chalk.rub', { t: d, path: [[18, 250]], wide: .6, high: 30 });
      const left = heard(d).map(z => z.at);
      assert.deepEqual(left, [16, 17, 19, 20], 'middle hit removed while ends stay');

      // Whole-stroke erase on pitched melody
      const m = await sheet('melody');
      C.exec('chalk.layer', { t:m, mono:false });
      draw(m, slope(0, 6400, 16, 6400), K.stroke(2, [[0, 6700, 80], [8, 6700, 80]]));
      C.exec('chalk.rub', { t: m, path: [[4, 6700]], wide: .6, high: 80, whole: true });
      assert.equal(K.of(M.song.tracks[m]).strokes.length, 1, 'whole chord band removed');
      // Rubbing all chalks removes from both tracks in one undo
      const d2 = M.song.tracks.findIndex(tr => tr.mode === 3);
      draw(d2, K.stroke(0, [[4, 150, 90]]));
      const before = text();
      C.exec('chalk.rub', { t: m, path: [[4, 6400]], wide: 1, high: 120, whole: true, all: true });
      assert.equal(K.of(M.song.tracks[m]).strokes.length, 0, 'melody erased under all:true whole:true');
      doc.undo();
      assert.equal(text(), before, 'all-chalk rub is one undo');
    },
    async 'chalk: remove supports range, pad and all; paste shifts onto target chalk'() {
      const d = await sheet('drums', { to: 'semi', time: 100 });
      draw(d, K.stroke(0, [[4, 30, 90]]), K.stroke(0, [[8, 130, 90]]), K.stroke(0, [[20, 30, 90]]));
      C.exec('chalk.remove', { t: d, pad: 0 });
      assert.deepEqual(heard(d).map(z => z.pad), [1], 'only pad 0 cleared');
      draw(d, K.stroke(0, [[4, 30, 90]]), K.stroke(0, [[24, 30, 90]]));
      C.exec('chalk.remove', { t: d, from: 0, to: 16 });
      assert.deepEqual(heard(d).map(z => z.at), [24], 'bars 1 range cleared');

      const m = await sheet('melody');
      draw(m, K.stroke(1, [[4, 6000, 90]]), K.stroke(1, [[8, 6400, 90]]));
      const src = K.of(M.song.tracks[m]).strokes;
      const was = text();
      assert.notEqual(C.exec('chalk.paste', { t: m, strokes: src, at: 16, up: 200 }), false);
      assert.equal(K.of(M.song.tracks[m]).strokes.length, 4);
      const pasted = K.of(M.song.tracks[m]).strokes.slice(2);
      assert.deepEqual(pasted.map(s => [s.m[0] / K.FINE, s.m[1]]), [[16, 6200], [20, 6600]]);
      doc.undo();
      assert.equal(text(), was, 'paste is one undo');

      // Clear all across canvas
      const beforeAll = text();
      assert.notEqual(C.exec('chalk.remove', { all: true }), false);
      assert.equal(K.of(M.song.tracks[m]).strokes.length, 0);
      assert.equal(K.of(M.song.tracks[d]).strokes.length, 0);
      doc.undo();
      assert.equal(text(), beforeAll, 'clear all is one undo');
    },
    'chalk: what is drawn is heard in place of the pattern, with a chalk or a board that the song has not got'() {
      const was = text(), n = M.song.tracks.length, heard = () => M.previewPattern(M.song);
      assert.notEqual(C.exec('chalk.hear', {}), false); assert(A.audition.holds('chalk')); assert.equal(heard().tracks.length, n);
      assert.notEqual(C.exec('chalk.hear', { kind: 'melody' }), false); assert.equal(heard().tracks.length, n + 1); assert(heard().tracks[n].chalk);
      assert.equal(heard(), heard(), 'made once for a song');
      assert.notEqual(C.exec('chalk.hear', { paper: { fresh: true, preset: 'chalk' } }), false); assert.equal(A.hand.boards(heard()).length, A.hand.boards(M.song).length + 1);
      assert.equal(C.exec('chalk.hear', { kind: 'nothing' }), false); assert.equal(C.exec('chalk.hear', { paper: { preset: 'nothing' } }), false);
      C.exec('chalk.hear', { on: false }); assert(!A.audition.holds('chalk')); assert.equal(heard(), M.song); assert.equal(text(), was);
    },
  };
};
