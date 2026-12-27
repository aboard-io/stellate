// Rebuild the listening sheet with the private Wasm build.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {source,preset} from './labs-audio.mjs';
import {layout} from './spl_labs.mjs';
const {S88:M,S88Effect:E,S88App:A,S88C:C}=window;
const fuzz={
  DRIVE:'Soft edge',CRUSHER:'Old converter',FUZZ:'Coupled pair',EXCITER:'Bright air',
  TAPE:'Keys on old tape','LO-FI':'Small radio',VINYL:'Worn groove',VHS:'Worn groove',
  'DIODE CLIP':'Reactive pair',AMP:'Open combo',FURNACE:'Warm the take',MORTAR:'Kit together',
  FOLDER:'Fold back','FUZZ 2X':'Soft edge','HALF SQUASH':'One side','MAGNETIC TAPE':'Keys on old tape',
  'ONE CELL':'Pinched gate','THICK BASS':'Bass growl','BASS SPLIT':'Keep the bottom',
  'CAB SIM':'Three guitars','DIRT BOX':'Soft edge','DIODE WDF':'Reactive pair'
};
const filter={
  FILTER:'Sweep in time',WAH:'Pedal down',FORMANT:'Vowel centre',LOWPASS:'Single filter',
  'OTA FILTER':'Ducking chords','ZDF FILTER':'Single filter','ZDF LADDER':'Four poles',
  'AUTO-WAH':'Pedal down','STEEP BAND':'Steep window',ISOLATOR:'Flat','SURGICAL EQ':'Flat',
  'LINE ENHANCER':'Soft hands',MOTH:'Thin radio',RESONATOR:'Ringing teeth',SMOOTHER:'Soft hands'
};
const rows=[];
function add(label,old,name,variant) {
  const type=fuzz[name]?'FUZZLAB':'FILTERLAB', title=fuzz[name]||filter[name]||'Single filter';
  const next=preset(type,title);
  if(variant) next.p[9]=Math.round(100*variant.i/57);
  rows.push({label,old,next,goal:(type==='FUZZLAB'?'Fuzzlab':'Filterlab')+' / '+title+(variant?' / '+variant.title:'')});
}
for(const t of M.INSERT_TYPES) if(fuzz[t.name]||filter[t.name]) add(t.name,M.insert({type:t.name}),t.name);
const l=await layout('use "filterlab"');
for(const [mode,[name]] of M.FILTER_LIB.slice(1).entries()) {
  const i=l.solvers.indexOf(mode+1);
  assert.ok(i>0);
  add('MULTIMODE / '+name,{...M.insert({type:'MULTIMODE'}),mode},'MULTIMODE',{i,title:l.fields[9][3][i]});
}
await C.exec('song.init',{}, {confirmed:true});
for(const dir of ['drive','filter','delay','modulation','dynamics','.']) {
  const folder='ui/spl/effects/'+dir;
  for(const file of readdirSync(folder).sort()) {
    if(!file.endsWith('.spl') || file.endsWith('lab.spl')) continue;
    const src=readFileSync(folder+'/'+file,'utf8');
    if(!['drive','filter'].includes(dir) && !['tape.spl','vinyl.spl','vhs.spl','smoother.spl'].includes(file)) continue;
    if(/^\s*native /m.test(src)) continue;
    let micro;
    if(file.startsWith('patch-')) {
      assert.ok((await A.splRun(src)).ok,file);
      micro=M.song.micro.at(-1);
    } else micro=E.from(src,true).prog;
    assert.ok(fuzz[micro.name]||filter[micro.name],file);
    add('SPL / '+file,{type:'USER',p:micro.defaults,micro,on:1,mix:100},micro.name);
  }
}
for(const [index,label] of ['drums','bass','keys'].entries()) {
  const level=await source(index,2), cache=new Map();
  for(const row of rows) {
    if(!cache.has(row.goal)) cache.set(row.goal,level(row.next,true));
    const a=level(row.old,true), b=cache.get(row.goal);
    let ref=0,diff=0;
    for(let c=0;c<2;c++) for(let j=0;j<a.y[c].length;j++){
      ref+=a.y[c][j]**2;
      diff+=(a.y[c][j]-b.y[c][j])**2;
    }
    (row.delta??=[]).push((b.level-a.level).toFixed(2));
    (row.residual??=[]).push(diff?10*Math.log10(diff/ref):-Infinity);
  }
  console.log(label,rows.length);
}
const doc=`# Proposed effect moves

Each row compares the old start with a playable lab preset. For Single filter, set A to the last name shown. No songs have been converted. Native SPL faces share the native row.

Run \`node tools/labs-moves.mjs\` after building in \`build/mine\`. The engine renders two seconds each of River's first drum, bass and keys patterns separately at 120 BPM and 48 kHz. Each stereo clip is scaled to −20 LUFS integrated before the insert. Both versions use their starting Mix. SPL programs run as USER at full slot Mix. Numbers are lab minus old in LU. The last column is the largest RMS difference relative to the old output in dB across those clips, without shifting time or matching gain. More negative means closer. A null means sample equality on all three clips. Phase and latency count. Equal loudness can hide a different sound.

## Add menus

Only MULTIMODE leaves the add menus. Single filter calls the same 40 solvers, with the cutoff translated through Hz. The undriven starts agree to 0.01 LU on these clips. Fold 24 has the largest residual. The old driven path uses a different converter, so songs and scripts keep MULTIMODE itself.

- FILTER keeps its beat clock. WAH, FORMANT and RESONATOR retain their own sweeps, vowel banks and tunings. MOTH remains an experiment.
- SURGICAL EQ has independent bands and detectors. The null here tests only a flat start.
- DRIVE, CRUSHER, FUZZ, EXCITER and DIODE CLIP differ in curve, timing, oversampling or tone. AMP has its own cabinet. FURNACE keeps its flexible loop and MORTAR its detector and low note.
- TAPE, LO-FI, VINYL and VHS retain their transport, noise and wear. All editable SPL programs stay available. Even the close level matches leave different audio, including the adaptive filters, isolator and patch examples.

| Old insert or program | Suggested starting point | Drums LU | Bass LU | Keys LU | Worst residual dB |
|---|---|---:|---:|---:|---:|
`+rows.map(r=>'| '+[r.label,r.goal,...r.delta,r.residual.every(x=>x===-Infinity)?'null':Math.max(...r.residual).toFixed(1)].join(' | ')+' |').join('\n')+'\n';
writeFileSync('docs/EFFECT-LABS-MOVES.md',doc);
