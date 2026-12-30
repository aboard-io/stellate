import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Doc, M, Hosts, init, engine} from './hosts-kit.mjs';

const read = () => JSON.parse(readFileSync(new URL('../site/media/mozart-machines.json',import.meta.url),'utf8'));

test('the download and first-pass instruction both reach the translation template',()=>{
  const html=readFileSync(new URL('../site/index.html',import.meta.url),'utf8');
  const line=html.split('\n').find(x=>x.includes('mozart-machines.json')) || '';
  assert.match(line,/<a [^>]*data-web="[^"]+"[^>]* download>Download the Stellate song<\/a> <span data-web="[^"]+">.*first pass\.<\/span>/);
});

test('the eight live operators open their own editable rack',()=>{
  const song=read();
  for (const [i,name] of ['HUNDRED','ACID BOX','TAPROOT','EURORACK','VESPERS','WEST','WALNUT','SPINDRIFT'].entries()) {
    assert.equal(Hosts.at(song,9+i)?.design,i,name);
    assert.equal(song.micro[i].name,name);
    assert.equal(song.tracks[9+i].patch.ops[0].live,1);
  }
});

test('Open the film song, compile its lanes and play from the first bar',async()=>{
  await init(1);
  assert.equal(Doc.load(read(),{undoable:true,label:'OPEN'}),true,Doc.errors.at(-1));
  const song=M.song;
  assert.equal(song.automation.length,10);
  assert.equal(song.tracks.length,32);
  assert.deepEqual(song.tracks[3].inserts[0].p.slice(0,6),[1,16,0,0,53,149]);
  assert.equal(song.autos,undefined);
  for(const pattern of song.tracks[4].patterns) for(const n of pattern.notes) {
    assert.equal(n.o,55);
    assert.equal(n.l,3.3);
  }
  const played=JSON.parse(M.songForEngine(song));
  assert.equal(played.autos.length,10);
  assert.deepEqual(played.autos.map((/** @type {{at:string}} */ lane)=>lane.at),[
    'tracks.0.patch.instrument.controls.hardness','tracks.1.inserts.0.p.0','tracks.3.level','tracks.3.inserts.0.mix',
    'tracks.7.level','tracks.8.level','tracks.28.level','tracks.29.level','tracks.30.level','tracks.31.level'
  ]);
  const e=await engine(played);
  let ticks=0, frames=0;
  const heard=new Set();
  e.call('transport',{mode:'SONG'});
  e.call('play');
  for (const section of song.sections) {
    const scene=song.scenes.find((/** @type {{id:string}} */ sc)=>sc.id===section.scene);
    const peaks=Array(32).fill(0);
    for(let i=0;i<section.bars*8;i++){
      const end=Math.round(++ticks*30/song.bpm*48000/128)*128;
      e.play((end-frames)/48000);
      frames=end;
      const st=e.status();
      if(ticks===5 || ticks===11){
        const loop=st.mix.insertNow.find((/** @type {number[]} */ r)=>r[0]===3 && r.length===67);
        assert.equal(loop[51],ticks===5?1:2,'record one bar, then play');
        assert.ok(loop[54]>0,'non-silent recording');
        assert.equal(st.transport.autos[2],0,'snare hidden during recording');
      }
      for(let t=0;t<32;t++) peaks[t]=Math.max(peaks[t],st.meters[t]);
    }
    for (const [t,p] of scene.pats.entries()) {
      if(p<0) continue;
      if(t===3 && section.scene==='cue0') assert.equal(peaks[t],0);
      else {
        assert.ok(peaks[t]>0,scene.name+' '+song.tracks[t].name);
        heard.add(t);
      }
    }
  }
  assert.equal(heard.size,32);
});
