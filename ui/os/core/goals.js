// A finite projection of a creative task. Search never executes a command.
// The host observes facts again after every action, including manual edits and Undo.
(function (C) {
'use strict';
/** @param {CreativeGoal} goal @param {string[]} known */
function explore({actions,target}, known, limit=2048, /** @type {Set<string>} */ unavailable=new Set()) {
  if(!Number.isSafeInteger(limit)||limit<1) throw Error('Expected a positive state limit');
  if (!target.length || new Set(actions.map(a=>a.id)).size !== actions.length) throw Error('Expected a target and unique action IDs');

  for (const a of actions) {
    if (!C.get(a.command)) throw Error('Unknown command '+a.command);
    if (!a.gives.length || a.gives.some(f=>a.removes?.includes(f))) throw Error('Invalid effects for '+a.id);
    if (a.args) {
      const bad=C.checkArgs(a.command,a.args);
      if (bad.length) throw Error(a.id+' '+bad.join(', '));
    }
  }
  const key = (/** @type {Set<string>} */ facts)=>JSON.stringify([...facts].sort());
  const start=new Set(known);
  /** @type {{facts:Set<string>,path:string[]}[]} */
  const states=[{facts:start,path:[]}];
  const index=new Map([[key(start),0]]);
  /** @type {{from:number,to:number,action:GoalAction}[]} */
  const edges=[];
  /** @type {Set<number>} */
  const finishes=new Set();
  /** @type {Set<string>} */
  const used=new Set();
  let truncated=false;
  // Grows as it is walked.
  for(const [from,{facts,path}] of states.entries()){
    if(target.every(f=>facts.has(f))) {finishes.add(from);continue;}
    for(const action of actions){
      // A command disabled now can become possible after a prerequisite.
      if(from===0 && unavailable.has(action.id)) continue;
      if(action.requires && !action.requires.every(f=>facts.has(f))) continue;
      const next=new Set(facts);
      for(const f of action.removes||[]) next.delete(f);
      for(const f of action.gives) next.add(f);
      const k=key(next);
      let to=index.get(k);
      if(to===from) continue;
      if(to===undefined){
        if(states.length>=limit){truncated=true;continue;}
        to=states.length;
        index.set(k,to);
        states.push({facts:next,path:[...path,action.id]});
      }
      edges.push({from,to,action});used.add(action.id);
    }
  }
  const [first=-1]=finishes, path=states[first]?.path;
  const status=path ? path.length?'ready':'complete' : truncated?'unknown':'blocked';
  return {status,path,next:actions.find(a=>a.id===path?.[0]),states,edges,finishes,used,truncated};
}
/** Ask the host for evidence and immediate availability, never for a simulation
 * of future songs. A declined suggestion is excluded only at the first edge.
 * @param {CreativeGoal} goal @param {(fact:string)=>boolean} holds
 * @param {(a:GoalAction)=>boolean} available */
function recommend(goal,holds,available=a=>C.when(a.command,a.args||{})){
  const facts=new Set([...goal.target,...(goal.prefer||[]),...goal.actions.flatMap(a=>[...a.gives,...(a.requires||[])])]);
  const known=[...facts].filter(holds), unavailable=new Set();
  for(const a of goal.actions){
    if((a.requires||[]).every(f=>known.includes(f)) && !available(a)) unavailable.add(a.id);
  }
  const {status,states,edges,finishes,truncated}=explore(goal,known,2048,unavailable);
  // From every first edit, find a shortest continuation. Exclude detours
  // returning to the start. A cycle must not buy an action a better rank.
  /** @type {{from:number,action:GoalAction}[][]} */
  const reverse=states.map(()=>[]);
  for(const edge of edges) if(edge.from && edge.to) reverse[edge.to]?.push(edge);
  /** @type {Map<number,string[]>} */
  const suffix=new Map();
  for(const i of finishes) suffix.set(i,[]);
  for(const [i,tail] of suffix){
    for(const {from,action} of reverse[i]||[]){
      if(!suffix.has(from)) suffix.set(from,[action.id,...tail]);
    }
  }
  const preferred=goal.prefer||[];
  const ranked=edges.filter(e=>e.from===0 && suffix.has(e.to)).map(({to,action})=>{
    const path=[action.id,...(suffix.get(to)||[])];
    const gains=action.gives.filter(f=>!known.includes(f));
    return {action,path,
      resolves:gains.filter(f=>goal.target.includes(f)),
      supports:gains.filter(f=>preferred.includes(f)),
      loses:(action.removes||[]).filter(f=>known.includes(f) && (preferred.includes(f)||goal.target.includes(f))),
      priority:goal.priority?.[action.id]||0};
  });
  // Stable ties retain author order. Advice never executes a command.
  ranked.sort((a,b)=>a.loses.length-b.loses.length || a.path.length-b.path.length ||
    b.priority-a.priority || b.supports.length-a.supports.length || b.resolves.length-a.resolves.length);
  const best=ranked[0];
  return {status,next:best?.action,path:best?.path??(status==='complete'?[]:undefined),
    ranked,truncated,known,unavailable:[...unavailable]};
}
/** A creative goal names acceptable outcomes independently of how to reach them.
 * Combine by conjunction. An exclusive dimension is an explicit author claim,
 * scoped to a passage or voice if necessary. Never silently pick a winner.
 * @param {GoalSpec[]} parts @param {GoalAction[]} actions */
function compose(parts,actions){
  const must=new Set(),prefer=new Set(),review=new Set();
  const values=new Map();
  /** @type {Record<string,number>} */
  const priority=Object.create(null);
  for(const part of parts){
    for(const [key,value] of Object.entries(part.dimensions||{})){
      if(values.has(key) && values.get(key)!==value) throw Error('Incompatible '+key+': '+values.get(key)+' / '+value);
      values.set(key,value);
    }
    for(const [id,weight] of Object.entries(part.priority||{})){
      if(!Number.isFinite(weight)||!actions.some(a=>a.id===id)) throw Error('Invalid priority for '+id);
      priority[id]=(priority[id]||0)+weight;
    }
    for(const f of part.must||[]) must.add(f);
    for(const f of part.prefer||[]) prefer.add(f);
    for(const f of part.review||[]) review.add(f);
  }
  if(!must.size && !review.size) throw Error('A goal needs an observable outcome');
  for(const f of review) if(must.has(f)) throw Error('Ambiguous evidence for '+f);
  for(const f of [...must,...review]) prefer.delete(f);
  return {priority,sources:parts.map(p=>p.id),dimensions:Object.fromEntries(values),target:[...must],
    prefer:[...prefer],review:[...review],actions};
}
/** Evaluate once per fact. Unknown evidence never licenses an edit.
 * A reviewer can withhold approval even after every measurable check passes.
 * @param {CompiledGoal} goal @param {(fact:string)=>boolean|undefined} observe
 * @param {(a:GoalAction)=>boolean} [available] */
function assess(goal,observe,available){
  const facts=new Set([...goal.target,...goal.review,...goal.prefer,
    ...goal.actions.flatMap(a=>[...a.gives,...(a.requires||[]),...(a.removes||[])])]);
  const evidence=new Map([...facts].map(f=>[f,observe(f)]));
  const unmet=(/** @type {string[]} */ keys)=>keys.filter(f=>evidence.get(f)!==true);
  const missing=unmet(goal.target), pending=unmet(goal.review);
  const unknown=missing.filter(f=>evidence.get(f)!==false);
  const report={missing,pending,preferences:unmet(goal.prefer),unknown,evidence:Object.fromEntries(evidence)};
  if(unknown.length) return {...report,status:'unknown'};
  if(!missing.length) return {...report,status:pending.length?'review':'complete'};
  const plan=recommend(goal,f=>evidence.get(f)===true,a=>
    a.gives.every(f=>typeof evidence.get(f)==='boolean') &&
    (available?available(a):C.when(a.command,a.args||{})));
  return {...report,...plan};
}
/** Appenjoyer-style reverse reachability and command removal. Only claim
 * impossibility after exhausting the declared state space. @param {CreativeGoal} goal */
function measure(goal, /** @type {string[]} */ known=[],limit=2048){
  const {states,edges,finishes,used,path,truncated}=explore(goal,known,limit);
  const counts={states:states.length,edges:edges.length,truncated};
  if(truncated) return counts;
  /** @type {{from:number,command:string}[][]} */
  const reverse=states.map(()=>[]);
  const dead=new Set(states.keys());
  for(const {from,to,action} of edges){reverse[to]?.push({from,command:action.command});dead.delete(from);}
  for(const n of finishes) dead.delete(n);
  function reaches(skip=''){
    const seen=new Set(finishes);
    for(const i of seen) for(const {from,command} of reverse[i]||[]) if(command!==skip) seen.add(from);
    return seen;
  }
  const good=reaches();
  return {...counts,shortest:path?.length,deadEnds:states.filter((_,i)=>dead.has(i)).map(s=>s.path),
    stuck:states.filter((_,i)=>!good.has(i)).map(s=>s.path),
    unused:goal.actions.filter(a=>!used.has(a.id)).map(a=>a.id),
    bridges:good.has(0)?[...new Set(edges.map(e=>e.action.command))].filter(c=>!reaches(c).has(0)):[]};
}
/** Resolve at render time. One command can have different teaching copy in different contexts.
 * @param {GoalAction} a @param {(key:string)=>string} [translate] @returns {GoalControl} */
function describe(a,translate=window.S88L10n.t){
  const info=C.info(a.command,a.args);
  const read=(/** @type {string} */ k, fallback='')=>{
    const id=a.copy?.[k], text=id && translate(id);
    return text && text!==id?text:fallback;
  };
  return {...info,action:a.id,requires:a.requires||[],gives:a.gives,removes:a.removes||[],group:a.group||info.family,widget:a.widget||info.kind,
    label:read('label',info.label),tip:read('tip',info.tip),instruction:read('instruction'),
    recap:read('recap'),title:read('title'),messages:a.copy};
}
/** Minimize row count, then squared spare width, preserving reading order and group boundaries.
 * @template T
 * @param {GoalAction[]} actions @param {number} width @param {GoalKit<T>} kit
 * @param {(key:string)=>string} [translate] @returns {T[][]} */
function render(actions,width,kit,translate=window.S88L10n.t){
  if(!Number.isFinite(width)||width<=0) throw Error('Expected a positive width');
  const items=actions.map(action=>{
    const info=describe(action,translate), control=kit[info.widget]||kit.action;
    if(!control||!(control.min>0)) throw Error('Missing widget or minimum width');
    return {action,info,control};
  });
  const best=[{rows:0,cost:0,start:0}];
  for(let end=1;end<=items.length;end++){
    let used=0, choice={rows:Infinity,cost:Infinity,start:0};
    const last=items[end-1]?.info.group;
    for(let j=end-1;j>=0;j--){
      const item=items[j], before=best[j];
      if(!item||!before||item.info.group!==last) break;
      used+=Math.min(width,item.control.min)+(j===end-1?0:8);
      if(used>width) break;
      const rows=before.rows+1,cost=before.cost+(width-used)**2;
      if(rows<choice.rows || rows===choice.rows && cost<choice.cost) choice={rows,cost,start:j};
    }
    best.push(choice);
  }
  /** @type {T[][]} */
  const rows=[];
  for(let i=items.length;i>0;){
    const start=best[i]?.start??0;
    rows.unshift(items.slice(start,i).map(x=>x.control.draw(x.info,x.action)));
    i=start;
  }
  return rows;
}
// Draft positive prerequisites for a GUIDE from contrasting examples.
// Each plan enumerates all true facts in the same small, closed vocabulary.
// The author supplies command bindings and effects. Never infer command permissions.
/** @param {GoalAction[]} bindings @param {CreativePlan[]} plans */
function draftPath(bindings, plans) {
  /** @type {{action:string;before?:string[];reason:string}[]} */
  const notes=[];
  /** @type {Map<string,{before:Set<string>;withhold:boolean}[]>} */
  const examples=new Map(bindings.map(a=>[a.id,[]]));
  if(examples.size!==bindings.length) throw Error('Duplicate binding');
  for(const {given,steps} of plans){
    const facts=new Set(given);
    for(const {take,withhold=false} of steps){
      const action=bindings.find(a=>a.id===take);
      if(!action) throw Error('Missing binding '+take);
      examples.get(take)?.push({before:new Set(facts),withhold});
      if(withhold) continue;
      for(const f of action.removes||[]) facts.delete(f);
      for(const f of action.gives) facts.add(f);
    }
  }
  const actions=bindings.map(action=>{
    const rows=examples.get(action.id)||[], yes=rows.filter(r=>!r.withhold), no=rows.filter(r=>r.withhold);
    if(!yes.length) notes.push({action:action.id,reason:'No successful example'});
    const requires=new Set(action.requires);
    for(const {before} of yes){
      for(const f of before){
        if(yes.every(r=>r.before.has(f)) && no.some(r=>r.before.size===before.size-1 &&
          !r.before.has(f) && [...r.before].every(x=>before.has(x)))) requires.add(f);
      }
    }
    for(const {before,withhold} of rows){
      if([...requires].every(f=>before.has(f))===withhold)
        notes.push({action:action.id,before:[...before],reason:withhold?'Unexplained withholding':'Blocked example'});
    }
    return {...action,requires:[...requires]};
  });
  return {actions,notes};
}
C.goals={draftPath,explore,recommend,compose,assess,measure,describe,render};
})(window.S88C);
