import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { engine, init, M, pitchOf, clone, rms } from './hosts-kit.mjs';
await init(1);
const s = clone(M.song);
Object.assign(s.tracks[0], { mode:0, level:80, inserts:[],
  patch:M.patch({filter:0,cut:127,res:0,ops:[M.op({type:'OSC',wave:0,level:80,env:{a:5,d:100,s:100,r:110}})]}) });
const hz = e => Math.round(pitchOf(e.play(.25)).hz);
const another = JSON.stringify({...s,name:'Another'});
test('Play keeps the held pitch',async()=>{
  const e=await engine(s);
  e.call('noteOn',0,57,110); e.call('pitchBend',0,12); assert.equal(hz(e),440);
  e.call('play'); assert.equal(hz(e),440);
});
test('the pitch wheel moves a release',async()=>{
  const e=await engine(s);
  e.call('noteOn',0,57,110); assert.equal(hz(e),220);
  e.call('noteOff',0,57); e.play(.01); e.midi(0xe0,127,127); e.play(.04);
  assert.equal(hz(e),247);
});
test('nonfinite bend refused',async()=>{
  const e=await engine(s);
  assert.equal(e.call('pitchBend',0,NaN),false);
});
test('twelve unbent songs, two seconds of stereo each',async()=>{
  const baseline = {
    "acid-jam": "88373201790d9547586c91504467e5667439026445cdae2d7be0d13d4b59c731",
    "acid-line": "75a786a13e75a1fb85e84f58b9e0a9c41c48a99609951d2d3461e93fd5d9a46b",
    "band-acid-house": "b4fdc6a3c0aeeec20c53fb21dc4dbaf3000309f0bf7a5a4b10ec719f1b37bbb4",
    "band-afrobeat": "aa4cd9fe142b957afe458be8c596032b35bbb7c4216faa1ad6ef9236cb8c6206",
    "band-bossa": "7bf2452addaef3a6e5056ccb84e389d8873f7eadc4cb5458860e94cd870c3509",
    "band-jazz": "31540cca0c3c66d6a7298d49576cf64e02efb055abeaeedfaaa375d7c3ea66c1",
    "band-river-road": "75651334bf65c0995c851db27c26345772e316ab3f78097d40f50b684f272ac7",
    "channel-88": "2b73e822310e9b4cf59a80cffc27364ecbc0056a83c5288b16885783767f0494",
    "chant-beat": "1c627be430aa8c687d89a31a42c3a85d844458031c9f8b3a1ee0916fa945c87f",
    "choir": "d7125c3038281728c4d4824b49c613d5b38bcd4ecf932dd5e4cb278a4727e050",
    "euclid": "5e8810728e330548bb9e00df8264eaed84f097209710ff56b491814c80a24ee5",
    "first-light": "c99a3aefa4f9658813b4a199c85c9e2a5d32be5984aae8284f8c177ac3875ab1"
};
  for(const [name, hash] of Object.entries(baseline)){
    const song=JSON.parse(readFileSync(new URL('../ui/songs/'+name+'.json',import.meta.url)));
    const e=await engine(song);
    e.call('transport',{mode:'SONG'}); e.call('play');
    const {l,r}=e.stereo(2); assert(rms(l)>1e-6 && rms(r)>1e-6,name);
    let peak=0; for(let i=0;i<l.length;i++) peak=Math.max(peak,Math.abs(l[i] ?? NaN),Math.abs(r[i] ?? NaN));
    assert(peak<=1.0,`${name} clipped: peak=${peak}`);
    assert.equal(createHash('sha256').update(l).update(r).digest('hex'),hash,name);
  }
});
test('a preview slide belongs to one note through release',async()=>{
  const e=await engine(s);
  e.call('noteOn',0,57,110);e.call('pitchBend',0,12,57);
  e.play(.1);assert.equal(hz(e),440);
  e.call('noteOff',0,57);assert.equal(hz(e),440);
  e.play(1);e.call('noteOn',0,57,110);assert.equal(hz(e),220);
  e.call('noteOff',0,57);e.play(1);e.call('noteOn',0,57,110);e.call('pitchBend',0,0,57);
  assert(Math.abs(pitchOf(e.play(.03)).hz-220)<4,'no chirp from the last slide');
});
test('soft release keeps the wheel active until it moves',async()=>{
  const e=await engine(s);
  e.call('noteOn',0,57,110);e.call('pitchBend',0,12);e.play(.15);
  e.call('allOffSoft');e.play(.01);
  const tail=()=>{const a=e.play(.03);assert(rms(a)>.0001);return Math.round(pitchOf(a).hz);};
  assert.equal(tail(),440);
  e.call('pitchBend',0,0);e.play(.04);assert.equal(tail(),220);
});

for(const r of [1,5000])test('the next sung syllable starts free of the last voice, release '+r,async()=>{
  process.env.ENGINE=process.env.S88_ENGINE_DIR || 'ui';
  const {patchOf,start}=await import('../tools/sing/engine/hear.mjs');
  const e=await start();
  const notes=[{s:1,n:60,v:100,l:4,w:'la',x:{b:[0,12,4,12]}},{s:8,n:64,l:8,w:'la',v:100}];
  const patch=patchOf({env:{a:1,d:1,s:100,r}});
  const song={v:4,bpm:120,tracks:[{mode:1,patch,patterns:[{len:64,notes}],level:80}]};
  e.call('setSong',JSON.stringify(song)); e.process(4800);e.call('play');
  // The singer starts her consonant before the new synth voice strikes.
  // Check that precise entrance, including phase. The steady vowel alone
  // sounds at the correct frequency even with the stale expression bug.
  const onset=e.process(96000)[0].subarray(42000,54000);
  assert.equal(createHash('sha256').update(onset).digest('hex'),'4ca58954be5a286efcb77f5d5ba9558673530cf96b4a0892f257657a6ef04b29');
});
