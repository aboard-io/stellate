import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {Worker,parentPort,workerData} from 'worker_threads';
import {A,C,M,Doc,O,H,init} from './hosts-kit.mjs';

/** @typedef {{t:'ops',ops:object[]}} Batch */
/** @typedef {{t:'snapshot',song:object}} Snapshot */
/** @typedef {Batch | Snapshot} Message */
/** @typedef {{id:string, message:Batch}} Edit */

// Capture the actual Jam envelopes, including rule edits and inverses. A
// separate headless page gets only JSON, never a local op's WeakSet marker.
/** @param {() => Promise<void>} play @param {(m:Message)=>void} send */
async function broadcast(play,send) {
  const channel=global.BroadcastChannel;
  Reflect.set(globalThis,'BroadcastChannel',class {
    postMessage(/** @type {Message} */ msg) { if (msg.t==='ops'||msg.t==='snapshot') send(O.clone(msg)); }
    close(){}
  });
  try { A.jam.join(); await play(); }
  finally { A.jam.leave(); global.BroadcastChannel=channel; }
}

if (parentPort) {
  assert(workerData && typeof workerData==='object' && 'start' in workerData &&
    'edits' in workerData && Array.isArray(workerData.edits));
  /** @type {Edit[]} */
  const edits=workerData.edits;
  assert(Doc.load(workerData.start));
  for (const {id,message} of edits) {
    const count=A.jam.state.opsRecv;
    const expected=O.applyAll(M.song,message.ops);
    A.jam.receive(message);
    assert.equal(A.jam.state.opsRecv-count,message.ops.length,id+' refused '+Doc.errors.at(-1));
    assert(O.equal(M.song,expected),id+' changed during replay');
  }
  assert.equal(Doc.history.length,0);
  parentPort.postMessage(O.clone(M.song));
} else {
  test('jam: first sync between every pair of shipped songs',async()=>{
    const dir=new URL('../ui/songs/',import.meta.url);
    const files=readdirSync(dir).filter(f=>f.endsWith('.json')&&f!=='index.json');
    assert(files.includes('init.json') && files.length>=33);
    /** @type {Map<string,Snapshot>} */
    const snapshots=new Map();
    let file='';
    await broadcast(async()=>{
      for (file of files) {
        assert(Doc.load(JSON.parse(readFileSync(new URL(file,dir),'utf8'))),file);
        assert(A.jam.syncSong(),file);
      }
    },msg=>{ if (msg.t==='snapshot') snapshots.set(file,msg); });
    assert.equal(snapshots.size,files.length);
    let seq=0;
    /** @param {string} from @param {string} to */
    function sync(from,to) {
      const msg=snapshots.get(to);
      assert(msg);
      const n=A.jam.state.opsRecv;
      A.jam.receive({...msg,from:'peer',seq:++seq});
      assert.equal(A.jam.state.opsRecv,n+1,from+' → '+to+' '+Doc.errors.at(-1));
      assert(O.equal(M.song,msg.song),from+' → '+to);
    }
    // Each round trip covers both directions and restores the starting song.
    for (const [i,base] of files.entries()) {
      assert(Doc.load(snapshots.get(base)?.song));
      sync(base,base);
      for (const other of files.slice(i+1)) { sync(base,other); sync(other,base); }
    }
  });

  test('jam: built-in clips do not make a player recording replaceable',async()=>{
    await init(3);
    const song=O.clone(M.song);
    const builtIn=Reflect.get(globalThis,'S88Recordings').list[0].id;
    song.tracks[1].clips=[{media:builtIn},{media:4}];
    assert(Doc.load(song));
    const before=M.song;
    const next=O.apply(before,O.remove(['tracks',1,'clips'],1));
    A.jam.receive({from:'mixed',seq:1,t:'snapshot',song:next});
    assert.equal(M.song,before);
  });

  test('jam: graph edits from one store replay in order on another',async()=>{
    await init(3);
    const start=O.clone(M.song), errors=Doc.errors.length;
    /** @type {TestS88InstrumentsApi} */
    const catalog=Reflect.get(globalThis,'S88Instruments');
    await catalog.ready();
    /** @type {Map<string,{t:number,id:string,sound:number}>} */
    const picks=new Map();
    for (const {id,sounds} of catalog.all()) sounds.forEach((s,sound)=>{
      const [kind]=s.for.split(':');
      assert(kind);
      if (!picks.has(kind)) picks.set(kind,{t:2,id,sound});
    });
    assert(picks.size>=12);
    const sample=M.patch({name:'Alternate',ops:[M.op({type:'SAMPLE',sample:0})]});
    const loaded=O.clone(start);
    loaded.tracks[2].patch=sample;
    loaded.tracks[1].patch.ops[0].sample=0;
    const alternate=O.clone(loaded.tracks[1].patch);
    alternate.ops[0].type='SAMPLE';
    loaded.tracks[1].sounds=[{name:alternate.name,patch:alternate}];
    // Fixed rows also cover commands without writes metadata, including
    // the patch, kit and sound bank exchanges and the inverses on the wire.
    /** @type {[string,(object|null)?,number?][]} */
    const table=[
      ['song.load',{song:loaded}],
      ['sound.edit',{p:1}], ['sound.edit',{p:1}], ['sound.remove',{p:1}],
      ['prog.write',{text:'I IV V I'}],
      ['song.name',{value:'Two players'}], ['song.bpm',{value:117}],
      ['sound.add'], ['sound.put',{sound:{patch:sample}}], ['sound.edit',{p:1}],
      ['edit.undo'], ['edit.redo'], ['sound.remove',{p:1}],
      ['sample.map',{map:{regions:[{sample:0}]}}], ['sample.region',{i:0,values:{lovel:3}}],
      ['sound.init'], ['sound.add',{},0], ['sound.put',{sound:{patch:sample}},0],
      ['sound.edit',{p:1},0], ['sound.remove',{p:1},0],
      ['drum.hit',{pad:1,s:4,on:true},0], ['drum.step',{pad:1,s:4,p:66},0],
      ['pad.level',{t:0,pad:1,value:77},0], ['patch.value',{key:'cut',value:77}],
      ['op.value',{k:0,key:'level',value:76}], ['mod.add',{g:0}],
      ['track.level',{t:1,value:47}], ['track.pan',{t:1,value:13}],
      ['track.add',{mode:0}], ['track.duplicate',{t:1}], ['track.move',{from:1,to:2}], ['track.remove',{t:2}],
      ['pattern.new'], ['notes.put',{notes:[M.note({s:0,n:60})]}], ['notes.transpose',{d:2}],
      ['lane.add',{dst:'PAN'}], ['lane.remove',{j:0}],
      ['pattern.duplicate'], ['pattern.remove'],
      ['section.add',{bars:4}], ['section.move',{k:0,to:1}], ['section.remove',{k:1}],
      ['scene.rename',{i:0,value:'First'}],
      ['insert.add',{t:1,type:'FILTERLAB'}], ['insert.add',{t:1,type:'LIMITLAB'}],
      ['insert.param',{t:1,slot:0,k:0,value:31}], ['insert.move',{t:1,slot:0,to:1}], ['insert.remove',{t:1,slot:0}],
      ['bus.add',{name:'Echo'}], ['bus.add',{name:'Room'}], ['track.send',{t:1,k:0,value:45}],
      ['bus.move',{from:0,to:1}], ['bus.remove',{g:0}],
      ['auto.add',{track:1,param:'level',lo:0,hi:1}],
      ['auto.point',{id:'a1',bar:1,val:0.5}], ['zone.add'],
      ['track.addFree',{freeKind:'MIDI'}], ['free.clipAdd',{t:4,clip:{start:0,dur:8}}],
      ['free.noteAdd',{t:4,k:0,note:{t:1,pitch:60,dur:1}}], ['free.noteEdit',{t:4,k:0,i:0,note:{pitch:61}}],
      ['free.noteRemove',{t:4,k:0,i:0}], ['free.clipMove',{t:4,k:0,start:1}],
      ['free.clipResize',{t:4,k:0,dur:6}], ['free.clipSet',{t:4,k:0,set:{name:'Take'}}],
      ['free.clipWarp',{t:4,k:0,warpPts:[[0,0],[2,3]]}], ['free.clipSplit',{t:4,k:0,at:3}],
      ['free.clipRemove',{t:4,k:0}], ['track.remove',{t:4}],
      ['path.add'], ['paths.new'], ['chip.add'],
      ['marker.add',{name:'Here',at:2}], ['marker.remove',{index:0}],
    ];
    for (const pick of picks.values()) table.push(['track.instrument',pick]);
    // A null argument asks the graph for a case in the song as it stands
    // at this point. Some need a selection, local media or an open room.
    /** @type {{id:string,family:string,writes?:string[],screen?:string}[]} */
    const graph=C.graph({now:false});
    const writers=graph.filter(c=>c.writes?.length);
    assert.deepEqual(writers.filter(c=>c.screen).map(c=>c.id).sort(),['audio.import','reference.reach']);
    // These need a file, and say so: tests/commands/files-in.js gives them one.
    const needFile=writers.filter(c=>!c.screen && !C.get(c.id).gen).map(c=>c.id).sort();
    assert.deepEqual(needFile,['film.sound','sample.import','sample.load']);
    // Score edits use the initial grid. Remove the tape after using it.
    const order=(/** @type {string} */ id)=>/^(score|notation)\./.test(id)?-1:id==='room.tape.remove'?1:0;
    writers.sort((a,b)=>order(a.id)-order(b.id));
    for (const cmd of writers) {
      if (cmd.screen || needFile.includes(cmd.id)) continue;
      if (cmd.id==='voice.singers') table.push(['sound.put',{sound:{patch:M.patch({name:'Voice',ops:[M.op({type:'VOICE'})]})}}]);
      if (cmd.id==='builder.print') table.push(['builder.use',{value:'lullaby'}]);
      if (cmd.id==='rack.param') table.push(['track.instrument',{...picks.get('racks'),t:1}]);
      table.push([cmd.id,null,cmd.family==='drum'?0:1]);
    }
    table.push(['chalk.new',{kind:'melody'}],['chalk.line',{from:0,to:8,y:6000}]);

    /** @type {Edit[]} */
    const edits=[];
    let id='',seed=88;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    // Machine Builder needs actual strikes from the engine to print notes.
    H.replyOverride=(/** @type {string} */ cmd,/** @type {unknown[]} */ args)=>cmd==='fourthHits'?H.eng(cmd,args):undefined;
    await broadcast(async()=>{
      for (const [cmd,given={},track=1] of table) {
        id=cmd;
        C.front({track:id==='chalk.line'?M.song.tracks.length-1:track,pad:0});
        const args=given ?? C.get(id).gen(C.ctx(),random);
        if (given===null && (!args || !C.when(id,args))) continue;
        const prev=M.song, n=edits.length;
        const result=await C.exec(id,args,{confirmed:true});
        if (given!==null) {
          assert.notEqual(result,false,id+' '+Doc.errors.at(-1));
          assert(edits.length>n,id+' emitted no ops');
        }
        if (id==='sound.edit') {
          const path=['tracks',track,'sounds'];
          assert(edits.slice(n).some(e=>e.message.ops.some(op=>O.equal(op,O.set(path,O.get(M.song,path))))));
          const first=track===0?['kit',0]:['patch'];
          const at=['tracks',track,...first,'ops',0];
          assert.notEqual(M.operatorFamily(O.get(prev,at)),M.operatorFamily(O.get(M.song,at)));
        }
        if (edits.length===n) assert(O.equal(prev,M.song),id+' changed the song silently');
      }
    },message=>{ if (message.t==='ops') edits.push({id,message}); });
    H.replyOverride=undefined;
    const seen=new Set(edits.map(x=>x.id));
    const sent=writers.filter(c=>seen.has(c.id)).length;
    console.log(writers.length+' declared writers, '+sent+' emitted, '+(seen.size-sent)+' other commands, '+edits.length+' batches');
    assert(seen.size>=600);
    assert.deepEqual(Doc.errors.slice(errors),[]);
    assert.deepEqual(C.argErrors,[]);
    const peer=await new Promise((resolve,reject)=>{
      const worker=new Worker(new URL(import.meta.url),{workerData:{start,edits},argv:[]});
      worker.once('message',resolve).once('error',reject).once('exit',code=>reject(Error('peer exited '+code)));
    });
    assert.deepEqual(peer,O.clone(M.song));
  });
}
