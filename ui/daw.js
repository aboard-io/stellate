// THE DAW: the song on one page, for a composer and a remixer (docs/DAW.md). Three things to look at, and no more: the song
// (Arrange: its sounds down, its parts across; Remix: the same parts as buttons), one drawer for the thing chosen, and the
// bar that plays it. Everything it does to the song is ops through S88Doc, so it can be undone; what it draws is made again
// from the song after each. The controls are ui/kit/plain.js. Defines window.S88Daw.
(function () {
'use strict';
const M = window.S88, A = window.S88App, Doc = window.S88Doc, O = window.S88Ops, E = window.S88Edits, C = window.S88C, L = window.S88L, Lib = window.S88Library;
const SI = window.S88SynthIcons;
const { h, icon, slider, fader, choice, menu, closeMenu, defs } = window.S88Plain, P = window.S88Plain, knob = window.S88Controls.control;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), KEY = 's88_daw_song', S = () => M.song, $ = q => document.querySelector(q);
let X = null; // (the rows along the song: ui/daw-rows.js)
const U = { zoom: 1, view: 'arrange', t: 0, k: 0, tab: 'sound', more: 0, pad: 0, sel: [], shut: false, rec: null, live: null, loop: false };

// ======================================================================= words and colours
const KEEP = /^(FM|EQ|LFO|VHS|BBD|FIR|II|III|IV|VI|AM|PM|DJ|TV|[A-Z]?\d.*|[^a-z]{0,3}\d[^a-z]{0,3})$/;
const nice = s => { s = String(s || ''); if (s !== s.toUpperCase()) return s; return s.split(' ').map((w, i) => KEEP.test(w) ? w : i ? w.toLowerCase() : w.charAt(0) + w.slice(1).toLowerCase()).join(' '); };
const PAL = ['#b8740a', '#cf5522', '#27855a', '#1b7d90', '#3566bf', '#7350bd', '#b83e80', '#a93a38'], tint = c => `color-mix(in srgb, ${c} 17%, #fff)`, color = t => PAL[t % 8];
const roleOf = tr => { const s = (tr.name + ' ' + (tr.patch && tr.patch.name)).toUpperCase(); return tr.mode === 3 ? 'drum' : tr.mode === 4 ? 'audio' : /BASS|SUB|ACID|CELLO/.test(s) ? 'bass' : /FLUTE|VIOLIN|SAX/.test(s) ? 'lead' : /SING|VOICE|VOCAL|CHOIR|SOPRANO|ALTO|TENOR/.test(s) ? 'voice' : /PAD|STRING|ORGAN|SWARM/.test(s) ? 'pad' : /LEAD|FLUTE|VIOLIN|SYNTH/.test(s) ? 'lead' : 'keys'; };
const deep = (o, path) => path.reduce((x, k) => x == null ? x : x[k], o);
let sayTimer = 0;
const say = s => { const old = $('.say'); if (old) old.remove(); const e = h('div', { class: 'say', role: 'status' }, s); document.body.append(e); clearTimeout(sayTimer); sayTimer = setTimeout(() => e.remove(), 2600); };
const edit = (ops, label, merge) => { if (!ops || !ops.length) return false; const n = Doc.errors.length, ok = Doc.dispatch(ops, { label, merge }); if (!ok && Doc.errors.length > n) say('That can\u2019t be done here'); return ok; };
const set = (path, label) => (v, id) => edit([O.set(path, v)], label, id + path.join('.'));

// ======================================================================= the song's shape
const secStart = k => E.sectionStart(S(), k), sceneAt = k => E.sceneOf(S(), k), bars = () => Math.max(1, E.songBars(S()));
const secBars = x => x.bars * (x.repeat || 1);
const patAt = (k, t) => { const sc = sceneAt(k), p = sc ? sc.pats[t] ?? -1 : -1; return p >= 0 && S().tracks[t].patterns[p] ? p : -1; };
const perBar = tr => 16 / (M._internal.DIV_STEPS[tr.div] || 1);
const secName = k => nice(((sceneAt(k) || {}).name || 'Part').replace(/ [A-D\d]$|\/\d+$| \*$/, ''));
const cur = () => S().tracks[U.t], curPat = () => patAt(U.k, U.t);
const padsOf = tr => (tr.kit || []).map((p, i) => nice(p && p.name && p.name !== 'INIT' ? p.name : 'Pad ' + (i + 1)));
/** every colour and state is worked out from the song, so a choice that no longer exists moves to one that does */
const mend = () => { U.t = clamp(U.t, 0, S().tracks.length - 1); U.k = clamp(U.k, 0, Math.max(0, S().sections.length - 1)); U.pad = clamp(U.pad, 0, Math.max(0, (cur().kit || []).length - 1)); };

// ======================================================================= playing
const playing = () => !!A.playing();
const barNow = () => (M.heardSteps ? M.heardSteps() : 0) / 16;
const play = () => { if (playing()) { stopTake(); U.live = null; A.transport('STOP'); } else if (U.view === 'remix') launch(sceneList()[0]); else if (U.loop) loopHere(); else A.transport('PLAY'); paintBar(); };
const goBar = bar => { if (playing() && !U.loop) A.transport({ type: 'LOCATE', bar }); else { const s = E.sectionAt(S(), bar); if (s) { U.k = s.k; A.U.arrange.at = s.k; at = bar; if (M.flush) M.flush(); M.locate({ bar }); if (U.loop && playing()) loopHere(); } } };
/** a scene going round, from the next bar, or at once when stopped. Straight to the engine: what is launched is not an edit, so it is no step of undo */
const goRound = i => { const on = playing(); M.start(); M.launchScene(i); from = on ? Math.floor(barNow()) + 1 : 0; if (!on) M.play(); if (M.transport) M.transport.mode = 'PATTERN'; A.followEngine(); return from; };
const loopHere = () => { const i = E.sceneIndex(S(), S().sections[U.k].scene); if (i >= 0) goRound(i); };
let from = 0; // (the bar a part going round began)
let at = 0;
const heard = (t, n, v = 95, ms = 260) => { M.start(); M.noteOn(t, n, v); setTimeout(() => M.noteOff(t, n), ms); };
const homeNote = tr => { const all = tr.patterns.flatMap(p => p.notes.map(n => n.n)).sort((a, b) => a - b); return all.length ? all[all.length >> 1] : roleOf(tr) === 'bass' ? 38 : 62; };

// ======================================================================= the bar
const barEl = () => h('header', { class: 'bar' },
  h('div', null, h('button', { type: 'button', class: 'song', 'data-k': 'song', 'aria-haspopup': 'menu', onclick: e => songMenu(e.currentTarget) }, h('span', null, nice(S().name)), icon('down', 15)),
    choice('View', [['arrange', 'Arrange'], ['remix', 'Remix']], U.view, v => { U.view = v; if (v === 'remix') U.tab = 'moves'; else if (U.tab === 'moves') U.tab = 'sound'; U.shut = false; paint(); })),
  h('div', null, h('button', { type: 'button', class: 'pl-b', 'aria-label': 'Back to the start', onclick: () => { U.k = 0; goBar(0); paint(); } }, icon('back')),
    h('button', { type: 'button', class: 'pl-b play', 'data-k': 'play', 'aria-label': playing() ? 'Stop' : 'Play', 'aria-pressed': String(playing()), onclick: play, html: playing() ? '<svg width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M5 5h14v14H5z"></path></svg>' : '<svg width="21" height="21" viewBox="0 0 24 24"><path fill="currentColor" d="M6 4l14 8-14 8z"></path></svg>' }),
    U.view === 'arrange' && h('button', { type: 'button', class: 'pl-b', 'aria-label': 'Repeat this part', title: 'Repeat this part', 'aria-pressed': String(U.loop), onclick: () => { U.loop = !U.loop; if (playing()) { if (U.loop) loopHere(); else A.transport('PLAY'); } paintBar(); } }, icon('loop')),
    h('div', { class: 'lcd' }, h('span', { class: 'pos', 'aria-label': 'Bar and beat' }, '1.1'),
      h('button', { type: 'button', title: 'Tempo', onclick: e => tempoMenu(e.currentTarget) }, Math.round(S().bpm) + ' bpm'),
      h('button', { type: 'button', class: 'hide-s', title: 'Key and scale', onclick: e => keyMenu(e.currentTarget) }, M.NOTE_NAMES[S().key || 0] + ' ' + nice(S().scale).toLowerCase()))),
  h('div', null, h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': 'Undo', disabled: !Doc.canUndo(), onclick: () => Doc.undo() }, icon('undo')), h('button', { type: 'button', class: 'pl-b pl-q hide-s', 'aria-label': 'Redo', disabled: !Doc.canRedo(), onclick: () => Doc.redo() }, icon('redo')),
    h('button', { type: 'button', class: 'pl-b', onclick: e => exportMenu(e.currentTarget) }, 'Export')));
const paintBar = () => { if (U.host) return U.host(); const b = $('.bar'); if (b) keep(() => b.replaceWith(barEl())); };
const tempoMenu = el => { const box = h('div', { style: { padding: '8px 12px 10px', width: '250px' } }), v = h('b', null, Math.round(S().bpm) + ' bpm');
  box.append(v, slider({ id: 'bpm', label: 'Tempo', min: 50, max: 200, value: S().bpm, format: x => Math.round(x) + ' beats a minute', set: (x, id) => { v.textContent = x + ' bpm'; set(['bpm'], 'TEMPO')(x, id); } }),
    h('b', { style: { display: 'block', 'margin-top': '8px' } }, 'Swing'), slider({ id: 'swing', label: 'Swing', min: 50, max: 75, value: S().swing || 50, format: x => Math.round(x) + ' percent', set: set(['swing'], 'SWING') })); menu(el, [box], { label: 'Tempo' }); };
const keyMenu = el => menu(el, [{ head: 'Key' }, h('div', { style: { display: 'grid', 'grid-template-columns': 'repeat(6,1fr)', gap: '4px', padding: '4px 8px' } }, M.NOTE_NAMES.map((n, i) => h('button', { type: 'button', class: 'pl-b' + ((S().key || 0) === i ? '' : ' pl-q'), 'aria-pressed': String((S().key || 0) === i), onclick: () => { closeMenu(); C.exec('song.modulate', { key: i, scale: S().scale }); } }, n))),
  { head: 'Scale' }, ...M.SCALE_NAMES.map(n => ({ label: nice(n), on: S().scale === n, go: () => C.exec('song.modulate', { key: S().key || 0, scale: n }) }))], { label: 'Key and scale' });
const exportMenu = el => menu(el, [{ label: 'The whole song', note: 'WAV', go: () => exportSong({ mix: true, format: '24' }) }, { label: 'Each sound on its own', note: 'WAVs', go: () => exportSong({ mix: false, stems: true, format: '24' }) }, { label: 'The notes', note: 'MIDI', go: () => exportSong({ mix: false, midi: 'written' }) }], { label: 'Export' });
const exportSong = async o => { try { say('Making the file\u2026'); const r = await window.S88ExportPage.run(o, { progress: p => { const e = $('.say'); if (e) { clearTimeout(sayTimer); e.textContent = 'Making the file, ' + Math.round(p * 100) + '%'; } } }); if (r) say('Saved ' + r.name); } catch (e) { say('It couldn\u2019t be exported: ' + e.message); } };
const STYLES = ['HOUSE', 'TECHNO', 'BOSSA', 'JAZZ', 'AMBIENT', 'FUNK', 'HIP HOP', 'DRUM & BASS', 'REGGAE', 'POP', 'SOUL', 'DUB'];
let songs = [], styles = [];
const open = (song, name) => { if (playing()) A.transport('STOP'); A.setSong(song, name, { label: 'OPEN' }); Object.assign(U, { t: 0, k: 0, sel: [], live: null, pad: 0 }); A.U.arrange.at = 0; home(); setTimeout(home, 200); paint(); };
/** back to bar 1, once the engine has stopped */
const home = () => { if (playing()) return; at = from = 0; A.U.arrange.stopBar = null; if (M.flush) M.flush(); M.locate({ bar: 0 }); };
const songMenu = el => menu(el, [
  { label: 'New song', go: () => { open(blank()); U.view = 'arrange'; U.tab = 'notes'; U.shut = false; } }, { label: 'Start from a style\u2026', go: () => menu(el, [{ head: 'A new song, written for you' }, ...styles.map(n => ({ label: nice(n), go: async () => { say('Writing a ' + nice(n) + ' song\u2026'); try { open(await A.bandMake(n, 1 + Math.floor(Math.random() * 9000)), nice(n) + ' idea'); say('Here is a ' + nice(n) + ' song. It\u2019s yours to change'); } catch (e) { say('It couldn\u2019t be written: ' + e.message); } } }))]) },
  { label: 'Rename\u2026', go: () => ask(el, 'Song name', nice(S().name), v => edit([O.set(['name'], v)], 'RENAME SONG')) }, '-', { head: 'Songs' },
  ...songs.map(x => ({ label: nice(x.name), note: x.bpm + ' bpm', on: S().name === x.name, go: async () => { try { open(await (await fetch('songs/' + x.file)).json()); } catch (e) { say('That song did not open'); } } }))], { label: 'Songs' });
const ask = (el, label, value, done) => { const i = h('input', { class: 'pl-in', 'aria-label': label, value, maxlength: 16 }); const f = h('form', { style: { padding: '8px', display: 'flex', gap: '8px' }, onsubmit: e => { e.preventDefault(); const v = i.value.trim(); closeMenu(); if (v) done(v); } }, i, h('button', { class: 'pl-b' }, 'Save')); menu(el, [f], { label }); i.select(); };
const blank = () => { const s = window.S88Schema.migrate(M.initSong(4)); const rec = (kind, name) => { const l = L.loadPresets(kind) || []; return O.clone(Lib.named(l, name) || l[1] || l[0]); };
  s.name = 'NEW SONG'; s.bpm = 110; s.key = 0; s.scale = 'MAJOR';
  const kit = (rec('kits', 'Room kit, sampled').kit || []).slice(0, 8).map((p, k) => M.patch(Object.assign({ note: 36 + k }, p)));
  [['DRUMS', 3], ['BASS', 1, 'Sub bass'], ['KEYS', 0, 'Grand piano, sampled'], ['LEAD', 0, 'Vibraphone']].forEach(([name, mode, p], i) => { const tr = s.tracks[i]; tr.name = name; tr.mode = mode; if (mode === 3) { tr.kit = kit; tr.follow = 'OFF'; } else tr.patch = M.patch(O.clone(rec('patches', p).patch || {})); tr.patterns = [{ name: 'A', len: 32, notes: [], mangles: [], lanes: [] }]; });
  s.scenes[0].name = 'VERSE'; s.scenes[0].pats = [0, 0, 0, 0]; s.sections = [{ scene: s.scenes[0].id, bars: 8 }];
  const ch = (deg, q) => ({ deg, q, inv: 0, beats: 4 }); s.progs = [{ id: s.scenes[0].prog || 'p1', name: 'CHORDS', chords: [ch('I', 'MAJ'), ch('V', 'MAJ'), ch('vi', 'MIN'), ch('IV', 'MAJ')], home: ch('I', 'MAJ') }];
  return s; };

// ======================================================================= the picture of a pattern
const range = p => { let lo = 127, hi = 0; for (const n of p.notes) { lo = Math.min(lo, n.n); hi = Math.max(hi, n.n); } if (hi - lo < 11) { const m = (hi + lo) / 2; lo = m - 6; hi = m + 6; } return [lo, hi]; };
function drawNotes(c, tr, p, x, w, y, ht, steps, style) {
  if (!p.notes.length) return;
  const drum = tr.mode === 3, [lo, hi] = drum ? [0, Math.max(7, (tr.kit || []).length - 1)] : range(p), rh = ht / (hi - lo + 1), sw = w / steps, nh = Math.max(1.6, Math.min(5, rh * 0.8));
  c.fillStyle = style;
  for (let o = 0; o < steps; o += p.len) for (const n of p.notes) { const q = o + n.s; if (q >= steps) continue; c.globalAlpha = 0.5 + n.v / 254; const pos = drum ? n.n : hi - n.n; c.fillRect(x + q * sw, y + pos * rh + (rh - nh) / 2, Math.max(1.4, drum ? Math.min(sw * 0.8, 5) : n.l * sw - 1), nh); }
  c.globalAlpha = 1;
}
const sized = (cv, w, ht) => { const d = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(w * d); cv.height = Math.round(ht * d); cv.style.width = w + 'px'; cv.style.height = ht + 'px'; const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, ht); return c; };

// ======================================================================= Arrange
let ppb = 12, rh = 58;
const headEl = (t, big) => { const tr = S().tracks[t], on = U.t === t;
  return h('div', { class: 'head' + (on ? ' on' : '') + (tr.mute ? ' off' : ''), style: { '--c': color(t), '--tint': tint(color(t)) }, onclick: e => { if (!e.target.closest('.btns, .pl-sl')) pickTrack(t); } },
    h('span', { class: 'tile', title: SI.of(tr).name }, icon(SI.of(tr).id, 22)), h('button', { type: 'button', class: 'name', 'data-k': 'tr' + t, 'aria-pressed': String(on), oncontextmenu: e => { e.preventDefault(); trackMenu(e.currentTarget, t); } }, nice(tr.name)),
    h('span', { class: 'btns' }, h('button', { type: 'button', class: 'm s', 'aria-label': 'Solo ' + nice(tr.name), title: 'Hear this alone', 'aria-pressed': String(!!tr.solo), onclick: () => edit([O.set(['tracks', t, 'solo'], tr.solo ? 0 : 1)], 'SOLO') }, 'S'), h('button', { type: 'button', class: 'm', 'aria-label': 'Mute ' + nice(tr.name), title: 'Mute', 'aria-pressed': String(!!tr.mute), onclick: () => edit([O.set(['tracks', t, 'mute'], tr.mute ? 0 : 1)], 'MUTE') }, 'M')),
    big && slider({ id: 'lv' + t, label: nice(tr.name) + ' level', value: tr.level, max: 100, color: color(t), set: set(['tracks', t, 'level'], 'LEVEL'), done: paint })); };
const pickTrack = t => { U.t = t; U.pad = 0; U.sel = []; A.U.track = t; U.shut = false; if (['chords', 'mix', 'moves', 'video'].includes(U.tab)) U.tab = 'sound'; paint(); };
const pickCell = (k, t) => { U.k = k; U.t = t; U.sel = []; A.U.track = t; U.tab = 'notes'; U.shut = false; if (!playing()) goBar(secStart(k)); else if (U.loop) loopHere(); paint(); };
const trackMenu = (el, t) => menu(el, [{ label: 'Change the sound\u2026', go: () => { U.t = t; paint(); if (U.host) U.toSounds(); else browse(); } }, { label: 'Rename\u2026', go: () => ask(el, 'Name', nice(S().tracks[t].name), v => edit([O.set(['tracks', t, 'name'], v)], 'RENAME')) }, { label: 'Change over the song\u2026', go: () => X.laneMenu(el, t) }, { label: 'Duplicate', off: S().tracks.length >= A.maxTracks(), go: () => edit(E.duplicateTrack(S(), t), 'DUPLICATE SOUND') },
  { label: 'Move up', off: !t, go: () => { U.t = t - 1; edit(E.moveTrack(S(), t, t - 1), 'MOVE'); } }, { label: 'Move down', off: t >= S().tracks.length - 1, go: () => { U.t = t + 1; edit(E.moveTrack(S(), t, t + 1), 'MOVE'); } }, '-', { label: 'Remove', bad: true, off: S().tracks.length < 2, go: () => edit(E.removeTrack(S(), t), 'REMOVE SOUND') }], { label: nice(S().tracks[t].name) });
const secMenu = (el, k) => { const s = S(), x = s.sections[k], uses = s.sections.filter(y => y.scene === x.scene).length;
  menu(el, [{ head: secName(k) + (uses > 1 ? ', played ' + uses + ' times' : '') }, h('div', { style: { padding: '2px 8px 8px' } }, choice('Length', [1, 2, 4, 8, 16].map(n => [n, n + (n > 1 ? ' bars' : ' bar')]), x.bars, n => { closeMenu(); edit(E.sectionBars(s, k, n), 'LENGTH'); })),
    { label: 'Rename\u2026', go: () => ask(el, 'Name', secName(k), v => edit([O.set(['scenes', E.sceneIndex(s, x.scene), 'name'], v)], 'RENAME PART')) }, { label: 'Repeat it', note: 'stays the same as this', go: () => edit(E.ghostSection(s, k), 'REPEAT PART') }, { label: 'Copy to vary', note: 'can be changed alone', off: !E.sceneRoom(s), go: () => { if (edit(E.copySection(s, k), 'COPY PART')) { U.k = k + 1; paint(); } } },
    { label: 'Move earlier', off: !k, go: () => { U.k = k - 1; edit(E.moveSection(s, k, k - 1), 'MOVE PART'); } }, { label: 'Move later', off: k >= s.sections.length - 1, go: () => { U.k = k + 1; edit(E.moveSection(s, k, k + 1), 'MOVE PART'); } }, { label: 'Chords\u2026', go: () => { U.k = k; U.tab = 'chords'; U.shut = false; paint(); } }, '-', { label: 'Remove', bad: true, off: s.sections.length < 2, go: () => edit(E.removeSection(s, k), 'REMOVE PART') }], { label: secName(k) }); };
/** a section's place for a sound with nothing in it: a pattern it already has, or a new one */
const addHere = (el, k, t) => { const tr = S().tracks[t], used = tr.patterns.map((p, i) => ({ p, i })).filter(x => x.p.notes.length);
  const put = i => { if (edit(E.setCell(S(), k, t, i), 'ADD PATTERN')) pickCell(k, t); };
  const fresh = () => { const n = tr.patterns.length; if (n >= E.PATTERNS_MAX) return say('This sound has all the patterns it can hold'); if (edit([O.insert(['tracks', t, 'patterns'], n, { name: E.nextPatternName(tr), len: 32, notes: [], mangles: [], lanes: [] })].concat(E.setCell(S(), k, t, n)), 'NEW PATTERN')) pickCell(k, t); };
  if (!used.length) { const e = tr.patterns.findIndex(p => !p.notes.length); if (e >= 0) put(e); else fresh(); return; }
  menu(el, [{ head: nice(tr.name) + ' in ' + secName(k) }, { label: 'New, empty', go: fresh }, '-', ...used.map(x => ({ label: nice(x.p.name), note: x.p.notes.length + ' notes', go: () => put(x.i) }))], { label: 'Add' }); };
function arrange() {
  const s = S(), n = s.tracks.length, phone = innerWidth < 821, room = $('#daw').clientWidth - (phone ? 124 + 16 : 216 + 40) - 52, W = Math.round(Math.max(room, bars() * (phone ? 9 : 7)) * U.zoom); ppb = W / bars();
  const top = X.top(W, ppb), under = s.tracks.map((_, t) => X.under(t, W)), extra = top.concat(under.flat()).reduce((a, x) => a + x.h, 0);
  const avail = innerHeight - 64 - (U.shut ? 58 : phone ? 420 : 348) - 38 - 48 - 16 - extra; rh = clamp(Math.floor(avail / n), 44, 78);
  const wide = z => { const v = $('.surface'), mid = v ? (v.scrollLeft + v.clientWidth / 2) / ppb : 0; U.zoom = clamp(z, 1, 12); paint(); requestAnimationFrame(() => requestAnimationFrame(() => { const q = $('.surface'); if (q) q.scrollLeft = mid * ppb - q.clientWidth / 2; })); };
  const left = h('div', { class: 'left' }, h('div', { class: 'rowtop' }, h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'rows', title: 'Chords, transitions, feel, tempo, video and changes over the song', onclick: e => X.menu(e.currentTarget) }, 'Rows', icon('down', 14)), h('span', { class: 'sp' }), h('button', { type: 'button', class: 'pl-b pl-q hide-s', 'data-k': 'narrow', 'aria-label': 'Narrower', disabled: U.zoom <= 1, onclick: () => wide(U.zoom / 1.6) }, '\u2212'), h('button', { type: 'button', class: 'pl-b pl-q hide-s', 'data-k': 'wide', 'aria-label': 'Wider', disabled: U.zoom >= 12, onclick: () => wide(U.zoom * 1.6) }, '+')));
  const right = h('div', { class: 'lane', style: { width: W + 52 + 'px' } }), put = x => { x.head.style.height = x.h + 'px'; left.append(x.head); right.append(x.row); };
  const ruler = h('div', { class: 'ruler' }, s.sections.map((x, k) => { const again = k && secName(k) === secName(k - 1), end = (secStart(k) + secBars(x)) * ppb; return [h('button', { type: 'button', class: 'sec' + (again ? ' again' : k + 1 < s.sections.length && secName(k) === secName(k + 1) ? ' run' : ''), 'aria-label': secName(k) + ', part ' + (k + 1), 'data-k': 'sec' + k, title: secName(k) + ', ' + secBars(x) + ' bars', 'aria-pressed': String(U.k === k), style: { left: secStart(k) * ppb + 1 + 'px', width: secBars(x) * ppb - 2 + 'px' }, onclick: e => { if (U.k === k) secMenu(e.currentTarget, k); else { U.k = k; goBar(secStart(k)); paint(); } }, oncontextmenu: e => { e.preventDefault(); secMenu(e.currentTarget, k); } }, again && U.k !== k ? '' : secName(k)),
    h('i', { class: 'grip', 'data-k': 'grip' + k, title: 'Drag to make ' + secName(k) + ' longer or shorter', style: { left: end - 7 + 'px' }, onpointerdown: ev => X.stretch(ev, x.bars, ppb * (x.repeat || 1), b => edit(E.sectionBars(S(), k, b), 'LENGTH')) })]; }),
    h('button', { type: 'button', class: 'pl-b pl-q addsec', 'aria-label': 'Add a part', title: 'Add a part', style: { left: W + 6 + 'px' }, onclick: () => { const k = s.sections.length - 1; if (edit(E.copySection(s, k), 'ADD PART')) { U.k = k + 1; paint(); } } }, icon('plus', 16)));
  right.append(ruler); top.forEach(put);
  s.tracks.forEach((tr, t) => {
    const row = h('div', { class: 'track', style: { '--rh': rh + 'px' } }), cv = h('canvas'); row.append(cv);
    s.sections.forEach((x, k) => { const p = patAt(k, t), full = p >= 0, wd = secBars(x) * ppb; row.append(h('button', { type: 'button', class: 'cell ' + (full ? 'full' : 'empty'), 'data-k': 'c' + k + '.' + t, 'aria-label': nice(tr.name) + ' in ' + secName(k) + (full ? ', ' + nice(tr.patterns[p].name) : ', nothing yet'), 'aria-pressed': String(U.tab === 'notes' && !U.shut && U.k === k && U.t === t), style: { left: secStart(k) * ppb + 1 + 'px', width: wd - 2 + 'px' },
      onclick: e => tr.mode === 4 ? pickTrack(t) : full ? pickCell(k, t) : addHere(e.currentTarget, k, t), oncontextmenu: e => { if (!full) return; e.preventDefault(); const el = e.currentTarget; menu(el, [{ label: 'Leave it out here', go: () => edit(E.setCell(S(), k, t, -1, S().sections.filter(y => y.scene === x.scene).length > 1), 'LEAVE OUT') }, { label: 'Make this one different', go: () => { if (edit(E.copyCell(S(), k, t), 'OWN PATTERN')) pickCell(k, t); } }]); } }, full ? '' : '+')); });
    left.append(headEl(t, true)); right.append(row); drawRow(cv, t, W); under[t].forEach(put);
  });
  left.append(h('div', { class: 'rowend' }, h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'add', disabled: n >= A.maxTracks(), onclick: e => menu(e.currentTarget, [{ label: 'Drums', go: () => addTrack(3) }, { label: 'Bass', go: () => addTrack(1) }, { label: 'Keys, strings, voices, synths', go: () => addTrack(0) }], { label: 'Add a sound' }) }, icon('plus', 16), 'Add a sound')));
  right.append(h('div', { class: 'rowend' }), h('div', { class: 'head2' }));
  return h('div', { class: 'surface' }, h('div', { class: 'arr', style: { '--rh': rh + 'px' } }, left, right));
}
/** one sound's patterns along the song: runs of the same pattern are joined */
function drawRow(cv, t, W) {
  const s = S(), tr = s.tracks[t], c = sized(cv, W, rh), col = color(t), spb = perBar(tr); if (tr.mute) c.globalAlpha = 0.4;
  c.fillStyle = '#dcdfdf'; c.beginPath(); c.roundRect(0, 3, W, rh - 6, 8); c.fill();
  if (tr.mode === 4) { c.fillStyle = col; for (const q of tr.clips || []) { c.beginPath(); c.roundRect((q.bar || 0) * ppb, 4, Math.max(6, (q.bars || 2) * ppb), rh - 8, 7); c.fill(); } return; }
  for (let k = 0; k < s.sections.length;) { const p = patAt(k, t); let e = k + 1; if (p < 0) { k = e; continue; } while (e < s.sections.length && patAt(e, t) === p) e++;
    const x = secStart(k) * ppb + 1, w = (secStart(e) - secStart(k)) * ppb - 2, g = c.createLinearGradient(0, 4, 0, rh - 4);
    g.addColorStop(0, `color-mix(in srgb, ${col} 80%, #fff)`); g.addColorStop(0.2, col); g.addColorStop(1, `color-mix(in srgb, ${col} 90%, #000)`);
    c.save(); if (tr.mute) c.globalAlpha = 0.35; c.shadowColor = 'rgba(24,30,34,.35)'; c.shadowBlur = 4; c.shadowOffsetY = 2; c.fillStyle = g; c.beginPath(); c.roundRect(x, 4, w, rh - 9, 7); c.fill(); c.restore();
    c.save(); c.beginPath(); c.roundRect(x, 4, w, rh - 9, 7); c.clip(); const pat = tr.patterns[p];
    for (let j = k; j < e; ++j) { const a = secStart(j) * ppb, b = secBars(s.sections[j]); if (j > k) { c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(a, 4, 1, rh); } drawNotes(c, tr, pat, a + 1, b * ppb, 10, rh - 21, b * spb, 'rgba(255,255,255,.95)'); }
    c.restore(); k = e; }
}
const addTrack = mode => { const s = S(), n = s.tracks.length, name = { 3: 'DRUMS', 1: 'BASS', 0: 'KEYS' }[mode], pre = { 3: ['kits', 'Room kit, sampled'], 1: ['patches', 'Sub bass'], 0: ['patches', 'Grand piano, sampled'] }[mode], r = O.clone(Lib.named(L.loadPresets(pre[0]), pre[1]) || {});
  const o = { name, mode }; if (mode === 3 && r.kit) o.kit = r.kit.map((p, k) => M.patch(Object.assign({ note: 36 + k }, p))); else if (r.patch) o.patch = M.patch(r.patch);
  if (edit(E.addTrack(s, o), 'ADD SOUND')) { pickTrack(n); if (U.host) U.toSounds(n); else browse(); } };

// ======================================================================= Remix: the parts as buttons, and what you do kept as a new arrangement
const sceneList = () => [...new Set(S().sections.map(x => E.sceneIndex(S(), x.scene)))].filter(i => i >= 0);
const launch = i => { const s = S(); if (!s.scenes[i]) return; const was = playing() ? U.live : null, due = goRound(i); U.live = { scene: i, pats: s.tracks.map((_, t) => s.scenes[i].pats[t] ?? -1), at: s.tracks.map(() => i), due, was }; paint(); };
const launchPat = (t, p, i) => { if (!playing() || !U.live) { launch(i); return; } const pats = U.live.pats.slice(), from = U.live.at.slice(); pats[t] = p; from[t] = i; if (M.flush) M.flush(); M.queuePattern(t, p); if (S().tracks[t].mute) Doc.dispatch([O.set(['tracks', t, 'mute'], 0)], { label: 'PLAY' }); U.live = { scene: -1, pats, at: from, due: Math.floor(barNow()) + 1, was: U.live }; paint(); };
const soundsNow = () => { const l = U.live && barNow() < U.live.due && U.live.was ? U.live.was : U.live; return S().tracks.map((tr, t) => !l || tr.mute ? -1 : l.pats[t]); };
const stopTake = () => { const r = U.rec; if (!r) return; U.rec = null; if (r.bars.length < 2) { say('Nothing was recorded'); return; }
  const s = S(), scenes = s.scenes.slice(), secs = []; for (const b of r.bars) { const last = secs[secs.length - 1]; if (last && O.equal(last.pats, b)) last.bars++; else secs.push({ pats: b, bars: 1 }); }
  const made = secs.map((x, i) => { let sc = scenes.find(q => O.equal(s.tracks.map((_, t) => q.pats[t] ?? -1), x.pats)); if (!sc && scenes.length < E.MAX_SCENES) { const like = scenes.find(q => x.pats.some((p, t) => p >= 0 && q.pats[t] === p)) || scenes[0]; let n = scenes.length + 1; while (scenes.some(q => q.id === 's' + n)) n++; sc = { ...O.clone(like), id: 's' + n, name: 'REMIX ' + (i + 1), pats: x.pats }; delete sc.padMute; scenes.push(sc); } return sc && { scene: sc.id, bars: x.bars }; }).filter(Boolean);
  if (edit([O.set(['scenes'], scenes), O.set(['sections'], made)], 'REMIX')) { U.view = 'arrange'; U.tab = 'sound'; U.k = 0; say('Your remix is the arrangement now. Undo brings the old one back'); } };
function remix() {
  const s = S(), list = sceneList(), l = U.live, on = playing(), wait = on && l && barNow() < l.due;
  const top = h('div', { class: 'recbar' }, h('button', { type: 'button', class: 'pl-b rec', 'aria-pressed': String(!!U.rec), onclick: () => { if (U.rec) { stopTake(); A.transport('STOP'); U.live = null; paint(); return; } U.rec = { bars: [], from: null }; if (!on) launch(list[0]); paint(); } }, h('span', { class: 'dot' }), U.rec ? 'Stop and keep it' : 'Record a remix'), h('span', { class: 'take' }, U.rec ? 'Recording\u2026' : 'Press a part to play it. Mix in single sounds from any other part.'));
  const cell = clamp(Math.floor((innerHeight - 64 - 48 - 40 - (U.shut ? 58 : 300)) / (s.tracks.length + 1)) - 7, 34, 60);
  const g = h('div', { class: 'grid', style: { '--ch': cell + 'px', 'grid-template-columns': `${innerWidth < 821 ? 116 : 190}px repeat(${list.length}, minmax(104px, 1fr))` } }, h('div', { class: 'stick' }), list.map(i => h('button', { type: 'button', class: 'part' + (on && l && l.scene === i ? wait ? ' next' : ' on' : ''), 'data-k': 'sc' + i, onclick: () => launch(i) }, nice(s.scenes[i].name.replace(/\/(\d+)$/, ', $1')))));
  s.tracks.forEach((tr, t) => { g.append(h('div', { class: 'stick', style: { '--c': color(t) } }, headEl(t, false)));
    list.forEach(i => { const p = s.scenes[i].pats[t] ?? -1, pat = tr.patterns[p]; if (p < 0 || !pat) { g.append(h('div', { class: 'none', 'aria-hidden': 'true' })); return; }
      const live = on && l && l.pats[t] === p && l.at[t] === i && !tr.mute, cv = h('canvas');
      g.append(h('button', { type: 'button', class: 'clip' + (live ? wait && (!l.was || l.was.pats[t] !== p) ? ' next on' : ' on' : ''), 'data-k': 'cl' + i + '.' + t, 'aria-label': nice(tr.name) + ', ' + nice(pat.name) + ' from ' + nice(s.scenes[i].name), style: { '--c': color(t) }, onclick: () => launchPat(t, p, i) }, cv));
      const c = sized(cv, 150, 46); cv.style.width = cv.style.height = ''; drawNotes(c, tr, pat, 5, 140, 7, 32, pat.len, '#fff'); }); });
  return [top, h('div', { class: 'surface' }, g)];
}

// ======================================================================= the drawer
const TABS = [['sound', 'Sound'], ['notes', 'Notes'], ['effects', 'Effects']], WHOLE = [['chords', 'Chords'], ['mix', 'Mix'], ['moves', 'Moves'], ['video', 'Video']];
function drawer() {
  const tr = cur(), go = v => { U.shut = v === U.tab && !U.shut ? U.shut : false; U.tab = v; U.sel = []; paint(); }, own = TABS.some(x => x[0] === U.tab);
  const body = h('div', { class: 'body' + (U.tab === 'sound' || U.tab === 'notes' ? ' stack' : ''), 'data-scroll': U.tab, style: { '--c': color(U.t), '--tint': tint(color(U.t)) } }); if (!U.shut) ({ sound, notes, effects, chords, mix, moves, video: X.drawVideo })[U.tab](body);
  return h('section', { class: 'draw' + (U.shut ? ' shut' : U.tab === 'moves' ? ' low' : ''), 'aria-label': 'Editor' }, h('div', { class: 'dtop' },
    h('h2', { style: { color: `color-mix(in srgb, ${color(U.t)} 78%, #000)` } }, nice(tr.name)), choice('This sound', TABS, own ? U.tab : '', go), h('button', { type: 'button', class: 'pl-b pl-q hide-s', 'aria-label': 'More for ' + nice(tr.name), onclick: e => trackMenu(e.currentTarget, U.t) }, icon('more')), h('span', { class: 'sp' }),
    U.tab === 'sound' && !U.shut && choice('How much to show', [[0, 'Simple'], [1, 'More'], [2, 'All']].slice(0, tr.mode === 3 ? 2 : 3), Math.min(U.more, tr.mode === 3 ? 1 : 2), v => { U.more = v; paint(); }),
    choice('Whole song', WHOLE, own ? '' : U.tab, go), h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': U.shut ? 'Open the editor' : 'Close the editor', 'aria-expanded': String(!U.shut), onclick: () => { U.shut = !U.shut; paint(); } }, icon(U.shut ? 'up' : 'down'))), body);
}
const card = (title, ...kids) => h('div', { class: 'card' }, title && h('h3', null, title), kids);
const K = (label, path, o = {}) => { const now = deep(S(), path); return knob(Object.assign({ id: path.join('.'), k: path[path.length - 1], label, value: now ?? o.def ?? 0, max: 100, color: color(U.t), set: (v, id) => { set(path, label.toUpperCase())(v, id); if (o.hear) o.hear(); }, done: paint }, o)); };
/** the send that goes to the first effect of a kind: its name says which */
const sendTo = re => (S().fx || []).findIndex(f => re.test(f.type));
const HALLS = /HALL|PLATE|ROOM|SHIMMER|SPRING|REVERSE|GATED|SPACE/, ECHOES = /ECHO|PING/;
const sendKnobs = (t, o) => [['Echo', sendTo(ECHOES)], ['Hall', sendTo(HALLS)]].filter(x => x[1] >= 0).map(([n, i]) => K(n, ['tracks', t, 'sends', i], Object.assign({ def: 0, about: 'How much goes to the ' + nice(S().fx[i].type).toLowerCase() }, o)));

function picture(cv, tr) { // a sound's first moments, drawn from its envelope and brightness: a sketch, not a measurement
  const c = sized(cv, 300, 130), op = (tr.patch.ops || []).find(o => o.type !== 'OFF' && o.level > 0) || {}, e = op.env || { a: 5, d: 300, s: 60, r: 200 }, br = (tr.patch.cut || 64) / 127, T = Math.max(500, e.a + e.d * 1.5 + 250); cv.style.width = cv.style.height = '';
  c.strokeStyle = 'rgba(255,255,255,.92)'; c.lineWidth = 2.5; c.lineJoin = 'round'; c.beginPath();
  for (let x = 0; x <= 300; ++x) { const t = x / 300 * T, a = t < e.a ? t / Math.max(1, e.a) : e.s / 100 + (1 - e.s / 100) * Math.exp(-(t - e.a) / Math.max(30, e.d) * 2), out = x > 230 ? Math.exp(-(x - 230) / 26) : 1, w = x / 300 * Math.PI * 22; let v = Math.sin(w); for (let k = 2; k < 7; ++k) v += Math.sin(w * k) / k * br ** (k * 0.7); c.lineTo(x, 66 - v * a * out * 34); } c.stroke();
}
/** the 3D wave cube of a layer that reads one (kit/controls.js). at: the layer's path; keys: the settings it moves; still: only to look at */
const waveCube = (at, t, o = {}) => { const op = deep(S(), at), set = M.TABLE_ROM.find(q => q.name === op.table) || M.TABLE_ROM[0], k = at[at.length - 1], keys = ['pos', 'posY', 'posZ']; return window.S88Controls.cube(Object.assign({ id: at.concat('cube').join('.'), label: 'Place in ' + nice(op.table), color: color(t), set, point: keys.map(q => op[q] ?? 0), wave: ([x, y, z], p) => M.cubeAt(op.table, x, y, p, z), live: () => at[2] === 'patch' && M.cubePos[t] ? M.cubePos[t][k] : null, set3: (v, id) => { edit(keys.map((q, i) => O.set(at.concat(q), v[i])), 'PLACE IN THE CUBE', id); if (!playing()) hearSoon(t); }, done: paint }, o)); };
const soundCard = (tr, what) => { const cv = h('canvas'); const b = h('button', { type: 'button', class: 'sound', 'data-k': 'sound', style: { '--c': color(U.t) }, onclick: () => browse() }, tr.mode !== 3 && cv, h('span', { class: 'kind' }, icon(SI.of(tr).id, 22), SI.of(tr).name), h('strong', null, what), h('small', null, 'Change the sound', icon('down', 14))); if (tr.mode !== 3) picture(cv, tr); return b; };
function sound(body) {
  const t = U.t, tr = cur(), T = ['tracks', t], hear = () => { if (!playing()) hearSoon(t); };
  if (tr.mode === 4) return body.append(h('p', { class: 'none' }, 'This row plays recordings. Its level is on the left and in Mix.'));
  if (tr.mode === 3) return drums(body, tr, t);
  const main = o => [K('Level', T.concat('level'), { def: 80, ...o }), K('Bright', T.concat('patch', 'cut'), { max: 127, def: 110, hear, about: 'How much of the top you hear', ...o }), K('Length', T.concat('decay'), { def: 50, mid: true, hear, about: 'Shorter or longer than it was made', ...o }), ...sendKnobs(t, o)];
  const it = tr.patch.name === 'INIT' ? 'Plain' : nice(tr.patch.name);
  body.append(soundCard(tr, it)); const wc = (tr.patch.ops || []).findIndex(q => q.type === 'TABLE' && q.level > 0); if (wc >= 0) body.append(h('div', { class: 'card cubecard' }, waveCube(T.concat('patch', 'ops', wc), t)));
  if (!U.more) { body.append(h('div', { class: 'card', style: { flex: 1 } }, h('div', { class: 'kn', style: { gap: '18px 3%' } }, main({ size: innerWidth < 821 ? '' : 'big' })))); return; }
  const i = (tr.patch.ops || []).map((o, k) => k).filter(k => tr.patch.ops[k].type !== 'OFF' && tr.patch.ops[k].level > 0), PP = T.concat('patch');
  /** one envelope for every layer: each moves by as much as the first does */
  const env = (label, f, max) => { const at0 = i[0], v0 = at0 == null ? 0 : tr.patch.ops[at0].env[f]; const cube = f !== 's', to = v => cube ? Math.cbrt(v / max) * 100 : v, from = v => cube ? Math.round((v / 100) ** 3 * max) : v;
    return knob({ id: 'env.' + f, k: f, label, value: to(v0), color: color(t), format: v => cube ? (from(v) < 1000 ? from(v) + ' ms' : (from(v) / 1000).toFixed(1) + ' s') : Math.round(v) + '%', set: (v, id) => { const n = from(v); edit(i.map(k => { const w = tr.patch.ops[k].env[f]; return O.set(PP.concat('ops', k, 'env', f), clamp(Math.round(cube ? (v0 > 0 ? w * n / v0 : n) : w + n - v0), 0, cube ? 10000 : 100)); }), 'SHAPE', id + f); hear(); }, done: paint }); };
  const lfo = (tr.patch.lfos || [])[0];
  body.append(card('Main', h('div', { class: 'kn', style: { 'max-width': '276px' } }, main())));
  body.append(card('Shape', h('div', { class: 'kn', style: { 'max-width': '180px' } }, env('Attack', 'a', 5000), env('Decay', 'd', 8000), env('Hold', 's', 100), env('Release', 'r', 8000))),
    card('Filter', h('div', { class: 'kn', style: { 'max-width': '180px' } }, K('Bright', PP.concat('cut'), { max: 127, def: 110, hear }), K('Edge', PP.concat('res'), { max: 127, def: 10, hear, about: 'A peak where the top is cut' }), K('Sweep', PP.concat('fenv'), { min: -127, max: 127, def: 0, mid: true, hear, about: 'Opens or shuts as each note starts' }), K('Follow', PP.concat('keytrack'), { max: 100, def: 30, hear, about: 'High notes are brighter' }))),
    card('Colour', h('div', { class: 'kn', style: { 'max-width': '180px' } }, K('Drive', PP.concat('drive'), { max: 127, def: 0, hear }), K('Age', PP.concat('age'), { max: 127, def: 0, hear, about: 'Drift and wear' }), K('Width', PP.concat('width'), { def: 30, hear }), K('Glide', PP.concat('glide'), { max: 127, def: 0, about: 'Slides from note to note' }))));
  if (U.more === 2) { i.forEach((k, j) => { const q = PP.concat('ops', k), op = tr.patch.ops[k]; body.append(card(h('span', { class: 'withic' }, icon(SI.ofOp(op).id, 20), SI.ofOp(op).name), h('div', { class: 'kn', style: { 'max-width': '180px' } }, K('Level', q.concat('level'), { hear }), K('Fine tune', q.concat('fine'), { min: -100, max: 100, def: 0, mid: true, hear, format: v => (v > 0 ? '+' : '') + Math.round(v) + ' ct' }), K('Place', q.concat('pan'), { min: -100, max: 100, def: 0, mid: true, hear, format: panText }), K('Touch', q.concat('vel'), { def: 50, about: 'How much playing harder changes it' })))); });
    if (lfo) body.append(card('Movement', h('div', { class: 'kn', style: { 'max-width': '180px' } }, lfo.rate != null && K('Speed', PP.concat('lfos', 0, 'rate'), { max: 127, hear }), lfo.depth != null && K('Amount', PP.concat('lfos', 0, 'depth'), { max: 127, hear })))); }
}
const panText = v => Math.abs(v) < 1 ? 'Centre' : Math.round(Math.abs(v)) + (v < 0 ? ' left' : ' right');
let hearAt = 0; const hearSoon = (t, pad) => { const n = performance.now(); if (n - hearAt < 170) return; hearAt = n; if (M.flush) M.flush(); heard(t, pad ?? homeNote(S().tracks[t])); };
function drums(body, tr, t) {
  const size = U.more ? '' : 'big', names = padsOf(tr), pd = U.pad, P0 = ['tracks', t, 'kit', pd], pt = tr.kit[pd], hear = () => hearSoon(t, pd), ops = (pt.ops || []).map((o, k) => k).filter(k => pt.ops[k].type !== 'OFF' && pt.ops[k].level > 0), d0 = ops.length ? pt.ops[ops[0]].env.d : 100;
  body.append(h('div', { style: { display: 'flex', 'flex-direction': 'column', gap: '9px', flex: 'none' } }, h('div', { class: 'pads', style: { flex: 1 } }, names.map((n, k) => h('button', { type: 'button', class: 'padb', 'data-k': 'pad' + k, 'aria-pressed': String(k === pd), onpointerdown: () => heard(t, k, 110), onclick: e => { if (!e.detail) heard(t, k, 110); U.pad = k; paint(); } }, n))), h('button', { type: 'button', class: 'pl-b', 'data-k': 'sound', onclick: () => browse() }, 'Change the kit', icon('down', 14))));
  const len = knob({ id: 'pad.len', label: 'Length', value: Math.cbrt(d0 / 8000) * 100, color: color(t), size, format: v => { const x = Math.round((v / 100) ** 3 * 8000); return x < 1000 ? x + ' ms' : (x / 1000).toFixed(1) + ' s'; }, set: (v, id) => { const n = Math.round((v / 100) ** 3 * 8000); edit(ops.map(k => O.set(P0.concat('ops', k, 'env', 'd'), clamp(Math.round(d0 > 0 ? pt.ops[k].env.d * n / d0 : n), 0, 10000))), 'PAD LENGTH', id); hear(); }, done: paint });
  body.append(h('div', { class: 'card', style: { flex: 1 } }, h('h3', null, names[pd]), h('div', { class: 'kn', style: { gap: '10px 4%' } }, K('Level', P0.concat('level'), { max: 127, def: 90, size, hear }), K('Tune', P0.concat('note'), { min: 12, max: 84, def: 36, size, hear, format: v => M.noteName(v) }), K('Bright', P0.concat('cut'), { max: 127, def: 110, size, hear }), len, U.more > 0 && [K('Drive', P0.concat('drive'), { max: 127, def: 0, size, hear }), K('Grit', P0.concat('grit'), { max: 127, def: 0, size, hear }), K('Age', P0.concat('age'), { max: 127, def: 0, size, hear })])),
    card('Whole kit', h('div', { class: 'kn', style: { 'max-width': '184px' } }, K('Level', ['tracks', t, 'level'], { def: 80, size: 'small' }), K('Length', ['tracks', t, 'decay'], { def: 50, mid: true, hear, shape: 'dial', size: 'small' }), ...sendKnobs(t))));
}

// ======================================================================= Notes
function notes(body) {
  const t = U.t, tr = cur(), pi = curPat();
  if (tr.mode === 4) return body.append(h('p', { class: 'none' }, 'This row plays recordings, not notes.'));
  if (pi < 0) return body.append(h('div', { class: 'none' }, nice(tr.name) + ' doesn\u2019t play in ' + secName(U.k) + '.', h('br'), h('button', { type: 'button', class: 'pl-b', onclick: e => addHere(e.currentTarget, U.k, t) }, icon('plus', 15), 'Add notes here')));
  const p = tr.patterns[pi], drum = tr.mode === 3, spb = perBar(tr), uses = S().sections.filter((_, k) => patAt(k, t) === pi).length, names = drum ? padsOf(tr) : null;
  U.sel = U.sel.filter(i => p.notes[i]);
  const used = p.notes.map(n => n.n), lo = drum ? 0 : Math.max(0, Math.min(...used, homeNote(tr) - 9) - 5), hi = drum ? names.length - 1 : Math.min(127, Math.max(...used, homeNote(tr) + 9) + 5), rows = hi - lo + 1;
  const roll = h('div', { class: 'roll', 'data-scroll': 'roll' + t }), cv = h('canvas', { tabindex: 0, role: 'application', 'data-k': 'roll', 'aria-label': 'Notes. Press a space to add a note, drag one to move it, drag its end for its length. Delete removes the ones chosen.' }); roll.append(cv);
  const Kw = drum ? 104 : 54, setw = () => Math.max((roll.clientWidth || 900) - Kw, p.len * 14), RH = drum ? Math.max(24, Math.floor(252 / rows)) : 15;
  const draw = () => { const q = S().tracks[t] && S().tracks[t].patterns[pi]; if (!q || !cv.isConnected) return; const W = setw(), sw = W / q.len, c = sized(cv, W + Kw, rows * RH), y = n => (drum ? n : hi - n) * RH, sc = new Set((M.SCALES[S().scale] || []).map(x => (x + (S().key || 0)) % 12)), col = color(t);
    for (let r = 0; r < rows; ++r) { const n = drum ? r : hi - r; c.fillStyle = drum ? (r % 2 ? '#f3f5f5' : '#fff') : sc.has(n % 12) ? '#fff' : '#edf0f0'; c.fillRect(Kw, r * RH, W, RH); if (!drum && n % 12 === (S().key || 0)) { c.fillStyle = `color-mix(in srgb, ${col} 9%, #fff)`; c.fillRect(Kw, r * RH, W, RH); } }
    for (let i = 0; i <= q.len; ++i) { c.fillStyle = i % spb === 0 ? '#a9afb0' : i % (spb / 4) === 0 ? '#d0d5d5' : '#eceeee'; c.fillRect(Kw + i * sw, 0, 1, rows * RH); }
    q.notes.forEach((n, i) => { const x = Kw + n.s * sw + 1, w = Math.max(5, (drum ? Math.min(n.l, 1) : n.l) * sw - 2), on = U.sel.includes(i); c.globalAlpha = 0.45 + n.v / 127 * 0.55; c.fillStyle = col; c.beginPath(); c.roundRect(x, y(n.n) + 1.5, w, RH - 3, 4); c.fill(); c.globalAlpha = 1; if (on) { c.strokeStyle = '#1c1e21'; c.lineWidth = 2.5; c.stroke(); } if (n.p < 100) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 6, y(n.n) + RH / 2, 2, 0, 7); c.fill(); } });
    c.fillStyle = '#fff'; c.fillRect(0, 0, Kw, rows * RH); c.textBaseline = 'middle'; c.font = '600 12px "Avenir Next", system-ui, sans-serif';
    for (let r = 0; r < rows; ++r) { const n = drum ? r : hi - r, bl = !drum && [1, 3, 6, 8, 10].includes(n % 12); if (bl) { c.fillStyle = '#34373b'; c.beginPath(); c.roundRect(-4, r * RH + 1, Kw * 0.6, RH - 2, 3); c.fill(); } else { c.fillStyle = '#e4e7e7'; c.fillRect(0, (r + 1) * RH - 1, Kw, 1); } if (drum || n % 12 === 0) { c.fillStyle = '#3c4146'; c.textAlign = drum ? 'left' : 'right'; c.fillText(drum ? names[r] : M.noteName(n), drum ? 10 : Kw - 6, r * RH + RH / 2 + 0.5); } }
    c.fillStyle = '#c3c9c9'; c.fillRect(Kw - 1, 0, 1, rows * RH); };
  const where = ev => { const r = cv.getBoundingClientRect(), sw = setw() / p.len, x = ev.clientX - r.left - Kw, row = Math.floor((ev.clientY - r.top) / RH); return { x, s: x / sw, n: clamp(drum ? row : hi - row, lo, hi), sw }; };
  const hit = w => { const q = S().tracks[t].patterns[pi].notes; for (let i = q.length; i--;) { const n = q[i], l = drum ? Math.min(n.l, 1) : n.l; if (n.n === w.n && w.s >= n.s && w.s < n.s + Math.max(l, 6 / w.sw)) return i; } return -1; };
  let merge = 0;
  cv.addEventListener('pointerdown', ev => { if (ev.button) return; const w = where(ev); cv.focus({ preventScroll: true }); if (w.x < 0) { heard(t, w.n); return; }
    ev.preventDefault(); cv.setPointerCapture(ev.pointerId); let i = hit(w); const id = 'n' + (++merge) + performance.now(), notes0 = () => S().tracks[t].patterns[pi].notes; let mode = 'move';
    P.dragging = true;
    if (i < 0) { const n = { s: Math.floor(w.s), n: w.n, l: drum ? 1 : Math.min(U.len || 2, p.len - Math.floor(w.s)), v: 100 }; if (!edit(E.addNotes(S(), t, pi, [n]), 'ADD NOTE', id)) { P.dragging = false; return; } i = notes0().length - 1; U.sel = [i]; mode = drum ? 'none' : 'len'; }
    else { if (ev.shiftKey) U.sel = U.sel.includes(i) ? U.sel.filter(x => x !== i) : U.sel.concat(i); else if (!U.sel.includes(i)) U.sel = [i]; const n = notes0()[i]; if (!drum && (n.s + n.l - w.s) * w.sw < 8 && n.l * w.sw > 16) mode = 'len'; }
    if (!playing()) heard(t, w.n); const from = U.sel.map(k => ({ ...notes0()[k] })), n0 = notes0()[i], len0 = n0.l, s0 = n0.s; let last = w.n; draw();
    const move = q => { const e = where(q); if (mode === 'none') return; if (mode === 'len') { const l = clamp(Math.round(e.s - s0) || 1, 1, p.len - s0); U.len = l; edit(E.setNotes(S(), t, pi, U.sel, (_, k) => { const f = from[U.sel.indexOf(k)] || n0; return { l: clamp(f.l + l - len0, 1, p.len - f.s) }; }), 'LENGTH', id); }
      else { const ds = Math.round(e.s - w.s), dn = e.n - w.n; edit(U.sel.flatMap((k, j) => E.setNote(S(), t, pi, k, { s: clamp(from[j].s + ds, 0, p.len - 1), n: clamp(from[j].n + dn, drum ? 0 : 0, drum ? rows - 1 : 127) })), 'MOVE', id); if (e.n !== last) { last = e.n; if (!playing()) heard(t, e.n); } } draw(); };
    const up = () => { cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); P.dragging = false; paint(); };
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); });
  const drop = () => { const x = U.sel; U.sel = []; if (x.length) edit(E.removeNotes(S(), t, pi, x), 'REMOVE NOTES'); };
  cv.addEventListener('dblclick', ev => { const i = hit(where(ev)); if (i >= 0) { U.sel = [i]; drop(); } });
  cv.addEventListener('keydown', ev => { const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, drum ? -1 : ev.shiftKey ? 12 : 1], ArrowDown: [0, drum ? 1 : ev.shiftKey ? -12 : -1] }[ev.key]; if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); drop(); } else if ((ev.metaKey || ev.ctrlKey) && ev.key === 'a') { ev.preventDefault(); U.sel = p.notes.map((_, i) => i); paint(); } else if (by && U.sel.length) { ev.preventDefault(); edit(E.setNotes(S(), t, pi, U.sel, n => ({ s: clamp(n.s + by[0], 0, p.len - 1), n: clamp(n.n + by[1], 0, drum ? rows - 1 : 127) })), 'NUDGE', 'nudge'); } });
  const one = p.notes[U.sel[0]], bar = p.len / spb;
  const all = (label, f, o) => [h('label', null, label), slider(Object.assign({ id: 'n.' + f, label, value: one[f], max: 100, color: color(t), set: (v, id) => { edit(E.setNotes(S(), t, pi, U.sel, () => ({ [f]: v })), label.toUpperCase(), id); draw(); }, done: () => { paint(); if (!playing()) heard(t, one.n, S().tracks[t].patterns[pi].notes[U.sel[0]].v); } }, o))];
  const side = h('div', { class: 'side' }, one ? [h('div', null, h('b', null, U.sel.length > 1 ? U.sel.length + ' notes' : drum ? names[one.n] : M.noteName(one.n))), h('div', null, all('Loudness', 'v', { min: 1, max: 127 })), h('div', null, all('Chance', 'p', { about: 'How often it plays' })), h('div', null, all('Repeats', 'r', { min: 1, max: 8 })), h('button', { type: 'button', class: 'pl-b', onclick: drop }, 'Remove')]
    : [h('div', null, h('label', null, 'Length'), h('div', { style: { 'margin-top': '5px' } }, choice('Pattern length', [1, 2, 4].map(n => [n, n + (n > 1 ? ' bars' : ' bar')]), bar, n => edit(E.setPatternLength(S(), t, pi, n * spb), 'PATTERN LENGTH')))),
      uses > 1 && [h('p', null, 'These notes play in ' + uses + ' places. A change here changes them all.'), h('button', { type: 'button', class: 'pl-b', onclick: () => { if (edit(E.copyCell(S(), U.k, t), 'OWN PATTERN')) say('Only ' + secName(U.k) + ' changes now'); } }, 'Make this one different')], p.notes.length ? h('p', null, 'Press a note to set its loudness, chance and repeats.') : h('p', null, 'Press anywhere to add a note.')]);
  body.append(roll, side); rollDraw = draw;
  requestAnimationFrame(() => { draw(); if (!drum && !scrolls['roll' + t + '.' + pi]) { scrolls['roll' + t + '.' + pi] = 1; const m = used.length ? (Math.min(...used) + Math.max(...used)) / 2 : homeNote(tr); roll.scrollTop = (hi - m) * RH - roll.clientHeight / 2; } });
}
let rollDraw = null; const scrolls = {};

// ======================================================================= Effects
const GOOD = [['Space', ['HALL 16', 'PLATE', 'ROOM', 'SPRING', 'SHIMMER', 'CLOUD']], ['Echo', ['ECHO', 'PING-PONG', 'TAPE ECHO', 'BBD']], ['Movement', ['ENSEMBLE', 'PHASER', 'FLANGER', 'ROTARY', 'TREMOLO', 'AUTOPAN', 'TRANCE GATE']], ['Colour', ['DRIVE', 'TAPE', 'AMP', 'CRUSHER', 'LO-FI', 'VINYL', 'FILTER', 'EXCITER']], ['Level', ['COMPRESSOR', 'MULTIBAND', 'TRANSIENT', 'LIMITER', 'NOISE GATE']]];
const paramKnob = (path, q, o) => q.list ? h('label', { style: { display: 'flex', 'flex-direction': 'column', 'align-items': 'center', gap: '7px', width: '100px', 'font-size': '13px', 'font-weight': 600 } }, h('select', { class: 'pl-pick', 'aria-label': nice(q.label), style: { width: '100px' }, onchange: e => edit([O.set(path, q.min + e.target.selectedIndex)], q.label) }, q.list.map((x, i) => h('option', { selected: Math.round(deep(S(), path) ?? q.def) === q.min + i }, nice(x)))), nice(q.label)) : K(nice(q.label), path, Object.assign({ min: q.min, max: q.max, def: q.def, mid: q.min < 0 }, o));
function effects(body) {
  const t = U.t, tr = cur(), I = ['tracks', t, 'inserts'], ins = tr.inserts || [], eq = tr.eq, Q = ['tracks', t, 'eq'], db = v => { const d = M.eqDb(v); return (d > 0 ? '+' : '') + d.toFixed(1) + ' dB'; };
  const tone = (label, f) => knob({ id: 'eq.' + f, k: f, label, min: 0, max: 127, def: 64, mid: true, value: eq ? eq[f] ?? 64 : 64, color: color(t), format: db, set: (v, id) => edit([O.set(Q, Object.assign({}, A.EQ_DEF, S().tracks[t].eq, { on: 1, [f]: v }))], 'TONE', id + f), done: paint });
  body.append(card('Tone', h('div', { class: 'kn', style: { 'max-width': '270px' } }, tone('Low', 'low'), tone('Middle', 'mid'), tone('High', 'high'))));
  ins.forEach((x, i) => { if (!x || x.type === 'OFF') return; const T = M.INSERT_TYPES.find(y => y.name === x.type) || { params: [] }, on = x.on !== 0, many = T.params.length > 6 && !U['fx' + t + i];
    const c = card(h('span', null, nice(x.type)), h('div', { class: 'kn', style: { 'max-width': '360px', opacity: on ? 1 : 0.45 } }, T.params.slice(0, many ? 5 : 12).map((q, j) => paramKnob(I.concat(i, 'p', j), q)), K('Amount', I.concat(i, 'mix'), { def: T.mix ?? 100, about: 'How much of it you hear' })));
    c.querySelector('h3').append(h('span', { style: { display: 'flex', gap: '2px' } }, many && h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => { U['fx' + t + i] = 1; paint(); } }, 'More'), h('button', { type: 'button', class: 'pl-b pl-q', 'aria-pressed': String(on), 'aria-label': nice(x.type) + ' on', onclick: () => edit([O.set(I.concat(i, 'on'), on ? 0 : 1)], 'EFFECT') }, on ? 'On' : 'Off'), h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': 'Remove ' + nice(x.type), onclick: () => edit([O.remove(I, i)], 'REMOVE EFFECT') }, icon('close', 15)))); body.append(c); });
  const n = ins.filter(x => x && x.type !== 'OFF').length;
  if (n < M.MAX_INSERTS) { const add = name => edit([O.set(I, ins.filter(x => x && x.type !== 'OFF').concat(M.insert({ type: name })))], 'ADD EFFECT'); body.append(h('button', { type: 'button', class: 'pl-b', 'data-k': 'addfx', style: { 'align-self': 'center' }, onclick: e => { const el = e.currentTarget, known = new Set(GOOD.flatMap(g => g[1])); menu(el, GOOD.flatMap(([g, l]) => [{ head: g }, ...l.filter(x => M.INSERT_TYPES.some(y => y.name === x)).map(x => ({ label: nice(x), go: () => add(x) }))]).concat('-', { label: 'All the others\u2026', go: () => menu(el, M.INSERT_TYPES.filter(y => !known.has(y.name) && !['OFF', 'USER', 'CONVOLVER', 'VOCODER'].includes(y.name)).map(y => ({ label: nice(y.name), go: () => add(y.name) }))) }), { label: 'Effects' }); } }, icon('plus', 15), 'Add an effect')); }
}

// ======================================================================= Chords
const ROOT = { I: 0, II: 1, III: 2, IV: 3, V: 4, VI: 5, VII: 6 };
const chordName = ch => { const k = M.chordKeys(ch, S()); return k ? k[0].name + (M.CHORD_QUALITY_NAMES[ch.q] ?? '') : ch.deg; };
const hearChord = async ch => { M.start(); const s = S(), ok = t => s.tracks[t] && s.tracks[t].mode === 0, t = ok(U.t) ? U.t : s.tracks.findIndex((_, i) => ok(i)); if (t < 0) return; const ns = await M.spell(ch, [], 48); (ns || []).forEach(n => heard(t, n, 85, 900)); };
const keysPic = ch => { const on = new Set((M.chordKeys(ch, S()) || []).map(x => x.pc)), W = [0, 2, 4, 5, 7, 9, 11], B = [1, 3, null, 6, 8, 10], c = PAL[4]; return h('span', { 'aria-hidden': 'true', html: `<svg class="k" viewBox="0 0 98 40" preserveAspectRatio="none">${W.map((p, i) => `<rect x="${i * 14 + 0.5}" y="0.5" width="13" height="39" rx="2" fill="${on.has(p) ? c : '#fff'}" stroke="#bfc5c5"></rect>`).join('')}${B.map((p, i) => p == null ? '' : `<rect x="${i * 14 + 10}" y="0" width="8.500" height="24" rx="1.500" fill="${on.has(p) ? c : '#2b2e32'}"></rect>`).join('')}</svg>` }); };
function chords(body) {
  const s = S(), sc = sceneAt(U.k), i = s.progs.findIndex(p => p.id === (sc || {}).prog), pr = s.progs[Math.max(0, i)]; if (!pr) return body.append(h('p', { class: 'none' }, 'This song has no chords yet.'));
  const at0 = ['progs', Math.max(0, i), 'chords'], list = pr.chords, uses = s.sections.filter((_, k) => (sceneAt(k) || {}).prog === pr.id).length, put = (n, label) => edit([O.set(at0, n)], label || 'CHORDS'), deg = list.length ? list[list.length - 1] : null;
  list.forEach((ch, j) => body.append(h('div', { class: 'card chord' }, h('button', { type: 'button', 'data-k': 'ch' + j, title: 'Hear it, or change it', onclick: e => { hearChord(ch); const el = e.currentTarget, near = M.suggest(j ? [list[j - 1]] : [], s.key || 0, s.scale || 'MAJOR'); menu(el, [{ head: 'Goes well here' }, ...near.map(q => ({ label: chordName(q), on: q.deg === ch.deg && q.q === ch.q, go: () => { const n = { ...ch, deg: q.deg, q: q.q }; put(list.map((x, y) => y === j ? n : x)); hearChord(n); } })), { head: 'Kind' }, h('div', { style: { display: 'grid', 'grid-template-columns': 'repeat(4,1fr)', gap: '3px', padding: '2px 6px 6px' } }, ['MAJ', 'MIN', '7', 'MAJ7', 'M7', 'SUS4', '9', 'DIM'].map(q => h('button', { type: 'button', class: 'pl-b' + (ch.q === q ? '' : ' pl-q'), onclick: () => { closeMenu(); const n = { ...ch, q }; put(list.map((x, y) => y === j ? n : x)); hearChord(n); } }, { MAJ: 'Major', MIN: 'Minor' }[q] || M.CHORD_QUALITY_NAMES[q])))], { label: 'Chord' }); } }, chordName(ch)), keysPic(ch),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'pl-b pl-q', style: { 'min-height': '28px', padding: '0 6px !important' }, title: 'How long it lasts', onclick: e => menu(e.currentTarget, [2, 4, 8, 16].map(b => ({ label: b + ' beats', on: ch.beats === b, go: () => put(list.map((x, y) => y === j ? { ...x, beats: b } : x), 'CHORD LENGTH') }))) }, ch.beats + ' beats'), list.length > 1 && h('button', { type: 'button', class: 'pl-b pl-q', style: { 'min-height': '28px' }, 'aria-label': 'Remove ' + chordName(ch), onclick: () => put(list.filter((_, y) => y !== j)) }, icon('close', 13))))));
  body.append(h('div', { style: { display: 'flex', 'flex-direction': 'column', gap: '7px', flex: 'none', 'justify-content': 'center' } }, h('b', null, 'Next'), M.suggest(deg ? [deg] : [], s.key || 0, s.scale || 'MAJOR').slice(0, 4).map(q => h('button', { type: 'button', class: 'pl-b', onclick: () => { put(list.concat({ ...q, beats: deg ? deg.beats : 4 }), 'ADD CHORD'); hearChord(q); } }, icon('plus', 14), chordName(q)))));
  const f = s.tracks.map((tr, t) => ({ tr, t })).filter(x => x.tr.mode !== 3 && x.tr.mode !== 4), no = f.filter(x => (x.tr.follow || 'DEGREE') === 'OFF');
  body.append(h('div', { class: 'side', style: { width: '230px' } }, h('p', null, uses > 1 ? 'These chords play in ' + uses + ' places.' : 'These chords play in ' + secName(U.k) + '.'), f.length - no.length ? h('p', null, 'They move ' + f.filter(x => !no.includes(x)).map(x => nice(x.tr.name)).join(', ') + '.') : h('p', null, 'No sound follows them yet.'), no.length > 0 && h('button', { type: 'button', class: 'pl-b', title: no.map(x => nice(x.tr.name)).join(', '), onclick: () => C.exec('follow.adopt') }, 'Make every sound follow'),
    uses > 1 && h('button', { type: 'button', class: 'pl-b', onclick: () => { let n = s.progs.length + 1; while (s.progs.some(p => p.id === 'p' + n)) n++; const alone = s.sections.filter(x => x.scene === sc.id).length > 1, un = alone ? E.unlinkSection(s, U.k) : [], id = alone && un.length ? un[1].value : sc.id, idx = alone && un.length ? s.scenes.length : E.sceneIndex(s, id); if (edit(un.concat(O.insert(['progs'], s.progs.length, { ...O.clone(pr), id: 'p' + n }), O.set(['scenes', idx, 'prog'], 'p' + n)), 'OWN CHORDS')) say('Only ' + secName(U.k) + ' changes now'); } }, 'Different chords for ' + secName(U.k))));
}

// ======================================================================= Mix
// a console for the whole song (docs/CONSOLES.md): which, how far, where it stands each part, and, asked for, what it does to each
let turning = 0; const deskName = k => k ? k.name : 'No console';
const useDesk = async k => { say(k ? 'Mixing\u2026' : 'Console off. What you changed since stays'); await window.S88C.exec(...(k ? ['mix.console', { value: k.name }] : ['mix.consoleOff'])); if (k) say(k.name + '. Undo brings your mix back'); paint(); };
const stage = says => { const W = 216, H = 104, sat = !!says.hall, X0 = x => W / 2 + clamp(x, -1, 1) * (W / 2 - 14), all = says.rows.map((r, i) => ({ r, i, x: sat ? r.at[0] / 6 : r.at[0], y: sat ? clamp((r.at[1] - 2) / 12, 0, 1) : r.at[1] }));
  const label = sat ? 'Where each player sits, the microphone at the front' : 'Where each part stands: left to right, and how far back', put = []; for (const p of all) { let x = X0(p.x), y = H - 26 - p.y * (H - 44); for (let k = 0; k < 8 && put.some(q => Math.hypot(q[0] - x, q[1] - y) < 13); ++k) x += (k & 1 ? -1 : 1) * 13 * (k + 1); x = clamp(x, 8, W - 8); put.push([x, y]); p.X = x; p.Y = y; }
  const box = h('div', { role: 'img', 'aria-label': label + '. ' + says.rows.map(r => nice(r.name) + ' ' + r.said.find(w => /left|right|middle/.test(w))).join(', ') }); box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="display:block"><path d="M4 ${H - 12}Q${W / 2} ${H - 2} ${W - 4} ${H - 12}L${W - 26} 8Q${W / 2} 2 26 8Z" fill="var(--pl-soft)" opacity=".12"/>` + (sat ? `<path d="M${W / 2} ${H - 4}v-9m-4 0h8" stroke="#1c1e21" stroke-width="2" fill="none"/><circle cx="${W / 2}" cy="${H - 16}" r="3.5" fill="#1c1e21"/>` : '') + all.map(p => `<circle cx="${p.X}" cy="${p.Y}" r="6" fill="${color(p.r.t)}"><title>${nice(p.r.name).replace(/[<&]/g, '')}</title></circle>`).join('') + '</svg>'; return box; };
function deskCard() {
  const A = window.S88App, now = A.consoleNow(), says = now && A.consoleSays(), pick = h('button', { type: 'button', class: 'pl-b', 'data-k': 'desk', 'aria-haspopup': 'menu', onclick: e => menu(e.currentTarget, [{ label: 'No console', on: !now, go: () => now && useDesk(null) }, ...A.consoles().map(k => ({ label: k.name + (k.place ? ' \u00b7 ' + k.place + ', ' + k.era : ''), on: now === k, go: () => useDesk(k) }))]) }, deskName(now), icon('down', 14));
  const c = card('Console', h('div', { style: { display: 'flex', 'flex-direction': 'column', gap: '8px', width: now ? '330px' : '190px' } }, pick,
    now ? h('div', { style: { display: 'flex', gap: '12px', 'align-items': 'center' } }, knob({ id: 'deskAmount', label: 'Amount', size: 'small', min: 1, max: 100, def: 100, value: says.amount, color: '#1c1e21', format: v => Math.round(v) + '%',
      set: v => { if (!turning) { turning = 1; A.consoleReady(); } edit(A.consoleAt(v), 'CONSOLE AMOUNT', 'desk'); }, done: () => { turning = 0; paint(); } }), stage(says)) : h('p', { style: { margin: 0, color: 'var(--pl-soft)', 'font-size': '13px' } }, 'Mix the song the way a kind of record is mixed.'),
    now && h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'deskWhy', 'aria-expanded': String(!!U.why), onclick: () => { U.why = !U.why; paint(); } }, U.why ? 'Less' : 'What it does')));
  c.dataset.card = 'console'; if (!now || !U.why) return [c];
  const w = card(nice(now.name), h('div', { 'data-scroll': 'desk', style: { 'max-height': '190px', overflow: 'auto', width: '440px', 'font-size': '13px' } }, h('p', { style: { margin: '0 0 6px' } }, now.about), h('p', { style: { margin: '0 0 8px', color: 'var(--pl-soft)' } }, 'The whole song: ' + says.whole.join(', ') + '.'),
    says.rows.map(r => h('p', { style: { margin: '0 0 7px', 'border-left': '4px solid ' + color(r.t), 'padding-left': '8px' } }, h('b', null, nice(r.name)), (r.part.toLowerCase() === nice(r.name).toLowerCase() ? ': ' : ', ' + r.part + ': ') + r.said.join(', ') + '. ', h('span', { style: { color: 'var(--pl-soft)' } }, r.why + '.')))));
  w.dataset.card = 'console-why'; return [c, w];
}
function mix(body) {
  const s = S(); body.append(...deskCard());
  s.tracks.forEach((tr, t) => { const n = nice(tr.name); body.append(h('div', { class: 'card strip' + (U.t === t ? ' on' : ''), style: { '--tint': tint(color(t)) } }, knob({ id: 'pan' + t, label: 'Place', size: 'small', shape: 'dial', min: -100, max: 100, def: 0, mid: true, value: tr.pan || 0, color: color(t), format: panText, set: set(['tracks', t, 'pan'], 'PLACE'), done: paint }),
    h('div', { class: 'fd', 'data-m': t }, fader({ id: 'fd' + t, label: n + ' level', value: tr.level, def: 80, color: color(t), set: set(['tracks', t, 'level'], 'LEVEL'), done: paint })), h('span', { class: 'head', style: { all: 'unset', display: 'flex', gap: '3px' } }, h('button', { type: 'button', class: 'pl-b pl-q', style: { 'min-width': '30px', 'min-height': '28px', padding: '0 !important' }, 'aria-label': 'Mute ' + n, 'aria-pressed': String(!!tr.mute), onclick: () => edit([O.set(['tracks', t, 'mute'], tr.mute ? 0 : 1)], 'MUTE') }, 'M'), h('button', { type: 'button', class: 'pl-b pl-q', style: { 'min-width': '30px', 'min-height': '28px' }, 'aria-label': 'Solo ' + n, 'aria-pressed': String(!!tr.solo), onclick: () => edit([O.set(['tracks', t, 'solo'], tr.solo ? 0 : 1)], 'SOLO') }, 'S')), h('button', { type: 'button', class: 'nm', onclick: () => { U.t = t; U.tab = 'effects'; paint(); }, title: 'Its effects' }, n))); });
  (s.fx || []).forEach((f, i) => { if (f.type === 'OFF') return; const names = M.FX_PARAMS[f.type] || [], d = M.FX_PARAM_DEFS[f.type]; const c = card(h('span', null, nice(f.type)), h('div', { class: 'kn', style: { 'max-width': '186px' } }, names.slice(0, 3).map((q, j) => q && paramKnob(['fx', i, 'p', j], (d && d[j]) || { label: q, min: 0, max: 100, def: 50 }, { color: '#555a60', size: 'small' })), K('Level', ['fx', i, 'ret'], { def: 60, color: '#555a60', size: 'small' })));
    c.querySelector('h3').append(h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': 'Change ' + nice(f.type), onclick: e => menu(e.currentTarget, M.FX_TYPES.filter(x => x !== 'OFF').map(x => ({ label: nice(x), on: x === f.type, go: () => edit([O.set(['fx', i, 'type'], x), O.set(['fx', i, 'p'], (M.FX_PARAM_DEFS[x] || []).map(q => q.def).concat(50, 50, 50, 50).slice(0, 4))], 'EFFECT') }))) }, icon('down', 14))); body.append(c); });
  body.append(card('Whole song', h('div', { style: { display: 'flex', flex: 1, gap: '14px', 'align-items': 'stretch', 'min-height': 0 } }, h('div', { class: 'fd', 'data-m': 'master', style: { display: 'flex' } }, fader({ id: 'master', label: 'Song level', value: s.master, def: 85, color: '#1c1e21', set: set(['master'], 'SONG LEVEL'), done: paint })), h('div', { style: { display: 'flex', 'flex-direction': 'column', gap: '8px', width: '150px', 'justify-content': 'center' } }, h('button', { type: 'button', class: 'pl-b', onclick: balance }, 'Balance it for me'), h('p', { style: { margin: 0, color: 'var(--pl-soft)', 'font-size': '13px' } }, 'Sets every level and tone from what each sound plays.'))))); }
const balance = async () => { const r = await M.smartMix({}); if (!r || !r.ops || !r.ops.length) return say('It\u2019s already balanced'); if (edit(r.ops, 'BALANCE')) say('Balanced. Undo brings your levels back'); };

// ======================================================================= Moves: held while the song plays
const MOVES = [['STUTTER', 'Stutter', 'repeats a slice'], ['CHOPPER', 'Chop', 'cuts it up'], ['REVERSE', 'Reverse', 'plays backwards'], ['SHUFFLE', 'Shuffle', 'mixes up the beats'], ['HALF TIME', 'Half time', 'half as fast'], ['SCRATCH', 'Scratch', 'like a record'], ['FILTER DROP', 'Filter drop', 'shuts and opens'], ['BUILD', 'Build', 'rises to a peak'], ['ECHO OUT', 'Echo out', 'trails away'], ['BRAKE', 'Brake', 'slows to a stop'], ['BACKSPIN', 'Spin back', 'winds back'], ['BREATH', 'Breath', 'a moment\u2019s gap']];
function moves(body) {
  body.append(h('div', { class: 'moves' }, MOVES.map(([m, n, about], i) => { let on = false; const b = h('button', { type: 'button', class: 'move', 'data-k': 'mv' + i, 'aria-label': n + ', ' + about + '. Hold it while the song plays' }, n, h('small', null, about));
    const go = () => { if (on) return; if (!playing()) { say('Play the song, then hold a move'); return; } on = true; b.classList.add('on'); if (M.flush) M.flush(); M.remix(m, { hold: 1, target: U.only ? U.t : -1 }); }, end = () => { if (!on) return; on = false; b.classList.remove('on'); M.remixStop(); };
    b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); go(); }); b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(); } }); b.addEventListener('keyup', end); b.addEventListener('blur', end); return b; })),
    h('div', { class: 'side', style: { 'justify-content': 'center' } }, h('label', null, 'On'), choice('Moves on', [[false, 'Everything'], [true, nice(cur().name)]], !!U.only, v => { U.only = v; paint(); }), h('p', null, 'Hold a move while the song plays. Let go and the song carries on in time.')));
}

// ======================================================================= the sounds
function browse() {
  const old = $('.browse'); if (old) old.remove(); const t = U.t, tr = S().tracks[t], kind = tr.mode === 3 ? 'kits' : 'patches', want = tr.mode === 3 ? 'kit' : 'patch', all = Lib.search('', { kind }).filter(x => x.name !== 'Init' && (tr.mode === 3 || !/drum/i.test(x.family))), key = tr.mode === 3 ? 'group' : 'family', fams = [...new Set(all.map(x => x[key]))];
  let fam = (all.find(x => x.name.toUpperCase() === String((tr.patch || {}).name).toUpperCase()) || {})[key] || fams[0], words = '', now = nice(tr.patch.name);
  const recs = L.loadPresets(kind) || [], byName = new Map(recs.map(p => [String(p.name).toUpperCase(), p])), iconFor = x => { const p = byName.get(x.name.toUpperCase()); return want === 'kit' ? 'synth:KIT' : p ? SI.ofPatch(p.patch || p).id : 'synth:OSC'; };
  const list = h('ul'), nav = h('nav', { 'aria-label': 'Kinds of sound' }), close = () => { box.remove(); document.removeEventListener('keydown', esc, true); paint(); const b = $('[data-k=sound]'); if (b) b.focus(); }, esc = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const use = it => { const p = A.presetPicker({ t, for: want }).named(it.name); if (!p) return say('That sound isn\u2019t here'); if (!edit(A.presetOps({ t, for: want }, p.rec || p), 'SOUND ' + it.name)) return; now = it.name; fill(); if (!playing()) { if (M.flush) M.flush(); setTimeout(() => { if (want === 'kit') [0, 2, 1, 2].forEach((n, i) => setTimeout(() => heard(t, n, 105), i * 180)); else [0, 4, 7].forEach((d, i) => setTimeout(() => heard(t, homeNote(tr) + d, 92, 420), i * 190)); }, 120); } };
  const fill = () => { nav.replaceChildren(...fams.map(f => h('button', { type: 'button', 'aria-pressed': String(!words && f === fam), onclick: () => { fam = f; words = q.value = ''; fill(); list.scrollTop = 0; } }, f, h('small', null, all.filter(x => x[key] === f).length)))); const ok = new Set(all); list.replaceChildren(...(words ? Lib.search(words, { kind }).filter(x => ok.has(x)) : all.filter(x => x[key] === fam)).map(x => h('li', null, h('button', { type: 'button', 'aria-pressed': String(x.name.toUpperCase() === now.toUpperCase()), onclick: () => use(x) }, icon(iconFor(x), 22), h('span', null, x.name, h('small', null, x.about || x.group)))))); if (!list.children.length) list.append(h('li', { class: 'none' }, 'No sound is called that.')); };
  const q = h('input', { class: 'pl-in', type: 'search', placeholder: 'Find a sound', 'aria-label': 'Find a sound', oninput: () => { words = q.value.trim(); fill(); } });
  const box = h('aside', { class: 'browse', 'aria-label': 'Sounds' }, h('header', null, h('h2', null, nice(tr.name)), q, h('button', { type: 'button', class: 'pl-b', onclick: close }, 'Done')), nav, list); document.body.append(box); fill(); document.addEventListener('keydown', esc, true); q.focus(); const sel = list.querySelector('[aria-pressed=true]'); if (sel) sel.scrollIntoView({ block: 'center' });
}

// ======================================================================= painting: the page made again from the song, the place in it kept
function keep(f) { const k = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null, sc = [...document.querySelectorAll('.surface, [data-scroll]')].map(e => [e.dataset.scroll || 'work' + U.view, e.scrollLeft, e.scrollTop]); f(); for (const e of document.querySelectorAll('.surface, [data-scroll]')) { const w = sc.find(x => x[0] === (e.dataset.scroll || 'work' + U.view)); if (w) { e.scrollLeft = w[1]; e.scrollTop = w[2]; } } if (k) { const e = document.querySelector(`[data-k="${CSS.escape(k)}"]`); if (e) e.focus({ preventScroll: true }); } }
let due = 0;
function paint() { if (due) return; due = requestAnimationFrame(() => { due = 0; if (P.dragging) return; mend(); if (U.host) return U.host(); keep(() => { rollDraw = null; $('#daw').replaceChildren(barEl(), h('main', { class: 'work' }, U.view === 'arrange' ? arrange() : remix()), drawer()); }); line = $('.head2'); }); }
let lastBar = -1, moved = -9999; addEventListener('wheel', () => { moved = performance.now(); }, { passive: true }); addEventListener('touchmove', () => { moved = performance.now(); }, { passive: true });
let line = null, lastPos = '', wasOn = false, wasWait = false;
function frame() {
  requestAnimationFrame(frame); const on = playing(), b = on ? barNow() : at; if (on) at = b;
  if (on && U.view === 'arrange') X.run(U.loop ? secStart(U.k) + Math.max(0, b - from) % Math.max(1, S().sections[U.k] ? S().sections[U.k].bars : 4) : b); if (!U.host) { X.drawFrame(b); window.S88Controls.follow(); }
  if (on !== wasOn) { wasOn = on; if (!on) X.rest(); if (!P.dragging) paint(); }
  const secs = on && (U.loop || U.view === 'remix') ? secStart(U.k) + Math.max(0, b - from) % Math.max(1, S().sections[U.k] ? S().sections[U.k].bars : 4) : b;
  const text = Math.floor(b) + 1 + '.' + (Math.floor(b * 4) % 4 + 1); if (text !== lastPos || !$('.pos')?.textContent) { lastPos = text; const e = $('.pos'); if (e) e.textContent = text; }
  if (line) line.style.transform = `translateX(${clamp(U.view === 'arrange' ? secs : b, 0, bars()) * ppb}px)`;
  if (on && !P.dragging && U.view === 'arrange' && line && b - lastBar > 0.5 | b < lastBar) { lastBar = b; const v = line.closest('.surface'), hd = v.querySelector('.left').offsetWidth, x = secs * ppb; if (v.scrollWidth > v.clientWidth + 4 && performance.now() - moved > 3000 && (x < v.scrollLeft || x > v.scrollLeft + v.clientWidth - hd - 20)) v.scrollLeft = Math.max(0, x - 30); }
  if (U.tab === 'mix' && !U.shut) for (const e of document.querySelectorAll('.fd[data-m]')) { const m = e.dataset.m, v = m === 'master' ? M.masterMeter || 0 : M.meters[m] || 0; e.firstChild.style.setProperty('--m', clamp(1 + Math.log10(Math.max(v, 1e-4)) / 2.4, 0, 1).toFixed(3)); }
  if (U.view === 'remix' && on && U.live) { const wait = b < U.live.due; if (wasWait && !wait) paint(); wasWait = wait;
    if (U.rec) { const n = Math.floor(b); if (U.rec.from == null) U.rec.from = n; while (U.rec.bars.length <= n - U.rec.from) U.rec.bars.push(soundsNow()); U.rec.bars[n - U.rec.from] = soundsNow(); const e = $('.take'); if (e) e.textContent = 'Recording, ' + U.rec.bars.length + (U.rec.bars.length > 1 ? ' bars' : ' bar'); } }
}
let saveTimer = 0; const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(X.plain())); } catch (e) { /* (a full disk: the song is still open) */ } }, 600); };
const keys = e => { if (e.target.closest('input, select, textarea') || e.defaultPrevented) return; const cmd = e.metaKey || e.ctrlKey; if (e.key === ' ' && !e.target.closest('.pl-pop')) { e.preventDefault(); play(); } else if (cmd && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) Doc.redo(); else Doc.undo(); } };

async function openPage() {
  await Promise.all([Lib.ready(), L.presetsReady && (typeof L.presetsReady === 'function' ? L.presetsReady() : L.presetsReady)].filter(Boolean)); L.loadPresets('patches'); L.loadPresets('kits');
  songs = await (await fetch('songs/index.json')).json(); songs = songs.filter(x => x.kind !== 'init' && x.tracks > 1);
  try { const known = A.genres ? A.genres() : null; const g = known || (await (await fetch('genres.json')).json()).genres; const names = (Array.isArray(g) ? g.map(x => x.name || x) : Object.keys(g)); styles = STYLES.filter(x => names.includes(x)); if (styles.length < 6) styles = names.slice(0, 14); } catch (e) { styles = ['HOUSE']; }
  const kept = (() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } })(); if (kept && kept.tracks) Doc.load(kept);
  X = window.S88DawRows({ U, nice, color, tint, edit, say, secName, secStart, secBars, sceneAt, chordName, hearChord, bars, playing, paint, card, panText });
  document.body.prepend(defs()); Doc.listeners.push((why, ops, recorded) => { if (why === 'engine' && !(recorded && recorded.length)) return; save(); if (!P.dragging) paint(); }); addEventListener('resize', paint); document.addEventListener('keydown', keys); addEventListener('pointerdown', () => M.start(), { once: true, capture: true });
  U.t = Math.min(4, S().tracks.length - 1); paint(); frame(); window.S88Daw.ready = true;
}
/** another page on the same song (ui/surface.js): it lends paint, and gets the songs, the keys that play and undo, and this page's helpers */
async function lend(host) { U.host = host; await openPage(); return { songMenu, tempoMenu, exportMenu, play, playing, barNow, goBar, heard, hearSoon, homeNote, nice, color, tint, edit, set, say, ask, secName, secStart, secBars, sceneAt, patAt, bars, perBar, range, drawNotes, chordName, hearChord, K, knobs: sendKnobs, paramKnob, panText, waveCube, balance, padsOf, secMenu, trackMenu, addTrack, chords, GOOD, X, U }; }
window.S88Daw = { open: openPage, lend, ui: U, paint, ready: false };
})();
