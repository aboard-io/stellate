// The lines a pitch is drawn to: none, every key, the song's scale, the chord of the moment, or any scale or tuning of the
// theory shelf at its exact cents. One lock, a track's own, for the sheet of the Handwriting room and for the note editor.
// Pitch is in cents here (6000 is C4) and time in sixteenths from the start of the song. Pure: no engine, no drawing.
//   song.tracks[t].lock   { to, pull, grid, time, name, steps, period, names, up, down }
//     to      'free' | 'semi' | 'key' | 'chord' | the id of a scale or tuning of the shelf, whose cents are kept with it (so
//             a song needs no shelf to sound the same)
//     pull    0..100: how strongly a pitch is drawn to the lines. grid, time: the same for when notes start
// Defines window.S88Lock.
(function (root) {
'use strict';
const Tune = root.S88TuningLine || require('../music/tuning-line.js');
const M = () => root.S88, mod = (x, n) => ((x % n) + n) % n, TOP = 12700;
const GRIDS = [4, 2, 4 / 3, 1, 2 / 3, .5]; // sixteenths: 1/4, 1/8, 1/8 triplets, 1/16, 1/16 triplets, 1/32
/** a track's lock, whole. A track from before there was one: the scale where SNAP TO SCALE is on */
const of = tr => ({ to: tr?.snap === 0 ? 'free' : 'key', pull: 100, grid: 1, time: 0, ...tr?.lock });

// ======================================================================= the chord of the moment
/** the scale's own triad on the key, where a song has no chords */
/** where the octave is not twelve keys (ui/os/music/octave.js): a song's, or a track's */
const octave = (s, tr) => (s.tuning || tr?.tuning) && M().octave ? M().octave(s, tr) : null;
const tonic = s => {
  const o = octave(s), l = M().scaleSteps(s.scale) || M().SCALES.MAJOR, key = o ? o.key : s.key || 0;
  const steps = o ? o.steps : l, at = i => steps[i % steps.length] + (o?.per || 12) * Math.floor(i / steps.length);
  const tones = steps.length !== 7 ? [0, l.includes(3) && !l.includes(4) ? 3 : 4, 7].map(t => o ? o.over(key, t) : t) : [0, at(2), at(4)];
  return { root: key, bass: key, tones, lift: 0 };
};
const progOf = (s, sc) => (s.progs || []).find(p => p.id === sc?.prog) || (s.progs || [])[0];
const seen = new WeakMap(); // (a list of parts never changes: another song has another)
/** every stretch of the song with its chord: [{ from, to, chord, home }]. After the end the last part goes on */
function chords(s) {
  const key = [s.scenes, s.progs, s.key, s.scale, s.tuning], read = c => {
    const q = root.S88Octave ? root.S88Octave.chord(c,s) : M().chordPcs(c,s.key||0,s.scale);
    if (q && c.addBass) q.addBass = true;
    if (q && c.voicing?.length && !q.voicing) q.voicing = c.voicing;
    return q;
  }, was = seen.get(s.sections);
  if (was && was.key.every((x, i) => x === key[i])) return was.list;
  const list = [], put = (from, to, chord, home, id, symbol = null) => { const q = list.at(-1); if (q && q.id === id && q.to === from) q.to = to; else if (to > from) list.push({ from, to, chord, home, id, symbol }); };
  let start = 0;
  const parts = s.sections.length ? s.sections : [{ scene: s.scenes[0]?.id, bars: 1 }];
  parts.forEach((sec, k) => {
    const last = k === parts.length - 1, long = sec.bars * (sec.repeat || 1) * 16, end = start + long + (last ? 4096 : 0);
    const prog = progOf(s, s.scenes.find(x => x.id === sec.scene)), l = (prog?.chords || []).map(c => ({ c, beats: Math.max(.25,c.beats || 4), pcs: read(c) })).filter(q => q.pcs);
    const home = prog?.home && read(prog.home) || l[0]?.pcs || tonic(s);
    if (!l.length) l.push({ pcs: tonic(s), beats: (end-start)/4, c: null });
    for (let i=0;i<l.length;i++) {
      const {pcs,c} = l[i];
      for (let j=i+1; j<l.length && j<i+(c?.pedal?.span||1); ++j)
        if (!l[j].c.pedal) l[j].pcs.pedal=pcs.pedal;
    }
    // The engine reads Song3::chordAt a sixteenth at a time, modulo the exact cycle. The
    // tolerance applies within it only: a near wrap falls on the last chord.
    const ids = l.map(q => JSON.stringify([q.pcs, home]));
    const period=l.reduce((sum,q)=>sum+q.beats,0);
    for (let at=start;at<end;) {
      let b=((at-start)/4)%period, i=0;
      while (i+1<l.length && b>=l[i].beats-1e-9)
        b-=l[i++].beats;
      const steps=Math.max(1,Math.ceil(4*(l[i].beats-b-1e-9)));
      const to=l.length===1?end:Math.min(end,at+steps);
      put(at,to,l[i].pcs,home,ids[i],l[i].c);
      at=to;
    }
    start += long;
  });
  seen.set(s.sections, { key, list });
  return list;
}
function spanAt(l, step) {
  let lo=0, hi=l.length-1;
  while (lo<hi) { const mid=(lo+hi)>>1; if (step<l[mid].to) hi=mid; else lo=mid+1; }
  return l[lo];
}
const chordAt = (s, step) => spanAt(chords(s),step);
/** Model.cpp limits offsets to a pattern step before building ratchets. @param {{o?: number}} x */
const offset = x => Math.max(-100, Math.min(100, x.o || 0));
const strike = (anchor,x,div,j=0) => anchor+(offset(x)/100+j/(x.r||1))*div;
const division = tr => M()._internal.DIV_STEPS[tr.div??1]||1;
// buildBar visits the keys on this turn before applying offsets, ratchets
// and harmony. Pattern windows, score and strums all count in local steps.
const every=n=>n.c>=1 && n.c<=3 ? n.c+1 : 1;
function turns(tr,pat,from,to,made,visit) {
  const rows=tr.mode===3 && pat.padSteps;
  for (const len of new Set([pat.len,...(rows||[]).filter(Boolean)])) {
    if (!(len>0)) continue;
    for (let pass=Math.floor(from/len);pass*len<to-1e-7;++pass) {
      const origin=pass*len, lo=Math.max(0,from-origin), hi=Math.min(len,to-origin);
      const list=pat.notes;
      const plays=n=>(rows?.[n.n]||pat.len)===len && n.s>=lo-1e-7 &&
        n.s<hi-1e-7 && pass%every(n)===0;
      visit(origin,lo,hi,len,list,plays);
    }
  }
}
// Index the immutable pattern once, including the editable index of each
// key. A bar in the middle of a long pattern only visits its own steps.
const keysByStep=new WeakMap(), readers=new WeakMap();
function attacks(tr,pat,div,start,from,to,made,put,s) {
  const first=tr.clock==='FREE'?0:start;
  const a=Math.ceil((from-first)/div-1e-7), b=Math.ceil((to-first)/div-1e-7);
  if (made) {
    let read=readers.get(made);
    if (!read) {
      read=root.S88CellMusic.reader(s,made.die[1],pat,made);
      readers.set(made,read);
    }
    for (const h of read(a,b)) if (!h.quiet)
      put(h.q,first+h.x*div,h.id<pat.notes.length?h.id:-1);
    return;
  }
  turns(tr,pat,a,b,null,(origin,lo,hi,len,list,plays)=>{
    const emit=(n,i)=>{ if (plays(n)) put(n,first+(origin+n.s)*div,i); };
    if (!lo && hi===len) return list.forEach(emit);
    let steps=keysByStep.get(list);
    if (!steps) {
      steps=new Map();
      list.forEach((n,i)=>{
        if (!steps.has(n.s)) steps.set(n.s,[]);
        steps.get(n.s).push(i);
      });
      keysByStep.set(list,steps);
    }
    for (let j=Math.ceil(lo-1e-7);j<hi-1e-7;j++)
      for (const i of steps.get(j)||[]) emit(list[i],i);
  });
}
function strikes(n,step,div,put,includeFill=false) {
  if (!includeFill && n.c===4) return;
  for (let j=0;j<(n.r||1);j++) put(strike(step,n,div,j),j);
}
// Canvas supplies time directly. Score and roll also know the exact anchor.
const gridAt = (tr,at) => Math.round(at/division(tr))*division(tr);
/** A pickup belongs to its grid bar, even just before beat one. */
const attack = (anchor, at) => {
  const bar = Math.floor((anchor+1e-6)/16)*16;
  return Math.max(bar,Math.min(bar+15,Math.floor(at+1e-6)));
};

// ======================================================================= FOLLOW: what a written key sounds as (Mangles.cpp, followTrack)
const near6 = (x, per = 12) => { const v = mod(x, per); return v > (per - 1 >> 1) ? v - per : v; };
/** the key and the scale of a song in a track's keys, and how many make an octave */
const laid = (s, tr) => { const o = octave(s, tr); return o ? { key: o.key, l: o.steps, per: o.per } : { key: s.key || 0, l: M().scaleSteps(s.scale) || M().SCALES.MAJOR, per: 12 }; };
function shift({ key, l, per }, n, d) {
  const rel = n - key, o = Math.floor(rel / per), pc = rel - per * o, i = l.filter(x => x <= pc).length - 1;
  const g = o * l.length + i + d, u = Math.floor(g / l.length);
  return key + per * u + l[g - u * l.length] + pc - l[i];
}
/** which step of the scale a chord stands on, -3 to 3; null: on none of them */
function degree({ key, l, per }, ch) {
  const i = l.indexOf(mod(ch.root - ch.lift - key, per));
  return i < 0 ? null : i > Math.floor(l.length / 2) ? i - l.length : i;
}
const limit = n => Math.max(0,Math.min(127,n));
const follows = tr => tr.mode !== 3 && tr.mode !== 4 && tr.follow !== 'OFF';
// Prepare each chord once per tuning and follow mode. A span belongs
// to one song harmony. Pattern edits do not change this mapping.
const prepared = new WeakMap();
function mapping(s,tr,q) {
  const how=tr.follow||'DEGREE', own=tr.tuning ? root.S88Octave.of(s,tr) : null;
  let cache=prepared.get(q.chord);
  if (!cache) prepared.set(q.chord,cache=new Map());
  let byMode=cache.get(own);
  if (!byMode) cache.set(own,byMode=new Map());
  if (byMode.has(how)) return byMode.get(how);
  const brought=c=>own ? root.S88Octave.bring(c,octave(s),own) : c;
  const ch=brought(q.chord), home=brought(q.home), at=laid(s,tr), {per}=at;
  const lift=ch.lift-home.lift, a=degree(at,ch), b=degree(at,home);
  const delta=near6(ch.root-home.root-lift,per)+lift;
  const tone=n=>ch.tones.some(x=>mod(n-ch.root-x,per)===0);
  function key(n) {
    if (how==='CHORD TONES') {
      for (let d=0;d<=per>>1;++d) {
        if (tone(n-d)) return limit(n-d);
        if (tone(n+d)) return limit(n+d);
      }
      return n;
    }
    return limit(how==='DEGREE' && a!=null && b!=null ? shift(at,n,a-b)+lift : n+delta);
  }
  const bottom=ch.pedal??(ch.addBass ? ch.root : ch.voicing?.length ? ch.root+Math.min(...ch.voicing) : ch.bass);
  // Mangles::sameChord compares these fields after bringing the chord
  // into the track's tuning, independently of its name on the page.
  const id=JSON.stringify([ch.root,ch.bass,ch.tones,ch.lift,ch.voicing||[],!!ch.addBass,ch.pedal??-1]);
  const result={key,per,ch,home,tone,bottom,id,turned:mod(bottom-ch.root,per)!==0};
  byMode.set(how,result);
  return result;
}
// Mix.cpp inferRole, only the distinctions used by lowIn.
function role(tr) {
  if (tr.role && tr.role!=='AUTO') return tr.role;
  if (/VOICE|VOCAL|SINGER/.test(tr.name) || tr.patch?.ops?.some(o=>o.type==='VOICE')) return 'VOICE';
  if (/BASS|SUB/.test(tr.name)) return 'BASS';
  if (/RISER|FX|NOISE|SWEEP/.test(tr.name)) return 'OTHER';
  let low=0,total=0;
  for (const p of tr.patterns) for (const x of p.notes) { ++total; if (x.n<48) ++low; }
  if (total && low*2>=total) return 'BASS';
  return /LEAD/.test(tr.name) || tr.mode!==0 && !/PAD|CHOIR|STRING|ORGAN|KEYS|PIANO|STAB|CHORD|EP/.test(tr.name) ? 'LEAD' : 'OTHER';
}
// lowIn ranks the written parts once per scene, independently of which
// notes (including generated ones) actually strike on a particular pass.
const scenes = new WeakMap();
function lowest(s,sc) {
  let cache=scenes.get(s.tracks);
  if (!cache) scenes.set(s.tracks,cache=new WeakMap());
  if (cache.has(sc)) return cache.get(sc);
  const bass=new Set();
  let low=null, least=Infinity, hasBass=false;
  s.tracks.forEach((tr,i)=>{
    const notes=tr.patterns?.[sc.pats[i]]?.notes;
    if (!notes || !follows(tr)) return;
    const r=role(tr);
    if (r==='BASS') bass.add(tr);
    if (r==='VOICE' || !notes.length) return;
    if (r==='BASS') hasBass=true;
    const mean=notes.reduce((a,x)=>a+x.n,0)/notes.length+(r==='LEAD'?128:0);
    if (mean<least) { least=mean; low=tr; }
  });
  const result={bass,low,hasBass};
  cache.set(sc,result);
  return result;
}
// playTurned works in float steps from the start of an engine bar.
// FILL participates here. Its flag silences it only after voicing.
const bars=new WeakMap(), f=Math.fround;
function group(hits,visit) {
  for (let i=0;i<hits.length;) {
    let j=i;
    const notes=new Set();
    while (j<hits.length && f(hits[j].at-hits[i].at)<f(.45) && hits[j].m.id===hits[i].m.id) {
      if (hits[j].n!=null) notes.add(hits[j].n);
      ++j;
    }
    visit(i,j,[...notes]);
    i=j;
  }
}
// The score reads sequentially, the roll asks for individual pitches.
// Both use the same sixteen lookups and one pass over a bar's attacks.
function readBar(s,tr,t,r,bar,made,spans) {
  const {sc,a}=r, pat=tr.patterns[sc.pats[t]], div=division(tr);
  const under=Array.from({length:16},(_,d)=>mapping(s,tr,spanAt(spans,bar+d)));
  const hits=[];
  if (pat) attacks(tr,pat,div,a,bar,bar+16,made,(x,pos,i)=>{
    const local=Math.round((pos-bar)/div);
    const time=f(local+f(f(offset(x))/100));
    strikes(x,pos,div,(step,j)=>{
      const at=f(time+f(j/(x.r||1))), m=under[Math.max(0,Math.min(15,Math.floor(at*div+1e-6)))];
      hits.push({at,m,n:m.key(x.n),x,pos,i,step,j});
    },true);
  },s);
  const groups=new Map();
  if (!under.some(m=>m.turned)) return {hits,groups};
  const {bass,low,hasBass}=lowest(s,sc), lowSeat=bass.has(tr)||!hasBass;
  const carries=lowSeat && (bass.has(tr)||low===tr);
  hits.sort((a,b)=>a.at-b.at||a.x.n-b.x.n);
  group(hits,(i,j,notes)=>{
    for (;i<j;i++) groups.set(hits[i].step,notes);
  });
  return {hits,groups,under:lowSeat,carries};
}
function play(s,tr,t,r,from,to,made,spans,put) {
  for (let bar=Math.floor((from+1e-7)/16)*16;bar<to-1e-7;bar+=16) {
    const {hits,groups,under,carries}=readBar(s,tr,t,r,bar,made,spans);
    for (const {m,n,x,pos,i,step,j} of hits) {
      if (x.c===4 || pos<from-1e-7 || pos>=to-1e-7) continue;
      put(x,pos,i,step,j,m.turned?turn(m,x.n,groups.get(step),under,carries):n);
    }
  }
}
function voicing(s,tr,m,anchor,at,replace,made) {
  const bar=Math.floor((anchor+1e-6)/16)*16;
  let cache=bars.get(s);
  if (!cache) {
    const scenes=new Map(s.scenes.map(sc=>[sc.id,sc]));
    let end=0;
    const sections=s.sections.map((sec,k)=>{
      const a=end;
      end+=sec.bars*(sec.repeat||1)*16;
      return {a,to:end,k,sc:scenes.get(sec.scene)};
    });
    bars.set(s,cache={sections,tracks:new Map()});
  }
  let track=cache.tracks.get(tr);
  if (!track) cache.tracks.set(tr,track={t:s.tracks.indexOf(tr),byBar:new Map()});
  let data=track.byBar.get(bar);
  if (!data) {
    const r=spanAt(cache.sections,bar), {t}=track;
    if (!r?.sc || bar>=r.to) return m.key;
    made??=root.S88SubTypes?.bySection(s)?.[t]?.[r.k];
    data=readBar(s,tr,t,r,bar,made,chords(s));
    track.byBar.set(bar,data);
  }
  const {hits,groups,under,carries}=data;
  let notes=!replace && groups.get(at);
  if (!notes) {
    // A proposed edit can remove the start of a strum, or start a new one.
    const probe={at:f((at-bar)/division(tr)),m}, list=hits.filter(h=>h.x!==replace);
    list.push(probe);
    list.sort((a,b)=>a.at-b.at);
    const index=list.indexOf(probe);
    group(list,(i,j,keys)=>{ if (i<=index && index<j) notes=keys; });
  }
  return n=>turn(m,n,notes,under,carries);
}
function turn({key,per,ch,home,tone,bottom},n,others,under,carries) {
  const pitch=key(n), notes=others.includes(pitch)?others.slice(0,16):[...others,pitch].slice(0,16);
  notes.sort((a,b)=>a-b);
  const base=v=>limit(v+near6(bottom-v,per));
  if (notes.length<3) return carries &&
    (!mod(pitch-ch.root,per)||!mod(n-home.root,per)) ? base(pitch) : pitch;
  let prev=-1;
  for (const v of notes) {
    let next=v;
    if (prev<0 && under) next=base(v);
    else for (let d=0;d<3*per;++d) {
      if (v-d>prev && (tone(v-d)||(!d && !tone(v-1) && !tone(v+1)))) { next=v-d; break; }
      if (v+d>prev && tone(v+d)) { next=v+d; break; }
    }
    if (v===pitch) return limit(next);
    prev=Math.max(prev,limit(next));
  }
  return pitch;
}
/** The sounding key at an attack, with its original grid anchor. */
function projection(s,tr,step,span,anchor,replace,made=undefined) {
  if (!follows(tr)) return n=>n;
  anchor??=gridAt(tr,step);
  const q=span||chordAt(s,attack(anchor,step)), m=mapping(s,tr,q);
  return m.turned ? voicing(s,tr,m,anchor,step,replace,made) : m.key;
}
function follow(s,tr,step,n,span=undefined,anchor=undefined,made=undefined) {
  return projection(s,tr,step,span,anchor,undefined,made)(n);
}
/** the chord a track has at a step, in its own keys: { root, tones, lift, from, id } */
function chordFor(s, tr, step) { const q = chordAt(s, step), own = tr.tuning ? root.S88Octave.of(s, tr) : null, ch = own ? root.S88Octave.bring(q.chord, octave(s), own) : q.chord; return { ...ch, from: q.from, id: JSON.stringify([ch.root, ch.tones, ch.lift]) }; }
/** a key that goes from one chord to another: a note of the first becomes that note of the second, any other goes as far as the root does */
function moved(s, tr, n, from, to) {
  const at = laid(s, tr), { per } = at, lift = to.lift - from.lift, a = degree(at, to), b = degree(at, from);
  const far = a != null && b != null ? shift(at, n, a - b) + lift : n + near6(to.root - to.lift - from.root + from.lift, per) + lift;
  const k = from.tones.findIndex(x => mod(x + from.root - n, per) === 0); if (k < 0) return far;
  const near = (/** @type {number} */ tone) => far + near6(tone + to.root - far, per);
  return to.tones[k] != null ? near(to.tones[k]) : to.tones.map(near).reduce((x, y) => (Math.abs(y - far) < Math.abs(x - far) ? y : x));
}
/** where a key of a track stands on the lines, in cents, in the song's tuning or its own (its note, whatever pitch the song's A is at); null: it plays nothing */
const tuned = (s, tr, n) => { const p = Tune.placeOf(s, tr, n); return p == null ? null : p * 100; };
/** the key to write on a track for a pitch at a step, and how far the pitch is from it in cents: { n, off } */
function write(s, tr, step, cents, span = undefined, anchor=undefined) {
  const sound=projection(s,tr,step,span,anchor);
  const guess = Math.round(cents / 100), t = tr?.tuning || s.tuning;
  let best = null;
  const reach = t?.scale?.length ? 128 : 14;
  for (let n = Math.max(0, guess - reach); n <= Math.min(127, guess + reach); ++n) {
    const p = tuned(s, tr, sound(n));
    if (p == null) continue;
    const off = cents - p, far = Math.abs(off) + Math.abs(n - guess) * .001;
    if (!best || far < best.far) best = { n, off, far };
  }
  return best && { n: best.n, off: Math.round(best.off * 100) / 100 };
}

/** Inverse for an editor whose coordinates are keys, not cents. A
 * relative move must pass the old pitch. Octaves have to be exact. */
function writeKey(s,tr,anchor,at,target,from=null,exact=false,replace=undefined) {
  if (target<0 || target>127) return null;
  if (!follows(tr)) return target;
  const sound=projection(s,tr,at,null,anchor,replace), dir=from==null?0:Math.sign(target-from);
  let best=null, distance=Infinity;
  for (let n=0;n<128;n++) {
    const pitch=sound(n);
    if (dir && (pitch-from)*dir<=0 || exact && pitch!==target) continue;
    if ((tr.tuning||s.tuning) && tuned(s,tr,pitch)==null) continue;
    const far=Math.abs(pitch-target)+Math.abs(n-target)*.001;
    if (far<distance) { best=n; distance=far; }
  }
  return best;
}
function bySteps(s,tr,n,d,unit,align=false) {
  if (tr.mode===3) return n+d;
  if (unit==='octave') return n+d*M().perOctave(s,tr);
  if (unit!=='degree') return n+d;
  const dir=Math.sign(d), {key,l,per}=laid(s,tr);
  const inside=k=>l.includes(mod(k-key,per));
  let left=Math.abs(d);
  if (align && dir && !inside(n)) ++left;
  while (left && n>=0 && n<=127) {
    n+=dir;
    if (inside(n)) --left;
  }
  return n;
}

// ======================================================================= the lines
const named = (n, s, tr) => { const o = s && octave(s, tr); return o ? o.name(n) : M().noteName(n, tr); };
/** a note of a chord by its own letter: over B the third is D sharp, and not E flat. (Where notes have other names than letters, theirs) */
const LETTERS = 'CDEFGAB', PLACE = [0, 2, 4, 5, 7, 9, 11], STEP = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];
function spelt(ch, n, s, tr) {
  const root0 = /^([A-G])[#b]?-?\d*$/.exec(named(mod(ch.root, 12), s, tr)), up = mod(n - ch.root, 12), name = named(n, s, tr);
  if (!root0 || !/^[A-G]/.test(name) || !ch.tones.some(x => mod(x, 12) === up)) return name;
  const l = (LETTERS.indexOf(root0[1]) + STEP[up]) % 7, by = near6(mod(n, 12) - PLACE[l]);
  return Math.abs(by) > 1 ? name : LETTERS[l] + (by > 0 ? '#' : by < 0 ? 'b' : '') + (Math.floor((n - by) / 12) - 1);
}
const kept = new Map(), keep = (id, make) => { let v = kept.get(id); if (!v) { if (kept.size > 80) kept.clear(); kept.set(id, v = make()); } return v; };
/** the lines of the keys that KEEP lets through, as they are tuned */
function ofKeys(s, tr, id, keepIt, main, name = n => named(n, s, tr)) {
  const tune = tr?.tuning || s.tuning;
  return keep(JSON.stringify([id, s.key, s.scale, tune || 0, tune && s.ref || 0]), () => {
    const l = [];
    for (let n = 0; n < 128; ++n) if (keepIt(n)) { const c = tuned(s, tr, n); if (c != null && c >= 0 && c <= TOP) l.push({ c, name: name(n), main: main(n) }); }
    return l.sort((a, b) => a.c - b.c);
  });
}
/** the lines of a scale by its cents, from the song's key */
function ofSteps(s, k) {
  return keep(JSON.stringify([k.to, k.steps, k.period, s.key]), () => {
    const l = [], period = k.period || 1200, start = 6000 + (s.key || 0) * 100, has = (way, d) => !way?.length || way.some(q => mod(q - 1, k.steps.length) === d);
    for (let o = -Math.ceil(start / period) - 1; start + o * period <= TOP; ++o) k.steps.forEach((x, d) => {
      const c = start + o * period + x;
      if (c >= 0 && c <= TOP) l.push({ c, name: k.names?.[d] || String(d + 1), main: d === 0, ...!has(k.up, d) ? { up: false } : {}, ...!has(k.down, d) ? { down: false } : {} });
    });
    return l;
  });
}
/** the lines a lock has, and where they change: [{ from, to, lines }] between two steps. Free has none */
function spans(s, tr, k, from, to) {
  const { key, per } = laid(s, tr), o = octave(s, tr), pc = n => mod(n - key, per) === 0, heard = c => (tr?.tuning ? root.S88Octave.bring(c, octave(s), root.S88Octave.of(s, tr)) : c);
  if (k.to === 'chord') return chords(s).filter(q => q.to > from && q.from < to).map(q => ({ from: Math.max(from, q.from), to: Math.min(to, q.to), id: q.id,
    lines: (c => ofKeys(s, tr, 'chord' + JSON.stringify(c), n => c.tones.some(x => mod(x + c.root - n, per) === 0) || mod(n - c.bass, per) === 0, n => mod(n - c.root, per) === 0, n => (o ? named(n, s, tr) : spelt(c, n, s, tr))))(heard(q.chord)) }));
  const lines = k.to === 'free' ? [] : k.to === 'semi' ? ofKeys(s, tr, 'semi', () => true, pc) : k.steps?.length ? ofSteps(s, k) : ofKeys(s, tr, 'key', n => M().inScale(n, s, tr), pc);
  return [{ from, to, id: k.to, lines }];
}
const linesAt = (s, tr, k, step) => spans(s, tr, k, step, step + 1e-6)[0].lines;
/** the last line at or below a pitch, -1 none */
function below(lines, c) { let a = 0, b = lines.length; while (a < b) { const m = (a + b) >> 1; if (lines[m].c <= c) a = m + 1; else b = m; } return a - 1; }
/** the nearest line to a pitch: its place in the list, -1 when there are none */
function nearest(lines, c) { const i = below(lines, c); return i < 0 ? (lines.length ? 0 : -1) : i + 1 < lines.length && lines[i + 1].c - c < c - lines[i].c ? i + 1 : i; }
const ways = new WeakMap();
/** only the lines that a scale uses on the way up (dir 1), or down (-1) */
function going(lines, dir) {
  if (!dir || !lines.some(q => q.up === false || q.down === false)) return lines;
  let w = ways.get(lines);
  if (!w) ways.set(lines, w = { up: lines.filter(q => q.up !== false), down: lines.filter(q => q.down !== false) });
  const l = dir > 0 ? w.up : w.down;
  return l.length ? l : lines;
}
/** a pitch drawn to the lines by 0..100. It is a smooth staircase: between two lines it still goes from one to the other, only
 * later and faster, so a glide stays one at any strength */
function pull(lines, c, amount) {
  const a = amount / 100;
  if (!lines.length || a <= 0) return c;
  const i = below(lines, c), lo = lines[i], hi = lines[i + 1];
  if (!lo || !hi) return c + ((lo || hi).c - c) * a;
  const gap = hi.c - lo.c, u = gap ? Math.max(0, Math.min(1, ((c - lo.c) / gap - .12) / .76)) : 0, x = u ** 9, y = (1 - u) ** 9;
  return c + (lo.c + gap * x / (x + y) - c) * a;
}
/** a time drawn to the grid by 0..100 */
const quantise = (at, grid, amount) => at + (Math.round(at / grid) * grid - at) * amount / 100;

/** what a record of the shelf is, as a lock keeps it */
const kept1 = x => ({ to: x.id, name: String(x.name).slice(0, 60), steps: x.steps.slice(0, 128), ...x.period && Math.abs(x.period - 1200) > .01 ? { period: x.period } : {},
  ...(x.ratios || x.names)?.length ? { names: (x.id.startsWith('tuning/') && x.ratios || x.names || x.ratios).slice(0, 128).map(v => String(v).slice(0, 16)) } : {}, ...x.up ? { up: x.up } : {}, ...x.down ? { down: x.down } : {} });

root.S88Lock = { GRIDS, of, chords, follows, attack, strike, every, turns, attacks, strikes, play, spanAt, chordAt, chordFor, moved, follow, tuned, write, writeKey, bySteps, spans, linesAt, nearest, below, going, pull, quantise, keep: kept1 };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Lock;
})(typeof window !== 'undefined' ? window : globalThis);
