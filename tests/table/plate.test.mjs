import test from 'node:test';
import assert from 'node:assert/strict';
import {standard, table, start, peak, rms, same, SR, T} from './harness.mjs';
import {band, play} from './room.test.mjs';

standard('plate');

async function driven(set, wired=true) {
  const s=table([['snare',-110,0],['plate',0,0,set],['out',110,0]],
    [...(wired?[[0,0,1,0,65]]:[]),[1,0,2,0,90]],{from:'KEYS',chosen:0,cloth:1});
  return (await start(s,{notes:[[0,38,1,110]]})).render(1);
}

test('the two pickups sample different positions on the same vibrating sheet',async()=>{
  const a=await driven({}), b=await driven({LEFT:50});
  const delta=k=>Math.sqrt(a[k].reduce((sum,v,i)=>sum+(v-b[k][i])**2,0)/SR);
  // There is a little crossfeed at the stereo master.
  assert(delta('L')>.01 && delta('L')>5*delta('R'));
  assert(rms(a,SR*.65)>50*rms(await driven({DAMP:100}),SR*.65));
  assert.equal(peak(await driven({DRIVE:0})),0);
});

test('two pressure samples can excite the suspended plate without wiring',async()=>{
  const a=await driven({HEARS:100},false), b=await driven({},false);
  assert(a.L.some((v,i)=>Math.abs(v-b.L[i])>.001));
});

test('Steel and felt loads both players and retains all placements and connections', async()=>{
  const p=T.START.find(p=>p.id==='plate-room'), s=T.state(p);
  for (const t of p.things) {
    const q=T.at(s,t.slot);
    assert.equal(t.x,q.x); assert.equal(t.y,q.y);
  }
  assert.equal(s.strings.length,2);
  const go=async blocks=>(await play(band(s,p.players))).render(1,blocks);
  const a=await go([128]);
  assert(rms(a)>.001 && peak(a)<2);
  same(a,await go([11,73,128,49]),2e-6);
});
