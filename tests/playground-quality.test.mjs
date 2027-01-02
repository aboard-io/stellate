import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

const loaded=runInNewContext(readFileSync(new URL('../ui/os/app/playground-quality.js',import.meta.url),'utf8')+
  '\nwindow.S88FieldQuality.assess',{window:{}});
/** @param {unknown} value @returns {value is ((options:object)=>{players:{identity:number;share:number}[];cues:{practice:string;source:number;played:number}[];coherence:number;identity:number;clarity:number;balance:number;breathing:number;development:number;variety:number;tension:number;phrases:number;bars:number;pitchedSteps:number;attackSteps:number})} */
function callable(value){return typeof value==='function';}
assert(callable(loaded));
const assess=loaded;
/** @param {number} s @param {number} pitch */
const n=(s,pitch,l=1,v=90)=>({s,n:pitch,l,v});
/** @param {ReturnType<typeof n>[][][]} lines @param {object} options */
const duet=(lines,options={})=>assess({lines,original:lines,width:16,phrase:1,roles:['melody','harmony'],practices:[],...options});

test('separate entrances and coordinated attacks have different signatures',()=>{
  const lead=[[n(0,60),n(8,60)]],paired=[[n(0,67),n(8,67)]],reply=[[n(4,67),n(12,67)]];
  const original=[lead,paired];
  const together=duet(original);
  assert.equal(together.coherence,100);
  assert.equal(together.identity,100);
  assert.equal(together.clarity,100);
  assert.equal(together.balance,100);
  const turns=duet([lead,reply],{original,practices:['INTERLOCK','RESPONSE']});
  assert.equal(turns.coherence,0);
  assert.equal(turns.attackSteps,4);
  assert.equal(turns.players[0]?.identity,100);
  assert.equal(turns.players[1]?.identity,0);
  assert.equal(turns.identity,33); // two shared out of six
  for(const cue of turns.cues){
    assert.equal(cue.played,100);
    assert.equal(cue.source,0);
  }
  assert.equal(turns.cues.length,2);
});

test('held notes cross a transport bar, pitch classes and register are different measurements',()=>{
  const low=[[n(14,60,5)],[]];
  const pair=(/** @type {number} */ pitch)=>duet([low,[[],[n(0,pitch,4)]]]);
  const tight=pair(61);
  assert.equal(tight.coherence,0);
  assert.equal(tight.pitchedSteps,3);
  assert.equal(tight.tension,100);
  assert.equal(tight.clarity,0);
  assert.equal(pair(73).tension,100);
  assert.equal(pair(73).clarity,100);
  assert.equal(pair(60).tension,0);
  const pads=duet([low,[[],[n(0,61,4)]]],{roles:['drums','melody']});
  assert.equal(pads.pitchedSteps,0);
  assert.equal(pads.tension,0);
});

test('a block chord is one attack by one player, while dynamics affect contribution',()=>{
  const chord=[n(0,60,4),n(0,64,4),n(0,67,4)];
  const original=[[chord],[[n(4,72,12)]]];
  const balanced=duet(original);
  assert.equal(balanced.coherence,0);
  assert.equal(balanced.pitchedSteps,0);
  assert.equal(balanced.breathing,50); // 12 + 4 resting steps out of 32
  assert.equal(balanced.balance,100);
  const lines=[[[...chord].reverse()],[[n(4,72,12,45)]]];
  const before=structuredClone(lines);
  const quiet=duet(lines,{original});
  assert.equal(quiet.players[1]?.share,20);
  assert(quiet.balance<balanced.balance);
  assert.equal(quiet.identity,100);
  assert.deepEqual(lines,before);
});

test('native phrases ignore incomplete endings and free time has no invented regularity',()=>{
  // Four complete bars of 7/8, then eight remaining steps.
  const line=[[n(0,60),n(14,60)],[n(12,60)],[n(10,60)],[n(8,61)]];
  const options={width:14,phrase:2};
  const steady=duet([line],options);
  assert.equal(steady.bars,4);
  assert.equal(steady.phrases,2);
  assert.equal(steady.development,0);
  assert.equal(steady.variety,0);
  assert(line[2]?.[0]);
  line[2][0].n=62;
  const moved=duet([line],options);
  assert.equal(moved.variety,33);
  assert.equal(moved.development,67); // one attack shared, one removed and one added
  assert.equal(duet([line],{width:14,phrase:0}).phrases,0);
});

test('practice cues compare with the original score and exclude silent chairs',()=>{
  const a=[[n(0,60,16)]],b=[[{...n(0,72,16),o:25}]],c=[[n(0,72,16)]];
  const report=duet([a,b,c,[]],{roles:['bass','melody','voice','drums'],
    original:[a,c,c,[]],practices:['DRONE','HETEROPHONY','FLEXIBLE','INTERLOCK']});
  assert.equal(report.players.length,3);
  assert.equal(report.cues.length,3);
  assert.equal(report.cues.find(c=>c.practice==='DRONE')?.played,100);
  assert.equal(report.cues.find(c=>c.practice==='HETEROPHONY')?.played,100);
  assert.equal(report.cues.find(c=>c.practice==='FLEXIBLE')?.played,33);
  assert.equal(report.cues.find(c=>c.practice==='FLEXIBLE')?.source,0);
});

test('silence is reported without fabricated evidence or non-finite values',()=>{
  for(const lines of [[],[[[]],[[n(1,60,3,0)]]]]){
    const report=duet(lines);
    assert.equal(report.players.length,0);
    assert.equal(report.attackSteps,0);
    assert.equal(report.pitchedSteps,0);
    for(const key of /** @type {const} */ (['coherence','variety','clarity','identity','tension','development','balance','breathing']))
      assert.equal(report[key],0,key);
  }
});
