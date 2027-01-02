// STELLATE 88 core: ARRANGE, the sections and scenes (docs/STELLATE88.md 11) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const words = window.S88L10n.t;
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const U = window.S88State.U;
const C = window.S88C;
const O = window.S88Ops;
const E = window.S88Edits;
const X = window.S88Transport;
const clamp = Host.clamp;
const A = window.S88App;
/** @type {[string, string, string][]} */
const VIEWS = [['ARRANGE', 'pSong', 'The song: scenes, sections and the patterns each track plays'],
  ['FORM', 'cube16', 'The song\'s form: each scene a place, the sections a path through them']];
/** @param {number} k @param {number} t @param {number} [pattern] */
function openNotes(k, t, pattern) {
  A.selectTrack(t);
  U.roll.editCell = { k, t, p: pattern ?? M.song.tracks[t].patterns.length, existing: pattern != null, ...(pattern != null && { scene: E.sceneOf(M.song, k)?.id }) };
  U.roll.tool = 0; U.roll.sel = []; U.roll.lane = -1; U.roll.xs = 0;
  U.arrange.at = k;
  Host.go('notes');
}
/** @param {number} k @param {number} t @param {number} source @param {Op} op @param {number} [from] */
function openCopy(k,t,source,op,from=k) {
  const prev=U.roll.editCell;
  const chain=prev?.t===t && prev.k===from && prev.p===source ? prev.copies : undefined;
  openNotes(k,t);
  const cell=U.roll.editCell;
  if (!cell) return;
  cell.copies=chain || new WeakMap();
  cell.copies.set(op,{source,target:cell.p,from,to:k});
  cell.pendingCopy=op;
}
// A panel can commit its preview into a new pattern in the same undo step.
A.copyCellNotes=(c,k,t,edit)=>{
  const source=E.sceneOf(c.s,k)?.pats[t], ops=E.copyCell(c.s,k,t);
  if (source==null || !ops.length) return [];
  const target=c.s.tracks[t].patterns.length;
  if (edit) {
    ops.push(O.set(['tracks',t,'patterns',target,edit.field],edit.value));
    A.selectAfterEdit(c,ops,edit.selection,target);
  }
  openCopy(k,t,source,ops[0]);
  return ops;
};
// The sequencer measures a division in sixteenths. Triplet grids have 12 or 24 steps per bar.
/** @param {number} div */
const K = window.S88Cells, msg = /** @type {any} */ (window).S88L10n.t;
/** what can be done to a clip where it is. make: its ops, or why not; ask: arguments for the fuzzer, from where the clip starts and ends
 * can: why not, before it is done ('' it can be): quick, for a drag asks it each time the pointer moves. What only the edit itself can tell, it says itself
 * @type {{ id: string, args: Record<string, string>, label: string, icon: string, tip: string, can: (s: Song, a: CommandArgs) => string, make: (s: Song, a: CommandArgs) => { ops?: Op[], why?: string }, ask: (r: () => number, from: number, to: number) => CommandArgs }[]} */
const CLIPS = [
  { id: 'cell.move', args: { to: 'num', toT: 'int?', copy: 'bool?' }, label: 'MOVE CLIP', icon: 'hand', tip: 'Put a clip at another bar, on this track or another one of its kind. With copy, the first one stays',
    can: (s, a) => K.fits(s, a.t, a.at, a.toT ?? a.t), make: (s, a) => K.move(s, a.t, a.at, a.to, a.toT ?? a.t, !!a.copy), ask: (r, from) => ({ to: Math.max(0, from + rnd(r, 9) - 4), copy: r() < 0.3 }) },
  { id: 'cell.repeat', args: {}, label: 'DUPLICATE CLIP', icon: 'dup', tip: 'The same clip again, right after itself',
    can: (s, a) => K.fits(s, a.t, a.at),
    make: (s, a) => {
      const c = /** @type {CellView} */ (K.at(s, a.t, a.at));
      return K.move(s, a.t, a.at, c.to / K.steps(s.tracks[a.t]), a.t, true);
    }, ask: () => ({}) },
  { id: 'cell.trim', args: { from: 'num?', to: 'num?' }, label: 'TRIM CLIP', icon: 'right', tip: 'Where a clip starts and where it ends, in bars. Longer than its notes, it goes round again',
    can: (s, a) => K.reaches(s, a.t, a.at, a.from ?? null, a.to ?? null).why || '', make: (s, a) => K.trim(s, a.t, a.at, a.from ?? null, a.to ?? null), ask: (r, from, to) => (r() < 0.5 ? { from: from + (to - from) / 2 } : { to: from + (to - from) / 2 }) },
  { id: 'cell.split', args: {}, label: 'SPLIT CLIP', icon: 'noteCut', tip: 'Cut a clip in two at a bar or a beat of it',
    can: (s, a) => K.cuts(s, a.t, a.at), make: (s, a) => K.split(s, a.t, a.at), ask: (r, from, to) => ({ at: (from + to) / 2 }) },
  { id: 'cell.clear', args: {}, label: 'REMOVE CLIP', icon: 'trash', tip: 'Take a clip off the song. The track rests there, and its notes are kept',
    can: (s, a) => K.fits(s, a.t, a.at), make: (s, a) => K.clear(s, a.t, a.at), ask: () => ({}) },
  { id: 'cell.paste', args: {}, label: 'PASTE CLIP', icon: 'dup', tip: 'The clip that was copied, put down at a bar of a track',
    can: (s, a) => (A.clipKept?.clip ? 'A recording was copied. Paste it on a track of recordings' : K.takes(s, a.t, A.clipKept)), make: (s, a) => K.paste(s, a.t, a.at, A.clipKept, A.clipKept.song !== window.S88Doc.loads), ask: () => ({}) },
];
/** Several clips, each by its track and a bar it plays in: the same done to one after the other, or to none if one of them cannot. What
 * is written is what is new at the end, once. @param {Song} s @param {[number, number][]} list
 * @param {(s: Song, t: number, at: number) => { ops?: Op[], why?: string }} f @param {(s: Song) => { ops?: Op[], why?: string }} [more] what is done last, to the recordings
 * @returns {{ ops?: Op[], why?: string }} */
const eachClip = (s, list, f, more) => {
  let now = s;
  for (const [t, at] of list) { const x = f(now, t, at); if (x.why) return { why: x.why }; now = O.applyAll(now, x.ops || []); }
  if (more) { const x = more(now); if (x.why) return { why: x.why }; now = O.applyAll(now, x.ops || []); }
  /** @type {Op[]} */ const ops = [], was = /** @type {any} */ (s), is = /** @type {any} */ (now);
  is.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ t) => { for (const k of Object.keys(tr)) if (tr[k] !== was.tracks[t][k]) ops.push(O.set(['tracks', t, k], tr[k])); });
  for (const k of Object.keys(is)) if (k !== 'tracks' && is[k] !== was[k]) ops.push(O.set([k], is[k]));
  return { ops };
};
/** those in front go first, so that none lies down on one that is still to go @param {[number, number][]} list @param {number} by @param {number} down */
const frontFirst = (list, by, down) => [...list].sort((a, b) => (b[0] - a[0]) * Math.sign(down) || (b[1] - a[1]) * (Math.sign(by) || 1));
const listHelp = 'Give clips as [track, bar] pairs, both from 0. For example, [[0, 0], [1, 4]]';
/** Identify stale selections without changing any of the remaining clips.
 * @param {Song} s @param {[number, number][]} list */
function missingClips(s, list) {
  if (!isList(list)) return listHelp;
  const missing = list.filter(q => !s.tracks[q[0]] || (sound(s, q) ? A.recordings.why(s, q).startsWith('No clip') : !K.at(s, q[0], q[1])));
  return missing.length ? 'No clip at ' + missing.map(([t, bar]) => `[${t}, ${bar}]`).join(', ') : '';
}
/** @param {unknown} l @returns {l is [number, number][]} */
const isList = (l) => Array.isArray(l) && l.length > 0 && l.every(q => Array.isArray(q) && (q.length === 2 || q.length === 3 && Number.isInteger(q[2])) && Number.isInteger(q[0]) && Number.isFinite(q[1]));
/** is a clip of a list a recording, and not notes @param {Song} s @param {number[]} q */
const sound = (s, q) => A.recordings.on(s.tracks[/** @type {number} */ (q[0])]);
/** the clips that were copied together, from the track and the bar they are put down at @param {CommandArgs} a */
const keptAt = a => (A.clipKept?.several?.items || []).map((/** @type {any} */ q) => ({ t: a.t + q.down, at: a.at + q.along, kept: q.kept }));
/** @type {{ id: string, args: Record<string, string>, label: string, icon: string, tip: string, can: (s: Song, a: CommandArgs) => string, make: (s: Song, a: CommandArgs) => { ops?: Op[], why?: string } }[]} */
const SEVERAL = [
  { id: 'cell.moveAll', args: { list: 'list', by: 'num', down: 'int?', copy: 'bool?' }, label: 'MOVE CLIPS', icon: 'hand', tip: 'Move several clips together, so many bars along and so many tracks down. With copy, the first ones stay',
    can: (s, a) => a.down && a.list.some((/** @type {number[]} */ q) => sound(s, q)) ? msg('hands-recording-stays') : a.list.some((/** @type {number[]} */ q) => q[1] + a.by < 0 && Math.abs(q[1] + a.by) > 1e-6) ? 'There is no bar before the first' : a.list.map((/** @type {number[]} */ q) => sound(s, q) ? A.recordings.why(s, q, !!a.copy) : s.tracks[q[0] + (a.down || 0)] ? K.fits(s, q[0], q[1], q[0] + (a.down || 0)) : 'There is no track there').find(Boolean) || '',
    make: (s, a) => { const own = a.list.filter((/** @type {number[]} */ q) => sound(s, q)), x = eachClip(s, frontFirst(a.list.filter((/** @type {number[]} */ q) => !sound(s, q)), a.by, a.down || 0), (now, t, at) => { const c = K.at(now, t, at); return c ? K.move(now, t, at, c.from / K.steps(now.tracks[t]) + a.by, t + (a.down || 0), !!a.copy) : { ops: [] }; }, now => A.recordings.put(now, a.copy ? [] : own, own.map((/** @type {number[]} */ q) => ({ t: q[0], clip: A.recordings.kept(s, q).clip, at: q[1] + a.by })))); return x; } },
  { id: 'cell.clearAll', args: { list: 'list' }, label: 'REMOVE CLIPS', icon: 'trash', tip: 'Take several clips off the song together. Their notes are kept',
    can: (s, a) => a.list.map((/** @type {number[]} */ q) => sound(s, q) ? A.recordings.why(s, q) : K.fits(s, q[0], q[1])).find(Boolean) || '', make: (s, a) => eachClip(s, a.list.filter((/** @type {number[]} */ q) => !sound(s, q)), K.clear, now => A.recordings.put(now, a.list.filter((/** @type {number[]} */ q) => sound(s, q)))) },
  { id: 'cell.pasteAll', args: { t: 'int', at: 'num' }, label: 'PASTE CLIPS', icon: 'dup', tip: 'The clips that were copied together, put down as they stood: the first on this track, the earliest at this bar',
    can: (s, a) => { const l = keptAt(a); return !l.length ? 'Copy several clips first' : l.map((/** @type {any} */ q) => !s.tracks[q.t] ? 'There is no track there' : sound(s, [q.t]) !== !!q.kept.clip ? msg('hands-other-kind') : q.kept.clip ? '' : K.takes(s, q.t, q.kept)).find(Boolean) || ''; },
    make: (s, a) => { const all = keptAt(a), l = all.filter((/** @type {any} */ q) => !q.kept.clip); let i = 0; return eachClip(s, l.map((/** @type {any} */ q) => [q.t, q.at]), (now, t, at) => { const { kept } = l[i++]; return K.paste(now, t, at, kept, kept.song !== window.S88Doc.loads); }, now => A.recordings.put(now, [], all.filter((/** @type {any} */ q) => q.kept.clip).map((/** @type {any} */ q) => ({ t: q.t, clip: q.kept.clip, at: q.at })))); } },
];
const stepsPerBar = (div = 1) => 16 / (M._internal.DIV_STEPS[div] || 1);
// Draw only the visible window. Hidden steps remain in the pattern for later resizing.
/** @type {ArrangeParts['eachHit']} */
function eachHit(p,drums,from,to,draw) {
  const length=(/** @type {Note} */ q)=>drums?E.padLength(p,q.n):p.len;
  let lo=Infinity, hi=-Infinity;
  for (const q of p.notes) if (q.s<length(q)) {
    lo=Math.min(lo,q.n); hi=Math.max(hi,q.n);
  }
  for (const q of p.notes) {
    const period=length(q);
    if (period<1 || q.s>=period || q.s>=to) continue;
    const duration=q.l||1, pitch=(q.n-lo)/Math.max(1,hi-lo);
    const first=Math.max(0,Math.floor((from-q.s-duration)/period)+1);
    for (let s=q.s+first*period;s<to;s+=period)
      draw(Math.max(from,s),Math.min(to,s+duration),pitch,q.n);
  }
}
// Repeated sections share a clock. A ping-pong move needs both passes
// before it returns to the start. One-shot moves hold their last value.
A.loopSpan=(section,div,length,play)=>{
  const len=play==='PINGPONG'?length*2:length;
  const steps=section.bars*(section.repeat||1)*stepsPerBar(div);
  const once=play==='ONCE', tail=once && steps>=len?0:steps%len;
  const loops=Math.floor(steps/len);
  const summary=once?'One pass':loops+(loops===1?' loop':' loops')+
    (tail?' + '+tail+(tail===1?' step':' steps'):'');
  return {len,steps,tail,summary};
};
// Both cell menus can lead straight to a loop with its own clock.
A.cellLoops=(s,k,t)=>{
  const tr=s.tracks[t], pat=tr?.patterns[E.sceneOf(s,k)?.pats[t]??-1];
  if (!pat || tr.mode===4) return [];
  /** @type {MenuItem[]} */
  const items=[];
  /** @param {string} label @param {number} length @param {{pad:number}|{lane:number}} target @param {string} [play] */
  function add(label,length,target,play) {
    const span=A.loopSpan(s.sections[k],tr.div,length,play);
    const hint=span.summary.toUpperCase();
    const size=length+(length===1?' STEP':' STEPS');
    items.push({cmd:'cell.editNotes',args:{k,t,...target},label:label+' / '+size,icon:'pad' in target?'mDRUMS':'steps',
      hint,tip:label+' / '+size+'. '+span.summary+'. Edit everywhere this pattern plays.'});
  }
  if (tr.mode===3) pat.padSteps?.forEach((n,pad)=>{
    if (n) add(A.padName(tr,pad),n,{pad});
  });
  pat.lanes.forEach((lane,j)=>{
    if (lane.on===0 || lane.play==='ONCE' || (!lane.steps && lane.play!=='PINGPONG')) return;
    add(A.laneDstLabel(lane.dst,{...C.ctx(),s,t,tr,pat}),lane.steps||pat.len,{lane:j},lane.play);
  });
  return items;
};
// A pattern returns to step one on a bar line when its length divides
// bars * stepsPerBar. Combine those periods, including triplet grids.
/** @type {(a:number,b:number)=>number} */
const gcd=(a,b)=>b?gcd(b,a%b):a;
A.sectionCycle=(song,k,tracks)=>{
  const section=song.sections[k], scene=section && E.sceneOf(song,k);
  if (!scene) return null;
  let period=1;
  for (const [t,tr] of song.tracks.entries()) {
    if (tracks && !tracks.includes(t)) continue;
    const pat=tr.patterns[scene.pats[t]];
    if (!pat || tr.mode===4) continue;
    const lengths=tr.mode===3 && pat.padSteps ? [pat.len,...pat.padSteps] : [pat.len];
    for (const lane of pat.lanes||[]) {
      if (lane.on===0 || lane.play==='ONCE') continue;
      if (lane.play==='PINGPONG') lengths.push(2*(lane.steps||pat.len));
      else if (lane.steps) lengths.push(lane.steps);
    }
    for (const length of lengths) {
      if (!length) continue;
      const bars=length/gcd(length,stepsPerBar(tr.div));
      period=period/gcd(period,bars)*bars;
      if (!Number.isSafeInteger(period)) return {period:Infinity,bars:Infinity,aligned:false,
        label:'Over 256 bars',tip:'The next full cycle exceeds 256 bars.'};
    }
  }
  if (period===1) return null;
  // Repeats run continuously. The editable length is per repeat.
  const repeat=section.repeat||1, unit=period/gcd(period,repeat);
  const bars=Math.ceil(section.bars/unit)*unit, aligned=bars===section.bars;
  const label='Fit loops / '+bars+' bars';
  const tip='Patterns line up every '+period+' bars. '+(aligned?'This section ends there.':
    bars>256?'The next full cycle exceeds 256 bars.':'Set section '+(k+1)+' to '+bars+' bars'+(repeat>1?' per repeat':'')+'.');
  return {period,bars,aligned,label,tip};
};
// Offer a variation only when the source section is unambiguous.
A.variation=(k,t)=>{
  const args={k,vary:t};
  if (k==null || !C.when('section.copy',args)) return null;
  return {cmd:'section.copy',args,label:'VARIATION',icon:'scoreCopy',hint:'AFTER '+(k+1)};
};
// A first phrase and its variation. Both displays use the actual cell commands so
// every edit follows the same pattern limits, linked scenes and undo history.
A.sceneGuide = (s,k) => {
  const scene = E.sceneOf(s,k);
  if (!scene || s.sections.length > 2) return null;
  const eligible = s.tracks.map((tr,t) => ({tr,t,p:tr.patterns[scene.pats[t]]}))
    .filter(({tr,p}) => p && tr.mode !== 4 && !tr.mute);
  const written = eligible.filter(({p}) => p.notes.length);
  const parts = written.length ? written : eligible;
  const part = parts.find(o => o.t === U.track) || parts[0];
  if (!part) return null;
  const {tr,t,p} = part, args = {k,t};
  const name = tr.name.length > 12 ? tr.name.slice(0,11)+'…' : tr.name;
  if (s.sections.length === 1 && written.length && C.when('section.copy',{k})) {
    const sec=s.sections[k], steps=sec.bars*(sec.repeat || 1)*stepsPerBar(tr.div);
    const loops=Math.floor(steps/p.len), tail=steps%p.len;
    const line=!loops ? name+' plays '+steps+' of '+p.len+' steps.'
      : tail ? name+' plays '+loops+(loops===1?' loop':' loops')+' + '+tail+(tail===1?' step.':' steps.')
      : loops===1 ? name+' plays once.' : 'This section plays '+name+' '+loops+' times.';
    const action=A.variation(k,t);
    const compact=name+' / '+(!loops ? steps+' of '+p.len+' steps' : loops+'x'+(tail?' + '+tail+' steps':''));
    return {line,compact,tip:action ? 'Edit a copy in section 2.' : 'Copy the scene to change parts.',action};
  }
  const shared = scene.pats[t] === E.sceneOf(s,1-k)?.pats[t];
  if (shared && !C.when('cell.copyNotes',args)) return null;
  return {
    line:shared ? '1 and 2 share '+name+'.' : name+' in section '+(k+1),
    tip:shared ? 'Copy for section '+(k+1)+' only.' : written.length ? 'Try a different ending.' : 'Draw two notes. Press Play.',
    action:{cmd:shared ? 'cell.copyNotes' : 'cell.editNotes', args, label:shared ? 'COPY NOTES' : 'EDIT NOTES'}
  };
};
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const secArgs = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => c.s.sections.length ? { k: rnd(r, c.s.sections.length) } : null;
/** how many parts the run around a section has (BUILD 1/1, BUILD 1/2) */
const runLen = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const [x, y] = E.runOf(c.s, a.k); return y - x + 1; };
const hasSec = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!c.s.sections[a.k];
const sceneName = (/** @type {Song} */ s, /** @type {number} */ k) => (E.sceneOf(s, k) || {}).name || '?';
const soundName = (/** @type {Song} */ s, /** @type {number} */ t, /** @type {number} */ v) => { const tr = s.tracks[t] || {}; return v > 0 ? ((tr.sounds || [])[v - 1] || {}).name || 'SOUND ' + (v + 1) : (tr.patch && tr.patch.name) || tr.name || 'ITS OWN SOUND'; };
C.need('arrange.section', hasSec, 'a section of the song (k)');
// each TRANSITION mode's picture (Remix pads draw the same)
/** @type {Record<string, string>} */
const TX_ICON = Object.fromEntries(M.TRANSITIONS.map(t => [t.name, t.icon]));
TX_ICON.SPL = 'pencil';
/** @param {CommandArgs} a */
function validScore(a) {
  return /^[A-Z][A-Z0-9 ]{0,14}$/.test(a.mode) && Array.isArray(a.steps) && a.steps.length >= 1 && a.steps.length <= 16 &&
    a.steps.every(s => s && M.TX_OPS.includes(s.op) && Number.isInteger(s.parts) && s.parts >= 1 && s.parts <= 16 &&
      (a.steps.length === 1 || (s.op !== 'AUTO' && s.op !== 'SPLICER')));
}
A.txIcon = (/** @type {string} */ m) => TX_ICON[m] || 'right';
// Bars are zero-based in the transport. Show the first affected beat on
// the song ruler. Leave a bar to fill the rolling buffer when possible.
A.transitionWindow=(k,start=E.sectionStart(M.song,k),draftOp)=>{
  const section=M.song.sections[k], end=start+section.bars*(section.repeat||1);
  const requested=section.transition?.beats ? section.transition.beats/4 : M.REMIX_BARS[M.REMIX_LENGTHS.indexOf(section.transition?.length || '1 BAR')] || 1;
  // The chip records one dry bar before SPLICER can play any slices.
  const tr=section.transition;
  const lead=(draftOp ?? tr?.steps?.[0]?.op ?? tr?.mode)==='SPLICER'?1:0;
  const span=Math.min(end-start-lead,requested);
  const first=tr?.beat==null ? end-span : clamp(start+tr.beat/4,start+lead,end-span);
  const cue=Math.max(start,Math.floor(first)-1);
  const placed=first+span<end;
  const where=placed || span>1 && !Number.isInteger(span)?'Bar '+(Math.floor(first)+1)+', beat '+(1+first%1*4)+' / '+span*4+(span===.25?' beat':' beats'):!span?'Splicer needs at least two bars':span<1?'Bar '+end+', beat '+(1+(1-span)*4):
    span===1?'Bar '+end:'Bars '+(first+1)+' - '+end;
  const hear={cmd:'arrange.locate',args:{bar:cue},label:placed?'HEAR TRANSITION':'HEAR ENDING',icon:'play',
    tip:span?'Play from bar '+(cue+1)+' through the end of section '+(k+1):where};
  return {first,cue,span,lead,where,hear};
};
// The controls count from one within this section. The transport and the
// saved offset count from zero. A pinned transition grows toward the start.
A.transitionControls=k=>{
  const section=M.song.sections[k], tr=section?.transition;
  if (!tr) return [];
  const {first,span,lead}=A.transitionWindow(k,0);
  if (!span) return [];
  const size=section.bars*(section.repeat||1)*4, beats=span*4, start=first*4;
  const min=lead*4+1, max=size-beats+1;
  const pinned=tr.beat==null;
  return [
    {id:'txStart',label:'Start beat',min,max,get:()=>start+1,
      fmt:n=>n===max?n+' · End':String(n),
      tip:'Start beat in this section. Move all the way right to follow the section end.',
      set:n=>C.exec('section.txLength',{k,beat:n>=max?-1:Math.max(min,n)-1,beats},{merge:'tx.start.'+k})},
    {id:'txDuration',label:'Duration',min:1,max:size-(pinned?lead*4:start),get:()=>beats,
      fmt:n=>n+(n===1?' beat':' beats'),
      tip:pinned?'Duration in beats. The end stays fixed.':'Duration in beats. The start stays fixed.',
      set:n=>C.exec('section.txLength',{k,beat:pinned?-1:start,beats:n},{merge:'tx.duration.'+k})}
  ];
};
// Both displays choose the transition on this particular use of the scene.
A.transitionChoices=k=>{
  const tr=M.song.sections[k]?.transition;
  return {
    modes:[{cmd:'section.transition',args:{k,mode:''},label:'NONE',icon:'del',on:!tr},
      ...M.TRANSITIONS.map(({name:mode,tip})=>({cmd:'section.transition',args:{k,mode},label:mode,icon:A.txIcon(mode),tip,on:tr?.mode===mode}))],
    lengths:tr?M.REMIX_LENGTHS.map((label,value)=>({cmd:'section.txLength',args:{k,value},label,icon:null,on:!tr.beats && tr.length===label})):[]
  };
};
/** the notes of those who sing words in a section @param {Song} s @param {number} k @returns {{ notes: Note[], len: number }[]} */
const sungIn = (s, k) => {
  const pats = (E.sceneOf(s, k) || { pats: [] }).pats;
  return s.tracks.flatMap((tr, t) => {
    const pat = tr.patterns[pats[t] ?? -1], voice = M.layers(tr.patch).some((/** @type {any} */ o) => o && o.type === 'VOICE' && o.level !== 0);
    if (!pat || !voice || tr.mute || tr.mode === 3 || tr.mode === 4 || !(tr.lyric || pat.notes.some(n => n.w))) return [];
    return [{ notes: pat.notes.filter(n => n.s < pat.len), len: Math.max(1, pat.len) }];
  });
};
// What a transition plays again from before it starts, in sixteenths: a BUILD and a STUTTER the last beat, an ECHO OUT
// its echo. The rest play on from where they are.
const TX_BEHIND = /** @type {Record<string, number>} */ ({ BUILD: 4, STUTTER: 4, 'ECHO OUT': 3 });
/** The transition wanted at the end of section k, kept off the words: after the last of them, shorter if it must be. Where that
 * leaves no room, or the next section begins with a word (whose consonant comes before the beat), a FILTER DROP, which
 * plays nothing twice and is open again by its end. Null where there is no room for that either.
 * @param {Song} s @param {number} k @param {string} mode @param {string} length */
A.clearOfWords = (s, k, mode, length) => {
  const steps = s.sections[k].bars * (s.sections[k].repeat || 1) * 16, sung = sungIn(s, k);
  // (a last consonant is a sixteenth more)
  const ends = sung.flatMap(({ notes, len }) => notes.filter(n => n.s < steps).map(n => n.s + Math.floor((steps - 1 - n.s) / len) * len + (n.l || 1) + 1));
  const free = steps - Math.max(0, ...ends), soon = k + 1 < s.sections.length && sungIn(s, k + 1).some(({ notes }) => notes.some(n => n.s < 2));
  if (!ends.length && !soon) return { mode, length };
  const wanted = M.REMIX_BARS[M.REMIX_LENGTHS.indexOf(length)] * 16;
  const longest = (/** @type {string} */ m) => M.REMIX_BARS.reduce((best, bars, i) => bars * 16 <= Math.min(wanted, free - (ends.length ? TX_BEHIND[m] || 0 : 0)) ? i : best, -1);
  for (const m of soon ? ['FILTER DROP'] : [mode, 'FILTER DROP']) if (longest(m) >= 0) return { mode: m, length: M.REMIX_LENGTHS[longest(m)] };
  return null;
};
/** the tracks section.own gives patterns to: those given, or each one its scene plays @param {CommandCtx} c @param {CommandArgs} a @returns {number[]} */
const ownTracks = (c, a) => a.tracks || c.s.tracks.flatMap((_, t) => (((E.sceneOf(c.s, a.k) || { pats: [] }).pats[t] ?? -1) >= 0 ? [t] : []));
const enough = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !a.patterns || ownTracks(c, a).every((/** @type {number} */ _, /** @type {number} */ i) => !!a.patterns[i] && Array.isArray(a.patterns[i].notes));
C.defs('arrange', [
  // the transition track (Paul, 2026-12-12: "I think you should have a transition track where transitions can be added
  // to arrangements"): each section owns its DSP-88 transition.
  { id: 'section.transition', args: { k: 'int', mode: 'str', steps: 'list?', source: 'str?' }, requires: ['arrange.section'], label: (c, a) => a.mode ? String(a.mode) : 'NO TRANSITION', icon: (c, a) => a.mode ? TX_ICON[String(a.mode)] || 'right' : 'del',
    when: (c, a) => hasSec(c, a) && (a.steps !== undefined ? validScore(a) : !a.mode || M.REMIX_MODES.includes(String(a.mode))),
    whyNot: 'Use a short uppercase name and 1 to 16 steps. Each needs a chip operation and 1 to 16 parts. AUTO and SPLICER play alone.',
    tip: (c, a) => a.k == null ? 'How this section leads into the next' : a.mode ? String(a.mode) + ' in ' + sceneName(c.s, a.k) : 'No transition in ' + sceneName(c.s, a.k),
    gen: (c, r) => c.s.sections.length ? { k: rnd(r, c.s.sections.length), mode: r() < 0.2 ? '' : M.REMIX_MODES[rnd(r, M.REMIX_MODES.length)] } : null,
    run: (c, a) => {
      const next = { length: '1 BAR', mix: 100, seed: 1 + (a.k | 0), ...c.s.sections[a.k].transition, mode: String(a.mode) };
      delete next.title; delete next.steps; delete next.source;
      if (a.steps) {
        next.mode = 'SPL'; next.title = String(a.mode);
        if (a.source && a.source.length <= 20000) next.source = a.source;
        next.steps = a.steps.map((/** @type {{op:string,parts:number}} */ s) => ({ op:s.op, parts:s.parts }));
        Host.say('Section ' + (a.k + 1) + ' ends with ' + next.title + '. Play in SONG to hear it.');
      }
      return [O.set(['sections', a.k, 'transition'], a.mode ? next : null)];
    } },
  // a transition for every section that leads somewhere, by the names of the scenes (a song the band wrote has none):
  // a BUILD into a chorus, a peak or a drop; a FILTER DROP into a bridge or a breakdown; a STUTTER into a solo; the
  // last section slowing to a stop. None of them over words that are sung. One undo step; a section that has one keeps it
  { id: 'section.autoTx', args: {}, label: 'SUGGEST TRANSITIONS', icon: 'plus', when: c => c.s.sections.length > 1, whyNot: 'A song of two sections or more',
    tip: 'A transition into each chorus, bridge, solo and the end, by the sections\' names. It keeps clear of sung words', gen: () => ({}),
    run: c => { const S = c.s.sections, nm = (/** @type {number} */ k) => String(sceneName(c.s, k)).toUpperCase(), ops = [];
      for (let k = 0; k < S.length; ++k) { if (S[k].transition) continue;
        const next = k + 1 < S.length ? nm(k + 1) : '', here = nm(k), same = next.split(/[ /]/)[0] === here.split(/[ /]/)[0];
        let mode = '', length = '1 BAR';
        if (k === S.length - 1) { mode = 'SLOWDOWN'; length = S[k].bars * (S[k].repeat || 1) >= 4 ? '2 BARS' : '1 BAR'; }
        else if (same) continue;
        else if (/^(CHORUS|PEAK|DROP|HOOK)/.test(next)) mode = 'BUILD';
        else if (/^(BRIDGE|BREAK|BREAKDOWN|MIDDLE)/.test(next)) mode = 'FILTER DROP';
        else if (/^SOLO/.test(next)) { mode = 'STUTTER'; length = '1/2 BAR'; }
        else if (/^(VERSE|OUTRO|OUT)/.test(next) && /^(CHORUS|PEAK|DROP)/.test(here)) { mode = 'ECHO OUT'; length = '1/2 BAR'; }
        const clear = mode && A.clearOfWords(c.s, k, mode, length);
        if (clear) ops.push(O.set(['sections', k, 'transition'], { ...clear, mix: 100, seed: 1 + k }));
      }
      Host.say(ops.length ? 'Transitions into ' + ops.length + (ops.length === 1 ? ' section' : ' sections') : 'No section wanted one');
      return ops; } },
  { id: 'section.txLength', args: { k: 'int', value: 'int?', beat:'int?', beats:'int?' }, requires: ['arrange.section'], label: (c, a) => a.value != null ? M.REMIX_LENGTHS[clamp(a.value | 0, 0, 5)] : 'TRANSITION LENGTH', noIcon: 'a length',
    when: (c, a) => hasSec(c, a) && !!c.s.sections[a.k].transition && (a.value!=null || a.beats>0), whyNot: 'Give the section a transition first',
    tip: (c, a) => a.beats ? 'Place a transition lasting '+a.beats+' beats' : a.value!=null ? 'Set the duration to '+M.REMIX_LENGTHS[clamp(a.value|0,0,5)].toLowerCase() : 'Set the duration of this transition',
    gen: (c, r) => { const k = c.s.sections.findIndex(x => !!x.transition); return k >= 0 ? { k, value: rnd(r, 6) } : null; },
    run: (c, a) => {
      const next={...c.s.sections[a.k].transition};
      if (a.beat!=null) {
        if (a.beat<0) delete next.beat;
        else next.beat=clamp(a.beat,0,65535);
      }
      const beats=clamp(a.beats || 0,0,65536), preset=M.REMIX_BARS.indexOf(beats/4);
      if (beats && preset<0) { next.beats=beats; delete next.length; }
      else {
        delete next.beats;
        next.length=M.REMIX_LENGTHS[preset>=0?preset:clamp(a.value|0,0,M.REMIX_LENGTHS.length-1)];
      }
      return [O.set(['sections',a.k,'transition'],next)];
    } },
  // how much of the transition is heard, and how strong it is: 0 to 100
  .../** @type {[string, string, string, string][]} */ ([['section.txMix', 'mix', 'TRANSITION MIX', 'How much of the transition is heard over the song'], ['section.txAmount', 'amount', 'TRANSITION AMOUNT', 'How strong the transition is']]).map(([id, key, label, tip]) => /** @type {CommandSpec} */ ({
    id, args: { k: 'int' }, requires: ['arrange.section'], label, noIcon: 'a number', tip, value: { path: (c, a) => ['sections', a.k, 'transition', key], fmt: v => v + '%' },
    when: (c, a) => hasSec(c, a) && !!c.s.sections[a.k].transition, whyNot: 'Give the section a transition first', needs: c => c.s.sections.length ? ['section.transition', { k: 0, mode: 'BUILD' }] : null,
    gen: (c, r) => { const k = c.s.sections.findIndex(x => !!x.transition); return k >= 0 ? { k, value: rnd(r, 101) } : null; } })),
  // every pattern this section plays, as long as one bar of the song's time signature
  { id: 'section.fitMeter', args: { k: 'int' }, requires: ['arrange.section'], label: 'PATTERNS TO ONE BAR', icon: 'noteQuantise', tip: (c, a) => 'Make every pattern of ' + sceneName(c.s, a.k) + ' as long as a bar of the time signature', gen: secArgs,
    run: (c,{k}) => {
      const m=c.s.meter||{num:4,den:4}, ops=/** @type {Op[]} */ ([]);
      let s=c.s;
      const add=(/** @type {Op[]} */ more)=>{ ops.push(...more); s=O.applyAll(s,more); };
      for (const [t,tr] of s.tracks.entries()) {
        const sc=E.sceneOf(s,k), p=sc?.pats[t]??-1, pat=tr.patterns[p];
        const len=clamp(Math.round(m.num*stepsPerBar(tr.div)/m.den),1,256);
        if (!pat || pat.len===len) continue;
        if (E.sceneSections(s,k).length>1 || s.scenes.some(x=>x!==sc && x.pats[t]===p)) {
          const copy=E.copyCell(s,k,t);
          if (!copy.length) return false;
          add(copy);
        }
        add(E.setPatternLength(s,t,E.sceneOf(s,k)?.pats[t]??p,len));
      }
      return ops;
    } },
  // FORM: a section's place on the form's path is its scene; moved to another scene's place, it plays that scene
  { id: 'section.scene', args: { k: 'int', i: 'int', add: 'bool?' }, writes: ['sections', 'automation'], label: (c, a) => a.add ? 'A SECTION OF THIS SCENE' : 'PLAY THIS SCENE HERE', icon: 'scene',
    when: (c, a) => !!c.s.scenes[a.i] && (a.add ? a.k >= 0 && a.k <= c.s.sections.length && c.s.sections.length < 512 : hasSec(c, a)), whyNot: (c, a) => a.add ? 'The song holds 512 parts at most' : 'A section and a scene',
    tip: (c, a) => a.add ? 'A section of ' + ((c.s.scenes[a.i] || {}).name || 'the scene') + ' here, as long as it is elsewhere' : 'Section ' + (a.k + 1) + ' plays ' + ((c.s.scenes[a.i] || {}).name || 'the scene') + ' instead',
    gen: (c, r) => c.s.scenes.length && c.s.sections.length ? { k: rnd(r, c.s.sections.length), i: rnd(r, c.s.scenes.length), add: r() < 0.3 } : null,
    run: (c, a) => { const sc = c.s.scenes[a.i]; U.arrange.at = a.k;
      if (a.add) { const like = c.s.sections.find(x => x.scene === sc.id); return E.addSection(c.s, a.k, sc.id, like ? like.bars : 4); }
      return c.s.sections[a.k].scene === sc.id ? [] : [O.set(['sections', a.k, 'scene'], sc.id)]; } },
  // the scene map (the FORM's scenes, fixed places): a tap on a scene goes there; with TAKE recording, the scenes gone to
  // and the bars between are the take, and the take ends as the song's form (its sections), one undo step
  { id: 'form.go', whyNot: c => 'The song has parts 1 to ' + c.s.scenes.length, args: { i: 'int' }, label: 'GO TO THE SCENE', icon: 'scene', when: (c, a) => !!c.s.scenes[a.i], tip: (c, a) => 'Go to ' + ((c.s.scenes[a.i] || {}).name || 'the scene') + (TAKE.on ? ', the next place of the take' : ''),
    gen: (c, r) => c.s.scenes.length ? { i: rnd(r, c.s.scenes.length) } : null,
    run: (c, a) => { if (TAKE.on) TAKE.list.push({ i: a.i, bar: A.playing() ? Math.ceil(M.heardSteps() / 16) : null }); A.transport({ type: 'LAUNCH_SCENE', i: a.i }); Host.say('Scene ' + c.s.scenes[a.i].name); } },
  { id: 'form.take', args: {}, writes: ['sections', 'automation'], label: 'TAKE', short: 'TAKE', icon: 'rec', on: () => TAKE.on, tip: () => TAKE.on ? 'Stop: the scenes gone to, in order, become the song\'s sections' : 'Record a take: the scenes you go to on the map, in order, become the song\'s form',
    gen: () => ({}), run: c => { if (!TAKE.on) { TAKE.on = true; TAKE.list = []; return; } TAKE.on = false; return A.formTake(c.s, TAKE.list); } },
  { id: 'form.wander', args: { seed: 'int?' }, writes: ['sections', 'automation'], label: 'WANDER', short: 'WANDER', icon: 'random', when: c => c.s.scenes.length > 1, whyNot: () => 'Two scenes or more: a walk goes between them',
    tip: 'A new form of eight sections, each a scene near the last, none twice running',
    gen: (c, r) => ({ seed: rnd(r, 9999) }),
    run: (c, a) => { let n = (a.seed != null ? a.seed | 0 : Math.floor(C.dice() * 2147483646)) % 2147483646 + 1; const r = () => { n = (n * 16807) % 2147483647; return (n & 0xffff) / 65536; };
      const at = A.formOf(c.s).at, first = Math.max(0, E.sceneIndex(c.s, (c.s.sections[0] || {}).scene)), go = [first];
      while (go.length < 8) { const from = at[go[go.length - 1]], near = at.map((q, i) => ({ i, d: Math.hypot(q[0] - from[0], q[1] - from[1], q[2] - from[2]) })).filter(q => q.i !== go[go.length - 1]).sort((p, q) => p.d - q.d);
        go.push(near[Math.min(near.length - 1, Math.floor(r() * Math.min(3, near.length)))].i); }
      U.arrange.at = 0; return A.formTake(c.s, go.map(i => ({ i, bar: null }))); } },
  { id: 'section.select', args: { k: 'int', show:'bool?' }, label: 'A SECTION', icon: 'scene', requires: ['arrange.section'], tip: (c, a) => { const n=E.sceneSections(c.s,a.k).length; return a.k==null?'Choose the section to work on':'Work on '+sceneName(c.s,a.k)+(n>1?' (used in '+n+' sections)':''); }, gen: secArgs, run: (c, a) => {
      U.arrange.at=a.k;
      if (!a.show) return;
      // The next frame clamps against the new song, even on the first visit.
      Host.go('arrange');
    } },
  { id: 'section.add', args: { at: 'int?', bars: 'int?', blank: 'bool?', name: 'str?' }, label: 'ADD PART', short: 'ADD PART', icon: 'plus', tip: (c, a) => a.blank ? 'A new scene here where every track rests, on its neighbour\'s chords' : 'Capture the current patterns for four bars after this section. Muted tracks rest', when: c => E.sceneRoom(c.s) && c.s.sections.length < 512, whyNot: c => E.sceneRoom(c.s) ? '' : E.SCENES_FULL, gen: (c, r) => r() < 0.5 ? {} : { at: rnd(r, c.s.sections.length + 1), bars: 1 + rnd(r, 8), blank: r() < 0.5 },
    run: (c, a) => { const S = c.s, at = clamp(a.at ?? (U.arrange.at | 0) + 1, 0, S.sections.length), bars = clamp(Math.round(a.bars || 4), 1, 256), color = 't' + (S.scenes.length % 8), name = String(a.name || '').trim().slice(0, 24);
      U.arrange.at = at;
      if (a.blank) { const used = new Set(S.scenes.map(x => String(x.name || '').toUpperCase())), by = E.sceneOf(S, Math.max(0, at - 1)); let n = S.scenes.length + 1; while (used.has('SCENE ' + n)) n++;
        const sc = { id: E.newSceneId(S), name: name || 'SCENE ' + n, color, pats: S.tracks.map(() => -1), prog: (by && by.prog) || S.progs?.[0]?.id || '' };
        return [O.insert(['scenes'], S.scenes.length, sc)].concat(E.addSection(S, at, sc.id, bars)); }
      const cap = E.captureScene(S, { editing: {t:c.t,p:c.p}, color, at, bars }), sc = /** @type {SpliceOp} */ (cap[0]).items[0]; if (name) sc.name = name;
      Host.say('Added ' + sc.name); return cap.concat(E.addSection(S, at, sc.id, bars)); } },
  { id: 'section.copy', args: { k: 'int', vary:'int?' }, label: (c,a)=>a.vary==null?'COPY PART':'VARIATION', icon: 'scoreCopy', gen: secArgs,
    when: (c, a) => hasSec(c, a) && E.sceneRoom(c.s) && c.s.sections.length < 512 &&
      (a.vary==null || C.when('cell.copyNotes',{k:a.k,t:a.vary})),
    whyNot: (c,a) => !E.sceneRoom(c.s) ? E.SCENES_FULL : c.s.sections.length>=512 ? 'The song holds 512 parts at most' :
      a.vary==null ? 'Choose a section' : C.whyNot('cell.copyNotes',{k:a.k,t:a.vary}),
    tip: (c,a) => a.vary==null ? 'Insert a part with the same patterns, then vary or rest a track'
      : 'Copy section '+(a.k+1)+' and edit '+(c.s.tracks[a.vary]?.name || 'one part')+' in the copy. Other parts keep their patterns.',
    run: (c, a) => {
      if (a.vary!=null) {
        // Compose the same two edits as Copy Scene then Copy Notes. Commit
        // together so the intermediate shared scene never reaches playback.
        const scene=E.copySection(c.s,a.k), k=a.k+1, t=a.vary;
        if (!scene.length) return [];
        const notes=E.copyCell(O.applyAll(c.s,scene),k,t);
        const source=E.sceneOf(c.s,a.k)?.pats[t];
        if (!notes.length || source==null) return [];
        openCopy(k,t,source,notes[0],a.k);
        return scene.concat(notes);
      }
      U.arrange.at = a.k + 1;
      // A toast would cover the new Copy Notes button on the small display.
      const copy = E.copySection(c.s, a.k);
      if (copy.length) Host.say(/** @type {any} */ (window).S88L10n.t('part-copied', { part: window.S88Settings.nice(/** @type {any} */ (copy[0]).items[0].name) }));
      return copy;
    } },
  { id: 'section.ghost', args: { k: 'int' }, whyNot: 'The song holds 512 parts at most', label: 'REPEAT', short: 'REPEAT', icon: 'scoreRepeat', when: (c, a) => hasSec(c, a) && c.s.sections.length < 512, tip: 'Play this part again. Both follow the same pattern choices', gen: secArgs, run: (c, a) => { U.arrange.at = a.k + 1; return E.ghostSection(c.s, a.k); } },
  { id: 'section.unlink', args: { k: 'int' }, label: 'UNLINK', short: 'UNLINK', icon: 'scoreUnlink',
    when: (c,a) => hasSec(c,a) && E.sceneSections(c.s,a.k).length>1 && E.sceneRoom(c.s),
    whyNot: c => E.sceneRoom(c.s) ? 'This part plays only here. Duplicate it first' : E.SCENES_FULL,
    tip: 'Choose patterns for this section alone. Use Copy Notes to change the notes too', gen: secArgs,
    run: (c,a) => E.unlinkSection(c.s,a.k) },
  { id: 'section.own', args: { k: 'int', tracks: 'list?', patterns: 'list?', here: 'bool?', name: 'str?', bars: 'int?' }, label: (c, a) => a.here ? 'PATTERNS OF ITS OWN' : a.patterns ? 'NEW SECTION OF ITS OWN' : 'COPY SECTION AND NOTES', icon: 'dup', writes: ['sections', 'scenes', 'tracks.*.patterns', 'automation'], gen: secArgs,
    when: (c, a) => hasSec(c, a) && E.sceneRoom(c.s) && c.s.sections.length < 512 && ownTracks(c, a).every((/** @type {number} */ t) => !!c.s.tracks[t] && c.s.tracks[t].patterns.length < E.PATTERNS_MAX) && enough(c, a),
    whyNot: (c, a) => !hasSec(c, a) ? 'Choose a section' : !enough(c, a) ? 'Give a pattern for each of the tracks' : !E.sceneRoom(c.s) ? E.SCENES_FULL : c.s.sections.length >= 512 ? 'The song holds 512 parts at most' : 'A track holds 64 patterns at most',
    tip: 'A section after this one (here: this one itself) whose patterns are its own on the tracks given, so that a change stays in it: copies of this section\'s, or the patterns given, one for each track',
    run: (c, a) => { const s = c.s, sc = O.clone(/** @type {Scene} */ (E.sceneOf(s, a.k))), at = a.here ? a.k : a.k + 1; sc.id = E.newSceneId(s); sc.name = String(a.name || window.S88Names.copyName(s, sc.name)).slice(0, 24);
      /** @type {Op[]} */ const ops = []; ownTracks(c, a).forEach((/** @type {number} */ t, /** @type {number} */ i) => { const l = s.tracks[t].patterns, p = a.patterns ? O.clone(a.patterns[i]) : E.ownPattern(O.applyAll(s, ops), O.clone(E.boundPattern(s, t, sc.pats[t]))); p.name = sc.name; ops.push(O.insert(['tracks', t, 'patterns'], l.length, p)); sc.pats[t] = l.length; });
      ops.push(O.insert(['scenes'], s.scenes.length, sc)); U.arrange.at = at;
      return ops.concat(a.here ? [O.set(['sections', a.k, 'scene'], sc.id)] : E.addSection(s, at, sc.id, clamp(Math.round(a.bars || s.sections[a.k].bars), 1, 256))); } },
  { id: 'section.remove', args: { k: 'int', own: 'bool?' }, writes: ['sections', 'scenes', 'automation', 'curScene', 'tracks.*.patterns', 'tracks.*.cur'], label: 'REMOVE THE PART', icon: 'trash', requires: ['arrange.section'], tip: (c, a) => a.own ? 'Remove the part and the patterns nothing else plays' : 'Remove the part from the song. Its scene stays', gen: secArgs,
    when: (c, a) => hasSec(c, a) && (c.s.sections.length > 1 || !!a.own && c.s.scenes.length > 1), whyNot: (c, a) => hasSec(c, a) ? 'A song keeps at least one section' : 'There is no such part',
    run: (c, a) => { const s = c.s, sc = E.sceneOf(s, a.k); if (!a.own || !sc || E.sceneSections(s, a.k).length > 1 || s.scenes.length < 2) return E.removeSection(s, a.k);
      return s.tracks.flatMap((_, t) => { const p = sc.pats[t]; return p == null || p < 0 || s.scenes.some(x => x !== sc && x.pats[t] === p) ? [] : E.deletePattern(s, t, p); }).concat(E.deleteScene(s, E.sceneIndex(s, sc.id))); } },
  // (with copy, the part that stays and the one that is put down are the same scene, as REPEAT has it)
  { id: 'section.move', args: { k: 'int', to: 'int', copy: 'bool?' }, label: (c, a) => (a.copy ? 'REPEAT A PART THERE' : 'MOVE A SECTION'), icon: 'hand',
    when: (c, a) => hasSec(c, a) && a.to >= 0 && (a.copy ? a.to <= c.s.sections.length && c.s.sections.length < 512 : a.to < c.s.sections.length && a.to !== a.k),
    whyNot: (c, a) => (!hasSec(c, a) ? `The song has parts 0 to ${c.s.sections.length - 1}` : a.to === a.k ? 'It is there already' : a.copy && c.s.sections.length >= 512 ? 'The song holds 512 parts at most' : `It can go to a place from 0 to ${c.s.sections.length - (a.copy ? 0 : 1)}`),
    tip: (c, a) => (a.copy ? 'The same part again at another place. The first one stays' : 'Move a section along the song'),
    gen: (c, r) => { const n = c.s.sections.length, copy = r() < 0.3; return n > 1 ? { k: rnd(r, n), to: rnd(r, n), ...(copy && { copy }) } : null; },
    run: (c, a) => { U.arrange.at = a.to; return a.copy ? E.ghostSection(c.s, a.k, a.to) : E.moveSection(c.s, a.k, a.to); } },
  { id: 'section.split', args: { k: 'int', at: 'int' }, label: 'Split section', icon: 'noteCut',
    writes: ['sections', 'scenes', 'progs', 'tracks.*.patterns', 'tracks.*.chalk', 'score'],
    tip: 'Split before bar at, counted from zero within this section. Keep the music on both sides.',
    when: (c,a) => !window.S88SectionCut.split(c.s,a.k,a.at).why,
    whyNot: (c,a) => window.S88SectionCut.split(c.s,a.k,a.at).why,
    gen: c => { const k=c.s.sections.findIndex(x=>x.bars>1); return k<0?null:{k,at:1}; },
    run: (c,a) => window.S88SectionCut.split(c.s,a.k,a.at).ops },
  { id: 'section.bars', place: 'sections.$k.bars', placeArg: 'bars', args: { bars: 'int', k: 'int', whole: 'bool?' }, label: 'STRETCH A SECTION', icon: 'right', when: (c, a) => hasSec(c, a) && a.bars >= (a.whole ? runLen(c, a) : 1), whyNot: (c, a) => !hasSec(c, a) ? `The song has parts 0 to ${c.s.sections.length - 1}` : a.whole ? `It is ${runLen(c, a)} parts, so ${runLen(c, a)} bars at least` : 'One bar at least', tip: 'Set how many bars a section plays, or (whole) all the parts of its name together: BUILD 1/1 and BUILD 1/2. The lines over it are drawn out with it', gen: (c, r) => { const x = secArgs(c, r); return x ? Object.assign(x, { bars: 1 + rnd(r, 16) }) : null; }, run: (c, a) => (a.whole ? E.runBars : E.sectionBars)(c.s, a.k, clamp(Math.round(a.bars), 1, 256)) },
  { id: 'section.launch', args: { k: 'int', only: 'bool?' }, label: 'PLAY FROM HERE', icon: 'play', requires: ['arrange.section'],
    tip: (_c, a) => a.only ? 'Hear this section, and stay where you are writing' : X.looping(A.chart()) ? 'Loop this scene from the next bar' : A.playing() ? 'Play the song from here at the next bar' : 'Play the song from here',
    gen: secArgs, run: (c, a) => { A.transport({ type: 'SECTION', k: a.k, i: E.sceneIndex(c.s, c.s.sections[a.k].scene), audition: !!a.only }); } },
  { id: 'arrange.locate', whyNot: c => 'The song has bars 1 to ' + Math.max(1, E.songBars(c.s)), args: { bar: 'int' }, label: 'PLAY FROM A BAR', icon: 'play', when: (c, a) => Number.isInteger(a.bar) && a.bar >= 0 && a.bar < Math.max(1, E.songBars(c.s)),
    tip: (c, a) => 'Play the song from bar ' + ((a.bar | 0) + 1), gen: (c, r) => ({ bar: rnd(r, Math.max(1, E.songBars(c.s))) }), run: (c, a) => { A.transport({ type: 'LOCATE', bar: a.bar }); } },
  { id: 'cell.set', args: { alone: 'bool?', k: 'int', p: 'int', t: 'int' }, label: 'A TRACK IN A SECTION', icon: 'pPattern', when: (c, a) => hasSec(c, a) && !!c.s.tracks[a.t] && (a.p === -1 || !!c.s.tracks[a.t].patterns[a.p]) && (!a.alone || E.sceneRoom(c.s)), whyNot: (c, a) => a.alone && !E.sceneRoom(c.s) ? E.SCENES_FULL : '',
    tip: (c, a) => (a.p === -1 ? 'Rest' : 'Play ' + ((c.s.tracks[a.t] || {}).patterns || [])[a.p].name) + (a.alone ? ' in this section only' : ' in ' + sceneName(c.s, a.k) + ' and all its repeats'),
    gen: (c, r) => { const x = secArgs(c, r); if (!x) return null; const t = rnd(r, c.s.tracks.length); return Object.assign(x, { t, p: rnd(r, c.s.tracks[t].patterns.length + 1) - 1, alone: r() < 0.3 }); },
    run: (c, a) => E.setCell(c.s, a.k, a.t, a.p, !!a.alone) },
  // ---- the clips of a track wherever they are on the bars, in bars from 0 (ui/os/doc/cells.js): at is a bar the clip plays in
  ...CLIPS.map(({ id, args, label, icon, tip, can, make, ask }) => ({ id, args: { t: 'int', at: 'num', ...args }, label, icon, tip, writes: ['tracks.*.patterns', 'tracks.*.cur', 'scenes', 'sections', 'progs', 'curScene', 'automation'],
    when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!c.s.tracks[a.t] && !can(c.s, a), whyNot: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (c.s.tracks[a.t] ? can(c.s, a) : '') || 'Choose a clip first',
    gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const t = rnd(r, c.s.tracks.length), l = K.of(c.s, t); if (!l.length) return null; const x = l[rnd(r, l.length)], spb = K.steps(c.s.tracks[t]); return { t, at: x.from / spb, ...ask(r, x.from / spb, x.to / spb) }; },
    run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const x = make(c.s, a); if (x.why) Host.say(x.why); return x.ops || []; } })),
  ...SEVERAL.map(({ id, args, label, icon, tip, can, make }) => ({ id, args, label, icon, tip, writes: ['tracks.*.patterns', 'tracks.*.cur', 'tracks.*.clips', 'scenes', 'sections', 'progs', 'curScene',
      ...(id === 'cell.moveAll' ? ['tracks.*.chalk', 'tracks.*.stickies', 'score', 'tempo', 'automation', 'play'] : [])],
    when: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (!args.list || isList(a.list)) && !can(c.s, a), whyNot: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (args.list && missingClips(c.s, a.list)) || can(c.s, a),
    gen: (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const l = c.s.tracks.flatMap((tr, t) => K.of(c.s, t).map((/** @type {any} */ x) => [t, x.from / K.steps(tr)])).filter(() => r() < .3); return l.length && args.list ? { list: l, ...(args.by && { by: rnd(r, 5) }) } : null; },
    run: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => { const x = make(c.s, a); if (x.why) Host.say(x.why); return x.ops || []; } })),
  { id: 'cell.copy', args: { t: 'int', at: 'num' }, label: 'COPY CLIP', icon: 'dup', tip: 'Keep this clip, to be pasted on any track of its kind', when: (c, a) => !!c.s.tracks[a.t] && !!K.at(c.s, a.t, a.at), whyNot: 'Choose a clip first',
    gen: () => null, run: (c, a) => { const q = K.kept(c.s, a.t, a.at); A.clipKept = q && { ...q, song: window.S88Doc.loads }; } },
  { id: 'cell.rename', args: { t: 'int', at: 'num' }, writes: ['tracks.*.patterns'], label: 'RENAME CLIP', icon: 'rename', tip: 'Name a clip of notes. The clips beside it in the same part keep theirs', when: (c, a) => !!c.s.tracks[a.t] && !!K.at(c.s, a.t, a.at), whyNot: 'Choose a clip first',
    prompt: { title: 'RENAME CLIP', text: 'A name for this clip:', value: c => c.pat.name, max: 16 },
    gen: (c, r) => { const t = rnd(r, c.s.tracks.length), tr = c.s.tracks[t], x = tr && K.of(c.s, t)[0]; return x ? { t, at: x.from / K.steps(tr), value: 'CLIP ' + rnd(r, 99) } : null; },
    run: (c, a) => {
      const name = String(a.value).slice(0, 16).trim(), done = new Set(), /** @type {Op[]} */ ops = [], patterns = c.s.tracks[a.t]?.patterns || [];
      // (a clip that is a stretch of a part's notes has a name of its own there; its neighbors keep theirs)
      for (const { p, span: n } of K.at(c.s, a.t, a.at)?.list || []) {
        const part = patterns[p];
        if (!part || done.has(p + '.' + n)) continue;
        const spans = K.spans(part), path = ['tracks', a.t, 'patterns', p];
        done.add(p + '.' + n);
        if (spans) ops.push(O.set([...path, 'spans', n, 'name'], name));
        if (!spans || spans.length === 1) ops.push(O.set([...path, 'name'], name));
      }
      return ops;
    } },
  { id: 'cell.copyAll', args: { list: 'list' }, label: 'COPY CLIPS', icon: 'dup', tip: 'Keep several clips, to be put down together as they stand', when: (c, a) => !missingClips(c.s, a.list), whyNot: (c, a) => missingClips(c.s, a.list) || 'Choose the clips first',
    gen: () => null, run: (c, a) => {
      const all = a.list.map((/** @type {any} */ q) => {
        if (sound(c.s, q)) { const kept = A.recordings.kept(c.s, q); return { t: q[0], from: q[1], to: q[1] + kept.bars, kept }; }
        const spb = K.steps(c.s.tracks[q[0]]);
        const x = /** @type {CellView} */ (K.at(c.s, q[0], q[1]));
        return { t: q[0], from: x.from / spb, to: x.to / spb,
          kept: { ...K.kept(c.s, q[0], q[1]), song: window.S88Doc.loads } };
      });
      const start = Math.min(...all.map((/** @type {any} */ x) => x.from)), end = Math.max(...all.map((/** @type {any} */ x) => x.to));
      A.clipKept = { ...all[0].kept, several: { long: Math.ceil(end - start - 1e-6), items: all.map((/** @type {any} */ x) => ({ kept: x.kept, down: x.t - all[0].t, along: x.from - start })) } };
    } },
  { id: 'section.append', args: { i: 'int' }, whyNot: 'The song holds 512 parts at most', label: 'ADD TO THE SONG', icon: 'plus', when: (c, a) => !!c.s.scenes[a.i] && c.s.sections.length < 512, tip: (c, a) => 'Scene ' + ((c.s.scenes[a.i] || {}).name || '') + ' at the end of the song, for four bars',
    gen: (c, r) => c.s.scenes.length ? { i: rnd(r, c.s.scenes.length) } : null, run: (c, a) => { U.arrange.at = c.s.sections.length; return E.addSection(c.s, c.s.sections.length, c.s.scenes[a.i].id, 4); } },
  // the song played by hand, kept: what each track played, bar by bar (its pattern, -1 at rest), becomes the arrangement
  { id: 'arrange.take', args: { bars: 'list' }, writes: ['scenes', 'sections', 'automation'], label: 'KEEP WHAT WAS PLAYED', short: 'KEEP', icon: 'rec', tip: 'Make the arrangement from the patterns each track played, bar by bar. A scene that plays them is used again; the rest are made',
    when: (c, a) => c.s.scenes.length > 0 && a.bars.length > 0 && a.bars.length <= 4096 && a.bars.every((/** @type {unknown} */ b) => Array.isArray(b)), whyNot: 'Give a list of bars, each the pattern every track plays, -1 at rest',
    gen: (c, r) => ({ bars: Array.from({ length: 8 }, (_, i) => c.s.tracks.map(t => (i < 4 ? 0 : rnd(r, t.patterns.length + 1) - 1))) }),
    run: (c, a) => {
      const s = c.s, scenes = s.scenes.slice(), /** @type {{ pats: number[], bars: number }[]} */ runs = [], /** @type {Section[]} */ made = [];
      for (const b of a.bars) { const pats = s.tracks.map((t, i) => (t.patterns[b[i]] ? b[i] : -1)), last = runs[runs.length - 1]; if (last && last.bars < 256 && O.equal(last.pats, pats)) last.bars++; else runs.push({ pats, bars: 1 }); }
      runs.forEach((x, i) => {
        let sc = scenes.find(q => O.equal(s.tracks.map((_, t) => q.pats[t] ?? -1), x.pats));
        if (!sc && scenes.length < E.MAX_SCENES) { const like = scenes.find(q => x.pats.some((p, t) => p >= 0 && q.pats[t] === p)) || scenes[0]; sc = { ...O.clone(like), id: E.newSceneId({ ...s, scenes }), name: 'REMIX ' + (i + 1), pats: x.pats }; delete sc.padMute; scenes.push(sc); }
        if (sc) made.push({ scene: sc.id, bars: x.bars });
      });
      return [O.set(['scenes'], scenes), O.set(['sections'], made)];
    } },
  { id: 'cell.editNotes', args: { k: 'int', t: 'int', pad:'int?', lane:'int?' }, label: 'EDIT NOTES', icon: 'pPattern',
    when: (c,a) => {
      const sc = E.sceneOf(c.s,a.k), tr = c.s.tracks[a.t];
      const pat=sc && tr?.patterns[sc.pats[a.t]];
      if (!pat || tr.mode===4) return false;
      if (a.pad!=null) return a.lane==null && tr.mode===3 && Number.isInteger(a.pad) && a.pad>=0 && a.pad<M.padsOf(tr);
      return a.lane==null || !!pat.lanes[a.lane];
    },
    whyNot: 'Choose a pattern first',
    tip: 'Open this pattern in Notes. Edits follow it everywhere it plays',
    gen: (c,r) => { const x = secArgs(c,r); return x && { k:x.k, t:rnd(r,c.s.tracks.length) }; },
    run: (c,a) => {
      openNotes(a.k,a.t,E.sceneOf(c.s,a.k)?.pats[a.t]);
      if (a.pad!=null) A.selectPad(a.pad);
      if (a.lane!=null) U.roll.lane=a.lane;
    } },
  { id: 'cell.copyNotes', args: { k: 'int', open: 'bool?', t: 'int' }, label: 'COPY NOTES', icon: 'dup',
    when: (c, a) => {
      if (!hasSec(c, a)) return false;
      const sc = E.sceneOf(c.s, a.k), tr = c.s.tracks[a.t];
      return !!(sc && tr && tr.mode !== 4 && tr.patterns[sc.pats[a.t]] && tr.patterns.length < E.PATTERNS_MAX &&
        (E.sceneRoom(c.s) || E.sceneSections(c.s,a.k).length===1));
    },
    whyNot: (c, a) => (c.s.tracks[a.t]?.patterns.length || 0) >= E.PATTERNS_MAX ? words('patterns-full', { limit: E.PATTERNS_MAX }) : !E.sceneRoom(c.s) ? E.SCENES_FULL : words('pattern-copy-first'),
    tip: (c, a) => a.open === false ? 'A copy of these notes for this section alone' : 'Open a copy in Notes. Only this section will hear your edits',
    gen: (c, r) => { const x = secArgs(c, r); return x && { k: x.k, t: rnd(r, c.s.tracks.length) }; },
    run: (c,a) => a.open===false ? E.copyCell(c.s,a.k,a.t) : A.copyCellNotes(c,a.k,a.t) },
  { id: 'cell.newNotes', args: { alone: 'bool?', k: 'int', len: 'int?', notes: 'list?', open: 'bool?', t: 'int' }, label: () => words('pattern-new-notes'), icon: 'newnotes',
    when: (c, a) => {
      const tr = c.s.tracks[a.t];
      if (!tr || !hasSec(c, a) || tr.patterns.length >= E.PATTERNS_MAX || (a.alone && !E.sceneRoom(c.s))) return false;
      if (a.notes === undefined) return true;
      const len = a.len ?? 256, max = tr.mode === 3 ? M.padsOf(tr) - 1 : 127;
      return Number.isInteger(len) && len >= 1 && len <= 256 && Array.isArray(a.notes) &&
        a.notes.every((/** @type {Note} */ n) => n && Number.isFinite(n.s) && n.s >= 0 && n.s < len && Number.isInteger(n.n) && n.n >= 0 && n.n <= max);
    },
    whyNot: (c, a) => a.alone && !E.sceneRoom(c.s) ? E.SCENES_FULL : (c.s.tracks[a.t]?.patterns.length || 0) >= E.PATTERNS_MAX ? words('patterns-full', { limit: E.PATTERNS_MAX }) : words('pattern-choose'),
    examples: [{ say: words('pattern-write-example'), args: { k: 0, t: 1, open: false, len: 16, notes: [0, 3, 6, 12].map((s, i) => ({ s, n: [62, 63, 66, 67][i], l: 2 })) } }],
    tip: (c, a) => words(a.notes ? (a.alone ? 'pattern-write-here' : 'pattern-write') : (a.alone ? 'pattern-empty-here' : 'pattern-empty'), { track: (c.s.tracks[a.t] || c.tr).name }),
    gen: (c, r) => { const x = secArgs(c, r); return x ? Object.assign(x, { t: rnd(r, c.s.tracks.length), alone: r() < 0.3 }) : null; },
    run: (c, a) => {
      const tr = c.s.tracks[a.t], sec = c.s.sections[a.k], sc = E.sceneOf(c.s, a.k), names = new Set(tr.patterns.map(p => p.name));
      // its name: the scene's (a CHORUS gets a CHORUS) if free, else the next letter
      let name = String((sc && sc.name) || '').replace(/[^A-Z0-9 ]/gi, '').trim().toUpperCase().slice(0, 24);
      if (!name || names.has(name) || window.S88Names.generic(name)) name=E.nextPatternName(tr);
      const spb = stepsPerBar(tr.div), len = a.len ? clamp(a.len, 1, 256) : Math.max(1, Math.min(64, sec.bars * spb)), pi = tr.patterns.length;
      const pat = M.newPattern(name, len);
      if (a.notes) {
        pat.notes = a.notes.map(A.notesParts.writtenNote);
        if (!a.len) for (const n of pat.notes) pat.len = Math.max(pat.len, Math.floor(n.s) + 1);
      }
      const ops = [O.insert(['tracks', a.t, 'patterns'], pi, pat)].concat(E.setCell(c.s, a.k, a.t, pi, !!a.alone), [O.set(['tracks', a.t, 'cur'], pi)]);
      if (a.open === false) return ops;
      openNotes(a.k, a.t);
      Host.say(words(pat.len < sec.bars * spb ? 'pattern-created-loop' : 'pattern-created', { track: tr.name, pattern: name, steps: pat.len }));
      return ops;
    } },
  { id: 'cell.pad', args: { alone: 'bool', k: 'int', pad: 'int', t: 'int' }, label: 'A PAD IN A SECTION', icon: 'mute', when: (c, a) => hasSec(c, a) && !!c.s.tracks[a.t] && c.s.tracks[a.t].mode === 3 && Number.isInteger(a.pad) && a.pad >= 0 && a.pad < M.padsOf(c.s.tracks[a.t]) && (!a.alone || E.sceneRoom(c.s)),
    whyNot: (c, a) => a.alone && !E.sceneRoom(c.s) ? E.SCENES_FULL : '',
    on: (c, a) => !!((E.scenePads(E.sceneOf(c.s, a.k), a.t) >> a.pad) & 1),
    tip: (c, a) => ((E.scenePads(E.sceneOf(c.s, a.k), a.t) >> a.pad) & 1 ? 'Play ' : 'Drop ') + A.padName(c.s.tracks[a.t], a.pad) + (a.alone ? ' in this section only' : ' in ' + sceneName(c.s, a.k) + ' and all its repeats'),
    gen: (c, r) => { const x = secArgs(c, r), ds = c.s.tracks.map((t, i) => t.mode === 3 ? i : -1).filter(i => i >= 0); if (!x || !ds.length) return null; const t = ds[rnd(r, ds.length)]; return Object.assign(x, { t, pad: rnd(r, M.padsOf(c.s.tracks[t])), alone: r() < 0.2 }); },
    needs: c => c.s.tracks.some(t => t.mode === 3) ? null : ['track.add', { mode: 3 }],
    run: (c, a) => E.setCellPad(c.s, a.k, a.t, a.pad, !!a.alone) },
  { id: 'section.pc', whyNot: (c, a) => !hasSec(c, a) ? 'The arrangement has no such part' : !c.s.tracks[a.t] ? 'The song has tracks 1 to ' + c.s.tracks.length : 'This track has no such sound', args: { k: 'int', t: 'int', v: 'int' }, label: (c, a) => a.v < 0 ? 'NO CHANGE' : 'SOUND ' + (a.v + 1), icon: 'pSound', when: (c, a) => hasSec(c, a) && !!c.s.tracks[a.t] && a.v >= -1 && a.v <= (c.s.tracks[a.t].sounds || []).length,
    on: (c, a) => hasSec(c, a) && ((c.s.sections[a.k].pc || [])[a.t] != null ? (c.s.sections[a.k].pc || [])[a.t] : -1) === a.v,
    tip: (c, a) => a.v < 0 ? 'No change here: the sound before plays on' : 'Switch to ' + soundName(c.s, a.t, a.v) + ' where this section starts',
    gen: (c, r) => { const x = secArgs(c, r); if (!x) return null; const t = rnd(r, c.s.tracks.length); return Object.assign(x, { t, v: rnd(r, (c.s.tracks[t].sounds || []).length + 2) - 1 }); },
    run: (c, a) => E.setPc(c.s, a.k, a.t, a.v) },
]);
// ======================================================================= THE FORM (docs/CUBE.md, case 4; docs/HIG.md 13)
// Each scene is a place, read from what it plays: X DENSITY (how many parts play), Y ENERGY (notes a bar, against the
// busiest scene), Z BRIGHTNESS (how high the tune sits, against the song's lowest and highest scene). The song's
// sections are a path through those places, each leg as long as the section before it. Past eight scenes the axes
// stop explaining every scene, so the scenes are marks with names and the path is the scene list with its journeys.
/** @param {Song} s @returns {{ at: number[][], places: { x: number, y: number, z: number, time: number }[], barMs: number, fmt: ((v: number) => string)[], parts: number }} */
A.formOf = s => {
  const n = Math.max(1, s.tracks.filter(t => t.mode !== 4).length);
  const raw = s.scenes.map(sc => { let parts = 0, notes = 0, pitch = 0, pn = 0;
    s.tracks.forEach((t, ti) => { const p = t.mode === 4 ? null : t.patterns[(sc.pats || [])[ti]]; if (!p || !p.notes.length) return;
      parts++; notes += p.notes.length / Math.max(1 / 16, p.len / stepsPerBar(t.div));
      if (t.mode !== 3) for (const q of p.notes) { pitch += q.n; pn++; } });
    return [parts / n, notes, pn ? pitch / pn : -1]; });
  const top = Math.max(1, ...raw.map(v => v[1])), lit = raw.map(v => v[2]).filter(v => v >= 0), lo = Math.min(...lit), hi = Math.max(...lit);
  const at = raw.map(v => [Math.round(v[0] * 127), Math.round(v[1] / top * 127), v[2] < 0 ? 0 : hi - lo < 1 ? 64 : Math.round(16 + (v[2] - lo) / (hi - lo) * 111)]);
  // scenes that play alike would be one place: each later one is set a little apart (a map, not a measure), so every
  // scene is its own place to click and to stand on
  const apart = (/** @type {number[]} */ p, /** @type {number} */ i) => at.some((q, j) => j < i && Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < 6);
  at.forEach((p, i) => { for (let r = 1; r < 40 && apart(p, i); ++r) { const d = 7 * Math.ceil(r / 6), k = r % 6, q = p.slice(); q[k >> 1] = clamp(q[k >> 1] + (k & 1 ? -d : d), 0, 127); if (!apart(q, i)) { at[i] = q; break; } } });
  const barMs = 4 * 60000 / Math.max(20, s.bpm || 120);
  const places = s.sections.map((x, k) => { const i = E.sceneIndex(s, x.scene), q = at[i] || [0, 0, 0], prev = s.sections[k - 1];
    return { x: q[0], y: q[1], z: q[2], time: prev ? Math.round(prev.bars * (prev.repeat || 1) * barMs) : 0 }; });
  // the axes in the song's own units: parts playing (of n), notes a bar (to the busiest scene's), the tune's middle note
  const fmt = [(/** @type {number} */ v) => String(Math.round(v / 127 * n)), (/** @type {number} */ v) => String(Math.round(v / 127 * top)),
    (/** @type {number} */ v) => !lit.length || v < 8 ? 'NONE' : M.noteName(Math.round(hi - lo < 1 ? lo : lo + (v - 16) / 111 * (hi - lo)))];
  return { at, places, barMs, fmt, parts: n };
};
// the take (the scene map): the scenes gone to and the bar each began, while TAKE records
/** @type {{ on: boolean, list: { i: number, bar: number | null }[] }} */
const TAKE = { on: false, list: [] };
C.engine.hold('take', { get: () => ({ ...TAKE, list: TAKE.list.slice() }), put: (/** @type {any} */ v) => { Object.assign(TAKE, v); }, passing: true });
/** a take as the song's sections: each scene for the bars until the next one went (stopped: as long as it is elsewhere in the song, else four) @param {Song} s @param {{ i: number, bar: number | null }[]} list @returns {Op[]} */
A.formTake = (s, list) => {
  const go = list.filter(q => s.scenes[q.i]); if (!go.length) return [];
  const usual = (/** @type {number} */ i) => { const like = s.sections.find(x => x.scene === s.scenes[i].id); return like ? like.bars : 4; };
  const secs = go.map((q, k) => { const nx = go[k + 1], b = nx && q.bar != null && nx.bar != null ? nx.bar - q.bar : 0; return { scene: s.scenes[q.i].id, bars: clamp(b > 0 ? b : usual(q.i), 1, 256) }; });
  return [O.set(['sections'], secs)];
};
// what the page's drawing reads
A.arrangeParts = { eachHit, stepsPerBar, VIEWS, rnd, soundName };
})();
