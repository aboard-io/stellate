// Record a portable subset of the controls as a normal SPL function.
// Store only explicit numeric settings. No text fields, navigation or file commands.
(function () {
'use strict';
const A=window.S88App, C=window.S88C, K=A.consoleParts, P=window.S88Spl;
const layers=new Set(['vid.fader','vid.blend','vid.speed','vid.seed','vid.knob',
  'vid.x','vid.y','vid.zoom','vid.rotX','vid.rotY','vid.rotZ']);
/** @type {Map<string,string>} */
const takes=new Map();
let name='', full=false;
/** @type {{target:string,line:string}[]} */
const steps=[];
A.macroRecording=()=>name ? 'REC '+name+' '+steps.length : '';
A.macroNames=()=>[...takes.keys()].sort();
A.macroSource=key=>takes.has(key) ? takes.get(key)+'\n\n'+key+'()\n' : undefined;
function clear() { steps.length=0; name=''; full=false; }
K.reset.push(()=>{ clear(); takes.clear(); });

C.watchers.push((id,args)=>{
  if (!name || full) return;
  let a=args, prefix='', target='';
  if (id==='vid.mangle') {
    // Resolve presets now so reordering the library cannot change a take.
    if (args.value===0) return;
    a={...(args.value ? A.vid.clipArgs(window.S88.song,args.k,args.value) : args)};
    delete a.k;
  } else if (id==='motion.pose' || id==='motion.key') {
    const at=A.motion.at(window.S88.song);
    prefix='motion.at value='+at+'\n  ';
    target=prefix+id+':'+(args.key ?? Object.keys(args).sort().join(','));
  } else if (layers.has(id) || id==='loss.set' || id==='loss.send' || id==='loss.dry') {
    target=[id,args.ch,args.j,args.k,args.key,args.t].join(':');
  } else return;
  const fields=[];
  for (const [key,value] of Object.entries(a)) {
    if (value===undefined) continue;
    if (!Object.hasOwn(C.get(id)?.args || {},key)) return;
    if (!Number.isFinite(value) && !(key==='key' && typeof value==='string' && /^\w+$/.test(value))) return;
    fields.push(key+'='+JSON.stringify(value));
  }
  const line=prefix+id+(fields.length?' '+fields.join(' '):'');
  const prev=steps[steps.length-1];
  if (target && prev?.target===target) prev.line=line;
  else if (steps.length>=256) full=true;
  else steps.push({target,line});
});

K.COMPLETE.macro=words=>!words.length ? ['start','stop','show','save','cancel'] :
  ['show','save'].includes(words[0]) ? A.macroNames() : [];
K.WORDS.macro=async words=>{
  const [action,key]=words;
  if (!action) {
    K.out(name ? A.macroRecording()+'   macro stop or macro cancel' : 'Type macro start turn. Change a picture or Loss Studio control, then type macro stop.');
    K.out('Mangle follows the selected clip. Motion follows the selected shape. Layer and loop numbers stay fixed.');
    K.out('Use macro show NAME to read a function or macro save NAME to keep a file.');
    if (takes.size) K.out('This session   '+[...takes.keys()].map(k=>k+'()').join('   '));
    return;
  }
  if (action==='start' && words.length===2) {
    if (name) return K.err('Finish '+name+' first with macro stop or macro cancel.');
    if (!/^[a-z][a-z0-9_]{0,23}$/.test(key) || !P.parse('def '+key+'()\nend').ok)
      return K.err('Choose a short SPL name, for example turn.');
    const names=A.consoleNames();
    if (names.funcs.includes(key) || names.names.includes(key) || names.words.includes(key) || Object.hasOwn(names.aliases,key))
      return K.err('Choose another name. '+key+' is already in use.');
    name=key;
    return K.out('Recording '+name+'. Change a clip, layer, pose or loop setting. Type macro stop to keep it.');
  }
  if (action==='save' && words.length===2) {
    const src=A.macroSource(key);
    if (!src) return K.err('Type macro to list recorded functions.');
    const file=key+'.spl';
    if (!window.S88Host.download(file,new TextEncoder().encode(src),'text/plain')) return K.err('Could not save '+file);
    return K.out('Sent '+file+' to the file saver.');
  }
  if (action==='show' && words.length<=2) {
    if (!key && name) return K.out(steps.map(s=>s.line).join('\n') || 'No controls recorded yet.');
    const src=A.macroSource(key);
    return src ? K.out(src) : K.err('Type macro to list the names in this session.');
  }
  if (words.length!==1 || !['cancel','stop'].includes(action)) return K.err('Try macro start turn, macro show turn, macro stop or macro cancel.');
  if (!name) return K.err('Start with macro start turn.');
  if (action==='cancel') { clear(); return K.out('Recording cancelled. Your edits remain.'); }
  if (!steps.length) return K.err('No controls recorded. Try Mangle or type macro cancel.');
  const fn=name, src='def '+fn+'()\n'+steps.map(s=>'  '+s.line).join('\n')+'\nend';
  if (full || src.length+fn.length+5>20000) return K.err('Recording too long. Use macro show to review, then macro cancel.');
  const r=await K.runSpl(src,'');
  if (!r.ok) return K.err(r.error || 'Cannot read the recorded edits.');
  takes.set(fn,src);
  clear();
  K.out(src);
  K.out('Type '+fn+'() to apply in one undo step. Open it in Script or type macro save '+fn+' to keep a file.');
};
})();
