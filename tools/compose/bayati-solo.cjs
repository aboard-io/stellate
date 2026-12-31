// One player, eight bars at 64 bpm. Times below are seconds from the first bow.
// node tools/compose/bayati-solo.cjs --write
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

/** @typedef {{ s: number, l: number, n: number, v: number, x?: { b: number[] } }} SoloNote */
/** @type {SoloNote[]} */
const notes = [];
/** @param {number} seconds */
const steps = seconds => Math.round(seconds * 128 / 30 * 100) / 100;
const D=62, E=64, F=65, G=67, A=69, Bb=70, C=72, highD=74;
// E is already half-flat in the song. Small deviations are in cents from
// each tuned key. Pairs after the velocity are time and pitch within the bow.
/** @param {number} start @param {number} end @param {number} n @param {number} v @param {number[]} points */
function bow(start,end,n,v,...points) {
  const s=steps(start), l=steps(end)-s;
  const b=points.map((x,i)=>i%2 ? x/100 : steps(x));
  const last=notes.at(-1);
  assert.ok(!last || last.s+last.l<=s+.001);
  notes.push({s,l:Math.round(l*100)/100,n,v,...(b.length?{x:{b}}:{})});
}
// First settle on D, let the second fall to the open string.
bow(.12,1.45,D,85,0,-6,.13,0);
bow(1.46,3.52,F,83,0,-28,.08,0,.36,0,.46,-140,.72,-148,.99,-154,1.11,-248,1.16,-300);
bow(3.58,4.64,60,74,0,0,.16,0,.25,193,.31,200);
bow(5.06,6.22,D,84,0,0,.25,0,.34,162,.46,162,.55,300,1.1,300);
bow(6.23,7.49,G,99,0,-53,.12,0,.89,2,1.16,-3);
bow(7.5,9.43,A,83,0,0,.19,0,.26,-200,.58,-200,.65,-400,.76,-400,.83,-200,1.8,-200);
bow(9.48,11.46,F,78,0,0,.36,0,.46,-145,.9,-151,1.08,-232,1.15,-300);
// Open the upper register, then answer the high D from below.
bow(11.96,12.38,G,86);
bow(12.39,13.64,A,97,0,-46,.11,0,.59,0,.66,100,.82,100,.9,0);
bow(13.65,14.24,G,79);
bow(14.25,14.62,A,91);
bow(14.63,15.08,Bb,96);
bow(15.09,15.46,C,99);
bow(15.47,16.83,highD,110,0,-71,.14,0,1.14,2,1.33,-14);
bow(16.84,17.75,C,92,0,0,.23,0,.31,200,.42,200,.49,0);
bow(17.76,18.12,Bb,82);
bow(18.13,19.33,A,88,0,0,.7,0,.78,100,.91,100,1,0);
bow(19.34,20.47,G,87,0,22,.1,0);
// Narrow the phrase to the lower four notes and release into silence.
bow(20.94,21.37,G,83);
bow(21.38,22.54,F,87,0,0,.29,0,.37,-142,.44,-142,.53,0);
bow(22.55,24.08,E,77,0,7,.45,0,.73,-7,.84,-150);
bow(24.09,24.62,60,69,0,0,.23,0,.33,200);
bow(24.63,25.89,F,84,0,-38,.09,0,.47,0,.57,200,.71,200,.8,0);
bow(25.9,29.48,E,76,0,5,.36,4,.44,150,.54,150,.63,1,1.15,-4,1.29,-18,1.38,-89,1.45,-150);
async function compose() {
  const H=require('../../tests/headless.js').boot();
  await H.ready;
  /** @type {HeadlessComposeWin} */
  const win=Reflect.get(Object(globalThis),'window');
  /** @type {HeadlessComposeModel} */
  const HM=Reflect.get(H,'M');
  const s=()=>HM.song;
  /** @param {string} id @param {object} [args] */
  async function act(id,args={}) {
    const r=await win.S88C.run(id,args);
    assert.ok(r.ok,id+' '+r.why);
  }
  await act('song.init');
  await act('song.name',{value:'Bayati • Solo violin'});
  await act('song.bpm',{value:64});
  await act('scale.write',{text:'D Bayati'});
  await act('track.addPreset',{name:'Violin, model',kind:'patch',as:'Solo violin'});
  while(s().tracks.length>1) await act('track.remove',{t:0});
  await act('section.add',{name:'Taqsim',at:0,bars:8,blank:true});
  await act('section.remove',{k:1,own:true});
  await act('cell.newNotes',{k:0,t:0,len:128,notes,open:false});
  const track=s().tracks[0], pat=track?.patterns?.[win.S88Edits.sceneOf(s(),0).pats[0] ?? 0];
  assert.equal(track?.patch?.name,'Violin, model');
  assert.equal(s().tuning?.scale?.[1],150);
  assert.equal(pat?.notes?.length,notes.length);
  assert.deepEqual(win.S88Schema.validate(s()),[]);
  console.log(track?.patch?.name,pat?.notes?.length,'notes',s().bpm,'BPM',s().theory?.scale);
  if(process.argv.includes('--write')) {
    fs.mkdirSync('build/layali',{recursive:true});
    fs.writeFileSync('build/layali/Bayati-Solo.json',JSON.stringify(s()));
  }
}
module.exports = {notes,steps};
if(process.argv[1]&&/[\\/]bayati-solo\.cjs$/.test(process.argv[1])) compose().catch(e=>{console.error(e);process.exitCode=1});
