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
  return {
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
