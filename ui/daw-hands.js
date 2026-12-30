// What a hand does with a clip on the song: it is moved along the bars and to another track, copied with Alt held, made longer
// and shorter by its ends, and cut, copied, pasted, doubled and taken away by the keys and its menu. The clips of a track are
// notes (ui/os/doc/cells.js: the cell.* commands) or recordings (clip.*), and both are taken hold of alike. Nothing of the song
// changes until the hand lets go, and then in one step of undo. S88DawHands(g) gives the song's page its part.
(function () {
'use strict';
const W = window, msg = W.S88L10n.t, M = W.S88, A = W.S88App, C = W.S88C, O = W.S88Ops, P = W.S88Plain, K = W.S88Cells, E = W.S88Edits;
const { h, menu } = P;
const S = () => M.song, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** @typedef {{ t: number, from: number, to: number, name: string, i?: number, k?: number }} Clip in bars from 0; i: a recording, by its place on
 * the track; k: the part that a clip of notes starts in */
const mac = /Mac|iP/.test(navigator.platform), keyName = text => (mac ? '⌘' : 'Ctrl ') + text;

/** a place in the song as it is said: bar, beat and sixteenth, and only as much of it as there is */
const placeText = at => { const n = Math.round(at * 16), l = [Math.floor(n / 16) + 1, Math.floor(n / 4) % 4 + 1, n % 4 + 1]; return l.slice(0, n % 4 ? 3 : n % 16 ? 2 : 1).join('.'); };
/** how long that is, in bars, beats and sixteenths */
const longText = long => {
  const n = Math.max(1, Math.round(long * 16)), bars = Math.floor(n / 16), beats = Math.floor(n / 4) % 4, rest = n % 4;
  return [bars && msg('count-bars', { count: bars }), beats && msg('count-beats', { count: beats }), rest && msg('count-sixteenths', { count: rest })].filter(Boolean).join(' ');
};
/** what a clip can fall on: by itself, so many bars, or nothing */
const SNAPS = [['auto', 'snap-auto'], [1, 'snap-bar'], [1 / 2, 'snap-half'], [1 / 4, 'snap-beat'], [1 / 8, 'snap-eighth'], [1 / 16, 'snap-sixteenth'], [0, 'snap-off']], KEPT = 's88_song_snap';

W.S88DawHands = g => {
/** @type {number | 'auto'} */ let snap = 'auto';
try { const was = JSON.parse(localStorage.getItem(KEPT) || '"auto"'); if (SNAPS.some(([v]) => v === was)) snap = was; } catch { /* (none kept) */ }
const snapTo = v => { snap = v; try { localStorage.setItem(KEPT, JSON.stringify(v)); } catch { /* (not kept) */ } paint(); };
const snaps = () => SNAPS.map(([v, name]) => ({ label: msg(name), on: v === snap, go: () => snapTo(v) }));
const snapName = () => msg(SNAPS.find(([v]) => v === snap)[1]);
const { U, nice, act, edit, paint } = g, TR = () => g.TR;
const recorded = t => S().tracks[t].mode === 4 && !S().tracks[t].free;
/** the clips of a track, in the order they start @returns {Clip[]} */
function clips(t) {
  const tr = S().tracks[t];
  if (tr.free) return [];
  if (tr.mode === 4) return g.clipSpans(t).map((q, i) => ({ t, i, from: q.from, to: q.to, name: q.name }));
  const spb = K.steps(tr);
  return K.clips(S(), t).map(c => ({ t, k: c.list[0].k, from: c.from / spb, to: c.to / spb, name: nice(c.list[0].name) }));
}
/** the clip that is chosen on the song */
function chosen() {
  const m = U.mark;
  if (!m || U.bus || !S().tracks[m.t]) return null;
  return clips(m.t).find(c => c.i != null ? c.i === m.i : m.at >= c.from - 1e-6 && m.at < c.to - 1e-6) || null;
}
/** What is chosen with it, itself among them: Shift and a press, or Cmd A. They are chosen as long as that one is: any other
 * choice makes another mark, and so ends this. @type {{ mark: any, list: Clip[] }} */
let several = { mark: null, list: [] };
/** a track was moved: its clips are chosen as before @param {(t: number) => number} goes */
const follows = goes => { several.list = several.list.map(c => ({ ...c, t: goes(c.t) })); };
const same = (a, b) => a.t === b.t && a.i === b.i && (a.i != null || Math.abs(a.from - b.from) < 0.01);
/** is this clip one of several that are chosen */
const among = c => !!U.mark && !U.bus && several.mark === U.mark && several.list.some(q => same(q, c));
/** those of track t that are chosen with others: the same list as long as they are the same ones */
const withIt = t => U.mark && !U.bus && several.mark === U.mark && several.list.some(q => q.t === t) ? several.list : null;
/** all that are chosen, the one in front first @returns {Clip[]} */
function every() {
  const c = chosen();
  if (!c) return [];
  return several.mark !== U.mark ? [c] : [c, ...several.list.filter(q => !same(q, c)).map(q => clips(q.t).find(x => same(x, q))).filter(Boolean)];
}
/** one more is chosen, or one less */
function more(c) {
  const list = every(), left = list.filter(q => !same(q, c));
  if (left.length === list.length) return choose(c, c.from, [...list, c]);
  if (left.length) return choose(left[0], left[0].from, left);
  U.mark = null;
  paint();
}
function all() {
  const list = S().tracks.flatMap((_, t) => clips(t));
  const c = chosen() || list.find(q => q.t === U.t) || list[0];
  if (c) choose(c, c.from, list);
}
/** a clip is the one that is chosen, alone or in front of several: its track is in front, and Clip shows it if that is open */
function choose(c, at = c.from, list = []) {
  if (U.t !== c.t) U.sel = [];
  Object.assign(U, { bus: null, t: c.t, mark: { t: c.t, at, i: c.i } });
  several = { mark: U.mark, list: list.length > 1 ? list : [] };
  A.U.track = c.t;
  if (c.i != null) { A.U.audio ||= { clip: 0, sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1 }; A.U.audio.clip = c.i; }
  else { const k = E.sectionAt(S(), Math.floor(at + 1e-6))?.k ?? c.k; if (k !== U.k) { U.k = k; U.sel = []; } }
  paint();
}

// ======================================================================= what can be done to one
/** a command on a clip; then the clip that starts at a bar of a track is chosen */
function run(c, id, args, at, t = c.t) {
  if (c.i != null) { A.U.track = c.t; args = { ...args, k: c.i }; } else args = { t: c.t, at: c.from, ...args };
  if (!C.when(id, args)) { g.say(C.whyNot(id, args) || msg('daw-that-can-t-be-done-here')); return false; }
  if (!act(id, args)) return false;
  if (at == null) U.mark = null;
  else { const next = clips(t).find(q => Math.abs(q.from - at) < 0.02) || (c.i != null ? clips(t)[A.U.audio.clip] : null); if (next) choose(next); }
  paint();
  return true;
}
function move(c, to, t, copy) {
  to = Math.max(0, to);
  if (c.i == null) return run(c, 'cell.move', { to, toT: t, copy }, to, t);
  if (t !== c.t) return run(c,'clip.transfer',{t:c.t,dest:t,at:to*16,copy},to,t);
  return copy ? run(c, 'clip.add', { clip: { ...O.clone(S().tracks[c.t].clips[c.i]), at: to * 16 } }, to) : run(c, 'clip.move', { at: to * 16 }, to);
}
const trim = (c, from, to) => c.i == null ? run(c, 'cell.trim', { ...from != null && { from }, ...to != null && { to } }, from ?? c.from)
  : run(c, 'clip.trim', { ...from != null && { start: from * 16 }, ...to != null && { end: to * 16 } }, from ?? c.from);
const remove = c => run(c, c.i == null ? 'cell.clear' : 'clip.remove', {}, null);
const double = c => c.i == null ? run(c, 'cell.repeat', {}, c.to) : run(c, 'clip.duplicate', {}, c.to);
const cutAt = c => { const at = g.where(); return at > c.from + 0.01 && at < c.to - 0.01 ? at : null; };
const split = (c, at = cutAt(c)) => { if (at == null) return g.say(msg('hands-playhead-inside')); return c.i == null ? run(c, 'cell.split', { at }, at) : run(c, 'clip.split', { at: at * 16 }, at); };
// What is kept, to be pasted, is A.clipKept, for the hand and for the commands alike: notes as cell.copy keeps them, or { clip, bars }, a recording
function copy(c) {
  if (c.i == null) C.exec('cell.copy', { t: c.t, at: c.from });
  else A.clipKept = { clip: O.clone(S().tracks[c.t].clips[c.i]), bars: c.to - c.from };
}
/** put down at the playhead, on the track in front; the playhead goes to its end, so that the next one comes after it */
function paste(at = grid(g.where()), t = U.t) {
  const kept = A.clipKept;
  if (!kept) return false;
  if (kept.several) return pasteAll(at);
  const c = { t, from: at, to: at, name: '', ...kept.clip && { i: 0 } }, on = recorded(t);
  if (on !== !!kept.clip) { g.say(msg('hands-other-kind')); return false; }
  const done = kept.clip ? run(c, 'clip.add', { clip: { ...kept.clip, at: at * 16 } }, at) : run(c, 'cell.paste', { at }, at);
  if (done && !g.playing()) g.goBar(at + (kept.clip ? kept.bars : kept.long / kept.steps));
  return done;
}

// ======================================================================= what can be done to several
/** some steps that are one step of undo; or, if one of them can not be done, none of them @param {((merge: string) => any)[]} steps */
function together(steps) {
  const hold = W.S88Doc.provisional(), merge = 'clips' + performance.now();
  for (const f of steps) {
    const was = S();
    if (f(merge) !== false && S() !== was) continue;
    hold.cancel();
    paint();
    return false;
  }
  hold.keep();
  return true;
}
const written = list => list.filter(c => c.i == null), taken = list => list.filter(c => c.i != null);
/** a step on a recording, by its place on the track at that moment: the steps before may have changed it */
const onTake = (c, f) => merge => {
  const i = clips(c.t).find(q => q.name === c.name && Math.abs(q.from - c.from) < 0.001)?.i;
  A.U.track = c.t;
  return i != null && f(i, merge);
};
/** all of them so many bars along and so many tracks down */
const asked = (list, along, down, copying) => ({ list: written(list).map(c => [c.t, c.from]), by: along, down, copy: copying });
function moveAll(list, along, down, copying) {
  const notes = asked(list, along, down, copying);
  if (!along && !down) return false;
  if (down && taken(list).length) { g.say(msg('hands-recording-stays')); return false; }
  if (notes.list.length && !C.when('cell.moveAll', notes)) { g.say(C.whyNot('cell.moveAll', notes) || msg('daw-that-can-t-be-done-here')); return false; }
  const steps = taken(list).sort((a, b) => (b.from - a.from) * Math.sign(along)).map(c => onTake(c, (i, merge) => copying
    ? act('clip.add', { clip: { ...O.clone(S().tracks[c.t].clips[i]), at: (c.from + along) * 16 } }, merge) : act('clip.move', { k: i, at: (c.from + along) * 16 }, merge)));
  if (notes.list.length) steps.push(merge => act('cell.moveAll', notes, merge));
  if (!together(steps)) return false;
  chooseAt(list.map(c => ({ t: c.t + down, at: c.from + along })));
  return true;
}
/** the clips that start at these places are chosen, the first of them in front */
function chooseAt(places) {
  const list = places.map(q => clips(q.t).find(c => Math.abs(c.from - q.at) < 0.02)).filter(Boolean);
  if (list.length) choose(list[0], list[0].from, list);
}
function removeAll(list) {
  const steps = taken(list).map(c => onTake(c, (i, merge) => act('clip.remove', { k: i }, merge))), notes = written(list).map(c => [c.t, c.from]);
  if (notes.length) steps.push(merge => act('cell.clearAll', { list: notes }, merge));
  if (!together(steps)) return;
  U.mark = null;
  paint();
}
const startOf = list => Math.min(...list.map(c => c.from)), longOf = list => Math.ceil(Math.max(...list.map(c => c.to)) - startOf(list) - 1e-6);
/** the first is kept as one alone is, and with it all of them, by where they stand from it */
function copyAll(list) {
  if (!taken(list).length) return void C.exec('cell.copyAll', { list: list.map(c => [c.t, c.from]) });
  const start = startOf(list), items = list.map(c => { copy(c); return { kept: A.clipKept, down: c.t - list[0].t, along: c.from - start }; });
  A.clipKept = { ...items[0].kept, several: { items, long: longOf(list) } };
}
/** put down as they stood: the first on the track in front, the earliest at the playhead */
function pasteAll(at) {
  const { items, long } = A.clipKept.several, t = U.t, places = items.map(q => ({ t: t + q.down, at: at + q.along, kept: q.kept }));
  if (places.some(q => !S().tracks[q.t] || recorded(q.t) !== !!q.kept.clip)) { g.say(msg('hands-other-kind')); return false; }
  const steps = places.filter(q => q.kept.clip).map(q => merge => { A.U.track = q.t; return act('clip.add', { clip: { ...q.kept.clip, at: q.at * 16 } }, merge); });
  if (steps.length < places.length) steps.push(merge => act('cell.pasteAll', { t, at }, merge));
  if (!together(steps)) return false;
  chooseAt(places);
  if (!g.playing()) g.goBar(at + long);
  return true;
}
function menuOfSeveral(el, list) {
  const from = startOf(list);
  menu(el, [
    { head: msg('hands-clips', { count: list.length }) },
    { label: msg('track-loop-clip'), go: () => C.exec('transport.loopBars', { from: Math.floor(from + 1e-6), to: Math.ceil(from + longOf(list) - 1e-6) }) },
    '-',
    { label: msg('hands-cut'), keys: keyName('X'), go: () => { copyAll(list); removeAll(list); } },
    { label: msg('hands-copy'), keys: keyName('C'), go: () => copyAll(list) },
    { label: msg('hands-double'), keys: keyName('D'), go: () => moveAll(list, longOf(list), 0, true) },
    '-', { label: msg('app-delete'), keys: '⌫', bad: true, go: () => removeAll(list) },
  ], { label: msg('hands-clips', { count: list.length }) });
}

// ======================================================================= the menu of one, and its keys
function clipMenu(el, c, open) {
  if (among(c)) return menuOfSeveral(el, every());
  choose(c);
  menu(el, [
    { label: msg('track-open-clip'), go: open },
    ...c.i == null ? [{ label: msg('tx-title'), go: () => { open(); g.U.tab = 'notes'; const w = g.U.writing || (g.U.writing = { on: false, tab: 'transforms', op: 'trans', pad: -1, group: 'time', lane: -1, rule: 0, box: false }); w.on = true; w.tab = 'transforms'; w.box = false; paint(); } }] : [],
    { label: msg('daw-rename'), go: () => rename(el, c) },
    ...c.i == null ? [{ label: msg('daw-make-this-one-different'), go: () => { if (different(c)) open(); } }] : [],
    { label: msg('track-loop-clip'), go: () => C.exec('transport.loopBars', { from: Math.floor(c.from + 1e-6), to: Math.ceil(c.to - 1e-6) }) },
    // (its notes were drawn in the Handwriting room, and the drawing is there still)
    ...g.enter && W.S88Chalk.inked(S(), c.t, c.from * 16, c.to * 16) ? [{ label: msg('sheet-open-drawing'), go: () => { A.chalk.go = { t: c.t, bar: Math.floor(c.from + 1e-6) }; g.enter('lab:handwriting'); } }] : [],
    '-',
    { label: msg('hands-cut'), keys: keyName('X'), go: () => { copy(c); remove(c); } },
    { label: msg('hands-copy'), keys: keyName('C'), go: () => copy(c) },
    { label: msg('hands-double'), keys: keyName('D'), go: () => double(c) },
    { label: msg('hands-split'), keys: W.S88Keymaps.keysOf('clip.split'), off: cutAt(c) == null, go: () => split(c) },
    '-', { label: msg('app-delete'), keys: '⌫', bad: true, go: () => remove(c) },
  ], { label: msg('track-clip') });
}
function rename(el, c) {
  if (c.i != null) return g.ask(el, msg('daw-name'), c.name, name => run(c, 'clip.set', { set: { name } }, c.from));
  g.ask(el, msg('daw-name'), c.name, v => {
    const name = v.slice(0, 16), done = new Set(), ops = [], { patterns } = S().tracks[c.t];
    // (a clip that is a stretch of a part's notes has a name of its own there; its neighbours keep theirs)
    for (const { p, span: n } of K.at(S(), c.t, c.from)?.list || []) {
      const spans = K.spans(patterns[p]), at = ['tracks', c.t, 'patterns', p];
      if (done.has(p + '.' + n)) continue;
      done.add(p + '.' + n);
      if (spans) ops.push(O.set([...at, 'spans', n, 'name'], name));
      if (!spans || spans.length === 1) ops.push(O.set([...at, 'name'], name));
    }
    if (ops.length) edit(ops, 'RENAME CLIP');
  });
}
/** the notes of a clip are its own from here on, in every part it stands in. (A part has one pattern, so another clip in it goes along) */
function different(c) {
  const merge = 'apart' + performance.now(), parts = new Set((K.at(S(), c.t, c.from)?.list || []).map(q => q.k));
  return [...parts].filter(k => act('cell.copyNotes', { k, t: c.t }, merge)).length > 0;
}
function keysOfSeveral(e, list, cmd, k) {
  if (cmd && !e.altKey && !e.shiftKey) {
    if (k === 'c') copyAll(list); else if (k === 'x') { copyAll(list); removeAll(list); } else if (k === 'd') moveAll(list, longOf(list), 0, true); else return false;
    return true;
  }
  if (cmd) return false;
  if (k === 'backspace' || k === 'delete') { removeAll(list); return true; }
  if (k === 'escape') { choose(list[0]); return true; }
  const side = { arrowleft: -1, arrowright: 1 }[k], up = { arrowup: -1, arrowdown: 1 }[k];
  if (side) { const by = Math.max(-startOf(list), grid(list[0].from) + side * unit() - list[0].from); if (by) moveAll(list, by, 0, e.altKey); return true; }
  if (up) { if (list.every(c => S().tracks[c.t + up])) moveAll(list, 0, up, e.altKey); return true; }
  return false;
}
/** the keys of the song's clips. true: it was one of them */
function keys(e) {
  const c = chosen(), cmd = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  // (the bars' ruler is a slider that keeps its own keys: ui/daw-tracks.js. The rest are the clips' while it is in hand)
  if (e.target.closest('[role=slider]:not(.nums), [role=tablist]')) return false;
  const inBar = !!e.target.closest('.bar'), moves = /^arrow/.test(k) || k === 'enter';
  if (inBar && moves) return false; // (there they go from button to button)
  if (cmd && !e.altKey && !e.shiftKey && k === 'v') return !!A.clipKept && (paste(), true);
  if (cmd && !e.altKey && !e.shiftKey && k === 'a') { all(); return true; }
  if (!c) return false;
  const list = every();
  if (list.length > 1) return keysOfSeveral(e, list, cmd, k);
  if (cmd && !e.altKey && !e.shiftKey) {
    if (k === 'c') copy(c); else if (k === 'x') { copy(c); remove(c); } else if (k === 'd') double(c); else return false;
    return true;
  }
  if (cmd) return false;
  if (k === 'backspace' || k === 'delete') { remove(c); return true; }
  if (k === 'enter' && e.target.matches?.('.cell, .clip4') && W.S88Keymaps.reached(e.target)) { TR().openClip(c); return true; }
  const side = { arrowleft: -1, arrowright: 1 }[k], up = { arrowup: -1, arrowdown: 1 }[k];
  // (Shift: its end goes, as the loop's does; with Alt too, its start)
  if (side && e.shiftKey) {
    const by = side * unit(), least = Math.min(unit(), c.to - c.from);
    const from = clamp(grid(c.from, c) + by, 0, c.to - least), to = Math.max(c.from + least, grid(c.to, c) + by);
    if (e.altKey ? from !== c.from : to !== c.to) {
      if (e.altKey ? trim(c, from, null) : trim(c, null, to)) { const now = chosen(); if (now) W.S88Keymaps.announce(msg('hands-bar', { at: placeText(now.from) }) + ', ' + longText(now.to - now.from)); }
    }
    return true;
  }
  if (side) { const to = Math.max(0, grid(c.from) + side * unit()); if (to !== c.from) move(c, to, c.t, e.altKey); return true; }
  if (up) {
    // (to the next track that can have it)
    for (let t = c.t + up; S().tracks[t]; t += up) if (c.i == null ? C.when('cell.move', { t: c.t, at: c.from, to: c.from, toT: t }) : C.when('clip.transfer',{t:c.t,k:c.i,dest:t,at:c.from*16})) { move(c, c.from, t, e.altKey); break; }
    return true;
  }
  return false;
}

// ======================================================================= the drag
/** what a clip falls on, in bars: the one that was chosen, or by itself the smallest that is wide enough on the screen to be aimed at */
const unit = () => typeof snap === 'number' ? snap || 1 / 16 : U.ppb >= 176 ? 1 / 16 : U.ppb >= 96 ? 1 / 8 : U.ppb >= 48 ? 1 / 4 : 1;
/** (off, a recording lies wherever it is let go, and notes on a sixteenth) */
const grid = (v, c) => snap === 0 && c?.i != null ? Math.round(v * 1000) / 1000 : Math.round(v / unit()) * unit();
const END = 8;
/** which end of a clip a press is on: 'from', 'to' or '' its middle */
function endAt(e, el) {
  const r = el.getBoundingClientRect(), scale = r.width / el.offsetWidth || 1, wide = Math.min(e.pointerType === 'touch' ? 18 : END, el.offsetWidth / 4) * scale;
  return e.clientX < r.left + wide ? 'from' : e.clientX > r.right - wide ? 'to' : '';
}
let dragged = 0;
/** a clip is pressed: it is chosen by a click, or taken along. Under a finger the song scrolls, and only the clip that is
 * chosen already is taken hold of */
function press(e, c, el) {
  dragged = 0;
  if (e.button || e.pointerType === 'touch' && el.getAttribute('aria-pressed') !== 'true') return;
  const box = el.closest('.surface'), row = el.closest('.track'), scale = el.getBoundingClientRect().width / el.offsetWidth || 1, end = endAt(e, el);
  // (several go together, and an end is one clip's own)
  const list = !end && among(c) ? every() : [c], first = startOf(list), high = Math.min(...list.map(q => q.t)), low = Math.max(...list.map(q => q.t));
  const preview = end && c.i != null && W.S88DawClips.trimPreview(S().tracks[c.t].clips[c.i]);
  const began = { x: e.clientX, y: e.clientY, scroll: box.scrollLeft };
  /** @type {any[]} */ let ghosts = [];
  /** @type {any} */ let now = null;
  const line = h('div', { class: 'guide', 'aria-hidden': 'true' }), off = () => { for (const q of ghosts) q.remove(); line.remove(); for (const q of box.querySelectorAll('.going')) q.classList.remove('going'); box.style.cursor = ''; };
  const show = ev => {
    const by = ((ev.clientX - began.x) / scale + box.scrollLeft - began.scroll) / U.ppb, copying = ev.altKey && !end;
    let { from, to } = c, t = c.t;
    if (end === 'from') from = clamp(grid(c.from + by, c), 0, c.to - Math.min(unit(), c.to - c.from));
    else if (end) to = Math.max(c.from + Math.min(unit(), c.to - c.from), grid(c.to + by, c));
    else {
      const over = document.elementsFromPoint(ev.clientX, ev.clientY).find(q => q.matches?.('.track[data-t]'));
      if (over) t = clamp(+over.dataset.t, c.t - high, S().tracks.length - 1 + c.t - low);
      from = c.from + Math.max(-first, grid(by, c));
      to = from + c.to - c.from;
    }
    now = { from, to, t, copying };
    if (preview) [from, to] = preview(end, from, to);
    const down = t - c.t, can = end || !down || list.length===1 && c.i!=null && C.when('clip.transfer',{t:c.t,k:c.i,dest:t,at:from*16}) || !taken(list).length && C.when('cell.moveAll', asked(list, from - c.from, down));
    list.forEach((q, n) => {
      const place = box.querySelector(`.track[data-t="${q.t + down}"]`) || row, ghost = ghosts[n], a = end ? from : q.from + from - c.from, long = end ? to - from : q.to - q.from;
      if (ghost.parentNode !== place) place.append(ghost);
      Object.assign(ghost.style, { left: a * U.ppb + 'px', width: Math.max(4, long * U.ppb - 1) + 'px' });
      ghost.classList.toggle('no', !can);
    });
    ghosts[list.findIndex(q => same(q, c))].dataset.said = (copying ? '+ ' : '') + msg('hands-bar', { at: placeText(end === 'to' ? to : from) }) + ' · ' + longText(to - from);
    // (a line through every track where the end that moves will be)
    line.style.left = (end === 'to' ? to : from) * U.ppb + 'px';
    if (!line.parentNode) box.querySelector('.lane').append(line);
    for (const q of list.length > 1 ? box.querySelectorAll('.track [aria-pressed=true]:is(.cell.full, .clip4)') : [el]) q.classList.toggle('going', !copying);
    // (at the side of the view, the song goes along)
    const r = box.getBoundingClientRect(), heads = box.querySelector('.left').offsetWidth * scale;
    if (ev.clientX > r.right - 24) box.scrollLeft += 14; else if (ev.clientX < r.left + heads + 24) box.scrollLeft -= 14;
  };
  W.S88Hold.start(e, {
    waits: true,
    move(ev) {
      if (!ghosts.length) {
        if (Math.hypot(ev.clientX - began.x, ev.clientY - began.y) < 4) return;
        P.dragging = true;
        ghosts = list.map(q => h('div', { class: 'cellghost', 'aria-hidden': 'true', style: { '--c': g.color(q.t) } }));
        if (end) box.style.cursor = 'ew-resize';
      }
      show(ev);
    },
    end() {
      off();
      if (!ghosts.length) return;
      dragged = performance.now();
      if (!end && list.length > 1) moveAll(list, now.from - c.from, now.t - c.t, now.copying);
      else if (!end && (now.from !== c.from || now.t !== c.t)) move(c, now.from, now.t, now.copying);
      else if (end === 'from' && now.from !== c.from) trim(c, now.from, null);
      else if (end === 'to' && now.to !== c.to) trim(c, null, now.to);
      paint();
    },
    cancel() { off(); if (ghosts.length) dragged = performance.now(); paint(); },
  });
}
/** A part of the song is taken along the ruler, as a clip is along its track: the line shows where it will be let in, and with Alt the
 * first one stays. FROM: the bar that each part begins at. A finger takes the part that is chosen already, for it scrolls over the rest.
 * EL: its flag, where the press was on the button that lies over that */
function pressPart(e, k, from, el = e.currentTarget) {
  dragged = 0;
  const x0 = e.clientX, { sections } = S();
  if (e.button || sections.length < 2 && !e.altKey || e.pointerType === 'touch' && el.getAttribute('aria-pressed') !== 'true') return;
  const lane = el.closest('.lane'), row = el.closest('.parts'), scale = el.getBoundingClientRect().width / el.offsetWidth || 1, long = sections.map(g.secBars);
  const line = h('div', { class: 'guide', 'aria-hidden': 'true' }), ghost = h('div', { class: 'cellghost secghost', 'aria-hidden': 'true' }), off = () => { line.remove(); ghost.remove(); el.classList.remove('going'); };
  /** @type {any} */ let now = null;
  W.S88Hold.start(e, {
    waits: true,
    move(ev) {
      if (!now && Math.abs(ev.clientX - x0) < 4) return;
      P.dragging = true;
      const bar = (ev.clientX - row.getBoundingClientRect().left) / scale / U.ppb, gap = from.filter((at, i) => bar > at + long[i] / 2).length, copying = ev.altKey;
      now = { to: !copying && gap > k ? gap - 1 : gap, copying };
      const at = gap < from.length ? from[gap] : from.at(-1) + long.at(-1);
      line.style.left = at * U.ppb + 'px';
      Object.assign(ghost.style, { left: (from[k] + (ev.clientX - x0) / scale / U.ppb) * U.ppb + 'px', width: Math.max(4, long[k] * U.ppb - 1) + 'px' });
      ghost.dataset.said = (copying ? '+ ' : '') + msg('hands-bar', { at: placeText(at) });
      if (!line.parentNode) { lane.append(line); row.append(ghost); }
      el.classList.toggle('going', !copying);
      const r = el.closest('.surface').getBoundingClientRect(), heads = el.closest('.surface').querySelector('.left').offsetWidth * scale;
      if (ev.clientX > r.right - 24) el.closest('.surface').scrollLeft += 14; else if (ev.clientX < r.left + heads + 24) el.closest('.surface').scrollLeft -= 14;
    },
    end() {
      off();
      if (!now) return;
      dragged = performance.now();
      if ((now.copying || now.to !== k) && act('section.move', { k, to: now.to, ...now.copying && { copy: true } })) { U.k = now.to; U.mark = null; }
      paint();
    },
    cancel() { off(); if (now) dragged = performance.now(); paint(); },
  });
}
/** was something just let go: the click that comes of it is no press */
const wasDragged = () => performance.now() - dragged < 300;
/** What a clip has in it is shown under the song as it is pressed, whatever was open there: its notes, or its wave. The keys stay with the
 * clip until the hand goes into the notes. A phone has one place at a time, so there a second press opens it */
let down = '';
function bring(c, k) {
  if (matchMedia('(max-width: 820px), (max-height: 559px)').matches || g.onMap?.()) return;
  const tab = 'notes';
  if (U.tab !== tab || U.shut) U.fromClip = k || true;
  Object.assign(U, { bus: null, tab, shut: false });
}
/** what a clip's button hears of the hand @param {Clip} c @param {() => void} open @param {boolean} on it is the one that is chosen */
const hears = (c, open, on) => ({
  onpointerdown: e => { down = c.t + '.' + c.from; press(e, c, e.currentTarget); },
  onpointermove: e => {
    const el = e.currentTarget;
    if (!P.dragging && e.pointerType !== 'touch' && !el.closest('.zooming'))
      el.style.cursor = endAt(e, el) ? 'ew-resize' : '';
  },
  // (where there is no double click, and at the keyboard, what is chosen already is opened)
  onclick: e => {
    if (wasDragged()) return;
    if (e.shiftKey) return more(c);
    if (on && !among(c) && (!e.detail || matchMedia('(pointer: coarse)').matches)) return open();
    // (the press that makes a clip where nothing was ends on it, and is not a press on it)
    if (!e.detail || down === c.t + '.' + c.from) bring(c, e.currentTarget.dataset.k);
    down = '';
    choose(c, e.detail && c.i == null ? clamp(c.from + (e.clientX - e.currentTarget.getBoundingClientRect().left) / U.ppb, c.from, c.to - 0.01) : c.from);
    if (!g.playing()) g.goBar(Math.floor(c.from + 1e-6));
  },
  ondblclick: () => open(),
  oncontextmenu: e => { e.preventDefault(); W.S88Hold.cancel(); clipMenu(e.currentTarget, c, open); },
});
return { follows, snaps, snapName, get snap() { return snap; }, unit, placeText, clips, chosen, choose, among, withIt, every, all, hears, keys, copy, paste, remove, double, split, move, trim, clipMenu, pressPart, wasDragged, get kept() { return !!A.clipKept; } };
};
})();
