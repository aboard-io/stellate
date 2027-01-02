// A score is visited once in native bar order, including before a punch-in.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const loaded=runInNewContext(readFileSync(new URL('../ui/os/app/playground-form.js',import.meta.url),'utf8')+
  '\nwindow.S88FieldForm.create',{window:{}});
/** @param {unknown} value @returns {value is ((settings:typeof options)=>(input:ReturnType<typeof frame>|{players:never[],turn:{lead:number,answer:number,step:number}},i:number)=>{recall:number;stage:string;section:string;from:number;to:number})} */
function callable(value){return typeof value==='function';}
assert(callable(loaded));
const create=loaded;
const scale=[0,2,4,5,7,9,11];
function frame(){
  const players=['drums','bass','harmony','melody','voice'].map((role,i)=>{
    const pitches=[[0,1,2],[36,38,36],[60,64,67],[60,62,64,60],[72,72,72,72]][i];
    assert(pitches);
    const line=pitches.map((n,j)=>({s:i===2?2:j*4,n,l:2,v:j===0?95:78,...(i===4?{w:'ah'}:{})}));
    return {i,role,line,starts:[...new Set(line.map(n=>n.s))]};
  });
  return {players,turn:{lead:3,answer:4,step:0}};
}
const sections=[
  {name:'A',bars:6,with:['lead']},
  {name:'B',bars:3,role:'BUILD'},
  {name:'C',bars:3,role:'BREAK'},
  {name:'A',bars:6}
];
const options={bars:18,phrase:3,width:14,scale,sections};
function play(settings=options){
  const perform=create(settings);
  return Array.from({length:settings.bars},(_,i)=>{
    const f=frame();
    const event=perform(f,i);
    return {...event,lines:f.players.map(p=>p.line)};
  });
}

test('native form controls returns, the opening melody becomes a vocal answer',()=>{
  const song=play();
  assert.deepEqual(song.map(b=>b.section).join(''),'AAAAAABBBCCCAAAAAA');
  assert.deepEqual([0,6,9,12,17].map(i=>song[i]?.stage),['statement','development','contrast','return','resolution']);
  const ret=song[12];
  assert(ret?.lines[4]&&song[9]?.lines[4]);
  assert.deepEqual([ret.recall,ret.from,ret.to],[0,3,4]);
  assert.deepEqual(ret.lines[4].map(n=>n.n),[72,74,76,72]);
  assert.deepEqual(song[9].lines[4].map(n=>n.n),[72,71,69,72]);
  assert(ret.lines[4].every(n=>n.w==='ah'));
  assert(song[0]?.lines[0]?.[0]&&song[5]?.lines[0]?.[0]&&song[9]?.lines[0]?.[0]&&ret.lines[0]?.[0]);
  assert(song[0].lines[0][0].v<song[5].lines[0][0].v);
  assert(song[9].lines[0][0].v<ret.lines[0][0].v);
  assert.deepEqual(play(),song);
});

test('a long performance remembers its own notes and respects independent grooves',()=>{
  const long={...options,bars:180};
  const song=play(long);
  const input=frame().players;
  assert.equal(song[120]?.recall,0);
  for(const [i,b] of song.entries()){
    assert(b.recall<i);
    for(const [j,line] of b.lines.entries()){
      assert.deepEqual(line.map(n=>n.s),input[j]?.line.map(n=>n.s));
      if(j<3)assert.deepEqual(line.map(n=>n.n),input[j]?.line.map(n=>n.n));
      for(const note of line){
        assert(note.v>=1&&note.v<=127);
        if(j>=3)assert(scale.includes(note.n%12));
      }
    }
  }
  // A changed opening, with no change in the recipient, changes the return.
  const perform=create(long);
  const head=frame();
  assert(head.players[3]?.line[1]);
  head.players[3].line[1].n=65;
  perform(head,0);head.players[3].line[1].n=60;
  for(let i=1;i<120;i++)perform(frame(),i);
  const reply=frame();
  perform(reply,120);
  assert.equal(reply.players[4]?.line[1]?.n,77);
});

test('silent bars, short takes and a free solo require no artificial four-bar clock',()=>{
  const silent={players:[],turn:{lead:-1,answer:-1,step:-1}};
  assert.equal(create(options)(silent,0).recall,-1);
  const free=play({...options,phrase:0});
  assert.deepEqual(free.flatMap((e,i)=>e.recall>=0?[i]:[]),[6,9,12]);
  assert.equal(play({...options,bars:1})[0]?.stage,'resolution');
  const open=play({...options,sections:[],bars:60});
  assert(open.some(e=>e.stage==='contrast'&&e.recall>=0));
  assert(open.some(e=>e.stage==='return'&&e.recall>=0));
});
