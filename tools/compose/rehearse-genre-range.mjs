// Rehearse the same composition jobs with very different resolved scores.
// The fixtures supply expectations only. The studio has no access to them.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fromCommands,laid} from '../../ui/lib/atlas/src/core.js';
import {bootKernel} from './rehearse-common.mjs';
const {win}=await bootKernel();
createRequire(import.meta.url)('../../ui/genre-studio-music.js');
createRequire(import.meta.url)('../../ui/genre-studio-map.js');
const {S88GenreStudio:G,S88:M,S88C:C}=win;
const out='build/genre-studios/';
mkdirSync(out,{recursive:true});
const cases=[
  ['MINUET',12,7,0],
  ['SHAABI',16,7,-50],
  ['GAMELAN',32,7,20],
  ['DRONE',16,5,0],
  ['BLUEGRASS',16,7,0]
];
for(const [name,steps,players,offset] of cases){
  const prep=await G.prepare(name), {plan,song}=prep;
  assert.deepEqual(plan,(await G.prepare(name)).plan);
  assert.deepEqual(G.compile({...M.band.genre(name),name:'Anonymous'},song).panels,plan.panels);
  assert.equal(plan.time.bar,steps);
  assert.equal(plan.panels.length,players);
  assert.equal(plan.panels.length,song.tracks.length);
  assert.deepEqual(plan.omitted,[]);
  G.start(prep,true);
  const studio=G.surface(plan),views=studio.views();
  const source=fromCommands(studio,{views}), root=source.commandView('studio');
  const part=()=>studio.position().parts[0], selected=source.commandView(part().panel.key);
  const read=()=>studio.guide(root.read());
  try{
    assert.equal(views.length,players+1);
    for(const aspect of [390/844,16/9]){
      const layout=laid(source,{aspect});
      try{
        for(const v of views){
          const {path}=await source.locate(v.key,{signal:new AbortController().signal});
          const chunk=await layout.chunk(path.at(-1)),i=chunk.ids.indexOf(v.key);
          assert(i>=0 && chunk.rects[i*4+2]>0 && chunk.rects[i*4+3]>0);
        }
      }finally{layout.close();}
    }
    // Write a phrase, undo the first entry and come back to it.
    const first=read();
    assert(first?.why,name);
    assert.equal(part().pat.notes.length,0);
    assert(selected.run(first.item.key,first.values).ok);
    assert.equal(part().pat.notes.length,1);
    root.history.undo();
    assert.equal(read()?.item.key,first.item.key);
    let n=0;
    while(read()){
      const a=read();
      assert(++n<=8);
      assert(selected.run(a.item.key,a.values).ok);
    }
    const line=part().pat.notes;
    assert.deepEqual(line.map(q=>[q.s,q.n,q.l]),part().panel.example.notes.map(q=>[q.s,q.n,q.l]));
    const solo=selected.read().find(i=>i.meta.kind==='solo');
    assert(selected.run(solo.key).ok);
    assert.deepEqual(M.song.tracks.map(t=>!!t.solo),M.song.tracks.map((_,t)=>t===part().track));
    const k=studio.position().clip.k, t=part().track;
    assert(root.run('form-clip-0').ok);
    assert(root.run('form-unsolo-'+t).ok);
    assert(!M.song.tracks.some(tr=>tr.solo));
    assert(root.run('form-clip-'+k).ok);
    const pitch=selected.read().find(i=>i.meta.kind==='pitch');
    assert.equal(pitch.meta.offset,offset,name+' '+pitch.meta.mark);
    const sounding=win.S88Heard.view(M.song,part().tr,studio.position().clip.bar*16).read(line[0]);
    assert.equal(Math.round(win.S88Lock.tuned(M.song,part().tr,sounding.n)-sounding.n*100),offset);
    const length=selected.read().find(i=>i.meta.kind==='length');
    const l=line[0].l===1?2:1;
    assert(selected.run(length.key,{l}).ok);
    assert.equal(part().pat.notes[0].l,l);
    root.history.undo();
    if(studio.position().pages>1){
      studio.turn(1);
      assert(!selected.run(length.key,{l}).ok);
      assert.equal(root.read().find(i=>i.meta.kind==='play').bind.bar,studio.position().clip.bar+steps/16);
      studio.turn(0);
    }
    G.start(prep);
    const {clip,all}=studio.position();
    const focus=C.front(), songBefore=JSON.stringify(M.song), edited=new Set();
    // Find each part at a real entrance. Change one sounding note or pad.
    // Check every other note, even if it starts on the same step.
    for(const c of all){
      assert(root.run('form-clip-'+c.k).ok);
      const pos=studio.position();
      for(let page=0;page<pos.pages;page++){
        studio.turn(page);
        for(const i of studio.read()){
          if(i.meta.panel!=='form' && !i.meta.rest) assert(i.enabled,i.key+' '+i.why);
        }
      }
      for(const p of pos.parts){
        if(!p.pat || edited.has(p.track)) continue;
        const scope=source.commandView(p.panel.key);
        for(let page=0;page<pos.pages;page++){
          studio.turn(page);
          const item=scope.read().find(i=>i.enabled && i.pressed && ['pitch','pads'].includes(i.meta.kind));
          if(!item) continue;
          assert(!source.commandView(plan.panels.find(x=>x.key!==p.panel.key).key).run(item.key).ok);
          const before=p.pat.notes, i=item.bind.i??before.findIndex(n=>n.s===item.bind.s);
          const change=item.meta.kind==='pitch'?{n:before[i].n+(before[i].n<72?1:-1)}:{};
          assert(scope.run(item.key,change).ok,item.key);
          const after=studio.position().parts.find(q=>q.track===p.track).pat.notes;
          if(change.n){
            assert.equal(after[i].n,change.n);
            assert.deepEqual(after.filter((_,j)=>j!==i),before.filter((_,j)=>j!==i));
          }else assert.equal(after.length,before.length-1);
          root.history.undo();
          assert.equal(JSON.stringify(M.song),songBefore);
          assert.equal(C.front().track,focus.track);
          edited.add(p.track);
          break;
        }
      }

    }
    assert.equal(edited.size,players);
    assert.deepEqual(win.S88Schema.validate(M.song),[]);
    const filename=out+name.toLowerCase();
    writeFileSync(filename+'.studio.json',JSON.stringify(plan,null,2)+'\n');
    writeFileSync(filename+'.json',JSON.stringify(M.song));
    console.log([name,plan.time.label,players+' editable parts',part().tr.name,n+' guided attacks',pitch.meta.mark].join(' · '));
    if(process.argv.includes('--audio')){
      const job=win.S88ExportPage.plan(M.song,{range:'bars',from:clip.bar+1,to:clip.bar+clip.bars*2,mix:true,tail:1,format:'16',rate:44100});
      assert(!job.error,job.error);
      const audio=await win.S88App.renderOffline(job);
      assert(audio.peak>0.001 && audio.seconds>0);
      writeFileSync(filename+'.wav',Buffer.from(await audio.blob.arrayBuffer()));
    }
  }finally{source.close();}
}
