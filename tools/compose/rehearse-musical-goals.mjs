// Rehearse through the same placements that the Atlas sees. All expectations
// here are independent of the routes and suggested pitches in the compiler.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fromCommands} from '../../ui/lib/atlas/src/core.js';
import {bootKernel} from './rehearse-common.mjs';
const {win,H}=await bootKernel();
const require=createRequire(import.meta.url);
require('../../ui/genre-studio-music.js');
require('../../ui/genre-studio-map.js');
const {S88GenreStudio:G,S88:M,S88Heard:heard,S88Lock:lock}=win;
const dir='build/musical-goals/';
mkdirSync(dir,{recursive:true});
async function listen(file,c){
  if(!process.argv.includes('--audio')) return;
  const job=win.S88ExportPage.plan(M.song,{range:'bars',from:c.bar+1,to:c.bar+c.bars,mix:true,tail:1,format:'16',rate:44100});
  assert(!job.error,job.error);
  const audio=await win.S88App.renderOffline(job);
  assert(audio.peak>0.001 && audio.seconds>0);
  writeFileSync(dir+file+'.wav',Buffer.from(await audio.blob.arrayBuffer()));
}
async function play(name,checks){
  const prep=await G.prepare(name),{plan,song}=prep;
  const other=G.compile({...M.band.genre(name),name:'Unnamed'},{...song,band:{...song.band,genre:'Unnamed'}});
  assert.deepEqual(other.music,plan.music);
  assert.deepEqual(G.compile(M.band.genre(name),song,()=>false).music,[]);
  G.start(prep);
  const studio=G.surface(plan),source=fromCommands(studio,{views:studio.views()});
  const map=source.commandView('studio');
  try{
    for(const [kind,expected,actions] of checks){
      const item=type=>map.read().find(i=>i.meta.kind===type && i.meta.evidence.kind===kind);
      const advice=()=>item('phrase');
      const status=()=>item('listen').meta.evidence;
      assert(advice(),name+' '+kind);
      if(advice().command==='section.select') assert(map.run(advice().key).ok);
      const {clip}=studio.position(), lead=()=>studio.position().parts.find(x=>x.panel.key==='lead');
      const before=JSON.stringify(M.song),file=name.toLowerCase()+'-'+kind;
      await listen(file+'-before',clip);
      const start=H.calls.length;
      assert(map.run(item('listen').key).ok);
      H.frames(3);
      assert(H.calls.slice(start).some(([cmd,a])=>cmd==='locate'&&a.bar===status().from));
      assert(map.run('form-stop').ok);
      const moves=[];
      while(advice()){
        const a=advice(), remaining=actions-moves.length;
        assert(remaining>0 && a.enabled && a.meta.why,a.why);
        assert.equal(status().path.length,remaining);
        assert.equal(a.command,kind==='modulation'?'note.add':'note.edit');
        const old=JSON.stringify(M.song);
        assert(map.run(a.key).ok);
        assert.equal(studio.position().page,a.meta.evidence.page);
        assert(!map.run(a.key).ok,'stale move must not replay');
        map.history.undo();
        assert.equal(JSON.stringify(M.song),old);
        assert.deepEqual(advice().bind,a.bind);
        map.history.redo();
        moves.push(a.meta.why);
      }
      assert.equal(moves.length,actions);
      assert.deepEqual(status().facts,status().known);
      const {tr,pat,track,pattern}=lead(), old=JSON.parse(before);
      const view=heard.view(M.song,tr,clip.bar*16);
      const pitches=pat.notes.slice().sort((a,b)=>a.s-b.s).map(q=>Math.round(lock.tuned(M.song,tr,view.read(q).n)));
      assert.deepEqual(pitches.slice(-expected.length),expected);
      const prior=old.tracks[track].patterns[pattern];
      if(kind==='modulation'){
        assert.deepEqual(pat.notes.slice(0,prior.notes.length),prior.notes);
        assert.equal(G.compile(M.band.genre(name),M.song).music[0].clip,clip.k);
        // A different note in the turn must not be mistaken for a visit,
        // overwritten or counted just because the user tried the button.
        studio.turn(2);
        const changed=map.read().find(i=>i.group==='lead'&&i.meta.kind==='pitch'&&i.meta.step===40);
        assert(changed);
        assert(map.run(changed.key,{n:pat.notes[prior.notes.length].n}).ok);
        assert(!status().known.includes('visit'));
        assert(!advice());
        map.history.undo();
      }else{
        assert.deepEqual(pat.notes.slice(0,-1),prior.notes.slice(0,-1));
        // A correct melody over a wrong bass is insufficient.
        const bass=map.read().find(i=>i.group==='bass' && i.meta.kind==='pitch' && i.meta.column===0);
        assert(bass);
        assert(map.run(bass.key,{n:bass.fields[0].value+1}).ok);
        assert(!item('listen'));
        map.history.undo();
      }
      prior.notes=pat.notes;
      assert.deepEqual(JSON.parse(JSON.stringify(M.song)),JSON.parse(JSON.stringify(old)));
      assert.deepEqual(win.S88Schema.validate(M.song),[]);
      await listen(file+'-after',clip);
      console.log(name,kind,moves.join(' '));
    }
    writeFileSync(dir+name.toLowerCase()+'.json',JSON.stringify(M.song));
  }finally{source.close();}
}
await play('MINUET',[['half',[7400],1],['authentic',[7900],1]]);
await play('SHAABI',[['modulation',[6200,6350,6500,6700,6800,7100,7200,7100,6800,6700,6500,6350,6200],3]]);
// Unseen scores, other keys, same rules.
await play('WALTZ',[['half',[6900],1]]);
await play('MAHRAGANAT',[['modulation',[7300,7450,7600,7800,7900,8200,8300,8200,7900,7800,7600,7450,7300],3]]);

if(process.argv.includes('--catalog')){
  const rows=[];
  for(const {name} of M.band.genres()){
    const {plan,song}=await G.prepare(name);
    const scale=win.S88World.now(song).scale;
    const row={name,scale:scale?.id||song.scale,maqam:scale?.kind==='maqam',goals:[],suggestions:[]};
    if(plan.music.length){
      G.start({plan,song});
      const studio=G.surface(plan);
      for(const i of studio.read()){
        if(i.meta.kind==='listen') row.goals.push(i.meta.evidence.kind);
        if(i.meta.kind==='phrase'&&i.enabled) row.suggestions.push(i.meta.evidence.kind);
      }
      for(const kind of row.suggestions){
        let edits=0;
        while(true){
          const idea=studio.ideas(studio.read(),kind);
          assert.equal(idea?.evidence.kind,kind,name);
          if(!idea.change){
            assert.deepEqual(idea.evidence.known,idea.evidence.facts,name);
            break;
          }
          assert(++edits<=4 && idea.change.enabled,name);
          assert(studio.run(idea.change.key).ok,name);
        }
        assert.deepEqual(win.S88Schema.validate(M.song),[],name);
      }
    }
    rows.push(row);
  }
  writeFileSync(dir+'catalog.json',JSON.stringify(rows,null,2));
  for(const key of ['goals','suggestions']){
    const count=kind=>rows.filter(r=>r[key].includes(kind)).length;
    console.log(key,rows.filter(r=>r[key].length).length,'of',rows.length,
      'half',count('half'),'authentic',count('authentic'),'modulation',count('modulation'),'of',rows.filter(r=>r.maqam).length,'maqam scores');
  }
}
