// S88App.audition: what a room tries on a pattern before it is kept. There is one place to try
// something, so two rooms never both hold it. ui/bridge.js asks here what to play.
(function () {
'use strict';
const { S88: M, S88App: A } = window;

function nearest(pool, n) {
  return pool.reduce((a, b) => Math.abs(b-n) < Math.abs(a-n) ? b : a);
}
const scaleOf = (song,tr) =>
  Array.from({ length:128 },(_,i) => i).filter(n => M.inScale(n,song,tr));

function grid(song,div) {
  const { num = 4,den = 4 } = song.meter || {};
  const beat = 16/(den || 4)/(M._internal.DIV_STEPS[div] || 1);
  // On a coarse grid a bar can end between steps. Wait for a whole step.
  let span = beat*(num || 4);
  while (!Number.isInteger(span)) span *= 2;
  return { beat,span };
}

// ------------------------------------------------------- heard, not written
// Only the open room can audition. An edit or Undo replaces the source
// object and retires it, even if the new pattern has the same name.
let preview;
function tuning(song,t) {
  const { key,scale,meter } = song;
  return [key,scale,meter?.num,meter?.den,song.tracks[t]?.div,song.tracks[t]?.mode,JSON.stringify(song.tracks[t]?.tuning || song.tuning)].join('/');
}
// (UNHEARD: the last notes of a take are still on their way from the engine)
const recording = () => M.transport?.rec || M.unheard?.() || M.rec || M.audioRec?.state || M.audioRec?.armed
  || window.S88Ops.get(M.song,['tapeTable','arm']) >= 0
  || ['ARMED','REC'].includes(M.tapeTable?.state) || M.tapeTable?.dub
  || M.looper?.loops.some(l => ['ARMED','REC','DUB'].includes(l.state) || ['REC','DUB'].includes(l.pend));

/** Hear play(song) in place of the song. With nothing to try, OWNER lets go
 * of its own audition and leaves another room's alone. */
function hold(owner, tried) {
  if (tried && !preview && recording()) return;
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

A.audition = { nearest,scaleOf,grid,hold,
  exportSong() {
    const own = window.S88Doc.own();
    return preview?.owner === 'chalk' ? (preview.exportSong || preview.play)(own) : own;
  },
  holds: owner => preview?.owner === owner };
})();
