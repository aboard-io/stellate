// Local, private builds only. Render the fallback before registering family cards.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {resonator} from '../instruments/resonator.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), require = createRequire(import.meta.url);
const gm = require('../../ui/os/doc/gm-table.js'), patches = require('../../ui/presets/patches.json');
const SR = 48000, block = 128, out = join(root, 'build/listen');
mkdirSync(out, {recursive:true});

function graph(name, parts, join, from, to, soft, loud, gain) {
  const p = gm.patch(0, {forceNetwork:true});
  p.name = name;
  p.player = 100;
  p.ops[0].inst = {instrument:name, parts, joins:[join], radiate:[{from,to}],
    play:{exciters:[join.excite], dampers:[], soft, loud, release:.04}, controls:[], gain};
  return p;
}
const part = (id,kind,set,tune=1) => ({id,kind,set,tune,fit:[]});
// These two paths in gm-bank-ext.spl exercise rows 7 and 8 in BuiltKind.
const flute = graph('Flute', [
  part('jet','jet.flute',{tilt:.1,'roll-off':1.1,travel:.52,offset:.16,gain:12}),
  part('pipe','tube',{radius:.0095,'end cutoff':6500}),
  part('f','filter.svf',{mode:0,cutoff:2800,res:.08}),
], {excite:'jet',on:'pipe'}, 'pipe','f',.55,.73,.72);
const clarinet = graph('Clarinet', [
  part('reed','reed',{opening:.0004,'closing pressure':4000}),
  part('mouth','duct',{radius:.012,length:.16},0),
  part('bore','bore',{radius:.0075,flare:1,'end cutoff':3200,'wall loss':.9998},1.012),
  part('bell','bell',{cutoff:1400}),
], {excite:'reed',between:['mouth','bore']}, 'bore','bell',.5,.9,65);
function player(role) {
  return graph('Player', [
    part('b','bus',{gain:1}), part('pl','player',{role,pressure:.85,vibrato:.35,
      level:.85,attack:.005,decay:.1,sustain:1,release:.18}),
    part('f','filter.svf',{mode:0,cutoff:6200,res:.06}),
  ], {excite:'pl',on:'b'}, 'b','f',.28,1,1);
}

async function engine(before) {
  const folder = join(root, before ? 'build/before' : 'build/engine');
  const cardDir = before ? folder : join(root,'ui/cards');
  const m = await require(join(folder,'s88engine.js'))({
    wasmBinary:readFileSync(join(folder,'s88engine.wasm')),
  });
  m._s88_init(SR,block);
  function str(s) {
    const n = m.lengthBytesUTF8(s)+1, p = m._malloc(n);
    m.stringToUTF8(s,p,n);
    return p;
  }
  function load(name) {
    const b = readFileSync(join(cardDir,name+'.bin')), p = m._malloc(b.length);
    m.HEAPU8.set(b,p);
    const id = str(name), json = str('{}');
    if (!m._s88_load_card(id,json,p,b.length)) throw Error(name);
    [id,json,p].forEach(x => m._free(x));
  }
  function render(patch, key) {
    const cmd = str('setSong'), args = str(JSON.stringify([JSON.stringify({tracks:[
      {patch,midiCh:1,sends:[0,0,0]}]})]));
    const result = JSON.parse(m.UTF8ToString(m._s88_call(cmd,args)));
    m._free(cmd); m._free(args);
    if (result?.error) throw Error(result.error);
    m._s88_midi(0,0xb0,120,0);
    const samples = new Float32Array(block*2*1650);
    // Original short study, soft and firm, with space for release.
    const phrase = [[70,270,0,44],[325,435,5,78],[460,610,3,94],[670,1020,7,108],[1080,1320,0,71]];
    for (let i = 0; i < 1650; i++) {
      for (const [start,end,step,vel] of phrase) {
        if (i === start) m._s88_midi(0,0x90,key+step,vel);
        if (i === end) m._s88_midi(0,0x80,key+step,0);
      }
      m._s88_process(block);
      const l = m._s88_out_left()>>2, r = m._s88_out_right()>>2;
      for (let j = 0; j < block; j++) {
        const k = 2*(i*block+j);
        samples[k] = m.HEAPF32[l+j]; samples[k+1] = m.HEAPF32[r+j];
      }
    }
    return samples;
  }
  load('ddsp-gm');
  return {load,render};
}

function wav(samples, gain) {
  const b = Buffer.alloc(44+2*samples.length);
  b.write('RIFF'); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(2,22);
  b.writeUInt32LE(SR,24); b.writeUInt32LE(SR*4,28); b.writeUInt16LE(4,32);
  b.writeUInt16LE(16,34); b.write('data',36); b.writeUInt32LE(b.length-44,40);
  samples.forEach((x,i) => b.writeInt16LE(Math.round(x*gain*32767),44+2*i));
  return b;
}

const engines = [await engine(true), await engine(false)];
function pair(name, patch, key) {
  const audio = engines.map(e => e.render(patch,key));
  const peaks = audio.map(a => a.reduce((p,x) => Math.max(p,Math.abs(x)),0));
  if (!peaks.every(x => x>1e-6 && Number.isFinite(x))) throw Error('Silent '+name);
  const [a,b] = audio.map(s => wav(s,.89/Math.max(...peaks)));
  if (a.equals(b)) throw Error('No change: '+name);
  writeFileSync(join(out,name+'-before.wav'),a);
  writeFileSync(join(out,name+'-after.wav'),b);
  console.log(name,...peaks);
}
pair('ddsp-gm',gm.patch(40,{forceNetwork:true}),62);
for (const [name,prog,key] of [['violin',40,62],['cello',42,48],['oboe',68,62],['horn',60,53],['guitar',24,52]])
  pair(name,resonator(gm.patch(prog,{patches})),key);
pair('flute',flute,67);
pair('clarinet',clarinet,58);
for (const [name,role] of [['player-brass',1],['player-wind',2],['player-bow',3]]) {
  engines.forEach(e => e.load(name));
  pair(name,player(role),60);
}
for (let i = 0; i < 16; i++) {
  const name = 'ddsp-fam-'+i;
  engines.forEach(e => e.load(name));
  pair(name,gm.patch(i*8+1,{forceNetwork:true}),i === 4 ? 40 : 62);
}
