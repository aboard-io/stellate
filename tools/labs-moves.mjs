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
  'AUTO-WAH':'Pedal down',RESONATOR:'Ringing teeth'
};
const freq={
  'STEEP BAND':'Thin window',ISOLATOR:'Three handles','SURGICAL EQ':'Clear mud',
  'LINE ENHANCER':'Find the note',SMOOTHER:'Round the bells','MID SIDE':'Clear side bass'
};
const delay={
  ECHO:'One answer','PING-PONG':'Across the room','TAPE ECHO':'Tape sway',
  'PING-PONG II':'Falling taps','MAIL ECHO':'Shuffle left','FIR ECHO':'Slap echo',
  CLOUD:'Distant roll',BBD:'Dark repeats','SPL ECHO':'Shared quarter',
  'FLOAT DELAY':'Open fifth','TAPE DELAY':'Tape sway'
};
const verb={
  ROOM:'Small room',PLATE:'Shared plate',HALL:'Ducked hall',GATED:'Snare gate',
  SHIMMER:'High shadow',REVERSE:'After the stroke',SPRING:'Dub spring',SHOEBOX:'Slow bloom',
  CONVOLVER:'Stone chamber','HALL 16':'Long wood',TANK:'Soft sheet',DIFFUSER:'Close booth',
  'FDN 4':'Small room','SPECTRAL BLUR':'Held air','SPECTRAL FREEZE':'Held air'
};
const mod={
  AUTOPAN:'Slow crossing', DOUBLER:'Double track', ROTARY:'Slow rotor',
  TREMOLO:'Opposite pulses','RING MOD':'Walking bells',SPACE:'Side chorus',
  ENSEMBLE:'Dark copies',FLANGER:'Bright fringe',PHASER:'Rising notches',
  WIDER:'High sides','FREQ SHIFT':'Shifting highs',ORBIT:'Wide arc',
  'PITCH RING':'Walking bells'
};
const modFiles=['amp-tremolo','autopan','ensemble','flanger','patch-orbit',
  'patch-ring-mod','patch-tremolo','pitch-ring','ring-mod','tremolo','wider'];
const rows=[];
function add(label,old,name,variant) {
  const type=fuzz[name]?'FUZZLAB':freq[name]?'FREQLAB':delay[name]?'DELAYLAB':verb[name]?'VERBLAB':mod[name]?'MODLAB':'FILTERLAB';
  const title=fuzz[name]||freq[name]||delay[name]||verb[name]||mod[name]||filter[name]||'Single filter';
  const next=preset(type,title);
  if(variant) next.p[9]=Math.round(100*variant.i/57);
  rows.push({label,old,next,goal:type[0]+type.slice(1).toLowerCase()+' / '+title+(variant?' / '+variant.title:'')});
}
for(const t of M.INSERT_TYPES) if(fuzz[t.name]||filter[t.name]||freq[t.name]||delay[t.name]||verb[t.name]||mod[t.name])
  add(t.name,M.insert({type:t.name,...(t.name==='BBD'?{mode:3}:{})}),t.name);
const l=await layout('use "filterlab"');
for(const [mode,[name]] of M.FILTER_LIB.slice(1).entries()) {
  const i=l.solvers.indexOf(mode+1);
  assert.ok(i>0);
  add('MULTIMODE / '+name,{...M.insert({type:'MULTIMODE'}),mode},'MULTIMODE',{i,title:l.fields[9][3][i]});
}
await C.exec('song.init',{}, {confirmed:true});
for(const dir of ['drive','filter','delay','modulation','dynamics','space','spectral','.']) {
  const folder='ui/spl/effects/'+dir;
  for(const file of readdirSync(folder).sort()) {
    if(!file.endsWith('.spl') || file.endsWith('lab.spl')) continue;
    const src=readFileSync(folder+'/'+file,'utf8');
    if(!['drive','filter','delay'].includes(dir) && !modFiles.includes(file.slice(0,-4)) && !['diffuser.spl','patch-fdn-4.spl','patch-spectral-blur.spl','patch-spectral-freeze.spl','mid-side.spl','tape.spl','vinyl.spl','vhs.spl','smoother.spl'].includes(file)) continue;
    if(/^\s*native /m.test(src)) continue;
    let micro;
    if(file.startsWith('patch-')) {
      assert.ok((await A.splRun(src)).ok,file);
      micro=M.song.micro.at(-1);
    } else micro=E.from(src,true).prog;
    assert.ok(fuzz[micro.name]||filter[micro.name]||freq[micro.name]||delay[micro.name]||verb[micro.name]||mod[micro.name],file);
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

Each row compares the old start with a playable lab preset. For Single filter, set A to the last name shown. These are suggestions for starting by ear. Converted songs use individual settings or the original delays, spaces and modulation paths described in [the folding notes](EFFECT-LABS.md#the-seven-shipping-labs). Native SPL faces share the native row.

Run \`S88_ENGINE_DIR=build/mine node tools/labs-moves.mjs\` after building in \`build/mine\`. The engine renders two seconds each of River's first drum, bass and keys patterns separately at 120 BPM and 48 kHz. Each stereo clip is scaled to −20 LUFS integrated before the insert. Both versions use their starting Mix. SPL programs run as USER at full slot Mix. Numbers are lab minus old in LU. The last column is the largest RMS difference relative to the old output in dB across those clips, without shifting time or matching gain. More negative means closer. A null means sample equality on all three clips. Phase and latency count. Equal loudness can hide a different sound.

## Add menus

MULTIMODE has moved out of the add menus. Single filter calls the same 40 solvers, with the cutoff translated through Hz. The undriven starts agree to 0.01 LU on these clips. Fold 24 has the largest residual. The old driven path uses a different converter, so songs and scripts keep MULTIMODE itself.

- FILTER keeps its beat clock. WAH, FORMANT and RESONATOR retain their own sweeps, vowel banks and tunings.
- Freqlab uses the Surgical EQ sections. The comparison below puts a shallow bell against the old flat start. The factory songs keep their actual cuts, thresholds and trigger routing.
- Delaylab retains the original Echo, Ping-pong, Tape echo, Ball, Mail, Chip, Cloud and long bucket processors under Path. The rows below compare the editable tap presets to the originals. BBD uses its long echo mode here and remains available for chorus and flange.
- Verblab retains the ten original spaces under Tuning. Four lines follows the network example. Held air starts with Freeze off. The old spectral patches stay editable.
- Modlab keeps eleven original paths. These rows compare parts presets instead. Orbit retains its height control in the editable patch. Pitch Ring can play its tracked sine alone.
- DRIVE, CRUSHER, FUZZ, EXCITER and DIODE CLIP differ in curve, timing, oversampling or tone. AMP has its own cabinet. FURNACE keeps its flexible loop and MORTAR its detector and low note.
- TAPE, LO-FI, VINYL and VHS retain their transport, noise and wear. All editable SPL programs stay available. Even the close level matches leave different audio, including the adaptive filters, isolator and patch examples.

| Old insert or program | Suggested starting point | Drums LU | Bass LU | Keys LU | Worst residual dB |
|---|---|---:|---:|---:|---:|
`+rows.map(r=>'| '+[r.label,r.goal,...r.delta,r.residual.every(x=>x===-Infinity)?'null':Math.max(...r.residual).toFixed(1)].join(' | ')+' |').join('\n')+'\n';
writeFileSync('docs/EFFECT-LABS-MOVES.md',doc);
