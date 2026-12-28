// The DSP tools come from ui/spl/studios/tool-*.spl. The studio library
// chooses their order and names the controls used for each listening guide.
// Design and Mix both work on copies of the compiled patch.
(function () {
'use strict';
const A = window.S88App, U = window.S88State.U, C = window.S88C, O = window.S88Ops, MC = window.S88Micro, L = window.S88L, Host = window.S88Host;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
/** @typedef {S88AppApi['STUDIOS'][number]['tools'][number]} StudioTool */
const patches=A.studioPatches;
/** @param {string} id */
const toolsFor=id=>(A.editorStudios.find(card=>card.id===id)?.tools||[]).map(tool=>patches[tool.name]);

// ======================================================================= the keyboard tools
// A card's tools that are not inserts but the track's own sound: one pick makes the shown track play the recording
// chosen on SAMPLE from the keys. VARISPEED: a SAMPLE operator following the keys (an octave down is half the speed,
// twice as long, as tape is); GRAINS: SPECTRA's GRAINS model (THE GRANULAR OSCILLATOR, spec 56.2) on it.
/** @typedef {{ name: string, tip: string, about: string, ops: (group: string) => [string, CommandArgs][] }} StudioKeys */
const soundOf = (/** @type {string} */ type, /** @type {Record<string, number>} */ v, /** @type {number} */ ring) => (/** @type {string} */ group) => {
  /** @type {[string, CommandArgs][]} */ const l = [['op.kind', { k: 0, type }], ['op.sample', { k: 0, group }]];
  for (const [key, value] of Object.entries(v)) l.push(['op.value', { k: 0, key, value }]);
  l.push(['env.value', { k: 0, key: 'a', where: 'op', value: 2 }], ['env.value', { k: 0, key: 's', where: 'op', value: 100 }], ['env.value', { k: 0, key: 'r', where: 'op', value: ring }],
    ['patch.value', { key: 'cut', value: 127 }], ['patch.value', { key: 'res', value: 0 }], ['op.kind', { k: 1, type: 'OFF' }], ['op.kind', { k: 2, type: 'OFF' }], ['op.kind', { k: 3, type: 'OFF' }]);
  return l;
};
/** @type {StudioKeys} */
const VARISPEED = { name: 'VARISPEED', tip: S88L10n.t('ui-studios-the-recording-chosen-on-sample-played-tip'), about: S88L10n.t('ui-studios-a-recording-played-from-the-keys-about'),
  ops: soundOf('SAMPLE', { keytrack: 1, rrMode: 0, rev: 0 }, 600) };
/** @type {StudioKeys} */
const GRAINS = { name: 'GRAINS', tip: S88L10n.t('ui-studios-the-recording-chosen-on-sample-as-tip'), about: S88L10n.t('ui-studios-the-recording-as-grains-at-the-about'),
  ops: soundOf('SPECTRA', { wave: 3, keytrack: 1, pos: 40, posY: 80, posZ: 30, dens: 70, detune: 15, pw: 50 }, 1500) };

// ======================================================================= the cards
/** @type {{ id: string, name: string, short: string, about: string, tools: StudioTool[], keys: StudioKeys[], pieces: { name: string, file: string, about: string }[] }[]} */
const STUDIOS = [
  { id: 'tape', name: 'THE TAPE STUDIO', short: S88L10n.t('ui-studios-tape-short'), about: S88L10n.t('ui-studios-a-recording-as-the-instrument-its-about'),
    tools: toolsFor('tape'), keys: [VARISPEED],
    pieces: [{ name: 'TAPE STUDY', file: 'tape-study', about: S88L10n.t('ui-studios-a-bell-at-five-speeds-and-about') },
      { name: 'SPLICE STUDY', file: 'splice-study', about: S88L10n.t('ui-studios-a-gong-on-the-audio-track-about') }] },
  { id: 'osc', name: 'THE OSCILLATOR STUDIO', short: S88L10n.t('ui-studios-oscillators-short'), about: S88L10n.t('ui-studios-test-gear-as-the-instrument-oscillators-about'),
    tools: toolsFor('osc'), keys: [],
    pieces: [{ name: 'OSCILLATOR STUDY', file: 'oscillator-study', about: S88L10n.t('ui-studios-the-bank-keyed-by-a-drum-about') }] },
  { id: 'grains', name: 'THE GRANULAR OSCILLATOR', short: S88L10n.t('ui-studios-grains-short'), about: S88L10n.t('ui-studios-a-sound-as-a-cloud-of-about'),
    tools: toolsFor('grains'), keys: [GRAINS],
    pieces: [{ name: 'GRAIN STUDY', file: 'grain-study', about: S88L10n.t('ui-studios-one-held-choir-chord-read-as-about') },
      { name: 'GRAIN KEYS', file: 'grain-keys', about: S88L10n.t('ui-studios-the-choir-from-the-keys-as-about') }] },
];
A.STUDIOS = STUDIOS;
// A script sees the factory ranges. Edited graphs in Mix use their own.
const panels=new WeakMap();
A.studioControlsOf=tool=>{
  if (!panels.has(tool)) {
    const face=A.studioFace({...tool,graph:A.studioGraph(tool)});
    panels.set(tool,face?.controls||[]);
  }
  return panels.get(tool);
};
// A study can clear the song before it gets to its first tool. Check literal
// calls first. Leave computed names and settings to the SPL interpreter.
A.durationError=id=>id==='insert.duration'?S88L10n.t('ui-studios-tape-loop-takes-up-to-one-reason'):
  S88L10n.t('ui-studios-choose-1-to-64-steps-try-reason', { value: (id==='loop.length') ? 'yes' : 'no' });
// A script can switch machines before touching a knob. Check against
// the whole catalog here. The running command checks the selected machine.
A.lossFields=()=>Object.values(A.lossPanels).flat();
A.lossIssue=(key,value)=>{
  const fields=A.lossFields(), field=fields.find(o=>o.key===key);
  if (!field) {
    const near=window.S88Spl.nearby(key,fields.map(o=>o.key));
    return S88L10n.t('ui-studios-unknown-loss-control-key-value-reason', { key: String(key), value: String(near?S88L10n.t('ui-studios-did-you-mean-near-notice', { near: String(near) }):S88L10n.t('ui-studios-press-tab-inside-key-quotes-to-notice')) });
  }
  if (value===undefined || (typeof value==='number' && field.values.includes(value)) ||
      (typeof value==='string' && field.options.some(o=>o.toLowerCase()===value.trim().toLowerCase()))) return '';
  return 'Loss '+field.label+' takes '+field.options.map(o=>'"'+o+'"').join(', ')+'.';
};
A.studioToolIssue=parsed=>{
  if (!parsed.ok) return null;
  const checkTools=parsed.uses?.includes('studios') && !parsed.defs?.tool;
  const tools=STUDIOS.flatMap(c=>c.tools);
  const pending=[...(parsed.prog || []),...Object.values(parsed.defs || {})].reverse();
  while (pending.length) {
    const s=pending.pop();
    for (const block of [s.no,s.yes,s.body]) if (Array.isArray(block))
      for (let i=block.length-1;i>=0;i--) pending.push(block[i]);
    const times=A.durationWords.get(s.id), value=s.args?.value;
    if (times && value?.k==='lit' && typeof value.v==='string' && !Object.hasOwn(times,value.v.trim().toLowerCase()))
      return {line:value.line || s.line,error:A.durationError(s.id)};
    if (s.id==='loss.set' && s.args?.key?.k==='lit') {
      const key=s.args.key;
      const v=value?.k==='lit'?value.v:value?.k==='neg' && value.a.k==='lit'?-value.a.v:undefined;
      const error=A.lossIssue(key.v,v);
      if (error) return {line:key.line || s.line,error};
    }
    if (!checkTools || s.e?.k!=='call' || s.e.f!=='tool') continue;
    const [,name,settings]=s.e.args;
    if (name?.k!=='lit' || typeof name.v!=='string') continue;
    const tool=tools.find(t=>t.name===name.v.toUpperCase()), line=name.line || s.line;
    if (!tool) {
      const near=window.S88Spl.nearby(name.v,tools.map(t=>t.name));
      return {line,issue:'unknown-tool',error:S88L10n.t('ui-studios-unknown-studio-tool-v-value-error', { v: String(name.v), value: String(near?S88L10n.t('ui-studios-did-you-mean-near-notice-2', { near: String(near) }):S88L10n.t('ui-studios-press-tab-inside-the-quotes-to-notice')) })};
    }
    if (settings?.k==='lit') return {line:settings.line || line,error:S88L10n.t('ui-studios-give-name-a-map-of-named-error', { name: String(tool.name) })};
    if (settings?.k!=='list' && settings?.k!=='map') continue;
    const seen=new Set();
    for (const [key,v] of settings.k==='list'?settings.items.entries():settings.kv) {
      const at=v.line || settings.line || line;
      const i=typeof key==='number'?key:tool.knobs.indexOf(key.replaceAll('_',' ').toUpperCase());
      if (i<0) {
        const near=window.S88Spl.nearby(key,tool.knobs.map(n=>n.toLowerCase().replaceAll(' ','_')));
        return {line:at,issue:'unknown-knob',error:S88L10n.t('ui-studios-name-has-no-knob-key-value-error', { name: String(tool.name), key: String(key), value: String(near?S88L10n.t('ui-studios-did-you-mean-near-notice-2', { near: String(near) }):S88L10n.t('ui-studios-choose-value-notice', { value: String(tool.knobs.join(', ')) })) })};
      }
      if (seen.has(i)) return {line:at,error:S88L10n.t('ui-studios-set-i-only-once-error', { i: String(tool.knobs[i]) })};
      seen.add(i);
      if (i>=tool.knobs.length) return {line:at,error:S88L10n.t('ui-studios-name-takes-up-to-length-settings-error', { name: String(tool.name), length: String(tool.knobs.length), value: String(tool.knobs.join(', ')) })};
      const n=v.k==='lit'?v.v:v.k==='neg' && v.a.k==='lit'?-v.a.v:undefined;
      if (typeof n==='string') {
        const tape=tool.name==='TAPE LOOP' && i===0;
        if (tape && Object.hasOwn(A.tapeTimes,n.trim().toLowerCase())) continue;
        const {error,issue}=window.S88Spl.knobValue(A.studioControlsOf(tool)[i],n);
        if (error) return {line:at,issue,error:S88L10n.t('ui-studios-name-i-error-value-yes-or-error', { name: String(tool.name), i: String(tool.knobs[i]), error: String(error), value: (tape) ? 'yes' : 'no' })};
        continue;
      }
      if (n!==undefined && (!Number.isInteger(n) || n<0 || n>100))
        return {line:at,error:S88L10n.t('ui-studios-name-setting-value-is-i-use-error', { name: String(tool.name), value: String((i+1)), i: String(tool.knobs[i]), i2: String(tool.defaults[i]) })};
    }
  }
  return null;
};
// Use the same socket names, native insert lookup and defaults as design.dsp.
A.studioGraph = MC.patch;
/** a tool by its name (a script's way), or by its card and its place on it (the menu's) */
const toolAt = (/** @type {CommandArgs} */ a) => { if (a.name != null) { for (const c of STUDIOS) for (const f of c.tools) if (f.name === String(a.name).toUpperCase()) return f; return null; }
  const c = a.card != null && a.card >= 0 ? STUDIOS[a.card | 0] : null; return c && a.tool != null ? c.tools[a.tool | 0] || null : null; };
const pieceAt = (/** @type {CommandArgs} */ a) => { const c = STUDIOS[a.card | 0]; return c && a.card >= 0 ? c.pieces[a.k | 0] || null : null; };
const progs = (/** @type {Song} */ s) => /** @type {MicroProg[]} */ (/** @type {any} */ (s).micro || []);
const SCRIPT = 6, MUSIC = 2; // (DESIGN's tools: A.DESIGN_TOOLS)

// Compare the complete program, including graph, defaults and instructions.
// Keep designs in use independent even when their knob values happen to match.
const factory=new WeakMap();
/** @param {StudioTool} f */
function original(f) {
  if (!factory.has(f)) factory.set(f,A.effectEntry(A.studioGraph(f),f.name,f.about));
  return /** @type {MicroProg} */ (factory.get(f));
}
/** @param {string} name @param {string} base */
const named=(name,base)=>name===base ||
  name.startsWith(base+' ') && /^\d+$/.test(name.slice(base.length+1));
/** @param {Song} song @param {StudioTool} f */
function available(song,f) {
  const list=progs(song);
  if (!list.some(p=>named(p.name,f.name))) return -1;
  const used=new Set();
  A.remapInserts(song,x=>{if (x.type==='USER') used.add(x.prog);return x;});
  const entry=original(f);
  return list.findIndex((p,i)=>!used.has(i) && named(p.name,f.name) && O.equal(p,{...entry,name:p.name}));
}
/** @param {CommandCtx} c @param {StudioTool} f */
function prepare(c,f,reuse=false) {
  const list=progs(c.s), free=reuse?available(c.s,f):-1;
  const index=free<0?list.length:free;
  U.design.tool=MUSIC; U.design.prog=index; U.design.sel=''; U.design.wire=null;
  if (free>=0) return {entry:list[index],index,ops:[]};
  const entry=O.clone(original(f)), used=new Set(list.map(p=>p.name));
  let k=1;
  while (used.has(entry.name)) entry.name=(f.name.slice(0,21)+' '+(++k)).slice(0,24);
  return {entry,index,ops:[O.set(['micro'],list.concat([entry]))]};
}
C.defs('design', [
  { id: 'design.studio', args: { name: 'str?', card: 'int?', tool: 'int?' }, label: (c, a) => { const f = toolAt(a); return f ? f.name : S88L10n.t('command-design-studio-label'); }, icon: 'link',
    when: (c, a) => !!toolAt(a) && progs(c.s).length < 64, whyNot: c => progs(c.s).length >= 64 ? S88L10n.t('command-design-studio-why-1') : S88L10n.t('command-design-studio-why-2'),
    tip: (c, a) => { const f = toolAt(a); return f ? f.tip : S88L10n.t('command-design-studio-tip'); },
    gen: (c, r) => { const card = rnd(r, STUDIOS.length); return { card, tool: rnd(r, STUDIOS[card].tools.length) }; },
    run: (c, a) => {
      return prepare(c,/** @type {StudioTool} */ (toolAt(a))).ops;
    } },
  { id: 'design.studioPiece', args: { card: 'int', k: 'int' }, label: (c, a) => { const p = pieceAt(a); return p ? p.name : S88L10n.t('command-design-studio-piece-label'); }, icon: 'shText', when: (c, a) => !!pieceAt(a),
    tip: (c, a) => { const p = pieceAt(a); return p ? p.about : S88L10n.t('command-design-studio-piece-tip'); },
    gen: (c, r) => { const card = rnd(r, STUDIOS.length); return { card, k: rnd(r, STUDIOS[card].pieces.length) }; },
    run: (c, a) => { const p = /** @type {NonNullable<ReturnType<typeof pieceAt>>} */ (pieceAt(a));
      return Promise.resolve(L.fetchText('spl/studios/' + p.file + '.spl')).then(src => {
        if (src == null) { Host.say(S88L10n.t('ui-studios-that-script-is-not-on-the-notice')); return null; }
        U.spl.src = String(src).slice(0, 20000); U.spl.err = ''; U.spl.name = 'studios/' + p.file; U.design.tool = SCRIPT; Host.say(S88L10n.t('ui-studios-name-run-builds-it-on-an-notice', { name: String(p.name) })); return null; }); } },
]);
// a tool straight onto the track (a script's `tool`): opened as a design of the song's, as
// design.studio does, and played on the track as a USER insert, design.use's way: one undo step
const tToolOn = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const t = a.t != null ? a.t | 0 : U.track; return c.s.tracks[t] || null; };
/** the insert slot on the track playing this tool (a design of its name, or its name and a number), or -1 */
const slotOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const f = toolAt(a), tr = tToolOn(c, a); if (!f || !tr) return -1; const l = progs(c.s);
  return A.inserts(tr).findIndex(x => x.type === 'USER' && !!l[x.prog] && named(l[x.prog].name,f.name)); };
// The chip reads BPM every block. One sixteenth is five knob units above
// the minimum, so common note lengths land exactly on integer settings.
const freeTape=A.studioGraph(patches['TAPE LOOP']);
const timedTape=A.studioGraph(patches['TAPE LOOP']);
const tapeTime=timedTape.nodes.find(n=>n.id==='len');
const tapeLine=timedTape.nodes.find(n=>n.id==='tape');
if (tapeTime && tapeLine && timedTape.knobs && timedTape.defaults) {
  timedTape.knobs[0]='BEATS'; timedTape.defaults[0]=15;
  tapeTime.p={knob:0,lo:.25,hi:5.25,curve:0};
  tapeLine.p={max:6.4};
  for (const wire of timedTape.wires) if (wire.from==='len') wire.from='seconds';
  timedTape.nodes.push({id:'beat',type:'BEATS',x:12,y:56,p:{beats:1}},
    {id:'seconds',type:'Cx',x:12,y:104,p:{}});
  timedTape.wires.push({from:'len',out:0,to:'seconds',in:'a'},{from:'beat',out:0,to:'seconds',in:'b'});
}
A.tapeDuration=where=>{
  const insert=A.insList(M.song,where)[where.slot??0];
  if (insert?.type!=='USER') return null;
  const program=progs(M.song)[insert.prog];
  if (!program || !named(program.name,'TAPE LOOP')) return null;
  if (O.equal(program.graph,timedTape)) return 1+(insert.p[0]??15)/5;
  return O.equal(program.graph,freeTape)?0:null;
};
A.tapeLengths=()=>[0,...A.durationSteps.filter(n=>n<=16 && n*15/M.song.bpm<=6.4)];
// Count the actual signal paths. A track's legacy first-insert mirror
// does not represent another listener.
function sharedTape(/** @type {Song} */ song,/** @type {number} */ prog) {
  let count=0;
  const visit=(/** @type {Insert|undefined|null} */ x)=>{if (x?.type==='USER' && x.prog===prog) count++;};
  song.tracks.forEach(tr=>{
    A.inserts(tr).forEach(visit);
    tr.kit?.forEach(pad=>pad?.strip?.inserts?.forEach(visit));
  });
  song.groups?.forEach(group=>group.inserts?.forEach(visit));
  return count>1;
}
function tapeProblem(/** @type {CommandCtx} */ c,/** @type {CommandArgs} */ a) {
  const steps=A.insOwner(c,a)?A.tapeDuration(a):null;
  if (steps===null) return S88L10n.t('ui-studios-choose-an-unedited-tape-loop-insert-notice');
  if (!Number.isInteger(a.slot)) return S88L10n.t('ui-studios-choose-a-tape-slot-notice');
  if (a.value===steps) return '';
  if (!Number.isInteger(a.value) || a.value<0 || a.value>16) return S88L10n.t('ui-studios-use-1-to-16-sixteenths-or-reason');
  if (a.value*15/c.s.bpm>6.4) return S88L10n.t('ui-studios-choose-a-shorter-loop-at-this-notice');
  if (!!steps!==!!a.value && progs(c.s).length>=64 && sharedTape(c.s,A.insList(c.s,a)[a.slot].prog))
    return S88L10n.t('ui-studios-no-space-for-a-separate-tape-notice');
  return '';
}
C.defs('global', [
  {id:'insert.duration',copyKeys: 'lst',icon:'studioTape',
    args:{t:'int?',pad:'int?',g:'int?',slot:'int',value:'int'},

    when:(c,a)=>!tapeProblem(c,a),whyNot:tapeProblem,
    get:(c,a)=>A.tapeDuration(a)??0,
    opts:(c,a)=>{
      const lengths=A.tapeLengths(), current=A.tapeDuration(a);
      if (current && !lengths.includes(current)) lengths.push(current);
      return lengths.map(value=>({value,label:value?A.durationName(value).toUpperCase():S88L10n.t('ui-studios-free-ms-label')}));
    },
    gen:(c,r)=>{
      for(let t=0;t<c.s.tracks.length;t++) {
        const slot=A.inserts(c.s.tracks[t]).findIndex((_,slot)=>A.tapeDuration({t,slot})!==null);
        if (slot>=0) return {t,slot,value:rnd(r,17)};
      }
      return null;
    },
    run:(c,a)=>{
      const song=c.s, slot=a.slot, n=a.value, insert=A.insList(song,a)[slot];
      const steps=A.tapeDuration(a);
      if (steps===null || steps===n) return [];
      const list=progs(song), program=list[insert.prog], p=insert.p.slice();
      p[0]=n?(n-1)*5:Math.round(100*Math.log(Math.min(1.5,Math.max(.08,steps*15/song.bpm))/.08)/Math.log(1.5/.08));
      let prog=insert.prog;
      /** @type {Op[]} */ const ops=[];
      if (!!steps!==!!n) {
        const shared=sharedTape(song,prog);
        let name=program.name;
        if (shared) {
          prog=list.length;
          for(let i=2;list.some(x=>x.name===name);i++) name='TAPE LOOP '+i;
        }
        const next=A.effectEntry(O.clone(n?timedTape:freeTape),name,program.about);
        if (next.error) {Host.say(next.error);return [];}
        ops.push(shared?O.insert(['micro'],prog,next):O.set(['micro',prog],next));
      }
      return ops.concat(A.insOps(song,a,chain=>{chain[slot]={...chain[slot],prog,p};return chain;}));
    }}
]);
A.studioToolInfo=program=>{
  if (!program?.graph) return null;
  for (const {id,icon,tools} of A.editorStudios) {
    const tool=tools?.find(o=>named(program.name,o.name));
    if (tool) return {id,icon,...tool};
  }
  return null;
};
// SPL selects the readout by node id. Two nodes can share a knob (grain
// duration and its reciprocal), so an index alone would be ambiguous.
const factors=/** @type {Record<string,number>} */ ({ms:1000,Hz:1,'%':100,x:1});
A.studioFace=program=>{
  const graph=program.graph, tool=A.studioToolInfo(program);
  if (!graph?.nodes || !tool?.units) return null;
  const controls=(program.knobs||[]).map(label=>/** @type {FaceControl} */ (
    {label,tip:'',scale:'linear',low:0,high:100,unit:''}));
  for (const [id,unit] of Object.entries(tool.units)) {
    const node=graph.nodes.find(n=>n.id===id && n.type==='KNOB');
    if (!node || graph.wires?.some(w=>w.to===id)) continue;
    const {k,lo,hi,exp}=MC.knobRange(node);
    const beats=id==='len' && graph.knobs?.[k]==='BEATS' && graph.nodes.some(n=>n.id==='beat'&&n.type==='BEATS');
    const factor=beats?1:factors[unit], control=controls[k];
    if (!control || !Number.isFinite(factor) || !Number.isFinite(hi-lo) || hi<=lo) continue;
    Object.assign(control,{unit:beats?' beats':unit,low:lo*factor,high:hi*factor,scale:exp?'exp':'linear'});
  }
  return {title:program.name,meter:false,controls};
};
// Resolve the named knob on this particular insert. A hand-edited graph
// may have moved it, or no longer have it at all.
A.studioGuide=where=>{
  const insert=A.insList(M.song,where)[where.slot];
  if (insert?.type!=='USER') return null;
  const program=progs(M.song)[insert.prog];
  if (!program) return null;
  const tool=A.studioToolInfo(program);
  if (!tool) return null;
  const {id,knob,hint,name}=tool;
  const k=program.knobs?.indexOf(knob)??-1, disabled=insert.on===0;
  const face=A.studioFace(program), control=face?.controls[k];
  const choices=k<0?[]:tool.values.map((value,i)=>{
    const label=tool.labels[i],args={...where,k,value};
    const shown=control?.unit?A.faceValue(control,value,100):value;
    return {label,args,tip:label+', '+knob+' '+shown,disabled,on:(insert.p?.[k]??program.defaults?.[k])===value,
      click:()=>{window.S88Doc.seal();C.exec('insert.param',args);window.S88Doc.seal();}};
  });
  return {id,name,knob,k,face,hint:disabled?S88L10n.t('ui-studios-turn-the-tool-on-to-compare-tip'):hint,choices};
};
A.studioOn = (/** @type {CommandArgs} */ a) => slotOf(C.ctx(), a) >= 0;
C.defs('global', [
  { id: 'studio.put', args: { name: 'str?', card: 'int?', tool: 'int?', t: 'int?' }, label: (c, a) => { const f = toolAt(a); return f ? f.name : S88L10n.t('command-studio-put-label'); }, icon: 'link',
    on: (c, a) => slotOf(c, a) >= 0, // (on the track: the same button takes it off)
    when: (c, a) => { const f = toolAt(a), tr = tToolOn(c, a); return !!f && !!tr && (slotOf(c, a) >= 0 || (tr.mode !== 4 && (progs(c.s).length < 64 || available(c.s,f)>=0))); },
    whyNot: (c, a) => { const tr = tToolOn(c, a); return !toolAt(a) ? S88L10n.t('command-studio-put-why-1') : progs(c.s).length >= 64 ? S88L10n.t('command-studio-put-why-2') : !tr ? S88L10n.t('command-studio-put-why-3') : S88L10n.t('command-studio-put-why-4'); },
    tip: (c, a) => { const f = toolAt(a); if (!f) return S88L10n.t('command-studio-put-tip'); if (slotOf(c, a) >= 0) return S88L10n.t('command-studio-put-tip-2', { name: String(f.name) }); const s = f.tip + ': on this track, as a USER insert'; return s.length <= 80 ? s : f.tip; }, // (a long tip alone: the copy rule's 80)
    gen: (c, r) => { const card = rnd(r, STUDIOS.length); return { card, tool: rnd(r, STUDIOS[card].tools.length) }; },
    run: (c,a) => {
      const f=/** @type {StudioTool} */ (toolAt(a)), t=a.t!=null?a.t|0:U.track, slot=slotOf(c,a);
      if (slot>=0) { C.exec('insert.remove',{t,slot}); Host.say(S88L10n.t('ui-studios-name-off-name2-notice', { name: String(f.name), name2: String(c.s.tracks[t].name) })); return; }
      if (U.track!==t) A.selectTrack(t);
      const {entry,index,ops}=prepare(c,f,true);
      if (entry.error) { Host.say(entry.error); return; }
      U.mix.sel=null; U.mix.slot=A.inserts(c.s.tracks[t]).length;
      Host.say(S88L10n.t('ui-studios-name-on-name2-notice', { name: String(f.name), name2: String(c.s.tracks[t].name) }));
      return [...ops,...A.insertOps(t,list=>list.concat(A.userInsert(c.s,index,entry.defaults)))];
    } },
]);

// a keyboard tool on the track (both modes' menus; a script's `keys`): the recording chosen on SAMPLE (or GROUP) as the
// track's sound, an AUDIO or drum track made POLY first; one undo step
const keysAt = (/** @type {CommandArgs} */ a) => { if (a.name != null) { for (const c of STUDIOS) for (const f of c.keys) if (f.name === String(a.name).toUpperCase()) return f; return null; }
  const c = a.card != null && a.card >= 0 ? STUDIOS[a.card | 0] : null; return c && a.k != null ? c.keys[a.k | 0] || null : null; };
const keysGroup = (/** @type {CommandArgs} */ a) => { const gs = D.sampleGroups(), want = a.group || U.sample.sel; return (gs.find(g => g.group === want) || gs[0] || { group: '' }).group; };
C.defs('global', [
  { id: 'studio.keys', args: { name: 'str?', card: 'int?', k: 'int?', t: 'int?', group: 'str?' }, label: (c, a) => { const f = keysAt(a); return f ? f.name : S88L10n.t('command-studio-keys-label'); }, icon: 'oSAMPLE',
    when: (c, a) => !!keysAt(a) && !!tToolOn(c, a) && !!keysGroup(a), whyNot: (c, a) => !keysAt(a) ? S88L10n.t('command-studio-keys-why-1') : !tToolOn(c, a) ? S88L10n.t('command-studio-keys-why-2') : S88L10n.t('command-studio-keys-why-3'),
    tip: (c, a) => { const f = keysAt(a); return f ? f.tip : S88L10n.t('command-studio-keys-tip'); },
    gen: (c, r) => { const ks = STUDIOS.flatMap((cd, card) => cd.keys.map((f, k) => ({ card, k }))); return ks[rnd(r, ks.length)]; },
    run: (c, a) => { const f = /** @type {StudioKeys} */ (keysAt(a)), t = a.t != null ? a.t | 0 : U.track, g = keysGroup(a), Doc = window.S88Doc, h0 = Doc.history.length; Doc.seal(); Doc.begin();
      try { if (U.track !== t) C.exec('track.select', { t }); const m = c.s.tracks[t].mode; if (m === 3 || m === 4) C.exec('track.mode', { v: 0 }); for (const [id, args] of f.ops(g)) C.exec(id, args); }
      finally { Doc.end(); Doc.collapse(h0, f.name.slice(0, 32)); }
      Host.say(S88L10n.t('ui-studios-name-g-from-the-keys-on-notice', { name: String(f.name), g: String(g), name2: String(c.s.tracks[t].name) })); } },
]);

// ======================================================================= THE TAPE STUDIO on the AUDIO track: the razor blade
// A sample of the library's as a take (so a script can put a recording on tape from an empty machine); the cut (the
// chosen clip made two where the selection starts: nothing moves, nothing is heard); the splice (the clip after the
// chosen one butted against its end, the two overlapping by the splice's ANGLE: the clips' own fades, sin² out and in,
// so a join of a clip to what followed it on the take is the take again, and a join of strangers is a crossfade).
const D = window.S88D, M = window.S88, P = window.S88PNG, AU = () => A.audioParts;
const ast = () => { const a = AU().st(); if (a.angle == null) a.angle = 20; return a; };
const isAudio = (/** @type {CommandCtx} */ c) => c.tr.mode === 4;
const clips = (/** @type {CommandCtx} */ c) => /** @type {AudioClip[]} */ (c.tr.clips || []);
const chosen = (/** @type {CommandCtx} */ c) => clips(c)[ast().clip];
const framesOf = (/** @type {AudioClip | undefined} */ cl) => { const t = cl && AU().takeOf(cl.media); return t ? t.frames : 0; };
/** the take's frames a clip plays: [from, to) */
const span = (/** @type {AudioClip} */ cl) => { const f = cl.from || 0; return [f, cl.len && cl.len > 0 ? f + cl.len : framesOf(cl)]; };
/** the clip after this one on the bars (the nearest that starts later), or -1 */
const nextOf = (/** @type {CommandCtx} */ c, /** @type {number} */ k) => { const l = clips(c), me = l[k]; let best = -1; if (!me) return -1;
  l.forEach((q, i) => { if (i !== k && (q.at || 0) > (me.at || 0) && (best < 0 || (q.at || 0) < (l[best].at || 0))) best = i; }); return best; };
const sampleGroup = (/** @type {unknown} */ name) => D.sampleGroups().find(g => g.group === (name || U.sample.sel));
/** @type {(c: CommandCtx) => [string, CommandArgs] | null} the walk's way in: an AUDIO track, then a clip with its take */
const tapeNeeds = c => { if (!isAudio(c)) return ['track.mode', { v: 3 }]; const cl = chosen(c); if (cl && framesOf(cl)) return null;
  const k = clips(c).findIndex(q => framesOf(q) > 0); if (k >= 0) return ['audio.clip', { k }]; const g = D.sampleGroups()[0]; return g ? ['audio.sample', { group: g.group }] : null; };
/** the clip a command names (K), else the chosen one */
const clipK = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => a && a.k != null ? a.k | 0 : ast().clip;
/** where the cut goes, a frame of the take (AT, a drag's; else where the selection starts), or -1 if not inside the clip */
const cutAt = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a = {}) => { const cl = clips(c)[clipK(c, a)], s = ast().sel, x = a.at != null ? Math.round(+a.at) : s ? s[0] : -1; if (!cl || x < 0) return -1; const [f, t] = span(cl); return x > f + 8 && x < t - 8 ? x : -1; };
/** a splice's two clips, the earlier then the later: K and J named (a drag's), else the chosen and the one after it */
const pairOf = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const k = clipK(c, a), j = a.j != null ? a.j | 0 : nextOf(c, k); return clips(c)[k] && clips(c)[j] && j !== k ? [k, j] : null; };

C.defs('audio', [
  { id: 'audio.sample', needs: c => isAudio(c) ? null : ['track.mode', { v: 3 }], args: { group: 'str?' }, copyKeys: 'ls', icon: 'oSAMPLE', requires: ['audio.track'],
    when: (c, a) => isAudio(c) && !!sampleGroup(a.group) && clips(c).length < 256, whyNot: c => isAudio(c) ? S88L10n.t('command-audio-sample-why-1') : S88L10n.t('command-audio-sample-why-2'),
    tip: (c, a) => { const g = sampleGroup(a.group); return g ? S88L10n.t('command-audio-sample-tip', { group: String(g.group) }) : S88L10n.t('command-audio-sample-tip-2'); },
    gen: (c, r) => { const gs = D.sampleGroups(); return gs.length ? { group: gs[rnd(r, gs.length)].group } : null; },
    run: async (c, a) => {
      const g = /** @type {SampleGroup} */ (sampleGroup(a.group)), s = M.samples[g.best] || M.samples[g.idx[0]];
      const data = s && M.call ? s.data || await M.sampleData(s).catch(() => null) : null; // (read from the file when it is asked for)
      if (!data) { Host.say(S88L10n.t('ui-studios-that-recording-is-not-here-notice')); return []; }
      const f = Float32Array.from(data), id = await M.call('audioImportPcm', P.toB64(new Uint8Array(f.buffer)), s.rate || 32000, 1, g.group.slice(0, 16));
      if (!(id > 0)) { Host.say(S88L10n.t('ui-studios-no-room-for-it-notice')); return []; }
      await M.refreshTakes();
      let e = 0; for (const q of clips(c)) e = Math.max(e, (q.at || 0) + A.clipSteps(q, c.s.bpm || 120));
      const cl = { media: id, at: Math.ceil(e / 16 - 1e-9) * 16, from: 0, len: 0, loops: 1, fadeIn: 0, fadeOut: 0, gain: 0, lock: 1, bpm: c.s.bpm || 120 };
      ast().clip = clips(c).length; ast().sel = null; Host.say(S88L10n.t('ui-studios-group-on-tape-bar-value-notice', { group: String(g.group), value: String((cl.at / 16 + 1)) }));
      return window.S88Cells.fitted(c.s, [O.set(['tracks', c.t, 'clips'], clips(c).concat([cl]))], Host.say);
    } },
  { id: 'audio.split', needs: c => tapeNeeds(c) || (cutAt(c) >= 0 ? null : ['audio.select', { from: Math.floor((span(chosen(c))[0] + span(chosen(c))[1]) / 2), to: span(chosen(c))[1] }]), args: { k: 'int?', at: 'int?' }, copyKeys: 'lst', icon: 'del',
    when: (c, a) => isAudio(c) && cutAt(c, a) >= 0 && clips(c).length < 256 && (clips(c)[clipK(c, a)].loops || 1) === 1, whyNot: () => S88L10n.t('command-audio-split-why-1'), gen: () => ({}),
    run: (c, a) => {
      const k = clipK(c, a), cl = clips(c)[k], x = cutAt(c, a), [f, t] = span(cl), bpm = c.s.bpm || 120;
      const head = Object.assign({}, cl, { from: f, len: x - f, fadeOut: 0 }), tail = Object.assign({}, cl, { from: x, len: t - x, fadeIn: 0, at: (cl.at || 0) + A.clipSteps(Object.assign({}, cl, { from: f, len: x - f }), bpm) });
      const l = clips(c).slice(); l.splice(k, 1, head, tail); ast().sel = null; ast().clip = k; Host.say(S88L10n.t('ui-studios-cut-at-value-two-clips-notice', { value: String(AU().fmtSecs(x - f, AU().rateOf(cl))) }));
      return [O.set(['tracks', c.t, 'clips'], l)];
    } },
  // (a drag of one clip onto another splices them: K the earlier, J the later; BACK 1 when the earlier was the one
  // dragged, so it is the one that moves, back against the later)
  { id: 'audio.join', needs: c => tapeNeeds(c) || (nextOf(c, ast().clip) >= 0 ? null : clips(c).length > 1 ? ['audio.clip', { k: clips(c).reduce((b, q, i, l) => (q.at || 0) < (l[b].at || 0) ? i : b, 0) }] : ['audio.split', {}]), args: { k: 'int?', j: 'int?', back: 'int?' }, copyKeys: 'ls', icon: 'link',
    when: (c, a) => isAudio(c) && !!pairOf(c, a), whyNot: () => S88L10n.t('command-audio-join-why-1'), tip: () => S88L10n.t('command-audio-join-tip', { angle: String(ast().angle) }), gen: () => ({}),
    run: (c, x) => {
      const [k, j] = /** @type {number[]} */ (pairOf(c, x)), l = clips(c).map(q => Object.assign({}, q)), a = l[k], b = l[j], bpm = c.s.bpm || 120;
      const la = span(a)[1] - span(a)[0], lb = span(b)[1] - span(b)[0], ra = AU().rateOf(a), rb = AU().rateOf(b), ms = Math.max(0, Math.min(ast().angle, la / 2 / ra * 1000, lb / 2 / rb * 1000)), n = Math.round(ms * ra / 1000);
      const steps = A.clipSteps(Object.assign({}, a, { len: la - n }), bpm) * (la - n > 0 ? 1 : 0);
      a.fadeOut = n; b.fadeIn = Math.round(ms * rb / 1000);
      if (x.back) a.at = Math.max(0, (b.at || 0) - steps); else b.at = Math.max(0, (a.at || 0) + steps);
      ast().clip = k; Host.say(S88L10n.t('ui-studios-spliced-value-ms-across-the-join-notice', { value: String(Math.round(ms)) }));
      return window.S88Cells.fitted(c.s, [O.set(['tracks', c.t, 'clips'], l)], Host.say);
    } },
  { id: 'audio.angle', needs: tapeNeeds, args: { value: 'num' }, copyKeys: 'lst', noIcon: 'a field', get: () => ast().angle,
    gen: (c, r) => ({ value: rnd(r, 200) }), run: (c, a) => { ast().angle = Math.max(0, Math.min(500, Math.round(+a.value || 0))); } },
]);
})();
