// THE DAW: the song on one page, for a composer and a remixer (docs/DAW.md). Three things to look at, and no more: the song
// (Arrange: its sounds down, its parts across; Remix: the same parts as buttons), one drawer for the thing chosen, and the
// bar that plays it. Everything it does to the song is a command (S88C: act, or edit, which finds the command), so it can be undone
// and a script can do the same; what it draws is made again
// from the song after each. The controls are ui/kit/plain.js. Defines window.S88Daw.
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const musicLabels = window.S88MusicLabels;
const M = window.S88, A = window.S88App, Doc = window.S88Doc, O = window.S88Ops, E = window.S88Edits, C = window.S88C, L = window.S88L, Lib = window.S88Library;
const SI = window.S88SynthIcons;
const { h, icon, slider, fader, choice, menu, closeMenu, defs } = window.S88Plain, P = window.S88Plain, knob = window.S88Controls.control;
const KM = () => window.S88Keymaps;
const pcName = pc => musicLabels ? musicLabels.noteName(pc) : M.NOTE_NAMES[pc];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), S = () => M.song, $ = q => document.querySelector(q);
let X = null, Z = null, N = null, D = null, G = null; // (D the grid, G any setting: ui/daw-grid.js, ui/daw-settings.js)
// // (the notes: ui/daw-notes.js; the rows along the song: ui/daw-rows.js; an instrument and a channel: ui/daw-parts.js)
const U = { zoom: 1, view: 'arrange', t: 0, k: 0, tab: 'sound', pad: 0, sel: [], shut: false, rec: null, live: null, loop: false, open: new Set() };

// ======================================================================= words and colours
const nice = window.S88Settings.nice;
const PAL = ['#b8740a', '#cf5522', '#27855a', '#1b7d90', '#3566bf', '#7350bd', '#b83e80', '#a93a38'], tint = c => `color-mix(in srgb, ${c} 17%, #fff)`, color = t => PAL[t % 8];
const roleOf = tr => { const s = (tr.name + ' ' + (tr.patch && tr.patch.name)).toUpperCase(); return tr.mode === 3 ? 'drum' : tr.mode === 4 ? 'audio' : /BASS|SUB|ACID|CELLO/.test(s) ? 'bass' : /FLUTE|VIOLIN|SAX/.test(s) ? 'lead' : /SING|VOICE|VOCAL|CHOIR|SOPRANO|ALTO|TENOR/.test(s) ? 'voice' : /PAD|STRING|ORGAN|SWARM/.test(s) ? 'pad' : /LEAD|FLUTE|VIOLIN|SYNTH/.test(s) ? 'lead' : 'keys'; };
const deep = (o, path) => path.reduce((x, k) => x == null ? x : x[k], o);
let sayTimer = 0;
const say = s => { const old = $('.say'); if (old) old.remove(); const e = h('div', { class: 'say', role: 'status' }, s); document.body.append(e); clearTimeout(sayTimer); sayTimer = setTimeout(() => e.remove(), 2600); };
/** a change to the song: by the command that makes it (A.editBy, ui/os/app/shell.js) */
const edit = (ops, label, merge) => { const n = Doc.errors.length, ok = A.editBy(ops, label, merge); if (!ok && Doc.errors.length > n) say(msg('daw-that-can-t-be-done-here')); return ok; };
/** a command, by its name. True when it changed the song */
const act = (id, args, merge) => { const was = S(), n = Doc.errors.length; if (C.exec(id, args, merge ? { merge } : {}) === false) return false; if (Doc.errors.length > n) say(msg('daw-that-can-t-be-done-here')); return S() !== was || Doc.errors.length === n; };
/** a step back or forward, by the graph's commands */
const undo = (id = 'edit.undo') => { if (C.when(id)) C.exec(id); };
const set = (path, label) => (v, id) => edit([O.set(path, v)], label, id + path.join('.'));

// ======================================================================= the song's shape
const secStart = k => E.sectionStart(S(), k), sceneAt = k => E.sceneOf(S(), k), bars = () => Math.max(1, E.songBars(S()));
const secBars = x => x.bars * (x.repeat || 1);
const patAt = (k, t) => { const sc = sceneAt(k), p = sc ? sc.pats[t] ?? -1 : -1; return p >= 0 && S().tracks[t].patterns[p] ? p : -1; };
const perBar = tr => 16 / (M._internal.DIV_STEPS[tr.div] || 1);
const secName = k => nice(((sceneAt(k) || {}).name || msg('daw-unnamed-part')).replace(/ [A-D\d]$|\/\d+$| \*$/, ''));
const cur = () => S().tracks[U.t], curPat = () => patAt(U.k, U.t);
const padsOf = tr => (tr.kit || []).map((p, i) => nice(p && p.name && p.name !== 'INIT' ? p.name : msg('daw-pad-number', { index: i + 1 })));
/** every colour and state is worked out from the song, so a choice that no longer exists moves to one that does */
const mend = () => { U.t = clamp(U.t, 0, S().tracks.length - 1); U.k = clamp(U.k, 0, Math.max(0, S().sections.length - 1)); U.pad = clamp(U.pad, 0, Math.max(0, (cur().kit || []).length - 1)); };

// ======================================================================= playing
const playing = () => !!A.playing();
const barNow = () => (M.heardSteps ? M.heardSteps() : 0) / 16;
const play = () => { if (playing()) { stopTake(); U.live = null; C.exec('transport.stop'); } else if (U.view === 'remix') launch(sceneList()[0]); else if (U.loop) loopHere(); else C.exec('transport.play', { on: true }); paintBar(); };
const goBar = bar => { if (playing() && !U.loop) C.exec('arrange.locate', { bar: Math.floor(bar) }); else { const s = E.sectionAt(S(), bar); if (s) { U.k = s.k; A.U.arrange.at = s.k; at = bar; C.exec('transport.locate', { bar }); if (U.loop && playing()) loopHere(); } } };
/** a scene going round, from the next bar, or at once when stopped. Straight to the engine: what is launched is not an edit, so it is no step of undo */
const goRound = i => { from = playing() ? Math.floor(barNow()) + 1 : 0; C.exec('scene.launch', { i, light: true }); return from; };
A.captureLoop = () => U.loop && S().sections[U.k] ? {
  start:secStart(U.k)*16, length:S().sections[U.k].bars*16, origin:from*16
} : null;
const loopHere = () => { const i = E.sceneIndex(S(), S().sections[U.k].scene); if (i >= 0) goRound(i); };
/** the chosen part goes round, or the song goes on */
const goLoop = () => { U.loop = !U.loop; if (playing()) { if (U.loop) loopHere(); else C.exec('transport.play', { on: true }); } paintBar(); };
let from = 0; // (the bar a part going round began)
let at = 0;
const heard = (t, n, v = 95, ms = 260) => C.exec('keys.hear', { t, notes: [n], vel: Math.round(v), ms });
const homeNote = tr => { const all = tr.patterns.flatMap(p => p.notes.map(n => n.n)).sort((a, b) => a - b); return all.length ? all[all.length >> 1] : roleOf(tr) === 'bass' ? 38 : 62; };

// ======================================================================= the bar
const barEl = () => h('header', { class: 'bar' },
  h('div', null, h('button', { type: 'button', class: 'song', 'data-k': 'song', 'aria-haspopup': 'menu', onclick: e => songMenu(e.currentTarget) }, h('span', null, nice(S().name)), icon('down', 15)),
    choice(msg('app-view'), [['arrange', msg('tabs-arrange')], ['remix', msg('tabs-remix')]], U.view, v => { U.view = v; if (v === 'remix') U.tab = 'moves'; else if (U.tab === 'moves') U.tab = 'sound'; U.shut = false; paint(); })),
  h('div', null, h('button', { type: 'button', class: 'pl-b', 'aria-label': msg('app-back-to-start'), onclick: () => { U.k = 0; goBar(0); paint(); } }, icon('back')),
    h('button', { type: 'button', class: 'pl-b play', 'data-k': 'play', 'aria-label': playing() ? msg('app-stop') : msg('app-play'), 'aria-pressed': String(playing()), onclick: play, html: playing() ? '<svg width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M5 5h14v14H5z"></path></svg>' : '<svg width="21" height="21" viewBox="0 0 24 24"><path fill="currentColor" d="M6 4l14 8-14 8z"></path></svg>' }),
    U.view === 'arrange' && window.S88L10n.el(h('button', { type: 'button', class: 'pl-b', 'aria-pressed': String(U.loop), onclick: goLoop }, icon('loop')), 'app-repeat-part-button'),
    h('div', { class: 'lcd' }, h('span', { class: 'pos', 'aria-label': msg('app-bar-and-beat') }, '1.1'),
      ...window.S88Performance.controls(helpers()),
      h('button', { type: 'button', class: 'hide-s', title: msg('app-key-and-scale'), onclick: e => keyMenu(e.currentTarget) }, pcName(S().key || 0) + ' ' + nice(S().scale).toLowerCase()))),
  h('div', null, h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': msg('app-undo'), disabled: !Doc.canUndo(), onclick: () => undo() }, icon('undo')), h('button', { type: 'button', class: 'pl-b pl-q hide-s', 'aria-label': msg('app-redo'), disabled: !Doc.canRedo(), onclick: () => undo('edit.redo') }, icon('redo')),
    h('button', { type: 'button', class: 'pl-b', onclick: e => exportMenu(e.currentTarget) }, msg('app-export'))));
const paintBar = () => { if (U.host) return U.host(); const b = $('.bar'); if (b) keep(() => b.replaceWith(barEl())); };
const tempoMenu = el => { const box = h('div', { style: { padding: '8px 12px 10px', width: '250px' } }), v = h('b', null, msg('app-bpm', { n: Math.round(S().bpm) }));
  const labels = musicLabels, presets = (labels && labels.METER_PRESETS) || [];
  const curMeter = S().meter || { num: 4, den: 4 };
  const meterSummary = labels && labels.meterInfo ? labels.meterInfo(curMeter, 16).label : ((curMeter.num || 4) + '/' + (curMeter.den || 4));
  box.append(v, slider({ id: 'bpm', label: msg('app-tempo'), min: 50, max: 200, value: S().bpm, format: x => msg('daw-tempo-value', { bpm: Math.round(x) }), set: (x, id) => { v.textContent = msg('app-bpm', { n: Math.round(x) }); set(['bpm'], 'TEMPO')(x, id); }, done: paint }),
    h('b', { style: { display: 'block', 'margin-top': '8px' } }, msg('app-swing')), slider({ id: 'swing', label: msg('app-swing'), min: 50, max: 75, value: S().swing || 50, format: x => window.S88L10n.number(x / 100, { style: 'percent' }), set: set(['swing'], 'SWING') }));
  menu(el, [box, { label:msg('tap-type'), go:() =>
    ask(el,msg('app-tempo'),String(S().bpm),s => {
      if (Number(s) >= 20 && Number(s) <= 300) act('song.bpm',{ value:Number(s) });
      else say(msg('tap-range'));
    }) }, ...window.S88Performance.tempoItems(), '-', { label: msg('meter-menu'), note: meterSummary, go: () => menu(el, [{ head: msg('meter-title') }, ...presets.map(p => ({
    label: p.label(),
    on: p.unmetered ? !!curMeter.unmetered : (!curMeter.unmetered && curMeter.num === p.num && curMeter.den === p.den && JSON.stringify(curMeter.groups || []) === JSON.stringify(p.groups || []) && (curMeter.cycleName || '') === (p.cycleName || '')),
    go: () => act('song.meter', { num: p.num, den: p.den, groups: p.groups || [], unmetered: p.unmetered ? 1 : 0, cycleName: p.cycleName || '' }),
  })), ...theoryDoor('rhythm', msg('theory-more-rhythms'))], { label: msg('meter-title') }) }], { label: msg('app-tempo') }); };
/** the way to the shelf of rhythms, scales and tunings (ui/room-theory.js), at the end of a menu */
const theoryDoor = (kind, label) => (LENT && LENT.enter ? ['-', { label, go: () => { window.S88Rooms.theoryAt = kind; LENT.enter('room:theory'); } }] : []);
const keyMenu = el => menu(el, [{ head: msg('app-key') }, h('div', { style: { display: 'grid', 'grid-template-columns': 'repeat(6,1fr)', gap: '4px', padding: '4px 8px' } }, M.NOTE_NAMES.map((_, i) => h('button', { type: 'button', class: 'pl-b' + ((S().key || 0) === i ? '' : ' pl-q'), 'aria-pressed': String((S().key || 0) === i), onclick: () => { closeMenu(); C.exec('song.modulate', { key: i, scale: S().scale }); } }, pcName(i)))),
  { head: msg('app-scale') }, ...M.SCALE_NAMES.map(n => ({ label: nice(n), on: S().scale === n, go: () => C.exec('song.modulate', { key: S().key || 0, scale: n }) })), ...theoryDoor('scale', msg('theory-more-scales'))], { label: msg('app-key-and-scale') });
const exportMenu = el => menu(el, [{ label: msg('daw-the-whole-song'), note: 'WAV', go: () => exportSong({ mix: true, format: '24' }) }, { label: msg('daw-each-sound-on-its-own'), note: msg('daw-export-wavs'), go: () => exportSong({ mix: false, stems: true, format: '24' }) }, { label: msg('daw-the-notes'), note: 'MIDI', go: () => exportSong({ mix: false, midi: 'written' }) }], { label: msg('daw-export') });
const exportSong = async o => { try { say(msg('daw-making-the-file')); const r = await window.S88ExportPage.ask(o, { progress: p => { const e = $('.say'); if (e) { clearTimeout(sayTimer); e.textContent = msg('daw-making-the-file-progress', { done: Units.percent(p * 100) }); } } }); say(r.error ? r.line : r.name ? msg('daw-saved', { name: r.name }) : r.line); } catch (e) { say(msg('daw-it-couldn-t-be-exported', { error: e.message })); } };
const STYLES = ['HOUSE', 'TECHNO', 'BOSSA', 'JAZZ', 'AMBIENT', 'FUNK', 'HIP HOP', 'DRUM & BASS', 'REGGAE', 'POP', 'SOUL', 'DUB'];
let songs = [], styles = [];
/** a song opened. False when it was refused: it has been said why, and the song that was here stays */
const open = (song, name) => { if (playing()) C.exec('transport.stop'); if (!A.setSong(song, name, { label: 'OPEN' })) { paint(); return false; } Object.assign(U, { t: 0, k: 0, sel: [], live: null, pad: 0 }); A.U.arrange.at = 0; home(); setTimeout(home, 200); paint(); return true; };
/** back to bar 1, once the engine has stopped */
const home = () => { if (playing()) return; at = from = 0; A.U.arrange.stopBar = null; C.exec('transport.locate', { bar: 0 }); };
const songMenu = el => U.host && window.S88DawFiles ? menu(el, window.S88DawFiles.items(LENT, el), { label: msg('daw-song') }) : menu(el, [
  { label: msg('daw-new-song'), go: () => { open(blank()); U.view = 'arrange'; U.tab = 'notes'; U.shut = false; } }, { label: msg('daw-start-from-a-style'), go: () => menu(el, [{ head: msg('daw-a-new-song-written-for-you') }, ...styles.map(n => ({ label: nice(n), go: async () => { say(msg('daw-writing-a-song', { name: nice(n) })); try { open(await A.bandMake(n, 1 + Math.floor(Math.random() * 9000)), msg('daw-idea-in-a-style', { style: nice(n) })); say(msg('daw-here-is-a-song-it-s', { name: nice(n) })); } catch (e) { say(msg('daw-it-couldn-t-be-written', { error: e.message })); } } }))]) },
  { label: msg('app-tempo'), note: msg('app-bpm', { n: Math.round(S().bpm) }), go: () => tempoMenu(el) },
  { label: msg('daw-rename'), go: () => ask(el, msg('daw-song-name'), nice(S().name), v => edit([O.set(['name'], v)], 'RENAME SONG')) }, '-', { head: msg('daw-songs') },
  ...songs.map(x => ({ label: nice(x.name), note: msg('app-bpm', { n: x.bpm }), on: S().name === x.name, go: async () => { try { open(await (await fetch('songs/' + x.file)).json()); } catch (e) { say(msg('daw-that-song-did-not-open')); } } }))], { label: msg('daw-songs') });
const ask = (el, label, value, done) => { const i = h('input', { class: 'pl-in', 'aria-label': label, value, maxlength: 16 }); const f = h('form', { style: { padding: '8px', display: 'flex', gap: '8px' }, onsubmit: e => { e.preventDefault(); const v = i.value.trim(); closeMenu(); if (v) done(v); } }, i, h('button', { class: 'pl-b' }, msg('app-save'))); menu(el, [f], { label }); i.select(); };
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
const headEl = (t, big, said) => { const tr = S().tracks[t], on = U.t === t, badge = tr.freeze ? h('span', { class:'ff-badge' }, window.S88Performance.frozen(tr)) : tr.free && window.S88DawFreeForm ? h('span', { class: 'ff-badge' }, window.S88DawFreeForm.timeBaseBadge(tr.timeBase)) : null;
  return h('div', { class: 'head' + (on ? ' on' : '') + (tr.mute ? ' off' : ''), style: { '--c': color(t), '--tint': tint(color(t)) }, onclick: e => { if (!e.target.closest('.btns, .pl-sl')) pickTrack(t); } },
    h('span', { class: 'tile', title: SI.of(tr).name }, icon(SI.of(tr).id, 22)), h('button', { type: 'button', class: 'name', 'data-k': 'tr' + t, 'aria-label': said || null, 'aria-pressed': String(on), oncontextmenu: e => { e.preventDefault(); trackMenu(e.currentTarget, t); } }, nice(tr.name), badge),
    h('span', { class: 'btns' }, h('button', { type: 'button', class: 'm s lamp', 'aria-label': msg('daw-solo-button', { name: nice(tr.name) }), title: msg('daw-hear-this-alone'), 'aria-pressed': String(!!tr.solo), onclick: () => act('track.solo', { t }) }, msg('daw-solo-short')), h('button', { type: 'button', class: 'm lamp', 'aria-label': msg('daw-mute-button', { name: nice(tr.name) }), title: msg('daw-mute'), 'aria-pressed': String(!!tr.mute), onclick: () => act('track.mute', { t }) }, msg('daw-mute-short'))),
    big && slider({ id: 'lv' + t, label: msg('daw-level-of', { name: nice(tr.name) }), value: tr.level, max: 100, color: color(t), set: set(['tracks', t, 'level'], 'LEVEL'), done: paint })); };
const pickTrack = t => { U.t = t; U.pad = 0; U.sel = []; A.U.track = t; U.shut = false; if (['chords', 'mix', 'moves', 'video'].includes(U.tab)) U.tab = 'sound'; paint(); };
const pickCell = (k, t) => { U.k = k; U.t = t; U.sel = []; A.U.track = t; U.tab = 'notes'; U.shut = false; if (!playing()) goBar(secStart(k)); else if (U.loop) loopHere(); paint(); };
function removeTrack(el, t) {
  const s = S(), remove = () => act('track.remove', { t });
  const affected = s.tracks.flatMap((tr, i) => i !== t && A.inserts(tr).some(x => x.key === t && A.activeKey(s, x)) ? [i] : []);
  if (!affected.length) return remove();
  menu(el, [{ head: msg('fxface-print-first') }, ...affected.map(i => ({
    label: msg('print-bounce'), note: nice(s.tracks[i].name), off: s.tracks.length >= A.maxTracks(),
    go: () => window.S88Performance.bounce(helpers(), i)
  })), '-', { label: msg('app-remove'), bad: true, go: remove }], { label: nice(s.tracks[t].name) });
}
/** the sounds like what track T plays; on drums, like the drum that is chosen too */
const alikeItems = t => {
  const tr = S().tracks[t], pad = tr.mode === 3 && U.t === t && tr.kit[U.pad], k = U.pad, go = a => () => C.exec('library.alike', { t, ...a });
  if (!A.shelves?.alike || tr.mode === 4 && !tr.clips?.length) return [];
  return [{ label: tr.mode === 3 ? msg('alike-kits-like-this') : msg('alike-sounds-like-this'), go: go(tr.mode === 4 ? { clip: 0 } : {}) },
    pad && { label: msg('alike-sounds-like', { name: padsOf(tr)[k] }), go: go({ pad: k }) }].filter(Boolean);
};
const trackMenu = (el, t) => menu(el, [
  ...window.S88Performance.trackItems(helpers(),t),
  { label: msg('daw-change-the-sound-item'), go: () => { U.t = t; paint(); if (U.host) U.toSounds(); else browse(); } }, ...alikeItems(t), { label: msg('daw-rename'), go: () => ask(el, msg('daw-name'), nice(S().tracks[t].name), v => edit([O.set(['tracks', t, 'name'], v)], 'RENAME')) }, { label: msg('daw-change-over-the-song'), go: () => X.laneMenu(el, t) }, { label: msg('daw-microphone-item'), note: S().tracks[t].mic ? nice(S().tracks[t].mic.name) : null, go: () => micMenu(el, t) }, { label: msg('daw-duplicate'), off: S().tracks.length >= A.maxTracks(), go: () => act('track.dup', { t }) },
  { label: msg('daw-move-up'), off: !t, go: () => { U.t = t - 1; act('track.move', { from: t, to: t - 1 }); } }, { label: msg('daw-move-down'), off: t >= S().tracks.length - 1, go: () => { U.t = t + 1; act('track.move', { from: t, to: t + 1 }); } }, '-', { label: msg('app-remove'), bad: true, off: S().tracks.length < 2, go: () => removeTrack(el, t) }], { label: nice(S().tracks[t].name) });
const secMenu = (el, k) => { const s = S(), x = s.sections[k], uses = s.sections.filter(y => y.scene === x.scene).length;
  menu(el, [{ head: uses > 1 ? msg('daw-part-played', { part: secName(k), count: uses }) : secName(k) }, h('div', { style: { padding: '2px 8px 8px' } }, choice(msg('daw-length'), [1, 2, 4, 8, 16].map(n => [n, msg('count-bars', { count: n })]), x.bars, n => { closeMenu(); act('section.bars', { k, bars: n }); })),
    { label: msg('daw-rename'), go: () => ask(el, msg('daw-name'), secName(k), v => edit([O.set(['scenes', E.sceneIndex(s, x.scene), 'name'], v)], 'RENAME PART')) }, { label: msg('daw-repeat-it'), note: msg('daw-stays-the-same-as-this'), go: () => act('section.ghost', { k }) }, { label: msg('daw-copy-to-vary'), note: msg('daw-can-be-changed-alone'), off: !E.sceneRoom(s), go: () => { if (act('section.copy', { k })) { U.k = k + 1; paint(); } } },
    { label: msg('daw-transition'), note: x.transition?.mode ? nice(x.transition.title || x.transition.mode) : msg('daw-into-the-next-part'), go: () => X.transMenu(el, k) }, { label: msg('daw-move-earlier'), off: !k, go: () => { U.k = k - 1; act('section.move', { k, to: k - 1 }); } }, { label: msg('daw-move-later'), off: k >= s.sections.length - 1, go: () => { U.k = k + 1; act('section.move', { k, to: k + 1 }); } }, { label: msg('daw-chords'), go: () => { U.k = k; U.tab = 'chords'; U.shut = false; paint(); } }, '-', { label: msg('app-remove'), bad: true, off: s.sections.length < 2, go: () => act('section.remove', { k }) }], { label: secName(k) }); };
/** a section's place for a sound with nothing in it: a pattern it already has, or a new one */
const addHere = (el, k, t) => { const tr = S().tracks[t], used = tr.patterns.map((p, i) => ({ p, i })).filter(x => x.p.notes.length);
  const put = i => { if (act('cell.set', { k, t, p: i })) pickCell(k, t); };
  const fresh = () => { const n = tr.patterns.length; if (n >= E.PATTERNS_MAX) return say(msg('daw-this-sound-has-all-the-patterns')); if (act('cell.newNotes', { k, t })) pickCell(k, t); };
  if (!used.length) { const e = tr.patterns.findIndex(p => !p.notes.length); if (e >= 0) put(e); else fresh(); return; }
  menu(el, [{ head: msg('daw-in', { name: nice(tr.name), part: secName(k) }) }, { label: msg('daw-new-empty'), go: fresh }, '-', ...used.map(x => ({ label: nice(x.p.name), note: msg('daw-pattern-notes', { count: x.p.notes.length }), go: () => put(x.i) }))], { label: msg('daw-add') }); };
function arrange() {
  const s = S(), n = s.tracks.length, phone = innerWidth < 821, room = $('#daw').clientWidth - (phone ? 124 + 16 : 216 + 40) - 52, W = Math.round(Math.max(room, bars() * (phone ? 9 : 7)) * U.zoom); ppb = W / bars();
  const top = X.top(W, ppb), under = s.tracks.map((_, t) => X.under(t, W)), extra = top.concat(under.flat()).reduce((a, x) => a + x.h, 0);
  const avail = innerHeight - 64 - (U.shut ? 58 : phone ? 420 : 348) - 38 - 48 - 16 - extra; rh = clamp(Math.floor(avail / n), 44, 78);
  const wide = z => { const v = $('.surface'), mid = v ? (v.scrollLeft + v.clientWidth / 2) / ppb : 0; U.zoom = clamp(z, 1, 12); paint(); requestAnimationFrame(() => requestAnimationFrame(() => { const q = $('.surface'); if (q) q.scrollLeft = mid * ppb - q.clientWidth / 2; })); };
  const left = h('div', { class: 'left' }, h('div', { class: 'rowtop' }, h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'rows', title: msg('daw-chords-transitions-feel-tempo-video-and'), onclick: e => X.menu(e.currentTarget) }, msg('daw-rows'), icon('down', 14)), h('span', { class: 'sp' }), h('button', { type: 'button', class: 'pl-b pl-q hide-s', 'data-k': 'narrow', 'aria-label': msg('daw-narrower'), disabled: U.zoom <= 1, onclick: () => wide(U.zoom / 1.6) }, '\u2212'), h('button', { type: 'button', class: 'pl-b pl-q hide-s', 'data-k': 'wide', 'aria-label': msg('daw-wider'), disabled: U.zoom >= 12, onclick: () => wide(U.zoom * 1.6) }, '+')));
  const right = h('div', { class: 'lane', style: { width: W + 52 + 'px' } }), put = x => { x.head.style.height = x.h + 'px'; left.append(x.head); right.append(x.row); };
  const ruler = h('div', { class: 'ruler' }, s.sections.map((x, k) => { const again = k && secName(k) === secName(k - 1), end = (secStart(k) + secBars(x)) * ppb; return [h('button', { type: 'button', class: 'sec' + (again ? ' again' : '') + (k + 1 < s.sections.length && secName(k) === secName(k + 1) ? ' run' : '') + (secBars(x) * ppb < 62 ? ' tight' : '') + (secBars(x) * ppb < 40 ? ' tiny' : ''), 'aria-label': msg('daw-part', { part: secName(k), index: (k + 1) }), 'data-k': 'sec' + k, title: msg('daw-bars', { part: secName(k), value: secBars(x) }), 'aria-pressed': String(U.k === k), style: { left: secStart(k) * ppb + 1 + 'px', width: secBars(x) * ppb - (k + 1 < s.sections.length && secName(k) === secName(k + 1) ? 0 : 2) + 'px' }, onclick: e => { if (U.k === k) secMenu(e.currentTarget, k); else { U.k = k; goBar(secStart(k)); paint(); } }, oncontextmenu: e => { e.preventDefault(); secMenu(e.currentTarget, k); } }, again && U.k !== k ? '' : h('span', null, secName(k))),
    h('i', { class: 'grip', 'data-k': 'grip' + k, title: msg('daw-drag-to-make-longer-or-shorter', { part: secName(k) }), style: { left: end - 7 + 'px' }, onpointerdown: ev => X.stretch(ev, x.bars, ppb * (x.repeat || 1), b => act('section.bars', { k, bars: b })) })]; }),
    h('button', { type: 'button', class: 'pl-b pl-q addsec', 'aria-label': msg('districts-add-part'), title: msg('districts-add-part'), style: { left: W + 6 + 'px' }, onclick: () => { const k = s.sections.length - 1; if (act('section.copy', { k })) { U.k = k + 1; paint(); } } }, icon('plus', 16)));
  right.append(ruler); top.forEach(put);
  s.tracks.forEach((tr, t) => {
    const row = h('div', { class: 'track', style: { '--rh': rh + 'px' } }), cv = h('canvas'); row.append(cv);
    s.sections.forEach((x, k) => { const p = patAt(k, t), full = p >= 0, wd = secBars(x) * ppb; row.append(h('button', { type: 'button', class: 'cell ' + (full ? 'full' : 'empty'), 'data-k': 'c' + k + '.' + t, 'aria-label': msg('daw-track-pattern', { name: nice(tr.name), part: secName(k), state: full ? 'full' : 'empty', pattern: full ? nice(tr.patterns[p].name) : '' }), 'aria-pressed': String(U.tab === 'notes' && !U.shut && U.k === k && U.t === t), style: { left: secStart(k) * ppb + 1 + 'px', width: wd - 2 + 'px' },
      onclick: e => tr.mode === 4 ? pickTrack(t) : full ? pickCell(k, t) : addHere(e.currentTarget, k, t), oncontextmenu: e => { if (!full) return; e.preventDefault(); const el = e.currentTarget; menu(el, [{ label: msg('daw-leave-it-out-here'), go: () => act('cell.set', { k, t, p: -1, alone: S().sections.filter(y => y.scene === x.scene).length > 1 }) }, { label: msg('daw-make-this-one-different'), go: () => { if (act('cell.copyNotes', { k, t })) pickCell(k, t); } }]); } }, full ? '' : '+')); });
    left.append(headEl(t, true)); right.append(row); drawRow(cv, t, W); under[t].forEach(put);
  });
  left.append(h('div', { class: 'rowend' }, h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'add', disabled: n >= A.maxTracks(), onclick: e => menu(e.currentTarget, [{ label: msg('daw-drums'), go: () => addTrack(3) }, { label: msg('daw-bass'), go: () => addTrack(1) }, { label: msg('daw-keys-strings-voices-synths'), go: () => addTrack(0) }], { label: msg('districts-add-sound') }) }, icon('plus', 16), msg('districts-add-sound'))));
  right.append(h('div', { class: 'rowend' }), h('div', { class: 'head2' }));
  return h('div', { class: 'surface' }, h('div', { class: 'arr', style: { '--rh': rh + 'px' } }, left, right));
}
/** the recordings on a track, each from a bar to a bar */
const clipSpans = t => { const K = window.S88Clips, T = window.S88Takes, s = S(), clock = K.clock(s, M.tempoMap(s)), of = id => (T && T.info(id)) || {}, take = { rate: id => of(id).rate || 48000, len: id => of(id).frames || 0 }; return (s.tracks[t].clips || []).map(c => ({ c, name: c.name || msg('daw-recording'), from: c.at / 16, to: (of(c.media).frames ? K.geo(c, take, clock).end : c.at + 32) / 16 })); };
/** one sound's patterns along the song: runs of the same pattern are joined */
function drawRow(cv, t, W) {
  const s = S(), tr = s.tracks[t], c = sized(cv, W, rh), col = color(t), spb = perBar(tr); if (tr.mute) c.globalAlpha = 0.4;
  c.fillStyle = '#dcdfdf'; c.beginPath(); c.roundRect(0, 3, W, rh - 6, 8); c.fill();
  if (tr.mode === 4) { c.fillStyle = col; for (const q of clipSpans(t)) { c.beginPath(); c.roundRect(q.from * ppb, 4, Math.max(6, (q.to - q.from) * ppb), rh - 8, 7); c.fill(); } return; }
  for (let k = 0; k < s.sections.length;) { const p = patAt(k, t); let e = k + 1; if (p < 0) { k = e; continue; } while (e < s.sections.length && patAt(e, t) === p) e++;
    const x = secStart(k) * ppb + 1, w = (secStart(e) - secStart(k)) * ppb - 2, g = c.createLinearGradient(0, 4, 0, rh - 4);
    g.addColorStop(0, `color-mix(in srgb, ${col} 80%, #fff)`); g.addColorStop(0.2, col); g.addColorStop(1, `color-mix(in srgb, ${col} 90%, #000)`);
    c.save(); if (tr.mute) c.globalAlpha = 0.35; c.shadowColor = 'rgba(24,30,34,.35)'; c.shadowBlur = 4; c.shadowOffsetY = 2; c.fillStyle = g; c.beginPath(); c.roundRect(x, 4, w, rh - 9, 7); c.fill(); c.restore();
    c.save(); c.beginPath(); c.roundRect(x, 4, w, rh - 9, 7); c.clip(); const pat = tr.patterns[p];
    for (let j = k; j < e; ++j) { const a = secStart(j) * ppb, b = secBars(s.sections[j]); if (j > k) { c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(a, 4, 1, rh); } drawNotes(c, tr, pat, a + 5, b * ppb - 9, 10, rh - 21, b * spb, 'rgba(255,255,255,.95)'); }
    c.restore(); k = e; }
}
const addTrack = mode => { if (mode === 4) { const n = S().tracks.length; if (act('track.add', { mode: 4 }) && S().tracks.length > n) { pickTrack(n); if (LENT.enter) LENT.enter('room:recording'); } return; } const s = S(), n = s.tracks.length, name = { 3: 'DRUMS', 1: 'BASS', 0: 'KEYS' }[mode], pre = { 3: ['kit', 'Room kit, sampled'], 1: ['patch', 'Sub bass'], 0: ['patch', 'Grand piano, sampled'] }[mode];
  if (act('track.addPreset', { kind: pre[0], name: pre[1], as: name }) && S().tracks.length > n) { pickTrack(n); if (U.host) U.toSounds(n); else browse(); } };

// ======================================================================= Remix: the parts as buttons, and what you do kept as a new arrangement
const sceneList = () => [...new Set(S().sections.map(x => E.sceneIndex(S(), x.scene)))].filter(i => i >= 0);
const launch = i => { const s = S(); if (!s.scenes[i]) return; const was = playing() ? U.live : null, due = goRound(i); U.live = { scene: i, pats: s.tracks.map((_, t) => s.scenes[i].pats[t] ?? -1), at: s.tracks.map(() => i), due, was }; paint(); };
const launchPat = (t, p, i) => { if (!playing() || !U.live) { launch(i); return; } const pats = U.live.pats.slice(), from = U.live.at.slice(); pats[t] = p; from[t] = i; C.exec('pattern.queue', { t, value: p, light: true }); if (S().tracks[t].mute) act('track.mute', { t }); U.live = { scene: -1, pats, at: from, due: Math.floor(barNow()) + 1, was: U.live }; paint(); };
const soundsNow = () => { const l = U.live && barNow() < U.live.due && U.live.was ? U.live.was : U.live; return S().tracks.map((tr, t) => !l || tr.mute ? -1 : l.pats[t]); };
const stopTake = () => { const r = U.rec; if (!r) return; U.rec = null; if (r.bars.length < 2) { say(msg('daw-nothing-was-recorded')); return; }
  if (act('arrange.take', { bars: r.bars })) { U.view = 'arrange'; U.tab = 'sound'; U.k = 0; say(msg('daw-your-remix-is-the-arrangement-now')); } };
function remix() {
  const s = S(), list = sceneList(), l = U.live, on = playing(), wait = on && l && barNow() < l.due;
  const top = h('div', { class: 'recbar' }, h('button', { type: 'button', class: 'pl-b rec', 'aria-pressed': String(!!U.rec), onclick: () => { if (U.rec) { stopTake(); C.exec('transport.stop'); U.live = null; paint(); return; } U.rec = { bars: [], from: null }; if (!on) launch(list[0]); paint(); } }, h('span', { class: 'dot' }), U.rec ? msg('daw-stop-and-keep-it') : msg('daw-record-a-remix')), h('span', { class: 'take' }, U.rec ? msg('daw-recording-now') : msg('daw-press-a-part-to-play-it')));
  const cell = clamp(Math.floor((innerHeight - 64 - 48 - 40 - (U.shut ? 58 : 300)) / (s.tracks.length + 1)) - 7, 34, 60);
  const g = h('div', { class: 'grid', style: { '--ch': cell + 'px', 'grid-template-columns': `${innerWidth < 821 ? 116 : 190}px repeat(${list.length}, minmax(104px, 1fr))` } }, h('div', { class: 'stick' }), list.map(i => h('button', { type: 'button', class: 'part' + (on && l && l.scene === i ? wait ? ' next' : ' on' : ''), 'data-k': 'sc' + i, onclick: () => launch(i) }, nice(s.scenes[i].name.replace(/\/(\d+)$/, ', $1')))));
  s.tracks.forEach((tr, t) => { g.append(h('div', { class: 'stick', style: { '--c': color(t) } }, headEl(t, false)));
    list.forEach(i => { const p = s.scenes[i].pats[t] ?? -1, pat = tr.patterns[p]; if (p < 0 || !pat) { g.append(h('div', { class: 'none', 'aria-hidden': 'true' })); return; }
      const live = on && l && l.pats[t] === p && l.at[t] === i && !tr.mute, cv = h('canvas');
      g.append(h('button', { type: 'button', class: 'clip' + (live ? wait && (!l.was || l.was.pats[t] !== p) ? ' next on' : ' on' : ''), 'data-k': 'cl' + i + '.' + t, 'aria-label': msg('daw-from', { track: nice(tr.name), pattern: nice(pat.name), scene: nice(s.scenes[i].name) }), style: { '--c': color(t) }, onclick: () => launchPat(t, p, i) }, cv));
      const c = sized(cv, 150, 46); cv.style.width = cv.style.height = ''; drawNotes(c, tr, pat, 5, 140, 7, 32, pat.len, '#fff'); }); });
  return [top, h('div', { class: 'surface' }, g)];
}

// ======================================================================= the drawer
const TABS = ['sound', 'notes', 'effects'];
const WHOLE = ['chords', 'mix', 'moves', 'video'];
const tabLabels = {
  sound: () => msg('tabs-sound'),
  notes: () => msg('tabs-notes'),
  effects: () => msg('tabs-effects'),
  chords: () => msg('tabs-chords'),
  mix: () => msg('tabs-mix'),
  moves: () => msg('tabs-perform'),
  video: () => msg('tabs-video'),
};
const tabLbl = id => [id, tabLabels[id]()];
function drawer() {
  const tr = cur(), go = v => { U.shut = v === U.tab && !U.shut ? U.shut : false; U.tab = v; U.sel = []; paint(); }, own = TABS.includes(U.tab);
  const body = h('div', { class: 'body' + (U.tab === 'notes' ? ' stack' : ''), 'data-scroll': U.tab, style: { '--c': color(U.t), '--tint': tint(color(U.t)) } });
  const e = h('section', { class: 'draw' + (U.shut ? ' shut' : ''), 'aria-label': msg('tabs-editor') }, h('div', { class: 'dtop' },
    h('h2', { style: { color: `color-mix(in srgb, ${color(U.t)} 78%, #000)` } }, nice(tr.name)), choice(msg('tabs-this-sound'), TABS.map(tabLbl), own ? U.tab : '', go), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k':'track-menu', 'aria-label': msg('daw-menu-for', { name: nice(tr.name) }), onclick: e => trackMenu(e.currentTarget, U.t) }, icon('more')), h('span', { class: 'sp' }),
    choice(msg('tabs-whole-song'), WHOLE.map(tabLbl), own ? '' : U.tab, go), h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': U.shut ? msg('tabs-open-editor') : msg('tabs-close-editor'), 'aria-expanded': String(!U.shut), onclick: () => { U.shut = !U.shut; paint(); } }, icon(U.shut ? 'up' : 'down'))), body);
  /** what is in it, once it has a size: every tab but Notes is modules on one grid (ui/daw-grid.js) */
  e.fill = () => { if (U.shut) return; if (U.tab === 'notes') N.notes(body); else D.lay(body, withPlugs(({ sound, effects, chords, mix, moves, video: X.videoMods })[U.tab](), U.tab)); }; return e;
}
/** modules another file adds to a tab (ui/daw-mixing.js and its like): plug('mix', (g) => [modules]). They come after the tab's own, in the order they are plugged */
const PLUGS = {}, plug = (tab, fn) => { (PLUGS[tab] = PLUGS[tab] || []).push(fn); }, plugged = tab => (PLUGS[tab] || []).flatMap(f => f(LENT) || []).filter(Boolean); let LENT = null;
/** a tab's modules with those plugged into it: each at the end, or before the first whose id starts with its `before` */
const withPlugs = (l, tab) => { const out = l.filter(Boolean), more = plugged(tab); for (const m of more) { const i = m.first ? Math.min(1, out.length) : m.before ? out.findIndex(x => String(x.id || '').startsWith(m.before) && !more.includes(x)) : -1; if (i < 0) out.push(m); else out.splice(i, 0, m); } return out; };
const card = (title, ...kids) => h('div', { class: 'card' }, title && h('h3', null, title), kids);
const K = (label, path, o = {}) => { const now = deep(S(), path); return knob(Object.assign({ id: path.join('.'), k: path[path.length - 1], label, value: now ?? o.def ?? 0, max: 100, color: color(U.t), set: (v, id) => { set(path, label.toUpperCase())(v, id); if (o.hear) o.hear(); }, done: paint }, o)); };
/** the send that goes to the first effect of a kind: its name says which */
const sendTo = re => (S().fx || []).findIndex(f => re.test(f.type));
const HALLS = /HALL|PLATE|ROOM|SHIMMER|SPRING|REVERSE|GATED|SPACE/, ECHOES = /ECHO|PING/;
const sendKnobs = (t, o) => [[msg('daw-send-echo'), sendTo(ECHOES)], [msg('daw-send-hall'), sendTo(HALLS)]].filter(x => x[1] >= 0).map(([n, i]) => K(n, ['tracks', t, 'sends', i], Object.assign({ def: 0, about: msg('daw-how-much-goes-to-the', { name: nice(S().fx[i].type).toLowerCase() }) }, o)));

function picture(cv, tr) { // a sound's first moments, drawn from its envelope and brightness: a sketch, not a measurement
  const c = sized(cv, 300, 130), op = (tr.patch.ops || []).find(o => o.type !== 'OFF' && o.level > 0) || {}, e = op.env || { a: 5, d: 300, s: 60, r: 200 }, br = (tr.patch.cut || 64) / 127, T = Math.max(500, e.a + e.d * 1.5 + 250); cv.style.width = cv.style.height = '';
  c.strokeStyle = 'rgba(255,255,255,.92)'; c.lineWidth = 2.5; c.lineJoin = 'round'; c.beginPath();
  for (let x = 0; x <= 300; ++x) { const t = x / 300 * T, a = t < e.a ? t / Math.max(1, e.a) : e.s / 100 + (1 - e.s / 100) * Math.exp(-(t - e.a) / Math.max(30, e.d) * 2), out = x > 230 ? Math.exp(-(x - 230) / 26) : 1, w = x / 300 * Math.PI * 22; let v = Math.sin(w); for (let k = 2; k < 7; ++k) v += Math.sin(w * k) / k * br ** (k * 0.7); c.lineTo(x, 66 - v * a * out * 34); } c.stroke();
}
/** the 3D wave cube of a layer that reads one (kit/controls.js). at: the layer's path; keys: the settings it moves; still: only to look at */
const waveCube = (at, t, o = {}) => { const op = deep(S(), at), set = M.TABLE_ROM.find(q => q.name === op.table) || M.TABLE_ROM[0], k = at[at.length - 1], keys = ['pos', 'posY', 'posZ']; return window.S88Controls.cube(Object.assign({ id: at.concat('cube').join('.'), label: msg('daw-place-in', { name: nice(op.table) }), color: color(t), set, point: keys.map(q => op[q] ?? 0), wave: ([x, y, z], p) => M.cubeAt(op.table, x, y, p, z), live: () => at[2] === 'patch' && M.cubePos[t] ? M.cubePos[t][k] : null, set3: (v, id) => { edit(keys.map((q, i) => O.set(at.concat(q), v[i])), 'PLACE IN THE CUBE', id); if (!playing()) hearSoon(t); }, done: paint }, o)); };
const soundCard = (tr, what) => { const cv = h('canvas'); const b = h('button', { type: 'button', class: 'sound', 'data-k': 'sound', style: { '--c': color(U.t) }, onclick: () => browse() }, tr.mode !== 3 && cv, h('span', { class: 'kind' }, icon(SI.of(tr).id, 22), SI.of(tr).name), h('strong', null, what), h('small', null, msg('daw-change-the-sound'), icon('down', 14))); if (tr.mode !== 3) picture(cv, tr); return b; };
/** the sound that is chosen, as modules, in the order it is made: what it is, its layers, how it plays, filter, shape, colour, then how loud and where to */
function sound() {
  const t = U.t, tr = cur(), T = ['tracks', t], c = color(t), hear = () => { if (!playing()) hearSoon(t); };
  if (tr.mode === 4) return window.S88DawClips && (tr.clips || []).length ? [] /* (a card for each: ui/daw-clips.js) */ : [{ el: h('p', { class: 'none' }, msg('daw-this-row-plays-recordings'), h('br'), LENT.enter && h('button', { type: 'button', class: 'pl-b', 'data-k': 'recs', onclick: () => LENT.enter('room:recording') }, msg('daw-record-and-edit'))), w: [4, 6, 99] }];
  if (tr.mode === 3) return drums(tr, t);
  const rack = window.S88Hosts?.face(S(), t);
  if (rack?.slots.length) {
    const name = window.S88Hosts.at(S(), t).name;
    return [{ id: 'instrument' + t, name, most: 8,
      sections: [{ list: window.S88Controls.instrument(LENT, t) }] },
      { el: soundCard(tr, name), w: [2, 2, 3] },
      levelMod(t, msg('daw-level'), () => [])];
  }
  const PP = T.concat('patch'), i = (tr.patch.ops || []).map((o, k) => k).filter(k => tr.patch.ops[k].type !== 'OFF' && tr.patch.ops[k].level > 0), pic = Z.shapeOf(tr), wc = i.find(k => tr.patch.ops[k].type === 'TABLE'), every = (at, F, name, only, o) => G.every(at, F, c, name, { only, ...o });
  /** one envelope for every layer: each moves by as much as the first does */
  const env = (label, f, max) => { const at0 = i[0], v0 = at0 == null ? 0 : tr.patch.ops[at0].env[f]; const cube = f !== 's', to = v => cube ? Math.cbrt(v / max) * 100 : v, from = v => cube ? Math.round((v / 100) ** 3 * max) : v;
    return knob({ id: i.length === 1 ? PP.concat('ops', at0, 'env', f).join('.') : 'env.' + f, k: f, label, value: to(v0), color: c, format: v => cube ? Units.ms(from(v)) : Units.percent(v), set: (v, id) => { const n = from(v); edit(i.map(k => { const w = tr.patch.ops[k].env[f]; return O.set(PP.concat('ops', k, 'env', f), clamp(Math.round(cube ? (v0 > 0 ? w * n / v0 : n) : w + n - v0), 0, cube ? 10000 : 100)); }), 'SHAPE', id + f); hear(); }, done: paint }); };
  const layers = i.map((k, j) => { const q = PP.concat('ops', k), op = tr.patch.ops[k], si = SI.ofOp(op), F = M.KINDS[op.type] && M.kindFields(op) || [], own = F.map(([key, label, tip]) => K(nice(label), q.concat(key), { max: /^pos/.test(key) || key === 'dens' ? 127 : 100, def: 50, hear, about: tip })), models = M.KINDS[op.type] && M.KINDS[op.type].models;
    const base = [K(msg('daw-level'), q.concat('level'), { hear }), K(msg('daw-fine-tune'), q.concat('fine'), { min: -100, max: 100, def: 0, mid: true, hear, format: v => Units.cents(v) }), K(msg('daw-touch'), q.concat('vel'), { def: 50, about: msg('daw-how-much-playing-harder-changes-it') })];
    return { id: 'model' + t + '.' + k, name: si.name + (i.length > 1 ? ' ' + (j + 1) : ''), icon: si.id, actsW: models && models.length > 1 && !op.inst ? 130 : 0, acts: [models && models.length > 1 && !op.inst && h('label', { class: 'fmode' }, h('select', { class: 'pl-pick', 'aria-label': msg('daw-which-model'), onchange: e => { edit([O.set(q.concat('wave'), e.target.selectedIndex)], 'MODEL'); hear(); } }, models.map((n, z) => h('option', { selected: (op.wave || 0) === z }, nice(n)))))],
      sections: [{ list: own.length && op.type !== 'TABLE' ? own : base }], extra: [...(own.length && op.type !== 'TABLE' ? base : []), K(msg('daw-place'), q.concat('pan'), { min: -100, max: 100, def: 0, mid: true, shape: 'dial', hear, format: panText }), K(msg('daw-copies-apart'), q.concat('detune'), { def: 0, hear }), K(msg('daw-chorus'), q.concat('chorus'), { def: 0, hear })], more: have => D.parts([own.length && op.type !== 'TABLE' ? G.group(si.name, base) : null, ...G.layer(q, c, k)], have) }; });
  const plays = [K(msg('daw-glide'), PP.concat('glide'), { max: 1000, def: 0, about: msg('daw-slides-from-note-to-note') }), K(msg('daw-loose'), T.concat('human'), { def: 0, about: msg('daw-how-far-from-the-grid-it') })];
  return [{ el: soundCard(tr, tr.patch.name === 'INIT' ? msg('daw-plain-sound') : nice(tr.patch.name)), w: pic ? [2, 2, 3] : [3, 3, 99] }, ...Z.instrument(t), wc != null && { id: 'cube', name: msg('daw-place-in-the-waves'), sections: [{ w: [3, 3, 5], body: () => waveCube(PP.concat('ops', wc), t) }] }, ...layers,
    { id: 'play' + t, name: msg('daw-section-playing'), sections: [{ list: plays }], extra: [K(msg('daw-length'), T.concat('decay'), { def: 50, mid: true, hear, shape: 'dial' }), K(msg('daw-accent'), PP.concat('accent'), { def: 50, hear })], more: have => D.parts([...every(T, G.TF, msg('daw-in-time-hint'), ['follow', 'div', 'groove', 'human', 'shuffle', 'clock'], { lists: { div: M.DIVS } }), ...every(PP, G.PF, msg('daw-how-it-plays'), ['algo', 'glide', 'glideMode', 'keep', 'priority', 'again', 'voices', 'accent', 'choke', 'player', 'handling', 'board', 'sympathy', 'hammerNoise', 'speech', 'drv', 'chip']), ...every(T, G.TF, 'MIDI', ['midiCh', 'midiPort', 'midiOutCh', 'midiLocal'])], have) },
    { id: 'filter' + t, name: msg('daw-filter'), sections: [{ list: [K(msg('daw-bright'), PP.concat('cut'), { max: 127, def: 110, hear, about: msg('daw-how-much-of-the-top-you') }), M.filterUses(M.FILTERS.indexOf(tr.patch.filter) >= 0 ? M.FILTERS.indexOf(tr.patch.filter) : tr.patch.filter | 0, 'res') && K(msg('daw-edge'), PP.concat('res'), { max: 127, def: 10, hear, about: msg('daw-a-peak-where-the-top-is') }), K(msg('daw-sweep'), PP.concat('fenv'), { min: -127, max: 127, def: 0, mid: true, hear, about: msg('daw-opens-or-shuts-as-each-note') }), K(msg('daw-follow'), PP.concat('keytrack'), { max: 100, def: 30, hear, about: msg('daw-high-notes-are-brighter') })] }], more: have => D.parts(G.filters(PP, c), have) },
    { id: 'shape' + t, name: msg('daw-shape'), most: 4, sections: [{ list: [env(msg('daw-attack'), 'a', 5000), env(msg('daw-decay'), 'd', 8000), env(msg('daw-hold'), 's', 100)].concat(env(msg('daw-release'), 'r', 8000)) }], more: have => [{ name: msg('daw-all-of-it'), list: [K(msg('daw-length'), T.concat('decay'), { def: 50, mid: true, hear, shape: 'dial', about: msg('daw-all-of-it-shorter-or-longer') })] }, ...D.parts(i.flatMap((k, j) => every(PP.concat('ops', k, 'env'), G.OPF.fields.env, SI.ofOp(tr.patch.ops[k]).name + (i.length > 1 ? ' ' + (j + 1) : ''))), have)] },
    { id: 'colour' + t, name: msg('daw-colour'), sections: [{ list: [K(msg('daw-drive'), PP.concat('drive'), { max: 127, def: 0, hear }), K(msg('daw-grit'), PP.concat('grit'), { max: 127, def: 0, hear }), K(msg('daw-age'), PP.concat('age'), { max: 127, def: 0, hear, about: msg('daw-drift-and-wear') }), K(msg('daw-width'), PP.concat('width'), { def: 30, hear })] }], more: have => D.parts(every(PP, G.PF, msg('daw-colour'), G.COL, { lists: { rate: M.DAC_RATES } }), have) },
    !!tr.patch.filter2 && { id: 'filter2' + t, name: msg('daw-second-filter'), sections: [{ list: [K(msg('daw-bright'), PP.concat('cut2'), { max: 127, def: 127, hear, about: msg('daw-how-much-of-the-top-is') }), M.filterUses(tr.patch.filter2 | 0, 'res') && K(msg('daw-edge'), PP.concat('res2'), { max: 127, def: 0, hear }), K(msg('daw-sweep'), PP.concat('fenv2'), { min: -127, max: 127, def: 0, mid: true, hear, about: msg('daw-how-far-the-filter-s-shape') }), K(msg('daw-push'), PP.concat('push'), { min: -24, max: 24, def: 0, mid: true, hear, format: v => Units.db(v), about: msg('daw-louder-or-softer-into-the-drive') })] }], more: have => D.parts(every(PP, G.PF, msg('daw-second-filter'), G.FILT2), have) },
    levelMod(t, msg('daw-level'), have => D.parts(every(PP, G.PF, msg('daw-before-the-effects'), ['level', 'gain', 'panMode']), have))];
}
/** how loud a sound is and where it goes, and with More every place it can go */
const levelMod = (t, name, more, extra = []) => { const T = ['tracks', t]; return { id: 'level' + t, name, sections: [{ list: [K(msg('daw-level'), T.concat('level'), { def: 80 }), ...extra, ...sendKnobs(t)] }], more: have => [...D.parts([G.group(msg('daw-sent-to'), [...(S().fx || []).map((f, i) => f.type !== 'OFF' && K(nice(f.type), T.concat('sends', i), { def: 0, shape: 'cap' }))]), G.group(msg('daw-place'), [K(msg('daw-place'), T.concat('pan'), { min: -100, max: 100, def: 0, mid: true, shape: 'dial', format: panText }), G.one(T.concat('width'), G.TF.fields.width, color(t))])], have), ...more(have)] }; };
const panText = Units.pan;
let hearAt = 0; const hearSoon = (t, pad) => { const n = performance.now(); if (n - hearAt < 170) return; hearAt = n; if (M.flush) M.flush(); heard(t, pad ?? homeNote(S().tracks[t])); };
function drums(tr, t) {
  const names = padsOf(tr), pd = U.pad, P0 = ['tracks', t, 'kit', pd], pt = tr.kit[pd], c = color(t), hear = () => hearSoon(t, pd), ops = (pt.ops || []).map((o, k) => k).filter(k => pt.ops[k].type !== 'OFF' && pt.ops[k].level > 0), d0 = ops.length ? pt.ops[ops[0]].env.d : 100;
  const len = knob({ id: 'pad.len', label: msg('daw-length'), value: Math.cbrt(d0 / 8000) * 100, color: c, format: v => Units.ms((v / 100) ** 3 * 8000), set: (v, id) => { const n = Math.round((v / 100) ** 3 * 8000); edit(ops.map(k => O.set(P0.concat('ops', k, 'env', 'd'), clamp(Math.round(d0 > 0 ? pt.ops[k].env.d * n / d0 : n), 0, 10000))), 'PAD LENGTH', id); hear(); }, done: paint });
  return [{ id: 'pads', name: msg('daw-pads'), actsW: 130, acts: [h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'sound', onclick: () => browse() }, msg('daw-change-the-kit'), icon('down', 13))], sections: [{ w: [4, 5, 99], body: w => h('div', { class: 'pads', style: { 'grid-template-columns': `repeat(${clamp(Math.floor(w / 80), 2, Math.max(4, Math.ceil(names.length / 2)))}, 1fr)` } }, names.map((n, k) => h('button', { type: 'button', class: 'padb', 'data-k': 'pad' + k, 'aria-pressed': String(k === pd), onpointerdown: () => heard(t, k, 110), onclick: e => { if (!e.detail) heard(t, k, 110); U.pad = k; paint(); } }, n))) }] },
    { id: 'pad' + t, name: names[pd], ...(A.shelves?.alike ? { actsW: 150, acts: [h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'padalike', onclick: () => C.exec('library.alike', { t, pad: pd }) }, msg('alike-sounds-like-this'))] } : {}), sections: [{ list: [K(msg('daw-level'), P0.concat('level'), { max: 127, def: 90, hear }), K(msg('daw-tune'), P0.concat('note'), { min: 12, max: 84, def: 36, hear, format: v => M.noteName(v) }), K(msg('daw-bright'), P0.concat('cut'), { max: 127, def: 110, hear }), len, K(msg('daw-drive'), P0.concat('drive'), { max: 127, def: 0, hear }), K(msg('daw-grit'), P0.concat('grit'), { max: 127, def: 0, hear })] }], more: have => D.parts([...G.every(P0, G.PF, c, msg('daw-the-pad'), { skip: ['ops', 'lfo', 'mod', 'material', 'materialOrigin', 'materialMix', 'speech', 'n9Input'] }), ...ops.flatMap(k => G.layer(P0.concat('ops', k), c, k))], have) },
    padEffect(t, pd),
    levelMod(t, msg('daw-whole-kit'), () => D.parts(G.every(['tracks', t], G.TF, c, msg('daw-in-time-hint'), { only: ['div', 'groove', 'human', 'shuffle', 'clock'], lists: { div: M.DIVS } })), [K(msg('daw-length'), ['tracks', t, 'decay'], { def: 50, mid: true, hear, shape: 'dial' })])];
}

// ======================================================================= Effects
const GOOD = window.S88L10n.table(() => [[msg('daw-effects-space'), ['HALL 16', 'PLATE', 'ROOM', 'SPRING', 'SHIMMER', 'CLOUD']], [msg('daw-effects-echo'), ['ECHO', 'PING-PONG', 'TAPE ECHO', 'BBD', 'POST OFFICE']], [msg('daw-effects-modulation'), ['ENSEMBLE', 'PHASER', 'FLANGER', 'ROTARY', 'TREMOLO', 'AUTOPAN', 'TRANCE GATE']], [msg('daw-effects-colour'), ['SURGICAL EQ', 'DRIVE', 'TAPE', 'AMP', 'CRUSHER', 'LO-FI', 'VINYL', 'FILTER', 'EXCITER']], [msg('daw-effects-level'), ['PUMP', 'COMPRESSOR', 'MULTIBAND', 'TRANSIENT', 'LIMITER', 'NOISE GATE']]]);
/** an effect's mode, where it has some: a bucket-brigade line is a chorus, an echo or a flanger */
const modeOf = (path, x) => { const T = M.INSERT_TYPES.find(y => y.name === x.type); return T && T.modes && T.modes.length > 1 ? h('label', { class: 'fmode' }, h('select', { class: 'pl-pick', 'aria-label': msg('daw-mode', { name: nice(x.type) }), onchange: e => edit([O.set(path.concat('mode'), e.target.selectedIndex)], 'EFFECT MODE') }, T.modes.map((m, i) => h('option', { selected: (x.mode || 0) === i }, { 'CHORUS I': msg('daw-chorus-1'), 'CHORUS II': msg('daw-chorus-2'), 'I+II': msg('daw-chorus-both') }[m] || nice(m))))) : null; };
/** a new effect, as the group it was chosen from means it */
const newEffect = (name, group) => M.insert(name === 'BBD' && group === 'Echo' ? { type: name, mode: 3 } : { type: name });
/** an effect at the end of a sound's chain */
const addEffect = (t, name, group) => { if (written(name)) return putEffect({ t }, name); const x = newEffect(name, group), n = window.S88App.insertFree(S().tracks[t].inserts), m = 'fx+' + performance.now(); return act('insert.add', { t, type: name }, m) && (!x.mode || act('insert.mode', { t, slot: n, value: x.mode }, m)); };
const listed = (sel, min) => { sel.sees = v => { sel.selectedIndex = Math.round(v) - min; }; return sel; }; // (a list a picture's handle turns)
const paramKnob = (path, q, o) => window.S88Controls.tag(paramKnob1(path, q, o), '', nice(q.label)), paramKnob1 = (path, q, o = {}) => q.list ? h('label', { style: { display: 'flex', 'flex-direction': 'column', 'align-items': 'center', gap: '7px', width: '100px', 'font-size': '13px', 'font-weight': 600 } }, listed(h('select', { class: 'pl-pick', 'data-k': path.join('.'), 'aria-label': nice(q.label), style: { width: '100px' }, onchange: e => { const v = q.min + e.target.selectedIndex; if (o.set) o.set(v); else edit([O.set(path, v)], q.label); } }, q.list.map((x, i) => h('option', { selected: Math.round(deep(S(), path) ?? q.def) === q.min + i }, nice(x)))), q.min), nice(q.label)) : K(nice(q.label), path, Object.assign({ min: q.min, max: q.max, def: q.def, mid: q.min < 0 }, o));
/** what an effect does, drawn, with a handle on two of its settings (ui/kit/fx-pictures.js). at: {t, slot}, {t, pad}, {g, slot}, or {fx} for a shared one */
const fxAt = at => at.fx != null ? ['fx', at.fx] : at.g != null ? ['groups', at.g, 'inserts', at.slot] : at.pad != null ? ['tracks', at.t, 'kit', at.pad, 'strip', 'insert'] : ['tracks', at.t, 'inserts', at.slot];
const fxPic = (at, c) => { const path = fxAt(at), send = at.fx != null; return window.S88FxPictures.view({ id: path.join('.'), song: S, get: () => deep(S(), path), send, color: c, nice, knob: k => path.concat(k === 'div' ? k : ['p', k]).join('.'), done: paint,
  put: (k, value, merge, label) => C.exec(k === 'div' ? 'fx.div' : send ? 'fx.param' : 'insert.param', send ? (k === 'div' ? { k: at.fx, value } : { k: at.fx, j: k, value }) : { slot: 0, ...at, k, value }, { merge, label }) }); };
/** what the face and the strip of an effect ask of this page (ui/kit/fx-face.js) */
const fxHost = (at, c) => { const path = fxAt(at); return { id: path.join('.'), at, color: c, song: S, nice, paint, get: () => deep(S(), path),
  run: (cmd, args, merge, label) => C.exec(cmd, { slot: 0, ...at, ...args }, { ...(merge && { merge }), label }), remove: () => act('insert.remove', { slot: 0, ...at }),
  picture: () => fxPic(at, c), sound: () => { U.t = at.t; U.tab = 'sound'; paint(); } }; };
/** what an effect is called: one written in SPL by its own name */
const fxName = x => (x.type === 'USER' ? nice(String((S().micro || [])[x.prog]?.name || x.type)) : nice(x.type));
const Face = window.S88FxFace, onFace = x => !!x && x.type !== 'OFF' && Face.sheetOf(x, S()).declared;
/** a factory effect that is written in SPL and is not one of the machine's: the song gets its own copy */
const written = n => (window.S88Micro.OWN || {})[n], offered = n => written(n) || M.INSERT_TYPES.some(y => y.name === n);
/** a factory effect at the end of the chain of a track {t} or a group {g} */
const putEffect = (at, name) => (written(name) ? act('insert.program', { ...at, prog: JSON.parse(JSON.stringify(written(name))) }) : act('insert.add', { ...at, type: name }));
/** one press: this sound dips when another hits. The drums first */
const roomFor = (t, el) => { const s = S(), all = s.tracks.map((x, i) => [x, i]).filter(([, i]) => i !== t).sort((a, b) => (b[0].mode === 3) - (a[0].mode === 3)), n = window.S88App.insertFree(s.tracks[t].inserts), put = args => { if (act('insert.makeRoom', { t, ...args })) { paint(); if (Face.wants()) Face.open(fxHost({ t, slot: n }, color(t))); } };
  menu(el, all.length ? all.map(([x, i]) => {
    const pad = x.mode === 3 ? padsOf(x).findIndex(name => /\b(kick|bass drum|bd)\b/i.test(name)) : -1;
    return { label: nice(x.name), note: pad >= 0 ? msg('fxface-room-kick') : null, go: () => put({ key: i, keyPad: pad }) };
  }) : [h('p', { class: 'ff-tip' }, msg('fxface-make-room-none'))], { label: msg('fxface-make-room') }); };
/** a shared effect's own settings. One that can keep the song's time says how: free, by its first knob, or a length of the song */
const sharedKnobs = (i, o) => { const f = S().fx[i], d = M.FX_PARAM_DEFS[f.type], kind = M.FX_SYNC[f.type], F = ['fx', i], divs = kind === 'ECHO' ? M.ECHO_SYNC : M.RATE_SYNC, first = (M.FX_PARAMS[f.type] || [])[0];
  const time = kind && window.S88Controls.tag(h('label', { class: 'fld' }, listed(h('select', { class: 'pl-pick', 'data-k': 'fx.' + i + '.div', 'aria-label': msg('daw-in-time', { name: nice(f.type) }), onchange: e => { const v = e.target.selectedIndex - 1; if (v < 0) act('fx.sync', { k: i }); else act('fx.div', { k: i, value: v }); } }, [msg('daw-not-in-time'), ...divs.map(nice)].map((x, j) => h('option', { selected: f.sync ? (f.div ?? 3) === j - 1 : !j }, x))), -1), h('b', null, msg('daw-in-time-hint'))), 'div', msg('daw-in-time-hint'));
  return [time, ...(M.FX_PARAMS[f.type] || []).slice(0, 4).map((q, j) => q && !(j === 0 && first && kind && f.sync) && paramKnob(F.concat('p', j), (d && d[j]) || { label: q, min: 0, max: 100, def: 50 }, o))].filter(Boolean); };
/** the one effect a drum of a kit can have, on that drum alone */
function padEffect(t, pad) {
  const a = { t, pad }, P = fxAt(a), x = deep(S(), P), c = color(t), name = padsOf(cur())[pad], id = 'padfx' + t;
  if (!x || x.type === 'OFF') return { w: [2, 2, 2], el: h('button', { type: 'button', class: 'g-add', 'data-k': 'addpadfx', onclick: e => menu(e.currentTarget, GOOD.flatMap(([g, l]) => [{ head: g }, ...l.filter(n => M.INSERT_TYPES.some(y => y.name === n)).map(n => ({ label: nice(n), go: () => act('insert.add', { ...a, type: n }) }))]), { label: msg('daw-effects') }) }, icon('plus', 22), msg('daw-an-effect-on', { name })) };
  const T = M.INSERT_TYPES.find(y => y.name === x.type) || { params: [] }, on = x.on !== 0;
  if (x.type === 'SURGICAL EQ') return { id, w: [3, 3, 5], el: Face.strip(fxHost(a, c)) };
  return { id, name: nice(x.type) + ', ' + name, off: !on, actsW: 78, last: 1, sections: [{ w: [3, 3, 6], body: () => fxPic(a, c), list: [...T.params.map((q, k) => M.insertUses(x, q.id) && paramKnob(P.concat('p', k), q, { set: (value, m) => act('insert.param', { ...a, slot: 0, k, value }, m) })), K(msg('daw-amount'), P.concat('mix'), { def: T.mix ?? 100, set: (value, m) => act('insert.mix', { ...a, slot: 0, value }, m) })] }],
    acts: [Z.lamp(on ? msg('daw-on') : msg('daw-off'), on, Z.LIGHT.in, { 'aria-label': msg('daw-effect-switch-on-track', { effect: nice(x.type), track: name }), onclick: () => act('insert.bypass', { ...a, slot: 0 }) }), h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': msg('daw-remove', { name: nice(x.type) }), onclick: () => act('insert.remove', { ...a, slot: 0 }) }, icon('close', 15))] };
}
function effects() {
  const t = U.t, tr = cur(), I = ['tracks', t, 'inserts'], ins = tr.inserts || [], out = [Z.eq(t)];
  ins.forEach((x, i) => { if (!x || x.type === 'OFF') return; const T = M.INSERT_TYPES.find(y => y.name === x.type) || { params: [] }, on = x.on !== 0, mode = modeOf(I.concat(i), x);
    if (onFace(x)) { out.push({ id: 'fx' + t + '.' + i, w: [3, 3, 5], el: Face.strip(fxHost({ t, slot: i }, color(t))) }); return; }
    out.push({ id: 'fx' + t + '.' + i, name: nice(x.type), off: !on, actsW: 78 + (mode ? 142 : 0), last: 1, sections: [{ w: [3, 3, 6], body: () => fxPic({ t, slot: i }, color(t)), list: [...T.params.map((q, j) => M.insertUses(x, q.id) && paramKnob(I.concat(i, 'p', j), q)), K(msg('daw-amount'), I.concat(i, 'mix'), { def: T.mix ?? 100, about: msg('daw-how-much-of-it-you-hear') })] }],
      acts: [mode, Z.lamp(on ? msg('daw-on') : msg('daw-off'), on, Z.LIGHT.in, { 'aria-label': msg('daw-effect-switch', { effect: nice(x.type) }), onclick: () => edit([O.set(I.concat(i, 'on'), on ? 0 : 1)], 'EFFECT') }), h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': msg('daw-remove', { name: nice(x.type) }), onclick: () => act('insert.remove', { t, slot: i }) }, icon('close', 15))] }); });
  const n = ins.filter(x => x && x.type !== 'OFF').length, add = (name, g) => { const slot = window.S88App.insertFree(cur().inserts); if (addEffect(t, name, g) && onFace(cur().inserts[slot]) && Face.wants()) { paint(); Face.open(fxHost({ t, slot }, color(t))); } };
  if (n < M.MAX_INSERTS) out.push({ w: [2, 2, 2], el: h('div', { class: 'g-two' }, h('button', { type: 'button', class: 'g-add', 'data-k': 'addfx', onclick: e => { const el = e.currentTarget, known = new Set(GOOD.flatMap(g => g[1])); menu(el, GOOD.flatMap(([g, l]) => [{ head: g }, ...l.filter(x => offered(x)).map(x => ({ label: nice(x), go: () => add(x, g) }))]).concat('-', { label: msg('daw-all-the-others'), go: () => menu(el, M.offeredInserts().filter(y => !known.has(y.name)).map(y => ({ label: nice(y.name), go: () => add(y.name) }))) }), { label: msg('daw-effects') }); } }, icon('plus', 22), msg('districts-add-effect')), h('button', { type: 'button', class: 'g-add', 'data-k': 'makeroom', title: msg('fxface-make-room-tip'), onclick: e => roomFor(t, e.currentTarget) }, h('span', { 'aria-hidden': 'true', html: window.S88Icons ? window.S88Icons.svg('fx:PUMP', 22) : '' }), msg('fxface-make-room'))) });
  return out;
}

// ======================================================================= Chords
const ROOT = { I: 0, II: 1, III: 2, IV: 3, V: 4, VI: 5, VII: 6 };
const chordName = ch => { const k = M.chordKeys(ch, S()); return k ? k[0].name + (M.CHORD_QUALITY_NAMES[ch.q] ?? '') : ch.deg; };
const hearChord = async ch => { M.start(); const s = S(), ok = t => s.tracks[t] && s.tracks[t].mode === 0, t = ok(U.t) ? U.t : s.tracks.findIndex((_, i) => ok(i)); if (t < 0) return; const ns = await M.spell(ch, [], 48); (ns || []).forEach(n => heard(t, n, 85, 900)); };
const keysPic = ch => { const on = new Set((M.chordKeys(ch, S()) || []).map(x => x.pc)), KB = window.S88Keybed, all = KB.lay(0, 11).keys, c = PAL[4]; return h('span', { 'aria-hidden': 'true', html: `<svg class="k" viewBox="0 0 98 40" preserveAspectRatio="none">${all.filter(k => !k.black).map(k => `<rect class="kb-w" x="${k.x * 98 + 0.5}" y="0.5" width="13" height="39" rx="2" fill="${on.has(k.n) ? c : '#fff'}" stroke="#bfc5c5"></rect>`).join('')}${all.filter(k => k.black).map(k => `<rect class="kb-b" x="${(k.x * 98).toFixed(2)}" y="0.5" width="${(k.w * 98).toFixed(2)}" height="${39 * KB.LONG}" rx="1.500" fill="${on.has(k.n) ? c : '#2b2e32'}"></rect>`).join('')}</svg>` }); };
/** What a chord does where it stands, and what often follows it: choosing one of those writes the next chord. */
function chordHelp(list, prog, at, put) {
  const help = window.S88ChordHelp && window.S88ChordHelp.say(S(), { p: prog, i: at });
  if (!help) return [];
  const follow = next => {
    const chord = { ...list[at], ...next };
    put(list.map((old, i) => i === at + 1 ? chord : old));
    hearChord(chord);
  };
  const last = at === list.length - 1;
  return [{ head: msg(help.does, help.a) }, ...(last ? [] : help.next.map(next => ({ label: chordName(next), go: () => follow(next) })))];
}
/** the chords of the part in front, each a module, then what could come next and who follows */
function chords() {
  const s = S(), sc = sceneAt(U.k), i = s.progs.findIndex(p => p.id === (sc || {}).prog), pr = s.progs[Math.max(0, i)]; if (!pr) return [{ el: h('p', { class: 'none' }, msg('daw-this-song-has-no-chords-yet')), w: [4, 6, 99] }]; const out = [];
  const at0 = ['progs', Math.max(0, i), 'chords'], list = pr.chords, uses = s.sections.filter((_, k) => (sceneAt(k) || {}).prog === pr.id).length, put = n => act('prog.chords', { p: at0[1], chords: n }), deg = list.length ? list[list.length - 1] : null;
  list.forEach((ch, j) => out.push({ w: list.length > 6 ? [1, 2, 99] : [2, 2, 99], el: h('div', { class: 'card chord' }, h('button', { type: 'button', 'data-k': 'ch' + j, title: msg('daw-hear-it-or-change-it'), onclick: e => { hearChord(ch); const el = e.currentTarget, near = M.suggest(j ? [list[j - 1]] : [], s.key || 0, s.scale || 'MAJOR'); menu(el, [...chordHelp(list, at0[1], j, put), { head: msg('daw-goes-well-here') }, ...near.map(q => ({ label: chordName(q), on: q.deg === ch.deg && q.q === ch.q, go: () => { const n = { ...ch, deg: q.deg, q: q.q }; put(list.map((x, y) => y === j ? n : x)); hearChord(n); } })), { head: msg('daw-kind') }, h('div', { style: { display: 'grid', 'grid-template-columns': 'repeat(4,1fr)', gap: '3px', padding: '2px 6px 6px' } }, ['MAJ', 'MIN', '7', 'MAJ7', 'M7', 'SUS4', '9', 'DIM'].map(q => h('button', { type: 'button', class: 'pl-b' + (ch.q === q ? '' : ' pl-q'), onclick: () => { closeMenu(); const n = { ...ch, q }; put(list.map((x, y) => y === j ? n : x)); hearChord(n); } }, { MAJ: msg('daw-chord-major'), MIN: msg('daw-chord-minor') }[q] || M.CHORD_QUALITY_NAMES[q])))], { label: msg('daw-chord') }); } }, chordName(ch)), keysPic(ch),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'pl-b pl-q', style: { 'min-height': '28px', padding: '0 6px !important' }, title: msg('daw-how-long-it-lasts'), onclick: e => menu(e.currentTarget, [2, 4, 8, 16].map(b => ({ label: msg('daw-beats', { value: b }), on: ch.beats === b, go: () => act('chord.beats', { p: at0[1], i: j, beats: b }) }))) }, msg('daw-beats', { value: ch.beats })), list.length > 1 && h('button', { type: 'button', class: 'pl-b pl-q', style: { 'min-height': '28px' }, 'aria-label': msg('daw-remove-chord', { chord: chordName(ch) }), onclick: () => act('chord.remove', { p: at0[1], i: j }) }, icon('close', 13)))) }));
  out.push({ id: 'next', name: msg('daw-next'), sections: [{ w: [2, 2, 2], body: h('div', { class: 'g-list' }, M.suggest(deg ? [deg] : [], s.key || 0, s.scale || 'MAJOR').slice(0, 4).map(q => h('button', { type: 'button', class: 'pl-b', onclick: () => { put(list.concat({ ...q, beats: deg ? deg.beats : 4 })); hearChord(q); } }, icon('plus', 14), chordName(q)))) }] });
  const f = s.tracks.map((tr, t) => ({ tr, t })).filter(x => x.tr.mode !== 3 && x.tr.mode !== 4), no = f.filter(x => (x.tr.follow || 'DEGREE') === 'OFF');
  out.push({ id: 'follow', name: msg('daw-where-they-play'), sections: [{ w: [3, 3, 3], body: h('div', { class: 'g-list words' }, h('p', null, uses > 1 ? msg('daw-these-chords-play-in-places', { count: uses }) : msg('daw-these-chords-play-in', { part: secName(U.k) })), f.length - no.length ? h('p', null, msg('daw-they-move', { name: window.S88L10n.list(f.filter(x => !no.includes(x)).map(x => nice(x.tr.name))) })) : h('p', null, msg('daw-no-sound-follows-them-yet')), no.length > 0 && h('button', { type: 'button', class: 'pl-b', title: no.map(x => nice(x.tr.name)).join(', '), onclick: () => C.exec('follow.adopt') }, msg('daw-make-every-sound-follow')),
    uses > 1 && h('button', { type: 'button', class: 'pl-b', onclick: () => { const own = 'own' + performance.now(); if (s.sections.filter(x => x.scene === sc.id).length > 1 && !act('section.unlink', { k: U.k }, own)) return; if (act('scene.newProg', { k: E.sceneIndex(S(), S().sections[U.k].scene), open: false }, own)) say(msg('daw-only-changes-now', { part: secName(U.k) })); } }, msg('daw-different-chords-for', { part: secName(U.k) }))) }] }); return out;
}

// ======================================================================= Mix
// a console for the whole song (docs/CONSOLES.md): which, how far, where it stands each part, and, asked for, what it does to each
let turning = 0; const deskName = k => k ? k.name : msg('daw-no-console');
const useDesk = async k => { say(k ? msg('daw-mixing') : msg('daw-console-off-what-you-changed-since')); await window.S88C.exec(...(k ? ['mix.console', { value: k.name }] : ['mix.consoleOff'])); if (k) say(msg('daw-undo-brings-your-mix-back', { name: k.name })); paint(); };
const stage = says => { const W = 216, H = 104, sat = !!says.hall, X0 = x => W / 2 + clamp(x, -1, 1) * (W / 2 - 14), all = says.rows.map((r, i) => ({ r, i, x: sat ? r.at[0] / 6 : r.at[0], y: sat ? clamp((r.at[1] - 2) / 12, 0, 1) : r.at[1] }));
  const label = sat ? msg('daw-stage-players') : msg('daw-stage-parts'), put = []; for (const p of all) { let x = X0(p.x), y = H - 26 - p.y * (H - 44); for (let k = 0; k < 8 && put.some(q => Math.hypot(q[0] - x, q[1] - y) < 13); ++k) x += (k & 1 ? -1 : 1) * 13 * (k + 1); x = clamp(x, 8, W - 8); put.push([x, y]); p.X = x; p.Y = y; }
  const box = h('div', { role: 'img', 'aria-label': msg('daw-desk-picture', { label, places: window.S88L10n.list(says.rows.map(r => msg('daw-desk-place', { name: nice(r.name), place: r.said.find(w => /left|right|middle/.test(w)) || '' }))) }) }); box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="display:block"><path d="M4 ${H - 12}Q${W / 2} ${H - 2} ${W - 4} ${H - 12}L${W - 26} 8Q${W / 2} 2 26 8Z" fill="var(--pl-soft)" opacity=".12"/>` + (sat ? `<path d="M${W / 2} ${H - 4}v-9m-4 0h8" stroke="#1c1e21" stroke-width="2" fill="none"/><circle cx="${W / 2}" cy="${H - 16}" r="3.5" fill="#1c1e21"/>` : '') + all.map(p => `<circle cx="${p.X}" cy="${p.Y}" r="6" fill="${color(p.r.t)}"><title>${nice(p.r.name).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title></circle>`).join('') + '</svg>'; return box; };
const deskItem = (k, now) => ({ label: k.name, note: [k.place, k.era].filter(Boolean).join(', '), on: !!now && now.name === k.name, go: () => useDesk(k) });
/** the song's genre's console first, then every one, oldest first */
const deskItems = now => { const A = window.S88App, g = (S().band || {}).genre, mine = g && A.consoleFor(g), year = k => +(/\d{4}/.exec(k.era) || [9999])[0]; return [{ label: msg('daw-no-console'), on: !now, go: () => now && useDesk(null) }, ...(mine ? [{ head: msg('daw-for', { name: nice(g) }) }, deskItem(mine, now)] : []), { head: msg('daw-every-console') }, ...A.consoles().slice().sort((a, b) => year(a) - year(b)).map(k => deskItem(k, now))]; };
const run = async (id, args) => { await window.S88C.exec(id, args); paint(); };
/** a microphone, by its kind: a ribbon's flat case, a condenser's side, a pencil, a stage ball, a plug */
const MIC = { ribbon: '<path d="M7 3h6l1 9H6zM10 12v5M7 17h6"/><path d="M8.5 5h3M8.4 7h3.2M8.3 9h3.4"/>', large: '<rect x="6" y="2" width="8" height="8" rx="3"/><path d="M7 10v6h6v-6M6 6h8"/>', pencil: '<rect x="8.5" y="2" width="3" height="3"/><path d="M8.5 5v12h3V5"/>', stage: '<circle cx="10" cy="6" r="4"/><path d="M8 9.6 9 18h2l1-8.4M6.2 7h7.6"/>', plug: '<path d="M10 2v5M8 7h4v7H8zM10 14v4"/>', box: '<circle cx="10" cy="8" r="6"/><path d="M10 2v12M4 8h12M10 14v4"/>' };
const micPic = m => { const e = h('span', { 'aria-hidden': 'true', style: { display: 'inline-flex' } }); e.innerHTML = `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round">${MIC[m.shape] || MIC.large}</svg>`; return e; };
const micText = m => m ? (m.near ? msg('daw-mic-at', { name: nice(m.m.name), distance: Units.metres(m.near) }) : nice(m.m.name)) : msg('daw-no-microphone');
const micMenu = (el, t) => { const A = window.S88App, own = S().tracks[t].mic; menu(el, [{ label: A.consoleNow() ? msg('daw-the-console-s') : msg('daw-none'), on: !own, go: () => run('track.mic', { t, value: 'OFF' }) }, '-', ...A.mics().map(m => ({ label: nice(m.name), note: m.hint, on: !!own && own.name === m.name, go: () => run('track.mic', { t, value: m.name }) }))], { label: msg('daw-microphone') }); };
function deskCard() {
  const A = window.S88App, now = A.consoleNow(), says = now && A.consoleSays(), pick = h('button', { type: 'button', class: 'pl-b', 'data-k': 'desk', 'aria-haspopup': 'menu', onclick: e => menu(e.currentTarget, deskItems(now)) }, deskName(now), icon('down', 14));
  const c = { id: 'console', name: msg('daw-console'), sections: [{ w: now ? [4, 4, 4] : [2, 2, 3], body: h('div', { class: 'g-list words' }, pick,
    now ? h('div', { style: { display: 'flex', gap: '12px', 'align-items': 'center' } }, knob({ id: 'deskAmount', label: msg('daw-amount'), size: 'small', min: 1, max: 100, def: 100, value: says.amount, color: '#1c1e21', format: v => Units.percent(v),
      set: v => { if (!turning) { turning = 1; A.consoleReady(); } edit(A.consoleAt(v), 'CONSOLE AMOUNT', 'desk'); }, done: () => { turning = 0; paint(); } }), stage(says)) : h('p', { style: { margin: 0, color: 'var(--pl-soft)', 'font-size': '13px' } }, msg('daw-mix-the-song-the-way-a')),
    now && A.mixChanges() && h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'deskLearn', onclick: async () => { await window.S88C.exec('mix.learn', {}); say(msg('daw-learnt-the-next-console-starts-from')); paint(); } }, msg('daw-learn-my-changes')),
    A.habitSongs() > 0 && h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'deskForget', onclick: async () => { await window.S88C.exec('mix.forget', {}); say(msg('daw-forgotten')); paint(); } }, msg('daw-forget-what-it-learnt'))) }] };
  if (!now) return c;
  c.more = () => [{ name: nice(now.name), w: [5, 5, 6], body: h('div', { class: 'g-read', 'data-scroll': 'desk' }, h('p', { style: { margin: '0 0 6px' } }, now.about), h('p', { style: { margin: '0 0 8px', color: 'var(--pl-soft)' } }, msg('daw-method', { settings: window.S88L10n.list(says.whole), basis: now.basis || '' })),
    says.rows.map(r => h('p', { style: { margin: '0 0 7px', 'border-left': '4px solid ' + color(r.t), 'padding-left': '8px' } }, h('b', null, nice(r.name)), ' ' + msg('daw-desk-row', { named: r.part.toLowerCase() === nice(r.name).toLowerCase() ? 'yes' : 'no', part: r.part, places: window.S88L10n.list(r.said) }) + ' ', h('span', { style: { color: 'var(--pl-soft)' } }, msg('daw-desk-why', { why: r.why })), h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'mic' + r.t, 'aria-haspopup': 'menu', 'aria-label': msg('daw-microphone-for', { name: nice(r.name) }), style: { display: 'flex', gap: '5px', 'margin-top': '3px', 'min-height': '28px' }, onclick: e => micMenu(e.currentTarget, r.t) }, r.mic && micPic(r.mic.m), micText(r.mic))))) }];
  return c;
}
/** a label over a menu of named things, one of them or none */
const pickOne = (label, key, all, now, cmd, none) => h('div', null, h('small', { style: { color: 'var(--pl-soft)' } }, label), h('button', { type: 'button', class: 'pl-b', 'data-k': key, 'aria-haspopup': 'menu', 'aria-label': label + ': ' + (now || none), style: { width: '100%', 'justify-content': 'space-between' }, onclick: e => menu(e.currentTarget, [{ label: none, on: !now, go: () => run(cmd, { value: 'OFF' }) }, '-', ...all.map(x => ({ label: x.name, note: x.hint, on: x.name === now, go: () => run(cmd, { value: x.name }) }))], { label }) }, now || none, icon('down', 14)));
/** the console, every channel, the shared effects, and the whole song */
function mix() {
  const s = S(), fx = (s.fx || []).map((f, i) => { if (f.type === 'OFF') return null; return { id: 'ret' + i, name: nice(f.type), actsW: 32, last: 1, sections: [{ w: [3, 3, 6], body: () => fxPic({ fx: i }, '#555a60'), list: [...sharedKnobs(i, { color: '#555a60' }), K(msg('daw-level'), ['fx', i, 'ret'], { def: 60, color: '#555a60' })] }],
    acts: [h('button', { type: 'button', class: 'pl-b pl-q', 'aria-label': msg('daw-change', { name: nice(f.type) }), onclick: e => menu(e.currentTarget, M.FX_TYPES.filter(x => x !== 'OFF').map(x => ({ label: nice(x), on: x === f.type, go: () => act('fx.type', { k: i, value: M.FX_TYPES.indexOf(x) }) }))) }, icon('down', 14))] }; });
  return [deskCard(), ...s.tracks.map((_, t) => Z.channel(t)), ...fx, { id: 'song', name: msg('daw-whole-song'), more: Z.songSet,
    actsW: 94, acts: [h('button', { type: 'button', class: 'pl-b', 'data-k': 'to-reference',
      title: msg('ref-title'), 'aria-label': msg('ref-title'),
      style: { 'min-height': '44px', 'min-width': '44px' },
      onclick: () => C.exec('reference.open') },
      msg('ref-door'))],
    sections: [{ w: [3, 3, 4], body: () => h('div', { class: 'songout' }, h('div', { class: 'fd', 'data-m': 'master' }, fader({ id: 'master', label: msg('daw-song-level'), value: s.master, def: 85, color: '#1c1e21', set: set(['master'], 'SONG LEVEL'), done: paint })), h('div', { class: 'g-list' }, h('button', { type: 'button', class: 'pl-b', title: msg('daw-sets-every-level-and-tone-from'), onclick: balance }, msg('daw-balance-it-for-me')), h('div', { class: 'lamps' }, Z.songLamp()), pickOne(msg('daw-master'), 'era', window.S88App.eras(), (window.S88App.eraNow() || {}).name, 'mix.era', window.S88App.consoleNow() ? msg('daw-the-console-s') : msg('daw-as-it-is')), pickOne(msg('daw-listen-on'), 'listen', window.S88App.speakers(), window.S88App.listening, 'mix.listen', msg('daw-these-speakers')))) }] }];
}
const balance = async () => { const was = S(); say(msg('daw-listening')); await C.exec('mix.smart'); if (S() === was) return say(msg('daw-it-s-already-balanced')); say(msg('daw-balanced-undo-brings-your-levels-back')); };

// ======================================================================= Perform: moves held while the song plays
const MOVES = window.S88L10n.table(() => [
  ['STUTTER', msg('daw-perform-stutter'), msg('daw-perform-stutter-about')],
  ['CHOPPER', msg('daw-perform-chopper'), msg('daw-perform-chopper-about')],
  ['REVERSE', msg('daw-perform-reverse'), msg('daw-perform-reverse-about')],
  ['SHUFFLE', msg('daw-perform-shuffle'), msg('daw-perform-shuffle-about')],
  ['HALF TIME', msg('daw-perform-half-time'), msg('daw-perform-half-time-about')],
  ['SCRATCH', msg('daw-perform-scratch'), msg('daw-perform-scratch-about')],
  ['FILTER DROP', msg('daw-perform-filter-drop'), msg('daw-perform-filter-drop-about')],
  ['BUILD', msg('daw-perform-build'), msg('daw-perform-build-about')],
  ['ECHO OUT', msg('daw-perform-echo-out'), msg('daw-perform-echo-out-about')],
  ['BRAKE', msg('daw-perform-brake'), msg('daw-perform-brake-about')],
  ['BACKSPIN', msg('daw-perform-backspin'), msg('daw-perform-backspin-about')],
  ['BREATH', msg('daw-perform-breath'), msg('daw-perform-breath-about')]
]);
/** moves held while the song plays */
function moves() {
  return [{ w: [6, 8, 99], tall: true, el: h('div', { class: 'moves' }, MOVES.map(([m, n, about], i) => { let on = false; const b = h('button', { type: 'button', class: 'move', 'data-k': 'mv' + i, 'aria-label': msg('daw-hold-it-while-the-song-plays', { value: n, about }) }, n, h('small', null, about));
    const go = () => { if (on) return; if (!playing()) { say(msg('daw-play-the-song-then-hold-a')); return; } on = true; b.classList.add('on'); if (M.flush) M.flush(); M.remix(m, { hold: 1, target: U.only ? U.t : -1 }); }, end = () => { if (!on) return; on = false; b.classList.remove('on'); M.remixStop(); };
    b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); go(); }); b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(); } }); b.addEventListener('keyup', end); b.addEventListener('blur', end); return b; })) },
    { id: 'moveson', name: msg('daw-what-they-move'), sections: [{ w: [3, 3, 3], body: h('div', { class: 'g-list words' }, choice(msg('daw-moves-on'), [[false, msg('daw-everything')], [true, nice(cur().name)]], !!U.only, v => { U.only = v; paint(); }), h('p', null, msg('daw-hold-a-move-while-the-song'))) }] }];
}

// ======================================================================= the sounds
function browse() {
  const old = $('.browse'); if (old) old.remove(); const t = U.t, tr = S().tracks[t], kind = tr.mode === 3 ? 'kits' : 'patches', want = tr.mode === 3 ? 'kit' : 'patch', all = Lib.search('', { kind }).filter(x => x.name !== 'Init' && (tr.mode === 3 || !/drum/i.test(x.family))), key = tr.mode === 3 ? 'group' : 'family', fams = [...new Set(all.map(x => x[key]))];
  let fam = (all.find(x => x.name.toUpperCase() === String((tr.patch || {}).name).toUpperCase()) || {})[key] || fams[0], words = '', now = nice(tr.patch.name);
  const recs = L.loadPresets(kind) || [], byName = new Map(recs.map(p => [String(p.name).toUpperCase(), p])), iconFor = x => { const p = byName.get(x.name.toUpperCase()); return want === 'kit' ? 'synth:KIT' : p ? SI.ofPatch(p.patch || p).id : 'synth:OSC'; };
  const list = h('ul'), nav = h('nav', { 'aria-label': msg('daw-kinds-of-sound') }), close = () => { box.remove(); document.removeEventListener('keydown', esc, true); paint(); const b = $('[data-k=sound]'); if (b) b.focus(); }, esc = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const use = it => { const p = A.presetPicker({ t, for: want }).named(it.name); if (!p) return say(msg('daw-that-sound-isn-t-here')); if (!act('preset.load', { t, for: want, name: it.name })) return; now = it.name; U.tab = 'sound'; U.shut = false; fill(); if (!playing()) { if (M.flush) M.flush(); setTimeout(() => { if (want === 'kit') [0, 2, 1, 2].forEach((n, i) => setTimeout(() => heard(t, n, 105), i * 180)); else [0, 4, 7].forEach((d, i) => setTimeout(() => heard(t, homeNote(tr) + d, 92, 420), i * 190)); }, 120); } };
  const fill = () => { nav.replaceChildren(...fams.map(f => h('button', { type: 'button', 'aria-pressed': String(!words && f === fam), onclick: () => { fam = f; words = q.value = ''; fill(); list.scrollTop = 0; } }, f, h('small', null, all.filter(x => x[key] === f).length)))); const ok = new Set(all); list.replaceChildren(...(words ? Lib.search(words, { kind }).filter(x => ok.has(x)) : all.filter(x => x[key] === fam)).map(x => h('li', null, h('button', { type: 'button', 'aria-pressed': String(x.name.toUpperCase() === now.toUpperCase()), onclick: () => use(x) }, icon(iconFor(x), 22), h('span', null, x.name, h('small', null, x.about || x.group)))))); if (!list.children.length) list.append(h('li', { class: 'none' }, msg('daw-no-sound-is-called-that'))); };
  const q = h('input', { class: 'pl-in', type: 'search', placeholder: msg('daw-find-a-sound'), 'aria-label': msg('daw-find-a-sound'), oninput: () => { words = q.value.trim(); fill(); } });
  const box = h('aside', { class: 'browse', 'aria-label': msg('daw-sounds') }, h('header', null, h('h2', null, nice(tr.name)), q, h('button', { type: 'button', class: 'pl-b', onclick: close }, msg('app-done'))), nav, list); document.body.append(box); fill(); document.addEventListener('keydown', esc, true); q.focus(); const sel = list.querySelector('[aria-pressed=true]'); if (sel) sel.scrollIntoView({ block: 'center' });
}

// ======================================================================= painting: the page made again from the song, the place in it kept
function keep(f) {
  // (the drawer lies under an open room, and can hold a thing of the same name: each is found again where it was)
  const place = e => (e.closest('.room') ? 'room ' : ''), name = e => place(e) + (e.dataset.scroll || 'work' + U.view), all = () => [...document.querySelectorAll('.surface, [data-scroll]')], on = document.activeElement;
  const k = on && on.dataset ? on.dataset.k : null, where = k && place(on), sc = all().map(e => [name(e), e.scrollLeft, e.scrollTop]);
  f();
  for (const e of all()) { const w = sc.find(x => x[0] === name(e)); if (w) { e.scrollLeft = w[1]; e.scrollTop = w[2]; } }
  if (k && document.activeElement !== on) { const e = [...document.querySelectorAll(`[data-k="${CSS.escape(k)}"]`)].find(q => place(q) === where); if (e) e.focus({ preventScroll: true }); }
}
let due = 0;
function paint() { if (due) return; due = requestAnimationFrame(() => { due = 0; if (P.dragging) return; mend(); if (U.host) return U.host(); keep(() => { const dr = drawer(); $('#daw').replaceChildren(barEl(), h('main', { class: 'work' }, U.view === 'arrange' ? arrange() : remix()), dr); dr.fill(); }); line = $('.head2'); }); }
let lastBar = -1, moved = -9999; addEventListener('wheel', () => { moved = performance.now(); }, { passive: true }); addEventListener('touchmove', () => { moved = performance.now(); }, { passive: true });
let line = null, lastPos = '', wasOn = false, wasWait = false;
function frame() {
  requestAnimationFrame(frame); const on = playing(), b = on ? barNow() : at; if (on) at = b;
  if (on && U.view === 'arrange') X.run(U.loop ? secStart(U.k) + Math.max(0, b - from) % Math.max(1, S().sections[U.k] ? S().sections[U.k].bars : 4) : b); if (!U.host) { X.drawFrame(b); window.S88Controls.follow(); window.S88ModelPictures.tick(); N.tick(); }
  if (on !== wasOn) { wasOn = on; if (!on) X.rest(); if (!P.dragging) paint(); }
  const secs = on && (U.loop || U.view === 'remix') ? secStart(U.k) + Math.max(0, b - from) % Math.max(1, S().sections[U.k] ? S().sections[U.k].bars : 4) : b;
  const text = Math.floor(b) + 1 + '.' + (Math.floor(b * 4) % 4 + 1); if (text !== lastPos || !$('.pos')?.textContent) { lastPos = text; const e = $('.pos'); if (e) e.textContent = text; }
  if (line) line.style.transform = `translateX(${clamp(U.view === 'arrange' ? secs : b, 0, bars()) * ppb}px)`;
  if (on && !P.dragging && U.view === 'arrange' && line && b - lastBar > 0.5 | b < lastBar) { lastBar = b; const v = line.closest('.surface'), hd = v.querySelector('.left').offsetWidth, x = secs * ppb; if (v.scrollWidth > v.clientWidth + 4 && performance.now() - moved > 3000 && (x < v.scrollLeft || x > v.scrollLeft + v.clientWidth - hd - 20)) v.scrollLeft = Math.max(0, x - 30); }
  if (U.tab === 'mix' && !U.shut) for (const e of document.querySelectorAll('.fd[data-m]')) { const m = e.dataset.m, v = m === 'master' ? M.masterMeter || 0 : M.meters[m] || 0; e.firstChild.style.setProperty('--m', clamp(1 + Math.log10(Math.max(v, 1e-4)) / 2.4, 0, 1).toFixed(3)); }
  if (U.tab === 'mix' && !U.shut) { const X = (M.status && M.status.mix) || {}; for (const e of document.querySelectorAll('.gr')) { const k = e.dataset.gr, v = on ? Math.abs((k === 'bus' ? X.bus : (X.dyn || [])[k]) || 0) : 0; for (const i of e.children) i.classList.toggle('on', v >= i.dataset.db); } }
  if (U.view === 'remix' && on && U.live) { const wait = b < U.live.due; if (wasWait && !wait) paint(); wasWait = wait;
    if (U.rec) { const n = Math.floor(b); if (U.rec.from == null) U.rec.from = n; while (U.rec.bars.length <= n - U.rec.from) U.rec.bars.push(soundsNow()); U.rec.bars[n - U.rec.from] = soundsNow(); const e = $('.take'); if (e) e.textContent = msg('daw-recording-bars', { count: U.rec.bars.length }); } }
}
let saveTimer = 0;
const flushSong = () => {
  if (!saveTimer) return;
  clearTimeout(saveTimer); saveTimer = 0;
  window.S88KeptSong.put(X.plain());
};
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(flushSong, 600); };
addEventListener('pagehide', flushSong);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushSong(); });
const keys = e => { if (e.target.closest('input, select, textarea') || e.defaultPrevented) return;
  if (C.keyOf(e) === 'f8' && !e.target.closest('.pl-pop')) {
    if (!e.repeat) C.exec('song.tapTempo');
    return e.preventDefault();
  }
  if ((!U.host || U.docked) && N.keys(e)) return e.preventDefault(); const kmAct = KM() ? KM().match(e) : null; if (kmAct === 'transport.toggle' && !e.target.closest('.pl-pop')) { e.preventDefault(); play(); return; } if (kmAct === 'edit.undo') { e.preventDefault(); undo('edit.undo'); return; } if (kmAct === 'edit.redo') { e.preventDefault(); undo('edit.redo'); return; } const cmd = e.metaKey || e.ctrlKey; if (e.key === ' ' && !e.target.closest('.pl-pop')) { e.preventDefault(); play(); } else if (cmd && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(e.shiftKey ? 'edit.redo' : 'edit.undo'); } };

async function openPage() {
  window.S88L10n.onChange(paint);
  await Promise.all([Lib.ready(), L.presetsReady && (typeof L.presetsReady === 'function' ? L.presetsReady() : L.presetsReady)].filter(Boolean)); L.loadPresets('patches'); L.loadPresets('kits');
  songs = await (await fetch('songs/index.json')).json(); songs = songs.filter(x => x.kind !== 'init' && x.tracks > 1);
  try { const known = A.genres ? A.genres() : null; const g = known || (await (await fetch('genres.json')).json()).genres; const names = (Array.isArray(g) ? g.map(x => x.name || x) : Object.keys(g)); styles = STYLES.filter(x => names.includes(x)); if (styles.length < 6) styles = names.slice(0, 14); } catch (e) { styles = ['HOUSE']; }
  const kept = await window.S88KeptSong.get(), old = await window.S88KeptSong.bring(), put = song => C.exec('song.load', { song, fresh: true });
  // (the last song of the page this one replaced: opened if nothing was made here yet, else kept under Songs, Yours)
  if (old) { try { if (put(old.song) !== false) { if (kept) await L.saveSongCopy(); else if (old.video) localStorage.setItem('s88_daw_video', JSON.stringify({ key: String(old.song.id || '') + '|' + old.song.name, proj: old.video })); old.done(); } } catch (e) { console.warn('The last song of the old page was not kept: ' + (e && e.message || e)); } }
  window.S88Daw.hasDraft = !!(kept || old);
  if (kept) put(kept);
  else if (!old && !window.__JUCE__ && new URLSearchParams(location.search).get('demo') !== 'river') put(blank());
  G = window.S88DawSettings({ nice, edit, K, paint }); D = window.S88DawGrid({ U, paint });
  Z = window.S88DawParts({ U, nice, color, tint, edit, act, set, say, paint, K, fxPic, panText, playing, hearSoon });
  N = window.S88DawNotes({ U, nice, color, say, paint, heard, playing, homeNote, padsOf, patAt, perBar, secName, sized, addHere, get enter() { return LENT && LENT.enter; } });
  X = window.S88DawRows({ U, nice, color, tint, edit, act, say, secName, secStart, secBars, sceneAt, chordName, hearChord, bars, playing, paint, card, panText, patAt, perBar, K });
  document.body.prepend(defs()); Doc.listeners.push((why, ops, recorded) => { if (why === 'engine' && !(recorded && recorded.length)) { if ((ops || []).some(o => o.path && o.path[0] === 'tapeTable')) save(); return; } /* (a loop just recorded on the tape is kept without another edit) */ save(); if (!P.dragging) paint(); Face.follow(); }); addEventListener('resize', paint); document.addEventListener('keydown', keys); addEventListener('pointerdown', () => M.start(), { once: true, capture: true });
  if (window.S88KeptSong && window.S88KeptSong.startAutosave) window.S88KeptSong.startAutosave(() => X.plain(), 30000, () => ({ undoLabel: Doc.undoLabel ? Doc.undoLabel() : '', undoCount: Doc.undoCount ? Doc.undoCount() : 0 }));
  LENT = helpers(); { const voice = S().tracks.findIndex(t => t.mode === 4 && (t.clips || []).length); U.t = voice >= 0 ? voice : Math.min(4, S().tracks.length - 1); } paint(); frame(); window.S88Daw.ready = true; // (a song with a recording in it opens with the recording to see)
}
/** another page on the same song (ui/surface.js): it lends paint, and gets the songs, the keys that play and undo, and this page's helpers */
const helpers = () => ({ songMenu, tempoMenu, exportMenu, play, playing, barNow, goBar, heard, hearSoon, homeNote, nice, color, tint, edit, act, set, say, ask, secName, secStart, secBars, sceneAt, patAt, bars, perBar, range, drawNotes, chordName, hearChord, drawer, headEl, keep, K, knobs: sendKnobs, paramKnob, fxPic, fxHost, fxName, onFace, offered, putEffect, sharedKnobs, padEffect, modeOf, addEffect, panText, waveCube, balance, padsOf, secMenu, trackMenu, addTrack, chords, openSong: open, keyMenu, loop: goLoop, remix, moves1: moves, launch, sceneList, stopTake, withPlugs, clipSpans, exportSong, saveDisk: () => window.S88DawFiles.save(LENT), blankSong: blank, sized, paint, GOOD, X, Z, N, D, G, U });
async function lend(host) { U.host = host; await openPage(); return LENT; }
window.S88Daw = { open: openPage, lend, plug, ui: U, paint, ready: false };
})();
