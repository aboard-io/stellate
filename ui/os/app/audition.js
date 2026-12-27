// S88App.audition: what a room tries on a pattern before it is kept, for
// Ant farm and Bad translator. There is one place to try something, so two
// rooms can never both hold it. ui/bridge.js asks here what to play.
(function () {
'use strict';
const { S88: M, S88App: A } = window;

// ---------------------------------------------------- notes, by departure
function nearest(pool, n) {
  return pool.reduce((a, b) => Math.abs(b-n) < Math.abs(a-n) ? b : a);
}
const scaleOf = (song,tr) =>
  Array.from({ length:128 },(_,i) => i).filter(n => M.inScale(n,song,tr));

// Notes that start together move together. The strongest voice leads.
function gather(pat, scale) {
  const rows = new Map();
  for (const q of pat.notes) {
    if (q.s >= pat.len) continue;
    if (!rows.has(q.s)) rows.set(q.s, []);
    rows.get(q.s).push({ ...q,n:nearest(scale,q.n) });
  }
  return [...rows.values()].map(voices => {
    const lead = voices.reduce((a,b) => (a.v ?? 100) >= (b.v ?? 100) ? a : b);
    const l = Math.max(...voices.map(q => q.l ?? 1));
    return { s:lead.s,n:lead.n,v:lead.v ?? 100,a:lead.a ?? 0,l,voices };
  }).sort((a,b) => a.s-b.s);
}

// Move every voice the same number of scale degrees, without folding
// voices together at the ends of the keyboard.
function carry(load, scale, n, s = load.s) {
  const shift = scale.indexOf(n)-scale.indexOf(load.n);
  const keys = load.voices.map(q => scale[scale.indexOf(q.n)+shift]);
  const fits = keys.every(k => k != null);
  const voices = load.voices.map((q,i) => ({ ...q,s,n:fits ? keys[i] : q.n }));
  return { ...load,s,n:fits ? n : load.n,voices };
}

function grid(song,div) {
  const { num = 4,den = 4 } = song.meter || {};
  const beat = 16/(den || 4)/(M._internal.DIV_STEPS[div] || 1);
  // On a coarse grid a bar can end between steps. Wait for a whole step.
  let span = beat*(num || 4);
  while (!Number.isInteger(span)) span *= 2;
  return { beat,span };
}

// The lanes follow their notes. origins[s] is the step that s came from.
function lanesOf(pat, origins) {
  return (pat.lanes || []).map(lane => {
    // A lane with its own cycle runs independently of the pattern.
    if (lane.steps && lane.steps !== pat.len) return lane;
    const vals = lane.vals.map((v,i) => {
      const s = origins[i];
      if (s == null) return v;
      if (lane.vals[s] !== -1 || origins[i-1] === s-1) return lane.vals[s] ?? v;
      // A hold at the join needs the value from the old approach.
      return lane.vals.slice(0,s).findLast(x => x !== -1) ?? -1;
    });
    if (!lane.handles) return { ...lane,vals };
    const handles = origins.flatMap((s,i) => lane.handles.includes(s) ? [i] : []);
    return { ...lane,vals,handles };
  });
}

function usable(track, p) {
  const pat = track?.patterns?.[p];
  return !!pat && [0,1].includes(track.mode) && !pat.subs?.length
    && !pat.mangles?.some(m => m.on !== 0) && pat.notes.some(q => q.s < pat.len);
}
function target(c, a) {
  const t = a.t === undefined ? c.t : a.t;
  const tr = Number.isInteger(t) ? c.s.tracks[t] : undefined;
  const p = a.p === undefined ? (t === c.t ? c.p : tr?.cur ?? 0) : a.p;
  return { t, p, tr, pat: Number.isInteger(p) ? tr?.patterns?.[p] : undefined };
}

// ------------------------------------------------------- heard, not written
// Only the open room can audition. An edit or Undo replaces the source
// object and retires it, even if the new pattern has the same name.
let preview;
function tuning(song,t) {
  const { key,scale,meter } = song;
  return [key,scale,meter?.num,meter?.den,song.tracks[t]?.div,song.tracks[t]?.mode,JSON.stringify(song.tracks[t]?.tuning || song.tuning)].join('/');
}
const recording = () => M.transport?.rec || M.rec || M.audioRec?.state || M.audioRec?.armed
  || window.S88Ops.get(M.song,['tapeTable','arm']) >= 0
  || ['ARMED','REC'].includes(M.tapeTable?.state) || M.tapeTable?.dub
  || M.looper?.loops.some(l => ['ARMED','REC','DUB'].includes(l.state) || ['REC','DUB'].includes(l.pend));

/** Hear play(song) in place of the song. With nothing to try, OWNER lets go
 * of its own audition and leaves another room's alone. */
function hold(owner, tried) {
  if (tried && (!tried.pat || M.song.tracks[tried.t]?.patterns[tried.p] !== tried.pat))
    tried = null;
  if (!tried && preview?.owner !== owner) return;
  preview = tried && !recording() && (tried.always || !globalThis.document?.hidden)
    ? { ...tried,owner,tuning:tuning(M.song,tried.t) } : null;
  M.commit?.();
}
// (ALWAYS: it is no room's, and goes on when the page is not seen: ui/os/app/yard-stand.js)
// A room that STAYS on a pattern goes on through its edits and Undo: play() reads the song as it is then.
function current({ t,p,pat,tuning:was,stays }) {
  if (stays) return !!M.song.tracks[t];
  return M.song.tracks[t]?.patterns[p] === pat && tuning(M.song,t) === was;
}
M.previewing = owner => !!preview && (!owner || preview.owner === owner);
M.stopPreview = () => { if (preview) hold(preview.owner); };
M.previewPattern = song => {
  if (!preview || song !== M.song) return song;
  if (current(preview) && !recording() && (preview.always || !globalThis.document?.hidden)) {
    try { return preview.play(song); }
    catch (error) { (window.S88Faults || console).error('a preview', error); }
  }
  M.stopPreview();
  return song;
};
window.S88Doc.listeners.push((why,ops) => {
  if (!preview) return;
  if (why === 'load' || (!preview.stays && ['undo','redo'].includes(why)) || ops.some(op => !op.path.length)
      || !current(preview) || recording()) abandon();
});

// The room's own cleanup may never run after an uncaught exception.
function abandon() {
  if (!preview) return;
  M.stopPreview();
  M.flush?.();
}
for (const event of ['pagehide','error','unhandledrejection'])
  window.addEventListener?.(event,abandon);

A.audition = { nearest,scaleOf,gather,carry,grid,lanesOf,usable,target,tuning,hold,
  holds: owner => preview?.owner === owner };
})();
