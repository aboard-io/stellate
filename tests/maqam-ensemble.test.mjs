import required from '../tools/compose/required.cjs';
import assert from 'node:assert/strict';
import { ensemble } from 'stellate88/composition-kit';
const line = [{s:0,n:62,l:1,v:80},{s:1,n:64,l:1,v:75},{s:2,n:65,l:2,v:92},{s:8,n:62,l:4,v:88}];
/** @type {Parameters<typeof ensemble>[2]} */
const plan = [{role:'shadow',minLength:2,delay:.1,octaves:-1},
  {role:'answer',delay:.5,count:2},{role:'anchor',keys:[62],octaves:-2}];
const original = structuredClone(line);
const [shadow,answer,anchor] = ensemble(line,12,plan);
assert(shadow && answer && anchor);
assert.deepEqual(shadow.map(n=>n.n),[53,50]);
assert.deepEqual(answer.map(n=>n.n),[64,65]);
assert.equal(required(answer[0]).s,4.5);
assert(required(answer.at(-1)).s+required(answer.at(-1)).l<=8);
assert.deepEqual(anchor.map(n=>n.n),[38,38]);
assert.deepEqual(line,original);
assert.throws(()=>ensemble(line,10,plan),{code:'OUT_OF_RANGE'});
assert.throws(()=>ensemble(line,12,[{role:'anchor',keys:[]}]));
assert.throws(()=>ensemble([...line].reverse(),12,plan));
assert.throws(()=>ensemble(line,12,[{role:'shadow',octaves:8}]));
console.log('ok ensemble');
