// SPL source tools for Script, Design and Genre Code. Operate on strings
// so the browser, native host and headless editor use the same rules.
(function () {
'use strict';
const A = window.S88App, C = window.S88C, P = window.S88Spl, host = A.splHost;
A.splCommands = () => C.all().map(c => c.id).filter(host.has).sort();

// Genre code supplies values to the band. Its host accepts no commands.
/** @type {SplCommandCheck} */
const noCommands = id => id + ' cannot run in genre rules. Return a value instead.';
/** @type {Map<SplEditorMode, {src:string, parsed:ReturnType<S88SplApi['parse']>}>} */
const lastDraft = new Map();
/** @type {WeakMap<object,Map<number,string>>} */
const patchHints=new WeakMap();
const BUILT_PART_KINDS = [
  'bus', 'string.wave', 'string.bridged', 'string.tangent', 'string.pickup', 'string.modes',
  'bar', 'tube', 'slide', 'bore', 'duct', 'tract', 'drum', 'plate', 'board',
  'hammer', 'mallet', 'plectrum', 'tangent', 'bow', 'reed', 'lips', 'fold', 'folds', 'jet', 'jet.flute', 'glottis',
  'osc.blep', 'osc.supersaw', 'osc.fm', 'osc.noise', 'ddsp', 'player',
  'plate.free', 'pipe', 'string.prepared', 'bolt', 'slap', 'wind', 'rattle', 'room',
  'body', 'bell', 'pickup', 'air', 'none',
  'filter.ladder', 'filter.svf', 'shaper.fold', 'chorus.ens',
];
const BUILT_PART_TIPS = /** @type {Record<string, string>} */ ({
  bus: 'Zero-latency audio summing bus for synth & DDSP exciters',
  'osc.blep': 'Band-limited PolyBLEP saw/square/triangle/sine oscillator',
  'osc.supersaw': '7-voice detuned stereo supersaw oscillator',
  'osc.fm': '2-operator linear FM oscillator with ratio & index envelope',
  'osc.noise': 'Filtered white/pink/metallic noise burst exciter',
  ddsp: '100 Hz PlayerNet Neural-DDSP harmonic + noise synth',
  player: 'Shared 100 Hz PlayerNet coarticulation & breath/bow exciter',
  'filter.ladder': '4-pole ZDF TPT analog transistor ladder low-pass filter',
  'filter.svf': 'Zero-delay state-variable filter (LP/BP/HP/Notch)',
  'shaper.fold': 'West-Coast multi-stage sine wavefolder',
  'chorus.ens': 'BBD stereo ensemble chorus radiator',
  'string.wave': 'Waveguide plucked/bowed/struck string',
  'string.bridged': 'Waveguide string tied to a coupled soundboard bridge',
  'string.tangent': 'Clavichord waveguide string stopped by a tangent',
  'string.pickup': 'Stiff modal string sensed over a magnetic pickup',
  'string.modes': 'Modal resonator string bank',
  bar: 'Free-free modal bar resonator (marimba, vibes, glock, celesta)',
  tube: 'Cylindrical waveguide air column for flutes, organs, brass chests',
  slide: 'Sliding-length waveguide tube (trombone slide)',
  bore: 'Tunable waveguide cylindrical or conical/flared bore',
  duct: 'Fixed-length waveguide acoustic duct (mouth, trachea)',
  tract: 'waveguide vocal tract with vowel lanes & velum',
  drum: 'Circular Bessel membrane over a sealed air kettle (timpani, taiko)',
  plate: '2D Kirchhoff metallic/wooden plate resonator (chimes, steel pan)',
  board: '8-mode coupled wooden soundboard bridge (piano, harp, harpsichord)',
  hammer: 'Chaigne-Askenfelt nonlinear felt hammer exciter',
  mallet: 'Felt/rubber/wood percussion mallet exciter',
  plectrum: 'Quill/pick spring-slip plectrum exciter',
  tangent: 'Held brass tangent exciter (clavichord)',
  bow: 'Hyperbolic stick-slip Helmholtz bow exciter',
  reed: 'Inward-striking pressure-controlled woodwind reed valve',
  lips: 'Outward-striking brass lip valve',
  fold: 'One-mass vocal fold valve',
  folds: 'Ishizaka-Flanagan two-mass vocal folds',
  jet: 'Flue air-jet exciter',
  'jet.flute': 'Flute-calibrated air-jet exciter',
  glottis: 'LF four-parameter glottal flow source (Rd)',
  body: '6-mode scaled wooden cavity radiator (violin..contrabass)',
  bell: 'Flared brass/woodwind radiation bell high-pass',
  pickup: 'Nonlinear magnetic pole pickup + coil resonance radiator',
  air: 'Small surface velocity radiation into room air',
  none: 'Direct pass-through radiator',
});
/** Static check for unknown use "..." imports and invalid BUILT v2 part(...) kinds @param {string} src @param {any} parsed @param {SplEditorMode} mode */
function inspectExtra(src, parsed, mode) {
  const lines = src.split('\n');
  if (parsed.uses && parsed.uses.length) {
    const known = new Set(Object.keys(A.splLibraries || {}));
    for (const u of parsed.uses) {
      if (known.has(u)) continue;
      if (mode !== 'genre' && u.startsWith('fx-') && (A.splFiles?.effects || []).includes(u.slice(3))) continue;
      const near = P.nearby(u, [...known]);
      const ln = lines.findIndex(l => new RegExp('^\\s*use\\s+"' + u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"').test(l)) + 1;
      return { line: ln || 1, error: 'Unknown library "' + u + '"' + (near ? '. Try "' + near + '".' : '.') };
    }
  }
  if (parsed.uses?.includes('instrument')) {
    for (let i = 0; i < lines.length; ++i) {
      const m = /\bpart\s*\(\s*\w+\s*,\s*"[^"]*"\s*,\s*"([^"]+)"/.exec(lines[i]);
      if (m && !BUILT_PART_KINDS.includes(m[1])) {
        const near = P.nearby(m[1], BUILT_PART_KINDS);
        return { line: i + 1, error: 'Unknown BUILT part "' + m[1] + '"' + (near ? '. Try "' + near + '".' : '.') };
      }
    }
  }
  return null;
}

A.splInspect = (src, mode = 'script') => {
  const last = lastDraft.get(mode);
  if (last?.src === src) return last.parsed;
  const parsed = P.parse(src, mode === 'genre' ? noCommands : host.inspect);
  if (parsed.ok) {
    const extra = inspectExtra(src, parsed, mode);
    if (extra) Object.assign(parsed, { ok: false, ...extra });
  }
  if (mode!=='genre' && parsed.ok && (src.includes('design.pixel') || src.includes('design.dsp'))) {
    const hints=new Map(), issue=window.S88Pix.inspectPictures(parsed,hints) || A.designPatchIssue?.(parsed,hints);
    if (issue) Object.assign(parsed,{ok:false,...issue});
    else patchHints.set(parsed,hints);
  }
  if (mode==='script' && parsed.ok) {
    const problem=P.transitionIssue(parsed,window.S88.TX_OPS,window.S88.TRANSITIONS) || A.studioToolIssue(parsed);
    if (problem) Object.assign(parsed,{ok:false,...problem});
    const guide=parsed.ok && P.tutorial(parsed,'draft',host.has,host.inspect);
    if (guide && !guide.ok) Object.assign(parsed,guide);
    if (parsed.ok && parsed.uses?.includes('studio')) {
      const issue=A.studioIssue(parsed);
      if (issue) Object.assign(parsed,{ok:false,...issue});
    }
  }
  if (mode === 'genre' && parsed.ok) {
    for (const [name, def] of Object.entries(parsed.defs || {})) {
      const params = A.genreHooks[name];
      if (Array.isArray(params) && def.ps.length !== params.length) {
        parsed.ok = false;
        parsed.line = def.line;
        parsed.error = 'The band calls ' + name + '(' + params.join(', ') + ').';
        break;
      }
    }
  }
  lastDraft.set(mode, { src, parsed });
  return parsed;
};

/** Both editors offer only arguments the command still takes.
 * @param {string} head @param {string} id */
A.splRemainingArgs = (head, id) => {
  const c = C.get(id);
  if (!c || !host.has(id)) return [];
  const used = new Set([...head.matchAll(/\s(\w+)\s*=(?!=)/g)].map(m => m[1]));
  return A.splArgs(id).map(([k]) => k).filter(k => !used.has(k)).map(k => k + '=');
};
/** @param {string[]} hits */
A.splCommonPrefix = hits => {
  let pre = hits[0] || '';
  for (const h of hits) while (!h.startsWith(pre)) pre = pre.slice(0, -1);
  return pre;
};

// Follow the loader's order. Dependencies come first and local definitions win.
/** @param {SplScope} scope @param {SplEditorMode} mode */
function includeLibraries(scope,mode) {
  const seen = new Set(), local=scope.parameters;
  const params=Object.create(null);
  /** @param {string} name */
  function include(name) {
    if (seen.has(name)) return;
    seen.add(name);
    const lib=A.splLibraries[name];
    if (lib?.funcs) {
      lib.uses.forEach(include);
      Object.assign(params,lib.funcs);
    } else if (mode!=='genre' && name.startsWith('fx-') && A.splFiles.effects.includes(name.slice(3))) {
      params['fx_'+name.slice(3)]=[];
    }
  }
  scope.imports.forEach(include);
  scope.funcs.push(...Object.keys(params));
  scope.parameters=Object.assign(params,local);
  return seen;
}

// Keep suggestions advisory. A script may add its own map fields at runtime.
/** @param {SplScope} scope @param {Set<string>} seen @param {string} name */
function fieldsOf(scope,seen,name) {
  const fn=scope.bindings.get(name)?.fn;
  if (!fn || scope.funcs.filter(x=>x===fn).length!==1) return [];
  let fields=/** @type {string[]} */ ([]);
  for (const lib of seen) {
    const entry=A.splLibraries[lib];
    if (entry?.funcs && entry.funcs[fn]===scope.parameters[fn]) fields=entry.fields[fn] || [];
  }
  return fields.map(key=>name+'.'+key);
}

// Correct only the field after the dot, and only when no normal completion fits.
/** @param {string} name @param {string} part @param {string[]} fields */
function fieldCorrection(name,part,fields) {
  if (fields.some(f=>f.startsWith(name+'.'+part))) return '';
  return P.nearby(part,fields.map(f=>f.slice(name.length+1)));
}

// Inside a tutorial the first string in watch names a command. All other
// quoted text is prose, even when it happens to look like a command.
/** @param {string} src */
const tutorialSource = src => /^(?:\s|#[^\n]*\n)*tutorial\s*\(/.test(src);

// An unfinished call need not parse. Ignore commas in strings, maps,
// nested calls and comments. Cache the last caret position across frames.
/** @type {{src:string,caret:number,mode:SplEditorMode,hint:string}|undefined} */
let lastCall;
// Only names from visible declarations are safe to suggest. Run checks
// the final panel too, including inline controls and computed keys.
/** @param {string} before */
function panelArgument(before) {
  const m=/\b(button|presetbutton)\s*\(\s*"(\w*)$/.exec(before);
  if (!m || P.paint(before)[m.index]===4) return null;
  const scope=P.scope(before.slice(0,before.lastIndexOf('\n')+1));
  if (!scope.imports.includes('panels') || scope.funcs.includes(m[1])) return null;
  const hints=new Map();
  if (m[1]==='button') {
    for (const [key,description] of Object.entries(A.panelButtons)) hints.set(key,description);
  } else {
    for (const {fn,literals} of scope.bindings.values()) {
      if (!['slider','field','steps','choice'].includes(fn) || scope.funcs.includes(fn)) continue;
      const [key,label,low,high]=literals;
      if (typeof key!=='string') continue;
      const range=fn==='slider' && typeof low==='number' && typeof high==='number'?'   '+low+' to '+high:'';
      hints.set(key,(typeof label==='string'?label:fn)+range);
    }
  }
  if (!hints.size) return null;
  const word=m[2], choices=Array.from(hints.keys());
  const hits=choices.filter(k=>k.startsWith(word));
  const match=hits.length?A.splCommonPrefix(hits):P.nearby(word,choices);
  const hint=hints.has(word)?word+'   '+hints.get(word):
    match && hits.length<=1?'Tab for '+match:(hits.length?hits:choices).join('   ');
  return {word,hits,match,hint};
}

// Only offer chip operations in the op field of a transition step.
// Close the unfinished row for the parser without evaluating the draft.
/** @param {string} src @param {number} caret */
function transitionArgument(src,caret) {
  if (!src.includes('section.transition') || (src[caret] && !/["\n]/.test(src[caret]))) return null;
  const before=src.slice(0,caret);
  const m=/(?:\bop|"op")\s*:\s*"([a-z0-9 ]*)$/i.exec(before);
  if (!m) return null;
  const word=m[1], marker='__txOp'+caret;
  const parsed=P.parse(before.slice(0,caret-word.length)+marker+'"}]');
  const cmd=parsed.prog?.at(-1);
  if (!parsed.ok || cmd?.id!=='section.transition' || cmd.args.steps?.k!=='list') return null;
  const rows=cmd.args.steps.items, row=rows.at(-1);
  if (row?.k!=='map' || Object.fromEntries(row.kv).op?.v!==marker) return null;
  const M=window.S88;
  const choices=M.TX_OPS.filter(op=>rows.length===1 || !['AUTO','SPLICER'].includes(op));
  const upper=word.toUpperCase(), pad=M.TRANSITIONS.find(t=>t.name===upper);
  const hits=choices.filter(op=>op.startsWith(upper));
  const match=hits.length ? A.splCommonPrefix(hits) :
    pad?.op && choices.includes(pad.op) ? pad.op : P.nearby(word,choices);
  const move=M.TRANSITIONS.find(t=>t.op===match);
  const tip=move?.tip || (match==='DRY'?'Leave the sound unchanged.':match==='REST'?'Leave this part silent.':'');
  const hint=match && hits.length<=1 ? (match===word?move?.name || match:'Tab for '+match)+'   '+tip :
    (hits.length?hits:choices).join('   ');
  return {word,hits,match,hint};
}

// Parse a temporary key at the caret to distinguish the studio and hints
// maps from arbitrary nested data. No imports are run while completing.
/** @param {string} src @param {number} caret */
function studioKey(src,caret) {
  if (!src.includes('studio') || /[\w.]/.test(src[caret]||'')) return null;
  const before=src.slice(0,caret), m=/[{,]\s*([a-z_]\w*)$/i.exec(before);
  if (!m || !before.includes('studio')) return null;
  const word=m[1], prefix=before.slice(0,-word.length), rest=src.slice(caret);
  const colon=/^\s*:/.test(rest);
  const marker='__studioKey'+caret;
  const base=prefix+marker;
  // Prefer the full map so a later field is not offered a second time.
  const endings=colon?[rest,':0}',':0}}']:[':0}',':0}}'];
  for (const ending of endings) {
    const parsed=P.parse(base+ending);
    if (!parsed.ok) continue;
    if (!parsed.uses?.includes('studio')) return null;
    const root=parsed.prog?.find(s=>s.k==='let' && s.n==='studio')?.e;
    if (root?.k!=='map') return null;
    const nested=root.kv.find((/** @type {any[]} */ pair)=>pair[0]==='hints')?.[1];
    for (const [map,help] of /** @type {[any,Record<string,string>][]} */ ([[root,A.studioFields],[nested,A.studioHints]])) {
      if (map?.k!=='map') continue;
      const keys=new Set(map.kv.map((/** @type {any[]} */ pair)=>pair[0]));
      if (!keys.has(marker)) continue;
      const choices=Object.keys(help).filter(key=>!keys.has(key));
      const hits=choices.filter(key=>key.startsWith(word));
      const match=hits.length?A.splCommonPrefix(hits):P.nearby(word,choices);
      const hint=Object.hasOwn(help,word)?word+'   '+help[word]:
        match && hits.length<=1?'Tab for '+match+'   '+help[match]:hits.join('   ');
      const suffix=match && !colon && hits.length<=1?': ':'';
      return {word,hits,match:match+suffix,hint};
    }
    return null;
  }
  return null;
}

// Only complete a direct string value in the studio map. Work on the
// unfinished prefix so an absent closing quote or brace is harmless.
/** @param {string} src @param {number} caret */
function studioPreset(src,caret) {
  const before=src.slice(0,caret);
  const m=/\b(kit|voice)\s*:\s*"([^"\\\n]*)$/.exec(before);
  if (!m || !P.scope(before.slice(0,m.index)).imports.includes('studio')) return null;
  const kinds=P.paint(before);
  if (kinds[m.index]===3 || kinds[m.index]===4) return null;
  let depth=0;
  for (let i=m.index-1;i>=0;i--) {
    if (kinds[i]===3 || kinds[i]===4) continue;
    if (before[i]==='}') depth++;
    if (before[i]!=='{') continue;
    if (depth) {depth--;continue;}
    if (!/\blet\s+studio\s*=\s*$/.test(before.slice(0,i))) return null;
    const field=m[1]==='kit'?'kit':'voice', word=m[2];
    const presets=A.studioPresets(field);
    if (!presets.length) return null;
    const hits=presets.filter(p=>p.name.toUpperCase().startsWith(word.toUpperCase())).map(p=>p.name);
    const match=hits.length?A.splCommonPrefix(hits):P.nearby(word,presets.map(p=>p.name));
    return {field,word,hits,match,exact:window.S88Library.named(presets,word)};
  }
  return null;
}

// Read the unfinished tool call backwards. Commas in expressions such as
// max(a,b), quoted text and comments do not advance the knob position.
/** @param {string} src @param {number} caret */
function toolArgument(src,caret,complete=false) {
  const before=src.slice(0,caret);
  if (!before.includes('studios') || !before.includes('tool')) return null;
  const kinds=P.paint(before);
  if (kinds[caret-1]===4) return null;
  let depth=0, commas=0, start=0, k=-1, field=null, value='';
  for (let i=caret-1;i>=0;i--) {
    if (kinds[i]===3 || kinds[i]===4) continue;
    const ch=before[i];
    if (')]}'.includes(ch)) {depth++;continue;}
    if (!depth && ch===',') {
      // The nearest comma starts the setting. In the outer call the
      // leftmost comma starts the quoted tool name.
      if (!commas || k>=0) start=i+1;
      commas++;
    }
    if (!'([{'.includes(ch)) continue;
    if (depth) {depth--;continue;}
    if (ch==='[' || ch==='{') {
      if (k>=0) return null;
      value=before.slice(commas?start:i+1).trimStart();
      if (ch==='{') field=value;
      k=commas;commas=0;continue;
    }
    if (ch!=='(' || !/(?:^|[^\w.])tool\s*$/.test(before.slice(0,i))) return null;
    const scope=P.scope(before.slice(0,before.lastIndexOf('\n',i)+1));
    if (!scope.imports.includes('studios') || scope.funcs.includes('tool')) return null;
    if (commas!==(k<0?1:2)) return null;
    const pattern=k<0?/^\s*"([^"\n]*)$/:/^\s*"([^"\n]*)"\s*,\s*[\[{]/;
    const name=pattern.exec(before.slice(start));
    if (!name) return null;
    const word=name[1], prefix=word.toUpperCase(), tools=A.STUDIOS.flatMap(c=>c.tools);
    const tool=tools.find(t=>t.name===prefix);
    if (k>=0) {
      if (!tool) return null;
      if (field!==null) {
        const keys=tool.knobs.map(label=>label.toLowerCase().replaceAll(' ','_'));
        const part=/^(\w*)\s*(:|$)/.exec(field);
        if (!part) return null;
        const word=part[1], typed=word.toLowerCase();
        if (!part[2]) {
          if (/\w/.test(src[caret]||'')) return null;
          const hits=keys.filter(key=>key.startsWith(typed));
          const key=hits.length?A.splCommonPrefix(hits):P.nearby(typed,keys);
          const suffix=key && hits.length<=1 && !/^\s*:/.test(src.slice(caret))?': ':'';
          const hint=key && hits.length<=1?'Tab for '+key+'   Default '+tool.defaults[keys.indexOf(key)]:
            tool.name+'   '+(hits.length?hits:keys).join('  ');
          return {word,hits,match:key+suffix,hint};
        }
        value=field.slice(part[0].length).trimStart();
        k=keys.indexOf(typed);
        if (k<0) return null;
      }
      // Read a literal at the caret without evaluating an expression.
      let readout='';
      const c=A.studioControlsOf(tool)[k];
      const tape=tool.name==='TAPE LOOP' && k===0;
      if (tape && value.startsWith('"')) {
        const label=(value+src.slice(caret)).split('"')[1].trim().toLowerCase();
        if (!complete && Object.hasOwn(A.tapeTimes,label)) {
          const steps=A.tapeTimes[label];
          const gap=steps===16?'1 beat':steps%8===0?'1/2 beat':steps%4===0?steps/4+'/4 beat':
            steps%2===0?steps/2+'/8 beat':steps+'/16 beat';
          return {word:'',hits:[],match:'',hint:A.durationName(steps)+'   TAPE LOOP   Four echoes per turn, '+gap+' apart'};
        }
        const part=/^"([0-9.]+ )([a-z]*)$/i.exec(value);
        if (part && (!src[caret] || src[caret]==='"')) {
          const word=part[2], hits=Object.keys(A.tapeTimes).filter(s=>s.startsWith(part[1]+word.toLowerCase())).map(s=>s.slice(part[1].length));
          if (hits.length) return {word,hits,match:hits.length===1?hits[0]:'',hint:'Tape length   '+hits.join(' or ')};
        }
      }
      if (c?.unit && (!src[caret] || /["\n]/.test(src[caret]))) {
        // Only suggest a suffix that makes this amount valid. A frequency
        // may fit both Hz and kHz, so never pick between them for the user.
        const part=/^"([+-]?(?:\d+\.?\d*|\.\d+))\s*([a-z%]*|:1?)$/i.exec(value);
        if (part) {
          const word=part[2], hits=P.knobUnits(c.unit).filter(u=>
            u.toLowerCase().startsWith(word.toLowerCase()) && !P.knobValue(c,part[1]+u).error);
          const match=hits.length===1?hits[0]:'';
          if (hits.length && !hits.includes(word)) return {word,hits,match,
            hint:(match?'Tab for '+match:hits.join(' or '))+'   '+c.label+'   '+c.low+c.unit+' to '+c.high+c.unit};
        }
      }
      if (complete) return null;
      if (c?.unit) {
        const tail=src.slice(caret);
        const rest=/^(\d*)\s*(?:$|[,\]}#])/.exec(tail);
        if (rest && /^\d+$/.test(value) && +(value+rest[1])<=100) {
          value+=rest[1];
          readout=value+' = '+A.faceValue(c,+value,100)+'   ';
        } else if (value.startsWith('"')) {
          const literal=/^"([^"\\\n]*)(?:"\s*(?:$|[,\]}#])|$)/.exec(value+tail);
          const result=literal && P.knobValue(c,literal[1]);
          if (result?.value!==undefined) {
            readout=result.value+' = '+A.faceValue(c,result.value,100)+'   ';
          } else if (!literal) readout=c.low+c.unit+' to '+c.high+c.unit+'   ';
        }
      }
      const hint=k>=tool.knobs.length ? tool.name+' has '+tool.knobs.length+' knobs' :
        readout+tool.name+'   '+(k+1)+'/'+tool.knobs.length+' '+tool.knobs[k]+'   0 to 100   Default '+tool.defaults[k];
      return {word:'',hits:[],match:'',hint};
    }
    if (complete && src[caret] && !/["\n]/.test(src[caret])) return null;
    const names=tools.map(t=>t.name), hits=names.filter(n=>n.startsWith(prefix));
    const match=hits.length?A.splCommonPrefix(hits):P.nearby(word,names);
    const hint=tool?tool.name+'   '+tool.knobs.join('  '):
      match && hits.length<=1?'Tab for '+match:'Tab   '+(hits.length?hits:names).join('  ');
    return {word,hits,match,hint};
  }
  return null;
}

// A constructor's first argument identifies the control. Find the containing
// list to distinguish the drum and bass tools even in an unfinished map.
/** @param {string} before */
function studioArgument(before) {
  const match=/\b(\w+)\s*\(\s*(?:"(\w*)"?|(\d+))?$/.exec(before);
  if (!match || !Object.values(A.studioControls).some(r=>r.fn===match[1] || r.take?.fn===match[1] || r.lengthFn===match[1])) return null;
  const kinds=P.paint(before);
  if (kinds[match.index]===3 || kinds[match.index]===4) return null;
  const scope=P.scope(before.slice(0,before.lastIndexOf('\n')+1));
  if (!scope.imports.includes('studio') || scope.funcs.includes(match[1])) return null;
  let depth=0;
  for (let i=match.index-1;i>=0;i--) {
    if (kinds[i]===3 || kinds[i]===4) continue;
    if (before[i]===']') depth++;
    if (before[i]!=='[') continue;
    if (depth) {depth--;continue;}
    const name=/(\w+)\s*:\s*$/.exec(before.slice(0,i))?.[1];
    const field=name && A.studioControls[name];
    const rule=field && field.take?.fn===match[1]?field.take:field;
    if (!rule || (rule.fn!==match[1] && field?.lengthFn!==match[1])) return null;
    return {name,rule,word:match[2]??match[3],choices:rule.allowed.map(String)};
  }
  return null;
}

// Close the unfinished control for the parser. An unrelated map, a comment
// or a string containing "icon:" must never offer a studio drawing.
A.splIconHint=(src,caret)=>{
  if (src[caret] && !/["\n]/.test(src[caret])) return null;
  const line=src.lastIndexOf('\n',caret-1)+1, text=src.slice(line,caret);
  const header=/^\s*#\s*@icon[ \t]+(.*)$/.exec(text);
  let word;
  if (header) {
    if (src.slice(0,line).split('\n').some(s=>!/^\s*(#|$)/.test(s))) return null;
    word=header[1];
  } else {
    const value=/\bicon\s*:\s*"([^"\\]*)$/.exec(text);
    if (!value) return null;
    word=value[1];
    const marker='__studioIcon'+caret;
    const parsed=P.parse(src.slice(0,caret-word.length)+marker+'"}]}');
    if (!parsed.ok || !parsed.uses?.includes('studio')) return null;
    const root=parsed.prog?.find(s=>s.k==='let' && s.n==='studio')?.e;
    if (root?.k!=='map' || !root.kv.some((/** @type {any[]} */ [key,list])=>{
      if (!['pads','tools','switches'].includes(key)||list.k!=='list') return false;
      const row=list.items.at(-1);
      return row?.k==='map' && row.kv.some((/** @type {any[]} */ pair)=>pair[0]==='icon' && pair[1].v===marker);
    })) return null;
  }
  const names=A.iconEditor.names, lower=word.toLowerCase();
  const hits=names.filter(n=>n.toLowerCase().startsWith(lower));
  const exact=hits.find(n=>n.toLowerCase()===lower);
  const match=exact || (hits.length?A.splCommonPrefix(hits):P.nearby(word,names));
  const icon=exact || (hits.length<=1?match:'');
  const hint=exact===word?word+'   12 + 24 px':icon?'Tab for '+icon:
    hits.length?hits.slice(0,3).join('   '):'Choose a drawing with 12 and 24 pixel sizes.';
  return {word,hits,match,hint,icon};
};

/** @param {string} src @param {number} caret */
function lossArgument(src,caret,complete=false) {
  const start=src.lastIndexOf('\n',caret-1)+1, line=src.slice(start,caret);
  const m=/^\s*loss\.set\s+.*?\b(key|value)\s*=\s*"([^"\\]*)("?)$/.exec(line);
  if (!m || (complete && (m[3] || src[caret] && !/["\n]/.test(src[caret])))) return null;
  const at=line.lastIndexOf('"',line.length-1-m[3].length);
  if (P.paint(line)[at]===4) return null;
  const word=m[2], lower=word.toLowerCase(), fields=A.lossFields();
  const key=m[1]==='key'?word:/\bkey\s*=\s*"(\w+)"/.exec(line.slice(0,at))?.[1];
  const field=fields.find(o=>o.key===key);
  const names=m[1]==='key'?fields.map(o=>o.key):field?.options;
  if (!names) return null;
  const hits=names.filter(s=>s.toLowerCase().startsWith(lower));
  const exact=hits.find(s=>s.toLowerCase()===lower);
  const match=exact || (hits.length?A.splCommonPrefix(hits):/[\d.]/.test(word)?'':P.nearby(word,names));
  const hint=field && exact?field.label+'   '+field.tip:
    hits.length?'Tab   '+hits.slice(0,5).join('   '):match?'Tab for '+match:A.lossIssue(key||'',word);
  return {word,hits,match,hint};
}

/** @param {string} src @param {number} caret */
function durationArgument(src,caret,complete=false) {
  const line=src.lastIndexOf('\n',caret-1)+1, before=src.slice(line,caret);
  const m=/^\s*([\w.]+)\s+.*?\bvalue\s*=\s*"([^"\\]*)("?)$/.exec(before);
  if (!m || (complete && (m[3] || src[caret] && !/["\n]/.test(src[caret])))) return null;
  const times=A.durationWords.get(m[1]);
  if (!times || P.paint(before)[before.indexOf('value')]===4) return null;
  const word=m[2], key=word.toLowerCase(), n=Object.hasOwn(times,key)?times[key]:undefined;
  const hits=Object.keys(times).filter(s=>s.startsWith(key) && (key || A.durationSteps.includes(times[s]) && A.durationName(times[s]).toLowerCase()===s));
  // Never correct a number. A typo in the unit can be completed safely.
  const amount=key.match(/^[0-9./]+ /)?.[0];
  const match=hits.length ? A.splCommonPrefix(hits) :
    amount ? P.nearby(key,Object.keys(times).filter(label=>label.startsWith(amount))) : '';
  const name=m[1]==='insert.duration'?'Tape Loop':m[1]==='loop.length'?'External input':'Loss';
  const hint=n===undefined ? hits.length?'Tab   '+hits.slice(0,5).join('   '):A.durationError(m[1]) :
    name+'   '+(n?A.durationName(n)+'   '+n+(n===1?' step':' steps'):key);
  return {word,hits,match,hint};
}

/** @param {string} src @param {number} caret @param {SplEditorMode} mode */
function callHint(src,caret,mode) {
  const duration=mode==='script' && (lossArgument(src,caret) || durationArgument(src,caret));
  if (duration) return duration.hint;
  const icon=mode==='script' && A.splIconHint(src,caret);
  if (icon) return icon.hint;
  const op=mode==='script' && transitionArgument(src,caret);
  const parsed=A.splInspect(src,mode);
  if (op && (parsed.ok || parsed.continuation || (parsed.error?.includes('Unknown operation') &&
      parsed.line===src.slice(0,caret).split('\n').length))) return op.hint;
  const lines=patchHints.get(parsed);
  if (lines) {
    const hint=lines.get(src.slice(0,caret).split('\n').length);
    if (hint) return hint;
  }
  const bu = mode === 'script' && builtOrUseArgument(src, caret);
  if (bu && bu.hint) return bu.hint;
  const tool=mode==='script' && toolArgument(src,caret);
  if (tool) {
    if (parsed.ok || parsed.continuation || parsed.error?.includes('end of the text') ||
        (tool.hint.startsWith('Tab for ') && parsed.error?.includes('in quotes or a whole number')) ||
        (tool.hint.startsWith('Tab for ') && (parsed.error?.startsWith('Unknown studio tool') || parsed.error?.includes('has no knob') || !parsed.prog))) return tool.hint;
    return '';
  }
  const panel=mode==='script' && panelArgument(src.slice(0,caret));
  if (panel && (parsed.ok || parsed.continuation || parsed.error?.includes('end of the text'))) return panel.hint;
  const key=mode==='script' && studioKey(src,caret);
  if (key && key.hint) return key.hint;
  const preset=mode==='script' && (!src[caret] || /["\n]/.test(src[caret])) && studioPreset(src,caret);
  if (preset) {
    const {field,word,hits,match,exact}=preset;
    if (exact) return exact.name+'   '+(exact.kit?exact.kit.slice(0,8).map(p=>[exact.name,...(exact.was || [])].reduce((n,k)=>n.replace(k+' ',''),p.name)).join('  '):exact.cat||'Mono voice');
    if (match && (!hits.length || hits.length===1)) return 'Tab for '+match;
    if (hits.length) return hits.slice(0,4).join('   ')+(hits.length>4?'   …':'');
    return 'Unknown '+field+' '+word+'. Choose a factory '+field+'.';
  }
  const control=mode==='script' && studioArgument(src.slice(0,caret));
  if (control && (parsed.ok || parsed.continuation || parsed.error?.includes('end of the text'))) {
    const {name,rule,word,choices}=control;
    if (rule.fn==='manglebutton' && choices.includes(word)) return word+'   '+C.tipOf('mangle.add',{type:word});
    if (name==='sliders' && choices.includes(word)) return word+'   '+C.tipOf('patch.value',{key:word})+(rule.fn==='takebar'?'   Sketch or record per section':'   This track across sections');
    if (name==='pads' && choices.includes(word)) {
      const pad=A.studioPad(parsed,Number(word));
      if (pad) return 'Pad '+word+'   '+pad.name;
    }
    if (name==='parts') return '0 drums   1 and 2 mono voices';
    if (name==='sends') return '0 delay   1 ensemble   2 reverb';
    return rule.fn+'   '+choices.join('  ');
  }
  const atDot=src[caret-1]==='.' && parsed.line===src.slice(0,caret).split('\n').length;
  const editingEffect=mode==='script' && /^\s*effect\s+/m.test(src) &&
    P.scope(src.slice(0,src.lastIndexOf('\n',caret-1)+1)).block==='effect';
  if (!editingEffect && !parsed.ok && !parsed.continuation && !atDot) return '';
  const before=src.slice(0,caret), kinds=P.paint(before);
  if (kinds[caret-1]===4) return '';
  // The label in the declaration can differ from the variable, e.g. pitch controls Tilt.
  const member=/(?:^|[^\w.])([a-z_]\w*)\.(\w*)$/i.exec(before);
  if (member && kinds[caret-1]!==3 && !/\w/.test(src[caret] || '')) {
    const scope=P.scope(before.slice(0,before.lastIndexOf('\n')+1));
    const seen=includeLibraries(scope,mode);
    const [,name,part]=member, binding=scope.bindings.get(name);
    const fields=fieldsOf(scope,seen,name);
    if (binding && fields.length) {
      const label=binding.literals[scope.parameters[binding.fn].indexOf('label')];
      const prefix=typeof label==='string' ? label+'  ·  ' : '';
      const full=name+'.'+part;
      if (!part) return prefix+fields.map(f=>f.slice(name.length+1)).join('  ');
      if (fields.includes(full)) return prefix+full;
      const options=fields.filter(f=>f.startsWith(full));
      if (options.length) return prefix+options.join('  ');
      const match=fieldCorrection(name,part,fields);
      if (match) return prefix+'Tab for '+name+'.'+match;
    }
  }
  if (atDot && !parsed.ok) return '';
  let depth=0, arg=0;
  for (let i=caret-1;i>=0;i--) {
    if (kinds[i]===3 || kinds[i]===4) continue;
    const ch=before[i];
    if (')]}'.includes(ch)) { depth++; continue; }
    if (depth===0 && ch===',') arg++;
    if (!'([{'.includes(ch)) continue;
    if (depth) { depth--; continue; }
    if (ch!=='(') { arg=0; continue; }
    const line=before.lastIndexOf('\n',i)+1;
    if (!editingEffect && !parsed.ok && parsed.continuation!==before.slice(0,line).split('\n').length) return '';
    const head=before.slice(line,i);
    const name=/(?:^|[^\w.])([a-z_]\w*)\s*$/i.exec(head)?.[1];
    if (!name || /^\s*def\s+/.test(head)) return '';
    const scope=P.scope(before.slice(0,line));
    if (scope.block && scope.block!=='effect') return '';
    if (scope.block==='effect' && !Object.hasOwn(window.S88Effect.signatures,name) && !Object.hasOwn(scope.parameters,name)) return '';
    if (mode==='script' && name==='watch' && tutorialSource(before)) {
      const id=/^\s*"([\w.]+)"/.exec(before.slice(i+1))?.[1];
      if (!id || !host.has(id)) return '';
      const fields=A.splArgs(id).map(([k])=>k+':').join(' ');
      return id+(fields ? '   args: { '+fields+' }' : '   No arguments');
    }
    if (!scope.block) includeLibraries(scope,mode);
    let params=/** @type {string[]|undefined} */ (scope.block==='effect' ?
      scope.parameters[name] ?? window.S88Effect.signatures[name] : parsed.defs?.[name]?.ps ?? scope.parameters[name]);
    if (!params) {
      if (scope.funcs.includes(name)) return '';
      const libs=Object.keys(A.splLibraries).filter(k=>Object.hasOwn(A.splLibraries[k].funcs,name));
      return libs.length===1 ? 'Add use "'+libs[0]+'" for '+name+'().' : '';
    }
    if (scope.block==='effect' && /^(low|high|band|all)pass$/.test(name) && /^\s*let\s+\w+\s*=/.test(head))
      params=['signal',...params];
    const sig=name+'('+params.join(', ')+')';
    if (!params.length) return sig;
    return (arg<params.length ? (arg+1)+'/'+params.length+' '+params[arg] : 'Too many arguments')+'   '+sig;
  }
  return '';
}
A.splCallHint=(src,caret,mode='script')=>{
  if (lastCall?.src!==src || lastCall.caret!==caret || lastCall.mode!==mode)
    lastCall={src,caret,mode,hint:callHint(src,caret,mode)};
  return lastCall.hint;
};

// Complete only a quoted type, socket or wire on a single literal node row.
// The whole list is in scope, so a wire can point to a later declaration.
/** @param {string} src @param {number} start @param {string} head @param {SplEditorMode} mode */
function pixelChoices(src,start,head,mode) {
  if (mode==='genre' || !src.includes('design.pixel')) return null;
  const line=src.slice(0,start).split('\n').length;
  const X=window.S88Pix;
  for (const cmd of A.splInspect(src,mode).prog || []) {
    if (cmd.id!=='design.pixel' || cmd.args.nodes?.k!=='list') continue;
    const rows=cmd.args.nodes.items, here=rows.filter((/** @type {any} */ row)=>(row.line || cmd.line)===line);
    if (here.length!==1 || here[0].k!=='list') continue;
    const [name,type]=here[0].items;
    if (/^\s*\["\w+"\s*,\s*"$/.test(head)) return Object.keys(X.NODES);
    const node=X.NODES[type?.v];
    if (!node || !Object.hasOwn(X.NODES,type?.v)) return null;
    if (/[{,]\s*"$/.test(head) && head.includes('{')) return [...new Set([...node.ins,...node.params].map(port=>port[0]))];
    const input=/"(\w+)"\s*:\s*"$/.exec(head)?.[1];
    if (input && node.ins.some(port=>port[0]===input))
      return rows.flatMap((/** @type {any} */ row)=>{
        const [id,op]=row.items || [];
        return typeof id?.v==='string' && id.v!==name?.v && op?.v!=='OUT' ? [id.v] : [];
      });
  }
  return null;
}

/** Complete library names inside use "..." and BUILT v2 part kinds inside part(i, "id", "...") @param {string} src @param {number} caret */
function builtOrUseArgument(src, caret) {
  if (src[caret] && !/["\n]/.test(src[caret])) return null;
  const before = src.slice(0, caret);
  const mu = /(?:^|\n)\s*use\s+"([a-z0-9_-]*)$/i.exec(before);
  if (mu) {
    const word = mu[1], choices = Object.keys(A.splLibraries || {}).sort();
    const hits = choices.filter(k => k.startsWith(word));
    const match = hits.length ? A.splCommonPrefix(hits) : P.nearby(word, choices);
    return { word, hits, match, hint: match && hits.length <= 1 ? 'Tab for "' + match + '"' : (hits.length ? hits : choices).slice(0, 8).join('   ') };
  }
  const mp = /\bpart\s*\(\s*\w+\s*,\s*"[^"]*"\s*,\s*"([a-z0-9_.-]*)$/i.exec(before);
  if (mp) {
    const word = mp[1], hits = BUILT_PART_KINDS.filter(k => k.startsWith(word));
    const match = hits.length ? A.splCommonPrefix(hits) : P.nearby(word, BUILT_PART_KINDS);
    const tip = BUILT_PART_TIPS[match || word] || '';
    return { word, hits, match, hint: (match && hits.length <= 1 ? 'Tab for "' + match + '"' : (hits.length ? hits : BUILT_PART_KINDS).slice(0, 8).join('   ')) + (tip ? '   ' + tip : '') };
  }
  return null;
}

// Work from the draft, independent of the console session. The catalog is
// made from the parser's definitions, so Tab never executes an import.
A.splComplete = (src, caret, mode = 'script') => {
  const start = src.lastIndexOf('\n', caret - 1) + 1, before = src.slice(start, caret);
  const word = /[a-z_]\w*(?:\.\w*)*$/i.exec(before)?.[0];
  const none = { insert: '', list: [] };
  if (mode==='script') {
    const option=builtOrUseArgument(src,caret) || lossArgument(src,caret,true) || durationArgument(src,caret,true) || A.splIconHint(src,caret) || transitionArgument(src,caret) || studioKey(src,caret) || toolArgument(src,caret,true) || ((!src[caret] || /["\n]/.test(src[caret])) &&
      (studioPreset(src,caret) || panelArgument(src.slice(0,caret))));
    if (option) {
      const {match,hits,word}=option;
      const list=hits.length>1?hits:[];
      if (!match || match===word) return {insert:'',list};
      return match.startsWith(word)?{insert:match.slice(word.length),list}:{insert:match,replace:word.length,list};
    }
  }
  if (!word || /[\w.]/.test(src[caret] || '')) return none;
  const kind = P.paint(before)[before.length - 1];
  const head = before.slice(0, -word.length), first = !head.trim();
  if (mode==='script' && /^\s*watch\s*\(\s*"$/.test(head) && tutorialSource(src)) {
    const commands=A.splCommands();
    const hits=commands.filter(id=>id.startsWith(word));
    if (hits.length) return {insert:A.splCommonPrefix(hits).slice(word.length),list:hits.length>1?hits:[]};
    const match=P.nearby(word,commands);
    return match ? {insert:match,replace:word.length,list:[]} : none;
  }
  if (kind===3 && head.endsWith('"')) {
    const control=mode==='script' && studioArgument(src.slice(0,caret));
    const choices=control && control.word===word ? control.choices : pixelChoices(src,start,head,mode);
    if (choices) {
      const hits=choices.filter((/** @type {string} */ key)=>key.startsWith(word));
      if (hits.length) return {insert:A.splCommonPrefix(hits).slice(word.length),list:hits.length>1?hits:[]};
      const match=P.nearby(word,choices);
      if (match) return {insert:match,replace:word.length,list:[]};
    }
  }
  if (kind === 3 || kind === 4) return none;
  if (mode === 'genre' && /^\s*def\s+$/.test(head)) {
    const hooks = Object.entries(A.genreHooks).filter(([name]) => name.startsWith(word));
    if (!hooks.length) return none;
    const [name, params] = hooks[0];
    const suffix = src[caret] === '(' ? '' : '(' + params.join(', ') + ')';
    return { insert: name.slice(word.length) + suffix, list: [] };
  }
  const scope = P.scope(src.slice(0, start));
  const seen=includeLibraries(scope,mode);
  let pool = scope.names.concat(scope.funcs);
  if (first) pool.push(...(mode === 'genre' ? P.KEYWORDS : scope.words));
  if (scope.block === 'effect' && /^\s*(control|switch|mark)\s+$/i.test(head)) pool = scope.knobs;
  if (!scope.block && mode !== 'genre') {
    if (first) pool.push(...A.splCommands());
    else if (/^\w+\.\w*$/.test(word) && !word.startsWith('here.')) {
      const [name,part]=word.split('.');
      const fields=fieldsOf(scope,seen,name);
      const match=fieldCorrection(name,part,fields);
      if (match) return {insert:match,replace:part.length,list:[]};
      pool.push(...fields);
    } else if (word.startsWith('here.')) {
      const fields = seen.has('panels') ? ['notes', 'order', 'track', 'pattern', 'length', 'lengths', 'values'] : Object.keys(host.here?.() || {});
      pool = fields.map(f => 'here.' + f);
    } else if (/\s$/.test(head)) pool.push(...A.splRemainingArgs(head, head.trim().split(/\s+/)[0]));
  }
  const matches = new Set(pool.filter(x => x.startsWith(word)));
  if (!matches.size && scope.block === 'mangle') {
    for (const x of pool) if (x.toLowerCase().startsWith(word.toLowerCase())) matches.add(word + x.slice(word.length));
  }
  const hits = [...matches].sort();
  if (!hits.length) return none;
  const prefix = A.splCommonPrefix(hits);
  const next = src[caret];
  const suffix = hits.length !== 1 || next || prefix.endsWith('=') || scope.funcs.includes(prefix) ? '' : ' ';
  return { insert: prefix.slice(word.length) + suffix, list: hits.length > 1 ? hits : [] };
};

// Describe one replacement. The text field applies it atomically, preserving
// the user's original selection for undo, including backward selections.
A.splChange = (src, a, b, key, shift, mode) => {
  const line = a ? src.lastIndexOf('\n', a - 1) + 1 : 0;
  if (key === 'Enter') return { from: a, to: b, text: '\n' + P.nextIndent(src.slice(line, a)) };
  if (shift || src.slice(a, b).includes('\n')) {
    const end = src.indexOf('\n', b > a && src[b - 1] === '\n' ? b - 1 : b);
    const to = end < 0 ? src.length : end;
    const text = src.slice(line, to).split('\n').map(s => shift ? s.replace(/^ {1,2}/, '') : '  ' + s).join('\n');
    return { from: line, to, text, select: true };
  }
  if (a === b && (/\S/.test(src[a - 1] || '') || (mode==='script' && (builtOrUseArgument(src,a) || lossArgument(src,a,true) || durationArgument(src,a,true) || A.splIconHint(src,a) || studioPreset(src,a) || toolArgument(src,a,true)?.word)))) {
    const { insert, list, replace=0 } = A.splComplete(src, a, mode);
    return { from: a-replace, to: a, text: insert, list };
  }
  return { from: a, to: b, text: '  ' };
};
})();
