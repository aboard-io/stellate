'use strict';
module.exports = (H, assert) => {
  const { S88C:C, S88App:A, S88:M, S88Doc:doc, S88Tabletop:T } = window;
  const table = () => A.tabletop(), song = () => JSON.stringify(M.song);
  const run = (id,args) => assert(C.exec(id,args,{confirmed:true}),id+' '+C.whyNot(id,args));
  const one = (id,args) => {
    const before = song();
    run(id,args);
    const after = song();
    assert.notEqual(before,after);
    assert.deepEqual(window.S88Schema.validate(M.song),[]);
    doc.undo(); assert.equal(song(),before);
    doc.redo(); assert.equal(song(),after);
  };
  /** @typedef {{at:number}} Hit */
  /** @typedef {{tracks:Record<number,{div:number,patterns:object[],host:{state:{things:{transform?:object}[]}}}>,sections:{bars:number,repeat:number}[],scenes:{pats:number[]}[]}} Fixture */
  const figure=()=>A.roomSequencers(M.song).find((/** @type {{kind:string}} */ x)=>x.kind==='stepseq');
  /** @param {object} pattern */
  function setup(pattern,div=1) {
    run('seq.add',{kind:'stepseq',track:1});
    H.write((/** @type {Fixture} */ s)=>{
      const tr=s.tracks[1]; assert(tr); if(!tr) return;
      tr.div=div;
      tr.patterns[0]={...M.newPattern('A',16),notes:[M.note({s:1,n:60})],...pattern};
      s.sections=[{...s.sections[0],bars:2,repeat:1}];
      s.scenes.forEach(x=>x.pats[1]=0);
    });
  }
  return {
    async 'seq: four passes of every direction match engine note-ons for conditions and SUB'() {
      run('stand.put',{t:1,kind:'speaker'});
      run('seq.add',{kind:'stepseq',to:0});
      const engine=await H.offlineEngine(16000), drawn=[], played=[];
      const sub={type:'NOTES',s:1,len:1,lo:48,hi:72,sel:0,vars:[{rep:1,notes:[]},{rep:1,notes:[]}]};
      for(const dir of [0,1,2,3]) {
        if(dir) run('seq.set',{slot:1,key:'dir',value:dir});
        for(const c of [1,4,0]) {
          H.write((/** @type {Fixture} */ s)=>{
            Object.assign(s,{seed:4,bpm:240,swell:0,tempo:[],loop:[0,4]});
            s.sections=[{...s.sections[0],bars:4,repeat:1}];
            s.scenes.forEach(x=>x.pats[1]=0);
            const tr=s.tracks[1];
            if(!tr) throw Error('missing track');
            Object.assign(tr,{div:1,midiPort:1,midiOutCh:2});
            tr.patterns[0]={...M.newPattern('A',16),notes:[M.note({s:1,n:60,c})],subs:c?[]:[sub]};
          });
          const hits=[...A.figureCycles(figure(),0,64)].flatMap(p=>p.hits.map((/** @type {Hit} */ h)=>p.off+h.at));
          drawn.push({dir,c,hits});
          engine.call('stop');
          const expanded=Reflect.get(window,'S88Hosts').expand(M.song,false);
          assert(engine.call('setSong',JSON.stringify(expanded)));
          engine.call('transport',{mode:'SONG'});
          engine.call('locate',{bar:0});
          engine.call('play');
          const on=[];
          // At 240 bpm and 16 kHz each sixteenth takes 1000 frames.
          for(let f=0;f<64*1000;f+=128) {
            engine.process(128);
            for(const {frame,b} of engine.midi())
              if(b[0]===0x91 && b[2]) on.push(Math.round((f+frame)/1000));
          }
          played.push({dir,c,hits:on});
        }
      }
      assert.deepEqual(played[0]?.hits,[1,33]);
      assert.deepEqual(drawn,played);
    },
    'seq: a hand rest stays silent on the second pass'() {
      setup({hand:[{at:17,notes:[]}]});
      run('seq.set',{slot:0,key:'dir',value:1});
      const hits=[...A.figureCycles(figure(),0,32)].flatMap(p=>p.hits.map((/** @type {Hit} */ h)=>p.off+h.at));
      assert.deepEqual(hits,[14]);
    },
    'seq: transformed conditional notes still rest'() {
      setup({notes:[M.note({s:1,n:60,c:1})]});
      H.write((/** @type {Fixture} */ s)=>{const grid=s.tracks[T.stands.room(s)]?.host.state.things[0]; if(grid) grid.transform={rows:1,cols:1,tiles:[]};});
      const hits=[...A.figureCycles(figure(),0,32)].flatMap(p=>p.hits.map((/** @type {Hit} */ h)=>p.off+h.at));
      assert.deepEqual(hits,[1]);
    },
    'seq: chance uses the section origin in track steps'() {
      setup({notes:Array.from({length:16},(_,s)=>M.note({s,n:60,p:50,c:1}))},2);
      H.write((/** @type {Fixture} */ s)=>{if(s.sections[0]) s.sections.push({...s.sections[0]});});
      const s=M.song,p=s.tracks[1].patterns[0];
      const expected=Reflect.get(window,'S88CellMusic').heard(s,1,p,0,16,{die:[s.seed??1,1,0,64]}).filter((/** @type {{quiet:boolean}} */ h)=>!h.quiet).map((/** @type {{x:number}} */ h)=>h.x/2);
      assert.deepEqual(figure().sections.find((/** @type {{from:number}} */ q)=>q.from===32).hits.map((/** @type {Hit} */ h)=>h.at),expected);
    },
    'seq: spring swing delays the odd steps in the picture'() {
      setup({});
      run('room.add',{kind:'mainspring',x:350,y:0});
      run('seq.plug',{from:1,to:0,kind:'clock'});
      run('room.set',{slot:1,key:'BEAT',value:0});
      const even=figure().hits[0].at;
      run('room.set',{slot:1,key:'BEAT',value:100});
      assert.equal(figure().hits[0].at,even*1.5);
    },
    'seq: one undo per patch, no copied notes, unplugged until the machine leaves'() {
      run('stand.put',{t:1,kind:'speaker'});
      const patterns = JSON.stringify(M.song.tracks[1].patterns);
      one('seq.add',{kind:'stepseq',to:0});
      assert.equal(table().things[1].seq.track,1);
      assert(!('notes' in table().things[1].seq));
      assert(!C.can('seq.plug',{from:1,to:0}));
      assert(!C.can('seq.add',{kind:'drumgrid',to:0}));
      one('seq.unplug',{from:1,to:0});
      assert(T.seq.unplugged(M.song,1));
      one('seq.plug',{from:1,to:0});
      assert(!T.seq.unplugged(M.song,1));
      one('seq.set',{slot:1,key:'dir',value:2});
      one('room.take',{slot:1});
      assert(!table().cables && !T.seq.unplugged(M.song,1));
      assert.equal(JSON.stringify(M.song.tracks[1].patterns),patterns);
    },
    'seq: binding follows a track move and deletion frees the input'() {
      run('stand.put',{t:1,kind:'speaker'});
      run('seq.add',{kind:'stepseq',to:0});
      one('track.move',{from:1,to:2});
      assert.equal(T.at(table(),1).seq.track,2);
      one('track.remove',{t:2});
      assert.equal(T.at(table(),1).seq.track,-1);
      assert(!table().cables);
      one('seq.track',{slot:1,fresh:true});
      assert.equal(T.at(table(),1).seq.track,M.song.tracks.length-1);
    },
    'seq: printing a backwards brace leaves the selected pattern alone'() {
      run('seq.add',{kind:'stepseq',track:1});
      assert(C.exec('note.add',{notes:[{n:65,s:4}]},{at:{track:1}}));
      run('seq.set',{slot:0,key:'start',value:3});
      run('seq.set',{slot:0,key:'end',value:7});
      run('seq.set',{slot:0,key:'dir',value:1});
      const tr = M.song.tracks[1], prev = JSON.stringify(tr.patterns);
      one('seq.print',{slot:0});
      const out = M.song.tracks[1].patterns;
      assert.equal(JSON.stringify(out.slice(0,-1)),prev);
      assert.equal(out.at(-1).len,4);
      assert(out.at(-1).notes.some(n=>n.s===2 && n.n===65));
      run('seq.set',{slot:0,key:'dir',value:3});
      one('seq.print',{slot:0});
    },
    'seq: clock chains refuse cycles, a new clock takes the same socket'() {
      one('seq.add',{kind:'stepseq'});
      one('seq.add',{kind:'drumgrid'});
      one('seq.plug',{from:0,to:1,kind:'clock'});
      for (const from of [0,1]) {
        const args = {from,to:0,kind:'clock'};
        assert(!C.can('seq.plug',args));
        assert(C.whyNot('seq.plug',args));
      }
      run('room.add',{kind:'mainspring'});
      one('seq.plug',{from:2,to:1,kind:'clock'});
      assert.deepEqual(table().cables,[[2,0,1,0,'clock']]);
    },
  };
};
