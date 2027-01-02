// STELLATE 88 core: what every page shares (the song in front, the selection, the transport's chart, parameter ramps) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const L = window.S88L;
const Doc = window.S88Doc;
const O = window.S88Ops;
const E = window.S88Edits;
const X = window.S88Transport;
const A = window.S88App, C = window.S88C;
 // (the core's shared logic, os/app, read through)
// A quarter note is one beat. Length and launch quantisation are independent.
A.durationSteps=[1,2,3,4,6,8,12,16,24,32,48,64];
A.durationName=n=>{
  if (!n) return 'Free';
  if (n===1) return '1/16';
  if (n===2) return '1/8';
  if (n===3) return 'Dotted 1/8';
  if (n%16===0) return n===16?'1 bar':n/16+' bars';
  if (n%8===0 && n>16) return n/16+' bars';
  return n===4?'1 beat':n/4+' beats';
};
// SPL and the Record picker share the same sixteenth-note clock. Accept
// equivalent units too, so "4 beats" still works when the picker says "1 bar".
const times=/** @type {Record<string,number>} */ ({
  '1/4':4,'dotted 1/4':6,'1/2':8,'dotted 1/2':12
});
for (let n=1;n<=64;n++) {
  times[A.durationName(n).toLowerCase()]=n;
  times[n/4+(n===4?' beat':' beats')]=n;
  times[n+(n===1?' step':' steps')]=n;
}
A.tapeTimes=Object.fromEntries(Object.entries(times).filter(([,n])=>n<=16));
A.durationWords=new Map([
  ['loop.length',{...times,free:0}],
  ['loss.length',times],
  ['insert.duration',{...A.tapeTimes,'free ms':0}]
]);
A.pages = [];
 // {key, name, icon, tip}
A.add = p => { A.pages.push(p); return p; };
A.page = key => A.pages.find(p => p.key === key);
// ======================================================================= what is selected (the store)
const U = A.U = window.S88State.U;
A.song = () => M.song;
// (A.tr, A.patch, A.selectTrack, A.inserts, A.padName: the core's, os/core/commands.js, read through)
// a page that needs something of the selected sound: TABLE needs a wave cube operator. why(key): the reason it is
// closed, or '' when it is open
A.PAGE_NEEDS = { table: () => ((A.patch() || {}).ops || []).some(o => o && o.type === 'TABLE') ? '' : 'Choose a wave cube as a sound source first' };
A.pageWhy = key => A.PAGE_NEEDS[key] ? A.PAGE_NEEDS[key]() : '';
// a go.<page> command for each page a surface has registered (A.pages), asked again as pages are added
A.pageCmds = () => A.pages.forEach(p => { if (!C.get('go.' + p.key)) C.def({ id: 'go.' + p.key, args: {}, scope: 'global', label: p.name, icon: p.icon, tip: () => A.pageWhy(p.key) || p.tip, gen: () => ({}),
  when: () => !A.pageWhy(p.key), whyNot: () => A.pageWhy(p.key), needs: p.key === 'table' ? () => A.ofKind(C.ctx(), A.U.op, 'TABLE') : undefined,
  run: () => { if (p.key === 'table') { const ops = A.patch().ops || []; if (!ops[A.U.op] || ops[A.U.op].type !== 'TABLE') A.U.op = Math.max(0, ops.findIndex(o => o && o.type === 'TABLE')); } Host.go(p.key); } }); });
A.pattern = () => { const t = A.tr(); return t.patterns[A.patternIndex(U.track)] || t.patterns[0]; };
// As the engine does it (Process.cpp, soloPlan): a bus's mute and solo are on the bus, so what plays into it still sends elsewhere,
// and a bus soloed is heard with what comes to it, by its output or by a send.
A.trackListen = (s,tr) => {
  const buses=s.buses || [], bus=buses[(tr.out || 0)-1];
  if (tr.mute) return {silent:true,label:'MUTED',reason:'Track muted'};
  const solo=buses.map((_,g)=>g).filter(g=>buses[g].solo), into=[(tr.out || 0)-1].concat((tr.sends || []).flatMap((v,k)=>v>0 ? [k] : [])).filter(g=>g>=0);
  const by=solo.find(g=>into.some(k=>A.busReaches(s,k,g)));
  if (!tr.solo && by==null && (solo.length || s.tracks.some(t=>t.solo))) return {silent:true,label:'OUT OF SOLO',reason:'Another track or bus is soloed'};
  const name=bus?.name || 'Bus';
  if (bus?.mute) return {silent:false,label:'BUS MUTED',reason:name+' is muted. Track sends still work.'};
  if (tr.solo) return {silent:false,label:'SOLO',reason:'Track soloed'};
  if (by!=null) return {silent:false,label:'BUS SOLO',reason:'Soloed with '+(buses[by].name || 'Bus')};
  return {silent:false,label:'',reason:''};
};
A.drum = () => A.tr().mode === 3;
A.mono = () => { const m = A.tr().mode; return m === 1 || m === 2; };
 // (the core opens a page through the host)
A.playing = () => !!(M.transport && M.transport.playing);
// A stopped playhead is on the ruler. Patterns use the base tempo, independently of the ruler.
A.tempoCell = () => !A.playing() ? (U.arrange.stopBar ?? 0) * 16 : M.transport.mode === 'PATTERN' ? null : M.heardSteps();
A.playStep = t => {
  if (U.roll.editCell?.t === t && (M.status?.cur?.[t] ?? M.song.tracks[t]?.cur) !== U.roll.editCell.p) return null;
  const tr = M.song.tracks[t]; const ps = M.playSteps ? M.playSteps[t] : tr && /** @type {Track & { playStep?: number }} */ (tr).playStep; return A.playing() && ps != null && ps >= 0 ? ps : null; };
// ======================================================================= the song: the kernel's store
A.commit = () => { if (M.commit) M.commit(); };
// (undo and redo are the core's: os/app/song.js, A.undo and A.redo, read through V)
A.canUndo = Doc.canUndo;
A.canRedo = Doc.canRedo;
A.resetHistory = () => Doc.clearHistory();
A.dispatch = (ops, label) => Doc.dispatch(ops, { label });
// a song in, as one undo step. One the kernel refuses leaves the song that was here, and says why (with o.quiet, the caller does: A.songNo)
A.songNo = '';
/** why the song would not take these changes, '' when it would: for a command that must say so before it is run
 * @param {CommandCtx} c @param {Op[]} ops */
A.songRefuses = (c, ops) => { let s = c.s; for (const op of ops) { const why = window.S88Schema.checkOp(s, op)[0]; if (why) return why; s = O.apply(s, op); } return ''; };
/**
 * @param {RawSong | string} s
 * @param {string} label
 * @param {boolean} [quiet]
 * @param {string | null} [name]
 * @param {boolean} [opening]
 * @param {() => void} [beforeLoad]
 */
function songIn(s, label, quiet, name, opening, beforeLoad) {
  const n = Doc.errors.length;
  A.songNo = '';
  if (Doc.load(s, { undoable: true, opening, label, name, quiet: true, reportVideo: !quiet, beforeLoad })) return true;
  A.songNo = (Doc.errors[n] || '').replace(/^.*? refused: [^:]*: /, '') || 'it was refused';
  const title = name || (typeof s === 'object' && s?.name) || 'That song';
  if (!quiet)
    window.S88Host.say(A.songNo === M.earlySong ? A.songNo : title + ' cannot be opened: ' + A.songNo);
  return false;
}
// replace the whole song (new, open, build): one undo step brings the old one back (o.label: the step's name). False when it was refused
A.setSong = (json, name, o = {}) => {
  if (!songIn(json, o.label || 'NEW SONG', o.quiet, name, o.opening, o.beforeLoad)) return false;
  if (A.playing() && M.stop) M.stop();
  if (o.label === 'NEW SONG' || o.label === 'OPEN') M.acceptSong();
  U.track = Math.min(U.track, M.song.tracks.length - 1); A.selectPad(0); U.roll.sel = []; return true;
};
// replace the whole song without stopping (COMPOSE's MIX IN): playing, the engine takes it at the next bar, the
// arrangement's place kept (replaceSong, docs/STELLATE88.md 34); one undo step, undone the same way
A.replaceSong = (json, label, opening) => {
  if (!songIn(json, label || 'SONG', true, null, opening)) return false;
  if (M.replaceSoon) M.replaceSoon(); // (it is sent a moment from now, not by the edit itself)
  U.track = Math.min(U.track, M.song.tracks.length - 1); A.selectPad(0); U.roll.sel = [];
  return true;
};
// ======================================================================= the transport's statechart
// (the space bar plays the song at start, whatever mode the engine was left in: it looped the scene, so the SCENE
// button was lit before anyone pressed it, and pressing it stopped the music)
A.chart = () => U.transport || (U.transport = X.initial({ armed: !!(M.transport && M.transport.rec) }));
A.sectionAtBar = bar => { const s = M.song; let b = 0; for (let k = 0; k < s.sections.length; ++k) { const n = s.sections[k].bars * (s.sections[k].repeat || 1); if (bar < b + n) return k; b += n; } return -1; };
// the scene playing now: the song's section's, the one looping (or launched, waiting for the bar), or (stopped) the
// current scene
A.playingScene = () => {
  const s = M.song, T = M.transport || {};
  if (!A.playing()) return (s.curScene || 0) | 0;
  if (M.status && M.status.scene >= 0 && s.scenes[M.status.scene]) return M.status.scene;
  if (T.mode === 'SONG') { const k = A.sectionAtBar((T.posSteps || 0) / 16); if (k >= 0) return Math.max(0, E.sceneIndex(s, s.sections[k].scene)); }
  return (s.curScene || 0) | 0;
};
// a section of scene i, for the song to play it from: the chosen one if it is that scene's, else its first; -1: none
A.sectionOfScene = i => { const s = M.song, id = (s.scenes[i] || {}).id, at = U.arrange.at | 0; if (s.sections[at] && s.sections[at].scene === id) return at; return s.sections.findIndex(x => x.scene === id); };
A.transport = ev => {
  if (typeof ev === 'object' && (ev.type === 'LAUNCH_PATTERN' || ev.type === 'LAUNCH_SCENE')) delete U.roll.editCell;
  if (ev && typeof ev === 'object' && ev.type === 'LAUNCH_SCENE' && ev.k == null) ev = Object.assign({}, ev, { k: A.sectionOfScene(ev.i) });
  A.followEngine(); // (what plays may have been started or stopped by something else: a host, a page of its own)
  const r = X.next(A.chart(), ev); U.transport = r.state;
  const locate = (/** @type {number | { bar: number, preview?: SplTransition['steps'] }} */ x) => { if (M.flush) M.flush(); if (M.call) M.call('locate', x); };
  const curScene = (/** @type {number} */ i) => { if (M.song.curScene !== i && M.song.scenes[i]) Doc.dispatch([O.set(['curScene'], i)], { label: 'SCENE' }); };
  for (const [kind, a, b] of r.effects) {
    switch (kind) {
      case 'mode': if (M.transport) M.transport.mode = a; break; // (always sent: the engine's may have moved since the last status)
      case 'at': U.arrange.at = a; break;
      // the song from section a (playing: from the next bar; stopped: where PLAY starts)
      case 'song': locate(a); break;
      case 'songBar': { const k = A.sectionAtBar(a); if (k >= 0) U.arrange.at = k; locate(b ? { bar: a, preview: b } : { bar: a }); break; }
      // SCENE while the song plays: the scene playing loops, from the next bar
      case 'loopHere': curScene(A.playingScene()); if (M.flush) M.flush(); if (M.call) M.call('loopScene', true); break;
      // PLAY while a scene loops: the song from the next bar, from that scene's section (or the chosen one)
      case 'songFromLoop': { const k = A.sectionOfScene(A.playingScene()), at = k >= 0 ? k : Math.min(U.arrange.at | 0, M.song.sections.length - 1);
        if (at >= 0) { U.arrange.at = at; locate(at); } else if (M.call) M.call('loopScene', false); break; }
      case 'rec': if (M.transport && M.transport.rec !== a) M.transport.rec = a; break;
      case 'play': if (M.start) M.start(); if (M.flush) M.flush(); M.play(); break;
      // the song stopped stays where it stopped: its section chosen (PLAY goes on from it), FORM's point there; STOP
      // again, or PLAY after another section is chosen, moves it (docs/CUBE.md, FORM's play position)
      case 'fromAt': { const n = M.song.sections.length, k = Math.min(U.arrange.at | 0, n - 1); if (k >= 0) { if (k !== A.sectionAtBar(U.arrange.stopBar ?? -1)) U.arrange.stopBar = null; locate(k); } break; }
      case 'stopAt': { const bar = (M.heardSteps ? M.heardSteps() : 0) / 16, k = A.sectionAtBar(bar); if (k >= 0) { U.arrange.at = k; U.arrange.stopBar = bar; } break; }
      case 'home': U.arrange.stopBar = null; if (M.song.sections.length) { U.arrange.at = 0; locate(0); } break;
      case 'stop': M.stop(); break;
      case 'allOff': if (A.auditionStop) A.auditionStop(false); if (M.allOff) M.allOff(); break;
      case 'cur': Doc.dispatch([O.set(['tracks', a, 'cur'], b)], { label: 'PATTERN' }); break;
      case 'queue': if (M.flush) M.flush(); if (M.call) M.call('queuePattern', a, b); break;
      case 'sceneNow': Doc.dispatch(E.sceneNow(M.song, a == null ? M.song.curScene || 0 : a), { label: 'SCENE' }); if (M.flush) M.flush(); if (M.call) M.call('launchScene', a == null ? M.song.curScene : a); break;
      case 'curScene': curScene(a); break;
      case 'scene': if (M.flush) M.flush(); if (M.call) M.call('launchScene', a); break;
      case 'locate': U.arrange.at = Math.max(0, M.song.sections.findIndex(x => x.scene === (M.song.scenes[a] || {}).id)); break;
      default: break;
    }
  }
  return r.state;
};
// the engine (or the host) moved the transport: the chart follows
A.followEngine = () => { if (!M.transport) return; const st = A.chart(), now = st.state !== 'STOPPED'; if (now !== !!M.transport.playing) U.transport = X.fromEngine(st, M.transport); };
// ======================================================================= ramps in the engine, or here
A.ramp = (param, value, smooth, local) => {
  L.api('ramp', param, value, smooth);
  if (!M.call && local) { // no engine ramps: set it here
    local.set(value);
  }
};
// ======================================================================= shared drawing
A.noteName = n => M.noteName(n);
A.keyName = () => M.NOTE_NAMES[M.song.key || 0] + ' ' + M.song.scale;
// the chord track (song.prog), as chords: [{bar, len, text, root, notes}]
A.chords = () => {
  const s = M.song, prog = (s.prog && s.prog.text || '').trim().split(/\s+/).filter(Boolean), bars = Math.max(1, s.prog && s.prog.bars || 1);
  return prog.map((t, i) => ({ i, text: t, bar: i * bars, len: bars, notes: A.chordNotes(t) }));
};
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
// pitch classes of a chord symbol: a Roman numeral in the song's scale, or a chord name
A.chordNotes = sym => {
  const s = M.song, sc = M.scaleSteps(s.scale || 'MINOR') || M.SCALES.MINOR;
  const m = /^(b|#)?([ivIV]+)(.*)$/.exec(sym);
  if (m && ROMAN.includes(m[2].toUpperCase())) {
    const deg = ROMAN.indexOf(m[2].toUpperCase()), acc = m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0;
    if (sc.length >= 7) return [0, 2, 4].concat(/7/.test(m[3]) ? [6] : []).map(k => (((s.key || 0) + sc[(deg + k) % 7] + acc) % 12 + 12) % 12);
    return [((s.key || 0) + sc[deg % sc.length]) % 12];
  }
  const n = /^([A-G])(#|b)?(m(?!aj))?(.*)$/.exec(sym); if (!n) return [];
  const root = /** @type {Record<string, number>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 })[n[1]] + (n[2] === '#' ? 1 : n[2] === 'b' ? -1 : 0);
  const iv = n[3] ? [0, 3, 7] : [0, 4, 7]; if (/7/.test(n[4])) iv.push(/maj7/.test(n[4]) ? 11 : 10);
  return iv.map(k => ((root + k) % 12 + 12) % 12);
};
// ======================================================================= tracks: 1 to 16, as composed edits
A.maxTracks = () => M.MAX_TRACKS || 16;
// (apart: it plays in no scene yet)
A.addTrack = (o, how) => {
  const s = M.song; if (s.tracks.length >= A.maxTracks()) return Host.say(A.maxTracks() + ' tracks is the most');
  // (in a song whose parts play what is drawn, so does a new one)
  const pitched = s.tracks.filter(t => t.mode < 3); if (o && o.follow == null && (o.mode || 0) < 3 && pitched.length && pitched.every(t => t.follow === 'OFF')) o = { ...o, follow: 'OFF' };
  const ops = E.addTrack(s, o).map(x => (how?.apart && x.op === 'set' && x.path[2] === 'pats' ? O.set(x.path, x.value.slice(0, -1).concat(-1)) : x));
  if (Doc.dispatch(ops, { label: how?.label || 'ADD TRACK' })) { A.selectTrack(M.song.tracks.length - 1); if (!Doc.looked()) Host.say('Added ' + A.tr().name); }
};
A.dupTrack = i => {
  if (!Doc.dispatch(E.duplicateTrack(M.song, i), { label: 'DUPLICATE TRACK' })) return false;
  A.selectTrack(i + 1);
  Host.say('Duplicated ' + M.song.tracks[i].name);
  return true;
};
A.removeTrack = i => {
  const name = M.song.tracks[i]?.name;
  if (!Doc.dispatch(E.removeTrack(M.song, i), { label: 'REMOVE TRACK' })) return false;
  A.selectTrack(Math.min(i, M.song.tracks.length - 1));
  Host.say('Removed ' + name);
  return true;
};
A.moveTrack = (from, to) => {
  if (!Doc.dispatch(E.moveTrack(M.song, from, to), { label: 'MOVE TRACK' })) return false;
  A.selectTrack(to);
  return true;
};
// Report a command's result only once the store has accepted its ops: the words to say, or what to do then.
/** @type {WeakMap<Op, string | (() => void)>} */
const messages = new WeakMap();
/** a file handed to the person. Where nothing can take it, that is said, and it is false @param {string} name @param {Uint8Array} bytes @param {string} mime @returns {boolean} */
A.give = (name, bytes, mime) => Host.download(name, bytes, mime) || (Host.say('Nothing here can take a file'), false);
/** words copied, and said so only when they were. done: what to say then */
A.copyText = async (text, done) => { const ok = await Host.copy(text); Host.say(ok ? done : 'Nothing here can copy for you: choose the words and copy them'); return ok && { copied: text.length }; };
A.sayOnEdit = (ops, message) => {
  if (ops[0]) messages.set(ops[0], message);
  return ops;
};
Doc.followers.push((_why, ops) => {
  for (const op of ops) {
    // (a track that is moved, or moved back, is in front as it was, and so are the notes chosen on it)
    if (op.op === 'move' && op.path.length === 1 && op.path[0] === 'tracks') {
      const { at: from, to } = /** @type {{ at: number, to: number }} */ (/** @type {unknown} */ (op)), goes = (/** @type {number} */ t) => (t === from ? to : from < t && t <= to ? t - 1 : to <= t && t < from ? t + 1 : t);
      U.track = goes(U.track); if (U.roll.selKey) U.roll.selKey = U.roll.selKey.replace(/^\d+/, n => String(goes(+n)));
      if (U.roll.pat) U.roll.pat.t = goes(U.roll.pat.t);
    }
    const message = messages.get(op);
    if (typeof message === 'function') { messages.delete(op); message(); } else if (message) { messages.delete(op); Host.say(message); }
  }
});

// ======================================================================= presets, by where you are (one rule)
// presetPicker(context) -> {kind, title, items: [{name, cat, src, rec}]}: only what fits. context: {for: 'kit' | 'pad' |
// 'patch' | 'insert' | 'fx' | 'mangles' | 'grooves' | 'library' | 'voice', t, slot, pad}; omitted, it is the selected track's sound (a kit
// on a drum track, the pad's sound with a pad chosen, the patch otherwise). Load with the command preset.load.
// the ops that load a preset: what (a presetPicker item's rec), into where (the same context)
A.presetOps = (cx, rec) => {
  const s = M.song, t = cx.t != null ? cx.t : A.U.track, tr = s.tracks[t], P = ['tracks', t], ops = [];
  const want = cx.for || (tr.mode === 3 ? (cx.pad != null ? 'pad' : 'kit') : 'patch');
  if (want === 'kit') {
    const kit = rec.kit ? rec.kit.map((p, k) => M.patch(Object.assign({ note: 36 + k }, A.clone(p)))) : A.INIT.kit();
    while (kit.length < M.MIN_PADS) kit.push(Object.assign(A.INIT.patch(), { name: 'PAD ' + (kit.length + 1), note: 36 + kit.length }));
    if (tr.mode !== 3) ops.push(O.set(P.concat('mode'), 3));
    ops.push(O.replaceSound(P.concat('kit'), kit.slice(0, M.MAX_PADS)));
  } else if (want === 'pad') { // (a kit's pad keeps its own note, the pitch it plays at, as a whole kit loaded does: its sound as made)
    const pad = cx.pad != null ? cx.pad : A.U.pad, own = rec.name.includes(' · ') && rec.patch && typeof rec.patch.note === 'number' ? rec.patch.note : 36 + pad;
    ops.push(O.replaceSound(P.concat('kit', pad), Object.assign(L.patchFrom(/** @type {PresetRec} */ (rec)), { note: own }))); }
  else if (want === 'patch') ops.push(O.replaceSound(P.concat('patch'), L.patchFrom(/** @type {PresetRec} */ (rec))));
  else if (want === 'insert') ops.push(...A.insertOps(t, list => {
    const slot = cx.slot || 0, x = /** @type {Insert} */ (Object.assign({ on: 1 }, A.clone(rec.insert)));
    if (slot < 0 || slot >= 15) return list;
    while (list.length < slot) list.push(M.insert({ type: 'OFF' }));
    delete x.rack; // An individual insert preset belongs to the track.
    if (list[slot]?.cell != null) x.cell = list[slot].cell;
    list[slot] = x;
    return list;
  }));
  else if (want === 'fx' && rec.slot) { const b = cx.slot != null ? (s.buses || [])[cx.slot] : null; // (onto a bus in place of its first effect, or on a bus of its own)
    if (b) ops.push(...A.insOps(s, { g: /** @type {number} */ (cx.slot) }, l => { const x = M.insert(A.clone(rec.slot)); if (l[0]?.cell != null) x.cell = l[0].cell; l[0] = x; return l; }), ...(rec.slot.ret != null ? [O.set(['buses', /** @type {number} */ (cx.slot), 'level'], rec.slot.ret)] : []));
    else if ((s.buses || []).length < M.MAX_BUSES) { const bus = A.busWith(s, { preset: A.clone(rec.slot), name: rec.name }); if (rec.slot.ret != null) bus.level = rec.slot.ret; ops.push(O.set(['buses'], (s.buses || []).concat([bus]))); } }
  else if (want === 'mangles') { // onto the pattern, or an operator's MANGLE tab (cx.op: as many as it holds)
    if (cx.op != null && A.soundPath) ops.push(O.set(A.soundPath(window.S88C.ctx()).concat('ops', cx.op, 'mangles'), A.clone(rec.mangles || []).slice(0, M.MAX_OP_MANGLES || 2)));
    else ops.push(O.set(P.concat('patterns', A.patternIndex(t), 'mangles'), A.clone(rec.mangles || []))); }
  else if (want === 'op') { // an OPERATOR SOUND into one operator: its settings, the operator's own MANGLE chain kept
    const sp = A.soundPath ? A.soundPath(window.S88C.ctx()) : P.concat('patch'), k = cx.op != null ? cx.op : A.U.op | 0, cur = /** @type {Operator | undefined} */ (O.get(s, sp.concat('ops', k)));
    if (cur && rec.op) { const o = A.clone(rec.op); if (Array.isArray(cur.mangles) && cur.mangles.length) o.mangles = A.clone(cur.mangles); ops.push(O.set(sp.concat('ops', k), o)); } }
  else if (want === 'voice') { // the singer's voice: its values, and the type it was made from (the VOICE menu says it)
    const sp = A.soundPath ? A.soundPath(window.S88C.ctx()) : P.concat('patch'), pt = /** @type {Patch | undefined} */ (O.get(s, sp)), k = cx.op != null ? cx.op : pt?.ops ? pt.ops.findIndex(o => o.type === 'VOICE') : -1;
    if (pt?.ops && k >= 0 && pt.ops[k] && pt.ops[k].type === 'VOICE' && rec.voice) {
      const o = pt.ops[k], at = sp.concat('ops', k);
      ops.push(O.set(at.concat('voice'), A.clone(rec.voice)));
      if (typeof rec.type === 'number' && rec.type !== o.voiceType) ops.push(O.set(at.concat('voiceType'), rec.type));
      if (o.len) ops.push(O.set(at.concat('len'), 0));
    } }
  else if (want === 'grooves' || want === 'library') { // (THE LIBRARY's: the pattern alone, its tempo left as the song has it)
    const p = A.patternIndex(t); ops.push(...E.replacePattern(s, t, p, A.clone(/** @type {NonNullable<PickRec['pattern']>} */ (rec.pattern))));
    // a groove that has its feel (the factory's): the song takes its swing and what it swings (BLUES's 8ths, HIP HOP's
    // 16ths: the composer's feel, docs/STELLATE88.md 28). Never its tempo: a preset doesn't change the song's speed
    // (Paul, 2026-12-12: "When I add a preset to a track don't speed the tempo")
    if (want === 'library') return ops;
    const feel = rec.feel && L.band && L.band().feelOf ? L.band().feelOf(rec.feel) : null;
    const swing = typeof rec.swing === 'number' ? rec.swing : NaN; // (a number, or none)
    if (swing >= 50 && swing <= 75 && swing !== s.swing) ops.push(O.set(['swing'], swing));
    const div = feel ? feel.div : swing > 50 ? 16 : null;
    if (div && div !== s.swingDiv) ops.push(O.set(['swingDiv'], div));
  }
  return ops;
};

// THE LIBRARY: the factory's drum patterns and its genres' themes (the band's, ui/stellate.js), the themes in the song's
// key and scale (docs/STELLATE88.md 50)
A.patternLibrary = () => { L.loadPresets('library'); const b = L.band(); return b && typeof b.library === 'function' ? /** @type {PickRec[]} */ (/** @type {unknown} */ (b.library(M.song.key, M.scaleSteps(M.song.scale || 'MINOR') || M.SCALES.MINOR))) : []; };
// the factory patches' operators of a kind, each an OPERATOR SOUND named for its patch (a second of the same kind in one
// patch: its letter after the name); the same operator twice offered once
/** @type {Map<string, PickRec[]>} */
const opCache = new Map();
A.opPresets = (/** @type {string} */ ty) => {
  if (!ty || ty === 'OFF') return [];
  const src = /** @type {PickRec[]} */ (L.loadPresets('patches') || []), key = ty + ':' + src.length;
  if (opCache.has(key)) return /** @type {PickRec[]} */ (opCache.get(key));
  /** @type {PickRec[]} */ const out = []; const seen = new Set();
  for (const p of src) { if (!p.patch || /^(INIT|DRUMS?|PERC)$/i.test(p.cat || '')) continue; const full = L.patchFrom(/** @type {PresetRec} */ (p)); if (!full.ops) continue; const ks = full.ops.map((o, k) => o.type === ty && o.level > 0 ? k : -1).filter(k => k >= 0);
    for (const k of ks) { const o = A.clone(full.ops[k]); delete o.mangles; const sig = JSON.stringify(o); if (seen.has(sig)) continue; seen.add(sig);
      out.push(/** @type {PickRec} */ ({ name: p.name + (ks.length > 1 ? ' ' + 'ABCD'[k] : ''), cat: 'FROM ' + (p.cat || 'PATCHES'), src: 'ROM', op: o })); } }
  opCache.set(key, out); return out;
};
A.presetPicker = (cx = {}) => {
  const t = cx.t != null ? cx.t : U.track, tr = M.song.tracks[t], drum = tr.mode === 3;
  const want = cx.for || (drum ? (cx.pad != null ? 'pad' : 'kit') : 'patch');
  const users = (/** @type {string} */ kind) => (L.user[kind] || []).map(u => { try { return Object.assign({ src: 'USER', cat: 'USER' }, typeof u.json === 'string' ? JSON.parse(u.json) : u.json, { name: u.name }); } catch (e) { return null; } }).filter(Boolean);
  // the factory files' own shapes, read as one: an effect's slot (fx), a chain's modes (tracks: 'MONO' ... 'ALL'), a
  // groove's pattern (drums on a drum track, the bass line elsewhere)
  const shape = (/** @type {PickRec} */ p) => {
    const o = window.S88Drawers.also(p, {});
    if (!o.slot && o.fx) o.slot = o.fx;
    if (!o.modes && typeof o.tracks === 'string' && o.tracks !== 'ALL') o.modes = [o.tracks];
    if (!o.pattern && (o.drums || o.bass)) { o.pattern = drum ? o.drums : o.bass; o.mode = drum ? 3 : 1; }
    return o;
  };
  const rom = (/** @type {string} */ kind) => /** @type {PickRec[]} */ (L.loadPresets(kind) || []).map(p => shape(window.S88Drawers.also(p, { src: 'ROM' })));
  const modeOk = (/** @type {PickRec} */ p) => { const ms = p.modes ? p.modes.map(x => typeof x === 'string' ? ({ POLY: 0, MONO: 1, DRUMS: 3 })[x] : x) : p.mode != null ? [p.mode] : null; return !ms || ms.includes(tr.mode === 2 ? 1 : tr.mode); };
  // a drum sound: every pad of every kit, and the patches filed as drums
  const pads = () => rom('kits').concat(users('kits')).filter(k => Array.isArray(k.kit)).flatMap(k => (k.kit || []).map((q, i) => /** @type {PickRec} */ ({ name: k.name + ' · ' + (q.name || 'PAD ' + (i + 1)), cat: k.name, src: k.src, patch: q })));
  /** @type {string | undefined} */
  let kind;
  /** @type {PickRec[]} */
  let list;
  if (want === 'kit') { kind = 'kits'; list = rom('kits').concat(users('kits')).filter(p => 'kit' in p); }
  else if (want === 'pad') { kind = 'patches'; list = pads().concat(rom('patches'), users('patches').map(shape)).filter(p => p.patch && !p.patch.instrument && (p.cat && (/DRUM|PERC|KIT/i.test(p.cat) || p.name.includes(' · ')))); }
  else if (want === 'patch') { kind = 'patches'; list = rom('patches').concat(users('patches')).filter(p => 'patch' in p &&
    // (a drum with a pitch is played on the keys as well as on a pad, and a modelled one on the keys only)
    (p.group === 'Tuned drum' || p.patch?.instrument || p.patch?.ops?.[0]?.type==='HAND' || !/^(DRUMS?|PERC)$/i.test(p.cat || ''))); }
  else if (want === 'insert') { kind = 'inserts'; list = rom('inserts').concat(users('inserts')).filter(p => p.insert); }
  else if (want === 'fx') { kind = 'fx'; list = rom('fx').concat(users('fx').map(shape)).filter(p => p.slot); }
  else if (want === 'mangles') { // (a set fits when this track can run every mangle in it; cx.all: the ones that do not too, marked)
    kind = 'mangles'; const can = new Set(D.manglesFor(cx.op != null ? 0 : tr.mode).map(d => d.type)), fits = (/** @type {PickRec} */ p) => /** @type {Mangle[]} */ (p.mangles).every(m => can.has(m.type));
    list = rom('mangles').concat(users('mangles').map(shape)).filter(p => Array.isArray(p.mangles) && (cx.all || fits(p))).map(p => Object.assign({}, p, { fits: fits(p), kind: typeof p.tracks === 'string' ? p.tracks : Array.isArray(p.modes) && p.modes.length === 1 ? ({ 0: 'POLY', 1: 'MONO', 3: 'DRUMS' })[p.modes[0]] || String(p.modes[0]) : 'ALL' })); }
  else if (want === 'voice') { kind = 'voices'; list = rom('voices').concat(users('voices')).filter(p => p.voice); }
  else if (want === 'op') { // OPERATOR SOUNDS: the kind of the operator's own (the written ones, then the factory patches' operators of that kind)
    kind = 'ops'; const sp = A.soundPath ? A.soundPath(window.S88C.ctx()) : ['tracks', t, 'patch'], pt = /** @type {Patch | undefined} */ (O.get(M.song, sp)), o = pt?.ops?.[cx.op != null ? cx.op : A.U.op | 0], ty = o ? o.type : 'OFF';
    list = rom('ops').concat(users('ops')).filter(p => p.op && p.op.type === ty).concat(A.opPresets(ty)); }
  else if (want === 'library') { kind = 'library'; list = A.patternLibrary().concat(users('library')).filter(p => p.pattern && Array.isArray(p.pattern.notes) && (p.mode === 3) === drum); }
  else if (want === 'grooves') { kind = 'grooves'; list = rom('grooves').concat(users('grooves').map(shape)).filter(p => p.pattern && Array.isArray(p.pattern.notes) && (p.mode == null || (p.mode === 3) === drum)); }
  else list = [];
  const TITLE = { op: 'OPERATOR SOUNDS', kit: 'KITS', pad: 'DRUM SOUNDS', patch: 'SOUNDS', insert: 'INSERTS', fx: 'EFFECTS', mangles: 'MANGLE CHAINS', grooves: 'GROOVES', voice: 'VOICES', library: 'THE LIBRARY' };
  const all = list.map(p => ({ name: p.name, cat: (want === 'kit' || want === 'mangles' || want === 'grooves' || want === 'op') && p.group ? String(p.group) : p.cat || (p.mode != null ? D.MODE_NAME(p.mode) : 'OTHER'), src: p.src, rec: p, fits: p.fits !== false, kind: p.kind }));
  return { kind, for: want, title: TITLE[want] || '', t, items: all, named: (/** @type {string | undefined} */ n) => window.S88Library.named(all, n) };
};
})();
