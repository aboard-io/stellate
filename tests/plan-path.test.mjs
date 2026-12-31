import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import headless from './headless.js';

await headless.boot().ready;
/** @type {StudioWindow} */
const {S88C:{goals:G}}=Reflect.get(Object(globalThis),'window');
const read=(/** @type {string} */ file)=>readFileSync(new URL('../ui/'+file,import.meta.url),'utf8');
/** @typedef {{vars:Map<string,StudioLesson>,defs:object,loaded:Set<string>,rng:number}} Session */
/** @type {{window:{S88Spl?:{run(source:string,host:object,session:Session):Promise<{ok:boolean,error?:string}>}}}} */
const ctx={window:{}};
vm.runInNewContext(read('os/core/spl.js'),ctx);
assert(ctx.window.S88Spl);
/** @type {Session} */
const session={vars:new Map(),defs:Object.create(null),loaded:new Set(),rng:88};
const r=await ctx.window.S88Spl.run(read('tutorials/drop.spl'),{},session);
assert.ok(r.ok,r.error);
const tutorial=session.vars.get('tutorial');
assert(tutorial);
const steps=Array.from(tutorial.steps).filter(s=>['thin','lift','roll'].includes(s.fact));
// Withhold the authored "after" edges until comparison. Only the binding is given.
const bindings=steps.map(s=>({id:s.fact,command:s.do.run||'notes.put',args:s.do.args,gives:[s.fact]}));
const walk=(/** @type {string[]} */ ...ids)=>({given:['return'],steps:ids.map(take=>({take}))});
const wait=(/** @type {string} */ take,/** @type {string[]} */ ...given)=>({given,steps:[{take,withhold:true}]});
const walks=[walk('thin','lift','roll'),walk('lift','thin','roll')];
const happy=G.draftPath(bindings,walks);
assert(happy.actions.every(a=>!a.requires.length));
assert.equal(G.draftPath(bindings,[...walks,wait('roll','return')]).notes.length,1);
const draft=G.draftPath(bindings,[...walks,wait('thin'),wait('lift'),
  wait('roll','return','thin'),wait('roll','return','lift')]);
assert.deepEqual(draft.notes,[]);
for(const a of draft.actions){
  const after=steps.find(s=>s.fact===a.id)?.after;
  assert(after);
  assert.deepEqual(a.requires,[...after]);
}
const goal=G.compose([{id:'build',must:['roll']}],draft.actions);
// Held out. Compare two snapshots of a partially completed break.
assert.deepEqual(G.explore(goal,['return','thin']).path,['lift','roll']);
assert.deepEqual(G.explore(goal,['return','thin','lift']).path,['roll']);
assert.equal(G.explore(goal,[]).status,'blocked');
assert.deepEqual(G.measure(goal,['return']).stuck,[]);
console.log('Drop guide matches both orders, leaves ambiguous evidence open and resumes midway');
