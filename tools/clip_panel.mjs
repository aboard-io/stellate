// Index the same controls SPL runs in Script, without executing contributions.
const ranges={stride:[-256,256],alternate:[0,1],flip:[0,1],rate:[25,400],reverse:[0,1],repeat:[0,256],hold:[0,1],offset:[0,255],
  mirror:[0,1],cycle:[0,64],crop:[100,400],bypass:[0,1],reset:[0,1]};

export function clipPanel({prog,uses,defs},literalArgs) {
  const cmd=prog.at(-1), panel=prog.at(-2);
  if (cmd?.id!=='vid.mangle' || Object.keys(defs).length || !Object.keys(cmd.args).length)
    throw Error('End with one vid.mangle command for the selected clip');
  const declarations=new Map(), args={};
  if (panel || uses.length) {
    if (uses.length!==1 || uses[0]!=='controls' || panel?.k!=='let' || panel.n!=='panel' || panel.e.k!=='list' ||
        prog.length<3 || panel.e.items.length!==prog.length-2)
      throw Error('Use "controls" and put the sliders or choices in let panel = [...]');
    for (const {k,n,e} of prog.slice(0,-2)) {
      const choice=e?.f==='choice';
      if (k!=='let' || n==='panel' || declarations.has(n) || e.k!=='call' ||
          (choice ? e.args.length!==4 : e.f!=='slider' || e.args.length!==5))
        throw Error('Use named sliders or choices with literal arguments');
      // Only the matching clip field can supply a non-literal initial value.
      const last=e.args.at(-1), live=last.k==='read' && last.here;
      const [key,label,low,high,value]=Object.values(literalArgs(live?e.args.slice(0,-1):e.args));
      const range=Object.hasOwn(ranges,key) && ranges[key];
      const options=choice ? low : undefined;
      if (choice && (!Array.isArray(options) || options.length<2 || options.length>16 ||
          options.some(s=>typeof s!=='string' || !s.trim() || s.length>16) ||
          new Set(options.map(s=>s.trim().toUpperCase())).size!==options.length))
        throw Error('Give a choice 2–16 distinct names of up to 16 characters');
      const min=choice?0:low, max=choice?options.length-1:high, initial=live?null:choice?high:value;
      if (live && (key==='reset' || last.path.length!==2 || last.path[0]!=='clip' || last.path[1]!==key ||
          min!==range?.[0] || max!==range?.[1]))
        throw Error('Use here.clip.'+key+' with the full range of that setting');
      if (typeof key!=='string' || !range || typeof label!=='string' || !label.trim() || label.length>12 ||
          ![min,max].every(Number.isInteger) || min<range[0] || max>range[1] || min>=max ||
          (!live && (!Number.isInteger(initial) || initial<min || initial>max)))
        throw Error('Check the label (1–12 characters), range and initial value of control '+key);
      declarations.set(n,{key,label,min,max,initial,...(choice?{options}:{})});
    }
  }
  const controls=[];
  for (const ref of panel?.e.items || []) {
    const control=declarations.get(ref.n), field=control && cmd.args[control.key];
    if (ref.k!=='var' || !control || controls.some(c=>c.key===control.key) || field?.k!=='get' ||
        field.a.k!=='var' || field.a.n!==ref.n || field.path.length!==1 || field.path[0]!=='value')
      throw Error('List each control once and use its .value for the matching clip setting');
    if (control.initial!=null) args[control.key]=control.initial;
    controls.push(control);
  }
  for (const [key,expr] of Object.entries(cmd.args)) {
    if (controls.some(c=>c.key===key)) continue;
    const range=Object.hasOwn(ranges,key) && ranges[key];
    if (!range) throw Error('Invalid clip setting '+key);
    const {v}=literalArgs({v:expr});
    if (!Number.isInteger(v) || v<range[0] || v>range[1]) throw Error('Invalid clip setting '+key);
    args[key]=v;
  }
  return controls.length ? {args,controls} : {args};
}
