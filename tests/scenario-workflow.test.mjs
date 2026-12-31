import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import {draftWorkflow} from '../tools/compose/scenario-workflow.mjs';

const h=createRequire(import.meta.url)('./headless.js').boot();
await h.ready;
const G=window.S88C.goals;
const read=file=>readFileSync(new URL('../ui/'+file,import.meta.url),'utf8');
const ctx={window:{}};
vm.runInNewContext(read('os/core/spl.js'),ctx);
const session={vars:new Map(),defs:Object.create(null),loaded:new Set(),rng:88};
const r=await ctx.window.S88Spl.run(read('tutorials/drop.spl'),{},session);
assert.ok(r.ok,r.error);
const steps=Array.from(session.vars.get('tutorial').steps).filter(s=>['thin','lift','roll'].includes(s.fact));
// Withhold the authored "after" edges until comparison. Only the binding is given.
const bindings=steps.map(s=>({id:s.fact,command:s.do.run||'notes.put',args:s.do.args,gives:[s.fact]}));
const walk=(...ids)=>({given:['return'],steps:ids.map(take=>({take}))});
const wait=(take,...given)=>({given,steps:[{take,withhold:true}]});
const walks=[walk('thin','lift','roll'),walk('lift','thin','roll')];
const happy=draftWorkflow(bindings,walks);
assert(happy.actions.every(a=>!a.requires.length));
assert.equal(draftWorkflow(bindings,[...walks,wait('roll','return')]).notes.length,1);
const draft=draftWorkflow(bindings,[...walks,wait('thin'),wait('lift'),
  wait('roll','return','thin'),wait('roll','return','lift')]);
assert.deepEqual(draft.notes,[]);
for(const a of draft.actions) assert.deepEqual(a.requires,[...steps.find(s=>s.fact===a.id).after]);
const goal=G.compose([{id:'build',must:['roll']}],draft.actions);
// Held out. Compare two snapshots of a partially completed break.
assert.deepEqual(G.explore(goal,['return','thin']).path,['lift','roll']);
assert.deepEqual(G.explore(goal,['return','thin','lift']).path,['roll']);
assert.equal(G.explore(goal,[]).status,'blocked');
assert.deepEqual(G.measure(goal,['return']).stuck,[]);
console.log('Drop guide matches both orders, leaves ambiguous evidence open and resumes midway');
