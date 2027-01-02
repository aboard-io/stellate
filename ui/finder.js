// THE LIBRARY BESIDE THE SONG. It shows the space that the Map shows (ui/library-view.js) as the columns of ui/lib/atlas:
// the way back and the path, the search, and a list. A narrow panel has one list at a time and a wide one has two.
//
// A thing is a row with its picture and its name, and no more is said of it. The pointer that rests on it hears it, and so does a
// finger that is held on it, the arrows, and Shift and Return (ui/browse-hear.js). A press loads it: a sound goes on the chosen
// track, a song is opened, a room is gone into. What else can be done with it is under the dots of its row, and the right button.
//
// The first list is drawn here, at once, from ui/browse.js. The columns are loaded after it, and take its place. What a search
// finds is a list of this file too: it is in groups, by shelf, and lies over the columns.
// Defines S88Finder(g, page): the page's helpers, and what the page does (ui/surface.js, where it is made).
(function () {
'use strict';
const W = window, msg = W.S88L10n.t;
const { h, icon, menu } = W.S88Plain;
const FILES = ['lib/atlas/look.css', 'lib/atlas/columns-view.css'];
const ROOT = 'lib';
const MOST = 200; // (of a group of what was found, when it is opened. At first it shows B.few)
const isWhole = e => e.shelf === 'songs' || e.shelf === 'genres';

W.S88Finder = (g, page) => {
const B = g.browse, families = W.S88LibraryFamilies;
let shut = true;
let words = '', from = '', more = ''; // what is searched for, the shelf it was asked in, and the group shown whole
let node = ROOT, chosen = null;       // the place, by its id in the space; and the thing of the library that it is, if it is one
let view, source, space, loading, reaching = 0;
// (what the columns ask of a map: its space, and how its words look)
const place = { space: null, model: { set: { get type() { return type(); }, ground: 'white' } } };

// ---- the page of it
const field = h('input', { class: 'pl-in', type: 'search', spellcheck: 'false', autocomplete: 'off' });
/** whether a thing is heard while the pointer rests on it. (A finger is held on it for that, and needs no switch) */
const ear = h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'point', onclick: () => W.S88C.exec('library.point', {}) }, icon('volume', 18));
const likes = h('button', { type: 'button', class: 'pl-b pl-q likes', 'aria-haspopup': 'menu', onclick: ev => likeMenu(ev.currentTarget) });
const back = h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => up() }, icon('back1', 18));
const way = h('nav', { class: 'way' });
const list = h('div', { class: 'found', role: 'listbox' });
const body = h('div', { class: 'space' }, list);
const status = h('p', { class: 'said', role: 'status' });
const record = h('button', { type: 'button', class: 'pl-b pl-q scripting', 'data-k': 'macro-record',
  onclick: toggleRecording });
// (Record stands with the scripts that it makes)
const top = h('div', { class: 'where-in' }, back, way, record);
function showRecording() {
  const on = !!W.S88Scripts.recording;
  if (record.getAttribute('aria-pressed') === String(on)) return;
  record.setAttribute('aria-pressed', String(on));
  record.title = msg(on ? 'macro-stop' : 'macro-start');
  record.setAttribute('aria-label', record.title);
  record.replaceChildren(h('i', { class: 'dot' }), msg('macro-sign'));
}
function toggleRecording() {
  const C = W.S88C;
  if (W.S88Scripts.recording) { g.scriptStop(record); return; }
  C.front({ track: g.U.t, section: g.U.k });
  if (C.exec('macro.start')) { showRecording(); close(); g.paint(); }
}
/** the song that is open, over the shelves: this is the one menu of the page */
const song = h('div', { class: 'of-song', role: 'group' });
let songSays = '';
function ofSong() {
  const s = W.S88.song, says = [W.S88L10n.lang?.(), s.name, W.S88.refusedSong !== undefined, W.S88Doc.canUndo(), W.S88Doc.canRedo(), innerWidth < 821, !!g.inHand?.()].join('|');
  if (says === songSays || song.querySelector('[aria-expanded=true]')) return;
  songSays = says;
  song.setAttribute('aria-label', msg('daw-song'));
  const at = document.activeElement, k = at instanceof HTMLElement && song.contains(at) && at.dataset.k;
  song.replaceChildren(...(g.songRows?.() || []).filter(Boolean));
  const again = k && song.querySelector(`[data-k="${CSS.escape(k)}"]`);
  if (again instanceof HTMLElement) again.focus({ preventScroll: true });
}
const el = h('aside', { class: 'finder' }, song,
  h('div', { class: 'top' }, field, likes, ear), top, body, status);

/** the names that are said of its parts, in the language of the page */
function name() {
  for (const [e, words] of [
    [el, msg('app-library')], [back, msg('library-back')],
    [way, msg('app-shelf')], [list, msg('app-library')]
  ]) e.setAttribute('aria-label', words);
  delete likes.dataset.name;
  ear.title = msg('finder-point');
  ear.setAttribute('aria-label', msg('finder-point'));
  hears();
  asks();
  songSays = '';
}
const hears = () => {
  ear.setAttribute('aria-pressed', String(B.auto));
  ear.replaceChildren(icon(B.auto ? 'volume' : 'mute', 18));
};
/** what the search says of itself: what it looks for, or whose sound is to be replaced */
function asks() {
  const tr = swapTrack != null && W.S88.song.tracks[swapTrack];
  field.placeholder = tr ? msg('finder-replace', { name: g.nice(tr.name) }) : msg('finder-search');
  field.setAttribute('aria-label', field.placeholder);
}

// ---- the size of the reader's type, against 16 px
const type = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;

// ---- a row: its picture and its name, and dots for what else can be done with the thing
function fill(row, { id, icon: image, name, about = '' }) {
  const e = id && B.get(id);
  // (a command is called as the menus call it. Its id is what a script writes)
  if (e?.shelf === 'commands') name = (e.menu ?? W.S88Menu.of(e.name) ?? '').split(' > ').slice(-2).map(W.S88Menu.say).join(' › ') || e.says || name;
  row.classList.add('row');
  row.classList.toggle('shelf', !!about);
  row.classList.toggle('playing', !!B.on && B.on === id);
  row.classList.toggle('asked', !!id && id === asked);
  row.dataset.item = id || '';
  // Compact entries hide the second line but still need their sound description.
  const hint = e ? W.S88L10n.card(id, e.about || about) : about;
  row.title = hint;
  if (hint) row.setAttribute('aria-description', hint);
  else row.removeAttribute('aria-description');
  const photo = (e?.shelf === 'racks' || e?.shelf === 'room') && e.src && W.S88Shelf.pictured(e.src) && 'kit/shelf/' + W.S88Shelf.thumb(e.src) + '.webp';
  row.classList.toggle('shot', !!photo);
  row.replaceChildren(photo && /^sb-/.test(e.src.id) ? h('span', { class: 'ic drawn', 'aria-hidden': 'true', style: { 'background-image': `url(${photo})` } }) : photo ? h('img', { class: 'ic', src: photo, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' }) : sign(image, about ? 22 : 18), h('span', {}, h('b', {}, name)),
    ...(e ? [h('span', { class: 'dots', 'aria-hidden': 'true' }, icon('more', 18))] : []));
  return name;
}
const sign = (name, size) => h('span', { class: 'ic', 'aria-hidden': 'true' },
  /^synth:/.test(name || '') ? icon(name, size + 2)
    : h('span', { html: name && W.S88Icons.svg(name, size) || '' }));

/** a row of the columns: the thing it is, or a folder */
function columnRow(row, { name, node: n }) {
  const e = n.id === ROOT ? null : source.entry(n.id);
  const shelf = /^lib\/[a-z]+$/.test(n.id) && families.shelf(n.id.slice(4));
  row.draggable = canDrag(e);
  return fill(row, { id: e?.id, icon: source.icon(n.id), name, about: shelf?.about });
}

// ---- the first list, and what a search finds
function option(x, pick) {
  const row = h('div', { role: 'option', tabindex: -1, 'data-id': x.id });
  row.setAttribute('aria-label', fill(row, x));
  row.setAttribute('aria-selected', String(!!x.on));
  row.draggable = canDrag(x);
  row.onclick = pick;
  return row;
}
function shelves() {
  const all = B.shelves.filter(s => s.id !== 'commands').map(s => ({ id: s.id, icon: s.icon, ...families.shelf(s.id) }));
  if (all.length) all.push({ id: 'manual', icon: 'newdoc', ...families.shelf('manual') });
  // (what one makes music with, then what one learns from. What few come for is under More, and in sight. The
  // commands are found by their words)
  const at = s => ORDER.indexOf(s.id) + 1 || ORDER.length + 1, row = s => option({ ...s, id: ROOT + '/' + s.id }, ev => { open(s.id); byKeys = !ev.detail; });
  all.sort((a, b) => at(a) - at(b));
  const first = all.filter(s => at(s) <= ORDER.length), rest = all.filter(s => at(s) > ORDER.length);
  return [...first.map(row), ...(rest.length ? [h('div', { role: 'group', 'aria-labelledby': 'shelves-more' }, h('h3', { id: 'shelves-more' }, msg('app-more')), rest.map(row))] : [])];
}
const ORDER = ['sounds', 'effects', 'parts', 'songs', 'genres', 'room', 'racks', 'studios', 'learn', 'manual'];
/** what is found, a group for each shelf (their order is ui/browse.js's) */
const groups = hits => B.found(words, { hits, from, own: page.own(words), chapters: page.chapters(words) }).map(x => x.id === 'song'
  ? { ...x, name: msg('app-in-this-song') } : { ...x, name: families.shelf(x.id).name });
/** the groups that are listed, by their shelf */
const kept = new Map();
function found() {
  const hits = B.search(words), all = groups(hits);
  g.found = new Set(hits.map(e => e.id));
  status.textContent = all.length ? msg('library-items', { count: all.reduce((n, x) => n + x.items.length, 0) })
    : msg('app-nothing-found');
  const were = new Map(kept);
  kept.clear();
  return all.map(({ id, name, items }) => {
    const n = all.length === 1 || more === name ? MOST : B.few, head = 'found-' + id;
    // (a group that shows what it did stays as it is: the manual's words come after the rest)
    const says = JSON.stringify([name, items.length > n && items.length, items.slice(0, n).map(x => [x.id, x.name, x.says, x.use, isChosen(x)])]), was = were.get(id);
    if (was?.says === says && was.first === items[0].item) { kept.set(id, was); return was.el; }
    const rows = items.slice(0, n).map(x => option({ ...x, about: '', on: isChosen(x) }, () => {
      if (!x.go || /^manual\./.test(x.id)) return press(x);
      endReplace();
      x.go();
    }));
    if (items.length > n) rows.push(restOf(name, items.length));
    const el = h('div', { role: 'group', 'aria-labelledby': head }, h('h3', { id: head }, name), rows);
    kept.set(id, { el, says, first: items[0].item });
    return el;
  });
}
// The studios are one list, with the rooms of the song first, and so are the racks: a press goes into one, so each is two
// presses from the song
const HALLS = ROOT + '/studios', CASES = ROOT + '/racks', LONG = 24; // (LONG: a group with more than that shows its first few, and All)
const halls = () => !words && (node === HALLS && !chosen || node === CASES && (!chosen || chosen.shelf === 'racks'));
/** the first list and those two are drawn here, and the rest in the columns */
const ours = () => halls() || !words && !chosen && node === ROOT;
/** the racks as a shelf of instruments: each synth and each cabinet once, for its presets are in the bar on it (ui/daw-racks.js). A search
 * finds every one of them. A family of which only its cabinet is left is among the cabinets, and a drawn synth among the whole ones */
function synths() {
  const PR = W.S88RackPresets, list = B.shelves.find(s => s.id === 'racks')?.families || []; if (!ready.racks) { PR.ready().then(() => { ready.racks = true; draw(); }); return []; }
  const heads = list.map(f => ({ ...f, items: f.items.filter(x => !x.src || x.src.kit || !PR.keyOf(x.src.id) || PR.keyOf(x.src.id) === x.src.id) })), to = n => heads.find(f => f.name === n);
  const whole = to('Whole instruments'), cased = to('Cabinets'); if (!whole || !cased) return heads;
  for (const f of heads) if (f !== whole && f !== cased && f.name !== 'Yours' && f.name !== 'Experimental' && f.items.length === 1) { (f.name === 'Walnut' ? whole : cased).items.push(...f.items); f.items = []; }
  return [heads.find(f => f.name === 'Yours'), whole, cased, ...heads.filter(f => f !== whole && f !== cased && f.name !== 'Yours')].filter(Boolean);
}
function hallList() {
  const cases = node === CASES;
  const kinds = cases ? synths() : B.shelves.find(s => s.id === 'studios')?.families || [], under = new Map();
  const { video, world, experiments } = families.studios(cases ? [] : kinds, page.rooms());
  const link = (id, name, icon) => ({ id: ROOT + '/' + id, name: msg(name), icon, go: () => open(id) });
  const all = cases ? families.rackGroups(kinds).map(f => ({ name: f.name, items: [...f.items, ...f.families.filter(q => q.name !== 'Yours').flatMap(q => q.items)] })) : [
    { name: msg('shelves-studios'), items: [B.get('room'), link('racks', 'shelves-racks', 'T_OSC')].filter(Boolean) },
    { name: msg('tabs-video'), items: [...video, ...B.shelves.find(s => s.id === 'room')?.families.find(f => f.id === 'room.film')?.items || []] },
    { name: msg('learn-lessons'), items: [...world, B.get('lab:stoats'), link('learn', 'learn-lessons', 'mCOURSE')].filter(Boolean) },
    ...experiments.map(f => ({...f, name: msg('folder-experiments') + ' · ' + f.name})),
  ];
  // (what you kept of a synth stands under it, and what is of none has a place of its own)
  const yours = families.title('Yours'), mine = kinds.find(x => cases && x.name === 'Yours'), there = new Set(kinds.flatMap(f => f.items).map(x => x.src?.id));
  if (mine) { for (const x of mine.items) if (there.has(x.saved?.of)) under.set(x.saved.of, [...under.get(x.saved.of) || [], x]); mine.items = mine.items.filter(x => !there.has(x.saved?.of)); }
  if (mine?.items.length) all.unshift({name:yours, items:mine.items});
  return all.filter(x => x.items.length).map(({ name, items }, k) => {
    const some = !cases && items.length > LONG && more !== name ? items.slice(0, B.few) : items;
    // (a rack is put on the track, as a sound is, with the presets you kept of it under it. A studio is gone into)
    const rows = some.flatMap(x => [x, ...(cases ? under.get(x.src?.id) || [] : [])]).map(x => { const row = option({ ...x, about: '', on: cases && isChosen(x) }, () => cases && x.src?.kind !== 'lab' ? choice(x) : x.go ? x.go() : page.open(null, x)); row.classList.toggle('under', !!x.saved && name !== yours); return row; });
    if (some !== items) rows.push(restOf(name, items.length));
    return h('div', { role: 'group', 'aria-labelledby': 'hall-' + k }, h('h3', { id: 'hall-' + k }, name), rows);
  });
}
/** a rack put on, and its list stays, to try the next */
function choice(x) { chosen = B.get(x.id); for (const r of options()) r.setAttribute('aria-selected', String(r.dataset.id === x.id)); page.dirty(); return take(chosen, x.id); }
/** the rest of a group that shows its first few */
function restOf(name, n) {
  const rest = h('div', { role: 'option', tabindex: -1, class: 'more', 'aria-selected': 'false' }, msg('app-all', { n }));
  rest.onclick = () => { more = name; draw(); options()[0]?.focus({ preventScroll: true }); };
  return rest;
}
/** the keyboard goes to the rows that are seen: those of this file, or of the columns */
const toRows = () => list.hidden ? view?.focus() : (options().find(r => !r.tabIndex) || field).focus();
const isChosen = x => chosen ? chosen.id === x.id : /^manual\./.test(x.id) && node === 'lib/manual/' + x.id.slice(7);
const options = () => [...list.querySelectorAll('[role=option]')];

// A row that is taken out under a finger is never clicked. So while one is pressed, in this list or in the columns, what
// would make the rows again waits for the click. (a finger's click comes a little after it is lifted, and a press that
// was dragged away has none)
let pressing = false, lift = 0;
const later = new Set();
function lifted() {
  clearTimeout(lift);
  if (!pressing) return;
  pressing = false;
  letGo();
  const all = [...later];
  later.clear();
  for (const f of all) f();
}
/** true while a row is pressed. Then F is done after the click */
function held(f) {
  if (pressing) later.add(f);
  return pressing;
}
body.addEventListener('pointerdown', ev => {
  if (!ev.target.closest('[role=option]')) return;
  clearTimeout(lift);
  pressing = true;
});
body.addEventListener('click', lifted);
addEventListener('pointerup', () => {
  if (!pressing) return;
  if (holding) clearTimeout(holding.timer);
  lift = setTimeout(lifted, 80);
}, true);
for (const kind of ['pointercancel', 'dragend']) addEventListener(kind, lifted, true);

/** NODES are what the list has: those that are in it already are not touched */
function settle(nodes) {
  for (const n of [...list.children]) if (!nodes.includes(n)) n.remove();
  nodes.forEach((n, i) => { if (list.children[i] !== n) list.insertBefore(n, list.children[i] || null); });
}

/** the list of this file: the shelves until the columns are here, and what is found while there are words */
function draw(first) {
  if (shut) return;
  if (held(redraw)) return;
  const on = !!words || !view || ours();
  const had = list.contains(document.activeElement) && document.activeElement.dataset.id;
  const at = first ? 0 : list.scrollTop;
  if (!words) { g.found = null; status.textContent = ''; }
  list.hidden = !on;
  list.setAttribute('aria-busy', String(!view && node !== ROOT));
  if (!words) kept.clear();
  settle(words ? found() : halls() ? hallList() : on && node === ROOT ? shelves() : []);
  el.classList.toggle('searching', !!words || ours());
  const rows = options(), here = rows.find(r => r.getAttribute('aria-selected') === 'true') || rows[0];
  for (const r of rows) if ((r === here) !== !r.tabIndex) r.tabIndex = r === here ? 0 : -1;
  list.scrollTop = at;
  if (had) rows.find(r => r.dataset.id === had)?.focus({ preventScroll: true });
  heading();
}

const redraw = () => draw();

/** the way back and the path of folders. The first list has neither */
function heading() {
  sayWhose();
  likeness();
  if (el.classList.contains('liking')) {
    top.hidden = false;
    return way.replaceChildren(h('b', { 'aria-current': 'true' }, near?.name ? msg('alike-sounds-like', { name: near.name }) : msg('alike-find')));
  }
  const path = (view?.path || []).filter(n => !(n.more & 2));
  top.hidden = !!words || node === ROOT || path.length < 2;
  const steps = path.slice(0, -1).map(n => h('button', { type: 'button', class: 'pl-b pl-q',
    onclick: () => { stay(); view.go(n.id, true); moveTo(n.id); toRows(); } }, n.name));
  way.replaceChildren(...steps.flatMap(b => [b, h('i', { 'aria-hidden': 'true' }, '›')]),
    h('b', { 'aria-current': 'true' }, path.at(-1)?.name || ''));
}

// ---- another sound for the track that is chosen now, whichever is chosen while sounds are tried on it
let swapTrack = null, holding = null, asked = '';
const isSound = e => e?.use && ['sounds', 'racks'].includes(e.shelf);
function replace(id) {
  open(id, '', g.U.t);
}
function endReplace(closing = false) {
  letGo();
  if (closing || swapTrack != null) B.cancelUse();
  if (swapTrack == null) return;
  swapTrack = null;
  asks();
}
function sayWhose() {
  if (swapTrack == null) return;
  const tr = W.S88.song.tracks[swapTrack];
  if (!tr || tr.mode === 4) return endReplace();
  asks();
}

// ---- what a press does
/** the track that a sound goes on: the one to be replaced, the chosen one, or the first that can have it */
async function trackFor(e) {
  if (swapTrack != null && isSound(e)) return swapTrack;
  if (B.plug(e)) return g.U.t; // (one that this track cannot have comes on a track of its own)
  await W.S88Rooms.need('library-preview.js');
  const t = W.S88LibraryPreview.target(e, W.S88.song.tracks, g.U.t);
  return t < 0 ? g.U.t : t;
}
/** a thing of the library, by its entry, or by its place in the space where it has none (a film, a song on a disk, a chapter) */
async function take(e, id) {
  B.stop();
  if (e && !isSound(e)) endReplace();
  if (/^lib\/manual\//.test(id || '')) return page.open({ id });
  if (e?.open && !(isSound(e) && (swapTrack != null || B.plug(e)))) return page.open(null, e);
  try {
    // (a command that must be told more than its name is read about)
    if (e?.shelf === 'commands' && !e.use) return page.chapters(e.name).find(c => c.name === e.name)?.go();
    if (e && e.shelf !== 'pictures') {
      const t = await trackFor(e);
      if (await B.use(e, t) === false) return;
      if (B.plug(e)) { if (swapTrack != null) swapTrack = g.U.t; } else if (e.shelf === 'sounds' || e.shelf === 'racks') g.U.t = t;
      return page.done(isWhole(e));
    }
    await ready();
    const at = id || source.place(e.id);
    if (e) {
      return W.S88DawVideo.loop(g, e, null, (i, thing) => {
        const { cmd, args } = source.commands(at, { i, thing }).press;
        return W.S88DawVideo.run(cmd, args);
      });
    }
    const { press: pick, use, keep } = source.commands(at, { t: g.U.t }), run = c => W.S88C.exec(c.cmd, c.args, { confirmed: !!keep });
    if (pick !== use && await run(pick) === false || await run(use) === false) return;
    page.done(!!keep);
  } catch (x) { g.say(msg('surface-this-did-not-open', { error: String(x.message || x) })); }
}

// ---- heard as the pointer comes to rest on it, and changed over at once as it goes on
const FIRST = 250, SOON = 90, NEXT = 70; // (ms: before the first is heard, before what it needs is made, and from one to the next)
let over = null, resting = 0;
/** what hears the rows that are shown */
const hearer = () => liking() ? near.ear : B;
function pointAt(e, first = FIRST) {
  if (e === over) return;
  over = e;
  clearTimeout(resting);
  if (!B.auto) return;
  if (!e?.hear) return hearer().leave();
  const hear = () => { if (over === e && !shut) hearer().point(e); };
  resting = hearer().pointing || first < SOON ? setTimeout(hear, NEXT)
    : setTimeout(() => { hearer().come(e); resting = setTimeout(hear, first - SOON); }, SOON);
}
/** the row under TARGET, and the thing it is of */
function rowAt(target) {
  const row = target?.closest?.('.space [role=option], .alike [role=option]');
  if (!row) return null;
  // (the sounds like one hear a row at the loudness of the others. A thing is the same one as long as the pointer is on it)
  const e = liking() ? near.ear.thing(row.dataset.i) : B.get(row.dataset.item);
  return { row, e: e && over?.id === e.id ? over : e || null };
}
// (a list that changes under a pointer that is still is not what it came to)
let lay = '';
el.addEventListener('pointermove', ev => {
  const at = ev.clientX + ' ' + ev.clientY;
  if (ev.pointerType !== 'mouse' || ev.buttons || at === lay) return;
  lay = at;
  pointAt(rowAt(ev.target)?.e || null);
});
el.addEventListener('pointerleave', () => { lay = ''; pointAt(null); });
el.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse' && B.auto) B.come(null); });

// ---- held: it is heard, and what it would load is not loaded. The mouse can too, where nothing is heard on hover
function letGo() {
  if (!holding) return;
  clearTimeout(holding.timer);
  holding.row.draggable = holding.drag;
  delete holding.row.dataset.held;
  holding = null;
}
/** the one row whose dots a finger sees */
function ask(row) {
  asked = row.dataset.item;
  for (const r of el.querySelectorAll('.row')) r.classList.toggle('asked', r.dataset.item === asked);
}
el.addEventListener('pointerdown', ev => {
  letGo();
  clearTimeout(resting);
  const it = !ev.button && ev.isPrimary && rowAt(ev.target), finger = ev.pointerType !== 'mouse';
  // (a finger that goes on elsewhere has heard enough)
  if (finger && hearer().on && !ev.target.closest('.dots')) hearer().stop();
  if (!it?.e || !it.e.hear && !finger || ev.target.closest('.dots')) return;
  const mine = holding = { ...it, drag: it.row.draggable, x: ev.clientX, y: ev.clientY };
  // The page's touch menu leaves rows with their own hold alone.
  it.row.dataset.held = '';
  if (finger) it.row.draggable = false;
  mine.timer = setTimeout(() => {
    if (finger) hearer().come(it.e);
    mine.timer = setTimeout(() => {
      if (!mine.row.isConnected) return letGo();
      mine.shown = true;
      ask(mine.row);
      if (!mine.e.hear) return void rowMenu(mine.row, mine.e);
      if (hearer().on !== mine.e.id) hearer().hear(mine.e);
    }, 250);
  }, 200);
}, true);
el.addEventListener('pointermove', ev => {
  const h = holding;
  if (!h || h.shown || Math.hypot(ev.clientX - h.x, ev.clientY - h.y) <= 8) return;
  clearTimeout(h.timer);
  h.moved = true;
}, true);
el.addEventListener('dragstart', () => { pointAt(null); B.stop(); endReplace(); }, true);
let last = null; // (the row that was pressed: { id, when }. A double click is one press, and not two)
el.addEventListener('click', ev => {
  const it = rowAt(ev.target), was = holding, dots = it?.e && ev.target.closest('.dots');
  letGo();
  const again = it?.e && last?.id === it.row.dataset.item && ev.timeStamp - last.when < 500;
  if (!dots && !again && !was?.shown && !was?.moved) {
    last = it?.e ? { id: it.row.dataset.item, when: ev.timeStamp } : null;
    return;
  }
  ev.preventDefault();
  ev.stopImmediatePropagation();
  lifted();
  if (dots) others(it);
}, true);
const others = it => liking() ? near.menu(it.row, it.e.near) : rowMenu(it.row, it.e);
// Shift and Return, or the space bar, hear the row that has the keys, and stop it.
el.addEventListener('keydown', ev => {
  if (ev.isComposing || ev.ctrlKey || ev.altKey || ev.metaKey || !(ev.key === ' ' || ev.key === 'Enter' && ev.shiftKey)) return;
  const it = rowAt(ev.target === field && ev.key === 'Enter' && !list.hidden ? options()[0] : ev.target);
  if (!it?.e?.hear) return;
  ev.preventDefault();
  ev.stopPropagation();
  if (!ev.repeat) hearer().hear(it.e);
}, true);
/** what is heard, in every list. The rows of the columns are kept, so they are only marked */
function mark() {
  for (const r of el.querySelectorAll('.row')) r.classList.toggle('playing', !!B.on && r.dataset.item === B.on);
}

// ---- the columns
function ready() {
  loading ??= load().catch(e => {
    loading = null;
    g.say(msg('surface-this-did-not-open', { error: String(e.message || e) }));
    throw e;
  });
  return loading;
}
async function load() {
  await W.S88Rooms.need('library-view.js');
  const found = await W.S88LibraryView.load(g, FILES);
  renew(found);
  await fetchChunk(ROOT);
  await released();
  const had = list.contains(document.activeElement);
  view = W.S88AtlasColumnsView.mount(body, place, columns());
  view.split.append(list);
  view.update(ROOT);
  if (shut) return;
  draw();
  if (had && !words) toRows();
}
async function released() {
  while (pressing) await new Promise(r => setTimeout(r, 30));
}
/** the space, made again when the lists or the language are others */
let lists;
function renew(next = lists) {
  if (!next) return;
  lists = next;
  source = W.S88LibraryView.catalog(lists, page.pictures, { song: false });
  space?.close();
  space = W.S88AtlasSpace.create(source, { changed() {
    for (const tell of waiting.splice(0)) tell();
    if (view && !shut) view.update(node);
  } });
  place.space = space;
  // (what waits for a chunk of the space before this one asks this one for it)
  for (const tell of waiting.splice(0)) tell();
  if (view) reach(node, false).catch(() => {});
}
const columns = () => ({
  bar: true, row: columnRow,
  get one() { return 479 * type(); },
  words: { columns: msg('library-columns'), inside: name => name, again: name => msg('finder-again', { name }) },
  previews: () => false,
  choose,
  again: id => { if (source.entry(id) || !source.total(id)) take(source.entry(id), id); },
  open(n) {
    if (n.more & 2) return take(source.entry(n.id), n.id);
    choose(n.id, 'key');
    view.go(n.id, true);
    view.focus();
  },
  moved() { if (ours() === list.hidden) draw(); heading(); mark(); }
});

// A thing far down is reached by the chunks on the way to it, one after another.
const waiting = [];
async function fetchChunk(id) {
  while (!space.peek(id)) {
    if (space.gone(id)) throw Error(id);
    const told = new Promise(r => waiting.push(r));
    space.soon(id, 0);
    space.end();
    await told;
  }
}
/** the columns at a place, by the id of the library or of the space. into: a folder is gone into */
let byKeys = false;
async function reach(id, into) {
  const mine = ++reaching;
  await ready();
  const at = source.place(id) || ROOT;
  await fetchChunk(ROOT);
  for (const p of await source.path(at)) await fetchChunk(p);
  if (into && source.total(at)) await fetchChunk(at);
  if (mine !== reaching || !view || shut) return;
  setNode(at);
  view.go(at, into && !!source.total(at));
  draw();
  // (by the keys into a shelf: they are in what it has)
  if (byKeys && document.activeElement === field) toRows();
  byKeys = false;
  page.dirty();
}
const stay = () => { reaching++; };

// ---- the sounds like one, in the place of the lists (ui/alike-page.js). The lists stay as they are under it
let near, nearing, before = null; // (before: what the way back does)
const liking = () => !!near?.on;
function nearReady() {
  nearing ??= (async () => {
    await W.S88Rooms.need('library-view.js');
    await W.S88Rooms.need('alike-page.js');
    near = W.S88AlikePage(g, {
      leave: () => leaveNear(),
      named: heading,
      used(place) { g.U.t = place.t; page.done(false); }
    });
    body.after(near.el);
    return near;
  })().catch(e => { nearing = null; throw e; });
  return nearing;
}
/** what: as S88AlikePage.open has it. from: what the way back does, when the lists are not it */
async function like(what, from) {
  endReplace();
  if (!liking()) {
    const was = shut;
    before = from || (was ? close : null);
    if (was) appear();
  }
  B.stop();
  const it = await nearReady().catch(e => { g.say(msg('surface-this-did-not-open', { error: String(e.message || e) })); return null; });
  // The library can close before Alike's code arrives.
  if (!it || shut) return false;
  el.classList.add('liking');
  const opened = it.open(what);
  heading();
  const r = await opened;
  if (r && !shut && !el.querySelector('.pl-in:focus')) it.focus();
  page.dirty();
  return r;
}
function leaveNear(go = true) {
  if (!el.classList.contains('liking')) return;
  near?.close();
  el.classList.remove('liking');
  heading();
  page.dirty();
  const away = before;
  before = null;
  if (go && away) return away();
  if (go) toRows();
}
/** the way to the sounds that are like one, where one is among the sounds: it is called by the sound it would start from */
function likeness() {
  const here = chosen ? canLike(chosen) : !words && node.startsWith(ROOT + '/sounds'), tr = g.track();
  likes.hidden = !here;
  const name = chosen && here ? chosen.name : tr ? g.nice(tr.name) : '';
  if (!here || likes.dataset.name === name) return;
  likes.dataset.name = name;
  likes.title = msg('alike-find-like', { name });
  likes.setAttribute('aria-label', likes.title);
  likes.replaceChildren(sign('alike', 18));
}
/** the sound that is chosen here, or else the one that the chosen track plays */
const likeThis = () => like(chosen && canLike(chosen) ? { id: chosen.id } : trackLike());
const canLike = e => !!e?.hear && (['sounds', 'racks'].includes(e.shelf) || e.item?.kind === 'waves' || e.item?.kind === 'recordings');
function trackLike() {
  const tr = g.track();
  return tr.mode === 4 ? { t: g.U.t, clip: 0 } : { t: g.U.t };
}
const picker = h('input', { type: 'file', accept: 'audio/*', hidden: true, onchange() {
  const [file] = picker.files;
  picker.value = '';
  if (file) like({ file });
} });
el.append(picker);
function likeMenu(at) {
  const tr = g.track(), t = g.U.t, name = g.nice(tr.name), row = (label, go) => ({ label, go });
  menu(at, [{ head: msg('alike-find') },
    chosen && canLike(chosen) && row(chosen.name, () => like({ id: chosen.id })),
    ...(tr.mode === 4 ? (tr.clips || []).slice(0, 6).map((c, clip) => row(msg('alike-in-track', { name: c.name || msg('clips-recording'), track: name }), () => like({ t, clip })))
      : [row(msg('alike-track-sound', { track: name }), () => like({ t }))]),
    tr.mode === 3 && tr.kit[g.U.pad] && row(msg('alike-in-track', { name: g.padsOf(tr)[g.U.pad], track: name }), () => like({ t, pad: g.U.pad })),
    row(msg('alike-file'), () => picker.click())], { label: msg('alike-find') });
}
// (a sound file dropped on the library is not put in the song: its neighbours are found)
const holdsFile = ev => [...ev.dataTransfer?.types || []].includes('Files');
el.addEventListener('dragover', ev => { if (holdsFile(ev)) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; el.classList.add('over'); } });
el.addEventListener('dragleave', ev => { if (!el.contains(ev.relatedTarget)) el.classList.remove('over'); });
el.addEventListener('drop', ev => {
  el.classList.remove('over');
  const file = [...ev.dataTransfer?.files || []].find(f => W.S88DawFiles.isSound(f));
  if (!file) return;
  ev.preventDefault();
  like({ file });
});
// ---- what else can be done with a thing
async function rowMenu(row, e) {
  const own = await W.S88SynthbookDesk.find(e.id).catch(() => null), sure = () => menu(row, [
    { head: msg('finder-throw-away-for-good', { name: e.name }) },
    { label: msg('app-delete'), bad: true, go: async () => {
      await B.remove(e);
      put(null);
      g.say(msg('finder-is-gone', { value: e.name }));
    } }], { label: msg('app-delete') });
  if (!row.isConnected) return;
  const place = source?.place(e.id), t = (e.open || e.saved) && isSound(e) && (!B.plug(e) || B.fits(e, g.U.t)) ? await trackFor(e) : -1;
  menu(row, [
    e.hear && { label: B.on === e.id ? msg('app-stop') : msg('app-hear'), go: () => B.hear(e) },
    (e.shelf === 'sounds' || B.plug(e)) && !e.hit && W.S88.song.tracks.length < W.S88App.maxTracks() && { label: msg('finder-new-track'), go: () => B.use(e, g.U.t, { add: true }) },
    t >= 0 && { label: msg('finder-put-on', { name: g.nice(W.S88.song.tracks[t].name) }), go: () => B.use(e, t) },
    e.open && B.plug(e) && { label: msg('finder-open-room'), go: () => page.open(null, e) },
    e.shelf === 'genres' && { label: msg('finder-compose'), go: () => g.enter('room:compose?genre=' + e.src.raw.name) },
    canLike(e) && { label: msg('alike-sounds-like-this'), go: () => like({ id: e.id }) },
    own && { label: msg('synthbook-its-record'), go: () => W.S88C.exec('synthbook.record', { value: e.id }) },
    place && { label: msg('finder-show-on-map'), go: () => page.show(place) },
    e.del && '-', e.del && { label: msg('app-delete') + '…', bad: true, go: sure }], { label: e.name });
}
el.addEventListener('contextmenu', ev => {
  const it = rowAt(ev.target);
  if (!it) return;
  ev.preventDefault();
  if (holding) return ev.stopImmediatePropagation(); // (a finger that rests hears it)
  if (it.e) others(it);
});

// ---- choosing
/** pressed, a thing is loaded. The arrows hear it */
function choose(id, how) {
  reaching++;
  moveTo(id);
  const thing = chosen || !source.total(id);
  if (how === 'press' && thing) take(chosen, id);
  else if (how === 'key') pointAt(chosen, 0);
}
function setNode(id) {
  record.hidden = !/^lib\/scripts(\/|$)/.test(id);
  if (!/^lib\/(sounds|racks)(\/|$)/.test(id)) endReplace();
  node = id;
}
function moveTo(id) {
  setNode(id);
  chosen = id.startsWith('lib/') && source.entry(id) || null;
  // (into the list of studios, or out of it to the columns)
  if (view && (ours() === list.hidden || ours())) draw(true); else heading();
  page.dirty();
}
/** the row of X is the one that is chosen, in what was found */
function pick(x) {
  if (isChosen(x)) return;
  chosen = B.get(x.id);
  for (const r of options()) {
    const on = r.dataset.id === x.id;
    r.setAttribute('aria-selected', String(on));
    r.tabIndex = on ? 0 : -1;
  }
  page.dirty();
  reach(x.id).then(() => options().find(r => r.dataset.id === x.id)?.scrollIntoView({ block: 'nearest' })).catch(() => {});
}
/** pressed in what was found */
function press(x) {
  pick(x);
  return take(B.get(x.id), /^manual\./.test(x.id) ? 'lib/manual/' + x.id.slice(7) : '');
}

/** X is chosen from outside, or nothing is @param {{ id: string } | null} x */
function put(x) {
  if (x) return open(x.id);
  B.stop();
  if (!chosen && !/^lib\/manual\//.test(node)) return;
  toList(view?.path.at(-2)?.id || ROOT);
}
/** @param {string} folder one of its lists, with nothing chosen in it */
function toList(folder) {
  chosen = null;
  reaching++;
  setNode(folder);
  view?.go(folder, true);
  draw();
  page.dirty();
}

// ---- opening and closing
/** Where the library is not on the page yet, the keyboard is held for its search by a field nobody sees, in the same press (a phone
 *  opens its keyboard for nothing else), and is handed over with what was typed as soon as the search is there. */
function holdKeys() {
  const input = h('input', { type: 'search', style: { position: 'fixed', top: '0', left: '0', width: '1px', height: '1px', padding: '0', border: '0', opacity: '0', 'font-size': '16px' }, 'aria-label': field.getAttribute('aria-label') || field.placeholder });
  document.body.append(input);
  input.focus({ preventScroll: true });
  const until = performance.now() + 2000;
  const over = () => {
    if (!field.checkVisibility() && !shut && performance.now() < until) return requestAnimationFrame(over);
    const mine = document.activeElement === input, text = input.value;
    input.remove();
    if (!mine || shut) return;
    field.focus({ preventScroll: true });
    if (text) { field.value = text; field.dispatchEvent(new Event('input', { bubbles: true })); }
  };
  requestAnimationFrame(over);
}
function open(id, q, track = null) {
  showRecording();
  endReplace();
  leaveNear(false);
  swapTrack = track;
  const was = shut;
  shut = false;
  // (asked for in a view that fills the window, it lies over that view: ui/surface.css)
  document.body.classList.add('finding', 'library-over');
  if (q != null || id != null) field.value = words = q || '';
  more = '';
  if (id != null) {
    chosen = B.get(id);
    if (view) reach(id, true).catch(() => {});
    // (the way to the first list may be under way: it must not end after this press, and take its place)
    else { node = id || ROOT; reaching++; }
  }
  ofSong();
  draw(true);
  field.focus({ preventScroll: true });
  field.select();
  page.dirty();
  if (was) page.room();
  if ((id != null || q != null) && document.activeElement !== field) holdKeys();
  // The list is seen first. What it is made of next is loaded after that.
  if (view) {
    if (id == null) view.update(node);
  }
  // (a press on the first list may come before that. Then it is the press that counts)
  const before = reaching;
  if (!view) requestAnimationFrame(() => setTimeout(() => {
    (reaching === before ? reach(node, true) : ready()).catch(() => {});
  }));
}
function close() {
  leaveNear(false);
  endReplace(true);
  shut = true;
  lifted();
  pointAt(null);
  g.found = null;
  B.end();
  document.body.classList.remove('finding', 'library-over');
  page.dirty();
  page.room();
  if (el.contains(document.activeElement)) document.activeElement.blur();
}
/** a wide window has it from the start, and nobody has asked for it: its columns and what they list come at the first touch of it, or
 *  when the page is at rest */
const wanted = () => Promise.race([W.S88Loading.quiet(), ...['pointerover', 'focusin'].map(kind => new Promise(r => el.addEventListener(kind, r, { once: true })))]);
/** What it was opened for is chosen: it goes from over a view. Beside the song it stands at its first list again. */
function finish() {
  if (shut) return;
  if (document.body.classList.contains('library-over')) return close();
  leaveNear(false);
  field.value = words = '';
  toList(ROOT);
  page.room();
}
/** it is on the page, with the lists as they were */
function appear() {
  shut = false;
  document.body.classList.add('finding');
  ofSong();
  view?.update(node);
  draw(true);
  if (!view) wanted().then(ready).then(page.room).catch(() => {});
  page.dirty();
  page.room();
}
/** one level up, and out of the search first */
function up() {
  letGo();
  if (el.classList.contains('liking')) return leaveNear();
  stay();
  if (words) { field.value = words = ''; draw(true); return field.focus(); }
  if (node === ROOT) return close();
  if (!view) { setNode(ROOT); chosen = null; return draw(true); }
  view.back();
  if (node !== view.at) moveTo(view.at);
  if (ours() || !view.lists.contains(document.activeElement)) toRows();
}

// ---- the search
let wait = 0;
// (what the first letter would wait for is made as the field is taken, a piece at a time: what is read of each thing, then the menus' names)
let warmed = 0;
const warm = () => {
  clearTimeout(warmed);
  warmed = setTimeout(() => {
    if (words) return;
    B.search('a');
    warmed = setTimeout(() => W.S88Menu.of(''), 30);
  }, 150);
};
field.addEventListener('focus', warm);
field.addEventListener('input', () => {
  clearTimeout(warmed);
  pointAt(null);
  clearTimeout(wait);
  wait = setTimeout(() => {
    if (!words) from = node.split('/')[1] || '';
    words = field.value.trim();
    more = '';
    draw(true);
  }, 70);
});

// ---- keys
/** the row before or after the one that has the keys, in the list of this file */
function step(by) {
  const rows = options(), next = rows[rows.indexOf(document.activeElement) + by];
  if (!next) return by < 0 && field.focus();
  for (const r of rows) r.tabIndex = r === next ? 0 : -1;
  next.focus();
  const x = B.get(next.dataset.id);
  if (x && words) pick(x);
  pointAt(x || null, 0);
}
// (before the columns: from the first of their rows the way up is the search)
el.addEventListener('keydown', ev => {
  if (ev.altKey || ev.metaKey || ev.ctrlKey || !view?.lists.contains(ev.target)) return;
  const first = ev.key === 'ArrowUp' && ev.target.getAttribute('aria-posinset') === '1';
  if (!first && ev.key !== '/') return;
  ev.preventDefault();
  ev.stopPropagation();
  field.focus();
}, true);
el.addEventListener('keydown', ev => {
  // (F6 goes on to the next part of the window)
  if (ev.key === 'F6') return;
  // A key that is not meant for the library must not play or change the song behind it.
  ev.stopPropagation();
  if (ev.defaultPrevented) return;
  const here = document.activeElement, mine = here === field || list.contains(here);
  if (ev.key !== 'Escape' && el.classList.contains('liking') && near?.key(ev)) return ev.preventDefault();
  if (here !== field && W.S88Keymaps.match(ev) === 'library.alike') { ev.preventDefault(); return void (liking() ? near.again() : likeThis()); }
  if (here !== field && ev.key === '/' && el.classList.contains('liking')) { ev.preventDefault(); return open(null, ''); }
  if (ev.key === 'Escape') up();
  else if (ev.key === 'ArrowDown' && here === field && list.hidden) view.focus();
  else if (list.contains(here) && ev.key === '/') field.focus();
  else if (list.contains(here) && !words && ev.key === 'ArrowRight') here.click();
  else if (list.contains(here) && !words && ev.key === 'ArrowLeft' && node !== ROOT) up();
  else if (mine && ev.key === 'ArrowDown') step(1);
  else if (list.contains(here) && ev.key === 'ArrowUp') step(-1);
  else if (ev.key === 'Enter' && here === field && !list.hidden) { options()[0]?.focus(); options()[0]?.click(); }
  else if (ev.key === 'Enter' && list.contains(here)) here.click();
  else return;
  ev.preventDefault();
});
// ---- a thing dragged onto a track
const canDrag = e => !!e?.use && !isWhole(e) && e.shelf !== 'commands';
el.addEventListener('dragstart', ev => {
  const row = ev.target.closest?.('[role=option]'), e = row && B.get(row.dataset.item);
  if (!canDrag(e)) return ev.preventDefault();
  ev.dataTransfer.effectAllowed = 'copy';
  ev.dataTransfer.setData('text/plain', e.name);
  page.drag(e);
});
el.addEventListener('dragend', () => page.drag(null));

function anew() {
  if (held(anew)) return;
  name();
  renew();
  near?.renew();
  draw();
}

name();
return {
  el, open, appear, close, finish, put, get width() { return el.clientWidth; },
  /** its place has a size, or another one */
  fit() { if (!shut) view?.update(node); },
  /** the sounds like one: { id }, { t }, { t, pad }, { t, clip } or { file } */
  like, likeThis,
  /** the chosen track is to have another sound: id is the shelf to choose it from */
  replace,
  /** drawn again: something is heard, or more of the lists is here */
  paint() { if (!shut) { ofSong(); showRecording(); sayWhose(); hears(); if (!list.hidden) draw(); mark(); } },
  /** the things of the lists are others, or their language is */
  renew: anew,
  /** another track may be the chosen one */
  refresh() { if (!shut) { ofSong(); sayWhose(); near?.refresh(); } },
  /** it comes back from the Map to where that was */
  follow(id) {
    endReplace();
    if (!id?.startsWith(ROOT)) return;
    node = id;
    chosen = source?.entry(id) || null;
    if (view) reach(id).catch(() => {});
  },
  get shut() { return shut; },
  get at() { return view?.at || node; },
  get node() { return node; },
  get chosen() { return chosen; }
};
};
})();
