// STELLATE 88 core: SPL's commands (docs/STELLATE88.md 53, roadmap 5): the script being written (U.spl.src), RUN (one
// undo step, whatever it ran), the output and the line that failed, and a command inserted by its id. The language
// is ui/os/core/spl.js (S88Spl); its editor is DESIGN's SCRIPT tool.
(function () {
'use strict';
const Host = window.S88Host;
const C = window.S88C, Doc = window.S88Doc, M = window.S88;
const A = window.S88App;
const U = window.S88State.U;
const P = window.S88Spl;

// What a person calls a thing that a command calls by another word. (one that no word leads to is left without a guess)
const MEANS = /** @type {Record<string, string>} */ (Object.assign(Object.create(null), { tempo: 'song.bpm', speed: 'song.bpm', volume: 'track.level', loudness: 'track.level', fader: 'track.level', gain: 'track.level',
  metre: 'song.meter', meter: 'song.meter', signature: 'song.meter', panning: 'track.pan', instrument: 'preset.load', preset: 'preset.load', patch: 'preset.load', synth: 'preset.load',
  notes: 'note.add', melody: 'phrase.put', phrase: 'phrase.put', chord: 'chord.add', chords: 'chord.add', reverb: 'insert.add', effect: 'insert.add', delay: 'insert.add', echo: 'insert.add', verse: 'section.add', chorus: 'section.add', bars: 'section.bars', record: 'transport.rec', drum: 'track.drums', drums: 'track.drums' }));
const VERBS = /^(set|get|put|add|new|make|create|change|do|to)$/;
/** the command one word is for: one that ends in it (level: track.level), the song's before a track's and so on */
const forWord = (/** @type {string} */ w) => {
  if (VERBS.test(w)) return '';
  for (const family of ['song', 'track', 'transport', 'pattern', 'section', 'note', 'phrase', 'chord']) if (host.has(family + '.' + w)) return family + '.' + w;
  return MEANS[w] && host.has(MEANS[w]) ? MEANS[w] : '';
};
/** the command that some words are for (tempo: song.bpm), or '' @param {string[]} words */
const meant = words => words.map(w => forWord(w.toLowerCase())).reverse().find(Boolean) || '';
/** a command for one there is not: its family's with nearly that name, what its words are for, or the nearest in letters @param {string} id */
const instead = id => {
  const all = C.all().map(c => c.id).filter(host.has), [family, ...rest] = id.split('.'), last = rest.join('.');
  const ours = all.filter(x => x.startsWith(family + '.')).map(x => x.slice(family.length + 1));
  const near = last && (ours.find(x => last.length > 2 && (x.startsWith(last) || last.startsWith(x))) || P.nearby(last, ours));
  if (near) return family + '.' + near;
  const put = VERBS.test(last) && ['add', 'put'].find(x => ours.includes(x)); if (put) return family + '.' + put;
  const by = meant([family, last]); if (by) return by;
  return ours.length ? '' : P.nearby(id, all);
};
// a choice by its name: VALUE="MIN" for a command that takes the choice's place in its list (chord.q ...),
// as its control would give it (C.act: the place, or the item's own value); a name it has not got, left for the check
/** @param {string} id @param {Record<string, any>} a */
const named = (id, a) => choice(id, noted(id, rows(id, a)));
// a note by its name where a command takes its number, c4 for 60, and a key, f# for 6. Which arguments those are, their own
// descriptions say (ui/os/app/args.js): a MIDI note, semitones above C. In a list, each note's.
const NOTE = /MIDI note|\{s, n, l, v|60 is C4|\{t, dur, pitch/, KEY = /semitones above C/;
/** @param {string} id @param {string} k */
const about = (id, k) => String(/** @type {any} */ (C.aboutArg(id, k))?.tip || '');
/** @param {string} id @param {Record<string, any>} a @returns {Record<string, any>} */
const noted = (id, a) => {
  const Ph = window.S88Phrase, to = (/** @type {any} */ v) => typeof v === 'string' ? Ph.pitch(v) ?? v : v, each = (/** @type {any} */ v) => Array.isArray(v) ? v.map(each) : v && typeof v === 'object' ? { ...v, ...('n' in v ? { n: to(v.n) } : {}), ...('pitch' in v ? { pitch: to(v.pitch) } : {}) } : to(v);
  let out = a; for (const k in a) { const v = a[k]; if (typeof v !== 'string' && !(v && typeof v === 'object')) continue; const type = String(C.get(id)?.args?.[k] || ''), tip = about(id, k); if (!tip || (typeof v === 'string' && /str/.test(type))) continue;
    const is = NOTE.test(tip) ? each(v) : KEY.test(tip) && typeof v === 'string' && /^[a-g][#b♯♭]?$/i.test(v.trim()) ? /** @type {number} */ (Ph.pitch(v.trim() + '4')) % 12 : v; if (is !== v) out = { ...out, [k]: is }; }
  return out;
};
/** a word where a note belongs, and what would have done @param {string} id @param {Record<string, any>} a @returns {string[]} */
const noNote = (id, a) => Object.keys(a).filter(k => typeof a[k] === 'string' && !/str|any/.test(String(C.get(id)?.args?.[k] || 'any')) && (NOTE.test(about(id, k)) || KEY.test(about(id, k)))).map(k => C.wordOf(id, k) + ' is ' + JSON.stringify(a[k]) + (KEY.test(about(id, k)) ? ', no key. A letter a to g, with # or b after it: "f#"' : ', no note. A letter a to g, # or b, and the octave: "c4" is the middle c, 60'));
/** the notes in rows, [start, note, length] @param {string} id @param {Record<string, any>} a */
const rows = (id, a) => {
  if ((id === 'note.add' || id === 'notes.put') && Array.isArray(a.notes)) { const t = M.song.tracks[U.track]; return { ...a, notes: P.notesOf(a.notes, t?.mode === 3 ? (t.kit || []).map(p => p.name) : null) }; }
  return a;
};
/** @param {string} id @param {Record<string, any>} a */
const choice = (id, a) => {
  if (typeof a.value !== 'string') return a;
  const times=A.durationWords.get(id);
  if (times) {
    const key=a.value.trim().toLowerCase();
    return Object.hasOwn(times,key)?{...a,value:times[key]}:a;
  }
  const c = /** @type {any} */ (C.get(id)); if (!c || (c.value && (c.value.unshow || !c.value.choices))) return a;
  let opts = null; try { opts = c.value && c.value.choices ? c.value.choices(C.ctx(), a) : c.opts ? c.opts(C.ctx(), a) : null; } catch (e) { opts = null; }
  if (!Array.isArray(opts)) return a;
  const want = a.value.trim().toUpperCase(), nm = (/** @type {any} */ o) => String(o && typeof o === 'object' ? (o.label != null ? o.label : o.name) : o).toUpperCase();
  const i = opts.findIndex(o => nm(o) === want); if (i < 0) return a;
  const o = opts[i]; return Object.assign({}, a, { value: !c.value && o && typeof o === 'object' && 'value' in o ? o.value : i });
};
// A value command takes what its place in the song holds. A word for a number was refused by the song with no reason a
// script could show: say it here, with the numbers it takes.
/** @param {string} id @param {Record<string, any>} a @returns {string[]} */
const notNumber = (id, a) => {
  const c = C.get(id);
  if (!c?.value || c.value.map || c.value.choices || typeof a.value !== 'string') return [];
  if (typeof C.getValue(id, a) !== 'number') return [];
  const { min, max } = C.range(id, a), reach = min == null || max == null ? '' : ' from ' + min + ' to ' + max;
  return [id + ': value is ' + JSON.stringify(a.value) + ', not a number' + reach];
};
// the host the language is given: the commands as the page runs them (confirmed: the script is the answer), the song
/** @type {ReturnType<S88SplApi['commandCheck']> | null} */ let checked = null;
/** @type {Parameters<S88SplApi['run']>[1]} */
const host = {
  song: () => M.song,
  meant,
  /** what a command is given with no name before it, and how to write it @param {string} id @param {string} said */
  unnamed: (id, said) => {
    const args = A.splArgs(id), one = args.find(([k]) => k === 'value') || args.find(([, type]) => !type.endsWith('?')) || args[0];
    return one ? id + ' is given its ' + one[0] + ' by name: ' + id + ' ' + one[0] + '=' + said : id + ' takes nothing';
  },
  suggest: instead,
  has: id => !!C.get(id) && !/^(spl\.|menu\.|help\.|console\.)/.test(id), // (not SPL's own, a menu's or the manual's)
  inspect: (id, keys) => (checked ||= P.commandCheck(id => host.has(id) ? A.splArgs(id).map(([word]) => word) : null, () => A.splCommands()))(id, keys),
  args: C.given,
  check: (id, args) => {
    if (id==='loss.set' && typeof args.key==='string') {
      const error=A.lossIssue(args.key,args.value);
      if (error) return [error];
    }
    /** @type {any} */ let values; try { values=named(id,args); } catch (e) { return [/** @type {Error} */ (e).message]; }
    if (typeof values.value==='string' && A.durationWords.has(id)) return [A.durationError(id)];
    const bad=C.sayArgs(id,values), none=bad.length ? noNote(id,values) : [];
    if (bad.length) return none.length ? none : bad;
    const word=notNumber(id,values), far=word.length ? '' : C.pastRange(id,values);
    return far ? [far] : word;
  },
  exec: (id, args, o) => C.exec(id, named(id, args), { confirmed: true, ...o }),
  // (the graph first: that there is no track 9 says more than that a track must be chosen)
  whyNot: (id, args) => {
    const a=named(id,args), far=C.outOfReach(id,a) || C.whyNot(id,a);
    if (far) return far;
    const choices=typeof a.value==='string' && C.argsOf(id,a).find(x=>x.name==='value')?.choices;
    if (!choices || !choices.length) return '';
    const labels=choices.map((/** @type {any} */ x)=>String(x?.label ?? x)), hint=P.nearby(a.value,labels);
    return 'value is '+JSON.stringify(a.value)+'. '+(hint ? 'Did you mean '+JSON.stringify(hint)+'?' : 'It is one of '+labels.slice(0,12).join(', ')+(labels.length>12 ? ' and '+(labels.length-12)+' more' : ''));
  },
  // where the machine is: what a script may ask of the screen (the chosen track, its pattern, the page, the operator)
  here: () => { return { values:{},
    get notes() { return C.front().notes; },
    // Document identities follow a track through a move, unlike its subscript.
    get trackIds() { return Doc.whos().map(t => t.id); },
    get tracks() {
      // Only unambiguous names can stand for a track in a script.
      const names = M.song.tracks.map(t => t.name);
      return Object.fromEntries(names.flatMap((n, i) =>
        names.indexOf(n) === names.lastIndexOf(n) ? [[n, i]] : []));
    },
    get detected() { return A.detected || {}; },
    get takes() { return M.takes.map(({id,name,rate,frames})=>({id,name,rate,frames})); },
    get comps() { return M.song.tracks.map(t=>(t.comps||[]).map(x=>x.id)); },
    get tapeTimes() {return {...A.tapeTimes};},
    get tools() {
      return Object.fromEntries(A.STUDIOS.flatMap(c=>c.tools.map(f=>[f.name,{knobs:f.knobs,defaults:f.defaults,controls:A.studioControlsOf(f)}])));
    },
    get comp() { return C.front().comp || ''; },
    get clip() {
      const f = C.front();
      return U.page !== 'vid' && M.song.tracks[f.track]?.mode === 4 && f.clip != null ? f.clip : A.vid.clipValues(M.song);
    },
    section: U.arrange.at | 0, track: U.track, pattern: A.patternIndex(U.track), pad: U.pad | 0, page: U.page, op: U.op }; },
  libs: async () => Object.keys(JSON.parse(await window.S88L.fetchText('docs/libraries.json') || '{}')),
  lib: async name => {
    // Import a factory effect as a function, retaining the original block for editing.
    // Restrict the generated identifier to factory filenames we actually ship.
    const fx = /^fx-([a-z][a-z0-9]*)$/.exec(name);
    if (fx && SHIPPED.some(k => k.kind === 'effects' && k.files.includes(fx[1]))) {
      const text = await window.S88L.fetchText('spl/effects/' + fx[1] + '.spl');
      if (typeof text !== 'string') return null;
      return 'def fx_' + fx[1] + '()\n' + text + '\nend\n';
    }
    const text = await window.S88L.fetchText('spl/libraries/' + name + '.spl');
    return typeof text === 'string' ? text : null;
  },
};
A.splHost = host; // (the headless scripts' spl lines: src/machine/main.cpp)
// A standalone move may compute its parts. Preserve that script with the
// section, but never attach an entire song generator to one of its moves.
A.transitionScript = p => {
  if (!p.ok || !p.prog?.length) return false;
  const last = p.prog[p.prog.length-1], k = last.args?.section;
  return last.id === 'section.transition' && !!last.args.steps && k?.here && k.path.join('.') === 'section' &&
    !p.prog.slice(0,-1).some(s => s.cmd) && !Object.values(p.defs || {}).some(d => d.cmd);
};
// Compare both versions from the same bar, including the recording bar for
// SPLICER. The draft runs against a copy and has no editing commands.
A.listenTransition = async draft => {
  const src = U.spl.src, k = U.arrange.at | 0, section = M.song.sections[k];
  const parsed = P.parse(src);
  if (!section || !A.transitionScript(parsed)) return;
  const issue=P.transitionIssue(parsed,M.TX_OPS,M.TRANSITIONS);
  if (draft && issue) { Host.say('Line '+issue.line+'. '+issue.error); return; }
  const found = /** @type {SplTransition[]} */ ([]);
  const literal = P.transition(parsed);
  if (draft) {
    if (literal) found.push(literal);
    else {
      const snapshot = JSON.parse(JSON.stringify(M.song));
      const result = await P.run(src, { ...host, song: () => snapshot, here: () => ({...host.here?.(),section:k}),
        has: id => id === 'section.transition',
        exec: (id,a) => {
          if (id !== 'section.transition' || a.k !== k || found.length || !C.when(id,a)) return false;
          found.push({mode:a.mode,steps:a.steps.map((/** @type {{op:string,parts:number}} */ s) => ({op:s.op,parts:s.parts}))});
          return true;
        } });
      if (!result.ok || !found.length) { Host.say(result.error || 'No transition to hear'); return; }
    }
    if (src !== U.spl.src || k !== U.arrange.at || section !== M.song.sections[k]) return;
    if (!C.when('section.transition',{...found[0],k})) { Host.say('Check the transition steps and parts.'); return; }
  }
  const {cue:bar,span,where}=A.transitionWindow(k,undefined,found[0]?.steps[0].op);
  if (!span) { Host.say(where); return; }
  A.transport({type:'LOCATE',bar,preview:found[0]?.steps});
  Host.say((draft ? 'Draft' : 'Song') + ' from bar ' + (bar+1));
};

// Offer USE only for the actual design this source just built. Editing the
// text, undoing Run or selecting a different program invalidates the link.
/** @type {{src: string, program: MicroProg} | null} */
let built = null;
A.splBuilt = () => built && U.spl.ran && !U.spl.err && built.src === U.spl.src &&
  A.designProg(M.song) === built.program ? built.program : null;

// A standalone effect can be compiled without running any other SPL.
// Keep its test signal and delay memory off the song's audio path.
let effectSrc='', effectPlan=/** @type {S88EffectRead|null} */ (null);
let effect=/** @type {EffectDraft|null} */ (null);
// The text field owns uncommitted changes. Keep its audition separate so
// Escape restores the previous controls and Apply only sees committed text.
let typing=/** @type {EffectDraft|null} */ (null);
A.effectPlan=src=>{
  if (src===effectSrc) return effectPlan;
  effectSrc=src; effectPlan=null;
  if (/^\s*effect\s+\S/m.test(src)) {
    try { effectPlan=window.S88Effect.from(src,true); }
    catch { /* The source editor reports syntax errors. */ }
  }
  return effectPlan;
};
A.effectDraft=()=>effect && effect.src===U.spl.src && effect.base===M.song ? effect : null;
// The Design editor and Script may hold entirely different work.
let bench=/** @type {EffectDraft|null} */ (null);
A.designPreview=(p,src)=>{
  if (bench?.design===p && bench.src===src && bench.bpm===(M.song.bpm||120)) return bench;
  const read=A.effectPlan(src);
  if (!read) return test.loop && bench?.design===p ? bench : null;
  const same=bench?.design===p;
  previewEffect(same?{hit:bench?.hit}:{},p,src);
  return bench;
};
A.scriptAudition=src=>{
  const saved=A.effectDraft();
  if (!test.loop || !saved || src===saved.src) {typing=null;return null;}
  if (typing?.src!==src && A.effectPlan(src)) previewEffect({},undefined,src,true);
  return typing || saved;
};
const testRate=32000;
let session=0;
const test=/** @type {S88AppApi['testSound']} */ (A.testSound={
  draft:null,voice:null,loop:false,sweep:false,sweepHz:40,dry:false,key:null,
  stop(){session++; typing=null; test.plot=undefined; test.loop=test.sweep=test.dry=false; test.key=null;}
});
// Audition the exact printed cycle without installing an operator. Remove
// DC and harmonics above Nyquist before transposing the table.
const cycleFft=()=>window.S88MicroFrame.makeFft(window.S88Micro.VOICE_PTS);
/** @type {ReturnType<typeof cycleFft>|undefined} */ let voiceFft;
function startVoiceTest() {
  const id=++session, slot=U.design.prog, tool=U.design.tool, source=test.voice;
  const hz=440*2**(((test.key??60)-69)/12);
  const fft=voiceFft??=cycleFft(), n=fft.n;
  const re=new Float64Array(n), im=new Float64Array(n);
  let phase=0, age=0;
  /** @type {MicroProg|undefined} */ let prior;
  const ok=window.S88L.streamTest(size=>{
    if (session!==id) return null;
    const v=test.voice;
    if (!v || (tool===SCRIPT && v!==source) || slot!==U.design.prog || tool!==U.design.tool || U.page!=='design' || Host.hidden() ||
        (!test.loop && age>=testRate)) {test.stop();return null;}
    if (prior!==v.program) {
      prior=v.program;
      re.set(A.voiceCycle(v)); im.fill(0);
      fft.run(re,im,false);
      const end=Math.min(n/2,Math.ceil(testRate/(2*hz)));
      re[0]=im[0]=0;
      re.fill(0,end,n-end+1); im.fill(0,end,n-end+1);
      fft.run(re,im,true);
    }
    const out=new Float32Array(size);
    for (let i=0;i<size;i++,age++) {
      const j=Math.floor(phase), mix=phase-j;
      const value=re[j]*(1-mix)+re[(j+1)%n]*mix;
      out[i]=value/n*.22*Math.min(1,age/128,test.loop?1:Math.max(0,testRate-age)/1024);
      phase=(phase+n*hz/testRate)%n;
    }
    return [out,out];
  },testRate);
  if (!ok) {test.stop();Host.say('Audio preview unavailable.');}
}
// Knobs and comments leave the chip's memory intact. A line length or
// initial state can change the sound without changing any instructions.
/** @param {MicroProg} p */
const circuit=p=>JSON.stringify([p.code,p.init,p.lines,p.automation,p.late]);
// Play a pitched exciter or retune the string's declared MIDI control.
function startTest() {
  const first=test.draft;
  if (!first) return;
  test.plot=undefined;
  const id=++session;
  let dsp=window.S88Micro.machine(first.read.prog,testRate);
  if (!dsp.ok) { test.stop(); return; }
  let previousValues=first.values;
  let phase=0, pos=0, elapsed=0, step=0, peak=1, read=first.read;
  let analysis=/** @type {Float32Array[]|null} */ (null), cursor=0;
  const ok=window.S88L.streamTest(size=>{
    const d=test.draft;
    if (id!==session) return null;
    if (!d || d.design!==first.design ||
        U.page!=='design' || Host.hidden() ||
        (!test.loop && elapsed>=first.dry.length)) {test.stop();return null;}
    let prior=null;
    if (d.read!==read) {
      if (circuit(read.prog)!==circuit(d.read.prog)) {
        if (!test.loop) {test.stop();return null;}
        prior=dsp;
        dsp=window.S88Micro.machine(d.read.prog,testRate);
        if (!dsp.ok) {test.stop();return null;}
      }
      const a=read.face, b=d.read.face;
      if (prior || a.spectrumHz!==b.spectrumHz || a.partialKnob!==b.partialKnob || a.wave!==b.wave || a.scopeMs!==b.scopeMs) {
        test.plot=undefined;
        analysis=null; cursor=0;
      } else if (test.plot) test.plot.read=d.read;
      read=d.read;
    }
    const face=read.face, pitch=face.controls.findIndex(c=>c.unit==='MIDI');
    const bins=face.spectrumHz?2048:face.partialKnob!=null?16384:0;
    const input=new Float32Array(size), values=d.values.slice();
    const key=test.key;
    const freq=key==null?125:440*2**((key-69)/12);
    const note=key??d.note??-1;
    const span=Math.round(d.samplesPerBeat*2);
    const hit=d.hit && !test.sweep;
    const target=pitch<0?null:d.read.face.controls[pitch];
    if (target && key!=null) {
      const n=P.knobValue(target,Host.clamp(key,target.low,target.high)+'MIDI').value;
      if (n!=null) values[pitch]=n;
    }
    for (let i=0;i<size;i++) {
      const hz=test.sweep?40*2**(8*(1-Math.abs(2*pos/(4*span)-1))):freq;
      if (i===0 && test.sweep) test.sweepHz=Math.round(hz);
      // A sine isolates a single frequency. A saw would fold its upper harmonics
      // back through the passband and mask the filter's rejection.
      const tone=test.sweep?Math.sin(2*Math.PI*phase):2*phase-1;
      const age=test.loop?pos%span:elapsed+i;
      input[i]=!hit?tone:key!=null && !target?tone*Math.exp(-age/660):d.dry[age]||0;
      phase=(phase+hz/testRate)%1;
      pos=(pos+1)%(4*span);
    }
    dsp.setTrack(note,true);
    const gate=(note!==-1 || d.note==null) && elapsed%span<span*(d.hold??100)/100;
    dsp.note(+gate,(d.velocity??100)/127);
    dsp.setSide(d.side?Float32Array.from(input,(_,i)=>d.side?.[(elapsed+i)%d.side.length]||0):null);
    const inc=d.bpm/(15*testRate);
    const {L,R}=dsp.run(input,input,values,d.bpm,4*((d.read.face.startBeat??1)-1)+step,inc);
    // Blend four milliseconds of the previous chip into the replacement.
    // The exciter, tempo and Web Audio queue keep running across edits.
    if (prior && elapsed) {
      const n=Math.min(128,size), head=input.subarray(0,n);
      const prev=prior.run(head,head,previousValues,d.bpm,4*((d.read.face.startBeat??1)-1)+step,inc);
      for (let i=0;i<n;i++) {
        const t=(i+1)/n;
        L[i]=prev.L[i]*(1-t)+L[i]*t;
        R[i]=prev.R[i]*(1-t)+R[i]*t;
      }
    }
    previousValues=values;
    step+=inc*size;
    if (d.read.face.wave && d.scopeSamples<=size) {
      test.plot={read,dry:input,wet:[L.slice(),R.slice()],peak};
    } else if (face.wave) {
      // A long scope straddles audio blocks. Retain the tail in display
      // buffers only. The playback buffers get gain and fade below.
      const count=d.scopeSamples;
      if (analysis?.[0].length!==count || analysis.length!==3)
        analysis=Array.from({length:3},()=>new Float32Array(count));
      const channels=[input,L,R];
      for (let ch=0;ch<3;ch++) {
        analysis[ch].copyWithin(0,size);
        analysis[ch].set(channels[ch],count-size);
      }
      test.plot={read,dry:analysis[0],wet:[analysis[1],analysis[2]],peak};
    } else if (bins) {
      analysis??=[new Float32Array(bins),new Float32Array(bins)];
      for (let i=0;i<size;) {
        const n=Math.min(size-i,bins-cursor);
        analysis[0].set(L.subarray(i,i+n),cursor);
        analysis[1].set(R.subarray(i,i+n),cursor);
        cursor+=n; i+=n;
        if (cursor===bins) {
          test.plot={read,spectrum:previewSpectrum({...d,values,wet:analysis})};
          cursor=0;
        }
      }
    }
    const out=test.dry?[input,input.slice()]:[L,R];
    for (let i=0;i<size;i++) {
      peak=Math.max(1,peak*.99995,Math.abs(out[0][i]),Math.abs(out[1][i]));
      if (!Number.isFinite(peak)) {test.stop();return null;}
      const gain=.22/peak*Math.min(1,(elapsed+i)/128,test.loop?1:Math.max(0,first.dry.length-elapsed-i)/256);
      out[0][i]*=gain;out[1][i]*=gain;
    }
    elapsed+=size;
    return out;
  },testRate);
  if (!ok) {test.stop();Host.say('Audio preview unavailable.');}
}
Doc.listeners.push((why,ops)=>{
  if (why==='load' || ops.some(op=>!op.path.length)) {bench=null;test.stop();}
  if (!effect) return;
  if (why==='load' || ops.some(op=>!op.path.length)) { effect=null; return; }
  effect.base=M.song;
  if (effect.bpm===M.song.bpm) return;
  const bpm=M.song.bpm || 120;
  const d=effect={...effect,...testBuffers(effect.read,bpm,effect.hit,!!effect.side,effect),
    wet:undefined,wave:undefined,peak:undefined,spectrum:undefined,error:undefined,bandPreview:undefined,bandMeter:undefined,heardBand:undefined};
  setTimeout(()=>renderEffect(d),60);
});
/** @param {boolean} hit */
// ---- HEAR on DESIGN: a patched design heard as it stands, with no track (the cables' way: change a range, hear it).
// A VOICE runs LIVE as the engine runs it (section 52): its program a sample at a time, the note's phase in, the
// machine's rate the samples a cycle, the key held a second and let go. A MUSIC EFFECT runs over the test buzz. The
// render is offline and quick (a rack voice's 1.6 s in some 20 ms), then played; HEAR AS I TURN plays it again after
// each knob turned or cable moved.
/** @type {{ peak: number, length: number, prog: string } | null} */
let designHeard=null;
A.designHeard=()=>designHeard;
/** @param {MicroProg} p @param {number} n */
function renderDesign(p,n) {
  const rate=testRate, length=Math.round(rate*1.6), kn=(p.defaults||[0,50,50,50]).slice();
  if (p.tool==='VOICE') {
    if (!p.wave) return null;
    const hz=440*Math.pow(2,(n-69)/12), spc=rate/hz, rel=Math.round(rate*1.0), CH=64;
    const m=window.S88Micro.machine(p.wave,spc,{gate:1,vel:0.8,voice:1}), out=new Float32Array(length), ph=new Float64Array(CH);
    let at=0;
    for (let i=0;i<length;i+=CH) {
      if (i===rel) m.note(0,0.8);
      for (let j=0;j<CH;j++) { ph[j]=at; at+=1/spc; if (at>=1) at-=1; }
      const r=m.run(ph,ph,kn,M.song.bpm||120,0,0); for (let j=0;j<CH && i+j<length;j++) out[i+j]=r.L[j];
    }
    return [out,out];
  }
  if (!p.code?.length) return null;
  const dry=testSignal(false,length), m=window.S88Micro.machine(p,rate,{note:n,gate:1,vel:0.8});
  if (!m.ok) return null;
  const bpm=M.song.bpm||120, inc=bpm/(15*rate), L=new Float32Array(length), R=new Float32Array(length);
  for (let i=0;i<length;i+=1024) { const part=dry.subarray(i,Math.min(length,i+1024)), r=m.run(part,part,kn,bpm,inc*i,inc); L.set(r.L.subarray?r.L.subarray(0,part.length):r.L.slice(0,part.length),i); R.set(r.R.subarray?r.R.subarray(0,part.length):r.R.slice(0,part.length),i); }
  return [L,R];
}
/** HEAR: the design open on DESIGN, rendered and played @param {number} [note] */
function hearDesign(note) {
  const p=M.song.micro?.[U.design.prog]; if (!p) return;
  const n=Number.isInteger(note) ? Math.max(24,Math.min(96,/** @type {number} */ (note))) : U.design.hearNote|0 || 48;
  U.design.hearNote=n;
  const out=renderDesign(p,n);
  if (!out) { designHeard=null; Host.say(p.error ? 'CHECK THE DESIGN: '+p.error : 'NOTHING TO HEAR IN '+p.name); return; }
  let peak=0; for (const ch of out) for (const v of ch) peak=Math.max(peak,Math.abs(v));
  designHeard={peak,length:out[0].length,prog:p.name};
  if (!(peak>1e-4) || !Number.isFinite(peak)) { Host.say(Number.isFinite(peak) ? 'SILENT: IS ANYTHING PATCHED INTO THE OUTPUT?' : 'CHECK THE OUTPUT LEVEL'); return; }
  const g=Math.min(1,0.3/peak), faded=out.map(ch=>ch.map((v,i)=>v*g*Math.min(1,i/64,(ch.length-1-i)/512)));
  window.S88L.playBuffer(faded,testRate);
}
let hearAgain=0;
C.watchers.push((/** @type {string} */ id)=>{
  if (!U.design.hear || !/^design\.(param|wire|unwire|knob|value)$/.test(id)) return;
  clearTimeout(hearAgain); hearAgain=setTimeout(()=>hearDesign(),180); // (a drag's last value heard, not every step of it)
});
function testSignal(hit, length, offset=0) {
  const data=new Float32Array(length);
  let seed=88;
  for (let i=0;i<data.length-offset;i++) {
    seed=Math.imul(seed,1664525)+1013904223|0;
    data[i+offset]=hit ? (seed/2147483648)*Math.exp(-i/660) : (i%256/128-1)*Math.min(1,i/200,(data.length-1-i)/600);
  }
  return data;
}
// Keep a full bar in view for clocked effects, even after a tempo edit.
/** @param {S88EffectRead} read @param {number} bpm @param {boolean} hit
 * @param {boolean} connected @param {EffectDraft|null} prior */
function testBuffers(read,bpm,hit,connected,prior) {
  const samplesPerBeat=60*testRate/bpm;
  const clock=read.prog.code?.some(c=>c[0]==='BCLOCK') || /\bsyncPhase\s*\(/.test(read.prog.spl||'');
  const beats=read.face.beats ?? (clock ? 4 : 0);
  const length=beats ? Math.round(beats*samplesPerBeat) : testRate*(hit?2.5:1.5);
  const dry=prior && prior.hit===hit && prior.dry.length===length ? prior.dry : testSignal(hit,length);
  const side=!window.S88Micro.readsSide(read.prog) ? undefined : !connected ? null :
    prior?.side?.length===length ? prior.side : testSignal(true,length,Math.min(testRate/2,Math.floor(length/2)));
  // Zoom only the drawing. The ear still gets the complete tail.
  const scopeSamples=read.face.scopeMs ? Math.min(length,Math.round(testRate*read.face.scopeMs/1000)) : length;
  return {bpm,samplesPerBeat,scopeSamples,scopeMs:read.face.scopeMs && Math.round(1000*scopeSamples/testRate),hit,dry,side};
}
/** @param {EffectDraft} d */
function previewSpectrum(d) {
  const {partialKnob:k,spectrumHz:range}=d.read.face;
  if (!d.wet || (k==null && !range)) return;
  // Five equal divisions for frequency, one per harmonic for partials.
  let hz=(range || 0)/5;
  if (k!=null) {
    const c=d.read.face.controls[k], pitch=P.controlNumber(c,d.values[k]/100);
    hz=c.unit==='MIDI'?440*Math.pow(2,(pitch-69)/12):pitch;
  }
  const n=range?2048:16384, binHz=testRate/n;
  const limit=range?5:Math.min(10.5,testRate/(2*hz));
  const levels=new Float32Array(Math.floor(hz*limit/binHz)+1);
  const re=new Float64Array(n), im=new Float64Array(n);
  const fft=previewFfts.get(n) || window.S88MicroFrame.makeFft(n);
  previewFfts.set(n,fft);
  let peak=0;
  for (const channel of d.wet) {
    const len=Math.min(n,channel.length);
    for (let i=0;i<len;i++) re[i]=channel[i]*(0.5-0.5*Math.cos(2*Math.PI*i/len));
    re.fill(0,len); im.fill(0);
    fft.run(re,im,false);
    for (let i=1;i<levels.length;i++) {
      levels[i]=Math.max(levels[i],Math.hypot(re[i],im[i]));
      peak=Math.max(peak,levels[i]);
    }
  }
  // A relative 60 dB scale keeps faint overtones visible.
  if (peak>0) for (let i=1;i<levels.length;i++) levels[i]=Math.max(0,1+Math.log10(levels[i]/peak)/3);
  return {hz,binHz,levels,limit};
}
/** @type {Map<number,ReturnType<S88MicroFrameApi['makeFft']>>} */ const previewFfts=new Map();
/** @param {EffectDraft} d */
function renderEffect(d) {
  const current=()=>d===typing || (d.design?bench:A.effectDraft())===d;
  if (!current()) return;
  const silent=d.note===-1;
  const release=silent ? 0 : Math.round(d.dry.length*(d.hold??100)/100);
  const velocity=silent ? 0 : Math.fround((d.velocity??100)/127);
  const bandMeter=d.read.face.bands ? d.bandMeter=[[],[]] : undefined;
  // A one-second excerpt caps storage at 8 MB for 32 stereo lanes,
  // even when a slow tempo stretches the full preview over several seconds.
  const bandPreview=bandMeter ? d.bandPreview={length:Math.min(testRate,d.dry.length),lanes:[]} : undefined;
  // Use native C++/WASM microRun when available to render the audition.
  if ((d.read.prog.cost??0)>400 && !bandMeter && !d.side && d.note==null && window.S88L?.api) {
    const dryArr=Array.from(d.dry);
    window.S88L.api('microRun',d.read.prog,dryArr,dryArr,d.values,testRate).then(res=>{
      if (!current()) return;
      if (Array.isArray(res) && res.length===2 && res[0]?.length===d.dry.length) {
        const L=Float32Array.from(res[0]), R=Float32Array.from(res[1]);
        let pk=0;
        for (let j=0;j<L.length;j++) pk=Math.max(pk,Math.abs(L[j]),Math.abs(R[j]));
        if (Number.isFinite(pk)) {
          d.wet=[L,R]; d.peak=pk;
          if (d.read.face.wave) d.wave=[L,R];
          d.spectrum=previewSpectrum(d);
          return;
        }
      }
      runJsFallback();
    }).catch(()=>runJsFallback());
    return;
  }
  runJsFallback();
  function runJsFallback() {
  if (!current()) return;
  const dsp=window.S88Micro.machine(d.read.prog,testRate,{bandMeter,bandPreview,note:d.note,gate:+(release>0),vel:velocity});
  if (!dsp.ok) { d.error='The DSP could not load this program.'; return; }
  const bpm=d.bpm, inc=bpm/(15*testRate);
  const left=new Float32Array(d.dry.length), right=new Float32Array(left.length);
  let i=0, peak=0, liveSize=256;
  // Yield between blocks. A newer knob movement retires the old render.
  function block() {
    if (!current()) return;
    // Split at the simulated key release, even within a render block.
    if (i===release) dsp.note(0,velocity);
    // Leave time for the live audition while preparing the offline comparison.
    // A knob can replace the draft before the next screen refresh.
    const playing=test.loop;
    const start=playing ? performance.now() : 0;
    const size=playing ? liveSize : (d.read.prog.cost??0)>400 ? 1024 : 4096;
    const part=d.dry.subarray(i,Math.min(i+size,i<release?release:d.dry.length));
    if (d.side) dsp.setSide(d.side.subarray(i,i+part.length));
    const {L,R}=dsp.run(part,part,d.values,bpm,4*((d.read.face.startBeat??1)-1)+inc*i,inc);
    for (let j=0;j<part.length;j++) peak=Math.max(peak,Math.abs(L[j]),Math.abs(R[j]));
    if (!Number.isFinite(peak)) { d.error='Check the output level.'; return; }
    left.set(L,i); right.set(R,i);
    i+=part.length;
    if (i-part.length<d.scopeSamples && d.read.face.wave && i>=d.scopeSamples) {
      d.wave=[left,right]; d.peak=peak;
    }
    if (i<left.length) {
      // Scale up cheap block programs without stealing a frame from a
      // running feedback loop. Keep chunk boundaries aligned to the chip.
      const ms=playing ? performance.now()-start : 0;
      if (playing && part.length===size) {
        if (ms<1) liveSize=Math.min(4096,2*size);
        if (ms>4) liveSize=Math.max(256,size/2);
      }
      setTimeout(block,playing ? Math.min(24,ms*5) : 0);
    } else { d.wet=[left,right]; d.peak=peak; d.spectrum=previewSpectrum(d); }
  }
  block();
  }
}
/** @param {CommandArgs} a @param {MicroProg} [design] @param {string} [src] */
function previewEffect(a,design,src=U.spl.src,editing=false) {
  const prior=design?(bench?.design===design?bench:null):A.effectDraft(), read=A.effectPlan(src);
  if (!read) return;
  if (a.source!=null) { if (prior) prior.source=a.source; return; }
  if (a.dry!=null || a.band!=null) {
    if (!prior) return;
    if (prior===test.draft) {
      if (test.loop && a.dry!=null) {test.dry=a.dry;return;}
      test.stop();
    }
    let signal=a.dry ? [prior.dry,prior.dry] : prior.wet;
    let gain=0.28/Math.max(1,a.dry?1:prior.peak||0);
    if (a.band!=null) {
      const lane=prior.bandPreview?.lanes[a.band];
      if (!Number.isInteger(a.band) || !lane || !prior.wet) return;
      signal=[lane.left,lane.right];
      // Bring a quiet band into earshot without changing its stereo balance.
      let peak=0;
      for (const ch of signal) for (const v of ch) peak=Math.max(peak,Math.abs(v));
      if (!Number.isFinite(peak)) return;
      gain=0.18/Math.max(0.00001,peak);
    }
    if (!signal) return;
    prior.heardBand=a.band;
    const out=signal.map(ch=>ch.map((v,i)=>v*gain*Math.min(1,i/32,(ch.length-1-i)/256)));
    if (!window.S88L.playBuffer(out,testRate)) Host.say('Use this effect on a track to hear it here.');
    return;
  }
  const dual=window.S88Micro.readsSide(read.prog);
  if (a.side!=null && !dual) return;
  const inputs=new Set(read.prog.code?.filter(c=>c[0]==='KNOTE').map(c=>c[4]));
  if (a.note!=null && (!inputs.has(2) || !Number.isInteger(a.note) || a.note< -1 || a.note>127)) return;
  if (a.hold!=null && (!inputs.has(0) || !Number.isInteger(a.hold) || a.hold<0 || a.hold>100)) return;
  if (a.velocity!=null && (!inputs.has(1) || !Number.isInteger(a.velocity) || a.velocity<1 || a.velocity>127)) return;
  const edit=editing || a.k!=null || a.hit!=null || a.side!=null || a.note!=null || a.hold!=null || a.velocity!=null;
  const note=inputs.has(2) ? a.note ?? (edit ? prior?.note : inputs.size>1 ? 60 : -1) : undefined;
  const hold=inputs.has(0) ? a.hold ?? (edit ? prior?.hold : 50) : undefined;
  const velocity=inputs.has(1) ? a.velocity ?? (edit ? prior?.velocity : 100) : undefined;
  if (edit && !prior) return;
  const values=(edit && prior && prior.src===src ? prior.values : read.prog.defaults || []).slice();
  if (editing && prior) {
    // Carry a slider adjustment by name unless its declared default changed.
    read.knobs.forEach((name,i)=>{
      const k=prior.read.knobs.indexOf(name);
      if (k>=0 && prior.read.prog.defaults?.[k]===values[i]) values[i]=prior.values[k];
    });
  }
  if (a.k!=null) {
    if (!Number.isInteger(a.k) || !read.face.controls[a.k] || !Number.isInteger(a.value) || a.value<0 || a.value>100) return;
    if (prior===test.draft && read.face.controls[a.k].unit==='MIDI') test.key=null;
    values[a.k]=a.value;
  }
  if (prior===test.draft && a.hit!=null) test.sweep=false;
  const hit=a.hit ?? (edit ? prior?.hit : read.face.signal==='hit');
  const bpm=M.song.bpm || 120;
  const connected=a.side ?? (!edit || !!prior?.side);
  const d={...testBuffers(read,bpm,!!hit,connected,prior),src,design,base:M.song,read,values,
    source:prior?.source||false,scroll:prior?.scroll||0,note,hold,velocity};
  if (design) {
    if (a.k!=null) {
      const text=effectText(d);
      if (text.length>20000) return;
      C.exec('design.textDraft',{value:text});
      d.src=text;
    }
    bench=d;
  } else if (editing) typing=d;
  else effect=d;
  // Short oscilloscopes can draw from the first block during the drag.
  // Coalesce the longer renders until the pointer settles.
  const quick=read.face.wave && d.scopeSamples<=4096;
  setTimeout(()=>renderEffect(d),editing?120:a.k==null || quick?0:40);
}
// Only the compiler's knob declaration lines may change. Keep comments,
// spacing, implicit defaults and the author's signal code intact.
/** @param {EffectDraft} d */
function effectText(d) {
  const lines=d.src.split('\n');
  d.read.knobLines.forEach((line,k)=>{
    if (d.values[k]===d.read.prog.defaults?.[k]) return;
    lines[line-1]=lines[line-1].replace(/^(\s*knob\s+\w+)(?:(\s*=\s*)[-+.\de]+)?/i,
      (_,name,eq)=>name+(eq || ' = ')+d.values[k]);
  });
  return lines.join('\n');
}

// Run and direct installation must agree on both source and knob defaults.
/** @param {EffectDraft} d */
function checkedEffect(d) {
  const text=effectText(d);
  const prog=text.length<=20000 && A.effectPlan(text)?.prog;
  if (prog && window.S88Ops.equal(prog.defaults,d.values)) return {text,prog};
  U.spl.err='Check the knob values and script length.';
  return null;
}
/** @param {CommandCtx} c */
function effectBlocker(c) {
  const d=A.effectDraft();
  if (!d || d.error) return 'Preview an effect first';
  if (!d.wet) return 'Rendering preview';
  if (!c.tr) return 'Select a track';
  if (A.inserts(c.tr).length>=3) return 'Track inserts full';
  if ((c.s.micro?.length || 0)>=64) return 'Design bank full';
  return '';
}
/** @param {CommandCtx} c */
function applyEffect(c) {
  const d=A.effectDraft();
  if (!d) return;
  const checked=checkedEffect(d);
  if (!checked) return;
  if (!A.installEffect(c,checked.prog)) {
    U.spl.err='Could not add this effect.';
    return;
  }
  built=null;
  effect=null;
  Object.assign(U.spl,{src:checked.text,err:'',ran:1,out:[]});
  Host.go('mix');
}

// Only a preview of the current text and song can be installed.
let voice=/** @type {VoiceDraft|null} */ (null);
A.voiceScript=src=>/^(?:\s*#.*\n)*\s*design\.tool[ \t]+value\s*=\s*5\b/.test(src);
A.voiceDraft=()=>voice && voice.base===M.song && voice.src===U.spl.src ? voice : null;
// The voice is built in isolation. Transport updates and track changes
// do not change its frames. A replacement song invalidates the preview.
Doc.listeners.push((why,ops)=>{
  if (!voice) return;
  if (why==='load' || ops.some(op=>!op.path.length)) voice=null;
  else voice.base=M.song;
});
/** @param {CommandCtx} c */
function voiceBlocker(c) {
  if (!A.voiceDraft()) return 'Preview a voice first';
  if ((c.s.micro?.length || 0)>=64) return 'Design bank full';
  return A.voiceTargetError(c);
}
function applyVoice() {
  const d=A.voiceDraft();
  if (!d) return;
  if (!A.keepVoice(d.program,d.frames)) {
    U.spl.err='Could not save this voice.';
    return;
  }
  voice=null;
  built=null;
  Object.assign(U.spl,{ran:d.result.cmds,err:'',out:d.result.out.slice(-200)});
  Host.go('table');
  Host.say(d.program.name+' on '+A.tr().name+', operator '+'ABCD'[U.op]);
}
// Match the 7-bit position used by the printed table on the operator.
A.voiceCycle=d=>{
  const pos=Math.round((d.program.defaults?.[0]||0)*127/100)/127*(d.frames.length-1);
  return A.tableParts.waveAt({name:d.program.name,rom:false,frames:d.frames},[d.frames.length,1,1],pos,0,0);
};
async function previewVoice(/** @type {CommandArgs} */ a) {
  const d=A.voiceDraft();
  if (a.hear) {
    if (!d) return;
    test.stop();
    const wave=A.voiceCycle(d);
    if (!wave.some(v=>Math.abs(v)>1e-6)) return Host.say('This wave is silent. Raise a control.');
    // One second at 125 Hz, with a short fade at both ends.
    const sample=new Float32Array(32000);
    for (let i=0;i<sample.length;i++) sample[i]=wave[i%wave.length]*0.3*Math.min(1,i/256,(sample.length-1-i)/1024);
    if (!window.S88L.playBuffer([sample],32000)) Host.say('Use the voice on a track to hear it here.');
    return;
  }
  if (a.source!=null) { if (d) d.source=a.source; return; }
  if (a.k!=null) {
    if (!d || !Number.isInteger(a.k) || a.k<0 || a.k>3 || !Number.isInteger(a.value) || a.value<0 || a.value>100) return;
    const p=d.program, graph=p.graph;
    if (!graph || !p.defaults) return;
    const defaults=p.defaults.slice();
    defaults[a.k]=a.value;
    // Shape scans the printed frames. The other controls change the print.
    if (!a.k) d.program={...p,defaults,graph:{...graph,defaults}};
    else {
      const next=A.designEntry({...graph,defaults},p.name,p.about,'VOICE');
      if (next.error) return Host.say(next.error);
      d.program=next; d.frames=A.designVoiceFrames(next);
    }
    return;
  }
  const src=U.spl.src, base=M.song, at=++revision;
  voice=null;
  const {result,program}=await A.buildVoice(src);
  if (at!==revision || src!==U.spl.src || base!==M.song) return;
  U.spl.err=result.error || '';
  if (!program) { Host.say(U.spl.err); return; }
  voice={src,base,program,frames:A.designVoiceFrames(program),source:false,result};
}

// A shortcut belongs to one successful save and its exact editor state.
// Undo, another document, or a fresh draft cannot target a reused scene index.
let destination=/** @type {{ch:number;bar:number;clip?:boolean}|null} */ (null);
let savedVideo=/** @type {{song:Song;src:string;scene:VidPreviewScene}|null} */ (null);
/** @param {VidPreviewScene} scene */
function rememberVideo(scene) {
  savedVideo={song:M.song,src:U.spl.src,scene};
}
A.hasSavedVideo=()=>savedVideo?.song===M.song && savedVideo?.src===U.spl.src;
async function showVideo() {
  const saved=savedVideo, vid=A.vid, page=U.page;
  if (!saved || !A.hasSavedVideo()) return;
  if (!vid.ready()) await vid.load();
  if (page!==U.page || !A.hasSavedVideo() || saved!==savedVideo || vid.playing() || vid.override || A.render?.job) return;
  if (!vid.ready()) return Host.say('The video chip is unavailable.');
  C.exec('go.vid',{});
  if (U.page!=='vid') return;
  const ui=vid.ui(), {generator,slot}=saved.scene;
  const links=vid.appearances(M.song,slot??-1,generator);
  const clip=links.find(l=>l.k===ui.cue) || links.find(l=>l.ch===destination?.ch && l.bar===destination?.bar) || links[0];
  if (clip) {
    C.exec('vid.findClip',{ch:clip.ch,k:clip.k});
    return;
  }
  // A new scene has no entrance. Show it privately at the original ruler
  // position and let Place or Replace make the first change to the sequence.
  if (destination) {
    ui.sel=destination.ch; ui.cue=-1;
    C.exec('vid.scrub',{step:destination.bar*16});
  }
  C.exec('vid.previewLoop',saved.scene);
}

// One vocabulary for Script completion, source checks and the evaluated
// studio. Keep source positions in the parser, never in user data.
/** @param {number} mode */
const mangleButtons=mode=>({
  fn:'manglebutton',key:'type',max:4,
  get allowed() {
    return window.S88D.manglesFor(mode).filter(d=>d.kind!=='gen' &&
      d.p.every(p=>p[2]==='n'||p[2]==='o')).map(d=>d.type);
  }
});
A.studioControls={
  bassMangles:mangleButtons(1),
  drumMangles:mangleButtons(3),
  parts:{fn:'part',lengthFn:'looppart',key:'track',allowed:[0,1,2],max:3},
  tools:{fn:'stepbutton',key:'action',allowed:['hit','accent','velocity','mute','solo','length'],max:6},
  timing:{fn:'timebar',key:'key',allowed:['swing'],max:1},
  sends:{fn:'sendbar',key:'slot',allowed:[0,1,2],max:3},
  switches:{fn:'stepbutton',key:'action',allowed:['slide','accent','tie'],max:3},
  pads:{fn:'padbutton',lengthFn:'looppad',key:'pad',allowed:[0,1,2,3,4,5,6,7],max:8},
  envelopes:{fn:'envpanel',key:'target',allowed:['filter','amp'],max:2},
  sliders:{fn:'tone',take:{fn:'takebar',allowed:['cut','res','drive','fenv','age']},key:'key',allowed:['cut','res','drive','fenv','glide','age','width','level'],max:4}
};
A.studioHints={
  cycles:'What to watch when loops have different lengths',
  drums:'How to enter a drum hit',
  start:'What to try with one section',
  song:'What to try with several sections',
  bass:'How to enter a note on an empty step',
  note:'What to try on a step with a note'
};
A.studioFields={
  kind:'Use "loop" for a studio with patterns and sections',
  title:'Save name, 1 to 7 capitals or digits. Start with a letter.',
  kit:'Factory drum kit. Try "BOOM".',
  voice:'Factory mono voice. Try "Acid bass".',
  stepLengths:'Choose up to 12 lengths from 1 to 256 steps for parts, drums and recorded moves.',
  sectionBars:'Quick section lengths in bars. Choose up to eight, like [1, 2, 4, 8].',
  group:'Heading for the sound controls',
  guide:'Try variation() for a guided lesson in Sections',
  hints:'Short instructions for drums, start, song, cycles, bass and note',
  recordLabel:'Record button text, up to 14 characters',
  start:'What the parts play when the studio opens. Use startpart(track, notes).'
};
for (const [name,rule] of Object.entries(A.studioControls)) {
  const count=rule.max===1?'1':'1 to '+rule.max;
  const call=rule.fn+'('+rule.key+', label)';
  A.studioFields[name]=count+(rule.max===1?' control   ':' controls   ')+call+
    (rule.take?' or '+rule.take.fn+'('+rule.key+', label)':'')+
    (rule.lengthFn?' or '+rule.lengthFn+'('+rule.key+', label, steps)':'');
}
/** @param {any} map @param {string} name */
const studioField=(map,name)=>map?.k==='map'?map.kv.find((/** @type {any[]} */ pair)=>pair[0]===name)?.[1]:undefined;
/** @param {any} expr */
const literal=expr=>expr?.k==='lit'?expr.v:undefined;
/** @param {unknown} text @param {number} max */
const shortText=(text,max)=>typeof text==='string' && !!text.trim() && text.length<=max;

// While typing, inspect only literal controls. Computed values, custom
// constructors and fields assembled after the declaration wait for Run.
A.studioIssue=(parsed,spec)=>{
  const decl=parsed.prog?.find(s=>s.k==='let' && s.n==='studio');
  const root=decl?.e;
  /** @param {any} node @param {string} error */
  const at=(node,error)=>({line:node?.line || decl?.line || 1,error});
  if (!decl && !spec) return null;
  const field=(/** @type {string} */ name)=>studioField(root,name);
  for (const [map,help,prefix] of /** @type {[any,Record<string,string>,string][]} */ ([
    [root,A.studioFields,''],[field('hints'),A.studioHints,'hints.']
  ])) {
    if (map?.k!=='map') continue;
    const names=new Set();
    for (const [name,e] of map.kv) {
      if (names.has(name)) return at(e,'The studio already defines '+prefix+name+'.');
      names.add(name);
      if (!Object.hasOwn(help,name)) {
        const hint=P.nearby(name,Object.keys(help));
        if (hint && !studioField(map,hint)) return at(e,'Use '+prefix+hint+' instead of '+prefix+name+'.');
      } else if (prefix && !spec && e.k==='lit' && !shortText(e.v,160)) {
        return at(e,'Give hints.'+name+' 1 to 160 characters.');
      }
    }
  }
  const value=(/** @type {string} */ name)=>spec?spec[name]:literal(field(name));
  const kind=value('kind'), title=value('title');
  if ((spec || kind!==undefined) && kind!=='loop') return at(field('kind'),'Use kind "loop" in let studio.');
  if ((spec || title!==undefined) && (typeof title!=='string'||!/^[A-Z][A-Z0-9]{0,6}$/.test(title)))
    return at(field('title'),'Title needs 1 to 7 capitals or digits, starting with a letter.');
  for (const [name,max] of Object.entries({sectionBars:256,stepLengths:256})) {
    const node=field(name), entries=node?.k==='list'?node.items:null;
    const lengths=spec?spec[name]:entries?.map(literal)??literal(node);
    if (lengths===undefined) continue;
    const limit=name==='stepLengths'?12:8;
    if (!Array.isArray(lengths) || !lengths.length || lengths.length>limit)
      return at(node,'Use 1 to '+limit+' lengths in '+name+', like [1, 2, 4, 8].');
    const seen=new Set();
    for (const [i,n] of lengths.entries()) {
      if (!spec && n===undefined) continue;
      if (!Number.isInteger(n) || n<1 || n>max)
        return at(entries?.[i]||node,name+'['+i+'] needs a whole number from 1 to '+max+'.');
      if (seen.has(n)) return at(entries?.[i]||node,name+' repeats '+n+'. Choose another length.');
      seen.add(n);
    }
  }
  const recordLabel=value('recordLabel');
  if (recordLabel!==undefined && !shortText(recordLabel,14))
    return at(field('recordLabel'),'Give recordLabel 1 to 14 characters.');
  const pitched=Array.isArray(spec?.parts) && spec.parts.some((/** @type {any} */ p)=>p?.track>0);
  for (const [name,{fn,key,allowed,max,take,lengthFn}] of Object.entries(A.studioControls)) {
    const node=field(name), items=node?.k==='list'?node.items:null;
    const rows=spec?spec[name]:items;
    if (!spec && !items) continue;
    if (rows==null && (fn==='manglebutton'||name==='timing'||name==='envelopes'||(!pitched && (name==='switches'||name==='sliders')))) continue;
    if (!Array.isArray(rows)||!rows.length||rows.length>max)
      return at(items?.[max]||node,'Use '+(max===1?'one':'1 to '+max)+' '+fn+' control'+(max===1?'':'s')+' in '+name+'.');
    const used=new Set();
    for (const [i,row] of rows.entries()) {
      const call=items?.[i], where=call?.line?call:node;
      const control=name+'['+i+']';
      if (['pads','tools','switches'].includes(name)) {
        const expr=studioField(call,'icon'), icon=spec?row?.icon:literal(expr);
        if (icon!==undefined && (spec?row[key]:literal(studioField(call,key)))==='length')
          return at(expr?.line?expr:where,'Steps opens the length picker. It uses its own icon.');
      }
      if (!spec && (call.k!=='call'||parsed.defs?.[call.f])) continue;
      if (spec && take && row?.record!==undefined && typeof row.record!=='boolean')
        return at(where,'Use true or false for record in '+name+'['+i+'].');
      const recording=take && (spec?row?.record===true:call.f===take.fn);
      const sized=lengthFn && (spec?row?.steps!==undefined:call.f===lengthFn);
      const ctor=sized?lengthFn:recording?take.fn:fn, keys=recording?take.allowed:allowed;
      if (!spec && call.f!==ctor) {
        const options=lengthFn?[fn,lengthFn]:take?[fn,take.fn]:[fn];
        if (Object.hasOwn(A.splLibraries.studio.funcs,call.f) || P.nearby(call.f,options))
          return at(where,'Use '+options.join(' or ')+' in '+name+' instead of '+call.f+'.');
        continue;
      }
      if (sized) {
        if (!spec && call.args.length!==3) return at(where,lengthFn+' takes a '+key+', a label and a step count.');
        const steps=spec?row.steps:literal(call.args[2]);
        const max=256;
        if ((spec || steps!==undefined) && (!Number.isInteger(steps)||steps<1||steps>max))
          return at(call?.args?.[2]?.line?call.args[2]:where,name+'['+i+'] needs a whole number of steps from 1 to '+max+'.');
      } else if (!spec && call.args.length!==2) return at(where,ctor+' takes a '+key+' and a label.');
      const id=spec?row?.[key]:literal(call.args[0]);
      const label=spec?row?.label:literal(call.args[1]);
      if (spec || id!==undefined) {
        const arg=call?.args?.[0];
        if (!keys.includes(id)) {
          if (recording && allowed.includes(id))
            return at(where,id+' cannot record. Use '+fn+' for a track slider.');
          const hint=typeof id==='string'?P.nearby(id,keys.map(String)):'';
          const fix=hint?'Try "'+hint+'".':'Choose '+keys.join(', ')+'.';
          return at(arg?.line?arg:where,control+' has no '+key+' '+String(id)+'. '+fix);
        }
        if (used.has(id)) return at(where,control+' repeats '+key+' '+id+'. Choose a different '+key+'.');
        used.add(id);
      }
      if ((spec || label!==undefined) && !shortText(label,12))
        return at(call?.args?.[1]?.line?call.args[1]:where,control+' needs a label of 1 to 12 characters.');
    }
    if (spec && name==='parts' && !used.has(0)) return at(node,'Include part(0, "Drums") for the kit.');
    if (spec && name==='tools' && !used.has('hit')) return at(node,'Include stepbutton("hit", "Hit") to enter drum steps.');
  }
  // A guide can start on an existing rhythm. Copy supplies the two
  // sections needed by the variation and listening goals.
  const guide=field('guide'), sequence=studioField(guide,'steps');
  if ((spec && spec.guide!==undefined) || (!spec && guide?.k==='map')) {
    const title=spec?spec.guide?.title:literal(studioField(guide,'title'));
    if ((spec || title!==undefined) && !shortText(title,28))
      return at(studioField(guide,'title')||guide,'Give the guide a title of 1 to 28 characters.');
    const steps=spec?spec.guide?.steps:sequence?.items;
    if ((spec || steps!==undefined) && (!Array.isArray(steps) || !steps.length || steps.length>4))
      return at(sequence||guide,'Use 1 to 4 steps in guide.steps.');
    const goals=['hit','copy','vary','compare'];
    let last=-1;
    for (const [i,step] of (steps||[]).entries()) {
      const node=sequence?.items?.[i]||guide;
      const get=(/** @type {string} */ key)=>spec?step?.[key]:literal(studioField(step,key));
      const goal=get('goal'), order=goals.indexOf(goal);
      if (!spec && goal===undefined) break;
      if (order<=last || (order>=2 && order!==last+1))
        return at(studioField(node,'goal')||node,'Use hit, copy, vary, compare in order. Start with hit or copy.');
      last=order;
      for (const key of ['ask','done','miss','linked','late','added','removed']) {
        const v=get(key);
        if (v===undefined && (!spec || (key!=='ask' && key!=='done'))) continue;
        if (!shortText(v,160)) return at(studioField(node,key)||node,'Give guide.steps['+i+'].'+key+' 1 to 160 characters.');
      }
    }
  }
  if (!spec) return null;
  if (spec.hints?.cycles!==undefined && !shortText(spec.hints.cycles,160))
    return at(studioField(field('hints'),'cycles')||field('hints'),'Give hints.cycles 1 to 160 characters.');
  if (pitched && !shortText(spec.group,160)) return at(field('group'),'Name the slider group in group.');
  if (spec.start!==undefined) {
    const tracks=spec.parts.map((/** @type {any} */ p)=>p.track), where=field('start');
    if (!Array.isArray(spec.start)) return at(where,'Use a list of startpart(track, notes) in start.');
    for (const [i,part] of spec.start.entries()) {
      const node=where?.k==='list'?where.items[i]:where;
      if (!tracks.includes(part?.track)) return at(node,'start['+i+'] needs a track from parts.');
      const drum=part.track===0;
      for (const n of Array.isArray(part.notes)?part.notes:[null]) {
        const ok=Array.isArray(n) && Number.isInteger(n[0]) && n[0]>=0 && n[0]<256 && Number.isInteger(n[1]) &&
          (drum?n[1]>=0 && n[1]<8:n[1]>=24 && n[1]<=84) && (n.length<3 || ['accent','slide'].includes(n[2]));
        if (!ok) return at(node,'start['+i+'] takes [step, '+(drum?'pad 0 to 7':'note 24 to 84')+'] or [step, note, "accent" or "slide"].');
      }
    }
  }
  for (const key of pitched?['bass','note','drums','start','song']:['drums','start','song']) {
    if (!shortText(spec.hints?.[key],160))
      return at(studioField(field('hints'),key)||field('hints'),'Give hints.'+key+' 1 to 160 characters.');
  }
  return null;
};

// Script completion reads the resident catalog. Only Run waits for a
// missing bank, and drum-only studios never need the patch catalog.
A.studioPresets=field=>field==='kit'
  ? (window.S88L.presets.kits||[]).filter(k=>k.kit?.[0] && !k.retired)
  : (window.S88L.presets.patches||[]).filter(p=>p.patch && !p.retired && !/^(DRUMS?|PERC)$/i.test(p.cat||''));

A.studioPad=(parsed,n)=>{
  const root=parsed.prog?.find(s=>s.k==='let' && s.n==='studio')?.e;
  const name=literal(studioField(root,'kit'));
  return window.S88Library.named(window.S88L.presets.kits||[],name)?.kit?.[n];
};

/** @param {string} message @param {number} [line] */
const studioError=(message,line=1)=>Object.assign(Error(message),{line});
// Evaluate a studio as data. It has no command access, live song or file
// handles. The same reader feeds the phone and the Script preview.
A.readStudio = async src => {
  const parsed=P.parse(src);
  if (!parsed.ok) throw studioError(parsed.error||'Check the studio source.',parsed.line);
  const issue=A.studioIssue(parsed);
  if (issue) throw studioError(issue.error,issue.line);
  const session = {vars:new Map(),defs:Object.create(null),loaded:new Set(),rng:88};
  const result = await P.run(src,{
    song:()=>({}), has:()=>false, check:()=>[], exec:()=>false,
    whyNot:()=> 'Studio definitions cannot run commands.',
    lib:name=>name==='studio' ? host.lib?.(name) ?? null : null
  },session);
  if (!result.ok) throw studioError(result.error||'Check the studio source.',result.line);
  const spec=session.vars.get('studio');
  if (!spec) throw studioError('Define a loop studio in let studio.');
  const invalid=A.studioIssue(parsed,spec);
  if (invalid) throw studioError(invalid.error,invalid.line);
  const decl=parsed.prog?.find(s=>s.k==='let'&&s.n==='studio');
  /** @param {string} field @param {string[]} choices */
  function missing(field,choices) {
    const hint=P.nearby(String(spec[field]),choices);
    return studioError('Unknown '+field+' '+String(spec[field])+'. '+(hint?'Try "'+hint+'".':'Choose a factory '+field+'.'),
      studioField(decl?.e,field)?.line||decl?.line);
  }
  await window.S88L.presetsReady('kits');
  const kits=A.studioPresets('kit');
  const kit=window.S88Library.named(window.S88L.presets.kits||[],spec.kit);
  if (!kit?.kit?.[0]) throw missing('kit',kits.map(k=>k.name));
  if (spec.parts.some((/** @type {any} */ part)=>part.track>0)) {
    await window.S88L.presetsReady('patches');
    const voices=A.studioPresets('voice');
    if (!window.S88Library.named(window.S88L.presets.patches||[],spec.voice)) throw missing('voice',voices.map(p=>p.name));
  }
  return {...spec,firstPad:kit.kit[0].name};
};

// The Script room and a saved script run on the open song, with no
// partial result. Start the group after imports, at the first command.
A.runHere = async (src, values, label) => {
  const sess = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const cmds = /** @type {string[]} */ ([]), move = A.transitionScript(P.parse(src));
  let from = -1, redo = /** @type {HistoryEntry[]} */ ([]), note = '';
  const args = (/** @type {string} */ id, /** @type {CommandArgs} */ a) =>
    id === 'design.instrument' && typeof a.inst === 'string' ? { ...a, inst: JSON.parse(a.inst) } : a;
  /** @type {SplHost} */
  const here = {
    ...host,
    song: () => { A.designFlush(); return M.song; },
    here: () => Object.assign(host.here?.() || {}, { values }),
    has: id => host.has(id) && !/^(macro|edit|files?|disk|init)\./.test(id),
    suggest: id => host.has(id) ? '' : host.suggest?.(id) || '',
    check: (id, a) => host.check(id, args(id, a)),
    exec(id, a) {
      if (from < 0) {
        Doc.begin();
        Doc.seal();
        from = Doc.history.length;
        redo = Doc.future.slice();
      }
      cmds.push(id);
      A.designFlush(id);
      return host.exec(id, move && id === 'section.transition' ? { ...a, source: src } : args(id, a));
    }
  };
  let r;
  A.designHold(true);
  try {
    r = await P.run(src, here, sess);
    if (r.ok && cmds.some(id => id === 'design.program' || id === 'design.new') &&
        !cmds.includes('design.use')) {
      if (C.can('design.use', {})) await here.exec('design.use', {});
      else note = C.whyNot('design.use', {});
    }
  } catch (e) {
    r = { ok: false, error: String(/** @type {Error} */ (e).message), line: 0, out: [] };
  } finally {
    try { A.designHold(false); } finally { if (from >= 0) Doc.end(); }
  }
  if (from >= 0 && Doc.history.length > from) {
    if (r.ok) Doc.collapse(from, label);
    else Doc.cancelRun(from, redo);
  }
  return { ...r, cmds, note, vars: sess.vars };
};

// a run: what it ran, as one undo step labelled RUN
/** @param {string} src */
A.splRun = async src => {
  const parsedTools=src.includes('loss.set') || [...A.durationWords.keys()].some(id=>src.includes(id)) || src.includes('studios') || src.includes('design.pixel') || src.includes('design.dsp') || src.includes('section.transition') ? P.parse(src) : null;
  const issue=parsedTools && (P.transitionIssue(parsedTools,M.TX_OPS,M.TRANSITIONS) ||
    A.studioToolIssue(parsedTools) ||
    (src.includes('design.dsp') && A.designPatchIssue?.(parsedTools)) ||
    (src.includes('design.pixel') && window.S88Pix.inspectPictures(parsedTools)));
  if (issue) {
    Object.assign(U.spl,{err:issue.error,ran:0,out:[]});
    return {ok:false,...issue,out:[],cmds:0,steps:0};
  }
  built = null; savedVideo=null;
  A.closePanel();
  const targetScene=sceneTarget();
  if (targetScene && src===U.spl.src) return updateBackdrop(targetScene,src);
  const draftEffect=A.effectDraft(), fx=draftEffect?.src===src ? draftEffect : null;
  if (fx) {
    const checked=checkedEffect(fx);
    if (!checked) return {ok:false,error:U.spl.err,out:[],cmds:0,steps:0};
    src=checked.text;
  }
  const draftVoice=A.voiceDraft();
  if (draftVoice && draftVoice.src===src) {
    const {program,result}=draftVoice;
    if (!A.keepVoice(program)) {
      U.spl.err='Free a design slot before saving the voice.';
      return {...result,ok:false,error:U.spl.err};
    }
    voice=null;
    const saved=A.designProg(M.song);
    if (saved) built={src,program:saved};
    Object.assign(U.spl,{ran:result.cmds,err:'',out:result.out.slice(-200)});
    return result;
  }
  const targetPixel=pixelTarget();
  if (targetPixel && src===U.spl.src) return updatePixel(targetPixel,src);
  const parsed=parsedTools || P.parse(src);
  if (parsed.uses?.includes('studio')) {
    try {
      const spec=await A.readStudio(src);
      if (!Host.openStudio) throw Error('Preview this studio in the browser.');
      Host.openStudio(spec.title,src);
      Object.assign(U.spl,{ran:0,err:'',out:[spec.title]});
      return {ok:true,studio:true,cmds:0,steps:0,out:[spec.title]};
    } catch (e) {
      const error=String(e instanceof Error?e.message:e);
      const line=Number(/** @type {{line?:number}} */ (e)?.line)||0;
      Object.assign(U.spl,{ran:0,err:error,out:[]});
      return {ok:false,cmds:0,steps:0,out:[],error,line};
    }
  }
  if (parsed.uses?.includes('panels')) return A.runPanel(src);
  if (parsed.uses?.includes('controls') && A.pictureScript(src)) return runPicture(src);
  // Imports can take seconds. Start the undo group at the first command,
  // after loading, so a separate edit made while waiting stays independent.
  let firstNew = M.song.micro?.length || 0;
  let from=-1, active=false, replaced=false, interrupted=false, otherCommand=false;
  const checkpoint=()=>({
    redo:Doc.future.slice(),track:U.track,pad:U.pad,selection:U.roll.sel.slice(),
    tool:U.design.tool,prog:U.design.prog,slot:U.mix.slot,sel:U.mix.sel
  });
  /** @type {ReturnType<typeof checkpoint> | undefined} */
  let prior;
  const command=()=>{if (!active) otherCommand=true;};
  const recorded = /** @type {Op[]} */ ([]);
  const observe = (/** @type {string} */ why, /** @type {Op[]} */ ops,
    /** @type {Op[]} */ step) => {
    if (active && why === 'user' && step.length) recorded.push(step[0]);
    if (!active || why==='load' || why==='undo' || why==='redo') interrupted=true;
  };
  const draft=A.pixelDraft();
  const overrides=draft && !draft.error && draft.src===src ? {...draft.knobs} : null;
  const firstScene=src===U.spl.src && A.pixelPlan(src)?.backdrop ? A.vid.of(M.song).generators?.length || 0 : -1;
  const transition = A.transitionScript(parsed);
  let applied = false;
  const target = { ...host, song: () => { A.designFlush(); return M.song; }, exec: (/** @type {string} */ id, /** @type {CommandArgs} */ args) => {
    if (from<0) {
      Doc.begin(); Doc.seal();
      from=Doc.history.length;
      firstNew=M.song.micro?.length || 0;
      prior=checkpoint();
      Doc.listeners.push(observe); C.watchers.push(command);
    }
    if (id==='song.init') replaced=true;
    if (id==='design.use') applied=true;
    if (overrides && id==='vid.knob') args={...args,value:overrides[args.j]};
    if (transition && id==='section.transition') args={...args,source:src};
    active=true;
    try {A.designFlush(id); return host.exec(id,args);}
    finally {active=false;}
  } };
  let r;
  A.designHold(true);
  try {
    const session={vars:new Map(),defs:Object.create(null),loaded:new Set(),rng:88};
    r = await P.run(src,target,session);
    // Instrument declarations are pure data in the SDK. Here they install one native sound.
    const instrument = session.vars.get('instrument_state');
    if (r.ok && instrument) {
      const kit = window.S88InstrumentKit, entry = kit.instrumentRegistry[instrument.id];
      const encoded = session.vars.get('instrument_native');
      const restore = () => {
        if (!entry || typeof encoded !== 'string') throw Error('Unknown native instrument');
        const native = JSON.parse(encoded);
        if (!native) throw Error('Missing native instrument');
        const {graph,...patch} = kit.projectFamilyControls({...instrument,native},entry.bindings);
        if (patch.kit) return {kit:patch.kit};
        if (entry.family !== 'rack') return {patch,mode:0};
        if (!graph) throw Error('Missing rack graph');
        return {patch,rack:{op:0,name:patch.name,graph}};
      };
      try {
        const sound = session.vars.has('instrument_native') ? restore() : {patch:{instrument}};
        if (!target.exec('sound.put',{sound})) r = {...r,ok:false,error:C.whyNot('sound.put',{sound}) || 'This sound does not fit the selected track.'};
      } catch (error) { r = {...r,ok:false,error:error instanceof SyntaxError ? 'The saved instrument data is not valid JSON.' : error instanceof Error ? error.message : String(error)}; }
    }
    // A genre's script leaves a genre: open it on GENRE DESIGN.
    const kind=session.vars.get('genre');
    if (r.ok && kind && typeof kind==='object') { const why=A.designGenreMap(kind); if (why) r={...r,ok:false,error:why}; }
    // A source can expose a start without a separate channel assignment.
    // Apply only settings that changed during the private preview.
    if (r.ok && applied && draft && overrides) {
      const ch=draft.ch, live=A.vid.knobs(M.song,ch);
      for (const [key,value] of Object.entries(overrides)) {
        const j=Number(key);
        if (live[j]!==value) target.exec('vid.knob',{ch,j,value});
      }
    }
  } finally {
    active=true; try {A.designHold(false);} finally {active=false;}
    if (from>=0) {
      try { Doc.end(); }
      finally {
        Doc.listeners.splice(Doc.listeners.indexOf(observe),1);
        C.watchers.splice(C.watchers.indexOf(command),1);
      }
    }
  }
  // Failed runs never publish instruments, even when partial song edits survive.
  if (!r.ok) A.cancelInstruments?.(recorded);
  // Keep partial edits for an ordinary script. A study that replaced the
  // song must give it back on failure, unless another edit intervened.
  if (prior && !r.ok && replaced && !interrupted && Doc.history.length>from) {
    M.replaceSoon?.();
    Doc.cancelRun(from,prior.redo);
    U.track=prior.track; U.pad=prior.pad; U.roll.sel=prior.selection;
    U.design.tool=prior.tool; U.design.prog=prior.prog;
    U.mix.slot=prior.slot; U.mix.sel=prior.sel;
    r.error=(r.error || 'Study stopped')+' Song restored.';
  } else if (from>=0) {
    // A run may have yielded to another editor. Keep those undo
    // steps separate and let collapse enforce the normal history limit.
    Doc.collapse(interrupted && (!r.ok || otherCommand) ? Doc.history.length : from,'RUN');
  }
  if (r.ok && firstScene>=0 && src===U.spl.src && A.vid.of(M.song).generators?.length===firstScene+1) {
    if (draft) draft.base=M.song;
    rememberVideo({generator:firstScene});
  }
  if (r.ok && fx && fx===effect) { U.spl.src=src; effect=null; }
  const program = M.song.micro?.[firstNew];
  if (r.ok && !applied && program && !program.error && M.song.micro?.length === firstNew + 1 &&
      U.design.prog === firstNew && A.designProg(M.song) === program) built = {src, program};
  U.spl.out = r.out.slice(-200); U.spl.err = r.ok ? '' : r.error || ''; U.spl.ran = r.cmds;
  return r;
};

// Saved scenes open from the song, including pictures with no clips left.
// The script itself is portable. Only this editor session can update the link.
/** @param {string} path */
function backdropAt(path) {
  const m=/^scenes\/([1-9]\d*)$/.exec(path);
  if (!m) return null;
  const index=Number(m[1])-1, scene=A.vid.of(M.song).generators?.[index];
  if (!scene || scene.gen==='CLIP') return null;
  if (scene.gen!=='USER') return {path,index,scene,picture:null};
  const prog=scene.prog??-1, program=M.song.micro?.[prog];
  if (!program?.px?.length || program.kind!=='GEN' || !program.graph || program.error) return null;
  // Layer one is only the destination when this script is copied out of the scene.
  const picture={path,ch:0,slot:pixelSlots[0],index:prog,program,settings:scene.k};
  return {path,index,scene,picture};
}
/** @param {string} path */
function savedBackdrop(path) {
  const target=backdropAt(path);
  if (!target) return null;
  const links=A.vid.appearances(M.song,-1,target.index).map(({ch,bar})=>({ch,bar}));
  return {...target,links};
}
/** @param {string} name */
const iconLine=name=>['#','@icon',name].join(' ');
/** @param {VidGenerator} scene */
function backdropSource(scene) {
  const {name,gen,seed,speed,k}=scene;
  let count=A.vid.KNOBS[gen]?.length || 0;
  k.forEach((v,i)=>{ if (v) count=Math.max(count,i+1); });
  const knobs=Array.from({length:count},(_,j)=>k[j]??0);
  if (gen==='WORDS') return iconLine('shText')+'\nvid.title text='+JSON.stringify(scene.text)+
    ' font='+JSON.stringify(scene.font)+' look='+JSON.stringify(scene.look)+
    ' seed='+seed+' speed='+speed+' knobs=['+knobs.join(', ')+']\n';
  const icon=A.vid.backdrops.find(p=>p.hint===gen)?.icon || 'pVid';
  return iconLine(icon)+'\nvid.backdrop name='+JSON.stringify(name)+' generator="'+gen+'" seed='+seed+
    ' speed='+speed+' knobs=['+knobs.join(', ')+']\n';
}
/** @type {ReturnType<typeof savedBackdrop>} */
let recalledBackdrop=null;
function sceneTarget() {
  return recalledBackdrop?.path===U.spl.name ? recalledBackdrop : null;
}
A.backdropEdit=sceneTarget;
// Match the entrance, never the scrub position inside the clip or an old
// cue index. Other layers can insert cues ahead of it during an edit.
A.backdropClip=()=>{
  const target=sceneTarget();
  if (!destination?.clip || !target || target.links.length<2) return null;
  const {ch,bar}=destination;
  return target.links.find(link=>link.ch===ch && link.bar===bar) || null;
};
// Allocate a program only when the picture itself changed. Knobs live on each scene.
/** @param {Op[]} ops @param {MicroProg} program */
function sceneProgram(ops,program) {
  const list=M.song.micro || [], O=window.S88Ops;
  const index=list.findIndex(p=>O.equal(p,program));
  if (index>=0) return index;
  if (list.length>=64) return -1;
  ops.push(O.set(['micro'],[...list,program]));
  return list.length;
}
// Keep the draft open on its new scene, so the next Update cannot change the original.
/** @param {VidGenerator} scene @param {string} src @param {MicroProg} [program] @param {number} [clip] @returns {SplResult} */
function copyScene(scene,src,program,clip) {
  const vid=A.vid, list=vid.of(M.song).generators || [], draft=A.pixelDraft(), ops=[];
  const fail=(/** @type {string} */ error)=>({ok:false,error,out:[],cmds:0,steps:0});
  if (!draft?.frame) return fail('Preview this scene first.');
  const name=vid.generatorName(M.song,scene.name);
  if (program) {
    const prog=sceneProgram(ops,program);
    if (prog<0) return fail('Free a design slot to save this picture.');
    scene={...scene,prog};
  }
  if (scene.gen!=='USER' && scene.gen!=='WORDS' && name!==scene.name) {
    src=src.replace(/#[^\n]*|"(?:\\.|[^"\\])*"|(\bname\s*=\s*)"(?:\\.|[^"\\])*"/g,
      (token,prefix)=>prefix ? prefix+JSON.stringify(name) : token);
    if (readPixel(src)?.program.name!==name) return fail('Set name directly on the vid.backdrop line.');
  }
  ops.push(...vid.setOps(M.song,['generators'],[...list,{...scene,name}]));
  if (clip!=null) ops.push(window.S88Ops.set(['video','cues',clip,'generator'],list.length));
  Doc.seal();
  if (!Doc.dispatch(ops,{label:clip==null?'COPY VIDEO SCENE':'EDIT ONE CLIP'})) return fail('Check the scene settings.');
  if (draft.backdrop && draft.title==null) draft.program={...draft.program,name};
  U.spl.name='scenes/'+(list.length+1);
  U.spl.src=src;
  recalledBackdrop=savedBackdrop(U.spl.name);
  Object.assign(draft,{base:M.song,src,original:undefined,originalText:draft.backdrop?src:undefined});
  rememberVideo({generator:list.length});
  U.spl.out=[]; U.spl.err=''; U.spl.ran=ops.length;
  return {ok:true,out:[],cmds:ops.length,steps:0};
}
/** @param {NonNullable<ReturnType<typeof savedBackdrop>>} target @param {string} src @param {boolean} [asCopy] @param {boolean} [only] @returns {SplResult} */
function updateBackdrop(target,src,asCopy=false,only=false) {
  const fail=(/** @type {string} */ error)=>{
    U.spl.err=error; U.spl.ran=0;
    return {ok:false,error,out:[],cmds:0,steps:0};
  };
  const live=savedBackdrop(target.path), plan=A.pixelPlan(src), draft=A.pixelDraft();
  if (!live || live.scene!==target.scene || !window.S88Ops.equal(live.links,target.links))
    return fail('The scene or its clips changed. Reopen it in Video.');
  const spot=only && A.backdropClip();
  const clip=spot ? A.vid.appearances(M.song,-1,target.index).find(l=>l.ch===spot.ch && l.bar===spot.bar)?.k : undefined;
  if (only && (clip==null || !asCopy)) return fail('Reopen this clip in Sequence.');
  if (target.picture) {
    if (live.picture?.program!==target.picture.program) return fail('The picture changed. Reopen it in Video.');
    return updatePixel(target.picture,src,target.index,asCopy,clip);
  }
  if (!plan || plan.backdrop===undefined) return fail(target.scene.gen==='WORDS'?'Keep one vid.title command with literal settings.':'Keep one vid.backdrop command with literal settings.');
  if (draft?.busy || draft?.error) return fail(draft.error || 'Wait for Preview to finish.');
  const next={...target.scene,name:plan.program.name.trim().toUpperCase(),gen:plan.backdrop,
    seed:plan.seed,speed:plan.knobs[8],k:Array.from({length:8},(_,j)=>plan.knobs[j]??0)};
  if (target.scene.gen==='WORDS' || plan.backdrop==='WORDS') {
    if (target.scene.gen!=='WORDS' || plan.title==null) return fail('Keep the same kind of scene.');
    next.name=target.scene.name;
    next.text=plan.title;
    next.font=A.vid.FONTS[plan.knobs[9]];
    next.look=A.vid.LOOKS[plan.knobs[10]];
  }
  if (asCopy) return copyScene(next,src,undefined,clip);
  const ops=A.vid.setOps(M.song,['generators',target.index],next);
  Doc.seal();
  if (ops.length && !Doc.dispatch(ops,{label:'UPDATE VIDEO SCENE'})) return fail('Check the scene settings.');
  recalledBackdrop=savedBackdrop(target.path);
  rememberVideo({generator:target.index});
  if (draft) { draft.base=M.song; draft.originalText=src; }
  U.spl.out=[]; U.spl.err=''; U.spl.ran=ops.length;
  return {ok:true,out:[],cmds:ops.length,steps:0};
}

// ============================================================ the machine's own scripts (ui/spl/**), opened by name
// The file lists, study order and panel menus come from ui/spl (npm run spl:index).
/** @type {{ kind: string, name: string, about: string, files: string[] }[]} */
const SHIPPED = [
  { kind: 'songs', name: 'SONGS', about: 'The demo songs, each from an empty machine', files: A.splFiles.songs },
  { kind: 'examples', name: 'EXAMPLES', about: 'Short scripts that show one thing', files: A.splFiles.examples },
  { kind: 'panels', name: 'PANELS', about: 'Musical tools for selected notes or a whole pattern', files: A.splFiles.panels },
  { kind: 'lessons', name: 'LESSONS', about: 'The console\'s lessons, run whole', files: A.splFiles.lessons },
  { kind: 'courses', name: 'COURSES', about: 'The courses, run whole: their examples and model answers', files: A.splFiles.courses },
  { kind: 'studios', name: 'STUDIOS', about: 'Playable studios and their studies', files: A.splFiles.studios },
  { kind: 'voices', name: 'VOICES', about: 'Build a playable waveform from the chip’s instructions', files: A.splFiles.voices },
  { kind: 'racks', name: 'RACKS', about: 'Patches on DESIGN, a module at a time', files: A.splFiles.racks },
  { kind: 'pictures', name: 'PICTURES', about: 'MOTION and SOLID scenes on the VSE-88', files: A.splFiles.pictures },
  { kind:'backdrops', name:'BACKDROPS', about:'Save a moving picture for Video Scenes', files:A.splFiles.backdrops },
  { kind:'loss', name:'LOSS STUDIO', about:'Control panels for the loop machines', files:A.splFiles.loss },
  { kind:'clip-mangles', name:'CLIP MANGLES', about:'Change one appearance of a video scene', files:A.splFiles['clip-mangles'] },
  { kind: 'mangles', name: 'MANGLES', about: 'The machine\'s mangles, written in SPL', files: A.splFiles.mangles },
  { kind: 'effects', name: 'EFFECTS', about: 'Insert effects written in SPL, a sample at a time', files: A.splFiles.effects },
  { kind: 'instruments', name: 'INSTRUMENTS', about: 'Universal BUILT v2 instruments: GM-128, GM drums and surreal hybrids', files: A.splFiles.instruments || [] },
  { kind: 'transitions', name: 'TRANSITIONS', about: 'Change how the selected section leads into the next', files: A.splFiles.transitions },
  { kind: 'libraries', name: 'LIBRARIES', about: 'The words the scripts use (use "NAME")', files: A.splFiles.libraries },
  { kind: 'wipes', name: 'WIPES', about: 'Edit the shapes that reveal a picture', files: A.splFiles.wipes },
];
A.SPL_SHIPPED = SHIPPED;
const pathOf = (/** @type {string} */ kind, /** @type {string} */ file) => kind + '/' + file;
// One file per family, one address per cue. A variant opens as ordinary,
// editable SPL so Run and Copy need no family-specific handling.
A.wipePath = id => {
  const file=A.splWipes[id];
  return file ? 'wipes/'+file.replace(/^\d+/,String(id).padStart(2,'0')) : '';
};
/** a name as a script's path in ui/spl, or '' (a genre's: genres/NAME, its being there seen when it is fetched)
 * @param {string} name */
const macroKey = (/** @type {string} */ name) => {
  const low = String(name || '').toLowerCase();
  return A.macroNames().find(x => x.toLowerCase() === low) || '';
};
A.splFind = name => {
  const raw = String(name || '').trim().replace(/\.spl$/i, ''), n = raw.toLowerCase();
  if (n.startsWith('macros/')) {
    const found = macroKey(raw.slice(7));
    return found ? 'macros/' + found : '';
  }
  if (!/^[a-z0-9_-]+(\/[a-z0-9_-]+)?$/.test(n)) return '';
  const [kind, b] = n.includes('/') ? n.split('/') : ['', n], a = kind === 'lib' ? 'libraries' : kind;
  if (a==='wipes' && A.wipePath(parseInt(b,10))===n) return n;
  if (installedPixel(n) || backdropAt(n)) return n;
  if (n === 'pictures/current' && A.motion.scene(M.song)?.panel?.src) return n;
  if (n === 'transitions/current' && M.song.sections[U.arrange.at]?.transition?.steps) return n;
  if (a === 'genres') return n;
  for (const k of SHIPPED) if ((!a || k.kind === a) && k.files.includes(b)) return pathOf(k.kind, b);
  return a ? '' : 'genres/' + b;
};
// An unchanged factory tool can be reopened without risking an author's edits.
let factoryPanel='', openedSource='';
const shippedPaths=new Set(SHIPPED.flatMap(folder=>folder.files.map(file=>pathOf(folder.kind,file))));
A.scriptAddress=()=>shippedPaths.has(U.spl.name)?U.spl.name:'';
// Links may open shipped text, never run arbitrary commands or replace a draft.
A.openScriptAddress=async(path,wanted)=>{
  if (!shippedPaths.has(path)) return;
  if (U.spl.src && U.spl.src!==openedSource) {
    Host.say('Keep this draft open. Open the script link in a new tab.');
    return;
  }
  const original=U.spl.src;
  const o=await A.splOpen(path,()=>wanted() && U.spl.src===original);
  if (!o.ok) { if (wanted()) Host.say('Could not open '+path); return; }
  if (path.startsWith('voices/') && A.voiceScript(o.src)) await C.exec('spl.voice',{});
  if (path.startsWith('effects/') && A.effectPlan(o.src)) C.exec('spl.effect',{});
};
A.factoryPanelOpen = () => !!factoryPanel && U.spl.src===factoryPanel && U.spl.name.startsWith('panels/');
/** the machine's transitions, backdrops and Loss Studio panels: data (ui/transitions, ui/backdrops, ui/loss), not
 * scripts; Script shows each as the script that does it (the song's own transition is a script) */
const dataKind = (/** @type {string} */ p) => (p.startsWith('transitions/') && p !== 'transitions/current') || /^(backdrops|loss)\//.test(p);
/** @param {string} p @param {any} d */
const dataScript = (p,d) => p.startsWith('transitions/') ? P.transitionScript(d) : p.startsWith('backdrops/') ? window.S88Pix.backdropScript(d) :
  P.lossScript(d);
/** one of the machine's scripts, into SCRIPT (U.spl.src) to read and RUN @param {string} name
 * @param {()=>boolean} [stillWanted]
 * @returns {Promise<{ ok: boolean, path: string, src: string }>} */
A.splOpen = (name,stillWanted) => { const p = A.splFind(name); if (!p) return Promise.resolve({ ok: false, path: '', src: '' });
  // Keep the author’s exact spelling. A move made by a larger script reopens as a list.
  const tr = p === 'transitions/current' ? M.song.sections[U.arrange.at].transition : null;
  const scene = p === 'pictures/current' ? A.motion.scene(M.song) : null;
  const saved = scene?.panel;
  const id=p.startsWith('wipes/') ? parseInt(p.slice(6),10) : -1;
  const family=A.splWipes[id];
  const installed=installedPixel(p), backdrop=savedBackdrop(p), patch=installed || backdrop?.picture;
  const source = p.startsWith('macros/') ? A.macroSource(macroKey(p.slice(7))) : patch ? channelSource(patch) : backdrop ? backdropSource(backdrop.scene) : saved?.src || (tr?.source && A.transitionScript(P.parse(tr.source)) ? tr.source : '') || (tr?.steps ? 'section.transition section=here.section mode=' + JSON.stringify(tr.title || 'MOVE') + ' steps=[\n' +
    tr.steps.map(s => '  {op: ' + JSON.stringify(s.op) + ', parts: ' + Number(s.parts) + '}').join(',\n') + '\n]\n' : family ? window.S88L.fetchText('wipes/'+family+'.json') : dataKind(p) ? window.S88L.fetchText(p + '.json') : window.S88L.fetchText('spl/' + p + '.spl')); // (a ROM wipe, a transition, a backdrop is data, ui/wipes and the rest: Script shows it as the script that does it)
  return Promise.resolve(source).then(src => {
    if (family && src!=null) src=window.S88Pix.wipeScripts(JSON.parse(src))[id-parseInt(family,10)];
    else if (src!=null && dataKind(p)) src=dataScript(p,JSON.parse(src));
    if ((stillWanted && !stillWanted()) || src == null || (patch && !src)) return { ok: false, path: p, src: '' };
    A.closePanel(); revision++; picture=null; pixel=null; voice=null; effect=null; pending=null; U.spl.out = []; U.spl.ran = 0; U.spl.src = String(src).slice(0, 20000); U.spl.err = ''; U.spl.name = p; if (U.design) U.design.tool = SCRIPT;
    if (test.voice || test.draft) test.stop();
    openedSource=U.spl.src;
    factoryPanel=p.startsWith('panels/') ? U.spl.src : '';
    savedVideo=null; destination=null;
    recalledScene=scene; recalledPixel=installed; recalledBackdrop=backdrop;
    return { ok: true, path: p, src: U.spl.src }; }); };
const SCRIPT = 6; // (DESIGN's SCRIPT tool: A.DESIGN_TOOLS)
/** a script of the player's own into the editor, on DESIGN's SCRIPT tool (a studio's copy: MAKE YOUR OWN) @param {string} src @param {string} name */
A.splEdit = (src, name) => {
  A.closePanel(); revision++; picture=null; pixel=null; voice=null; effect=null; pending=null;
  Object.assign(U.spl, { out: [], ran: 0, src: String(src).slice(0, 20000), err: '', name });
  openedSource=U.spl.src; factoryPanel=''; savedVideo=null; destination=null; recalledScene=null; recalledPixel=null; recalledBackdrop=null;
  if (U.design) U.design.tool = SCRIPT; C.exec('go.design');
};
/** a studio's script (use "room", let room = ...): RUN opens it as a studio */
const roomScript = (/** @type {string} */ src) => /^\s*use\s+"room"/m.test(src) && /^\s*let\s+room\b/m.test(src);
A.splOpenHint = (path, src) => {
  if (P.parse(src).uses?.includes('studio')) return 'Run to open this studio in a separate preview. Your song stays here.';
  if (path.startsWith('macros/')) return 'Edit the function, then Run to apply the call at the bottom.';
  const installed=installedPixel(path);
  if (installed) return 'Preview the '+installed.slot.label+' on channel '+(installed.ch+1)+'. Update keeps your changes.';
  if (P.parse(src).uses?.includes('panels')) return 'Run to preview the changes before applying them.';
  if (!/^\s*song\.init\b/m.test(src) && /^\s*design\.dsp\b/m.test(src)) return 'Run opens the patch in Music Effect Design. Follow the cables or change a connection.';
  if (path.startsWith('lessons/')) return 'Run replaces your piece with the whole study. Save first.';
  if (/^(songs|studios)\//.test(path) || /^\s*song\.init\b/m.test(src)) return 'Run replaces the current piece. Save first.';
  if (backdropAt(path)) return 'Update changes the scene everywhere it appears.';
  if (A.pixelPlan(src)?.title!=null) return 'Preview the lettering. Save keeps the title in Scenes.';
  if (A.pixelPlan(src)?.backdrop) return 'Preview the picture. Run saves a new scene in Video.';
  if (A.pixelPlan(src)?.program.kind==='WIPE') return 'Preview a wipe on this channel. Run sets its own wipe for cues.';
  if (A.pixelPlan(src)?.program.kind==='FX') return 'Preview the effect on the channel. Run replaces its pixel effect.';
  if (A.pixelPlan(src)) return 'Preview and save a scene, or run to replace the picture on a layer.';
  if (A.pictureScript(src)) return 'Preview draws a private scene. Run builds it in the selected empty scene.';
  if (path.startsWith('voices/')) return 'Preview the wave. Run saves the voice. Use puts it on this track.';
  if (path.startsWith('transitions/')) return 'Compare Song and Draft. Run keeps the draft on this section.';
  if (path.startsWith('effects/')) return 'Compare Dry and Effect. Run keeps your settings. Use adds the effect to this track.';
  return 'Read the script or choose Run to try it.';
};

// Keep the top level musical. The registry supplies every leaf and the
// dotted names below a topic, including new commands loaded at startup.
const topics = [
  ['Song','pSong','song arrange scene section track cell place group remix'],
  ['Notes','pPattern','note notes pattern roll sel step sub phrase mangle groove follow'],
  ['Harmony','chord','chord chords scale keys tuning'],
  ['Rhythm','mDRUMS','drum pad loop'],
  ['Sound','pSound','sound patch op fm table env preset presets'],
  ['Voice','pVoice','voice words'],
  ['Sample','pSample','sample zone tape audio'],
  ['Mix','pMix','mix fx insert mod lfo lane morph'],
  ['Playing','pPerform','transport band aud midi'],
  ['Video','pVid','vid'],
  ['Motion','cube16','motion solid'],
  ['Paint','pencil','paint'],
  ['Design','bt:dsp','design studio prog chip'],
  ['Files','folder','file files disk library memory'],
  ['System','gear','']
];
const names = /** @type {Record<string,string>} */ ({
  vid:'Channel', 'vid.box':'Blocks', 'vid.clip':'Clips', 'vid.cue':'Cues',
  'vid.kara':'Lyrics', 'vid.lib':'Library', 'vid.photo':'Photos', 'vid.wipe':'Wipes',
  paint:'Canvas', 'paint.brush':'Brush', 'paint.cycle':'Colour cycle', 'paint.move':'Move',
  'paint.photo':'Photos','paint.text':'Text', 'design.genre.sec':'Genre sections',
  'design.genre.var':'Genre variations','design.genre':'Genre','design.block':'Blocks',
  'voice.own':'Custom voice', sel:'Selection', env:'Envelope', op:'Operator', mod:'Modulation',
  drv:'Driver', 'drv.row':'Driver rows',
  aud:'Audition', fx:'Effects', sub:'Sub', lfo:'LFO', fm:'FM', midi:'MIDI'
});
const commandTopics = /** @type {Map<string,ScriptTopic>} */ (new Map());
let commandCount=-1;
A.splTopics=()=>{
  const commands=C.all();
  if (commands.length!==commandCount) {
    commandCount=commands.length;
    commandTopics.clear();
    const byRoot=new Map();
    for (const [label,icon,roots] of topics) {
      const topic={label,icon,sections:new Map(),count:0};
      commandTopics.set(label,topic);
      for (const root of roots.split(' ')) byRoot.set(root,topic);
    }
    for (const {id} of commands) {
      if (!host.has(id)) continue;
      const root=id.split('.')[0], topic=byRoot.get(root) || byRoot.get('');
      const prefix=id.slice(0,id.lastIndexOf('.')) || root;
      const part=/^(vid|paint)\.(art|box|clip|cue|kara|lib|photo|wipe|brush|cycle)[A-Z]/.exec(id);
      const group=part ? root+'.'+part[2] : prefix;
      const section=names[group] || group.charAt(0).toUpperCase()+group.slice(1);
      if (!topic.sections.has(section)) topic.sections.set(section,[]);
      topic.sections.get(section).push(id);
      topic.count++;
    }
    for (const topic of commandTopics.values()) {
      topic.sections=new Map([...topic.sections].sort(([a],[b])=>a.localeCompare(b)));
      for (const ids of topic.sections.values()) ids.sort((a,b)=>a.localeCompare(b));
    }
  }
  return [...commandTopics.values()].filter(t=>t.count);
};

// What a script gives a command: [word, type], the words of ui/os/core/arg-words.js.
// A value command can take value= even when its registry entry only
// declares the arguments used to locate the control.
A.splArgs=id=>{
  const spec=C.get(id), args={...spec?.args};
  if (spec?.value && !args.value) args.value='num';
  else if (spec?.prompt && !args.value) args.value='str';
  return Object.entries(args).filter(([,type])=>!type.startsWith('fn')).map(([key,type])=>[C.wordOf(id,key),type]);
};
A.splTemplate=(id,include=[])=>id+A.splArgs(id).filter(([key,type])=>!type.endsWith('?') || include.includes(key)).map(([name,type])=>{
  const first=type.replace(/\?$/,'').split('|')[0];
  const value=first==='str'?'""':first==='list'?'[]':first==='obj'?'{}':first==='bool'?'false':'0';
  return ' '+name+'='+value;
}).join('');

A.splIcon = src => P.metadata(src).icon || null;
const galleryOf = (/** @type {string} */ name) => A.splMetadata[name]?.gallery?.toUpperCase() || '';
const byGallery = (/** @type {string} */ a, /** @type {string} */ b) => galleryOf(a).localeCompare(galleryOf(b));
let loops = /** @type {string[] | undefined} */ (undefined);
A.pictureLoops = () => loops ??= A.splFiles.pictures.map(n=>'pictures/'+n).filter(galleryOf)
  .sort((a,b)=>byGallery(a,b) || (A.splMetadata[a].title || a).toUpperCase().localeCompare((A.splMetadata[b].title || b).toUpperCase()));
A.loopStill=async(name,libraries)=>{
  if (!A.pictureLoops().includes(name)) return null;
  const src=await window.S88L.fetchText('spl/'+name+'.spl');
  if (!src) return null;
  const base={...M.song,video:A.vid.defVideo()};
  const built=await A.motion.draft(src,base,0,{},libraries);
  if (!built.result.ok) return null;
  const sc=A.motion.scene(built.song,0), pal=A.motion.palOf(built.song,sc);
  const list=A.motion.core.listOf(sc,{type:A.motion.typeOptions(built.song,sc)}).list;
  const length=A.motion.core.len(sc);
  return at=>({px:A.motion.core.drawList(list,Math.round((at%length)*256)).px,pal});
};
// Loading a picture can also start its private preview.
A.splOpenItems = (browse, kind) => {
  const folder = SHIPPED.find(k => k.kind === kind);
  if (folder) {
    const result=/** @type {MenuItem[]} */ ([{label:'All folders',icon:'studyBack',act:()=>browse()}]);
    if (kind==='pictures') {
      for (let ch=1;ch<=4;ch++) {
        let heading=false;
        for (const slot of pixelSlots) {
          const name='pictures/channel-'+ch+'-'+slot.label, target=installedPixel(name);
          if (!target || !channelSource(target)) continue;
          if (!heading) result.push({sep:true,label:'CHANNEL '+ch});
          heading=true;
          result.push({cmd:'spl.open',args:{name},label:target.program.name,icon:'studyCode',
            hint:slot.label.toUpperCase(),tip:'Edit the '+slot.label+' on channel '+ch});
        }
      }
    }
    const files=folder.files.map(file => {
      const name = pathOf(folder.kind,file), info = A.splMetadata[name];
      return { cmd:'spl.open', args:galleryOf(name)||kind==='backdrops'?{name,preview:true}:{name}, label:(info?.title || file.replace(/-/g,' ')).toUpperCase(),
        icon:info?.icon || 'studyCode', tip:info?.about || 'Open ' + name, hint:info?.author };
    }).sort((a,b)=>byGallery(a.args.name,b.args.name) || a.label.localeCompare(b.label));
    let heading='';
    for (const item of files) {
      const next=galleryOf(item.args.name) || (files.length>32 ? folder.name+' / '+item.label[0] : folder.name);
      if (heading!==next) result.push({sep:true,label:heading=next});
      result.push(item);
    }
    return result;
  }
  return [
    ...(A.macroNames().length ? [{sep:true,label:'SAVED MACROS'},
      ...A.macroNames().map(name=>({cmd:'spl.open',args:{name:'macros/'+name},label:name+'()',icon:'studyCode',
        tip:'Read or edit the saved macro in Script'}))] : []),
    { sep: true, label: 'START HERE' },
    ...A.splPicks.map(p => ({ cmd: 'spl.open', args: { name: p.path }, label: p.title, tip: p.cue,
      icon: A.splMetadata[p.path]?.icon || (p.path.startsWith('lessons/') ? 'studyNotes' : 'studyCode'), hint: p.path.split('/')[0].toUpperCase() })),
    { sep: true, label: 'ALL FOLDERS' },
    ...SHIPPED.map(k => ({ label: k.name, icon: 'open', hint: String(k.files.length), tip: k.about, act: () => browse(k.kind) }))
  ];
};

// Reopen the actual program and channel settings, even after a song reload.
// Only the editor that opened this path can update it. Pasting its source
// into an ordinary script keeps the usual Run behaviour.
const pixelSlots=[
  {key:'prog',kind:'GEN',label:'source'},
  {key:'fx',kind:'FX',label:'effect'},
  {key:'wprog',kind:'WIPE',label:'wipe'}
];
A.pixelLink=(ch,key)=>{
  const slot=pixelSlots.find(o=>o.key===key);
  if (!slot) return null;
  const name='pictures/channel-'+(ch+1)+'-'+slot.label;
  return installedPixel(name) ? {name,label:slot.label} : null;
};
/** @param {string} path */
function installedPixel(path) {
  const match=/^pictures\/channel-([1-4])-(source|effect|wipe)$/.exec(path);
  if (!match) return null;
  const ch=Number(match[1])-1, slot=pixelSlots.find(o=>o.label===match[2]);
  const channel=A.vid.chan(M.song,ch);
  if (!slot || (slot.key==='prog' && channel.gen!=='USER')) return null;
  const index=Number(channel[slot.key] ?? -1), program=M.song.micro?.[index];
  if (!program?.px?.length || program.kind!==slot.kind || !program.graph || program.error) return null;
  return {path,ch,slot,index,program,settings:A.vid.knobs(M.song,ch)};
}
/** @typedef {NonNullable<ReturnType<typeof installedPixel>>} InstalledPixel */
/** @type {InstalledPixel|null} */
let recalledPixel=null;
/** @param {InstalledPixel} target */
function channelSource(target) {
  const {program,ch,settings}=target;
  const graph=A.designText(program).replace(/^design\.rename .*\n/m,'');
  const used=new Set((program.px||[]).filter(q=>q[0]===1 && q[4]>=8 && q[4]<16).map(q=>q[4]-8));
  const knobs=[...used].sort((a,b)=>a-b).map(j=>'vid.knob layer='+ch+' knob='+j+' value='+settings[j]);
  const src=graph+'vid.sel layer='+ch+'\ndesign.use\n'+knobs.join('\n')+'\n';
  return src.length<=20000 && readPixel(src) ? src : '';
}
/** @param {InstalledPixel} target @param {number} [sceneIndex] */
function sharedPixel(target,sceneIndex) {
  if (target.slot.key==='prog' && A.vid.of(M.song).generators?.some((sc,i)=>i!==sceneIndex && sc.gen==='USER' && sc.prog===target.index)) return true;
  for (let i=0;i<4;i++) {
    if ((sceneIndex!=null || i!==target.ch) && A.vid.chan(M.song,i)[target.slot.key]===target.index) return true;
  }
  return false;
}
function pixelTarget() {
  return recalledPixel && recalledPixel.path===U.spl.name ? recalledPixel : null;
}
/** @param {InstalledPixel} target @param {PixelPlan} candidate */
function changedGraph(target,candidate) {
  return !('mc' in candidate.program) || A.designText(target.program)!==A.designText(candidate.program);
}
A.pixelEdit=()=>{
  const target=pixelTarget();
  if (!target) return null;
  const p=A.pixelPlan(U.spl.src);
  return {ch:target.ch,copy:!!p && sharedPixel(target) && changedGraph(target,p)};
};
/** @param {InstalledPixel} target @param {string} src @param {number} [sceneIndex] @param {boolean} [asCopy] @param {number} [clip] @returns {SplResult} */
function updatePixel(target,src,sceneIndex,asCopy=false,clip) {
  const fail=(/** @type {string} */ error)=>{
    U.spl.err=error; U.spl.ran=0;
    return {ok:false,error,out:[],cmds:0,steps:0};
  };
  const p=A.pixelPlan(src);
  if (!p) return fail('Keep one pixel patch with literal settings. Check the nodes and connections.');
  const {ch,slot,index}=target;
  if (!('mc' in p.program) || p.ch!==ch || p.program.kind!==slot.kind) return fail('Keep the '+slot.label+' on channel '+(ch+1)+'.');
  const scene=sceneIndex==null ? null : A.vid.of(M.song).generators?.[sceneIndex];
  if (sceneIndex!=null && !scene) return fail('Reopen the scene in Video.');
  const live=scene ? target : installedPixel(target.path);
  if (!live || live.index!==index || live.program!==target.program ||
      Object.keys(p.knobs).some(j=>live.settings[+j]!==target.settings[+j]))
    return fail('The channel changed. Reopen its '+slot.label+' in Pictures.');
  const draft=A.pixelDraft();
  if (draft?.busy || draft?.error) return fail(draft.error || 'Wait for Preview to finish.');
  const changed=changedGraph(target,p), copy=changed && sharedPixel(target,sceneIndex);
  const list=M.song.micro||[], dest=copy ? list.length : index;
  if (!asCopy && dest>=64) return fail('This design is shared. Free a design slot to keep the other copies unchanged.');
  const O=window.S88Ops, ops=[];
  const values=draft?.knobs || p.knobs;
  const k=Object.assign(live.settings.slice(),values);
  // Rewrite only changed literals, leaving hand-written comments and spacing intact.
  let text=src;
  if (!O.equal(values,p.knobs)) {
    text=text.replace(/^[ \t]*vid\.knob\b[^#\r\n]*/gm,line=>{
      const j=Number(line.match(/\bj\s*=\s*(\d+)/)?.[1]);
      return values[j]===p.knobs[j] ? line :
        line.replace(/(\bvalue\s*=\s*)-?\d+(?:\.\d+)?/,(_,prefix)=>prefix+values[j]);
    });
    if (!O.equal(readPixel(text)?.knobs,values))
      return fail('Set the knob value directly on its vid.knob line.');
  }
  const program={...p.program};
  if (target.program.about && !program.about) program.about=target.program.about;
  if (asCopy && scene) return copyScene({...scene,k},text,changed ? program : undefined,clip);
  if (changed) {
    if (copy) {
      if (!scene && program.name===target.program.name) {
        const suffix=' CH '+(ch+1);
        const name=program.name.slice(0,24-suffix.length)+suffix;
        const renamed=text.replace(/^(\s*design\.pixel\s+name=)"(?:[^"\\]|\\.)*"/m,
          (_,prefix)=>prefix+JSON.stringify(name));
        if (readPixel(renamed)?.program.name===name) { text=renamed; program.name=name; }
      }
      ops.push(O.set(['micro'],[...list,program]));
    } else ops.push(O.set(['micro',index],program));
  }
  if (scene && sceneIndex!=null) {
    ops.push(...A.vid.setOps(M.song,['generators',sceneIndex],{...scene,prog:dest,k}));
  } else if (copy || !O.equal(k,live.settings)) {
    const channel={...A.vid.chan(M.song,ch),[slot.key]:dest,k};
    ops.push(...A.vid.setOps(M.song,['channels',ch],channel));
  }
  Doc.seal();
  if (ops.length && !Doc.dispatch(ops,{label:scene?'UPDATE VIDEO SCENE':copy?'COPY VIDEO DESIGN':'UPDATE VIDEO DESIGN'}))
    return fail('Check the channel settings.');
  if (scene) recalledBackdrop=savedBackdrop(target.path);
  else recalledPixel=installedPixel(target.path);
  U.spl.src=text;
  if (sceneIndex!=null) rememberVideo({generator:sceneIndex});
  if (draft) { draft.base=M.song; draft.src=U.spl.src; draft.original=undefined; }
  U.spl.out=[]; U.spl.err=''; U.spl.ran=ops.length;
  return {ok:true,out:[],cmds:ops.length,steps:0};
}

// A pixel preview reads a single source or effect with literal settings.
// Never execute a script to discover what it might do to the current song.
/** @param {string} src @returns {PixelPlan|null} */
function readPixel(src) {
  if (!/^[ \t]*(?:design\.(open|pixel)|vid\.(backdrop|title))\b/m.test(src)) return null;
  const parsed=P.parse(src), list=parsed.prog;
  if (!parsed.ok || !list || parsed.uses?.length || Object.keys(parsed.defs||{}).length) return null;
  if (list.length===1 && list[0].id==='vid.title') {
    try {
      const a=C.argsIn('vid.title',window.S88Pix.literalArgs(list[0].args)), card=A.vid.titleCard(M.song,a);
      if (typeof card==='string') return null;
      return {ch:0,backdrop:'WORDS',title:card.text,seed:card.seed,program:{kind:'BACKDROP',name:'TITLE'},
        knobs:{...a.knobs,8:card.speed,9:A.vid.FONTS.indexOf(card.font),10:A.vid.LOOKS.indexOf(card.look)}};
    } catch { return null; }
  }
  if (list.length===1 && list[0].id==='vid.backdrop') {
    const X=window.S88Pix;
    try {
      const a=C.argsIn('vid.backdrop',X.literalArgs(list[0].args));
      if (X.backdropError(a)) return null;
      return {ch:0,backdrop:a.gen,seed:a.seed??1,program:{kind:'BACKDROP',name:a.name},knobs:{...a.knobs,8:a.speed}};
    } catch { return null; }
  }
  const ids=list.map(s=>s.id).join(' ');
  if (!/^design[.]tool design[.](open|pixel) (design[.]rename )?(design[.]control )*vid[.]sel design[.]use( vid[.]knob)*$/.test(ids)) return null;
  const args=[];
  for (const s of list) {
    let a;
    try { a=C.argsIn(s.id,window.S88Pix.literalArgs(s.args)); } catch { return null; }
    if (host.check(s.id,a).length) return null;
    args.push(a);
  }
  const wipe=list[1].id==='design.pixel' && args[1].wipe===true;
  if (args[0].value!==(wipe?4:1) || (args[1].tool??1)!==1) return null;
  const at=list.findIndex(s=>s.id==='vid.sel'), ch=args[at].ch;
  if (!Number.isInteger(ch) || ch<0 || ch>3) return null;
  let graph,name,about;
  if (list[1].id==='design.pixel') {
    try { graph=window.S88Pix.patch(args[1]); } catch { return null; }
    name=args[1].name;
  } else {
    const factory=A.DESIGN_PIC_OWN[args[1].value];
    if (!factory) return null;
    graph=JSON.parse(JSON.stringify(factory.own.graph));
    name=factory.name; about=factory.own.about;
  }
  if (list[2].id==='design.rename') {
    name=String(args[2].value).toUpperCase().slice(0,24);
    if (args[2].about!=null) about=String(args[2].about).toUpperCase().slice(0,160);
  }
  const program=A.designEntry(graph,name,about,wipe?'WIPE':'VIDEO EFFECT');
  if (program.error || !program.px?.length) return null;
  const face=A.designDraft(program,src,list);
  if (face.error) return null;
  graph.controls={...graph.controls,...face.controls};
  const knobs=/** @type {Record<number,number>} */ ({});
  for (const a of args.slice(at+2)) {
    const j=a.j;
    if (a.ch!==ch || !Number.isInteger(j) || j<0 || j>7 || j in knobs ||
        !program.px.some(q=>q[0]===1 && q[4]===8+j)) return null;
    knobs[j]=Host.clamp(Math.round(a.value),0,255);
  }
  return {program,ch,knobs:{...window.S88Pix.starts(program),...knobs}};
}
// Keep the private chip's source settings. A second take with different
// knobs shares the program, but has its own name and settings in Scenes.
function savePicture() {
  const d=A.pixelDraft();
  if (!d?.frame || d.busy || d.error || d.backdrop!==undefined || d.program.kind!=='GEN' || A.pixelEdit() || A.backdropEdit()) return;
  const s=M.song, vid=A.vid, ops=[];
  const prog=sceneProgram(ops,d.program);
  if (prog<0) return Host.say('Free a design slot to save this picture.');
  const {seed,speed,font,look}=vid.chan(s,d.ch);
  const name=vid.generatorName(s,d.program.name.trim().toUpperCase().slice(0,24) || 'PICTURE');
  const k=Object.assign(vid.knobs(s,d.ch),d.knobs);
  const scene={name,gen:'USER',prog,seed,speed,font,look,text:'',k};
  ops.push(...vid.setOps(s,['generators'],[...(vid.of(s).generators || []),scene]));
  Doc.seal();
  if (!Doc.dispatch(ops,{label:'SAVE VIDEO SCENE'})) return Host.say('Check the picture settings.');
  d.base=M.song;
  rememberVideo({generator:(vid.of(M.song).generators || []).length-1});
  Host.say(name+' saved in Video Scenes.');
}
let pixelSrc='', plan=/** @type {PixelPlan|null} */ (null);
let pixel=/** @type {PixelDraft|null} */ (null);
A.pixelPlan=src=>{
  if (src!==pixelSrc) { pixelSrc=src; plan=readPixel(src); }
  return plan;
};
A.pixelDraft=()=>pixel && pixel.base===M.song && pixel.src===U.spl.src ? pixel : null;
// Already checked as one literal command. Skip comments and strings, even
// when the name contains a number or a register name. Preserve the layout.
/** @param {string} src @param {number} j @param {number} value */
function backdropText(src,j,value) {
  let at=-1;
  return src.replace(/"(?:\\.|[^"\\])*"|#[^\n]*|\b(?:knobs|speed|seed)\b|-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi,token=>{
    if (token==='knobs') at=0;
    else if (token==='seed') at=-1;
    else if (token==='speed') at=8;
    else if (at>=0 && token[0]!=='"' && token[0]!=='#' && at++===j) return String(value);
    return token;
  });
}
async function previewPixel(/** @type {PixelPlan} */ p, /** @type {CommandArgs} */ a) {
  const prior=A.pixelDraft();
  if (a.ch!=null) {
    if (p.backdrop || pixelTarget() || A.backdropEdit() || !Number.isInteger(a.ch) || a.ch<0 || a.ch>3) return;
    // Only change channel literals in the already verified, straight-line script.
    const src=U.spl.src.replace(/^([ \t]*vid\.(?:sel|knob)\b[^#\r\n]*?\bch[ \t]*=[ \t]*)[0-3]\b/gm,
      (_,prefix)=>prefix+a.ch);
    const next=readPixel(src);
    if (!next || next.ch!==a.ch) { Host.say('Set ch on the vid.sel and vid.knob lines in Script.'); return; }
    C.exec('spl.text',{value:src});
    p=next;
  }
  if (a.bypass!=null) {
    if (prior?.frame?.compare && !prior.busy) {
      try { prior.frame=prior.frame.compare(a.bypass); prior.bypass=a.bypass; }
      catch (e) { prior.error=/** @type {Error} */ (e).message; }
    }
    return;
  }
  if (prior && a.playing!=null) { prior.playing=a.playing; return; }
  if (prior && a.source!=null) { prior.source=a.source; return; }
  savedVideo=null;
  const knobs={...p.knobs,...(a.ch!=null ? prior?.knobs : null)};
  const sliders=p.program.graph?.nodes.filter(n=>n.slider) || [];
  const original=prior?.original || sliders.map(n=>Number(n.p?.v));
  const originalText=p.backdrop ? prior?.originalText ?? U.spl.src : undefined;
  if (p.backdrop && prior && originalText) {
    if (a.j!=null && (!(a.j in knobs) || !Number.isInteger(a.value) || a.value<0 || a.value>255)) return;
    let src;
    if (p.title!=null && (a.words!=null || a.j===9 || a.j===10)) {
      const key=a.words!=null?'text':a.j===9?'font':'look';
      const value=a.words??(a.j===9?A.vid.FONTS:A.vid.LOOKS)[a.value];
      if (typeof value!=='string') return;
      // Skip quoted phrases and comments containing e.g. font="NEWS".
      src=U.spl.src.replace(/#[^\n]*|(\b(text|font|look)\s*=\s*)?"(?:\\.|[^"\\])*"/g,
        (token,prefix,k)=>k===key ? prefix+JSON.stringify(value) : token);
    } else src=a.j==null ? originalText : backdropText(U.spl.src,a.j,a.value);
    const next=src.length<=20000 && readPixel(src);
    if (!next || next.backdrop!==p.backdrop || next.seed!==p.seed || next.program.name!==p.program.name ||
        (a.words!=null && next.title!==a.words) ||
        (a.j!=null && !window.S88Ops.equal(next.knobs,{...knobs,[a.j]:a.value}))) {
      Host.say(p.title!=null?'Check the title settings in Script.':'Check the speed and knob numbers in Script.'); return;
    }
    if (src!==U.spl.src) C.exec('spl.text',{value:src});
    Object.assign(knobs,next.knobs);
    p=next;
  } else if (sliders.length && a.ch==null && prior) {
    // Constants compile into the wipe. Edit only the named literal and
    // validate the new graph before replacing any text in the editor.
    if (a.j!=null && (!sliders[a.j] || !Number.isInteger(a.value))) return;
    const values=sliders.map((n,j)=>a.j==null ? original[j] : j===a.j ? a.value : n.p?.v);
    const src=U.spl.src.replace(/^(\s*\[\s*"([A-Za-z]\w*)"\s*,\s*"NUMBER"\s*,\s*-?\d+\s*,\s*-?\d+\s*,\s*\{\s*(?:"v"|v)\s*:\s*)-?\d+\b/gm,
      (row,prefix,id)=>{
        const j=sliders.findIndex(n=>n.id===id);
        return j<0 || values[j]===sliders[j].p?.v ? row : prefix+values[j];
      });
    const next=src.length<=20000 && readPixel(src);
    if (!next || !window.S88Ops.equal(next.program.graph?.nodes.filter(n=>n.slider).map(n=>n.p?.v),values)) {
      Host.say('Check the NUMBER row and its slider range in Script.'); return;
    }
    if (src!==U.spl.src) C.exec('spl.text',{value:src});
    p=next;
  } else if (a.j!=null) {
    if (!prior || !(a.j in knobs) || !Number.isInteger(a.value) || a.value<0 || a.value>255) return;
    Object.assign(knobs,prior.knobs,{[a.j]:a.value});
  }
  const d=/** @type {PixelDraft} */ ({...p,knobs,original,originalText,scroll:prior?.scroll,src:U.spl.src,base:M.song,source:prior?.source??false,
    frame:a.ch!=null ? undefined : prior?.frame,playing:prior?.playing??true,error:'',busy:true});
  pixel=d;
  try { d.frame=await A.vid.pixelFrame(d.base,d,a.j!=null ? prior?.frame?.position : 0,A.backdropEdit()?.scene); }
  catch(e) { d.error=/** @type {Error} */ (e).message; }
  finally { d.busy=false; }
}
// A song can contain a film as well. Only present a scene player when
// the first command builds the scene. Leave the song's save warning intact.
let checkedSource='', isPicture=false;
A.pictureScript = src=>{
  if (src!==checkedSource) {
    checkedSource=src;
    isPicture=/^\s*motion\.new\b/m.test(src) && P.parse(src).prog?.find(s=>s.k==='cmd')?.id==='motion.new';
  }
  return isPicture;
};
let recalledScene = /** @type {MotionScene|null} */ (null);
let picture = /** @type {PictureDraft|null} */ (null);
A.pictureDraft = () => picture && picture.src===U.spl.src && picture.base===M.song && picture.k===A.motion.ui().scene ? picture : null;
// Remember the latest request while the SPL libraries load. A late frame
// cannot replace a newer drag or an edit to a different scene.
let revision=0;
let pending=/** @type {Promise<void>|null} */ (null);
async function buildPicture(/** @type {PictureDraft|null} */ prior, /** @type {number | undefined} */ copyTo=undefined) {
  savedVideo=null;
  const id=++revision, base=M.song, src=U.spl.src, original=A.motion.ui().scene|0;
  const k=copyTo ?? original;
  const built=await preparePicture(base,k,src,prior,A.motion.scene(base,k)===recalledScene,copyTo!=null);
  if (id!==revision || src!==U.spl.src || M.song!==base || original!==A.motion.ui().scene) return;
  if (copyTo!=null) {
    if (!built.result.ok) { Host.say(built.result.error || 'Cannot preview the copy'); return; }
    C.exec('motion.scene',{value:k});
    Host.say('Preview in scene '+(k+1)+'. Run to keep it.');
  }
  picture=built;
}
/** @param {Song} base @param {number} k @param {string} src @param {PictureDraft|null} prior
 * @param {boolean} recall @param {boolean} copy @returns {Promise<PictureDraft>} */
async function preparePicture(base,k,src,prior,recall,copy) {
  const sc=A.motion.scene(base,k);
  const saved=sc && recall && sc.panel?.src===src ? sc.panel : null;
  const edit=copy ? undefined : prior?.revision ?? (saved && sc ? {slot:sc.slot,palette:new Map(),changed:false} : undefined);
  const libraries=prior?.libraries ?? new Map();
  const values={...(prior?.values ?? Object.fromEntries((saved?.controls || []).map(o=>[o.key,o.value])))};
  const built=await A.motion.draft(src,base,k,values,libraries,edit);
  savePicturePanel(built,src,k);
  const {result,song}=built;
  // Rebuild once with the saved controls. Preserve later hand edits and
  // scenes made by a different version of a library.
  if (edit && !prior && result.ok) {
    edit.palette=built.colours;
    edit.changed=!window.S88Ops.equal(sc,A.motion.scene(song,k));
  }
  const error=result.ok ? '' : (result.line ? 'Line '+result.line+'  ' : '')+result.error;
  const at=result.ok && prior ? Math.min(prior.at,A.motion.core.len(A.motion.scene(song,k))) : 0;
  return {...built,revision:edit,source:prior?.source ?? false,src,base,k,at,clock:prior?.clock ?? -1,playing:!error && (prior?.playing ?? true),error,values,libraries};
}
// Motion can audition a saved panel without replacing the text or draft in Design.
// Only an explicit request runs the saved source. Song and scene changes invalidate it.
let local = /** @type {PictureDraft|null} */ (null);
let localRequest = /** @type {Promise<void>|null} */ (null);
let serial=0;
A.sceneDraft=()=>local && local.base===M.song && local.k===A.motion.ui().scene ? local : null;
A.closeSceneDraft=()=>{ serial++; local=null; localRequest=null; };
async function rebuildScene(/** @type {PictureDraft|null} */ prior) {
  const id=++serial, base=M.song, k=A.motion.ui().scene, src=A.motion.scene(base,k)?.panel?.src;
  if (!src) return;
  const next=await preparePicture(base,k,src,prior,true,false);
  if (id!==serial || base!==M.song || k!==A.motion.ui().scene) return;
  if (next.error || next.revision?.changed || !next.revision) {
    Host.say(next.error || 'This scene has other edits. Open Script and choose Copy to keep both.');
    if (prior) prior.values=Object.fromEntries(prior.widgets.map(o=>[o.key,o.value]));
    return;
  }
  local=next;
}
/** @param {PictureDraft} d @param {number=} at */
function playPicture(d,at) {
  const length=A.motion.core.len(A.motion.scene(d.song,d.k));
  d.clock=-1;
  if (at!=null) {
    d.playing=false;
    d.at=Host.clamp(at,0,length);
  } else {
    if (!d.playing && d.at>=length) d.at=0;
    d.playing=!d.playing;
  }
}
async function sceneControl(/** @type {string} */ action, /** @type {number=} */ at) {
  if (action==='cancel') return A.closeSceneDraft();
  if (action==='open') {
    A.closeSceneDraft();
    return localRequest=rebuildScene(null);
  }
  const id=serial;
  await localRequest;
  const d=A.sceneDraft();
  if (!d || id!==serial) return;
  if (action==='play') return playPicture(d,at);
  if (action!=='apply') return;
  const ops=window.S88Ops.diff(d.base,d.song);
  Doc.seal();
  if (ops.length && !Doc.dispatch(ops,{label:'UPDATE PICTURE'})) {
    Host.say('Check the picture settings'); return;
  }
  if (!d.playing) A.motion.ui().at=Math.round(d.at);
  A.closeSceneDraft();
}
A.refreshPicture=async d=>{
  if (d===A.sceneDraft()) return localRequest=rebuildScene(d);
  if (d!==A.pictureDraft()) return;
  pending=buildPicture(d);
  await pending;
};
// The chip plays the baked shapes. Source is only read on an explicit reopen.
/** @param {PictureBuild} built @param {string} src @param {number} k */
function savePicturePanel(built,src,k) {
  if (!built.result.ok || !built.widgets.length) return;
  const sc=A.motion.scene(built.song,k);
  if (!sc) return;
  const controls=built.widgets.map(({key,value})=>({key,value}));
  built.song=window.S88Ops.applyAll(built.song,A.motion.sceneOps(built.song,k,{...sc,panel:{src,controls}}));
}
// Commit only the resulting changes, skipping intermediate poses. No part of a failed
// script reaches the document, and a scene occupied before Preview is safe.
async function runPicture(/** @type {string} */ src) {
  const base=M.song, k=A.motion.ui().scene|0, editor=U.spl.src;
  const id=revision;
  if (pending) await pending;
  const d=A.pictureDraft();
  const built=d?.src===src ? d : await A.motion.draft(src,base,k);
  if (built!==d) savePicturePanel(built,src,k);
  const edit=built===d ? d?.revision : undefined;
  const r={...built.result};
  if (id!==revision || editor!==U.spl.src || M.song!==base || k!==A.motion.ui().scene)
    return {...r,ok:false,error:'Scene or script changed. Run again.'};
  if (r.ok && edit?.changed) {
    r.ok=false; r.error='The scene has other edits. Choose an empty scene to keep both.';
  } else if (r.ok && !edit && A.motion.scene(base,k)) {
    r.ok=false; r.error='Choose an empty scene in Motion first';
  }
  if (r.ok) {
    Doc.seal();
    const ops=window.S88Ops.diff(base,built.song);
    if (!ops.length || Doc.dispatch(ops,{label:edit?'UPDATE PICTURE':'RUN'})) {
      A.motion.ui().sel=built.selection.sel;
      A.motion.ui().at=built.selection.at;
      const scene=A.motion.scene(M.song,k);
      if (src===editor && scene?.slot!=null && scene.slot>=0) rememberVideo({slot:scene.slot});
      if (edit && d) {
        recalledScene=A.motion.scene(M.song,k);
        d.base=M.song;
        d.song=M.song;
        edit.palette=d.colours;
      }
    } else { r.ok=false; r.error='Check the picture settings'; }
  }
  U.spl.out=r.out.slice(-200); U.spl.err=r.error||''; U.spl.ran=r.ok?r.cmds:0;
  return r;
}
C.defs('global', [
  { id:'design.signal',args:{n:'int?',sweep:'bool?'},label:'LOOP',icon:'loop',
    tip:'Repeat the test sound through the chip. Play a key to change its pitch.',
    when:()=>!!(test.draft || test.voice),whyNot:'Open a test signal',gen:()=>({}),
    run:(c,a)=>{
      if (A.aud.on) A.auditionStop(false);
      if (a.n!=null) {
        test.key=Host.clamp(a.n,0,127); test.sweep=false;
      } else if (a.sweep!=null) {
        test.sweep=a.sweep; test.loop=true; test.key=null;
      } else if (test.loop) {test.stop();return;}
      else test.loop=true;
      if (test.voice) startVoiceTest(); else startTest();
    } },
  { id:'design.hear',args:{note:'int?'},label:'HEAR',icon:'speaker',
    tip:c=>{const p=c.s.micro?.[U.design.prog];return p?.tool==='VOICE'?'Play this design as a note, as a track would, with no track':'Play the test buzz through this design';},
    when:c=>{const p=c.s.micro?.[U.design.prog];return !!p && (p.tool==='VOICE' ? !!p.wave : !!p.code?.length);},
    whyNot:'Open a voice or an effect design on DESIGN',gen:(c,r)=>({note:36+Math.floor(r()*36)}),run:(c,a)=>{hearDesign(a.note);} },
  { id:'design.hearOn',args:{},label:'HEAR AS I TURN',icon:'speaker',on:()=>!!U.design.hear,
    tip:'Play the design again each time a knob turns or a cable moves',when:()=>true,whyNot:'',gen:()=>({}),
    run:()=>{U.design.hear=U.design.hear?0:1; if (U.design.hear && C.can('design.hear',{})) hearDesign();} },
  { id:'design.preview',args:{k:'int?',value:'int?',hit:'bool?',side:'bool?',note:'int?',hold:'int?',velocity:'int?',dry:'bool?',band:'int?'},
    label:'TEST EFFECT',icon:'speaker',tip:'Try this effect before applying it. Knobs edit the SPL draft.',
    when:c=>!!bench && A.designProg(c.s)===bench.design,whyNot:'Open an SPL effect in Design',gen:()=>({}),
    run:(c,a)=>{if (bench) previewEffect(a,bench.design,bench.src);} },
  { id:'spl.effect',args:{k:'int?',value:'int?',source:'bool?',hit:'bool?',side:'bool?',note:'int?',hold:'int?',velocity:'int?',dry:'bool?',band:'int?'},label:'PREVIEW',icon:'pMix',
    tip:'Compare a test sound before and after this effect.',when:()=>!!A.effectPlan(U.spl.src),
    whyNot:'Open a single effect block',gen:()=>({}),run:(c,a)=>previewEffect(a) },
  { id:'spl.applyEffect',args:{},label:'ADD EFFECT',icon:'link',
    tip:c=>'Save these settings in Design and add the effect to '+(c.tr?.name || 'the selected track')+'. Undo removes both.',
    when:c=>!effectBlocker(c),whyNot:effectBlocker,gen:()=>({}),run:applyEffect },
  { id:'spl.applyVoice',args:{},label:'USE VOICE',icon:'link',
    tip:c=>'Save the voice and replace operator '+'ABCD'[U.op]+' on '+(c.tr?.name || 'the selected track')+'. Undo restores the previous sound.',
    when:c=>!voiceBlocker(c),whyNot:voiceBlocker,gen:()=>({}),run:applyVoice },
  { id:'spl.voice',args:{k:'int?',value:'int?',source:'bool?',hear:'bool?'},label:'PREVIEW',icon:'pSound',
    tip:'Print a cycle on the DSP-88 without changing the song.',when:()=>A.voiceScript(U.spl.src),
    whyNot:'Open a voice script first',gen:()=>({}),run:(c,a)=>previewVoice(a) },
  { id:'spl.video',args:{},label:'IN VIDEO',icon:'pVid',
    tip:'See the saved scene in Sequence. Choose where to place a new scene.',
    when:()=>A.hasSavedVideo() && !A.vid.playing() && !A.vid.override && !A.render?.job,
    whyNot:'Save a scene and stop playback first',gen:()=>({}),run:showVideo },
  { id:'spl.savePicture',args:{copy:'bool?',only:'bool?'},label:(c,a)=>a.only?'THIS CLIP':a.copy?'SAVE COPY':'SAVE SCENE',icon:'filmMotion',
    tip:(c,a)=>a.only?'Give this clip its own scene. Keep its timing, wipe and Mangles.':'Keep this preview in Video Scenes. Leave the layers and cuts alone.',
    when:(c,a)=>{
      const d=A.pixelDraft();
      if (!d?.frame || d.busy || d.error || A.pixelEdit()) return false;
      if (a.only) return !!A.backdropClip();
      return a.copy ? !!sceneTarget() : d.program.kind==='GEN' && !sceneTarget();
    },whyNot:'Preview a picture from Script first',gen:()=>({}),run:(c,a)=>{
      if (!a.copy && !a.only) return savePicture();
      const target=sceneTarget();
      if (!target) return;
      const result=updateBackdrop(target,U.spl.src,true,!!a.only);
      Host.say(result.ok ? 'Saved '+sceneTarget()?.scene.name : result.error);
    } },
  { id:'spl.picture',args:{ch:'int?',words:'str?',bypass:'bool?',scene:'str?',copy:'bool?',at:'int?',source:'bool?',playing:'bool?',j:'int?',value:'int?'},label:'PREVIEW',icon:'pVid',
    tip:'Preview a scene, source, effect or wipe without changing the song.',
    when:(c,a)=>a?.scene ? !!A.motion.scene(M.song)?.panel?.src : A.pictureScript(U.spl.src)||!!A.pixelPlan(U.spl.src),whyNot:'Open a scene, source, effect or wipe',
    gen:()=>({}),run:async(c,a)=>{
      if (a.scene) return sceneControl(a.scene,a.at);
      const p=A.pixelPlan(U.spl.src);
      if (a.copy) {
        if (pending) await pending;
        const d=A.pictureDraft();
        if (!d?.revision || d.error) return;
        const k=A.motion.nextScene(M.song);
        pending=buildPicture(d,k);
        return pending;
      }
      if (p) return previewPixel(p,a);
      const d = A.pictureDraft();
      if (d && !d.error) {
        if (a.source!=null) { d.source=a.source; return; }
        return playPicture(d,a.at);
      }
      pending=buildPicture(null);
      await pending;
    } },
  { id: 'spl.text', args: { value: 'str' }, label: 'SCRIPT', noIcon: 'typed', tip: 'The script',
    gen: () => ({ value: U.spl.src }), run: (c, a) => { A.closePanel(); savedVideo=null; recalledScene=null; if (!String(a.value).trim()) { recalledPixel=null; recalledBackdrop=null; }
      revision++; picture=null; pixel=null; voice=null; pending=null;
      effect=test.loop && typing?.src===a.value && A.effectDraft() ? typing : null;
      typing=null;
      U.spl.out = []; U.spl.ran = 0; U.spl.src = String(a.value).slice(0, 20000); U.spl.err = ''; } },
  { id: 'spl.listen', args: { draft: 'bool' }, label: (c,a) => a.draft ? 'DRAFT' : 'SONG', icon: 'play',
    tip: (c,a) => a.draft ? 'Hear the edited move once without changing the song' : 'Hear the transition currently in this section',
    on: (c,a) => !!M.status?.remix?.transition && !!M.status.remix.preview === a.draft && A.sectionAtBar(M.heardSteps()/16) === U.arrange.at,
    when: () => !!M.song.sections[U.arrange.at] && U.spl.src.includes('section.transition'),
    whyNot: 'Open a transition script and choose a section in Arrange',
    gen: () => ({draft:true}), run: (c,a) => A.listenTransition(a.draft) },
  { id: 'spl.run', args: {}, label: 'RUN', icon: 'play', when: () => !!U.spl.src.trim(), whyNot: () => 'Write a script first', tip: 'Run the script',
    gen: () => ({}), run: () => roomScript(U.spl.src) && A.roomRun ? A.roomRun(U.spl.src).then(id => { U.spl.err = ''; Host.say('YOUR STUDIO ' + id.toUpperCase() + ' IS OPEN, AND KEPT WITH THE OTHERS'); },
      (/** @type {any} */ e) => { U.spl.err = String(e.message || e); Host.say(e.line ? 'LINE ' + e.line + ': ' + e.message : String(e.message || e)); }) : A.splRun(U.spl.src).then(r => {
      if (!r.ok) return Host.say(r.line ? 'LINE ' + r.line + ': ' + r.error : r.error);
      if (r.studio) return;
      const updated=A.backdropEdit();
      if (updated) return Host.say('Updated '+updated.scene.name);
      if (A.pixelPlan(U.spl.src)?.backdrop) return Host.say('Saved in Video Scenes');
      const edit=A.pixelEdit();
      if (edit) return Host.say('Updated channel '+(edit.ch+1));
      const program = A.splBuilt();
      if (program) return Host.say(program.name + '   ' + (C.can('design.use', {}) ? C.tipOf('design.use', {}) : C.whyNot('design.use', {})));
      Host.say(A.scriptPanel() ? 'PREVIEW' : 'RAN ' + r.cmds + (r.cmds === 1 ? ' COMMAND' : ' COMMANDS'));
    }) },
  { id: 'spl.open', args: { name: 'str', preview:'bool?', ch:'int?', layer:'int?', bar:'int?', clip:'bool?' }, label: (c, a) => a.name ? String(a.name).toUpperCase() : 'OPEN SCRIPT', icon: 'open', when: (c, a) => !!A.splFind(String(a.name || '')),
    whyNot: 'Name one of the machine\'s scripts: songs/fugue, studios/tape-study, east, house',
    tip: (c, a) => a.name ? 'Open ' + A.splFind(String(a.name)) : 'Open a script',
    gen: (c, r) => { const k = SHIPPED[Math.floor(r() * SHIPPED.length)]; return { name: pathOf(k.kind, k.files[Math.floor(r() * k.files.length)]) }; },
    run: (c, a) => {
      const name=String(a.name);
      if (a.preview && Host.openStudio && name.startsWith('studios/') && A.splStudios.includes(name.slice(8))) {
        Host.openStudio(name.slice(8));
        return null;
      }
      return A.splOpen(name).then(async o => {
        if (o.ok && a.layer>=0 && a.layer<4 && a.bar>=0 && a.bar<=999) destination={ch:a.layer,bar:a.bar,clip:!!a.clip};
        if (o.ok && (a.preview || o.path.startsWith('effects/')) && A.effectPlan(o.src)) {
          // The touch editor has its own inline Preview hint. A toast here
          // would cover the very controls it asks the player to try.
          C.exec('spl.effect',{});
          return null;
        }
        if (o.ok && A.voiceScript(o.src) && (a.preview || (o.path.startsWith('voices/')))) { await C.exec('spl.voice',{}); return null; }
        if (o.ok && (A.backdropEdit() || pixelTarget() || ((a.preview || o.path.startsWith('backdrops/')) && (A.pictureScript(o.src) || A.pixelPlan(o.src))))) {
          await C.exec('spl.picture',a.ch!=null && !pixelTarget() ? {ch:a.ch} : {});
          return null;
        }
        Host.say(o.ok ? A.splOpenHint(o.path, o.src) : 'No script called ' + a.name);
        return null;
      });
    } },
  { id: 'spl.example', args: {}, label: 'EXAMPLE', icon: 'studyCode', tip: 'Example script', gen: () => ({}),
    run: () => A.splOpen('examples/first').then(o => { if (!o.ok) Host.say('Could not load examples/first'); return null; }) },
  { id: 'spl.insert', args: { id: 'str', include:'list?' }, label: (c, a) => a.id ? String(a.id) : 'INSERT', icon: 'plus', when: (c, a) => host.has(String(a.id)),
    tip: (c, a) => 'Insert ' + (a.id || 'a command'), gen: () => ({ id: 'song.bpm' }),
    run: (c, a) => {
      const line=A.splTemplate(a.id,a.include);
      const value = (U.spl.src && !U.spl.src.endsWith('\n') ? U.spl.src + '\n' : U.spl.src) + line + '\n';
      if (value.length>20000) return Host.say('Make room for another command in the script.');
      C.exec('spl.text',{value}); } },
]);
})();
