// node tests/heard-sweep.mjs [count]
// Pair each attack by channel, pitch and occurrence. The engine timestamps
// are in 400ths of a beat. Allow a tick for sample rounding and up to half
// a sixteenth for MusicXML's notation grid.
import assert from 'node:assert/strict';
import { song, note, I, IV, V, played, unfolded, X, e } from './heard-kit.mjs';
await import('../ui/export-page.js');
const {S88Score:S,S88Heard:H,S88MusicXml:MX,S88ExportPage:P,S88CellMusic:Music,S88:M}=window;
const initial=0x88c0ffee, songs=Number(process.argv[2]||300);
let seed=initial;
const rand=n=>Math.floor(((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)*n);
const pick=list=>list[rand(list.length)];
function make() {
  const len=pick([8,12,16,24]), div=pick([0,1,1,2,3,4]);
  const chords=Array.from({length:1+rand(5)},()=>({...pick([I,IV,V]),inv:1+rand(2),beats:pick([1,2,3,4])}));
  const notes=[], root=48+rand(6);
  for(let i=0;i<len;i+=4) {
    const drift=pick([0,10,20,22,23,25]);
    for(const [j,d] of [0,4,7].entries())
      notes.push(note(root+d,i,{o:j*drift,l:1+rand(3),c:j===2?rand(6):0}));
  }
  const s=song({notes,chords,len,meter:pick([{num:3,den:4},{num:5,den:8},{num:7,den:8},{num:4,den:4}]),
    score:{transpose:{t0:pick([{diatonic:-1,chromatic:-2},{diatonic:-5,chromatic:-9},{diatonic:4,chromatic:7}])}},
    sections:Array.from({length:1+rand(2)},()=>({scene:'a',bars:1+rand(2),repeat:1+rand(3)})),
    track:{div,clock:pick(['FREE','RESET']),follow:pick(['DEGREE','SEMITONE','CHORD TONES'])}});
  const pat=s.tracks[0].patterns[0];
  pat.subs=[{s:0,len:4,lo:root,hi:root+7,sel:0,vars:[{rep:1,notes:[]},{rep:1+rand(2),notes:[note(2),note(5,2)]}]},
    {type:'LIFE',s:0,len,lo:65,hi:73,sel:0,vars:[{rep:1,notes:[]}],
      life:{rule:'B3/S23',end:pick(['AGAIN','HOLD','NEW']),keys:'ALL',every:1+rand(3),most:1+rand(3),fill:20+rand(25),seed:1+rand(20000)}}];
  return s;
}
function heard(s) {
  const tr=s.tracks[0], pat=tr.patterns[0], D=M._internal.DIV_STEPS[tr.div], hits=[];
  let start=0;
  for(const [k,sec] of s.sections.entries()) {
    const end=start+sec.bars*sec.repeat*16, zero=tr.clock==='FREE'?0:start;
    const view=H.view(s,tr,zero), plays=window.S88Edits.playsBefore(s,0,k);
    for(const {q,x,quiet} of Music.heard(s,0,pat,Math.round((start-zero)/D),Math.round((end-zero)/D),{plays})) {
      if(!quiet && q.c!==4) hits.push([Math.round((zero+(x+(q.o||0)/100)*D)*100),0,view.heard(x,q.n,q.o)]);
    }
    start=end;
  }
  return hits;
}
const order=(a,b)=>a[1]-b[1]||a[2]-b[2]||a[0]-b[0];
const errors={}, totals={engine:0};
function compare(i,label,got,want,tol=1) {
  got.sort(order);
  totals[label]=(totals[label]||0)+got.length;
  const at=want.findIndex(([t,c,n],j)=>got[j]?.[1]!==c || got[j][2]!==n || Math.abs(got[j][0]-t)>tol);
  if(at<0 && got.length===want.length) return;
  if((errors[label]=(errors[label]||0)+1)<=5) console.log(i,label,got.length,want.length,at,got[at],want[at]);
}
for(let i=0;i<songs;i++) {
  const s=make(), want=played(s).sort(order);
  totals.engine+=want.length;
  compare(i,'heard',heard(s),want);
  compare(i,'score',unfolded(S.fromSong(s,{preserveRepeats:true})),want);
  for(const musicxml of ['written','played']) {
    const job=structuredClone(await P.plan(s,{mix:false,rate:48000,tail:0,musicxml,mxl:true}));
    e.call('stop');
    const files=musicxml==='played'?(await X.render(e,job)).notes:X.noteFiles(job).files;
    assert.equal(files.length,2);
    for (const file of files) {
      const page=await MX.open(file.bytes,file.name);
      const label=musicxml+(file.name.endsWith('.mxl')?'Mxl':'Xml');
      compare(i,label,page.parts.flatMap((p,t)=>p.notes.map(x=>[Math.round(x.t*400),t,x.n])),want,50);
    }
  }
}
console.log({seed:initial.toString(16),songs,totals,errors});
assert.deepEqual(errors,{});
