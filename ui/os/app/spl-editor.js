// SPL source tools for Script, Design and Genre Code. Operate on strings
// so the browser, native host and headless editor use the same rules.
(function () {
'use strict';
const A = window.S88App, C = window.S88C, P = window.S88Spl, host = A.splHost;
A.splCommands = () => C.all().map(c => c.id).filter(host.has).sort();

// Genre code supplies values to the band. Its host accepts no commands.
/** @type {SplCommandCheck} */
const noCommands = id => S88L10n.t('ui-spl-editor-id-cannot-run-in-genre-rules-error', { id: String(id) });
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
  bus: S88L10n.t('ui-spl-editor-zero-latency-audio-summing-bus-for-tip'),
  'osc.blep': S88L10n.t('ui-spl-editor-band-limited-poly-blep-saw-square-tip'),
  'osc.supersaw': S88L10n.t('ui-spl-editor-7-voice-detuned-stereo-supersaw-oscillator-tip'),
  'osc.fm': S88L10n.t('ui-spl-editor-2-operator-linear-fm-oscillator-with-tip'),
  'osc.noise': S88L10n.t('ui-spl-editor-filtered-white-pink-metallic-noise-burst-tip'),
  ddsp: S88L10n.t('ui-spl-editor-100-hz-player-net-neural-ddsp-tip'),
  player: S88L10n.t('ui-spl-editor-shared-100-hz-player-net-coarticulation-tip'),
  'filter.ladder': S88L10n.t('ui-spl-editor-4-pole-zdf-tpt-analog-transistor-tip'),
  'filter.svf': S88L10n.t('ui-spl-editor-zero-delay-state-variable-filter-lp-tip'),
  'shaper.fold': S88L10n.t('ui-spl-editor-west-coast-multi-stage-sine-wavefolder-tip'),
  'chorus.ens': S88L10n.t('ui-spl-editor-bbd-stereo-ensemble-chorus-radiator-tip'),
  'string.wave': S88L10n.t('ui-spl-editor-waveguide-plucked-bowed-struck-string-tip'),
  'string.bridged': S88L10n.t('ui-spl-editor-waveguide-string-tied-to-a-coupled-tip'),
  'string.tangent': S88L10n.t('ui-spl-editor-clavichord-waveguide-string-stopped-by-a-tip'),
  'string.pickup': S88L10n.t('ui-spl-editor-stiff-modal-string-sensed-over-a-tip'),
  'string.modes': S88L10n.t('ui-spl-editor-modal-resonator-string-bank-tip'),
  bar: S88L10n.t('ui-spl-editor-free-free-modal-bar-resonator-marimba-tip'),
  tube: S88L10n.t('ui-spl-editor-cylindrical-waveguide-air-column-for-flutes-tip'),
  slide: S88L10n.t('ui-spl-editor-sliding-length-waveguide-tube-trombone-slide-tip'),
  bore: S88L10n.t('ui-spl-editor-tunable-waveguide-cylindrical-or-conical-flared-tip'),
  duct: S88L10n.t('ui-spl-editor-fixed-length-waveguide-acoustic-duct-mouth-tip'),
  tract: S88L10n.t('ui-spl-editor-waveguide-vocal-tract-with-vowel-lanes-tip'),
  drum: S88L10n.t('ui-spl-editor-circular-bessel-membrane-over-a-sealed-tip'),
  plate: S88L10n.t('ui-spl-editor-2d-kirchhoff-metallic-wooden-plate-resonator-tip'),
  board: S88L10n.t('ui-spl-editor-8-mode-coupled-wooden-soundboard-bridge-tip'),
  hammer: S88L10n.t('ui-spl-editor-chaigne-askenfelt-nonlinear-felt-hammer-exciter-tip'),
  mallet: S88L10n.t('ui-spl-editor-felt-rubber-wood-percussion-mallet-exciter-tip'),
  plectrum: S88L10n.t('ui-spl-editor-quill-pick-spring-slip-plectrum-exciter-tip'),
  tangent: S88L10n.t('ui-spl-editor-held-brass-tangent-exciter-clavichord-tip'),
  bow: S88L10n.t('ui-spl-editor-hyperbolic-stick-slip-helmholtz-bow-exciter-tip'),
  reed: S88L10n.t('ui-spl-editor-inward-striking-pressure-controlled-woodwind-reed-tip'),
  lips: S88L10n.t('ui-spl-editor-outward-striking-brass-lip-valve-tip'),
  fold: S88L10n.t('ui-spl-editor-one-mass-vocal-fold-valve-tip'),
  folds: S88L10n.t('ui-spl-editor-ishizaka-flanagan-two-mass-vocal-folds-tip'),
  jet: S88L10n.t('ui-spl-editor-flue-air-jet-exciter-tip'),
  'jet.flute': S88L10n.t('ui-spl-editor-flute-calibrated-air-jet-exciter-tip'),
  glottis: S88L10n.t('ui-spl-editor-lf-four-parameter-glottal-flow-source-tip'),
  body: S88L10n.t('ui-spl-editor-6-mode-scaled-wooden-cavity-radiator-tip'),
  bell: S88L10n.t('ui-spl-editor-flared-brass-woodwind-radiation-bell-high-tip'),
  pickup: S88L10n.t('ui-spl-editor-nonlinear-magnetic-pole-pickup-coil-resonance-tip'),
  air: S88L10n.t('ui-spl-editor-small-surface-velocity-radiation-into-room-tip'),
  none: S88L10n.t('ui-spl-editor-direct-pass-through-radiator-tip'),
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
      return { line: ln || 1, error: S88L10n.t('ui-spl-editor-unknown-library-u-value-error', { u: String(u), value: String(near ? '. Try "' + near + '".' : '.') }) };
    }
  }
  if (parsed.uses?.includes('instrument')) {
    for (let i = 0; i < lines.length; ++i) {
      const m = /\bpart\s*\(\s*\w+\s*,\s*"[^"]*"\s*,\s*"([^"]+)"/.exec(lines[i]);
      if (m && !BUILT_PART_KINDS.includes(m[1])) {
        const near = P.nearby(m[1], BUILT_PART_KINDS);
        return { line: i + 1, error: S88L10n.t('ui-spl-editor-unknown-built-part-value-value2-error', { value: String(m[1]), value2: String(near ? '. Try "' + near + '".' : '.') }) };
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
        parsed.error = S88L10n.t('ui-spl-editor-the-band-calls-name-value-error', { name: String(name), value: String(params.join(', ')) });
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
    match && hits.length<=1?S88L10n.t('ui-spl-editor-tab-for-match-tip', { match: String(match) }):(hits.length?hits:choices).join('   ');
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
  const tip=move?.tip || (match==='DRY'?S88L10n.t('ui-spl-editor-leave-the-sound-unchanged-tip'):match==='REST'?S88L10n.t('ui-spl-editor-leave-this-part-silent-tip'):'');
  const hint=match && hits.length<=1 ? (match===word?move?.name || match:S88L10n.t('ui-spl-editor-tab-for-match-reason', { match: String(match) }))+'   '+tip :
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
        match && hits.length<=1?S88L10n.t('ui-spl-editor-tab-for-match-match2-tip', { match: String(match), match2: String(help[match]) }):hits.join('   ');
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
          const hint=key && hits.length<=1?S88L10n.t('ui-spl-editor-tab-for-key-default-value-tip', { key: String(key), value: String(tool.defaults[keys.indexOf(key)]) }):
            tool.name+'   '+(hits.length?hits:keys).join('  ');
          return {word,hits,match:key+suffix,hint,completion:!!key && hits.length<=1};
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
          return {word:'',hits:[],match:'',hint:S88L10n.t('ui-spl-editor-value-tape-loop-four-echoes-per-tip', { value: String(A.durationName(steps)), gap: String(gap) })};
        }
        const part=/^"([0-9.]+ )([a-z]*)$/i.exec(value);
        if (part && (!src[caret] || src[caret]==='"')) {
          const word=part[2], hits=Object.keys(A.tapeTimes).filter(s=>s.startsWith(part[1]+word.toLowerCase())).map(s=>s.slice(part[1].length));
          if (hits.length) return {word,hits,match:hits.length===1?hits[0]:'',hint:S88L10n.t('ui-spl-editor-tape-length-value-tip', { value: String(hits.join(' or ')) })};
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
          if (hits.length && !hits.includes(word)) return {word,hits,match,completion:!!match,
            hint:S88L10n.t('ui-spl-editor-value-label-low-unit-to-high-tip', { value: String(match?S88L10n.t('ui-spl-editor-tab-for-match-tip-3', { match: String(match) }):hits.join(' or ')), label: String(c.label), low: String(c.low), unit: String(c.unit), high: String(c.high), unit2: String(c.unit) })};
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
      const hint=k>=tool.knobs.length ? S88L10n.t('ui-spl-editor-name-has-length-knobs-tip', { name: String(tool.name), length: String(tool.knobs.length) }) :
        S88L10n.t('ui-spl-editor-value-value2-length-k-0-to-tip', { value: String(readout+tool.name), value2: String((k+1)), length: String(tool.knobs.length), k: String(tool.knobs[k]), k2: String(tool.defaults[k]) });
      return {word:'',hits:[],match:'',hint};
    }
    if (complete && src[caret] && !/["\n]/.test(src[caret])) return null;
    const names=tools.map(t=>t.name), hits=names.filter(n=>n.startsWith(prefix));
    const match=hits.length?A.splCommonPrefix(hits):P.nearby(word,names);
    const hint=tool?tool.name+'   '+tool.knobs.join('  '):
      match && hits.length<=1?S88L10n.t('ui-spl-editor-tab-for-match-tip', { match: String(match) }):S88L10n.t('ui-spl-editor-tab-value-tip', { value: String((hits.length?hits:names).join('  ')) });
    return {word,hits,match,hint,completion:!tool && !!match && hits.length<=1};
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
    hits.length?S88L10n.t('ui-spl-editor-tab-value-tip', { value: String(hits.slice(0,5).join('   ')) }):match?S88L10n.t('ui-spl-editor-tab-for-match-tip', { match: String(match) }):A.lossIssue(key||'',word);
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
  const hint=n===undefined ? hits.length?S88L10n.t('ui-spl-editor-tab-value-tip', { value: String(hits.slice(0,5).join('   ')) }):A.durationError(m[1]) :
    name+'   '+(n?A.durationName(n)+'   '+n+(n===1?' step':' steps'):key);
  return {word,hits,match,hint};
}

/** @param {string} src @param {number} caret @param {SplEditorMode} mode */
function callHint(src,caret,mode) {
  const duration=mode==='script' && (lossArgument(src,caret) || durationArgument(src,caret));
  if (duration) return duration.hint;
  const op=mode==='script' && transitionArgument(src,caret);
  const parsed=A.splInspect(src,mode);
  if (op && (parsed.ok || parsed.continuation || (parsed.issue==='unknown-operation' &&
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
    if (parsed.ok || parsed.continuation || parsed.issue==='unclosed-text' ||
        (('completion' in tool && tool.completion) && parsed.issue==='knob-range') ||
        (('completion' in tool && tool.completion) && (parsed.issue==='unknown-tool' || parsed.issue==='unknown-knob' || !parsed.prog))) return tool.hint;
    return '';
  }
  const panel=mode==='script' && panelArgument(src.slice(0,caret));
  if (panel && (parsed.ok || parsed.continuation || parsed.issue==='unclosed-text')) return panel.hint;
  const key=mode==='script' && studioKey(src,caret);
  if (key && key.hint) return key.hint;
  const preset=mode==='script' && (!src[caret] || /["\n]/.test(src[caret])) && studioPreset(src,caret);
  if (preset) {
    const {field,word,hits,match,exact}=preset;
    if (exact) return exact.name+'   '+(exact.kit?exact.kit.slice(0,8).map(p=>p.name.replace(exact.name+' ','')).join('  '):exact.cat||S88L10n.t('ui-spl-editor-mono-voice-label'));
    if (match && (!hits.length || hits.length===1)) return S88L10n.t('ui-spl-editor-tab-for-match-tip', { match: String(match) });
    if (hits.length) return hits.slice(0,4).join('   ')+(hits.length>4?'   …':'');
    return S88L10n.t('ui-spl-editor-unknown-field-word-choose-a-factory-tip', { field: String(field), word: String(word), field2: String(field) });
  }
  const control=mode==='script' && studioArgument(src.slice(0,caret));
  if (control && (parsed.ok || parsed.continuation || parsed.issue==='unclosed-text')) {
    const {name,rule,word,choices}=control;
    if (rule.fn==='manglebutton' && choices.includes(word)) return word+'   '+C.tipOf('mangle.add',{type:word});
    if (name==='sliders' && choices.includes(word)) return S88L10n.t('ui-spl-editor-word-value-value2-yes-sketch-or-tip', { word: String(word), value: String(C.tipOf('patch.value',{key:word})), value2: (rule.fn==='takebar') ? 'yes' : 'no' });
    if (name==='pads' && choices.includes(word)) {
      const pad=A.studioPad(parsed,Number(word));
      if (pad) return S88L10n.t('ui-spl-editor-pad-word-name-tip', { word: String(word), name: String(pad.name) });
    }
    if (name==='parts') return S88L10n.t('ui-spl-editor-0-drums-1-and-2-mono-tip');
    if (name==='sends') return S88L10n.t('ui-spl-editor-0-delay-1-ensemble-2-reverb-tip');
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
      if (match) return S88L10n.t('ui-spl-editor-prefix-tab-for-name-match-tip', { prefix: String(prefix), name: String(name), match: String(match) });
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
    if (!scope.block) includeLibraries(scope,mode);
    let params=/** @type {string[]|undefined} */ (scope.block==='effect' ?
      scope.parameters[name] ?? window.S88Effect.signatures[name] : parsed.defs?.[name]?.ps ?? scope.parameters[name]);
    if (!params) {
      if (scope.funcs.includes(name)) return '';
      const libs=Object.keys(A.splLibraries).filter(k=>Object.hasOwn(A.splLibraries[k].funcs,name));
      return libs.length===1 ? S88L10n.t('ui-spl-editor-add-use-value-for-name-tip', { value: String(libs[0]), name: String(name) }) : '';
    }
    if (scope.block==='effect' && /^(low|high|band|all)pass$/.test(name) && /^\s*let\s+\w+\s*=/.test(head))
      params=['signal',...params];
    const sig=name+'('+params.join(', ')+')';
    if (!params.length) return sig;
    return arg<params.length ? (arg+1)+'/'+params.length+' '+params[arg]+'   '+sig : S88L10n.t('ui-spl-editor-too-many-arguments-sig-tip', { sig: String(sig) });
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
    return { word, hits, match, hint: match && hits.length <= 1 ? S88L10n.t('ui-spl-editor-tab-for-match-tip-2', { match: String(match) }) : (hits.length ? hits : choices).slice(0, 8).join('   ') };
  }
  const mp = /\bpart\s*\(\s*\w+\s*,\s*"[^"]*"\s*,\s*"([a-z0-9_.-]*)$/i.exec(before);
  if (mp) {
    const word = mp[1], hits = BUILT_PART_KINDS.filter(k => k.startsWith(word));
    const match = hits.length ? A.splCommonPrefix(hits) : P.nearby(word, BUILT_PART_KINDS);
    const tip = BUILT_PART_TIPS[match || word] || '';
    return { word, hits, match, hint: (match && hits.length <= 1 ? S88L10n.t('ui-spl-editor-quoted-match-tip', { match }) : (hits.length ? hits : BUILT_PART_KINDS).slice(0, 8).join('   ')) + (tip ? '   ' + tip : '') };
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
    const option=builtOrUseArgument(src,caret) || lossArgument(src,caret,true) || durationArgument(src,caret,true) || transitionArgument(src,caret) || studioKey(src,caret) || toolArgument(src,caret,true) || ((!src[caret] || /["\n]/.test(src[caret])) &&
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

})();
