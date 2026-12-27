// THE LIBRARY BESIDE THE SONG. It shows the space that the Map shows (ui/library-view.js) as the columns of ui/lib/atlas:
// the way back and the path, the search, a list, and under it the thing that is chosen, with what can be done with it.
// A narrow panel has one list at a time and a wide one has two.
//
// The first list is drawn here, at once, from ui/browse.js. The columns and the previews are loaded after it, and take its
// place. What a search finds is a list of this file too: it is in groups, by shelf, and lies over the columns.
// Defines S88Finder(g, page): the page's helpers, and what the page does (ui/surface.js, where it is made).
(function () {
'use strict';
const W = window, msg = W.S88L10n.t;
const { h, icon, menu } = W.S88Plain;
const FILES = ['lib/atlas/look.css', 'lib/atlas/columns-view.css'];
const ROOT = 'lib';
const FEW = 6, MOST = 200; // (of a group of what was found, at first and when it is opened)
const isWhole = e => e.shelf === 'songs' || e.shelf === 'genres';

W.S88Finder = (g, page) => {
const B = g.browse, families = W.S88LibraryFamilies;
let shut = true;
let words = '', from = '', more = ''; // what is searched for, the shelf it was asked in, and the group shown whole
let node = ROOT, chosen = null;       // the place, by its id in the space; and the thing of the library that it is, if it is one
let auto = '';                        // what the next preview does by itself: 'hear' or nothing
let view, source, space, previews, current, loading, reaching = 0;
let seen = '';                        // the place that the preview is of
// (what the columns ask of a map: its space, and how its words look)
const place = { space: null, model: { set: { get type() { return type(); }, ground: 'white' } } };

// ---- the page of it
const field = W.S88L10n.el(h('input', { class: 'pl-in', type: 'search', spellcheck: 'false',
  autocomplete: 'off' }), 'finder-search');
const likes = h('button', { type: 'button', class: 'pl-b pl-q likes', 'aria-haspopup': 'menu', onclick: ev => likeMenu(ev.currentTarget) });
const back = h('button', { type: 'button', class: 'pl-b pl-q', onclick: () => up() }, icon('back1', 18));
const way = h('nav', { class: 'way' });
const top = h('div', { class: 'where-in' }, back, way);
const list = h('div', { class: 'found', role: 'listbox' });
const body = h('div', { class: 'space' }, list);
const status = h('p', { class: 'said', role: 'status' });
const hint = h('p', { class: 'swap', id: 'finder-replace', role: 'status', hidden: true });
const record = h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'macro-record',
  onclick: toggleRecording });
function showRecording() {
  const on = W.S88C.when('macro.cancel');
  if (record.getAttribute('aria-pressed') === String(on)) return;
  record.setAttribute('aria-pressed', String(on));
  record.title = msg(on ? 'macro-stop' : 'macro-start');
  record.setAttribute('aria-label', record.title);
  record.replaceChildren(icon(on ? 'stop' : 'rec', 17));
}
function toggleRecording() {
  const C = W.S88C;
  if (!C.when('macro.cancel')) {
    C.front({ track: g.U.t, section: g.U.k });
    if (C.exec('macro.start')) { showRecording(); close(); g.say(msg('macro-start-tip')); }
    return;
  }
  const save = name => {
    if (!C.exec('macro.stop', { name })) return;
    showRecording();
    close();
    g.enter('spl:mine/' + name);
  };
  menu(record, [
    { label: msg('macro-stop'), go: () => g.ask(record, msg('script-name'), '', save) },
    { label: msg('macro-cancel'), go: () => { C.exec('macro.cancel'); showRecording(); } }
  ], { label: msg('macro-stop') });
}
const el = h('aside', { class: 'finder' },
  h('div', { class: 'top' }, field, record), likes, hint, top, body, status);

/** the names that are said of its parts, in the language of the page */
function name() {
  for (const [e, words] of [
    [el, msg('app-library')], [back, msg('library-back')],
    [way, msg('app-shelf')], [list, msg('app-library')]
  ]) e.setAttribute('aria-label', words);
  delete likes.dataset.name;
}

// ---- the size of the reader's type, against 16 px
const type = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;

// ---- a row: its picture, its name, and a few words or a number
function fill(row, { id, icon: image, name, says = '', about = '' }) {
  row.classList.add('row');
  row.classList.toggle('shelf', !!about);
  row.classList.toggle('playing', !!B.on && B.on === id);
  row.dataset.item = id || '';
  row.title = about;
  row.replaceChildren(sign(image, about ? 22 : 18),
    h('span', {}, h('b', {}, name)),
    ...(says === '' ? [] : [h('small', {}, says)]));
  return [name, says, about].filter(x => x !== '').join(', ');
}
const sign = (name, size) => h('span', { class: 'ic', 'aria-hidden': 'true' },
  /^synth:/.test(name || '') ? icon(name, size + 2)
    : h('span', { html: name && W.S88Icons.svg(name, size) || '' }));

/** a row of the columns: the thing it is, or a folder and how many are in it */
function columnRow(row, { name, node: n }) {
  const e = n.id === ROOT ? null : source.entry(n.id);
  const shelf = /^lib\/[a-z]+$/.test(n.id) && families.shelf(n.id.slice(4));
  row.draggable = canDrag(e);
  return fill(row, { id: e?.id, icon: source.icon(n.id), name, about: shelf?.about,
    says: e ? (e.says === e.name ? '' : e.says) : source.total(n.id) || '' });
}

// ---- the first list, and what a search finds
function option(x, pick, says) {
  const row = h('div', { role: 'option', tabindex: -1, 'data-id': x.id });
  row.setAttribute('aria-label', fill(row, { ...x, says: says ?? x.says, about: says == null ? x.about : '' }));
  row.setAttribute('aria-selected', String(!!x.on));
  row.draggable = canDrag(x);
  row.onclick = pick;
  return row;
}
function shelves() {
  const all = B.shelves.map(s => ({ id: s.id, icon: s.icon, ...families.shelf(s.id),
    // (the songs on disks, the films and the photos are counted once their lists are read)
    says: source?.total(ROOT + '/' + s.id) || (['songs', 'pictures'].includes(s.id) ? '' : s.n) }));
  if (all.length) all.push({ id: 'manual', icon: 'newdoc', ...families.shelf('manual'),
    says: page.chapters('').length || '' });
  // (what one makes music with, then what one learns from. What few come for is under More, and in sight)
  const at = s => ORDER.indexOf(s.id) + 1 || ORDER.length + 1, row = s => option({ ...s, id: ROOT + '/' + s.id }, ev => { open(s.id); byKeys = !ev.detail; });
  all.sort((a, b) => at(a) - at(b));
  const first = all.filter(s => at(s) <= ORDER.length), rest = all.filter(s => at(s) > ORDER.length);
  return [...first.map(row), ...(rest.length ? [h('div', { role: 'group', 'aria-labelledby': 'shelves-more' }, h('h3', { id: 'shelves-more' }, msg('app-more')), rest.map(row))] : [])];
}
const ORDER = ['sounds', 'effects', 'parts', 'songs', 'genres', 'racks', 'studios', 'learn', 'manual'];
function groups(hits) {
  const title = id => families.shelf(id).name;
  const of = id => hits.filter(e => e.shelf === id);
  const out = [{ name: msg('app-in-this-song'), items: page.own(words) }];
  for (const { id } of B.shelves) if (id !== 'commands') out.push({ id, name: title(id), items: of(id) });
  out.push({ id: 'manual', name: title('manual'), items: page.chapters(words) },
    { id: 'commands', name: title('commands'), items: of('commands') });
  // The shelf that was open comes first.
  const i = out.findIndex(x => x.id === from);
  if (i > 0) out.unshift(...out.splice(i, 1));
  return out.filter(x => x.items.length);
}
function found() {
  const hits = B.search(words), all = groups(hits);
  g.found = new Set(hits.map(e => e.id));
  status.textContent = all.length ? msg('library-items', { count: all.reduce((n, x) => n + x.items.length, 0) })
    : msg('app-nothing-found');
  return all.map(({ id, name, items }, k) => {
    const n = all.length === 1 || more === name ? MOST : FEW;
    const says = x => id && x.family && x.family !== x.says ? families.title(x.family) : x.says;
    const rows = items.slice(0, n).map(x =>
      option({ ...x, on: isChosen(x) }, () => {
        if (!x.go || /^manual\./.test(x.id)) return press(x);
        endReplace();
        x.go();
      }, says(x)));
    if (items.length > n) rows.push(restOf(name, items.length));
    const head = 'found-' + k;
    return h('div', { role: 'group', 'aria-labelledby': head },
      h('h3', { id: head }, name, h('small', {}, items.length)), rows);
  });
}
// The studios are one list, with the rooms of the song first, and so are the racks: a press goes into one, so each is two
// presses from the song
const HALLS = ROOT + '/studios', CASES = ROOT + '/racks', LONG = 24; // (LONG: a group with more than that shows its first few, and All)
const halls = () => !words && !chosen && (node === HALLS || node === CASES);
/** the first list and those two are drawn here, and the rest in the columns */
const ours = () => halls() || !words && !chosen && node === ROOT;
function hallList() {
  const cases = node === CASES;
  const kinds = B.shelves.find(s => s.id === (cases ? 'racks' : 'studios'))?.families || [];
  const all = [{ name: msg('studio-rooms'), items: cases ? [] : page.rooms() }, ...kinds.map(f => ({ name: families.title(f.name), items: f.items }))];
  // (the many lessons come after what one goes to play with)
  if (!cases) all.sort((a, b) => (a.items.length > LONG) - (b.items.length > LONG));
  return all.filter(x => x.items.length).map(({ name, items }, k) => {
    const some = !cases && items.length > LONG && more !== name ? items.slice(0, FEW) : items;
    const rows = some.map(x => option({ ...x, says: '' }, () => x.go ? x.go() : page.open(null, x)));
    if (some !== items) rows.push(restOf(name, items.length));
    return h('div', { role: 'group', 'aria-labelledby': 'hall-' + k }, h('h3', { id: 'hall-' + k }, name, h('small', {}, items.length)), rows);
  });
}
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
  if (!holding?.key) letGo();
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
  if (holding && !holding.key) clearTimeout(holding.timer);
  lift = setTimeout(lifted, 80);
}, true);
for (const kind of ['pointercancel', 'dragend']) addEventListener(kind, lifted, true);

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
  list.replaceChildren(...(words ? found() : halls() ? hallList() : on && node === ROOT ? shelves() : []));
  el.classList.toggle('searching', !!words || ours());
  const rows = options(), here = rows.find(r => r.getAttribute('aria-selected') === 'true') || rows[0];
  if (here) here.tabIndex = 0;
  list.scrollTop = at;
  if (had) rows.find(r => r.dataset.id === had)?.focus({ preventScroll: true });
  heading();
}

const redraw = () => draw();

/** the way back and the path of folders (a thing has its name on its preview). The first list has neither */
function heading() {
  sayHint();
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

// ---- another sound for the track: a press puts it there at once. Held, it shows itself and is heard, and the track keeps what it has
let swapTrack = null, holding = null;
const isSound = e => e?.use && ['sounds', 'racks'].includes(e.shelf);
function replace(id) {
  open(id, '', g.U.t);
}
function endReplace(closing = false) {
  letGo();
  if (closing || swapTrack != null) B.cancelUse();
  if (swapTrack == null) return;
  swapTrack = null;
  hint.hidden = true;
  field.removeAttribute('aria-describedby');
  current?.refresh();
}
function sayHint() {
  if (swapTrack == null) return;
  const tr = W.S88.song.tracks[swapTrack];
  if (!tr || tr.mode === 4) return endReplace();
  hint.hidden = false;
  field.setAttribute('aria-describedby', hint.id);
  const words = msg(matchMedia('(pointer: coarse)').matches ? 'finder-replace-touch' : 'finder-replace',
    { n: String(swapTrack + 1), name: g.nice(tr.name) });
  if (hint.textContent !== words) hint.textContent = words;
}
function swapped(target) {
  const row = swapTrack != null && target?.closest('[role=option]');
  const e = row && B.get(row.dataset.item);
  return isSound(e) ? { row, e } : null;
}
async function applySound(e) {
  previews?.current()?.stop();
  auto = '';
  // The library goes on replacing: sounds are tried one after another, until it is closed or something else is looked at.
  if (await B.use(e, swapTrack)) page.done(false);
}
function letGo() {
  if (!holding) return;
  clearTimeout(holding.timer);
  holding.row.classList.remove('rested');
  holding.row.draggable = holding.drag;
  delete holding.row.dataset.held;
  holding = null;
}
function hold(it, ev) {
  letGo();
  const mine = holding = { ...it, drag: it.row.draggable, key: ev.key,
    x: ev.clientX, y: ev.clientY, touch: ev.pointerType && ev.pointerType !== 'mouse' };
  // The page's touch menu leaves rows with their own hold alone.
  it.row.dataset.held = '';
  if (mine.touch) it.row.draggable = false;
  mine.timer = setTimeout(() => {
    // (what was typed may have drawn the row again under a held Return)
    if (!mine.key && !mine.row.isConnected) return letGo();
    mine.shown = true;
    mine.row.classList.add('rested');
    // A rack's ordinary click opens its studio. Preview it here instead.
    press(mine.e);
  }, 450);
}
el.addEventListener('pointerdown', ev => {
  letGo();
  const it = !ev.button && ev.isPrimary && swapped(ev.target);
  if (it) hold(it, ev);
}, true);
el.addEventListener('pointermove', ev => {
  const h = holding;
  if (!h || h.key || h.shown || Math.hypot(ev.clientX - h.x, ev.clientY - h.y) <= 8) return;
  clearTimeout(h.timer);
  h.moved = true;
}, true);
el.addEventListener('dragstart', () => endReplace(), true);
el.addEventListener('contextmenu', ev => {
  if (!holding?.touch) return;
  ev.preventDefault();
  ev.stopImmediatePropagation();
}, true);
el.addEventListener('click', ev => {
  const it = swapped(ev.target), was = holding;
  if (!it && !was) return;
  ev.preventDefault();
  ev.stopImmediatePropagation();
  letGo();
  lifted();
  if (it && swapTrack != null && !was?.shown && !was?.moved) applySound(it.e);
}, true);
// Catch Return before the columns open the row. A short press acts on release.
el.addEventListener('keydown', ev => {
  if (ev.key !== 'Enter' || ev.isComposing || ev.ctrlKey || ev.altKey || ev.metaKey) return;
  const it = swapped(ev.target === field && !list.hidden ? options()[0] : ev.target);
  if (!it && !holding?.key) return;
  ev.preventDefault();
  ev.stopPropagation();
  if (ev.repeat || !it) return;
  if (ev.shiftKey) press(it.e);
  else hold(it, ev);
}, true);
el.addEventListener('keyup', ev => {
  if (!holding?.key || ev.key !== holding.key) return;
  ev.preventDefault();
  ev.stopPropagation();
  const was = holding;
  letGo();
  if (!was.shown) applySound(was.e);
}, true);
el.addEventListener('focusout', ev => {
  if (holding?.key && !el.contains(ev.relatedTarget)) letGo();
});
/** what is heard, in every list. The rows of the columns are kept, so they are only marked */
function mark() {
  for (const r of el.querySelectorAll('.row')) r.classList.toggle('playing', !!B.on && r.dataset.item === B.on);
}

// ---- the columns, and the preview under them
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
  previews = W.S88LibraryView.previews({
    g, pictures: page.pictures, shown: () => !shut, get source() { return source; },
    look: () => ({ type: type(), ground: 'white' }),
    // (a change to the sound of a preview is the preview's own. No command of the song is made of it)
    edit: ops => previews.current()?.change(ops),
    open: (n, entry) => page.open(n, entry),
    like: entry => like({ id: entry.id }),
    target: entry => isSound(entry) ? swapTrack : null,
    done({ whole, track }) {
      if (whole) endReplace();
      if (track != null && track >= 0) g.U.t = track;
      if (whole) { close(); put(null); }
      page.done(whole);
    },
    corner
  });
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
  bar: true, row: columnRow, keep: 's88.library.preview',
  get one() { return 479 * type(); },
  previews: n => !!(n.more & 2),
  words: {
    columns: msg('library-columns'), height: msg('finder-preview-height'), use: msg('finder-use-preview'),
    inside: name => name, preview: name => name,
    again: name => msg('finder-again', { name }), loading: () => '', failed: () => ''
  },
  choose: (id, how) => choose(id, how !== 'path'),
  again(id) {
    if (chosen && B.on !== chosen.id) hearNow();
  },
  open(n) {
    if (n.more & 2 && n.id === node) return act();
    choose(n.id, true);
    view.go(n.id, !(n.more & 2));
    view.focus();
  },
  preview(n, box) {
    current = previews.mount(n, box, { auto });
    seen = n.id;
    auto = '';
    return current;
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
  previews?.current()?.stop();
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
  if (here && likes.dataset.name !== name) { likes.dataset.name = name; likes.replaceChildren(sign('alike', 18), h('span', {}, msg('alike-find-like', { name }))); }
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
el.addEventListener('contextmenu', async ev => {
  const row = ev.target.closest('.space [role=option]'), e = row && B.get(row.dataset.item);
  if (!canLike(e)) return;
  ev.preventDefault();
  menu(row, [{ label: msg('app-hear'), go: () => B.hear(e) }, { label: msg('alike-sounds-like-this'), go: () => like({ id: e.id }) },
    ...(await W.S88SynthbookDesk.find(e.id) ? [{ label: msg('synthbook-its-record'), go: () => W.S88C.exec('synthbook.record', { value: e.id }) }] : [])], { label: e.name });
});

// ---- choosing
/** what is chosen by hand is heard. A whole song is heard only when no other one plays */
function choose(id, byHand) {
  reaching++;
  moveTo(id);
  auto = byHand && chosen?.hear && B.on !== chosen.id && !(isWhole(chosen) && g.playing()) ? 'hear' : '';
}
function setNode(id) {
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
/** pressed in what was found */
function press(x) {
  if (!isSound(x)) endReplace();
  if (isChosen(x)) {
    if (x.hear && B.on !== x.id) hearNow();
    return;
  }
  chosen = B.get(x.id);
  for (const r of options()) {
    const on = r.dataset.id === x.id;
    r.setAttribute('aria-selected', String(on));
    r.tabIndex = on ? 0 : -1;
  }
  auto = x.hear && !(isWhole(x) && g.playing()) ? 'hear' : '';
  page.dirty();
  reach(x.id).then(() => options().find(r => r.dataset.id === x.id)?.scrollIntoView({ block: 'nearest' })).catch(() => {});
}
/** the preview is of the thing that is chosen, and not still of the one before it */
const here = () => !chosen || source?.place(chosen.id) === seen;
const hearNow = () => { if (here()) current?.act('hear'); };
/** what the first button of the preview does, or, before it is here, what it will do */
const act = () => { if (here()) current?.act(current.first); else auto = 'press'; };
/** the same, of a thing by the id of its row */
const actOn = id => { if (source?.place(id) === seen) current?.act(current.first); else auto = 'press'; };

/** the small buttons that only the library beside the song has */
function corner(n, entry) {
  const quiet = (k, name, image, onclick) => h('button', { type: 'button', class: 'pl-b pl-q',
    'data-k': k, title: name, 'aria-label': name, onclick },
    icon(image, 16));
  const away = ev => menu(ev.currentTarget, [
    { head: msg('finder-throw-away-for-good', { name: entry.name }) },
    { label: msg('app-throw-away'), bad: true, go: async () => {
      await B.remove(entry);
      put(null);
      g.say(msg('finder-is-gone', { value: entry.name }));
    } }
  ], { label: msg('app-throw-away') });
  return [
    h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'show',
      title: msg('finder-show-on-map'), onclick: () => page.show(n.id) }, msg('app-map')),
    entry?.del && quiet('del', msg('finder-throw-away', { name: entry.name }), 'bin', away),
    quiet('away', msg('app-put-away'), 'close', () => { put(null); toRows(); })
  ];
}

/** X is chosen from outside, or nothing is */
function put(x) {
  if (x) return open(x.id);
  B.stop();
  if (!chosen && !/^lib\/manual\//.test(node)) return;
  chosen = null;
  reaching++;
  const folder = view?.path.at(-2)?.id || ROOT;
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
  document.body.classList.add('finding');
  if (q != null || id != null) field.value = words = q || '';
  more = '';
  if (id != null) {
    chosen = B.get(id);
    auto = '';
    if (view) reach(id, true).catch(() => {});
    // (the way to the first list may be under way: it must not end after this press, and take its place)
    else { node = id || ROOT; reaching++; }
  }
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
  auto = '';
  g.found = null;
  previews?.current()?.stop();
  B.stop();
  document.body.classList.remove('finding');
  page.dirty();
  page.room();
  if (el.contains(document.activeElement)) document.activeElement.blur();
}
/** it is on the page, with the lists as they were */
function appear() {
  shut = false;
  document.body.classList.add('finding');
  view?.update(node);
  draw(true);
  if (!view) ready().catch(() => {});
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
field.addEventListener('input', () => {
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
  if (x && words) press(x);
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
  // (from the buttons of the preview, back to the list that is seen)
  if (ev.key === 'Escape' && words && view?.preview.contains(here)) options().find(r => !r.tabIndex)?.focus();
  else if (ev.key === 'Escape') up();
  else if (ev.key === 'ArrowDown' && here === field && list.hidden) view.focus();
  else if (list.contains(here) && ev.key === '/') field.focus();
  else if (list.contains(here) && !words && ev.key === 'ArrowRight') here.click();
  else if (list.contains(here) && !words && ev.key === 'ArrowLeft' && node !== ROOT) up();
  else if (mine && ev.key === 'ArrowDown') step(1);
  else if (list.contains(here) && ev.key === 'ArrowUp') step(-1);
  else if (ev.key === 'Enter' && here === field && !list.hidden) { options()[0]?.focus(); options()[0]?.click(); }
  else if (ev.key === 'Enter' && list.contains(here)) {
    if (words && isChosen(B.get(here.dataset.id) || { id: here.dataset.id })) act();
    else here.click();
  } else return;
  ev.preventDefault();
});
// The first press of a thing brings its preview, which may take the row from under the pointer. The second is still that row's, and
// not what has come there.
let last = null; // (the row that was pressed: { id, x, y, when, times })
const rowOf = ev => ev.target.closest?.('[role=option]')?.dataset.id;
const isSecond = ev => !!last && ev.timeStamp - last.when < 500 && Math.hypot(ev.clientX - last.x, ev.clientY - last.y) < 6;
const isThing = id => !id.startsWith('lib') || !!current && seen === id;
for (const kind of ['pointerdown', 'mousedown', 'click']) el.addEventListener(kind, ev => {
  const id = rowOf(ev), second = isSecond(ev), moved = second && id !== last.id && isThing(last.id);
  if (moved) { ev.stopPropagation(); ev.preventDefault(); }
  if (kind !== 'click') return;
  if (moved || second && id === last.id) last.times = 2;
  else last = id ? { id, x: ev.clientX, y: ev.clientY, when: ev.timeStamp, times: 1 } : null;
}, true);
el.addEventListener('dblclick', () => {
  const { id, times } = last || {};
  last = null;
  if (times === 2 && isThing(id)) actOn(id);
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
  el, open, appear, close, put, get width() { return el.clientWidth; },
  /** its place has a size, or another one */
  fit() { if (!shut) view?.update(node); },
  /** the sounds like one: { id }, { t }, { t, pad }, { t, clip } or { file } */
  like, likeThis,
  /** the chosen track is to have another sound: id is the shelf to choose it from */
  replace,
  /** drawn again: something is heard, or more of the lists is here */
  paint() { if (!shut) { showRecording(); sayHint(); if (!list.hidden) draw(); mark(); } },
  /** the things of the lists are others, or their language is */
  renew: anew,
  /** another track may be the chosen one */
  refresh() { if (!shut) { sayHint(); current?.refresh(); near?.refresh(); } },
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
