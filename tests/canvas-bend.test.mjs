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
for (const cmd of ['stop','allOff','setSong']) test(cmd+' leaves the next key unbent', async()=>{
  const e=await engine(s);
  e.call('pitchBend',0,12);
  e.play(.02);
  if(cmd==='setSong')e.call(cmd,another);else e.call(cmd);
  e.play(.02); e.call('noteOn',0,57,110); assert.equal(hz(e),220);
});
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
test('load before first block',async()=>{
  const e=await engine(s,false);
  e.call('pitchBend',0,12); e.call('setSong',another);
  e.call('noteOn',0,57,110); assert.equal(hz(e),220);
});
test('same title and seed still allow a new document',async()=>{
  const e=await engine(s);
  e.call('pitchBend',0,12); e.play(.02);
  e.call('setSong',JSON.stringify({...s,id:'other'}));
  e.call('noteOn',0,57,110); assert.equal(hz(e),220);
});
test('a bend between a load and an edit belongs to the new song',async()=>{
  const e=await engine(s);
  e.call('setSong',another); e.call('pitchBend',0,12);
  assert.equal(e.call('setSong',JSON.stringify({...s,name:'Another',bpm:135}),'edit'),true);
  e.call('noteOn',0,57,110); assert.equal(hz(e),440);
});
test('bend on the last block before replacement stays behind',async()=>{
  const e=await engine({...s,bpm:120});
  e.call('play'); e.play(1);
  e.call('replaceSong',another); e.play(1);
  e.call('pitchBend',0,12); e.play(.02);
  e.call('noteOn',0,57,110); assert.equal(hz(e),220);
});
test('a full queue cannot strand a key',async()=>{
  const e=await engine(s);
  e.call('noteOn',0,57,110); e.play(.02);
  for(let i=0;i<1100;i++) e.call('pitchBend',0,12);
  for(let i=0;i<32;i++) e.call('modWheel',0);
  assert.equal(e.call('noteOff',0,57),true);
  e.play(1); const level=rms(e.play(.1)); assert(level<.0001,String(level));
});
test('nonfinite bend refused',async()=>{
  const e=await engine(s);
  assert.equal(e.call('pitchBend',0,NaN),false);
});
test('twelve unbent songs, two seconds of stereo each',async()=>{
  const baseline = {
    "acid-jam": "cc316befe8db9353ce5597aa162303ffca49bea43dd53aa46834c94ce90b24dc",
    "acid-line": "e69b10bc6c42a88da4e6cf9396a653777baca7e8ee416c4b7bfefb3de1a369db",
    "band-acid-house": "a598067a311e77edae562aed31cc30201710360bcaf7b678e51385d61faad566",
    "band-afrobeat": "aa4cd9fe142b957afe458be8c596032b35bbb7c4216faa1ad6ef9236cb8c6206",
    "band-bossa": "c7e7b8ef01238dbacf2b3d83beeebea6b2c38557a78740b86a47c551c46daa8d",
    "band-jazz": "c995461b484f6de716851d65f6df34569a446c51e3a7ed61160549ad0a3f9dc4",
    "band-river-road": "fc2b694abeaa4c5759bb3b07f8cfaa631645e73921a0db65873ddcc93416afaf",
    "channel-88": "54967b3101d793b4cd2e45bfbea671b487f8056338488b4089db6f5e05aed929",
    "chant-beat": "6e1d2a9c18876ce27c77cda024ee60ef8e3c73eb67281a6eaa450c667c47fcfb",
    "choir": "fb51b6cfbba716321781d03f1f1c6703219f3c7a6fcb8a950b352f0a25c6e2fe",
    "euclid": "9aca46750ae781e75a30a7772ce2ef70da4601d8d7c077427657c2391aa7c670",
    "first-light": "c99a3aefa4f9658813b4a199c85c9e2a5d32be5984aae8284f8c177ac3875ab1"
};
  for(const [name, hash] of Object.entries(baseline)){
    const song=JSON.parse(readFileSync(new URL('../ui/songs/'+name+'.json',import.meta.url)));
    const e=await engine(song);
    e.call('transport',{mode:'SONG'}); e.call('play');
    const {l,r}=e.stereo(2); assert(rms(l)>1e-6,name);
    assert.equal(createHash('sha256').update(l).update(r).digest('hex'),hash,name);
  }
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
test('a preview slide belongs to one note through release',async()=>{
  const e=await engine(s);
  e.call('noteOn',0,57,110);e.call('pitchBend',0,12,57);
  e.play(.1);assert.equal(hz(e),440);
  e.call('noteOff',0,57);assert.equal(hz(e),440);
  e.play(1);e.call('noteOn',0,57,110);assert.equal(hz(e),220);
});
test('stopped replacement takes a new bend immediately',async()=>{
  const e=await engine(s);
  e.call('replaceSong',another);e.call('pitchBend',0,12);
  e.call('noteOn',0,57,110);assert.equal(hz(e),440);
});
test('one release under load leaves the other held key sounding',async()=>{
  const e=await engine(s);
  e.call('noteOn',0,57,110);e.call('noteOn',0,64,110);e.play(.02);
  for(let i=0;i<1100;i++)e.call('modWheel',0);
  e.call('noteOff',0,64);e.play(1);
  assert.equal(hz(e),220);
});
test('a full rename is an edit, a running Stop centers',async()=>{
  const e=await engine(s);
  e.call('play'); e.call('pitchBend',0,12);e.play(.02);
  e.call('setSong',another,'edit');
  e.call('noteOn',0,57,110);assert.equal(hz(e),440);
  e.call('stop');e.play(1);
  e.call('noteOn',0,57,110);assert.equal(hz(e),220);
});
test('soft release keeps the wheel active until it moves',async()=>{
  const e=await engine(s);
  e.call('noteOn',0,57,110);e.call('pitchBend',0,12);e.play(.15);
  e.call('allOffSoft');e.play(.01);
  const tail=()=>{const a=e.play(.03);assert(rms(a)>.0001);return Math.round(pitchOf(a).hz);};
  assert.equal(tail(),440);
  e.call('pitchBend',0,0);e.play(.04);assert.equal(tail(),220);
});
test('exhausting even the release slots leaves no stuck keys',async()=>{
  const e=await engine(s);
  e.call('noteOn',0,57,110);e.play(.02);
  for(let k=0;k<1500;k++)e.call('modWheel',0);
  for(let k=0;k<40;k++)assert.equal(e.call('noteOff',0,100),true);
  assert.equal(e.call('noteOff',0,57),true);
  e.play(1);assert(rms(e.play(.1))<.0001);
  e.call('noteOn',0,57,110);assert.equal(hz(e),220);
});
