// Derive optional musical goals from a realized form. A plan stores places
// and intervals, never note indices or a list of commands to replay.
(function(/** @type {Window & typeof globalThis} */ W){
'use strict';
const {S88:M,S88C:C,S88World:world,S88Heard:H}=W, msg=W.S88L10n.t;
const {tuned,chords,spanAt}=W.S88Lock;
/** @type {StudioLock} */
const L={tuned,chords,spanAt};
/** @template T @param {T | null | undefined} x @param {string} what @returns {T} */
function sure(x,what){
  if(x==null) throw Error('Missing '+what);
  return x;
}
/** @param {number} n */
const pc=n=>(n%12+12)%12;
/** steps of sixteen in a step of the track @param {Track} tr */
const rate=tr=>M._internal.DIV_STEPS[tr.div??-1]||1;
/** @param {number} n @param {number} key */
const near=(n,key)=>n+pc(key-n+6)-6;
/** @param {Song} song @param {Track} tr @param {number} n */
const cents=(song,tr,n)=>Math.round(L.tuned(song,tr,n)??NaN);
/** a note's length, one step where it says none @param {Note} q */
const length=q=>q.l??1;
/** @param {NonNullable<WorldThing['phrases']>[number]} p @returns {p is number[]} */
const isPhrase=p=>p.every(d=>typeof d==='number');
/** the track of a seat, -1 for none @param {Song} song @param {number} seat @returns {number} */
const trackAt=(song,seat)=>song.band.members[seat]??-1;
/** @param {Song} song @param {StudioClip[]} all @param {StudioClip} clip @returns {StudioLine | undefined} */
function line(song,all,clip){
  const t=trackAt(song,3),tr=song.tracks[t],p=clip.pats[t]??-1,pat=tr?.patterns[p];
  // A local suggestion must never change the same phrase elsewhere.
  if(!tr || !pat || tr.mode===3 || pat.len*rate(tr)!==clip.bars*16 ||
      all.some(c=>c.k!==clip.k && c.pats[t]===p)) return;
  return {tr,pat,track:t,pattern:p,view:H.view(song,tr,clip.bar*16)};
}
/** @param {Song} song @param {StudioClip} c @param {number} bar @param {StudioChordSpan[]} chords
 * @returns {StudioCadence | undefined} */
function cadence(song,c,bar,chords){
  const end=(c.bar+c.bars)*16, at=end-bar, key=song.key||0;
  const a=sure(L.spanAt(chords,at-1),'chord'), b=sure(L.spanAt(chords,end-1),'chord');
  if(b.from!==at || a.from>at-bar || a.id===b.id) return;
  const kind=W.S88Harmony.cadenceOf(a.chord,b.chord,key);
  if(kind!=='half' && kind!=='authentic') return;
  if(kind==='authentic' && pc(a.chord.root-key)!==7) return;
  const t=trackAt(song,1),tr=song.tracks[t],pat=tr?.patterns[c.pats[t]??-1];
  if(!tr || !pat) return;
  // Observe the bass on the actual last pass of a repeated pattern.
  for(const {step,chord} of [{step:at-bar,chord:a.chord},{step:at,chord:b.chord}]){
    const pass=H.pass(song,tr,pat.len,c.k,step/16);
    const down=pat.notes.find(q=>q.s*rate(tr)===step-pass.from);
    if(!down || pc(H.view(song,tr,pass.from).read(down).n)!==pc(chord.root)) return;
  }
  return {kind,root:b.chord.root,from:a.chord.root,at};
}

// Use only catalogued lower phrases. Try each as an upper jins on the
// shared resting degree. All its notes must already sound at exact pitch.
// Prefer a clear colour change, then the widest interval within the turn.
/** @param {Song} song @param {Track} tr @param {WorldThing} home @returns {StudioRoute[]} */
function routes(song,tr,home){
  const {king:pivot,steps=[]}=home, at=steps[(pivot??0)-1];
  if(pivot===undefined || at===undefined) return [];
  // (a phrase of an example has lengths too, and is no way between maqams)
  const phrases=(home.phrases||[]).filter(isPhrase);
  const open=phrases.find(p=>p[0]===1 && p.at(-1)===pivot);
  const back=phrases.find(p=>p[0]===pivot && p.at(-1)===1);
  if(!open || !back || !home.rests?.includes(pivot)) return [];
  const base=60+(song.key||0);
  /** @type {Map<number, number>} */
  const keys=new Map();
  /** @param {number} n */
  const keyOf=n=>sure(keys.get(n),'key');
  for(let n=base;n<=base+12;n++) keys.set(cents(song,tr,n)-100*base,n-base);
  /** @param {number[]} degrees @param {number[]} scale */
  const laid=(degrees,scale)=>degrees.map(d=>scale[d-1]??NaN);
  /** @type {StudioRoute[]} */
  const options=[];
  for(const x of W.S88TheoryShelf.list){
    if(x.kind!=='maqam') continue;
    const up=x.phrases?.filter(isPhrase).find(p=>p[0]===1 && p.at(-1)===x.king && p.length>=4);
    if(!up) continue;
    const rise=laid(up,x.steps||[]).map(n=>at+n);
    if((rise.at(-1)??0)>1200) continue;
    const changed=rise.filter(n=>n!==1200 && !steps.includes(n));
    if(!changed.length) continue;
    const turns=[laid(open,steps),rise.slice(1).concat(rise.slice(0,-1).reverse()),laid(back,steps).slice(1)];
    if(!turns.flat().every(n=>keys.has(n))) continue;
    const widest=Math.max(...rise.slice(1).map((n,j)=>n-(rise[j]??n)));
    options.push({home:home.id,upper:x.id,pivot:keyOf(at),colour:changed.map(keyOf),
      turns:turns.map(p=>p.map(keyOf)),intervals:turns,weight:changed.length*1000+widest});
  }
  return options.sort((a,b)=>b.weight-a.weight);
}
/** @type {Window['S88StudioMusic']['compile']} */
function compile(song,all,time,available){
  const scale=world.now(song).scale, bar=time.bar;
  /** @type {StudioGoal[]} */
  const result=[];
  if(scale?.kind==='maqam'){
    if(!available('note.add')) return [];
    const tr=song.tracks[trackAt(song,3)];
    if(!tr) return [];
    const route=routes(song,tr,scale)[0];
    if(!route) return [];
    for(const c of all){
      const part=line(song,all,c);
      if(!part || !part.pat.notes.length || rate(tr)!==1) continue;
      const start=part.pat.len-2*bar;
      if(!Number.isInteger(bar) || start<0) continue;
      const before=part.pat.notes.filter(q=>q.s<start).sort((a,b)=>a.s-b.s);
      if(!before.length || before.some(q=>q.s+length(q)>start)) continue;
      const sizes=[Math.floor(bar/2),bar,Math.ceil(bar/2)];
      if(route.turns.some((p,j)=>p.length>(sizes[j]??0))) continue;
      const last=part.view.read(before.at(-1)).n, tonic=near(last,song.key||0);
      if(tonic<0 || tonic+12>127) continue;
      /** @type {StudioModulation} */
      const goal={kind:'modulation',clip:c.k,start,sizes,tonic,...route};
      const steps=visit(song,part,goal);
      if(steps && !steps.some(x=>x.blocked)) return [goal];
    }
    return [];
  }
  if(scale || song.tuning || !available('note.edit')) return [];
  const chords=L.chords(song);
  /** @type {BandKept['form']} */
  const form=song.band.form;
  for(const f of form){
    const end=(f.start+f.bars)*bar;
    const c=all.find(x=>(x.bar+x.bars)*16===end);
    if(!c || c.bars*16<2*bar) continue;
    const part=line(song,all,c);
    if(!part) continue;
    const close=cadence(song,c,bar,chords);
    if(!close || result.some(r=>r.kind===close.kind)) continue;
    /** @type {StudioCadenceGoal} */
    const goal={kind:close.kind,clip:c.k};
    if(landing(song,c,part,goal,bar,close)) result.push(goal);
  }
  return result;
}
/** @param {Song} song @param {StudioClip} c @param {StudioLine} part @param {StudioCadenceGoal} goal
 * @param {number} bar @param {StudioCadence} [close] @returns {StudioStep[] | undefined} */
function landing(song,c,part,goal,bar,close=cadence(song,c,bar,L.chords(song))){
  if(!close || close.kind!==goal.kind) return;
  const {tr,pat,view}=part;
  const order=pat.notes.map((q,i)=>({q,i})).sort((a,b)=>b.q.s-a.q.s);
  const [last,before]=order;
  if(!last) return;
  const {q,i}=last;
  if(q.s*rate(tr)<pat.len*rate(tr)-bar || before?.q.s===q.s) return;
  const heard=view.read(q).n, target=near(heard,close.root);
  if(target<0 || target>127) return;
  const {n}=view.write(q.s,target,q.o);
  if(view.heard(q.s,n,q.o)!==target) return;
  const done=heard===target;
  return [{id:goal.kind,done,command:'note.edit',args:{i,n},
    heard:{roots:[close.from,close.root],melody:heard,target},
    why:msg('gs-'+goal.kind,{part:tr.name,note:M.noteName(target,tr),bar:close.at/bar+1}),
    stamp:[q.s,q.n,q.o,close.root,close.from]}];
}
/** @param {Song} song @param {StudioLine} part @param {StudioModulation} goal @returns {StudioStep[] | undefined} */
function visit(song,part,goal){
  const {pat,tr,view}=part, {tonic,turns,intervals}=goal;
  const home=world.now(song).scale, upper=W.S88TheoryShelf.get(goal.upper);
  if(!home || home.id!==goal.home || pc(tonic)!==song.key || !upper || rate(tr)!==1) return;
  /** @param {number} d */
  const name=d=>M.noteName(tonic+d,tr);
  const words={part:tr.name,home:home.name,upper:upper.name,pivot:name(goal.pivot),
    note:name(0),colour:goal.colour.map(name).join(' / ')};
  let start=goal.start;
  /** @type {StudioStep[]} */
  const steps=[];
  for(const [j,keys] of turns.entries()){
    const id=sure(['pivot','visit','return'][j],'turn'), span=sure(goal.sizes[j],'length');
    const heard=sure(intervals[j],'phrase'), end=start+span;
    const here=pat.notes.filter(q=>q.s<end && q.s+length(q)>start).sort((a,b)=>a.s-b.s);
    const notes=[];
    for(const [k,d] of keys.entries()){
      const s=start+Math.floor(k*span/(keys.length+1));
      const next=k===keys.length-1?end:start+Math.floor((k+1)*span/(keys.length+1));
      const n=view.write(s,tonic+d).n;
      if(next<=s || n<0 || n>127 || cents(song,tr,view.heard(s,n))!==100*tonic+(heard[k]??NaN)) return;
      notes.push({s,n,l:next-s,v:k===keys.length-1?87:76});
    }
    // Recognize the contour with different rhythms and ornamentation.
    let index=0;
    const pitches=here.map(q=>cents(song,tr,view.read(q).n)-100*tonic);
    for(const pitch of pitches) if(pitch===heard[index]) index++;
    const done=index===keys.length && pitches.at(-1)===heard.at(-1) &&
      here.every((q,i)=>q.s>=start && q.s+length(q)<=end && q.s!==here[i-1]?.s);
    steps.push({id,done,heard:{pitches,target:heard},blocked:!!here.length&&!done,command:'note.add',
      args:{notes},why:msg('gs-'+id,words)});
    start=end;
  }
  return steps;
}
// Re-observe the score for every read and dispatch. Expose one safe move
// per goal, plus a way to listen even when the musician did it by hand.
/** @type {Window['S88StudioMusic']['advice']} */
function advice(song,all,goal,bar){
  const c=all[goal.clip];
  if(!c || (c.bar+c.bars)*16<2*bar) return;
  const part=line(song,all,c);
  if(!part) return;
  if(goal.kind==='modulation' && goal.start+2*bar!==part.pat.len) return;
  const steps=goal.kind==='modulation'?visit(song,part,goal):landing(song,c,part,goal,bar);
  if(!steps) return;
  const facts=steps.map(x=>x.id), known=steps.filter(x=>x.done).map(x=>x.id);
  const actions=steps.filter(x=>!x.blocked).map(x=>({id:x.id,command:x.command,args:x.args,
    gives:[x.id],requires:facts.slice(0,facts.indexOf(x.id))}));
  const path=C.goals.recommend({target:facts,actions},f=>known.includes(f),()=>true).path;
  const move=steps.find(x=>x.id===path?.[0]);
  const last=part.pat.len*rate(part.tr)-1;
  const page=move && Math.floor(('notes' in move.args?sure(move.args.notes[0],'note').s:last)/bar);
  const heard=Object.fromEntries(steps.map(step=>[step.id,step.heard]));
  return {move,track:part.track,pattern:part.pattern,why:move?.why||
    (known.length===facts.length?msg('gs-done-'+goal.kind):msg('gs-occupied')),
    evidence:{kind:goal.kind,clip:c.k,page,heard,known,facts,path,from:c.bar+c.bars-2*bar/16}};
}
W.S88StudioMusic={compile,advice};
})(window);
