// S88App.chalk (docs/HANDWRITING.md): the song's commands for what is drawn on the sheet. What a mark is and which notes it
// makes is os/doc/chalk.js; what its lines are, os/doc/lock.js. The room and a script use the same commands. Draws nothing.
(function () {
'use strict';
const { S88: M, S88App: A, S88Ops: O, S88Edits: E, S88C: C, S88L: L, S88Chalk: K, S88Cells: Cells } = window;
const msg = /** @type {any} */ (window).S88L10n.t, icon = 'pencil';
/** @param {CommandCtx} c @param {CommandArgs} a */
const tOf = (c, a) => a.t ?? c.t;
const WRITES = ['tracks', 'scenes', 'sections', 'progs', 'score'];

/** Apply base chalk ops and immediately mirror them into the song's patterns/clips in the same undo step. */
function withSync(s, targets, baseOps) {
  if (!baseOps.length) return [];
  let w = O.applyAll(s, baseOps);
  const ops = baseOps.slice();
  for (const t of targets) {
    if (!w.tracks[t] || w.tracks[t].mode === 4) continue;
    const r = K.write(w, t, s);
    if ('why' in r) {
      whyNot = r.why === 'full' ? msg('chalk-too-many') : r.why;
      window.S88Host.say(whyNot);
      return false;
    }
    if (r.ops?.length) {
      ops.push(...r.ops);
      w = O.applyAll(w, r.ops);
    }
  }
  return ops;
}
/** Find the pattern & note index matching a timeline note (at in sixteenths, n MIDI/pad) on track t. */
function findPatternNote(s, t, at, n) {
  const tr = s.tracks[t];
  if (!tr || tr.mode === 4 || !Cells) return null;
  const div = M._internal.DIV_STEPS[tr.div ?? 1] || 1;
  const targetStep = at / div, owns = K.visibleInk(s,t);
  for (const c of Cells.clips(s, t)) {
    if (targetStep < c.from - 0.6 || targetStep > c.to + 0.6) continue;
    for (const h of Cells.notes(s, t, c, true)) {
      if (h.quiet || h.note.ink && owns(h.at)) continue;
      const hAt = h.at + (h.note.o || 0) / 100;
      const noteN = tr.mode === 3 ? M.padOf(tr, h.note.n) : h.note.n;
      if (Math.abs(hAt - targetStep) < .0051 && noteN === n) {
        const part = (c.list || []).find(q => h.at >= q.from && h.at < q.to) || c.list?.[0];
        const p = part?.p ?? -1, pat = p >= 0 ? tr.patterns[p] : null;
        if (!pat) continue;
        const idx = pat.notes.indexOf(h.note);
        if (idx >= 0) return { p, pat, idx, part, div, h };
      }
    }
  }
  return null;
}
// A repeated pass is the same source. Crossing requires a different
// pattern in the adjacent cell, with its own clock phase.
function destination(s,t,hit,by) {
  const { part,pat,div,h } = hit;
  const at = h.at + (h.note.o || 0) / 100 + by / div;
  const raw = h.note.s + (h.note.o || 0) / 100 + by / div;
  if (!by || (raw >= 0 && raw < pat.len && at >= part.from && at < part.to))
    return { p:part.p, pat, step:raw };
  const to = Cells.of(s,t).find(q => at >= q.from && at < q.to);
  if (!to || (to.p === part.p && (to.span === part.span || to.k !== part.k))) return null;
  return { p:to.p, pat:to.pat, step:(to.go + at - to.from) % to.pat.len };
}
/** Find the chalk stroke index matching a timeline note (at in sixteenths, n MIDI/pad) on track t. */
function findStrokeNote(s, t, at, n) {
  const tr = s.tracks[t];
  if (!tr || tr.mode === 4) return -1;
  const ink = K.of(tr);
  if (!ink.strokes?.length || !K.saved(s,t)) return -1;
  const drum = tr.mode === 3;
  const all = K.all(s, t);
  for (const r of all) {
    if (drum) {
      if (r.dots?.some(d => Math.abs(d.at - at) < .0051 && d.pad === n)) return r.i;
    } else {
      if (r.notes?.some(q => Math.abs(q.at - at) < .0051 && Math.round((q.c ?? 0) / 100) === n)) return r.i;
      if (r.dots?.some(d => Math.abs(d.at - at) < .0051 && Math.round((d.c ?? 0) / 100) === n)) return r.i;
    }
  }
  return -1;
}
// ---------------------------------------------------------------- the chalks of the box: a sound, and how its hand goes
const BOX = {
  melody: { sound: 'Violin, model', how: 'slide', to: 'key', pull: 80, mode: 0 },
  voice: { sound: 'Contralto, sung', how: 'slide', to: 'key', pull: 80, mode: 0 },
  flute: { sound: 'Flute, model', how: 'slide', to: 'key', pull: 80, mode: 0 },
  keys: { sound: 'Tine piano, model', how: 'keys', to: 'key', pull: 100, mode: 0 },
  bells: { sound: 'Vibraphone, model', how: 'keys', to: 'chord', pull: 100, mode: 0 },
  chords: { sound: 'Soft saw pad', how: 'slide', to: 'chord', pull: 100, mode: 0 },
  bass: { sound: 'Fretless bass, model', how: 'slide', to: 'chord', pull: 90, mode: 0 },
  drums: { kit: 'Room kit, model', how: 'keys', mode: 3 },
};
const name = id => msg('chalk-box-' + id);
function instrument(kind) {
  const q = BOX[kind], rec = recordOf(q);
  if (!rec) return null;
  return q.kit ? { kit: rec.kit.map((x,k) => M.patch({ note:36+k, ...A.clone(x) })) }
    : { patch: L.patchFrom(rec) };
}
const recordOf = q => L.presetNamed(q.kit ? 'kits' : 'patches', q.kit || q.sound);
/** an instrument that goes on sounding slides, one that is struck has keys. (A mono track, a bass, a lead and a voice slide) */
function howOf(tr) {
  if (tr.mode === 3) return 'keys';
  if (tr.mode === 1 || ['BASS', 'LEAD', 'VOICE'].includes(tr.role)) return 'slide';
  if (tr.patch?.ops?.some(o => o && (o.type === 'VOICE' || o.type === 'FORMANT'))) return 'slide';
  return /violin|viola|cello|string|flute|sax|voice|soprano|alto|tenor|singer|vocal|vowel|choir|sung|lead|pad|organ|horn|trumpet|clarinet|oboe|whistle|bow/i.test(tr.patch?.name || tr.name) ? 'slide' : 'keys';
}
const inkOf = tr => ({ ...K.of(tr), ...tr.chalk ? {} : { how: howOf(tr) } });
const set = (t, ink) => O.set(['tracks', t, 'chalk'], ink);
function erased(t, ink, strokes) {
  return set(t,K.afterErase(ink,strokes));
}

// ---------------------------------------------------------------- what can be wrong
const onTrack = (c, a) => { const tr = c.s.tracks[tOf(c, a)]; return !tr ? msg('hand-no-track') : tr.mode === 4 ? msg('chalk-audio') : ''; };
const strokesOf = (c,a) => K.board(c.s,tOf(c,a)).strokes;
const some = (c, a) => onTrack(c, a) || (strokesOf(c, a).length ? '' : msg('chalk-none'));
const picked = (c, a) => some(c, a) || (a.list && !a.list.every(i => Number.isInteger(i) && i >= 0 && i < strokesOf(c, a).length) ? msg('chalk-pick') : '');
const tooMany = l => { const w = K.wrong(l.filter(q=>!q.source)); return w === 'full' ? msg('chalk-full', { marks: K.MOST, points: K.POINTS }) : w ? msg('chalk-bad') : ''; };
const drawError = (c, a) => onTrack(c, a) || (!a.strokes?.length ? msg('chalk-bad') : K.wrong(a.strokes) === 'bad' ? msg('chalk-bad') : tooMany(strokesOf(c, a).concat(a.strokes)));
const boxError = (c, a) => !BOX[a.kind] ? msg('chalk-no-such') : c.s.tracks.length >= A.maxTracks() ? msg('hand-no-tracks') : !recordOf(BOX[a.kind]) ? msg('chalk-waits') : A.seatError(c.s);
let whyNot = '';
const tick = r => ({ k: 0, m: [Math.floor(r() * 64) * 32, 4800 + Math.floor(r() * 24) * 100, 90, Math.floor(r() * 8 + 66) * 32, 6000, 100] });
const needsInk = c => (K.drawn(c.s).length ? null : ['chalk.draw', { t: 0, strokes: [{ k: 0, m: [0, 50, 90] }] }]);
/** a stroke that goes along, and is no tap: what can be sliced @param {any} q */
const isLine = q => { const m = q.m || [], x = m.filter((/** @type {number} */ _, /** @type {number} */ i) => i % 3 === 0); return !q.sid && x.length > 1 && Math.max(...x) - Math.min(...x) >= 0.05; };
const needsLine = (c, a) => (inkOf(c.s.tracks[tOf(c, a || {})]).strokes || []).some(isLine) ? null : ['chalk.draw', { t: tOf(c, a || {}), strokes: [{ k: 0, m: [0, 50, 90, 4, 250, 90] }] }];
/** how far each mark is seen from where the hand put it: the rubber rubs what is seen */
function seen(s, t) {
  const drum = s.tracks[t].mode === 3;
  return (r, raw) => {
    if (drum && r.dots?.length === 1 && raw.length === 1) return () => [r.dots[0].at - raw[0][0], r.dots[0].pad * 100 + 50 - raw[0][1]];
    const l = r.path || (r.dots?.length && r.dots.map(d => [d.at, d.pad != null ? d.pad * 100 + 50 : d.c ?? raw[0][1], 0]));
    if (!l || l.length < 2) return l && l.length === 1 && !drum ? () => [l[0][0] - raw[0][0], l[0][1] - raw[0][1]] : () => [0, 0];
    return x => {
      const span = Math.max(1e-6, raw.at(-1)[0] - raw[0][0]), f = Math.max(0, Math.min(1, (x - raw[0][0]) / span));
      const i = Math.max(0, Math.min(l.length - 1, Math.round(f * (l.length - 1))));
      let j = 0; while (j < raw.length - 2 && raw[j + 1][0] < x) ++j;
      const a = raw[j], b = raw[j + 1], g = b[0] > a[0] ? Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))) : 0;
      return drum ? [l[i][0] - x, r.roll ? l[i][1] - a[1] - (b[1] - a[1]) * g : 0] : [l[i][0] - x, l[i][1] - a[1] - (b[1] - a[1]) * g];
    };
  };
}
const anyDrawn = s => K.drawn(s).some(t => K.of(s.tracks[t]).strokes.length);
const anyVisibleDrawn = s => K.drawn(s).filter(t => !K.of(s.tracks[t]).hide && K.of(s.tracks[t]).strokes.length);
const rubError = (c, a) => {
  const okPath = a.path?.length > 0 && a.path.every(p => p?.length === 2 && p.every(Number.isFinite)) && a.wide > 0 && a.high > 0;
  if (!okPath) return msg('chalk-bad');
  if (a.all) return anyVisibleDrawn(c.s).length || c.s.tracks.some(tr => tr.mode !== 4 && tr.patterns?.some(p => p.notes?.length)) ? '' : msg('chalk-none');
  const on = onTrack(c, a); if (on) return on;
  const tr = c.s.tracks[tOf(c, a)];
  return strokesOf(c, a).length || tr.patterns?.some(p => p.notes?.length) ? '' : msg('chalk-none');
};
/** Notes from Arrange are chalk here too. @param {Track | null | undefined} tr */
const hasNotes = tr => Boolean(tr && tr.mode !== 4 && tr.patterns?.some(p => p.notes?.length));
/** Clear what the patterns of these tracks still hold after their marks are gone. @param {Song} s @param {number[]} ts @param {Op[]} ops @param {number} [pad] one drum only */
function clearNotes(s, ts, ops, pad) {
  if (!ops) return ops;
  const now = ops.length ? O.applyAll(s, ops) : s, out = ops.slice();
  for (const t of ts) {
    const tr = now.tracks[t];
    if (!tr || tr.mode === 4) continue;
    tr.patterns.forEach((pat, p) => {
      const left = pad == null ? [] : pat.notes.filter(q => M.padOf(tr, q.n) !== pad);
      if (left.length !== pat.notes.length) out.push(O.set(['tracks', t, 'patterns', p, 'notes'], left));
    });
  }
  return out;
}
const removeError = (c, a) => {
  if (a.all) return anyDrawn(c.s) || c.s.tracks.some(hasNotes) ? '' : msg('chalk-none');
  const on = onTrack(c, a); if (on) return on;
  if (!a.list && a.from == null && hasNotes(c.s.tracks[tOf(c, a)])) {
    return a.pad == null || (c.s.tracks[tOf(c, a)].mode === 3 && Number.isInteger(a.pad) && a.pad >= 0) ? '' : msg('chalk-bad');
  }
  if (a.from != null || a.to != null) return some(c, a) || (Number.isFinite(a.from) && Number.isFinite(a.to) && a.to > a.from ? '' : msg('chalk-bad'));
  if (a.pad != null) return some(c, a) || (c.s.tracks[tOf(c, a)].mode === 3 && Number.isInteger(a.pad) && a.pad >= 0 ? '' : msg('chalk-bad'));
  return picked(c, a);
};
const pasteError = (c, a) => {
  const on = onTrack(c, a); if (on) return on;
  const w = K.wrong(a.strokes); if (!a.strokes?.length || w === 'bad') return msg('chalk-bad');
  if (w === 'full') return msg('chalk-full', { marks: K.MOST, points: K.POINTS });
  const b = K.box(a.strokes), by = a.at != null ? a.at - b.x0 / K.FINE : 0;
  const moved = K.change(a.strokes, { by, up: a.up || 0 });
  return tooMany(strokesOf(c, a).concat(moved));
};

// Indices name the visible sheet (parked marks first, then grid attacks).
// Only changed grid notes enter the writer. Never serialize a source handle.
/** @typedef {{ k?: number; m?: number[]; len?: number; fine?: number; layer?: number; straight?: number; q?: number; sid?: number; lock?: unknown; source?: unknown }} ChalkMark */
/** @param {Song} s @param {number} t @param {ChalkMark[]} strokes @param {unknown} [lines] @param {ReturnType<typeof K.board>} [b] */
function edit(s,t,strokes,lines=undefined,b=K.board(s,t)) {
  const ink=inkOf(s.tracks[t]), before=new Set(b.strokes), after=new Set(strokes);
  const grid={removed:b.strokes.filter((/** @type {{ source?: unknown }} */ q)=>q.source && !after.has(q)),
    added:strokes.filter(q=>q.source && !before.has(q))};
  const marks=strokes.filter(q=>!q.source);
  if (!b.drawn) marks.unshift(...ink.strokes);
  const same=marks.length===ink.strokes.length && marks.every((q,i)=>q===ink.strokes[i]);
  if (same && !grid.removed.length && !grid.added.length) return [];
  if (tooMany(marks)) { window.S88Host.say(whyNot=tooMany(marks)); return false; }
  const next=lines?{...ink,strokes:marks,lines}:K.afterErase(ink,marks);
  const ops=same?[]:[set(t,next)];
  const r=K.write(O.applyAll(s,ops),t,s,grid);
  if (r.why) { window.S88Host.say(whyNot=r.why==='full'?msg('chalk-too-many'):r.why); return false; }
  return ops.concat(r.ops);
}
// On a band's main layer a sketch plays the part. Generated simultaneous
// voices have inferred layers, even though they belong to the same part.
/** @param {Song} s @param {number} t @param {number} i */
function sketchPart(s,t,i) {
  return i===0 && !!s.band?.genre && (s.band.members?.includes(t) ||
    s.band.added?.some((/** @type {{track:number}} */ q)=>q.track===t)) && K.brush(s,t)?.id==='genre';
}
/** @param {Song} s @param {number} t @param {number} i */
function mono(s,t,i,sketch=true) {
  const b=K.board(s,t);
  return s.tracks[t]?.mode!==3 && (b.layers[i]?.mono ?? (sketch && sketchPart(s,t,i) || inkOf(s.tracks[t]).how==='slide' && !b.bands.has(i)));
}
/** @param {Song} s @param {number} t @param {ChalkMark[]} made @param {number} [index] */
function addMarks(s,t,made,index) {
  const ink=inkOf(s.tracks[t]), b=K.board(s,t), previous=index != null ? b.strokes[index] : undefined;
  const layer=previous ? previous.layer||0 : ink.active||0;
  const P={...K.paper(s,t),how:ink.how}, replace=mono(s,t,layer);
  const brush=K.brush(s,t), part=sketchPart(s,t,layer);
  const literal=mono(s,t,layer,false);
  let left=b.strokes.slice();
  const originals=new Set(left);
  for (const mark of made) {
    const q={...mark,layer};
    const g=previous?previous.lock?.rhythm:brush;
    const sketch=g?.id==='genre' && !mark.len && (mark.straight || mark.k===0 && mark.m &&
      Math.abs((mark.m.at(-3)??0)-(mark.m[0]??0))>=.7*K.FINE);
    // Keep the rhythm on the mark so a handle edit, undo or reopening
    // the song cannot reroll it. Taps and the pad pen stay literal.
    if(sketch && !previous)q.lock={...P.lock,rhythm:g};
    if ((sketch ? replace||P.drum : literal) && left.length) {
      const hits=K.read(P,q).notes;
      if (hits.length) {
        const span=sketch && (P.drum||part)?K.points(q).map((/** @type {number[]} */ p)=>p[0]):null;
        const a=span?Math.min(...span):Math.min(...hits.map((/** @type {{ at: number }} */ z)=>z.at));
        const end=span?Math.max(...span):Math.max(...hits.map((/** @type {{ at: number; len: number }} */ z)=>z.at+z.len));
        const affected=new Map([...K.visible(s,t,a,end)].map((/** @type {{ q: unknown }} */ r)=>[r.q,r]));
        left=left.flatMap((/** @type {{ layer?: number; source?: {note:Note} }} */ old)=>{
          if (old===previous || originals.has(old) && !affected.has(old)) return [old];
          const generated=sketch && part && old.source && old.source.note.layer==null && !old.source.note.ink;
          if ((old.layer||0)!==layer && !generated) return [old];
          return K.clearRange([old],a,end,P.drum,[affected.get(old)]);
        });
      }
    }
    if(previous) left[left.indexOf(previous)]=q;
    else left.push(q);
  }
  return edit(s,t,left);
}
/** @param {Song} s @param {CommandArgs} a @returns {Generator<void, Op[] | false, void>} */
function* rubPlan(s,a) {
  const targets=a.all?s.tracks.map((_,i)=>i).filter(i=>s.tracks[i]?.mode!==4 && !s.tracks[i]?.chalk?.hide):[a.t];
  /** @type {Op[]} */
  const ops=[];
  let w=s;
  for (const t of targets) {
    const tr=w.tracks[t];
    if (!tr) continue;
    const drum=tr.mode===3, active=tr.chalk?.active||0;
    // A private scene for a previous track does not change this track's
    // attacks. Keep using its original index unless a split rewrote it too.
    const source=tr===s.tracks[t]?s:w;
    const b=K.cachedBoard(source,t) || (yield* K.buildBoard(source,t));
    const off=seen(source,t), replacements=new Map();
    let lo=Infinity, hi=-Infinity;
    for (const [x] of a.path) { lo=Math.min(lo,x); hi=Math.max(hi,x); }
    const candidates=K.visible(source,t,lo-a.wide,hi+a.wide);
    for (const r of candidates) {
      if (!a.all && (r.q.layer||0)!==active) continue;
      const left=K.rub([r.q],a.path,a.wide,a.high,off,{whole:a.whole,drum,all:[r]});
      if (left[0]!==r.q) replacements.set(r.q,left);
      yield;
    }
    if (!replacements.size) continue;
    const next=edit(w,t,b.strokes.flatMap((/** @type {unknown} */ q)=>replacements.get(q)||[q]),undefined,b);
    if (!next) return false;
    ops.push(...next);
    w=O.applyAll(w,next);
    yield;
  }
  return ops;
}
// SPL and the UI consume the same plan. Interactive edits yield between
// batches and publish only the complete operation list, in one dispatch.
const interactive=new WeakSet();
/** @type {Promise<unknown>} */
let pending=Promise.resolve();
/** @param {CommandArgs} a */
function erase(a) {
  interactive.add(a);
  const job=pending.then(()=>C.exec('chalk.rub',a));
  pending=job.catch(()=>false);
  return job;
}
/** @param {Song} s @param {Generator<void, Op[] | false, void>} plan */
async function finishRub(s,plan) {
  do {
    await new Promise(resolve=>setTimeout(resolve,0));
    if (s!==M.song) return false;
    const until=performance.now()+4;
    do {
      const step=plan.next();
      if (step.done) return step.value;
    } while (performance.now()<until);
  } while (true);
}
/** @param {CommandCtx} c @param {CommandArgs} a */
const layerError=(c,a)=>{
  const on=onTrack(c,a);
  if (on) return on;
  const n=K.board(c.s,tOf(c,a)).layers.length;
  return (a.add?n<4096:a.layer==null || a.layer>=0 && a.layer<n)?'':msg('chalk-bad');
};

// A clip is counted from its own beginning. A track includes the rests
// before its first clip. Simultaneous voices contribute one attack.
/** @param {Track} tr */
const kick=tr=>Math.max(0,tr.kit?.findIndex((/** @type {{ name?: string } | null} */ p)=>/\bkick|bass drum|^bd\b/i.test(p?.name || ''))??0);
/** @param {Song} s @param {number} t */
function sources(s,t) {
  return s.tracks[t]?.mode===4?s.tracks[t]?.clips||[]:Cells.clips(s,t);
}
/** @param {Song} s @param {number} t @param {number | null | undefined} clip @returns {BeatGrid | null} */
function capture(s,t,clip) {
  const tr=s.tracks[t];
  if (!tr) return null;
  const clips=sources(s,t), part=clip==null?null:clips[clip];
  if (clip!=null && !part) return null;
  const div=M._internal.DIV_STEPS[tr.div??1] || 1, start=part?.from||0;
  /** @type {Map<number, number>} */
  const map=new Map();
  let period=E.songBars(s)*16;
  if(tr.mode===4) {
    // Reuse the recording editor's mapping, including warp and loop passes.
    for(const c of part?[part]:clips) {
      if(c.mute) continue;
      const g=A.sung.geo({s},c);
      if(part) period=g.steps;
      if(!g.len) continue;
      const add=(/** @type {number} */ x)=>map.set(x-(part?c.at:0),100);
      if(c.hits?.length) {
        for(const f of c.hits) if(f>=g.from && f<g.from+g.len) {
          const at=c.rev?g.len-1-(f-g.from):f-g.from;
          for(let i=0;i<g.loops;i++) add(g.place(i*g.len+at));
        }
      } else if(c.sung?.notes?.length) {
        for(const n of c.sung.notes) for(const [x] of A.sung.spans(c,g,n)) add(x);
      } else for(let i=0;i<g.loops;i++) add(g.place(i*g.len));
    }
  } else {
    if(part) period=(part.to-start)*div;
    for(const c of part?[part]:clips) for(const h of Cells.notes(s,t,c)) {
      if(h.quiet) continue;
      const at=Math.max(0,(h.at-start+(h.note.o||0)/100)*div);
      map.set(at,Math.max(map.get(at)||0,h.note.v||100));
    }
  }
  const hits=[...map.keys()].filter(x=>x>=0 && x<period).sort((a,b)=>a-b);
  if(!hits.length || hits.length>65536 || period<.01 || period>2**27) return null;
  return {id:'source',name:tr.name+(part?' · '+((clip ?? 0)+1):''),period,hits,weights:hits.map(x=>(map.get(x) ?? 0)/100)};
}
/** @param {Song} s @param {CommandArgs} a @param {number} [t] @returns {BeatGrid | null | undefined} */
function rhythm(s,a,t=a.t) {
  if(a.id==='genre')return K.sketch(s,t,a.turn??0);
  if(a.id==='current') return K.brush(s,t);
  if(a.source!=null) return capture(s,a.source,a.clip);
  if(a.saved!=null) return s.rhythms?.[a.saved];
  if(a.hits) {
    const {hits,period}=a;
    if(!(period>=.25 && period<=2**27 && hits.length && hits.length<=65536 &&
      hits.every((/** @type {number} */ x, /** @type {number} */ i)=>Number.isFinite(x)&&x>=0&&x<period&&(!i||x>hits[i-1])))) return null;
    return {id:'own',hits,period,weights:hits.map(()=>1)};
  }
  if(a.id==='hold') return null;
  return window.S88Rhythm.cycle(a.id,window.S88Piece.metre(s).bar,a.k,a.n,a.turn);
}
/** @param {CommandCtx} c @param {CommandArgs} a */
function rhythmError(c,a) {
  const fail=onTrack(c,a) || (a.list && picked(c,a));
  if(fail) return fail;
  if(a.id==='genre' && a.turn!=null && (a.turn<0||a.turn>63))return msg('chalk-bad-rhythm');
  if(a.keep!=null && (!a.keep.trim() || a.keep.length>80 || (c.s.rhythms?.length||0)>=64)) return msg('chalk-bad');
  if([a.id,a.hits,a.source,a.saved].filter(v=>v!=null).length!==1 ||
      a.clip!=null && a.source==null) return msg('chalk-bad-rhythm');
  return rhythm(c.s,a,tOf(c,a)) || a.id==='hold' && !a.keep?'':msg('chalk-bad-rhythm');
}
/** @param {CommandCtx} c @param {CommandArgs} a */
function setRhythm(c,a) {
  const s=c.s,t=tOf(c,a),tr=s.tracks[t], g=rhythm(s,a,t);
  if (!tr) return false;
  const chosen=a.keep && g ? {...g,name:a.keep.trim()} : g;
  const lock={...window.S88Lock.of(tr),rhythm:chosen};
  if(g) lock.grid=Math.max(.25,Math.min(16,g.period/g.hits.length));
  else lock.grid=1;
  const ops=[O.set(['tracks',t,'lock'],lock)];
  if(a.keep) ops.push(O.set(['rhythms'],[...s.rhythms||[],chosen]));
  if(!a.list?.length) return ops;
  const b=K.board(s,t), selected=new Set(a.list);
  const next=b.strokes.map((/** @type {ChalkMark} */ q, /** @type {number} */ i)=>{
    if(!selected.has(i)) return q;
    // Turn a sustained Arrange note into a playable horizontal mark.
    if(q.len && tr.mode!==3) {
      const [x,y,p]=K.points(q)[0];
      return {...K.stroke(0,[[x,y,p],[x+q.len,y,p]]),straight:1,lock,layer:q.layer||0};
    }
    if(q.len || q.source) return {...q,q:lock.time,lock};
    return {...q,lock,...(g && g.id!=='genre' && !q.straight && (q.m?.length ?? 0)>3 && q.k===0?{k:1}:{})};
  });
  const changed=edit(O.applyAll(s,ops),t,next,undefined,b);
  return changed && ops.concat(changed);
}
/** @param {CommandCtx} c @param {CommandArgs} a */
function lineError(c,a) {
  return onTrack(c,a) || ([a.from,a.to].every(x=>Number.isFinite(x)&&x>=0&&x<=E.songBars(c.s)*16) &&
    Math.abs(a.from-a.to)>=1/K.FINE && [a.y,a.end??a.y].every(y=>y>=0&&y<=12700) &&
    (a.v==null || a.v>=1&&a.v<=127) && (a.index==null || strokesOf(c,a)[a.index]?.straight) ? '' : msg('chalk-bad'));
}
/** @param {CommandCtx} c @param {CommandArgs} a */
function drawLine(c,a) {
  const t=tOf(c,a),tr=c.s.tracks[t],b=K.board(c.s,t),old=b.strokes[a.index];
  if (!tr) return false;
  const v=a.v??old?.m[2]??92, drum=tr.mode===3;
  const contour=drum && (old?old.lock?.rhythm:K.brush(c.s,t))?.id==='genre';
  const y=drum&&!contour?Math.min(M.padsOf(tr)-1,Math.floor(a.y/100))*100+50:a.y;
  const end=drum&&!contour||Math.abs((a.end??y)-y)<45?y:a.end;
  const pts=[[a.from,y,v],[a.to,end,v]].sort((/** @type {number[]} */ p, /** @type {number[]} */ q)=>(p[0] ?? 0)-(q[0] ?? 0));
  const mark={...K.stroke(0,pts),straight:1,lock:old?.lock||window.S88Lock.of(tr)};
  return addMarks(c.s,t,[mark],a.index);
}
// ---------------------------------------------------------------- heard, in place of what the patterns have
let madeOf = /** @type {any} */ (null);
/** the song with a chalk of KIND that it has not got yet, the last of its tracks */
const withNew = (/** @type {string} */ kind) => {
  if (madeOf?.s !== M.song || madeOf.kind !== kind) madeOf = { s: M.song, kind, is: C.can('chalk.new', { kind }) ? O.applyAll(M.song, /** @type {any} */ (C.get('chalk.new')).run({ ...C.ctx(), s: M.song }, { kind })) : M.song };
  return madeOf.is;
};
const hearing = (/** @type {any} */ { kind, paper }) => {
  let last = /** @type {any} */ (null);
  return (/** @type {any} */ song) => {
    const of = kind ? withNew(kind) : song;
    if (last?.of !== of) last = { of, is: K.played(paper ? A.hand.tried(of, paper) : of) };
    return last.is;
  };
};
/** @param {any} c @param {any} a */
const hearError=(c,a)=>A.audition.recording()&&!A.audition.holds('chalk')?msg('chalk-hear-take'):a.kind&&!Object.hasOwn(BOX,a.kind)?boxError(c,a)
  :a.paper&&!C.when('hand.hear',a.paper)?C.whyNot('hand.hear',a.paper):'';
C.defs('chalk', [
  { id:'chalk.hear', args:{on:'bool?',kind:'str?',paper:'obj?'}, writes:[], icon, goes:true,
    label:()=>msg('chalk-hear'), tip:()=>msg('chalk-hear-tip'), examples:[{say:'hear what is drawn on the canvas',args:{}}],
    when:(c,a)=>a.on===false||!hearError(c,a), whyNot:hearError, gen:()=>({on:false}),
    run(c,a) {
      if (a.on===false) { A.audition.hold('chalk'); return null; }
      const tr=c.s.tracks[0], p=tr.cur??0;
      A.audition.hold('chalk',{ t:0, p, pat:tr.patterns[p], stays:true, always:true, play:hearing(a), exportSong:K.played });
      return null;
    } },
  { id:'chalk.line', args:{t:'int?',from:'num',to:'num',y:'num',end:'num?',v:'int?',index:'int?'}, writes:WRITES, icon,
    label:()=>msg('sheet-straight'), tip:()=>msg('chalk-line-tip'), when:(c,a)=>!lineError(c,a), whyNot:lineError,
    gen:()=>({from:0,to:8,y:6000}),run:drawLine },
  { id:'chalk.rhythm', args:{t:'int?',id:'str?',k:'int?',n:'int?',turn:'int?',source:'int?',clip:'int?',saved:'int?',hits:'list?',period:'num?',keep:'str?',list:'list?'},
    writes:[...WRITES,'rhythms'], icon, label:()=>msg('lock-rhythm'), tip:()=>msg('chalk-rhythm-tip'),
    when:(c,a)=>!rhythmError(c,a), whyNot:rhythmError, gen:()=>({id:'1/4'}),run:setRhythm },
  { id:'chalk.layer', args:{ t:'int?', layer:'int?', add:'bool?', mono:'bool?', hide:'bool?', mute:'bool?' }, writes:['tracks'], icon,
    label:()=>msg('chalk-layer'), tip:()=>msg('chalk-layer-tip'), when:(c,a)=>!layerError(c,a), whyNot:layerError,
    gen:()=>({add:true}),
    run(c,a) {
      const t=tOf(c,a), ink=inkOf(c.s.tracks[t]), layers=K.board(c.s,t).layers.slice();
      const active=a.add?layers.length:a.layer??ink.active??0;
      const q={...layers[active]};
      for (const key of ['mono','hide','mute']) if (a[key]!=null) q[key]=+a[key];
      layers[active]=q;
      return [set(t,{...ink,active,layers})];
    } },
  { id: 'chalk.new', args: { kind: 'str', name: 'str?', lock: 'str?' }, writes: ['tracks', 'scenes.*.pats'], icon,
    label: () => msg('chalk-new'), tip: () => msg('chalk-new-tip'), when: (c, a) => !boxError(c, a), whyNot: boxError,
    next: (c, a) => [{ command: 'chalk.draw', args: { t: c.s.tracks.length - 1, strokes: [{ k: a.kind === 'drums' ? 1 : 0, m: a.kind === 'drums' ? [0, 50, 100] : [0, 6200, 92, 384, 6500, 92] }] }, why: 'Draw your first stroke or dot on the new Canvas track' }],
    gen: (c, r) => ({ kind: Object.keys(BOX)[Math.floor(r() * Object.keys(BOX).length)] }),
    run(c, a) {
      const q = BOX[a.kind], names = new Set(c.s.tracks.map(tr => tr.name));
      let as = a.name || name(a.kind); for (let n = 2; names.has(as); ++n) as = (a.name || name(a.kind)) + ' ' + n;
      const sound = instrument(a.kind);
      const to = q.to && (a.lock ? A.lock.made(c.s, a.lock) : { to: q.to });
      return E.addTrack(c.s, { name: as.slice(0, 24), mode: q.mode, follow: 'OFF', ...sound, chalk: { ...(a.kind==='chords'?{layers:[{mono:0}]}:{}), how: q.how, hide: 0, strokes: [], put: [], lines: [] }, lock: { to: 'semi', ...to, pull: q.pull ?? 100, grid: 1, time: q.mode === 3 ? 100 : 30 } });
    } },
  { id: 'chalk.draw', args: { strokes: 'list', t: 'int?' }, writes: WRITES, icon,
    label: () => msg('chalk-draw'), tip: () => msg('chalk-draw-tip'), when: (c, a) => !drawError(c, a), whyNot: drawError,
    next: (c, a) => {
      const t = tOf(c, a), drum = c.s.tracks[t]?.mode === 3;
      const grid=K.brush(c.s,t);
      if(grid?.id==='genre')return [{command:'chalk.rhythm',args:{t,id:'genre',turn:((grid.turn||0)+1)%64},
        why:'Vary the generated rhythm for your next line, or pass the selected marks in list'}];
      return drum
        ? [{ command: 'chalk.rhythm', args: { t, id: '1/8' }, why: 'Snap the drum dots to an eighth-note or Euclidean grid' }]
        : [{ command: 'chalk.straighten', args: { t, value: 75 }, why: 'Quantize pitch drift toward scale lines' }, { command: 'chalk.slice', args: { t, grid: 4 }, why: 'Slice the stroke into beat-aligned notes' }];
    },
    gen: (c, r) => ({ strokes: [tick(r)] }),
    run(c,a) { return addMarks(c.s,tOf(c,a),a.strokes); } },
  { id: 'chalk.rub', args: { path: 'list', wide: 'num', high: 'num', whole: 'bool?', all: 'bool?', t: 'int?' }, writes: WRITES, icon: 'eraser', needs: needsInk,
    label: () => msg('chalk-rub'), tip: () => msg('chalk-rub-tip'),
    when: (c, a) => !rubError(c, a), whyNot: rubError,
    gen: (c, r) => ({ path: [[r() * 32, 5000 + r() * 2000]], wide: 1, high: 200 }),
    run(c, a) {
      const plan=rubPlan(c.s,{...a,t:tOf(c,a)});
      if (interactive.has(a)) return finishRub(c.s,plan);
      let step;
      do { step=plan.next(); } while (!step.done);
      return step.value;
    } },
  { id: 'chalk.remove', args: { list: 'list?', from: 'num?', to: 'num?', pad: 'int?', all: 'bool?', t: 'int?' }, writes: WRITES, icon: 'trash', needs: needsInk,
    label: () => msg('chalk-remove'), tip: () => msg('chalk-remove-tip'), when: (c, a) => !removeError(c, a), whyNot: removeError, gen: () => ({}),
    run(c, a) {
      if (a.all) {
        const ts = K.drawn(c.s).filter(t => K.of(c.s.tracks[t]).strokes.length);
        const all = c.s.tracks.map((/** @type {Track} */ _, /** @type {number} */ t) => t);
        return clearNotes(c.s, all, ts.map(t => erased(t,inkOf(c.s.tracks[t]),[])));
      }
      const t = tOf(c, a), tr = c.s.tracks[t], ink = inkOf(tr);
      if (a.from != null && a.to != null) {
        const b=K.board(c.s,t);
        const left=b.list.flatMap(r=>b.layers[r.q.layer||0]?.hide?[r.q]:K.clearRange([r.q],a.from,a.to,tr.mode===3,[r]));
        return edit(c.s,t,left);
      }
      if (a.pad != null) {
        const left = K.clearPad(ink.strokes, a.pad, K.all(c.s, t));
        const same = left.length === ink.strokes.length && left.every((q, i) => q === ink.strokes[i]);
        return clearNotes(c.s, [t], same ? [] : withSync(c.s, [t], [erased(t,ink,left)]), a.pad);
      }
      if (a.list) { const dead=new Set(a.list); return edit(c.s,t,strokesOf(c,a).filter((_,i)=>!dead.has(i))); }
      return clearNotes(c.s, [t], ink.strokes.length ? [erased(t,ink,[])] : []);
    } },
  { id: 'chalk.paste', args: { strokes: 'list', at: 'num?', up: 'num?', t: 'int?' }, writes: WRITES, icon: 'dup', needs: needsInk,
    label: () => msg('chalk-paste'), tip: () => msg('chalk-paste-tip'),
    when: (c, a) => !pasteError(c, a), whyNot: pasteError,
    gen: (c, r) => ({ strokes: [tick(r)], at: Math.floor(r() * 32) }),
    run(c, a) {
      const t = tOf(c, a), b = K.box(a.strokes), by = a.at != null ? a.at - b.x0 / K.FINE : 0;
      const made = K.change(a.strokes.map(({sid,...q}) => q), { by, up: a.up || 0 });
      return addMarks(c.s,t,made);
    } },
  { id: 'chalk.change', args: { list: 'list?', by: 'num?', up: 'num?', wide: 'num?', flip: 'bool?', back: 'bool?', copy: 'bool?', t: 'int?' }, writes: WRITES, icon: 'hand', needs: needsInk,
    label: (c, a) => msg(a.copy ? 'chalk-copy' : 'chalk-change'), tip: () => msg('chalk-change-tip'),
    when: (c, a) => !picked(c, a) && (a.wide == null || (a.wide > 0 && a.wide <= 64)) && !(a.copy && tooMany(strokesOf(c, a).concat(a.list ? a.list.map(i => strokesOf(c, a)[i]) : strokesOf(c, a)))),
    whyNot: (c, a) => picked(c, a) || (a.copy && tooMany(strokesOf(c, a).concat(strokesOf(c, a)))) || msg('hand-bad-value', { low: 0, high: 64 }),
    gen: (c, r) => ({ by: Math.floor(r() * 16), up: Math.floor(r() * 12) * 100, copy: r() < .5 }),
    run(c, a) {
      const t=tOf(c,a), old=strokesOf(c,a), list=a.list||old.map((_,i)=>i);
      const made=K.change(list.map(i=>old[i]),a);
      if (a.copy) return edit(c.s,t,old.concat(made.map(({sid,...q})=>q)));
      const next=old.slice();
      list.forEach((i,j)=>next[i]=made[j]);
      return edit(c.s,t,next);
    } },
  { id: 'chalk.straighten', args: { value: 'num', list: 'list?', t: 'int?' }, writes: WRITES, icon: 'scale', needs: needsInk,
    label: () => msg('chalk-straighten'), tip: () => msg('chalk-straighten-tip'), when: (c, a) => !picked(c, a) && a.value >= 0 && a.value <= 100, whyNot: (c, a) => picked(c, a) || msg('hand-bad-value', { low: 0, high: 100 }),
    gen: (c, r) => ({ value: Math.floor(r() * 101) }),
    run(c,a) {
      const selected=a.list && new Set(a.list);
      return edit(c.s,tOf(c,a),strokesOf(c,a).map((q,i)=>selected && !selected.has(i)?q:{...q,q:a.value}));
    } },
  { id: 'chalk.slice', args: { list: 'list?', cut: 'list?', grid: 'num?', triplets: 'bool?', to: 'str?', t: 'int?' }, writes: WRITES, icon: 'noteCut', needs: needsLine,
    label: () => msg('chalk-slice'), tip: () => msg('chalk-slice-tip'),
    when: (c, a) => !picked(c, a) && !needsLine(c, a) && (a.grid == null || (Number.isFinite(a.grid) && a.grid > 0 && a.grid <= 16)),
    whyNot: (c, a) => picked(c, a) || (needsLine(c, a) ? msg('chalk-none-line') : msg('chalk-bad')),
    gen: () => ({}),
    run(c, a) {
      const t = tOf(c, a), ink = {...inkOf(c.s.tracks[t]),strokes:strokesOf(c,a)}, readAll = K.board(c.s,t).list;
      const targets = a.cut?.length >= 2
        ? readAll.filter(r => !r.q.sid && K.crosses(r, a.cut)).map(r => r.i)
        : (a.list || ink.strokes.map((_, i) => i));
      if (!targets.length) return [];
      const selected=new Set(targets);
      const lines = (ink.lines || []).slice();
      const parked = c.s.tracks[t].patterns.flatMap(p => p.chalk?.lines || []);
      let nextId = Math.max(0, ...parked.map(l => l.id), ...lines.map(l => l.id),
        ink.strokes.reduce((id,q)=>Math.max(id,q.sid||0),0)) + 1;
      const out = [];
      let changed = false, error = '', count = 0;
      ink.strokes.forEach((q, i) => {
        if (!selected.has(i)) { out.push(q); return; }
        const pieces = K.sliceStroke(c.s, t, q, { grid: a.grid, triplets: !!a.triplets, to: a.to });
        if (pieces?.why) { error = pieces.why; return; }
        if (!pieces || !pieces.length) { out.push(q); return; }
        count += pieces.length;
        if (count > 256 || lines.length >= 256) { error = msg('chalk-slice-limit'); return; }
        const sid = nextId++;
        const {source,...orig}=q;
        lines.push({ id: sid, orig: O.clone(orig) });
        for (const piece of pieces) out.push({ ...piece, sid,layer:q.layer||0 });
        changed = true;
      });
      if (error) { window.S88Host.say(whyNot = error); return false; }
      if (!changed) return [];
      const over = tooMany(out);
      if (over) { window.S88Host.say(whyNot = over); return false; }
      return edit(c.s,t,out,lines);
    } },
  { id: 'chalk.unslice', args: { id: 'int?', list: 'list?', t: 'int?' }, writes: WRITES, icon: 'undo', needs: (c, a) => (inkOf(c.s.tracks[tOf(c, a || {})]).lines || []).length ? null : needsLine(c, a) || ['chalk.slice', { t: tOf(c, a || {}) }],
    label: () => msg('chalk-unslice'), tip: () => msg('chalk-unslice-tip'),
    when: (c, a) => !onTrack(c, a) && (inkOf(c.s.tracks[tOf(c, a)]).lines || []).length > 0,
    whyNot: (c, a) => onTrack(c, a) || msg((inkOf(c.s.tracks[tOf(c, a)]).strokes || []).length ? 'chalk-none-cut' : 'chalk-none'),
    gen: () => null,
    run(c, a) {
      const t = tOf(c, a), ink = inkOf(c.s.tracks[t]), lines = (ink.lines || []).slice();
      if (!lines.length) return [];
      const ids = new Set();
      if (a.id != null) ids.add(a.id);
      else if (a.list?.length) {
        for (const i of a.list) { const sid = ink.strokes[i]?.sid; if (sid) ids.add(sid); }
      }
      if (!ids.size) ids.add(lines.at(-1).id);
      const byId = new Map(lines.map(x => [x.id, x.orig]));
      const out = [], restored = new Set();
      for (const q of ink.strokes) {
        if (q.sid && ids.has(q.sid) && byId.has(q.sid)) {
          if (!restored.has(q.sid)) { out.push(O.clone(byId.get(q.sid))); restored.add(q.sid); }
          continue;
        }
        out.push(q);
      }
      if (!restored.size) return [];
      const keptLines = lines.filter(x => !restored.has(x.id));
      return withSync(c.s, [t], [set(t, { ...ink, strokes: out, lines: keptLines })]);
    } },
  { id: 'chalk.noteLocal', args: { at:'num', n:'int', t:'int?' }, writes: WRITES, icon:'dup',
    label: () => msg('chalk-local'), tip: () => msg('chalk-local-tip'),
    when: (c,a) => !onTrack(c,a) && !!findPatternNote(c.s,tOf(c,a),a.at,a.n),
    whyNot: (c,a) => onTrack(c,a) || msg('chalk-none'),
    gen: () => null,
    run(c,a) {
      const t = tOf(c,a), hit = findPatternNote(c.s,t,a.at,a.n);
      const q = Cells.local(c.s,t,hit.part,hit.h.at);
      if (q.ops?.length) return q.ops;
      window.S88Host.say(whyNot = q.why || msg('chalk-pattern-full'));
      return false;
    } },
  { id: 'chalk.noteMove', args: { at: 'num', n: 'int', by: 'num?', up: 'int?', len: 'num?', t: 'int?' }, writes: WRITES, icon: 'hand',
    label: () => msg('chalk-move-note'), tip: () => msg('chalk-move-note-tip'),
    when: (c, a) => !onTrack(c, a) && (!!findPatternNote(c.s, tOf(c, a), a.at, a.n) || findStrokeNote(c.s, tOf(c, a), a.at, a.n) >= 0),
    whyNot: (c, a) => onTrack(c, a) || msg('chalk-none'),
    gen: () => null,
    run(c, a) {
      const t = tOf(c, a), tr = c.s.tracks[t], hit = findPatternNote(c.s, t, a.at, a.n);
      if (!hit) {
        const si = findStrokeNote(c.s, t, a.at, a.n);
        if (si < 0) return [];
        const ink = inkOf(tr);
        const moved = K.change([ink.strokes[si]], { by: a.by || 0, up: (a.up || 0) * 100 })[0];
        return withSync(c.s, [t], [erased(t,ink,ink.strokes.map((q,i) => i === si ? moved : q))]);
      }
      const { pat, idx, div } = hit, orig = pat.notes[idx];
      const to = destination(c.s,t,hit,a.by || 0);
      if (!to) {
        window.S88Host.say(whyNot = msg('chalk-pattern-next'));
        return false;
      }
      const old=strokesOf(c,a), i=old.findIndex(q=>q.source?.step===hit.h.at && q.source.note===orig);
      if (i<0) return [];
      const next=old.slice(), q=old[i];
      const y=Math.max(0,Math.min(tr.mode===3?M.padsOf(tr)*100-50:12700,q.m[1]+100*(a.up||0)));
      // Keep the attack on the last step of the destination loop.
      // The writer unfolds it to a longer pattern after the move.
      const at=Math.max(0,a.at+(a.by||0));
      const lastStep=Math.round(at/div-to.step)+to.pat.len-1;
      next[i]={...q,source:{...q.source,lastStep},...K.exactHit(at,y,q.m[2],
        Math.min(256*div,Math.max(.05,a.len??q.len)),tr.mode===3)};
      return edit(c.s,t,next);
    } },
  { id: 'chalk.noteRemove', args: { at: 'num', n: 'int', t: 'int?' }, writes: WRITES, icon: 'trash',
    label: () => msg('chalk-remove-note'), tip: () => msg('chalk-remove-note-tip'),
    when: (c, a) => !onTrack(c, a) && (!!findPatternNote(c.s, tOf(c, a), a.at, a.n) || findStrokeNote(c.s, tOf(c, a), a.at, a.n) >= 0),
    whyNot: (c, a) => onTrack(c, a) || msg('chalk-none'),
    gen: () => null,
    run(c, a) {
      const t = tOf(c, a), hit = findPatternNote(c.s, t, a.at, a.n);
      if (!hit) {
        const si = findStrokeNote(c.s, t, a.at, a.n);
        if (si < 0) return [];
        const ink = inkOf(c.s.tracks[t]);
        return withSync(c.s, [t], [erased(t,ink,ink.strokes.filter((_,i) => i !== si))]);
      }
      return edit(c.s,t,strokesOf(c,a).filter(q=>q.source?.step!==hit.h.at || q.source.note!==hit.h.note));
    } },
  { id: 'chalk.set', args: { how: 'str?', hide: 'bool?', t: 'int?' }, writes: WRITES, icon,
    label: () => msg('chalk-set'), tip: () => msg('chalk-set-tip'), when: (c, a) => !onTrack(c, a) && (a.how == null || ['slide', 'keys'].includes(a.how)), whyNot: (c, a) => onTrack(c, a) || msg('chalk-bad'),
    gen: (c, r) => ({ how: r() < .5 ? 'slide' : 'keys' }),
    run(c, a) {
      const t = tOf(c, a), ink = inkOf(c.s.tracks[t]);
      const next={...ink};
      if (a.hide!=null) next.hide=+a.hide;
      if (!a.how) return [set(t,next)];
      next.how=a.how;
      next.strokes=ink.strokes.map(q=>({...q}));
      return withSync(c.s,[t],[set(t,next)]);
    } },
]);

Object.assign(A, { chalk: { kick, sources, capture, rhythm, erase, mono, BOX: Object.keys(BOX), instrument, name, howOf, inkOf, clip: null, withNew, why: () => whyNot, ready: () => Promise.all(['patches', 'kits'].map(k => L.presetsReady(k))) } });
C.hints('chalk', c => {
  const t = c.t, tr = c.s.tracks[t];
  if (!tr || tr.mode === 4) return [];
  // A pair of hands sharing a sound already has its own score suggestions.
  if (!tr.chalk && ((tr.playsInto ?? -1) >= 0 || c.s.tracks.some(other => other.playsInto === t))) return [];
  const strokes = K.board(c.s, t).strokes;
  if (!strokes.length) return [{ command: 'chalk.new', args: { kind: 'melody' }, why: 'Open a melodic Canvas chalk board to sketch strokes' }];
  return tr.mode === 3
    ? [{ command: 'chalk.rhythm', args: { t, id: '1/8' }, why: 'Snap the Canvas drum dots to a rhythmic grid' }]
    : [{ command: 'chalk.change', args: { t, by: 4, up: 200 }, why: 'Transpose or shift the drawn Canvas stroke' }, { command: 'chalk.set', args: { t, how: inkOf(tr).how === 'slide' ? 'keys' : 'slide' }, why: 'Compare sliding pitch vs stepped keyboard pitch' }];
});
})();
