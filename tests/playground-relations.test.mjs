// node --test tests/playground-relations.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const loaded=runInNewContext(readFileSync(new URL('../ui/os/app/playground-relations.js',import.meta.url),'utf8')+
  '\nwindow.S88FieldRelations.apply',{window:{}});
/** @param {unknown} value @returns {value is ((frame:ReturnType<typeof duet>,opts:object)=>{mode:string;changed:boolean;from:number;to:number;step:number})} */
function callable(value){return typeof value==='function';}
assert(callable(loaded));
const apply=loaded;
const scale=[0,2,4,5,7,9,11];
/** @param {number} i @param {string} role @param {number[]} starts @param {(number|number[])[]} pitches */
function player(i,role,starts,pitches){
  const line=starts.flatMap((s,j)=>[pitches[j]??[]].flat().map(n=>({s,n,l:3,v:90,a:1})));
  return {i,role,starts,line};
}
function duet(){
  return {players:[player(0,'melody',[0,4,8],[60,62,64]),player(1,'harmony',[0,4,8],[67,67,67])],
    turn:{lead:0,answer:-1,step:-1,bars:3,position:2}};
}
/** @param {ReturnType<typeof duet>} frame @param {string} mode @param {object} extra */
function play(frame,mode,extra={}){
  return apply(frame,{mode,amount:100,from:-1,to:-1,bar:2,width:14,scale,practices:[],...extra});
}
/** @param {ReturnType<typeof player>|undefined} p */
const starts=p=>Array.from(p?.starts||[]);
/** @param {ReturnType<typeof player>|undefined} p */
const pitches=p=>Array.from(p?.line||[],n=>n.n);

test('interlock fills uneven groups and carries the whole voicing',()=>{
  const f=duet();
  f.players[1]=player(1,'harmony',[0,4,8],[[52,55],55,[53,57]]);
  const result=play(f,'interlock');
  assert.deepEqual({...result},{mode:'interlock',from:0,to:1,changed:true,step:2});
  assert.deepEqual(starts(f.players[1]),[2,6,11]);
  assert.deepEqual(f.players[1].line.map(n=>n.s),[2,2,6,11,11]);
  assert.deepEqual(pitches(f.players[1]),[52,55,55,53,57]);
});
test('gradual convergence and divergence use the reported phrase position',()=>{
  for(const mode of ['converge','diverge']){
    const phases=[];
    for(const position of [0,1,2]){
      const f=duet();
      f.turn.position=position;
      if(mode==='converge')f.players[1]=player(1,'harmony',[2,6,11],[67,67,67]);
      play(f,mode);
      phases.push(f.players[1]?.starts[0]);
    }
    assert.deepEqual(phases,mode==='converge'?[2,1,0]:[0,1,2]);
  }
});
test('shadow follows late, heterophony outlines, counterpoint moves contrary',()=>{
  const shadow=duet();
  play(shadow,'shadow');
  assert.deepEqual(starts(shadow.players[1]),[2,6,10]);
  const shared=duet();
  shared.players[1]=player(1,'voice',[1,5,9],[72,72,72]);
  play(shared,'heterophony');
  assert.deepEqual(pitches(shared.players[1]),[72,74,76]);
  assert.deepEqual(starts(shared.players[1]),[1,5,9]);
  const counter=duet();
  play(counter,'counterpoint');
  const line=pitches(counter.players[1]);
  assert(line[0]!==undefined&&line[2]!==undefined&&line[0]>line[2]);
  assert(line.every(n=>scale.includes(n%12)));
});
test('pedal sustains a bass, trade passes the foreground, space keeps the breath',()=>{
  const f=duet();
  f.players.push(player(2,'bass',[1,6],[41,43]));
  play(f,'pedal');
  assert.deepEqual(f.players[2]?.line,[{s:1,n:41,l:13,v:90,a:1}]);
  for(const bar of [0,1]){
    const pair=duet();
    play(pair,'trade',{bar});
    const a=pair.players[bar]?.line[0],b=pair.players[1-bar]?.line[0];
    assert(a&&b&&a.v>b.v);
  }
  const open=duet();
  open.players[1]=player(1,'harmony',[0,3,4],[60,62,64]);
  play(open,'space');
  assert.deepEqual(starts(open.players[1]),[3]);
  assert.equal(open.players[1]?.line[0]?.l,1);
});
test('auto listens to the practice, attacks and written dialogue',()=>{
  for(const [practice,expected] of [['HETEROPHONY','heterophony'],['DRONE','pedal'],['INTERLOCK','interlock'],['FLEXIBLE','space'],['RESPONSE','trade'],['','interlock']]){
    const f=duet();
    assert.equal(play(f,'auto',{practices:[practice]}).mode,expected);
  }
  const f=duet();
  f.turn.answer=1;
  const original=structuredClone(f);
  assert.equal(play(f,'auto').changed,false);
  assert.deepEqual(f,original);
  const chosen=play(f,'auto',{from:0,to:1});
  assert.equal(chosen.changed,true,'an explicit connection survives a written reply');
  assert.deepEqual([chosen.from,chosen.to],[0,1]);
});
test('choosing the lead as follower picks another pitched player to listen to',()=>{
  const f=duet();
  f.players.unshift(player(3,'drums',[0,4],[0,1]));
  const result=play(f,'heterophony',{to:0});
  assert.equal(result.from,1);
  assert.equal(result.to,0);
  assert.deepEqual(pitches(f.players[0]),[0,1]);
});
test('muted, self, disabled or drum pitch requests leave notes alone',()=>{
  for(const params of [{amount:0},{from:1,to:1},{from:4},{to:2},{from:3,to:1}]){
    const f=duet();
    f.players.push(player(2,'voice',[],[]),player(3,'drums',[0,4],[0,1]));
    const original=structuredClone(f);
    assert.equal(play(f,'counterpoint',params).changed,false);
    assert.deepEqual(f,original);
  }
});
test('stable across sparse and dense takes in several meters',()=>{
  for(const width of [6,12,14,16,20,28])for(const amount of [0,35,100]){
    for(const mode of ['auto','interlock','heterophony','shadow','counterpoint','pedal','trade','converge','diverge','space']){
      const f=duet(),steps=Array.from({length:width},(_,i)=>i);
      f.players[0]=player(0,'melody',steps.filter(s=>s%3===0),steps.map(s=>60+s));
      f.players[1]=player(1,'harmony',steps.filter(s=>s%5!==0),steps.map(()=>[55,60,67]));
      const other=structuredClone(f),before=structuredClone(f.players);
      const result=play(f,mode,{amount,width});
      assert.deepEqual(play(other,mode,{amount,width}),result);
      assert.deepEqual(other,f);
      if(!result.changed)assert.deepEqual(f.players,before);
      for(const p of f.players){
        assert(p.line.length);
        assert.deepEqual(starts(p),[...new Set(p.line.map(n=>n.s))].sort((a,b)=>a-b));
        for(const n of p.line)assert(n.s>=0&&n.s<width&&n.v>=1&&n.v<=127&&n.l>0&&n.n>=0&&n.n<=127);
      }
    }
  }
});

test('a continuous kit leaves openings between accents, and a full reply can accent them',()=>{
  const f=duet();
  const steps=Array.from({length:12},(_,i)=>i);
  f.players[0]=player(0,'drums',steps,steps.map(i=>i%3?[3]:[0,3]));
  f.players[1]=player(1,'harmony',[0,3,6,9],[60,65,67,64]);
  const original=structuredClone(f.players[0]);
  assert(play(f,'interlock',{width:12,from:0,to:1,amount:68}).changed);
  assert.deepEqual(f.players[0],original);
  assert.deepEqual(starts(f.players[1]),[1,4,7,10]);
  const pads=pitches(f.players[0]);
  assert(play(f,'shadow',{width:12,from:1,to:0,amount:68}).changed);
  assert.deepEqual(pitches(f.players[0]),pads);
  assert.deepEqual(starts(f.players[0]),steps);
  assert(f.players[0].line.some(n=>n.v<70));
});

test('doubled parts can converge and vary inside the shared degrees',()=>{
  const f=duet();
  f.turn.position=0;
  assert(play(f,'converge',{from:0,to:1}).changed);
  const close=duet();
  assert(!play(close,'converge',{from:0,to:1}).changed);
  close.players[1]=player(1,'voice',[0,4,8],[72,74,76]);
  assert(play(close,'heterophony',{from:0,to:1,scales:[undefined,[0,2,4,10]]}).changed);
  assert.deepEqual(pitches(close.players[1]),[72,70,72,74,76]);
});

test('a held reply can respond to a turn after its onset',()=>{
  const f=duet();
  f.players[1]=player(1,'bass',[0],[48]);
  const n=f.players[1].line[0];assert(n);n.l=12;
  assert(play(f,'heterophony',{from:0,to:1}).changed);
  assert.deepEqual(starts(f.players[1]),[0,4]);
  assert.deepEqual(pitches(f.players[1]),[48,50]);
  assert.equal(f.players[1].line.reduce((s,v)=>s+v.l,0),12);
});
