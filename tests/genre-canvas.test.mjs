// In-memory audition → Arrange → Canvas. Exercise the same commands as
// the line handles and the freehand pen, then inspect what was written.
import assert from 'node:assert/strict';
import test from 'node:test';
import {openEditor} from '../tools/compose/genre-stage.mjs';
const {win,open}=await openEditor();
const {S88:M,S88Chalk:K,S88C:C,S88App:A,S88Lock:L}=win;
await A.chalk.ready();

/** @template T @param {T|null|undefined} value @returns {T} */
function present(value){assert(value!=null);return value;}
/** @param {string} name */
async function load(name){
  const map=await open(name);
  assert((await map.run('studio-hear')).ok);
  assert((await map.run('studio-make',{},{confirmed:true})).ok);
  const [drums,bass,chords,lead]=M.song.band.members;
  return /** @type {const} */ ([present(drums),present(bass),present(chords),present(lead)]);
}
/** @param {string} id @param {StageJson} args */
async function run(id,args){
  assert(C.can(id,args),id);
  assert.notEqual(await C.exec(id,args),false,id);
  assert.deepEqual(win.S88Schema.validate(M.song),[]);
}
const board=(/** @type {number} */ t)=>K.board(M.song,t);
const line=(/** @type {number} */ t)=>present(board(t).list.find(r=>r.q.lock?.rhythm?.id==='genre'));
/** @param {number} t @param {number[][]} points */
const draw=(t,points)=>run('chalk.draw',{t,strokes:[K.stroke(0,points)]});
const onsets=(/** @type {StageStroke} */ r)=>[...new Set(r.notes.map(n=>n.at))];

test('Minuet · generate a metered phrase, vary the same gesture, follow changing chords, return to free drawing',async()=>{
  const [,bass,chords,lead]=await load('MINUET');
  const g=present(K.brush(M.song,lead));
  assert.equal(g.period,4*12);
  assert.deepEqual(g,K.sketch(M.song,lead,0));
  await draw(lead,[[0,6320,94],[12,7100,94],[24,6350,94],[36,6600,94]]);
  const first=line(lead), beats=onsets(first);
  assert.deepEqual(beats,g.hits.filter(x=>x<36));
  const gaps=beats.slice(1).map((x,i)=>x-present(beats[i]));
  assert(gaps.includes(2)&&gaps.includes(4),'eighth and quarter pulses');
  assert(first.notes.some(n=>n.c>=6900));
  for(const n of first.notes)assert(L.linesAt(M.song,present(M.song.tracks[lead]),{to:'key'},n.at).some(x=>x.c===n.c));
  await run('chalk.rhythm',{t:lead,id:'genre',turn:1,list:[first.i]});
  assert.notDeepEqual(onsets(line(lead)),beats);
  assert.deepEqual(line(lead).q.m,first.q.m);
  assert(!C.can('chalk.rhythm',{t:lead,id:'genre',turn:64}));
  await run('chalk.line',{t:chords,from:0,to:36,y:6200});
  const notes=line(chords).notes;
  assert.equal(notes.filter(n=>n.at===0).length,3);
  assert.notEqual(present(notes[0]).c,present(notes.find(n=>n.at>=24)).c);
  for(const n of notes)assert(L.linesAt(M.song,present(M.song.tracks[chords]),{to:'chord'},n.at).some(x=>x.c===n.c));
  const s=JSON.parse(JSON.stringify(M.song));
  assert.deepEqual(K.board(s,chords).list.find(r=>r.q.straight)?.notes,notes);
  await run('chalk.rhythm',{t:bass,id:'hold'});
  await run('chalk.line',{t:bass,from:0,to:12,y:4300});
  assert.equal(K.brush(M.song,bass),null);
  assert.equal(board(bass).list.find(r=>r.q.straight)?.notes[0]?.len,12);
  await run('chalk.new',{kind:'chords'});
  const fresh=M.song.tracks.length-1;
  await draw(fresh,[[0,6300,64],[36,6500,72]]);
  assert.equal(line(fresh).notes.filter(n=>n.at===0).length,3);
  assert.equal(line(fresh).q.lock?.rhythm?.period,48);
});

test('Acid House · rising and falling gestures reshape the actual beat, keeping the kick',async()=>{
  const [t]=await load('ACID HOUSE');
  const high=(M.padsOf(present(M.song.tracks[t]))-1)*100+50;
  const written=()=>board(t).list.flatMap(r=>r.notes).filter(n=>n.at<16);
  await draw(t,[[0,50,96],[16,50,96]]);
  const quiet=written();
  assert.deepEqual(quiet.map(n=>n.at),[0,4,8,12]);
  await draw(t,[[0,high,96],[16,high,96]]);
  const busy=written();
  assert(busy.length>quiet.length && new Set(busy.map(n=>n.pad)).size>=3);
  assert(quiet.every(q=>busy.some(z=>z.pad===q.pad && z.at===q.at && z.v>q.v)));
  assert.equal(busy.length,line(t).notes.length,'no original hits doubled under ink');
  await draw(t,[[0,50,96],[8,high,96],[16,50,96]]);
  const arch=written();
  assert(arch.length>quiet.length && arch.length<busy.length);
  assert(present(arch.find(n=>n.at===8)).v>present(arch.find(n=>n.at===0)).v);
  assert.equal(present(M.song.tracks[t]).patterns.flatMap(p=>p.notes).filter(n=>n.ink).length,arch.length);
  await run('chalk.rhythm',{t,id:'hold'});
  await draw(t,[[19,250,96]]);
  assert(board(t).list.some(r=>r.notes.some(n=>n.at===19&&n.pad===2)));
});

test('Minuet · writing successive bars replaces generated voicings without touching another layer',async()=>{
  const [,,chords,lead]=await load('MINUET');
  for(const t of [lead,chords]){
    const before=board(t).list.flatMap(r=>r.notes).filter(n=>n.at>=48);
    for(let bar=0;bar<3;bar++){
      await run('chalk.line',{t,y:6500,from:12*bar,to:12*(bar+1)});
      assert(!board(t).list.some(r=>r.q.source && present(r.notes[0]).at<12*(bar+1)));
    }
    assert.deepEqual(board(t).list.flatMap(r=>r.notes).filter(n=>n.at>=48),before);
    await run('chalk.layer',{t,add:true});
    await run('chalk.line',{t,y:5500,from:0,to:12});
    const extra=present(board(t).list.find(r=>(r.q.layer??0)>0 && !r.q.source)).notes;
    await run('chalk.layer',{t,layer:0});
    await run('chalk.line',{t,y:7100,from:0,to:12});
    assert.deepEqual(board(t).list.find(r=>(r.q.layer??0)>0 && !r.q.source)?.notes,extra);
    const opening=board(t).list.find(r=>!r.q.layer && !r.q.source && r.notes[0]?.at===0);
    assert(present(opening?.notes[0]).c>6700);
  }
});
