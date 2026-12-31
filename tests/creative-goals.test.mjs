// Same facts, different routes and surfaces. Planning must never edit the real song.
import assert from 'node:assert/strict';
import headless from './headless.js';
await headless.boot().ready;
/** @type {StudioWindow} */
const {S88C:C,S88:M}=Reflect.get(Object(globalThis),'window');
const G=C.goals;
const before=JSON.stringify(M.song);
const level={id:'quiet',command:'track.level',args:{t:0,value:32},gives:['quiet'],copy:{tip:'guide-hear'}};
const play={id:'hear',command:'transport.from',args:{bar:0},requires:['quiet'],gives:['heard']};
const mute={id:'mute',command:'track.mute',args:{t:0},gives:['muted'],removes:['quiet']};
const choices=G.compose([{id:'feel',must:['quiet'],prefer:['tone'],priority:{mute:5}}],
  [level,{...mute,gives:['quiet'],removes:['tone']}]);
assert.equal(G.assess(choices,f=>f==='tone').next?.id,'quiet');
assert.equal(G.assess(choices,()=>false).next?.id,'mute');
const task={actions:[play,level],target:['heard']};
assert.deepEqual(G.explore(task,[]).path,['quiet','hear']);
assert.equal(G.explore(task,['quiet']).next?.id,'hear');
assert.equal(G.explore(task,['heard']).status,'complete');
assert.equal(G.explore(task,[],1).status,'unknown');
assert.equal(G.measure(task,[],1).stuck,undefined);
assert.deepEqual(G.measure(task).bridges,['track.level','transport.from']);
const alternative={...task,actions:[play,level,{...mute,gives:['quiet'],removes:[]}]};
assert.equal(G.recommend(alternative,()=>false,a=>a.id!=='quiet').next?.id,'mute');
assert.equal(G.recommend(task,()=>false,()=>false).status,'blocked');
assert.equal(G.recommend(task,f=>f==='quiet').next?.id,'hear');
assert.deepEqual(C.map({goal:task})[0]?.requires,['quiet']);
assert.deepEqual(G.measure(alternative).bridges,['transport.from']);
const trap={...task,actions:[play,{...level,requires:['open']},{...mute,removes:['open','quiet']}]};
assert.equal(G.explore(trap,[]).status,'blocked');
assert.deepEqual(G.measure(trap,['open']).deadEnds,[['mute']]);
assert.deepEqual(G.measure(trap,['open']).stuck,[['mute']]);
const cycle={...task,actions:[play,{...level,requires:['muted'],removes:['muted']},mute]};
assert.equal(G.explore(cycle,[]).states.length,4);
assert.throws(()=>G.explore({...task,actions:[level,level]},[]),/unique/);
assert.throws(()=>G.explore({...task,actions:[{...level,command:'missing.x'}]},[]),/Unknown/);
assert.throws(()=>G.explore({...task,actions:[{...level,args:{value:'words'}}]},[]),/quiet/);
/** @type {Parameters<typeof G.render<string>>[2]} */
const kit={action:{min:80,draw:d=>d.action},number:{min:100,draw:d=>d.tip},circle:{min:80,draw:d=>'○ '+d.action}};
const controls=[level,{...play,widget:'circle',group:'track'}];
const translate=(/** @type {string} */ k)=>k==='guide-hear'?'Écouter':k;
assert.deepEqual(G.render(controls,188,kit,translate),[['Écouter','○ hear']]);
assert.deepEqual(G.render(controls,187,kit,translate),[['Écouter'],['○ hear']]);
assert.equal(G.render(task.actions,500,kit).length,2);
assert.equal(C.map({goal:task})[1]?.tip,'Play from here');
assert.equal(JSON.stringify(M.song),before);
// A shape can send the same edit as the stock slider. Re-read the world after undo.
/** @type {{circle:{min:number,draw:(d:StudioControl,a:StudioAction)=>{name:string,press:()=>unknown}}}} */
const shape={circle:{min:80,draw:(d,a)=>({name:d.label,press:()=>C.exec(d.id,a.args)})}};
const [circle]=G.render([{...level,widget:'circle'}],180,shape).flat();
assert(circle);
const observe=(/** @type {string} */ f)=>f==='quiet' && M.song.tracks[0]?.level===32;
assert.equal(G.recommend(task,observe).next?.id,'quiet');
assert.equal(circle.press(),true);
assert.equal(G.recommend(task,observe).next?.id,'hear');
assert.equal(C.exec('edit.undo'),true);
assert.equal(G.recommend(task,observe).next?.id,'quiet');
console.log('Goal traversal, alternative routes, traps, bounded cycles, translated controls and custom shapes passed');
