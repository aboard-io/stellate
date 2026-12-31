// Derive optional musical goals from a realized form. A plan stores places
// and intervals, never note indices or a list of commands to replay.
(function(W){
'use strict';
const {S88:M,S88C:C,S88World:world,S88Lock:L,S88Heard:H}=W, msg=W.S88L10n.t;
const pc=n=>(n%12+12)%12;
const rate=tr=>M._internal.DIV_STEPS[tr.div]||1;
const near=(n,key)=>n+pc(key-n+6)-6;
const cents=(song,tr,n)=>Math.round(L.tuned(song,tr,n)??NaN);
function line(song,all,clip){
  const t=song.band.members[3],tr=song.tracks[t],p=clip.pats[t],pat=tr?.patterns[p];
  // A local suggestion must never change the same phrase elsewhere.
  if(!pat || tr.mode===3 || pat.len*rate(tr)!==clip.bars*16 ||
      all.some(c=>c.k!==clip.k && c.pats[t]===p)) return;
  return {tr,pat,track:t,pattern:p,view:H.view(song,tr,clip.bar*16)};
}
function cadence(song,c,bar,chords){
  const end=(c.bar+c.bars)*16, at=end-bar;
  const a=L.spanAt(chords,at-1), b=L.spanAt(chords,end-1);
  if(b.from!==at || a.from>at-bar || a.id===b.id) return;
  const kind=W.S88Harmony.cadenceOf(a.chord,b.chord,song.key);
  if(!['half','authentic'].includes(kind)) return;
  if(kind==='authentic' && pc(a.chord.root-song.key)!==7) return;
  const t=song.band.members[1],tr=song.tracks[t],pat=tr?.patterns[c.pats[t]];
  if(!pat) return;
  // Observe the bass on the actual last pass of a repeated pattern.
  for(const [step,chord] of [[at-bar,a.chord],[at,b.chord]]){
    const pass=H.pass(song,tr,pat.len,c.k,step/16);
    const down=pat.notes.find(q=>q.s*rate(tr)===step-pass.from);
    if(!down || pc(H.view(song,tr,pass.from).read(down).n)!==pc(chord.root)) return;
  }
  return {kind,root:b.chord.root,from:a.chord.root,at};
}

// Use only catalogued lower phrases. Try each as an upper jins on the
// shared resting degree. All its notes must already sound at exact pitch.
// Prefer a clear colour change, then the widest interval within the turn.
function routes(song,tr,home){
  const pivot=home.king, phrases=home.phrases||[], at=home.steps[pivot-1];
  const open=phrases.find(p=>p[0]===1 && p.at(-1)===pivot);
  const back=phrases.find(p=>p[0]===pivot && p.at(-1)===1);
  if(!open || !back || !home.rests?.includes(pivot)) return [];
  const base=60+song.key;
  const keys=new Map();
  for(let n=base;n<=base+12;n++) keys.set(cents(song,tr,n)-100*base,n-base);
  const lower=p=>p.map(d=>home.steps[d-1]);
  const options=[];
  for(const x of W.S88TheoryShelf.list){
    if(x.kind!=='maqam') continue;
    const up=x.phrases?.find(p=>p[0]===1 && p.at(-1)===x.king && p.length>=4);
    if(!up) continue;
    const rise=up.map(d=>at+x.steps[d-1]);
    if(rise.at(-1)>1200) continue;
    const changed=rise.filter(n=>n!==1200 && !home.steps.includes(n));
    if(!changed.length) continue;
    const turns=[lower(open),rise.slice(1).concat(rise.slice(0,-1).reverse()),lower(back).slice(1)];
    if(!turns.flat().every(n=>keys.has(n))) continue;
    const widest=Math.max(...rise.slice(1).map((n,j)=>n-rise[j]));
    options.push({home:home.id,upper:x.id,pivot:keys.get(at),colour:changed.map(n=>keys.get(n)),
      turns:turns.map(p=>p.map(n=>keys.get(n))),intervals:turns,weight:changed.length*1000+widest});
  }
  return options.sort((a,b)=>b.weight-a.weight);
}
function compile(song,all,time,available){
  const scale=world.now(song).scale, bar=time.bar, result=[];
  if(scale?.kind==='maqam'){
    if(!available('note.add')) return [];
    const tr=song.tracks[song.band.members[3]];
    if(!tr) return [];
    const route=routes(song,tr,scale)[0];
    if(!route) return [];
    for(const c of all){
      const part=line(song,all,c);
      if(!part || !part.pat.notes.length || rate(tr)!==1) continue;
      const start=part.pat.len-2*bar;
      if(!Number.isInteger(bar) || start<0) continue;
      const before=part.pat.notes.filter(q=>q.s<start).sort((a,b)=>a.s-b.s);
      if(!before.length || before.some(q=>q.s+q.l>start)) continue;
      const sizes=[Math.floor(bar/2),bar,Math.ceil(bar/2)];
      if(route.turns.some((p,j)=>p.length>sizes[j])) continue;
      const last=part.view.read(before.at(-1)).n, tonic=near(last,song.key);
      if(tonic<0 || tonic+12>127) continue;
      const goal={kind:'modulation',clip:c.k,start,sizes,tonic,...route};
      const steps=visit(song,c,part,goal);
      if(steps && !steps.some(x=>x.blocked)) return [goal];
    }
    return [];
  }
  if(scale || song.tuning || !available('note.edit')) return [];
  const chords=L.chords(song);
  for(const f of song.band.form){
    const end=(f.start+f.bars)*bar;
    const c=all.find(x=>(x.bar+x.bars)*16===end);
    if(!c || c.bars*16<2*bar) continue;
    const part=line(song,all,c);
    if(!part) continue;
    const close=cadence(song,c,bar,chords);
    if(!close || result.some(r=>r.kind===close.kind)) continue;
    const goal={kind:close.kind,clip:c.k};
    if(landing(song,c,part,goal,bar,close)) result.push(goal);
  }
  return result;
}
function landing(song,c,part,goal,bar,close=cadence(song,c,bar,L.chords(song))){
  if(close?.kind!==goal.kind) return;
  const {tr,pat,view}=part;
  const order=pat.notes.map((q,i)=>({q,i})).sort((a,b)=>b.q.s-a.q.s);
  const {q,i}=order[0]||{};
  if(!q || q.s*rate(tr)<pat.len*rate(tr)-bar || order[1]?.q.s===q.s) return;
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
function visit(song,c,part,goal){
  const {pat,tr,view}=part, {tonic,turns,intervals}=goal;
  const home=world.now(song).scale, upper=W.S88TheoryShelf.get(goal.upper);
  if(home?.id!==goal.home || pc(tonic)!==song.key || !upper || rate(tr)!==1) return;
  const name=d=>M.noteName(tonic+d,tr);
  const words={part:tr.name,home:home.name,upper:upper.name,pivot:name(goal.pivot),
    note:name(0),colour:goal.colour.map(name).join(' / ')};
  let start=goal.start;
  const steps=[];
  for(const [j,keys] of turns.entries()){
    const id=['pivot','visit','return'][j],span=goal.sizes[j],end=start+span;
    const here=pat.notes.filter(q=>q.s<end && q.s+q.l>start).sort((a,b)=>a.s-b.s);
    const notes=[];
    for(const [k,d] of keys.entries()){
      const s=start+Math.floor(k*span/(keys.length+1));
      const next=k===keys.length-1?end:start+Math.floor((k+1)*span/(keys.length+1));
      const n=view.write(s,tonic+d).n;
      if(next<=s || n<0 || n>127 || cents(song,tr,view.heard(s,n))!==100*tonic+intervals[j][k]) return;
      notes.push({s,n,l:next-s,v:k===keys.length-1?87:76});
    }
    // Recognize the contour with different rhythms and ornamentation.
    let index=0;
    const pitches=here.map(q=>cents(song,tr,view.read(q).n)-100*tonic);
    for(const pitch of pitches) if(pitch===intervals[j][index]) index++;
    const done=index===keys.length && pitches.at(-1)===intervals[j].at(-1) &&
      here.every((q,i)=>q.s>=start && q.s+q.l<=end && q.s!==here[i-1]?.s);
    steps.push({id,done,heard:{pitches,target:intervals[j]},blocked:!!here.length&&!done,command:'note.add',args:{notes},why:msg('gs-'+id,words)});
    start=end;
  }
  return steps;
}
// Re-observe the score for every read and dispatch. Expose one safe move
// per goal, plus a way to listen even when the musician did it by hand.
function advice(song,all,goal,bar){
  const c=all[goal.clip];
  if(!c || (c.bar+c.bars)*16<2*bar) return;
  const part=line(song,all,c);
  if(!part) return;
  const modal=goal.kind==='modulation';
  if(modal && goal.start+2*bar!==part.pat.len) return;
  const steps=modal?visit(song,c,part,goal):landing(song,c,part,goal,bar);
  if(!steps) return;
  const facts=steps.map(x=>x.id), known=steps.filter(x=>x.done).map(x=>x.id);
  const actions=steps.filter(x=>!x.blocked).map(x=>({id:x.id,command:x.command,args:x.args,
    gives:[x.id],requires:facts.slice(0,facts.indexOf(x.id))}));
  const path=C.goals.recommend({target:facts,actions},f=>known.includes(f),()=>true).path;
  const move=steps.find(x=>x.id===path?.[0]);
  const page=move && Math.floor((modal?move.args.notes[0].s:part.pat.len*rate(part.tr)-1)/bar);
  const heard=Object.fromEntries(steps.map(step=>[step.id,step.heard]));
  return {move,track:part.track,pattern:part.pattern,why:move?.why||
    (known.length===facts.length?msg('gs-done-'+goal.kind):msg('gs-occupied')),
    evidence:{kind:goal.kind,clip:c.k,page,heard,known,facts,path,from:c.bar+c.bars-2*bar/16}};
}
W.S88StudioMusic={compile,advice};
})(window);
