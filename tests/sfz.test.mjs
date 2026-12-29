import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url);
globalThis.window=globalThis;
for (const file of ['model','os/doc/zip','os/core/png','os/core/sfz','os/core/instrument']) require('../ui/'+file+'.js');
const I=S88Inst, M=S88, rate=48000;
const wav=S88PNG.wav(Int16Array.from({length:2400},(_,i)=>Math.round(14000*Math.sin(i*Math.PI/24))),rate);
const files=['voices.sfz','layers.inc'].map(name=>({name,bytes:readFileSync('tests/fixtures/sfz/'+name)}));
files.push({name:'tone two.wav',path:'audio/tone two.wav',bytes:wav});
const plan=I.plan(files);
assert.deepEqual(plan.warnings,[]);
assert.equal(plan.parts.length,3);
assert.equal(plan.parts[2].region.lovel,undefined);
assert.equal(plan.parts[0].root,60);
assert.deepEqual(plan.parts[0].loop,[48,240]);
for (const path of ['../bad.wav','/bad.wav','C:\\bad.wav','https:bad']) assert.throws(()=>I.fromSFZ('<region>sample='+path,files));
assert.throws(()=>I.fromSFZ('#include "loop"',[{name:'loop',bytes:Buffer.from('#include "loop"')}]));
assert.throws(()=>I.fromSFZ('<region>'.repeat(8193),[]));
assert.equal(I.fromSFZ('<region> sample=absent.wav frog=5',[]).warnings.length,2);
const base=resolve(process.env.S88_ENGINE_DIR||'build/engine','s88engine');
const m=await require(base+'.js')({wasmBinary:readFileSync(base+'.wasm')});
m._s88_init(rate,128);
const str=s=>{const n=m.lengthBytesUTF8(s)+1,p=m._malloc(n);m.stringToUTF8(s,p,n);return p;};
function call(cmd,...args) {
  const a=str(cmd),b=str(JSON.stringify(args)),r=m.UTF8ToString(m._s88_call(a,b));
  m._free(a); m._free(b); return JSON.parse(r);
}
M.importSample=(bytes,name)=>call('importWav',Buffer.from(bytes).toString('base64'),name);
M.sampleZone=(i,z)=>call('sampleZone',i,z);
const result=await I.load(plan);
assert.equal(result.got,3);
const sample=result.first;
const rms=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length);
function play(blocks=32) {
  const a=[];
  for (let i=0;i<blocks;i++) {
    m._s88_process(128);
    const at=m._s88_out_left()>>2;
    a.push(...m.HEAPF32.subarray(at,at+128));
  }
  return a;
}
function install(sampler) {
  call('allOff'); play(80);
  const patch=M.patch({filter:0,ops:[{type:'SAMPLE',sample}],sampler});
  assert.equal(call('setSong',{v:2,tracks:[{mode:0,patch}]}),true);
  play(60);
}
const on=(key=60,vel=80)=>call('noteOn',0,key,vel),off=(key=60)=>call('noteOff',0,key,64);
install(result.sampler);
on(60,30);assert(rms(play())<1e-6);off();play();
on();const low=rms(play(12));off();play(30);on();const high=rms(play(12));assert(high>low*2 && low>0,[low,high]);
assert(rms(play(40).slice(-1000))>.005);
off();play(40);
function render(regions) {
  install({regions:regions.map(r=>({sample,amp_veltrack:0,...r}))});
  on();return play(14);
}
const unit=rms(render([{}]));
assert(unit>.01,unit);
assert(rms(render([{hikey:59}]))<unit*.001);
assert(rms(render([{hivel:79}]))<unit*.001);
assert(rms(render([{cutoff:80}]))<unit*.15);
assert(rms(render([{ampeg_attack:.2}]))<unit*.25);
assert(rms(render([{pan:100}]))<unit*.1);
assert(rms(render([{volume:-12}]))<unit*.4);
assert(rms(render([{xfin_lovel:70,xfin_hivel:110,xf_velcurve:'gain'}]))<unit*.4);
assert(rms(render([{trigger:'release'}]))<unit*.001);
off();assert(rms(play(12))>unit*.8);
console.log('SFZ reader and rendered regions passed');
// Save the actual recording once, with the same loop in the wave and text.
const packed=await S88SFZ.write('Reed',result.sampler,{[sample]:{name:'Tone',rate,data:I.readWav(wav).data}});
const entries=await S88SFZ.files([new File([packed],'Reed.zip')]);
assert.equal(entries.length,2);
assert.deepEqual(I.readWav(entries[1].bytes).loop,[48,240]);
const back=await I.load(I.plan(entries));
assert.deepEqual(back.warnings,[]);
const replay=map=>{
  install(map);on();const data=play(40);off();return data;
};
const before=replay(result.sampler),after=replay(back.sampler);
assert(rms(before)>.005);
const error=rms(before.map((x,i)=>x-after[i]));
assert(error<.0001,'round trip RMS '+error);
console.log('SFZ render round trip RMS difference',error);
const sustained={loop_mode:'loop_continuous',loop_start:96,loop_end:239};
function hold(region) {
  install({regions:[{...region,sample}]});on();play(36);off();return rms(play(48).slice(-1200));
}
assert(hold({...sustained,ampeg_release:.4})>.005);
assert(hold({...sustained,loop_mode:'loop_sustain',ampeg_release:.4})<.001);
assert(rms(render([{offset:2400}]))<.001);
assert(rms(render([{locc17:1}]))<.001);
assert(rms(render([{sw_last:25,sw_lokey:24,sw_hikey:26}]))<.001);
on(25);play();off(25);on();assert(rms(play(13))>.005);
assert(rms(render([{trigger:'legato'}]))<.001);
on(61);assert(rms(play(13))>.005);
assert(rms(render([{trigger:'first'}]))>.005);
assert(rms(render([{amp_veltrack:100,amp_velcurve_80:.1}]))<unit*.25);
assert(rms(render([{lorand:0,hirand:.5},{lorand:.5,hirand:1}]))>unit*.8);
assert(rms(render([{},{}]))>unit*1.45);
install({control:{set_cc1:127},curves:[{curve_index:11,v000:1,v127:0}],regions:[{sample,amplitude_cc1:100,amplitude_curvecc1:11}]});
on();assert(rms(play())<.001);
install({regions:[{sample,lokey:60,hikey:60,...sustained,off_by:3},{sample:-1,lokey:61,hikey:61,group:3}]});
on();assert(rms(play())>.005);on(61);assert(rms(play(40).slice(-1000))<.001);
console.log('Pedal loop, offsets, selectors, curves, groups and overlaps passed');
// A small, synthetic AIFF. MARK IDs are not frame positions.
const aiff=Buffer.alloc(12+26+26+28);
aiff.write('FORM');aiff.writeUInt32BE(aiff.length-8,4);aiff.write('AIFF',8);
aiff.write('COMM',12);aiff.writeUInt32BE(18,16);
aiff.writeUInt16BE(16398,28);aiff.writeUInt32BE(44100*65536,30);
aiff.write('MARK',38);aiff.writeUInt32BE(18,42);aiff.writeUInt16BE(2,46);
aiff.writeUInt16BE(7,48);aiff.writeUInt32BE(24,50);aiff.writeUInt16BE(9,56);aiff.writeUInt32BE(119,58);
aiff.write('INST',64);aiff.writeUInt32BE(20,68);aiff.writeUInt16BE(1,80);aiff.writeUInt16BE(7,82);aiff.writeUInt16BE(9,84);
assert.deepEqual(I.fromSFZ('<region> sample=test.aif',[{name:'test.aif',bytes:aiff}]).parts[0].loop,[24,120]);
assert.equal(I.fromSFZ('<region> sample=test.aif loop_mode=no_loop',[{name:'test.aif',bytes:aiff}]).parts[0].loop,null);
const inline=I.fromSFZ('<region> #define $KEY C#4 key=$KEY #include "take.inc"',[...files,{name:'take.inc',bytes:Buffer.from('sample=audio/tone two.wav')}]);
assert.equal(inline.parts[0].root,61);
const invalid=wav.slice();invalid.fill(0,34,36);
assert.equal(I.readWav(invalid),null);
assert.throws(()=>I.fromSFZ('/* missing',[]));
const fake=await S88SFZ.files([new File([packed],'Reed.zip')],true);
assert.equal((await S88SFZ.prepare(fake,fake[0])).parts.length,3);
// The production capture loop, driven by the private engine.
const engine={call,process(n){m._s88_process(n);return [m._s88_out_left(),m._s88_out_right()].map(p=>m.HEAPF32.subarray(p>>2,(p>>2)+n));}};
window.S88App={};window.S88Host={};window.S88State={U:{}};window.S88C={defs(){}};window.S88L={};
require('../ui/os/app/sample.js');
const osc=M.patch({ops:[{type:'OSC',wave:0,env:{a:2,d:4,s:100,r:10}}],filter:0,slop:0});
const captured=await S88SFZ.capture({name:'Pipe',mode:0,patch:osc},[60,72],[48,110],engine);
const shots=I.plan(await S88SFZ.files([new File([captured],'Pipe.zip')]));
assert.equal(shots.parts.length,4);
assert(shots.parts.every(x=>x.loop && x.peak>.001));
const kit=await S88SFZ.capture({name:'Kit',mode:3,kit:[{...osc,choke:1},{...osc,choke:1}]},[],[100],engine);
const pads=I.plan(await S88SFZ.files([new File([kit],'Kit.zip')]));
assert.deepEqual(pads.parts.map(r=>r.lo),[36,37]);
assert(pads.parts.every(x=>x.region.off_by===1 && x.peak>.001));
console.log('AIFF, inline directives, lazy zip, synth capture and kit passed');
// Actual MIDI key-up and damper-up are two different edges.
function pedal(sustain_sw) {
  install({regions:[{sample,...sustained,sustain_sw,amp_veltrack:0}]});
  m._s88_midi(0,0xb0,64,127);
  m._s88_midi(1,0x90,60,80);
  assert(rms(play(15))>.003);
  m._s88_midi(0,0x80,60,64);
  const afterKey=rms(play(40).slice(-1024));
  m._s88_midi(0,0xb0,64,0);
  assert(rms(play(40).slice(-1024))<.001);
  return afterKey;
}
assert(pedal('on')>.003);
assert(pedal('off')<.001);
function released(age) {
  install({regions:[{sample,trigger:'release',rt_decay:60,amp_veltrack:0}]});
  on();play(age);off();return rms(play(14));
}
assert(released(6)>released(160)*5);
function lifted(mode) {
  install({regions:[{sample,loop_mode:mode,amp_veltrack:0}]});
  on();play(3);off();return rms(play(10).slice(-640));
}
assert(lifted('one_shot')>unit*.5);
assert(lifted('no_loop')<unit*.01);
assert(rms(render([{ampeg_vel2attack:.5}]))<unit*.2);
const cycles=xs=>xs.filter((x,i)=>x>0&&xs[i-1]<=0).length;
const normal=cycles(render([{}])), highOctave=cycles(render([{tune:1200,...sustained}]));
assert(Math.abs(highOctave/normal-2)<.1);
assert(Math.abs(cycles(render([{pitch_keycenter:48,pitch_keytrack:0}]))-normal)<2);
const flat=I.fromSFZ('<control> default_path=sub/<region> sample=tone.wav',[{name:'tone.wav',bytes:wav}]);
assert.equal(flat.parts.length,1);
assert.match(flat.warnings[0],/Using selected/);
console.log('MIDI damper, release age, one shot, velocity attack, pitch and flat files passed');
const extra=await S88SFZ.files([new File(['#include "plain"'],'motion.sfz'),new File(['<region> sample=tone.wav'],'plain'),new File([wav],'tone.wav')],true);
assert.equal((await S88SFZ.prepare(extra,extra[0])).parts.length,1);
// Read the captured sound back into the engine and measure pitch and level.
const loadSynth=await I.load(shots);
assert.equal(loadSynth.got,4);
install(loadSynth.sampler);on(60,48);
const replayed=play(50).slice(-4096);
call('allOff');play(120);
call('setSong',{v:2,tracks:[{mode:0,patch:osc}]});play(80);
on(60,48);
const source=play(50).slice(-4096);
console.log('Synth level',rms(source),rms(replayed),'cycles',cycles(source),cycles(replayed));
assert(Math.abs(cycles(source)-cycles(replayed))<=1);
assert(Math.abs(rms(replayed)/rms(source)-1)<.02);
const loadKit=await I.load(pads);
install(loadKit.sampler);on(36,100);
assert(rms(play(14))>.001);
// Stereo, embedded loop, explicit override and high-rate frame conversion.
const left=I.readWav(wav).data,right=left.map(x=>x*.25);
const pair=S88SFZ.wave(left,right,96000,{loop_mode:'loop_continuous',loop_start:96,loop_end:479});
const stereo=I.fromSFZ('<region> sample=stereo.wav offset=12 end=1999',[{name:'stereo.wav',bytes:pair}]);
assert.deepEqual(stereo.parts[0].loop,[48,240]);
assert.equal(stereo.parts[0].region.end,999);
assert.equal(stereo.parts[0].region.offset,6);
const pairMap=(await I.load(stereo)).sampler;
assert.notEqual(pairMap.regions[0].sample,pairMap.regions[0].right);
install(pairMap);on();play(50);
const block=p=>rms(m.HEAPF32.subarray(p>>2,(p>>2)+128));
assert(Math.abs(block(m._s88_out_right())/block(m._s88_out_left())-.25)<.01);
const atRate=rate=>{
  m._s88_init(rate,128);
  install(pairMap);on(71);const looped=play(48).slice(-3500);
  assert(looped.every(Number.isFinite));
  assert(rms(looped)>.001);
  return cycles(looped);
};
assert(Math.abs(atRate(44100)/atRate(96000)-96000/44100)<.1);
console.log('Stereo loop and transposition at 44.1 and 96 kHz passed');
const fixture=name=>I.fromSFZ(readFileSync('tests/fixtures/sfz/'+name+'.sfz','utf8'),[{name:'tone.wav',bytes:wav}]);
assert.throws(()=>fixture('invalid'),/Outside/);
for (const name of ['release','controller']) {
  const loaded=await I.load(fixture(name));
  assert.deepEqual(loaded.warnings,[]);
  install(loaded.sampler);on();
  assert(rms(play(20))<.0001);
  if (name==='release') off();
  else m._s88_midi(0,0xb0,17,127);
  assert(rms(play(14))>.001);
}
console.log('Release and live controller fixtures passed');
// Two velocity zones with distinct tunings, sharing the very same SoundFont PCM.
function soundFont() {
  const chunk=(name,bytes)=>{
    const h=Buffer.alloc(8);h.write(name);h.writeUInt32LE(bytes.length,4);
    return Buffer.concat([h,bytes,Buffer.alloc(bytes.length%2)]);
  };
  const list=(name,...chunks)=>chunk('LIST',Buffer.concat([Buffer.from(name),...chunks]));
  const bag=(...values)=>{
    const bytes=Buffer.alloc(values.length*4);
    values.forEach((v,i)=>bytes.writeUInt16LE(v,4*i));return bytes;
  };
  const gen=(...pairs)=>{
    const b=Buffer.alloc(pairs.length*4);
    pairs.forEach(([op,v],i)=>{b.writeUInt16LE(op,i*4);b.writeInt16LE(v,i*4+2);});
    return b;
  };
  const ph=Buffer.alloc(76),inst=Buffer.alloc(44),sh=Buffer.alloc(92);
  ph.write('Reed');ph.writeUInt16LE(1,38+24);
  inst.write('Layers');inst.writeUInt16LE(2,22+20);
  sh.write('Take');sh.writeUInt32LE(2400,24);sh.writeUInt32LE(48,28);sh.writeUInt32LE(240,32);
  sh.writeUInt32LE(48000,36);sh[40]=60;sh[44]=1;
  const data=list('sdta',chunk('smpl',wav.subarray(44)));
  const preset=list('pdta',chunk('phdr',ph),chunk('pbag',bag(0,1)),chunk('pgen',gen([41,0],[0,0])),
    chunk('inst',inst),chunk('ibag',bag(0,3,7)),chunk('igen',gen([44,63<<8],[54,1],[53,0],
      [44,(127<<8)+64],[51,12],[54,3],[53,0],[0,0])),chunk('shdr',sh));
  return chunk('RIFF',Buffer.concat([Buffer.from('sfbk'),data,preset]));
}
assert.throws(()=>I.fromSF2(soundFont().subarray(0,32)),/Truncated/);
const sf2=await I.load(I.fromSF2(soundFont()));
assert.equal(sf2.got,2);
const [soft,loud]=sf2.sampler.regions;
assert.equal(soft.sample,loud.sample);
assert.equal(soft.hivel,63);
assert.equal(loud.loop_mode,'loop_sustain');
function turns(vel) {
  install(sf2.sampler);on(60,vel);return cycles(play(45).slice(-3000));
}
assert(Math.abs(turns(100)/turns(50)-2)<.08);
const modulation=o=>cycles(render([{...sustained,...o}]));
assert(Math.abs(modulation({pitcheg_depth:1200})/modulation({})-2)<.12);
assert(Math.abs(modulation({lfo1_freq:1,lfo1_wave:2,lfo1_pitch:1200})/modulation({})-2)<.12);
assert(rms(render([{cutoff:60,fileg_depth:7200}]))>rms(render([{cutoff:60}]))*5);
console.log('SoundFont shared PCM, pitch and filter envelopes and pitch LFO passed');
