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
function invoke(m,cmd,...args) {
  const str=s=>{const n=m.lengthBytesUTF8(s)+1,p=m._malloc(n);m.stringToUTF8(s,p,n);return p;};
  const a=str(cmd),b=str(JSON.stringify(args)),r=m.UTF8ToString(m._s88_call(a,b));
  m._free(a); m._free(b); return JSON.parse(r);
}
const call=invoke.bind(null,m);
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
on();const low=rms(play(12));off();play(30);on();const high=rms(play(12));assert(Math.abs(high/low-10**(-12/20))<.01,[low,high]);off();play();on();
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
const strong=rms(render([{pan:-50}])), weak=rms(render([{pan:50}]));
assert(Math.abs(20*Math.log10(strong/weak)-7.66)<.03);
assert(Math.abs((strong**2+weak**2)/(2*unit**2)-1)<.01);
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
assert(hold({...sustained,ampeg_release:.4,ampeg_release_shape:0})>.005);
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
assert.deepEqual(I.fromSFZ('<region> sample=test.aif',[{name:'test.aif',bytes:aiff}]).parts[0].loop,[24,119]);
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
assert.doesNotMatch(shots.notes||'',/Frank Wen/);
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
function soundFont(n=2) {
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
  inst.write('Layers');inst.writeUInt16LE(n,22+20);
  sh.write('Take');sh.writeUInt32LE(2400,24);sh.writeUInt32LE(48,28);sh.writeUInt32LE(240,32);
  sh.writeUInt32LE(48000,36);sh[40]=60;sh[44]=1;
  const data=list('sdta',chunk('smpl',wav.subarray(44)));
  const preset=list('pdta',chunk('phdr',ph),chunk('pbag',bag(0,1)),chunk('pgen',gen([41,0],[0,0])),
    chunk('inst',inst),chunk('ibag',n===2?bag(0,3,7):bag(...Array.from({length:n+1},(_,i)=>i))),chunk('igen',n===2?gen([44,63<<8],[54,1],[53,0],
      [44,(127<<8)+64],[51,12],[54,3],[53,0],[0,0]):gen(...Array(n).fill([53,0]),[0,0])),chunk('shdr',sh));
  return chunk('RIFF',Buffer.concat([Buffer.from('sfbk'),data,preset]));
}
assert.throws(()=>I.fromSF2(soundFont().subarray(0,32)),/Truncated/);
assert.equal(I.fromSF2(soundFont(8200)).parts.length,8200);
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
assert(Math.abs(modulation({pitcheg_sustain:100,pitcheg_depth:1200})/modulation({})-2)<.12);
assert(Math.abs(modulation({lfo1_freq:1,lfo1_wave:2,lfo1_pitch:1200})/modulation({})-2)<.12);
assert(rms(render([{cutoff:60,fileg_sustain:100,fileg_depth:7200}]))>rms(render([{cutoff:60}]))*5);
console.log('SoundFont shared PCM, pitch and filter envelopes and pitch LFO passed');

// Independent probes. Use whole periods after the output pipeline has settled.
// One crossing in the original 1536-frame window was 31.25 Hz.
m._s88_init(rate,128);
const F=S88SFZ;
const signal=(f,n=4800)=>S88PNG.wav(Int16Array.from({length:n},(_,i)=>Math.round(14000*f(i))),rate);
const tone=hz=>signal(i=>Math.sin(2*Math.PI*i*hz/rate));
const probes=['high','low','imp','ramp'].map((id,i)=>({name:id+'.wav',bytes:[
  tone(1000),tone(250),signal(k=>+(k===50),300),signal(k=>(k-200)/400,1200)
][i]}));
const probe=async(name,extra=[])=>{
  const p=I.fromSFZ(readFileSync('tests/fixtures/sfz/'+name+'.sfz','utf8'),[...probes,...extra]);
  const bank=await I.load(p);
  install(bank.sampler);
  return bank;
};
const near=(a,b,eps)=>assert(Math.abs(a-b)<eps,a+' expected '+b+' ± '+eps);
const strike=(k,v=80)=>{on(k,v);play(3);const x=play(24);off(k);play(10);return x;};
const hz=x=>cycles(x)*rate/x.length;
const jump=x=>x.reduce((j,y,i)=>i?Math.max(j,Math.abs(y-x[i-1])):j,0);
const midi=(cc,v)=>m._s88_midi(0,0xb0,cc,v);
const scopes=await probe('scopes',[
  {...probes[0],path:'a folder/high.wav'},
  {path:'sub/setup.inc',name:'setup.inc',bytes:Buffer.from('<region> key=62 sample=low.wav')}
]);
assert.deepEqual(scopes.warnings,[]);
const incomplete=I.fromSFZ('#include "absent.inc"\n<region> sample=low.wav',probes);
assert.deepEqual(incomplete.warnings,['Missing include absent.inc']);
await assert.rejects(I.load(incomplete),/absent.inc/);
assert.equal(scopes.got,3);
near(rms(strike(60))/rms(strike(61)),10**(-18/20),.002);
for (const [n,v] of Object.entries({C4:60,c4:60,'C-1':0,G9:127,'C#4':61,Db4:61,DB4:61,BB3:58,EB4:63}))
  assert.equal(F.parse('<region> sample=high.wav key='+n,F.index(probes)).parts[0].region.pitch_keycenter,v);
for (const dir of ['my samples/','"my samples/"','my samples\\']) {
  const p=F.parse('#define $DIR '+dir+'\n<control> default_path=$DIR\n<region> sample=x.wav',F.index([{path:'my samples/x.wav'}]));
  assert.equal(p.parts.length,1);assert.deepEqual(p.warnings,[]);
}
assert.equal(F.parse('<control>default_path=../sounds/\n<region>sample=a.wav\n<control>default_path=\n<region>sample=b.wav',
  F.index([{path:'sounds/a.wav'},{path:'map/b.wav'}]),'map/p.sfz').parts.length,2);
await probe('switches');
near(hz(strike(60)),1000,17);strike(25);near(hz(strike(62)),250,17);
strike(37);strike(24);strike(30);
near(hz(strike(64)),250,17);near(hz(strike(66)),1000,17);
near(hz(strike(65)),250,17);on(38);near(hz(strike(65)),1000,17);off(38);
const rr=await probe('sequence');
assert.equal(rr.got,4);
assert.equal(new Set(rr.sampler.regions.map(r=>r.sample)).size,2);
for (const [key,v,f] of [[60,40,1000],[61,40,250],[60,40,1000],[60,100,1000],[60,40,250]])
  near(hz(strike(key,v)),f,17);
call('noteOn',0,60,40,1);play(3);near(hz(play(24)),250,17);off();
await probe('levels');
const reference=rms(strike(65));
for (const [key,g] of [[60,1],[61,.5],[62,Math.SQRT1_2],[63,1],[64,.75],[127,1],[0,1]])
  near(rms(strike(key,key===60?127:80))/reference,g,.005);
const loops=await probe('loops');
assert.equal(loops.sampler.regions.at(-1).loop_end,undefined);
on();const impulses=play(6).flatMap((x,i)=>x>.05?[i]:[]);
assert(impulses.length>=10);
assert(impulses.slice(1).every((x,i)=>x-impulses[i]===50));
off();play(10);
const hard=jump(strike(61)),smooth=jump(strike(62));
assert(hard>.05 && smooth<hard/40,[hard,smooth]);
on(63);play(4);off(63); // frame 512, inside the last 192 frames of the loop
const exit=play(9);
const endFrame=exit.findIndex((x,i)=>i>500 && Math.abs(x-exit[i-1])>.08);
assert(rms(exit.slice(540,700))>.02 && Math.abs(endFrame-(1200-512))<3,endFrame);
await probe('timbre');
on();const early=rms(play(4));play(30);const late=rms(play(10));off();play(10);
assert(late<early*.05 && early>.01);
on(61);play(35);near(hz(play(24)),250,17);off(61);play(10);
// A DC blocker turns square-modulated DC into exponential slopes. Measure
// carrier RMS instead, on both plateaus and across the next whole period.
on(62);const pulse=play(80);off(62);play(10);
const level=i=>rms(pulse.slice(i,i+480));
near(20*Math.log10(level(500)/level(3000)),12,.1);
near(level(500)/level(1600),1,.01);near(level(500)/level(5300),1,.01);
on(64);play(10);off(64);assert(rms(play(12))>.04);on(65);play(15);assert(rms(play(8))<.001);off(65);
const releaseAt=blocks=>{on(66);play(blocks);off(66);const x=rms(play(10));play(40);return x;};
near(20*Math.log10(releaseAt(20)/releaseAt(200)),9.6,.1);
midi(101,0);midi(100,0);midi(6,12);play(2);
for (const [msb,f] of [[127,500],[0,125],[64,250]]) {
  m._s88_midi(0,0xe0,msb===127?127:0,msb);play(2);near(hz(strike(63)),f,18);
}
const actions=await probe('pedal');
assert.equal(actions.got,4);
assert.deepEqual(actions.warnings,[]);
assert(rms(strike(60))<.001);
for (const [v,f] of [[127,1000],[0,250]]) {
  midi(64,v);play(3);const x=play(24);near(hz(x),f,17);assert(rms(x)>.02);
  play(20);midi(64,v);assert(rms(play(10))<.001);
}
console.log('Scopes, switches, sequence, levels, loops, LFO, bend and pedal passed',{hard,smooth,early,late});
// Sweep all three EQ slots individually, then check a moving band and shelves.
const dbRatio=(x,y)=>20*Math.log10(x/y);
const steady=r=>rms(render([r]).slice(-960));
const ref=steady({});
for (let band=1;band<=3;band++) {
  const prefix='eq'+band+'_';
  near(dbRatio(steady({[prefix+'freq']:1000,[prefix+'bw']:1,[prefix+'gain']:-9}),ref),-9,.1);
}
const eq=await probe('eq');
assert.deepEqual(eq.warnings,[]);
on();play(4);
const dry=rms(play(9));midi(9,127);play(4);near(dbRatio(rms(play(9)),dry),-12,.2);
for (const [type,freq] of [['lshelf',15000],['hshelf',50]])
  near(dbRatio(steady({eq1_type:type,eq1_freq:freq,eq1_gain:6}),ref),6,.3);
function middle(stage,shape) {
  const choke=stage==='off',attack=stage==='attack',decay=stage==='decay';
  const row={sample,...sustained,amp_veltrack:0,lokey:60,hikey:60,off_by:1,off_mode:'time',off_time:.1};
  if (!choke) row['ampeg_'+stage]=.1;
  if (decay) row.ampeg_sustain=0;
  if (shape!=null) row[(choke?'off':'ampeg_'+stage)+'_shape']=shape;
  install({regions:[row,{sample:-1,lokey:61,hikey:61,group:1}]});
  on();
  if (!attack && !decay) { play(12); if (choke) on(61); else off(); }
  return rms(play(22).slice(2304,2496))/ref;
}
for (const stage of ['attack','decay','release','off']) {
  near(middle(stage,0),.5,.03);
  near(middle(stage,4),stage==='attack'?.119:.881,.035);
  near(middle(stage,-4),stage==='attack'?.881:.119,.035);
  if (stage!=='attack') near(middle(stage),.0056,.005);
}
// Engine limit and the independent head pool. Force a real steal even
// when silent voices now rank below audible ones.
const si=await M.importSample(tone(440),'440');
const heldRow={sample:si,amp_veltrack:0,loop_mode:'loop_continuous',loop_end:4799};
function seam(before,after) {
  const ratio=jump([before.at(-1),...after])/jump(before);
  assert(rms(before)>.02 && ratio<1.65 && rms(after.slice(-128))<rms(before)*.1,[ratio,rms(before),rms(after.slice(-128))]);
  return ratio;
}
install({regions:Array.from({length:16},()=>[{...heldRow,lokey:48,hikey:48,volume:-18},
  {...heldRow,lokey:49,hikey:54,volume:-144}]).flat()});
for (let k=48;k<54;k++) {on(k);play(k===48?3:1);}
const pre=play(2);on(54);
// Static gain counts even when every envelope is at full sustain.
assert(rms(play(6).slice(-128))>rms(pre)*.8);
// With equal gains, force the oldest audible heads out to test the seam.
const silent=await M.importSample(tone(0),'silent');
install({regions:Array.from({length:16},()=>[{...heldRow,lokey:48,hikey:48,volume:-18},
  {...heldRow,sample:silent,lokey:49,hikey:54,volume:-18}]).flat()});
for (let k=48;k<54;k++) {on(k);play(k===48?3:1);}
const equal=play(2);on(54);
const slopes=[seam(equal,play(6))];
for (const s of [0,100]) {
  call('allOff');play(80);
  const patch=M.patch({filter:0,slop:0,voices:1,ops:[{type:'SAMPLE',sample:si,env:{s}}],
    sampler:{regions:[{...heldRow,lokey:36,hikey:36},{sample:-1,lokey:37,hikey:100}]}});
  assert(call('setSong',{v:2,tracks:[{mode:0,patch}]}));play(10);
  on(36);play(5);const pre=play(2);on(37);slopes.push(seam(pre,play(6)));
}
install({regions:[{...heldRow,lokey:36,hikey:36},{sample:-1,lokey:37,hikey:100}]});
on(36);play(6);
const original=rms(play(3));
for (let k=37;k<=76;k++) { on(k);play(1); }
const beforeStop=play(3);
near(rms(beforeStop)/original,1,.1);
call('allOff');
slopes.push(seam(beforeStop,play(6)));
console.log('EQ, envelopes, choke, steal and stop slope ratios',slopes);
// File roots, a quiet AIFF and labels containing SFZ punctuation.
const rooted=F.wave(left,null,rate,{pitch_keycenter:47});
assert.equal(I.fromSFZ('<region> sample=a.wav pitch_keycenter=sample',[{name:'a.wav',bytes:rooted}]).parts[0].root,47);
const quiet=Buffer.concat([aiff,Buffer.alloc(416)]);
quiet.writeUInt32BE(quiet.length-8,4);quiet.writeUInt16BE(1,20);quiet.writeUInt32BE(200,22);quiet.writeUInt16BE(16,26);
quiet[72]=55;quiet.write('SSND',92);quiet.writeUInt32BE(408,96);
for (let i=0;i<200;i++) quiet.writeInt16BE(Math.round(327*Math.sin(Math.PI*i/10)),108+i*2);
const ai=I.fromSFZ('<region> sample=q.aif pitch_keycenter=sample',[{name:'q.aif',bytes:quiet}]);
assert.equal(ai.parts[0].root,55);
assert.deepEqual(ai.parts[0].loop,[24,119]);
const q=(await I.load(ai)).first;
const pcm=Buffer.from(call('getSample',q).pcm,'base64');
near(pcm.readInt16LE(10)/32767,.01,.00005);
// Stub the browser codec only, so the mono channel traverses the real
// decoded-audio path through WAV encoding, import and sampleZone.
globalThis.OfflineAudioContext=class {
  async decodeAudioData() {
    return {length:200,numberOfChannels:1,sampleRate:48000,
      getChannelData:()=>Float32Array.from({length:200},(_,i)=>.01*Math.sin(Math.PI*i/10))};
  }
};
for (const name of ['q.flac','q.ogg']) {
  const decoded=await I.load(I.fromSFZ('<region> sample='+name,[{name,bytes:Buffer.alloc(16)}]));
  near(Buffer.from(call('getSample',decoded.first).pcm,'base64').readInt16LE(10)/32767,.01,.00005);
}
delete globalThis.OfflineAudioContext;
const labels=await F.write('Test',{control:{label_cc1:'Gain = 1$'},regions:[{sample,sw_label:'A > B',region_label:'a<b'}]},
  {[sample]:{name:'Tone',rate,data:left}});
const named=I.plan(await F.files([new File([labels],'test.zip')]));
assert.equal(named.control.label_cc1,'Gain 1');
assert.equal(named.parts[0].region.sw_label,'A B');
assert.equal(named.parts[0].region.region_label,'a b');
// Strict readers can take any string to the end of its line.
const sourceNotes='// Source: Test library\n// License: CC BY 3.0\n';
const licensed=await I.load(I.fromSFZ(sourceNotes+'<control> label_cc1=Mod Wheel set_cc2=12\n'+
  '<region> group_label=Close Mic sample=reed.wav key=60\n<region> sample=*silence group=1',
  [{name:'reed.wav',bytes:wav}]));
const unpack=async bytes=>F.files([new File([bytes],'export.zip')]);
const archive=await unpack(await F.write('Test',licensed.sampler,{[licensed.first]:{name:'Reed',rate,data:left}}));
const textOf=(entries,suffix)=>new TextDecoder().decode(entries.find(e=>e.name.endsWith(suffix)).bytes);
const written=textOf(archive,'.sfz');
for (const field of ['label_cc1=Mod Wheel','group_label=Close Mic','sample=*silence','set_cc2=12','group=1'])
  assert(written.split('\n').includes(field),field);
for (const ext of ['.sfz','LICENSE.txt']) assert.match(textOf(archive,ext),/License: CC BY 3.0/);
M.samples=[{name:'Piano',root:60,lo:0,hi:127,vel:1,tune:-3.6,rate,data:left}];
window.S88D={groupOf:()=>({idx:[0],first:0})};
const factory=F.operator({sample:0,level:127,keytrack:1});
assert.equal(factory.regions[0].tune,4);
assert.equal(factory.regions[0].amplitude,100);
near(100*10**(factory.regions[0].volume/20),127,.001);
const credit=await unpack(await F.write('Test',factory));
for (const ext of ['.sfz','LICENSE.txt']) {
  const notice=textOf(credit,ext);
  assert.match(notice,/Frank Wen/);assert.match(notice,/Permission is hereby granted/);assert.match(notice,/CC0/);
}
M.samples=[];
console.log('Attribution, strict string lines, boost and tuning passed');
// Read the selected recording once, never read an unrelated file.
let reads=0;
const handle=(name,bytes,size=bytes.length)=>({name,size,arrayBuffer:async()=>{reads++;return bytes;}});
const lazy=await F.files([handle('m.sfz',Buffer.from('<region> sample=x.wav lovel=1\n<region> sample=x.wav lovel=60\n<region> sample=y.wav lovel=91')),
  handle('x.wav',wav),handle('y.wav',wav,300<<20),handle('unused.wav',wav)],true);
const options=[];
await assert.rejects(F.prepare(lazy,lazy[0],null,options),/30\d MiB.*microphone.*layer/);
assert.equal(reads,1);
const small=await F.prepare(lazy,lazy[0],p=>p.region.lovel<90);
assert.equal(reads,1);assert.equal(small.parts.length,2);assert.equal(small.parts[0].asset.bytes,undefined);
assert.equal(small.parts[0].asset,small.parts[1].asset);
assert(options.some(o=>o.keep({file:{},region:{lovel:1}})));
const takes=await F.files([new File([readFileSync('tests/fixtures/sfz/sequence.sfz')],'takes.sfz'),
  ...probes.slice(0,2).map(p=>new File([p.bytes],p.name))],true);
const takeChoices=[];
await F.prepare(takes,takes[0],null,takeChoices);
const band=takeChoices.find(x=>x.label==='Velocity 1–63');
const quietLayer=await I.load(await F.prepare(takes,takes[0],band.keep),true);
assert.equal(quietLayer.of,4);
assert.equal(quietLayer.got,2);
install(quietLayer.sampler);
assert(rms(strike(60,100))>.01);
const pieces=F.layers(['kick','snare'].map(dir=>({region:{},file:{path:dir+'/x.wav'}})));
assert.match(pieces[0].keep.warning,/drums/);
const second=await F.prepare(takes,takes[0],takeChoices.find(x=>x.label==='Take 2').keep,takeChoices);
assert.equal(second.parts.length,2);
install((await I.load(second)).sampler);
for (const v of [40,40,100,100]) near(hz(strike(60,v)),250,17);
const bankCount=call('getSamples').length;
const imported=await I.load(small,true);
assert.equal(reads,2);
assert.equal(lazy[1].bytes,undefined);
assert.equal(imported.of,3);
assert(options.some(o=>!o.ok && o.summary.includes('Too large')));
assert(options.some(o=>o.ok && o.summary.includes('1 of 3 regions') && o.summary.includes('MiB')));

assert.equal(call('getSamples').length,bankCount+1);
assert.equal(call('sampleGc',[imported.first]),1);
assert.equal(call('getSamples').length,bankCount);
assert.equal(call('sampleGc',[sample]),0);
assert.equal(call('sampleFit',256<<20,4096,4096),false);
// Phone refusal before a compressed or uncompressed recording is read.
window.S88Web={memoryMiB:128};
let denied=0;
const hugeFile=name=>({name,size:70<<20,arrayBuffer(){denied++;throw Error('read');}});
await assert.rejects(F.files([hugeFile('bank.zip')],true),/MiB/);
const phone=await F.files([new File(['<region> sample=x.wav'],'p.sfz'),hugeFile('x.wav')],true);
await assert.rejects(F.prepare(phone,phone[0]),/MiB/);
M.call=(cmd,...args)=>{assert.equal(cmd,'sampleFit');return false;};
const lowMemory=await F.files([new File(['<region> sample=x.wav'],'p.sfz'),{...hugeFile('x.wav'),size:12000}],true);
await assert.rejects(F.prepare(lowMemory,lowMemory[0]),/MiB/);
assert.equal(denied,0);
// A small Ogg file can expand far beyond the phone's capacity. Check the
// end granule before calling the browser codec, then reuse it for short files.
let contexts=0,decodes=0;
globalThis.OfflineAudioContext=class {
  constructor(ch,n,rate) { this.sampleRate=rate; contexts++; }
  async decodeAudioData() {
    decodes++;
    return {length:200,numberOfChannels:1,sampleRate:rate,getChannelData:()=>new Float32Array(200).fill(.1)};
  }
};
const ogg=Buffer.alloc(48);
ogg.write('OggS'); ogg[5]=6; ogg[26]=1; ogg[27]=20; ogg.write('OpusHead',28); ogg[37]=1;
ogg.writeUInt32LE(50000000,6);
M.call=()=>true;
const compressedFiles=await F.files([new File(['<region> sample=long.ogg'],'map.sfz'),handle('long.ogg',ogg)],true);
await assert.rejects(I.load(await F.prepare(compressedFiles,compressedFiles[0]),true),/MiB/);
assert.equal(decodes,0);
ogg.writeUInt32LE(200,6);
const shortFiles=await F.files([new File(['<region> sample=a.ogg\n<region> sample=b.ogg'],'map.sfz'),
  handle('a.ogg',ogg),handle('b.ogg',ogg)],true);
assert.equal((await I.load(await F.prepare(shortFiles,shortFiles[0]),true)).got,2);
assert.equal(contexts,1);
assert.equal(decodes,2);
delete globalThis.OfflineAudioContext;
delete M.call;delete window.S88Web;
assert.throws(()=>F.index([{name:'a'},{name:'a'}]),/Duplicate/);
for (const path of ['a/b/../../../x','a\0b','../../outside']) assert.throws(()=>F.path('',path));
assert.throws(()=>F.parse('#include "b"',F.index([{name:'b',bytes:Buffer.from('#include "a"')},{name:'a',bytes:Buffer.from('#include "b"')}])),/limit/);
assert.throws(()=>F.parse('#define $x0 x\n'+Array.from({length:20},(_,i)=>'#define $x'+(i+1)+' '+('$x'+i).repeat(4)).join('\n'),F.index([])),/limit/);
assert.throws(()=>F.parse('<group>\n'.repeat(33000),F.index([])),/headers/);
assert.throws(()=>F.parse('<region> sample=*silence\n'.repeat(F.maxRegions+1),F.index([])),/region limit/);
assert.equal(F.parse('<region> sample=*silence\n'.repeat(F.maxRegions),F.index([])).parts.length,12338);
const huge=Buffer.from(wav);huge.writeUInt32LE(0xffffffff,16);
for (const bytes of [huge,invalid,wav.slice(0,24),quiet.slice(0,30)])
  assert.equal(I.fromSFZ('<region> sample=bad.wav',[{name:'bad.wav',bytes}]).parts.length,0);
assert.equal(I.fromSFZ('<region> sample=high.wav loop_mode=loop_continuous loop_start=300 loop_end=1',probes).parts[0].loop,null);
assert.equal(F.parse('<region> sample=high.wav volume=1e308 tune=NaN cutoff=Infinity lokey=999 end=999999999999',F.index(probes)).warnings.length,5);
assert(render([{...sustained,volume:1e30,tune:1e30,cutoff:1e30,resonance:-1e30,loop_end:2147483647,offset:2147483647}]).every(Number.isFinite));
console.log('File levels, labels, compact shared imports, memory and parser bounds passed');
// Include dispatch, six simultaneous events and one stereo block as in the
// review. Warm up the JIT, bound p95 and print the maximum (host scheduling).
m._s88_heap_top(256<<20);
const chord=Array.from({length:6},(_,i)=>48+i*4);
const many=Array.from({length:10000},(_,i)=>({...heldRow,lokey:i%128,hikey:i%128,
  lovel:Math.floor((i>>7)*128/79),hivel:Math.floor(((i>>7)+1)*128/79)-1}));
for (const regions of [many,many.map((r,i)=>({...r,lokey:0,hikey:127,lovel:i?127:1,hivel:i?127:126}))]) {
install({regions});
const timings=[[],[]];
for (let j=-50;j<200;j++) {
  const t=performance.now();
  for (const k of chord) on(k,100);
  m._s88_process(128);
  const u=performance.now();
  for (const k of chord) off(k);
  m._s88_process(128);
  const v=performance.now();
  if (j>=0) { timings[0].push(u-t);timings[1].push(v-u); }
  if (j===0) assert(rms(m.HEAPF32.subarray(m._s88_out_left()>>2,(m._s88_out_left()>>2)+128))>.001);
}
for (const [i,x] of timings.entries()) {
  x.sort((a,b)=>a-b);
  const p95=x[Math.ceil(.95*x.length)-1];
  console.log('10,000 rows, six notes + 128 frames, ms',i?'off':'on',{mean:x.reduce((a,b)=>a+b)/x.length,p95,max:x.at(-1)});
  assert(p95<128*1000/rate/10,p95);
}
}
// A new, much larger map may arrive with the old snapshot still live.
const documentOf=regions=>({v:5,tracks:[{mode:0,patch:M.patch({filter:0,ops:[{type:'SAMPLE',sample}],sampler:{regions}})}]});
const big=many.concat(many.slice(0,2338)).map((r,i)=>({...r,volume:0,pan:0,region_label:'R'+i,
  pitch_keycenter:60,loop_crossfade:.001,ampeg_release:.02,group_label:'Near'}));
assert.equal(call('setSong',documentOf(big.slice(0,8192))),true);
assert.equal(call('setSong',documentOf(big)),true);
const place=['tracks',0,'patch','sampler','regions',12337];
assert.equal(call('setValues',[[place.concat('volume'),-12]]),true);
assert.equal(call('editSong',[[place.concat('cutoff'),4200]]),true);
play(4);
const replacement={...heldRow,lokey:60,hikey:60,lovel:100,hivel:100};
assert.equal(call('editSong',[[place,replacement]]),true);
assert.equal(call('setValues',[[place.concat('hivel'),99]]),true);
assert.equal(call('editSong',[[place.concat('lovel'),99]]),true);
const savedRow=JSON.parse(call('getSong')).tracks[0].patch.sampler.regions.at(-1);
assert.deepEqual(savedRow,{...replacement,lovel:99,hivel:99});
// Start cold. Lowering the ceiling of an already expanded desktop heap
// cannot exercise a real phone's refusal path.
{
  const mobile=await require(base+'.js')({wasmBinary:readFileSync(base+'.wasm')});
  mobile._s88_init(rate,128);
  mobile._s88_heap_top(128<<20);
  const run=invoke.bind(null,mobile);
  assert.equal(run('setSong',documentOf(big.slice(0,8192))),true);
  assert.equal(run('sampleFit',96<<20,24<<20,2<<20),false);
  const modulation=Object.fromEntries(Array.from({length:20},(_,i)=>['amplitude_oncc'+i,10]));
  assert.match(run('setSong',documentOf(big.map(row=>({...row,...modulation})))).error,/too large.*plays on/);
  assert.equal(run('editSong',[[place.slice(0,-1).concat(8191,'volume'),-6]]),true);
  const retained=JSON.parse(run('getSong')).tracks[0].patch.sampler.regions;
  assert.equal(retained.length,8192);
  assert.equal(retained.at(-1).volume,-6);
}
console.log('Bank replacement, edits and phone refusal passed');
// An isolated preview reaches even a buried release layer. On a normal
// press, this map stays silent until the physical key comes up.
install({regions:[{sample:-1},{sample,trigger:'release',amp_veltrack:0}]});
on();assert(rms(play(6))<.001);off();assert(rms(play(6))>.02);play(40);
call('noteOn',0,60,100,1);assert(rms(play(6))>.02);off();play(40);
require('../ui/os/core/lib.js');
const saved={ops:[{type:'SAMPLE',sample:901}],sampler:{regions:[{sample:901,right:902,amp_veltrack:0}]}};
const part={patch:saved,layers:[{patch:saved}],kit:[saved]};
const png=await S88PNG.exportSong(JSON.stringify({v:2,tracks:[{...part,sounds:[part]}],userSamples:[{index:901,zone:{root:60}},{index:902,zone:{root:60}}]}),
  M,[left,right].map((x,i)=>({name:'pair'+i,root:60,rate,pcm:Int16Array.from(x,v=>Math.round(v*32767))})));
const restored=(await S88L.songFromPNG(png)).tracks[0];
const id=restored.patch.ops[0].sample;
assert(id>=0 && id<901);
for (const tr of [restored,restored.sounds[0]]) for (const p of [tr.patch,tr.kit[0],tr.layers[0].patch]) {
  assert.equal(p.ops[0].sample,id);
  assert.deepEqual(p.sampler.regions[0],{sample:id,right:id+1,amp_veltrack:0});
}
install(restored.sounds[0].layers[0].patch.sampler);on();play(8);
assert(block(m._s88_out_left())>.01);
near(block(m._s88_out_right())/block(m._s88_out_left()),.25,.001);
console.log('Isolated preview and PNG remap passed');
// The same compact map crosses the link with its own recordings.
require('../ui/n9-pack.js');
M.samples[901]={user:true,name:'Left',rate,data:left};
M.samples[902]={user:true,name:'Right',rate,data:right};
const linkSource={tracks:[{patch:{ops:[],sampler:{regions:many.concat(many.slice(0,2338)).map((r,i)=>({
  ...r,sample:901,right:902,region_label:'R'+i,...(i%127===0?{pan:10}:{})
}))}}}]};
const encoded=await S88N9Pack.encodeSongUrl(S88L.linkSong(linkSource));
assert(encoded.chars<60000,encoded.chars);
const decoded=await S88N9Pack.decodeSongHash(encoded.hash);
assert.deepEqual(decoded.tracks,linkSource.tracks);
const remapped=await S88L.songFromLink(decoded);
const linked=remapped.tracks[0].patch.sampler.regions.at(-1);
assert(linked.sample<901 && linked.right===linked.sample+1);
assert.equal(call('getSample',linked.sample).pcm,call('getSample',id).pcm);
assert.throws(()=>S88L.linkSong({tracks:[{patch:{sampler:{regions:[{sample:900}]}}}]}),/PNG/);
console.log('Maximum map and stereo link',encoded.chars);
// Reclamation waits for the last reference, including a channel in a
// future undo step. A classic operator can still play the entire group.
M.samples=Array.from({length:6},(_,i)=>({user:true,cat:i===0?'USER':'SFZ',group:'g'+(i>>1)}));
M.song={tracks:[{patch:{sampler:{regions:[{sample:1}]}}},{patch:{ops:[{type:'SAMPLE',sample:2}]}}]};
window.S88Doc={history:[{inv:[{path:['sample'],value:4}]}],future:[{ops:[{value:{sample:-1,right:5}}]}]};
const freed=[];
M.call=(cmd,ids)=>{assert.equal(cmd,'sampleGc');freed.push(...ids);return ids.length;};
M.refreshSamples=()=>{};
await F.collect(); assert.deepEqual(freed,[]);
S88Doc.future=[];await F.collect();assert.deepEqual(freed,[5]);
S88Doc.history=[];M.samples.pop();await F.collect();assert.deepEqual(freed,[5,4]);
// Exercise the actual drop handler. An ordinary archive stays on the song.
const events={}, visits=[], notices=[];
globalThis.addEventListener=(k,f)=>events[k]=f;
globalThis.S88L10n={t:key=>key};
globalThis.S88Rooms={need:async()=>{}};
globalThis.S88Surface={ready:true,page:{g:{enter:r=>visits.push(r),say:s=>notices.push(s)}}};
require('../ui/daw-files.js');
for(const name of ['readme.txt','Bank/MAP.SFZ','Piano.sf2']) {
  const file=new File([S88Zip.write([{name,data:'x'}])],'bank.zip');
  events.drop({dataTransfer:{files:[file],items:[]},preventDefault(){}});
  await new Promise(ok=>setImmediate(ok));
  assert.equal(visits.length,name==='readme.txt'?0:name.endsWith('.SFZ')?1:2);
}
assert.deepEqual(visits,['room:sampler','room:sampler']);
assert.equal(notices.length,1);
console.log('Undo references, shared groups and zip routing passed');
