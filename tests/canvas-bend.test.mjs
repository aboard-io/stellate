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
