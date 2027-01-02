// Played notes live here only. The first document operation is Keep.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, H = window.S88Host;
const D = window.S88Doc, E = window.S88Edits, O = window.S88Ops;
let memory = [];
const held = new Set(), pedal = new Set(), expression = new Map();
const limit = 300000;
let taps = [], run = 0, pad = null;
C.engine.hold('taps', { get: () => ({ taps, run, tapBase, tapCell, lastTempo }), put: (/** @type {any} */ v) => { ({ taps, run, tapBase, tapCell, lastTempo } = v); }, passing: true });
// The first tap fixes the place on a ramp. Keep only the tempo data between beats.
const lineOf = (/** @type {Song} */ { bpm, tempo, sections }) => ({ bpm, tempo, sections });
let tapBase, tapCell, lastTempo;
const tempo = ms => M.bpmIn(Math.round(60000 / ms));
function tap() {
  const s = M.song;
  if (!s) return;
  const now = H.now(), gap = now - taps.at(-1);
  const period = (taps.at(-1) - taps[0]) / (taps.length - 1);
  // 300 BPM is 200 ms; anything faster is a double-hit, not a beat.
  if (gap < 195) return;
  if (!taps.length || s.bpm !== lastTempo.bpm || s.tempo !== lastTempo.tempo || gap > 3100 || gap > 1.55 * period || gap < .6 * period) {
    tapBase = lastTempo = lineOf(s); tapCell = A.tempoCell();
    taps = [now]; ++run; return;
  }
  taps = [...taps, now].slice(-9);
  const bpm = tempo((now - taps[0]) / (taps.length - 1));
  const ops = E.tempoTo(tapBase, bpm, tapCell, s);
  if (!ops.length) return;
  if (A.playing()) M.tappedBpm = bpm;
  D.dispatch(ops, { label:'Tap tempo', merge:'tap-' + run });
  lastTempo = lineOf(M.song);
  M.flush();
}
function expire(list, now) {
  const oldest = now - limit;
  let cut = Math.max(0, list.length - 16384);
  while (cut < list.length && list[cut].ms < oldest) ++cut;
  if (!cut) return;
  for (let i = 0; i < cut; ++i) held.delete(list[i]);
  list.splice(0, cut);
}
function flushExpr(n) {
  if (!n.xl) return;
  for (const [k, pt] of Object.entries(n.xl)) {
    const line = n.x[k];
    if (!line || line[line.length - 2] === pt[0]) continue;
    if (line.length >= 256) { line[line.length - 2] = pt[0]; line[line.length - 1] = pt[1]; }
    else line.push(pt[0], pt[1]);
  }
}
function finish(n, rv = 64) {
  n.end = H.now();
  n.off = M.heardSteps();
  n.rv = rv;
  flushExpr(n);
  held.delete(n);
}
function key(t, key, v, zones, ch = 0, route = ch, rv = 64) {
  const song = M.song;
  if (!song) return;
  const now = H.now();
  for (const n of held) {
    if (n.ch !== ch || n.key !== key || (!ch && t !== n.input)) continue;
    if (!v && n.pedal && (pedal.has(ch) || pedal.has(route))) {
      n.released = true; n.rv = rv;
    } else finish(n, rv);
  }
  if (!v) return;
  let targets = [{ t }], zoned = false;
  if (zones && song.zones?.length) {
    const taken = song.zones.filter(z => (!z.ch || z.ch === (route || 1)) &&
      key >= (z.lo ?? 0) && key <= (z.hi ?? 127) &&
      v >= (z.vlo ?? 1) && v <= (z.vhi ?? 127));
    zoned = taken.length > 0;
    if (zoned) targets = taken; // (a key that no zone takes goes where it would without them)
  }
  if (ch && !zoned && A.keysByChannel()) {
    const matches = song.tracks.flatMap((tr,i) => tr.midiCh === route ? [{ t:i }] : []);
    if (matches.length) targets = matches;
  }
  const used = new Set();
  for (const z of targets) {
    const tr = song.tracks[z.t];
    if (!tr || tr.mode === 4) continue;
    const pitch = tr.mode === 3 ? M.padOfKey(tr, key, z.lo) : H.clamp(key + (z.tr || 0), 0, 127);
    const id = z.t + '/' + pitch;
    if (used.has(id)) continue;
    used.add(id);
    const list = memory[z.t] ||= [], loop = A.captureLoop?.();
    const n = { key, input:t, pitch, ch, route, v, ms:now, pedal:z.pedal !== 0,
      playing:A.playing(), at:M.heardSteps(), loop, x:{}, xs:{}, xc:{}, xl:{} };
    for (const [k,value] of Object.entries(expression.get(ch) || {})) n.x[k] = [0,value];
    list.push(n); held.add(n); expire(list, now);
    if (held.size > 64) for (const h of held) if (h.ms < now - limit) held.delete(h);
  }
}
M.playedKey = key;
function midi(st, a, b, t) {
  const kind = st & 240, ch = 1 + (st & 15), m = A.mpe;
  const route = ch > 1 && ch <= m.lower + 1 ? 1 : ch < 16 && ch >= 16 - m.upper ? 16 : ch;
  if (kind === 144 || kind === 128) {
    const v = kind === 144 ? b : 0, id = ch * 128 + a;
    if (pad === 'learn' && v) { pad = id; taps = []; return true; }
    if (pad === id) { if (v) C.exec('song.tapTempo'); return true; }
    key(t,a,v,true,ch,route,kind === 128 ? b : 64);
  } else if (kind === 176 && a === 64) {
    if (b >= 64) pedal.add(ch);
    else {
      pedal.delete(ch);
      for (const n of held) if (n.released && !pedal.has(n.route) && !pedal.has(n.ch)) finish(n,n.rv);
    }
  } else {
    const k = kind === 224 ? 'b' : kind === 208 ? 'p' : kind === 176 && a === 74 ? 'y' : '';
    if (!k) return false;
    const range = route === ch ? m.masterBend : m.bend;
    const value = k === 'b' ? ((b * 128 + a) - 8192) * range / 8192 : k === 'p' ? a : b;
    expression.set(ch, { ...expression.get(ch), [k]:value });
    const now = H.now();
    for (const n of held) if (ch === n.ch || ch === n.route) {
      const dt = now - n.ms, line = n.x[k] ||= [0, k === 'y' ? 64 : 0];
      n.xl[k] = [dt, value];
      const stride = n.xs[k] || 1, count = (n.xc[k] = (n.xc[k] || 0) + 1);
      if (count % stride) continue;
      if (line.length >= 256) {
        const sparse = line.filter((_,i) => i % 4 < 2);
        line.splice(0,line.length,...sparse);
        n.xs[k] = stride * 2;
      }
      line.push(dt,value);
    }
  }
  return false;
}

// Simultaneous fingers count once. Score candidate tempos by pairwise beat
// alignment, then fit the phase to the strongest cluster of attacks.
function guess(notes) {
  const fallback = M.song?.bpm || 120;
  if (!notes.length) return { bpm:fallback, first:0 };
  const hits = [];
  for (const n of notes) {
    const prev = hits.at(-1);
    if (prev && n.ms - prev.t0 < 45) { prev.w += n.v; continue; }
    hits.push({ ms:n.ms, t0:n.ms, v:n.v, w:n.v });
  }
  if (hits.length < 2) return { bpm:fallback, first:0 };
  const sample = hits.slice(-64), start = hits[0].ms;
  let bestBpm = fallback, bestScore = 0;
  for (let bpm = 55; bpm <= 195; ++bpm) {
    const beat = 60000 / bpm, sigma = H.clamp(beat * .06, 16, 30);
    const inv2s2 = -.5 / (sigma * sigma);
    const prior = Math.exp(-.5 * Math.pow(Math.log2(bpm / 115) / .78, 2));
    let score = 0;
    for (let i = 0; i < sample.length; ++i) {
      for (let j = i + 1; j < sample.length; ++j) {
        const dt = sample[j].ms - sample[i].ms;
        if (dt > 4.2 * beat || dt > 4800) break;
        const q = Math.round((dt / beat) * 4);
        if (q < 1 || q > 16) continue;
        const err = dt - (q / 4) * beat, g = Math.exp(err * err * inv2s2);
        const mod = q % 4;
        const kw = mod === 0 ? [0,1.8,1.3,.85,.9][q / 4]
          : mod === 2 ? (q <= 6 ? .32 : .18) : (q <= 4 ? .1 : .04);
        score += Math.sqrt(sample[i].w * sample[j].w) * g * kw;
      }
    }
    const span = Math.max(1, (sample.at(-1).ms - sample[0].ms) / beat);
    const total = (score / Math.sqrt(span)) * prior;
    if (total > bestScore) { bestScore = total; bestBpm = bpm; }
  }
  const beat = 60000 / bestBpm;
  let best = -1, phase = 0;
  for (const hit of hits.slice(0,24)) {
    let score = 0;
    for (const n of hits) {
      const d = (n.ms - hit.ms) / beat;
      score += n.w * Math.max(0,1 - 6 * Math.abs(d - Math.round(d)));
    }
    if (score > best) { best = score; phase = ((hit.ms - start) % beat + beat) % beat; }
  }
  return { bpm:bestBpm, first:phase < 50 || beat - phase < 50 ? 0 : Math.round(phase) };
}
const REST = 8000; // ms
const sameLoop = (a,b) => a === b || (!!a && !!b && a.start === b.start && a.length === b.length && a.origin === b.origin);
function loopDurationMs(s, loop, length) {
  if (!loop) {
    const secs = M.tempoMap(s)?.secs;
    if (secs > 0) return secs * 1000;
  }
  return length * 15000 / (s?.bpm || 120);
}
/** The track that was played last, or -1. */
function latest() {
  let t = -1, ms = -Infinity;
  memory.forEach((list,i) => {
    const tr = M.song?.tracks[i];
    if (!tr || tr.mode === 4) return;
    const n = list && list.at(-1);
    if (n && n.ms > ms && recent(i)) { t = i; ms = n.ms; }
  });
  return t;
}
/** a note this near the end of the time round, in steps, is the first of the next, played early */
const EARLY = .6;
/** ms: a note this little before the first beat of a recording is on it (record-notes.js writes it there) */
const AHEAD = 220;
/** the notes played last on a track, and which time round each belongs to */
function rounds(t) {
  const list = memory[t] || [];
  expire(list,H.now());
  const last = list.at(-1);
  if (!last) return null;
  let i = list.length - 1;
  // (a phrase played while the song is stopped begins after a long rest)
  const joined = j => last.playing || list[j].ms - (list[j-1].end ?? list[j].ms) < REST;
  while (i && list[i-1].playing === last.playing && joined(i) &&
    (!last.playing || sameLoop(list[i-1].loop,last.loop))) i--;
  const notes = list.slice(i);
  if (!last.playing) return { notes };
  // (nothing played yet when it began: its place and its end are told from the clock)
  const rec = latestTake();
  while (i-- && last.loop && rec && !list[i].playing && list[i].ms <= rec.ms && rec.ms - list[i].ms < AHEAD) {
    const n = list[i], at = last.loop.origin || 0;
    notes.unshift({ ...n, playing:true, loop:last.loop, at,
      off:n.end == null ? null : at + (n.end - n.ms) * M.song.bpm / 15000 });
  }
  const length = Math.max(16, last.loop?.length || E.songBars(M.song) * 16);
  const loopMs = loopDurationMs(M.song, last.loop, length);
  const pass = n => Math.floor((n.at - (n.loop?.origin || 0)) / length);
  const wraps = (dtMs, dAt) => {
    if (dAt < 0) return 1;
    if (last.loop || dtMs <= loopMs * .75) return 0;
    const est = (dtMs / loopMs) * length;
    return est - dAt > length * .5 ? Math.max(1, Math.round((est - dAt) / length)) : 0;
  };
  let wrap = 0;
  const early = n => (n.at - (n.loop?.origin || 0) + EARLY) % length < EARLY;
  const passes = notes.map((n,j) => {
    if (j && pass(n) === pass(notes[j-1])) wrap += wraps(n.ms - notes[j-1].ms, n.at - notes[j-1].at);
    return pass(n) + wrap + (early(n) ? 1 : 0);
  });
  const nowAt = M.heardSteps();
  const curWrap = A.playing() && pass({ ...last, at:nowAt }) === pass(last)
    ? wraps(H.now() - last.ms, nowAt - last.at) : 0;
  const current = A.playing() ? pass({ ...last, at:nowAt }) + wrap + curWrap : passes.at(-1);
  return { notes, passes, length, current };
}
function recent(t) {
  const q = rounds(t);
  if (!q) return null;
  const { notes, passes, length, current } = q;
  if (!passes) return { notes, ...guess(notes) };
  const count = p => passes.filter(x => x === p).length;
  const full = Math.max(...passes.filter(p => p < current)), latest = passes.at(-1);
  // (stopped, the last time round is whole too, unless it had only begun)
  const whole = !A.playing() && count(latest) >= count(full) * .75;
  const keep = Number.isFinite(full) && !whole ? full : latest;
  return { notes:notes.filter((_,j) => passes[j] === keep), length, bpm:undefined, first:undefined };
}
function placed(q, bpm, bar, first) {
  const speed = bpm / 15000, now = H.now(), live = A.playing(), nowAt = M.heardSteps();
  return q.notes.map(n => {
    const elapsed = (n.end ?? now) - n.ms;
    let at = bar * 16 + (n.ms - q.notes[0].ms - first) * speed + (first ? 16 : 0);
    let duration = elapsed * speed;
    if (n.playing) {
      at = (n.loop?.start || 0) + ((n.at - (n.loop?.origin || 0)) % q.length + q.length) % q.length;
      if (n.off != null || live) {
        let span = (n.off ?? nowAt) - n.at;
        if (span <= 0 && elapsed > 0 && !n.loop) span = ((span % q.length) + q.length) % q.length;
        if (span > 0) duration = span;
      }
      // (the first note of a time round, played early: it is on the first beat, as Record has it)
      if (at - (n.loop?.start || 0) > q.length - EARLY) at = n.loop?.start || 0;
    }
    return { n, at, duration, rate:elapsed > 0 ? duration / elapsed : speed };
  });
}
function writeNote({ n, at, duration, rate }, start, div, len) {
  const step = Math.max(0, (at - start) / div);
  let s = Math.floor(step), o = Math.round((step - s) * 100);
  if (o >= 100) { if (s + 1 < len) { ++s; o = 0; } else o = 99; }
  s = H.clamp(s, 0, Math.max(0, len - 1));
  const note = { s, o, n:n.pitch, v:n.v, rv:n.rv ?? 64, l:H.clamp(duration / div, .01, 256) };
  for (const [k, raw] of Object.entries(n.x)) {
    const line = raw.slice(), last = n.xl?.[k];
    if (last && line[line.length - 2] !== last[0]) {
      if (line.length >= 256) { line[line.length - 2] = last[0]; line[line.length - 1] = last[1]; }
      else line.push(last[0], last[1]);
    }
    note.x ||= {};
    note.x[k] = line.map((v,i) => i % 2 ? v : Math.min(1023,v * rate / div));
  }
  return note;
}
// Make a separate pattern for each passage. A short pattern which used
// to repeat must still play all its old notes after it is lengthened.
function insert(s, t, notes) {
  const tr = s.tracks[t], div = [2,1,.5,4/3,2/3][tr.div ?? 1];
  const d=window.S88SectionCut.divide(s,Math.floor(16*div)*16,notes);
  if (d.why) { H.say(d.why); return false; }
  s=d.s;
  const patterns = s.tracks[t].patterns.slice(), scenes = s.scenes.slice(), sections = [];
  const uses = new Map();
  for (const sec of s.sections) uses.set(sec.scene, (uses.get(sec.scene) || 0) + 1);
  let start = 0;
  const part = (sec,bars,tpl = null) => {
    const end = start + bars * 16;
    const here = notes.filter(n => n.at >= start && n.at < end);
    if (!here.length) { if (!tpl) sections.push(sec); }
    else if (bars * 16 / div > 256) {
      const size = Math.floor(16 * div);
      for (let left = bars; left > 0; left -= size) {
        const n = Math.min(left,size);
        part({ ...sec,bars:n,repeat:1 }, n, tpl);
      }
      return;
    } else {
      const scIdx = tpl ? -1 : scenes.findIndex(x => x.id === sec.scene);
      const sc = tpl || scenes[scIdx], pats = sc.pats.slice();
      const p = patterns[pats[t]] || M.newPattern('A'), len = Math.round(bars * 16 / div);
      const phase=tr.clock==='FREE'?start/div:0;
      const pattern=window.S88Chalk.material(tr,len,[{pat:p,at:phase,size:len,dst:0,song:s,t,k:sections.length}],phase);
      const old=pattern.notes;
      // (kept twice, a note is there once)
      const there = new Set(old.map(x => [x.s,x.o || 0,x.n].join()));
      const added = here.map(n => {
        const x=writeNote(n,start,div,len);
        x.s=(x.s+phase)%len;
        return x;
      }).filter(x => !there.has([x.s,x.o || 0,x.n].join()));
      if (!added.length) { if (!tpl) sections.push(sec); start = end; return; }
      added.push(...old);
      while (pats.length <= t) pats.push(-1);
      pats[t] = patterns.length;
      patterns.push({ ...pattern,notes:added.sort((a,b) => a.s-b.s) });
      let id = sc.id;
      if (!tpl && scenes.length >= 64 && uses.get(sc.id) === 1 && sec.bars * (sec.repeat || 1) === bars) {
        scenes[scIdx] = { ...sc, pats };
      } else {
        id = E.newSceneId({ ...s,scenes });
        scenes.push({ ...sc, id, pats });
      }
      const out = sec.repeat > 1 ? { ...sec, scene:id, bars, repeat:1 } : { ...sec, scene:id };
      sections.push(out);
    }
    start = end;
  };
  for (const sec of s.sections) part(sec,sec.bars * (sec.repeat || 1));
  const end = Math.max(...notes.map(x => x.at + x.duration));
  if (start < end && notes.some(n => n.at >= start)) {
    const bars = Math.max(1,Math.ceil((end - start)/16));
    const tpl = { id:'', name:'Capture', prog:E.sceneOf(s,s.sections.length-1)?.prog, pats:Array(s.tracks.length).fill(-1) };
    part({ scene:'', bars }, bars, tpl);
  }
  if (patterns.length === s.tracks[t].patterns.length) return false;
  if (patterns.length > 64 || scenes.length > 64 || sections.length > 512 ||
      patterns.some(p => p.notes.length > 4096)) return false;
  const ops=[...d.ops,O.set(['tracks',t,'patterns'],patterns), O.set(['scenes'],scenes), O.set(['sections'],sections)];
  window.S88SectionCut.ruler(s,{sections},ops);
  return ops;
}
function capture(c,a) {
  const t = a.t ?? (latest() < 0 ? c.t : latest()), q = recent(t);
  if (!q || !c.s.tracks[t] || c.s.tracks[t].mode === 4) return false;
  if (a.tempo && !['use','keep','half','double'].includes(a.tempo)) return false;
  if (a.bar != null && (a.bar < 0 || a.bar > E.songBars(c.s))) return false;
  if (q.bpm && !a.tempo) return { bpm:q.bpm, first:q.first };
  const use = q.bpm && a.tempo !== 'keep';
  const scale = a.tempo === 'half' ? .5 : a.tempo === 'double' ? 2 : 1;
  const bpm = use ? M.bpmIn(q.bpm * scale) : c.s.bpm;
  const bar = a.bar ?? E.sectionStart(c.s,A.U.arrange.at || 0);
  const ops = insert(c.s,t,placed(q,bpm,bar,use ? q.first : 0));
  if (!ops) return false;
  if (bpm !== c.s.bpm) ops.push(O.set(['bpm'],bpm));
  return ops;
}

// ======================================================================= the takes of a recording
// While a part goes round and is recorded, each time round is a take. All of them are in the notes until one is chosen; then the
// notes are those from before the recording with that take alone. They can be chosen from until the notes are edited.
// One that nothing was recorded in gives way to the one before it: a take is never lost to an empty one, or to one that did not begin
/** @typedef {{ id: number, ms: number, was: Song, left: Song, by: number, any: boolean, before: Recording | null }} Recording */
/** @type {Recording | null} */ let rec = null;
const latestTake = () => rec && !rec.any && rec.before || rec;
let takes = 0;
const notesOf = (s, t, p) => s.tracks[t]?.patterns[p]?.notes;
/** each time round of the last recording, as notes of pattern p. Empty when there is nothing to choose */
function takesOf(t, p) {
  const rec = latestTake(), now = notesOf(M.song,t,p), q = rec && rounds(t);
  if (!now || !q?.passes || !O.equal(now, notesOf(rec.left,t,p))) return [];
  const tr = M.song.tracks[t], len = tr.patterns[p].len, div = [2,1,.5,4/3,2/3][tr.div ?? 1];
  const start = q.notes[0].loop?.start || 0, off = 1 - (M.transport.quant ?? 100) / 100;
  const list = new Map();
  placed({ ...q, notes:q.notes },M.song.bpm,0,0).forEach((x,j) => {
    if (x.n.ms < rec.ms - AHEAD) return;
    const n = writeNote(x,start,div,1e6);
    // (as far onto the steps as Record puts them)
    const at = n.s + (n.o || 0) / 100, to = at + (Math.round(at) - at) * (1 - off), s = Math.floor(to + 1e-6);
    const note = { ...n, s:s % len, o:Math.round((to - s) * 100) };
    list.set(q.passes[j], (list.get(q.passes[j]) || []).concat(note));
  });
  return list.size > 1 ? [...list.values()] : [];
}
/** which of them the notes are now, or -1: all */
const takeNow = (t, p) => takesOf(t,p).length ? latestTake().by : -1;
A.takes = {
  began() { rec = { id:++takes, ms:H.now(), was:M.song, left:M.song, by:-1, any:false, before:latestTake() }; return rec.id; },
  id:() => rec?.id || 0, of:takesOf, now:takeNow,
};
/** whether anything was played that could be kept. Asked at every frame, so it only looks for a note */
const fresh = () => memory.some(list => list && list.length > 0);
A.capture = { midi, recent, latest, fresh, guess, learn:on => { pad = on ? 'learn' : null; }, pad:() => pad };
D.listeners.push((why,ops) => {
  // (what comes while it records, or from the engine a moment after, is the recording)
  if (rec && (why === 'engine' || M.transport.rec) && why !== 'load') {
    rec.left = M.song;
    if (ops.some(x => x.path[0] === 'tracks' && x.path[2] === 'patterns' && x.path.length > 3)) { rec.any = true; rec.before = null; }
  }
  if (why === 'load' || ops.some(x => !x.path.length)) {
    delete M.tappedBpm;
    memory = []; held.clear(); expression.clear(); pedal.clear(); taps = [];
    rec = null;
    return;
  }
  if (why === 'undo' || why === 'redo') {
    taps = [];
    if (M.tappedBpm && ops.some(x => x.path[0] === 'bpm')) M.tappedBpm = M.song.bpm;
  }
  if (M.tappedBpm !== M.song.bpm) delete M.tappedBpm;
  // Keep unrecorded playing with its track when another row is added,
  // moved or bounced. No note buffer goes into the history.
  for (const op of ops) {
    if (op.path.length !== 1 || op.path[0] !== 'tracks') continue;
    if (op.op === 'set') { memory = []; held.clear(); continue; }
    const last = op.op === 'move' ? Math.max(op.at,op.to) : op.at;
    while (memory.length < last + op.n) memory.push([]);
    const removed = memory.splice(op.at,op.n);
    if (op.op === 'move') memory.splice(op.to,0,...removed);
    else {
      for (const list of removed) for (const n of list || []) held.delete(n);
      memory.splice(op.at,0,...op.items.map(() => []));
    }
  }
});
C.defs('song', [
  { id:'song.tapTempo', args:{}, label:'Tap tempo', keys:['f8'], scope:'global', icon:'tempo', writes:['bpm','tempo'],
    gen:() => ({}),
    tip:'Tap once on each beat. Two taps set the tempo.', run:tap }
]);
C.defs('track', [
  { id:'track.capture', args:{ t:'int?', tempo:'str?', bar:'int?' },
    gen:() => null, // (it keeps what a hand has played)
    label:'Keep what I just played', icon:'rec', writes:['tracks','sections','scenes','bpm','progs','score'],
    tip:'Print an audio track or keep recent notes on an instrument. When stopped, choose the suggested tempo or keep the song tempo.',
    next: () => [{ command:'sel.all', args:{}, why:'Then Quantise puts them on the grid' }],
    when:(c,a)=>c.s.tracks[a.t??c.t]?.mode===4 ? A.captureAudio.when(c,a) : !!recent(a.t??latest()),
    whyNot:(c,a)=>c.s.tracks[a.t??c.t]?.mode===4 ? A.captureAudio.whyNot(c,a) : 'Play some notes to keep first',
    run:(c,a)=>c.s.tracks[a.t??c.t]?.mode===4 ? A.captureAudio.run(c,a) : capture(c,a) }
]);
C.defs('notes', [
  { id:'take.use', args:{ i:'int?', heardAt:'num?' }, label:'Take', noIcon:'a choice', writes:['tracks.*.patterns'],
    tip:'Keep one time round of what was recorded. Without a number, all of them together',
    when:(c,a) => { const l = takesOf(c.t,c.p); return l.length > 1 && (a.i == null || !!l[a.i]); },
    whyNot:(c,a) => takesOf(c.t,c.p).length > 1 ? 'There is no such take' : 'Record more than one time round first. An edit to the notes ends the choice',
    gen:() => null, // (it chooses from what a hand has played)
    next: c => takesOf(c.t,c.p).map((_,i) => ({ command:'take.use', args:{ i }, why:'Hear the notes of this time round' })),
    run:(c,a) => {
      const rec = latestTake(), l = takesOf(c.t,c.p), before = notesOf(rec.was,c.t,c.p) || [];
      const view = a.heardAt != null && window.S88Heard.view(c.s, c.tr, a.heardAt);
      const played = a.i == null ? l.flat() : l[a.i];
      const take = view ? view.written(played) : { notes: played, missed: false };
      if (take.missed) H.say(/** @type {any} */ (window).S88L10n.t('notes-nearest'));
      const notes = before.concat(take.notes).sort((x,y) => x.s - y.s).map(n => M.note(n));
      rec.by = a.i ?? -1;
      const ops = [O.set(['tracks',c.t,'patterns',c.p,'notes'],notes)];
      rec.left = O.applyAll(M.song,ops);
      return ops;
    } },
]);
})();
