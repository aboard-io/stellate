// A hand-shaped take of the same Courtyard dialogue. No piano weights on strings.
import { interpret } from 'stellate88/performer-kit';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { ctx, engine } from '../../tests/fourth-kit.mjs';

mkdirSync("build/perf",{recursive:true});
/** @typedef {{ s: number, n: number, l: number, v?: number, o?: number, x?: unknown }} PerfNote
 * @typedef {{ bpm: number, tuning: { scale: number[] }, tracks: { name: string, patterns: { notes: PerfNote[] }[] }[] }} PerfSong */
/** @type {PerfSong} */
const song = JSON.parse(readFileSync('build/layali/Dialogue.json','utf8'));
assert.equal(song.tuning.scale[1],150);
const steps = (/** @type {number} */ seconds) => seconds * song.bpm / 15;
const neutral = {shift:0,hold:1,gain:0};
/** @param {string} part @param {PerfNote[]} notes */
function gestures(part, notes) {
  return notes.map(({s,l,n},i)=>{
    const last = notes[i-1], next = notes[i+1];
    const attack = !last || s-last.s-last.l > steps(.14);
    const end = !next || next.s-s-l > steps(.18);
    const fleeting = l < steps(.19);
    if (part === 'One violin') {
      // Lift at the breath. Leave all within-bow pitch paths and durations intact.
      return {...neutral,gain:attack ? 7 : fleeting ? -9 : end ? -7 : n>=72 ? 4 : -2};
    }
    if (part === 'Oud') {
      // Let the bass speak before a chord. Light returning strokes clear the next attack.
      const chord = last && s-last.s < steps(.05);
      return {shift:chord ? steps(.009) : 0, hold:fleeting ? .83 : end ? .95 : .88,
        gain:chord ? -6 : attack ? 6 : fleeting ? -7 : end ? -5 : 0};
    }
    // Each qanun answer has a bass stroke, a turn, then a return to D.
    // Bring out the summit, pull the last E half-flat toward the final D.
    const pc = n%12;
    if(n<60) return {...neutral,gain:pc===2 ? 5 : -5};
    if(pc===2 && end) return {shift:steps(.032),gain:8,hold:1.04};
    if(pc===4) return {shift:steps(.014),gain:-6,hold:.87};
    return {...neutral,gain:pc===7 ? 7 : fleeting ? -8 : 1,hold:fleeting ? .83 : 1};
  });
}
for (const track of song.tracks.slice(0,3)) {
  assert.ok(['One violin','Oud','Qanun'].includes(track.name),track.name);
  for(const pat of track.patterns) {
    const score=pat.notes.map(({s,o,...note})=>({...note,s:s+(o||0)/100})).sort((a,b)=>a.s-b.s);
    const take=interpret(score,gestures(track.name,score));
    pat.notes=take.map(({s,l,...note},i)=>{
      assert.deepEqual(note.x,score[i]?.x);
      const at=Math.round(s*100);
      return {...note,s:Math.floor(at/100),o:at%100,l:Math.round(l*100)/100};
    });
  }
}
const rawSchema = Reflect.get(ctx, 'S88Schema');
if (rawSchema && typeof rawSchema === 'object' && 'validate' in rawSchema && typeof rawSchema.validate === 'function') {
  assert.deepEqual([...rawSchema.validate(song)],[]);
}
writeFileSync('build/perf/Courtyard.json',JSON.stringify(song));
const e=await engine(song);
e.call('transport',{mode:'SONG'});
e.call('play');
for(let j=0;j<5;j++){
  const {L,R}=e.render(30), raw=new Float32Array(L.length*2);
  L.forEach((v,i)=>{raw[i*2]=v;raw[i*2+1]=R[i] ?? 0;});
  writeFileSync('build/perf/Courtyard.raw',new Uint8Array(raw.buffer,raw.byteOffset,raw.byteLength),{flag:j?'a':'w'});
}
