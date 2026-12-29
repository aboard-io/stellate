// A sequencer owns a place on the floor. The track owns every note.
(function (/** @type {any} */ W) {
'use strict';
const { S88Tabletop:T, S88:M, S88C:C, S88Ops:O, S88Edits:E, S88App:A } = W;
const H = T.stands, msg = id => W.S88L10n.t('seq-' + id);
const slot = (q,x) => typeof x === 'string' ? T.slotFor(q,x) : x;
const track = (s,k) => H.at(s,k)[0];
const kit = o => o.kind === 'drumgrid';
const has = (q,t) => q.things.some(o => o.seq?.track === t);
const leads = q => q?.cables || [];
const matches = (s,o,t) => s.tracks[t] && !H.cannot(s,t) && kit(o) === (s.tracks[t].mode === 3);

function destination(s,q,from,to) {
  const o = T.at(q,from), t = track(s,to);
  return o?.seq && T.at(q,to) && matches(s,o,t) ? t : -1;
}
function outputsOf(s,q,slot) {
  let outputs = 0;
  for (const [from,,to,,kind] of leads(q)) if (from===slot && kind==='note') {
    const t = destination(s,q,from,to);
    if (t>=0) outputs |= 1 << t;
  }
  return outputs;
}

function whyNotPlug(s,q,row) {
  const [from,,to,,kind] = row, o = T.at(q,from), t = track(s,to);
  const error = T.cableError(k => T.at(q,k),leads(q),row);
  if (error) return msg(error);
  if (kind === 'clock') return '';
  if (t == null) return msg('input');
  return H.cannot(s,t) || (!matches(s,o,t) ? msg('mode') : '');
}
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
  const {track,dir,start,end} = o.seq, src = s.tracks[track], dst = s.tracks[t];
  if (!src || !matches(s,o,t)) return {why:msg('mode')};
  const p = src.patterns[src.cur || 0], lo = Math.min(start,p.len-1), n = Math.min(end,p.len)-lo;
  const target = q.things.find(m=>m.seq?.track===t);
  const rate = clock(s,q,o).period / (target ? clock(s,q,target).period : M._internal.DIV_STEPS[dst.div]);
  const length = dir===2 ? n*2 : n, len = Math.ceil(rate*length);
  if (len>256 || dst.patterns.length>=E.PATTERNS_MAX) return {why:msg('print-full')};
  const notes = [];
  for (let i=0;i<length;i++) {
    const k = dir===3 ? W.S88Automata.hash32(s.seed,track,i,317)%n :
      dir===1 || i>=n ? n-1-i%n : i;
    for (const note of p.notes) {
      const pad = kit(o) && p.padSteps?.[note.n];
      if (note.s!==(pad ? (lo+k)%pad : lo+k)) continue;
      const at = i*rate, step = Math.min(len-1,Math.round(at));
      notes.push({...note,s:step,l:note.l*rate,o:Math.round((at-step)*100+(note.o||0)*rate)});
    }
  }
  const pattern = {...E.newPattern(E.nextPatternName(dst),len),notes};
  return {ops:[O.insert(['tracks',t,'patterns'],dst.patterns.length,pattern)]};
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
function command(id,args) {
  const check = (c,a) => change(c.s,id,a);
  return {id:'seq.'+id,args,writes:['tracks','scenes'],icon:'steps',
    label:()=>msg(id),tip:()=>msg(id+'-tip'),
    when:(c,a)=>!check(c,a).why,whyNot:(c,a)=>check(c,a).why || '',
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
    const p = H.stood(q,kind,{x:o.x+8,y:o.y+T.sizeOf(o)[1]/2+37},{seq:{track:t}});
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
function expand(s,out) {
  const raw = s.tracks.find(tr=>tr.host?.id === T.ID)?.host.state;
  if (!raw?.things?.some(o => o.seq)) return out;
  const q = T.state(raw), tracks = out.tracks.slice();
  for (const o of q.things) {
    const t = o.seq?.track;
    if (t == null || !matches(s,o,t)) continue;
    const outputs = outputsOf(s,q,o.slot);
    const {dir,start,end} = o.seq;
    const roomSeq = {slot:o.slot,outputs,dir,start,end,...clock(s,q,o)};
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
const DIR_NAMES = ['Fwd', 'Rev', 'Pend', 'Rand'];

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
  if (o.kind === 'stepseq' || o.kind === 'drumgrid') {
    const tr = o.seq?.track >= 0 ? s.tracks[o.seq.track] : null;
    const pat = tr && tr.patterns?.[tr.cur || 0];
    const start = o.seq?.start ?? 0, end = Math.max(start + 1, Math.min(o.seq?.end ?? 16, pat?.len || 16));
    const span = Math.max(1, end - start);
    const hits = (pat?.notes || []).filter(n => n.s >= start && n.s < end)
      .map(n => ({ at: n.s - start, n: n.n, v: n.v || 90, l: n.l || 1, kind: o.kind }));
    return { cycleSteps: span, hits };
  }
  if (o.kind === 'tape') {
    const bars = Math.max(1, s.tapeTable?.bars || 4);
    const cycleSteps = bars * 16;
    const hits = Array.from({ length: bars }, (_, b) => ({ at: b * 16, n: 60, v: 85, l: 16, kind: 'tape' }));
    return { cycleSteps, hits };
  }
  if (o.kind === 'piano' && o.roll) {
    const holes = T.holes ? T.holes(o.roll) : [];
    const maxStep = holes.reduce((m, h) => Math.max(m, (h[0] || 0) + (h[2] || 1)), 16);
    const cycleSteps = Math.max(16, Math.ceil(maxStep / 16) * 16);
    const hits = holes.map(h => ({ at: h[0] || 0, n: h[1] ?? 60, v: h[3] ?? 90, l: h[2] || 1, kind: 'roll' }));
    return { cycleSteps, hits };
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
  if (o.kind === 'pendulum') {
    return { cycleSteps: 16, hits: [{ at: 0, n: 60, v: 96, l: 2, kind: 'pendulum' }, { at: 8, n: 67, v: 82, l: 2, kind: 'pendulum' }] };
  }
  if (o.kind === 'singwheel') {
    return { cycleSteps: steps, hits: [{ at: 0, n: baseMidi, v: 88, l: steps, kind: 'singwheel' }, { at: 0, n: baseMidi + 7, v: 74, l: steps, kind: 'singwheel' }] };
  }
  if (o.kind === 'quills') {
    const q = Math.max(2, Math.min(8, Math.round(dialVal('QUILLS') || 4)));
    const hits = Array.from({ length: q }, (_, i) => ({ at: i * (16 / q), n: baseMidi + scale[i % scale.length], v: 84, l: 2, kind: 'quills' }));
    return { cycleSteps: 16, hits };
  }
  if (o.kind === 'ball') {
    return { cycleSteps: 16, hits: [0, 4, 8, 12].map(at_ => ({ at: at_, n: 60, v: 90, l: 1, kind: 'ball' })) };
  }
  return { cycleSteps: steps, hits: [{ at: 0, n: 60, v: 82, l: 1, kind: o.kind }] };
}

/** all Room sequencers, clockwork machines, tape loops, piano rolls, and Machine Builder tracks in SONG */
A.roomSequencers = (song = M.song) => {
  if (!song || !Array.isArray(song.tracks)) return [];
  const out = [];
  const q = H.read(song);
  const rt = H.room(song);
  const F = W.S88MachineBuilder;
  if (q) {
    for (const o of q.things) {
      const k = T.kind(o.kind);
      if (!k) continue;
      const isSeq = o.kind === 'stepseq' || o.kind === 'drumgrid';
      const isClock = CLOCKWORK_SEQ.has(o.kind);
      const isTape = o.kind === 'tape';
      const isRoll = o.kind === 'piano' && !!o.roll;
      const isBall = o.kind === 'ball';
      if (!isSeq && !isClock && !isTape && !isRoll && !isBall) continue;
      const { cycleSteps, hits } = hitsOfThing(song, o, k);
      const boundTrack = isSeq ? (o.seq?.track ?? -1) : (H.at(song, o.slot)[0] ?? -1);
      const isPin = PIN_WHEELS.has(o.kind);
      const editable = isSeq ? 'steps' : isPin ? 'pins' : isTape ? 'tape' : isRoll ? 'roll' : 'dials';
      const canPrint = isSeq ? boundTrack >= 0 : !!k.prints;
      const printCmd = !canPrint ? null : isSeq ? { cmd: 'seq.print', args: { slot: o.slot } } : { cmd: 'room.print', args: { slot: o.slot } };
      const openIn = F && F.CLOCKWORK.includes(o.kind) ? 'lab:machine-builder' : 'room';
      const title = isRoll ? T.called(q, o) + ' roll' : T.called(q, o);
      const summary = isSeq
        ? `${cycleSteps} steps · ${DIR_NAMES[o.seq?.dir || 0]}`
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
        cycleSteps,
        editable,
        canPrint,
        printCmd,
        openIn,
        summary,
        hits,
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
      summary: `${s.parts.length} parts · ${Math.max(1, Math.round(cycleSteps / 16))} bars`,
      hits,
      pins: null,
      seq: null,
      partsCount: s.parts.length,
      lock: s.lock,
    });
  });
  return out;
};

/** sequencers & noise makers belonging to track T in Arrange */
A.roomSequencerForTrack = (song, t) => {
  const all = A.roomSequencers(song);
  return all.filter(x => x.track === t);
};

T.seq = {take,whyNotPlug,seat,expand,unplugged,clock};
})(window);
