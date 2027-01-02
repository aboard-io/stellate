// STELLATE 88 core: the shell's commands: file, view, transport, keys (docs/STELLATE88.md 12) (spec 48): the page's logic and commands, no drawing.
(function () {
'use strict';
const words = window.S88L10n.t;
const Host = window.S88Host, tongue = window.S88L10n, noteWords = window.S88MusicLabels;
const LANGS = Object.keys(tongue.languages ?? {}), NAMINGS = noteWords?.NOTE_SYSTEMS ?? [];
const M = window.S88;
const D = window.S88D;
const L = window.S88L;
const P = window.S88PNG;
const C = window.S88C;
/** @param {CommandArgs} a */
const trackPreset = a => a.name && window.S88Library.named((a.kind === 'kit' ? L.presets.kits : L.presets.patches) || [], a.name);
const Doc = window.S88Doc;
const O = window.S88Ops;
const E = window.S88Edits;
const X = window.S88Transport;
const A = window.S88App, U = A.U;
const ROW1 = 31, ROW2 = 58;
const chart = () => A.chart();
// a studio that plays itself (the orbits, the garden) is on screen, or a lesson with music of its own (A.lent, ui/daw.js: lendBar): PLAY and the space bar are its own, and the song stays silent
const own = () => { const a = /** @type {any} */ (A); return !!(a.lent || (!window.S88Later || window.S88Later.ran('os/app/play-studios.js')) && a.studioPlays && a.studioPlays()); };
const ownPlay = () => { const a = /** @type {any} */ (A); if (a.lent) a.lent.play(); else a.studioPlay(); };
const playingNow = () => chart().state !== 'STOPPED';
const sceneName = (/** @type {number} */ i) => (M.song.scenes[i] || {}).name || 'the scene';
// ======================================================================= the frame's commands
const QW = 'awsedftgyhujkolp';
// (NOTES: played as written, and the chords, changed by a hand, move what is written: os/doc/chord-move.js. OFF: they do not. In the song
// both are follow OFF, the second with `still`)
const FOLLOWS = ['OFF', 'DEGREE', 'SEMITONE', 'CHORD TONES', 'NOTES'];
A.followOf = tr => (tr.mode === 3 ? 'OFF' : (tr.follow || 'DEGREE') === 'OFF' && !tr.still ? 'NOTES' : tr.follow || 'DEGREE');
const followOps = (/** @type {Song} */ s, /** @type {number} */ t, /** @type {string} */ v) => { const tr = s.tracks[t], still = v === 'OFF' && tr.mode !== 3 ? 1 : 0, follow = v === 'NOTES' ? 'OFF' : v;
  return [...((tr.follow || 'DEGREE') === follow ? [] : [O.set(['tracks', t, 'follow'], follow)]), ...((tr.still || 0) === still ? [] : [O.set(['tracks', t, 'still'], still)])]; };
const FOLLOW_TIP = ['Play the notes as written', 'Move the notes with the chord, within the scale', 'Transpose the notes by the chord root', 'Move each note to the nearest chord tone', 'Play the notes as written, and move them when a chord changes'];
A.FOLLOWS = FOLLOWS;
A.FOLLOW_TIP = FOLLOW_TIP;
// a DRUMS track's pads, muted and soloed live (track.padMute, track.padSolo: bit n is pad n), as a drum machine drops one
// instrument: pad.mute and pad.solo here; a scene's own mask is ARRANGE's (cell.pad)
A.padBit = (/** @type {Track | null | undefined} */ tr, /** @type {'padMute' | 'padSolo'} */ key, /** @type {number} */ k) => !!tr && tr.mode === 3 && !!((((tr[key] || 0) | 0) >> k) & 1);
A.padOff = (/** @type {Track | undefined} */ tr, /** @type {number} */ k) => !!((E.livePads(tr) >> k) & 1);
A.padMix = (tr,k) => {
  const mute=A.padBit(tr,'padMute',k), solo=A.padBit(tr,'padSolo',k), off=A.padOff(tr,k);
  const status=mute ? (solo?'Muted and soloed':'Muted') : solo?'Soloed':off?'Another drum is soloed':'';
  return {mute,solo,off,status,icon:mute?'mixMute':solo?'mixSolo':null};
};
const drumTracks = (/** @type {Song} */ s) => s.tracks.map((t, i) => t.mode === 3 ? i : -1).filter(i => i >= 0);
// ---- the kinds of track there are to add, each with the sound it starts from
const startLfos = () => [{}, { shape: 7 }, {}].map(o => M.lfo(Object.assign({ div: M.LFO_DIVS.indexOf('1/4') }, o)));
/** @type {Record<string, { tip: string, make: (s: Song) => any }>} */
const KINDS = {
  PLAIN: { tip: 'one plain wave, to make a sound from', make: () => ({ name: 'Synth', mode: 0, patch: D.initPatch() }) },
  KEYS: { tip: 'a grand piano', make: s => ({ name: 'Grand piano', mode: 0, level: 80, patch: M.patch({ name: 'GRAND PIANO', algo: 0, lfo: startLfos() }) }) },
  DRUMS: { tip: 'the drum kit the song has, or eight pads', make: s => { const has = s.tracks.find(t => t.mode === 3 && t.kit); return Object.assign({ name: 'Drums', mode: 3, level: 90 }, has ? { kit: A.clone(has.kit) } : {}); } },
  VOICE: { tip: 'a singer, and words to sing', make: s => ({ name: 'Singer', mode: 0, level: 84, patch: M.patch({ name: 'Singer', algo: 11, filter: 0, cut: 127, width: 40, lfo: startLfos(),
    ops: [M.op({ type: 'VOICE', engine: 4, voiceType: 1, style: 1, choir: 1, level: 100, diction: 78, effort: 60, singRing: 24, env: { a: 10, d: 400, s: 88, r: 280 } })] }) }) },
};
// Physical placement needs floor space. Arrange only needs a free track.
const seatError = (/** @type {Song} */ s) => {
  const room = s.tracks.find(tr => tr.host?.id === 'tabletop');
  if (!room?.host) return '';
  const most = /** @type {any} */ (window).S88Tabletop.MOST;
  return room.host.state.things.length >= most
    ? /** @type {any} */ (window).S88L10n.t('tabletop-why-full',{most}) : '';
};
A.seatError = seatError;
C.need('tracks.room', c => c.s.tracks.length < A.maxTracks(), 'room for another track');
C.need('tracks.more', c => c.s.tracks.length > 1, 'more than one track');
const padOk = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!c.s.tracks[a.t] && c.s.tracks[a.t].mode === 3 && Number.isInteger(a.pad) && a.pad >= 0 && a.pad < M.padsOf(c.s.tracks[a.t]);
C.need('pad', padOk, 'a pad of a DRUMS track, from 0 (t, pad)');
const padGen = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const ds = drumTracks(c.s); if (!ds.length) return null; const t = ds[Math.floor(r() * ds.length)]; return { t, pad: Math.floor(r() * M.padsOf(c.s.tracks[t])) }; };
/** @type {(c: CommandCtx) => [string, CommandArgs] | null} */
const padNeeds = c => { const ds = drumTracks(c.s); return !ds.length ? ['track.add', { mode: 3 }] : !c.drum ? ['track.select', { t: ds[0] }] : null; };
const padFlip = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a, /** @type {'padMute' | 'padSolo'} */ key) => [O.set(['tracks', a.t, key], (((c.s.tracks[a.t][key] || 0) | 0) ^ (1 << a.pad)) & 0xFFFF)];
/** One drum alone is alone in the song: its kit goes on solo with it, and off again with its last one. (The kit's own S, turned
 *  off meanwhile, lets everything else in beside the drum.) */
const padAlone = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => {
  const ops = padFlip(c, a, 'padSolo'), was = c.s.tracks[a.t].padSolo || 0, now = was ^ (1 << a.pad), kit = !!c.s.tracks[a.t].solo;
  if (now & ~was ? !kit : !now && kit) ops.push(O.set(['tracks', a.t, 'solo'], kit ? 0 : 1));
  return ops;
};
// follow.adopt: the engine's adoptFollow writes a track's notes against the scene's home chord so that, following
// (DEGREE), it plays what it played before, and the chords then move it. Its answer, as ops: follow and the notes moved.
/** @param {Song} s @param {AdoptedSong | null | undefined} out @param {number | null | undefined} only @returns {Op[]} */
const adoptOps = (s, out, only) => {
  /** @type {Op[]} */
  const ops = [];
  (out && out.tracks || []).forEach((t, i) => {
    const old = s.tracks[i]; // (only a track that does not follow yet, and only if the engine could make it follow)
    if (!old || old.mode === 3 || (only != null && i !== only) || !t || (old.follow || 'DEGREE') !== 'OFF' || !t.follow || t.follow === 'OFF') return;
    ops.push(O.set(['tracks', i, 'follow'], t.follow));
    (t.patterns || []).forEach((p, pi) => (p.notes || []).forEach((n, ni) => { const was = old.patterns[pi] && old.patterns[pi].notes[ni], nn = Array.isArray(n) ? n[1] : n && n.n; if (was && typeof nn === 'number' && nn !== was.n) ops.push(O.set(['tracks', i, 'patterns', pi, 'notes', ni, 'n'], nn)); }));
    // (the music beside a pattern's notes, which the engine does not know: each key as that key was moved in the notes, or the nearest)
    old.patterns.forEach((/** @type {any} */ p, pi) => {
      const now = ((t.patterns || [])[pi] || {}).notes || [], by = p.notes.map((/** @type {Note} */ n, /** @type {number} */ ni) => { const x = /** @type {any} */ (now[ni]), nn = Array.isArray(x) ? x[1] : x && x.n; return [n.n, typeof nn === 'number' ? nn - n.n : 0]; });
      if (by.some((/** @type {number[]} */ x) => x[1])) (p.srcs || []).forEach((/** @type {any} */ q, /** @type {number} */ j) => q.notes.forEach((/** @type {Note} */ n, /** @type {number} */ ni) => {
        const near = by.reduce((/** @type {number[]} */ a, /** @type {number[]} */ b) => (Math.abs(b[0] - n.n) < Math.abs(a[0] - n.n) ? b : a));
        if (near[1]) ops.push(O.set(['tracks', i, 'patterns', pi, 'srcs', j, 'notes', ni, 'n'], Math.max(0, Math.min(127, n.n + near[1]))));
      }));
    });
  });
  (out && out.progs || []).forEach((q, k) => { const pr = (s.progs || [])[k]; if (pr && q && q.home && !pr.home) ops.push(O.set(['progs', k, 'home'], q.home)); });
  return ops;
};
A.unfollowing = (/** @type {Song} */ s) => s.tracks.map((t, i) => t.mode !== 3 && A.followOf(t) === 'OFF' ? i : -1).filter(i => i >= 0);
// a key of the keyboards, through the KEY ZONES (the engine's keyIn; an engine without it: live on the track)
/** @param {number} t @param {number} n @param {number} vel */
const keyDown = (t, n, vel) => { if (M.keyIn) M.keyIn(t, n, vel); else M.liveNoteOn(t, n, vel); };
/** @param {number} t @param {number} n */
const keyUp = (t, n) => { if (M.keyIn) M.keyIn(t, n, 0); else M.liveNoteOff(t, n); };
// a fold opened or shut (docs/HIG.md 6): what a panel keeps out of the way, remembered on this machine
const MORE_KEY = 's88.more';
try { Object.assign(U.more, JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(MORE_KEY)) || '{}') || {}); } catch (e) { /* private mode */ }
// a cube's view and its turn, remembered on this machine, by the cube's id
const CUBE_KEY = 's88.cubes';
/** @type {Record<string, string>} */
try { Object.assign(U.cubeView, JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(CUBE_KEY)) || '{}') || {}); } catch (e) { /* private mode */ }
/** the song's playhead at a bar, stopped or playing @param {number} [bar] */
const goBar = bar => { if (M.start) M.start(); if (M.flush) M.flush(); if (M.transport) M.transport.mode = M.song.sections.length ? 'SONG' : 'PATTERN'; if (bar != null && M.locate) { bar = Math.max(0, bar); if (!A.playing()) U.arrange.stopBar = bar; M.locate({ bar }); } };
// A key played by hand, on any track (keys.hear). How: as it is, and never written down; as it is, and written down while the song records
// (take); or as a keyboard plays it, through what the track does to its keys, and written down while the song records (hand)
const KEY_HOW = ['sound', 'take', 'hand'];
/** @typedef {{ n: number, v: number, at: number, ms: number }} KeyHeard */
/** the keys that are down, and how each was pressed: it is let go the same way @type {Map<string, boolean>} */
const keysDown = new Map();
/** @param {number | { n: number, v?: number, at?: number, ms?: number }} x @param {CommandArgs} a @returns {KeyHeard} */
const keyOf = (x, a) => ({ v: a.vel || 100, at: 0, ms: a.ms || 260, .../** @type {{ n: number }} */ (typeof x === 'object' ? x : { n: x }) });
/** F, with the keys it presses on track T those of a machine in its rack @param {number} t @param {string | undefined} unit @param {() => void} f */
const aimed = (t, unit, f) => unit ? window.S88RackTracks.aim(t, unit, f) : f();
/** @param {number} t @param {KeyHeard} x @param {CommandArgs} a */
const pressKey = (t, x, a) => aimed(t, a.unit, () => {
  const live = a.how === 'hand' || a.how === 'take' && !!M.transport?.rec;
  keysDown.set([t, a.unit, x.n].join(), live);
  if (a.region != null) M.call('noteOn', t, x.n, x.v, a.region); else if (live) M.liveNoteOn(t, x.n, x.v); else M.noteOn?.(t, x.n, x.v);
});
/** @param {number} t @param {KeyHeard} x @param {CommandArgs} a */
const liftKey = (t, x, a) => aimed(t, a.unit, () => {
  const k = [t, a.unit, x.n].join(), live = keysDown.get(k) ?? a.how === 'hand';
  keysDown.delete(k);
  if (live) M.liveNoteOff(t, x.n); else M.noteOff?.(t, x.n);
});
// notes heard for a moment: the last ones let go before the next chord, so that they do not pile up
/** @type {(() => void) | null} */ let letGo = null;
/** @param {number} t @param {KeyHeard[]} notes @param {CommandArgs} a */
const hear = (t, notes, a) => {
  if (letGo && notes.length > 1) letGo();
  /** @type {ReturnType<typeof setTimeout>[]} */ const timers = [], down = new Set();
  const off = (/** @type {KeyHeard} */ x) => { if (down.delete(x)) liftKey(t, x, a); };
  const on = (/** @type {KeyHeard} */ x) => { pressKey(t, x, a); down.add(x); timers.push(setTimeout(off, x.ms, x)); };
  for (const x of notes) if (x.at > 0) timers.push(setTimeout(on, x.at, x)); else on(x);
  const all = () => { timers.forEach(clearTimeout); [...down].forEach(off); if (letGo === all) letGo = null; };
  if (notes.length > 1) letGo = all;
};
/** some notes at once, for a moment @param {number} t @param {number[]} notes @param {number} ms @param {number} vel */
A.hearOn = (t, notes, ms, vel) => hear(t, notes.map(n => ({ n, v: vel, at: 0, ms })), {});
/** the track of a hand, or of the one that is not in front; -1: there are not two @param {CommandCtx} c @param {string} [hand] */
const handAt = (c, hand) => { const h = window.S88Piece.hands(c.s, U.track); return h.left < 0 || h.right < 0 || hand && !/^(left|right)$/.test(hand) ? -1 : hand ? /** @type {any} */ (h)[hand] : h.left === U.track ? h.right : h.left; };
/** @param {CommandCtx} c @param {CommandArgs} a */
const presetRoom = (c, a) => {
  if (['patch','kit','op','pad'].includes(a.for)) {
    const t=a.t??U.track;
    if (!c.s.tracks[t]) return 'Select a track first.';
    const item=A.presetPicker(a).named(a.name);
    if (item) {
      const ops=A.presetOps(a,item.rec);
      if (!ops.length) return 'Select a sound first.';
      for (const op of ops) {
        const issue=window.S88Schema.checkOp(c.s,op)[0];
        if (issue) return issue;
      }
    }
  }
  if (a.for === 'voice' && !A.hasVoice?.(c)) return 'Select a singer first.';
  if (a.for === 'pad' && M.song.tracks[a.t ?? U.track]?.mode !== 3) return 'Select a drum track first.';
  if (a.for === 'insert' && a.slot != null && (a.slot < 0 || a.slot >= 15)) return 'The grid holds 15 effects.';
  if (a.for === 'fx' && !c.s.buses?.[a.slot] && (c.s.buses || []).length >= M.MAX_BUSES) return 'A song has ' + M.MAX_BUSES + ' buses at most';
  return '';
};

/** why an input cannot be opened, or '' @param {CommandCtx} c @param {CommandArgs} a */
const inputNo = (c, a) => a.t == null ? (a.device != null || a.monitor != null ? 'Say which track it is for (t)' : '') : !c.s.tracks[a.t] ? 'There is no such track' : !a.on || c.s.tracks[a.t].mode === 4 ? '' : 'Choose a track of recordings';
/** the input of one track. A page that shows it puts in A.inputSeen first: nothing is listened to that nobody sees @param {CommandArgs} a */
async function trackInput(a) {
  const { t } = a;
  if (!a.on) { M.mic.leave(); return true; }
  M.start?.();
  let id = a.device;
  if (id != null) {
    const all = (await Host.soundDevices())?.inputs || [], found = all.find(d => d.id === id) || all.find(d => d.name && d.name.toLowerCase() === String(id).toLowerCase());
    if (!found) { Host.say('There is no input called ' + id + (all.some(d => d.name) ? '. There are: ' + all.map(d => d.name).filter(Boolean).join(', ') : '')); return false; }
    id = found.id;
  }
  const seen = A.inputSeen || (() => true); A.inputSeen = null;
  const monitor = () => { if (M.song.tracks[t]?.monitor !== 'IN') C.exec('io.track.monitor', { t, value: 'IN' }); };
  const ok = await M.mic.listen(t, seen, a.monitor ? monitor : undefined, id);
  if (ok === null) return 'cancelled';
  if (!ok) { Host.say(window.S88L10n.t('recording-there-is-no-microphone-here-or')); return false; }
  if (!a.monitor && !M.song.tracks[t]?.arm) C.exec('io.track.arm', { t, value: true });
  return true;
}
/** why nothing can be recorded, or ''. (what records, or is counted, can always be stopped) @param {CommandCtx} c @param {CommandArgs} a */
const recNo = (c, a) => a.k == null || M.transport.rec || A.notesTake.on() ? '' : a.count != null && !(a.count >= 0 && a.count <= 4) ? 'Count from 0 to 4 bars' : A.notesTake.refusal(c.s, a.k, a.t ?? c.t);
/** why some notes cannot be heard, or '' @param {CommandCtx} c @param {CommandArgs} a */
const hearNo = (c, a) => {
  const t = a.t ?? c.t, tr = c.s.tracks[t];
  if (!Array.isArray(a.notes) || !a.notes.length || !a.notes.every((/** @type {any} */ x) => Number.isFinite(x?.n ?? x))) return 'Give it notes: their MIDI numbers, or each {n, v, at, ms}';
  if (a.how != null && !KEY_HOW.includes(a.how)) return 'A key is played as one of these: ' + KEY_HOW.join(', ');
  if (a.beside) return !A.beside.song ? 'No song is heard beside this one. Have one heard first' : A.beside.song.tracks[t] ? '' : 'There is no such track';
  if (a.sound != null) return A.audition.hasSound(a.sound) ? '' : 'There is no sound called ' + a.sound;
  if (a.on === false) return ''; // (what is down can always be let go)
  if (!tr) return 'There is no such track';
  if (a.how && tr.mode === 4) return 'A track of recordings has no keys. Choose a track with a sound';
  if (a.region != null && !tr.patch?.sampler?.regions[a.region]) return 'This track has no such region of a sampler';
  return a.unit && a.unit !== 'rack' && !window.S88RackTracks.list(c.s, t).some((/** @type {any} */ x) => x.id === a.unit) ? 'There is no such machine in this track\'s rack' : '';
};
C.defs('global', [
  { id: 'go.to', args: { address: 'str' }, label: 'GO TO', icon: 'jump', tip: 'Go to any place an interface has an address for: #map/songs, #room:acid, #manual.first-song', when: (c, a) => /^#./.test(String(a.address)), whyNot: 'An address begins with #', gen: () => ({ address: '#song' }), run: (c, a) => { Host.go(String(a.address)); } },
  { id: 'transport.toggle', args: {}, label: 'PLAY OR STOP', noIcon: 'the space bar', keys: ['space'], tip: 'Start the song from where it is, or stop it', gen: () => ({}), run: () => { if (own()) return ownPlay(); if (chart().state === 'PLAYING' && A.roomStop?.()) return; A.transport('TOGGLE'); } },
  { id: 'transport.play', args: { on: 'bool?' }, label: 'PLAY', icon: 'play', on: () => chart().state === 'PLAYING', gen: () => ({}),
    tip: () => chart().state === 'PLAYING' ? 'Stop the song' : X.looping(chart()) ? 'Back to the song at the next bar, from this scene' : 'Play the song from here',
    run: (c, a) => {
      const stops = chart().state === 'PLAYING' && !a.on;
      if (own() && chart().state !== 'PLAYING') return ownPlay();
      if (stops && A.roomStop?.()) return; // (a lesson being shown: your own work back, and quiet)
      A.transport(stops ? 'STOP' : 'PLAY');
    } },
  { id: 'transport.loop', args: {}, label: 'LOOP SCENE', icon: 'loop', on: () => X.looping(chart()), gen: () => ({}),
    tip: () => { const st = chart().state, n = sceneName(A.playingScene());
      return st === 'STOPPED' ? 'Loop ' + n + ' from its start' : st === 'PLAYING' ? 'Loop ' + n + ', the scene playing, from the next bar'
        : st === 'RECORDING' ? 'Recording into ' + n + ' as it loops' : 'Looping ' + n + '. Launch another scene to loop it from the next bar'; },
    run: () => { if (own() && chart().state === 'STOPPED') return ownPlay(); A.transport('LOOP'); } },
  { id: 'transport.stop', args: {}, label: 'STOP', icon: 'stop', tip: 'Stop, and release every note', gen: () => ({}), run: () => { const a = /** @type {any} */ (A); if (a.lent?.playing()) return a.lent.play(); if (A.roomStop?.()) return; if (a.studioStop) a.studioStop(); A.transport('STOP'); if (a.U.live) a.live.over(); } },
  { id: 'transport.rec', args: { k: 'int?', t: 'int?', count: 'int?' }, label: 'RECORD', icon: 'rec', words: ['record notes', 'count in', 'take'], on: () => chart().armed || chart().state === 'RECORDING' || !!A.notesTake.counting(), gen: () => ({}),
    outside: 'With a part, it counts and waits until the song goes round and records',
    when: (c, a) => !recNo(c, a), whyNot: recNo,
    examples: [{ say: 'record into the first part, after a bar that is counted', args: { k: 0, count: 1 } }, { say: 'stop recording, or the count', args: {} }],
    next: c => (M.transport.rec ? [] : [...(A.takes?.of(c.t, c.p) || []).map((_, i) => ({ command: 'take.use', args: { i }, why: 'Keep this time round alone' })), { command: 'sel.all', args: {}, why: 'Then Quantise puts them on the grid' }]),
    tip: (_c, a) => A.notesTake.counting() ? 'Stop the count. Nothing is recorded' : chart().state === 'RECORDING' ? 'Stop recording' : a.k == null ? 'Record into the looping scene' : 'Play this part round and round, and write down what is played on a track. Record is no step of undo: with nothing played, all is as it was',
    run: (c, a) => {
      if (M.onlyTried?.('transport')) return;
      if (A.notesTake.counting()) return A.notesTake.stopCount();
      if (A.notesTake.beginning()) return;
      if (U.slider.comparing) C.exec('band.sliderCompare', { on: false }); // (it is the open song that is recorded into)
      if (/** @type {any} */ (U).live && !M.transport.rec) C.exec('live.record', { on: false }); // (one thing is recorded at a time)
      if (a.k != null && !M.transport.rec) return A.notesTake.begin(a.k, a.t ?? c.t, a.count ?? 0);
      if (!M.transport.rec) A.takes?.began();
      A.transport('REC');
    } },
  // by the bar, for a page with a playhead of its own: play from one, go to one, or play some bars over and over
  { id: 'transport.from', args: { bar: 'num?' }, label: 'PLAY THE SONG FROM', icon: 'play', tip: (c, a) => a.bar == null ? 'Play the song from where it stands' : 'Play the song from bar ' + (Math.floor(a.bar) + 1), gen: (c, r) => ({ bar: Math.floor(r() * 4) }), run: (c, a) => { goBar(a.bar); if (!(M.transport && M.transport.playing)) M.play(); A.followEngine(); } },
  { id: 'transport.locate', args: { bar: 'num' }, label: 'GO TO A BAR', icon: 'jump', tip: 'Put the playhead at a bar. A song that plays goes on from there', gen: (c, r) => ({ bar: Math.floor(r() * 4) }), run: (c, a) => { goBar(a.bar); } },
  { id: 'transport.loopBars', args: { from: 'num', to: 'num', on: 'bool?', label: 'str?', kind: 'str?', sec: 'int?', bar: 'int?', chord: 'int?' }, label: 'LOOP SOME BARS', icon: 'loop', on: () => A.barLoop.on(), when: (_c, a) => a.to > a.from, whyNot: 'The loop ends after it starts', tip: 'Play from one bar to another over and over', gen: () => ({ from: 0, to: 2 }), run: (_c, a) => { A.barLoop.set({ from: a.from, to: a.to }, a.on !== false); } },
  { id: 'transport.loopOff', args: { forget: 'bool?' }, label: 'LOOP OFF', icon: 'right', when: (_c, a) => !!a.forget || A.barLoop.on(), whyNot: 'No bars are looping', needs: () => ['transport.loopBars', { from: 0, to: 2 }], tip: 'Let the song go on past the loop. With forget, its bars are not kept either', examples: [{ say: 'stop looping', args: {} }], gen: () => ({}), run: (_c, a) => { A.barLoop.set(null, false, !!a.forget); } },
  { id: 'transport.loopTurn', args: {}, label: 'LOOP ON OR OFF', icon: 'loop', on: () => A.barLoop.on(), tip: 'Loop the bars that were looping last, or this section, or let the song go on', gen: () => ({}), run: () => { A.barLoop.set(A.barLoop.on() ? null : A.barLoop.range()); } },
  { id: 'transport.metro', args: {}, label: 'METRONOME', icon: 'metro', on: () => !!(M.transport && M.transport.metro), tip: 'Metronome on or off', gen: () => ({}), run: () => { M.transport.metro = !M.transport.metro; } },
  { id: 'transport.quant', args: { value: 'num' }, label: 'STRAIGHTEN WHAT IS RECORDED', short: 'STRAIGHTEN', icon: 'noteQuantise', get: () => M.transport.quant ?? 100, tip: 'How far a recorded note is moved onto the steps, from 0, as it was played, to 100', gen: (_c, r) => ({ value: Math.floor(r() * 101) }), run: (_c, a) => { M.transport.quant = Host.clamp(Math.round(a.value), 0, 100); } },
  { id: 'transport.fill', args: { on: 'bool' }, label: 'FILL', icon: 'fill', on: () => !!M.fill, tip: 'Hold to play the fill steps', gen: (c, r) => ({ on: r() < 0.5 }), run: (c, a) => { M.fill = !!a.on; } },
  { id: 'file.rename', args: {}, label: 'RENAME…', icon: 'rename', tip: 'Rename the song', prompt: { title: 'RENAME SONG', text: "The song's name:", value: c => c.s.name || 'SONG', max: 20 }, gen: (c, r) => ({ value: 'NAME ' + Math.floor(r() * 9) }), run: (c, a) => [O.set(['name'], a.value)] },
  // files made from the song: one command, whatever asks (a dialog, the REPL's words, a script). The page that can render lends its hands (A.exporter)
  { id: 'song.export', outside: 'it hands over a file', args: { mix: 'bool?', stems: 'bool?', stemsThroughMaster: 'bool?', bext: 'bool?', als: 'bool?', abl: 'bool?', dawproject: 'bool?', devices: 'str?', pluginFormat: 'str?', midi: 'str?', musicxml: 'str?', mxl: 'bool?', split: 'bool?', disk: 'bool?', project: 'bool?', score: 'bool?', tracks: 'list?', chords: 'bool?', fingers: 'bool?', font: 'str?', video: 'bool?', videoFormat: 'str?', format: 'str?', rate: 'int?', range: 'str?', from: 'int?', to: 'int?', tail: 'num?' }, label: 'EXPORT', icon: 'export', tip: 'Make files of the song: the mix, a stem for each track, MIDI or MusicXML, its video, a floppy with the song in it, its score, or the project',
    screen: 'The sound is rendered beside a page and saved by it; the MIDI and the floppy too', when: (c, a) => a.score ? !!window.S88ScoreEngrave : a.disk || a.project ? true : !A.exporter && A.noteFile && A.noteFile.can(a) ? true : !!A.exporter && !A.exporter.plan(a).error, whyNot: (c, a) => a.score ? 'Nothing here can draw a score' : A.exporter ? String(A.exporter.plan(a).error || '') : 'Nothing here can render a song', gen: () => ({ disk: true }),
    run: (c, a) => { if (a.score) { const f = A.scorePicture(a); if (!f) { Host.say('There are no notes to draw'); return false; } if (!Host.download(f.name, f.bytes, f.mime)) return false; Host.say('Saved ' + f.name); return { name: f.name }; } if (a.disk || a.project) return A.exportSong(); return A.exporter ? A.exporter.run(a) : A.noteFile && A.noteFile.can(a) ? A.noteFile.save(a) : false; } },
  { id: 'song.exportStop', args: {}, label: 'STOP THE EXPORT', icon: 'stop', tip: 'Give up the export under way', when: () => !!(A.exporter && A.exporter.busy()), whyNot: 'Nothing is being exported', gen: () => null, walk: 'an export under way, on a page', run: () => { if (A.exporter) A.exporter.stop(); } },
  { id: 'track.select', args: { t: 'int' }, label: 'SELECT TRACK', icon: 'hand', tip: (c, a) => 'Edit ' + (c.s.tracks[a.t] || c.tr).name, gen: (c, r) => ({ t: Math.floor(r() * c.s.tracks.length) }), requires: ['track.at'], run: (c, a) => { A.selectTrack(a.t); U.mix.sel = null; } },
  { id: 'track.step', args: { by: 'int' }, label: (_c, a) => a.by < 0 ? 'TRACK BEFORE' : 'NEXT TRACK', icon: 'hand', words: ['previous'], tip: 'Select the next track, or with -1 the one before. After the last comes the first', when: (c, a) => c.s.tracks.length > 1 && !!a.by, whyNot: c => c.s.tracks.length > 1 ? 'Say how many tracks to go by' : 'There is one track', gen: () => ({ by: 1 }), run: (c, a) => { const n = c.s.tracks.length; C.exec('track.select', { t: ((c.t + a.by) % n + n) % n }); } },
  { id: 'track.keyedBy', writes: [], args: { t: 'int?' }, label: 'WHAT LISTENS TO IT', icon: 'mixSidechain', words: ['sidechain', 'key'], tip: 'The tracks with an effect that listens to this one, which fall silent or still without it', requires: ['track.at'], gen: () => ({}), run: (c, a) => { const t = a.t ?? c.t; return { tracks: c.s.tracks.flatMap((tr, i) => i !== t && A.inserts(tr).some(x => !!x && x.key === t && A.activeKey(c.s, x)) ? [i] : []) }; } },
  { id: 'track.hand', args: { hand: 'str?' }, goes: true, words: ['other hand', 'left hand', 'right hand', 'switch hands'], label: (c, a) => a.hand ? 'THE ' + a.hand.toUpperCase() + ' HAND' : 'THE OTHER HAND', icon: 'hand', tip: 'Write in the other hand of the same instrument: right or left, or whichever is not in front',
    examples: [{ say: 'go to the left hand', args: { hand: 'left' } }], when: (c, a) => handAt(c, a.hand) >= 0, whyNot: (c, a) => a.hand && !/^(left|right)$/.test(a.hand) ? 'A hand is left or right' : 'This track has no other hand', gen: (c, r) => ({ hand: r() < 0.5 ? 'left' : 'right' }),
    run: (c, a) => { A.selectTrack(handAt(c, a.hand)); } },
  { id: 'track.mute', place: 'tracks.$t.mute', toggles: true, args: { t: 'int' }, label: 'MUTE', icon: 'mixMute', on: (c, a) => !!(c.s.tracks[a.t] || {}).mute, tip: (c, a) => {
      const tr=c.s.tracks[a.t] || c.tr, state=A.trackListen(c.s,tr);
      return (tr.mute?'Unmute ':'Mute ')+tr.name+(state.reason?' · '+state.reason:'');
    }, requires: ['track.at'], gen: (c, r) => ({ t: Math.floor(r() * c.s.tracks.length) }), run: (c, a) => [O.set(['tracks', a.t, 'mute'], c.s.tracks[a.t].mute ? 0 : 1)] },
  { id: 'track.solo', place: 'tracks.$t.solo', toggles: true, args: { t: 'int' }, label: 'SOLO', icon: 'mixSolo', on: (c, a) => !!(c.s.tracks[a.t] || {}).solo, tip: (c, a) => {
      const tr=c.s.tracks[a.t] || c.tr, state=A.trackListen(c.s,tr);
      return (tr.solo?'Stop soloing ':'Solo ')+tr.name+(state.reason?' · '+state.reason:'');
    }, requires: ['track.at'], gen: (c, r) => ({ t: Math.floor(r() * c.s.tracks.length) }), run: (c, a) => [O.set(['tracks', a.t, 'solo'], c.s.tracks[a.t].solo ? 0 : 1)] },
  // a view, no change to the song: the page that shows the tracks opens the kit there and in its mixer (A.kitsSeen, ui/daw-tracks.js)
  { id: 'track.drums', args: { t: 'int', on: 'bool?' }, label: 'EACH DRUM', icon: 'padmute', on: (c, a) => !!A.kitsSeen?.open(a.t), when: (c, a) => !!A.kitsSeen && (c.s.tracks[a.t] || {}).mode === 3 && E.playsInto(c.s, a.t) < 0,
    whyNot: (c, a) => { const to = E.playsInto(c.s, a.t); return to < 0 ? 'Only a drum track has drums to show' : c.s.tracks[a.t].name + ' plays the drums of ' + c.s.tracks[to].name; },
    tip: 'Show or hide each drum of the kit, under its track and in the mixer', gen: (c, r) => { const x = padGen(c, r); return x ? { t: x.t } : null; }, run: (c, a) => { const seen = A.kitsSeen, was = !!seen?.open(a.t), on = a.on ?? !was; if (on === was) return C.SAME; if (!C.engine.reaches('the page of tracks')) seen?.set(a.t, on); } },
  { id: 'pad.mute', args: { pad: 'int', t: 'int' }, label: 'MUTE A PAD', icon: 'padmute', on: (c, a) => A.padBit(c.s.tracks[a.t], 'padMute', a.pad), requires: ['pad'], writes: ['tracks.*.padMute'], needs: padNeeds, gen: padGen, run: (c, a) => padFlip(c, a, 'padMute'),
    tip: (c, a) => (A.padBit(c.s.tracks[a.t], 'padMute', a.pad) ? 'Unmute ' : 'Mute ') + A.padName(c.s.tracks[a.t], a.pad) + ' of ' + (c.s.tracks[a.t] || c.tr).name + ' in every section' },
  { id: 'pad.solo', args: { pad: 'int', t: 'int' }, label: 'SOLO A PAD', icon: 'solo', on: (c, a) => A.padBit(c.s.tracks[a.t], 'padSolo', a.pad), requires: ['pad'], writes: ['tracks.*.padSolo', 'tracks.*.solo'], needs: padNeeds, gen: padGen, run: padAlone,
    tip: (c, a) => (A.padBit(c.s.tracks[a.t], 'padSolo', a.pad) ? 'Stop soloing ' : 'Solo ') + A.padName(c.s.tracks[a.t], a.pad) + ': nothing else in the song is heard' },
  // (a drum track follows nothing: OFF is all it takes, so a script can set every track's FOLLOW the same way)
  { id: 'track.follow', args: { t: 'int', value: 'int' }, label: 'FOLLOW THE CHORDS', icon: 'follow', when: (c, a) => !!c.s.tracks[a.t] && a.value >= 0 && a.value < FOLLOWS.length && (c.s.tracks[a.t].mode !== 3 || a.value === 0),
    whyNot: (c, a) => c.s.tracks[a.t] && c.s.tracks[a.t].mode === 3 ? 'A drum track follows nothing: its FOLLOW is OFF' : '', on: (c, a) => !!c.s.tracks[a.t] && A.followOf(c.s.tracks[a.t]) !== 'OFF',
    tip: (c, a) => a.value != null ? FOLLOW_TIP[a.value] : 'Follow the chords: ' + A.followOf(c.s.tracks[a.t] || c.tr),
    gen: (c, r) => { const ts = c.s.tracks.map((t, i) => t.mode !== 3 ? i : -1).filter(i => i >= 0); return ts.length ? { t: ts[Math.floor(r() * ts.length)], value: Math.floor(r() * FOLLOWS.length) } : null; },
    run: (c, a) => followOps(c.s, a.t, FOLLOWS[a.value]) },
  // who drew the chord changes and then follows the chords too is moved twice: such tracks play what is written from here on
  { id: 'follow.written', args: {}, label: 'PLAY WHAT IS WRITTEN', icon: 'follow', when: c => window.S88ChordMove.doubled(c.s).length > 0, whyNot: 'No track is moved twice',
    tip: 'Tracks whose notes play the chords already are not moved by them again', gen: () => ({}), run: c => window.S88ChordMove.doubled(c.s).flatMap((/** @type {number} */ t) => followOps(c.s, t, 'NOTES')) },
  { id: 'follow.adopt', outside: 'it sets the MIDI of this machine', whyNot: (c, a) => a.t == null ? 'Every track that can follow the chords does' : !c.s.tracks[a.t] ? 'There is no such track' : c.s.tracks[a.t]?.mode === 3 ? 'Drums do not follow the chords' : 'It follows the chords already', args: { t: 'int?' }, label: (c, a) => a.t == null ? 'MAKE THE TRACKS FOLLOW' : 'FOLLOW THE CHORDS', icon: 'follow',
    when: (c, a) => (a.t == null ? A.unfollowing(c.s).length > 0 : !!M.call && !!c.s.tracks[a.t] && c.s.tracks[a.t].mode !== 3 && (c.s.tracks[a.t].follow || 'DEGREE') === 'OFF'),
    tip: (c, a) => a.t == null ? 'Every pitched track follows the chords' : (c.s.tracks[a.t] || c.tr).name + ' follows the chords',
    gen: (c, r) => { const u = A.unfollowing(c.s); return !u.length ? null : r() < 0.5 ? {} : { t: u[Math.floor(r() * u.length)] }; },
    run: (c, a) => a.t == null ? A.unfollowing(c.s).flatMap(t => followOps(c.s, t, 'NOTES')) : Promise.resolve(M.call('adoptFollow', JSON.stringify(c.s), 1)).then(out => {
      if (typeof out === 'string') { try { out = JSON.parse(out); } catch (e) { out = null; } }
      const ops = out && out.tracks ? adoptOps(M.song, out, a.t) : [];
      const done = new Set(ops.filter(o => o.path.length === 3 && o.path[2] === 'follow').map(o => /** @type {number} */ (o.path[1]))), want = a.t == null ? A.unfollowing(M.song) : [a.t];
      // (what the engine could not rewrite to sound as now follows all the same: its notes read against the home chord, the chords move them)
      const moved = want.filter((/** @type {number} */ i) => !done.has(i) || out.tracks[i].moved);
      for (const i of moved) if (!done.has(i)) ops.push(O.set(['tracks', i, 'follow'], 'DEGREE'));
      const who = (/** @type {number[]} */ ts) => ts.length > 2 ? ts.length + ' tracks' : ts.map(i => M.song.tracks[i].name).join(', '); // (a status line stays short)
      Host.say(want.length ? who(want) + ' follow' + (want.length === 1 ? 's' : '') + ' the chords' + (moved.length ? (done.size ? '. ' + who(moved) + ': notes moved' : ': notes moved') : '') : 'Nothing to change');
      return ops;
    }) },
  { id: 'track.rename', place: 'tracks.$t.name', args: { t: 'int' }, label: 'RENAME TRACK', icon: 'rename', tip: 'Rename the track', requires: ['track.at'], prompt: { title: 'RENAME TRACK', text: "The track's name:", value: (c, a) => c.s.tracks[a.t].name, max: 24 },
    gen: (c, r) => ({ t: Math.floor(r() * c.s.tracks.length), value: 'T' + Math.floor(r() * 99) }), run: (c, a) => [O.set(['tracks', a.t, 'name'], String(a.value).trim().slice(0, 24))] },
  // (kind: VOICE sings, KEYS plays a piano, DRUMS has the song's own kit. apart: it plays in no scene yet)
  { id: 'track.add', args: { mode: 'int?', kind: 'str?', apart: 'bool?', name: 'str?' }, whyNot: (c, a) => (a.kind && !KINDS[a.kind] ? 'A track is one of ' + Object.keys(KINDS).join(', ') : 'The song has all ' + A.maxTracks() + ' tracks. Remove one first'),
    label: (c, a) => (a.kind ? 'ADD ' + a.kind : ['POLY', 'MONO', '', 'DRUM', 'AUDIO'][a.mode || 0]) + ' TRACK', icon: (c, a) => ['mPOLY', 'mMONO', 'mMONO', 'mDRUMS', 'mAUDIO'][a.kind === 'DRUMS' ? 3 : a.mode || 0], requires: ['tracks.room'], when: (c, a) => (!a.kind || !!KINDS[a.kind]),
    tip: (c, a) => a.kind ? 'A new track: ' + KINDS[a.kind]?.tip : ['Chords and pads, up to eight voices', 'One note at a time, with glide', '', 'Eight drum pads', 'Recordings, as clips on the bars'][a.mode || 0], gen: (c, r) => ({ mode: [0, 1, 3, 4][Math.floor(r() * 4)] }),
    run: (c, a) => {
      const mode = a.mode || 0;
      const track = a.kind ? KINDS[a.kind].make(c.s) : {
        name: ['Synth', 'Bass', 'Synth', 'Drums', 'Audio'][mode], mode,
        ...(mode === 4 ? { clips: [] } : {})
      };
      if (a.name) track.name = String(a.name).slice(0,24);
      if (a.kind && a.mode != null && track.mode < 3 && a.mode < 3) track.mode = a.mode; // (a plain wave, one note at a time)
      A.addTrack(track, { label:C.labelOf('track.add',a), apart:a.apart });
    } },
  { id: 'track.addPreset', args: { kind: 'str', name: 'str', as: 'str?' }, when: (_c, a) => !!trackPreset(a),
    whyNot: (_c, a) => !trackPreset(a) ? words(a.kind === 'kit' ? (a.name ? 'preset-kit-missing' : 'preset-kit-select') : (a.name ? 'preset-instrument-missing' : 'preset-instrument-select'), { name: a.name || '' }) : words('preset-tracks-full', { limit: A.maxTracks() }), label: (c, a) => a.name || 'FROM A PRESET', icon: (c, a) => a.kind === 'kit' ? 'mDRUMS' : 'mPOLY', requires: ['tracks.room'], tip: (c, a) => 'A track playing ' + (a.name || 'a preset'),
    gen: (c, r) => { const k = (L.presets.kits || []).filter(p => p.kit); return k.length ? { kind: 'kit', name: k[Math.floor(r() * k.length)].name } : null; },
    run: (c, a) => {
      const p = trackPreset(a); if (!p) return;
      const name = (a.as || p.name.replace(/, (sampled|model|sung)$/i,'')).slice(0,24); // (as: what the track is called)
      if (a.kind === 'kit') A.addTrack({ name, mode: 3, kit: /** @type {Init[]} */ (p.kit).map((q, k) => M.patch(Object.assign({ note: 36 + k }, A.clone(q)))) });
      else { const mono = /^(Bass|Woodwind)$/i.test(String(p.cat)) || /^Lead$/i.test(String(p.group || p.cat)); A.addTrack({ name, mode: mono ? 1 : 0, patch: L.patchFrom(p) }); }
    } },
  { id: 'track.duplicate', args: { t: 'int?' }, whyNot: 'The song has all ' + A.maxTracks() + ' tracks. Remove one first', label: 'DUPLICATE TRACK', icon: 'dup', requires: ['tracks.room'], tip: 'Duplicate the selected track, or track t', gen: () => ({}), run: (c, a) => A.dupTrack(a.t ?? c.t) },
  { id: 'track.remove', args: { t: 'int?' }, whyNot: 'A song keeps at least one track', label: 'REMOVE TRACK', icon: 'trash', requires: ['tracks.more'], tip: 'Remove the selected track, or track t', gen: () => ({}), run: (c, a) => A.removeTrack(a.t ?? c.t) },
  { id: 'track.move', whyNot: (_c, a) => a.from === a.to ? 'The track is there already' : 'There is no such track', args: { from: 'int', to: 'int' }, label: 'MOVE TRACK', icon: 'hand', tip: 'Reorder the tracks', when: (c, a) => a.from !== a.to && !!c.s.tracks[a.from] && !!c.s.tracks[a.to],
    gen: (c, r) => c.s.tracks.length > 1 ? { from: Math.floor(r() * c.s.tracks.length), to: Math.floor(r() * c.s.tracks.length) } : null, run: (c, a) => A.moveTrack(a.from, a.to) },
  // any change to the song that has no command of its own: a list of changes, checked against the song's shape as every edit is
  { id: 'song.edit', args: { ops: 'list', label: 'str?' }, label: (c, a) => a.label || 'CHANGE THE SONG', noIcon: 'a change', tip: 'Make a list of changes to the song in one step',
    when: (c, a) => Array.isArray(a.ops) && a.ops.length > 0 && a.ops.every((/** @type {any} */ o) => !!o && Array.isArray(o.path) && (o.op === 'set' || o.op === 'splice')), whyNot: 'Give a list of changes', gen: (c, r) => ({ ops: [O.set(['bpm'], 60 + Math.floor(r() * 100))] }), run: (c, a) => a.ops },
  { id: 'keys.modwheel', args: { value: 'num' }, label: 'MOD WHEEL', noIcon: 'a wheel', tip: 'Mod wheel, a source in the mod matrix', gen: (c, r) => ({ value: r() }), run: (c, a) => { M.modWheel = Host.clamp(a.value, 0, 1); } },
  { id: 'keys.octDown', args: {}, label: 'OCTAVE DOWN', icon: 'left', keys: ['z'], tip: 'Keyboard down an octave', gen: () => ({}), run: () => { U.oct = Math.max(-3, U.oct - 1); } },
  { id: 'keys.octUp', args: {}, label: 'OCTAVE UP', icon: 'right', keys: ['x'], tip: 'Keyboard up an octave', gen: () => ({}), run: () => { U.oct = Math.min(3, U.oct + 1); } },
  // the keyboards (the screen's, the computer's): through the song's KEY ZONES (section 59), else the selected track; a
  // key pressed while a zone LEARNs sets its end. own: the track's own key (NOTES' keys, to hear a row), no zones
  { id: 'keys.note', args: { key: 'str?', n: 'int', on: 'bool?', tap: 'bool?' }, label: 'PLAY A NOTE', icon: 'piano', keys: QW.split(''), keyArgs: (c, key) => ({ n: 60 + U.oct * 12 + QW.indexOf(key), on: true, key }), tip: 'Play notes on the selected track', gen: (c, r) => ({ n: 48 + Math.floor(r() * 24), tap: true }),
    run: (c, a) => { if (M.start) M.start(); if (a.on || a.tap) { if (U.zones.learn) A.zoneLearn(a.n); keyDown(c.t, a.n, 100); U.sample.last = a.n; } if (a.tap || a.on === false) keyUp(c.t, a.n); if (a.key && a.on) U.keys.typed[a.key] = a.n; } },
  { id: 'keys.hear', args: { notes: 'list', t: 'int?', ms: 'num?', vel: 'int?', on: 'bool?', how: 'str?', unit: 'str?', region: 'int?', sound: 'str?', beside: 'bool?' }, label: 'HEAR NOTES', icon: 'speaker', words: ['audition', 'preview', 'play a key', 'strike', 'press'],
    tip: 'Play some notes on a track for a moment: a chord to try, a note just drawn, a phrase. With on they are held, and with on off they are let go. sound: on a sound of the library. beside: on the song that song.hear was given',
    when: (c, a) => !hearNo(c, a), whyNot: hearNo,
    gen: () => ({ notes: [60, 64, 67], ms: 200 }),
    examples: [{ say: 'a chord', args: { notes: [60, 64, 67], ms: 400 } }, { say: 'a key held down by hand, recorded while the song records', args: { notes: [60], on: true, how: 'hand' } }, { say: 'and let go', args: { notes: [60], on: false } },
      { say: 'two notes, one after the other', args: { notes: [{ n: 60, ms: 200 }, { n: 67, at: 250, ms: 200 }] } }],
    run: (c, a) => {
      if (a.beside) {
        const t = a.t ?? c.t, ns = a.notes.map((/** @type {any} */ x) => keyOf(x, a).n);
        for (const n of ns) Host.press(t, n, a.on === false ? 0 : a.vel || 100, true);
        if (a.on == null) setTimeout(() => { for (const n of ns) Host.press(t, n, 0, true); }, a.ms || 260);
        return;
      }
      if (a.sound != null) { const ns = a.notes.map((/** @type {any} */ x) => keyOf(x, a).n), t = a.t ?? c.t; return a.on === false ? A.audition.letUp(a.sound, ns) : A.audition.strike(a.sound, ns, { vel: a.vel || 100, ms: a.on ? 0 : a.ms || 260, instead: () => hear(t, a.notes.map((/** @type {any} */ x) => keyOf(x, a)), a) }); }
      if (M.onlyTried?.('noteOn')) return;
      const t = a.t ?? c.t, notes = /** @type {any[]} */ (a.notes).map(x => keyOf(x, a));
      if (a.on !== false) M.start?.();
      if (a.on == null) hear(t, notes, a); else for (const x of notes) (a.on ? pressKey : liftKey)(t, x, a);
    } },
  { id: 'app.language', args: { lang: 'str' }, label: 'LANGUAGE', icon: 'chat', words: ['translate', 'locale'], tip: 'The language the app speaks, by its code: en, es, ar', get: () => tongue.lang?.() ?? 'en', when: (_c, a) => LANGS.includes(String(a.lang)), whyNot: () => 'The languages are ' + LANGS.join(', '), gen: () => ({ lang: tongue.lang?.() ?? 'en' }), run: (_c, a) => { if (a.lang === (tongue.lang?.() ?? 'en')) return C.SAME; if (!C.engine.reaches('the language of the app')) tongue.setLang?.(a.lang); } },
  { id: 'app.noteNames', args: { names: 'str' }, label: 'NOTE NAMES', icon: 'studyNotes', words: ['solfege', 'do re mi', 'german'], tip: 'How notes are named: cde, solfege or german', get: () => noteWords?.noteSystem() ?? 'cde', when: (_c, a) => NAMINGS.includes(String(a.names)), whyNot: () => 'The names are ' + NAMINGS.join(', '), gen: () => ({ names: noteWords?.noteSystem() ?? 'cde' }), run: (_c, a) => { if (a.names === (noteWords?.noteSystem() ?? 'cde')) return C.SAME; if (!C.engine.reaches('the names of notes')) noteWords?.setNoteSystem(a.names); } },
  { id: 'audio.input', outside: 'it opens the microphone', args: { on: 'bool', t: 'int?', device: 'str?', monitor: 'bool?' }, label: 'MICROPHONE', icon: 'mic', words: ['input', 'hear yourself', 'interface', 'line in'],
    tip: (_c, a) => a.t == null ? 'Let the microphone, or what is plugged in, into the machine' : a.on === false ? 'Close the input of this track' : 'Open an input for a track that records, by its name, and make the track ready. With monitor, hear yourself through it',
    when: (c, a) => !inputNo(c, a), whyNot: inputNo, gen: () => ({ on: false }),
    examples: [{ say: 'hear yourself on the third track', args: { on: true, t: 2, monitor: true } }, { say: 'close the input', args: { on: false } }],
    run: async (_c, a) => {
      if (a.t != null) return trackInput(a);
      if (a.on) M.start?.(); else M.mic.leave?.();
      const ok = await M.mic.manual(!!a.on);
      if (a.on && !ok) Host.say('No microphone. Allow it, then try again');
      return !a.on || !!ok;
    } },
  { id: 'keys.bend', args: { semis: 'num', t: 'int?', n: 'int?' }, label: 'BEND A NOTE', noIcon: 'a hand does it', words: ['pitch bend', 'glide'], tip: 'Bend what sounds on a track up or down by semitones, and by parts of one. n: only the key that is held. 0 is as it was played', gen: (c, r) => ({ semis: Math.round(r() * 24 - 12) }), requires: ['track.at'],
    run: (c, a) => { M.pitchBend(a.t ?? c.t, a.semis, a.n); } },
  { id: 'keys.allOff', args: {}, label: 'LET EVERY NOTE GO', icon: 'stop', words: ['panic', 'stuck note', 'all notes off'], tip: 'Every note that sounds is let go, on every track, with what still rings of it. A song that plays goes on', gen: () => ({}),
    run: () => { M.allOff(); } },
  { id: 'keys.play', args: { n: 'int', on: 'bool?', tap: 'bool?', vel: 'int?', own: 'bool?' }, label: 'PLAY A KEY', icon: 'piano', tip: 'Play the note. Lower on the key is louder', gen: (c, r) => ({ n: 36 + Math.floor(r() * 48), vel: 100, tap: true }),
    run: (c, a) => { if (M.start) M.start(); if (a.on || a.tap) { if (!a.own && U.zones.learn) A.zoneLearn(a.n); if (a.own) M.liveNoteOn(c.t, a.n, a.vel || 100); else keyDown(c.t, a.n, a.vel || 100); U.sample.last = a.n; } if (a.tap || a.on === false) { if (a.own) M.liveNoteOff(c.t, a.n); else keyUp(c.t, a.n); } } },
  // presets, by where you are (A.presetPicker): only what fits
  { id: 'preset.load', args: { for: 'str', name: 'str', pad: 'int?', slot: 'int?', t: 'int?', op: 'int?' }, whyNot: (c, a) => { const pk = A.presetPicker(a), all = pk.items.map(it => it.name); if (pk.named(a.name)) return presetRoom(c, a); const hint = window.S88Spl.nearby(String(a.name || ''), all); return 'There is no ' + a.for + ' called ' + a.name + (hint ? '. Did you mean ' + hint + '?' : ''); }, label: (c, a) => a.name || 'A PRESET', icon: 'star', when: (c, a) => !presetRoom(c, a) && !!A.presetPicker(a).named(a.name) && (a.for !== 'voice' || !!(A.hasVoice && A.hasVoice(c))) && (a.for !== 'pad' || (M.song.tracks[a.t != null ? a.t : U.track] || {}).mode === 3), // (a drum sound goes on a pad: a drum track's)
    tip: (c, a) => { const pk = A.presetPicker(a), it = pk.named(a.name); return it && it.rec && it.rec.about ? /** @type {string} */ (it.rec.about) : it ? 'Load ' + it.name + (it.cat ? ' (' + it.cat + ')' : '') + ' into ' + ({ op: 'operator ' + 'ABCD'[a.op != null ? a.op | 0 : U.op | 0], kit: 'the kit', pad: 'pad ' + ((a.pad != null ? a.pad : U.pad) + 1), patch: 'the sound', insert: 'insert slot ' + ((a.slot || 0) + 1), fx: a.slot != null ? A.busName(M.song, a.slot) : 'a bus of its own', mangles: 'the mangles', grooves: 'the pattern', library: 'the pattern', voice: 'the singer' })[pk.for] : 'Load a preset'; }, // a preset with a note (its about: spec 37.1) says that instead
    gen: (c, r) => { const fors = /** @type {PresetFor[]} */ (c.drum ? ['kit', 'pad'] : ['patch']).concat(['insert', 'fx', 'mangles', 'grooves', 'library', 'voice']), f = fors[Math.floor(r() * fors.length)], cx = { for: f, slot: f === 'fx' ? undefined : 0, pad: f === 'pad' ? Math.floor(r() * 8) : undefined }, it = A.presetPicker(cx).items; return it.length ? Object.assign(cx, { name: it[Math.floor(r() * it.length)].name }) : null; },
    run: (c, a) => { const it = A.presetPicker(a).named(a.name); if (!it) return []; if (a.for === 'op' && A.opFromSet) A.opFromSet(a.op != null ? a.op | 0 : U.op | 0, it.name); return A.sayOnEdit(A.presetOps(a, it.rec), 'Loaded ' + it.name); } }, // (an operator sound: its shape the radar's outline, 57.9)
  // a pattern heard before it is picked (a groove, THE LIBRARY's): once through, on the track's own sound at the song's
  // tempo; the pattern you have is not touched. Again, or another, stops the one playing
  { id: 'preset.hear', outside: 'it makes a sound', whyNot: (_c, a) => a.for === 'library' || a.for === 'grooves' ? 'There is none called ' + a.name : 'Choose a sound of the library, or a groove', args: { for: 'str', name: 'str' }, label: 'HEAR IT', icon: 'speaker', when: (c, a) => (a.for === 'library' || a.for === 'grooves') && !!hearable(a),
    tip: (c, a) => 'Hear ' + (a.name || 'the pattern') + ' once on ' + c.tr.name + ', before you load it',
    gen: (c, r) => { const f = r() < 0.5 ? 'library' : 'grooves', it = A.presetPicker({ for: f }).items; return it.length ? { for: f, name: it[Math.floor(r() * it.length)].name } : null; },
    run: (c, a) => { const p = hearable(a); if (p) A.hearPattern(c.t, p); } },
]);
/** @param {{ for?: string, name?: string }} a */
function hearable(a) { const it = A.presetPicker(/** @type {PresetContext} */ (a)).named(a.name), p = it && it.rec.pattern; return p && Array.isArray(p.notes) && p.notes.length ? p : null; }
/** @type {ReturnType<typeof setTimeout>[]} */
let hearing = [];
/** @type {Set<{t:number, n:number}>} */
const sounding = new Set();
// a pattern played once by the clock of the page (no song edited): on a drum track a note's n is its pad, and the
// engine's noteOn takes the pad (from 0) there, as the sequencer plays it, at the note's own level (a ghost soft, an
// accent loud)
A.hearPattern = (t, p) => {
  A.hearStop();
  const tr = M.song.tracks[t]; if (!tr || C.engine.reaches('a sound')) return;
  const step = 15000 / (M.song.bpm || 120), drum = tr.mode === 3;
  if (M.start) M.start();
  for (const x of p.notes) {
    const n = drum ? M.padOf(tr, x.n) : x.n, v = x.v || 100;
    const onset = Math.max(0, x.s + (x.o || 0) / 100);
    const voice = { t, n };
    hearing.push(setTimeout(() => {
      try { M.noteOn(t, n, v); sounding.add(voice); } catch (e) { /* no engine */ }
    }, onset * step));
    hearing.push(setTimeout(() => {
      if (sounding.delete(voice)) release(voice);
    }, (onset + Math.max(0.01, (x.l || 1) * 0.95)) * step));
  }
  if (p.notes.length) {
    const end = p.notes.reduce((last, x) => Math.max(last, Math.max(0, x.s + (x.o || 0) / 100) + (x.l || 1)), 0);
    hearing.push(setTimeout(() => { hearing = []; }, end * step + 1));
  }
};
/** @param {{t:number, n:number}} voice */
function release({ t, n }) { try { M.noteOff(t, n); } catch (e) { /* no engine */ } }
A.hearStop = () => {
  hearing.forEach(clearTimeout); hearing = [];
  sounding.forEach(release); sounding.clear();
};
// ======================================================================= AUDITION: the sound heard while it is edited
// LOOP plays a short phrase on the shown track over and over, by the page's clock (the song not touched, the transport
// not started), so a knob turned is heard at once: a NOTE held most of a bar (its attack and its release each time), an
// ARP of sixteenths up and down the chord, or the track's own PATTERN. It goes through the track's inserts and sends, so
// an effect being edited is heard on it. STOP, Escape, LOOP again, or leaving the page stops it, and every note it held.
const AUD_KINDS = ['NOTE', 'ARP', 'PATTERN'];
A.AUD_KINDS = AUD_KINDS;
const AUD = { on: false, kind: 0, where: '', gen: 0, timers: /** @type {ReturnType<typeof setTimeout>[]} */ ([]), held: /** @type {[number, number, number][]} */ ([]) };
C.engine.hold('aud', { get: () => ({ on: AUD.on, kind: AUD.kind }), put: (/** @type {any} */ v) => { AUD.kind = v.kind; }, passing: true });
A.aud = AUD;
/** the phrase a pass plays on track t: notes in steps (a drum track's n its pad), its length */
A.audPhrase = (t, kind = AUD.kind) => {
  const tr = M.song.tracks[t], drum = !!tr && tr.mode === 3, n0 = drum ? (U.pad | 0) : Math.max(24, Math.min(96, 60 + (U.oct | 0) * 12));
  if (kind === 2 && tr && tr.patterns) { const p = tr.patterns[tr.cur || 0]; if (p && p.notes && p.notes.length) return { len: Math.max(1, p.len || 16), notes: p.notes.map(x => ({ s: Math.max(0, x.s + (x.o || 0) / 100), n: drum ? M.padOf(tr, x.n) : x.n, l: x.l || 1, v: x.v || 100 })) }; }
  if (kind === 1 || kind === 2) return { len: 16, notes: (drum ? [0, 2, 1, 2, 0, 2, 1, 3, 0, 2, 1, 2, 0, 4, 1, 5] : [0, 4, 7, 12, 16, 12, 7, 4, 0, 4, 7, 12, 16, 12, 7, 4]).map((d, s) => ({ s, n: drum ? d : n0 + d, l: 1, v: s % 4 ? 90 : 110 })) };
  return { len: 16, notes: drum ? [0, 4, 8, 12].map(s => ({ s, n: n0, l: 1, v: 110 })) : [{ s: 0, n: n0, l: 12, v: 100 }] };
};
const audOff = () => { for (const [t, n] of AUD.held) try { M.noteOff(t, n); } catch (e) { /* no engine */ } AUD.held = []; };
const audPass = (/** @type {number} */ gen) => {
  if (!AUD.on || gen !== AUD.gen || !M.song) return;
  audOff();
  AUD.timers = []; const t = U.track, ph = A.audPhrase(t), step = 15000 / (M.song.bpm || 120);
  if (M.start) M.start();
  for (const x of ph.notes) {
    if (x.s >= ph.len) continue;
    AUD.timers.push(setTimeout(() => { if (gen !== AUD.gen) return; try { M.noteOn(t, x.n, x.v); AUD.held.push([t, x.n, x.s]); } catch (e) { /* no engine */ } }, x.s * step));
    AUD.timers.push(setTimeout(() => { if (gen !== AUD.gen) return; try { M.noteOff(t, x.n); } catch (e) { /* no engine */ } const i = AUD.held.findIndex(h => h[0] === t && h[1] === x.n && h[2] === x.s); if (i >= 0) AUD.held.splice(i, 1); }, Math.min(ph.len, x.s + Math.max(0.01, x.l * 0.95)) * step));
  }
  AUD.timers.push(setTimeout(() => audPass(gen), ph.len * step));
};
/** where the screen is: its page */
const whereNow = () => U.page;
A.auditionLoop = (/** @type {boolean} */ on) => {
  AUD.timers.forEach(clearTimeout); AUD.timers = []; audOff(); AUD.gen++;
  AUD.on = on; AUD.where = whereNow();
  if (on) audPass(AUD.gen);
};
/** what else is heard from a page of its own: { stop() -> was it on, on(), watch() each frame } (os/app/design-genre.js) */
A.auditions = [];
/** every audition stopped: the loop, a pattern being heard, AUDITION's held note; with the transport stopped, every
 * voice let go and the tracks' designs quieted (the engine's AllOff: THE STUDIOS' oscillators run with no note) */
A.auditionStop = (hush = true) => {
  const other = A.auditions.map(x => x.stop()).some(Boolean);
  A.testSound?.stop();
  const was = AUD.on; A.auditionLoop(false); A.hearStop();
  const looped = !!A.chordLoop?.stop(); // (CHORDS' LOOP)
  const h = U.drv && U.drv.held; if (h) { U.drv.held = null; try { M.noteOff(h.t, h.n); } catch (e) { /* no engine */ } }
  if (hush && !playingNow() && M.allOff) M.allOff();
  return was || looped || other;
};
/** anything auditioning now */
A.auditioning = () => A.auditions.some(x => x.on()) || !!A.testSound?.loop || !!A.chordLoop?.on() || AUD.on || hearing.length > 0 || !!(U.drv && U.drv.held);
// leaving the page stops it; leaving THE STUDIOS (DESIGN) with the transport stopped quiets the
// tools left playing there. Called each frame by the screen
let lastWhere = '';
A.auditionWatch = () => { leftPage(); for (const x of A.auditions) x.watch(); };
const leftPage = () => {
  const w = whereNow(); if (w === lastWhere) return; const was = lastWhere; lastWhere = w;
  if (!was) return;
  const studio = was === 'design';
  if (AUD.on || studio) A.auditionStop(studio);
  else A.chordLoop?.stop(); // (CHORDS' LOOP ends on another page)
};
C.defs('global', [
  { id: 'aud.loop', args: { on: 'bool?', kind: 'int?' }, label: 'LOOP', icon: 'loop', on: () => AUD.on, gen: () => ({}),
    tip: () => AUD.on ? 'Stop the loop' : 'Play ' + (['a held note', 'an arpeggio', 'the pattern'][AUD.kind]) + ' over and over while you edit',
    run: (c, a) => {
      if (a.kind != null) {
        if (playingNow()) C.exec('transport.stop', {});
        AUD.kind = Math.max(0, Math.min(2, a.kind | 0));
      }
      A.auditionLoop(a.on != null ? !!a.on : !AUD.on);
      Host.say(AUD.on ? 'LOOP: ' + AUD_KINDS[AUD.kind] + ' ON ' + c.tr.name : 'LOOP OFF'); } },
  { id: 'aud.kind', args: { value: 'int?' }, label: () => AUD_KINDS[AUD.kind], icon: 'steps', gen: (c, r) => ({ value: Math.floor(r() * 3) }),
    tip: 'What the loop plays: a held note, an arpeggio, or the pattern',
    run: (c, a) => { AUD.kind = a.value != null ? Math.max(0, Math.min(2, a.value | 0)) : (AUD.kind + 1) % 3; if (AUD.on) A.auditionLoop(true); } },
  { id: 'aud.stop', args: {}, label: 'STOP LISTENING', icon: 'stop', keys: ['esc'], when: () => A.auditioning(), whyNot: 'Nothing is auditioning',
    tip: 'Stop the loop and every note heard', gen: () => ({}), run: () => { A.auditionStop(); } },
]);
// The floppy, out: through the claude.ai downloads capability when the page is an artifact (its sandbox refuses a
// download a page starts), else the backend's exportFile (the plugin's save dialog; a browser's download). The
// capability is asked for at once, inside the click, before anything is awaited.
A.exportSong = () => {
  if (M.refusedSong !== undefined) return C.exec('song.original');
  const cap = L.downloadsCapability(); Host.say(tongue.t('files-making-the-disk'));
  return (async () => {
    let r; const name = (M.song.name || 'SONG').replace(/[^\w -]/g, '').trim() + '.png';
    try { r = await L.exportFile(name, await L.songPNG(), 'image/png', cap); } catch (e) { throw new Error(tongue.t('files-it-couldn-t-be-saved', { error: /** @type {Error} */ (e).message })); }
    Host.say(r.ok ? tongue.t('files-saved-the-picture-has-the-song', { name: r.where || name }) : r.cancelled ? tongue.t('files-not-saved') : tongue.t('files-save-error', { error: r.error || '' }));
    return r.ok ? { name: r.where || name } : false;
  })();
};
/** the song made into sound by the app that the page is in, where there is one that can. It asks where the file goes */
A.appSound = {
  can: () => !!M.host?.canExportAudio,
  make: async (o, tell, signal) => {
    const off = M.host.onEvent?.(e => { if (e?.type === 'exportProgress' && typeof e.progress === 'number') tell(e.progress); }), stop = () => { void M.host.cancelExport?.(); };
    signal.addEventListener('abort', stop, { once: true }); tell(0.02);
    try {
      const { range, from, to, format, rate, tail, bext, stemsThroughMaster, mix, stems } = o, r = /** @type {any} */ (await M.host.exportAudio({ range, from, to, format, rate, tail, bext, stemsThroughMaster, mix, stems }));
      if (r?.cancelled || signal.aborted) return null;
      if (!r?.ok) throw new Error(r?.error || tongue.t('export-the-export-stopped', { error: 'native export failed' }));
      return { name: r.name || r.files?.[0] || 'export.wav', blob: { size: (r.frames || 0) * 2 * (format === '16' ? 2 : format === '32f' ? 4 : 3) } };
    } finally { signal.removeEventListener('abort', stop); off?.(); }
  },
};
A.errors = [];
// the engine's edits come in as ops: host automation, the pattern playing, recorded notes, slices to a kit
/** @param {EngineOp[]} ops @param {string} [label] */
M.onEngineOps = (ops, label) => {
  // Keep a pattern opened from Arrange under the pencil as the song moves past it.
  const cell = U.roll.editCell;
  if (cell && !cell.existing && !label) {
    const { k, t, p } = cell;
    if (U.page !== 'notes' || U.track !== t || M.song.tracks[t]?.cur !== p || E.sceneOf(M.song, k)?.pats[t] !== p) delete U.roll.editCell;
    else ops = ops.filter(({ path }) => !(path.length === 3 && path[0] === 'tracks' && +path[1] === t && path[2] === 'cur'));
  }
  return ops.length > 0 && Doc.fromEngine(/** @type {Op[]} */ (ops), label);
};
M.onEngineSong = (song, label) => Doc.engineSong(song, label, !label || label === 'RECORDED' ? A.takes?.id() : 0);
M.onHostSong = song => C.exec('song.load', { song, fresh: true }) !== false;
M.standing = Doc.standing;
M.follow = window.S88Ops.follow;
M.whos = Doc.whos;
Doc.listeners.push((why,ops,_,news) => {
  M.mic?.check?.(ops);
  if (!news?.played && ['user', 'undo', 'redo'].includes(why)) M.modelEdits?.(ops, why === 'undo');
});
M.onSongChanged = () => {};

// ======================================================================= a change to the song, as the command that makes it
// A page that draws a setting knows where in the song it is. This says which command sets it, so that every control goes through the
// commands whatever drew it: scripts, the record of what ran and the tests all see the same thing. A change that no command makes is refused.
/** the smallest changes that do what some changes do: a list or a record put back with one thing in it different is that one thing @param {Op[]} ops @returns {Op[]} */
const least = ops => {
  /** @type {Op[]} */ const out = []; let d = M.song;
  for (const op of ops) { if (op.op === 'set' && !O.isSoundLoad(op)) { const was = O.get(d, op.path), v = /** @type {any} */ (op).value; if (was !== undefined && was && v && typeof was === 'object' && typeof v === 'object') O.diff(was, v, op.path, out); else if (!O.equal(was, v)) out.push(op); } else out.push(op); if (ops.length > 1) d = O.applyAll(d, O.clone([op])); }
  return out;
};
let together = 0;
/** an LFO's point set by its place in the song: a shape that has its own place there gives way to CUBE, else it would hold the point
 * where it was, and the song read again would have it back (lfo.pos does the same) @param {any[]} ops @returns {any[]} */
A.lfoMoved = ops => ops.flatMap(op => {
  const p = op.path || [], n = p.length, key = String(p[n - 1]); if (op.op !== 'set' || p[n - 3] !== 'lfo' || !['shape', 'table', 'pos', 'posY', 'posZ'].includes(key)) return [op];
  const was = /** @type {any} */ (O.get(M.song, p.slice(0, -1))); if (!was || typeof was !== 'object' || ops.some(q => q !== op && O.equal(q.path.slice(0, -1), p.slice(0, -1)))) return [op]; // (several of its settings at once: whoever gives them knows)
  const to = { ...was, [key]: op.value }; if (key !== 'shape' && M.lfoPlace(to.shape) >= 0 && !O.equal(M.lfo(to), to)) to.shape = 13;
  const now = /** @type {any} */ (M.lfo(to));
  return [op, ...['shape', 'table', 'pos', 'posY', 'posZ'].filter(k => k !== key && now[k] !== was[k]).map(k => O.set(p.slice(0, -1).concat(k), now[k]))];
});
/** the attack, decay, sustain or release of an operator set by its place in the song, with what it takes for it to be heard there: laid over
 * a sound that shapes its own notes, its release its own (env.put does the same) @param {any[]} ops @returns {any[]} */
A.envHeard = ops => ops.concat(ops.flatMap(op => {
  const p = op.path || [], n = p.length, key = String(p[n - 1]); if (op.op !== 'set' || p[n - 2] !== 'env' || p[n - 4] !== 'ops' || !['a', 'd', 's', 'r'].includes(key)) return [];
  const at = p.slice(0, -1); if (ops.some(q => q !== op && O.equal((q.path || []).slice(0, -1), at))) return []; // (several of its settings at once: whoever gives them knows)
  const o = /** @type {any} */ (O.get(M.song, p.slice(0, -2))); if (!o?.env) return [];
  const all = window.S88D.envTouch(o, o.env, { [key]: op.value });
  return Object.keys(all).filter(k => k !== key && all[k] !== o.env[k]).map(k => O.set(at.concat(k), all[k]));
}));
/** SWEEP turned up, or the envelope it opens the filter with changed, on a sound where that moves nothing yet: it gets what a producer would
 * give it, a low-pass closed far enough to be opened, and for the envelope an amount. Only the first touch does it @param {any[]} ops @returns {any[]} */
A.sweepHeard = ops => {
  const op = ops.find(q => q.op === 'set' && (q.path || []).some((/** @type {any} */ k) => k === 'fenv' || k === 'menv')); if (!op) return ops;
  const i = op.path.findIndex((/** @type {any} */ k) => k === 'fenv' || k === 'menv'), free = op.path[i] === 'menv', at = op.path.slice(0, i), p = /** @type {any} */ (O.get(M.song, at)); if (!p?.ops) return ops;
  const routed = (p.mod || []).some((/** @type {any} */ r) => M.MOD_SRCS[r?.src] === 'MOD ENV' && r.amt), named = M.FILTERS.indexOf(p.filter), type = named >= 0 ? named : (p.filter ?? 1) | 0, cut = p.cut ?? 110;
  if (p.fenv && type || p.fenv2 && p.filter2 || free && routed || !free && !op.value || ops.some(q => q !== op && ['filter', 'cut', 'fenv'].some(k => O.equal(q.path, at.concat(k))))) return ops;
  const amount = free ? p.fenv || 45 : op.value, more = [];
  if (free && !p.fenv) more.push(O.set(at.concat('fenv'), amount));
  if (!type) more.push(O.set(at.concat('filter'), 2));
  if (amount > 0 && cut > 100) more.push(O.set(at.concat('cut'), 64));
  return ops.concat(more);
};
/** a change in one sound, a track's or a pad's: where that sound stands, and the place in it (a drum track plays its pads, and no other track has any) @param {any[]} path */
const inSound = path => { const n = path[0] === 'tracks' && typeof path[1] === 'number' ? path[2] === 'patch' ? 3 : path[2] === 'kit' && typeof path[3] === 'number' ? 4 : 0 : 0; return n && path.length > n && (M.song.tracks[path[1]]?.mode === 3) === (n === 4) ? { at: path.slice(0, n), own: path.slice(n) } : null; };
/** patch.set for changes that are all in sounds, one for each of them. A list that grew or shrank is set whole @param {Op[]} ops @returns {[string, CommandArgs, FrontPlace][]} */
const soundSets = ops => {
  const now = ops.some(o => o.op !== 'set') ? O.applyAll(M.song, O.clone(ops)) : null, lists = ops.filter(o => o.op !== 'set').map(o => o.path), under = (/** @type {any[]} */ p) => lists.some(l => l.length < p.length && l.every((k, i) => k === p[i]));
  /** @type {Map<string, { at: any[], fields: [any[], any][] }>} */ const by = new Map();
  for (const o of ops) { if (under(o.path)) continue; const { at, own } = /** @type {any} */ (inSound(o.path)), key = at.join('.'), one = by.get(key) || { at, fields: /** @type {[any[], any][]} */ ([]) }; by.set(key, one); if (!one.fields.some(f => O.equal(f[0], own))) one.fields.push([own, o.op === 'set' ? /** @type {any} */ (o).value : O.get(now, /** @type {any} */ (o.path))]); }
  return [...by.values()].map(({ at, fields }) => ['patch.set', { fields }, { track: at[1], ...(at[2] === 'kit' && { pad: at[3] }) }]);
};
/** changes to the song through its commands: each by the one that sets its place, and what is left in a sound by patch.set. A few commands
 * are one undo step. Nothing else makes them: where no command does, it is said and nothing is done. False when nothing could be done
 * @param {any[]} ops @param {string} label @param {string | null} [merge] @param {{ history?: boolean, played?: boolean, at?: FrontPlace }} [more] */
A.editBy = (ops, label, merge, more) => {
  if (!ops || !ops.length) return false;
  ops = A.sweepHeard(A.envHeard(A.lfoMoved(ops))); let small = ops; try { small = least(ops); } catch (e) { /* (a change the song refuses: its command says so) */ }
  if (!small.length) return true;
  const does = (/** @type {Op} */ p) => (/** @type {Op[]} */ done) => { const all = least(done), v = /** @type {any} */ (p).value, fresh = O.get(M.song, p.path) === undefined, next = fresh ? /** @type {any} */ (O.get(O.applyAll(M.song, O.clone(done)), p.path)) : null;
    // (where nothing was there yet, a mix or an EQ, its command makes what holds it too, and what is not said of it is as it comes)
    if (fresh && (O.equal(next, v) ? O.get(M.song, p.path.slice(0, -1)) === undefined : v && next && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every(k => O.equal(next[k], v[k])))) return true;
    return all.length === 1 && all[0].op === 'set' && O.equal(all[0].path, p.path) && O.equal(/** @type {any} */ (all[0]).value, v); };
  const named = (/** @type {Op} */ p) => p.op === 'set' && !O.isSoundLoad(p) ? C.settersOf(p.path, /** @type {any} */ (p).value) : [], no = (/** @type {Op} */ p) => { Host.say('No command changes ' + p.path.join('.')); return false; };
  const out = small.filter(p => O.isSoundLoad(p) || !inSound(p.path)), lost = out.find(p => !named(p).length || out.length > 1 && !named(p).some(([id, args, at]) => { const r = C.withFront(at, () => C.engine.preview(id, args)); return r.ok && does(p)(O.diff(M.song, r.slices.song)); }));
  if (lost) return no(lost);
  /** @type {ExecOpts} */ const o = { label, merge: merge || (small.length > 1 ? 'together:' + ++together : null), ...(more || {}) };
  /** @type {Op[]} */ const left = [];
  for (const p of out.concat(small.filter(q => !out.includes(q)))) {
    /** @type {any} */ let r = 'no';
    // (a sound with many places changed at once is one command of its own)
    if (small.length - out.length <= 4 || out.includes(p)) for (const [id, args, at] of named(p)) { r = C.exec(id, args, { ...o, at, expect: does(p) }); if (r !== 'no') break; }
    if (r === false) return false;
    if (r === 'no') { if (out.includes(p)) return no(p); left.push(p); }
  }
  return !left.length || soundSets(left).every(([id, args, at]) => C.exec(id, args, { ...o, at }) !== false);
};
})();
