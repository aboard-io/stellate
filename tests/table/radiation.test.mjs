// The real engine, with the close microphone turned down. Compare identical
// attacks in the free field, before any wall can return the sound.
import test from 'node:test';
import assert from 'node:assert/strict';
import { table, SR, same } from './harness.mjs';
import { band, play } from './room.test.mjs';

async function capture(kind, turn, mics, walls, blocks = [128]) {
  const state = table([[kind, 0, 0, {}, turn]], [], { from:'KEYS', mics,
    room: { w:4000, d:4000, h:1500, mix:100, walls } });
  const song = band(state, [{ slot:0, notes:[[0,kind==='snare'?38:52,2,115]], more:{level:0} }]);
  return (await play(song)).render(.16, blocks);
}
function brightness(a) {
  let power=0, high=0;
  for(let i=1;i<SR*.06;i++){
    power+=a[i]*a[i];
    high+=(a[i]-a[i-1])**2;
  }
  assert(power>1e-6);
  return high/power;
}
test('the front of the guitar projects more treble at equal distance, and turns with the box', async()=>{
  for(const [turn,mics] of [[0,[[0,104.6,35],[0,-95.4,35]]],[90,[[-104.6,0,35],[95.4,0,35]]]]){
    const a=await capture('guitar',turn,mics,'WOOD');
    const front=brightness(a.L),back=brightness(a.R);
    assert(front>1.25*back,JSON.stringify({turn,front,back}));
    same(a,await capture('guitar',turn,mics,'WOOD',[11,73,128,49]));
  }
});
test('the high ceiling returns the snare after the full reflected path, beyond the old delay buffer',async()=>{
  const go=wall=>capture('snare',0,[[0,60,120],[10,60,120]],wall);
  const hard=await go('STONE'),soft=await go('CURTAIN');
  const first=hard.L.findIndex(v=>Math.abs(v)>1e-6);
  const bounce=hard.L.findIndex((v,i)=>Math.abs(v-soft.L[i])>1e-6);
  const excess=(bounce-first)*34300/SR;
  const predicted=Math.hypot(60,3000-72-120)-Math.hypot(60,120-72);
  assert(first>=0&&Math.abs(excess-predicted)<10,JSON.stringify({first,bounce,excess,predicted}));
});

test('a finite baffle screens only the rays that cross its face',async()=>{
  const go=async (loss,turn,y=0)=>{
    const s=table([['snare',-110,0],['baffle',0,y,{LOSS:loss},turn]],[],{
      mics:[[110,0,72],[110,0,72]],chosen:0,from:'KEYS',
      room:{w:4000,d:4000,h:1500,mix:100,walls:'WOOD'}});
    const b=(await play(band(s,[{slot:0,notes:[[0,38,1,110]]}]))).render(.05);
    // The reflected ray goes under the screen where it meets the floor.
    // Only compare the direct attack before that second arrival.
    const at=b.L.findIndex(v=>Math.abs(v)>1e-8);
    assert(at>=0);
    const length=Math.floor((Math.hypot(220,144)-220)*SR/34300)-5;
    const energy=xs=>Math.sqrt(xs.reduce((sum,v)=>sum+v*v,0));
    return {direct:energy(b.L.slice(at,at+length)),all:energy(b.L)};
  };
  const bare=await go(0,0), blocked=await go(100,0);
  assert(bare.direct>.01 && blocked.direct<bare.direct*.08 && blocked.direct>bare.direct*.02);
  assert(blocked.all>bare.all*.2 && blocked.all<bare.all*.7);
  assert(Math.abs((await go(100,90,20)).all-bare.all)<bare.all*.01);
  assert(Math.abs((await go(100,0,90)).all-bare.all)<bare.all*.01);
});

test('the first piano arrival follows the nearer soundboard patch when turned', async()=>{
  const mics=[[0,160,72],[38,160,72]];
  for (const turn of [0,90]) {
    const s=table([['piano',0,0,{},turn]],[],{from:'KEYS',mics,
      room:{w:4000,d:4000,h:1500,mix:100,walls:'WOOD'}});
    const a=(await play(band(s,[{slot:0,notes:[[0,50,2,110]]}]))).render(.05);
    const [l,r]=[a.L,a.R].map(c=>c.findIndex(v=>Math.abs(v)>1e-7));
    const cm=(l-r)*34300/SR;
    const expected=turn ? 122-Math.hypot(38,122) : Math.hypot(38,160)-160;
    assert(l>=0 && r>=0 && Math.abs(cm-expected)<1,JSON.stringify({turn,cm,expected}));
  }
});
