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
  // (on a coarse grid a bar can end between steps)
  let span = beat*(num || 4);
  while (!Number.isInteger(span)) span *= 2;
  return { beat,span };
}

// ------------------------------------------------------- heard, not written
// Only the open room can. An edit or Undo replaces the source
// object and retires it, even if the new pattern has the same name.
/** @type {{owner:string,t:number,p?:number,pat?:Pattern,comp?:AudioComp,lane?:number,tuning:string,stays?:boolean,always?:boolean,play:(s:Song)=>Song,exportSong?:(s:Song)=>Song} | null} */
let preview=null;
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
  if (tried && !preview && recording()) return;
  if (tried && !tried.comp && (!tried.pat || M.song.tracks[tried.t]?.patterns[tried.p] !== tried.pat))
    tried = null;
  if (!tried && preview?.owner !== owner) return;
  preview = tried && !recording() && (tried.always || !globalThis.document?.hidden)
    ? { ...tried,owner,tuning:tuning(M.song,tried.t) } : null;
  M.commit?.();
}
// (ALWAYS: it is no room's, and goes on when the page is not seen: ui/os/app/yard-stand.js)
// A room that STAYS on a pattern goes on through its edits and Undo: play() reads the song as it is then.
/** @param {NonNullable<typeof preview>} tried */
function current({ t,p,pat,tuning:was,stays,comp }) {
  if (comp) return M.song.tracks[t]?.comps?.includes(comp) && !M.song.tracks[t].freeze;
  if (stays) return !!M.song.tracks[t];
  return p!=null && M.song.tracks[t]?.patterns[p] === pat && tuning(M.song,t) === was;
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

// ------------------------------------------------------- short songs, made only to be heard (ui/audition.js plays them)
/** a phrase of drums names its pads by letter: the first pad of KIT whose name fits, as a function of the letter */
function padAt(/** @type {any[]} */ kit) {
  const pads = kit.map(p => String(p.name || '').toUpperCase());
  const PAD = { K: /KICK|BASS DR|^BD|BOOM/, S: /SNARE|CLAP|^SD|RIM/, H: /HAT|HH|SHAK/, O: /OPEN|CRASH|RIDE|CYM/ }, at = (/** @type {'K' | 'S' | 'H' | 'O'} */ k) => { const i = pads.findIndex(n => PAD[k] && PAD[k].test(n) && !(k === 'H' && /OPEN/.test(n))); return i < 0 ? Math.min({ K: 0, S: 1, H: 2, O: 3 }[k] || 0, Math.max(0, pads.length - 1)) : i; };
  return at;
}
/** a song of one track that plays PHRASE (S88Library.phrase): two bars, and room for what rings after them */
function sample(/** @type {(s: Song) => any[]} */ ops, /** @type {any} */ phrase, { drums = false, bpm = 110 } = {}) {
  const O = window.S88Ops; let s = /** @type {any} */ (window.S88Schema.readSong(M.initSong(1))); s.bpm = bpm; s.master = 85;
  if (drums) s = O.apply(s, O.set(['tracks', 0, 'mode'], 3));
  s = O.applyAll(s, ops(s)); const tr = s.tracks[0], at = padAt(tr.kit || []);
  const notes = tr.mode === 4 ? [] : phrase.notes && tr.mode !== 3 ? phrase.notes : Object.entries(phrase.drums || { K: 'x.....x.x.......', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' }).flatMap(([k, line]) => [0, 16].flatMap(o => [...line].flatMap((c, i) => (c === 'x' ? [[i + o, at(/** @type {'K' | 'S' | 'H' | 'O'} */ (k)), 1, 104]] : []))));
  const p = tr.patterns[0]; p.len = 32; p.notes = notes.map((/** @type {any[]} */ [t, n, d, v]) => ({ s: t, n, l: d, v, p: 100, c: 0, r: 1, o: 0 }));
  return s;
}
// A single line for hearing a pitch change. Leave a breath between
// notes so the release of one vowel never covers the next attack.
function sung(/** @type {any} */ insert) {
  const s = sample(() => [], { notes: [
    [0, 57, 6, 91], [7, 60, 5, 86], [13, 64, 7, 92], [21, 62, 4, 85], [26, 60, 5, 84]
  ] }, { bpm: 120 });
  const t = s.tracks[0];
  t.mode = 1;
  const words = ['Warm', 'sun', 'on', 'my', 'face'];
  t.patterns[0].notes.forEach((note, i) => { note.w = words[i]; });
  t.patch = M.patch({ filter: 0, cut: 127, speech: { rate: 100, size: 100, vib: 6, glide: 0 },
    ops: [{ type: 'VOICE', ...M.singerRest(), phrasing: 20, cons: 65, singRing: 36,
      scoop: 0, overshoot: 0, scatter: 0, legato: 0, breath: 14, singFine: -22,
      env: { a: 8, d: 0, s: 100, r: 45 } }] });
  if (insert) t.inserts = [insert];
  return s;
}
function plain(/** @type {any} */ song) {
  song.mix = { ...song.mix, monoBass: 0, comp: 0, tape: 0, limiter: 0, dither: 0 };
  song.machine = { ...song.machine, dac: 'CLEAN' };
  song.id = 'alike'; // (else a new one each time, and a sound that has not changed would look as if it had)
  return song;
}

// The room's own cleanup may never run after an uncaught exception.
function abandon() {
  if (!preview) return;
  M.stopPreview();
  M.flush?.();
}
for (const event of ['pagehide','error','unhandledrejection'])
  window.addEventListener?.(event,abandon);

A.audition = { nearest,scaleOf,grid,hold, sample,sung,plain,padAt,
  exportSong() {
    const own = window.S88Doc.own();
    return preview?.owner === 'chalk' ? (preview.exportSong || preview.play)(own) : own;
  },
  lane: (/** @type {string} */ id) => preview?.comp?.id === id ? preview.lane ?? -1 : -1,
  holds: owner => preview?.owner === owner };
})();
