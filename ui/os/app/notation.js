// STELLATE 88 core: NOTATION, the direct MusicXML-aligned notation commands & composer workflows
// (docs/STELLATE88.md; ui/os/app/notation.js). Pure logic and commands, zero DOM/drawing.
// Defines window.S88Notation and registers C.defs('notation', [...]).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const C = window.S88C;
const O = window.S88Ops;
const E = window.S88Edits;
const L = window.S88L;
const A = window.S88App;
const U = window.S88State.U;
const Doc = window.S88Doc;
const Q = /** @type {any} */ (window).S88Piece;
const Score = /** @type {any} */ (window).S88Score;
const ScoreMarks = /** @type {any} */ (window).S88ScoreMarks;
const lock = () => window.S88Lock;
const PV = /** @type {any} */ (window).S88PhraseVary;

const clamp = Host.clamp;
const clone = O.clone;
const DIVS = [2, 1, 0.5, 4 / 3, 2 / 3];
const r2 = (/** @type {number} */ x) => Math.round(x * 100) / 100;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const rateOf = (/** @type {any} */ tr) => 1 / (DIVS[tr?.div ?? 1] || 1);
const barStepsOf = (/** @type {any} */ s) => Q.metre(s).bar;


// ======================================================================= Selection State (Headless & UI shared)
const emptySel = () => ({
  track: 0,
  tracks: /** @type {number[]} */ ([]),
  fromBar: 0,
  toBar: 0,
  fromStep: 0,
  toStep: 0,
  notes: /** @type {any[]} */ ([]),
});
let selection = emptySel();

const selUndoMap = /** @type {WeakMap<any, { before: any, after: any, roll?: any }>} */ (new WeakMap());
// (what is chosen in the score goes back with the rest when something was only tried)
C.engine.hold('score chosen', { get: () => selection, put: (/** @type {any} */ v) => { selection = v; }, passing: true });
Doc.followers.push((why, applied, recorded) => {
  if (why === 'load') {
    selection = emptySel();
    return;
  }
  const undo = why === 'undo', replay = undo || why === 'redo';
  const ops = replay ? recorded : applied;
  let lastEntry = /** @type {{ before: any, after: any, roll?: any } | null} */ (null);
  const beforeFallback = !replay && selection.notes.length ? clone(selection) : null;
  for (let k = 0; k < ops.length; k++) {
    const i = undo ? ops.length - 1 - k : k;
    const entry = selUndoMap.get(ops[i]);
    if (!entry) continue;
    if (!replay && recorded[i]) {
      Doc.noted.add(recorded[i]);
      selUndoMap.set(recorded[i], entry);
    }
    lastEntry = entry;
    selection = clone(undo ? entry.before : entry.after);
  }
  if (lastEntry) {
    syncRollSelection(M.song);
    if (undo && lastEntry.roll) Object.assign(U.roll,lastEntry.roll);
    if (replay || !selection.notes.length) api.restore?.(selection);
  }
  if (!replay && selection.notes.length && ops.some(o => E.byRule.has(o))) {
    const nextNotes = selection.notes.map(sn => {
      let idx = sn.i;
      for (const o of ops) {
        if (!E.byRule.has(o) || o.op !== 'splice' || o.path[0] !== 'tracks' || o.path[1] !== sn.t || o.path[2] !== 'patterns' || o.path[3] !== sn.p || o.path[4] !== 'notes') continue;
        const at = /** @type {number} */ (o.at);
        if (idx === at) return null;
        if (idx > at) idx -= 1;
      }
      return { ...sn, i: idx };
    }).filter(Boolean);
    selection = { ...clone(selection), notes: nextNotes };
    if (lastEntry) {
      lastEntry.after = clone(selection);
    } else if (beforeFallback && recorded[0]) {
      Doc.noted.add(recorded[0]);
      selUndoMap.set(recorded[0], { before: beforeFallback, after: clone(selection) });
    }
    if (/** @type {any} */ (M).song) syncRollSelection(/** @type {any} */ (M).song);
  }
});

function syncRollSelection(/** @type {any} */ s) {
  const list = selection.notes || [];
  U.roll.sel=[];
  if (!list.length) return;
  const t = list[0].t, p = list[0].p;
  if (t == null || p == null || !s.tracks[t]?.patterns[p]) return;
  {
    U.roll.sel=[...new Set(list.filter(x=>x.t===t && x.p===p)
      .map(x=>x.i))].filter(i=>s.tracks[t].patterns[p].notes[i]);
    U.roll.selKey = t + ':' + p;
  }
}

function recordSelection(/** @type {any[]} */ ops, /** @type {any} */ nextSel, /** @type {any} */ s) {
  // The overlap rule must never shorten an untouched tail or turn
  // two selected notes into one. Refuse the whole gesture instead.
  const seen=new Set();
  for (const op of ops) {
    const [root,t,kind,p,field]=op.path;
    if (root!=='tracks' || kind!=='patterns' || field!=='notes') continue;
    const tr=s.tracks[t], notes=tr.patterns[p].notes;
    if (notes.length>4096) {
      Host.say('A pattern holds at most 4096 notes.');
      return false;
    }
    if (seen.has(notes)) continue;
    seen.add(notes);
    const before=M.song.tracks[t].patterns[p]?.notes||[];
    const {cut,gone}=E.overlaps(before,notes,tr.mode);
    if (gone.length || cut.some(([i])=>before.includes(notes[i]))) {
      Host.say(OVER);
      return false;
    }
  }
  const clean = {
    track: nextSel.track ?? 0,
    tracks: [...new Set((nextSel.tracks || []).filter((/** @type {any} */ t) => Number.isInteger(t) && t >= 0))],
    fromBar: Math.max(0, nextSel.fromBar | 0),
    toBar: Math.max(nextSel.fromBar | 0, nextSel.toBar | 0),
    fromStep: Math.max(0, nextSel.fromStep || 0),
    toStep: Math.max(nextSel.fromStep || 0, nextSel.toStep || 0),
    notes: clone(nextSel.notes || []),
  };
  if (ops.length) selUndoMap.set(ops[0], { before: clone(selection), after: clean,
    roll:{sel:U.roll.sel.slice(),selKey:U.roll.selKey} });

  return ops;
}

const OVER = 'A note at that pitch sounds there already. Change that note, or choose another place';
/** the one note that notation.note.put is asked for would land on one that sounds already, in the pattern as it stands
 * @param {CommandCtx} c @param {any} a */
function onAnother(c, a) {
  const t = a.t ?? c.t, tr = c.s.tracks[t]; if (a.rest || a.heard || Array.isArray(a.notes) || !tr || tr.mode === 4) return false;
  const base = writtenBarToSongStep(c.s, Math.max(0, a.bar ?? 0)), at = a.bar != null ? base + (a.step ?? a.s ?? 0) : a.s != null ? a.s : base + (a.step ?? 0), loc = locateStep(c.s, t, at), was = loc?.pat?.notes; if (!was?.length) return false;
  const nt = buildNote(loc.localStep, a.n ?? (tr.mode === 3 ? Math.min(c.U.pad | 0, M.padsOf(tr) - 1) : 60), { l: a.l ?? 4, v: a.v ?? 100 }), { cut, gone } = E.overlaps(was, was.concat(nt), tr.mode);
  return gone.length > 0 || cut.some((/** @type {number[]} */ [i]) => i < was.length);
}

// ======================================================================= Bar / Section / Pattern Addressing
const timeline = s => Score.timeline(s);
// Freeze the displayed bar addresses before a write can alter a pass.
function draft(s) {
  const d=Q.draft(s), {expanded}=timeline(s);
  if (expanded) d.add([O.set(['score'],expanded)]);
  return d;
}
const writtenBarCount = s => timeline(s).count;
const writtenBarToSongStep = (s,w) => timeline(s).bar(w).at;
const barStepsAt = (s,w) => timeline(s).bar(w).len;
const locateStep = (s,t,at) => timeline(s).locate(t,at);
function occurrences(s,w) {
  const {passes,at}=timeline(s).bar(w);
  return passes.length ? passes : [at];
}

// Write only the section containing the attack. Each pass gets its
// own slot if another section also plays that pattern.
function writable(d,t,step,points) {
  const fail=why=>{ Host.say(why); return null; };
  const K=window.S88Chalk;
  if (!(step>=0) || !Number.isFinite(step)) return fail('Choose a position in the song.');
  while (E.songBars(d.s)*16<=step) {
    const s=d.s, at=s.sections.length;
    if (!E.sceneRoom(s)) return fail(E.SCENES_FULL);
    if (at>=512) return fail('The song already has 512 sections.');
    const id=E.newSceneId(s), u=Q.unit(s)*barStepsOf(s)/16;
    const bars=Math.min(8,Math.max(u,Math.ceil((step/16-E.songBars(s)+1)/u)*u));
    const sc={id,name:'BARS',color:'t'+(at%8),pats:s.tracks.map(()=>-1),
      prog:E.sceneOf(s,at-1)?.prog||s.progs?.[0]?.id||''};
    d.add([O.insert(['scenes'],s.scenes.length,sc),...E.addSection(s,at,id,bars)]);
  }
  const loc=locateStep(d.s,t,step);
  if (!loc) return fail('No section plays this note.');
  const {a,b,k,p,sc,pat:old,div,sec}=loc;
  const tr=d.s.tracks[t], at=tr.clock==='FREE'?a/div:0;
  let size=(b-a)/div;
  // A compact repeat can keep turning if the existing pattern and
  // its lanes return to the same phase at every written pass.
  const unit=sec.bars*16/div;
  if (sec.repeat>1 && unit<=256 && points.filter(x=>x>=a && x<b).length===sec.repeat &&
      points.every(x=>x<a || x>=b || (x-step)%(sec.bars*16)===0) &&
      (!old || unit%K.periodOf(old)===0)) size=unit;
  if (size>256) {
    const why=K.windows(d,t,points,true);
    if (why) return fail(why);
    return writable(d,t,step,points);
  }
  const map=timeline(d.s);
  const sameRun=r=>r.k===k || r.b-r.a===b-a && points.some(x=>Math.abs(x-step-(r.a-a))<1e-6) &&
    (tr.clock!=='FREE' || !old || !((r.a-a)/div%old.len));
  const shared=map.sections.some(r=>r.sc===sc && !sameRun(r));
  const linked=x=>x!==sc && x.pats[t]===p && (
    !map.sections.some(r=>r.sc===x) || map.sections.some(r=>r.sc===x && !sameRun(r)));
  const simple=old && old.len>=size &&
    !(tr.mode===3 && old.padSteps?.some(x=>x && x!==old.len));
  const fresh=!old || shared || !simple && old.notes.some(n=>n.s>=Math.min(old.len,size)) ||
    d.s.scenes.some(linked);
  if (!fresh && simple) return loc;
  if (!Number.isInteger(size)) return fail('The section ends between pattern steps.');
  if (fresh && tr.patterns.length>=E.PATTERNS_MAX) return fail('This track already has 64 patterns.');
  if (shared && !E.sceneRoom(d.s)) return fail(E.SCENES_FULL);
  const pat=!old ? E.newPattern(sc.name,size) : simple ? clone(old)
    : K.material(tr,size,[{pat:old,at,size,dst:0}],at);
  const path=['tracks',t,'patterns'];
  if (fresh) {
    const pi=tr.patterns.length;
    E.ownPattern(d.s,pat);
    d.add([K.install(O.insert(path,pi,pat),pat),...E.setCell(d.s,k,t,pi,shared)]);
  } else d.add([K.install(O.set([...path,p],pat),pat)]);
  return locateStep(d.s,t,step);
}
// heard:true takes sounding keys for n and dn. unit changes dn to
// scale degrees or octaves. Pattern addresses always use stored keys.
function sounding(s,t,step,x,hit=0) {
  const tr=s.tracks[t], L=lock();
  return L.follow(s,tr,L.strike(step,x,1/rateOf(tr),hit),x.n,undefined,step);
}
function storePitch(s,t,step,x,pitch,from=null,exact=false,replace=undefined,hit=0) {
  const tr=s.tracks[t], L=lock();
  return L.writeKey(s,tr,step,L.strike(step,x,1/rateOf(tr),hit),pitch,from,exact,replace);
}
function range(s,t,from,to) {
  const out=[], map=timeline(s);
  for (let w=from;w<=to && w<map.count;++w) out.push(...map.hits(t,w));
  return out;
}
/** what the song would be with these bars repeated, or why it cannot be @param {any} song @param {any} a */
function tryRepeat(song, a) {
  const old=timeline(song), matches=r=>r.fromBar===a.fromBar && r.toBar===a.toBar;
  const repeats=old.repeats.filter(r=>!matches(r));
  if (!a.clear) {
    repeats.push({...old.repeats.find(matches),fromBar:a.fromBar,toBar:a.toBar,times:a.times??2});
    repeats.sort((x,y)=>x.fromBar-y.fromBar || x.toBar-y.toBar);
  }
  return Score.syncRepeats(song,{writtenBars:old.count,repeats});
}

function tryEnding(song,a) {
  const old=timeline(song), repeats=clone(old.repeats);
  if (!(a.fromBar>=0 && a.toBar>=a.fromBar && a.toBar<old.count))
    return {ok:false,why:'Choose bars in the song.'};
  if (a.repeatIndex!=null && !repeats[a.repeatIndex])
    return {ok:false,why:'Choose a repeat in the song.'};
  if (!a.clear && a.passes!=null && (!Array.isArray(a.passes) || !a.passes.length ||
      !a.passes.every(p=>Number.isInteger(p) && p>=1 && p<=64)))
    return {ok:false,why:'Choose pass numbers from 1 to 64.'};
  let rIdx = a.repeatIndex != null ? a.repeatIndex : repeats.findIndex((/** @type {any} */ r) => a.fromBar >= r.fromBar && a.fromBar <= r.toBar + 4);
  if (rIdx < 0) {
    if (a.clear) return {ok:true,ops:[]};
    repeats.push({ fromBar: 0, toBar: a.toBar, times: Math.max(2, ...(a.passes || [1])) });
    rIdx = repeats.length - 1;
  }
  const rep = repeats[rIdx];
  const ends = Array.isArray(rep.endings) ? rep.endings.filter((/** @type {any} */ e) => !(e.fromBar === a.fromBar && e.toBar === a.toBar)) : [];
  if (!a.clear) {
    const passes = Array.isArray(a.passes) && a.passes.length ? a.passes : [ends.length + 1];
    ends.push({ fromBar: a.fromBar, toBar: a.toBar, passes });
    ends.sort((x, y) => x.fromBar - y.fromBar);
    rep.toBar = Math.max(rep.toBar, a.toBar);
    rep.times = Math.max(rep.times || 2, ...ends.flatMap((/** @type {any} */ e) => e.passes));
  }
  if (ends.length) rep.endings = ends; else delete rep.endings;
  return Score.syncRepeats(song,{writtenBars:old.count,repeats});
}

function selected(d,refs) {
  const map=timeline(d.s), groups=[];
  for (const {t,p,i,bar,step} of refs) {
    const n=d.s.tracks[t]?.patterns[p]?.notes[i];
    if (!n) return null;
    const pick=selection.notes.find(x=>x.t===t && x.p===p && x.i===i && (bar==null || x.bar===bar));
    const w=bar??pick?.bar, atStep=step??pick?.step;
    const hit=range(d.s,t,w??0,w??map.count-1).find(h=>h.p===p && h.i===i &&
      (atStep==null || Math.abs(h.step-atStep)<.001));
    if (!hit) {
      if (w!=null) return null;
      groups.push({t,p,i,n,bar:0,step:n.s,peers:[{p,i,step:n.s,delta:0}]});
      continue;
    }
    const {at,passes}=map.bar(hit.bar);
    groups.push({...hit,hit:pick?.hit||0,steps:passes.map(a=>a+hit.step-at),peers:[]});
  }
  for (const h of groups) for (const step of h.steps||[]) {
    const loc=writable(d,h.t,step,h.steps);
    if (!loc) return null;
    const i=loc.pat.notes.findIndex(n=>Math.abs(n.s-loc.localStep)<.001 &&
      n.n===h.n.n && (n.o||0)===(h.n.o||0) && (n.vc||1)===(h.n.vc||1));
    if (i<0 || h.peers.some(q=>q.p===loc.p && q.i===i)) continue;
    if (!h.peers.length) {
      h.p=loc.p; h.i=i; h.n=loc.pat.notes[i];
    }
    h.peers.push({p:loc.p,i,step,delta:loc.pat.notes[i].s-h.n.s});
  }
  return groups.every(h=>h.peers.length)?groups:null;
}
// The Canvas retires an edited stroke and turns its remaining notes
// into separate dots. Remember the original line as score marks before
// that happens. These follow the same moves and erasures as a slur.
function rememberLines(d,groups) {
  const seen=new Set(), lines=new Map(), marks=[], map=timeline(d.s);
  let id=0;
  for (const m of d.s.score?.marks||[]) if (m.kind==='pen') id=Math.max(id,m.value);
  for (const {n,t,p,bar,step} of groups) {
    if (!n.ink) continue;
    const tr=d.s.tracks[t], pat=tr.patterns[p], div=1/rateOf(tr);
    const origin=step-n.s*div, key=[t,p,n.ink,origin].join('/');
    if (seen.has(key)) continue;
    seen.add(key);
    if (!lines.has(pat)) {
      const byInk=new Map();
      for (const x of pat.notes) if (x.ink) {
        if (!byInk.has(x.ink)) byInk.set(x.ink,[]);
        byInk.get(x.ink).push(x);
      }
      lines.set(pat,byInk);
    }
    const line=lines.get(pat).get(n.ink);
    if (line.length<2) continue;
    const b=map.bar(bar);
    ++id;
    for (const x of line) {
      const at=b.start+origin+x.s*div-b.at;
      let w=bar;
      while (w>0 && map.bar(w).start>at) --w;
      while (w<map.count && map.bar(w+1).start<=at) ++w;
      if (w<map.count && at>=0) marks.push({kind:'pen',value:id,t,bar:w,step:x.s,n:x.n});
    }
  }
  if (marks.length) setScoreMeta(d,sc=>({...sc,marks:[...(sc.marks||[]),...marks]}));
}
function removeWritten(d,groups) {
  const gone=new Map();
  for (const {t,peers} of groups) for (const {p,i} of peers) {
    const key=t+':'+p;
    if (!gone.has(key)) gone.set(key,{t,p,idxs:new Set()});
    gone.get(key).idxs.add(i);
  }
  for (const {t,p,idxs} of gone.values()) d.add(E.removeNotes(d.s,t,p,[...idxs]));
  if (d.s.score?.marks?.length) setScoreMeta(d,sc=>{
    sc.marks=sc.marks.filter(m=>!groups.some(h=>m.t===h.t &&
      m.bar===h.bar && m.step===h.n.s && (m.n==null || m.n===h.n.n)));
    if (!sc.marks.length) delete sc.marks;
    return sc;
  });
}

/** Pack a continuous step + fields into a valid S88Schema.note object. */
function buildNote(/** @type {number} */ stepAt, /** @type {number} */ pitch, /** @type {any} */ fields = {}) {
  let s = Math.floor(Math.max(0, stepAt) + 1e-6);
  let o = Math.round((Math.max(0, stepAt) - s) * 100);
  if (o >= 100) { s += 1; o = 0; }
  if (o < 0) o = 0;
  const base = {
    s: clamp(s, 0, 255),
    n: clamp(Math.round(pitch), 0, 127),
    l: clamp(r2(fields.l ?? 4), 0.01, 256),
    v: clamp(Math.round(fields.v ?? 100), 1, 127),
  };
  if (o) base.o = o;
  else if (fields.o) base.o = clamp(Math.round(fields.o * 100) / 100, -100, 100);
  if (fields.vc != null && fields.vc >= 1 && fields.vc <= 4) base.vc = Math.round(fields.vc);
  if (fields.sp != null && fields.sp >= -2 && fields.sp <= 2 && fields.sp !== 0) base.sp = Math.round(fields.sp);
  if (Array.isArray(fields.tup) && fields.tup.length >= 2) base.tup = fields.tup.slice(0, 3).map((/** @type {number} */ x) => clamp(Math.round(x), 1, 16));
  if (fields.fi != null && fields.fi >= 1 && fields.fi <= 5) base.fi = Math.round(fields.fi);
  if (typeof fields.w === 'string' && fields.w) base.w = fields.w.slice(0, 24);
  if (fields.j != null && fields.j > 0) base.j = clamp(Math.round(fields.j), 0, 15);
  if (fields.a) base.a = 1;
  return M.note(base);
}

function setScoreMeta(/** @type {any} */ d, /** @type {(sc: any) => any} */ fn) {
  const cur = clone(d.s.score || {});
  const next = fn(cur);
  if (!next || !Object.keys(next).length) {
    if (d.s.score != null) d.add([O.set(['score'], undefined)]);
  } else {
    d.add([O.set(['score'], next)]);
  }
}

/** Add/remove/replace a mark in `song.score.marks`. */
function upsertMark(/** @type {any} */ sc, /** @type {any} */ mk, /** @type {boolean} */ removeOnly = false) {
  const list = Array.isArray(sc.marks) ? sc.marks.slice() : [];
  const match = (/** @type {any} */ x) => x && x.kind === mk.kind && (x.t == null || mk.t == null || x.t === mk.t) && (x.bar == null || mk.bar == null || x.bar === mk.bar) && (mk.step == null || x.step == null || Math.abs(x.step - mk.step) < 0.05) && (mk.n == null || x.n == null || x.n === mk.n);
  const filtered = list.filter(x => !match(x));
  if (!removeOnly) filtered.push(mk);
  if (filtered.length) sc.marks = filtered;
  else delete sc.marks;
}

/** Helper to get the target tracks for multi-staff / two-hand or single-track notation operations. */
function targetTracksFor(/** @type {any} */ s, /** @type {any} */ a, /** @type {number} */ fallbackT) {
  if (Array.isArray(a.tracks) && a.tracks.length) {
    return [...new Set(a.tracks.filter((/** @type {any} */ t) => Number.isInteger(t) && s.tracks[t] && s.tracks[t].mode !== 4))];
  }
  const t = a.t != null ? a.t : (selection.tracks.length ? selection.tracks[0] : fallbackT);
  if (!s.tracks[t] || s.tracks[t].mode === 4) return [];
  if (a.bothHands) {
    const h = Q.hands(s, t);
    const out = [h.right, h.left].filter(x => x >= 0 && s.tracks[x] && s.tracks[x].mode !== 4);
    if (out.length) return [...new Set(out)];
  }
  if (a.t == null && selection.tracks.length > 1) {
    return selection.tracks.filter(x => s.tracks[x] && s.tracks[x].mode !== 4);
  }
  return [t];
}

// ======================================================================= Helpers for bar insertion/removal & repeats
function shiftScoreBars(/** @type {any} */ sc, /** @type {number} */ atBar, /** @type {number} */ delta, /** @type {number} */ barBeats) {
  if (!sc || !delta) return sc;
  const out = clone(sc);
  const shiftIdx = (/** @type {number} */ b) => {
    if (delta < 0 && b >= atBar && b < atBar - delta) return -1;
    return b >= atBar ? b + delta : b;
  };
  if (Array.isArray(out.bars)) {
    // A time or key change remains in force after its first bar is cut.
    const carried={};
    for (const b of out.bars) if (shiftIdx(b.barIndex)<0)
      for (const k of ['num','den','fifths','minor'])
        if (b[k]!=null) carried[k]=b[k];
    out.bars = out.bars.map((/** @type {any} */ b) => {
      const nb = shiftIdx(b.barIndex);
      return nb < 0 ? null : { ...b, barIndex: nb, ...(b.number && /^\d+$/.test(b.number) ? { number: String(nb + 1) } : {}) };
    }).filter(Boolean);
    if (Object.keys(carried).length) {
      const i=out.bars.findIndex(b=>b.barIndex===atBar);
      if (i<0) out.bars.push({barIndex:atBar,...carried});
      else out.bars[i]={...carried,...out.bars[i]};
      out.bars.sort((a,b)=>a.barIndex-b.barIndex);
    }
  }
  if (Array.isArray(out.repeats)) {
    out.repeats = out.repeats.map((/** @type {any} */ r) => {
      let a = r.fromBar, b = r.toBar;
      if (delta > 0) {
        if (a >= atBar) a += delta;
        if (b >= atBar) b += delta;
      } else {
        const rmEnd = atBar - delta;
        if (b < atBar) { /* unchanged */ }
        else if (a >= rmEnd) { a += delta; b += delta; }
        else {
          if (a >= atBar && b < rmEnd) return null;
          if (a >= atBar) a = atBar;
          b = Math.max(a, b >= rmEnd ? b + delta : atBar - 1);
        }
      }
      const endings = Array.isArray(r.endings) ? r.endings.map((/** @type {any} */ e) => {
        const ea = shiftIdx(e.fromBar), eb = shiftIdx(e.toBar);
        if (ea < 0 && eb < 0) return null;
        const na = ea < 0 ? atBar : ea, nb = eb < 0 ? Math.max(na, atBar - 1) : eb;
        return nb >= na ? { ...e, fromBar: na, toBar: nb } : null;
      }).filter(Boolean) : undefined;
      return { ...r, fromBar: a, toBar: b, ...(endings ? { endings } : {}) };
    }).filter(Boolean);
  }
  if (Array.isArray(out.jumps)) {
    out.jumps = out.jumps.map((/** @type {any} */ j) => {
      const nb = shiftIdx(j.bar);
      if (nb < 0) return null;
      const tb = j.targetBar != null && j.targetBar >= 0 ? shiftIdx(j.targetBar) : j.targetBar;
      return { ...j, bar: nb, ...(tb != null ? { targetBar: tb } : {}) };
    }).filter(Boolean);
  }
  if (Array.isArray(out.rests)) {
    out.rests = out.rests.map((/** @type {any} */ r) => {
      const nb = shiftIdx(r.bar);
      return nb < 0 ? null : { ...r, bar: nb };
    }).filter(Boolean);
  }
  if (Array.isArray(out.marks)) {
    out.marks = out.marks.map((/** @type {any} */ m) => {
      if (m.bar != null) {
        const nb = shiftIdx(m.bar);
        return nb < 0 ? null : { ...m, bar: nb };
      }
      if (m.beat != null) {
        const ob = Math.floor(m.beat / barBeats + 1e-6), nb = shiftIdx(ob);
        return nb < 0 ? null : { ...m, beat: nb * barBeats + (m.beat - ob * barBeats) };
      }
      return m;
    }).filter(Boolean);
  }
  delete out.playMap;
  return out;
}

function planMeasures(/** @type {any} */ s, /** @type {number} */ at,
    /** @type {number} */ delta) {
  const sources = Array.from({ length: writtenBarCount(s) }, (_, i) => i);
  if (delta > 0) sources.splice(at, 0, ...Array(delta).fill(-1));
  else sources.splice(at, -delta);
  const nextScore = shiftScoreBars({ ...(timeline(s).expanded||s.score), repeats:timeline(s).repeats }, at, delta, barStepsAt(s, at) / 4);
  if (nextScore.bars) nextScore.bars=nextScore.bars.filter(b=>b.barIndex<sources.length);
  return Score.syncRepeats(s, {
    writtenBars: sources.length, sources, nextScore,
    repeats: nextScore.repeats || [], jumps: nextScore.jumps || [],
  });
}
function cutMeasures(s,at,delta) {
  const result=planMeasures(s,at,delta);
  if (!result.ok) { Host.say(result.why); return false; }
  return recordSelection(result.ops,emptySel(),s);
}

function applySyncRepeats(/** @type {any} */ d, /** @type {number} */ writtenBars, /** @type {any[]} */ repeats, /** @type {any[]} */ jumps) {
  const res = Score.syncRepeats(d.s, { writtenBars, repeats, jumps });
  if (!res.ok) return res;
  if (res.ops?.length) d.add(res.ops);
  return { ok: true };
}

function hasUsableClef(/** @type {any} */ v) {
  if (typeof v === 'string') return /^(treble|bass|alto|tenor|perc|percussion|G|F|C|treble-8|treble\+8)$/i.test(v);
  return !!v && typeof v === 'object' && typeof v.sign === 'string';
}
function normClefObj(/** @type {any} */ v, /** @type {number} */ staff = 1) {
  if (v && typeof v === 'object') return { staff: v.staff || staff, sign: v.sign || 'G', line: v.line || (v.sign === 'F' ? 4 : v.sign === 'C' ? 3 : 2), ...(v.octaveChange ? { octaveChange: v.octaveChange } : {}) };
  const s = String(v || 'treble').toLowerCase();
  if (s === 'bass' || s === 'f') return { staff, sign: 'F', line: 4 };
  if (s === 'alto') return { staff, sign: 'C', line: 3 };
  if (s === 'tenor') return { staff, sign: 'C', line: 4 };
  if (s === 'perc' || s === 'percussion') return { staff, sign: 'percussion', line: 3 };
  if (s === 'treble-8') return { staff, sign: 'G', line: 2, octaveChange: -1 };
  if (s === 'treble+8') return { staff, sign: 'G', line: 2, octaveChange: 1 };
  return { staff, sign: 'G', line: 2 };
}

// ======================================================================= Commands (scope: 'notation')
const WRITES_NOTES = ['tracks.*.patterns', 'tracks.*.cur', 'tracks.*.chalk', 'sections', 'scenes', 'progs', 'score'];
const WRITES_STRUCT = [...WRITES_NOTES, 'automation'];
const WRITES_ATTR = [...WRITES_STRUCT, 'tracks.*.patch', 'tracks.*.playsInto', 'meter', 'key', 'scale', 'bpm', 'tempo'];

C.defs('notation', [
  // 1. Selection helper (headless & UI synchronized)
  {
    id: 'notation.select',
    args: { tracks: 'list?', fromBar: 'int?', toBar: 'int?', fromStep: 'num?', toStep: 'num?', notes: 'list?', clear: 'bool?' },
    label: 'SELECT IN SCORE',
    icon: 'noteSelect',
    tip: 'Select a note, bar range, or phrase in the score',
    writes: [],
    when: (c, a) => a.clear ? true : (a.fromBar == null || a.fromBar >= 0) && (a.toBar == null || a.toBar >= (a.fromBar || 0)),
    whyNot: () => 'Select a valid bar range starting at bar 0 or later',
    gen: (c) => ({ tracks: [c.t], fromBar: 0, toBar: 0 }),
    run: (c, a) => {
      if (a.clear) {
        selection = emptySel();
        U.roll.sel = [];
        return;
      }
      const trks = Array.isArray(a.tracks) && a.tracks.length ? a.tracks.filter((/** @type {any} */ t) => Number.isInteger(t) && !!c.s.tracks[t]) : [c.t];
      const b0 = Math.max(0, a.fromBar ?? 0), b1 = Math.max(b0, a.toBar ?? b0);
      const map=timeline(c.s);
      const s0=a.fromStep??map.bar(b0).start, s1=a.toStep??map.bar(b1+1).start;
      const notes=clone(a.notes||[]);
      if (!notes.length) for (const t of trks)
        for (const {p,i,n,bar,step} of range(c.s,t,b0,b1)) {
          const b=map.bar(bar), x=b.start+step-b.at;
          if (x>=s0 && x<s1) notes.push({t,p,i,step,s:n.s,n:n.n,bar,vc:n.vc||1});
        }
      selection = { track: trks[0] ?? c.t, tracks: trks, fromBar: b0, toBar: b1, fromStep: s0, toStep: s1, notes };
      syncRollSelection(c.s);
    },
  },

  // 2. Insert note / chord / rest
  {
    id: 'notation.note.put',
    args: { heard: 'bool?', t: 'int?', bar: 'int?', step: 'num?', s: 'num?', n: 'int?', notes: 'list?', l: 'num?', v: 'int?', vc: 'int?', sp: 'int?', tup: 'list?', fi: 'int?', rest: 'bool?', staff: 'int?', tie: 'str?', slur: 'str?', art: 'str?', orn: 'str?', dy: 'str?', wedge: 'str?', w: 'str?' },
    label: 'PUT NOTE IN SCORE',
    icon: 'pencil',
    tip: 'Insert a note, chord, or rest (with optional tie, slur, articulation, dynamic, or lyric) at a bar and step in the score. Use heard for sounding keys',
    writes: WRITES_NOTES,
    when: (c, a) => {
      const t = a.t ?? c.t, tr = c.s.tracks[t];
      if (!tr || tr.mode === 4) return false;
      if (a.bar != null && (a.bar < 0 || a.bar > 65536)) return false;
      if (Array.isArray(a.notes)) return a.notes.length > 0 && a.notes.every((/** @type {any} */ x) => x && Number.isFinite(x.n) && x.n >= 0 && x.n <= (tr.mode === 3 ? M.padsOf(tr) - 1 : 127));
      if (!a.rest && a.n != null && (a.n < 0 || a.n > (tr.mode === 3 ? M.padsOf(tr) - 1 : 127))) return false;
      return !onAnother(c, a);
    },
    whyNot: (c, a) => onAnother(c, a) ? OVER : 'Choose a non-audio track and valid pitch/bar position',
    next: (c, a) => [
      { command: 'notation.vary', args: { t: a.t ?? c.t, kind: 'sequence', fromBar: a.bar ?? 0, toBar: a.bar ?? 0, mode: 'after' }, why: 'Repeat and vary the phrase into the next bars' },
      { command: 'notation.attr.set', args: { t: a.t ?? c.t }, why: 'Adjust clef, key signature, or tempo' },
    ],
    gen: (c, r) => ({ t: c.t, bar: 0, step: rnd(r, 4) * 4, n: c.drum ? rnd(r, M.padsOf(c.tr)) : 60 + rnd(r, 12), l: 4 }),
    run: (c, a) => {
      const t = a.t ?? c.t, bar0 = Math.max(0, a.bar ?? 0);
      const bs = barStepsAt(c.s, bar0), bb = bs / 4;
      const songBase = writtenBarToSongStep(c.s, bar0);
      const stepInSong = a.bar != null ? songBase + (a.step ?? a.s ?? 0) : (a.s != null ? a.s : songBase + (a.step ?? 0));
      const d = draft(c.s);

      if (a.rest) {
        const atBeat = ((a.step ?? a.s ?? 0) / 4) % bb;
        const durBeats = clamp((a.l ?? 4) / (4 * rateOf(c.s.tracks[t])), 0.125, bb);
        setScoreMeta(d, sc => {
          const rests = Array.isArray(sc.rests) ? sc.rests.slice() : [];
          rests.push({ bar: bar0, part: t, staff: a.staff===2?2:1, voice: clamp(a.vc || 1, 1, 4), at: r2(atBeat), d: r2(durBeats), ...(durBeats >= bb - 0.01 ? { measure: 1 } : {}) });
          sc.rests = rests;
          return sc;
        });
        return recordSelection(d.ops, { track: t, tracks: [t], fromBar: bar0, toBar: bar0, fromStep: stepInSong, toStep: stepInSong + durBeats * 4, notes: [] }, d.s);
      }

      const rawList = Array.isArray(a.notes) && a.notes.length ? a.notes : [{ n: a.n ?? (c.s.tracks[t].mode === 3 ? Math.min(c.U.pad | 0, M.padsOf(c.s.tracks[t]) - 1) : 60), l: a.l ?? 4, v: a.v ?? 100, vc: a.vc, sp: a.sp, tup: a.tup, fi: a.fi, s: 0 }];
      const f = rateOf(d.s.tracks[t]);
      const maxEnd = stepInSong + Math.max(...rawList.map((/** @type {any} */ x) => ((x.s ?? 0) + (x.l ?? a.l ?? 4)) / Math.max(0.25, f)));
      const createdKeys = [];
      let b1=bar0+1;
      for (const item of rawList) {
        let w=bar0, offset=Array.isArray(a.notes) && item.s!=null
          ? item.s/f : stepInSong-songBase;
        if (offset<0 || offset>65536) return false;
        while (offset>=barStepsAt(c.s,w)) offset-=barStepsAt(c.s,w++);
        b1=Math.max(b1,w+1);
        const points=occurrences(c.s,w).map(at=>at+offset), seen=new Set();
        for (const point of points) {
          const loc=writable(d,t,point,points);
          if (!loc) return false;
          const key=loc.p+'/'+r2(loc.localStep);
          if (seen.has(key)) continue;
          seen.add(key);
          const merged = { ...a, ...item };
          if (merged.dy != null && ScoreMarks?.LEVEL?.[merged.dy]) merged.v = clamp(ScoreMarks.LEVEL[merged.dy], 1, 127);
          if (merged.tie === 'start' || merged.tie === 'extend') merged.l = clamp(r2((merged.l ?? 4) + 4 * f), 0.01, 256);
          if (merged.slur != null && merged.slur !== 'none') merged.j = ((merged.j || 0) & ~3) | 1;
          if (merged.art === 'staccato' || merged.art === 'staccatissimo') merged.j = ((merged.j || 0) & ~3) | 3;
          else if (merged.art === 'pizz') merged.j = (merged.j || 0) | 4;
          else if (merged.art === 'accent' || merged.art === 'strong-accent' || merged.art === 'marcato') merged.a = 1;
          const nt=buildNote(loc.localStep,item.n,merged);
          const anchor=point+(nt.s-loc.localStep)/f;
          if (a.heard) {
            const key=storePitch(d.s,t,anchor,nt,nt.n);
            if (key==null) return false;
            nt.n=key;
          }
          d.add(E.addNotes(d.s,t,loc.p,[nt]));
          if (point===points[0]) createdKeys.push({
            t,p:loc.p,s:nt.s,o:nt.o||0,n:nt.n,vc:nt.vc||1,bar:w,step:anchor
          });
        }
      }
      if (a.art != null || a.orn != null || a.dy != null || a.wedge != null || a.slur != null) {
        for (const ck of createdKeys) {
          setScoreMeta(d, sc => {
            if (a.art != null) upsertMark(sc, { kind: 'art', t: ck.t, bar: ck.bar, step: ck.s, n: ck.n, value: a.art }, a.art === 'none');
            if (a.orn != null) upsertMark(sc, { kind: 'orn', t: ck.t, bar: ck.bar, step: ck.s, n: ck.n, value: a.orn }, a.orn === 'none');
            if (a.dy != null) upsertMark(sc, { kind: 'dy', t: ck.t, bar: ck.bar, step: ck.s, value: a.dy }, a.dy === 'none');
            if (a.wedge != null) upsertMark(sc, { kind: 'wedge', t: ck.t, bar: ck.bar, step: ck.s, value: a.wedge }, a.wedge === 'none');
            if (a.slur != null) upsertMark(sc, { kind: 'slur', t: ck.t, bar: ck.bar, step: ck.s, n: ck.n, value: a.slur }, a.slur === 'none');
            return sc;
          });
        }
      }
      // Resolve post-E.oneAtATime indices in each modified pattern
      const createdSel = [];
      for (const ck of createdKeys) {
        const notesArr = d.s.tracks[ck.t]?.patterns?.[ck.p]?.notes || [];
        let found = -1;
        for (let idx = notesArr.length - 1; idx >= 0; --idx) {
          const x = notesArr[idx];
          if (x && x.s === ck.s && (x.o || 0) === ck.o && x.n === ck.n && (x.vc || 1) === ck.vc) {
            found = idx;
            break;
          }
        }
        if (found >= 0) createdSel.push({ t: ck.t, p: ck.p, i: found, step:ck.step, s: ck.s, n: ck.n, bar: ck.bar, vc: ck.vc });
      }
      // Clear overlapping explicit rests in song.score.rests
      if (d.s.score?.rests?.length) {
        const beatInBar = r2(((a.step ?? a.s ?? 0) / 4) % bb), durBeats = r2((a.l ?? 4) / 4), vc = a.vc || 1;
        setScoreMeta(d, sc => {
          const next = (sc.rests || []).filter((/** @type {any} */ r) => !(r.bar === bar0 && (r.staff||1)===(a.staff||1) && (r.part == null || r.part === t) && (r.voice || 1) === vc && r.at < beatInBar + durBeats - 0.01 && r.at + r.d > beatInBar + 0.01));
          if (next.length) sc.rests = next; else delete sc.rests;
          return sc;
        });
      }
      if (d.s.score?.playMap && b1 > d.s.score.playMap.writtenBars) {
        const nextPm = Score.resolveRepeats(b1, d.s.score.repeats || [], d.s.score.jumps || []);
        setScoreMeta(d, sc => ({ ...sc, playMap: nextPm }));
      }
      return recordSelection(d.ops, { track: t, tracks: [t], fromBar: bar0, toBar: b1 - 1, fromStep: stepInSong, toStep: maxEnd, notes: createdSel }, d.s);
    },
  },

  // 3. Edit existing note(s) & notation markings / rest toggle
  {
    id: 'notation.note.edit',
    args: {
      t: 'int?', p: 'int?', i: 'int?', idxs: 'list?', bar: 'int?',
      heard: 'bool?', unit: 'str?', n: 'int?', dn: 'int?', s: 'num?', ds: 'num?', o: 'num?', l: 'num?', v: 'int?',
      vc: 'int?', sp: 'int?', tup: 'list|null?', fi: 'int?',
      tie: 'str?', slur: 'str?', art: 'str?', orn: 'str?', dy: 'str?', wedge: 'str?', w: 'str?', rest: 'bool?', staff: 'int?',
    },
    label: 'EDIT SCORE NOTE',
    icon: 'hand',
    tip: 'Edit pitch, rhythm, voice, spelling, tuplet, tie, slur, articulation, ornament, fingering, dynamic, lyric, or rest toggle. Use heard for sounding keys and unit degree or octave for a relative move',
    writes: WRITES_NOTES,
    when: (c, a) => {
      const t = a.t ?? (selection.notes[0]?.t ?? c.t);
      const tr = c.s.tracks[t];
      if (!tr || tr.mode === 4) return false;
      const p = a.p ?? (selection.notes[0]?.p ?? (t === c.t ? c.p : tr.cur || 0));
      const pat = tr.patterns[p];
      if (!pat) return false;
      const idxs = Array.isArray(a.idxs) ? a.idxs : a.i != null ? [a.i] : selection.notes.filter(x => x.t === t && x.p === p).map(x => x.i);
      const useRoll = !idxs.length && U.roll.selKey === t + ':' + p ? U.roll.sel : idxs;
      return useRoll.length > 0 && useRoll.every((/** @type {number} */ idx) => idx >= 0 && idx < pat.notes.length);
    },
    whyNot: () => 'Select or specify at least one valid note to edit',
    needs: c => !c.pat || c.pat.notes.length ? null : ['notation.note.put', { t: c.t, bar: 0, step: 0, n: c.drum ? 0 : 60, l: 4 }],
    gen: (c, r) => c.pat.notes.length ? { t: c.t, p: c.p, i: rnd(r, c.pat.notes.length), dn: r() < 0.5 ? 1 : -1 } : null,
    run: (c, a) => {
      const t = a.t ?? (selection.notes[0]?.t ?? c.t);
      let p = a.p ?? (selection.notes[0]?.p ?? (t === c.t ? c.p : c.s.tracks[t]?.cur || 0));
      const rawIdxs = Array.isArray(a.idxs) ? a.idxs : a.i != null ? [a.i] : selection.notes.filter(x => x.t === t && x.p === p).map(x => x.i);
      let idxs = [...new Set((rawIdxs.length ? rawIdxs : (U.roll.selKey === t + ':' + p ? U.roll.sel : [])))].filter(i => Number.isInteger(i) && c.s.tracks[t]?.patterns[p]?.notes[i]);
      if (!idxs.length) return false;

      const d = draft(c.s);
      const moving = (a.dn!=null || a.ds!=null) && a.t==null && a.p==null &&
        a.i==null && !a.idxs && selection.notes.length;
      const refs=moving ? selection.notes : idxs.map(i=>{
        const hit=selection.notes.find(x=>x.t===t && x.p===p && x.i===i);
        return {t,p,i,bar:idxs.length>1?hit?.bar??a.bar:a.bar};
      });
      const groups=selected(d,refs);
      if (!groups) return false;
      const f=rateOf(d.s.tracks[t]);
      if (a.rest) {
        const rests=groups.map(({bar,n,step})=>({
          bar,part:t,staff:a.staff===2?2:1,voice:n.vc||1,
          at:r2((step-writtenBarToSongStep(d.s,bar))/4),
          d:r2(Math.max(.125,(n.l||1)/(4*f)))
        }));
        removeWritten(d,groups);
        setScoreMeta(d,sc=>({...sc,rests:[...(sc.rests||[]),...rests]}));
        return recordSelection(d.ops,{track:t,tracks:[t],fromBar:rests[0].bar},d.s);
      }

      if (groups.some(h=>h.n.ink)) rememberLines(d,groups);
      const beforeMove=d.s, shift=(a.ds||0)/f;
      let minBar = Infinity, maxBar = 0;
      const updatedSel = [];
      for (const {t,p,i:idx,n:nt,peers,step,bar,hit} of groups) {
        const tr=d.s.tracks[t], f=rateOf(tr);
        const maxPitch=tr.mode===3 ? M.padsOf(tr)-1 : 127;
        const pat=d.s.tracks[t].patterns[p];
        const fields = /** @type {Record<string, any>} */ ({});
        if (!a.heard && a.dn && (nt.n+a.dn<0 || nt.n+a.dn>maxPitch)) return false;
        if (a.n != null) fields.n = clamp(Math.round(a.n), 0, maxPitch);
        else if (a.dn != null) fields.n = clamp(Math.round(nt.n + a.dn), 0, maxPitch);

        if (a.s != null || a.ds != null || a.o != null) {
          const nextT = Math.max(0, Math.min(pat.len - 0.05, a.s != null ? a.s : nt.s + shift*f));
          const si = Math.floor(nextT + 1e-6);
          const oo = a.o != null ? clamp(a.o, -100, 100) : Math.round((nextT - si) * 100) + (a.s == null ? nt.o || 0 : 0);
          fields.s = clamp(si + (oo>100 ? 1 : 0),0,pat.len-1);
          fields.o = (oo>100 ? oo-100 : oo) || (nt.o===0 ? 0 : undefined);
        }
        if (a.l != null) fields.l = clamp(r2(a.l), 0.01, 256);
        if (a.v != null) fields.v = clamp(Math.round(a.v), 1, 127);
        if (a.vc != null) fields.vc = clamp(Math.round(a.vc), 1, 4);
        if (a.sp != null) fields.sp = a.sp === 0 ? undefined : clamp(Math.round(a.sp), -2, 2);
        if ('tup' in a) fields.tup = a.tup ? a.tup.slice(0, 3).map((/** @type {number} */ x) => clamp(Math.round(x), 1, 16)) : undefined;
        if (a.fi != null) fields.fi = a.fi <= 0 ? undefined : clamp(Math.round(a.fi), 1, 5);
        if ('w' in a) {
          if (d.s.tracks[t].wordsFrom>=0) {
            Host.say('Edit the words on the source track.');
            return false;
          }
          fields.w=a.w?String(a.w).slice(0,24):undefined;
          fields.ph=undefined;
        }
        if (a.dy != null) {
          const vel = ScoreMarks?.LEVEL?.[a.dy];
          if (vel) fields.v = clamp(vel, 1, 127);
        }
        if (a.tie === 'start' || a.tie === 'extend') {
          fields.l = clamp(r2((fields.l ?? nt.l ?? 1) + 4 * f), 0.01, 256);
        } else if (a.tie === 'stop' || a.tie === 'none') {
          fields.l = clamp(r2(Math.min(fields.l ?? nt.l ?? 1, 4 * f)), 0.01, 256);
        }
        if (a.slur != null) {
          const curJ = nt.j || 0;
          fields.j = a.slur === 'none' ? ((curJ & ~3) || undefined) : ((curJ & ~3) | 1);
        }
        if (a.art != null) {
          const curJ = fields.j ?? nt.j ?? 0;
          if (a.art === 'staccato' || a.art === 'staccatissimo') fields.j = (curJ & ~3) | 3;
          else if (a.art === 'pizz') fields.j = curJ | 4;
          else if (a.art === 'arco') fields.j = (curJ & ~4) || undefined;
          else if (a.art === 'none') fields.j = (curJ & ~3) || undefined;
          if (a.art === 'accent' || a.art === 'strong-accent' || a.art === 'marcato') fields.a = 1;
          else if (a.art === 'none') fields.a = undefined;
        }

        const movePitch=a.heard && (a.n!=null || a.dn!=null || fields.s!=null);
        const was=movePitch && sounding(beforeMove,t,step,nt,hit);
        const target=movePitch && (a.n??lock().bySteps(d.s,tr,was,a.dn||0,a.unit));
        if (movePitch && (target<0 || target>maxPitch)) return false;
        for (const q of peers) {
          const change = {...fields}, old=beforeMove.tracks[t].patterns[q.p].notes[q.i];
          if (fields.s!=null) change.s=clamp(fields.s+q.delta,0,d.s.tracks[t].patterns[q.p].len-1);
          if (movePitch) {
            const dest=q.step+((change.s??old.s)-old.s)/f;
            const key=storePitch(beforeMove,t,dest,{...old,...change},target,a.dn?was:null,a.unit==='octave',old,hit);
            if (key==null) return false;
            change.n=key;
          }
          d.add(E.setNote(d.s, t, q.p, q.i, change));
          if (old.sp && a.sp==null && (change.n!=null || fields.s!=null)) {
            const now=d.s.tracks[t].patterns[q.p].notes[q.i], dest=q.step+(now.s-old.s)/f;
            const delta=sounding(d.s,t,dest,now,hit)-sounding(beforeMove,t,q.step,old,hit);
            if (delta%M.perOctave(d.s,tr)) d.add(E.setNote(d.s,t,q.p,q.i,{sp:undefined}));
          }
        }

        const ntNow = d.s.tracks[t].patterns[p].notes[idx] || nt;
        const map=timeline(d.s), source=map.bar(bar);
        const x=source.start+step-source.at+(ntNow.s-nt.s)/f;
        let w=bar;
        while (w>0 && map.bar(w).start>x) --w;
        while (map.bar(w+1).start<=x) ++w;
        const place={writtenBar:w}, endBar=w+1;
        minBar = Math.min(minBar, place.writtenBar);
        maxBar = Math.max(maxBar, endBar);
        updatedSel.push({ t, p, i: idx, ...hit && {hit}, step:step+(ntNow.s-nt.s)/f, s: ntNow.s, n: ntNow.n, bar: place.writtenBar, vc: (/** @type {any} */ (ntNow)).vc ?? 1 });

        if (d.s.score?.marks?.length && (ntNow.s !== nt.s || ntNow.n !== nt.n)) {
          const old = {writtenBar:bar};
          setScoreMeta(d, sc => {
            sc.marks = sc.marks.map((/** @type {any} */ m) => {
              if (m.t !== t || m.bar !== old.writtenBar || m.step !== nt.s ||
                  m.n != null && m.n !== nt.n) return m;
              return { ...m, bar: place.writtenBar, step: ntNow.s,
                ...(m.n != null ? { n: ntNow.n } : {}) };
            });
            return sc;
          });
        }

        // Persist notation-only marks (slur/articulation/ornament/dynamic/wedge) in song.score.marks
        if (a.art != null || a.orn != null || a.dy != null || a.wedge != null || a.slur != null) {
          const bMark = place.writtenBar;
          setScoreMeta(d, sc => {
            if (a.art != null) upsertMark(sc, { kind: 'art', t, bar: bMark, step: ntNow.s, n: ntNow.n, value: a.art }, a.art === 'none');
            if (a.orn != null) upsertMark(sc, { kind: 'orn', t, bar: bMark, step: ntNow.s, n: ntNow.n, value: a.orn }, a.orn === 'none');
            if (a.dy != null) upsertMark(sc, { kind: 'dy', t, bar: bMark, step: ntNow.s, value: a.dy }, a.dy === 'none');
            if (a.wedge != null) upsertMark(sc, { kind: 'wedge', t, bar: bMark, step: ntNow.s, value: a.wedge }, a.wedge === 'none');
            if (a.slur != null) upsertMark(sc, { kind: 'slur', t, bar: bMark, step: ntNow.s, n: ntNow.n, value: a.slur }, a.slur === 'none');
            return sc;
          });
        }
      }
      const b0 = isFinite(minBar) ? minBar : 0;
      const b1 = maxBar > b0 ? maxBar : b0 + 1;
      return recordSelection(d.ops, { track: t, tracks: updatedSel.map(x=>x.t), fromBar:b0,toBar:b1-1,fromStep:timeline(d.s).bar(b0).start,
        toStep:timeline(d.s).bar(b1).start,notes:updatedSel }, d.s);
    },
  },

  // 4. Erase selected notes, rests, and/or markings
  {
    id: 'notation.erase',
    args: { t: 'int?', p: 'int?', idxs: 'list?', bar: 'int?', step: 'num?', vc: 'int?', staff: 'int?', fromBar: 'int?', toBar: 'int?', marks: 'bool?', rests: 'bool?' },
    label: 'ERASE IN SCORE',
    icon: 'eraser',
    tip: 'Erase selected notes, rests, or markings in the score',
    writes: WRITES_NOTES,
    when: (c, a) => {
      const t = a.t ?? (selection.notes[0]?.t ?? c.t);
      const tr = c.s.tracks[t];
      if (!tr || tr.mode === 4) return false;
      if (a.fromBar != null) return a.fromBar >= 0 && (a.toBar == null || a.toBar >= a.fromBar);
      const p = a.p ?? (selection.notes[0]?.p ?? (t === c.t ? c.p : tr.cur || 0));
      const pat = tr.patterns[p];
      if (Array.isArray(a.idxs)) return a.idxs.length > 0 && !!pat && a.idxs.every((/** @type {number} */ i) => !!pat.notes[i]);
      return selection.notes.length > 0 || (U.roll.selKey === t + ':' + p && U.roll.sel.length > 0);
    },
    whyNot: () => 'Select notes or specify a valid bar range to erase',
    gen: (c) => c.pat.notes.length ? { t: c.t, p: c.p, idxs: [0] } : { t: c.t, fromBar: 0, toBar: 0 },
    run: (c, a) => {
      const d = draft(c.s);
      const t = a.t ?? (selection.notes[0]?.t ?? c.t);
      let b0 = 0, b1 = 1;
      if (a.fromBar != null) {
        b0 = Math.max(0, a.fromBar);
        b1 = Math.max(b0, a.toBar ?? b0) + 1;
        // A rest hit is a single event. Never clear the sounding bar.
        if (a.step==null) {
          const groups=selected(d,range(d.s,t,b0,b1-1));
          if (!groups) return false;
          removeWritten(d,groups);
        }
      } else {
        const p=a.p??selection.notes[0]?.p??c.p;
        const refs=a.idxs || a.p!=null || !selection.notes.length
          ? (a.idxs||U.roll.sel).map(i=>({t,p,i,bar:a.bar}))
          : selection.notes.filter(n=>a.t==null || n.t===a.t);
        const groups=selected(d,refs);
        if (!groups) return false;
        removeWritten(d,groups);
      }
      if (d.s.score && (a.rests !== false || a.marks !== false)) {
        setScoreMeta(d, sc => {
          if (a.fromBar != null && a.rests !== false && Array.isArray(sc.rests)) {
            sc.rests = sc.rests.filter((/** @type {any} */ r) => !(r.bar >= b0 && r.bar < b1 &&
              (r.part == null || r.part === t) && (a.step == null ||
                ((r.staff||1)===(a.staff||1) && (r.voice || 1) === (a.vc || 1) && a.step >= r.at * 4 - .05 &&
                  a.step < (r.at + r.d) * 4 - .05))));
            if (!sc.rests.length) delete sc.rests;
          }
          if (a.fromBar != null && a.step == null && a.marks !== false && Array.isArray(sc.marks)) {
            sc.marks = sc.marks.filter((/** @type {any} */ m) => !(m.bar != null && m.bar >= b0 && m.bar < b1 && (m.t == null || m.t === t)));
            if (!sc.marks.length) delete sc.marks;
          }
          return sc;
        });
      }
      return recordSelection(d.ops, emptySel(), d.s);
    },
  },

  // 5. Insert measure(s)
  {
    id: 'notation.bar.insert',
    args: { at: 'int?', count: 'int?' },
    label: 'INSERT BARS',
    icon: 'plus',
    tip: 'Insert empty measures at the given bar position',
    writes: WRITES_STRUCT,
    when: (c, a) => {
      const count = a.count ?? 1;
      if (count < 1 || count > 16) return false;
      const at = a.at ?? writtenBarCount(c.s);
      if (at < 0 || at > writtenBarCount(c.s)) return false;
      return planMeasures(c.s,at,count).ok;
    },
    whyNot: (c,a) => {
      const at=a.at??writtenBarCount(c.s), count=a.count??1;
      return count>=1 && count<=16 && at>=0 && at<=writtenBarCount(c.s)
        ? planMeasures(c.s,at,count).why : 'Choose a place in the song and 1 to 16 bars.';
    },
    gen: (c) => ({ at: writtenBarCount(c.s), count: 1 }),
    run: (c, a) => {
      return cutMeasures(c.s,a.at??writtenBarCount(c.s),a.count??1);
    },
  },

  // 6. Remove measure(s)
  {
    id: 'notation.bar.remove',
    args: { at: 'int', count: 'int?' },
    label: 'REMOVE BARS',
    icon: 'trash',
    tip: 'Remove measures starting at the given bar position',
    writes: WRITES_STRUCT,
    when: (c, a) => {
      const count = a.count ?? 1, W = writtenBarCount(c.s);
      return count >= 1 && count <= 16 && a.at >= 0 && a.at + count <= W && W - count >= 1 && planMeasures(c.s,a.at,-count).ok;
    },
    whyNot: (c,a) => {
      const count=a.count??1, W=writtenBarCount(c.s);
      return count>=1 && count<=16 && a.at>=0 && a.at+count<=W && count<W
        ? planMeasures(c.s,a.at,-count).why : 'Keep at least one bar in the song and specify a valid range';
    },
    gen: (c) => writtenBarCount(c.s) > 1 ? { at: writtenBarCount(c.s) - 1, count: 1 } : null,
    run: (c, a) => {
      return cutMeasures(c.s,a.at,-(a.count??1));
    },
  },

  // 7. Set score / bar / track notation attributes
  {
    id: 'notation.attr.set',
    args: {
      t: 'int?', bar: 'int?', clef: 'any?', fifths: 'int?', minor: 'bool?', key: 'int?', scale: 'str?',
      num: 'int?', den: 'int?', symbol: 'str?', bpm: 'num?', transpose: 'any?', playsInto: 'int?', patch: 'any?', rehearsal: 'str?',
    },
    label: 'SET NOTATION ATTRIBUTES',
    icon: 'scale',
    tip: 'Set clef, key signature, time signature, tempo, transposition, playsInto, rehearsal, or instrument patch',
    writes: WRITES_ATTR,
    when: (c, a) => {
      const t = a.t ?? c.t;
      if (!c.s.tracks[t]) return false;
      if (a.bar != null && (a.bar < 0 || a.bar > 65536)) return false;
      if (a.clef != null && !hasUsableClef(a.clef)) return false;
      if (a.fifths != null && (a.fifths < -7 || a.fifths > 7)) return false;
      if (a.key != null && (a.key < 0 || a.key > 11)) return false;
      if (a.num != null && (a.num < 1 || a.num > 32)) return false;
      if (a.den != null && ![1, 2, 4, 8, 16].includes(a.den)) return false;
      if (a.bpm != null && (a.bpm < M.BPM_MIN || a.bpm > M.BPM_MAX)) return false;
      if (a.playsInto != null && a.playsInto >= 0 && !!E.whyNotInto(c.s, t, a.playsInto)) return false;
      return true;
    },
    whyNot: () => 'Check clef, key (-7..7), meter, tempo, or playsInto track target',
    gen: (c, r) => ({ t: c.t, clef: r() < 0.5 ? 'treble' : 'bass' }),
    run: (c, a) => {
      const d = draft(c.s), t = a.t ?? c.t;
      const bar = a.bar ?? 0;

      if (bar === 0 || a.bar == null) {
        if (a.num != null || a.den != null) {
          const curM = d.s.meter || { num: 4, den: 4 };
          d.add([O.set(['meter'], { num: a.num ?? curM.num, den: a.den ?? curM.den })]);
        }
        if (a.fifths != null || a.minor != null) {
          const ks = Score.keyOf(a.fifths ?? Score.fifthsOf(d.s.key || 0, d.s.scale || 'MAJOR'), a.minor ?? Score.minorish(d.s.scale || 'MAJOR'));
          d.add([O.set(['key'], ks.key), O.set(['scale'], ks.scale)]);
        } else {
          if (a.key != null) d.add([O.set(['key'], a.key)]);
          if (a.scale != null) d.add([O.set(['scale'], a.scale)]);
        }
        if (a.bpm != null) d.add(E.tempoTo(d.s, a.bpm, 0));
      } else {
        if (a.bpm != null) {
          const pts = clone(d.s.tempo || []);
          const at=writtenBarToSongStep(c.s,bar)/16;
          const existing = pts.findIndex((/** @type {any} */ p) => p.bar === at);
          if (existing >= 0) pts[existing] = { bar:at, bpm: M.bpmIn(a.bpm), to: 'HOLD' };
          else {
            if (!pts.length) pts.push({ bar: 0, bpm: d.s.bpm || 120, to: 'HOLD' });
            pts.push({ bar:at, bpm: M.bpmIn(a.bpm), to: 'HOLD' });
            pts.sort((x, y) => x.bar - y.bar);
          }
          d.add([O.set(['tempo'], pts)]);
        }
      }

      if (a.playsInto != null) d.add(E.playInto(d.s, t, a.playsInto));

      if (a.patch != null && d.s.tracks[t].mode !== 3 && d.s.tracks[t].mode !== 4) {
        let pObj = null;
        if (typeof a.patch === 'string') {
          const rec = L.presetNamed('patches', a.patch);
          if (rec) pObj = L.patchFrom(rec);
        } else if (typeof a.patch === 'object') {
          pObj = M.patch(clone(a.patch));
        }
        if (pObj) d.add([O.replaceSound(['tracks', t, 'patch'], pObj)]);
      }

      const needScoreMeta = a.clef != null || a.transpose !== undefined || a.rehearsal != null || a.symbol != null || (bar > 0 && (a.num != null || a.den != null || a.fifths != null || a.minor != null));
      if (needScoreMeta) {
        setScoreMeta(d, sc => {
          if (a.clef != null) {
            const cl = normClefObj(a.clef);
            if (bar > 0) {
              sc.bars = Array.isArray(sc.bars) ? sc.bars.slice() : [];
              let entry = sc.bars.find((/** @type {any} */ b) => b.barIndex === bar);
              if (!entry) { entry = { barIndex: bar }; sc.bars.push(entry); }
              entry.clefChanges = (entry.clefChanges || []).filter((/** @type {any} */ q) => q.partId !== 't' + t || (q.staff || 1) !== cl.staff).concat([{ partId: 't' + t, ...cl }]);
            } else {
              sc.clefs = { ...(sc.clefs || {}), ['t' + t]: [cl] };
            }
          }
          if (a.transpose !== undefined) {
            if (a.transpose == null) {
              if (sc.transpose) delete sc.transpose['t' + t];
            } else {
              sc.transpose = { ...(sc.transpose || {}), ['t' + t]: clone(a.transpose) };
            }
          }
          if (a.rehearsal != null || a.symbol != null || (bar > 0 && (a.num != null || a.den != null || a.fifths != null || a.minor != null))) {
            sc.bars = Array.isArray(sc.bars) ? sc.bars.slice() : [];
            let entry = sc.bars.find((/** @type {any} */ b) => b.barIndex === bar);
            if (!entry) { entry = { barIndex: bar }; sc.bars.push(entry); }
            if (a.rehearsal != null) {
              if (a.rehearsal) entry.rehearsal = String(a.rehearsal).slice(0, 24);
              else delete entry.rehearsal;
            }
            if (a.symbol != null) entry.symbol = a.symbol;
            if (bar > 0) {
              if (a.num!=null || a.den!=null) {
                const m=sc.bars.filter(b=>b.barIndex<=bar && b.num && b.den).at(-1)||d.s.meter;
                entry.num=a.num??m?.num??4;
                entry.den=a.den??m?.den??4;
              }
              if (a.fifths != null) entry.fifths = a.fifths;
              if (a.minor != null) entry.minor = !!a.minor;
            }
            sc.bars.sort((x, y) => x.barIndex - y.barIndex);
          }
          return sc;
        });
      }
      // A linear song simply gains new barlines. A written play map
      // also needs new physical windows for each pass of those bars.
      if (a.num!=null || a.den!=null) {
        const old=timeline(c.s);
        if (d.s.score?.playMap || old.repeats.length) {
          const res=Score.syncRepeats(c.s,{nextSong:d.s,nextScore:d.s.score});
          if (!res.ok) { Host.say(res.why); return false; }
          d.add(res.ops);
        }
      }
      return d.ops;
    },
  },

  // 8. Repeat barline set / edit / clear
  {
    id: 'notation.repeat.set',
    args: { fromBar: 'int', toBar: 'int', times: 'int?', clear: 'bool?' },
    label: 'SET REPEAT BARLINES',
    icon: 'loop',
    tip: 'Create, update, or clear repeat barlines across written bars',
    writes: WRITES_STRUCT,
    when: (c, a) => {
      const W = writtenBarCount(c.s);
      if (a.fromBar < 0 || a.toBar < a.fromBar || a.toBar >= W) return false;
      if (!a.clear && a.times != null && (a.times < 2 || a.times > 64)) return false;
      return !!tryRepeat(c.s, a).ok;
    },
    whyNot: (/** @type {any} */ c, /** @type {any} */ a) =>
      a?.fromBar>=0 && a.toBar>=a.fromBar && a.toBar<writtenBarCount(c.s)
        ? tryRepeat(c.s,a).why || 'Choose 2 to 64 passes.' : 'Choose bars in the song.',
    gen: (c) => ({ fromBar: 0, toBar: Math.max(0, Math.min(3, writtenBarCount(c.s) - 1)), times: 2 }),
    run: (c, a) => {
      const res=tryRepeat(c.s,a);
      if (!res.ok) { Host.say(res.why); return false; }
      return recordSelection(res.ops,emptySel(),c.s);
    },
  },

  // 9. Volta 1st / 2nd+ endings
  {
    id: 'notation.ending.set',
    args: { repeatIndex: 'int?', fromBar: 'int', toBar: 'int', passes: 'list?', clear: 'bool?' },
    label: 'SET REPEAT ENDING',
    icon: 'noteRepeat',
    tip: 'Assign or clear 1st/2nd+ volta endings on a repeat block',
    writes: WRITES_STRUCT,
    when: (c,a) => tryEnding(c.s,a).ok,
    whyNot: (c,a) => tryEnding(c.s,a).why,
    gen: (c) => writtenBarCount(c.s) >= 2 ? { fromBar: 1, toBar: 1, passes: [1] } : { fromBar: 0, toBar: 0, passes: [1] },
    run: (c,a) => {
      const res=tryEnding(c.s,a);
      if (!res.ok) { Host.say(res.why); return false; }
      return recordSelection(res.ops,emptySel(),c.s);
    },
  },

  // 10. Structural navigation jumps (Segno, Coda, D.C., D.S., To Coda, Fine)
  {
    id: 'notation.jump.set',
    args: { kind: 'str', bar: 'int', targetBar: 'int?', afterRepeat: 'int?', clear: 'bool?' },
    label: 'SET NAVIGATION JUMP',
    icon: 'jump',
    tip: 'Set or clear Segno, Coda, Da Capo, Dal Segno, To Coda, or Fine markers',
    writes: WRITES_STRUCT,
    when: (c, a) => {
      const W = writtenBarCount(c.s);
      const validKind = ['segno', 'coda', 'dacapo', 'dalsegno', 'tocoda', 'fine'].includes(a.kind);
      if (!(validKind || a.clear && a.kind==='all') || a.bar < 0 || a.bar >= W) return false;
      if (a.targetBar != null && (a.targetBar < -1 || a.targetBar >= W)) return false;
      return true;
    },
    whyNot: () => 'Choose segno, coda, dacapo, dalsegno, tocoda, or fine at a valid bar',
    gen: () => ({ kind: 'segno', bar: 0 }),
    run: (c, a) => {
      const d = draft(c.s), W = writtenBarCount(d.s);
      const jumps = clone(d.s.score?.jumps || []).filter(j =>
        j.bar!==a.bar || j.kind!==a.kind && !(a.clear && a.kind==='all'));
      if (!a.clear) {
        jumps.push({
          kind: a.kind,
          bar: a.bar,
          ...(a.targetBar != null ? { targetBar: a.targetBar } : {}),
          ...(a.afterRepeat != null ? { afterRepeat: a.afterRepeat ? 1 : 0 } : {}),
        });
      }
      const res = applySyncRepeats(d, W, timeline(d.s).repeats, jumps);
      if (!res.ok) { Host.say(res.why); return false; }
      return recordSelection(d.ops,emptySel(),d.s);
    },
  },

  // 11. Phrase Variation Workflow (right-click menu & composer API)
  {
    id: 'notation.vary',
    args: {
      kind: 'str', heard: 'bool?', t: 'int?', tracks: 'list?', fromBar: 'int?', toBar: 'int?',
      fromStep: 'num?', toStep: 'num?', mode: 'str?', invertMode: 'str?',
      semitones: 'int?', steps: 'int?', by: 'int?', tile: 'bool?',
      contour: 'str?', articulation: 'str?', subKind: 'str?', bothHands: 'bool?', seed: 'int?',
    },
    label: (c, a) => {
      const k = PV?.KINDS?.find((/** @type {any} */ x) => x.id === a?.kind);
      return k ? 'VARY: ' + k.label.toUpperCase() : 'VARY PHRASE';
    },
    icon: 'scoreCopy',
    tip: 'Repeat and vary the selected phrase into subsequent bars, in place, or as a 2nd ending. Use heard to vary sounding pitches',
    writes: WRITES_STRUCT,
    when: (c, a) => {
      if (!PV?.KINDS?.some((/** @type {any} */ x) => x.id === a.kind)) return false;
      const trks = targetTracksFor(c.s, a, c.t);
      if (!trks.length) return false;
      const b0 = a.fromBar ?? selection.fromBar ?? 0, b1 = a.toBar ?? selection.toBar ?? b0;
      if (b0 < 0 || b1 < b0 || b1 >= writtenBarCount(c.s)) return false;
      const m = a.mode || 'after';
      // The exact allocation depends on which runs can share a pattern.
      return ['after', 'inplace', 'ending'].includes(m);
    },
    whyNot: () => 'Select a valid variation kind, pitched/drum track, and bar range within song limits',
    gen: (c, r) => ({ kind: PV.KINDS[rnd(r, PV.KINDS.length)].id, t: c.t, fromBar: 0, toBar: 0, mode: 'after' }),
    run: (c, a) => {
      const d = draft(c.s), beat = Q.metre(d.s).beat;
      const trks = targetTracksFor(d.s, a, c.t);
      if (!trks.length) return false;

      const b0 = Math.max(0, a.fromBar ?? selection.fromBar ?? 0);
      const b1 = Math.max(b0, a.toBar ?? selection.toBar ?? b0);
      const mode = a.mode || 'after';
      const map=timeline(c.s), from=map.bar(b0).start;
      const span=map.bar(b1+1).start-from;
      const dstBar0=mode==='inplace'?b0:b1+1;
      const dstSongA=map.bar(dstBar0).start, newSelNotes=[], spellings=[];
      let dstBar1=dstBar0+1;
      for (const t of trks) {
        const src=range(c.s,t,b0,b1).map(({bar,n,step,div})=>{
          const b=map.bar(bar), s=b.start+step-b.at-from;
          const {id,lines,ink,o,...nt}=n;
          const sourceSound=n.sp || a.heard ? sounding(c.s,t,step,n) : n.n;
          const pitch=a.heard?sourceSound:n.n;
          return {...nt,n:pitch,s,l:n.l*div,offset:o||0,sourcePitch:pitch,sourceSound};
        });
        const varied=a.kind==='repeat'?{notes:src,span}:PV.apply(src,{
          ...a,from:0,span,beat,mode:a.invertMode,
          key:c.s.key||0,scale:c.s.scale||'MAJOR'
        });
        const tr=c.s.tracks[t], f=rateOf(tr);
        if (tr.mode===3 && varied.notes.some(n=>n.n>=M.padsOf(tr))) return false;
        let w=dstBar0;
        for (;map.bar(w).start<dstSongA+varied.span-.001;++w) {
          const b=map.bar(w), lo=b.start-dstSongA;
          const hi=Math.min(lo+b.len,varied.span);
          const hits=range(d.s,t,w,w).filter(h=>h.step-b.at<hi-lo);
          const gone=selected(d,hits);
          if (!gone) return false;
          removeWritten(d,gone);
          for (const nt of varied.notes) {
            if (nt.s<lo || nt.s>=hi) continue;
            const points=occurrences(c.s,w).map(at=>at+nt.s-lo), seen=new Set();
            for (const point of points) {
              const loc=writable(d,t,point,points);
              if (!loc) return false;
              const key=loc.p+'/'+r2(loc.localStep);
              if (seen.has(key)) continue;
              seen.add(key);
              const {_t,_l,offset,o,sourcePitch,sourceSound,...fields}=nt;
              const s=Math.floor(loc.localStep+1e-6);
              const fine=(loc.localStep-s+(o||0)/100*f)*100+(offset||0);
              const x=M.note({...fields,s,o:clamp(r2(fine),-100,100),
                l:clamp(nt.l*f,.01,256)});
              const dest=point+(s-loc.localStep)/f;
              if (a.heard) {
                // PhraseVary retains a chromatic alteration in a scale move.
                // On the staff count the next actual steps of the key.
                if (a.kind==='sequence' || a.kind==='harmonize' && x.n!==sourcePitch) {
                  const by=a.kind==='sequence'?a.steps??a.by??1:a.by??2;
                  x.n=lock().bySteps(c.s,tr,sourcePitch,by,'degree',true);
                }
                const key=storePitch(d.s,t,dest,x,x.n,sourcePitch);
                if (key==null) return false;
                x.n=key;
              }
              if (x.sp) spellings.push({t,p:loc.p,x,dest,sourceSound});
              if (point===points[0]) newSelNotes.push({t,p:loc.p,x,
                s:x.s,n:x.n,bar:w,vc:x.vc||1});
              d.add(E.addNotes(d.s,t,loc.p,[x]));
            }
          }
        }
        dstBar1=Math.max(dstBar1,w);
      }
      // A later voice in the strum can change the pitch of an earlier
      // one. Check the completed phrase, keeping octave-only spellings.
      const phrase=d.s, places=new Map();
      // Each bar takes its old notes away, so a note's place in the list
      // is known only now.
      const placeOf=(t,p,x)=>{
        const list=phrase.tracks[t].patterns[p].notes;
        if (!places.has(x)) {
          const taken=new Set(places.values());
          places.set(x,list.find(n=>!taken.has(n) && O.equal(n,x)));
        }
        return list.indexOf(places.get(x));
      };
      const selNotes=newSelNotes.map(({x,...at})=>({...at,i:placeOf(at.t,at.p,x)}));
      for (const {t,p,x:added,dest,sourceSound} of spellings) {
        const i=placeOf(t,p,added);
        if (i<0) continue;
        const tr=phrase.tracks[t], x=tr.patterns[p].notes[i];
        if ((sounding(phrase,t,dest,x)-sourceSound)%M.perOctave(phrase,tr))
          d.add(E.setNote(d.s,t,p,i,{sp:undefined}));
      }
      const dstSongB=map.bar(dstBar1).start;

      if (mode === 'ending') {
        const W = Math.max(writtenBarCount(d.s), dstBar1);
        const repeats = clone(timeline(d.s).repeats).filter((/** @type {any} */ r) => !(r.fromBar === b0 && r.toBar >= b1));
        repeats.push({
          fromBar: b0,
          toBar: dstBar1 - 1,
          times: 2,
          endings: [
            { fromBar: b0, toBar: b1, passes: [1] },
            { fromBar: dstBar0, toBar: dstBar1 - 1, passes: [2] },
          ],
        });
        const res = applySyncRepeats(d, W, repeats, d.s.score?.jumps || []);
        if (!res.ok) { Host.say(res.why); return false; }
      } else if (d.s.score?.playMap && dstBar1 > d.s.score.playMap.writtenBars) {
        const nextPm = Score.resolveRepeats(dstBar1, d.s.score.repeats || [], d.s.score.jumps || []);
        setScoreMeta(d, sc => ({ ...sc, playMap: nextPm }));
      }

      return recordSelection(d.ops, {
        track: trks[0],
        tracks: trks,
        fromBar: dstBar0,
        toBar: dstBar1 - 1,
        fromStep: dstSongA,
        toStep: dstSongB,
        notes: selNotes,
      }, d.s);
    },
  },
]);

const api = {
  getSelection: () => clone(selection),
  setSelection: (/** @type {any} */ s) => {
    selection = {
      track: s?.track ?? 0,
      tracks: Array.isArray(s?.tracks) ? s.tracks.slice() : [],
      fromBar: s?.fromBar ?? 0,
      toBar: s?.toBar ?? (s?.fromBar ?? 0),
      fromStep: s?.fromStep ?? 0,
      toStep: s?.toStep ?? 0,
      notes: Array.isArray(s?.notes) ? clone(s.notes) : [],
    };
    syncRollSelection(M.song);
    return clone(selection);
  },
  clearSelection: () => { selection = emptySel(); },
  sounding,
  varyCatalog: () => (PV ? PV.list() : []),
  writtenBarCount,
  timeline,
};
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
C.hints('notation', c => {
  const n = c.pat?.notes?.length || 0;
  if (!n) return [{ command: 'notation.note.put', args: { t: c.t, bar: 0, step: 0, n: 60, l: 4 }, why: 'Place a first note on the staff' }];
  return [
    { command: 'notation.vary', args: { t: c.t, kind: 'sequence', fromBar: 0, toBar: 0, mode: 'after' }, why: 'Develop the written phrase across the next bars' },
    { command: 'notation.repeat.set', args: { fromBar: 0, toBar: 1, times: 2 }, why: 'Set a repeat sign over the phrase' },
  ];
});
root.S88Notation = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
