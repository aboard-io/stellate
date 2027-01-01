// THE DAW: the song on one page, for a composer and a remixer (docs/DAW.md). Three things to look at, and no more: the song
// (Arrange: its sounds down, its parts across; Remix: the same parts as buttons), one editor for the thing chosen, and the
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
const { h, icon, fader, choice, menu, closeMenu, defs } = window.S88Plain, P = window.S88Plain, knob = window.S88Controls.control;
if (P) {
  P._waveGroup = Lib?.waveGroup || null;
  P._audio = window.S88Web || null;
}
if (Lib?.waveGroup) window.S88Controls?.setWaveGroup?.(Lib.waveGroup);
const KM = () => window.S88Keymaps;
const pcName = (/** @type {number} */ pc) => musicLabels ? musicLabels.noteName(pc) : M.NOTE_NAMES[pc];
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), S = () => M.song, $ = (/** @type {string} */ q) => document.querySelector(q);
let X = null, Z = null, N = null, D = null, G = null, TR = null; // (D the grid, G any setting: ui/daw-grid.js, ui/daw-settings.js)
// // (the notes: ui/daw-notes.js; the rows along the song: ui/daw-rows.js; an instrument and a channel: ui/daw-parts.js)
const U = { zoom: 1, ppb: 12, bus: null, mark: null, view: 'arrange', t: 0, k: 0, tab: 'sound', pad: 0, sel: [], shut: false, rec: null, live: null, loop: false, open: new Set() };

// ======================================================================= words and colours
const { nice, patchLabel } = window.S88Settings;
const PAL = ['#a66808', '#c64e1c', '#27855a', '#1b7d90', '#3566bf', '#7350bd', '#b83e80', '#a93a38'], tint = (/** @type {string} */ c) => `color-mix(in srgb, ${c} 17%, #fff)`, color = (/** @type {number} */ t) => PAL[t % 8] ?? PAL[0] ?? '#a66808';
/** the colours of the buses, by the names that the song has for them (M.COLORS) */
const HUES = { RED: '#a93a38', ORANGE: '#c64e1c', YELLOW: '#a66808', GREEN: '#27855a', TEAL: '#1b7d90', SKY: '#3566bf', PURPLE: '#7350bd', PINK: '#b83e80' }, busHue = c => HUES[c] || '#555a60', busColor = (/** @type {number} */ k) => busHue(S().buses?.[k]?.color);
const roleOf = tr => { const s = (tr.name + ' ' + (tr.patch && tr.patch.name)).toUpperCase(); return tr.mode === 3 ? 'drum' : tr.mode === 4 ? 'audio' : /BASS|SUB|ACID|CELLO/.test(s) ? 'bass' : /FLUTE|VIOLIN|SAX/.test(s) ? 'lead' : /SING|VOICE|VOCAL|CHOIR|SOPRANO|ALTO|TENOR/.test(s) ? 'voice' : /PAD|STRING|ORGAN|SWARM/.test(s) ? 'pad' : /LEAD|FLUTE|VIOLIN|SYNTH/.test(s) ? 'lead' : 'keys'; };
const deep = (o, path) => path.reduce((x, k) => x == null ? x : x[k], o);
let sayTimer = 0;
/** a message, for as long as it takes to read. It is on the display in the bar, which has nothing under it that is wanted
 * at that moment: anywhere else it would lie over the controls of some room. A press puts it away, and is a press on what was
 * under it there: the key that has just been chosen is pressed again to choose another */
/** what the program says stands on the display. That of a phone has room for the bar and no more, so there it has all that is to the
    right of it: play and record are left */
const place = () => {
  const r = [...document.querySelectorAll('.lcd, .bar .hearing')].map(x => x.getBoundingClientRect()).find(q => q.width || q.height), bar = $('header.bar')?.getBoundingClientRect();
  if (!r || !bar?.width) return null;
  return r.width > 160 ? r : document.dir === 'rtl' ? { left: bar.left + 4, top: r.top, width: r.right - bar.left - 4, height: r.height } : { left: r.left, top: r.top, width: bar.right - r.left - 4, height: r.height };
};
/** a message with the names in it as the page writes them: Added Grand piano for GRAND PIANO. Signs (MIDI, SPL) stay */
const SIGNS = /^(MIDI|SPL|WAV|CPU|VST|PNG|BPM|USB|URL|MPE|LUFS|API)$/;
const plainly = (/** @type {unknown} */ s) => String(s).replace(/\b[A-Z][A-Z0-9'&+-]*(?: [A-Z0-9][A-Z0-9'&+-]*)*\b/g, w => /[A-Z].*[A-Z].*[A-Z]/.test(w) && !w.split(' ').some(q => SIGNS.test(q)) ? nice(w) : w);
const say = (/** @type {string} */ said) => {
  // (that the site has a newer release has its own message, which stays: ui/home.js)
  if (said === msg('app-a-newer-one-is-ready')) return void window.S88Later.newer();
  const s = plainly(said);
  $('.say:not(.newer)')?.remove();
  /** @param {MouseEvent} event */
  const away = ({ clientX, clientY }) => {
    e.remove();
    document.elementFromPoint(clientX, clientY)?.closest('.lcd button')?.click();
  };
  const e = h('div', { class: 'say', onclick: away }, h('span', null, s)), at = place();
  const base = 15 * Math.max(1, parseFloat(getComputedStyle(document.documentElement).fontSize) / 16);
  if (at) Object.assign(e.style, { left: at.left + 'px', top: at.top + 'px', width: at.width + 'px', height: at.height + 'px' });
  else e.classList.add('alone');
  document.body.append(e);
  // (more words are smaller, as far as they can be read; then the display is taller)
  const over = () => e.scrollHeight > e.clientHeight + 1;
  for (let size = base; size >= base * 0.8; --size) { e.style.fontSize = size + 'px'; if (!over()) break; }
  if (at && over()) Object.assign(e.style, { height: 'auto', minHeight: at.height + 'px' });
  // (read aloud from an element that is always there: ui/keymaps.js)
  KM()?.announce(s);
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => e.remove(), Math.max(4000, String(s).length * 70));
};
// what the engine has no memory for, and plays without (M.onLeft): each said once, until nothing is left out
/** @type {Record<string, string>} */
const LEFT_WHAT = { send: 'left-send', sound: 'left-sound', take: 'left-take' };
/** @type {Record<string, string>} */
const LEFT_BARE = { notes: 'left-notes', transitions: 'left-transitions', delays: 'left-delays', loop: 'left-loop', work: 'left-work', song: 'left-song', edit: 'left-edit' };
const leftSay = x => x.kind === 'loopLength' ? msg('left-loop-length', { where: x.where })
  : x.kind === 'effect' ? msg('left-effect', { what: x.what, where: x.where })
  : x.kind === 'instrument' ? msg('left-instrument', { where: x.where })
  : LEFT_WHAT[x.kind] ? msg(LEFT_WHAT[x.kind], { what: x.what })
  : msg(LEFT_BARE[x.kind] || 'left-work');
const toldLeft = /** @type {Set<string>} */ (new Set());
M.onLeft = (list, now = false) => {
  if (!list.length) return void toldLeft.clear();
  const key = x => [x.kind, x.what, x.where].join('/'), fresh = list.filter(x => now || !toldLeft.has(key(x)));
  if (!now) for (const x of fresh) toldLeft.add(key(x));
  if (!fresh.length) return;
  fresh.sort((a,b)=>Number(b.kind==='loopLength')-Number(a.kind==='loopLength'));
  const words = fresh.slice(0, 2).map(leftSay);
  if (fresh.length > 2) words.push(msg('left-more', { n: fresh.length - 2 }));
  say(words.join(' '));
};
// (the song needed more memory than an engine begins with, and has it)
M.onGrown = mb => say(msg('memory-grown', { mb }));
/** a change to the song: by the command that makes it (A.editBy, ui/os/app/shell.js) */
const edit = (ops, label, merge) => { const n = Doc.errors.length, ok = A.editBy(ops, label, merge); if (!ok && Doc.errors.length > n) say(msg('daw-that-can-t-be-done-here')); return ok; };
/** a command, by its name. True when it changed the song */
const act = (id, args, merge) => { const was = S(), n = Doc.errors.length; if (C.exec(id, args, merge ? { merge } : {}) === false) return false; if (Doc.errors.length > n) say(msg('daw-that-can-t-be-done-here')); return S() !== was || Doc.errors.length === n; };
/** a step back or forward, by the graph's commands */
const undo = (id = 'edit.undo') => { if (inHand) return void (id === 'edit.undo' && inHand.undo()); if (C.when(id)) C.exec(id); };
const set = (path, label) => (v, id) => edit([O.set(path, v)], label, id + path.join('.'));

// ======================================================================= the song's shape
const secStart = k => E.sectionStart(S(), k), sceneAt = k => E.sceneOf(S(), k), bars = () => Math.max(1, E.songBars(S()));
const secBars = x => x.bars * (x.repeat || 1);
const patAt = (k, t) => { const sc = sceneAt(k), p = sc ? sc.pats[t] ?? -1 : -1; return p >= 0 && S().tracks[t].patterns[p] ? p : -1; };
const perBar = tr => 16 / (M._internal.DIV_STEPS[tr.div] || 1);
// (a composer's cuts of one part, VERSE/1 and VERSE/2, or VERSE and VERSE B, are one to the eye. A number is a part of its own: Verse 2)
const secName = k => nice(((sceneAt(k) || {}).name || msg('daw-unnamed-part')).replace(/ [A-D]$|\/\d+$| \*$/, ''));
const cur = () => S().tracks[U.t], curPat = () => patAt(U.k, U.t);
const padsOf = tr => (tr.kit || []).map((p, i) => nice(p && p.name && p.name !== 'INIT' ? p.name : msg('daw-pad-number', { index: i + 1 })));
/** every colour and state is worked out from the song, so a choice that no longer exists moves to one that does */
const hasBus = id => id === 'master' || !!S().buses?.[Number(id.slice(3))];const mend = () => { if (U.bus && !hasBus(U.bus)) U.bus = null; if (U.mark && !S().tracks[U.mark.t]) U.mark = null; U.t = clamp(U.t, 0, S().tracks.length - 1); U.k = clamp(U.k, 0, Math.max(0, S().sections.length - 1)); U.pad = clamp(U.pad, 0, Math.max(0, (cur().kit || []).length - 1)); };

// ======================================================================= playing
const playing = () => !!A.playing();
const barNow = () => (M.heardSteps ? M.heardSteps() : 0) / 16;
/** A room that plays music of its own, a lesson's song say, has the bar over everything while it is open: Play, the tempo, the metre,
 * the place and Undo are that music's, and the song behind it is left alone.
 * @param {{ playing(): boolean, play(): void, steps(): number, bpm: number, metre: { num: number, den: number },
 *   undo?(): void, canUndo?(): boolean }} what */
let inHand = null;
const lendBar = what => {
  if (playing()) play();
  const Doc = window.S88Doc, newest = () => Doc.history.at(-1);
  // (Undo takes back what came last: a note written here, or what was put into the song since)
  let mine = newest();
  const song = () => newest() !== mine && Doc.canUndo();
  const lent = Object.assign(Object.create(what), {
    canUndo: () => song() || !!what.canUndo?.(),
    undo: () => { if (song()) C.exec('edit.undo'); else if (what.canUndo?.()) what.undo?.(); },
  });
  const state = () => [lent.playing(), lent.bpm, lent.canUndo()].join();
  let shown = state();
  inHand = A.lent = lent;
  paintBar();
  // (painting the bar paints the room too, which says again that it changed: only what is new is painted)
  const changed = () => { const now = state(); if (now !== shown) { shown = now; window.S88Frames.stir(); paintBar(); } };
  return { changed, wrote() { mine = newest(); }, end() { if (inHand === lent) { inHand = A.lent = null; paintBar(); } } };
};
/** a part goes round only while it is recorded into (ui/daw-playing.js): U.loop. The loop on the ruler is TR's */
const play = () => {
  if (inHand && !playing()) return inHand.play();
  if (playing()) { stopTake(); Live.clear(); U.loop = false; C.exec('transport.stop'); }
  else if (U.view === 'remix') launch(sceneList()[0]);
  else if (U.loop) loopHere();
  else {
    // (with the loop on, a song that stands outside it begins at its start)
    const r = A.barLoop.on() && TR.range();
    if (r && (stopped() < r.from || stopped() >= r.to)) goBar(r.from);
    C.exec('transport.play', { on: true });
  }
  paintBar();
};
const goBar = bar => {
  if (playing()) return void C.exec('transport.locate', { bar });
  const s = E.sectionAt(S(), bar);
  if (!s) return;
  A.U.arrange.at = s.k;
  C.exec('transport.locate', { bar });
};
/** a scene going round, from the next bar, or at once when stopped. Straight to the engine: what is launched is not an edit, so it is no step of undo */
const goRound = i => { from = playing() ? Math.floor(barNow()) + 1 : 0; C.exec('scene.launch', { i, light: true }); return from; };
A.captureLoop = () => U.loop && S().sections[U.k] ? {
  start:secStart(U.k)*16, length:S().sections[U.k].bars*16, origin:from*16
} : null;
const loopHere = () => { const i = E.sceneIndex(S(), S().sections[U.k].scene); if (i >= 0) goRound(i); };
let from = 0; // (the bar a part going round began)
const stopped = () => A.U.arrange.stopBar ?? 0;
const heard = (t, n, v = 95, ms = 260) => C.exec('keys.hear', { t, notes: [n], vel: Math.round(v), ms });
const homeNote = tr => { const all = tr.patterns.flatMap(p => p.notes.map(n => n.n)).sort((a, b) => a - b); return all.length ? all[all.length >> 1] : (n => M.octave(M.song, tr)?.near(n) ?? n)(roleOf(tr) === 'bass' ? 38 : 62); };

// ======================================================================= the menus of the bar
const paintBar = () => U.host();
/** where a tempo stands along its bar: most of the way is for the tempos that most songs have, and the ends of it for the rest */
const TEMPOS = [[0, M.BPM_MIN], [0.2, 60], [0.8, 180], [1, M.BPM_MAX]], leg = k => { const i = Math.max(1, TEMPOS.findIndex(k)); return [TEMPOS[i - 1], TEMPOS[i], i === 2]; };
const tempoWay = {
  to: f => { const [a, b, even] = leg(p => p[0] >= f), x = (f - a[0]) / (b[0] - a[0]); return even ? a[1] + (b[1] - a[1]) * x : a[1] * (b[1] / a[1]) ** x; },
  from: v => { const [a, b, even] = leg(p => p[1] >= v); return a[0] + (b[0] - a[0]) * (even ? (v - a[1]) / (b[1] - a[1]) : Math.log(v / a[1]) / Math.log(b[1] / a[1])); }
};
const tempoNow = () => M.tempoAt(S(), A.tempoCell());
/** as it is said: a point's to the hundredth, and on the way from one to the next a whole number */
const tempoText = (v = tempoNow()) => String(Math.abs(S().bpm - v) < 1e-6 || S().tempo?.some(p => Math.abs(p.bpm - v) < 1e-6) ? Math.round(v * 100) / 100 : Math.round(v));
const tempoLabel = text => msg('app-tempo') + ', ' + Units.bpm(+text);
// Only a pointer has a starting song. A key or typed number always edits the current playhead.
let was = null, speed = null, followTempo = null;
const grabTempo = id => {
  was = { id, song: S(), cell: A.tempoCell() };
  return M.tempoAt(was.song, was.cell);
};
const doneTempo = () => { was = null; if (!P.typing) { followTempo?.(tempoNow()); paint(); } };
const putTempo = (x, id) => {
  const { song, cell } = was?.id === id ? was : { song: S(), cell: A.tempoCell() };
  edit(E.tempoTo(song, x, cell, S()), 'TEMPO', id);
  seen();
  followTempo?.(M.tempoAt(S(), cell));
};
/** the number in the bar: dragged up or right, or pressed for its menu */
const tempoNumber = (number, unit) => {
  speed = number;
  return P.number({ 'data-k': 'tempo-menu', 'data-held': '', 'aria-haspopup': 'menu', title: msg('app-tempo'), 'aria-label': tempoLabel(number.textContent),
    min: M.BPM_MIN, max: M.BPM_MAX, value: grabTempo, set: putTempo, open: e => tempoMenu(e.currentTarget), done: doneTempo }, number, unit);
};
/** On a phone the time is the way to the tempo, which is under it, and to what else sets the time: the bar has no room for each */
const timeButton = (/** @type {Node} */ pos) => {
  const label = tempoLabel(tempoText());
  return h('button', { type: 'button', class: 'lcd', 'data-k': 'time-menu', 'aria-haspopup': 'menu', title: msg('app-tempo'), 'aria-label': label, onclick: (/** @type {MouseEvent & { currentTarget: HTMLElement }} */ e) => timeMenu(e.currentTarget) },
    pos, speed = h('b', null, tempoText()));
};
const timeMenu = (/** @type {HTMLElement} */ el) => tempoMenu(el, ['-', { label: msg('meter-title'), go: () => meterMenu(el) }, { label: msg('app-key-and-scale'), go: () => keyMenu(el) },
  { label: msg('bar-metronome'), check: true, on: !!M.transport.metro, go: () => C.exec('transport.metro') }, { label: msg('app-back-to-start'), go: () => goBar(0) }]);
const tempoMenu = (/** @type {HTMLElement} */ el, /** @type {unknown[]} */ more = []) => {
  const line = P.range({ id: 'bpm', song: 'bpm', label: msg('app-tempo'), min: M.BPM_MIN, max: M.BPM_MAX, step: 1, arrow: 1, fine: 0.1, curve: tempoWay, value: tempoNow(), format: Units.bpm,
    parse: s => { const n = window.S88Typed.measure(s.replace(/(\d),(\d{3})(?!\d)/, '$1$2')).n; if (n == null || n < M.BPM_MIN || n > M.BPM_MAX) { say(msg('tap-range', { min: M.BPM_MIN, max: M.BPM_MAX })); return NaN; } return n; },
    grab: grabTempo, set: putTempo, done: doneTempo });
  const by = (m, sign, label) => h('button', { type: 'button', class: 'pl-b', 'data-k': 'tempo' + m, 'aria-label': label, title: label, onclick: () => { act('tempo.here', { value: tempoNow() * m }); sync(tempoNow()); } }, sign);
  const half = by(0.5, '\u00f72', msg('tempo-half')), twice = by(2, '\u00d72', msg('tempo-twice'));
  let checked;
  const sync = value => {
    if (value !== line.stands()) line.sees(value, !!was);
    if (checked === S()) return;
    checked = S();
    const [lo, hi] = E.tempoFactors(S());
    half.disabled = lo > 0.5; twice.disabled = hi < 2;
  };
  const swing = window.S88Plain.range({ id: 'swing', song: 'swing', label: msg('app-swing'), min: 50, max: 75, def: 50, value: S().swing || 50, format: x => Units.percent(x), set: set(['swing'], 'SWING'), done: paint });
  menu(el, [h('div', { class: 'tempos' }, half, line, twice, swing), S().tempo?.length > 0 && h('p', { class: 'tempo-line' }, msg('tempo-line-too')), ...window.S88Performance.tempoItems(), ...more], { label: msg('app-tempo'), closed: () => { followTempo = null; if (line.classList.contains('turning')) window.S88Hold.cancel(); } });
  followTempo = sync; sync(tempoNow());
};
/** the way to the shelf of rhythms, scales and tunings (ui/room-theory.js), at the end of a menu */
const theoryDoor = (kind, label) => (LENT && LENT.enter ? ['-', { label, go: () => { window.S88Rooms.theoryAt = kind; LENT.enter('room:theory'); } }] : []);
const keyMenu = el => window.S88ScalePick.open(el, theoryDoor('scale', msg('theory-more-scales')));
const exportMenu = el => menu(el, [{ label: msg('daw-the-whole-song'), go: () => exportSong({ mix: true, format: '24' }) }, { label: msg('daw-each-sound-on-its-own'), go: () => exportSong({ mix: false, stems: true, format: '24' }) }, { label: msg('daw-the-notes'), go: () => exportSong({ mix: false, midi: 'written' }) }], { label: msg('daw-export') });
const exportSong = async o => { try { say(msg('daw-making-the-file')); const r = await window.S88ExportPage.ask(o, { progress: p => { const e = $('.say:not(.newer)'); if (e) { clearTimeout(sayTimer); e.textContent = msg('daw-making-the-file-progress', { done: Units.percent(p * 100) }); } } }); say(r.error ? r.line : r.name ? msg('daw-saved', { name: r.name }) : r.line); } catch (e) { say(msg('daw-it-couldn-t-be-exported', { error: e.message })); } };
/** a song opened. False when it was refused: it has been said why, and the song that was here stays */
/** another song in place of this one. entry: the one under Songs, Yours that it is saved in */
const open = (song, name, entry) => { if (!A.setSong({ ...song, id: M.newId() }, name, { label: 'OPEN' })) { paint(); return false; } if (entry) L.setEntry(S().id, entry, S().name); Object.assign(U, { t: 0, k: 0, sel: [], live: null, pad: 0, bus: null, mark: null }); Object.assign(TR.loop, { from: 0, to: 0, on: false }); A.U.arrange.at = 0; home(); setTimeout(home, 200); paint(); return true; };
/** back to bar 1, once the engine has stopped */
const home = () => { if (playing()) return; from = 0; A.U.arrange.stopBar = null; C.exec('transport.locate', { bar: 0 }); };
const songMenu = el => menu(el, window.S88DawFiles.items(LENT, el), { label: msg('daw-song') });
const ask = (el, label, value, done, max = 16) => { const i = h('input', { class: 'pl-in', 'aria-label': label, value, maxlength: max }); const f = h('form', { style: { padding: '8px', display: 'flex', gap: '8px' }, onsubmit: e => { e.preventDefault(); const v = i.value.trim(); closeMenu(); if (v) done(v); } }, i, h('button', { class: 'pl-b' }, msg('app-save'))); menu(el, [f], { label }); i.select(); };
const blank = window.S88DawBlank;

// ======================================================================= the picture of a pattern
const range = p => { let lo = 127, hi = 0; for (const n of p.notes) { lo = Math.min(lo, n.n); hi = Math.max(hi, n.n); } if (hi - lo < 11) { const m = (hi + lo) / 2; lo = m - 6; hi = m + 6; } return [lo, hi]; };
function drawNotes(c, tr, p, x, w, y, ht, steps, style) {
  if (!p.notes.length) return;
  const drum = tr.mode === 3, [lo, hi] = drum ? [0, Math.max(7, (tr.kit || []).length - 1)] : range(p), rh = ht / (hi - lo + 1), sw = w / steps, nh = Math.max(1.6, Math.min(5, rh * 0.8));
  c.fillStyle = style;
  for (let o = 0; o < steps; o += p.len) for (const n of p.notes) { const q = o + n.s; if (q >= steps) continue; c.globalAlpha = 0.5 + n.v / 254; const pos = drum ? n.n : hi - n.n; c.fillRect(x + q * sw, y + pos * rh + (rh - nh) / 2, Math.max(1.4, drum ? Math.min(sw * 0.8, 5) : n.l * sw - 1), nh); }
  c.globalAlpha = 1;
}
/** a picture W by HT px, in the screen's own dots, and HIGH px on the page. It gives how many of those dots a px has */
const seat = (cv, w, ht, high = ht) => {
  const d = Math.min(2, devicePixelRatio || 1), x = Math.round(w * d), y = Math.round(ht * d);
  if (cv.width !== x) cv.width = x;
  if (cv.height !== y) cv.height = y;
  cv.style.width = w + 'px';
  cv.style.height = high + 'px';
  return d;
};
/** the same, empty, to be drawn on. One of that size already keeps its store */
const sized = (cv, w, ht, high) => { const d = seat(cv, w, ht, high), c = cv.getContext('2d'); c.reset?.(); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, ht); return c; };

// ======================================================================= Arrange
/** a sound's head beside its parts as buttons. The song has heads of its own (ui/daw-tracks.js) */
const headEl = t => { const tr = S().tracks[t], c = color(t); return h('div', { 'data-t': t, class: 'head' + (U.t === t ? ' on' : '') + (tr.mute ? ' off' : ''), style: { '--c': c, '--tint': tint(c) }, onclick: e => { if (!e.target.closest('.keys')) TR.choose(t); } },
  h('span', { class: 'tile', title: SI.of(tr).name }, icon(SI.of(tr).id, 20)), h('button', { type: 'button', class: 'name', 'data-k': 'tr' + t, 'aria-pressed': String(U.t === t) }, h('span', null, nice(tr.name))),
  h('span', { class: 'keys' }, TR.mute(t, nice(tr.name), tr), TR.solo(t, nice(tr.name), tr))); };
function removeTrack(el, t) {
  const s = S(), remove = () => act('track.remove', { t });
  const affected = C.exec('track.keyedBy', { t }).tracks.filter(i => TR.midiInto(i) < 0);
  if (!affected.length) return remove();
  menu(el, [{ head: msg('fxface-print-first') }, ...affected.map(i => ({
    label: msg('print-bounce'), off: s.tracks.length >= A.maxTracks(),
    go: () => window.S88Performance.bounce(helpers(), i)
  })), '-', { label: msg('app-remove'), bad: true, go: remove }], { label: nice(s.tracks[t].name) });
}
/** the sounds like what track T plays; on drums, like the drum that is chosen too */
const alikeItems = t => {
  const tr = S().tracks[t];
  if (!A.shelves?.alike || tr.mode === 4 && !tr.clips?.length) return [];
  return [{ label: tr.mode === 3 ? msg('alike-kits-like-this') : msg('alike-sounds-like-this'), go: () => C.exec('library.alike', { t, ...tr.mode === 4 ? { clip: 0 } : {} }) }];
};
/** the rooms a track has: its instrument as large as the page and what it is made of, or its recordings */
const trackRooms = t => (S().tracks[t].mode === 4 ? [{ room: true, label: msg('clips-record-and-edit'), go: () => LENT.enter('room:recording') }] : window.S88DawVoice.items(LENT, t))
  .filter(x => x.room).map(x => ({ ...x, go: () => { TR.choose(t); x.go(); } }));
/** what a track stands at in the room (docs/ROOM.md), and the menu that puts it there, or at something else, or takes it out */
const standName = t => A.standOf(t)?.name || msg('stand-in');
const standMenu = (el, t) => {
  const at = A.standOf(t), like = A.standLike(t), kinds = A.standKinds();
  menu(el, [...C.when('stand.all', {}) ? [{ label: msg('stand-all'), go: () => act('stand.all', {}) }, '-'] : [], ...at ? [{ label: msg('stand-open'), go: () => TR.openAt('sound', t) }, { label: msg('stand-leave'), go: () => act('stand.leave', { t }) }, '-'] : [], { head: at ? msg('stand-plays', { name: at.name }) : msg('stand-put') },
    // (what is most like its sound is first)
    ...[...kinds.filter(k => k.value === like && !at), ...kinds.filter(k => at || k.value !== like)].map(k => ({ label: k.label, off: C.whyNot('stand.put', { t, kind: k.value }) || false, go: () => act('stand.put', { t, kind: k.value }) }))], { label: msg('stand-in') });
};
const trackMenu = (el, t) => {
  const { tracks } = S(), tr = tracks[t], to = msg('daw-name'), own = TR.midiInto(t) < 0, drums = tr.mode === 3;
  const move = by => () => TR.moveTrack(t, t + by);
  const soundItems = [
    ...LENT.enter && own ? trackRooms(t) : [],
    window.S88Bench.item({ t }),
    ...own ? alikeItems(t) : [],
    { label: msg('midi-to') + '…', go: () => TR.midiMenu(el, t) },
    ...own && tr.mode !== 4 && tr.host?.id !== 'tabletop' ? [{ label: tr.host?.id === 'stand' ? msg('stand-plays', { name: standName(t) }) : msg('stand-put') + '…', go: () => standMenu(el, t) }] : [],
    ...own ? [{ label: msg('daw-microphone-item'), go: () => micMenu(el, t) }] : [],
  ].filter(Boolean);
  const perfItems = window.S88Performance.trackItems(helpers(), t).filter(Boolean);
  menu(el, [
    ...own ? [
      { label: drums ? msg('daw-replace-kit') : msg('daw-change-the-sound-item'), go: () => { U.t = t; paint(); U.toSounds(); } },
      { label: msg('daw-change-over-the-song'), go: () => X.laneMenu(el, t) },
      { label: msg('tabs-sound'), items: soundItems },
    ] : [
      TR.openInto(t),
      { label: msg('midi-to') + '…', go: () => TR.midiMenu(el, t) },
    ],
    '-',
    { label: msg('daw-duplicate'), off: tracks.length >= A.maxTracks(), go: () => act('track.duplicate', { t }) },
    { label: msg('daw-rename'), go: () => ask(el, to, nice(tr.name), v => edit([O.set(['tracks', t, 'name'], v)], 'RENAME')) },
    { label: msg('studio-track'), items: [
      { label: msg('daw-move-up'), off: !t, go: move(-1) },
      { label: msg('daw-move-down'), off: t >= tracks.length - 1, go: move(1) },
      ...perfItems.length ? ['-', ...perfItems] : [],
    ] },
    '-',
    { label: msg('app-delete'), bad: true, off: tracks.length < 2, go: () => removeTrack(el, t) }
  ], { label: nice(tr.name) });
};
/** what a part mostly is: one press names it, and a second verse that is not the first is Verse 2 */
const partIds = ['part-intro', 'part-verse', 'part-chorus', 'part-bridge', 'part-break', 'part-drop', 'part-outro'];
const PARTS = window.S88L10n.table ? window.S88L10n.table(() => partIds.map(id => msg(id))) : partIds.map(id => msg(id));
const partNames = k => {
  const s = S(), i = E.sceneIndex(s, s.sections[k].scene), now = secName(k).replace(/ \d+$/, '');
  const name = v => { closeMenu(); act('scene.rename', { i, value: s.scenes.some((q, n) => n !== i && nice(q.name) === v) ? window.S88Names.copyName(s, v) : v }); };
  return h('div', { class: 'chips partnames' }, PARTS.map(v => h('button', { type: 'button', class: 'pl-b pl-q', 'aria-pressed': String(now === v), onclick: () => { if (now !== v) name(v); else closeMenu(); } }, v)));
};
/** how long a part is. One that is several scenes (Build 1/1, Build 1/2) is made longer as a whole, its lines and pictures with it */
const lengthOf = k => {
  const s = S(), [a, b] = E.runOf(s, k), whole = b > a, bars = s.sections.slice(a, b + 1).reduce((n, x) => n + x.bars, 0);
  const can = whole ? [bars / 2, bars, bars * 1.5, bars * 2].filter(n => n % 1 === 0 && n > b - a) : [1, 2, 4, 8, 16];
  return h('div', { style: { padding: '2px 8px 8px' } }, choice(msg('daw-length'), can.map(n => [n, msg('count-bars', { count: n })]), bars, n => { closeMenu(); act('section.bars', { k, bars: n, ...(whole && { whole }) }); }));
};
const secMenu = (el, k) => {
  const s = S(), x = s.sections[k], uses = s.sections.filter(y => y.scene === x.scene).length;
  const split = C.labelOf('section.split'), start = secStart(k), end = start + secBars(x);
  const move = by => () => { U.k = k + by; act('section.move', { k, to: k + by }); };
  const singChoice = () => {
    const tr = s.tracks[U.t];
    if (!tr || !A.W?.sings(tr)) return null;
    const trV = A.W.vowel(tr), eff = M.vowelAt(s, U.t, k), secOwn = x?.vowel?.[U.t] || '';
    /** @type {Record<string, string>} */
    const VOWEL_IDS = { ah: 'voice-vowel-ah', eh: 'voice-vowel-eh', ee: 'voice-vowel-ee', oh: 'voice-vowel-oh', oo: 'voice-vowel-oo' };
    /** @type {[string, string][]} */
    const opts = M.VOWELS.map(v => [v, msg(VOWEL_IDS[v.toLowerCase()] || 'voice-vowel-ah')]);
    return h('div', { style: { padding: '2px 8px 8px' } }, choice(msg('voice-sing-as'), opts, eff, v => {
      closeMenu();
      const want = v === trV ? '' : v;
      if (want !== secOwn) act('section.vowel', { k, t: U.t, value: want });
    }));
  };
  menu(el, [
    { head: uses > 1 ? msg('daw-part-played', { part: secName(k), count: uses }) : secName(k) },
    lengthOf(k),
    singChoice(),
    partNames(k),
    { label: msg('daw-rename'), go: () => ask(el, msg('daw-name'), secName(k), v => edit([O.set(['scenes', E.sceneIndex(s, x.scene), 'name'], v)], 'RENAME PART')) },
    { label: msg('daw-copy-to-vary'), off: !E.sceneRoom(s), go: () => { if (act('section.copy', { k })) { U.k = k + 1; paint(); } } },
    ...end > start + 1 ? [{ label: split, go: () => {
      const bar = Math.floor(playing() ? barNow() : stopped());
      ask(el, split + ' · ' + msg('notes-bar') + ' ' + (start + 2) + '\u2013' + end,
        String(bar > start && bar < end ? bar + 1 : Math.floor((start + end) / 2) + 1), v => {
          const args = { k, at: Number(v) - start - 1 };
          if (C.when('section.split', args)) act('section.split', args);
          else say(C.whyNot('section.split', args));
        });
    } }] : [],
    { label: msg('daw-repeat-it'), go: () => act('section.ghost', { k }) },
    { label: msg('daw-move-earlier'), off: !k, go: move(-1) },
    { label: msg('daw-move-later'), off: k >= s.sections.length - 1, go: move(1) },
    '-',
    { label: msg('daw-chords'), go: () => { U.k = k; U.tab = 'chords'; U.shut = false; paint(); } },
    { label: msg('daw-transition'), go: () => X.transMenu(el, k) },
    '-',
    { label: msg('app-delete'), bad: true, off: s.sections.length < 2, go: () => act('section.remove', { k }) }
  ], { label: secName(k) });
};
/** a section's place for a sound with nothing in it: a pattern it already has, or a new one */
const addHere = (el, k, t) => { const tr = S().tracks[t], used = tr.patterns.map((p, i) => ({ p, i })).filter(x => x.p.notes.length);
  const put = i => { if (act('cell.set', { k, t, p: i })) TR.openCell(k, t); };
  const fresh = () => { const n = tr.patterns.length; if (n >= E.PATTERNS_MAX) return say(msg('daw-this-sound-has-all-the-patterns')); if (act('cell.newNotes', { k, t })) TR.openCell(k, t); };
  if (!used.length) { const e = tr.patterns.findIndex(p => !p.notes.length); if (e >= 0) put(e); else fresh(); return; }
  menu(el, [{ head: msg('daw-in', { name: nice(tr.name), part: secName(k) }) }, { label: msg('daw-new-empty'), go: fresh }, '-', ...used.map(x => ({ label: nice(x.p.name), go: () => put(x.i) }))], { label: msg('daw-add') }); };
/** the room for the bars in BOX, and how wide they are all together before a hand has made them wider */
const headWide = window.S88DawTracks.headWide;
const laneRoom = box => box.clientWidth - headWide(box) - 54;
const laneLeast = box => Math.max(laneRoom(box), bars() * (box.clientWidth < 640 ? 11.5 : 5));
/** how wide a bar of the song is in BOX, at the zoom it has */
const barWide = box => Math.round(laneLeast(box) * U.zoom) / bars();
/** the zoom at which COUNT bars are what is seen in BOX. An address may ask for more bars than a hand can: then all of them fit */
const zoomFor = (box, count) => {
  const room = laneRoom(box), least = laneLeast(box), seen = count < bars() ? room + 54 : room;
  return clamp(seen / count * bars() / least, Math.min(1, room / least), 12);
};
let pen = null;
/** how wide some words are */
const wideOf = (text, font = 12.5) => {
  pen ||= document.createElement('canvas').getContext('2d');
  pen.font = `600 ${font}px "Avenir Next", Avenir, system-ui, sans-serif`;
  return pen.measureText(text).width;
};
/** a name where there is room for it, or a shorter one, or none (ui/music-labels.js nameIn, which the Map has too) */
const fitted = (name, px, font = 12.5) => window.S88MusicLabels.nameIn(name, text => wideOf(text, font) <= px - 11);
/** the bar each part begins at, all in one go: secStart(k) counts from the first each time */
const starts = () => {
  let bar = 0;
  return S().sections.map(x => { const at = bar; bar += secBars(x); return at; });
};
/** The name of the part at the left of what is seen, where its own has gone by: it stays while any of the part is seen. It is made once
 *  for a part, and then only goes along: a scroll asks for this each frame, and to ask how wide it is lays out the page. anew: the page
 *  has been made again */
let holds = null;
function holdName(view, anew = false) {
  const from = view?.scrollLeft;
  if (anew || !holds || holds.view !== view || holds.song !== S() || holds.dressed !== dressed || !holds.held.isConnected || from + 2 < holds.lo || from + 2 >= holds.hi) holds = holdsAt(view, from);
  if (!holds) return;
  const { held, name, began, till, on, wide } = holds, hidden = name == null || began >= from;
  if (held.hidden !== hidden) held.hidden = hidden;
  if (hidden) return;
  // (how wide it is can be asked once it is seen)
  if (wide == null) { held.textContent = name; held.classList.toggle('on', on); held.classList.toggle('tight', till - began < 62); holds.wide = held.offsetWidth; }
  const x = Math.min(0, till - 2 - from - holds.wide);
  if (x !== holds.x) held.style.transform = `translateX(${holds.x = x}px)`;
}
/** the part at FROM, and between which places it is that one. (Parts in a row with one name are one) */
function holdsAt(view, from) {
  const s = S(), held = view?.querySelector('.ruler .secheld');
  if (!held) return null;
  const starting = starts(), end = k => (starting[k] + secBars(s.sections[k])) * U.ppb, at = s.sections.findIndex((_, k) => end(k) > from + 2), same = (j, k) => s.sections[j] && s.sections[k] && secName(j) === secName(k);
  if (at < 0) return { view, held, song: s, dressed, lo: end(s.sections.length - 1), hi: Infinity, name: null };
  let a = at, b = a;
  while (same(a - 1, a)) --a;
  while (same(b, b + 1)) ++b;
  const began = starting[a] * U.ppb, till = end(b);
  return { view, held, song: s, dressed, lo: at ? end(at - 1) : -Infinity, hi: end(at), began, till, name: fitted(secName(a), till - began), on: at === U.k, wide: null };
}
/** the recordings on a track, each from a bar to a bar */
const clipSpans = t => { if (!S().tracks[t].clips?.length) return []; const K = window.S88Clips, T = window.S88Takes, s = S(), clock = K.clock(s, M.tempoMap(s)), of = id => (T && T.info(id)) || {}, take = { rate: id => of(id).rate || 48000, len: id => of(id).frames || 0 }; return (s.tracks[t].clips || []).map(c => ({ c, name: c.name || msg('daw-recording'), from: c.at / 16, to: (of(c.media).frames ? K.geo(c, take, clock).end : c.at + 32) / 16 })); };
/** a new track, made as one of the kinds of the menu (ui/daw-tracks.js) */
/** a rack or a drawn synth on a track of its own, with the list of them beside it to try the others */
const addRack = async () => { const n = S().tracks.length; if (await C.exec('instrument.add', { id: 'rack:sb-chorus6' }) !== false && S().tracks.length > n) { TR.openAt('sound', n); U.toSounds(n, 'racks'); } };
const addTrack = mode => { if (mode === 5) return addRack(); if (mode === 4) { const n = S().tracks.length; if (act('track.add', { mode: 4 }) && S().tracks.length > n) { TR.choose(n); if (LENT.enter) LENT.enter('room:recording'); } return; } const n = S().tracks.length, pre = { 3: ['kit', 'Room kit, sampled'], 1: ['patch', 'Sub bass'], 0: ['patch', 'Grand piano, sampled'] }[mode];
  if (act('track.addPreset', { kind: pre[0], name: pre[1] }) && S().tracks.length > n) { TR.choose(n); U.toSounds(n); } };

// ======================================================================= Remix: the parts as buttons, and what you do kept as a new arrangement
const Live = window.S88DawLive({ U, playing: () => playing(), act: (id, a) => act(id, a), paint: () => paint() }); // (ui/daw-live.js)
const sceneList = Live.list, launch = Live.launch;
const stopTake = () => { if (!U.rec) return; const bars = Live.take(); if (!bars) { say(msg('daw-nothing-was-recorded')); return; }
  if (act('arrange.take', { bars })) { U.view = 'arrange'; U.tab = 'sound'; U.k = 0; say(msg('daw-your-remix-is-the-arrangement-now')); } };
function remix() {
  const s = S(), list = sceneList(), l = Live.now(), on = playing(), wait = on && !!l?.was;
  const top = h('div', { class: 'recbar' }, h('button', { type: 'button', class: 'pl-b rec', 'aria-pressed': String(!!U.rec), onclick: () => { if (U.rec) { stopTake(); C.exec('transport.stop'); Live.clear(); paint(); return; } Live.record(); } }, h('span', { class: 'dot' }), U.rec ? msg('daw-stop-and-keep-it') : msg('daw-record-a-remix')), on && h('button', { type: 'button', class: 'pl-b', 'data-k': 'liveend', 'aria-pressed': String(!!l?.end), title: msg('daw-end-at-the-bar-tip'), onclick: Live.end }, msg('daw-end-at-the-bar')), h('span', { class: 'take' }, U.rec ? msg('daw-recording-now') : msg('daw-press-a-part-to-play-it')));
  const cell = clamp(Math.floor((innerHeight - 64 - 48 - 40 - (U.shut ? 58 : 300)) / (s.tracks.length + 1)) - 7, 34, 60);
  const g = h('div', { class: 'grid', style: { '--ch': cell + 'px', 'grid-template-columns': `${innerWidth < 821 ? 116 : 190}px repeat(${list.length}, minmax(104px, 1fr))` } }, h('div', { class: 'stick' }), list.map(i => h('button', { type: 'button', class: 'part' + (on && l && l.scene === i ? wait ? ' next' : ' on' : ''), 'data-k': 'sc' + i, onclick: () => launch(i) }, nice(s.scenes[i].name.replace(/\/(\d+)$/, ', $1')))));
  s.tracks.forEach((tr, t) => { g.append(h('div', { class: 'stick', style: { '--c': color(t) } }, headEl(t, false)));
    list.forEach(i => { const p = s.scenes[i].pats[t] ?? -1, pat = tr.patterns[p]; if (p < 0 || !pat) { g.append(h('div', { class: 'none', 'aria-hidden': 'true' })); return; }
      const how = on ? Live.state(t, i) : '', cv = h('canvas');
      g.append(h('button', { type: 'button', class: 'clip' + ({ on: ' on', next: ' next', off: ' on next' }[how] || ''), 'data-k': 'cl' + i + '.' + t, 'aria-label': msg('daw-from', { track: nice(tr.name), pattern: nice(pat.name), scene: nice(s.scenes[i].name) }), style: { '--c': color(t) }, 'aria-pressed': String(how === 'on' || how === 'next'), onclick: () => Live.clip(t, i) }, cv));
      const c = sized(cv, 150, 46); cv.style.width = cv.style.height = ''; drawNotes(c, tr, pat, 5, 140, 7, 32, pat.len, '#fff'); }); });
  return [top, h('div', { class: 'surface' }, g)];
}

// ======================================================================= the editors
/** the editor of one tab, put in BOX: every tab but Notes and Chords is modules on one grid (ui/daw-grid.js) */
/** only: the one card of the mixer that is asked for */
function work(tab, box, only = '') {
  if (tab === 'chords') return chords(box);
  // Keep the entire path to a captured pointer connected across paints.
  if (tab === 'notes' && U.tuneClip !== U.t) {
    const tr = S().tracks[U.t], body = box.querySelector('.wave-editor')?.parentElement;
    if (body && tr.mode === 4 && !tr.free && tr.clips?.length) return N.notes(body);
  }
  const color1 = color(U.t), body = h('div', { class: 'body' + (tab === 'notes' ? ' stack' : ''), 'data-scroll': tab, style: { '--c': color1, '--tint': tint(color1) } });
  if (box.querySelector('.wave-editor')) window.S88DawClips.closeEditors(box);
  box.replaceChildren(body);
  if (tab === 'notes') N.notes(body);
  else {
    const list = tab === 'sound' && window.S88DawVoice.singing(U.t) ? window.S88DawSinger.panel(LENT, U.t) : withPlugs(({ sound, effects, mix, video: X.videoMods })[tab](), tab);
    if (tab === 'sound') list.push(...window.S88DawRecord.cards(LENT));
    D.lay(body, list.filter(q => !only || q.id === only));
  }
}
/** modules another file adds to a tab (ui/daw-mixing.js and its like): plug('mix', (g) => [modules]). They come after the tab's own, in the order they are plugged */
const PLUGS = {}, plug = (tab, fn) => { (PLUGS[tab] = PLUGS[tab] || []).push(fn); }, plugged = tab => (PLUGS[tab] || []).flatMap(f => f(LENT) || []).filter(Boolean); let LENT = null;
plug('video', g => window.S88DawVideo.modules(g)); // (ui/daw-video.js waits for it)
plug('mix', g => (S().buses || []).length ? window.S88DawFreeForm.mixModules(g) : []); // (ui/daw-freeform.js waits for it)
plug('sound', g => S().tracks[g.U.t]?.free ? window.S88DawFreeForm.soundModules(g) : []);
/** a tab's modules with those plugged into it: each at the end, or before the first whose id starts with its `before` */
const withPlugs = (l, tab) => { const out = l.filter(Boolean), more = plugged(tab); for (const m of more) { const i = m.first ? Math.min(1, out.length) : m.before ? out.findIndex(x => String(x.id || '').startsWith(m.before) && !more.includes(x)) : -1; if (i < 0) out.push(m); else out.splice(i, 0, m); } return out; };
const card = (title, ...kids) => h('div', { class: 'card' }, title && h('h3', null, title), kids);
const K = (label, path, o = {}) => { const now = deep(S(), path); return knob(Object.assign({ id: path.join('.'), k: path[path.length - 1], label, value: now ?? o.def ?? 0, max: 100, color: color(U.t), set: (v, id) => { set(path, label.toUpperCase())(v, id); if (o.hear) o.hear(); }, done: paint }, o)); };
const patchKnob = (path, key, o) => K(patchLabel(key), path.concat(key), o);
/** where a sound goes, and how much of it goes to each bus (ui/daw-mixing.js) */
/** what a bus or the master is called ('bus0', 'master') */
const busName = id => { if (id === 'master') return msg('daw-master'); const k = Number(id.slice(3)), n = String(S().buses?.[k]?.name || ''); return !n || /^(BUS|SUB|GROUP) \d+$/i.test(n) ? msg('mixing-bus', { index: k + 1 }) : nice(n); };
let ways = null;
const Ways = () => ways ||= window.S88DawMixing(LENT), sendKnobs = (t, o) => Ways().sentTo({ t }).map(k => Ways().sendKnob({ t }, k, o));

function picture(cv, tr) { // a sound's first moments, drawn from its envelope and brightness: a sketch, not a measurement
  const c = sized(cv, 300, 130), op = M.layers(tr.patch).find(o => o.type !== 'OFF' && o.level > 0) || {}, e = op.env || { a: 5, d: 300, s: 60, r: 200 }, br = (tr.patch.cut || 64) / 127, T = Math.max(500, e.a + e.d * 1.5 + 250); cv.style.width = cv.style.height = '';
  c.strokeStyle = 'rgba(255,255,255,.92)'; c.lineWidth = 2.5; c.lineJoin = 'round'; c.beginPath();
  for (let x = 0; x <= 300; ++x) { const t = x / 300 * T, a = t < e.a ? t / Math.max(1, e.a) : e.s / 100 + (1 - e.s / 100) * Math.exp(-(t - e.a) / Math.max(30, e.d) * 2), out = x > 230 ? Math.exp(-(x - 230) / 26) : 1, w = x / 300 * Math.PI * 22; let v = Math.sin(w); for (let k = 2; k < 7; ++k) v += Math.sin(w * k) / k * br ** (k * 0.7); c.lineTo(x, 66 - v * a * out * 34); } c.stroke();
}
/** the 3D wave cube of a layer that reads one (kit/controls.js). at: the layer's path; keys: the settings it moves; still: only to look at */
const waveCube = (at, t, o = {}) => { const op = deep(S(), at), set = window.S88D.tableSets(S()).find(q => q.name === op.table) || M.TABLE_ROM[0], k = at[at.length - 1], keys = ['pos', 'posY', 'posZ']; return window.S88Controls.cube(Object.assign({ id: at.concat('cube').join('.'), label: msg('daw-place-in', { name: nice(op.table) }), color: color(t), set, point: keys.map(q => op[q] ?? 0), wave: ([x, y, z], p) => M.cubeAt(set, x, y, p, z), live: () => window.S88ModLive.cube(at), far: () => window.S88ModLive.cubeFar(at), set3: (v, id) => { edit(keys.map((q, i) => O.set(at.concat(q), v[i])), 'PLACE IN THE CUBE', id); if (!playing()) hearSoon(t); }, done: paint }, o)); };
const soundCard = (tr, what) => {
  const choose = window.S88InstrumentName?.button(U.t, what, SI.of(tr).id);
  const cv = h('canvas');
  if (tr.mode !== 3) picture(cv, tr);
  return h(choose ? 'div' : 'button', { class: 'sound', style: { '--c': color(U.t) },
    ...(!choose && { type: 'button', 'data-k': 'sound', onclick: () => U.toSounds() }) },
    tr.mode !== 3 && cv, h('span', { class: 'kind' }, icon(SI.of(tr).id, 22), SI.of(tr).name),
    choose || [h('strong', null, what), h('small', null, msg('daw-change-the-sound'), icon('down', 14))]);
};
/** the sound that is chosen, as modules, in the order it is made: what it is, its layers, how it plays, filter, shape, colour, then how loud and where to */
// (brief: the cards that the devices show of it while it is not open whole, without the controls that are only in the rest: ui/daw-devices.js)
function seqCards(t) {
  const list = A.roomSequencerForTrack?.(S(), t) || [];
  if (!list.length) return [];
  const openIn = sq => {
    if (sq.openIn === 'lab:machine-builder') {
      if (sq.kind === 'builder' && C.when('builder.open', { t: sq.track })) C.exec('builder.open', { t: sq.track });
      else if (sq.slot >= 0 && C.when('builder.open', { slot: sq.slot })) C.exec('builder.open', { slot: sq.slot });
      LENT.enter?.('lab:machine-builder');
    } else {
      LENT.enter?.({id:'room', table:'@plate=' + sq.slot});
    }
  };
  return list.map(sq => {
    const controls = [];
    controls.push(h('p', { class: 'seq-note', style: { margin: '0 0 6px', fontSize: '12px', opacity: '.82' } }, sq.summary));
    if (sq.editable === 'pins' && sq.slot >= 0) {
      const steps = Math.min(16, Math.max(4, sq.cycleSteps || 16));
      const pinned = new Set((sq.pins || []).map(([p]) => Math.round(p)));
      controls.push(h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '6px' } },
        Array.from({ length: steps }, (_, i) => h('button', {
          type: 'button', class: 'pl-b pl-q',
          'data-k': `seqpin.${sq.slot}.${i}`,
          'aria-pressed': String(pinned.has(i)),
          style: { minWidth: '44px', minHeight: '44px', padding: '0 6px' },
          onclick: () => { act('seq.togglePin', { slot: sq.slot, step: i }); paint(); },
        }, String(i + 1)))));
    } else if (sq.editable === 'steps' && sq.slot >= 0) {
      const dirs = [msg('seq-dir-fwd'), msg('seq-dir-rev'), msg('seq-dir-pend'), msg('seq-dir-rand')];
      controls.push(G.pick(msg('seq-direction'), dirs, sq.seq?.dir || 0, j => { act('seq.set', { slot: sq.slot, key: 'dir', value: j }); paint(); }));
    } else if (sq.editable === 'tape') {
      const barOpts = [1, 2, 4, 8];
      const curBars = S().tapeTable?.bars || 4;
      const idx = Math.max(0, barOpts.indexOf(Number(curBars)));
      controls.push(G.pick(msg('seq-tape-bars'), barOpts.map(b => msg('count-bars', { count: b })), idx, j => { act('room.tape.bars', { value: barOpts[j] }); paint(); }));
      controls.push(h('button', { type: 'button', class: 'pl-b', onclick: () => { act('room.inTime', {}); paint(); } }, msg('tabletop-intime')));
    } else if (sq.editable === 'builder') {
      const locks = ['OFF', 'SCALE', 'CHORD'];
      controls.push(G.pick(msg('builder-lock'), locks, Math.max(0, locks.indexOf(sq.lock || 'OFF')), j => { act('builder.choose', { t: sq.track, control: 'lock', value: locks[j] }); paint(); }));
    }
    const actions = [];
    if (sq.canPrint && sq.printCmd) {
      actions.push(h('button', { type: 'button', class: 'pl-b', 'data-k': 'seqprint.' + sq.id, onclick: () => { act(sq.printCmd.cmd, sq.printCmd.args); paint(); } }, msg('seq-print-notes')));
    }
    if (LENT.enter) {
      actions.push(h('button', { type: 'button', class: 'pl-b', 'data-k': 'seqopen.' + sq.id, onclick: () => openIn(sq) }, msg(sq.openIn === 'lab:machine-builder' ? 'seq-open-builder' : 'seq-open-room')));
      if (sq.openIn === 'lab:machine-builder' && sq.slot >= 0) {
        actions.push(h('button', { type: 'button', class: 'pl-b', 'data-k': 'seqroom.' + sq.id, onclick: () => LENT.enter({id:'room',table:'@plate=' + sq.slot}) }, msg('seq-open-room')));
      }
    }
    if (actions.length) controls.push(h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px' } }, actions));
    return { id: 'roomseq.' + sq.id, name: sq.title, sections: [{ w: [4, 5, 6], body: () => h('div', { class: 'seq-card' }, controls) }] };
  });
}

function sound(brief) {
  const t = U.t, tr = cur(), T = ['tracks', t], c = color(t), hear = () => { if (!playing()) hearSoon(t); };
  const sCards = seqCards(t);
  if (tr.host?.id === 'tabletop') {
    const openBtn = LENT.enter ? [h('button', { type: 'button', class: 'pl-b', 'data-k': 'tabletop.room', onclick: () => LENT.enter('room') }, msg('stand-open'))] : [];
    return [
      ...sCards,
      ...(!sCards.length ? [{ id: 'roomempty' + t, name: nice(tr.name), sections: [{ list: openBtn }] }] : []),
      ...(brief ? [] : [levelMod(t, msg('daw-level'), () => [])]),
    ];
  }
  if (tr.host?.id === 'builder') {
    return [
      ...sCards,
      ...(brief ? [] : [levelMod(t, msg('daw-level'), () => [])]),
    ];
  }
  if (tr.mode === 4) return tr.free ? [] : window.S88DawVoice?.recordings ? window.S88DawVoice.recordings(LENT, t) : [{ el: h('p', { class: 'none' }, msg('daw-this-row-plays-recordings'), h('br'), LENT.enter && h('button', { type: 'button', class: 'pl-b', 'data-k': 'recs', onclick: () => LENT.enter('room:recording') }, msg('daw-record-and-edit'))), w: [4, 6, 99] }];
  if (tr.mode === 3) return [...sCards, ...drums(tr, t, brief)];
  if (tr.host?.id === 'stand') {
    const T = window.S88Tabletop, tbl = A.tabletop?.(), sl = tr.host.state?.slot, thing = tbl && T?.at(tbl, sl);
    if (thing) {
      const k = T.kind(thing.kind), title = T.called(tbl, thing);
      const dials = (k.dials || []).map(d => {
        const val = T.value(thing, d.id);
        if (d.curve === 'choice' && d.marks?.length) {
          const idx = d.marks.reduce((b, m, j) => (Math.abs(m[0] - val) < Math.abs(d.marks[b][0] - val) ? j : b), 0);
          return G.pick(nice(d.name), d.marks.map(m => m[1]), idx, j => { act('room.set', { slot: sl, key: d.id, value: d.marks[j][0] }); hear(); });
        }
        return knob({
          id: 'room.' + sl + '.' + d.id, k: 'room.' + d.id, label: nice(d.name),
          value: val, min: 0, max: 100, def: d.rest, color: c,
          format: v => T.shown(d, v),
          set: (v, id) => { act('room.set', { slot: sl, key: d.id, value: Math.round(v * 10) / 10 }, id); hear(); },
          done: paint,
        });
      });
      const presetPick = k.presets?.length ? [G.pick(msg('app-preset'), k.presets.map(p => p[0]), 0, j => { act('room.preset', { slot: sl, name: k.presets[j][0] }); hear(); })] : [];
      const openBtn = LENT.enter ? [h('button', { type: 'button', class: 'pl-b', 'data-k': 'stand.room', onclick: () => LENT.enter({id:'room',table:'@plate=' + sl}) }, msg('stand-open'))] : [];
      return [
        ...sCards,
        { id: 'roombody' + t, name: title, most: 8, sections: [{ list: [...dials, ...presetPick, ...openBtn] }] },
        ...(brief ? [] : [{ el: soundCard(tr, title), w: [2, 2, 2] }, levelMod(t, msg('daw-level'), () => [])]),
      ];
    }
  }
  const rack = window.S88Hosts?.face(S(), t);
  if (rack?.slots.length) {
    const name = window.S88Hosts.at(S(), t).name;
    return [...sCards, { id: 'instrument' + t, name, most: 8,
      sections: [{ list: [...window.S88Controls.instrument(LENT, t), G.one(['tracks', t, 'patch', 'rackCube'], G.PF.fields.rackCube, c, { label: msg('daw-knobs-follow-the-cube') })].filter(Boolean) }] },
      { el: soundCard(tr, name), w: [2, 2, 2] },
      levelMod(t, msg('daw-level'), () => [])];
  }
  const PP = T.concat('patch'), ops = M.layers(tr.patch);
  const i = ops.flatMap((o,k) => !o.instrument && o.type !== 'OFF' && o.level > 0 ? [k] : []), pic = Z.shapeOf(tr), wc = i.find(k => ops[k].type === 'TABLE'), every = (at, F, name, only, o) => G.every(at, F, c, name, { only, ...o });
  /** one envelope for every layer. One layer has its own place in the song, and several have one between them (ui/os/app/midi-knobs.js) */
  const env = (label, f) => {
    const q = window.S88App.layersShape(t, f), alone = i.length === 1 && PP.concat('ops', i[0], 'env', f).join('.');
    const e = knob({ id: alone || 'env.' + f, song: alone || `tracks.${t}.env:${f}`, k: f, label, value: q.value * 100, ofSong: v => q.place(v) * 100, color: c,
      format: v => (q.own() ? msg('envelope-kind-natural') : f === 's' ? Units.percent(v) : Units.ms(q.read(v / 100))),
      set: (v, id) => { edit(q.ops(v / 100), 'SHAPE', id + f); hear(); }, done: paint });
    e.reads = (k, u) => window.S88App.layersShape(t, k).read(u); return e;
  };
  const { pick, group, layer } = G;
  const layers = (brief ? i.slice(0, 1) : i).map((k, j) => { const q = PP.concat('ops', k), op = ops[k], si = SI.ofOp(op), F = M.KINDS[op.type] && M.kindFields(op) || [], own = F.filter(([key]) => key !== 'fm' || op.type !== 'FM6').map(([key, label, tip]) => K(nice(label), q.concat(key), { max: /^pos/.test(key) || key === 'dens' ? 127 : 100, def: 50, hear, about: tip })), models = M.KINDS[op.type]?.models;
    if (op.type === 'FM6') {
      const waves = [msg('daw-fm-sine'), msg('daw-fm-signed'), msg('daw-fm-half'), msg('daw-fm-half-square'),
        msg('daw-fm-double'), msg('daw-fm-double-signed'), msg('daw-fm-double-abs'), msg('daw-fm-double-square'), msg('daw-fm-abs')];
      const change = (/** @type {string} */ key, /** @type {number | number[]} */ v) => { edit([O.set(q.concat(key), v)], 'FM'); hear(); paint(); };
      for (let n = 0; n < 6; ++n) {
        own.push(pick(msg('daw-fm-wave', { index: n + 1 }), waves, op.fmWave?.[n] ?? 0, (/** @type {number} */ v) => {
          const next = deep(S(), q)?.fmWave?.slice() ?? [0, 0, 0, 0, 0, 0];
          next[n] = v;
          change('fmWave', next);
        }, q.concat('fmWave', n).join('.')));
      }
      own.push(pick(msg('daw-fm-envelope'), [msg('daw-fm-chip'), msg('daw-fm-db')], op.fmDb ?? 0, (/** @type {number} */ v) => change('fmDb', v), q.concat('fmDb').join('.')));
    }
    const base = [K(msg('daw-level'), q.concat('level'), { hear }), K(msg('daw-fine-tune'), q.concat('fine'), { min: -100, max: 100, def: 0, mid: true, hear, format: v => Units.cents(v) }), K(msg('daw-touch'), q.concat('vel'), { def: 50, about: msg('daw-how-much-playing-harder-changes-it') })];
    return { id: 'model' + t + '.' + k, name: si.name + (i.length > 1 ? ' ' + (j + 1) : ''), icon: si.id, actsW: models && models.length > 1 && !op.inst ? 130 : 0, acts: [models && models.length > 1 && !op.inst && h('label', { class: 'fmode' }, h('select', { class: 'pl-pick', 'aria-label': msg('daw-which-model'), onchange: e => { edit([O.set(q.concat('wave'), e.target.selectedIndex)], 'MODEL'); hear(); } }, models.map((n, z) => h('option', { selected: (op.wave || 0) === z }, nice(n)))))],
      sections: [{ list: own.length && op.type !== 'TABLE' ? own : base }], extra: brief ? [] : [...(own.length && op.type !== 'TABLE' ? base : []), K(msg('daw-place'), q.concat('pan'), { min: -100, max: 100, def: 0, mid: true, shape: 'dial', hear, format: panText }), K(msg('daw-copies-apart'), q.concat('detune'), { def: 0, hear }), K(msg('daw-chorus'), q.concat('chorus'), { def: 0, hear })], more: have => D.parts([own.length && op.type !== 'TABLE' ? group(si.name, base) : null, ...layer(q, c, k)], have) }; });
  const plays = () => [patchKnob(PP, 'glide', { max: 1000, def: 0, about: msg('daw-slides-from-note-to-note') }), K(msg('daw-loose'), T.concat('human'), { def: 0, about: msg('daw-how-far-from-the-grid-it') })];
  return [...sCards, brief ? {} : { el: soundCard(tr, tr.patch.name === 'INIT' ? msg('daw-plain-sound') : nice(tr.patch.name)), w: [2, 2, 2] }, ...Z.instrument(t), wc != null && { id: 'cube', name: msg('daw-place-in-the-waves'), sections: [{ w: [3, 3, 5], body: () => waveCube(PP.concat('ops', wc), t),
      list: window.S88Controls.cubeChoices(wc, ops[wc].table, nice, (id, args) => {
        A.U.track = t; act(id, args); paint();
      }) }] }, ...layers,
    !brief && { id: 'play' + t, name: msg('daw-section-playing'), sections: [{ list: plays() }], extra: brief ? [] : [K(msg('daw-length'), T.concat('decay'), { def: 50, mid: true, hear, shape: 'dial' }), patchKnob(PP, 'accent', { def: 50, hear })], more: have => D.parts([...every(T, G.TF, msg('daw-in-time-hint'), ['follow', 'div', 'groove', 'human', 'shuffle', 'clock'], { lists: { div: M.DIVS } }), ...every(PP, G.PF, msg('daw-how-it-plays'), ['algo', 'glide', 'glideMode', 'keep', 'priority', 'again', 'voices', 'accent', 'choke', 'player', 'handling', 'board', 'sympathy', 'hammerNoise', 'speech', 'drv', 'chip', 'rackCube']), ...(!pic && i.some(k => window.S88ModelShapes.of(ops[k])) ? every(PP, G.PF, msg('parts-microphones'), G.MICS) : []), ...every(T, G.TF, 'MIDI', ['midiCh', 'midiPort', 'midiOutCh', 'midiLocal'])], have) },
    { id: 'filter' + t, name: msg('daw-filter'), sections: [{ list: [patchKnob(PP, 'cut', { max: 127, def: 110, hear, about: msg('daw-how-much-of-the-top-you') }), M.filterUses(M.FILTERS.indexOf(tr.patch.filter) >= 0 ? M.FILTERS.indexOf(tr.patch.filter) : tr.patch.filter | 0, 'res') && patchKnob(PP, 'res', { max: 127, def: 10, hear, about: msg('daw-a-peak-where-the-top-is') }), patchKnob(PP, 'fenv', { min: -127, max: 127, def: 0, mid: true, hear, about: msg('daw-opens-or-shuts-as-each-note') }), patchKnob(PP, 'keytrack', { max: 100, def: 30, hear, about: msg('daw-high-notes-are-brighter') }), G.one(PP.concat('fshape'), G.PF.fields.fshape, c)] }], more: have => D.parts(G.filters(PP, c), have) },
    i.length > 0 && { id: 'shape' + t, name: msg('daw-shape'), most: 4, sections: [{ list: [env(msg('daw-attack'), 'a'), env(msg('daw-decay'), 'd'), env(msg('daw-hold'), 's'), env(msg('daw-release'), 'r')] }], more: have => [{ name: msg('daw-all-of-it'), list: [K(msg('daw-length'), T.concat('decay'), { def: 50, mid: true, hear, shape: 'dial', about: msg('daw-all-of-it-shorter-or-longer') })] }, ...D.parts(i.flatMap((k, j) => every(PP.concat('ops', k, 'env'), G.OPF.fields.env, SI.ofOp(ops[k]).name + (i.length > 1 ? ' ' + (j + 1) : ''))), have)] },
    !brief && { id: 'colour' + t, name: msg('daw-colour'), sections: [{ list: [patchKnob(PP, 'drive', { max: 127, def: 0, hear }), patchKnob(PP, 'grit', { max: 127, def: 0, hear }), patchKnob(PP, 'age', { max: 127, def: 0, hear, about: msg('daw-drift-and-wear') }), patchKnob(PP, 'width', { def: 30, hear })] }], more: have => D.parts(every(PP, G.PF, msg('daw-colour'), G.COL, { lists: { rate: M.DAC_RATES } }), have) },
    !brief && !!tr.patch.filter2 && { id: 'filter2' + t, name: msg('daw-second-filter'), sections: [{ list: [patchKnob(PP, 'cut2', { max: 127, def: 127, hear, about: msg('daw-how-much-of-the-top-is') }), M.filterUses(tr.patch.filter2 | 0, 'res') && patchKnob(PP, 'res2', { max: 127, def: 0, hear }), patchKnob(PP, 'fenv2', { min: -127, max: 127, def: 0, mid: true, hear, about: msg('daw-how-far-the-filter-s-shape') }), G.one(PP.concat('fshape2'), G.PF.fields.fshape2, c), patchKnob(PP, 'push', { min: -24, max: 24, def: 0, mid: true, hear, format: v => Units.db(v), about: msg('daw-louder-or-softer-into-the-drive') })] }], more: have => D.parts(every(PP, G.PF, msg('daw-second-filter'), G.FILT2), have) },
    !brief && levelMod(t, msg('daw-level'), have => D.parts(every(PP, G.PF, msg('daw-before-the-effects'), ['level', 'gain', 'panMode']), have))];
}
/** how loud a sound is, and how much of it goes to each bus */
const levelMod = (t, name, more, extra = []) => { const T = ['tracks', t]; return { id: 'level' + t, name, sections: [{ list: [K(msg('daw-level'), T.concat('level'), { def: 80 }), ...extra, ...sendKnobs(t)] }], more: have => [...D.parts([G.group(msg('daw-place'), [K(msg('daw-place'), T.concat('pan'), { min: -100, max: 100, def: 0, mid: true, shape: 'dial', format: panText }), G.one(T.concat('width'), G.TF.fields.width, color(t))])], have), ...more(have)] }; };
const panText = Units.pan;
let hearAt = 0; const hearSoon = (t, pad) => { const n = performance.now(); if (n - hearAt < 170) return; hearAt = n; if (M.flush) M.flush(); heard(t, pad ?? homeNote(S().tracks[t])); };
function drums(tr, t, brief) {
  const names = padsOf(tr), pd = U.pad, P0 = ['tracks', t, 'kit', pd], pt = tr.kit[pd], c = color(t), hear = () => hearSoon(t, pd), layers = M.layers(pt);
  const ops = layers.flatMap((o,k) => o.type !== 'OFF' && o.level > 0 && o.env ? [k] : []);
  const d0 = ops.length ? layers[ops[0]].env.d : 100;
  const Env = window.S88EnvelopeBox, env = { t, pad: pd, which: Env.places(t, pd)[0].which };
  const len = knob({ id: 'pad.len', label: msg('daw-length'), value: Math.cbrt(d0 / 8000) * 100, ofSong: v => Math.cbrt(v / 8000) * 100, color: c, format: v => Units.ms((v / 100) ** 3 * 8000), set: (v, id) => { const n = Math.round((v / 100) ** 3 * 8000); edit(ops.map(k => O.set(P0.concat('ops', k, 'env', 'd'), clamp(Math.round(d0 > 0 ? layers[k].env.d * n / d0 : n), 0, 10000))), 'PAD LENGTH', id); hear(); }, done: paint });
  /** and with More, the way to sounds that are like this one */
  const alike = l => !A.shelves?.alike || !l[0] ? l : [{ ...l[0], list: [...l[0].list, h('button', { type: 'button', class: 'pl-b', 'data-k': 'padalike', onclick: () => C.exec('library.alike', { t, pad: pd }) }, msg('alike-sounds-like-this'))] }, ...l.slice(1)];
  return [{ id: 'pads', title: window.S88InstrumentName?.button(t, nice(tr.name), 'synth:KIT'), name: msg('daw-pads'), actsW: 130, acts: [h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'sound', onclick: () => U.toSounds() }, msg('daw-change-the-kit'), icon('down', 13))], sections: [{ w: [4, 5, 99], body: w => h('div', { class: 'pads', style: { 'grid-template-columns': `repeat(${clamp(Math.floor(w / 80), 2, Math.max(4, Math.ceil(names.length / 2)))}, 1fr)` } }, names.map((n, k) => h('button', { type: 'button', class: 'padb', 'data-k': 'pad' + k, 'aria-pressed': String(k === pd), onpointerdown: () => heard(t, k, 110), onclick: e => { if (!e.detail) heard(t, k, 110); U.pad = k; paint(); } }, icon(window.S88DrumIcons.of(tr.kit[k]), 20), h('span', null, n)))) }] },
    { id: 'pad' + t, name: names[pd], sections: [{ list: [patchKnob(P0, 'level', { max: 127, def: 90, hear }), patchKnob(P0, 'note', { min: 12, max: 84, def: 36, hear, format: v => M.noteName(v) }), patchKnob(P0, 'cut', { max: 127, def: 110, hear }), M.filterUses(pt.filter | 0, 'res') && patchKnob(P0, 'res', { max: 127, def: 10, hear }), ...(ops.length ? [Env.strip(env), !Env.drawn(env) && len] : []), patchKnob(P0, 'drive', { max: 127, def: 0, hear }), patchKnob(P0, 'grit', { max: 127, def: 0, hear })] }], more: have => alike(D.parts([...G.every(P0, G.PF, c, msg('daw-the-pad'), { skip: ['ops', 'lfo', 'mod', 'material', 'materialOrigin', 'materialMix', 'speech', 'trackIn'] }), ...ops.flatMap(k => G.layer(P0.concat('ops', k), c, k))], have)) },
    ...brief ? [] : padEffects(t, pd),
    !brief && levelMod(t, msg('daw-whole-kit'), () => D.parts(G.every(['tracks', t], G.TF, c, msg('daw-in-time-hint'), { only: ['div', 'groove', 'human', 'shuffle', 'clock'], lists: { div: M.DIVS } })), [K(msg('daw-length'), ['tracks', t, 'decay'], { def: 50, mid: true, hear, shape: 'dial' })])];
}

// ======================================================================= Effects
const Fx = window.S88DawEffects;
/** an effect at the end of a sound's chain */
const addEffect = (at, name, group, m = 'fx+' + performance.now()) => {
  if (typeof at === 'number') at = { t: at };
  if (written(name)) return putEffect(at, name, m);
  const x = Fx.make(name, group), n = window.S88App.insertFree(window.S88App.insList(S(), at));
  const done = act('insert.add', { ...at, type: name }, m) &&
    (group?.part == null || act('insert.lab', { ...at, slot:n, type:name, p:x.p }, m));
  if (done) KM()?.announce(msg('daw-effect-added', { name: nice(name) }));
  return done;
};
const listed = (sel, min) => { sel.sees = v => { sel.selectedIndex = Math.round(v) - min; }; return sel; }; // (a list a picture's handle turns)
const paramKnob = (path, q, o) => window.S88Controls.tag(paramKnob1(path, q, o), '', nice(q.label)), paramKnob1 = (path, q, o = {}) => q.list ? h('label', { style: { display: 'flex', 'flex-direction': 'column', 'align-items': 'center', gap: '7px', width: '100px', 'font-size': '13px', 'font-weight': 600 } }, listed(h('select', { class: 'pl-pick', 'data-k': path.join('.'), 'aria-label': nice(q.label), style: { width: '100px' }, onchange: e => { const v = q.min + e.target.selectedIndex; if (o.set) o.set(v); else edit([O.set(path, v)], q.label); } }, q.list.map((x, i) => h('option', { selected: Math.round(deep(S(), path) ?? q.def) === q.min + i }, Face.lengthOf(deep(S(), path.slice(0, -2)), x, nice, S())))), q.min), nice(q.label)) : K(nice(q.label), path, Object.assign({ min: q.min, max: q.max, def: q.def, mid: q.min < 0 }, o));
/** what an effect does, drawn, with a handle on two of its settings (ui/kit/fx-pictures.js). at: {t, slot}, {t, pad} or {g, slot} */
const fxAt = at => at.g === -1 ? ['mix', 'inserts', at.slot] : at.g != null ? ['buses', at.g, 'inserts', at.slot] : at.pad != null ? ['tracks', at.t, 'kit', at.pad, 'strip', 'inserts', at.slot || 0] : ['tracks', at.t, 'inserts', at.slot];
const fxPic = (at, c) => { const path = fxAt(at); return window.S88FxPictures.view({ id: path.join('.'), song: S, get: () => deep(S(), path), color: c, nice, knob: k => path.concat(k === 'div' ? k : ['p', k]).join('.'), done: paint,
  put: (k, value, merge, label) => C.exec(k === 'div' ? 'insert.div' : 'insert.param', { slot: 0, ...at, ...(k !== 'div' && { k }), value }, { merge, label }) }); };
/** what the face and the strip of an effect ask of this page (ui/kit/fx-face.js) */
const fxHost = (at, c) => { const path = fxAt(at); return { id: path.join('.'), at, color: c, song: S, nice, paint, get: () => deep(S(), path),
  run: (cmd, args, merge, label, how) => C.exec(cmd, { slot: 0, ...at, ...args }, { ...(merge && { merge }), label, ...how }), remove: () => act('insert.remove', { slot: 0, ...at }),
  picture: () => fxPic(at, c), sound: () => { U.t = at.t; U.tab = 'sound'; paint(); } }; };
/** what an effect is called: one written in SPL by its own name */
const fxName = x => x.ext?.name || (x.type === 'USER' ? nice(String((S().micro || [])[x.prog]?.name || x.type)) : nice(x.type));
const Face = window.S88FxFace, onFace = x => !!x && x.type !== 'OFF' && Face.sheetOf(x, S()).declared;
/** a factory effect that is written in SPL and is not one of the machine's: the song gets its own copy */
const written = n => (window.S88Micro.OWN || {})[n];
/** a factory effect at the end of the chain of a track {t} or a bus {g} */
const putEffect = (at, name, m) => (written(name) ? act('insert.program', { ...at, prog: JSON.parse(JSON.stringify(written(name))) }, m) : act('insert.add', { ...at, type: name }, m));
/** this sound dips when another hits: a keyed Duck in Limitlab */
const makeRoom = (t, args) => {
  const slot = window.S88App.insertFree(S().tracks[t].inserts);
  if (!act('insert.makeRoom', { t, ...args })) return;
  paint();
  if (Face.wants()) Face.open(fxHost({ t, slot }, color(t)));
};
/** which sound it is that this one makes room for. The drums first */
const roomFor = (t, el) => {
  const all = S().tracks.map((x, i) => [x, i]).filter(([, i]) => i !== t).sort((a, b) => (b[0].mode === 3) - (a[0].mode === 3));
  if (!all.length) return say(msg('fxface-make-room-none'));
  menu(el, all.map(([x, i]) => {
    const pad = x.mode === 3 ? padsOf(x).findIndex(name => /\b(kick|bass drum|bd)\b/i.test(name)) : -1;
    return { label: nice(x.name) + (pad >= 0 ? ' · ' + padsOf(x)[pad] : ''), go: () => makeRoom(t, { key: i, keyPad: pad }) };
  }), { label: msg('fxface-make-room') });
};
function padEffects(t,pad) {
  return [Fx.card(LENT,{t,pad},padsOf(cur())[pad])];
}
/** the effects there are (ui/daw-effects.js): the one that is chosen goes to the end of the chain of a track {t} or a bus {g} */
function effectMenu(el, at, add = (name, kind) => { const slot = window.S88App.insertFree(window.S88App.insList(S(),at));
  if (!addEffect(at,name,kind)) return;
  if (name === 'LOOPLAB') return openLooplab(at.t,slot);
  paint(); }) {
  const track = at.t != null, label = track ? msg('mixer-add-effect-to', { name: nice(S().tracks[at.t].name) }) : msg('districts-add-effect');
  // (what ducks a sound is found by the words for it, and not a compressor that hears nothing but itself. The kick is one press)
  const room = (id, name, go) => ({ id, kind: 'labs', icon: 'fx:LIMITLAB', name: msg(name), about: msg('fxface-make-room-tip'), words: msg('effects-words-room'), go });
  const kick = track && window.S88App.kickOf(S(), at.t);
  Fx.open(el, { g: LENT, label, names: M.offeredInserts(track && at.pad == null).map(y => y.name), circuits: true, add, heard: (name, kind) => Fx.heardOn(LENT, at, name, kind),
    more: track ? [kick && room('kick', 'fxface-make-room-kick', () => makeRoom(at.t, kick)), room('room', 'fxface-make-room', () => roomFor(at.t, el))].filter(Boolean) : [], library: track && LENT.find ? () => { U.t = at.t; paint(); LENT.find('effects'); } : null });
}
/** a setting under its whole name, and its value in hertz, decibels or milliseconds, where the effect says what they are: [setting, options] */
function inUnits(x, q, k, o) {
  // (what bends a filter is another thing in each of its types)
  const real = q.list ? null : Face.sheetOf(x, S()).params[k];
  if (!real || real.scale === 'plain') return [q, o];
  return [{ ...q, label: real.label }, { ...o, about: real.tip || undefined, format: v => Face.valueOf(real, v, nice), parse: text => Face.typed(real, text) }];
}
/** a line for each setting of an effect. One written in SPL has them by the names its text gives them, and may have up to 16 */
function fxKnobs(at, x) {
  const timed = null;
  return [timed, ...window.S88D.insertParams(x, S()).map((q, k) => {
    // (in time, its length is chosen in place of its first setting)
    if (timed && !k && timed.on) return null;
    const set = (value, m) => act('insert.param', { ...at, k, value }, m);
    return M.insertUses(x, q.id) && paramKnob(fxAt(at).concat('p', k), ...inUnits(x, q, k, { set }));
  })].filter(Boolean);
}
/** an echo, or an effect that turns: free, by its first setting, or a length of the song. Null for any other */
/** one effect of a track, a drum or a bus as a card. moves: { first, last, by(-1 or 1) } where it stands among others */
function openLooplab(t,slot) {
  paint();
  return Face.open(fxHost({ t, slot }, color(t)));
}
function fxCard(at, x, moves) {
  const path = fxAt(at), c = at.t != null ? color(at.t) : at.g >= 0 ? busColor(at.g) : '#555a60', id = 'fx' + (at.t ?? 'g' + at.g) + '.' + at.slot, name = fxName(x);
  const tools = fxTools(at, x, id, name, moves);
  if (onFace(x)) return { id, w: [3, 3, 5], el: Face.strip({ ...fxHost(at, c), tools }) };
  const T = M.INSERT_TYPES.find(y => y.name === x.type) || { params: [] }, on = x.on !== 0, mode = null, side = moves && at.t != null ? window.S88DawMixing(LENT).listens(at, x) : [];
  return { id, name, off: !on, actsW: tools.length * 33 + (mode ? 142 : 0), last: 1,
    sections: [{ w: [3, 3, 6], body: () => fxPic(at, c), list: [...fxKnobs(at, x), ...side, K(msg('daw-amount'), path.concat('mix'), { def: T.mix ?? 100, color: c, about: msg('daw-how-much-of-it-you-hear') })] }],
    acts: [mode, ...tools] };
}
/** on or off, earlier, later, out: an effect's four signs. On a phone what is earlier is above */
function fxTools(at, x, id, name, moves) {
  return window.S88Plain.tools({ id, name, on: x.on !== 0, down: innerWidth <= 640, first: moves?.first, last: moves?.last,
    power: () => act('insert.bypass', at), remove: () => act('insert.remove', at),
    ...(moves && { earlier: () => moves.by(-1), later: () => moves.by(1) }) });
}
function effects() {
  return [Fx.card(LENT,{t:U.t}), Z.eq(U.t)];
}
// ======================================================================= Chords
const chordName = ch => window.S88ChordWhy.name(ch, S());
const hearChord = async ch => { M.start(); const s = S(), ok = t => s.tracks[t] && s.tracks[t].mode === 0, t = ok(U.t) ? U.t : s.tracks.findIndex((_, i) => ok(i)); if (t < 0) return; const ns = await M.spell(ch, [], 48); (ns || []).forEach(n => heard(t, n, 85, 900)); };
/** the chords of the part in front: the editor that is also a room (ui/room-harmony.js). It is made once, and drawn again as the page is */
const desks = new WeakMap();
function chords(box) {
  const desk = desks.get(box);
  if (desk && desk.el.parentNode === box) return void desk.view?.paint();
  const el = h('div', { class: 'body nroom r-harmony', 'data-scroll': 'chords' }), mine = { el, view: null };
  desks.set(box, mine);
  box.replaceChildren(el);
  window.S88Rooms.mount('room:harmony', el, LENT).then(view => { mine.view = view; view.paint?.(); }, error => {
    window.S88Faults.error('the chords did not open', error);
    el.replaceChildren(h('p', { class: 'rnone' }, String(error.message || error)));
  });
}

// ======================================================================= Mix
// a console for the whole song (docs/CONSOLES.md): which, how far, where it stands each part, and, asked for, what it does to each
let turning = 0; const deskName = k => k ? k.name : msg('daw-no-console');
const useDesk = async k => { say(k ? msg('daw-mixing') : msg('daw-console-off-what-you-changed-since')); await window.S88C.exec(...(k ? ['mix.console', { value: k.name }] : ['mix.consoleOff'])); if (k) say(msg('daw-undo-brings-your-mix-back', { name: k.name })); paint(); };
const stage = says => { const W = 216, H = 104, sat = !!says.hall, X0 = x => W / 2 + clamp(x, -1, 1) * (W / 2 - 14), all = says.rows.map((r, i) => ({ r, i, x: sat ? r.at[0] / 6 : r.at[0], y: sat ? clamp((r.at[1] - 2) / 12, 0, 1) : r.at[1] }));
  const label = sat ? msg('daw-stage-players') : msg('daw-stage-parts'), put = []; for (const p of all) { let x = X0(p.x), y = H - 26 - p.y * (H - 44); for (let k = 0; k < 8 && put.some(q => Math.hypot(q[0] - x, q[1] - y) < 13); ++k) x += (k & 1 ? -1 : 1) * 13 * (k + 1); x = clamp(x, 8, W - 8); put.push([x, y]); p.X = x; p.Y = y; }
  const box = h('div', { role: 'img', 'aria-label': msg('daw-desk-picture', { label, places: window.S88L10n.list(says.rows.map(r => msg('daw-desk-place', { name: nice(r.name), place: r.said.find(w => /left|right|middle/.test(w)) || '' }))) }) }); box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="display:block"><path d="M4 ${H - 12}Q${W / 2} ${H - 2} ${W - 4} ${H - 12}L${W - 26} 8Q${W / 2} 2 26 8Z" fill="var(--pl-soft)" opacity=".12"/>` + (sat ? `<path d="M${W / 2} ${H - 4}v-9m-4 0h8" stroke="#1c1e21" stroke-width="2" fill="none"/><circle cx="${W / 2}" cy="${H - 16}" r="3.5" fill="#1c1e21"/>` : '') + all.map(p => `<circle cx="${p.X}" cy="${p.Y}" r="6" fill="${color(p.r.t)}"><title>${nice(p.r.name).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</title></circle>`).join('') + '</svg>'; return box; };
const deskItem = (k, now) => ({ label: k.name, on: !!now && now.name === k.name, go: () => useDesk(k) });
/** the song's genre's console first, then every one, oldest first */
const deskItems = now => { const A = window.S88App, g = (S().band || {}).genre, mine = g && A.consoleFor(g), year = k => +(/\d{4}/.exec(k.era) || [9999])[0]; return [{ label: msg('daw-no-console'), on: !now, go: () => now && useDesk(null) }, ...(mine ? [{ head: msg('daw-for', { name: nice(g) }) }, deskItem(mine, now)] : []), { head: msg('daw-every-console') }, ...A.consoles().slice().sort((a, b) => year(a) - year(b)).map(k => deskItem(k, now))]; };
const run = async (id, args) => { await window.S88C.exec(id, args); paint(); };
/** a microphone, by its kind: a ribbon's flat case, a condenser's side, a pencil, a stage ball, a plug */
const MIC = { ribbon: '<path d="M7 3h6l1 9H6zM10 12v5M7 17h6"/><path d="M8.5 5h3M8.4 7h3.2M8.3 9h3.4"/>', large: '<rect x="6" y="2" width="8" height="8" rx="3"/><path d="M7 10v6h6v-6M6 6h8"/>', pencil: '<rect x="8.5" y="2" width="3" height="3"/><path d="M8.5 5v12h3V5"/>', stage: '<circle cx="10" cy="6" r="4"/><path d="M8 9.6 9 18h2l1-8.4M6.2 7h7.6"/>', plug: '<path d="M10 2v5M8 7h4v7H8zM10 14v4"/>', box: '<circle cx="10" cy="8" r="6"/><path d="M10 2v12M4 8h12M10 14v4"/>' };
const micPic = m => { const e = h('span', { 'aria-hidden': 'true', style: { display: 'inline-flex' } }); e.innerHTML = `<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round">${MIC[m.shape] || MIC.large}</svg>`; return e; };
const micText = m => m ? (m.near ? msg('daw-mic-at', { name: nice(m.m.name), distance: Units.metres(m.near) }) : nice(m.m.name)) : msg('daw-no-microphone');
const micMenu = (el, t) => { const A = window.S88App, own = S().tracks[t].mic; menu(el, [{ label: A.consoleNow() ? msg('daw-the-console-s') : msg('daw-none'), on: !own, go: () => run('track.mic', { t, value: 'OFF' }) }, '-', ...A.mics().map(m => ({ label: nice(m.name), on: !!own && own.name === m.name, go: () => run('track.mic', { t, value: m.name }) }))], { label: msg('daw-microphone') }); };
function deskCard() {
  const A = window.S88App, now = A.consoleNow(), says = now && A.consoleSays(), pick = h('button', { type: 'button', class: 'pl-b', 'data-k': 'desk', 'aria-haspopup': 'menu', onclick: e => menu(e.currentTarget, deskItems(now)) }, deskName(now), icon('down', 14));
  const c = { id: 'console', name: msg('daw-console'), sections: [{ fits: true, w: now ? [4, 4, 4] : [2, 2, 3], body: h('div', { class: 'g-list words' }, pick,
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
const pickOne = (label, key, all, now, cmd, none) => h('div', null, h('small', { style: { color: 'var(--pl-soft)' } }, label), h('button', { type: 'button', class: 'pl-b', 'data-k': key, 'aria-haspopup': 'menu', 'aria-label': label + ': ' + (now || none), style: { width: '100%', 'justify-content': 'space-between' }, onclick: e => menu(e.currentTarget, [{ label: none, on: !now, go: () => run(cmd, { value: 'OFF' }) }, '-', ...all.map(x => ({ label: x.name, on: x.name === now, go: () => run(cmd, { value: x.name }) }))], { label }) }, now || none, icon('down', 14)));
/** the console, every channel, and the whole song */
function mix(strips = true) {
  const s = S();
  return [deskCard(), ...strips ? s.tracks.map((_, t) => Z.channel(t)) : [], { id: 'song', name: msg('daw-whole-song'), more: Z.songSet,
    actsW: 94, acts: [h('button', { type: 'button', class: 'pl-b', 'data-k': 'to-reference',
      title: msg('ref-title'), 'aria-label': msg('ref-title'),
      style: { 'min-height': '44px', 'min-width': '44px' },
      onclick: () => C.exec('reference.open') },
      msg('ref-door'))],
    sections: [{ w: [3, 3, 4], body: () => h('div', { class: 'songout' }, h('div', { class: 'fd', 'data-m': 'master' }, fader({ id: 'master', label: msg('daw-song-level'), value: s.master, def: 85, color: '#1c1e21', set: set(['master'], 'SONG LEVEL'), done: paint })), h('div', { class: 'g-list' }, h('button', { type: 'button', class: 'pl-b', title: msg('daw-sets-every-level-and-tone-from'), onclick: balance }, msg('daw-balance-it-for-me')), h('div', { class: 'lamps' }, Z.songLamp()), pickOne(msg('daw-master'), 'era', window.S88App.eras(), (window.S88App.eraNow() || {}).name, 'mix.era', window.S88App.consoleNow() ? msg('daw-the-console-s') : msg('daw-as-it-is')), pickOne(msg('daw-listen-on'), 'listen', window.S88App.speakers(), window.S88App.listening, 'mix.listen', msg('daw-these-speakers')))) }] }];
}
const balance = async () => { const was = S(); say(msg('daw-listening')); await C.exec('mix.smart'); if (S() === was) return say(msg('daw-it-s-already-balanced')); say(msg('daw-balanced-undo-brings-your-levels-back')); };

// ======================================================================= painting: the page made again from the song, the place in it kept
function keep(f) {
  // (the drawer lies under an open room, and can hold a thing of the same name: each is found again where it was)
  const place = e => (e.closest('.room') ? 'room ' : ''), name = e => place(e) + (e.dataset.scroll || 'work' + U.view), all = () => [...document.querySelectorAll('.surface, [data-scroll]')], on = document.activeElement;
  const mine = !!on?.matches?.('.cell.full, .clip4') && on.getAttribute('aria-pressed') === 'true';
  const k = on && on.dataset ? on.dataset.k : null, where = k && place(on), sc = all().map(e => [name(e), e.scrollLeft, e.scrollTop]), was = k && on.matches(':focus-visible') && on.getBoundingClientRect();
  N.going();
  f();
  for (const e of all()) { const w = sc.find(x => x[0] === name(e)); if (w) { if (e.dataset.bars == null) e.scrollLeft = w[1]; e.scrollTop = w[2]; } }
  // (a clip that a key moved has another place, and so another name: the one that is chosen keeps the keyboard)
  const clip = '.cell.full[data-main], .clip4[data-main]', now = mine && document.activeElement !== on && document.querySelector(clip);
  if (now) return now.focus({ preventScroll: true });
  if (k && document.activeElement !== on) {
    const e = [...document.querySelectorAll(`[data-k="${CSS.escape(k)}"]`)].find(q => !q.disabled && place(q) === where);
    if (e) { e.focus({ preventScroll: true }); if (was) inSight(e, was); }
  }
}
/** what the keyboard is on is seen, also where the page put something before it: only the box it is in goes along */
function inSight(e, was, more = 3) {
  const box = e.closest('[data-scroll], .surface'), r = e.getBoundingClientRect(), b = box?.getBoundingClientRect();
  if (!b || Math.abs(r.left - was.left) + Math.abs(r.top - was.top) < 2) return;
  const out = (a, z, from, to) => z - a >= to - from ? 0 : a < from ? a - from - 12 : z > to ? z - to + 12 : 0;
  const by = out(r.left, r.right, b.left, b.right);
  // (a row of cards rests at the start of one: at that of the card before it, where both have room)
  if (by && getComputedStyle(box).scrollSnapType !== 'none') {
    const own = [...box.querySelectorAll('.g-el')].findLast(q => q.contains(e)), before = own?.previousElementSibling, a = before?.getBoundingClientRect().left;
    box.scrollLeft += (a != null && r.right - a < b.width ? a : r.left) - b.left - 18;
  } else box.scrollLeft += by;
  box.scrollTop += out(r.top, r.bottom, b.top, b.bottom);
  // (the cards take their widths after they are there)
  if (more) requestAnimationFrame(() => { if (document.activeElement === e) inSight(e, was, more - 1); });
}
/** The song moves its own settings while it plays, many times a second. Only the controls that show those are told, and an open
 * effect: nothing is made again, and there is nothing new to save */
function heardMove(ops) {
  // (another pattern in the hand is not a setting: what shows it is made again)
  if (ops.some(o => o.op !== 'set' || typeof o.value !== 'number' || o.path.at(-1) === 'cur')) { paint(); Face.follow(); return; }
  for (const { op, path, value } of ops) if (op === 'set' && typeof value === 'number') {
    const at = CSS.escape(path.join('.')), loud = window.S88DawTracks.isLevel(path.join('.'));
    for (const e of document.querySelectorAll(`[data-k="${at}"], [data-song="${at}"]`)) if (e.sees) e.sees(loud ? window.S88DawTracks.toUp(value) : value);
  }
  Face.follow();
}
let due = 0;
function paint() { if (due) return; window.S88Frames.stir(); due = requestAnimationFrame(() => { due = 0; if (P.dragging) return; mend(); U.host(); window.S88ModLive.renewed(); }); }
U.painted = () => { if (due) { cancelAnimationFrame(due); due = 0; } };
/** a time on the display: 3:07.5, and with hours when it has them: 26:03:07.5 */
const clockTime = secs => { const t = Math.floor(secs * 10 + 1e-6), m = Math.floor(t / 600), s = (t % 600 / 10).toFixed(1).padStart(4, '0'); return m < 60 ? m + ':' + s : Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ':' + s; };
/** the same for the music of a room */
function clockOf({ steps, bpm, metre }) {
  const n = Math.max(0, Math.floor(steps() + 1e-4)), beat = 16 / metre.den, bar = beat * metre.num, secs = n * 15 / bpm;
  const say = [Math.floor(n / bar) + 1, Math.floor(n % bar / beat) + 1, n % beat + 1].join('.');
  for (const [at, text] of [['.pos', say], ['.clock', clockTime(secs)]]) {
    const e = $(at);
    if (e) worded(e, text);
  }
}
/** where the song is, on the display: the bar and beat, and the time since its start */
let timed = { song: null, map: null }, shownTempo = {};
/** the window or its letters are others: a clock may be as wide as it likes again */
let dressed = 0;
const dress = () => { ++dressed; window.S88Frames.stir(); };
addEventListener('resize', dress); document.fonts?.addEventListener('loadingdone', dress);
/** Other words where there were some: in the same text, which makes nothing new. A clock keeps the width that it has while it says as many
 *  signs (its digits are all as wide), or each word would lay out the bar around it, and paint that anew: .held, ui/daw-tracks.css. Whether
 *  the words are others */
const worded = (e, text) => {
  const was = e.firstChild, one = was?.nodeType === 3 && !was.nextSibling, other = !one || was.data !== text;
  if (other) { if (one) was.data = text; else e.textContent = text; }
  const as = text.length + ' ' + dressed + ' ' + (e.closest('.bar')?.className || '');
  // (one that is not shown has no width yet, and is asked again in a second)
  if (e.as === as && !(e.again < performance.now())) return other;
  e.classList.remove('held'); e.style.width = '';
  const { width } = e.getBoundingClientRect();
  e.as = as; e.again = width ? Infinity : performance.now() + 1000;
  if (width) { e.style.width = width + 'px'; e.classList.add('held'); }
  return other;
};
/** the time was left for the next frame */
let owed = false;
function clock(b) {
  if (inHand) return clockOf(inHand);
  // (a sixteenth is said as soon as it is there: what is added is less than a sound can tell)
  const n = Math.floor(b * 16 + 1e-4), text = [Math.floor(n / 16) + 1, Math.floor(n / 4) % 4 + 1, n % 4 + 1].join('.'), e = $('.pos'), c = $('.clock');
  const cell = A.tempoCell();
  if (shownTempo.song !== S() || shownTempo.cell !== cell || shownTempo.speed !== speed || shownTempo.typing !== P.typing) {
    shownTempo = { song: S(), cell, speed, typing: P.typing };
    const v = M.tempoAt(S(), cell), said = tempoText(v);
    if (speed?.isConnected && speed.textContent !== said) { speed.textContent = said; speed.parentElement.setAttribute('aria-label', tempoLabel(said)); }
    if (!was && !P.typing) followTempo?.(v);
  }
  // (one a frame: Safari lays out a box that is held alone, but for two of them the whole page. It waits for one frame and no more, or it
  // would stand still on a page that is late)
  if (e && worded(e, text) && !owed && c?.firstChild && playing()) { owed = true; return; }
  owed = false;
  if (!c) return;
  if (timed.song !== S()) timed = { song: S(), map: M.tempoMap(S()) };
  const secs = Math.max(0, timed.map?.at ? timed.map.at(b * 16) : b * 240 / (S().bpm || 120)), now = clockTime(secs);
  worded(c, now);
}
let lastBar = -1, moved = -9999; addEventListener('wheel', () => { moved = performance.now(); }, { passive: true }); addEventListener('touchmove', () => { moved = performance.now(); }, { passive: true });
let line = null, wasOn = false, wasLive = null, front = false, falling = false;
/** Where it is and how loud: the clocks, the meters and the playhead. Each frame, and at once where the page is made again, or they
 *  would be empty until the next one */
function seen(on = playing(), b = on ? barNow() : stopped()) {
  if (!line?.isConnected) line = $('.surface .head2');
  const secs = on && M.transport.mode === 'PATTERN' ? secStart(U.k) + Math.max(0, b - from) % Math.max(1, S().sections[U.k] ? S().sections[U.k].bars : 4) : b;
  clock(b); falling = TR.frame();
  // (the same place written again is a change to a browser, on what goes alone)
  const x = Math.max(1, clamp(U.view === 'arrange' ? secs : b, 0, bars()) * U.ppb);
  if (line && line.x !== x && window.S88Frames.sees(line.parentNode)) line.style.transform = `translateX(${line.x = x}px)`;
  return secs;
}
/** how much a compressor takes away: the page's own list, always as the page is */
const lamps = document.getElementsByClassName('gr');
const LOOKS = 10000; // (ms: whoever looks at another place in the song is left there so long)
/** what follows the song (ui/kit/frames.js): whether it goes on */
function frame() {
  const on = playing(), b = on ? barNow() : stopped();
  if (on && U.view === 'arrange') X.run(U.loop ? secStart(U.k) + Math.max(0, b - from) % Math.max(1, S().sections[U.k] ? S().sections[U.k].bars : 4) : b); const { run } = window.S88Faults; run(X.drawFrame, on ? b : 0); run(window.S88Controls.follow); if (!window.S88Later || window.S88Later.ran('kit/model-pictures.js')) run(window.S88ModelPictures.tick); run(N.tick); // (a fault in one is told, and the others and the clocks go on)
  if (on !== wasOn) { wasOn = on; if (!on) { X.rest(); stopTake(); } if (!P.dragging) paint(); }
  const secs = seen(on, b);
  if (on) A.U.arrange.stopBar = secs;
  if (U.next != null && (!on || E.sectionAt(S(), secs)?.k === U.next)) { U.next = null; if (!P.dragging) paint(); } // (the part that was asked for has come)
  if (on && !P.dragging && U.view === 'arrange' && line && b - lastBar > 0.5 | b < lastBar) { lastBar = b; const v = line.closest('.surface'), hd = v.querySelector('.left').offsetWidth, x = secs * U.ppb; if (v.scrollWidth > v.clientWidth + 4 && performance.now() - moved > LOOKS && (x < v.scrollLeft || x > v.scrollLeft + v.clientWidth - hd - 20)) v.scrollLeft = Math.max(0, x - 30); }
  if (!U.shut) { const X = (M.status && M.status.mix) || {}; for (const e of lamps) { const k = e.dataset.gr, v = on ? Math.abs((k === 'bus' ? X.bus : (X.dyn || [])[k]) || 0) : 0; for (const i of e.children) i.classList.toggle('on', v >= i.dataset.db); } }
  if ((U.view === 'remix') !== front) A.live.front = front = !front;
  Live.tick();
  if (Live.now() !== wasLive) { wasLive = Live.now(); if (U.view === 'remix') paint(); } // (the bar has come)
  if (wasLive) {
    if (on && U.rec) { Live.keep(b); const e = $('.take'); if (e) e.textContent = msg('daw-recording-bars', { count: U.rec.bars.length }); } }
  // (a picture that is being made moves by itself, and so does what a room plays)
  return on || P.dragging || falling || !!inHand?.playing() || !U.shut && U.tab === 'video';
}
/** a sound wakes it too: one from a keyboard, or a tail */
const sounds = st => { if (st.transport.playing || st.voices > 0 || st.masterLR?.some(v => v > 1e-4)) window.S88Frames.stir(); };
function wake() {
  window.S88Frames.each(frame);
  M.statusTo.add(sounds); addEventListener('pagehide', () => M.statusTo.delete(sounds));
}
// (the song is kept when no hand is on anything: ui/kept-song.js)
const flushSong = () => { window.S88KeptSong.flush(); };
const save = () => { window.S88KeptSong.soon(Doc.own, () => P.dragging || !!window.S88Hold?.held); };
addEventListener('pagehide', flushSong);
addEventListener('s88newer', flushSong);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushSong(); });
/** Space presses the control the keyboard is on, as Enter does. Anywhere else it plays */
const PRESSED = 'button, summary, a[href], [role=button], [role=radio], [role=tab], [role=option], [role=switch], [role=checkbox]';
const presses = e => e.key === ' ' && KM().reached(e.target.closest?.(PRESSED));
const keys = e => { if ((KM() ? KM().inField(e) : e.target.closest('input, select, textarea')) || e.defaultPrevented) return;
  if (presses(e)) return;
  if (C.keyOf(e) === 'f8' && !e.target.closest('.pl-pop')) {
    if (!e.repeat) C.exec('song.tapTempo');
    return e.preventDefault();
  }
  // (the keys are the clips' while the hand is on the song, and the notes' while it is in them: ui/surface.js says where it is)
  const onSong = U.docked && !LENT.onMap?.();
  const hand = LENT.handAt?.(e) || 'song';
  if (onSong && hand === 'song' && TR.hand.keys(e)) return e.preventDefault();
  if (U.docked && (!onSong || hand === 'dock') && N.keys(e)) return e.preventDefault(); const kmAct = KM() ? KM().match(e) : null; if (kmAct === 'transport.toggle' && !e.target.closest('.pl-pop')) { e.preventDefault(); play(); return; } if (kmAct === 'edit.undo') { e.preventDefault(); undo('edit.undo'); return; } if (kmAct === 'edit.redo') { e.preventDefault(); undo('edit.redo'); return; } const cmd = e.metaKey || e.ctrlKey; if (e.key === ' ' && !e.target.closest('.pl-pop')) { e.preventDefault(); play(); } else if (cmd && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(e.shiftKey ? 'edit.redo' : 'edit.undo'); } };

async function openPage() {
  // (in the plug-in the song is the host's, and it is there already. What another session kept here is not put over it)
  const store = window.S88KeptSong, hosted = !!window.__S88_APP__;
  const put = song => C.exec('song.load', { song, fresh: true }) !== false;
  const opened = !hosted && !!await store.get(put);
  window.S88Daw.hasDraft = opened || !!store?.separate || M.refusedSong !== undefined;
  // Only a refused browser draft can give way to a blank here. Host
  // refusals still wait for an explicit New or Open.
  if (!opened && !hosted && (store.refused || (M.refusedSong === undefined && new URLSearchParams(location.search).get('demo') !== 'river'))) {
    await Promise.all(['patches', 'kits'].map(window.S88Drawers.ready));
    if (put(blank()) && store.refused) M.acceptSong();
  }
  G = window.S88DawSettings({ nice, edit, K, paint }); D = window.S88DawGrid({ U, paint });
  Z = window.S88DawParts({ get TR() { return TR; }, U, nice, color, tint, edit, act, set, say, paint, K, fxPic, panText, playing, hearSoon, ask, busName, busColor });
  N = window.S88DawNotes({ drumLevel: (t, pad) => TR.drumLevel(t, pad), U, nice, color, act, play, say, paint, heard, playing, homeNote, padsOf, patAt, perBar, secName, secStart, secBars, sized, addHere, get enter() { return LENT && LENT.enter; } });
  X = window.S88DawRows({ get TR() { return TR; }, U, wideOf, nice, color, busName, busColor, tint, edit, act, say, secName, secStart, secBars, sceneAt, chordName, hearChord, bars, playing, paint, card, panText, patAt, perBar, padsOf, fxName, K });
  Doc.listeners.push((why, ops) => {
    if (was && (why === 'load' || why === 'undo' || why === 'redo' || ops.some(o => !o.path.length))) window.S88Hold.finish();
  });
  document.body.prepend(defs()); Doc.listeners.push((why, ops, recorded, more) => { if (more?.played) return heardMove(ops); if (more?.look) { paint(); return Face.follow(); } if (why === 'engine' && !(recorded && recorded.length)) { if ((ops || []).some(o => o.path && o.path[0] === 'tapeTable')) save(); return; } /* (a loop just recorded on the tape is kept without another edit) */ save(); if (!P.dragging) paint(); Face.follow(); }); addEventListener('resize', paint); document.addEventListener('keydown', keys); addEventListener('pointerdown', () => M.start(), { once: true, capture: true });
  if (window.S88KeptSong && window.S88KeptSong.startAutosave) window.S88KeptSong.startAutosave(Doc.own, 30000, () => ({ undoLabel: Doc.undoLabel ? Doc.undoLabel() : '', undoCount: Doc.undoCount ? Doc.undoCount() : 0 }));
  // (a singer's card may come after the page, or not at all)
  M.onSingerCard = () => paint();
  LENT = helpers(); TR = window.S88DawTracks(LENT); LENT.MX = window.S88DawMixer(LENT); LENT.DV = window.S88DawDevices(LENT); lendTo('kit/filter-box.js', 'S88FilterBox'); lendTo('kit/envelope-box.js', 'S88EnvelopeBox'); { const voice = S().tracks.findIndex(t => t.mode === 4 && (t.clips || []).length); U.t = voice >= 0 ? voice : Math.min(4, S().tracks.length - 1); } paint(); wake(); window.S88Daw.ready = true;
  const news = M.refusedSong === undefined && store.separate;
  // (said when the page can be seen)
  if (news) void Promise.resolve(window.S88Loading?.opened).then(() => say(msg('files-keep-apart')));
}
/** this page's helpers for a box of a sound. One that waits (ui/later.js) gets them as it is run, before it is asked for anything */
function lendTo(file, name) {
  const lend = () => window[name].lend(LENT), later = window.S88Later;
  if (!later || later.ran(file)) lend(); else later.told.push(f => { if (f === file) lend(); });
}
/** the metre of the song, chosen from those there are names for */
const meterMenu = el => {
  const now = S().meter || { num: 4, den: 4 }, same = p => p.unmetered ? !!now.unmetered : !now.unmetered && now.num === p.num && now.den === p.den
    && JSON.stringify(now.groups || []) === JSON.stringify(p.groups || []) && (now.cycleName || '') === (p.cycleName || '');
  menu(el, [{ head: msg('meter-title') }, ...(musicLabels?.METER_PRESETS || []).map(p => ({ label: p.label(), on: same(p),
    go: () => act('song.meter', { num: p.num, den: p.den, groups: p.groups || [], unmetered: p.unmetered ? 1 : 0, cycleName: p.cycleName || '' }) })),
  ...theoryDoor('rhythm', msg('theory-more-rhythms'))], { label: msg('meter-title') });
};
/** another page on the same song (ui/surface.js): it lends paint, and gets the songs, the keys that play and undo, and this page's helpers */
/** what is recorded as a script (ui/os/app/console-macros.js) is named and kept, or let go @param {HTMLElement} at */
const scriptStop = at => {
  const keep = name => { if (C.exec('macro.stop', { name })) { paint(); LENT.enter('spl:mine/' + name); } };
  menu(at, [{ label: msg('macro-stop'), go: () => ask(at, msg('script-name'), '', keep) },
    { label: msg('macro-cancel'), go: () => { C.exec('macro.cancel'); paint(); } }], { label: msg('macro-stop') });
};
const helpers = () => ({ get TR() { return TR; }, scriptStop, balance, seat, zoomFor, wideOf, holdName, headWide, laneRoom, barWide, notesView: () => N.view(), songMenu, tempoMenu, timeButton, tempoNumber, tempoText, tempoNow, meterMenu, exportMenu, play, playing, lendBar, inHand: () => inHand, undo, barNow, where: () => playing() ? barNow() : stopped(), seen: () => { seen(); }, goBar, heard, hearSoon, homeNote, nice, color, tint, edit, act, set, say, ask, secName, secStart, secBars, sceneAt, patAt, bars, perBar, range, drawNotes, chordName, hearChord, arrange: box => TR.arrange(box), starts, fitted, laneLeast, work, keep, K, knobs: sendKnobs, paramKnob, fxPic, fxHost, openLooplab, fxName, onFace, putEffect, effectMenu, fxCard, busColor, busHue, busName, ways: Ways, soundCards: brief => withPlugs(sound(brief), 'sound'), mixCards: () => withPlugs(mix(false), 'mix'), padEffects, addEffect, panText, waveCube, padsOf, secMenu, trackMenu, addTrack, openSong: open, keyMenu, remix, launch, sceneList, stopTake, withPlugs, clipSpans, exportSong, saveDisk: () => window.S88DawFiles.save(LENT), blankSong: blank, sized, paint, X, Z, N, D, G, U });
async function lend(host) { U.host = host; await openPage(); return LENT; }
window.S88Daw = { lend, plug, ui: U, paint, ready: false, /** into a room, where the page has rooms */ enter: room => LENT && LENT.enter && LENT.enter(room) };
})();
