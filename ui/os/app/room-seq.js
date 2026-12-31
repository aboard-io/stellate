// A sequencer owns a place on the floor. The track owns every note.
(function (/** @type {any} */ W) {
'use strict';
const { S88Tabletop:T, S88:M, S88C:C, S88Ops:O, S88Edits:E, S88App:A } = W;
const H = T.stands, msg = (/** @type {string} */ id) => W.S88L10n.t('seq-' + id);
const slot = (/** @type {TableState} */ q, /** @type {number | string} */ x) => typeof x === 'string' ? T.slotFor(q,x) : x;
const track = (/** @type {Song} */ s, /** @type {number} */ k) => H.at(s,k)[0];
const kit = (/** @type {{ kind?: string }} */ o) => o.kind === 'drumgrid';
const has = (/** @type {TableState} */ q, /** @type {number} */ t) => q.things.some((/** @type {{ seq?: { track?: number } }} */ o) => o.seq?.track === t);
const leads = (/** @type {{ cables?: unknown[][] } | null | undefined} */ q) => q?.cables || [];
const fits = (/** @type {Song} */ s, /** @type {{ kind?: string }} */ o, /** @type {number} */ t) => !!s.tracks[t] && kit(o) === (s.tracks[t].mode === 3);
const matches = (/** @type {Song} */ s, /** @type {{ kind?: string }} */ o, /** @type {number} */ t) => fits(s,o,t) && !H.cannot(s,t);

/** @param {Song} s @param {TableState} q @param {number} from @param {number} to */
function destination(s,q,from,to) {
  const o = T.at(q,from), t = track(s,to);
  return o?.seq && T.at(q,to) && fits(s,o,t) &&
    (s.tracks[t]?.freeze || !H.cannot(s,t)) ? t : -1;
}
/** @param {Song} s @param {TableState} q @param {number} slot */
function outputsOf(s,q,slot) {
  let outputs = 0;
  for (const [from,,to,,kind] of leads(q)) if (from===slot && kind==='note') {
    const t = destination(s,q,from,to);
    if (t>=0) outputs |= 1 << t;
  }
  return outputs;
}

/** @param {Song} s @param {TableState} q @param {unknown[]} row */
function whyNotPlug(s,q,row) {
  const [from,,to,,kind] = row, o = T.at(q,from), t = track(s,to);
  const error = T.cableError((/** @type {number} */ k) => T.at(q,k),leads(q),row);
  if (error) return msg(error);
  if (kind === 'clock') return '';
  if (t == null) return msg('input');
  return H.cannot(s,t) || (!matches(s,o,t) ? msg('mode') : '');
}
/** @param {Song} s @param {TableState} q @param {unknown[]} row */
function plug(s,q,row) {
  const [from,port,to,,kind] = row;
  const cables = leads(q).filter(c => kind !== 'clock' || c[4] !== kind || c[2] !== to ||
    (c[0] === from && c[1] === port));
  const why = whyNotPlug(s,{...q,cables},row);
  if (why) return { why };
  let ops = [];
  if (kind === 'note') {
    const o = T.at(q,from);
    if (o.seq.track < 0) {
      let t = track(s,to);
      if (has(q,t)) {
        if (s.tracks.length >= A.maxTracks()) return { why:W.S88L10n.t('tabletop-why-tracks') };
        t = s.tracks.length;
        o.seq.auto = true;
        ops = E.addTrack(s,{ name:T.kind(o.kind).title, mode:kit(o)?3:0, patterns:[E.newPattern('A',16)] });
      }
      o.seq.track = t;
    }
    // Remember a vacated socket until its controller leaves the room.
    const dest = T.at(q,to);
    dest.patched = [...(dest.patched || []),from];
  }
  const next = T.state({...q,cables:[...cables,row]},T.loop(s));
  return {next,ops};
}
// Print one traversal into a new pattern only on explicit request. The machine
// still edits the original. The destination uses its own division and clock.
function print(s,q,o,t) {
  const src = s.tracks[o.seq.track], dst = s.tracks[t];
  if (!src || !matches(s,o,t)) return {why:msg('mode')};
  const k = A.playing() ? A.sectionAtBar(M.heardSteps()/16) : A.U.arrange.at ?? 0;
  const index = E.sceneOf(s,k)?.pats[o.seq.track] ?? -1;
  // While stopped, a resting scene still lets the editor print the selected pattern.
  const p = src.patterns[index >= 0 || A.playing() ? index : src.cur];
  if (!p) return {why:'This section rests'};
  const target = q.things.find(m=>m.seq?.track===t);
  const rate = clock(s,q,o).period / (target ? clock(s,q,target).period : M._internal.DIV_STEPS[dst.div]);
  const {len,notes} = traversal(s,o,p,rate);
  if (len>256 || dst.patterns.length>=E.PATTERNS_MAX) return {why:msg('print-full')};
  const pattern = {...E.newPattern(E.nextPatternName(dst),len),notes};
  return {ops:[O.insert(['tracks',t,'patterns'],dst.patterns.length,pattern)]};
}
function traversal(s,o,p,rate,/** @type {number|null} */ sweep=null) {
  const {track,start,end} = o.seq;
  // Printing takes the whole pendulum cycle. A performed pass is one sweep.
  const dir = o.seq.dir===2 && sweep!=null ? sweep%2 : o.seq.dir;
  const full = end >= p.len;
  if (o.transform) {
    const index = s.tracks[track].patterns.indexOf(p);
    p = A.transforms.project(s, track, index, p, o.transform);
  }
  const lo = Math.min(start,p.len-1), n = (full ? p.len : Math.min(end,p.len))-lo;
  const length = dir===2 ? n*2 : n, len = Math.ceil(rate*length);
  const notes = [];
  for (let i=0;i<length;i++) {
    const k = dir===3 ? W.S88Automata.hash32(s.seed,track,(sweep??0)*n+i,317)%n :
      dir===1 || i>=n ? n-1-i%n : i;
    for (const note of p.notes) {
      const pad = kit(o) && p.padSteps?.[note.n];
      if (note.s!==(pad ? (lo+k)%pad : lo+k)) continue;
      const at = (i + (note.o || 0)/100)*rate;
      const step = Math.max(0,Math.min(len-1,Math.round(at)));
      const offset = Math.max(-50,Math.min(50,Math.round((at-step)*100)));
      notes.push({...note,s:step,l:Math.max(.01,Math.min(256,note.l*rate)),o:offset});
    }
  }
  return {len,notes,period:rate*length};
}
function change(s,id,a) {
  let q = H.read(s);
  const no = {why:msg('ports')};
  if (id === 'add') {
    if (!T.seqKinds.includes(a.kind)) return no;
    if (!q && s.tracks.length >= A.maxTracks()) return {why:W.S88L10n.t('tabletop-why-tracks')};
    if (a.track != null && (!matches(s,a,a.track) || q && has(q,a.track))) return {why:msg('mode')};
    const placed = H.stood(q,a.kind,a,{seq:{track:a.track}});
    if (placed.why || a.to == null) return placed;
    q = placed.next;
    return plug(s,q,[placed.slot,0,slot(q,a.to),0,'note']);
  }
  if (!q) return no;
  const from = slot(q,a.from), to = slot(q,a.to);
  if (id === 'unplug') {
    const cables = leads(q).slice();
    const i = a.cable ?? cables.findIndex(c => c[0] === from && c[2] === to && (!a.kind || c[4] === a.kind));
    if (!cables[i]) return no;
    cables.splice(i,1);
    return { next:T.state({...q,cables},T.loop(s)) };
  }
  if (id === 'plug') {
    if (a.instead != null) {
      if (!leads(q)[a.instead]) return no;
      q.cables.splice(a.instead,1);
    }
    return plug(s,q,[from,a.fromPort ?? 0,to,a.toPort ?? 0,a.kind || 'note']);
  }
  const o = T.at(q,slot(q,a.slot));
  if (!o?.seq) return no;
  if (id === 'print') return print(s,q,o,a.t ?? o.seq.track);
  let ops = [];
  if (id === 'track') {
    delete o.seq.auto;
    if (a.fresh) {
      if (s.tracks.length >= A.maxTracks()) return {why:W.S88L10n.t('tabletop-why-tracks')};
      ops = E.addTrack(s,{name:T.kind(o.kind).title,mode:kit(o)?3:0,patterns:[E.newPattern('A',16)]});
      o.seq.track = s.tracks.length;
    } else {
      if (a.track != null && (!matches(s,o,a.track) || has(q,a.track))) return {why:msg('mode')};
      o.seq.track = a.track ?? -1;
      if (o.seq.track < 0) q.cables = leads(q).filter(c => c[0] !== o.slot || c[4] === 'clock');
    }
  } else {
    const limits = T.seqLimits[a.key];
    if (!Array.isArray(limits) || !Number.isInteger(a.value) || a.value < limits[0] || a.value > limits[1]) return no;
    o.seq[a.key] = a.value;
    if (o.seq.end <= o.seq.start) return no;
  }
  return {next:T.state(q,T.loop(s)),ops};
}
/** @typedef {TableThing & {seq: {track:number, dir:number}}} Sequencer */
/** @param {string} id @param {CommandCtx} c @param {() => number} r */
function seqGen(id,c,r) {
  const s = c.s, q = H.read(s);
  /** @template T @param {T[]} xs */
  const pick = xs => xs[Math.floor(r()*xs.length)];
  const free = (/** @type {Sequencer} */ o) => s.tracks.map((_,t)=>t).filter(t=>matches(s,o,t) && !has(q,t));
  if (id === 'add') {
    const track = pick(s.tracks.map((_,t)=>t).filter(t=>!H.cannot(s,t) && !(q && has(q,t))));
    const kind = track != null && s.tracks[track]?.mode === 3 ? 'drumgrid' : 'stepseq';
    return track == null ? {kind} : {kind,track};
  }
  if (!q) return null;
  /** @type {Sequencer[]} */
  const seqs = q.things.filter((/** @type {TableThing} */ o) => !!o.seq);
  if (id === 'unplug') return leads(q).length ? {cable:Math.floor(r()*leads(q).length)} : null;
  if (id === 'plug') {
    for (const o of seqs) for (const dest of q.things) {
      if (dest.slot === o.slot || destination(s,q,o.slot,dest.slot)<0) continue;
      const a = {from:o.slot,to:dest.slot,kind:'note'};
      if (!change(s,id,a).why) return a;
    }
    return null;
  }
  if (id === 'print') {
    for (const o of seqs) {
      if (!s.tracks[o.seq.track]) continue;
      for (const t of [o.seq.track,...free(o)])
        if (!print(s,q,o,t).why) return {slot:o.slot,t};
    }
    return null;
  }
  const o = pick(seqs);
  if (!o) return null;
  if (id === 'set') return {slot:o.slot,key:'dir',value:(o.seq.dir+1+Math.floor(r()*3))%4};
  if (id === 'track') {
    const track = pick(free(o));
    if (track != null) return {slot:o.slot,track};
    if (s.tracks.length < A.maxTracks()) return {slot:o.slot,fresh:true};
  }
  return null;
}
/** @param {string} id @param {CommandCtx} c */
function seqNeeds(id,c) {
  const q = H.read(c.s);
  if (id === 'add' || seqGen(id,c,()=>0)) return null;
  const source = q?.things.find((/** @type {TableThing} */ o)=>o.seq);
  if (!source) {
    const args = seqGen('add',c,()=>0);
    return args ? ['seq.add',args] : null;
  }
  if (id === 'unplug' && !leads(q).length) {
    const args = seqGen('plug',c,()=>0);
    if (args) return ['seq.plug',args];
  }
  if (id === 'plug' || id === 'unplug') {
    const t = c.s.tracks.findIndex((_,i)=>matches(c.s,source,i) && C.can('stand.put',{t:i,kind:'speaker'}));
    return t < 0 ? null : ['stand.put',{t,kind:'speaker'}];
  }
  if (id === 'print') {
    const args = seqGen('track',c,()=>0);
    if (args) return ['seq.track',args];
  }
  return null;
}
/** @param {string} id @param {Record<string,string>} args @returns {CommandSpec} */
function command(id,args) {
  const check = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => change(c.s,id,a);
  return {id:'seq.'+id,args,writes:['tracks','scenes'],icon:'steps',
    label:()=>msg(id),tip:()=>msg(id+'-tip'),
    when:(c,a)=>!check(c,a).why,whyNot:(c,a)=>check(c,a).why || '',
    gen:(c,r)=>seqGen(id,c,r), needs:c=>seqNeeds(id,c),
    run(c,a) {
      const {next,ops=[]} = check(c,a);
      return next ? [...ops,...H.kept(c.s,next)] : ops;
    }};
}
const end = 'int|str', pair = {from:end,to:end,kind:'str?'};
C.defs('seq',[
  command('add',{kind:'str',track:'int?',to:end+'?',x:'num?',y:'num?',turn:'num?'}),
  command('plug',{...pair,fromPort:'int?',toPort:'int?',instead:'int?'}),
  command('unplug',{...pair,from:end+'?',to:end+'?',cable:'int?'}),
  command('track',{slot:end,track:'int?',fresh:'bool?'}),
  command('print',{slot:end,t:'int?'}),
  command('set',{slot:end,key:'str',value:'int'})
]);

function seat(s,q) {
  for (const o of q.things) {
    if (q.things.length >= T.MOST) break;
    const t = track(s,o.slot);
    if (t == null || has(q,t) || o.patched || H.cannot(s,t)) continue;
    if (o.kind !== 'synth' && s.tracks[t].mode !== 3) continue;
    const kind = s.tracks[t].mode === 3 ? 'drumgrid' : 'stepseq';
    const p = H.stood(q,kind,{x:o.x+8,y:o.y+T.sizeOf(o)[1]/2+37},{seq:{track:t,follow:true}});
    if (p.next) q = plug(s,p.next,[p.slot,0,o.slot,0,'note']).next || q;
  }
  return q;
}
// Resolve a chain once per edit, before the existing sample scheduler. The six
// step-gear sockets follow the actual train, including a jam or a loose gear.
function clock(s,q,o,port=0) {
  if (!o.seq) {
    const train = T.trains(q)[o.slot], drive = T.at(q,train.root);
    if (!train.ratio || drive.kind !== 'mainspring') return {stop:1,period:1};
    const dial = k => T.meant(T.dial(T.kind(drive.kind),k),T.value(drive,k));
    const rate = dial('CLOCK') === 1 ? s.bpm/dial('SPEED') : 1;
    return { period:rate/(train.ratio*T.rims(o)[port].k), swing:dial('BEAT')/100, stop:+(dial('CLOCK') === 2) };
  }
  const parent = leads(q).find(c => c[2] === o.slot && c[4] === 'clock');
  const tr = s.tracks[o.seq.track];
  const base = parent ? clock(s,q,T.at(q,parent[0]),parent[1]) : {period:M._internal.DIV_STEPS[tr?.div ?? 1]};
  return {...base,period:Math.min(256,Math.max(.5,base.period*o.seq.divDen/o.seq.divNum))};
}
/** @param {Song} s @param {Track[]} tracks @param {TableState} q */
function transformPatterns(s,tracks,q) {
  for (const o of q.things) {
    if (!o.transform) continue;
    const seqTrack = o.seq && typeof o.seq === 'object' && 'track' in o.seq && typeof o.seq.track === 'number' ? o.seq.track : undefined;
    const t = seqTrack ?? track(s, o.slot);
    const tr = tracks[t];
    if (!tr?.patterns) continue;
    const prog = o.transform;
    const patterns = tr.patterns.map((/** @type {Pattern} */ pat, /** @type {number} */ p) =>
      A.transforms.project(s, t, p, pat, prog));
    tracks[t] = { ...tr, patterns };
  }
}
function expand(s,out) {
  const raw = s.tracks.find(tr=>tr.host?.id === T.ID)?.host.state;
  if (!raw?.things?.some(o => o.seq || o.transform)) return out;
  const q = T.state(raw), tracks = out.tracks.slice();
  transformPatterns(s, tracks, q);
  for (const o of q.things) {
    const t = o.seq?.track;
    if (t == null || !matches(s,o,t)) continue;
    const outputs = outputsOf(s,q,o.slot);
    const {dir,start,end} = o.seq;
    let stop = end;
    if (o.transform) tracks[t].patterns.forEach((/** @type {Pattern} */ pat, /** @type {number} */ p) => {
      if (out.tracks[t].patterns[p].len <= end) stop = Math.max(stop, pat.len);
    });
    const roomSeq = {slot:o.slot,outputs,dir,start,end:stop,...clock(s,q,o)};
    tracks[t] = {...tracks[t],roomSeq};
    // A second, unseated track on one instrument is a hand on its keys.
    // Keep the link on the engine copy so that unplug is reversible.
    if (H.slotAt(s,t)<0 && outputs && !(outputs & (outputs-1)))
      tracks[t].playsInto = 31-Math.clz32(outputs);
  }
  for (const [from,,to,input,kind] of leads(q)) if (kind === 'mod') {
    const t = track(s,to), source = T.at(q,from).seq.track;
    if (tracks[t] && tracks[source])
      tracks[t] = {...tracks[t],roomCV:[...(tracks[t].roomCV || []),[source,input]]};
  }
  for (const o of q.things) if (o.patched) {
    const t = track(s,o.slot);
    if (tracks[t] && !tracks[t].roomSeq) tracks[t] = {...tracks[t],roomSeq:{outputs:0}};
  }
  // An unedited panel driving only its own track follows the song.
  // Enabling the cable scheduler would split every track into shorter
  // audio blocks, changing the sound of unrelated voices and effects.
  tracks.forEach((/** @type {Track & { roomSeq?: Run }} */ tr, /** @type {number} */ t) => {
    if (tr.roomSeq && followsOwn(q,t,tr,tr.roomSeq)) delete tr.roomSeq;
  });
  return {...out,tracks};
}
// Only an extra hand belongs to the box that is being taken away.
function take(s,next,ops) {
  const old = H.read(s);
  if (!old) return;
  for (const o of old.things) {
    const t = o.seq?.track;
    if (o.seq?.auto && t >= 0 && !T.at(next,o.slot) && H.slotAt(s,t)<0 && !s.tracks[t]?.host)
      ops.push(...E.removeTrack(O.applyAll(s,ops),t));
  }
}

// Resolve seats after the entire edit, including track renumbering. A pulled
// plug leaves a seated instrument silent. Losing the instrument releases its
// score once no other instrument is playing it.
A.roomSeqRule = (was,s,q) => {
  // Refuse an unplayable edit while it can still be undone as a unit.
  if (q.things.some((/** @type {TableThing} */ o) => o.transform)) {
    try {
      const tracks = M.stickyPlan(s)?.tracks || s.tracks;
      transformPatterns(s, tracks.slice(), q);
    } catch (error) {
      return { no: String(error) };
    }
  }
  const old = was?.tracks.find(tr=>tr.host?.id===T.ID)?.host.state;
  const seated = (from,to) => destination(s,q,from,to)>=0;
  const released = new Set();
  for (const o of q.things) {
    if (!(o.seq?.track>=0) || o.seq.auto || outputsOf(s,q,o.slot)) continue;
    // A machine may also be bound just for editing, without ever being patched.
    const prev = old && T.at(old,o.slot)?.seq;
    const away = H.slotAt(s,o.seq.track)<0;
    const note = c => c[0]===o.slot && c[4]==='note';
    const lost = leads(q).some(note) || leads(old).some(c=>note(c) && (away || !seated(o.slot,c[2])));
    if (lost || (away && prev && H.slotAt(was,prev.track)>=0)) released.add(o.slot);
  }
  const cables = leads(q).filter(([from,,to,,kind])=>kind==='clock' ||
    (!released.has(from) && seated(from,to)));
  let changed = released.size || cables.length!==leads(q).length;
  const things = q.things.map(o=>{
    if (released.has(o.slot)) return {...o,seq:{...o.seq,track:-1}};
    if (!o.patched) return o;
    const patched = o.patched.filter(from=>!released.has(from) && seated(from,o.slot));
    if (patched.length===o.patched.length) return o;
    changed = true;
    return {...o,patched};
  });
  return changed ? H.kept(s,T.state({...q,things,cables},T.loop(s))) : null;
};
function unplugged(s,t) {
  const q = s.tracks.find(tr=>tr.host?.id === T.ID)?.host.state;
  const k = H.slotAt(s,t);
  if (q && k < 0) {
    const source = q.things.find(o => o.seq?.track === t);
    return !!source && !outputsOf(s,q,source.slot);
  }
  return !!q && (has(q,t) || T.at(q,k)?.patched) && !leads(q).some(c => c[2] === k && c[4] === 'note');
}

// ======================================================================= Unified sequencer & noise-maker projection for Arrange and Canvas
const CLOCKWORK_SEQ = new Set(['pegwheel', 'comb', 'geneva', 'marbles', 'mallets', 'cam', 'singwheel', 'pendulum', 'quills', 'needleplate', 'mainspring', 'flywheel', 'stepgears', 'tuner']);
const PIN_WHEELS = new Set(['pegwheel', 'comb', 'geneva', 'marbles', 'mallets']);
const MELODIC_MACHINES = new Set(['comb', 'marbles', 'mallets', 'geneva', 'quills', 'singwheel', 'needleplate']);
const DIR_NAMES = ['dir-fwd', 'dir-rev', 'dir-pend', 'dir-rand'];

/** toggle a peg on any pinned Room wheel in one undo step */
C.def({
  id: 'seq.togglePin',
  args: { slot: 'int|str', step: 'int', high: 'num?' },
  writes: ['tracks'],
  icon: 'steps',
  label: () => W.S88L10n.t('seq-toggle-pin'),
  tip: () => W.S88L10n.t('seq-toggle-pin-tip'),
  when: (c, a) => {
    const q = H.read(c.s), o = q && T.at(q, slot(q, a.slot)), k = o && T.kind(o.kind);
    return !!(o && k?.pins && Number.isInteger(a.step) && a.step >= 0);
  },
  whyNot: () => msg('ports'),
  gen: (c, r) => {
    const q = H.read(c.s), o = q?.things.find(x => T.kind(x.kind)?.pins);
    return o ? { slot: o.slot, step: Math.floor(r() * 16) } : null;
  },
  run(c, a) {
    const q = H.read(c.s), sl = slot(q, a.slot), o = T.at(q, sl);
    if (!o) return [];
    const step = Math.max(0, Math.round(a.step));
    const exists = (o.pins || []).some(([p]) => Math.round(p) === step);
    const next = exists
      ? T.acts.unpin(q, { slot: sl, step }, T.loop(c.s))
      : T.acts.pin(q, { slot: sl, step, high: a.high ?? 75 }, T.loop(c.s));
    return typeof next === 'string' ? [] : H.kept(c.s, next);
  },
});

/** deterministic hits for a pinned or clockwork Room thing over one cycle */
function hitsOfThing(s, o, k) {
  const dialVal = id => { const d = T.dial(k, id); return d ? T.meant(d, T.value(o, id)) : null; };
  const steps = Math.max(4, Math.round(T.steps(o) || dialVal('COUNT') || 16));
  const scale = M.scaleSteps?.(s.scale) || [0, 2, 4, 5, 7, 9, 11];
  const rootKey = (s.key || 0) % 12;
  const oct = dialVal('OCTAVE');
  const baseMidi = oct != null ? 12 * (Math.round(oct) + 1) + rootKey : 60 + rootKey;
  if (o.kind === 'tape') return {cycleSteps:(s.tapeTable?.bars || 4)*16, hits:[]};
  if (k.roll && o.roll) {
    const roll = T.holes(o.roll);
    const hits = roll.holes.filter(([at,n]) => n > 1 && (roll.parts < 0 || at < roll.parts))
      .map(([at,n,l,v]) => ({at,n,l,v,kind:'roll'}));
    return {cycleSteps:roll.length, hits, once:!roll.again};
  }
  if (Array.isArray(o.pins) && o.pins.length) {
    const melodic = MELODIC_MACHINES.has(o.kind);
    const hits = o.pins.map(([at_, hi]) => {
      const deg = Math.floor(Math.max(0, Math.min(100, hi ?? 50)) / 100 * 12);
      const n = melodic ? Math.max(24, Math.min(108, baseMidi + Math.floor(deg / scale.length) * 12 + scale[deg % scale.length])) : 48;
      return { at: at_ % steps, n, v: Math.max(24, Math.min(127, Math.round((hi ?? 75) * 1.27))), l: melodic ? 2 : 1, kind: o.kind };
    }).sort((a, b) => a.at - b.at);
    return { cycleSteps: steps, hits };
  }
  return { cycleSteps: steps, hits: [] };
}

// The two timelines share the same traversal and reset at section edges.
function score(s,q,o) {
  const {track} = o.seq, tr = s.tracks[track], speed = clock(s,q,o);
  let at = 0;
  const cycles = new Map(), div = M._internal.DIV_STEPS[tr?.div ?? 1];
  // Project before resolving individual passes, as expand() does for playback.
  const grid = o.transform ? {...o,transform:null,seq:{...o.seq}} : o;
  const swing = (/** @type {number} */ x) => {
    if (!speed.swing) return x;
    const pair=2*speed.period, u=x-pair*Math.floor(x/pair);
    return x+(2*speed.swing-1)*Math.min(u,pair-u);
  };
  const cycleOf = (/** @type {Pattern} */ pattern, /** @type {number|null} */ sweep=null) => {
    const pass = pattern && !speed.stop && traversal(s,grid,pattern,speed.period,sweep);
    const hits = pass ? pass.notes.filter((/** @type {Note} */ n) => n.c!==4).map((/** @type {Note} */ n) => {
      const x=n.s+(n.o||0)/100, at=swing(x);
      return {...n,at,l:swing(x+(n.l??1))-at};
    }) : [];
    return {cycleSteps:pass?.period || 16,hits};
  };
  const sections = s.sections.flatMap((sec,k) => {
    const from = at;
    at += sec.bars * (sec.repeat || 1) * 16;
    const index = E.sceneOf(s,k)?.pats[track], src = tr?.patterns[index];
    const p = src && o.transform ? A.transforms.project(s,track,index,src,o.transform) : src;
    if (p && o.transform) grid.seq.end = o.seq.end>=src.len ? p.len : o.seq.end;
    // A SUB or a conditional note can leave a rest on later passes. Resolve
    // those passes before applying the grid direction, just as on the sheet.
    if (!speed.stop && p && (grid.seq.dir===3 || p.subs?.length || p.hand?.length ||
        p.notes.some((/** @type {Note} */ n) => (n.p??100)<100 || n.c && n.c <= 3))) {
      const read = S88CellMusic.reader(s,track,p,{plays:E.playsBefore(s,track,k),die:[s.seed??1,track,index,from/div]});
      const parts = [];
      for (let pos=from, start=0; pos<at; start+=p.len) {
        const notes = read(start,start+p.len).filter(h => !h.quiet).map(({q,x}) => ({...q,s:x-start}));
        const cycle = cycleOf({...p,notes,padSteps:null},parts.length);
        if (!(cycle.cycleSteps>0)) break;
        parts.push({from:pos,to:Math.min(at,pos+cycle.cycleSteps),...cycle});
        pos += cycle.cycleSteps;
      }
      return parts;
    }
    if (!cycles.has(p)) cycles.set(p,cycleOf(p));
    return { from,to:at,...cycles.get(p) };
  });
  return { ...(sections.find(q => q.hits.length) || sections[0]), sections };
}
A.figureCycles = function* (sq,left,right) {
  for (const part of sq.sections || [{ ...sq,from:0,to:sq.once ? sq.cycleSteps : right }]) {
    const {from,to,hits,cycleSteps:cyc} = part;
    if (to <= left || from >= right || !(cyc > 0)) continue;
    const first = from + Math.max(0,Math.floor((left-from)/cyc))*cyc;
    for (let off=first; off<Math.min(right,to); off+=cyc)
      yield {off,cyc:Math.min(cyc,to-off),hits};
  }
};

/** A panel that needs neither a separate playback clock nor a duplicate figure.
 * @typedef {{ slot: number; outputs: number; dir?: number; start?: number; end?: number; stop?: number; swing?: number; period?: number }} Run
 * @param {TableState} q @param {number} t @param {Track} tr @param {Run} r */
function followsOwn(q,t,tr,r) {
  return !!T.at(q,r.slot)?.seq?.follow && r.outputs === (1 << t) && !r.dir && !r.start && r.end === 256 &&
    !r.stop && !r.swing && r.period === M._internal.DIV_STEPS[tr.div ?? 1] &&
    !leads(q).some((/** @type {readonly unknown[]} */ c) => c[4] !== 'note' && (c[0] === r.slot || c[2] === r.slot));
}

/** all Room sequencers, clockwork machines, tape loops, piano rolls, and Machine Builder tracks in SONG */
function project(song) {
  if (!song || !Array.isArray(song.tracks)) return [];
  const out = [];
  const q = H.read(song);
  const rt = H.room(song);
  const F = W.S88MachineBuilder;
  const owners = new Map();
  song.tracks.forEach((tr,t) => owners.set(H.slotAt(song,t),t));
  if (q) {
    for (const o of q.things) {
      const k = T.kind(o.kind);
      if (!k) continue;
      const isSeq = o.kind === 'stepseq' || o.kind === 'drumgrid';
      const isClock = CLOCKWORK_SEQ.has(o.kind) || F?.CLOCKWORK.includes(o.kind);
      const actuator = ['fan','bow','fingers','foot','picks','sticks','slide','tapper','the-drop'].includes(o.kind);
      const isTape = o.kind === 'tape';
      const isRoll = k.roll && !!o.roll;
      const isBall = o.kind === 'ball';
      if (!isSeq && !isClock && !isTape && !isRoll && !isBall && !actuator) continue;
      const { cycleSteps, hits, sections, once } = isSeq ? score(song,q,o) : hitsOfThing(song,o,k);
      const boundTrack = isSeq ? (o.seq?.track ?? -1) : (owners.get(o.slot) ?? -1);
      const isPin = PIN_WHEELS.has(o.kind);
      const editable = isSeq ? 'steps' : isPin ? 'pins' : isTape ? 'tape' : isRoll ? 'roll' : 'dials';
      const canPrint = isSeq ? boundTrack >= 0 : !!k.prints;
      const printCmd = !canPrint ? null : isSeq ? { cmd: 'seq.print', args: { slot: o.slot } } : { cmd: 'room.print', args: { slot: o.slot } };
      const openIn = F && F.CLOCKWORK.includes(o.kind) ? 'lab:machine-builder' : 'room';
      const title = T.namesOf(q).get(o.slot) + (isRoll ? ' roll' : '');
      const summary = isSeq
        ? W.S88L10n.t('seq-pass',{steps:cycleSteps,direction:msg(DIR_NAMES[o.seq?.dir || 0])})
        : isTape
          ? `${song.tapeTable?.bars || 4} bars · ${song.tapeTable?.lock === 'FREE' ? 'Free' : 'Synced'}`
          : isPin
            ? `${cycleSteps} steps · ${(o.pins || []).length} pegs`
            : isRoll
              ? `${hits.length} roll notes`
              : `${cycleSteps} steps${canPrint ? ' · Prints notes' : ''}`;
      out.push({
        id: 'slot:' + o.slot + (isRoll ? ':roll' : ''),
        kind: isRoll ? 'roll' : o.kind,
        title,
        slot: o.slot,
        track: boundTrack >= 0 ? boundTrack : rt,
        ownTrack: boundTrack,
        passive: isSeq && !o.transform && matches(song,o,boundTrack) && followsOwn(q,boundTrack,song.tracks[boundTrack],
          {...o.seq,slot:o.slot,outputs:outputsOf(song,q,o.slot),...clock(song,q,o)}),
        cycleSteps,
        editable,
        canPrint,
        printCmd,
        openIn,
        summary: isSeq || isRoll || isTape || isPin ? summary : hits.length ? 'About ' + summary : 'Live only',
        sections, hits, once,
        pins: isPin ? (o.pins || []).slice() : null,
        seq: isSeq ? { ...(o.seq || {}) } : null,
      });
    }
  }
  // Machine Builder tracks
  song.tracks.forEach((tr, t) => {
    if (tr?.host?.id !== 'builder' || !F) return;
    const s = F.from(F.read(tr.host.state), tr);
    const hits = [];
    const bx = F.boxOf(s);
    const cycleSteps = Math.max(16, Math.min(256, Math.round((Number.isFinite(F.bars(s)) ? F.bars(s) : 1) * 16) || (bx ? bx.len : 16)));
    if (bx) for (const n of bx.notes) hits.push({ at: n.s, n: n.n, v: n.v || 90, l: n.l || 1, kind: 'box' });
    for (const p of s.parts) {
      if (p.kind === 'hammer') for (const n of p.notes || []) hits.push({ at: n.s, n: p.note || 48, v: n.v || 90, l: 1, kind: 'hammer' });
      else if (p.kind === 'bellows') for (const n of p.notes || []) hits.push({ at: n.s, n: p.low || 48, v: n.v || 80, l: n.l || 4, kind: 'bellows' });
    }
    hits.sort((a, b) => a.at - b.at);
    out.push({
      id: 'track:' + t,
      kind: 'builder',
      title: tr.name || W.S88L10n.t('builder-title'),
      slot: tr.stands >= 0 ? tr.stands : -1,
      track: t,
      ownTrack: t,
      cycleSteps,
      editable: 'builder',
      canPrint: hits.length > 0,
      printCmd: { cmd: 'builder.print', args: { t } },
      openIn: 'lab:machine-builder',
      summary: `About ${s.parts.length} parts · ${Math.max(1, Math.round(cycleSteps / 16))} bars`,
      hits,
      pins: null,
      seq: null,
      partsCount: s.parts.length,
      lock: s.lock,
    });
  });
  return out;
}

// Song edits replace the root. All rows of a paint share one projection.
const cards = new WeakMap();
function figures(song) {
  const lang = W.S88L10n.lang?.(), cached = cards.get(song);
  if (!cached || cached.lang !== lang) {
    const all = project(song), rows = new Map();
    for (const card of all) {
      if (!rows.has(card.track)) rows.set(card.track,[]);
      rows.get(card.track).push(card);
    }
    cards.set(song,{lang,all,rows});
  }
  return cards.get(song);
}
A.roomSequencers = (song = M.song) => figures(song).all;
A.roomSequencerForTrack = (song,t) => figures(song).rows.get(t) || [];

// Only the two drawing surfaces omit mirrors. Print and the track editor use every card.
A.roomFigures = (/** @type {Song} */ song, /** @type {number} */ t = -1) =>
  (t < 0 ? A.roomSequencers(song) : A.roomSequencerForTrack(song,t)).filter((/** @type {{passive?:boolean}} */ sq) => !sq.passive);

T.seq = {take,whyNotPlug,seat,expand,unplugged,clock};
})(window);
