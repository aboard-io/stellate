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
function sung(/** @type {any} */ insert = null) {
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

// ------------------------------------------------------- keys on a sound of the library, beside the song (keys.hear, lesson.hear)
// The sounds asked for so far are the tracks of one song, which an engine of its own has (the host's band). It is let go when no key was
// pressed for a while. Where there is none, or not that sound, the song's own track is played
const REST = 60000;
/** @type {{ names: string[], song: any, ready: Promise<boolean> | null, rest: ReturnType<typeof setTimeout> | undefined, none: boolean }} */
const band = { names: [], song: null, ready: null, rest: undefined, none: false };
/** @type {Map<string, { off: () => void }>} */
const pressed = new Map();
/** a sound by its name: a kit's drums, or a patch */
const soundOf = (/** @type {string} */ name) => { const L = window.S88L, kit = L.presetNamed('kits', name); return kit?.kit ? { mode: 3, kit: window.S88Ops.clone(kit.kit) } : { mode: 0, patch: L.patchFrom(L.presetNamed('patches', name)) }; };
/** whether there is a sound of that name */
const hasSound = (/** @type {string} */ name) => !!(window.S88L.presetNamed('kits', name) || window.S88L.presetNamed('patches', name));
/** the engine has these sounds: true, or false where it cannot @param {string[]} names @returns {Promise<boolean>} */
function seated(names) {
  clearTimeout(band.rest);
  band.rest = setTimeout(() => { if (pressed.size) return void seated([]); band.names = []; band.song = band.ready = null; void window.S88Host.band(null); }, REST);
  const more = names.filter(n => !band.names.includes(n));
  if (!more.length && band.ready) return band.ready;
  const song = band.song ||= sample(() => [], { notes: [] });
  for (const name of more) { const t = band.names.push(name) - 1; song.tracks[t] = { ...window.S88Ops.clone(song.tracks[0]), ...soundOf(name), follow: 'OFF' }; }
  const before = band.ready || Promise.resolve(true);
  return band.ready = before.then(() => window.S88Host.band(song)).catch(() => false);
}
/** keys of the sound NAME go down: for MS, or until they are let go. INSTEAD plays them where the engine cannot @param {string} name @param {number[]} notes @param {{ ms?: number, vel?: number, instead?: () => void }} how */
function strike(name, notes, { ms = 0, vel = 100, instead } = {}) {
  const going = seated([name]), mine = notes.map(n => {
    const key = name + '/' + n; pressed.get(key)?.off();
    const k = { on: true, down: false, off: () => { if (!k.on) return; k.on = false; if (pressed.get(key) === k) pressed.delete(key); if (k.down) window.S88Host.press(band.names.indexOf(name), n, 0); } };
    pressed.set(key, k); return { k, n };
  });
  void going.then(ok => {
    if (!ok) {
      const any = mine.some(x => x.k.on); for (const { k } of mine) k.off();
      if (!band.none) { band.none = true; window.S88Host.say(window.S88L10n.t('learn-using-your-song-sounds-for-this')); }
      if (any) instead?.(); return;
    }
    for (const { k, n } of mine) if (k.on) { k.down = true; window.S88Host.press(band.names.indexOf(name), n, Math.max(1, Math.min(127, Math.round(vel)))); }
    if (ms) setTimeout(() => { for (const { k } of mine) k.off(); }, ms);
  });
}
/** keys of it come up, or all of them @param {string} [name] @param {number[]} [notes] */
function letUp(name, notes) { for (const [key, k] of [...pressed]) if (!notes || notes.some(n => key === name + '/' + n)) k.off(); }

// what of a song a track of it needs to sound as it does there
const PARTS = ['micro', 'tables', 'cubes', 'paths', 'tuning', 'ref', 'machine', 'fx', 'key', 'scale', 'bpm', 'swing', 'swingDiv', 'meter'];
const Ops = window.S88Ops, E = window.S88Edits;
/** the pattern that track T plays in section K, or the first of its that has notes @param {number} t @param {number} k */
const played = (t, k) => {
  const tr = M.song.tracks[t], at = tr?.patterns[E.sceneOf(M.song, k)?.pats[t] ?? -1];
  return at?.notes.length ? at : tr?.patterns.find(p => p.notes.length);
};
/** what track T plays in section K, alone, on its own sound and through its own effects. null: it plays nothing that can be @param {number} t @param {number} k */
function alone(t, k) {
  const now = /** @type {any} */ (M.song), tr = now.tracks[t], pat = tr && tr.mode !== 4 && played(t, k);
  if (!pat) return null;
  const s = sample(() => [], { notes: [] });
  for (const q of PARTS) if (now[q] !== undefined) s[q] = Ops.clone(now[q]);
  s.tracks[0] = { ...Ops.clone({ ...tr, patterns: [pat], clips: [] }), cur: 0, out: 0, mute: 0, solo: 0, free: 0, freeze: null };
  return s;
}
/** a song that plays one sound, in the key, the tuning and the tempo of the open one, where that has something in it @param {any} s */
function inKey(s) {
  const now = /** @type {any} */ (M.song), tr = s.tracks[0];
  if (!now.tracks.some((/** @type {Track} */ x) => x.clips?.length || x.patterns.some(p => p.notes.length))) return s;
  for (const k of ['bpm', 'swing', 'swingDiv', 'key', 'scale', 'tuning']) if (now[k] !== undefined) s[k] = Ops.clone(now[k]);
  if (tr.mode > 2) return s;
  const scale = scaleOf(now), by = now.key > 6 ? now.key - 12 : now.key || 0;
  for (const n of tr.patterns[0].notes) {
    const to = n.n + by;
    n.n = scale.length && scale.length < 128 ? nearest(scale, to) : to;
  }
  return s;
}
/** the bar from which track T (or one drum of it) is heard: in the section one is in, else the first that has it, or null */
function barWith(/** @type {number} */ t, /** @type {number | undefined} */ pad) {
  const s = M.song, tr = s.tracks[t], at = Math.floor(A.playing() ? M.heardSteps() / 16 : A.U.arrange.stopBar ?? 0);
  if (!tr) return null;
  const spans = s.sections.flatMap((x, k) => {
    const pat = tr.patterns[E.sceneOf(s, k)?.pats[t] ?? -1], from = E.sectionStart(s, k);
    return pat?.notes.some(n => pad == null || n.n === pad) ? [/** @type {[number, number]} */ ([from, from + x.bars * (x.repeat || 1)])] : [];
  });
  if (!spans.length && tr.clips?.length) return Math.floor(Math.min(...tr.clips.map(c => c.at)) / 16);
  return (spans.find(([a, b]) => a <= at && at < b) || spans[0])?.[0] ?? null;
}
/** a phrase, on the sound of a track that has nothing to play yet, or on a plain one where it has no sound either */
function phraseOn(/** @type {any} */ tr, /** @type {string} */ type) {
  const sounds = tr && tr.mode !== 4 && (tr.mode === 3 || tr.patch?.name !== 'INIT'), L = window.S88L;
  if (!sounds && type === 'PITCHLAB') return sung();
  const ops = sounds ? ['mode', 'patch', 'kit'].filter(k => tr[k] !== undefined).map(k => (k === 'mode' ? Ops.set : Ops.replaceSound)(['tracks', 0, k], Ops.clone(tr[k])))
    : [Ops.replaceSound(['tracks', 0, 'patch'], /** @type {any} */ (L.patchFrom(L.presetNamed('patches', 'POLY SYNTH'))))];
  return sample(() => ops, { notes: [[0, 60, 6, 100], [8, 64, 6, 100], [16, 67, 12, 100]] }, { drums: tr?.mode === 3 });
}
/** the song to hear an effect in: this one, with the effect in it, where only what it is for plays, from a bar that has notes. What
 *  has none of its own yet plays a phrase. at: { t }, { t, pad }, { g: a bus, -1 the whole song }, or { t, newBus } for one on a new bus
 *  that the track sends to. part: which of a lab's effects @param {string} type @param {{ t: number, pad?: number, g?: number, newBus?: boolean, part?: number }} at */
function withEffect(type, at) {
  const now = M.song, t = at.g != null ? now.tracks.findIndex(x => x.out === /** @type {number} */ (at.g) + 1) : at.t, bar = barWith(t, at.pad);
  const s = /** @type {any} */ (bar == null ? phraseOn(now.tracks[t], type) : Ops.clone(now)), one = s.tracks[bar == null ? 0 : t];
  if (bar != null) {
    for (const x of [...s.tracks, ...(s.buses || [])]) x.solo = 0;
    if (at.g !== -1) (at.g != null ? s.buses[at.g] : one).solo = 1; // (the master's: the whole song)
    one.mute = 0;
    if (at.pad != null) for (const p of one.patterns) p.notes = p.notes.filter((/** @type {Note} */ n) => n.n === at.pad);
  }
  let x = /** @type {any} */ (M.insert({ type }));
  if (at.part != null && at.part >= 0) x.p = /** @type {any} */ (M).labPart(type, at.part);
  // The audition song is private. Let the preview capture and age a short phrase.
  if (type === 'LOOPLAB') x.p.splice(0, 4, 1, 4, 2, 60);
  const program = /** @type {any} */ (window).S88Micro?.OWN?.[type];
  if (program) {
    s.micro = [...(s.micro || []), Ops.clone(program)];
    x = A.userInsert(s, s.micro.length - 1);
  }
  const grid = /** @type {any} */ (M).gridOf;
  if (at.newBus) {
    const k = s.buses.push(/** @type {any} */ (M).newBus(s.buses.length, grid(null, [{ ...x, mix: 100 }]))) - 1;
    one.sends = s.buses.map((/** @type {unknown} */ _, /** @type {number} */ j) => (j === k ? 80 : one.sends?.[j] || 0));
  } else if (at.pad != null && one.kit?.[at.pad]) {
    const st = one.kit[at.pad].strip || /** @type {any} */ (M).PAD_STRIP_DEFAULTS();
    one.kit[at.pad].strip = { ...st, ...grid(st, [...(st.inserts || []), x]) };
  } else {
    const into = at.g === -1 ? (s.mix ||= {}) : at.g != null && bar != null ? s.buses[at.g] : one, has = (into.inserts || []).filter((/** @type {Insert} */ q) => q && q.type !== 'OFF');
    Object.assign(into, grid(into, [...has, x]));
  }
  return { song: s, at: bar || 0 };
}

// The room's own cleanup may never run after an uncaught exception.
function abandon() {
  if (!preview) return;
  M.stopPreview();
  M.flush?.();
}
for (const event of ['pagehide','error','unhandledrejection'])
  window.addEventListener?.(event,abandon);

A.audition = { recording: () => !!recording(), nearest,scaleOf,grid,hold, sample,sung,plain,padAt, alone,inKey,withEffect, hasSound,seated,strike,letUp, /** no engine for them here */ get bandless() { return band.none; },
  exportSong() {
    const own = window.S88Doc.own();
    return preview?.owner === 'chalk' ? (preview.exportSong || preview.play)(own) : own;
  },
  lane: (/** @type {string} */ id) => preview?.comp?.id === id ? preview.lane ?? -1 : -1,
  holds: owner => preview?.owner === owner };
})();
