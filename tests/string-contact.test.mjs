// Isolated notes through the shipping engine, using one pattern and no sample banks.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const read=f=>readFileSync(new URL('../ui/'+f,import.meta.url));
const window={};
const fetch=async f=>({ok:true,text:async()=>read(f).toString()});
for(const f of ['os/core/spl.js','spl-bridge.js','model.js','model-tuning.js','model-kit.js'])
  runInNewContext(read(f).toString(),{window,fetch,performance,structuredClone,TextEncoder,TextDecoder,console});
const spl=window.S88SplBridge;
await spl.ensureReady();
const kit=window.S88ModelKit.build(spl.meta,spl.physicalInstrument);
const base=resolve(process.env.S88_ENGINE_DIR || new URL('../ui/',import.meta.url).pathname,'s88engine');
const engine=require(base+'.js'), wasmBinary=readFileSync(base+'.wasm');
let e=await engine({wasmBinary});
e._s88_init(48000,128);
function call(cmd,...args){
  const str=s=>{const b=Buffer.from(s+'\0'),p=e._malloc(b.length);e.HEAPU8.set(b,p);return p};
  const a=str(cmd),b=str(JSON.stringify(args));
  const result=JSON.parse(e.UTF8ToString(e._s88_call(a,b)));
  e._free(a);e._free(b);return result;
}
function blocks(n){
  const a=new Float32Array(n*128);
  for(let i=0;i<n;++i){
    e._s88_process(128);
    const p=e._s88_out_left()>>2;
    a.set(e.HEAPF32.subarray(p,p+128),128*i);
  }
  assert.ok(a.every(Number.isFinite));
  return a;
}
const rms=a=>Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length);

const cube=window.S88ModelKit;
const codec=require('../ui/song-pack.js');
const {patch}=await kit.preset('material');
const guitar=(await kit.preset('gtr_nylon')).patch.ops[0];
const ops=[patch.ops[0],guitar,patch.ops[2],guitar];
const hybrid={...patch,ops,...cube.makeCube(ops,[50,50,60],null,5)};
assert.equal(hybrid.materialMix[13],.5);
assert.equal(hybrid.materialMix[0],.25);
assert.equal(hybrid.materialMix[1],.25);
hybrid.materialMix=cube.stringMix(hybrid.materialMix);
const saved=codec.decodePreset(codec.encodePreset({patch:hybrid}))?.patch;
assert.ok(saved?.materialMix);
assert.deepEqual(saved.materialMix,[...hybrid.materialMix]);
assert.deepEqual([...cube.replaceCorner(hybrid,2,guitar).materialMix],saved.materialMix);

const curve=(dst,start,end,step=2)=>({dst,vals:Array(16).fill(start).fill(end,step)});
async function hit(p,lanes=[],edit){
  e=await engine({wasmBinary});
  e._s88_init(48000,128);
  const pattern={name:'A',len:16,notes:[{n:60,s:0,l:10,v:95}],lanes};
  const mix={monoBass:0,comp:0,tape:0,limiter:0,dither:0};
  assert.ok(call('setSong',JSON.stringify({v:5,bpm:120,mix,tracks:[{mode:0,patch:p,patterns:[pattern]}],machine:{dac:'CLEAN'}})));
  blocks(32);call('transport',{mode:'PATTERN'});call('play');
  const a=blocks(94);
  if(edit)assert.ok(call('setValues',edit));
  const b=blocks(180);
  if(!lanes.some(l=>l.dst==='BOW PRESSURE'&&l.vals[0]===0))assert.ok(rms(a)>.00001,'silent attack');
  return Float32Array.from([...a,...b]);
}
const distance=(a,b)=>rms(a.map((x,i)=>x-b[i]));
const late=a=>a.slice(13600);
const normal=a=>a.map(x=>x/rms(a));
for(const id of ['piano_grand','gtr_nylon','cello','fuse']){
  const p=id==='fuse'?hybrid:(await kit.preset(id)).patch;
  for(const dst of ['STRING PLUCK','HAMMER STRIKE','CONTACT DAMPING','BOW PRESSURE']){
    const a=await hit(p,[curve(dst,0,0)]);
    const b=await hit(p,[curve(dst,0,120)]);
    assert.equal(distance(a.slice(0,11700),b),0,id+' '+dst+' changed early');
    const delta=distance(late(a),late(b));
    console.log(id,dst,delta.toFixed(6));
    assert.ok(delta>1e-5,id+' '+dst);
    if(dst==='CONTACT DAMPING') assert.ok(rms(b.slice(-4096))<.8*rms(a.slice(-4096)),id+' damping');
  }
  const touch=async point=>late(await hit(p,[curve('CONTACT POINT',point,point),curve('STRING PLUCK',0,120)]));
  assert.ok(distance(normal(await touch(15)),normal(await touch(96)))>.01,id+' contact position');
}
const alone=await hit({...hybrid,ops:[]});
assert.equal(distance(alone,await hit(saved)),0,'saved patch or corner audio changed Fuse');
const live=await hit(saved,[],[[['tracks',0,'patch','materialMix',9],0],[['tracks',0,'patch','materialMix',12],1]]);
assert.equal(distance(live.slice(0,12032),alone),0);
assert.ok(distance(normal(late(live)),normal(late(alone)))>.1,'pickup only changed gain');
const pickup={...saved,materialMix:[...saved.materialMix]};
pickup.materialMix[9]=0;pickup.materialMix[12]=1;
assert.ok(distance(await hit(pickup),await hit(pickup,[curve('PICKUP POSITION',32,110)]))>1e-5);
console.log('String contacts, damping, pickup, independent Fuse and sharing passed');

// Cello upper-line timbre (A3/B3 nasality) and transition continuity (same-string slur vs open-string crossing).
{
  const sr = 48000, blk = 128;
  const cello = (await kit.preset('cello')).patch;
  const mix = { monoBass: 0, glue: 0, comp: 0, tape: 0, limiter: 0, dither: 0 };
  const db = x => 20 * Math.log10(Math.max(x, 1e-12));
  const segRms = (x, a, b) => { let s = 0; for (let i = a; i < b; ++i) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
  const goertzel = (x, start, len, hz) => {
    let re = 0, im = 0, ws = 0;
    for (let i = 0; i < len; ++i) {
      const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / len);
      const p = 2 * Math.PI * hz * i / sr;
      re += x[start + i] * w * Math.cos(p); im -= x[start + i] * w * Math.sin(p); ws += w;
    }
    return Math.hypot(re, im) * 2 / ws;
  };
  const harmonics = (x, start, len, note) => {
    const f0 = 440 * 2 ** ((note - 69) / 12), hs = [];
    for (let h = 1; h <= 12; ++h) {
      let best = 0;
      for (let d = -20; d <= 20; ++d) {
        const f = h * f0 * (1 + d * 0.001);
        if (f < sr * 0.45) best = Math.max(best, goertzel(x, start, len, f));
      }
      hs.push(best);
    }
    return hs;
  };
  const boot = async (mode, patch) => {
    e = await engine({ wasmBinary }); e._s88_init(sr, blk);
    assert.equal(call('setSong', JSON.stringify({ v: 5, bpm: 120, mix, tracks: [{ mode, patch, patterns: [{ name: 'A', len: 16, notes: [] }] }], machine: { dac: 'CLEAN' } })), true);
    blocks(4);
  };
  for (const note of [55, 57, 59, 60, 62]) {
    await boot(0, cello);
    call('noteOn', 0, note, 96);
    const held = blocks(Math.ceil(1.0 * sr / blk));
    call('noteOff', 0, note);
    const rel = blocks(Math.ceil(0.4 * sr / blk));
    const onsetDb = db(segRms(held, 0, Math.round(0.08 * sr)));
    const susDb = db(segRms(held, Math.round(0.35 * sr), Math.round(0.85 * sr)));
    const relDb = db(segRms(rel, Math.round(0.05 * sr), Math.round(0.25 * sr)));
    const hs = harmonics(held, Math.round(0.35 * sr), Math.round(0.5 * sr), note);
    const h21 = db(hs[1] / hs[0]);
    const upper = 10 * Math.log10(hs.slice(2, 10).reduce((s, h) => s + h * h, 0) / (hs[0] * hs[0] + hs[1] * hs[1]));
    const cent = hs.reduce((s, h, i) => s + (i + 1) * h * h, 0) / hs.reduce((s, h) => s + h * h, 0);
    console.log(`cello MIDI ${note}: onset=${onsetDb.toFixed(1)} sustain=${susDb.toFixed(1)} release=${relDb.toFixed(1)} dB | H2/H1=${h21.toFixed(1)} dB upper=${upper.toFixed(1)} dB cent=${cent.toFixed(2)}`);
    // (the wood and the open strings ring on after the bow: Wood.h)
    assert.ok(onsetDb > -50 && susDb > -45 && relDb < susDb - 9, `cello envelope at ${note}`);
    if (note === 57) assert.ok(h21 < 2.0 && h21 > -8.0 && upper < -5.0, `cello A3 H2/H1=${h21.toFixed(1)} upper=${upper.toFixed(1)}`);
    if (note === 59) assert.ok(h21 < 4.5 && h21 > -6.0 && upper < -2.0, `cello B3 H2/H1=${h21.toFixed(1)} upper=${upper.toFixed(1)}`);
    // (recordings go from 18 dB under to 7 over, key by key: docs/BOWED-STRINGS.md. C4 reads -8.1 now the open strings let go)
    if (note === 55 || note === 60 || note === 62) assert.ok(h21 < 6.0 && h21 > -9.0, `cello neighbor ${note} H2/H1=${h21.toFixed(1)}`);
  }
  for (const [label, n1, n2, mode, maxJump] of [
    ['A3->B3 slur (MONO)', 57, 59, 1, 0.03],
    ['B3->A3 slur (MONO)', 59, 57, 1, 0.03],
    ['D3->E3 slur (MONO)', 50, 52, 1, 0.03],
    ['D3->A3 open crossing (MONO)', 50, 57, 1, 0.04],
    ['G3->A3 open crossing (POLY)', 55, 57, 0, 0.04],
  ]) {
    await boot(mode, { ...cello, player: 80 });
    call('noteOn', 0, n1, 96);
    const s1 = blocks(Math.round(0.4 * sr / blk));
    call('noteOn', 0, n2, 96);
    const s2 = blocks(Math.round(0.4 * sr / blk));
    call('noteOff', 0, n1);
    const s3 = blocks(Math.round(0.1 * sr / blk));
    call('noteOff', 0, n2);
    const s4 = blocks(Math.round(0.3 * sr / blk));
    const all = Float32Array.from([...s1, ...s2, ...s3, ...s4]);
    const t = s1.length;
    const preDb = db(segRms(all, t - 2400, t));
    const edgeDb = db(segRms(all, t, t + 960));
    const midDb = db(segRms(all, t + 4800, t + 14400));
    const relDb = db(segRms(s4, 2400, 12000));
    let maxStep = 0;
    for (let i = t; i < t + 256; ++i) maxStep = Math.max(maxStep, Math.abs(all[i] - all[i - 1]));
    console.log(`cello ${label}: pre=${preDb.toFixed(1)} edge=${edgeDb.toFixed(1)} mid=${midDb.toFixed(1)} rel=${relDb.toFixed(1)} dB step=${maxStep.toFixed(4)}`);
    assert.ok(maxStep < maxJump, `${label} discontinuity ${maxStep}`);
    assert.ok(Math.abs(edgeDb - preDb) < 6 && midDb > -45 && relDb < midDb - 15, `${label} transition envelope`);
  }
  console.log('Cello timbre and transitions passed');
}
