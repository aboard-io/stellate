// Draft positive prerequisites for a GUIDE from contrasting examples.
// Each scenario enumerates all true facts in the same small, closed vocabulary.
// The author supplies command bindings and effects. Never infer command permissions.
export function draftWorkflow(bindings, scenarios) {
  const notes=[], examples=new Map(bindings.map(a=>[a.id,[]]));
  if(examples.size!==bindings.length) throw Error('Duplicate binding');
  for(const {given,steps} of scenarios){
    const facts=new Set(given);
    for(const {take,withhold=false} of steps){
      const action=bindings.find(a=>a.id===take);
      if(!action) throw Error('Missing binding '+take);
      examples.get(take).push({before:new Set(facts),withhold});
      if(withhold) continue;
      for(const f of action.removes||[]) facts.delete(f);
      for(const f of action.gives) facts.add(f);
    }
  }
  const actions=bindings.map(action=>{
    const rows=examples.get(action.id), yes=rows.filter(r=>!r.withhold), no=rows.filter(r=>r.withhold);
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
