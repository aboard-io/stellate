// STELLATE 88 core: the shell's commands: file, view, transport, keys (docs/STELLATE88.md 12) (spec 48): the page's logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const D = window.S88D;
const L = window.S88L;
const P = window.S88PNG;
const C = window.S88C;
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
const FOLLOWS = ['OFF', 'DEGREE', 'SEMITONE', 'CHORD TONES'];
const FOLLOW_TIP = [S88L10n.t('ui-shell-play-the-notes-as-written-reason'), S88L10n.t('ui-shell-move-the-notes-with-the-chord-reason'), S88L10n.t('ui-shell-transpose-the-notes-by-the-chord-reason'), S88L10n.t('ui-shell-move-each-note-to-the-nearest-reason')];
A.FOLLOWS = FOLLOWS;
A.FOLLOW_TIP = FOLLOW_TIP;
// a DRUMS track's pads, muted and soloed live (track.padMute, track.padSolo: bit n is pad n), as a drum machine drops one
// instrument: pad.mute and pad.solo here; a scene's own mask is ARRANGE's (cell.pad)
A.padBit = (/** @type {Track | null | undefined} */ tr, /** @type {'padMute' | 'padSolo'} */ key, /** @type {number} */ k) => !!tr && tr.mode === 3 && !!((((tr[key] || 0) | 0) >> k) & 1);
A.padOff = (/** @type {Track | undefined} */ tr, /** @type {number} */ k) => !!((E.livePads(tr) >> k) & 1);
A.padMix = (tr,k) => {
  const mute=A.padBit(tr,'padMute',k), solo=A.padBit(tr,'padSolo',k), off=A.padOff(tr,k);
  const status=mute ? (solo?S88L10n.t('ui-shell-muted-and-soloed-reason'):'Muted') : solo?'Soloed':off?S88L10n.t('ui-shell-another-drum-is-soloed-reason'):'';
  return {mute,solo,off,status,icon:mute?'mixMute':solo?'mixSolo':null};
};
const drumTracks = (/** @type {Song} */ s) => s.tracks.map((t, i) => t.mode === 3 ? i : -1).filter(i => i >= 0);
// ---- the kinds of track there are to add, each with the sound it starts from
const startLfos = () => [{}, { shape: 7 }, {}].map(o => M.lfo(Object.assign({ div: M.LFO_DIVS.indexOf('1/4') }, o)));
/** @type {Record<string, { tip: string, make: (s: Song, n: number) => any }>} */
const KINDS = {
  KEYS: { tip: S88L10n.t('ui-shell-a-grand-piano-tip'), make: (s, n) => ({ name: 'TRACK ' + n, mode: 0, level: 80, patch: M.patch({ name: 'GRAND PIANO', algo: 0, lfo: startLfos() }) }) },
  DRUMS: { tip: S88L10n.t('ui-shell-the-drum-kit-the-song-has-tip'), make: (s, n) => { const has = s.tracks.find(t => t.mode === 3 && t.kit); return Object.assign({ name: 'DRUMS ' + n, mode: 3, level: 90 }, has ? { kit: A.clone(has.kit) } : {}); } },
  VOICE: { tip: S88L10n.t('ui-shell-a-singer-and-words-to-sing-tip'), make: (s, n) => ({ name: 'VOX-ML ' + n, mode: 0, level: 84, patch: M.patch({ name: 'VOX-ML ' + n, algo: 11, filter: 0, cut: 127, width: 40, lfo: startLfos(),
    ops: [M.op({ type: 'VOICE', engine: 4, voiceType: 1, style: 1, choir: 1, level: 100, diction: 78, effort: 60, singRing: 24, env: { a: 10, d: 400, s: 88, r: 280 } })] }) }) },
};
C.need('tracks.room', c => c.s.tracks.length < A.maxTracks(), S88L10n.t('ui-shell-room-for-another-track-reason'));
C.need('tracks.more', c => c.s.tracks.length > 1, S88L10n.t('ui-shell-more-than-one-track-reason'));
const padOk = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!c.s.tracks[a.t] && c.s.tracks[a.t].mode === 3 && Number.isInteger(a.pad) && a.pad >= 0 && a.pad < M.padsOf(c.s.tracks[a.t]);
C.need('pad', padOk, S88L10n.t('ui-shell-a-pad-of-a-drums-track-reason'));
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
A.unfollowing = (/** @type {Song} */ s) => s.tracks.map((t, i) => t.mode !== 3 && (t.follow || 'DEGREE') === 'OFF' ? i : -1).filter(i => i >= 0);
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
// notes heard for a moment: the last ones let go before the next chord, so that they do not pile up
/** @type {(() => void) | null} */ let letGo = null;
/** @param {number} t @param {number[]} notes @param {number} ms @param {number} vel */
const hear = (t, notes, ms, vel) => { if (letGo && notes.length > 1) letGo(); if (!M.noteOn || !M.noteOff) return; if (M.start) M.start(); for (const n of notes) M.noteOn(t, n, vel); let on = true; const off = () => { if (!on) return; on = false; for (const n of notes) M.noteOff(t, n); if (letGo === off) letGo = null; }; if (notes.length > 1) letGo = off; setTimeout(off, ms); };
/** the track of a hand, or of the one that is not in front; -1: there are not two @param {CommandCtx} c @param {string} [hand] */
const handAt = (c, hand) => { const h = window.S88Piece.hands(c.s, U.track); return h.left < 0 || h.right < 0 || hand && !/^(left|right)$/.test(hand) ? -1 : hand ? /** @type {any} */ (h)[hand] : h.left === U.track ? h.right : h.left; };
C.defs('global', [
  { id: 'go.to', args: { address: 'str' }, copyKeys: 'ltw', icon: 'jump', when: (c, a) => /^#./.test(String(a.address)), gen: () => ({ address: '#song' }), run: (c, a) => { Host.go(String(a.address)); } },
  { id: 'transport.toggle', args: {}, copyKeys: 'lt', noIcon: 'the space bar', keys: ['space'], gen: () => ({}), run: () => { if (own()) return ownPlay(); if (chart().state === 'PLAYING' && A.roomStop?.()) return; A.transport('TOGGLE'); } },
  { id: 'transport.play', args: { on: 'bool?' }, copyKeys: 'l', icon: 'play', on: () => chart().state === 'PLAYING', gen: () => ({}),
    tip: () => chart().state === 'PLAYING' ? S88L10n.t('command-transport-play-tip') : X.looping(chart()) ? S88L10n.t('command-transport-play-tip-2') : S88L10n.t('command-transport-play-tip-3'),
    run: (c, a) => {
      const stops = chart().state === 'PLAYING' && !a.on;
      if (own() && chart().state !== 'PLAYING') return ownPlay();
      if (stops && A.roomStop?.()) return; // (a lesson being shown: your own work back, and quiet)
      A.transport(stops ? 'STOP' : 'PLAY');
    } },
  { id: 'transport.loop', args: {}, copyKeys: 'l', icon: 'loop', on: () => X.looping(chart()), gen: () => ({}),
    tip: () => { const st = chart().state, n = sceneName(A.playingScene());
      return st === 'STOPPED' ? S88L10n.t('command-transport-loop-tip', { n: String(n) }) : st === 'PLAYING' ? S88L10n.t('command-transport-loop-tip-2', { n: String(n) })
        : st === 'RECORDING' ? S88L10n.t('command-transport-loop-tip-3', { n: String(n) }) : S88L10n.t('command-transport-loop-tip-4', { n: String(n) }); },
    run: () => { if (own() && chart().state === 'STOPPED') return ownPlay(); A.transport('LOOP'); } },
  { id: 'transport.stop', args: {}, copyKeys: 'lt', icon: 'stop', gen: () => ({}), run: () => { const a = /** @type {any} */ (A); if (a.lent?.playing()) return a.lent.play(); if (A.roomStop?.()) return; if (a.studioStop) a.studioStop(); A.transport('STOP'); } },
  { id: 'transport.rec', args: {}, copyKeys: 'l', icon: 'rec', on: () => chart().armed || chart().state === 'RECORDING', gen: () => ({}),
    tip: () => chart().state === 'RECORDING' ? S88L10n.t('command-transport-rec-tip') : S88L10n.t('command-transport-rec-tip-2'), run: () => {
      if (U.slider.comparing) C.exec('band.sliderCompare', { on: false }); // (it is the open song that is recorded into)
      A.transport('REC');
    } },
  // by the bar, for a page with a playhead of its own: play from one, go to one, or play some bars over and over
  { id: 'transport.from', args: { bar: 'num?' }, copyKeys: 'l', icon: 'play', tip: (c, a) => a.bar == null ? S88L10n.t('command-transport-from-tip') : S88L10n.t('command-transport-from-tip-2', { value: String((Math.floor(a.bar) + 1)) }), gen: (c, r) => ({ bar: Math.floor(r() * 4) }), run: (c, a) => { goBar(a.bar); if (!(M.transport && M.transport.playing)) M.play(); A.followEngine(); } },
  { id: 'transport.locate', args: { bar: 'num' }, copyKeys: 'lt', icon: 'jump', gen: (c, r) => ({ bar: Math.floor(r() * 4) }), run: (c, a) => { goBar(a.bar); } },
  { id: 'transport.loopBars', args: { from: 'num', to: 'num', label: 'str?', kind: 'str?', sec: 'int?', bar: 'int?', chord: 'int?' }, copyKeys: 'lt', icon: 'loop', on: () => !!(A.barLoop && A.barLoop.on()), when: (c, a) => !!A.barLoop && a.to > a.from, whyNot: (c, a) => A.barLoop ? S88L10n.t('command-transport-loop-bars-why-1') : S88L10n.t('command-transport-loop-bars-why-2'), screen: S88L10n.t('command-transport-loop-bars-screen'), gen: () => ({ from: 0, to: 2 }), run: (c, a) => { if (A.barLoop) A.barLoop.set(a); } },
  { id: 'transport.loopOff', args: {}, copyKeys: 'lwt', icon: 'right', when: () => !!(A.barLoop && A.barLoop.on()), gen: () => null, walk: 'a loop of bars, on a page with one', run: () => { if (A.barLoop) A.barLoop.set(null); } },
  { id: 'transport.metro', args: {}, copyKeys: 'lt', icon: 'metro', on: () => !!(M.transport && M.transport.metro), gen: () => ({}), run: () => { M.transport.metro = !M.transport.metro; } },
  { id: 'transport.fill', args: { on: 'bool' }, copyKeys: 'lt', icon: 'fill', on: () => !!M.fill, gen: (c, r) => ({ on: r() < 0.5 }), run: (c, a) => { M.fill = !!a.on; } },
  { id: 'file.rename', args: {}, copyKeys: 'lt', icon: 'rename', prompt: { title: S88L10n.t('ui-shell-rename-song-title'), text: S88L10n.t('ui-shell-the-song-s-name-text'), value: c => c.s.name || 'SONG', max: 20 }, gen: (c, r) => ({ value: 'NAME ' + Math.floor(r() * 9) }), run: (c, a) => [O.set(['name'], a.value)] },
  // files made from the song: one command, whatever asks (a dialog, the REPL's words, a script). The page that can render lends its hands (A.exporter)
  { id: 'song.export', args: { mix: 'bool?', stems: 'bool?', stemsThroughMaster: 'bool?', bext: 'bool?', als: 'bool?', abl: 'bool?', dawproject: 'bool?', midi: 'str?', musicxml: 'str?', split: 'bool?', disk: 'bool?', project: 'bool?', score: 'bool?', format: 'str?', rate: 'int?', range: 'str?', from: 'int?', to: 'int?', tail: 'num?' }, copyKeys: 'lt', icon: 'export',
    screen: S88L10n.t('command-song-export-screen'), when: (c, a) => a.score ? !!A.songFile : a.disk || a.project ? true : !A.exporter && A.noteFile && A.noteFile.can(a) ? true : !!A.exporter && !A.exporter.plan(a).error, whyNot: (c, a) => A.exporter ? String(A.exporter.plan(a).error || '') : S88L10n.t('command-song-export-why-1'), gen: () => ({ disk: true }),
    run: (c, a) => { if (a.disk || a.project || a.score) return A.songFile ? A.songFile(a.disk ? 'disk' : a.score ? 'score' : 'project').then(f => { if (f) Host.download(f.name, f.bytes, f.mime); return !!f; }) : A.exportSong(); return A.exporter ? A.exporter.run(a) : A.noteFile && A.noteFile.can(a) ? A.noteFile.save(a) : false; } },
  { id: 'song.exportStop', args: {}, copyKeys: 'ltw', icon: 'stop', when: () => !!(A.exporter && A.exporter.busy()), gen: () => null, walk: 'an export under way, on a page', run: () => { if (A.exporter) A.exporter.stop(); } },
  { id: 'track.select', args: { t: 'int' }, copyKeys: 'l', icon: 'hand', tip: (c, a) => S88L10n.t('command-track-select-tip', { name: String((c.s.tracks[a.t] || c.tr).name) }), gen: (c, r) => ({ t: Math.floor(r() * c.s.tracks.length) }), requires: ['track.at'], run: (c, a) => { A.selectTrack(a.t); } },
  { id: 'track.hand', args: { hand: 'str?' }, goes: true, words: ['other hand', 'left hand', 'right hand', 'switch hands'], label: (c, a) => a.hand ? S88L10n.t('command-track-hand-label', { value: String(a.hand.toUpperCase()) }) : S88L10n.t('command-track-hand-label-2'), icon: 'hand', copyKeys: 't',
    examples: [{ say: 'go to the left hand', args: { hand: 'left' } }], when: (c, a) => handAt(c, a.hand) >= 0, whyNot: (c, a) => a.hand && !/^(left|right)$/.test(a.hand) ? S88L10n.t('command-track-hand-why-1') : S88L10n.t('command-track-hand-why-2'), gen: (c, r) => ({ hand: r() < 0.5 ? 'left' : 'right' }),
    run: (c, a) => { A.selectTrack(handAt(c, a.hand)); } },
  { id: 'track.mute', place: 'tracks.$t.mute', toggles: true, args: { t: 'int' }, copyKeys: 'l', icon: 'mixMute', on: (c, a) => !!(c.s.tracks[a.t] || {}).mute, tip: (c, a) => {
      const tr=c.s.tracks[a.t] || c.tr, state=A.trackListen(c.s,tr);
      return S88L10n.t('command-track-mute-tip', { value: (tr.mute) ? 'yes' : 'no', name: String(tr.name), value2: String(state.reason?' · '+state.reason:'') });
    }, requires: ['track.at'], gen: (c, r) => ({ t: Math.floor(r() * c.s.tracks.length) }), run: (c, a) => [O.set(['tracks', a.t, 'mute'], c.s.tracks[a.t].mute ? 0 : 1)] },
  { id: 'track.solo', place: 'tracks.$t.solo', toggles: true, args: { t: 'int' }, copyKeys: 'l', icon: 'mixSolo', on: (c, a) => !!(c.s.tracks[a.t] || {}).solo, tip: (c, a) => {
      const tr=c.s.tracks[a.t] || c.tr, state=A.trackListen(c.s,tr);
      return S88L10n.t('command-track-solo-tip', { value: (tr.solo) ? 'yes' : 'no', name: String(tr.name), value2: String(state.reason?' · '+state.reason:'') });
    }, requires: ['track.at'], gen: (c, r) => ({ t: Math.floor(r() * c.s.tracks.length) }), run: (c, a) => [O.set(['tracks', a.t, 'solo'], c.s.tracks[a.t].solo ? 0 : 1)] },
  // a view, no change to the song: the page that shows the tracks opens the kit there and in its mixer (A.kitsSeen, ui/daw-tracks.js)
  { id: 'track.drums', args: { t: 'int', on: 'bool?' }, copyKeys: 'lt', icon: 'padmute', on: (c, a) => !!A.kitsSeen?.open(a.t), when: (c, a) => (c.s.tracks[a.t] || {}).mode === 3 && E.playsInto(c.s, a.t) < 0,
    whyNot: (c, a) => { const to = E.playsInto(c.s, a.t); return to < 0 ? S88L10n.t('command-track-drums-why-1') : S88L10n.t('command-track-drums-why-2', { name: String(c.s.tracks[a.t].name), name2: String(c.s.tracks[to].name) }); },
    gen: (c, r) => { const x = padGen(c, r); return x ? { t: x.t } : null; }, run: (c, a) => { A.kitsSeen?.set(a.t, a.on ?? !A.kitsSeen.open(a.t)); } },
  { id: 'pad.mute', args: { pad: 'int', t: 'int' }, copyKeys: 'l', icon: 'padmute', on: (c, a) => A.padBit(c.s.tracks[a.t], 'padMute', a.pad), requires: ['pad'], writes: ['tracks.*.padMute'], needs: padNeeds, gen: padGen, run: (c, a) => padFlip(c, a, 'padMute'),
    tip: (c, a) => S88L10n.t('command-pad-mute-tip', { value: String((A.padBit(c.s.tracks[a.t], 'padMute', a.pad) ? 'Unmute ' : 'Mute ') + A.padName(c.s.tracks[a.t], a.pad)), name: String((c.s.tracks[a.t] || c.tr).name) }) },
  { id: 'pad.solo', args: { pad: 'int', t: 'int' }, copyKeys: 'l', icon: 'solo', on: (c, a) => A.padBit(c.s.tracks[a.t], 'padSolo', a.pad), requires: ['pad'], writes: ['tracks.*.padSolo', 'tracks.*.solo'], needs: padNeeds, gen: padGen, run: padAlone,
    tip: (c, a) => S88L10n.t('command-pad-solo-tip', { value: String(S88L10n.t('ui-shell-value-yes-stop-soloing-no-solo-tip', { value: (A.padBit(c.s.tracks[a.t], 'padSolo', a.pad)) ? 'yes' : 'no', value2: String(A.padName(c.s.tracks[a.t], a.pad)) })) }) },
  // (a drum track follows nothing: OFF is all it takes, so a script can set every track's FOLLOW the same way)
  { id: 'track.follow', args: { t: 'int', value: 'int' }, copyKeys: 'l', icon: 'follow', when: (c, a) => !!c.s.tracks[a.t] && a.value >= 0 && a.value < 4 && (c.s.tracks[a.t].mode !== 3 || a.value === 0),
    whyNot: (c, a) => c.s.tracks[a.t] && c.s.tracks[a.t].mode === 3 ? S88L10n.t('command-track-follow-why-1') : '', on: (c, a) => !!c.s.tracks[a.t] && (c.s.tracks[a.t].follow || 'DEGREE') !== 'OFF',
    tip: (c, a) => a.value != null ? FOLLOW_TIP[a.value] : S88L10n.t('command-track-follow-tip', { value: String(((c.s.tracks[a.t] || c.tr).follow || 'DEGREE')) }),
    gen: (c, r) => { const ts = c.s.tracks.map((t, i) => t.mode !== 3 ? i : -1).filter(i => i >= 0); return ts.length ? { t: ts[Math.floor(r() * ts.length)], value: Math.floor(r() * 4) } : null; },
    run: (c, a) => { const v = FOLLOWS[a.value]; return (c.s.tracks[a.t].follow || 'DEGREE') === v ? [] : [O.set(['tracks', a.t, 'follow'], v)]; } },
  { id: 'follow.adopt', args: { t: 'int?' }, label: (c, a) => a.t == null ? S88L10n.t('command-follow-adopt-label') : S88L10n.t('command-follow-adopt-label-2'), icon: 'follow',
    when: (c, a) => !!M.call && (a.t == null ? A.unfollowing(c.s).length > 0 : !!c.s.tracks[a.t] && c.s.tracks[a.t].mode !== 3 && (c.s.tracks[a.t].follow || 'DEGREE') === 'OFF'),
    tip: (c, a) => a.t == null ? S88L10n.t('command-follow-adopt-tip') : S88L10n.t('command-follow-adopt-tip-2', { name: String((c.s.tracks[a.t] || c.tr).name) }),
    gen: (c, r) => { const u = A.unfollowing(c.s); return !u.length ? null : r() < 0.5 ? {} : { t: u[Math.floor(r() * u.length)] }; },
    run: (c, a) => Promise.resolve(M.call('adoptFollow', JSON.stringify(c.s), 1)).then(out => {
      if (typeof out === 'string') { try { out = JSON.parse(out); } catch (e) { out = null; } }
      const ops = out && out.tracks ? adoptOps(M.song, out, a.t) : [];
      const done = new Set(ops.filter(o => o.path.length === 3 && o.path[2] === 'follow').map(o => /** @type {number} */ (o.path[1]))), want = a.t == null ? A.unfollowing(M.song) : [a.t];
      // (what the engine could not rewrite to sound as now follows all the same: its notes read against the home chord, the chords move them)
      const moved = want.filter((/** @type {number} */ i) => !done.has(i) || out.tracks[i].moved);
      for (const i of moved) if (!done.has(i)) ops.push(O.set(['tracks', i, 'follow'], 'DEGREE'));
      const who = (/** @type {number[]} */ ts) => ts.length > 2 ? ts.length + ' tracks' : ts.map(i => M.song.tracks[i].name).join(', '); // (a status line stays short)
      Host.say(want.length ? S88L10n.t('ui-shell-value-follow-value2-yes-s-no-notice', { value: String(who(want)), value2: (want.length === 1) ? 'yes' : 'no', value22: String(moved.length ? (done.size ? '. ' + who(moved) + ': notes moved' : ': notes moved') : '') }) : S88L10n.t('ui-shell-nothing-to-change-notice'));
      return ops;
    }) },
  { id: 'track.rename', place: 'tracks.$t.name', args: { t: 'int' }, copyKeys: 'lt', icon: 'rename', requires: ['track.at'], prompt: { title: S88L10n.t('ui-shell-rename-track-title'), text: S88L10n.t('ui-shell-the-track-s-name-text'), value: (c, a) => c.s.tracks[a.t].name, max: 24 },
    gen: (c, r) => ({ t: Math.floor(r() * c.s.tracks.length), value: 'T' + Math.floor(r() * 99) }), run: (c, a) => [O.set(['tracks', a.t, 'name'], String(a.value).trim().slice(0, 24))] },
  // (kind: VOICE sings, KEYS plays a piano, DRUMS has the song's own kit. apart: it plays in no scene yet)
  { id: 'track.add', args: { mode: 'int?', kind: 'str?', apart: 'bool?' }, whyNot: (c, a) => a.kind && !KINDS[a.kind] ? S88L10n.t('command-track-add-why-1', { value: String(Object.keys(KINDS).join(', ')) }) : S88L10n.t('command-track-add-why-2', { value: String(A.maxTracks()) }),
    label: (c, a) => S88L10n.t('command-track-add-label', { value: String(a.kind ? 'ADD ' + a.kind : ['POLY', 'MONO', '', 'DRUM', 'AUDIO'][a.mode || 0]) }), icon: (c, a) => ['mPOLY', 'mMONO', 'mMONO', 'mDRUMS', 'mAUDIO'][a.kind === 'DRUMS' ? 3 : a.mode || 0], requires: ['tracks.room'], when: (c, a) => !a.kind || !!KINDS[a.kind],
    tip: (c, a) => a.kind ? S88L10n.t('command-track-add-tip', { value: String(KINDS[a.kind]?.tip) }) : [S88L10n.t('command-track-add-tip-2'), S88L10n.t('command-track-add-tip-3'), '', S88L10n.t('command-track-add-tip-4'), S88L10n.t('command-track-add-tip-5')][a.mode || 0], gen: (c, r) => ({ mode: [0, 1, 3, 4][Math.floor(r() * 4)] }),
    run: (c, a) => { const n = c.s.tracks.length + 1; A.addTrack(a.kind ? KINDS[a.kind].make(c.s, n) : { name: ['POLY ', 'MONO ', '', 'DRUMS ', 'AUDIO '][a.mode || 0] + n, mode: a.mode || 0, ...(a.mode === 4 ? { clips: [] } : {}) }, { label: C.labelOf('track.add', a), apart: a.apart }); } },
  { id: 'track.addPreset', args: { kind: 'str', name: 'str', as: 'str?' }, whyNot: () => S88L10n.t('command-track-add-preset-why-1', { value: String(A.maxTracks()) }), label: (c, a) => a.name || S88L10n.t('command-track-add-preset-label'), icon: (c, a) => a.kind === 'kit' ? 'mDRUMS' : 'mPOLY', requires: ['tracks.room'], tip: (c, a) => S88L10n.t('command-track-add-preset-tip', { value: String((a.name || S88L10n.t('ui-shell-a-preset-tip'))) }),
    gen: (c, r) => { const k = (L.presets.kits || []).filter(p => p.kit); return k.length ? { kind: 'kit', name: k[Math.floor(r() * k.length)].name } : null; },
    run: (c, a) => {
      const all = a.kind === 'kit' ? (L.presets.kits || []) : (L.presets.patches || []), p = window.S88Library.named(all, a.name); if (!p) return;
      const name = (a.as || p.name).slice(0, 24); // (as: what the track is called)
      if (a.kind === 'kit') A.addTrack({ name, mode: 3, kit: /** @type {Init[]} */ (p.kit).map((q, k) => M.patch(Object.assign({ note: 36 + k }, A.clone(q)))) });
      else { const mono = /^(Bass|Woodwind)$/i.test(String(p.cat)) || /^Lead$/i.test(String(p.group || p.cat)); A.addTrack({ name, mode: mono ? 1 : 0, patch: L.patchFrom(p) }); }
    } },
  { id: 'track.dup', args: { t: 'int?' }, whyNot: () => S88L10n.t('command-track-dup-why-1', { value: String(A.maxTracks()) }), copyKeys: 'lt', icon: 'dup', requires: ['tracks.room'], gen: () => ({}), run: (c, a) => { A.dupTrack(a.t ?? c.t); } },
  { id: 'track.remove', args: { t: 'int?' }, copyKeys: 'wlt', icon: 'trash', requires: ['tracks.more'], gen: () => ({}), run: (c, a) => { A.removeTrack(a.t ?? c.t); } },
  { id: 'track.move', args: { from: 'int', to: 'int' }, copyKeys: 'lt', icon: 'hand', when: (c, a) => a.from !== a.to && !!c.s.tracks[a.from] && !!c.s.tracks[a.to],
    gen: (c, r) => c.s.tracks.length > 1 ? { from: Math.floor(r() * c.s.tracks.length), to: Math.floor(r() * c.s.tracks.length) } : null, run: (c, a) => { A.moveTrack(a.from, a.to); } },
  // any change to the song that has no command of its own: a list of changes, checked against the song's shape as every edit is
  { id: 'song.edit', args: { ops: 'list', label: 'str?' }, label: (c, a) => a.label || S88L10n.t('command-song-edit-label'), noIcon: 'a change', copyKeys: 'tw',
    when: (c, a) => Array.isArray(a.ops) && a.ops.length > 0 && a.ops.every((/** @type {any} */ o) => !!o && Array.isArray(o.path) && (o.op === 'set' || o.op === 'splice')), gen: (c, r) => ({ ops: [O.set(['bpm'], 60 + Math.floor(r() * 100))] }), run: (c, a) => a.ops },
  { id: 'keys.modwheel', args: { value: 'num' }, copyKeys: 'lt', noIcon: 'a wheel', gen: (c, r) => ({ value: r() }), run: (c, a) => { M.modWheel = Host.clamp(a.value, 0, 1); } },
  { id: 'keys.octDown', args: {}, copyKeys: 'lt', icon: 'left', keys: ['z'], gen: () => ({}), run: () => { U.oct = Math.max(-3, U.oct - 1); } },
  { id: 'keys.octUp', args: {}, copyKeys: 'lt', icon: 'right', keys: ['x'], gen: () => ({}), run: () => { U.oct = Math.min(3, U.oct + 1); } },
  // the keyboards (the screen's, the computer's): through the song's KEY ZONES (section 59), else the selected track; a
  // key pressed while a zone LEARNs sets its end. own: the track's own key (NOTES' keys, to hear a row), no zones
  { id: 'keys.note', args: { key: 'str?', n: 'int', on: 'bool?', tap: 'bool?' }, copyKeys: 'lt', icon: 'piano', keys: QW.split(''), keyArgs: (c, key) => ({ n: 60 + U.oct * 12 + QW.indexOf(key), on: true, key }), gen: (c, r) => ({ n: 48 + Math.floor(r() * 24), tap: true }),
    run: (c, a) => { if (M.start) M.start(); if (a.on || a.tap) { if (U.zones.learn) A.zoneLearn(a.n); keyDown(c.t, a.n, 100); U.sample.last = a.n; } if (a.tap || a.on === false) keyUp(c.t, a.n); if (a.key && a.on) U.keys.typed[a.key] = a.n; } },
  { id: 'keys.hear', args: { notes: 'list', t: 'int?', ms: 'num?', vel: 'int?' }, copyKeys: 'ltw', icon: 'speaker', when: (c, a) => Array.isArray(a.notes) && a.notes.length > 0 && !!c.s.tracks[a.t == null ? c.t : a.t], gen: () => ({ notes: [60, 64, 67], ms: 200 }), run: (c, a) => { hear(a.t == null ? c.t : a.t, a.notes, a.ms || 260, a.vel || 100); } },
  { id: 'audio.input', args: { on: 'bool' }, copyKeys: 'lt', icon: 'mic', gen: () => ({ on: false }), run: (c, a) => { if (a.on && M.start) M.start(); return Promise.resolve(M.audioInput ? M.audioInput(!!a.on) : false).then(ok => { if (a.on && !ok) Host.say(S88L10n.t('ui-shell-no-microphone-allow-it-then-try-notice')); return !!ok && !!a.on; }); } },
  { id: 'keys.play', args: { n: 'int', on: 'bool?', tap: 'bool?', vel: 'int?', own: 'bool?' }, copyKeys: 'lt', icon: 'piano', gen: (c, r) => ({ n: 36 + Math.floor(r() * 48), vel: 100, tap: true }),
    run: (c, a) => { if (M.start) M.start(); if (a.on || a.tap) { if (!a.own && U.zones.learn) A.zoneLearn(a.n); if (a.own) M.liveNoteOn(c.t, a.n, a.vel || 100); else keyDown(c.t, a.n, a.vel || 100); U.sample.last = a.n; } if (a.tap || a.on === false) { if (a.own) M.liveNoteOff(c.t, a.n); else keyUp(c.t, a.n); } } },
  // presets, by where you are (A.presetPicker): only what fits
  { id: 'preset.load', args: { for: 'str', name: 'str', pad: 'int?', slot: 'int?', t: 'int?', op: 'int?' }, label: (c, a) => a.name || S88L10n.t('command-preset-load-label'), icon: 'star', when: (c, a) => !!A.presetPicker(a).named(a.name) && (a.for !== 'voice' || !!(A.hasVoice && A.hasVoice(c))) && (a.for !== 'pad' || (M.song.tracks[a.t != null ? a.t : U.track] || {}).mode === 3), // (a drum sound goes on a pad: a drum track's)
    tip: (c, a) => { const pk = A.presetPicker(a), it = pk.named(a.name); return it && it.rec && it.rec.about ? /** @type {string} */ (it.rec.about) : it ? S88L10n.t('command-preset-load-tip', { name: String(it.name), value: String(it.cat ? ' (' + it.cat + ')' : ''), value2: String(({ op: S88L10n.t('ui-shell-operator-value-tip', { value: String('ABCD'[a.op != null ? a.op | 0 : U.op | 0]) }), kit: S88L10n.t('ui-shell-the-kit-tip'), pad: S88L10n.t('ui-shell-pad-value-tip', { value: String(((a.pad != null ? a.pad : U.pad) + 1)) }), patch: S88L10n.t('ui-shell-the-sound-tip'), insert: S88L10n.t('ui-shell-insert-slot-value-tip', { value: String(((a.slot || 0) + 1)) }), fx: S88L10n.t('ui-shell-effect-slot-value-tip', { value: String('ABC'[a.slot || 0]) }), mangles: S88L10n.t('ui-shell-the-mangles-tip'), grooves: S88L10n.t('ui-shell-the-pattern-tip'), library: S88L10n.t('ui-shell-the-pattern-tip'), voice: S88L10n.t('ui-shell-the-singer-tip') })[pk.for]) }) : S88L10n.t('command-preset-load-tip-2'); }, // a preset with a note (its about: spec 37.1) says that instead
    gen: (c, r) => { const fors = /** @type {PresetFor[]} */ (c.drum ? ['kit', 'pad'] : ['patch']).concat(['insert', 'fx', 'mangles', 'grooves', 'library', 'voice']), f = fors[Math.floor(r() * fors.length)], cx = { for: f, slot: f === 'fx' ? Math.floor(r() * 3) : 0, pad: f === 'pad' ? Math.floor(r() * 8) : undefined }, it = A.presetPicker(cx).items; return it.length ? Object.assign(cx, { name: it[Math.floor(r() * it.length)].name }) : null; },
    run: (c, a) => { const it = A.presetPicker(a).named(a.name); if (!it) return []; Host.say(S88L10n.t('ui-shell-loaded-name-notice', { name: String(it.name) })); if (a.for === 'op' && A.opFromSet) A.opFromSet(a.op != null ? a.op | 0 : U.op | 0, it.name); return A.presetOps(a, it.rec); } }, // (an operator sound: its shape the radar's outline, 57.9)
  // a pattern heard before it is picked (a groove, THE LIBRARY's): once through, on the track's own sound at the song's
  // tempo; the pattern you have is not touched. Again, or another, stops the one playing
  { id: 'preset.hear', args: { for: 'str', name: 'str' }, copyKeys: 'l', icon: 'speaker', when: (c, a) => (a.for === 'library' || a.for === 'grooves') && !!hearable(a),
    tip: (c, a) => S88L10n.t('command-preset-hear-tip', { value: String((a.name || S88L10n.t('ui-shell-the-pattern-tip'))), name: String(c.tr.name) }),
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
  const tr = M.song.tracks[t]; if (!tr) return;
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
  { id: 'aud.loop', args: { on: 'bool?', kind: 'int?' }, copyKeys: 'l', icon: 'loop', on: () => AUD.on, gen: () => ({}),
    tip: () => AUD.on ? S88L10n.t('command-aud-loop-tip') : S88L10n.t('command-aud-loop-tip-2', { value: String(([S88L10n.t('ui-shell-a-held-note-tip'), S88L10n.t('ui-shell-an-arpeggio-tip'), S88L10n.t('ui-shell-the-pattern-tip')][AUD.kind])) }),
    run: (c, a) => {
      if (a.kind != null) {
        if (playingNow()) C.exec('transport.stop', {});
        AUD.kind = Math.max(0, Math.min(2, a.kind | 0));
      }
      A.auditionLoop(a.on != null ? !!a.on : !AUD.on);
      Host.say(AUD.on ? S88L10n.t('ui-shell-loop-value-on-name-notice', { value: String(AUD_KINDS[AUD.kind]), name: String(c.tr.name) }) : S88L10n.t('ui-shell-loop-off-notice')); } },
  { id: 'aud.kind', args: { value: 'int?' }, label: () => AUD_KINDS[AUD.kind], icon: 'steps', gen: (c, r) => ({ value: Math.floor(r() * 3) }),
    copyKeys: 't',
    run: (c, a) => { AUD.kind = a.value != null ? Math.max(0, Math.min(2, a.value | 0)) : (AUD.kind + 1) % 3; if (AUD.on) A.auditionLoop(true); } },
  { id: 'aud.stop', args: {}, copyKeys: 'lwt', icon: 'stop', keys: ['esc'], when: () => A.auditioning(),
    gen: () => ({}), run: () => { A.auditionStop(); } },
]);
// The floppy, out: through the claude.ai downloads capability when the page is an artifact (its sandbox refuses a
// download a page starts), else the backend's exportFile (the plugin's save dialog; a browser's download). The
// capability is asked for at once, inside the click, before anything is awaited.
A.exportSong = () => {
  const cap = L.downloadsCapability();
  return (async () => {
    try {
      const png = await L.songPNG(), name = (M.song.name || 'SONG').replace(/[^\w -]/g, '').trim() + '.png';
      const r = await L.exportFile(name, png, 'image/png', cap);
      if (r.ok) Host.say(S88L10n.t('ui-shell-exported-value-notice', { value: String((r.where || name)) }));
      else Host.say(r.cancelled ? S88L10n.t('ui-shell-export-cancelled-notice') : S88L10n.t('ui-shell-couldn-t-export-value-notice', { value: String((r.error || S88L10n.t('ui-shell-the-file-was-not-written-notice'))) }));
      return r.ok ? png : null;
    } catch (e) { Host.say(S88L10n.t('ui-shell-couldn-t-export-message-notice', { message: String((/** @type {any} */ (e)).message) })); return null; }
  })();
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
M.onEngineSong = (song, label) => Doc.engineSong(song, label);
M.onHostSong = song => { C.exec('song.load', { song, fresh: true }); };
M.standing = Doc.standing;
M.follow = window.S88Ops.follow;
M.whos = Doc.whos;
M.onSongChanged = () => {};

// ======================================================================= a change to the song, as the command that makes it
// A page that draws a setting knows where in the song it is. This says which command sets it, so that every control goes through the
// commands whatever drew it: scripts, the record of what ran and the tests all see the same thing. Nothing with a command of its own: song.edit.
/** the smallest changes that do what some changes do: a list or a record put back with one thing in it different is that one thing @param {Op[]} ops @returns {Op[]} */
const least = ops => {
  /** @type {Op[]} */ const out = []; let d = M.song;
  for (const op of ops) { if (op.op === 'set') { const was = O.get(d, op.path), v = /** @type {any} */ (op).value; if (was !== undefined && was && v && typeof was === 'object' && typeof v === 'object') O.diff(was, v, op.path, out); else if (!O.equal(was, v)) out.push(op); } else out.push(op); if (ops.length > 1) d = O.applyAll(d, O.clone([op])); }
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
/** changes to the song through its commands: those with a name that do just this (a few values put together are a few commands and
 * one undo step), else song.edit. False when nothing could be done
 * @param {any[]} ops @param {string} label @param {string | null} [merge] @param {{ history?: boolean, played?: boolean, at?: FrontPlace }} [more] */
A.editBy = (ops, label, merge, more) => {
  if (!ops || !ops.length) return false;
  ops = A.lfoMoved(ops); let small = ops; try { small = least(ops); } catch (e) { /* (a change the song refuses: song.edit says so) */ }
  if (!small.length) return true;
  const few = small.length > 1 && small.length <= 4 && small.every(o => o.op === 'set');
  /** @type {ExecOpts} */ const o = { label, merge: merge || (few ? 'together:' + ++together : null), ...(more || {}) };
  // (each found before any is run: a change is made by its commands whole, or by song.edit whole)
  if ((small.length === 1 && small[0].op === 'set') || (few && small.every(p => C.settersOf(p.path, /** @type {any} */ (p).value).length))) {
    let left = small;
    for (const p of small) {
      const { path, value } = /** @type {any} */ (p), same = (/** @type {Op[]} */ done) => { const all = least(done); return all.length === 1 && all[0].op === 'set' && O.equal(all[0].path, path) && O.equal(/** @type {any} */ (all[0]).value, value); };
      /** @type {any} */ let r = 'no';
      for (const [id, args, at] of C.settersOf(path, value)) { r = C.exec(id, args, { ...o, at, expect: same }); if (r !== 'no') break; }
      if (r === 'no') break;
      if (r === false) return false;
      left = left.slice(1);
    }
    if (!left.length) return true;
    small = left; ops = left;
  }
  return C.exec('song.edit', { ops, label }, o) !== false;
};
})();
