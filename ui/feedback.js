// COMMENTS ON THE PAGE ITSELF (docs/FEEDBACK.md): the icon on every screen, the choosing of a thing, the sheet to write in, and the
// list with its answers. What a thing is called is ui/feedback-names.js, where comments are kept ui/feedback-keep.js. It changes no
// song and stops no music, and while one is choosing no control works. The commands are ui/os/app/feedback.js.
// Defines window.S88Feedback.
(function (root) {
'use strict';
const msg = root.S88L10n.t, { h, icon } = root.S88Plain;
const Names = root.S88FeedbackNames, Notes = root.S88FeedbackNotes, Keep = root.S88FeedbackKeep;
Object.assign(root.S88Plain.ICONS, { chat: 'M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8 9h8M8 12.500h5' });

/** what the page tells of itself (ui/surface.js): the screen in front, its song, and the way to an address */
let page = {
  screen: () => ({ id: location.pathname, name: document.title }), around: () => '', there: () => '', song: () => null, go: async () => {}, openSong: () => false, say: () => {},
};
/** what is open: { kind: 'choose' | 'write' | 'list', el, close() } */ let now = null;

// ======================================================================= over the page
const small = () => innerWidth <= 700;
/** a dialog keeps everything outside it from the hand, so what belongs to this goes inside it */
const top = () => [...document.querySelectorAll('dialog[open]')].filter(d => d.matches(':modal')).at(-1) || document.querySelector('.pl') || document.body;
/** EL over everything else. source: the button it came from, so that Tab goes from there into it */
function over(el, source) {
  top().append(el);
  el.popover = 'manual';
  try { el.showPopover(source ? { source } : undefined); } catch { /* (an older browser: its z-index holds it up) */ }
  return el;
}
const ours = e => !!e.closest?.('.fb-layer');
const button = (key, label, onclick, inside, o = {}) =>
  h('button', { type: 'button', class: 'pl-b', 'data-k': 'feedback-' + key, onclick, ...o }, inside || label);
const shutter = close => button('shut', '', close, icon('close', 16), { class: 'pl-b pl-q', 'aria-label': msg('app-close'), title: msg('app-close') });
/** a line round a thing, with its name on it, and in a drawing a dot at the point: { x, y } of the window */
function ring() {
  const words = h('b'), dot = h('i', { hidden: true });
  const el = over(h('div', { class: 'fb-layer fb-ring', 'aria-hidden': 'true' }, dot, words));
  return {
    el,
    at(box, name, point) {
      const [x, y, w, d] = box, pad = 3, left = Math.max(2, x - pad), high = Math.max(2, y - pad);
      const right = Math.min(innerWidth - 2, x + w + pad), low = Math.min(innerHeight - 2, y + d + pad);
      Object.assign(el.style, { left: left + 'px', top: high + 'px', width: Math.max(0, right - left) + 'px', height: Math.max(0, low - high) + 'px' });
      el.hidden = right <= left || low <= high;
      dot.hidden = !point;
      if (point) Object.assign(dot.style, { left: point.x - left + 'px', top: point.y - high + 'px' });
      words.textContent = name || '';
      words.hidden = !name;
      // (over it where there is room, else under it, else in it)
      words.className = high > 34 ? 'over' : low < innerHeight - 34 ? 'under' : '';
      words.style.insetInlineStart = '0px';
      const r = words.getBoundingClientRect(), off = r.right > innerWidth - 4 ? innerWidth - 4 - r.right : r.left < 4 ? 4 - r.left : 0;
      words.style.transform = off ? `translateX(${off}px)` : '';
    },
    close: () => el.remove(),
  };
}
const screenBox = () => [0, 0, innerWidth, innerHeight];
/** the thing of a comment, with the name of the screen's own part before it: Bass, Bright knob */
function thingAt(el, at) {
  const thing = Names.describe(el, at, page.there), around = page.around(el);
  if (around && !thing.name.toLowerCase().split(', ').includes(around.toLowerCase())) thing.name = around + ', ' + thing.name;
  return thing;
}
/** where the point of a comment about a drawing is now */
const pointOf = (el, thing) => {
  if (!el || !thing.at) return null;
  const b = Names.boxOf(el);
  return { x: b.x + thing.at[0] * b.w, y: b.y + thing.at[1] * b.h };
};
const wholeScreen = () => ({ name: msg('feedback-whole'), whole: true, path: [], box: screenBox() });

// ======================================================================= choosing
/** what is pressed is chosen and not worked, until something is, or Escape */
function choose(source) {
  shut();
  const back = source || document.activeElement, view = over(h('div', { class: 'fb-layer fb-glass' })), line = ring();
  const says = h('p', { role: 'status' }, msg('feedback-choose'));
  const lower = () => strip.classList.toggle('low');
  const strip = over(h('div', { class: 'fb-layer fb-strip', role: 'group', 'aria-label': msg('feedback-choosing') }, says,
    h('div', null,
      button('whole', msg('feedback-whole'), () => done(wholeScreen())),
      Keep.notes.some(n => n.state !== 'deleted') && button('all', msg('feedback-list'), () => list()),
      button('move', '', lower, icon('down', 16), { class: 'pl-b pl-q', 'aria-label': msg('feedback-move'), title: msg('feedback-move') }),
      shutter(() => { shut(); focusBack(back); }))), source);
  place(strip);
  line.el.hidden = true;
  let aim = null, inner = [], from = null;
  const show = (el, at) => {
    if (el === aim && !at) return;
    aim = el;
    const thing = el ? thingAt(el, at) : wholeScreen();
    line.at(thing.box, el ? thing.name : '');
    if (says.textContent !== thing.name) says.textContent = thing.name;
  };
  const aimed = (x, y) => { const el = Names.under(x, y, ours); return el?.closest('.fb') ? null : Names.thingOf(el); };
  /** a finger between two things means the nearer one */
  const near = (x, y, type) => {
    const el = aimed(x, y);
    if (el || type !== 'touch') return el;
    for (const [dx, dy] of [[0, -14], [0, 14], [-14, 0], [14, 0]]) { const e = aimed(x + dx, y + dy); if (e) return e; }
    return null;
  };
  const done = thing => { shut(); write(thing, { back }); };
  /** what scrolls under a point, by a wheel or a finger, since the glass is in the way */
  const scroll = (x, y, dx, dy) => {
    for (let e = Names.under(x, y, ours); e; e = Names.above(e)) {
      const s = e.ownerDocument.defaultView.getComputedStyle(e), can = v => /auto|scroll/.test(v), was = [e.scrollLeft, e.scrollTop];
      const root_ = e === e.ownerDocument.scrollingElement;
      e.scrollBy({ left: can(s.overflowX) || root_ ? dx : 0, top: can(s.overflowY) || root_ ? dy : 0, behavior: 'instant' });
      if (was[0] !== e.scrollLeft || was[1] !== e.scrollTop) return;
    }
  };
  /** the icon and its list are under the glass too, and they still work */
  const button_ = (x, y) => Names.under(x, y, ours)?.closest('.fb button');
  const hands = {
    pointerdown(e) {
      e.preventDefault();
      if (e.button || !e.isPrimary) { from = null; return; }
      view.setPointerCapture(e.pointerId);
      from = { x: e.clientX, y: e.clientY, last: e, moved: false };
      inner = [];
      show(near(e.clientX, e.clientY, e.pointerType), { x: e.clientX, y: e.clientY });
    },
    pointermove(e) {
      if (from && e.pointerType !== 'mouse') {
        if (!from.moved && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 10) return;
        from.moved = true;
        line.el.hidden = true;
        scroll(from.x, from.y, from.last.clientX - e.clientX, from.last.clientY - e.clientY);
        from.last = e;
        return;
      }
      inner = [];
      show(aimed(e.clientX, e.clientY), { x: e.clientX, y: e.clientY });
    },
    pointerup(e) {
      const was = from;
      from = null;
      if (!was || was.moved) return;
      const at = { x: e.clientX, y: e.clientY }, el = near(at.x, at.y, e.pointerType), own = button_(at.x, at.y);
      if (own) { setTimeout(() => own.click()); return; }
      // (its click comes after this, and would fall on what is under the glass)
      setTimeout(() => done(el ? thingAt(el, at) : wholeScreen()));
    },
    pointercancel() { from = null; },
    wheel(e) { e.preventDefault(); scroll(e.clientX, e.clientY, e.deltaX, e.deltaY); show(null); show(aimed(e.clientX, e.clientY)); },
    // (over the icon the browser's own menu comes: ui/right-click.js)
    contextmenu(e) { if (!button_(e.clientX, e.clientY)) e.preventDefault(); },
  };
  for (const [name, f] of Object.entries(hands)) view.addEventListener(name, e => { e.stopPropagation(); f(e); }, { passive: false });
  // ---- by the keys: what has the focus is the one, and the arrows go to what it is in and back
  const focused = () => {
    let e = document.activeElement;
    while (e?.tagName === 'IFRAME' && Names.inside(e)?.activeElement) e = Names.inside(e).activeElement;
    return e && !ours(e) && !e.matches('html, body') ? e : null;
  };
  const key = e => {
    if (e.key === 'Escape') { stop(e); shut(); focusBack(back); return; }
    if (e.key === 'Tab' || ours(e.target) || e.key === 'Shift') return;
    stop(e);
    if (e.type !== 'keydown') return;
    if (e.key === 'ArrowUp' && aim) {
      let out = Names.above(aim);
      while (out && Names.thingOf(out) === aim) out = Names.above(out);
      out = out && Names.thingOf(out);
      if (out) { inner.push(aim); show(out); }
    } else if (e.key === 'ArrowDown' && inner.length) show(inner.pop());
    else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
      const own = document.activeElement?.closest('.fb button'), el = aim || focused();
      if (own) own.click(); else if (el) done(thingAt(el));
    }
  };
  const stop = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  const follow = () => { const e = focused(); inner = []; if (e && !e.closest('.fb')) show(Names.thingOf(e)); };
  const windows = [window, ...[...document.querySelectorAll('iframe')].map(f => Names.inside(f)?.defaultView).filter(Boolean)];
  for (const w of windows) {
    for (const n of ['keydown', 'keyup', 'keypress']) w.addEventListener(n, key, true);
    w.addEventListener('focusin', follow, true);
  }
  open({ kind: 'choose', el: strip, close() {
    for (const e of [view, strip]) e.remove();
    line.close();
    for (const w of windows) {
      for (const n of ['keydown', 'keyup', 'keypress']) w.removeEventListener(n, key, true);
      w.removeEventListener('focusin', follow, true);
    }
  } });
  if (!source) strip.querySelector('button').focus();
}
function open(what) { now = what; paint(); }
/** what is open is closed. True when something was */
function shut() {
  const was = now;
  now = null;
  was?.close();
  paint();
  return !!was;
}
/** the focus where it came from. The bar is made again now and then, so a button of this is looked for by its name */
function focusBack(el) {
  const icon_ = [...document.querySelectorAll('.fb [data-k=feedback]')].findLast(b => b.offsetWidth);
  const to = el?.isConnected && el !== document.body ? el : icon_;
  to?.focus({ preventScroll: true });
}
/** under the icon, at the edge of the window that it is at */
function place(el) {
  const b = [...document.querySelectorAll('.fb')].findLast(e => e.offsetWidth)?.getBoundingClientRect();
  const low = b && b.bottom < innerHeight / 2 ? b.bottom + 6 : 8;
  el.style.setProperty('--fb-top', Math.round(low) + 'px');
}

// ======================================================================= writing
const keyOf = (screen, thing) => [screen.id, ...thing.path].join(' | ');
/** a sheet beside the thing, or at the foot of a phone, over its keyboard.
 * o: { back, note: the comment to write again, draft: what was typed before } */
function write(thing, { back, note, draft } = {}) {
  shut();
  const screen = note?.screen || draft?.screen || page.screen(), address = note?.page || draft?.page || page.address?.() || location.href;
  const key = note ? 'note ' + note.id : keyOf(screen, thing), had = Keep.drafts.get(key), by = draft?.by || hand;
  const size = [innerWidth, innerHeight], line = ring();
  const field = h('textarea', { 'data-k': 'feedback-text', rows: 4, maxlength: Notes.MOST.text, 'aria-label': msg('feedback-about', { name: thing.name }),
    placeholder: msg('feedback-placeholder'), oninput: () => { keep(); ready(); } });
  field.value = had?.text ?? note?.text ?? '';
  const keep = () => Keep.drafts.put(key, { text: field.value === note?.text ? '' : field.value, thing, screen, page: address, by, note: note?.id, time: new Date().toISOString() });
  const go = button('send', note ? msg('app-save') : msg('feedback-send'), () => send(), null, { class: 'pl-b pl-go' });
  const ready = () => { go.disabled = !field.value.trim(); };
  const leave = () => { keep(); shut(); focusBack(back); };
  const faults = note ? 0 : root.S88Faults?.list.length || 0;
  const el = over(h('section', { class: 'fb-layer fb-sheet', role: 'dialog', 'aria-label': msg('feedback-about', { name: thing.name }) },
    h('header', null, h('h2', null, thing.name), shutter(leave)), field, faults > 0 && h('p', { class: 'fb-faults' }, msg('feedback-faults', { count: faults })),
    !note && root.S88Glitches?.list.length > 0 && h('p', { class: 'fb-faults' }, msg('feedback-glitches')),
    h('footer', null, h('small', null, screen.name === thing.name ? '' : screen.name), go)), back);
  el.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); leave(); }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); }
  });
  for (const n of ['keyup', 'keypress', 'pointerdown', 'paste', 'copy', 'cut']) el.addEventListener(n, e => e.stopPropagation());
  function send() {
    const text = field.value.trim();
    if (!text) return;
    if (note) change(note.id, { text });
    else add({ text, thing, screen, page: address, window: size, by });
    Keep.drafts.put(key, null);
    shut();
    focusBack(back);
  }
  // ---- beside it, wherever it goes: the song can be drawn again, or scroll, while one writes
  const lay = () => {
    const found = thing.whole ? null : Names.find(thing.path), b = found ? Names.seenOf(found) : null;
    const box = b?.[2] ? b : thing.whole ? screenBox() : null;
    if (box) line.at(box, '', pointOf(found, thing)); else line.el.hidden = true;
    const eye = root.visualViewport, foot = eye ? Math.max(0, innerHeight - eye.offsetTop - eye.height) : 0;
    el.classList.toggle('fb-foot', small());
    if (small()) { Object.assign(el.style, { left: '', top: '', bottom: foot + 'px', maxHeight: (eye?.height || innerHeight) - 8 + 'px' }); return; }
    const w = el.offsetWidth, d = el.offsetHeight, [x, y, bw, bh] = box || [innerWidth, 60, 0, 0], gap = 14;
    const beside = x + bw + gap + w < innerWidth ? x + bw + gap : x - gap - w > 0 ? x - gap - w : null;
    const left = beside ?? Math.min(Math.max(8, x), innerWidth - w - 16);
    const high = beside !== null ? y : y + bh + gap + d < innerHeight ? y + bh + gap : y - gap - d > 60 ? y - gap - d : innerHeight - d - 16;
    Object.assign(el.style, { bottom: '', maxHeight: '', left: left + 'px', top: Math.max(8, Math.min(high, innerHeight - d - 16)) + 'px' });
  };
  const again = setInterval(lay, 250);
  root.visualViewport?.addEventListener('resize', lay);
  open({ kind: 'write', key, el, close() {
    clearInterval(again);
    root.visualViewport?.removeEventListener('resize', lay);
    el.remove();
    line.close();
  } });
  lay();
  ready();
  field.focus({ preventScroll: true });
  field.setSelectionRange(field.value.length, field.value.length);
}
/** what the page was last used with */ let hand = 'keys';
for (const n of ['pointerdown', 'keydown']) addEventListener(n, e => { hand = e.pointerType || 'keys'; }, true);

/** a new comment. The song goes with it, so that what was seen can be opened again */
function add({ text, thing = wholeScreen(), screen = page.screen(), page: address = page.address?.() || location.href, window: size = [innerWidth, innerHeight], by = 'script' }) {
  let song = null;
  try { song = page.song(); } catch (error) { root.S88Faults.warn('the song was not kept with the comment', error); }
  const event = Notes.event('add', { id: Notes.id(), text: text.trim(), page: address, screen, thing: { ...thing, window: size, by },
    build: document.documentElement.dataset.build || '', ...(root.S88Faults?.list.length ? { faults: root.S88Faults.text() } : {}),
    ...(root.S88Glitches?.list.length ? { glitches: root.S88Glitches.text() } : {}),
    ...(song ? { song } : {}) });
  const sent = Keep.send(event);
  sent.then(() => page.say(msg(Keep.keeper ? 'feedback-sent' : 'feedback-kept')));
  return event.id;
}
/** other words, or another state: open, closed, deleted. False when there is no such comment */
function change(id, more) {
  if (!Keep.notes.some(n => n.id === id)) return false;
  Keep.send(Notes.event('change', { id, ...more }));
  return true;
}

// ======================================================================= the list
const count = state => Keep.notes.filter(n => n.state === state).length;
const thrown = new Set(); // (deleted while the list has been open: they can be put back)
function list(source) {
  shut();
  thrown.clear();
  const back = source || document.activeElement, body = h('div', { class: 'fb-list' });
  const leave = () => { shut(); focusBack(back); };
  const el = over(h('section', { class: 'fb-layer fb-panel', role: 'dialog', 'aria-label': msg('feedback-list') },
    h('header', null, h('h2', { tabindex: '-1' }, msg('feedback-list')),
      button('new', msg('feedback-new'), () => choose(back)), shutter(leave)), body), back);
  el.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); leave(); }
  });
  place(el);
  const draw = () => {
    const at = document.activeElement?.closest?.('.fb-panel') && document.activeElement.dataset.k, y = body.scrollTop;
    body.replaceChildren(...inside());
    body.scrollTop = y;
    if (at && at !== 'feedback-shut') (el.querySelector(`[data-k="${CSS.escape(at)}"]`) || el.querySelector('h2')).focus({ preventScroll: true });
  };
  const off = Keep.onChange(draw);
  open({ kind: 'list', el, close() { off(); el.remove(); } });
  draw();
  el.querySelector('h2').focus();
  Keep.load();
}
/** what the list has: what was typed and not sent, this screen's, the others', and those that are closed */
function inside() {
  const here = page.screen(), all = Keep.notes.filter(n => n.state !== 'deleted' || thrown.has(n.id)), live = all.filter(n => n.state !== 'closed');
  const groups = Map.groupBy(live, n => n.screen?.id === here.id ? '' : n.screen?.name || ''), shown = [];
  const mine = groups.get('') || [], drafts = Keep.drafts.all().filter(d => !d.note), done = all.filter(n => n.state === 'closed');
  groups.delete('');
  const part = (name, items) => items.length && h('section', { 'aria-label': name }, h('h3', null, name), h('ul', null, items));
  shown.push(part(msg('feedback-drafts'), drafts.map(d => h('li', null,
    h('button', { type: 'button', class: 'fb-go', 'data-k': 'draft ' + d.key, onclick: () => write(d.thing, { draft: d }) }, h('b', null, d.thing.name), h('span', null, d.text))))));
  shown.push(part(msg('feedback-here'), mine.map(one)));
  for (const [name, notes] of groups) shown.push(part(name, notes.map(one)));
  if (done.length) shown.push(h('details', { ontoggle: e => { opened = e.currentTarget.open; }, open: opened },
    h('summary', { 'data-k': 'feedback-done' }, msg('feedback-closed', { count: done.length })), h('ul', null, done.map(one))));
  if (!Keep.keeper && all.length) shown.push(h('footer', null, h('p', null, msg('feedback-in-browser')),
    button('copy', msg('feedback-copy-all'), () => copy()), button('file', msg('feedback-save-file'), () => save())));
  return shown.filter(Boolean);
}
let opened = false;
/** a comment in the list: to its place, its words, its answers, and what can be done with it */
function one(n) {
  const act = (key, label, does) => button(key + n.id, label, does, null, { class: 'pl-b pl-q', 'aria-label': msg('feedback-act', { act: label, name: n.thing.name }) });
  if (n.state === 'deleted') return h('li', { class: 'gone' }, h('span', null, msg('feedback-deleted')), act('undelete', msg('feedback-put-back'), () => change(n.id, { state: 'open' })));
  const day = root.S88L10n.date(new Date(n.time), { dateStyle: 'medium', timeStyle: 'short' });
  return h('li', { 'data-note': n.id },
    h('button', { type: 'button', class: 'fb-go', 'data-k': 'go ' + n.id, onclick: () => visit(n) }, h('b', null, n.thing.name), h('span', null, n.text),
      h('small', null, n.state === 'answered' ? msg('feedback-answered') + ' · ' : '', day)),
    n.answers.map(a => h('blockquote', null, a.text, a.commit && h('small', null, h('code', null, a.commit)))),
    h('div', { class: 'fb-acts' },
      act('edit', msg('feedback-edit'), () => write(n.thing, { note: n })),
      n.state === 'closed' ? act('reopen', msg('feedback-reopen'), () => change(n.id, { state: 'open' })) : act('close', msg('app-close'), () => change(n.id, { state: 'closed' })),
      act('delete', msg('feedback-delete'), () => { thrown.add(n.id); change(n.id, { state: 'deleted' }); }),
      n.song && (n.song.file || n.song.here) && page.song()?.id !== n.song.id
        && act('song', msg('feedback-open-song'), async () => { const src = await Keep.song(n); if (src) { shut(); page.openSong(src); } })));
}
/** to where it is, with a line round it for a moment */
async function visit(n) {
  shut();
  await page.go(n);
  if (n.thing.whole) return;
  let el = null;
  for (let i = 0; i < 80 && !(el = Names.find(n.thing.path)); ++i) await new Promise(ok => setTimeout(ok, 100));
  if (!el || now) return;
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const line = ring(), until = performance.now() + 3000;
  const draw = () => {
    const found = el.isConnected ? el : Names.find(n.thing.path);
    if (now || !found || performance.now() > until) return line.close();
    line.at(Names.seenOf(found), n.thing.name, pointOf(found, n.thing));
    requestAnimationFrame(draw);
  };
  draw();
}
/** all that is open, as text that can be pasted anywhere */
const asText = () => Keep.notes.filter(n => n.state === 'open' || n.state === 'answered').map(n =>
  [`${n.screen?.name}: ${n.thing.name}`, n.text, ...n.answers.map(a => '> ' + a.text), ...(n.faults ? [n.faults] : []), ...(n.glitches ? [n.glitches] : []), n.page].join('\n')).join('\n\n');
async function copy() {
  if (await window.S88C.exec('text.copy', { text: asText() })) page.say(msg('feedback-copied')); else save();
}
async function save() {
  const notes = await Promise.all(Keep.notes.filter(n => n.state !== 'deleted').map(async n => {
    const { here: _here, ...song } = n.song || {}, spl = await Keep.song(n);
    return { ...n, song: { ...song, ...(spl ? { spl } : {}) } };
  }));
  root.S88Host?.download?.('stellate-feedback.json', JSON.stringify(notes, null, 1), 'application/json');
}

// ======================================================================= the icon
/** the icon, and beside it, when there is something in it, the list. A page puts this in its bar; each one keeps itself right */
function buttons() {
  const el = h('span', { class: 'fb', role: 'group', 'aria-label': msg('feedback') });
  dress(el);
  return el;
}
function dress(el) {
  const open_ = count('open'), answers = count('answered'), drafts = Keep.drafts.all().some(d => d.key !== now?.key), any = open_ + answers > 0 || drafts;
  const state = [root.S88L10n.lang(), now?.kind, open_, answers, any].join();
  if (el.dataset.is === state) return;
  const at = el.contains(document.activeElement) && document.activeElement.dataset.k;
  el.dataset.is = state;
  const says = msg('feedback-list-said', { open: open_, answered: answers });
  el.replaceChildren(
    button('', '', e => { if (now && now.kind !== 'list') shut(); else choose(e.currentTarget); }, icon('chat', 20),
      { 'data-k': 'feedback', 'aria-label': msg('feedback'), title: msg('feedback'), 'aria-pressed': String(now?.kind === 'choose' || now?.kind === 'write') }),
    ...(any ? [button('list', '', e => { if (now?.kind === 'list') shut(); else list(e.currentTarget); },
      open_ || !answers ? h('b', null, root.S88L10n.number(open_)) : icon('tick', 14),
      { 'aria-label': says, title: says, 'aria-expanded': String(now?.kind === 'list'), class: 'pl-b' + (answers ? ' told' : '') })] : []));
  told(el.closest('.bar'));
  if (at) (el.querySelector(`[data-k="${at}"]`) || el.firstElementChild).focus({ preventScroll: true });
}
/** a bar whose icon has the list beside it says so. (Not by :has() in the style: with that, Chrome and Safari work out the whole page
 *  again whenever anything is put anywhere on it) */
const told = bar => bar?.classList.toggle('noted', !!bar.querySelector('.fb .pl-b + .pl-b'));
Object.assign(root.S88Plain.ICONS, { tick: 'M5 12.500l4.500 4.500L19 7' });
const paint = () => { for (const el of document.querySelectorAll('.fb')) dress(el); };
Keep.onChange(paint);

/** a dialog that takes the page has no bar over it, so the icon stands over the dialog, where it is in the bar */
function overDialogs() {
  // (what was open in a dialog that has gone is gone too)
  if (now && !now.el.isConnected) shut();
  const at = top();
  for (const e of document.querySelectorAll('.fb-alone')) if (e.parentElement !== at) e.remove();
  if (!at.matches('dialog') || at.querySelector('.fb')) return;
  const bar = [...document.querySelectorAll('.fb')].find(e => e.offsetWidth)?.getBoundingClientRect();
  const el = over(h('div', { class: 'fb-layer fb-alone' }, buttons()));
  if (bar) Object.assign(el.style, { left: bar.left + 'px', top: bar.top + 'px', right: 'auto' });
}
new MutationObserver(() => queueMicrotask(overDialogs)).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'], childList: false });

/** the page is there: this is how it tells of itself. What waits goes to the keeper, and its answers are fetched now and then */
function use(p) {
  page = { ...page, ...p };
  Keep.load();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) Keep.load(); });
  setInterval(() => { if (!document.hidden && Keep.keeper) Keep.load(); }, 60000);
}

root.S88Feedback = {
  use, buttons, told, choose, list, shut, add, change, visit,
  get open() { return now?.kind || ''; },
  notes: () => Keep.notes,
  load: Keep.load,
  /** a comment on the thing called NAME on this screen, or on all of it: for a script */
  on(name) {
    if (!name) return wholeScreen();
    const want = name.toLowerCase(), all = [...document.querySelectorAll('[aria-label], [data-k], button, canvas')].filter(e => !e.closest('.fb') && !ours(e));
    const el = all.find(e => Names.nameOf(e).toLowerCase() === want) || all.find(e => e.dataset.k === name);
    return el ? thingAt(el) : null;
  },
};
})(window);
