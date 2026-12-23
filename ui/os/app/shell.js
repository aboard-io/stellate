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
// a studio that plays itself (the orbits, the garden) is on screen: PLAY and the space bar are its own, and the song stays silent
const own = () => { const a = /** @type {any} */ (A); return !!(a.studioPlays && a.studioPlays()); };
const ownPlay = () => { /** @type {any} */ (A).studioPlay(); };
const playingNow = () => chart().state !== 'STOPPED';
const sceneName = (/** @type {number} */ i) => (M.song.scenes[i] || {}).name || 'the scene';
// ======================================================================= the frame's commands
const QW = 'awsedftgyhujkolp';
const FOLLOWS = ['OFF', 'DEGREE', 'SEMITONE', 'CHORD TONES'];
const FOLLOW_TIP = ['Play the notes as written', 'Move the notes with the chord, within the scale', 'Transpose the notes by the chord root', 'Move each note to the nearest chord tone'];
A.FOLLOWS = FOLLOWS;
A.FOLLOW_TIP = FOLLOW_TIP;
/** @type {(t: number) => MenuItem[]} */
A.followItems = t => FOLLOWS.map(/** @returns {MenuItem} */ (f, v) => ({ cmd: 'track.follow', args: { t, value: v }, label: f, icon: v ? 'follow' : 'del', tip: FOLLOW_TIP[v] })).concat([{ cmd: 'follow.adopt', args: { t } }]);
A.FOLLOW_SHORT = ['OFF', 'DEG', 'SEMI', 'TONES'];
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
C.need('tracks.room', c => c.s.tracks.length < A.maxTracks(), 'room for another track');
C.need('tracks.more', c => c.s.tracks.length > 1, 'more than one track');
const padOk = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => !!c.s.tracks[a.t] && c.s.tracks[a.t].mode === 3 && Number.isInteger(a.pad) && a.pad >= 0 && a.pad < M.padsOf(c.s.tracks[a.t]);
C.need('pad', padOk, 'a pad of a DRUMS track, from 0 (t, pad)');
const padGen = (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const ds = drumTracks(c.s); if (!ds.length) return null; const t = ds[Math.floor(r() * ds.length)]; return { t, pad: Math.floor(r() * M.padsOf(c.s.tracks[t])) }; };
/** @type {(c: CommandCtx) => [string, CommandArgs] | null} */
const padNeeds = c => { const ds = drumTracks(c.s); return !ds.length ? ['track.add', { mode: 3 }] : !c.drum ? ['track.select', { t: ds[0] }] : null; };
const padFlip = (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a, /** @type {'padMute' | 'padSolo'} */ key) => [O.set(['tracks', a.t, key], (((c.s.tracks[a.t][key] || 0) | 0) ^ (1 << a.pad)) & 0xFFFF)];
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
const CUBE_VIEWS = { wire: 'a wire cube you turn by dragging', slices: 'three flat faces, a point to drag in each', frames: 'what each corner holds, laid flat', ribbon: 'what the path reads, in time', torus: 'a wrapped plane tiled, its edges joined' };
try { Object.assign(U.cubeView, JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(CUBE_KEY)) || '{}') || {}); } catch (e) { /* private mode */ }
C.defs('global', [
  { id: 'view.more', args: { id: 'str' }, label: (c, a) => U.more[a.id] ? 'LESS' : 'MORE', noIcon: 'a word', on: (c, a) => !!U.more[a.id], tip: (c, a) => U.more[a.id] ? 'Fold these away' : 'Show what is set less often',
    when: (c, a) => typeof a.id === 'string' && !!a.id, whyNot: () => 'Name the fold', gen: () => ({ id: 'test' }),
    run: (c, a) => { if (U.more[a.id]) delete U.more[a.id]; else U.more[a.id] = 1; try { localStorage.setItem(MORE_KEY, JSON.stringify(U.more)); } catch (e) { /* private mode */ } } },
  { id: 'cube.view', args: { id: 'str', v: 'str?', yaw: 'num?', pitch: 'num?' }, label: (c, a) => a.v ? String(a.v).toUpperCase() : 'TURN THE CUBE', noIcon: 'a word', on: (c, a) => !!a.v && (U.cubeView[a.id] || {}).v === a.v,
    tip: (c, a) => a.v ? 'See the cube as ' + String(a.v).toUpperCase() + ': ' + (CUBE_VIEWS[String(a.v)] || '') : 'Turn the cube to look at it from another side',
    when: (c, a) => typeof a.id === 'string' && !!a.id && (a.v == null || !!CUBE_VIEWS[String(a.v)]), whyNot: () => 'Name the cube, and a view: wire, slices, frames, ribbon or torus', gen: (c, r) => ({ id: 'test', v: Object.keys(CUBE_VIEWS)[Math.floor(r() * 5)] }),
    run: (c, a) => { const s = U.cubeView[a.id] = Object.assign({}, U.cubeView[a.id] || {});
      if (a.v != null) s.v = String(a.v); if (a.yaw != null) s.yaw = +a.yaw; if (a.pitch != null) s.pitch = Math.atan2(Math.sin(+a.pitch), Math.cos(+a.pitch)); // (free all the way round)
      try { localStorage.setItem(CUBE_KEY, JSON.stringify(U.cubeView)); } catch (e) { /* private mode */ } } },
  { id: 'cube.focus', args: { id: 'str' }, label: (c, a) => U.cubeFocus === a.id ? 'BACK' : 'EXPAND', short: (c, a) => U.cubeFocus === a.id ? 'BACK' : 'EXPAND', icon: 'cube16', on: (c, a) => U.cubeFocus === a.id,
    tip: (c, a) => U.cubeFocus === a.id ? 'Back to the page as it was' : 'Lay the cube large over the page to turn it and place or type the point',
    when: (c, a) => typeof a.id === 'string' && !!a.id, whyNot: () => 'Name the cube', gen: () => ({ id: 'test' }), run: (c, a) => { U.cubeFocus = U.cubeFocus === String(a.id) ? null : String(a.id); } },
  { id: 'transport.toggle', args: {}, label: 'PLAY OR STOP', noIcon: 'the space bar', keys: ['space'], tip: 'Play or stop', gen: () => ({}), run: () => { if (own()) return ownPlay(); A.transport('TOGGLE'); } },
  { id: 'transport.play', args: {}, label: 'PLAY', icon: 'play', on: () => chart().state === 'PLAYING', gen: () => ({}),
    tip: () => chart().state === 'PLAYING' ? 'Stop the song' : X.looping(chart()) ? 'Back to the song at the next bar, from this scene' : 'Play the song from here',
    run: () => { if (own() && chart().state !== 'PLAYING') return ownPlay(); A.transport(chart().state === 'PLAYING' ? 'STOP' : 'PLAY'); } },
  { id: 'transport.loop', args: {}, label: 'LOOP SCENE', icon: 'loop', on: () => X.looping(chart()), gen: () => ({}),
    tip: () => { const st = chart().state, n = sceneName(A.playingScene());
      return st === 'STOPPED' ? 'Loop ' + n + ' from its start' : st === 'PLAYING' ? 'Loop ' + n + ', the scene playing, from the next bar'
        : st === 'RECORDING' ? 'Recording into ' + n + ' as it loops' : 'Looping ' + n + '. Launch another scene to loop it from the next bar'; },
    run: () => { if (own() && chart().state === 'STOPPED') return ownPlay(); A.transport('LOOP'); } },
  { id: 'transport.stop', args: {}, label: 'STOP', icon: 'stop', tip: 'Stop, and release every note', gen: () => ({}), run: () => { const a = /** @type {any} */ (A); if (a.studioStop) a.studioStop(); A.transport('STOP'); } },
  { id: 'transport.rec', args: {}, label: 'RECORD', icon: 'rec', on: () => chart().armed || chart().state === 'RECORDING', gen: () => ({}),
    tip: () => chart().state === 'RECORDING' ? 'Stop recording' : 'Record into the looping scene', run: () => { A.transport('REC'); } },
  { id: 'transport.metro', args: {}, label: 'METRONOME', icon: 'metro', on: () => !!(M.transport && M.transport.metro), tip: 'Metronome on or off', gen: () => ({}), run: () => { M.transport.metro = !M.transport.metro; } },
  { id: 'transport.fill', args: { on: 'bool' }, label: 'FILL', icon: 'fill', on: () => !!M.fill, tip: 'Hold to play the fill steps', gen: (c, r) => ({ on: r() < 0.5 }), run: (c, a) => { M.fill = !!a.on; } },
  { id: 'menu.more', args: { open: 'fn?' }, label: 'MORE', noIcon: 'a word', tip: 'The rest of this page\'s actions', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'menu.song', args: { open: 'fn?' }, label: 'SONGS', icon: 'pFiles', tip: 'New, open, save as, export, import', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'file.rename', args: {}, label: 'RENAME…', icon: 'rename', tip: 'Rename the song', prompt: { title: 'RENAME SONG', text: "The song's name:", value: c => c.s.name || 'SONG', max: 20 }, gen: (c, r) => ({ value: 'NAME ' + Math.floor(r() * 9) }), run: (c, a) => [O.set(['name'], a.value)] },
  { id: 'file.export', args: {}, label: 'EXPORT PNG', icon: 'export', tip: 'Export the song as a floppy PNG', gen: () => ({}), run: () => A.exportSong() },
  { id: 'track.select', args: { t: 'int' }, label: 'SELECT TRACK', icon: 'hand', tip: (c, a) => 'Edit ' + (c.s.tracks[a.t] || c.tr).name, gen: (c, r) => ({ t: Math.floor(r() * c.s.tracks.length) }), requires: ['track.at'], run: (c, a) => { A.selectTrack(a.t); } },
  { id: 'track.mute', args: { t: 'int' }, label: 'MUTE', icon: 'mixMute', on: (c, a) => !!(c.s.tracks[a.t] || {}).mute, tip: (c, a) => {
      const tr=c.s.tracks[a.t] || c.tr, state=A.trackListen(c.s,tr);
      return (tr.mute?'Unmute ':'Mute ')+tr.name+(state.reason?' · '+state.reason:'');
    }, requires: ['track.at'], gen: (c, r) => ({ t: Math.floor(r() * c.s.tracks.length) }), run: (c, a) => [O.set(['tracks', a.t, 'mute'], c.s.tracks[a.t].mute ? 0 : 1)] },
  { id: 'track.solo', args: { t: 'int' }, label: 'SOLO', icon: 'mixSolo', on: (c, a) => !!(c.s.tracks[a.t] || {}).solo, tip: (c, a) => {
      const tr=c.s.tracks[a.t] || c.tr, state=A.trackListen(c.s,tr);
      return (tr.solo?'Stop soloing ':'Solo ')+tr.name+(state.reason?' · '+state.reason:'');
    }, requires: ['track.at'], gen: (c, r) => ({ t: Math.floor(r() * c.s.tracks.length) }), run: (c, a) => [O.set(['tracks', a.t, 'solo'], c.s.tracks[a.t].solo ? 0 : 1)] },
  { id: 'pad.mute', args: { pad: 'int', t: 'int' }, label: 'MUTE A PAD', icon: 'padmute', on: (c, a) => A.padBit(c.s.tracks[a.t], 'padMute', a.pad), requires: ['pad'], writes: ['tracks.*.padMute'], needs: padNeeds, gen: padGen, run: (c, a) => padFlip(c, a, 'padMute'),
    tip: (c, a) => (A.padBit(c.s.tracks[a.t], 'padMute', a.pad) ? 'Unmute ' : 'Mute ') + A.padName(c.s.tracks[a.t], a.pad) + ' of ' + (c.s.tracks[a.t] || c.tr).name + ' in every section' },
  { id: 'pad.solo', args: { pad: 'int', t: 'int' }, label: 'SOLO A PAD', icon: 'solo', on: (c, a) => A.padBit(c.s.tracks[a.t], 'padSolo', a.pad), requires: ['pad'], writes: ['tracks.*.padSolo'], needs: padNeeds, gen: padGen, run: (c, a) => padFlip(c, a, 'padSolo'),
    tip: (c, a) => (A.padBit(c.s.tracks[a.t], 'padSolo', a.pad) ? 'Stop soloing ' : 'Solo ') + A.padName(c.s.tracks[a.t], a.pad) + ' in every section' },
  { id: 'menu.pads', args: { open: 'fn?', t: 'int?' }, label: 'PADS', icon: 'mDRUMS', tip: 'Mute or solo the pads of this drum track', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  // (a drum track follows nothing: OFF is all it takes, so a script can set every track's FOLLOW the same way)
  { id: 'track.follow', args: { t: 'int', value: 'int' }, label: 'FOLLOW THE CHORDS', icon: 'follow', when: (c, a) => !!c.s.tracks[a.t] && a.value >= 0 && a.value < 4 && (c.s.tracks[a.t].mode !== 3 || a.value === 0),
    whyNot: (c, a) => c.s.tracks[a.t] && c.s.tracks[a.t].mode === 3 ? 'A drum track follows nothing: its FOLLOW is OFF' : '', on: (c, a) => !!c.s.tracks[a.t] && (c.s.tracks[a.t].follow || 'DEGREE') !== 'OFF',
    tip: (c, a) => a.value != null ? FOLLOW_TIP[a.value] : 'Follow the chords: ' + ((c.s.tracks[a.t] || c.tr).follow || 'DEGREE'),
    gen: (c, r) => { const ts = c.s.tracks.map((t, i) => t.mode !== 3 ? i : -1).filter(i => i >= 0); return ts.length ? { t: ts[Math.floor(r() * ts.length)], value: Math.floor(r() * 4) } : null; },
    run: (c, a) => { const v = FOLLOWS[a.value]; return (c.s.tracks[a.t].follow || 'DEGREE') === v ? [] : [O.set(['tracks', a.t, 'follow'], v)]; } },
  { id: 'menu.follow', args: { open: 'fn?' }, label: 'FOLLOW', icon: 'follow', tip: 'How this track follows the chords', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'follow.adopt', args: { t: 'int?' }, label: (c, a) => a.t == null ? 'MAKE THE TRACKS FOLLOW' : 'FOLLOW THE CHORDS', icon: 'follow',
    when: (c, a) => !!M.call && (a.t == null ? A.unfollowing(c.s).length > 0 : !!c.s.tracks[a.t] && c.s.tracks[a.t].mode !== 3 && (c.s.tracks[a.t].follow || 'DEGREE') === 'OFF'),
    tip: (c, a) => a.t == null ? 'Every pitched track follows the chords' : (c.s.tracks[a.t] || c.tr).name + ' follows the chords',
    gen: (c, r) => { const u = A.unfollowing(c.s); return !u.length ? null : r() < 0.5 ? {} : { t: u[Math.floor(r() * u.length)] }; },
    run: (c, a) => Promise.resolve(M.call('adoptFollow', JSON.stringify(c.s))).then(out => {
      if (typeof out === 'string') { try { out = JSON.parse(out); } catch (e) { out = null; } }
      const ops = out && out.tracks ? adoptOps(M.song, out, a.t) : [];
      const done = new Set(ops.filter(o => o.path.length === 3 && o.path[2] === 'follow').map(o => /** @type {number} */ (o.path[1]))), want = a.t == null ? A.unfollowing(M.song) : [a.t];
      // (a track the engine could not rewrite to sound as now follows all the same: its notes read against the home chord, the chords move them)
      const moved = want.filter((/** @type {number} */ i) => !done.has(i));
      for (const i of moved) ops.push(O.set(['tracks', i, 'follow'], 'DEGREE'));
      const who = (/** @type {number[]} */ ts) => ts.length > 2 ? ts.length + ' tracks' : ts.map(i => M.song.tracks[i].name).join(', '); // (a status line stays short)
      Host.say(want.length ? who(want) + ' follow' + (want.length === 1 ? 's' : '') + ' the chords' + (moved.length ? (done.size ? '. ' + who(moved) + ': notes moved' : ': notes moved') : '') : 'Nothing to change');
      return ops;
    }) },
  { id: 'track.rename', args: { t: 'int' }, label: 'RENAME TRACK', icon: 'rename', tip: 'Rename the track', requires: ['track.at'], prompt: { title: 'RENAME TRACK', text: "The track's name:", value: (c, a) => c.s.tracks[a.t].name, max: 10 },
    gen: (c, r) => ({ t: Math.floor(r() * c.s.tracks.length), value: 'T' + Math.floor(r() * 99) }), run: (c, a) => [O.set(['tracks', a.t, 'name'], String(a.value).slice(0, 10))] },
  { id: 'menu.addTrack', args: { open: 'fn?' }, whyNot: () => 'The song has all ' + A.maxTracks() + ' tracks. Remove one first', label: 'ADD TRACK', short: 'TRACK', icon: 'plus', requires: ['tracks.room'], tip: c => c.s.tracks.length < A.maxTracks() ? 'Add a POLY, MONO or DRUM track, or one from a preset' : A.maxTracks() + ' tracks is the most', gen: () => ({}), run: (c, a) => { if (a.open) a.open(); } },
  { id: 'track.add', args: { mode: 'int' }, whyNot: () => 'The song has all ' + A.maxTracks() + ' tracks. Remove one first', label: (c, a) => ['POLY', 'MONO', '', 'DRUM'][a.mode || 0] + ' TRACK', icon: (c, a) => ['mPOLY', 'mMONO', 'mMONO', 'mDRUMS'][a.mode || 0], requires: ['tracks.room'],
    tip: (c, a) => ['Chords and pads, up to eight voices', 'One note at a time, with glide', '', 'Eight drum pads'][a.mode || 0], gen: (c, r) => ({ mode: [0, 1, 3][Math.floor(r() * 3)] }),
    run: (c, a) => { const n = c.s.tracks.length + 1; A.addTrack({ name: ['POLY ', 'MONO ', '', 'DRUMS '][a.mode || 0] + n, mode: a.mode || 0 }); } },
  { id: 'track.addPreset', args: { kind: 'str', name: 'str' }, whyNot: () => 'The song has all ' + A.maxTracks() + ' tracks. Remove one first', label: (c, a) => a.name || 'FROM A PRESET', icon: (c, a) => a.kind === 'kit' ? 'mDRUMS' : 'mPOLY', requires: ['tracks.room'], tip: (c, a) => 'A track playing ' + (a.name || 'a preset'),
    gen: (c, r) => { const k = (L.presets.kits || []).filter(p => p.kit); return k.length ? { kind: 'kit', name: k[Math.floor(r() * k.length)].name } : null; },
    run: (c, a) => {
      const all = a.kind === 'kit' ? (L.presets.kits || []) : (L.presets.patches || []), p = window.S88Library.named(all, a.name); if (!p) return;
      if (a.kind === 'kit') A.addTrack({ name: p.name.slice(0, 10), mode: 3, kit: /** @type {Init[]} */ (p.kit).map((q, k) => M.patch(Object.assign({ note: 36 + k }, A.clone(q)))) });
      else { const mono = /^(Bass|Woodwind)$/i.test(String(p.cat)) || /^Lead$/i.test(String(p.group || p.cat)); A.addTrack({ name: p.name.slice(0, 10), mode: mono ? 1 : 0, patch: L.patchFrom(p) }); }
    } },
  { id: 'track.dup', args: { t: 'int?' }, whyNot: () => 'The song has all ' + A.maxTracks() + ' tracks. Remove one first', label: 'DUPLICATE TRACK', icon: 'dup', requires: ['tracks.room'], tip: 'Duplicate the selected track, or track t', gen: () => ({}), run: (c, a) => { A.dupTrack(a.t ?? c.t); } },
  { id: 'track.remove', args: { t: 'int?' }, whyNot: 'A song keeps at least one track', label: 'REMOVE TRACK', icon: 'trash', requires: ['tracks.more'], tip: 'Remove the selected track, or track t', gen: () => ({}), run: (c, a) => { A.removeTrack(a.t ?? c.t); } },
  { id: 'track.move', args: { from: 'int', to: 'int' }, label: 'MOVE TRACK', icon: 'hand', tip: 'Reorder the tracks', when: (c, a) => a.from !== a.to && !!c.s.tracks[a.from] && !!c.s.tracks[a.to],
    gen: (c, r) => c.s.tracks.length > 1 ? { from: Math.floor(r() * c.s.tracks.length), to: Math.floor(r() * c.s.tracks.length) } : null, run: (c, a) => { A.moveTrack(a.from, a.to); } },
  // any change to the song that has no command of its own: a list of changes, checked against the song's shape as every edit is
  { id: 'song.edit', args: { ops: 'list', label: 'str?' }, label: (c, a) => a.label || 'CHANGE THE SONG', noIcon: 'a change', tip: 'Make a list of changes to the song in one step',
    when: (c, a) => Array.isArray(a.ops) && a.ops.length > 0 && a.ops.every((/** @type {any} */ o) => !!o && Array.isArray(o.path) && (o.op === 'set' || o.op === 'splice')), whyNot: 'Give a list of changes', gen: (c, r) => ({ ops: [O.set(['bpm'], 60 + Math.floor(r() * 100))] }), run: (c, a) => a.ops },
  { id: 'keys.modwheel', args: { value: 'num' }, label: 'MOD WHEEL', noIcon: 'a wheel', tip: 'Mod wheel, a source in the mod matrix', gen: (c, r) => ({ value: r() }), run: (c, a) => { M.modWheel = Host.clamp(a.value, 0, 1); } },
  { id: 'file.new', args: {}, label: 'NEW SONG…', icon: 'newdoc', tip: 'Start a song: the EMPTY SONG disk, first in the disk box', gen: () => ({}), run: () => { Host.go('files'); U.files.tab = 1; } },
  { id: 'file.open', args: {}, label: 'OPEN…', icon: 'open', tip: 'Open a song you saved, or a demo', gen: () => ({}), run: () => { Host.go('files'); U.files.tab = 1; } },
  { id: 'keys.octDown', args: {}, label: 'OCTAVE DOWN', icon: 'left', keys: ['z'], tip: 'Keyboard down an octave', gen: () => ({}), run: () => { U.oct = Math.max(-3, U.oct - 1); } },
  { id: 'keys.octUp', args: {}, label: 'OCTAVE UP', icon: 'right', keys: ['x'], tip: 'Keyboard up an octave', gen: () => ({}), run: () => { U.oct = Math.min(3, U.oct + 1); } },
  // the keyboards (the screen's, the computer's): through the song's KEY ZONES (section 59), else the selected track; a
  // key pressed while a zone LEARNs sets its end. own: the track's own key (NOTES' keys, to hear a row), no zones
  { id: 'keys.note', args: { key: 'str?', n: 'int', on: 'bool?', tap: 'bool?' }, label: 'PLAY A NOTE', icon: 'piano', keys: QW.split(''), keyArgs: (c, key) => ({ n: 60 + U.oct * 12 + QW.indexOf(key), on: true, key }), tip: 'Play notes on the selected track', gen: (c, r) => ({ n: 48 + Math.floor(r() * 24), tap: true }),
    run: (c, a) => { if (M.start) M.start(); if (a.on || a.tap) { if (U.zones.learn) A.zoneLearn(a.n); keyDown(c.t, a.n, 100); U.sample.last = a.n; } if (a.tap || a.on === false) keyUp(c.t, a.n); if (a.key && a.on) U.keys.typed[a.key] = a.n; } },
  { id: 'keys.play', args: { n: 'int', on: 'bool?', tap: 'bool?', vel: 'int?', own: 'bool?' }, label: 'PLAY A KEY', icon: 'piano', tip: 'Play the note. Lower on the key is louder', gen: (c, r) => ({ n: 36 + Math.floor(r() * 48), vel: 100, tap: true }),
    run: (c, a) => { if (M.start) M.start(); if (a.on || a.tap) { if (!a.own && U.zones.learn) A.zoneLearn(a.n); if (a.own) M.liveNoteOn(c.t, a.n, a.vel || 100); else keyDown(c.t, a.n, a.vel || 100); U.sample.last = a.n; } if (a.tap || a.on === false) { if (a.own) M.liveNoteOff(c.t, a.n); else keyUp(c.t, a.n); } } },
  // presets, by where you are (A.presetPicker): only what fits
  { id: 'preset.load', args: { for: 'str', name: 'str', pad: 'int?', slot: 'int?', t: 'int?', op: 'int?' }, label: (c, a) => a.name || 'A PRESET', icon: 'star', when: (c, a) => !!A.presetPicker(a).named(a.name) && (a.for !== 'voice' || !!(A.hasVoice && A.hasVoice(c))) && (a.for !== 'pad' || (M.song.tracks[a.t != null ? a.t : U.track] || {}).mode === 3), // (a drum sound goes on a pad: a drum track's)
    tip: (c, a) => { const pk = A.presetPicker(a), it = pk.named(a.name); return it && it.rec && it.rec.about ? /** @type {string} */ (it.rec.about) : it ? 'Load ' + it.name + (it.cat ? ' (' + it.cat + ')' : '') + ' into ' + ({ op: 'operator ' + 'ABCD'[a.op != null ? a.op | 0 : U.op | 0], kit: 'the kit', pad: 'pad ' + ((a.pad != null ? a.pad : U.pad) + 1), patch: 'the sound', insert: 'insert slot ' + ((a.slot || 0) + 1), fx: 'effect slot ' + 'ABC'[a.slot || 0], mangles: 'the mangles', grooves: 'the pattern', library: 'the pattern', voice: 'the singer' })[pk.for] : 'Load a preset'; }, // a preset with a note (its about: spec 37.1) says that instead
    gen: (c, r) => { const fors = /** @type {PresetFor[]} */ (c.drum ? ['kit', 'pad'] : ['patch']).concat(['insert', 'fx', 'mangles', 'grooves', 'library', 'voice']), f = fors[Math.floor(r() * fors.length)], cx = { for: f, slot: f === 'fx' ? Math.floor(r() * 3) : 0, pad: f === 'pad' ? Math.floor(r() * 8) : undefined }, it = A.presetPicker(cx).items; return it.length ? Object.assign(cx, { name: it[Math.floor(r() * it.length)].name }) : null; },
    run: (c, a) => { const it = A.presetPicker(a).named(a.name); if (!it) return []; Host.say('Loaded ' + it.name); if (a.for === 'op' && A.opFromSet) A.opFromSet(a.op != null ? a.op | 0 : U.op | 0, it.name); return A.presetOps(a, it.rec); } }, // (an operator sound: its shape the radar's outline, 57.9)
  // a pattern heard before it is picked (a groove, THE LIBRARY's): once through, on the track's own sound at the song's
  // tempo; the pattern you have is not touched. Again, or another, stops the one playing
  { id: 'preset.hear', args: { for: 'str', name: 'str' }, label: 'HEAR IT', icon: 'speaker', when: (c, a) => (a.for === 'library' || a.for === 'grooves') && !!hearable(a),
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
/** every audition stopped: the loop, a pattern being heard, AUDITION's held note; with the transport stopped, every
 * voice let go and the tracks' designs quieted (the engine's AllOff: THE STUDIOS' oscillators run with no note) */
A.auditionStop = (hush = true) => {
  A.testSound?.stop();
  const was = AUD.on; A.auditionLoop(false); A.hearStop();
  const looped = !!A.chordLoop?.stop(); // (CHORDS' LOOP)
  const h = U.drv && U.drv.held; if (h) { U.drv.held = null; try { M.noteOff(h.t, h.n); } catch (e) { /* no engine */ } }
  if (hush && !playingNow() && M.allOff) M.allOff();
  return was || looped;
};
/** anything auditioning now */
A.auditioning = () => !!A.testSound?.loop || !!A.chordLoop?.on() || AUD.on || hearing.length > 0 || !!(U.drv && U.drv.held);
// leaving the page stops it; leaving THE STUDIOS (DESIGN) with the transport stopped quiets the
// tools left playing there. Called each frame by the screen
let lastWhere = '';
A.auditionWatch = () => {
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
A.addTrackItems = () => {
  const items = /** @type {MenuItem[]} */ ([{ cmd: 'track.add', args: { mode: 0 } }, { cmd: 'track.add', args: { mode: 1 } }, { cmd: 'track.add', args: { mode: 3 } }]);
  const kits = (L.presets.kits || []).filter(k => k.kit && !k.retired), pats = (L.presets.patches || []).filter(p => p.patch && !p.retired);
  if (kits.length || pats.length) items.push({ sep: true, label: 'FROM A PRESET' });
  for (const k of kits.slice(0, 8)) items.push({ cmd: 'track.addPreset', args: { kind: 'kit', name: k.name }, hint: 'KIT' });
  /** @type {Record<string, PresetRec[]>} */
  const cats = {}; for (const p of pats) { const k = String(p.cat); (cats[k] = cats[k] || []).push(p); }
  for (const c of Object.keys(cats).filter(c => !/DRUM|PERC|INIT/i.test(c)).slice(0, 12)) items.push({ cmd: 'track.addPreset', args: { kind: 'patch', name: cats[c][0].name }, hint: c });
  return items;
};
// The floppy, out: through the claude.ai downloads capability when the page is an artifact (its sandbox refuses a
// download a page starts), else the backend's exportFile (the plugin's save dialog; a browser's download). The
// capability is asked for at once, inside the click, before anything is awaited.
A.exportSong = () => {
  const cap = L.downloadsCapability();
  return (async () => {
    try {
      const png = await L.songPNG(), name = (M.song.name || 'SONG').replace(/[^\w -]/g, '').trim() + '.png';
      const r = await L.exportFile(name, png, 'image/png', cap);
      if (r.ok) Host.say('Exported ' + (r.where || name));
      else Host.say(r.cancelled ? 'Export cancelled' : "Couldn't export: " + (r.error || 'the file was not written'));
      return r.ok ? png : null;
    } catch (e) { Host.say("Couldn't export: " + /** @type {Error} */ (e).message); return null; }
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
M.onSongChanged = () => {};
// Each step is written to the start-up log (ui/model.js, S88Boot) as it happens: the start-up screen shows it
const Bt = window.S88Boot;
// The web engine downloads both sound libraries before it can answer.
const GUARD_MS = window.S88Web && !window.S88Web.native ? 60000 : 20000;
// what the page's drawing reads
A.shellParts = { ROW1, ROW2, chart, sceneName, QW, Bt, GUARD_MS };

// ======================================================================= a change to the song, as the command that makes it
// A page that draws a setting knows where in the song it is. This says which command sets it, so that every control goes through the
// commands whatever drew it: scripts, the record of what ran and the tests all see the same thing. Nothing with a command of its own: song.edit.
/** the command for one value put at a path, and what to give it. Null when there is none that does just that
 * @param {(string | number)[]} path @param {any} value @returns {[string, Record<string, any>] | null} */
A.commandAt = (path, value) => {
  const s = M.song, [p0, t, k, i, q, j] = path, n = path.length, now = O.get(s, path), num = typeof value === 'number', flip = () => (now ? 1 : 0) !== (value ? 1 : 0);
  if (n === 1) return ['bpm', 'swing', 'master', 'key', 'name'].includes(String(p0)) ? ['song.' + p0, { value }] : null;
  if (p0 === 'mix' && s.mix) { if (n === 2) { const id = 'mix.' + t, c = C.get(id); return !c ? null : c.value ? [id, { value }] : c.on && (value === 0 || value === 1) && c.on(C.ctx(), {}) !== !!value ? [id, {}] : null; }
    return n === 3 && t === 'eq' && s.mix.eq && num && k !== 'on' ? ['mix.eq', { band: String(k), value }] : null; }
  if (p0 === 'fx' && num) return n === 3 && ['ret', 'boost', 'feed', 'div'].includes(String(k)) ? ['fx.' + k, { k: t, value }] : n === 4 && k === 'p' ? ['fx.param', { k: t, j: i, value }] : null;
  if (p0 === 'scenes' && n === 3 && k === 'name') return String(value).length <= 10 ? ['scene.rename', { i: t, value }] : null;
  if (p0 !== 'tracks') return null;
  if (n === 3) return ['level', 'pan', 'width'].includes(String(k)) ? ['track.' + k, { t, value }] : k === 'mute' || k === 'solo' ? flip() ? ['track.' + k, { t }] : null : k === 'name' && String(value).length <= 10 ? ['track.rename', { t, value }] : null;
  if (k === 'sends' && n === 4) return ['track.send', { t, k: i, value }];
  if (k === 'eq' && n === 4 && num && O.get(s, path.slice(0, 3))) return i === 'on' ? (now !== 0) !== !!value ? ['track.eqOn', { t }] : null : i === 'cut' ? Number.isInteger(value) ? ['track.eqCut', { t, value }] : null : ['track.eq', { t, band: String(i), value }];
  if (k === 'inserts') { const at = { t, slot: i }; if (n === 6 && q === 'p') return ['insert.param', { ...at, k: j, value }];
    if (n === 5) return q === 'mix' || q === 'mode' ? ['insert.' + q, { ...at, value }] : q === 'on' && (now !== 0) !== !!value ? ['insert.bypass', at] : null; }
  return null;
};
/** changes to the song through its commands: one with a name when it does just this, else song.edit. False when nothing could be done
 * @param {any[]} ops @param {string} label @param {string} [merge] */
A.editBy = (ops, label, merge) => {
  if (!ops || !ops.length) return false; const o = merge ? { merge } : {}, bad = Doc.errors.length, one = ops.length === 1 && ops[0].op === 'set' ? A.commandAt(ops[0].path, ops[0].value) : null;
  if (one && !C.checkArgs(one[0], one[1]).length && C.can(one[0], one[1])) { C.exec(one[0], one[1], o); if (Doc.errors.length > bad || O.equal(O.get(M.song, ops[0].path), ops[0].value)) return Doc.errors.length === bad; }
  C.exec('song.edit', { ops, label }, o); return Doc.errors.length === bad;
};
})();
