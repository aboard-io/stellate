// The engine starts the scene's progression at zero in every section.
// Keep the phase in the song itself, so playback, Arrange and a saved
// file need no knowledge of how the section was made.
(function(root) {
'use strict';
const O=root.S88Ops, E=root.S88Edits;
const of=(s,sc)=>s.progs?.find(p=>p.id===sc?.prog)||s.progs?.[0];
const home=p=>p?.home||p?.chords[0];
const beats=c=>c.beats||4;
const length=p=>p?.chords.reduce((a,c)=>a+beats(c),0)||0;
const same=(a,b)=>O.equal({...a,beats:0},{...b,beats:0});

// Song3 uses the exact sum for fmod. Even a tiny change can delay a wrap.
const matches=(p,base,chords)=>same(home(p),base) && p?.chords.length===chords.length &&
  chords.every((c,i)=>beats(c)===beats(p.chords[i]) && same(c,p.chords[i]));

// A pedal's span counts symbols, so carry the sounding pedal through
// both halves of a split, including across the new end of the cycle.
function slice(p,at,size=length(p)) {
  const period=length(p);
  if (!period) return [];
  at%=period;
  if (!at && size===period) return p.chords;
  const list=p.chords.slice();
  for (let i=0;i<list.length;i++) {
    const pedal=p.chords[i].pedal;
    if (!pedal) continue;
    for (let j=i;j<Math.min(list.length,i+pedal.span);j++)
      if (j===i || !p.chords[j].pedal) list[j]={...list[j],pedal:{...pedal,span:1}};
  }
  let i=0, start=0;
  while (i+1<list.length && at>=start+beats(list[i])-1e-9)
    start+=beats(list[i++]);
  // In a rotation, split only the chord at the cut. Compute its two
  // halves from that chord, without subtracting a whole cycle of floats.
  const whole=size===period, first=i;
  const tail=at<=start ? beats(list[i]) : start+beats(list[i])-at;
  const out=[];
  for (let j=0;out.length<=512 && (whole?j<=list.length:size>1e-8);j++) {
    const c=list[i], last=out.at(-1);
    const rest=j===0 ? tail : whole && j===list.length ? beats(list[first])-tail : beats(c);
    const n=whole ? rest : Math.min(size,rest);
    if (!n) break;
    if (last && same(c,last) && last.beats+n<=256) last.beats+=n;
    else out.push({...c,beats:n});
    size-=n;
    i=(i+1)%list.length;
  }
  return out;
}

// Usually one rotated cycle. In a metre such as 3/4, several source
// intervals can share a physical section. Concatenate just those beats.
function progression(d,spans,clip=false) {
  const {sc,at}=spans[0], p=of(d.s,sc), base=home(p);
  const list=spans.map(x=>of(d.s,x.sc));
  if (list.some(q=>!same(base,home(q)) || !!length(q)!==!!length(p)))
    return {why:'These bars need different home chords within one section.'};
  if (!length(p) || spans.length===1 && !(at%length(p))) return {prog:sc?.prog};
  const chords=spans.length===1 ? slice(p,at) :
    spans.flatMap((x,i)=>slice(list[i],x.at,x.size));
  if (chords.length>512) return {why:'A progression holds at most 512 chords.'};
  if (chords.some(c=>c.beats<.25))
    return {why:'This cut would leave less than a quarter beat of a chord.'};
  const found=d.s.progs.find(q=>matches(q,base,chords));
  if (found) return {prog:found.id};
  if (d.s.progs.length>=64) return {why:'The song already has 64 progressions. Remove one to make room for this cut.'};
  let n=1;
  while (d.s.progs.some(q=>q.id==='p'+n)) ++n;
  const prog='p'+n;
  const rotated={id:prog,name:p.name,home:base,chords,...clip && {clipAt:at}};
  d.add([O.insert(['progs'],d.s.progs.length,rotated)]);
  return {prog};
}

function scene(d,settings) {
  const found=d.s.scenes.find(x=>of(d.s,x)===of(d.s,settings) &&
    O.equal(x,{...settings,id:x.id,prog:x.prog}));
  if (found) return found.id;
  if (!E.sceneRoom(d.s)) return null;
  const id=E.newSceneId(d.s);
  d.add([O.insert(['scenes'],d.s.scenes.length,{...settings,id})]);
  return id;
}

function turning(x) {
  const tx=x.transition, all=x.bars*(x.repeat||1)*4;
  if (!tx) return null;
  const long=Math.min(all,tx.beats||(root.S88.REMIX_BARS[root.S88.REMIX_LENGTHS.indexOf(tx.length||'1 BAR')]||1)*4);
  return {long,from:Math.min(tx.beat??all,all-long)};
}
// Section entries happen once. A transition is one engine operation,
// and cannot be restarted halfway through without changing the sound.
function part(sec,at,size) {
  const out={...sec};
  if (at) { delete out.entrance; delete out.pc; delete out.on; }
  const tx=turning(sec);
  if (tx) {
    const end=tx.from+tx.long;
    if (end<=at || tx.from>=at+size) delete out.transition;
    else if (tx.from<at || end>at+size) return {why:'This cut crosses a transition. Move or shorten it first.'};
    else if (sec.transition.beat!=null || end!==at+size)
      out.transition={...sec.transition,beat:tx.from-at};
  }
  return {sec:out};
}

// Placing a new track over existing music can require shorter windows.
// Ask the same cutter to prepare the old tracks before filling the new one.
function divide(s,limit=Infinity,notes=null) {
  const d=root.S88Piece.draft(s), points=[];
  let start=0;
  for (const sec of s.sections) {
    const unit=sec.bars*16, end=start+unit*(sec.repeat||1);
    if (!notes || notes.some(n=>n.at>=start && n.at<end)) {
      const step=notes?end-start:unit;
      for (let a=start;a<end;a+=step) {
        if (a!==start) points.push(a);
        for (let b=a+limit;b<a+step;b+=limit) points.push(b);
      }
    }
    start=end;
  }
  const why=points.length ? root.S88Chalk.windows(d,null,points) : '';
  return {why,s:d.s,ops:d.ops};
}

function split(s,k,at) {
  const sec=s.sections[k];
  if (!sec || !Number.isInteger(at) || at<=0 || at>=sec.bars*(sec.repeat||1))
    return {why:'Choose a bar inside the section.'};
  const d=root.S88Piece.draft(s);
  const why=root.S88Chalk.windows(d,null,[(E.sectionStart(s,k)+at)*16]);
  return {why,ops:why?[]:d.ops};
}

// Clips are edited in place. Even when new scenes are needed, the
// song's ruler (including stickies and tempo) stays where it was.
function ruler(before,after,ops) {
  const op=ops.findLast(x=>x.path[0]==='sections');
  if (!op) return;
  const end=E.songBars(before)*16;
  let at=0;
  root.S88ScoreFollow.pieces.set(op,after.sections.map(sec=>{
    const a=at, len=sec.bars*(sec.repeat||1)*16;
    at+=len;
    return a>=end ? [{a:0,len,blank:true}] : [{a,len}];
  }));
}

// Release only a clip's own rotation, still unchanged and no longer in use.
function release(g,sc,source) {
  if (!source || g.w.scenes.some(x=>x.prog===sc.prog)) return;
  const i=g.w.progs?.findIndex(p=>p.id===sc.prog);
  if (!(i>0)) return;
  const p=g.w.progs[i], original=of(g.w,source);
  if (p.clipAt!=null && original && p.name===original.name && continues(g.w,source,sc,p.clipAt))
    g.run([O.remove(['progs'],i)]);
}

// Prefer a whole cycle when that saves scenes.
function clipParts(g,k,c,one) {
  const d=root.S88Piece.draft(g.w), x=g.w.sections[k], sc=E.sceneOf(g.w,k);
  const all=x.bars*(x.repeat||1), parts=[];
  if (g.w.sections.length+Math.ceil(all/c)-1>512) return 'The song holds 512 sections at most';
  const long=x.on??g.w.sections[k+1]?.on??x.bars;
  for (let at=0;at<all;at+=c) {
    const size=Math.min(c,all-at), cut=part(x,at*4,size*4);
    if (cut.why) return cut.why;
    const h=progression(d,[{sc,at:at*4}],true);
    if (h.why) return h.why;
    const sec=cut.sec;
    if (at) sec.on=long;
    if (h.prog!==sc.prog) {
      const want={...sc,prog:h.prog,made:sc.made||sc.id};
      sec.scene=scene(d,want);
      if (!sec.scene) return E.SCENES_FULL;
    }
    sec.bars=one>1?one:size;
    if (one>1) sec.repeat=size/one;
    else if (at || x.repeat!==1) delete sec.repeat;
    parts.push(sec);
  }
  g.run([...d.ops,O.splice(['sections'],k,1,parts)]);
  return '';
}
function continues(s,first,next,at) {
  const p=of(s,first), q=of(s,next);
  return p===q && (!length(p) || !(at%length(p))) ||
    matches(q,home(p),slice(p,at));
}

root.S88SectionCut={progression,scene,part,split,divide,turning,clipParts,continues,release,ruler};
})(typeof window==='undefined'?globalThis:window);
