// THE STUDIO'S PAGE: the bodies of its places, its bar, and the ways to them. Zoom Atlas (ui/lib/atlas) lays them out, by the
// shells of ui/surface-places.js. The editors are ui/daw.js, the rooms ui/rooms.js, the library ui/finder.js (docs/SHELLS.md).
// Where a person is has two sides that agree: what is open in the shell, and S88Daw.ui (tab, t, shut), which the editors and
// the rooms set. follow() goes from the second to the first, and heed() from the first to the second. Defines window.S88Surface.
(function () {
'use strict';
const W = window, msg = W.S88L10n.t, M = W.S88, A = W.S88App, Doc = W.S88Doc, P = W.S88Plain, Places = W.S88SurfacePlaces, Where = W.S88SurfaceWhere;
A.pictureLanes = bars => W.S88PictureView.lanes(bars);
const Chapter = W.S88Chapter;
const { h, icon, closeMenu } = P;
const $ = (/** @type {string} */ q) => document.querySelector(q), S = () => M.song, KM = () => W.S88Keymaps;
const exec = (/** @type {string} */ id, /** @type {CommandArgs} */ args = {}) => W.S88C.exec(id, args);
const phone = () => innerWidth / type() < 821;

let inView = ''; // (the track that was last brought into view: chosenInView)
let g, B, app, data, finder, pictures, drawn, bars, top, dock;
let room = null;        // the room that is open: { id, name, own, box, on }
let ready = false, whole = false;
const chapters = new Map(), bodies = new Set();
const views = new Map(); // the places that say where in them one is, by id: { read(), go(text) }

// ======================================================================= the places
let shape = '', extra = null; // (extra: a studio, a lesson or a chapter that is open, and is not in the list of rooms)
/** the rooms of the song in the order they are wanted in: to play it, to write it, its sounds, and to finish it; and a picture of each */
const ROOM_ICONS = { remix: 'grid16', decks: 'clipSpin', compose: 'pencil', harmony: 'chord', score: 'mCOURSE', theory: 'vidGlobe', tuning: 'studioWest',
  recording: 'singer', model: 'studioCabinet', face: 'synth:OSC', neuron: 'cube16', reference: 'pMix', video: 'vidWaves', export: 'studioTape', io: 'mixRoute', script: 'studyCode' };
const roomList = () => Object.entries(W.S88Rooms.LIST).filter(([, r]) => !r.lessons && !r.gone?.()).map(([key, r]) => ({ id: 'room:' + key, name: r.name }));
/** all there is to go to. Studios, racks and lessons are there once the library is read, and chapters once the manual is */
function everything() {
  const shelf = (/** @type {string} */ id) => B.shelves.find((/** @type {{ id: string, families?: unknown[] }} */ s) => s.id === id)?.families || [], F = W.S88LibraryFamilies;
  const { video, world, experiments } = F.studios(shelf('studios'), roomList());
  const racks = F.rackGroups(shelf('racks'));
  g.photographed = new Set(shelf('racks').map(f => f.items[0]?.id));
  const films = shelf('room').filter(f => f.id === 'room.film');
  const group = (/** @type {string} */ id, /** @type {string} */ name, /** @type {unknown[]} */ items, /** @type {unknown[]} */ families) => ({ id, name: msg(name), items, families });
  const groups = [
    group('racks', 'shelves-racks', [], racks),
    group('video', 'tabs-video', video, films),
    group('lessons', 'learn-lessons', world, shelf('learn')),
    group('experiments', 'folder-experiments', [], experiments),
  ].filter(q => q.items.length || q.families.length);
  const book = !chapters.size ? [] : (g.book?.parts || []).map(p => ({ id: p.id, title: p.title,
    chapters: [...p.chapters || [], ...(p.groups || []).flatMap(q => q.chapters)].filter(n => chapters.has(n))
      .map(n => ({ id: 'manual.' + n, name: chapters.get(n).title })) }));
  const contains = q => q.items.some(e => e.id === extra.id) || q.families?.some(contains);
  if (extra && extra.id !== 'room' && !groups.some(contains) && !book.some(p => p.chapters.some(c => c.id === extra.id)))
    groups.at(-1).items.push(extra);
  // (studios, racks and lessons have places of their own, so they are no shelves here)
  const shelves = B.shelves.filter(s => !['studios', 'racks', 'learn'].includes(s.id)).map(({ id, name }) => ({ id, name }));
  return { groups, book, shelves };
}
/** the tree again, when its places or their names are others */
function plant() {
  const next = Places.tree(g, everything()), now = JSON.stringify(next);
  if (now === shape) return;
  shape = now;
  data.set(next);
}
/** a place that there is now, seen or not */
const has = (/** @type {string} */ id) => shape.includes(JSON.stringify({ id }).slice(1, -1));
const opened = () => app ? app.state.open.map((/** @type {{ id: string }} */ p) => p.id) : [];
/** the editor that is open, or null */
const editing = () => opened().findLast(id => Places.meaning(id)) || null;
/** a place opened, instead of another of its sort */
/** @param {string} id @param {string|null} [instead] */
function open(id, instead) {
  if (instead === id) instead = null;
  const r = app.run('place.open', instead ? { id, instead } : { id });
  if (!r.ok) W.S88Faults.warn(id + ': ' + r.why);
  return r.ok;
}
/** @param {string} id */
function close(id) {
  if (!opened().includes(id)) return false;
  const held = !mapped() && partOf(document.activeElement) === 'dock', over = id === 'library' && windowed(), { ok } = app.run('place.close', { id });
  // (the browser may have been opened from the dock, and that is not brought out over the room that was opened since)
  if (over && app.state.front !== over) app.run('place.front', { id: over });
  // (the keyboard goes back to the song, and not to what was opened last, which may be the search of the browser)
  if (held && !editing()) atSong();
  return ok;
}
/** the keyboard is at a thing of the page, or, when that is gone, at the song */
function atSong(at) {
  const to = at?.isConnected && at !== document.body ? at : $('.za-f[data-place="song"] .za-in');
  if (!to) return;
  if (to.tabIndex < 0) to.tabIndex = -1;
  to.focus({ preventScroll: true });
}

/** something is done elsewhere on the page, and the keyboard stays where it is: at the same control, though it may have been made again */
function keyboardStays(f) {
  const on = document.activeElement, k = on?.dataset?.k, part = partOf(on);
  f();
  if (!on || on === document.body || on === document.activeElement) return;
  const same = on.isConnected && on.getClientRects().length ? on : k && [...document.querySelectorAll(`[data-k="${CSS.escape(k)}"]`)].find(e => partOf(e) === part && e.getClientRects().length);
  if (same) same.focus({ preventScroll: true });
}

/** the clip that was pressed, while the editor that it opened comes: that one asks for the keyboard when it has arrived, and the clip keeps it */
let atClip = '';
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { atClip = ''; }, true);
addEventListener('focusin', e => {
  if (!atClip || !e.target.matches?.('.za-in') || partOf(e.target) !== 'dock') return;
  const k = atClip;
  queueMicrotask(() => document.querySelector(`.surface [data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }));
}, true);

/** where the last press was, which says where in a lane it was */ let pressed = null;
for (const e of ['pointerdown', 'pointerup']) addEventListener(e, v => { pointed = v.clientX; pressed = { x: v.clientX, when: performance.now() }; }, true);
/** where the hand points across the window, by a press, the wheel or the middle of two fingers */ let pointed = null;
addEventListener('wheel', e => { pointed = e.clientX; }, { capture: true, passive: true });
// Panels stand side by side in a row that scrolls across, and each scrolls down. One that has come to its end hands the rest of
// the turn to the row, so the same movement goes on to the next panel. (What scrolls time or pitch keeps it)
const ROWS = '.za-in, .mxall, .mxbuses', KEEPS = '.surface, .roll, .room, .finder, dialog, [popover]';
addEventListener('wheel', e => {
  const from = e.target;
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || !(from instanceof Element) || from.closest(KEEPS)) return;
  /** @type {Element | null} */ let row = null;
  for (/** @type {Element | null} */ let x = from; x && x.id !== 'daw'; x = x.parentElement) {
    if (x.scrollHeight - x.clientHeight > 1 && /auto|scroll/.test(getComputedStyle(x).overflowY)
      && (e.deltaY > 0 ? x.scrollTop + x.clientHeight < x.scrollHeight - 1 : x.scrollTop > 1)) return;
    if (!row && x.matches(ROWS) && (e.deltaY > 0 ? x.scrollLeft + x.clientWidth < x.scrollWidth - 1 : x.scrollLeft > 1)) row = x;
  }
  if (row) row.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? row.clientWidth : 1);
}, { passive: true });
addEventListener('touchmove', e => { if (e.touches.length === 2) pointed = (e.touches[0].clientX + e.touches[1].clientX) / 2; }, { capture: true, passive: true });

/** the editors that lie over the song and the dock, and what the dock was at before */
const ABOVE = ['video'];
let under = null;
// ---- where the hand is: what the keys are for. Every one that listens to a key for the clips, the notes or an instrument asks here
let hand = 'song';
/** the part of the page a thing is in: song, dock, browser, window (over the song), room, map; menu, or bar; '' is none */
function partOf(el) {
  if (el?.closest?.('.pl-pop')) return 'menu';
  if (el?.closest?.('.finder')) return 'browser';
  const f = el?.closest?.('.za-f');
  if (!f) return '';
  const { place, in: at } = f.dataset;
  if (at === 'bar') return 'bar';
  if (!place) return at === 'dock' ? 'dock' : 'map';
  return place === 'song' ? 'song' : place === 'library' ? 'browser' : ABOVE.includes(place) ? 'window' : Places.meaning(place) ? 'dock' : 'room';
}
/** (a menu and the bar are not where one works: the hand comes back from them to where it was) */
function handAt(e) {
  const at = partOf(e.target);
  if (at && at !== 'bar' && !(hand === 'dock' && at === 'song' && !g.U.shut && e.target.closest?.(BESIDE))) return at;
  const gone = { dock: g.U.shut, browser: finder.shut, window: !ABOVE.includes(editing()), room: !room, map: !mapped() }[hand];
  return gone ? mapped() ? 'map' : 'song' : hand;
}
/** Mute, a level or a tool over the tracks is pressed on the way: the notes that are chosen stay in hand, and the next Cut is theirs */
const BESIDE = '.hb, .rg, .rowtop, .nums', beside = (e, at) => at === 'song' && hand === 'dock' && !g.U.shut && !!e.target.closest?.(BESIDE);
// (a press or a key of a person's. The page moves the keyboard about by itself too)
let byKey = false; // (the last thing a person did was a key, and not a press)
for (const kind of ['pointerdown', 'keydown']) addEventListener(kind, e => { byKey = kind === 'keydown'; const at = partOf(e.target); if (at && at !== 'bar' && at !== 'menu' && !beside(e, at)) hand = at; }, true);
// A part that opens takes the keyboard itself, before anything in it is chosen. Tab goes on from there to the first thing in it, and
// back from there to what is before it: the plane would begin again at the top of the page
const STOPS = 'a[href], button, input, select, textarea, summary, iframe, [tabindex]';
const firstIn = el => [...el.querySelectorAll(STOPS)].find(q => q.tabIndex >= 0 && !q.disabled && q.getClientRects().length && !q.closest('[inert], [aria-hidden=true]') && getComputedStyle(q).visibility !== 'hidden');
addEventListener('keydown', e => {
  if (e.key !== 'Tab' || e.altKey || e.metaKey || e.ctrlKey || !e.isTrusted || !e.target.matches?.('.za-in, .nroom, .ff') || e.target.tabIndex >= 0) return;
  if (!e.shiftKey && KM()?.match(e) === 'view.toggleMap' && canCycleView(e)) return;
  const to = /** @type {HTMLElement | undefined} */ (firstIn(e.target));
  if (!to) return;
  e.preventDefault();
  e.stopPropagation();
  to.focus();
  if (e.shiftKey) to.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
}, true);
let busy = false, told = null; // (told: the editor that both sides know of)
/** the room that is open, or the library's map: what is over the editors */
const covered = () => opened().find(id => !Places.meaning(id) && !Places.ROWS[id] && id !== 'library' && id !== 'song');
/** beside the song, a bus and the master have their devices as a track has: each is an editor of its own */
const busOf = (/** @type {string|null|undefined} */ id) => !mapped() && /^(?:bus\d+|master)$/.test(id || '') ? id : '';
/** the editor that is asked for */
const wanted = () => !mapped() && g.U.bus && g.U.tab === 'sound' ? g.U.bus : Places.editor(g.U.tab, g.U.t);
/** what the editors ask for (U) is opened. A room or the library stays where it is, over it */
function follow() {
  if (!app || busy || covered()) return;
  const { U } = g, at = editing(), want = U.shut ? null : wanted();
  if (want === at || !U.shut && shows(at)) return;
  busy = true;
  const before = Places.meaning(at)?.tab;
  if (ABOVE.includes(U.tab) && !U.shut && !ABOVE.includes(before)) under = { tab: before || 'sound', shut: !before };
  // (the same editor, for another track: whoever goes along the tracks with the keyboard stays among them)
  if (want && U.fromClip) atClip = typeof U.fromClip === 'string' ? U.fromClip : '';
  if (!want) close(at); else if (U.fromClip || at && before === U.tab) keyboardStays(() => open(want, at)); else open(want, at);
  // (an editor that is opened, and not only shown for another track, is what one works in next)
  if (want && before !== U.tab && !mapped() && !U.fromClip) hand = ABOVE.includes(U.tab) ? 'window' : 'dock';
  told = editing();
  busy = false;
  if (want && U.tab === 'notes' && byKey && !U.fromClip) toNotes();
  U.fromClip = false;
}
/** notes opened from the keyboard are written at once: it goes to their grid, and not to the top of the editor, a hundred stops before */
function toNotes(tries = 20) {
  const at = document.activeElement;
  if (at?.matches('.za-in:focus-visible') && partOf(at) === 'dock') {
    const grid = /** @type {HTMLElement | null} */ (at.querySelector('[data-k="roll"]'));
    if (grid) return grid.focus({ preventScroll: true });
  }
  if (tries) requestAnimationFrame(() => toNotes(tries - 1));
}
/** whether an editor is the one that is asked for, or the part of it that belongs to one channel */
/** @param {string} id */
function shows(id) {
  if (busOf(id) || busOf(wanted())) return id === wanted();
  const q = Places.meaning(id);
  return !!q && q.tab === g.U.tab && (q.t == null || q.t === g.U.t);
}
/** what a person opened or closed in the shell is told to the editors */
function heed() {
  if (busy) return;
  const { U } = g, at = editing(), q = Places.meaning(at);
  // (only another one: what the editors have asked for since is theirs to say)
  if (at !== told) {
    const gone = Places.meaning(told)?.tab;
    told = at;
    // (what lay over the song is closed: the dock is as it was under it)
    if (!q && ABOVE.includes(gone) && under) {
      const was = under;
      under = null;
      Object.assign(U, was);
      if (!was.shut) return void requestAnimationFrame(g.paint);
    }
    if (busOf(at)) { U.bus = at; U.tab = 'sound'; } else if (q) {
      if (q.t != null && mapped()) U.bus = null;
      if (q.t != null && q.t !== U.t) { U.sel = []; A.U.track = U.t = q.t; }
      U.tab = q.tab;
      if (q.card) U.open.add(q.card);
      if (q.tab === 'notes' && pointed != null && mapped()) {
        // (it is the clip that is chosen in the Song view too)
        const bar = drawn.barAt(at, pointed);
        if (bar != null) U.k = S().sections.findLastIndex((_, k) => g.secStart(k) <= bar);
        U.mark = { t: U.t, at: bar ?? g.secStart(U.k) };
      }
    }
    U.shut = !q;
    g.paint();
  }
  if (finder.shut === opened().includes('library')) {
    if (finder.shut) finder.open(); else finder.close();
  }
  if (KM() && app.state.front) KM().announce(app.thing(app.state.front)?.name || '');
  bar();
  address();
}

// ======================================================================= the bodies
/** what was made again has the clocks, the meters and the playhead as they are now, before it is on the screen. Once for all of it */
let unseen = false;
function seen() {
  if (unseen) return;
  unseen = true;
  queueMicrotask(() => { unseen = false; g.seen(); });
}
/** a body that is drawn again after each change to the song, but not while it is covered */
function body(box, draw, more = {}, release = () => false) {
  let rests = false, late = false, drawn = '';
  const size = () => box.clientWidth + ' ' + box.clientHeight;
  const self = {
    paint() {
      if (rests || !box.clientWidth) { late = true; return; }
      late = false;
      draw();
      drawn = size();
      seen();
      if (goals.has(more.id)) queueMicrotask(() => land(more.id));
    },
    // (the first word of its size comes when it has been drawn at that)
    resize() { if (late || size() !== drawn) g.keep(self.paint); },
    rest() {
      if(box.querySelector('.va-editor')) W.S88PictureView.closeMic();
      rests = true; if (release()) late = true;
    },
    wake() { rests = false; if (late) g.keep(self.paint); },
    ...more,
    close() {
      if(box.querySelector('.va-editor')) W.S88PictureView.closeMic();
      bodies.delete(self);
      if (views.get(more.id) === self.view) views.delete(more.id);
      more.close?.();
    },
  };
  bodies.add(self);
  if (more.view) views.set(more.id, more.view);
  requestAnimationFrame(() => { if (bodies.has(self)) g.keep(self.paint); });
  return self;
}
/** the editors are made in px, so for larger type they are made larger whole, as long as 320 px of them still fit */
const type = () => Math.max(1, Math.min(4, parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1));
const grown = () => Math.min(type(), Math.max(1, innerWidth / 320));
/** what an editor is drawn in */
function pane(box, name) {
  const el = h('div', { class: 'pane ' + name });
  box.append(el);
  return el;
}
/** @param {HTMLElement} region */
function song(region) {
  const page = g, box = pane(region, ''), surface = () => box.querySelector('.surface');
  let seen = 0; // where it was last: a drawing's own scroll, and one up or down, are no move of the bars
  const draw = (moving = false) => {
    page.U.from = Math.min(page.U.from, bars.last(box));
    if (moving && surface()) page.TR.zoom(box);
    else P.fill(box, page.arrange(box));
    const el = surface();
    if (!(el instanceof HTMLElement)) return;
    el.scrollLeft = page.U.from * page.U.ppb;
    seen = el.scrollLeft;
    page.holdName(el, true);
    if (moving) return;
    wholeRows(el);
    chosenInView(el);
  };
  // Movement can still change the scale while the shell covers the song.
  const visible = () => !box.closest('.za-f.rest');
  const mine = { box, draw: () => visible() && draw(), zoom: () => visible() && draw(true),
    view: () => box.querySelector('.arr'),
    down: (/** @type {number} */ y) => { const el = surface(); if (el) el.scrollTop += y; } };
  const stop = bars.show(mine);
  box.addEventListener('scroll', e => {
    if (!(e.target instanceof HTMLElement) || e.target !== surface()) return;
    if (Math.abs(e.target.scrollLeft - seen) < 1) return;
    seen = e.target.scrollLeft;
    // (what the browser rounds, or cuts off at the end, is not a move)
    const wide = page.barWide(box), from = seen / wide;
    if (Math.abs(from - page.U.from) * wide > 1) bars.moved(mine, from);
  }, true);
  return body(box, mine.draw, { id: 'song', view: Where.song(page, box, mine.draw),
    atEdge: edgeOf(box), close() { stop(); page.TR.close(box); }
  }, () => { page.TR.rest(box); return true; });
}
/** two fingers that come together make the bars narrower, and leave the place only when they are at their narrowest */
const edgeOf = box => way => way !== 'zoom' ? 'both' : g.U.zoom > bars.whole(box) + 1e-6 && !W.S88Pinch.over ? 'middle' : 'start';

/** @param {HTMLElement} region @param {{ id: string }} thing */
function work(region, thing) {
  const { tab, card } = Places.meaning(thing.id);
  if (tab === 'lines') return lines(region, thing);
  const box = pane(region, 'draw'), over = h('div', { class: 'over-draw' }), view = tab === 'notes' ? g.notesView() : Where.cards(g, box, () => g.paint());
  const mapHead = mapped() && tab === 'sound' && g.movers?.bar ? h('div', { class: 'dockhead dkbars', style: 'height:44px;padding:0 12px;display:flex;align-items:center;border-bottom:1px solid #d5dde2;background:#fff' }, g.movers.bar()) : null;
  region.append(over);
  function releaseAudio() {
    if (!box.querySelector('.wave-editor, .rec-wave')) return false;
    W.S88DawClips.closeEditors(box);
    return true;
  }
  return body(box, () => {
    // (while it closes, or another takes its place, it is not the one that is chosen)
    if (!shows(thing.id)) return;
    // (on a phone, whose they are is over them. At a desk the head of the dock says it)
    const { t } = Places.meaning(thing.id);
    const { TR, movers, U, DV } = g;
    const showMapMovers = !!(mapHead && t != null && S().tracks[t]?.mode !== 4 && TR.midiInto(t) < 0);
    const said = !mapped() && dock?.said();
    over.replaceChildren(...(showMapMovers ? [mapHead] : said ? [said] : []));
    region.classList.toggle('named', !!(showMapMovers || said));
    if (showMapMovers) movers.paint();
    box.classList.toggle('compact', box.clientHeight < 300 && box.clientWidth > 640);
    // (a phone has one mixer, on the Map as in the song)
    // (a track that plays another's instrument has neither a sound, nor effects, nor a channel: only where its notes go)
    if (U.bouncing && tab === 'sound' && U.bouncing.t === t) return W.S88Performance.drawBounce(g,box);
    if (box.querySelector('.bounce-form')) box.replaceChildren();
    if (t != null && tab !== 'notes' && TR.midiInto(t) >= 0) return DV.draw(box, null, tab);
    // (a bus is a chain of devices, on the Map as in the song)
    if (/^bus/.test(thing.id)) return g.DV.draw(box, thing.id, 'effects');
    if (tab === 'sound' && t != null && S().tracks[t]?.patch?.instrument)
      return g.DV.draw(box,null,tab);
    if (tab === 'video' && S().videoLab?.tracks.length) {
      const pictures = W.S88PictureView;
      if (pictures.tab !== 'film') return pictures.draw(box,()=>g.paint());
      g.work(tab,box,card);
      box.querySelector('.picture-back')?.remove();
      const back=pictures.pages(()=>g.paint());
      back.classList.add('picture-back');
      (box.querySelector('.body')||box).prepend(back);
      return;
    }
    if (!/^(sound|effects|mix)$/.test(tab)) return g.work(tab, box, card);
    if (tab !== 'mix' || busOf(thing.id)) return g.DV.draw(box, null, tab);
    // (which rows have room is known when the strips are drawn, and the head of the dock says it)
    const was = g.MX.says();
    g.MX.draw(box);
    if (g.MX.says() !== was) dock?.paint();
  }, { id: thing.id, view, region, close() {
    releaseAudio();
    if (region.contains(W.S88FxFace.now?.el)) W.S88FxFace.close();
  } }, releaseAudio);
}

/** an effect opens in the place it is in, over its neighbours there, and nowhere else */
W.S88FxFace.inside = () => [...bodies].find(q => q.region?.isConnected && q.region.clientWidth && shows(q.id) && !q.region.closest('.za-f.rest'))?.region || null;

/** the lines that move the controls of a track, on the bars of the song @param {HTMLElement} box @param {{ id: string }} thing */
function lines(box, thing) {
  const { t } = Places.meaning(thing.id), grown = g.moves.grown(box);
  let from = 0, wide = 0;
  // (one thing, so that Movement is made again only when there is something else in it)
  const item = { id: thing.id, t, c: '', of: '' };
  const draw = () => {
    wide = g.barWide(box);
    from = Math.min(g.U.from, bars.last(box)) * wide;
    Object.assign(item, { c: g.color(t), of: g.nice(S().tracks[t].name) });
    grown.show(item, 1,
      { top: 0, x: grown.HEAD - from, U: wide, y: 0, h: 1, ny: 0, nh: 1, quiet: true, regions: notes });
  };
  /** @param {CanvasRenderingContext2D} c @param {number} y @param {number} height */
  function notes(c, y, height) {
    const tr = S().tracks[t], w = box.clientWidth;
    let start = 0;
    S().sections.forEach((/** @type {Section} */ q, /** @type {number} */ k) => {
      const x = grown.HEAD - from + start * wide;
      start += g.secBars(q);
      const long = g.secBars(q) * wide, p = g.patAt(k, t);
      if (x > w || x + long < 0) return;
      c.fillStyle = p < 0 ? 'rgba(30,36,40,.07)' : g.color(t);
      c.beginPath();
      c.roundRect(x, y, Math.max(1, long - 1), height, 6);
      c.fill();
      if (p >= 0 && tr) g.drawNotes(c, tr, tr.patterns[p], x, long, y + 8, height - 16, g.secBars(q) * g.perBar(tr), '#fff');
    });
  }
  const mine = { box, draw, view: () => box.querySelector('.mv'), down: grown.scroll }, stop = bars.show(mine);
  /** another bar is the first in view, here and in the song @param {number} bar */
  const move = bar => { g.U.from = Math.max(0, Math.min(bars.last(box), bar)); bars.moved(null, g.U.from); };
  /** @param {WheelEvent} e */
  const wheel = e => {
    if (e.ctrlKey || e.metaKey || !e.deltaX || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
    const to = Math.max(0, Math.min(bars.last(box), g.U.from + e.deltaX / wide));
    // (at the end of the song the wheel is what is around it's)
    if (Math.abs(to - g.U.from) * wide < 0.5) return;
    e.preventDefault();
    move(to);
  };
  box.addEventListener('wheel', wheel, { passive: false });
  const seen = () => (box.clientWidth - grown.HEAD) / wide;
  const view = {
    read: () => g.U.zoom !== 1 || from > 2 ? Where.range(from / wide, Math.min(g.bars(), from / wide + seen())) : '',
    go(/** @type {string} */ text) {
      const r = Where.ranged(text);
      if (!r) return;
      g.U.zoom = g.zoomFor(box, r.to - r.from);
      move(r.from);
    },
  };
  return body(box, draw, { id: thing.id, view, atEdge: edgeOf(box),
    close() { stop(); box.removeEventListener('wheel', wheel); grown.hide(); } });
}

/** @param {HTMLElement} box */
function library(box) {
  box.append(finder.el);
  requestAnimationFrame(() => finder.fit());
  return { resize: () => finder.fit(), close: () => finder.el.remove() };
}

/** The Song view's editable lanes on a common ruler, with the selected one marked. */
function row(region, thing) {
  if (!mapped()) {
    requestAnimationFrame(() => { close(thing.id); g.X.show(thing.id, true); open('song'); });
    return { close() {} };
  }
  const box = pane(region, 'map-lanes pl');
  return body(box, () => {
    const count = Math.max(1, g.bars()), width = Math.max(box.clientWidth - 158, Math.min(12000, count * 28));
    const ppb = width / count;
    const parts = h('div', { class: 'map-parts' }, S().sections.map((part, k) =>
      h('span', { style: { width: g.secBars(part) * ppb + 'px' }, title: g.secName(k) }, g.secName(k))));
    const step = Math.max(1, Math.ceil(40 / ppb));
    const ruler = h('div', { class: 'map-ticks' }, Array.from({ length: Math.ceil(count / step) }, (_, i) =>
      h('span', { style: { width: Math.min(step, count - i * step) * ppb + 'px' } }, String(1 + i * step))));
    const rows = g.X.songLanes(width, ppb);
    for (const q of rows) {
      q.head.querySelector('.lane-x')?.remove();
      q.head.classList.toggle('active', q.id === thing.id);
      q.head.style.height = q.h + 'px';
      q.row.classList.toggle('active', q.id === thing.id);
    }
    const scroll = box.scrollLeft;
    box.replaceChildren(h('div', { class: 'map-labels' }, h('b', null, msg('surface-parts')), ...rows.map(q => q.head)),
      h('div', { class: 'lane', style: { width: width + 'px' } }, ruler, parts, ...rows.map(q => q.row)));
    box.scrollLeft = scroll;
  }, { id: thing.id });
}

/** the first thing to do in an empty song is in the library, and one is taken to where that is */
function first(box, thing) {
  requestAnimationFrame(() => { close(thing.id); app.go(Places.FIRST[Number(thing.id.slice(5))][0]); });
  return { close() {} };
}

/** What cannot be seen is not heard: a room, or a thing of the library, is closed when something else is opened in its place. What
 *  stands beside it, as the browser does, takes nothing of its place */
function notSeen(box, id) {
  setTimeout(() => {
    // (the library only lies over a view that fills the window: the view stays)
    if (VIEW_OF[id] && document.body.classList.contains('library-over')) return;
    if (box.closest('.za-f.rest')) close(id);
  });
}

// ---- a room: a file of ui/rooms.js, a chapter of the manual, or a studio, which is a page of its own
function roomBody(box, thing) {
  const preset = B.get(thing.id);
  if (preset?.table) {
    requestAnimationFrame(() => { if (close(thing.id)) enter(preset); });
    return { close() {} };
  }
  const { id } = thing, e = asked?.id === id ? asked : { id }, own = ownOf(id), mine = { id, name: thing.name, own, at: '', on: null,
    // (what is done with all of the room is beside its name)
    tools: h('span', { class: 'rtools' }) };
  asked = null;
  room = mine;
  W.S88.mic.leave();
  W.S88Rooms.opened(e.view || '');
  B.stop();
  closeMenu();
  // (a studio has a sound of its own)
  if (!own && id !== 'room' && id !== 'lab:handwriting' && g.playing()) g.play(); // (the Room and Canvas play the song themselves)
  const el = own
    ? h('div', { class: 'nroom r-' + own.key, tabindex: -1, 'data-focus': '' })
    : h('iframe', { title: thing.name, allow: 'autoplay; microphone; midi', src: 'room.html#' + id });
  if (!own) W.S88Pinch.through(el);
  mine.box = h('section', { class: 'room', 'aria-label': thing.name }, el);
  box.append(mine.box);
  document.body.classList.add('roomed');
  document.body.classList.remove('library-over');
  if (id === 'room') document.body.classList.add('room-inside');
  if (id === 'lab:handwriting') document.body.classList.add('canvas-inside');
  if (id === 'room:score') document.body.classList.add('notation-inside');
  if (own) W.S88Loading.after.wait('room ' + id, fill(mine, el, e)).catch(x => {
    W.S88Faults.error('a room did not open', x);
    el.replaceChildren(h('p', { class: 'rnone' }, msg('surface-this-did-not-open', { error: String(x?.message || x) })));
  });
  else mine.on = {};
  bar();
  return {
    tools: mine.tools,
    rest: () => notSeen(box, id),
    close() {
      mine.gone = true;
      mine.on?.close?.();
      if (!own) el.contentWindow?.S88RoomHost?.leave();
      // (notes just played into a rack that is only looked at keep it, and may be on their way still)
      // (however often it takes its look again until then, it is this room that is closed)
      const looked = Doc.room();
      if (M.unheard() && Doc.looked()) M.recorded().catch(e => W.S88Faults.error('', e)).then(() => unlook(looked));
      else unlook(looked);
      // (it may be closed before it is all there, and its track is taken already)
      if (!mine.on && mine.before != null) mine.took = { was: mine.before, now: g.U.t };
      giveBack(mine);
      mine.left = g.U.t;
      if (room === mine) { room = null; W.S88Rooms.opened(''); }
      if (extra?.id === id) extra = null;
      document.body.classList.remove('library-over');
      document.body.classList.toggle('roomed', !!room);
      document.body.classList.toggle('room-inside', room?.id === 'room');
      document.body.classList.toggle('canvas-inside', room?.id === 'lab:handwriting');
      document.body.classList.toggle('notation-inside', room?.id === 'room:score');
      bar();
      g.paint();
      requestAnimationFrame(besides);
    },
  };
}
/** a rack that was only looked at goes from the song again, with its track. Nothing of it rings on */
function unlook(room) {
  if (Doc.lookDone(room) && !g.playing()) M.allOff();
}
/** the track that was chosen before a room took one of its own */
function giveBack({ took }) { if (took && g.U.t === took.now && took.was < S().tracks.length) A.U.track = g.U.t = took.was; }
async function fill(mine, el, e) {
  // (a room goes by its size, so it is made once it has one: at once where it can be, or an empty page would be seen between)
  await null;
  if (!el.clientWidth) await new Promise(requestAnimationFrame);
  if (mine.gone) return;
  let on;
  if (mine.own.key === 'manual') on = await chapter(mine.id, el, e.at || e.view);
  else {
    el.replaceChildren();
    W.S88Rooms.under(app.thing(mine.id)?.name || '');
    // (a room for recordings, say, takes a track that has one. That is the room's choice, and not the hand's: see close)
    const was = mine.before = g.U.t;
    try { on = await W.S88Rooms.mount(mine.id, el, g); }
    // (also when it did not open, or was closed meanwhile)
    finally {
      if (!mine.gone || g.U.t !== mine.left) mine.took = { was, now: g.U.t };
      if (mine.gone) giveBack(mine);
    }
  }
  // (closed while it was being made)
  if (mine.gone) { on.close?.(); return g.paint(); }
  mine.on = on;
  if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
  on.paint?.();
}
/** A chapter by its name. The pages that say where an instrument's sound was learnt are not in the manual's list, one for each
 * instrument: they are read by their address, and named after the instrument until they have been
 * @param {string} name @returns {any} */
function chapterOf(name) {
  const own = chapters.get(name), of = !own && /^sources\/([a-z0-9-]+)$/.exec(name)?.[1];
  if (!of) return own;
  const spec = W.S88InstrumentSpecs?.[of];
  return { name, path: name, title: (spec?.title ? W.S88L10n.fromKey(spec.title) : of.replaceAll('-', ' ')) + ' · ' + msg('synthbook-sources'), unlisted: true };
}
const ownOf = id => id.startsWith('manual.') ? { key: 'manual' } : W.S88Rooms.of(id);

/** a chapter of the manual, with its headings at the side */
async function chapter(id, box, at) {
  const entry = chapterOf(id.slice(7));
  if (!entry) return {};
  const [md] = await Promise.all([g.readChapter(entry), Chapter.ready()]);
  if (!box.isConnected) return {};
  const title = entry.unlisted ? (/^#\s+(.+)$/m.exec(md)?.[1]?.trim() || entry.title) : entry.title;
  const c = { ...entry, title, md };
  const text = h('article', { class: 'words page', html: '<h1>' + Chapter.inline(c.title) + '</h1>' + Chapter.prose(c.md) });
  const heads = [...text.querySelectorAll('h2')].map(p =>
    h('button', { type: 'button', onclick: () => Chapter.show(box, p.dataset.at) }, p.textContent));
  box.replaceChildren(h('div', { class: 'read' }, h('nav', { 'aria-label': msg('surface-in-this-chapter') }, heads), text));
  Chapter.follow(box, c.name, (name, to) => {
    if (to == null) enter(name);
    else if (name === c.name) Chapter.show(box, to);
    else if (chapterOf(name)) enter({ id: 'manual.' + name, at: to });
  });
  await W.S88Rooms.need('doc-cells-plane.js');
  if (!box.isConnected) return {};
  const close = W.S88PlaneCells.dress(box, c, g);
  if (at) setTimeout(() => Chapter.show(box, at), 60);
  // (the heading one reads under is where one is)
  const all = [...text.querySelectorAll('h2[data-at]')];
  const now = () => all.findLast(q => q.getBoundingClientRect().top < box.getBoundingClientRect().top + 120);
  W.S88Rooms.stand({ view: () => now()?.dataset.at || '', go: to => Chapter.show(box, to) });
  return { close };
}

let asked = null; // what is entered: { id, name, at }
/** a room, a studio, a lesson or a chapter, by its id or its card in the library */
function enter(e) {
  const said = typeof e === 'string' ? e : e.id;
  if (typeof e === 'string') e = B.get(e) || { id: e };
  // (a page of the Synth Book is a place in it)
  if (/^sound:/.test(said)) { const view = said.slice(6); if (room && shown() === 'lab:synthbook') { W.S88Rooms.go(view); return true; } return enter({ ...B.get('lab:synthbook'), id: 'lab:synthbook', view }); }
  // (a track that sounds through the Room, or is played in it, has its face there)
  if (said === 'room:face' && ['tabletop', 'stand'].includes(W.S88.song.tracks[g.U.t]?.host?.id)) return enter({ ...B.get('room'), id: 'room' });
  // (a whole room to begin with is the Room, with that one in it)
  if (e.table) return enter({ ...B.get('room'), id: 'room', view: e.table });
  if (!whole && !/^room:/.test(said) && !(/^manual\./.test(said) ? chapterOf(said.slice(7)) : B.get(said))) return void once(() => enter(typeof e === 'string' ? e : { ...B.get(said), ...e }));
  if (room?.id === e.id) {
    if (shown() === e.id) return void W.S88Rooms.go(e.view || '');
    leave(); // (it has moved on to another thing since)
  }
  const own = ownOf(e.id);
  if (!own && !['learn', 'studios', 'racks', 'room'].includes(e.shelf)) return;
  if (own?.key === 'manual' && !chapterOf(e.id.slice(7))) return;
  const before = room?.id || entryOpen();
  asked = e;
  extra = { id: e.id, name: own?.key === 'manual' ? chapterOf(e.id.slice(7)).title : e.name || own?.name || e.id };
  plant();
  if (small() && !finder.shut) close('library');
  if (!open(e.id, before)) asked = null;
}
const mapped = () => !!app && /map/.test(app.shell.effective);
// The rooms that are views of the song, and the name each has in the bar.
/** @type {Record<string,"room"|"canvas"|"notation">} */
const VIEW_OF = { room: 'room', 'lab:handwriting': 'canvas', 'room:score': 'notation' };
const viewNow = () => VIEW_OF[room?.id] || (mapped() ? 'map' : 'classic');
const small = () => !app || /phone|map/.test(app.shell.effective);
/** out of the room that is open */
const leave = () => !!room && close(room.id);
// Out in the 3D Room should reveal the map even if a sound editor or
// the arrangement was open underneath it.
function outOfRoom() {
  if (!mapped() || room?.id !== 'room') return leave();
  g.U.shut = true;
  for (const id of opened()) if (id === 'song' || Places.meaning(id)) close(id);
  return leave();
}

// ---- a thing of the library, on the map or beside the song: #map/at/... goes to it, and #map/in/... opens it
const entryOpen = () => opened().find(id => id.startsWith('lib/')) || null;
/** what is open of the library is closed */
function offMap() { const id = entryOpen(); if (id) close(id); }
const entryBody = (box, thing) => ({ rest: () => notSeen(box, thing.id), ...W.S88LibraryMap.body(box, thing, {
  g, data, pictures, type, pressed: performance.now() - (pressed?.when || -1e4) < 700,
  open: (n, entry) => enter(entry),
  like: entry => finder.like({ id: entry.id }, () => toWorld('#map/in/' + encodeURIComponent(thing.id))),
  // (another song is seen in Arrange, and another sound where it is now)
  done({ whole, track }) {
    close(thing.id);
    if (whole) return songChosen();
    if (track != null) g.U.t = track;
    app.go(track == null ? 'all' : `t${track}.sound`);
  },
}) });
/** A song was chosen: what it was chosen in goes away, and Arrange shows the song. */
function songChosen() {
  if (small()) finder.close(); else finder.finish();
  leave();
  if (viewNow() !== 'classic') shell('classic');
}
/** to a place of the library's own, by its address */
function toWorld(hash) {
  const [, way, id] = /^#map\/(?:(at|in)\/)?(.*)$/.exec(hash), q = Where.split(id), at = decodeURIComponent(q.at);
  // (a chapter named alone is one to read)
  const place = decodeURIComponent(q.place), to = !way && /^manual\./.test(place) ? { chapter: place.slice(7), at } : W.S88LibraryMap.place(place);
  if (way === 'in' && Places.ROWS[place]) {
    if (!mapped()) shell('map');
    return open(place);
  }
  if (to.chapter) { if (!chapters.has(to.chapter)) return false; chapterAt(to.chapter, to.at); return true; }
  if (!has(to.id) && !W.S88LibraryMap.inside(to.id) && !B.get(to.id)) return false; // (the library is still being read)
  if (!finder.shut) finder.close();
  leave();
  if (way === 'in' && entryOpen() === to.id) return true;
  offMap();
  if (!mapped()) shell('map');
  const eye = Where.camera(at);
  const go = async id => {
    await travel(id);
    // (it sets out in the next frame or the one after)
    const frame = () => new Promise(requestAnimationFrame), map = theMap();
    let n = 0;
    await frame();
    do await frame(); while (map?.model.moving || mapped() && !app.state.front && !camera() && ++n < 30);
  };
  const travel = id => {
    if (eye) return app.goTo(`#/at/${encodeURIComponent(id)}?eye=${eye.x},${eye.y},${eye.wide * innerWidth}`);
    return way === 'in' && id.startsWith('lib/') ? open(id, entryOpen()) : app.go(id);
  };
  /** the address stays as it was given until one is there */
  const hold = on => {
    const mine = sought = on.catch(() => false).finally(() => { if (sought === mine) { sought = null; address(); } });
    return mine;
  };
  if (has(to.id)) { hold(go(to.id)); return true; }
  // (an address may be older than the folder that the thing is in now)
  const known = hold(data.ready().then(async from => {
    const id = from.place(to.id);
    if (id && sought === known) await go(id);
    return !!id;
  }));
  return known;
}

// ======================================================================= the bar

const hostNow = () => { const e = room && B.get(shown()); return e?.host ? e : null; };
/** the studio that is open, as it is, put on the chosen sound */
function useRoom() {
  const e = hostNow(), w = room.box.querySelector('iframe')?.contentWindow;
  const kernel = w && ((w.S88LoopStudio || {}).kernel || (w.S88LessonRoom || {}).kernel);
  const made = kernel && structuredClone(kernel.S88.song);
  if (made) delete made.s85;
  // (one whose state is the song's own says what it is set to)
  const open = !made && e.host.open?.();
  if (open) { B.use({ ...e, now: () => structuredClone(open) }, g.U.t); return; }
  B.use(made ? { ...e, now: () => ({ play: 0, song: made }) } : e, g.U.t);
}
/** the bar, the head of the dock and what a room has beside its name, as they are now */
function bar() {
  if (!app || !top) return;
  top.draw();
  // (the Room, Canvas and Notation begin under the bar)
  if (VIEW_OF[room?.id]) {
    document.body.style.setProperty('--room-top', Math.round($('#daw .bar')?.getBoundingClientRect().bottom || 0) + 'px');
    requestAnimationFrame(reachable);
  }
  seen();
  dock.paint();
  $('h1.where').textContent = g.nice(S().name);
  document.title = msg('surface-page-title', { song: g.nice(S().name) });
  const host = hostNow(), track = S().tracks[g.U.t], looked = !!room && Doc.looked();
  const now = looked ? 'look|' + W.S88L10n.lang() : host && track ? [host.id, g.U.t, track.name, W.S88L10n.lang()].join('|') : '';
  if (!room?.tools || room.tools.dataset.is === now) return;
  room.tools.dataset.is = now;
  // (a rack is in the song only while it is open, until something in it is changed, or it is used)
  if (looked) {
    return void room.tools.replaceChildren(h('button', { type: 'button', class: 'pl-b', 'data-k': 'uselook',
      title: msg('surface-it-stays-in-the-song'), onclick: () => Doc.keep() }, msg('browse-use')));
  }
  room.tools.replaceChildren(...(now ? [h('button', { type: 'button', class: 'pl-b', 'data-k': 'putstudio',
    title: msg('surface-it-becomes-the-instrument-of-this'), onclick: useRoom }, msg('app-use-on', { name: g.nice(track.name) }))] : []));
}
A.reference.hearingChanged = () => bar();
// (what is chosen on the page, beside what is chosen in the song's commands: a room that was only looked at gives both back)
const chosen = Doc.here;
Doc.here = () => {
  const back = chosen();
  if (!g) return back;
  const { t, pad, sel } = g.U;
  return () => {
    back();
    if (t < S().tracks.length) Object.assign(g.U, { t, pad, sel });
  };
};
// ---- the browser at the side. Whether it is open is remembered, and so is how wide it is and how high the dock
const KEPT = 's88_song_view', MANY = 1200;
let keptView = {};
try { keptView = JSON.parse(localStorage.getItem(KEPT)) || {}; } catch { /* (none kept) */ }
const keepView = o => { Object.assign(keptView, o); try { localStorage.setItem(KEPT, JSON.stringify(keptView)); } catch { /* (not kept) */ } };
/** the Room, Canvas and Notation fill the window: there the browser lies over the view, once it is asked for */
const fills = () => ['room', 'canvas', 'notation'].includes(viewNow());
const sideOpen = () => !!finder && !finder.shut && (fills() ? document.body.classList.contains('library-over') : mapped() || small() || !!$('#daw [data-in=side]:not(.rest)'));
const browse = (/** @type {boolean} */ on) => on ? finder.open(null) : finder.close();
/** A narrow window has no place for the library beside a view, so the layout has it out of reach. It lies over the view here */
const reachable = () => {
  const over = document.body.classList.contains('library-over') && fills();
  const el = over && document.querySelector('#daw .za-f[data-place=library]');
  if (el instanceof HTMLElement && el.inert) el.inert = false;
};
new MutationObserver(reachable).observe(document.body, { attributeFilter: ['inert'], subtree: true });
function sideTurn(on) {
  if (sideOpen() === on) return;
  if (fills()) {
    browse(on);
    return bar();
  }
  if (!small()) keepView({ side: on });
  if (!on) return browse(false);
  const over = small() ? '' : windowed();
  if (finder.shut) browse(true); else app.run('place.open', { id: 'library' });
  if (over) app.run('place.open', { id: over });
}
/** the window that lies over the song: a room, a studio, or Video. What is put beside it gives the front back, so that
 *  Escape is still the window's */
const windowed = () => covered() || (ABOVE.includes(editing()) ? editing() : '');
/** the browser as it was left, or, in a wide window that has not had it yet, open */
function besides() {
  if (!finder.shut || small() || !(keptView.side ?? innerWidth >= MANY)) return;
  const over = windowed();
  finder.appear();
  if (over) app.run('place.open', { id: over });
}
/** the sizes that a hand gave the browser and the dock, as their grips have them */
let sizing = 0; // (a hand has just let go of a grip, and its size is not kept yet: nothing is moved back meanwhile)
for (const e of ['pointerup', 'keyup']) addEventListener(e, v => {
  const grip = v.target.closest?.('.za-grip');
  if (grip) sizing++;
  if (grip) setTimeout(() => { sizing--; if (!small()) keepView({ sizes: { ...keptView.sizes, [grip.grip.region]: Math.round(grip.grip.px) } }); if (grip.grip.region === 'work') wholeRows($('#daw [data-in=main] .surface')); }, 80);
}, true);
/** the dock begins where a row of the song ends, so that its edge cuts no track in two: the end that is nearest to where a hand put it.
 *  It is worked out from the sizes the shell was asked for, not from those on the screen: in a low window the shell makes the bar and
 *  the dock's head lower as the dock grows, and an answer that is made of its own result is never the same twice */
function wholeRows(surface) {
  if (!app || !surface || app.shell.effective !== 'stellate/studio:classic' || g.U.shut || sizing || $('.za-grip.tall:active')) return;
  const grip = /** @type {any} */ ($('.za-grip.tall'))?.grip, big = grip?.type || 1;
  const [bar, , head, usual] = Places.shells({ type: big, grown: grown() }).classic.rows;
  const fixed = (bar + head) * big, all = innerHeight - fixed;
  // (the shells give the bar, the head and the dock three fifths of the window at most)
  const most = innerHeight * 0.6 - fixed;
  const top = surface.getBoundingClientRect().top - surface.scrollTop;
  // (a short song leaves room under its tracks. Nobody has given the dock a size: it has that room too, and the notes are read without scrolling)
  const last = [...surface.querySelectorAll('.arr .head[data-t]')].at(-1)?.getBoundingClientRect().bottom - top + 54 * big;
  const work = keptView.sizes?.work ? keptView.sizes.work * big : Math.max(usual * big, Math.min(most, all - last) || 0), room = all - work;
  const ends = [...surface.querySelectorAll('.arr .head')].map(e => e.getBoundingClientRect().bottom - top);
  const may = ends.filter(e => all - e <= most);
  // (a song that ends above it has nothing to cut)
  if (!may.length || ends.at(-1) <= room) return;
  const end = may.reduce((a, b) => Math.abs(b - room) < Math.abs(a - room) ? b : a), px = Math.round((all - end) / big);
  if (px < 160 || Math.abs(px - (grip?.px ?? usual)) < 1) return;
  requestAnimationFrame(() => { if (app.shell.effective === 'stellate/studio:classic') app.run('shell.size', { shell: 'stellate/studio:classic', region: 'work', px }); });
}
/** the dock opens over the lower tracks, and the mixer can choose one that is out of sight: the track that is chosen comes into view */
function chosenInView(/** @type {HTMLElement} */ surface) {
  const now = g.U.t + (g.U.shut ? '' : ' with the dock'), was = inView;
  inView = now;
  if (!was || was === now || small() || mapped()) return;
  // (once the dock has the size it comes to rest at)
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const seen = $('#daw [data-in=main] .surface') || surface, head = seen.querySelector(`.arr .head[data-t="${g.U.t}"]`), top = seen.querySelector('.rowtop');
    if (!head || !top || inView !== now) return;
    const at = head.getBoundingClientRect(), over = top.getBoundingClientRect().bottom - at.top, under = at.bottom - seen.getBoundingClientRect().top - seen.clientHeight;
    if (over > 1) seen.scrollTop = head === seen.querySelector('.arr .head') ? 0 : seen.scrollTop - over; // (the first, with the lanes over it)
    else if (under > 1) seen.scrollTop += under;
  }));
}
function putSizes() {
  for (const name of ['classic', 'tall']) for (const [region, px] of Object.entries(keptView.sizes || {})) {
    if (region === 'side' || name === 'classic') app.run('shell.size', { shell: 'stellate/studio:' + name, region, px });
  }
}
// ---- the dock under the song
const isWhole = () => !!app && /tall/.test(app.shell.name);
const dockPage = {
  isPhone: () => !!app && /phone/.test(app.shell.effective),
  isWhole,
  /** whether the browser is what a phone shows, or: it is to be */
  browser(on) { if (on) return finder.shut ? finder.open(null) : app.run('place.open', { id: 'library' }); return !finder.shut; },
  song() { leave(); if (!finder.shut) finder.close(); g.U.shut = true; g.paint(); },
  open(tab) {
    leave();
    if (small() && !finder.shut) finder.close();
    g.TR.openAt(tab, g.U.t);
  },
  /** away with the face of one effect, which lies over the grid it was opened from */
  toGrid() { if (W.S88FxFace.now) W.S88FxFace.close(true); },
  close() { if (isWhole()) shell('classic'); g.U.shut = true; g.paint(); },
  whole() { shell(isWhole() ? 'classic' : 'tall'); },
};

// ======================================================================= the address
let pushed = false, unwinding = false, still = false;
let waiting = ''; // an address whose place is in what is still being read
let sought = null; // one on the map that is still being gone to, or whose library is still being read
/** the room that is open as it is now: a rack, say, has a menu to another rack. That is a place too, if the library has it */
function shown() {
  const now = W.S88Rooms.shows();
  return now && B.get(now) ? now : room.id;
}
/** the camera of the map, where nothing is open on it and a hand has moved it */
function camera() {
  if (!/map/.test(app.shell.effective) || app.state.front) return null;
  const { id, eye } = app.place;
  return eye && { id, at: Where.eye({ ...eye, wide: eye.wide / innerWidth }) };
}
/** where a person is, as an address has it: { place, at, song } */
function here() {
  // (by what is open, not by `room`: a body is made a moment after its place is opened)
  const inside = covered();
  if (mapped() && Places.ROWS[app.state.front]) return { place: 'map/in/' + app.state.front, at: '' };
  if (inside?.startsWith('lib/')) return { place: ofLibrary('in', inside), at: '' };
  if (inside) {
    const mine = room?.id === inside, now = mine ? shown() : inside, rack = mine && W.S88Rooms.shows();
    const at = mine ? W.S88Rooms.view() || (rack && rack !== now ? rack.replace(/^\w+:/, '') : '') : '';
    // (the Room's address is #room, with a preset #room/NAME, and an open plate after @)
    if (now === 'room') {
      const [preset, sub = ''] = at.split('@');
      return { place: preset ? 'room/' + preset : 'room', at: sub };
    }
    return { place: now + '/in', at };
  }
  const eye = camera(), place = cardAt() || editing() || (mapped() && !opened().includes('song') && !eye ? 'map' : 'song');
  if (eye && place === 'song') return { place: eye.id.startsWith('lib/') ? ofLibrary('at', eye.id) : eye.id, at: eye.at };
  const read = id => views.get(id)?.read() || '';
  return { place, at: place === cardAt() ? '' : read(place), song: place === 'song' ? '' : read('song') };
}
const heldPlace = () => { try { return decodeURIComponent(Where.split(location.hash.slice(1)).place); } catch { return ''; } };
/** the address of a thing of the library. (There are signs in its id that mean something in an address) */
const ofLibrary = (way, id) => 'map/' + way + '/' + encodeURIComponent(id);
/** the address of what is in front. A room is a step of the browser's history, so Back leaves it */
function address() {
  if (W.S88InstrumentName?.active || still || waiting || sought || arriving || !ready) return;
  const inside = covered(), now = here(), { place } = now, hash = '#' + Where.join(now);
  // (where one is in it is written when that has come to rest)
  if (heldPlace() === decodeURIComponent(place)) { if (inside) pushed ||= !!history.state?.room; return; }
  landed = null;
  try {
    if (inside && !pushed) { history.pushState({ room: 1 }, '', hash); pushed = true; }
    else if (!inside && pushed) { pushed = false; unwinding = true; history.back(); }
    else history.replaceState(history.state, '', hash);
  } catch { /* (a page that may not) */ }
}
// ---- where one is in a place, written once it has been the same for a moment. An address that was followed stays as it was
// given until a hand moves something: it may say more than a small window can show
let looked = '', landed = null, stirred = -999;
for (const e of ['wheel', 'touchmove', 'scroll']) addEventListener(e, () => { stirred = performance.now(); }, { capture: true, passive: true });
let settledAt = 0;
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (landed && ready) landed.now ??= '#' + Where.join(here()); }, { capture: true, passive: true });
const goals = new Map(); // (the views that are still to be gone to, by the ids of their places)
function settled(at) {
  if (W.S88InstrumentName?.active || at - settledAt < 120) return;
  settledAt = at;
  // (the library is among the places of the map, and is read for it. The song does without)
  if (still || waiting || sought || !ready || all || mapped() && !S88Surface.whole || unwinding || arriving || goals.size || performance.now() - stirred < 240) return;
  if (room) named();
  const now = '#' + Where.join(here());
  if (now !== looked) { looked = now; return true; }
  if (landed) {
    landed.now ??= now;
    if (landed.now === now) return;
    landed = null;
  }
  if (location.hash === now || decodeURI(location.hash) === now) return;
  try { history.replaceState(history.state, '', now); } catch { /* (a page that may not) */ }
}
/** a room that has moved on to another thing is called by the name of that */
function named() {
  const id = shown(), name = id === room.id ? room.name : B.get(id).name;
  if (room.called === id || !room.box) return;
  room.called = id;
  room.box.setAttribute('aria-label', name);
  if (extra) { extra.name = name; plant(); }
  bar();
}
/** the view that an address asked for, in the place that is there now */
function land(id) {
  const at = goals.get(id);
  goals.delete(id);
  if (at) views.get(id)?.go(at);
}
/** to views of places that are open, or are on their way: { id: at } */
function look(to = {}) {
  goals.clear();
  for (const [id, at] of Object.entries(to)) if (at) goals.set(id, at);
  landed = { now: null };
  // (a place that never comes holds nothing up)
  setTimeout(() => goals.clear(), 4000);
}
/** a card open in the library is the address while it is open */
const cardAt = () => !finder.shut && finder.chosen?.id || '';
// (the browser changes the address first and says so a moment later. What is written in between would undo a link that was
// followed. A step to the same address is never said, so it is not waited for long)
let arriving = 0;
addEventListener('popstate', () => {
  clearTimeout(arriving);
  arriving = setTimeout(() => { arriving = 0; address(); }, 1000);
});
addEventListener('hashchange', () => {
  clearTimeout(arriving);
  arriving = 0;
  if (unwinding) { unwinding = false; return address(); }
  pushed = !!history.state?.room;
  arrive(location.hash.slice(1));
});

/** to a hash of the page, without its #. False when there is no such place. One in a list that has not been read is gone to once it has */
function arrive(hash) {
  const there = reach(hash);
  return there !== false || whole ? there : later(hash, () => reach(hash));
}
/** what a place is looked for in is read first. Nowhere, if another is asked for meanwhile @returns {Promise<any>} */
async function later(hash, go) {
  waiting = hash;
  await everythingRead();
  if (waiting !== hash) return false;
  waiting = '';
  const there = go();
  address();
  return there;
}
// Room paths and subviews share one place on the map.
const destination = hash => hash.replace(/^room(?:\/(?!in(?:@|&|$))([\w-]+))?(?:\/in)?(?:@([^&]*))?(?=&|$)/,
    (_, one, sub) => 'room/in' + (one || sub ? '@' + (one || '') + (sub ? '@' + sub : '') : ''));
function reach(hash) {
  if (W.S88InstrumentName?.route(hash)) return true;
  hash = destination(hash);
  sought = null;
  if (hash === 'map') return shell('map');
  if (/^map\//.test(hash)) return toWorld('#' + hash);
  if (/^(at|in)\//.test(hash)) return toWorld('#map/' + hash);
  offMap();
  const to = decodeURIComponent(Where.split(hash).place).replace(/\/in$/, '');
  if (room && shown() !== to) leave();
  return seek(hash);
}
function visit(address) {
  address = destination(address);
  const there = seek(address);
  return there !== false || whole ? there : later(address, () => seek(address));
}
function seek(address) {
  // (a song or a sound that came in the address)
  if (/^[sp]=/.test(address)) { W.S88DawFiles.link(g, '#' + address).then(() => W.S88Frames.stir()); return true; }
  const q = Where.split(address || '');
  let id = decodeURIComponent(q.place);
  // Scores decodes each folder separately, after splitting on literal slashes.
  const at = id === 'room:scores/in' ? q.at : decodeURIComponent(q.at);
  if (/\/in$/.test(id)) {
    id = id.slice(0, -3);
    if (!B.get(id) && !ownOf(id)) return false;
    look();
    if (room && shown() === id) { W.S88Rooms.go(at); return true; }
    enter({ ...(B.get(id) || { id }), view: at });
    return opened().includes(id);
  }
  if (id.startsWith('manual.')) { if (!chapterOf(id.slice(7))) return false; enter(id); return true; }
  if (id.startsWith('docs:sources/')) { if (!chapterOf(id.slice(5))) return false; enter('manual.' + id.slice(5)); return true; }
  // (a room has no page of its own in the library: its name is the room)
  if (W.S88Rooms.of(id) && !mapped()) { look(); enter({ id, view: at }); return true; }
  // (only the map has a camera, so that is what an address with one is of)
  const eye = Where.camera(at);
  if (eye) {
    look();
    shell('map');
    app.goTo(`#/at/${encodeURIComponent(id)}?eye=${eye.x},${eye.y},${eye.wide * innerWidth}`);
    return true;
  }
  const to = Places.address(id);
  if (to) {
    // (this is the Song view, from wherever one comes: the map has an address of its own)
    if (to.song && mapped()) shell('classic');
    if (small() && !finder.shut) finder.close(); // (on a phone the library lies over it)
    if (to.row) g.X.show(to.row, true);
    const part = to.tab === 'notes' && at ? g.notesView().part(at) : null;
    if (part != null) to.k = part;
    const own = busOf(to.place) || (mapped() && to.place && app.thing(to.place) ? to.place : Places.editor(to.tab, to.t ?? g.U.t));
    look(to.song ? { song: at } : { [own]: at, song: decodeURIComponent(q.song) });
    show(to);
    return true;
  }
  // (a folder is only on the map)
  if (/^(world\.|rooms|library|manual$)/.test(id) && has(id)) { if (!mapped()) shell('map'); app.go(id); return true; }
  // (a shelf of the library, or a part of one, such as sounds.keys)
  if (!B.get(id) && !B.shelves.some(s => s.id === id.split('.')[0])) return false;
  finder.open(id, '');
  return true;
}
/** an editor, or the song itself */
function show(to) {
  const { U, say } = g;
  offMap();
  leave();
  if (busOf(to.place)) { U.seek = to.control || ''; return g.TR.openBus(to.place); }
  U.bus = null;
  const sameTrack = to.t == null || Math.min(to.t, S().tracks.length - 1) === U.t;
  if (to.t != null) A.U.track = U.t = Math.min(to.t, S().tracks.length - 1);
  if (to.k != null) U.k = Math.max(0, Math.min(to.k, S().sections.length - 1));
  if (to.pad != null) U.pad = to.pad;
  if (to.clip != null) {
    A.U.audio ||= { clip: 0, sel: null, fx: 0, gain: -6, in: 2, out: 0, count: 1 };
    A.U.audio.clip = to.clip;
  }
  if (to.song) { if (small() || to.alone) U.shut = true; } else {
    if (!sameTrack || !to.writing) U.sel = [];
    U.tab = to.tab;
    U.shut = false;
    if (to.writing) {
      const w = U.writing || (U.writing = { on: false, tab: 'transforms', op: 'trans', pad: -1, group: 'time', lane: -1, rule: 0, box: false });
      w.on = true;
      w.tab = to.writing;
      w.box = false;
      if (to.writing === 'transforms' && S().tracks[U.t]?.mode === 4) say(msg('tx-audio-clip'));
    }
  }
  if (to.more) U.open.add(to.card);
  // (on the map one thing is gone to where it is. Elsewhere the whole editor opens, at its card)
  if (to.place && mapped() && app.thing(to.place) && editing() !== to.place) open(to.place, editing());
  follow();
  g.paint();
  if (to.card) requestAnimationFrame(() => requestAnimationFrame(() =>
  {
    const card = $(`.draw [data-card="${CSS.escape(to.card)}"]`), control = to.control && card?.querySelector(`[data-k="${CSS.escape(to.control)}"]`);
    card?.scrollIntoView({ block: 'nearest', inline: 'start' });
    control?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }));
}

// ---- what the commands go.* move (ui/os/app/shelves.js)
function back() {
  if (leave()) return;
  if (!finder.shut && (small() || document.activeElement?.closest('.finder'))) return finder.close();
  if (isWhole()) return void shell('classic');
  const at = mapped() ? app.state.front : editing();
  if (at) close(at); else app.run('choose.out');
}
async function shell(/** @type {string} */ name) {
  // (the Room, Canvas and Notation are the same song, over the view one came from)
  const id = Object.keys(VIEW_OF).find(k => VIEW_OF[k] === name);
  if (id) {
    if (room?.id !== id) {
      if (mapped()) { // (Back goes to the Map again)
        const at = location.hash;
        await shell('classic');
        try { history.replaceState(history.state, '', at); } catch { /* (a page that may not) */ }
      }
      // The dock may change while the Canvas frame loads. Pass the
      // Arrange selection just as Open the drawing passes its clip.
      if (id === 'lab:handwriting') {
        const { t, from } = g.U;
        A.chalk.go = { t, bar: from };
      }
      enter({ ...(B.get(id) || {}), id });
    }
    return true;
  }
  sought = null;
  offMap();
  leave();
  // (the editors may still have to hear of another song)
  if (!mapped()) repaint();
  const was = mapped(), from = was ? null : editing();
  if (name === 'map') {
    // (the browser is beside the song, and waits there: on the map it has the window to itself)
    if (!finder.shut) finder.close();
    // (all of it is seen, with what one was at in its frame)
    if (from && has(from)) app.go(from, { afar: true }); else app.go('all', { now: true });
    g.U.shut = true;
    follow();
  }
  const r = app.run('shell.use', { name: 'stellate/studio:' + name });
  if (r.ok && (name === 'tall' || name === 'classic' && was && !phone())) { g.U.shut = false; follow(); }
  if (was && name !== 'map') besides();
  bar();
  return r.ok;
}
/** what has these words among the places of the song and the program. The library finds its own things: shelves and racks */
const NOT_FOUND = ['track', 'work', 'band', 'library', 'shelf', 'first'];
const places = q => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), out = [];
  (function look(n, of) {
    for (const c of n.children || []) {
      const at = [c.name, of].join(' ').toLowerCase();
      if (c.id === 'rooms.racks') continue;
      if (!NOT_FOUND.includes(c.kind) && words.every(w => at.includes(w))) out.push({ id: c.id, name: c.name, of });
      look(c, c.name);
    }
  })(JSON.parse(shape), '');
  if (words.length && words.every((/** @type {string} */ w) => (msg('writing-tabs-transforms') + ' ' + msg('tx-title') + ' ' + msg('track-clip')).toLowerCase().includes(w))) {
    out.push({ id: 'transforms', name: msg('writing-tabs-transforms'), of: msg('track-clip') });
  }
  return out;
};
/** the map itself, when the window has one */
const theMap = () => [...app.stage.frames.values()].find(f => f.view === 'map')?.body?.map;
/** how near the map is: how many windows wide all of it would be. The song's own page is always 1 */
const across = () => { const map = mapped() && theMap(); return map ? Math.round(100 * map.view.z / map.el.clientWidth) / 100 : 1; };
A.nav = {
  song() { offMap(); leave(); if (/map/.test(app.shell.name)) shell('classic'); },
  library(shelf) { finder.open(shelf, ''); },
  view: on => shell(on ? 'map' : 'classic'),
  shell,
  side: on => keyboardStays(() => sideTurn(on ?? !sideOpen())),
  open: id => visit(id),
  close: () => { const at = app.state.front || opened().at(-1); return !!at && close(at); },
  back,
  all() {
    offMap();
    leave();
    g.U.shut = true;
    follow();
    app.go('all');
  },
  bars: by => bars.zoom(by),
  zoom(by) {
    const map = mapped() && theMap(), r = map && map.el.getBoundingClientRect();
    return !!map && map.run('eye.zoom', { factor: by, x: r.width / 2, y: r.height / 2 }) !== false;
  },
  found: (count, names) => count ? msg('library-found', { count, names }) : msg('app-nothing-found'),
  /** (on the map the library is there too) */
  places: q => !whole ? everythingRead().then(() => A.nav.places(q)) : mapped() && q.trim() ? data.find(q).then(l => [...places(q), ...l]) : places(q),
  where() {
    // (the library beside the song is not where one is)
    const beside = !mapped() && !small(), is = id => beside && id === 'library' ? null : id;
    const id = room?.id || is(app.state.front) || editing() || is(app.chosen) || 'song';
    return { view: app.shell.effective.replace(/^.*:/, ''), at: id, name: app.thing(id)?.name || '', open: !!room || mapped() && !!app.state.front, zoom: across() };
  },
};

// ======================================================================= a thing of the library dragged onto a track
let dragged = null, mark = null;
/** where a point of the page is on the song: { t, bar, box }. t is -1 off the tracks */
function spot(x, y) {
  const el = document.elementFromPoint(x, y), row = el?.closest('.surface [data-t]');
  if (!row) return { t: el?.closest('.draw') ? g.U.t : -1, bar: 0, box: null, el };
  const t = Number(row.dataset.t), lane = row.closest('.surface').querySelector(`.track[data-t="${t}"]`).getBoundingClientRect();
  const bar1 = lane.width - 52, bars = g.bars(), at = Math.max(0, Math.min(bars - 1, Math.floor((x - lane.left) / bar1 * bars)));
  return { t, bar: at, el, lane: { left: lane.left, top: lane.top, width: bar1, height: lane.height },
    box: { left: lane.left + bar1 / bars * at, top: lane.top, width: bar1 / bars, height: lane.height } };
}
function held(e) { dragged = e; if (!e) { mark?.remove(); mark = null; } }
addEventListener('dragover', e => {
  if (!dragged) return;
  const { t, lane } = spot(e.clientX, e.clientY), fresh = B.plug(dragged) && (t < 0 ? !!e.target.closest?.('.surface') : !B.fits(dragged, t));
  if (t < 0 && !fresh) { mark?.remove(); mark = null; return; }
  if (!mark) document.body.append(mark = h('div', { class: 'dropmark', role: 'status' }, h('i'), h('b')));
  const [box, words] = mark.children;
  box.hidden = !lane || fresh;
  if (lane) for (const k of ['left', 'top', 'width', 'height']) box.style[k] = lane[k] + 'px';
  words.textContent = fresh ? msg('finder-new-track') : msg('app-use-on', { name: g.nice(S().tracks[t].name) });
  words.style.left = e.clientX + 14 + 'px';
  words.style.top = e.clientY + 16 + 'px';
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
});
addEventListener('drop', async e => {
  if (!dragged) return;
  e.preventDefault();
  const { t } = spot(e.clientX, e.clientY), thing = dragged;
  held(null);
  // (an instrument let go under the tracks comes on one of its own)
  if (B.plug(thing)) return void (t >= 0 || e.target.closest?.('.surface') ? B.use(thing, Math.max(0, t), t < 0 ? { add: true } : {}) : 0);
  if (t < 0 || await B.use(thing, t) === false) return;
  g.U.t = t;
  g.paint();
});

// ======================================================================= the keys
/** M or S of what is chosen: a track or a bus, by its own button, so that it says and does the same */
function pressHead(what) {
  const { U } = g, id = U.bus;
  const sayKey = (/** @type {boolean} */ on) => what === 'mute' ? (on ? 'keys-mute-on' : 'keys-mute-off') : (on ? 'keys-solo-on' : 'keys-solo-off');
  if (!id) { const on = !g.track()[what]; g.act('track.' + what, { t: U.t }); KM().announce(msg(sayKey(on), { name: g.nice(g.track().name) })); return; }
  if (id.startsWith('bus')) { const k = +id.slice(3), on = !S().buses[k]?.[what]; if (g.act('bus.' + what, { g: k })) KM().announce(msg(sayKey(on), { name: g.busName(id) })); }
}
/** the browser comes and goes beside the song, and the keyboard stays where it is: / is the key that searches */
function browser() {
  const at = document.activeElement, on = !sideOpen();
  sideTurn(on);
  if (on) atSong(at);
}
/** the mixer comes and goes: under the song, or WHOLE, over the window and back */
function mixer(whole) {
  const on = !g.U.shut && g.U.tab === 'mix', all = isWhole();
  if (!whole) { if (on) dockPage.close(); else { if (all) shell('classic'); dockPage.open('mix'); } return; }
  if (!on) dockPage.open('mix');
  if (!(on && !all) || !all) shell(on && all ? 'classic' : 'tall');
}
const CONTROL = 'button, a, summary, [role=button], [role=slider], [role=tab], [role=treeitem], [role=option], [role=switch], [role=checkbox], [role=radio]';
/** @type {Record<string, string>} */
const VIEW_CYCLE = { classic: 'notation', notation: 'room', room: 'canvas', canvas: 'map', map: 'classic' };
/** @type {Record<string, string>} */
const VIEW_SHORTCUTS = { 'view.arrange': 'classic', 'view.notation': 'notation', 'view.room': 'room', 'view.canvas': 'canvas', 'view.map': 'map' };
const FOCUS_STOP = [
  'button', 'a[href]', 'input', 'select', 'textarea',
  '[contenteditable]', '[role=slider]', '[role=tab]', '[role=menuitem]', '[role=option]',
  '[role=treeitem]', '[role=switch]', '[role=checkbox]', '[role=radio]', '.dktabs',
  '.dkbody', '.draw', '.finder', '.near-card', '.pl-pop',
  'dialog', '[role=dialog]', '.s88-start'
].join(', ');
const bareRoom = () => !room || !!VIEW_OF[room.id];
/** @param {KeyboardEvent} e */
function canCycleView(e, doc = document) {
  if (e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return false;
  if (doc.querySelector('dialog[open], .pl-pop, .s88-start[open], .raw-modal, .raw-deep-menu, .popover-backdrop')) return false;
  if (!bareRoom() || (mapped() && mapFront())) return false;
  const t = e.target;
  if (!t || !('closest' in t) || typeof t.closest !== 'function') return true;
  if (t.closest('.bar .pl-seg, .bar [role="radiogroup"], .bar [data-k^="view."], .bar [data-k="view"]')) return true;
  if (t.closest(FOCUS_STOP)) return false;
  const ti = t.closest('[tabindex]');
  if (ti && !ti.matches('.za-map, .za-in, .nroom') && Number(ti.getAttribute('tabindex')) >= 0) return false;
  return true;
}
const keepShellFocus = () => requestAnimationFrame(() => {
  if (!room && !mapped() && document.activeElement?.closest?.('.finder')) atSong();
});
const cycleView = () => { const r = exec('go.shell', { name: VIEW_CYCLE[viewNow()] }); keepShellFocus(); return r; };
/** @param {string} name */
const goView = name => { const r = exec('go.shell', { name }); keepShellFocus(); return r; };
const mapFront = () => !!app?.state?.front;
const mapPress = Places.mapPress();
const mapNearNow = () => mapFront() || mapPress() || (!!app && theMap()?.lock.state === 'locking');
// (over a view that fills the window Escape is the library's first: the view has a use of its own for it)
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !ready || !fills() || !sideOpen()) return;
  if (e.target instanceof Element && e.target.closest('.pl-pop, .finder')) return;
  e.preventDefault();
  e.stopPropagation();
  sideTurn(false);
}, true);
document.addEventListener('keydown', e => {
  if (!ready || e.defaultPrevented || e.target.closest('.pl-pop')) return;
  const stop = f => { e.preventDefault(); f?.(); };
  if (e.key === 'Escape' && $('.pl-pop')) return stop(closeMenu);
  // (the notes that are chosen are let go of first, and only then the dock closes)
  if (e.key === 'Escape' && !g.U.shut && g.U.tab === 'notes' && g.U.sel?.length && handAt(e) === 'dock' && (!KM().inField(e) || e.target.matches('select'))) return stop(() => { g.U.sel = []; g.paint(); });
  if (room?.on?.keys?.(e)) return stop();
  if (KM().inField(e)) return;
  if (e.ctrlKey && e.shiftKey && !e.metaKey && !e.altKey) {
    const key = /^(?:Digit|Key)([A-Z0-9])$/.exec(e.code)?.[1];
    const name = key && W.S88Scripts.bound(key);
    if (name) return stop(async () => {
      if (e.repeat) return;
      W.S88C.front({ track: g.U.t, section: g.U.k });
      await exec('macro.run', { name });
      g.paint();
    });
  }
  const act = KM()?.match(e);
  if (act === 'view.find' || e.key === '/' && !e.metaKey && !e.ctrlKey) return stop(() => finder.open('', ''));
  if (act === 'view.toggleMap' && bareRoom()) {
    if (canCycleView(e)) return stop(cycleView);
    return;
  }
  const shortView = act ? VIEW_SHORTCUTS[act] : '';
  if (shortView && bareRoom()) return stop(() => goView(shortView));
  if (room) {
    if (VIEW_OF[room.id]) { if (act === 'view.browser') stop(browser); }
    else if (act === 'view.back') stop(leave);
    return;
  }
  const say = (f, words) => stop(() => { f(); KM().announce(msg(words)); }), own = KM()?.preset() === 'stellate';
  if (act === 'library.alike') stop(() => finder.likeThis());
  else if (act === 'transport.loop') say(() => { g.TR.toggleLoop(); bar(); }, 'bar-loop');
  // (Enter and Space press what the keyboard has gone to. After a press of the mouse on it they are the song's again)
  else if (e.key === 'Enter' && (mapped() || KM().reached(e.target.closest?.(CONTROL)))) return;
  else if (act === 'transport.rewind' || e.key === 'Home' && !e.target.closest?.('[role=slider], [role=tab], [role=treeitem], [role=option]')) say(() => g.goBar(0), 'app-back-to-start');
  else if (act === 'transport.record') stop(() => g.record());
  else if (act === 'track.mute' || act === 'track.solo') stop(() => pressHead(act.slice(6)));
  else if (act === 'track.prev' || act === 'track.next') {
    const trs = S().tracks, n = trs.length;
    if (n > 1) stop(() => {
      const ui = g.U, next = (ui.t + (act === 'track.next' ? 1 : -1) + n) % n;
      if (mapped()) { ui.t = next; A.U.track = next; g.paint(); } else g.TR.choose(next);
      KM().announce(g.nice(trs[next].name));
    });
  }
  else if (act === 'track.add') stop(() => g.addTrack(0));
  else if (act === 'bus.add') stop(() => g.act('bus.add', {}));
  else if (act === 'view.fit') stop(() => exec(mapped() ? 'go.all' : 'song.zoom', mapped() ? {} : { by: 0 }));
  else if (act === 'view.zoomIn') stop(() => exec(mapped() ? 'go.zoom' : 'song.zoom', { by: 1.6 }));
  else if (act === 'view.zoomOut') stop(() => exec(mapped() ? 'go.zoom' : 'song.zoom', { by: 1 / 1.6 }));
  else if (act === 'view.focus') stop(() => mapped() ? app.go('t' + g.U.t) : g.TR.openAt(g.U.shut ? 'sound' : g.U.tab, g.U.t));
  else if (act === 'view.browser') stop(browser);
  else if (act === 'song.keep') stop(() => W.S88DawFiles.keepIt(g));
  else if (act === 'song.saveAs') stop(() => W.S88DawFiles.saveAs(g, $('.bar [data-k=song]')));
  else if (act === 'view.mixer' || act === 'view.mixerWhole') { if (!mapped()) stop(() => mixer(act === 'view.mixerWhole' && !small())); else stop(() => open('mix')); }
  else if (act === 'track.lanes') { if (!mapped() && !g.U.bus) stop(() => g.TR.lanes()); }
  else if (act === 'clip.split') { const c = !mapped() && g.TR.hand.chosen(); if (c) stop(() => g.TR.hand.split(c)); }
  else if (act === 'view.back') stop(back);
  else if (own) return;
  else if (act === 'drawer.toggle' && !e.target.closest?.(FOCUS_STOP)) stop(() => { g.U.shut = !g.U.shut; g.paint(); });
  else if (act === 'drawer.notes') stop(() => { g.U.tab = 'notes'; g.U.shut = false; g.paint(); });
});

// ======================================================================= a track as it is said
const saidOf = new Map();
/** which track it is, and where in the song it plays, which the picture shows and a listener cannot see */
function trackSaid(t) {
  const s = S(), tr = s.tracks[t], index = t + 1;
  const into = g.TR.midiInto(t), to = into >= 0 ? g.nice(s.tracks[into].name) : '';
  const name = to ? msg('midi-to-of', { name: g.nice(tr.name), to }) : tr.freeze ? W.S88L10n.list([g.nice(tr.name), W.S88Performance.frozen(tr)]) : g.nice(tr.name);
  // Kept until something it says has changed: the rows are made again at every edit, and while a line of movement plays.
  const from = [s.sections, s.scenes, tr.name, tr.patterns, tr.clips, tr.freeClips, tr.mode, tr.freeze, to, W.S88L10n.lang()];
  const kept = saidOf.get(t);
  if (kept && kept.from.every((x, i) => x === from[i])) return kept.text;
  const text = tr.free ? msg('surface-track-said-clips', { name, index, count: (tr.freeClips || []).length }) : playsIn(t, tr, name, index);
  saidOf.set(t, { from, text });
  return text;
}
function playsIn(t, tr, name, index) {
  const spans = tr.mode === 4 ? g.clipSpans(t) : null, parts = S().sections;
  const heard = parts.map((q, k) => {
    if (!spans) return !!tr.patterns[g.patAt(k, t)]?.notes.length;
    const at = g.secStart(k), to = at + g.secBars(q);
    return spans.some(c => c.from < to && c.to > at);
  });
  if (!heard.includes(true)) return msg('surface-track-said-empty', { name, index });
  if (!heard.includes(false)) return msg('surface-track-said-all', { name, index });
  const names = [...new Set(parts.map((_, k) => heard[k] ? g.secName(k) : '').filter(Boolean))];
  // A long list is hard to listen to. The ruler has every part.
  if (names.length > 6) names.splice(5, names.length, msg('surface-more-parts', { count: names.length - 5 }));
  return msg('surface-track-said', { name, index, places: W.S88L10n.list(names) });
}

// ======================================================================= the manual, by every word in it
let manualFor = { q: '', list: null };
/** the chapters and headings with those words. The index of all words is fetched at the first search; until it is here, by names */
function chaptersOf(q) {
  if (!g.book) return [];
  if (manualFor.q !== q) {
    const mine = manualFor = { q, list: null };
    Chapter.search(q, g.index).then(l => {
      mine.list = l.filter(x => chapters.has(x.name));
      if (manualFor === mine) finder.paint();
    }).catch(() => {});
  }
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), has = t => words.every(x => t.toLowerCase().includes(x));
  const one = c => ({ id: 'manual.' + c.name, name: c.title, says: msg('surface-chapter'), icon: 'newdoc', go: () => chapterAt(c.name) });
  const all = [...chapters.values()];
  if (!manualFor.list) return all.filter(c => has([c.title, c.about || '', ...c.heads.map(y => y.text)].join(' '))).map(one);
  const heads = manualFor.list.filter(x => x.head && x.head !== x.title).map(x => ({
    id: 'manual.' + x.name + '#' + x.at, name: x.head, says: x.title, icon: 'newdoc', go: () => chapterAt(x.name, x.at),
  }));
  return [...all.filter(c => has(c.title)).map(one), ...heads];
}
function chapterAt(name, at) {
  if (room?.id === 'manual.' + name) return Chapter.show(room.box, at);
  enter({ id: 'manual.' + name, at });
}
const json = f => fetch(f).then(r => r.ok ? r.json() : null).catch(() => null);
let reading = null;
// Titles and headings are in the index. Only an open article owns its prose.
const book = () => reading ||= readBook().catch(e => { reading = null; W.S88Faults.error('the manual\'s contents did not load', e); });
async function readBook() {
  const index = await g.indexReady;
  if (!index) { reading = null; return; }
  g.book = await g.bookReady;
  for (const c of index) chapters.set(c.name, c);
  finder.paint();
}

// ======================================================================= the page
// Give the grid the full dock while it is open. Leave a hand-chosen
// tall dock, the map and the phone's single editor alone.
let transformDock = false;
function sizeTransforms(/** @type {{ shut?: boolean, tab?: string, writing?: { on?: boolean, tab?: string } }} */ u,
  /** @type {{shell:{effective:string},run(id:string, args:object):void}} */ app) {
  const open = !u.shut && u.tab === 'notes' && u.writing?.on && u.writing.tab === 'transforms';
  if (open && !transformDock && app.shell.effective === 'stellate/studio:classic') {
    transformDock = true;
    app.run('shell.use', { name: 'stellate/studio:tall' });
  } else if (!open && transformDock) {
    transformDock = false;
    if (isWhole()) app.run('shell.use', { name: 'stellate/studio:classic' });
  }
}
function repaint() {
  finder?.refresh();
  if (P.dragging || !app) return;
  // (a number that is being typed stays until it is written)
  if (P.typing?.isConnected) return P.typing.addEventListener('typed', repaint, { once: true });
  // (what two fingers came down on stays there until they are up, or the page would no longer hear them)
  if (gliding || W.S88Hold.several && touching) { late = true; return; }
  g.U.painted?.();
  g.tick++;
  const u = g.U;
  u.docked = !room;
  W.S88.mic.check();
  g.TR.mend();
  sizeTransforms(u, app);
  plant();
  follow();
  g.keep(() => {
    for (const b of bodies) b.paint();
    room?.on?.paint?.();
  });
  bar();
  if (mapped()) atlasHost?.changed();
}
// ---- a finger that scrolls holds what it is on. To make that again would let go of it, so a repaint waits until it has come to rest
let gliding = false, late = false, resting = 0, touching = false;
const settle = () => {
  clearTimeout(resting);
  resting = setTimeout(() => { gliding = false; if (late) { late = false; repaint(); } }, 120);
};
// (the browser cancels the pointer when it takes the finger for a scroll)
addEventListener('pointercancel', e => { if (e.pointerType === 'touch') { gliding = true; clearTimeout(resting); resting = 0; } }, true);
// (a finger put down again: the last one was let go of, whatever became of what it was on)
addEventListener('pointerdown', e => {
  // A drag uses the scale the hand landed on.
  if (e.target instanceof Element && e.target.closest('.arr .lane')) bars?.still();
  if (!e.isPrimary) return;
  touching = gliding = false;
  clearTimeout(resting);
  if (late && e.pointerType !== 'touch') settle();
}, true);
// (and one whose place on the page has gone: that end is not heard here)
W.S88Hold.up(() => { touching = false; if (gliding || late) settle(); });
addEventListener('touchstart', () => { touching = true; }, { capture: true, passive: true });
for (const e of ['touchend', 'touchcancel']) addEventListener(e, v => {
  if (v.touches.length) return;
  touching = false;
  if (gliding || late) settle();
}, true);
/** a repaint that nobody's hand asked for, such as a recording's picture that has come: it waits for any finger that is down */
const byItself = () => { if (touching) late = true; else g.paint(); };
addEventListener('scroll', () => { if (gliding && resting) settle(); }, true);

let kept = false, taking = false;
function keptNow() {
  if (document.hidden) return;
  // (Keep take is there once there is something to keep)
  const fresh = A.capture.fresh();
  if (fresh !== kept || g.recording() !== taking) { kept = fresh; taking = g.recording(); bar(); }
}

let atlasHost = null; // (what tells the library that its pictures are others)

/** the studio as a plug-in of Zoom Atlas: its kinds with their bodies, its bar and its shells */
let made = null;
/** the plug-in, or the same one with its shells for another size. Bodies stay as long as their kinds are the same ones */
function plugin(same = false) {
  if (!same || !made) made = newPlugin();
  return made = { ...made, shells: Places.shells({ turned: document.documentElement.dir === 'rtl', type: type(), grown: grown() }) };
}
function newPlugin() {
  const kind = (/** @type {string} */ name, /** @type {string} */ color, /** @type {string} */ sign, /** @type {((region: HTMLElement, thing: { id: string }) => unknown) | undefined} */ mount, /** @type {{ width?: number, height?: number, scroll?: string, least?: number[], near?: boolean }} */ open = {}) => {
    if (!mount) return { name, color, sign, is: 'thing' };
    const cfg = { width: 1000, height: 640, scroll: 'both', least: [280, 120], ...open, mount };
    if (!('near' in open)) Object.defineProperty(cfg, 'near', { enumerable: true, configurable: true, get: mapNearNow });
    return { name, color, sign, is: 'thing', open: cfg };
  };
  const editors = Object.fromEntries(Object.entries({ ...Places.OF_TRACK, ...Places.OF_SONG })
    .map(([tab, q]) => [tab, kind(q.name(), q.color, q.sign, work, { height: 404 })]));
  for (const [name, q] of Object.entries(Places.ROWS)) editors[name] = kind(q.name(), q.color, q.sign, row);
  for (const [name, q] of Object.entries(Places.OF_MIX)) editors[name] = kind(q.name(), q.color, q.sign, work, { height: 404 });
  // (on the map a stage is only what is drawn on it)
  for (const name of ['notes', 'lines', 'sound', 'effects', 'chords', 'video', 'mix', 'strip', 'bus', 'master']) editors[name].color = '#f4f3ee';
  for (const [name, draw] of Object.entries(drawn.pictures)) if (editors[name]) Object.assign(editors[name],
    { draw: { glance: draw }, bare: true });
  return {
    name: 'stellate/studio', version: '1.0.0', api: 1, about: msg('surface-studio-about'),
    tokens: { color: drawn.colors() },
    layouts: drawn.layouts, overlays: { flow: drawn.flow },
    kinds: {
      ...editors,
      work: { ...kind(msg('studio-places'), '#e6e1d4', 'M4 6h16v13H4zM4 10h16'), is: 'list' },
      track: { ...kind(msg('studio-track'), '#cfe0f7', 'M9 18V6l10-2v12M9 18a3 3 0 11-6 0 3 3 0 016 0z'), is: 'list' },
      whole: { ...kind(msg('app-song'), '#f4f3ee', 'M4 6h9M8 12h12M4 18h7'), is: 'list' },
      arrangement: { ...kind(msg('app-song'), '#ffffff', 'M4 6h9M8 12h12M4 18h7', song), is: 'editor', draw: { glance: drawn.pictures.arrangement }, bare: true },
      room: { ...kind(msg('studio-room'), '#e9e2cb', 'M5 20V5h14v15zM15 12v1', roomBody), is: 'editor', draw: { glance: drawn.studio } },
      studio: { ...kind(msg('studio-room'), '#e9e2cb', 'M5 20V5h14v15zM15 12v1', roomBody), is: 'editor', draw: { glance: drawn.studio } },
      chapter: { ...kind(msg('surface-chapter'), '#ece6d6', 'M5 4h11l3 3v13H5zM8 9h8M8 13h8M8 17h5', roomBody), is: 'editor', draw: { face: drawn.chapter, page: drawn.chapter } },
      band: { ...kind(msg('studio-places'), '#efede6', 'M4 6h16v13H4zM4 10h16'), is: 'list' },
      first: { ...kind(msg('surface-first'), '#fbfbf9', 'M12 5v14M5 12h14', first), draw: { glance: drawn.pictures.first }, bare: true },
      studios: { ...kind(msg('shelves-studios'), '#e9e2cb', 'M5 20V5h14v15zM15 12v1'), is: 'list', draw: { glance: drawn.studios } },
      shelf: { ...kind(msg('app-library'), '#dbe6d3', 'M5 4v16M10 4v16M14 5l5 15'), is: 'list', draw: { glance: drawn.shelf } },
      folder: { ...kind(msg('app-library'), '#e6eddf', 'M3 6h6l2 2h10v11H3z'), is: 'list', draw: { glance: drawn.folder } },
      entry: { ...kind(msg('app-library'), '#fbfbf9', 'M5 5h14v14H5z', entryBody), draw: { glance: drawn.entry } },
      library: { ...kind(msg('app-library'), '#efede6', 'M5 4v16M10 4v16M14 5l5 15', library, { width: 420, least: [240, 120], near: false }), is: 'list' },
    },
    // (the song and its tracks are laid out by the plan, at every size)
    rules: [
      { kind: 'whole', set: { layout: 'stellate/studio:song', edgeWidth: 0, rule: 'none' } },
      { kind: 'track', set: { layout: 'stellate/studio:track', fill: 'ground', edgeWidth: 0, rule: 'none' } },
      // (each of these has a picture of its own)
      { kind: ['shelf', 'folder', 'entry', 'studios', 'studio', 'work', 'chapter'], set: { sign: null } },
      { kind: ['band', 'library'], set: { layout: 'stellate/studio:band', edgeWidth: 0, rule: 'none' } },
      { kind: ['notes', 'lines', 'sound', 'effects', 'strip', 'bus', 'master', 'mix', 'arrangement', 'chords', 'trans', 'feel', 'tempo', 'video', 'first'],
        set: { edgeWidth: 0, rule: 'none' } },
    ],
    views: { bar: { name: msg('studio-bar'), mount: box => top.view(box) }, dock: { name: msg('dock-name'), mount: box => dock.view(box) } },
    start(host) { atlasHost = host; },
  };
}

/** the library beside the song, or over it */
const finderPage = () => ({
  pictures, chapters: chaptersOf, enter,
  // (what is of the library or the manual is found on its own shelf)
  own: q => places(q).filter(p => !B.get(p.id) && !/^manual\b/.test(p.id)).map(p => ({ ...p, says: p.of, icon: '', go: () => visit(p.id) })),
  dirty() { bar(); address(); },
  /** the rooms that the song has, as the list of studios shows them */
  rooms() {
    const all = roomList().map(r => r.id === 'room:video' ? { ...r, id: 'video' } : r);
    const order = Object.keys(ROOM_ICONS), key = r => r.id.replace('room:', ''), at = r => (order.indexOf(key(r)) + 1) || order.length + 1;
    return all.sort((a, b) => at(a) - at(b)).map(r => ({ ...r, icon: ROOM_ICONS[key(r)] || 'studioOsc', go: () => visit(r.id) }));
  },
  /** it was opened or closed */
  room() {
    if (!app) return;
    if (!finder.shut) everythingRead();
    const on = opened().includes('library');
    if (!finder.shut && !on) open('library'); else if (finder.shut && on) close('library');
    bar();
  },
  show: id => toWorld('#map/at/' + encodeURIComponent(id)),
  // A studio, a lesson or a script is gone into, and so is a chapter, at the heading that was chosen.
  open(n, entry) {
    if (entry) return enter(entry);
    const [name, at] = n.id.slice('lib/manual/'.length).split('#');
    chapterAt(name, at);
  },
  done(gone) { if (gone) songChosen(); },
  drag: held,
});

async function start() {
  g = await W.S88Daw.lend(repaint);
  bars = W.S88SurfaceBars.make(g);
  await W.S88Icons.ready();
  B = g.browse = W.S88Browse(g);
  g.tutorial = {
    scenes: () => W.S88Video && W.S88VideoPictures ? W.S88Video.project().scenes : [],
    scene: () => W.S88Video?.at()[1],
    visit: (/** @type {string} */ address) => W.S88Surface.visit(address)
  };
  g.pickerSong = { ops: W.S88Ops, doc: Doc };
  g.pickerBase = () => '#' + Where.join(here());
  W.S88InstrumentName?.connect(g);
  const openSong = g.openSong;
  Object.assign(g, {
    openPlace: id => visit(id),
    /** nothing is written in the song yet, and nothing is recorded in it */
    isEmpty: () => S().tracks.every(tr => !tr.clips?.length && tr.patterns.every(p => !p.notes.length)),
    paint: repaint, tick: 0, trackSaid, enter, leave, songChosen,
    track: () => S().tracks[g.U.t] || S().tracks[0],
    find: id => finder.open(id, ''), handAt,
    openClip: id => visit(id),
    /** the map is what one is on: a song that comes is shown whole on it, with nothing open */
    onMap: () => mapped(),
    openSong(...a) {
      if (!openSong(...a)) return false;
      g.paint();
      if (mapped()) A.nav.all();
      return true;
    },
    shelvesChanged() { finder.renew(); data.renew(); g.paint(); },
    heardNow() { finder?.paint(); },
    toSounds(t, kind) {
      if (t != null) g.U.t = t;
      const its = window.S88RackPresets?.of(S(), g.U.t);
      finder.replace(kind || (its ? 'racks' : g.track().mode === 3 ? 'sounds.drum-kits' : 'sounds'));
      // (a phone shows one thing: the library, and not the dock, which goes to another track first)
      if (small()) { g.paint(); requestAnimationFrame(() => { if (!finder.shut) app.run('place.open', { id: 'library' }); }); }
    },
  });
  g.U.toSounds = g.toSounds;
  // (the manual's contents, once they are asked for. What did not come is asked for again)
  const kept = {}, from = (k, f) => ({ configurable: true, get: () => kept[k] ||= json(f).then(l => { if (!l) kept[k] = null; else if (k === 'indexReady') g.index = l; return l; }) });
  Object.defineProperties(g, { bookReady: from('bookReady', 'docs/book.json'), indexReady: from('indexReady', 'docs/index.json') });
  g.readChapter = c => {
    const path = c.path || (/^(lib|cmd|words|ref|index)-|^functions$/.test(c.name) ? 'ref/' : '') + c.name;
    return fetch('docs/' + path + '.md').then(r => {
      if (!r.ok) throw new Error(r.statusText);
      return r.text();
    });
  };
  W.S88MidiKnobs.dress(g);
  g.moves = W.S88DawMoves(g);
  g.marks = W.S88DawMarks(g);
  pictures = W.S88SurfacePictures;
  drawn = W.S88SurfaceMap(g, { pictures, library: () => data?.at(), pictureOf: id => data.picture(id), chapterOf: name => chapters.get(name), changed: () => atlasHost?.changed() });
  g.U.tab = 'sound';
  g.U.shut = phone();
  g.U.docked = true;
  finder = W.S88Finder(g, finderPage());
  // (asked for on the map, the way back is to the map)
  A.shelves.alike = what => {
    const at = entryOpen();
    offMap();
    return finder.like(what, at && (() => toWorld('#' + ofLibrary('in', at))));
  };
  W.S88SurfaceFeedback(g);
  top = W.S88DawBar(g, { side: { on: sideOpen, turn: () => exec('go.side') }, view: viewNow, go: name => exec('go.shell', { name }) });
  g.movers = W.S88ModBar(g);
  dock = W.S88DawDock(g, dockPage);
  W.S88ModLive.start(g);
  g.onMap = mapped;
  // (beside the song there is nothing to leave for by zooming out)
  W.S88Pinch.leaves(mapped);
  const launch = W.S88Start.prepare(g);
  make();
  still = true;
  // (the map was what one was on: what was open on it is opened there again)
  if (launch.map) shell('map');
  if (!launch.address) follow();
  if (launch.address && reach(launch.address) === false) { waiting = launch.address; follow(); }
  await app.ready;
  putSizes();
  besides();
  narrow = /phone/.test(app.shell.effective);
  still = false;
  S88Surface.ready = ready = true;
  address();
  W.S88Frames.each(settled);
  M.statusTo.add(keptNow); // (what was played comes with the engine's word of it)
  W.S88L10n.onChange(renew);
  KM()?.onChange(({ preset }) => KM().announce(msg('app-shortcut-announcement', { preset })));
  W.S88DawClips.picture.watch(byItself); // (a recording's sound, read in after the song)
  launch.ready();
  M.onTables = g.paint; // (the waves of a cube that is shown)
  W.S88Loading.quiet().then(soundsToo);
  if (!waiting) return;
  const last = waiting;
  if (!/^(map\/)?((at|in)\/)?manual\b/.test(last)) {
    await shelves();
    if (waiting === last && reach(last) !== false) waiting = '';
  }
  if (waiting !== last) return address();
  await everythingRead();
  if (waiting !== last) return;
  waiting = '';
  reach(last);
  address();
}
/** the library's sounds and genres, packed as they are, so that one is there when it is chosen, without a network too */
const soundsToo = () => W.S88Drawers.NAMES.reduce((before, k) => before.then(() => W.S88Drawers.ready(k)), Promise.resolve())
  .then(() => ['patches', 'kits', 'ops'].forEach(k => W.S88L.loadPresets(k)), () => setTimeout(soundsToo, 20000));
// ---- the library's lists and the manual's contents. A song needs neither: they are read when something opens that shows them, or
// when a place is asked for that only they know. Until then their shelves are there by name
let shelved = null, all = null;
const shelves = () => shelved ||= B.ready().then(() => { plant(); finder.paint(); }, e => { shelved = null; W.S88Faults.error('the library did not load', e); g.say(msg('library-did-not-load')); });
const everythingRead = () => whole ? Promise.resolve() : all ||= Promise.all([shelves(), book()]).then(() => { all = null; if (!shelved || !reading) return; plant(); whole = true; finder.paint(); });
const once = go => everythingRead().then(() => { if (whole) go(); });
function make() {
  const Atlas = W.S88AtlasLibrary, box = $('#daw');
  sized();
  box.replaceChildren();
  const tree = Places.tree(g, everything());
  shape = JSON.stringify(tree);
  data = W.S88LibraryMap.over(tree, g, pictures);
  app = Atlas.createAtlas(box, {
    data, use: [plugin()], shell: 'stellate/studio:classic', mode: 'light', type: type(),
    // (a name is there whole, or a sign stands for it)
    theme: { name: 'stellate', type: { cut: false } }, words: words(),
    // (the program's own keys and its own history)
    keys: { undo: null, redo: null, 'choose.out': null },
    history: { get canUndo() { return Doc.canUndo(); }, get canRedo() { return Doc.canRedo(); }, undo: () => exec('edit.undo'), redo: () => exec('edit.redo') },
  });
  for (const e of ['place', 'open', 'close']) app.on(e, soon);
  // A hidden map can lose its backing surface while the live layer keeps
  // updating. Rebuild the complete frame once it has its visible size again.
  let pendingMap = 0;
  const revealMap = () => {
    if (pendingMap || document.hidden) return;
    pendingMap = requestAnimationFrame(() => {
      pendingMap = 0;
      if (mapped() && !app.state.front) theMap()?.wake();
    });
  };
  app.on('close', revealMap);
  app.on('shell', revealMap);
  document.addEventListener('visibilitychange', revealMap);
  W.addEventListener('pageshow', revealMap);
  app.on('shell', () => { narrowed(); top.again(); requestAnimationFrame(bar); if (mapped()) everythingRead(); });
  if (mapped()) everythingRead();
}
/** what the library says of itself, in the language of the page */
const words = () => ({
  ...Object.fromEntries(Object.keys(Places.shells()).map(n => ['shell.stellate/studio:' + n, /map/.test(n) ? msg('app-map') : msg('app-arrange')])),
  // (what is behind a room, when its cross is read out: "Back to the song")
  get all() { return mapped() ? 'everything' : msg('export-file-song'); },
});
let size = '';
function sized() {
  const { style, classList } = document.documentElement;
  style.setProperty('--grown', grown());
  classList.toggle('grown', grown() > 1);
  size = type() + ' ' + grown();
}
/** the window or the type is another size: the bar's place is made for it */
addEventListener('resize', () => {
  if (!app) return;
  clearTimeout(reshaping);
  reshaping = setTimeout(reshape, 120);
  if (type() + ' ' + grown() === size) return;
  sized();
  app.update({ use: [plugin(true)], type: type() });
});
let reshaping = 0, narrow = null;
/** The browser that stood beside the song does not lie over it when the window is made narrow, and comes back with the room for it.
 *  (At once, before a room that it lies over is closed) */
function narrowed() {
  if (narrow === null) return;
  const was = narrow;
  narrow = /phone/.test(app.shell.effective);
  if (narrow && !was && !finder.shut) finder.close();
  if (!narrow && was) besides();
}
/** the map is made for the shape of the window. (A keyboard that comes up on a phone is no other shape) */
function reshape() {
  if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) || !drawn.turned()) return;
  data = W.S88LibraryMap.over(JSON.parse(shape), g, pictures);
  app.update({ data });
}
let coming = false;
function soon() {
  if (coming) return;
  coming = true;
  queueMicrotask(() => { coming = false; heed(); });
}
/** another language: every name and body again. What is open stays open */
function renew() {
  saidOf.clear();
  app.update({ use: [plugin()], words: words() });
  plant();
  data.renew();
  finder.renew();
  g.paint();
}

const S88Surface = W.S88Surface = {
  open: start, ready: false, visit, arrive, spot,
  /** the library and the manual are read. To ask is to have them read */
  get whole() { if (ready) everythingRead(); return whole; },
  /** the shell and its places, by the library's own names */
  get app() { return app; },
  get room() { return room ? { id: room.id, at: W.S88Rooms.view(), on: !!room.on } : null; },
  get finder() { return finder; },
  known: id => !!Places.address(id),
  /** for a room in it (ui/room-host.js) */
  page: { get g() { return g; }, get drawn() { return drawn; }, get touching() { return touching; }, enter, leave, outOfRoom, canCycleView, cycleView, goView },
};
Reflect.set(W.S88App, 'onPage', true);
if (W.S88Rooms) {
  W.S88Rooms.page = S88Surface.page;
  W.S88Rooms.enter = id => S88Surface.page.enter(id);
  W.S88Rooms.known = id => S88Surface.known(id);
  W.S88Rooms.visit = id => S88Surface.visit(id);
  W.S88App.reference.open = () => W.S88Rooms.enter?.('room:reference');
  W.S88App.openModel = () => W.S88Rooms.enter?.('room:model');
  W.S88Rooms.scoresMissing = () => !A.scores?.builtIn && !!A.scores?.missing();
  if (W.S88.hosting) W.S88Rooms.addIO();
  W.S88Rooms.roomId = () => S88Surface.room?.id || '';
  if (W.S88Faults) W.S88Faults.roomId = W.S88Rooms.roomId;
  W.S88Rooms.inRoom = () => !!S88Surface.room;
  W.S88Rooms.inMap = () => /map/.test(S88Surface.app?.shell?.effective || '');
  const daw = Reflect.get(W, 'S88Daw');
  if (daw && typeof daw === 'object' && typeof daw.plug === 'function' && W.S88Rooms.doors) {
    for (const [tab, l] of Object.entries(W.S88Rooms.doors)) daw.plug(tab, (/** @type {{ enter?: (id: string) => void }} */ gd) => (gd.enter ? [{ id: 'doors', name: W.S88L10n.t('rooms-closer'), sections: [{ fits: true, body: () => W.S88Plain.h('div', { class: 'doors' }, l.map(([key, label]) => W.S88Plain.h('button', { type: 'button', class: 'pl-b', 'data-k': 'to-' + key, onclick: () => gd.enter?.('room:' + key) }, label()))) }] }] : []));
  }
}
if (W.S88Scripts) W.S88Scripts.onChange = () => Reflect.get(S88Surface.page, 'g')?.browse?.again();
})();
